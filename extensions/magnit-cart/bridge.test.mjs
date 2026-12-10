import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {magnitBridge} from './bridge.mjs';

let state,carts,request,payload,details,address;
beforeEach(()=>{
  state={$scurrentStore:{externalId:{storeCode:'997309'},address:'г Ульяновск'},$srequestShopType:'dostavka',$scurrentCatalogType:'3',$scurrentServiceType:'dostavka',$scurrentStoreDeliveryType:'delivery'};
  address={id:'address'};
  carts=[{id:'cart',service:'dostavka',storeCode:'997309',deliveryType:'delivery',addressId:'address',items:[{goodId:'111',qnty:1},{goodId:'999',qnty:3}]}];
  details={111:{id:'111',storeCode:'997309',name:'Молоко',quantity:20,price:9999,weighted:{isWeighted:false}},222:{id:'222',storeCode:'997309',name:'Фарш',quantity:7000,weighted:{isWeighted:true,step:600,unitPrice:35999}}};
  request=vi.fn(async(path,options)=>{
    if(path==='/v1/carts/lite')return structuredClone({carts});
    if(path==='/v2/carts/lite'){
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
    request.mockImplementation(async(path,options)=>path==='/v1/carts/lite'?structuredClone({carts}):{carts:[]});
    const result=await magnitBridge('commit',payload,preview);
    expect(result.ok).toBe(false);expect(result.error).toContain('подтвердить');
  });
  it('просроченная проверка и самовывоз не отправляют запрос записи',async()=>{
    const preview=await magnitBridge('prepare',payload);preview.checkedAt=Date.now()-121000;
    expect((await magnitBridge('commit',payload,preview)).ok).toBe(false);
    state.$scurrentStoreDeliveryType='pickup';expect((await magnitBridge('prepare',payload)).ok).toBe(false);
    expect(writes()).toHaveLength(0);
  });
});
