import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCopy, ExternalLink, ShoppingBasket } from 'lucide-react';
import { useAppStore } from '../lib/store';
import { isCurrentProduct, orderText, purchaseForProduct } from '../lib/magnit';
import { fmtMoney } from '../lib/format';
import { buildMagnitTransfer, magnitTransferUrl, transferQuantity } from '../lib/magnitTransfer';
import { Button, Card } from '../components/ui';

export function DeliveryPage() {
  const items=useAppStore(s=>s.shopping.items);
  const city=useAppStore(s=>s.profile.city);
  const storeCode=useAppStore(s=>s.profile.magnitStoreCode);
  const toast=useAppStore(s=>s.pushToast);
  const [checked,setChecked]=useState<string[]>([]);
  const [allowPartial,setAllowPartial]=useState(false);
  const [,refresh]=useState(0);
  useEffect(()=>{const timer=setInterval(()=>refresh(value=>value+1),60000);return()=>clearInterval(timer);},[]);
  const wanted=items.filter(i=>!i.haveAtHome&&!i.optional&&!i.checked);
  const prepared=wanted.filter(i=>transferQuantity(i,city,storeCode)!==null);
  const missing=wanted.filter(i=>transferQuantity(i,city,storeCode)===null);
  const stale=prepared.some(i=>!isCurrentProduct(i.selectedProduct,city,storeCode));
  const next=prepared.find(i=>!checked.includes(i.id));
  const total=stale?null:prepared.reduce((s,i)=>s+(purchaseForProduct(i.selectedProduct!,i)?.totalCost??0),0);
  const copy=async()=>{
    try {await navigator.clipboard.writeText(orderText(items,city,storeCode));toast('success','Названия товаров, упаковки и ссылки скопированы');}
    catch {toast('error','Не удалось скопировать список. Разрешите копирование в браузере.');}
  };
  const transferUrl=()=>magnitTransferUrl(buildMagnitTransfer(allowPartial?prepared:items,city,storeCode));
  const transfer=()=>{
    try {window.open(transferUrl(),'_blank','noopener,noreferrer');}
    catch(error){toast('error',error instanceof Error?error.message:'Не удалось подготовить перенос');}
  };
  const copyTransfer=async()=>{
    try {await navigator.clipboard.writeText(transferUrl());toast('success','Ссылка скопирована — откройте её в Chrome с расширением');}
    catch(error){toast('error',error instanceof Error?error.message:'Не удалось скопировать ссылку');}
  };
  return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
    <Link className="text-sm font-bold text-brand-700" to="/stores">← К выбору марок</Link>
    <h1 className="mt-4 font-display text-3xl font-semibold">Заказ продуктов</h1>
    <p className="mt-2 text-sm text-ink-500">Все выбранные товары и количества упаковок под рукой.</p>
    <Card className="mt-6 border-2 border-brand-200 bg-brand-50 p-5">
      <h2 className="font-display text-xl font-semibold">Весь список — в доставку Магнита</h2>
      <p className="mt-2 text-sm text-ink-600">Расширение для Chrome проверит наличие и цены для вашего адреса, затем предложит добавить весь список или только доступные товары. Уже добавленные количества засчитываются, другие товары сохраняются.</p>
      {prepared.length>0&&prepared.length<wanted.length&&<label className="mt-3 flex items-start gap-2 text-sm"><input className="mt-1 accent-green-700" type="checkbox" checked={allowPartial} onChange={event=>setAllowPartial(event.target.checked)}/><span>Перенести только готовые {prepared.length} из {wanted.length} позиций. Остальные останутся в планировщике.</span></label>}
      <div className="mt-4 flex flex-wrap gap-2"><Button onClick={transfer} disabled={!prepared.length||(!allowPartial&&prepared.length!==wanted.length)}><ShoppingBasket size={16}/>{allowPartial&&prepared.length<wanted.length?`Перенести выбранные (${prepared.length})`:'Перенести весь список в Магнит'}</Button><Button variant="outline" onClick={copyTransfer} disabled={!prepared.length||(!allowPartial&&prepared.length!==wanted.length)}><ClipboardCopy size={15}/>Скопировать ссылку для Chrome</Button><a className="btn-outline" href={`${import.meta.env.BASE_URL}magnit-cart-extension.zip`} download>Скачать расширение для Chrome</a></div>
      {stale&&<p className="mt-3 text-sm text-brand-800">Часть цен устарела. Марки сохранены. Можно сразу перейти в Магнит и проверить цены для адреса доставки.</p>}
      <p className="mt-3 text-xs text-ink-500">Ссылку переноса нужно открыть в Chrome с установленным расширением. Если планировщик открыт в другом браузере, скопируйте ссылку и вставьте её в Chrome — заново составлять меню не нужно.</p>
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-bold text-brand-800">Как подключить расширение — один раз</summary><ol className="mt-3 list-decimal space-y-2 pl-5"><li>Скачайте архив расширения и распакуйте в отдельную папку.</li><li>В Chrome откройте <code>chrome://extensions/</code> и включите «Режим разработчика».</li><li>Нажмите «Загрузить распакованное расширение» и выберите папку с <code>manifest.json</code>.</li><li>Если расширение уже установлено, замените файлы в его папке и нажмите ↻ на карточке в <code>chrome://extensions/</code>.</li><li>Нажмите кнопку переноса выше. В Магните войдите в аккаунт, выберите адрес доставки и подтвердите добавление списка в появившейся панели.</li></ol><p className="mt-3 text-xs text-ink-500">Расширение работает только на magnit.ru. Пароли и токены не передаются планировщику. Оформление заказа и оплата остаются на стороне Магнита.</p></details>
    </Card>
    <Card className="mt-6 p-5"><p className="text-sm font-bold">{prepared.length} из {wanted.length} позиций готовы · {total===null?'Цены проверим в Магните':prepared.length?fmtMoney(total):'Нет подтверждённых цен'}</p><p className="mt-2 text-xs text-ink-500">{city} · сумма без доставки. При выборе адреса доставки Магнит может изменить магазин, наличие и цены.</p><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={copy}><ClipboardCopy size={15}/>Скопировать заказ</Button><a className="btn-primary" href="https://magnit.ru/" target="_blank" rel="noopener noreferrer"><ShoppingBasket size={15}/>Открыть Магнит</a></div></Card>
    {prepared.length<wanted.length&&<p role="alert" className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Нужно подобрать товары или проверить количество для следующих ингредиентов — {missing.map(item=>item.name).join(', ')}. <Link className="font-bold underline" to="/stores">Вернуться к подбору</Link></p>}
    <p className="mt-4 text-sm text-ink-500">Резервный способ без расширения: скопируйте список или откройте карточки ниже. При переносе через расширение добавлять каждую позицию вручную не нужно.</p>
    {next&&<a className="btn-outline mt-4" href={next.selectedProduct!.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>Открыть следующий товар: {next.name}</a>}
    <div className="mt-5 space-y-3">{prepared.map(item=>{
      const p=item.selectedProduct!;const math=purchaseForProduct(p,item)!;
      return <Card key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><label className="flex flex-1 items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-green-700" checked={checked.includes(item.id)} onChange={e=>setChecked(current=>e.target.checked?[...current,item.id]:current.filter(id=>id!==item.id))}/><span><span className="block text-sm font-bold">{p.name}</span><span className="mt-1 block text-xs text-ink-500">{math.packsNeeded!==null?`${math.packsNeeded} уп. × ${p.packSize} ${p.packUnit}`:`${math.neededInPackUnits} г`} · {isCurrentProduct(p,city,storeCode)?fmtMoney(math.totalCost):'Цена уточнится в Магните'}</span></span></label><a className="btn-outline btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">Открыть товар ↗</a></Card>;
    })}</div>
    {!wanted.length&&<p className="mt-6 text-sm text-ink-500">Нет товаров к заказу. Создайте меню или добавьте продукты в список покупок.</p>}
  </div>;
}
