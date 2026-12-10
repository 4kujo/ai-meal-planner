/** Runs in Magnit's page. Authentication stays inside Magnit's own transport. */
export async function magnitBridge(command, payload, prepared) {
  try {
    if (location.origin !== 'https://magnit.ru' || !['prepare', 'commit'].includes(command)) throw Error('Откройте сайт magnit.ru.');
    if (payload?.version !== 1 || !/^[a-zA-Z0-9-]{8,80}$/.test(payload.id ?? '') ||
        !Array.isArray(payload.items) || !payload.items.length || payload.items.length > 150 ||
        !Number.isFinite(payload.createdAt) || Date.now() - payload.createdAt > 86400000 || payload.createdAt > Date.now() + 60000) {
      throw Error('Список устарел или повреждён. Повторите перенос из планировщика.');
    }
    const desired = new Map();
    for (const item of payload.items) {
      if (!/^\d{1,20}$/.test(item.sku) || !['pack', 'weight'].includes(item.kind) ||
          !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > (item.kind === 'weight' ? 100000 : 1000) ||
          (item.kind === 'pack' && !Number.isInteger(item.quantity))) throw Error('В списке есть некорректное количество товара.');
      const old = desired.get(item.sku);
      if (old && old.kind !== item.kind) throw Error('Один товар указан в несовместимых единицах.');
      desired.set(item.sku, { ...item, name: String(item.name ?? '').slice(0,200), quantity: item.quantity + (old?.quantity ?? 0) });
    }
    const app = window.useNuxtApp?.();
    if (typeof app?.$omniWebTransport !== 'function') throw Error('Страница Магнита ещё загружается или изменилась. Обновите страницу и повторите проверку.');
    const request = (path, options = {}) => app.$omniWebTransport(path, {
      ...options, permissions: { jwt: true }, retry: 0, timeout: 18000,
    });
    const context = () => {
      const state = app.payload?.state ?? {};
      // Nuxt useState prefixes application keys with "$s".
      const read = key => state['$s' + key] ?? state[key];
      const store = read('currentStore');
      const code = String(store?.externalId?.storeCode ?? read('requestShopCode') ?? '');
      const type = String(read('requestShopType') ?? '');
      const catalogType = String(read('currentCatalogType') ?? '');
      const service = read('currentServiceType');
      const deliveryType = read('currentStoreDeliveryType');
      if (deliveryType !== 'delivery' || !['express','dostavka'].includes(service) || !/^\d+$/.test(code)) {
        throw Error('В Магните выберите «Доставка», укажите адрес и магазин, затем нажмите «Проверить товары».');
      }
      // Delivery uses named shop types; numeric types describe offline shops.
      if (!/^(?:\d{1,2}|express|dostavka)$/.test(type) || !['1','2','3','4','b1'].includes(catalogType)) {
        throw Error('Не удалось определить каталог магазина доставки. Обновите страницу Магнита и повторите проверку.');
      }
      const addressId = app.$pinia?._s?.get('customerAddress')?.activeAddress?.id ?? null;
      if(!addressId)throw Error('Выберите сохранённый адрес доставки в Магните и повторите проверку.');
      const key = JSON.stringify([code,type,catalogType,service,deliveryType,addressId]);
      return {code,type,catalogType,service,deliveryType,addressId,key,address:String(store?.address ?? '')};
    };
    const ctx = context();
    const query = { service:ctx.service, storeCode:ctx.code };
    const headers = {'x-service':ctx.service,'x-store-code':ctx.code,'x-delivery-type':'delivery',...(ctx.addressId?{'x-address-id':ctx.addressId}:{})};
    const carts = (await request('/v1/carts/lite',{method:'GET',headers})).carts;
    if (!Array.isArray(carts)) throw Error('Войдите в аккаунт Магнита и повторите проверку.');
    const matching = carts.filter(cart => cart.service === ctx.service && String(cart.storeCode) === ctx.code && cart.deliveryType === 'delivery' && (!ctx.addressId || !cart.addressId || cart.addressId === ctx.addressId));
    if (matching.length > 1) throw Error('Найдены несколько корзин для этого магазина. Выберите нужную на сайте Магнита.');
    const cart = matching[0];
    const currentQuantity = sku => Number(cart?.items?.find(i=>String(i.goodId)===sku)?.qnty ?? 0);
    if (command === 'prepare') {
      const rows = [];
      const entries = [...desired.values()];
      let cursor = 0;
      await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
        while(cursor < entries.length) {
          const item = entries[cursor++];
          try {
            const detail = await request(`/v2/goods/${item.sku}/stores/${ctx.code}`, {method:'GET',query:{storetype:ctx.type,catalogtype:ctx.catalogType},headers});
            if(String(detail.id)!==item.sku || detail.storeCode && String(detail.storeCode)!==ctx.code) throw Error('Магазин не подтвердил этот товар');
            if(detail.isForAdults || detail.isBiometryRequired || detail.pickupOnly) throw Error('Товар недоступен для обычной доставки');
            if(detail.isMissing || !(Number(detail.quantity)>0)) throw Error('Нет в наличии в магазине доставки');
            const weighted = detail.weighted?.isWeighted === true;
            if(weighted !== (item.kind === 'weight')) throw Error('Изменилась единица продажи — выберите товар заново');
            const step = weighted ? Number(detail.weighted.step) : 1;
            if(!Number.isFinite(step) || step<=0) throw Error('Не удалось подтвердить шаг продажи');
            const quantity = Math.round(Math.ceil((item.quantity-1e-8)/step)*step*1000)/1000;
            const existing = currentQuantity(item.sku);
            const target = Math.max(quantity,existing);
            if(target>Number(detail.quantity)) throw Error('В магазине недостаточно товара для всего списка');
            const price = Number(weighted ? detail.weighted.unitPrice : detail.price)/100;
            if(!Number.isFinite(price) || price<=0) throw Error('Цена не подтверждена магазином доставки');
            rows.push({sku:item.sku,name:String(detail.name ?? item.name),kind:item.kind,quantity,target,existing,step,price,total:Math.round((weighted?target/1000:target)*price*100)/100});
          } catch(error) {
            const status=error?.response?.status ?? error?.statusCode;
            rows.push({sku:item.sku,name:item.name,error:status===401?'Войдите в аккаунт Магнита':status===403?'Магнит не разрешил доступ к товару':error?.message || 'Не удалось проверить товар'});
          }
        }
      }));
      if(context().key!==ctx.key) throw Error('Вы сменили адрес или магазин во время проверки. Проверьте товары заново.');
      rows.sort((a,b)=>entries.findIndex(i=>i.sku===a.sku)-entries.findIndex(i=>i.sku===b.sku));
      return {ok:true,id:payload.id,context:ctx.key,storeCode:ctx.code,storeAddress:ctx.address,checkedAt:Date.now(),rows};
    }
    if(prepared?.id!==payload.id || prepared.context!==ctx.key || !Number.isFinite(prepared.checkedAt) || Date.now()-prepared.checkedAt>120000) throw Error('Адрес, магазин или цены изменились. Проверьте товары ещё раз.');
    if(!Array.isArray(prepared.rows) || prepared.rows.length!==desired.size || prepared.rows.some(row=>row.error || !desired.has(row.sku))) throw Error('Не все товары доступны. Исправьте список в планировщике и повторите перенос.');
    if(new Set(prepared.rows.map(row=>row.sku)).size!==desired.size)throw Error('Повторяющиеся строки проверки. Проверьте товары заново.');
    for(const row of prepared.rows) {
      const item=desired.get(row.sku);
      if(row.kind!==item.kind || !Number.isFinite(row.target) || !Number.isFinite(row.step) || row.step<=0 || row.target<item.quantity || row.target>Math.max(item.kind==='weight'?100000:1000,row.existing) || !Number.isFinite(row.existing))throw Error('Некорректное количество. Повторите проверку товаров.');
      if(currentQuantity(row.sku)!==row.existing)throw Error('Корзина изменилась после проверки. Проверьте товары ещё раз, чтобы сохранить ваши изменения.');
    }
    const changes=prepared.rows.filter(row=>row.target>row.existing).map(row=>({goodId:row.sku,qnty:row.target,operationType:'increase',createdFromScreen:'meal_planner',increment:{unit:row.kind==='weight'?'weight':'apiece',value:row.step}}));
    if(context().key!==ctx.key)throw Error('Адрес или магазин изменился. Повторите проверку.');
    if(changes.length)await request('/v2/carts/lite',{method:'PUT',query,headers,body:{items:changes}});
    // A successful HTTP response alone is not proof of a complete transfer.
    const confirmed=(await request('/v1/carts/lite',{method:'GET',headers})).carts ?? [];
    if(context().key!==ctx.key)throw Error('Магазин или адрес изменился. Откройте корзину Магнита и проверьте добавленные товары.');
    const confirmedCarts=confirmed.filter(c=>c.service===ctx.service && String(c.storeCode)===ctx.code && c.deliveryType==='delivery' && (!ctx.addressId||!c.addressId||c.addressId===ctx.addressId));
    const verified=confirmedCarts.length===1 && prepared.rows.every(row=>Number(confirmedCarts[0].items?.find(i=>String(i.goodId)===row.sku)?.qnty ?? 0)>=row.target);
    if(!verified)throw Error('Не удалось подтвердить все количества после переноса. Проверьте корзину Магнита и повторите проверку; уже добавленные товары не будут удваиваться.');
    return {ok:true,complete:true,count:prepared.rows.length};
  } catch(error) {
    const status=error?.response?.status ?? error?.statusCode;
    return {ok:false,error:status===401?'Войдите в аккаунт Магнита и повторите проверку.':status===403?'Магнит отклонил запрос. Проверьте вход и адрес доставки.':error?.message || 'Не удалось перенести список. Повторите проверку.'};
  }
}
