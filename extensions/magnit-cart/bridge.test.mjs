import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {magnitBridge} from './bridge.mjs';

let state,carts,request,payload,details,address;
beforeEach(()=>{
  state={$scurrentStore:{externalId:{storeCode:'997309'},address:'г Ульяновск'},$srequestShopType:'dostavka',$scurrentCatalogType:'3',$scurrentServiceType:'dostavka',$scurrentStoreDeliveryType:'delivery'};
  address={id:'address'};
  carts=[{id:'cart',service:'dostavka',storeCode:'997309',deliveryType:'delivery',addressId:'address',items:[{goodId:'111',qnty:1},{goodId:'999',qnty:3}]}];
  details={111:{id:'111',storeCode:'997309',name:'Молоко',quantity:20,price:9999,weighted:{isWeighted:false}},222:{id:'222',storeCode:'997309',name:'Фарш',quantity:7000,weighted:{isWeighted:true,step:600,unitPrice:35999}}};
  request=vi.fn(async(path,options)=>{
    if(path==='/v1/carts' && options.method==='GET')return structuredClone({carts});
    if(path==='/v2/carts/lite'){
      if(!carts.length)carts.push({...options.query,deliveryType:'delivery',addressId:address.id,items:[]});
      for(const row of options.body.items){const existing=carts[0].items.find(i=>i.goodId===row.goodId);if(existing)existing.qnty=row.qnty;else carts[0].items.push({goodId:row.goodId,qnty:row.qnty});}
      return structuredClone({carts});
    }
    return structuredClone(details[path.split('/')[3]]);
  });
  vi.stubGlobal('location',{origin:'https://magnit.ru'});
  vi.stubGlobal('window',{useNuxtApp:()=>({payload:{state},$omniWebTransport:request,$pinia:{_s:new Map([['customerAddress',{get activeAddress(){return address;}}]])}})});
  payload={version:1,id:'abcde12345',createdAt:Date.now(),city:'Ульяновск',storeCode:'997309',items:[{sku:'111',kind:'pack',name:'Молоко',quantity:2},{sku:'222',kind:'weight',name:'Фарш',quantity:500}]};
});
afterEach(()=>vi.unstubAllGlobals());
const writes=()=>request.mock.calls.filter(([path,options])=>options?.method==='PUT');

describe('перенос корзины в сессии Магнита',()=>{
  it('использует активную экспресс-доставку Магнита вместо старых настроек Nuxt',async()=>{
    const shop={storeCode:'730185',shopType:'express',storeType:'MM',catalogType:'2',service:'express',deliveryType:'delivery'};
    const app=window.useNuxtApp();
    app.$ecomStoreHost={request:{value:shop},detail:{value:{address:'Старый магазин',externalId:{storeCode:'997309'}}}};
    window.useNuxtApp=()=>app;
    state.$scurrentStoreDeliveryType='pickup';
    for (const product of Object.values(details))product.storeCode=shop.storeCode;
    carts=[];
    const preview=await magnitBridge('prepare',payload);
    expect(preview).toMatchObject({ok:true,storeCode:'730185',storeAddress:''});
    expect(request.mock.calls[1]).toMatchObject(['/v2/goods/111/stores/730185',
      {query:{storetype:'express',catalogtype:'2'},headers:{'x-service':'express','x-store-code':'730185'}}]);
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(true);
    expect(writes()[0][1].query).toEqual({service:'express',storeCode:'730185'});
  });
  it('терпеливо ждёт новый магазин и адрес, не запрашивая старую корзину',async()=>{
    vi.useFakeTimers();
    try {
      const app=window.useNuxtApp();
      const customer=app.$pinia._s.get('customerAddress');
      customer.loadingState={addressList:true};
      const current={value:null};
      app.$ecomStoreHost={request:current};
      window.useNuxtApp=()=>app;
      const waiting=magnitBridge('prepare',payload);
      await vi.advanceTimersByTimeAsync(500);
      expect(request).not.toHaveBeenCalled();
      current.value={storeCode:'997309',shopType:'dostavka',catalogType:'2',service:'dostavka',deliveryType:'delivery'};
      await vi.advanceTimersByTimeAsync(500);
      expect(request).not.toHaveBeenCalled();
      customer.loadingState.addressList=false;
      await vi.advanceTimersByTimeAsync(300);
      const preview=await waiting;
      expect(preview.ok).toBe(true);
      current.value.deliveryType='pickup';
      expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
      expect(writes()).toHaveLength(0);
    } finally {vi.useRealTimers();}
  });
  it('не полагается на старые ключи при наличии нового магазина без Nuxt state',async()=>{
    const app=window.useNuxtApp();
    app.payload={};
    app.$ecomStoreHost={request:{storeCode:'997309',shopType:'dostavka',catalogType:2,service:'dostavka',deliveryType:'delivery'}};
    window.useNuxtApp=()=>app;
    const preview=await magnitBridge('prepare',payload);
    expect(preview.ok).toBe(true);
    expect(preview.rows.every(row=>!row.error)).toBe(true);
    app.$ecomStoreHost.request.storeCode='730185';
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    expect(writes()).toHaveLength(0);
  });
  it('читает общий список корзин, создаёт первую и подтверждает добавление чтением',async()=>{
    carts=[];
    const preview=await magnitBridge('prepare',payload);
    expect(preview.rows.map(row=>row.existing)).toEqual([0,0]);
    expect(await magnitBridge('commit',payload,preview)).toMatchObject({ok:true,count:2,skipped:0});
    expect(request.mock.calls.filter(([path])=>path.includes('/carts')).map(([path,options])=>options.method+' '+path))
      .toEqual(['GET /v1/carts','GET /v1/carts','PUT /v2/carts/lite','GET /v1/carts']);
    expect(writes()[0][1].query).toEqual({service:'dostavka',storeCode:'997309'});
  });
  it('дожидается адреса перед первым запросом',async()=>{
    vi.useFakeTimers();
    try {
      address=null;
      const preview=magnitBridge('prepare',payload);
      await vi.advanceTimersByTimeAsync(800);
      expect(request).not.toHaveBeenCalled();
      address={id:'address'};
      await vi.advanceTimersByTimeAsync(300);
      expect((await preview).ok).toBe(true);
    } finally {vi.useRealTimers();}
  });
  it.each([401,403,429,503])('различает HTTP %s и скрывает внутренние детали запроса',async status=>{
    request.mockRejectedValueOnce({response:{status},message:'private details'});
    const result=await magnitBridge('prepare',payload);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('HTTP '+status);
    expect(result.error.includes('Войдите')).toBe(status===401);
    expect(result.error).not.toContain('private details');
    expect(writes()).toHaveLength(0);
  });
  it('не принимает неожиданный ответ за пустую корзину или выход из аккаунта',async()=>{
    for (const body of [null,{}, {items:[]},{carts:null},{carts:[],error:'broken'}]) {
      request.mockResolvedValueOnce(body);
      const result=await magnitBridge('prepare',payload);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('/v1/carts');
      expect(result.error).not.toContain('Войдите');
    }
    expect(writes()).toHaveLength(0);
  });
  it('не меняет корзину другого адреса или с неоднозначным составом',async()=>{
    const preview=await magnitBridge('prepare',payload);
    carts[0].addressId='elsewhere';
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    carts[0].addressId='address';
    carts.push(structuredClone(carts[0]));
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    carts.pop();
    carts[0].items.push({goodId:'111',qnty:5});
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    expect(writes()).toHaveLength(0);
  });
  it('использует магазин доставки при несовпадении с магазином планировщика',async()=>{
    state.$scurrentStore.externalId.storeCode='730185';
    details[111].storeCode='730185';
    const preview=await magnitBridge('prepare',payload);
    expect(preview.rows[0]).toMatchObject({sku:'111',existing:0});
    expect(preview.rows[1].error).toBeTruthy();
    expect(request.mock.calls[1][0]).toBe('/v2/goods/111/stores/730185');
    expect(writes()).toHaveLength(0);
  });
  it('по отдельному подтверждению отправляет только доступные товары',async()=>{
    details[222].quantity=0;
    const preview=await magnitBridge('prepare',payload);
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    expect(writes()).toHaveLength(0);
    const result=await magnitBridge('commit',payload,{...preview,onlyAvailable:true});
    expect(result).toMatchObject({ok:true,count:1,skipped:1});
    expect(writes()[0][1].body.items.map(row=>row.goodId)).toEqual(['111']);
    details[111].quantity=0;
    const none=await magnitBridge('prepare',payload);
    expect((await magnitBridge('commit',payload,{...none,onlyAvailable:true})).ok).toBe(false);
    expect(writes()).toHaveLength(1);
  });
  it('замечает лишнее количество или исчезновение постороннего товара после записи',async()=>{
    const preview=await magnitBridge('prepare',payload);
    for (const bad of [[{goodId:'111',qnty:2},{goodId:'222',qnty:600}],
        [{goodId:'111',qnty:4},{goodId:'222',qnty:600},{goodId:'999',qnty:3}]]) {
      request.mockResolvedValueOnce(structuredClone({carts})).mockResolvedValueOnce({})
        .mockResolvedValueOnce({carts:[{...carts[0],items:bad}]});
      expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    }
  });
  it.each(['express','dostavka'])('распознаёт каталог доставки %s и проверяет товары в нём',async service=>{
    state.$srequestShopType=service;state.$scurrentServiceType=service;
    carts[0].service=service;
    const preview=await magnitBridge('prepare',payload);
    expect(preview.ok).toBe(true);expect(preview.rows.every(row=>!row.error)).toBe(true);
    const goods=request.mock.calls.filter(([path])=>path.startsWith('/v2/goods/'));
    expect(goods).toHaveLength(2);
    for(const [,options] of goods) expect(options.query).toEqual({storetype:service,catalogtype:'3'});
    expect(writes()).toHaveLength(0);
  });
  it('проверяет живые товары, округляет вес до шага и сохраняет чужие позиции',async()=>{
    const preview=await magnitBridge('prepare',payload);
    expect(preview.ok).toBe(true);expect(writes()).toHaveLength(0);
    expect(preview.rows.find(i=>i.sku==='222')).toMatchObject({quantity:600,step:600,total:215.99});
    const result=await magnitBridge('commit',payload,preview);
    expect(result).toMatchObject({ok:true,complete:true,count:2});
    expect(carts[0].items).toEqual([{goodId:'111',qnty:2},{goodId:'999',qnty:3},{goodId:'222',qnty:600}]);
    expect(writes()[0][1].headers['x-delivery-type']).toBe('delivery');
  });
  it('повторный перенос не удваивает количество',async()=>{
    await magnitBridge('commit',payload,await magnitBridge('prepare',payload));
    await magnitBridge('commit',payload,await magnitBridge('prepare',payload));
    expect(writes()).toHaveLength(1);expect(carts[0].items[0].qnty).toBe(2);
  });
  it('не меняет корзину, если товара нет в наличии',async()=>{
    details[222].quantity=0;
    const preview=await magnitBridge('prepare',payload);
    expect(preview.rows.some(row=>row.error)).toBe(true);
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);expect(writes()).toHaveLength(0);
  });
  it('смена адреса, магазина или количества требует новой проверки',async()=>{
    const preview=await magnitBridge('prepare',payload);
    address.id='another';expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    address.id='address';state.$scurrentCatalogType='1';expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    state.$scurrentCatalogType='3';
    address.id='address';state.$scurrentStore.externalId.storeCode='000';expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    state.$scurrentStore.externalId.storeCode='997309';carts[0].items[0].qnty=5;expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    expect(writes()).toHaveLength(0);
  });
  it('не сообщает успех только по HTTP 200 без фактических количеств',async()=>{
    const preview=await magnitBridge('prepare',payload);
    request.mockImplementation(async(path,options)=>path==='/v1/carts'?structuredClone({carts}):{carts:[]});
    const result=await magnitBridge('commit',payload,preview);
    expect(result.ok).toBe(false);expect(result.error).toContain('подтвердить');
  });
  it('просроченная проверка и самовывоз не отправляют запрос записи',async()=>{
    const preview=await magnitBridge('prepare',payload);preview.checkedAt=Date.now()-121000;
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    state.$scurrentStoreDeliveryType='pickup';
    vi.useFakeTimers();
    try {
      const check=magnitBridge('prepare',payload);
      await vi.advanceTimersByTimeAsync(6100);
      expect((await check).ok).toBe(false);
    } finally {vi.useRealTimers();}
    expect(writes()).toHaveLength(0);
  });
});
