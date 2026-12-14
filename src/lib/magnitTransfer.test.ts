import {describe,expect,it} from 'vitest';
import {buildMagnitTransfer,magnitTransferUrl,transferQuantity} from './magnitTransfer';
import {isCurrentProduct,orderText} from './magnit';
import type {ShoppingItem} from './types';

const product={sku:'12345',name:'Молоко 930мл',brand:'Марка',price:99,packSize:930,packUnit:'мл' as const,kind:'pack' as const,url:'https://magnit.ru/product/12345',rating:4.8,reviewCount:30,inStock:true,updatedAt:new Date().toISOString(),city:'Ульяновск',storeCode:'997309'};
const item:ShoppingItem={id:'a',name:'молоко',quantity:100,unit:'мл',category:'dairy',checked:false,haveAtHome:false,manual:true,recipeRefs:[],selectedProduct:product};
describe('пакет переноса в Магнит',()=>{
  it.each(['Средство для мытья посуды с имбирём 450мл','Печенье имбирное 240г','Имбирь маринованный 200г'])('исключает прежний ошибочный выбор %s из копирования и переноса',name=>{
    const saved={...item,name:'имбирь',quantity:10,unit:'г',selectedProduct:{...product,name}};
    expect(transferQuantity(saved,'Ульяновск','997309')).toBeNull();
    expect(orderText([saved],'Ульяновск','997309')).not.toContain(product.url);
    expect(()=>buildMagnitTransfer([saved],'Ульяновск','997309')).toThrow('Выберите товар');
  });
  it('сохраняет выбранный товар после 15 минут, без устаревшей цены',()=>{
    const selectedProduct={...product,updatedAt:new Date(Date.now()-900001).toISOString()};
    const stale={...item,selectedProduct};
    expect(isCurrentProduct(selectedProduct,'Ульяновск','997309')).toBe(false);
    expect(transferQuantity(stale,'Ульяновск','997309')).toBeGreaterThan(0);
    const list=buildMagnitTransfer([stale],'Ульяновск','997309');
    expect(list.items).toEqual([{sku:product.sku,name:product.name,kind:'pack',quantity:1}]);
    expect(orderText([stale],'Ульяновск','997309')).toContain(product.url);
  });
  it('продолжает отсеивать другой магазин, другой город, отсутствие и некорректный SKU',()=>{
    for (const fields of [{city:'Москва'},{storeCode:'000'},{inStock:false},{price:null},{sku:'?' }]) {
      const bad={...item,selectedProduct:{...product,...fields}};
      expect(transferQuantity(bad,'Ульяновск','997309')).toBeNull();
      expect(()=>buildMagnitTransfer([bad],'Ульяновск','997309')).toThrow('Выберите товар');
    }
  });
  it('объединяет один SKU до округления упаковок',()=>{
    const result=buildMagnitTransfer([item,{...item,id:'b'}],'Ульяновск','997309');
    expect(result.items).toHaveLength(1);expect(result.items[0].quantity).toBe(1);
  });
  it('не переносит купленное, опциональное и имеющееся дома',()=>{
    const result=buildMagnitTransfer([item,{...item,id:'b',haveAtHome:true},{...item,id:'c',optional:true},{...item,id:'d',checked:true}],'Ульяновск','997309');
    expect(result.items[0].quantity).toBe(1);
  });
  it('не создаёт молча неполный список при неизвестной цене',()=>{
    expect(()=>buildMagnitTransfer([item,{...item,id:'b',selectedProduct:undefined}],'Ульяновск','997309')).toThrow('Выберите товар');
  });
  it('вес передаётся в граммах, а данные находятся во фрагменте ссылки',()=>{
    const payload=buildMagnitTransfer([{...item,quantity:0.5,unit:'кг',selectedProduct:{...product,kind:'weight',packUnit:'г'}}],'Ульяновск','997309');
    expect(payload.items[0].quantity).toBe(500);
    const url=new URL(magnitTransferUrl(payload));
    expect(url.origin).toBe('https://magnit.ru');expect(url.search).toBe('');
    const encoded=url.hash.slice('#meal-planner='.length).replace(/-/g,'+').replace(/_/g,'/');
    expect(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))))).toEqual(payload);
  });
});
