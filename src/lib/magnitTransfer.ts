import type { ShoppingItem } from './types';
import { isSelectedProduct, purchaseForProduct } from './magnit';

export interface MagnitTransfer {
  version: 1;
  id: string;
  createdAt: number;
  city: string;
  storeCode: string;
  items: {sku:string;name:string;kind:'pack'|'weight';quantity:number}[];
}

// A selected SKU stays useful after the catalogue quote expires. Only its
// quantity goes to the extension, which verifies stock and price for delivery.
export function transferQuantity(item: ShoppingItem, city: string, storeCode?: string) {
  const p=item.selectedProduct;
  if(!isSelectedProduct(p,city,storeCode,item.name) || !/^\d{1,20}$/.test(p.sku))return null;
  const math=purchaseForProduct(p,item);
  if(!math)return null;
  const amount=p.kind==='weight'?math.neededInPackUnits:math.neededInPackUnits/p.packSize;
  return Number.isFinite(amount)&&amount>0?amount:null;
}

export function buildMagnitTransfer(items: ShoppingItem[], city: string, storeCode?: string): MagnitTransfer {
  const wanted=items.filter(item=>!item.haveAtHome&&!item.checked&&!item.optional);
  if(!wanted.length)throw Error('Нет товаров для переноса');
  if(!storeCode)throw Error('Сначала выберите магазин Магнита');
  const grouped=new Map<string,MagnitTransfer['items'][number]>();
  for(const item of wanted){
    const product=item.selectedProduct;
    const quantity=transferQuantity(item,city,storeCode);
    if(!product || quantity===null)throw Error(`Выберите товар и проверьте количество — ${item.name}`);
    const existing=grouped.get(product.sku);
    if(existing && existing.kind!==product.kind)throw Error('Один товар указан в разных единицах');
    grouped.set(product.sku,{sku:product.sku,name:product.name,kind:product.kind,quantity:quantity+(existing?.quantity??0)});
  }
  if(grouped.size>150)throw Error('За один перенос можно отправить до 150 разных товаров');
  return {version:1,id:crypto.randomUUID(),createdAt:Date.now(),city,storeCode,items:[...grouped.values()].map(item=>({...item,quantity:item.kind==='pack'?Math.ceil(item.quantity-1e-8):Math.round(item.quantity*1000)/1000}))};
}

export function magnitTransferUrl(payload: MagnitTransfer) {
  const bytes=new TextEncoder().encode(JSON.stringify(payload));
  const encoded=btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  if(encoded.length>150000)throw Error('Слишком большой список для переноса');
  return 'https://magnit.ru/ecom/cart#meal-planner='+encoded;
}
