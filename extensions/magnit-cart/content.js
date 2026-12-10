(() => {
  if(document.getElementById('ai-meal-planner-import'))return;
  let payload,prepared,busy=false;
  const host=document.createElement('div');host.id='ai-meal-planner-import';
  const root=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');style.textContent=`
    :host{all:initial;position:fixed;bottom:20px;right:20px;z-index:2147483646;width:min(420px,calc(100vw - 32px));font:14px/1.5 system-ui,sans-serif;color:#15251c}
    section{background:white;border:2px solid #287747;border-radius:20px;box-shadow:0 12px 60px #0004;padding:20px;max-height:70vh;overflow:auto}
    h2{margin:0 0 8px;font-size:19px}p{margin:8px 0}.muted{color:#57655c;font-size:12px}.error{color:#a72424}.good{color:#20603a}
    button{font:600 14px system-ui;cursor:pointer;border:1px solid #b5c7ba;border-radius:10px;padding:10px 14px;background:#fff;color:#164b2b;margin:4px 6px 0 0}
    button.primary{background:#236e40;color:white;border-color:#236e40}button:disabled{opacity:.5;cursor:wait}.row{padding:9px 0;border-bottom:1px solid #e8eee9}.row small{display:block;color:#57655c}.close{float:right;padding:0 6px;margin:0;font-size:20px}
    ul{padding-left:18px}.summary{font-weight:bold;font-size:16px}`;
  root.append(style);
  const panel=document.createElement('section');root.append(panel);
  const resume=document.createElement('button');resume.textContent='Продукты из планировщика · открыть';resume.hidden=true;root.append(resume);
  resume.addEventListener('click',()=>{resume.hidden=true;panel.hidden=false;});
  const make=(tag,text,className)=>{const element=document.createElement(tag);if(text)element.textContent=text;if(className)element.className=className;return element;};
  const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(n);
  const button=(text,action,primary=false)=>{const element=make('button',text,primary?'primary':'');element.disabled=busy;element.addEventListener('click',action);panel.append(element);return element;};
  const heading=()=>{
    panel.replaceChildren();
    const close=make('button','×','close');close.title='Закрыть панель и отменить перенос';
    close.addEventListener('click',()=>{if(!busy){void send({command:'pending',clear:true});host.remove();}});close.disabled=busy;
    panel.append(close,make('h2','Продукты из планировщика'));
    const hide=make('button','Свернуть панель');hide.addEventListener('click',()=>{panel.hidden=true;resume.hidden=false;});panel.append(hide);
  };
  const send=message=>chrome.runtime.sendMessage(message);
  const check=async()=>{
    if(busy)return;busy=true;heading();panel.append(make('p','Проверяем товары и текущую корзину Магнита…'));
    try{
      const result=await send({command:'prepare',payload});
      if(!result?.ok)throw Error(result?.error||'Страница не ответила. Обновите её и повторите.');
      prepared=result;busy=false;review();
    }catch(error){busy=false;heading();panel.append(make('p',error.message,'error'),make('p','Войдите в Магнит и выберите адрес доставки. Эта панель сохранит список при переходе между страницами.','muted'));button('Проверить товары',check,true);}
  };
  const review=()=>{
    heading();
    panel.append(make('p',`Ваш список: ${payload.city}. Магазин доставки: ${prepared.storeAddress||prepared.storeCode}.`,'muted'));
    if(prepared.storeCode!==payload.storeCode)panel.append(make('p','Для адреса доставки выбран другой магазин. Ниже — проверенные цены и наличие именно в нём.','muted'));
    let total=0;let blocked=0;
    for(const row of prepared.rows){
      const line=make('div',row.name,'row');
      if(row.error){blocked++;line.append(make('p',row.error,'error'));}
      else{
        total+=row.total;
        line.append(make('small',`${row.target.toLocaleString('ru-RU')} ${row.kind==='weight'?'г':'уп.'} в корзине · ${money(row.total)}`));
        if(row.existing)line.append(make('small',`Уже в корзине: ${row.existing} ${row.kind==='weight'?'г':'уп.'}`));
        const source=payload.items.filter(i=>i.sku===row.sku).reduce((s,i)=>s+i.quantity,0);
        if(row.quantity>source)line.append(make('small',`Количество округлено вверх до шага продажи: ${row.step} ${row.kind==='weight'?'г':'уп.'}`));
      }
      panel.append(line);
    }
    panel.append(make('p',`Проверенные позиции: ${money(total)}, без доставки`,'summary'));
    panel.append(make('p','Другие товары сохранятся. Для выбранных позиций установим количество не меньше указанного; повторный перенос не удвоит список. Оформление и оплата — в Магните.','muted'));
    if(blocked)panel.append(make('p',`${blocked} позиций недоступны. Исправьте их в планировщике: неполный список автоматически не переносится.`,'error'));
    else button('Добавить весь список в корзину',commit,true);
    button('Проверить заново',check);
  };
  const commit=async()=>{
    if(busy)return;busy=true;heading();panel.append(make('p','Переносим товары и проверяем результат. Не меняйте адрес доставки…'));
    try{
      const result=await send({command:'commit',payload,prepared});
      if(!result?.ok||!result.complete)throw Error(result?.error||'Результат не подтверждён. Проверьте корзину.');
      await send({command:'pending',clear:true});busy=false;heading();
      panel.append(make('p',`Готово: ${result.count} позиций подтверждены в корзине Магнита.`,'good'));
      button('Обновить корзину Магнита',()=>location.reload(),true);
    }catch(error){busy=false;heading();panel.append(make('p',error.message,'error'));button('Проверить товары заново',check,true);}
  };
  const start=async()=>{
    const prefix='#meal-planner=';
    if(location.hash.startsWith(prefix)){
      try{
        const encoded=location.hash.slice(prefix.length);
        if(encoded.length>150000)throw Error('Список слишком большой');
        const bytes=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        payload=JSON.parse(new TextDecoder().decode(bytes));
        if(payload.version!==1||!Array.isArray(payload.items)||payload.items.length>150)throw Error('Неверный формат списка');
        await send({command:'pending',payload});
        history.replaceState(history.state,'',location.pathname+location.search);
      }catch{payload=null;}
    }else payload=(await send({command:'pending'})).pendingMealPlanner;
    if(!payload||Date.now()-payload.createdAt>86400000)return;
    document.documentElement.append(host);await check();
  };
  window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#meal-planner=')&&!busy)void start();});
  void start();
})();
