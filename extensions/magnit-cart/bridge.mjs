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
      if (typeof item?.sku !== 'string' || !/^\d{1,20}$/.test(item.sku) || !['pack', 'weight'].includes(item.kind) ||
          !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > (item.kind === 'weight' ? 100000 : 1000) ||
          (item.kind === 'pack' && !Number.isInteger(item.quantity))) throw Error('В списке есть некорректное количество товара.');
      const old = desired.get(item.sku);
      if (old && old.kind !== item.kind) throw Error('Один товар указан в несовместимых единицах.');
      desired.set(item.sku, { ...item, name: String(item.name ?? '').slice(0,200), quantity: item.quantity + (old?.quantity ?? 0) });
    }
    let app;
    const request = async (path, options) => {
      try {
        return await app.$omniWebTransport(path, {
          ...options, permissions: { jwt: true }, retry: 0, timeout: 18000,
        });
      } catch (error) {
        const status = Number(error?.response?.status ?? error?.statusCode ?? error?.status);
        const operation = options.method === 'PUT' ? 'Добавление товаров' :
          path === '/v1/carts' ? 'Чтение корзины' : 'Проверка товара';
        const detail = status === 401 ? 'Войдите в аккаунт Магнита и повторите проверку.' :
          status === 403 ? 'Магнит отклонил запрос. Проверьте доступ на сайте.' :
          status === 429 ? 'Слишком много запросов. Повторите проверку позже.' :
          status === 404 && path.startsWith('/v2/goods/') ? 'Товар не найден в магазине доставки.' :
          'Нет подтверждения от Магнита. Повторите проверку.';
        throw Error(operation + (status ? ' (HTTP ' + status + ')' : '') + '. ' + detail);
      }
    };
    const context = () => {
      if (typeof app?.$omniWebTransport !== 'function') throw Error('Страница Магнита ещё загружается или изменилась. Обновите страницу и повторите проверку.');
      // Read the same computed request as Magnit's cart. Never combine a
      // partially loaded delivery selection with the previous shop in Nuxt.
      const host = app.$ecomStoreHost;
      const active = host?.request?.value ?? host?.request;
      const state = app.payload?.state ?? {};
      const read = key => state['$s' + key] ?? state[key];
      const store = host ? (host.detail?.value ?? host.detail) : read('currentStore');
      const shop = host ? active : {
        storeCode:store?.externalId?.storeCode ?? read('requestShopCode'),
        shopType:read('requestShopType'), catalogType:read('currentCatalogType'),
        service:read('currentServiceType'), deliveryType:read('currentStoreDeliveryType'),
      };
      const code = String(shop?.storeCode ?? '');
      const type = String(shop?.shopType ?? '');
      const catalogType = String(shop?.catalogType ?? '');
      const service = shop?.service;
      const deliveryType = shop?.deliveryType;
      if (!deliveryType) throw Error('Магнит не передал способ получения. Откройте корзину доставки и повторите проверку.');
      if (deliveryType !== 'delivery') throw Error('В Магните выбран другой способ получения. Выберите «Доставка» и повторите проверку.');
      if (!['express','dostavka'].includes(service)) throw Error('Не удалось определить продуктовую доставку. Выберите «Магнит» или «Экспресс».');
      if (!/^\d+$/.test(code)) throw Error('Магнит не передал код магазина для этого адреса. Повторите проверку.');
      // Delivery uses named shop types; numeric types describe offline shops.
      if (!/^(?:\d{1,2}|express|dostavka)$/.test(type) || !['1','2','3','4','b1'].includes(catalogType)) {
        throw Error('Не удалось определить каталог магазина доставки. Обновите страницу Магнита и повторите проверку.');
      }
      const customer = app.$pinia?._s?.get('customerAddress');
      const addressId = customer?.loadingState?.addressList ? null : customer?.activeAddress?.id;
      if(!addressId)throw Error('Выберите сохранённый адрес доставки в Магните и повторите проверку.');
      const key = JSON.stringify([code,type,catalogType,service,deliveryType,addressId]);
      const sameShop = String(store?.externalId?.storeCode ?? '') === code;
      return {code,type,catalogType,service,deliveryType,addressId,key,address:sameShop ? String(store?.address ?? '') : ''};
    };
    // The address and the store are hydrated independently after navigation.
    let ctx;
    for (let attempt = 0; ; attempt++) {
      try {
        app = window.useNuxtApp?.();
        ctx = context();
        break;
      } catch (error) {
        if (command !== 'prepare' || attempt >= 24) throw error;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
    }
    const query = { service:ctx.service, storeCode:ctx.code };
    const headers = {'x-service':ctx.service,'x-store-code':ctx.code,'x-delivery-type':'delivery',...(ctx.addressId?{'x-address-id':ctx.addressId}:{})};
    // Magnit's multiCart reads all carts at /v1/carts. The /lite GET
    // describes an individual cart and cannot establish that a cart is empty.
    const readCart = async () => {
      const response = await request('/v1/carts', {method:'GET'});
      const carts = response?.carts;
      if (!Array.isArray(carts) || response.error || carts.some(c => !c?.service)) {
        throw Error('Магнит не вернул список корзин при чтении /v1/carts. Обновите страницу и повторите проверку.');
      }
      const sameService = carts.filter(c => c.service === ctx.service);
      const candidates = sameService.filter(c =>
        (!c.storeCode || String(c.storeCode) === ctx.code) && (!c.deliveryType || c.deliveryType === 'delivery'));
      const exact = candidates.filter(c => c.storeCode && c.deliveryType);
      if (exact.length > 1 || (!exact.length && candidates.length && sameService.length > 1)) {
        throw Error('Нельзя определить корзину для этого магазина. Выберите нужную на сайте Магнита.');
      }
      const cart = exact[0] ?? candidates[0];
      const quantities = new Map();
      if (!cart) return quantities;
      if (cart.addressId && String(cart.addressId) !== String(ctx.addressId)) {
        throw Error('Адрес корзины отличается от выбранного. Проверьте адрес доставки в Магните.');
      }
      if (!Array.isArray(cart.items) || (!cart.items.length && cart.totalGoodsCount > 0)) {
        throw Error('Магнит не вернул состав выбранной корзины. Повторите проверку.');
      }
      for (const item of cart.items) {
        const sku = String(item?.goodId);
        if (!/^\d+$/.test(sku) || quantities.has(sku) || item.qnty == null || item.qnty === '' ||
            !Number.isFinite(Number(item.qnty)) || Number(item.qnty) < 0) {
          throw Error('Не удалось определить количество товара в корзине. Проверьте её в Магните.');
        }
        quantities.set(sku, Number(item.qnty));
      }
      return quantities;
    };
    const cart = await readCart();
    const currentQuantity = sku => cart.get(sku) ?? 0;
    if (command === 'prepare') {
      const rows = [];
      const entries = [...desired.values()];
      let cursor = 0;
      await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
        while(cursor < entries.length) {
          const item = entries[cursor++];
          try {
            const detail = await request(`/v2/goods/${item.sku}/stores/${ctx.code}`, {method:'GET',query:{storetype:ctx.type,catalogtype:ctx.catalogType},headers});
            if(String(detail?.id)!==item.sku || detail.storeCode && String(detail.storeCode)!==ctx.code) throw Error('Магазин не подтвердил этот товар');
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
            rows.push({sku:item.sku,name:item.name,error:error?.message || 'Не удалось проверить товар'});
          }
        }
      }));
      if(context().key!==ctx.key) throw Error('Вы сменили адрес или магазин во время проверки. Проверьте товары заново.');
      rows.sort((a,b)=>entries.findIndex(i=>i.sku===a.sku)-entries.findIndex(i=>i.sku===b.sku));
      return {ok:true,id:payload.id,context:ctx.key,storeCode:ctx.code,storeAddress:ctx.address,checkedAt:Date.now(),rows};
    }
    if(prepared?.id!==payload.id || prepared.context!==ctx.key || !Number.isFinite(prepared.checkedAt) || prepared.checkedAt>Date.now() || Date.now()-prepared.checkedAt>120000) throw Error('Адрес, магазин или цены изменились. Проверьте товары ещё раз.');
    if(!Array.isArray(prepared.rows) || prepared.rows.length!==desired.size || prepared.rows.some(row=>!desired.has(row?.sku))) throw Error('Список изменился. Проверьте товары заново.');
    if(new Set(prepared.rows.map(row=>row.sku)).size!==desired.size)throw Error('Повторяющиеся строки проверки. Проверьте товары заново.');
    const available = prepared.rows.filter(row => !row.error);
    if (!available.length || (available.length !== desired.size && prepared.onlyAvailable !== true)) {
      throw Error('Не все товары доступны. Подтвердите перенос доступных позиций или проверьте список заново.');
    }
    for(const row of available) {
      const item=desired.get(row.sku);
      const rounded = Math.round(Math.ceil((item.quantity-1e-8)/row.step)*row.step*1000)/1000;
      if(row.kind!==item.kind || !Number.isFinite(row.target) || !Number.isFinite(row.step) || row.step<=0 ||
         (item.kind==='pack' && row.step!==1) || row.target!==Math.max(rounded,row.existing) ||
         row.target>Math.max(item.kind==='weight'?100000:1000,row.existing) || !Number.isFinite(row.existing))throw Error('Некорректное количество. Повторите проверку товаров.');
      if(currentQuantity(row.sku)!==row.existing)throw Error('Корзина изменилась после проверки. Проверьте товары ещё раз, чтобы сохранить ваши изменения.');
    }
    const changes=available.filter(row=>row.target>row.existing).map(row=>({goodId:row.sku,qnty:row.target,operationType:'increase',increment:{unit:row.kind==='weight'?'weight':'apiece',value:row.step}}));
    if(context().key!==ctx.key)throw Error('Адрес или магазин изменился. Повторите проверку.');
    if(changes.length)await request('/v2/carts/lite',{method:'PUT',query,headers:{'x-delivery-type':ctx.deliveryType},body:{items:changes}});
    // A successful HTTP response alone is not proof of a complete transfer.
    const confirmed=await readCart();
    if(context().key!==ctx.key)throw Error('Магазин или адрес изменился. Откройте корзину Магнита и проверьте добавленные товары.');
    const expected = new Map(cart);
    for(const row of available)expected.set(row.sku,row.target);
    if([...expected].some(([sku,quantity])=>(confirmed.get(sku)??0)!==quantity)) {
      throw Error('Не удалось подтвердить все количества после переноса. Проверьте корзину Магнита и повторите проверку.');
    }
    return {ok:true,complete:true,count:available.length,skipped:desired.size-available.length};
  } catch(error) {
    return {ok:false,error:error?.message || 'Не удалось перенести список. Повторите проверку.'};
  }
}
