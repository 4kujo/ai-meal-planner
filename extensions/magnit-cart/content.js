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
    panel.replaceChildren();panel.scrollTop=0;
    const close=make('button','×','close');close.title='Закрыть панель и отменить перенос';
    close.addEventListener('click',async()=>{
      if(busy)return;
      try{
        if(payload?.id)await clearPending();
        host.remove();
      }catch{panel.append(make('p','Не удалось отменить перенос. Обновите страницу.','error'));}
    });close.disabled=busy;
    panel.append(close,make('h2','Продукты из планировщика'));
    panel.append(make('small','Расширение '+chrome.runtime.getManifest().version+' · ','muted'));
    const hide=make('button','Свернуть панель');hide.addEventListener('click',()=>{panel.hidden=true;resume.hidden=false;});panel.append(hide);
  };
  const send=message=>chrome.runtime.sendMessage(message);
  const clearPending=async()=>{
    const result=await send({command:'pending',clear:true,id:payload.id});
    if(result?.error)throw Error(result.error);
  };
  const check=async()=>{
    if(busy)return;busy=true;heading();panel.append(make('p','Проверяем товары и текущую корзину Магнита…'));
    try{
      const result=await send({command:'prepare',payload});
      if(!result?.ok)throw Error(result?.error||'Страница не ответила. Обновите её и повторите.');
      prepared=result;busy=false;review();
    }catch(error){busy=false;heading();panel.append(make('p',error.message,'error'),make('p','Список сохранён на сутки. После выбора адреса можно вернуться в корзину и повторить проверку.','muted'));button('Проверить товары',check,true);}
  };
  const review=()=>{
    heading();
    panel.append(make('p',`Ваш список: ${payload.city}. Магазин доставки: ${prepared.storeAddress||prepared.storeCode}.`,'muted'));
    if(prepared.storeCode!==payload.storeCode)panel.append(make('p','Для адреса доставки выбран другой магазин. Ниже — проверенные цены и наличие именно в нём.','muted'));
    const skipped=prepared.rows.filter(row=>row.error);
    const available=prepared.rows.filter(row=>!row.error);
    const total=available.reduce((sum,row)=>sum+row.total,0);
    panel.append(make('p',`Доступно ${available.length} из ${prepared.rows.length} · ${money(total)} без доставки`,'summary'));
    if(skipped.length)panel.append(make('p',`Не пройдут в корзину — ${skipped.length}. Причины указаны ниже. Можно перенести только доступные товары.`,'error'));
    panel.append(make('p','Учтём уже добавленное количество. Другие товары останутся в корзине. Оформление и оплата — в Магните.','muted'));
    if(available.length)button(skipped.length?`Добавить только доступные (${available.length} из ${prepared.rows.length})`:'Добавить весь список в корзину',()=>commit(skipped.length>0),true);
    button('Проверить заново',check);
    for(const row of [...skipped,...available]){
      const line=make('div',row.name,'row');
      if(row.error){line.append(make('p',row.error,'error'));}
      else{
        line.append(make('small',`${row.target.toLocaleString('ru-RU')} ${row.kind==='weight'?'г':'уп.'} в корзине · ${money(row.total)}`));
        if(row.existing)line.append(make('small',`Уже в корзине: ${row.existing} ${row.kind==='weight'?'г':'уп.'}`));
        const source=payload.items.filter(i=>i.sku===row.sku).reduce((s,i)=>s+i.quantity,0);
        if(row.quantity>source)line.append(make('small',`Количество округлено вверх до шага продажи: ${row.step} ${row.kind==='weight'?'г':'уп.'}`));
      }
      panel.append(line);
    }
  };
  const commit=async onlyAvailable=>{
    if(busy)return;busy=true;heading();panel.append(make('p','Переносим товары и проверяем результат. Не меняйте адрес доставки…'));
    try{
      const result=await send({command:'commit',payload,prepared:{...prepared,onlyAvailable}});
      if(!result?.ok||!result.complete)throw Error(result?.error||'Результат не подтверждён. Проверьте корзину.');
      busy=false;heading();
      panel.append(make('p',`В корзине Магнита подтверждено позиций — ${result.count}.`,'good'));
      button('Обновить корзину Магнита',()=>location.reload(),true);
      if(result.skipped){
        panel.append(make('p',`Пропущено позиций — ${result.skipped}. Они остались в планировщике.`,'error'));
        for(const row of prepared.rows.filter(row=>row.error))panel.append(make('div',row.name+' — '+row.error,'row'));
      }
      try{await clearPending();}catch{panel.append(make('p','Не удалось удалить сохранённый список. Повторно добавлять товары не нужно.','muted'));}
    }catch(error){busy=false;heading();panel.append(make('p',error.message,'error'));button('Проверить товары заново',check,true);}
  };
  const start=async()=>{
    const prefix='#meal-planner=';
    const fromLink=location.hash.startsWith(prefix);
    if(!fromLink && !/^\/ecom\/carts?\/?$/.test(location.pathname))return;
    payload=null;prepared=null;
    try{
      if(fromLink){
        const encoded=location.hash.slice(prefix.length);
        if(encoded.length>150000)throw Error('Список слишком большой');
        const bytes=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        payload=JSON.parse(new TextDecoder().decode(bytes));
        if(payload?.version!==1||!Array.isArray(payload.items)||payload.items.length>150)throw Error('Неверный формат списка');
        const saved=await send({command:'pending',payload});
        if(saved?.error)throw Error(saved.error);
        history.replaceState(history.state,'',location.pathname+location.search);
      }else{
        const saved=await send({command:'pending'});
        if(saved?.error)throw Error(saved.error);
        payload=saved?.pendingMealPlanner;
      }
      if(!payload)return;
      document.documentElement.append(host);await check();
    }catch(error){
      payload=null;
      document.documentElement.append(host);heading();
      panel.append(make('p','Не удалось открыть список. Снова нажмите «Перенести» в планировщике.','error'),make('p',error.message,'muted'));
    }
  };
  window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#meal-planner=')&&!busy)void start();});
  void start();
})();
