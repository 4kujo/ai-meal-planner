import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, MapPin, RefreshCw, ShoppingBasket, Star } from 'lucide-react';
import { useAppStore } from '../lib/store';
import { fetchProducts, fetchStores, isCurrentProduct, isSelectedProduct, purchaseForProduct, type MagnitStore, type ProductResult } from '../lib/magnit';
import { fmtMoney } from '../lib/format';
import { matchesIngredient } from '../lib/productMatch.mjs';
import { Button, Card, EmptyState, Field, Select, TextInput } from '../components/ui';

export function StoresPage() {
  const profile = useAppStore(s=>s.profile);
  const updateProfile = useAppStore(s=>s.updateProfile);
  const shopping = useAppStore(s=>s.shopping);
  const selectProduct = useAppStore(s=>s.selectProduct);
  const [city,setCity] = useState(profile.city || 'Ульяновск');
  const [filter,setFilter] = useState('');
  const [stores,setStores] = useState<MagnitStore[]>([]);
  const [storeCode,setStoreCode] = useState('');
  const [results,setResults] = useState<Record<string,ProductResult>>({});
  const [errors,setErrors] = useState<Record<string,string>>({});
  const [loading,setLoading] = useState<string[]>([]);
  const [storeError,setStoreError] = useState('');
  const [findingStores,setFindingStores] = useState(false);
  const [clock,setClock] = useState(0);
  useEffect(()=>{const timer=setInterval(()=>setClock(c=>c+1),60000);return()=>clearInterval(timer);},[]);
  const generation = useRef(0);
  const storeGeneration = useRef(0);
  const items = shopping.items.filter(i=>!i.optional&&!i.haveAtHome&&!i.checked);
  const scope = `${profile.city}|${storeCode}`;
  const lastScope=useRef(scope);
  if(lastScope.current!==scope){generation.current++;lastScope.current=scope;}
  const activeStore = stores.find(s=>s.code===storeCode);
  const plan = useAppStore(s=>s.plans.find(p=>p.id===shopping.planId));
  const findStores = async(value=city) => {
    const ticket=++storeGeneration.current;
    generation.current++;
    setFindingStores(true);setStoreError('');setStores([]);setStoreCode('');setResults({});setErrors({});setLoading([]);
    updateProfile({city:value.trim()});
    try {
      const found=await fetchStores(value.trim());
      if(ticket!==storeGeneration.current)return;
      setStores(found);
      const previous=shopping.items.map(i=>i.selectedProduct).find(p=>p?.city===value.trim());
      const chosen=found.find(s=>s.code===profile.magnitStoreCode) ?? found.find(s=>s.code===previous?.storeCode) ?? found[0];
      setStoreCode(chosen?.code ?? '');
      updateProfile({magnitStoreCode:chosen?.code,magnitStoreAddress:chosen?.address});
      if(!found.length)setStoreError('В этом городе магазины не найдены. Проверьте название.');
    } catch(e){if(ticket===storeGeneration.current)setStoreError(e instanceof Error?e.message:'Источник недоступен');}
    finally{if(ticket===storeGeneration.current)setFindingStores(false);}
  };
  useEffect(()=>{void findStores(profile.city || 'Ульяновск');return()=>{generation.current++;storeGeneration.current++;};},[]);
  useEffect(()=>{setResults({});setErrors({});setLoading([]);},[scope]);
  const load = async(id:string) => {
    const item=items.find(i=>i.id===id);
    if(!item || !activeStore)return;
    const ticket=generation.current;
    setLoading(current=>[...current,id]);setErrors(current=>({...current,[id]:''}));
    try {
      const data=await fetchProducts(profile.city,activeStore.code,item);
      if(ticket!==generation.current)return;
      setResults(current=>({...current,[id]:data}));
      const current=useAppStore.getState().shopping.items.find(i=>i.id===id);
      if(!current || current.name!==item.name)return;
      const available=data.products.filter(p=>purchaseForProduct(p,current));
      selectProduct(id,available.find(p=>p.sku===current.selectedProduct?.sku) ?? available[0]);
    } catch(e){if(ticket===generation.current)setErrors(current=>({...current,[id]:e instanceof Error?e.message:'Каталог недоступен'}));}
    finally{if(ticket===generation.current)setLoading(current=>current.filter(x=>x!==id));}
  };
  const loadAll=async()=>{
    const ticket=generation.current;const ids=items.map(i=>i.id);let cursor=0;
    await Promise.all(Array.from({length:Math.min(2,ids.length)},async()=>{while(cursor<ids.length && ticket===generation.current)await load(ids[cursor++]);}));
  };
  const totals=useMemo(()=>{
    let total=0;let known=0;
    for(const item of items)if(isCurrentProduct(item.selectedProduct,profile.city,storeCode,item.name)){
      const math=purchaseForProduct(item.selectedProduct!,item);if(math){total+=math.totalCost;known++;}
    }
    return {total,known};
  },[shopping.items,profile.city,storeCode,clock]);
  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-widest text-brand-700">Продукты для вашего меню</p><h1 className="mt-2 font-display text-3xl font-semibold">Моя корзина в Магните</h1><p className="mt-2 text-sm text-ink-500">До трёх разных марок — подходящих по составу и проверенных по отзывам.</p></div><Link className="btn-outline" to="/shopping">Список ингредиентов</Link></div>
    <Card className="mb-6 p-5"><div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"><Field label="Ваш город"><TextInput aria-label="Город для Магнита" value={city} onChange={e=>setCity(e.target.value)} onKeyDown={e=>e.key==='Enter'&&void findStores()} placeholder="Введите город" /></Field><Button onClick={()=>void findStores()} disabled={findingStores||city.trim().length<2}><MapPin size={16}/>{findingStores?'Ищем магазины…':'Найти магазины'}</Button></div>
      {stores.length>0&&<div className="mt-4"><Field label="Магазин — цены и наличие относятся именно к нему"><Select aria-label="Магазин Магнит" value={storeCode} onChange={e=>{setStoreCode(e.target.value);updateProfile({magnitStoreCode:e.target.value,magnitStoreAddress:stores.find(s=>s.code===e.target.value)?.address});}}>{stores.map(s=><option key={s.code} value={s.code}>{s.address}</option>)}</Select></Field></div>}
      {storeError&&<p role="alert" className="mt-3 text-sm text-red-600">{storeError}</p>}
      <p className="mt-3 text-xs text-ink-500">Город сохраняется на этом устройстве. Цены загружаются из каталога magnit.ru; доставка может использовать другой магазин и итоговую стоимость.</p>
    </Card>
    {!items.length?<EmptyState emoji="🧺" title="Всё необходимое уже отмечено или список пуст" text="Добавьте продукты или утвердите меню. Товары «есть дома», купленные и опциональные исключены из этой корзины." action={<Link className="btn-primary" to="/plans">Моё меню</Link>}/>:<>
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 bg-brand-50 p-5"><div><p className="text-xs font-bold uppercase text-brand-700">{totals.known===items.length?'Стоимость выбранных товаров':'Подтверждённая часть корзины'}</p><p className="mt-1 font-display text-3xl font-semibold">{totals.known?fmtMoney(totals.total):'Нет данных'}</p><p className="mt-1 text-xs text-ink-500">{totals.known} из {items.length} позиций с актуальной ценой · без доставки</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!activeStore||loading.length>0} onClick={()=>void loadAll()}><RefreshCw size={15}/>{loading.length?'Подбираем марки…':'Подобрать марки для всех'}</Button><Link to="/delivery" className="btn-primary"><ShoppingBasket size={15}/>К заказу</Link></div></Card>
      {plan?.settings.budget && totals.total>plan.settings.budget ? <p role="alert" className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Выбранные товары превышают бюджет на {fmtMoney(totals.total-plan.settings.budget)}. Можно выбрать другую марку или изменить меню.</p> : null}
      <p className="mb-4 text-xs text-ink-500">Сначала проверяем соответствие ингредиенту, затем рейтинг с учётом числа оценок. Если подходящих марок меньше трёх, показываем найденные. Лучший вариант выбирается автоматически; его можно поменять.</p>
      <div className="mb-4"><TextInput aria-label="Поиск по списку покупок" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Найти продукт в списке…" /></div>
      <div className="space-y-5">{items.filter(i=>i.name.toLowerCase().replace(/ё/g,'е').includes(filter.toLowerCase().replace(/ё/g,'е'))).map(item=>{
        const result=results[item.id];const pending=loading.includes(item.id);
        const selected=isSelectedProduct(item.selectedProduct,profile.city,storeCode,item.name)?item.selectedProduct:undefined;
        const products=result?.products ?? (selected?[selected]:[]);
        return <Card key={item.id} className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-900/5 p-4"><div><h2 className="font-display text-xl font-semibold">{item.name}</h2><p className="text-xs text-ink-500">Нужно {item.quantity.toLocaleString('ru-RU')} {item.unit}</p></div><Button size="sm" variant="outline" disabled={!activeStore||pending} onClick={()=>void load(item.id)}>{pending?'Загружаем…':products.length?'Обновить варианты':'Подобрать марки'}</Button></div>
          {errors[item.id]&&<p role="alert" className="p-4 text-sm text-red-600">{errors[item.id]}</p>}
          {item.selectedProduct&&!matchesIngredient(item.name,item.selectedProduct.name)&&
            <p className="bg-amber-50 px-4 py-3 text-sm text-amber-900">Прежний товар «{item.selectedProduct.name}» не подходит для этого ингредиента. Мы исключили его из переноса. Нажмите «Подобрать марки», чтобы проверить другие варианты.</p>}
          {products.length>0?<div className="grid gap-3 p-4 md:grid-cols-3">{products.map((p,index)=>{
            const math=purchaseForProduct(p,item);const picked=selected?.sku===p.sku;
            const fresh=isCurrentProduct(p,profile.city,storeCode);
            return <div key={p.sku} className={`flex flex-col rounded-2xl border-2 p-4 ${picked?'border-brand-600 bg-brand-50/50':'border-ink-900/5'}`}><div className="flex justify-between gap-2"><span className="text-xs font-extrabold text-brand-700">{index+1}. {p.brand || 'Марка не указана'}</span><span className="flex items-center gap-1 text-xs font-bold"><Star size={12}/>{p.rating?.toFixed(1)??'—'}</span></div><h3 className="mt-3 text-sm font-bold">{p.name}</h3><p className="mt-2 text-xs text-ink-500">{p.reviewCount} отзывов · {p.ratingCount??0} оценок</p><p className="mt-3 text-lg font-extrabold">{p.price===null?'Нет данных':fresh?fmtMoney(p.price):'Цена требует проверки'} <span className="text-xs font-medium text-ink-500">/ {p.kind==='weight'?'кг':'уп.'}</span></p><p className="mt-1 text-xs text-ink-500">{p.kind==='pack'?`${p.packSize} ${p.packUnit} · ${math?.packsNeeded??'—'} уп. к покупке`:`К покупке: ${item.quantity} ${item.unit}`}</p><p className="mt-1 text-sm font-bold">{fresh&&math?`Итого ${fmtMoney(math.totalCost)}`:picked?'Проверим цену при переносе':'Обновите варианты'}</p><p className="mt-2 text-[11px] text-ink-400">Обновлено {new Date(p.updatedAt).toLocaleString('ru-RU',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})}</p><div className="mt-auto flex flex-wrap items-center gap-2 pt-4"><Button size="sm" variant={picked?'soft':'outline'} disabled={!math||!fresh} onClick={()=>selectProduct(item.id,p)}>{picked?<><Check size={13}/>В корзине</>:'Выбрать'}</Button><a className="text-xs font-bold text-brand-700" href={p.url} target="_blank" rel="noopener noreferrer" title="Открыть товар в Магните"><ExternalLink size={14}/></a></div></div>;
          })}</div>:!pending&&<p className="p-4 text-sm text-ink-500">{result?.message??'Конкретный товар пока не выбран. Цена неизвестна.'}</p>}
          <div className="border-t border-ink-900/5 px-4 py-3"><a className="text-xs font-bold text-brand-700" href={`https://magnit.ru/search?term=${encodeURIComponent(item.name)}`} target="_blank" rel="noopener noreferrer">Посмотреть в каталоге Магнита ↗</a></div>
        </Card>;
      })}</div>
    </>}
  </div>;
}
