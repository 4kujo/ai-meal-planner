import type { MagnitProduct, ShoppingItem } from './types';
import { calculatePurchase } from './prices';
import { toBaseMeasure } from './catalog';
import { isFoodProduct, matchesIngredient } from './productMatch.mjs';
export interface MagnitStore { code: string; type: string; address: string; city: string; delivery: boolean }
export interface ProductResult { products: MagnitProduct[]; updatedAt: string; message?: string }
const endpoint = (import.meta.env.VITE_MAGNIT_ENDPOINT as string | undefined) || '/api/magnit';
async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(endpoint + path, { ...init, signal: AbortSignal.timeout(60000) });
  if(!(res.headers.get('content-type') ?? '').includes('application/json')) throw new Error('Сервис каталога недоступен. Запустите сайт с сервером Магнита.');
  const data = await res.json();
  if(!res.ok || data.error) throw new Error(data.error ?? 'Не удалось получить каталог Магнита');
  return data;
}
export async function fetchStores(city: string) { return (await json<{stores:MagnitStore[]}>(`/stores?city=${encodeURIComponent(city)}`)).stores; }
export async function fetchProducts(city: string, storeCode: string, item: ShoppingItem) {
  const result=await json<ProductResult>('/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({city,storeCode,name:item.name,category:item.category})});
  const products=result.products.filter(p=>matchesIngredient(item.name,p.name));
  return {...result,products};
}
export function purchaseForProduct(product: MagnitProduct, item: Pick<ShoppingItem,'quantity'|'unit'|'category'>) {
  if(product.price===null || product.inStock===false) return null;
  if(product.kind==='pack' && !(product.packSize>0)) return null;
  if(item.unit==='уп.' && product.kind!=='pack') return null;
  const needed = item.unit==='уп.'
    ? {value:item.quantity*product.packSize,unit:product.packUnit}
    : toBaseMeasure(item.quantity,item.unit,item.category,product.name);
  return calculatePurchase({id:product.sku,name:product.name,category:item.category,kind:product.kind,demoPrice:0},
    product.kind==='pack'?{packSize:product.packSize,packUnit:product.packUnit}:null,
    needed,product.price);
}
export function isSelectedProduct(product: MagnitProduct | undefined, city: string, storeCode?: string, ingredient?: string): product is MagnitProduct {
  const normalize=(value:string)=>value.trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
  return Boolean(product?.city && normalize(product.city)===normalize(city) && storeCode &&
    product.storeCode===storeCode && product.inStock && product.price!==null && product.price>0 &&
    (ingredient===undefined ? isFoodProduct(product.name) : matchesIngredient(ingredient,product.name)));
}
export function isCurrentProduct(product: MagnitProduct | undefined, city: string, storeCode?: string, ingredient?: string) {
  if(!isSelectedProduct(product,city,storeCode,ingredient))return false;
  const age=Date.now()-Date.parse(product.updatedAt);
  return age>=0 && age<15*60*1000;
}
export function orderText(items: ShoppingItem[], city: string, storeCode?: string) {
  return items.filter(i=>!i.haveAtHome&&!i.optional&&!i.checked).map(i=>{
    const p=i.selectedProduct;
    if(!isSelectedProduct(p,city,storeCode,i.name)) return `${i.name}: ${i.quantity} ${i.unit} — товар нужно выбрать`;
    const math=purchaseForProduct(p,i);
    if(!math) return `${i.name}: ${i.quantity} ${i.unit} — нужно уточнить размер упаковки / выбрать товар`;
    return `${p.name} — ${math.packsNeeded !== null ? `${math.packsNeeded} уп.` : `${math.neededInPackUnits} г`}\n${p.url}`;
  }).join('\n\n');
}
