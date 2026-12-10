// Server-side access to the same public catalogue requests used by magnit.ru.
// No account credentials, payment actions, anti-bot bypass or invented prices.
const ORIGIN = 'https://magnit.ru';
const cache = new Map();
const inflight = new Map();
const types = { MM: '1', GM: '2', ME: '6', MM_MINI: '13' };
const normal = value => String(value ?? '').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;

async function request(path, body) {
  const res = await fetch(ORIGIN + '/webgate' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) throw new Error(`Каталог Магнита недоступен (${res.status}). Попробуйте позже.`);
  return res.json();
}

async function cached(key, work, ttl = 15 * 60 * 1000) {
  const found = cache.get(key);
  if (found && Date.now() - found.at < ttl) return found.data;
  if (inflight.has(key)) return inflight.get(key);
  const promise = work().then(data => { if(cache.size>500) cache.delete(cache.keys().next().value); cache.set(key,{data,at:Date.now()}); return data; }).finally(()=>inflight.delete(key));
  inflight.set(key,promise);
  return promise;
}

export async function getStores(city) {
  const query = String(city ?? '').trim();
  if(query.length<2 || query.length>100) throw new Error('Укажите название города');
  return cached('stores:'+normal(query),async()=>{
    const data = await request('/v1/stores-facade/search/detail', {
      filters: { query, storeTypeListV2: Object.keys(types) }, pagination: { offset: 0, size: 60 },
    });
    return (data.data ?? []).filter(s=>s.isActive && types[s.storeTypeV2] && addressMatchesCity(s.address,query)).map(s=>({
      code: String(s.externalId.storeCode), type: types[s.storeTypeV2], address: s.address,
      city: query, delivery: s.deliveryTypeList?.includes('DELIVERY_TYPE_DELIVERY') ?? false,
      cityFiasId: s.cityFiasId,
    }));
  },60*60*1000);
}

export function addressMatchesCity(address, city) {
  const escaped=normal(city).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp(`(?:^|,)\\s*(?:(?:г|город|пгт|с|пос|рп)\\.?\\s+)?${escaped}(?:\\s+г)?\\s*(?:,|$)`,'i').test(normal(address));
}

// Important attributes are enforced before ranking: species, fresh/canned, fat.
export function matchesIngredient(ingredient, productName) {
  const source = normal(ingredient);
  const name = normal(productName);
  const transformations = [/корм/,/для кошек/,/для собак/,/шампунь/,/таблетк/,/ароматизатор/,/приправа/,/смесь/,/со вкусом/,/пирож/,/пельмен/,/котлет/,/чипс/,/наггетс/,/фри(?:\s|$)/,/пюре/,/маринован/,/копчен/,/обжар/,/в панировке/,/в собственном соку/,/прованск/,/с травами/,/плавлен/,/снек/,/ветчин/,/колбас/,/по-деревенски/,/со специями/,/запечен/,/сушен/];
  if(transformations.some(pattern=>pattern.test(name)&&!pattern.test(source))) return false;
  if(/молоко/.test(source) && !/сгущ|сух|кокос|овсян|минд|соев|шоколад/.test(source) && /сгущ|сух|кокос|овсян|минд|соев|шоколад/.test(name)) return false;
  if(/яйц/.test(source) && !/перепел/.test(source) && /перепел/.test(name)) return false;
  if(/филе/.test(source) && !/^филе(?:\s|$)/.test(name)) return false;
  if(source==='картофель' && !/^картофель(?:\s|$)/.test(name)) return false;
  if(source==='рис' && !/(?:^|[^а-я])рис(?:[^а-я]|$)/.test(name)) return false;
  if(source==='соль' && /фасоль|для ванн|посудомо/.test(name)) return false;
  if(source==='сахар' && /заменител|пудр|ваниль/.test(name)) return false;
  if(source==='сыр' && /сырник|сырок|соус/.test(name)) return false;
  if(/^(?:помидоры|томаты)$/.test(source) && !/^(?:помидоры|томаты)(?:\s|$)/.test(name))return false;
  const comparable = text=>text.replace(/курин[а-я]*|цыпл[а-я]*/g,'птица').replace(/говяж[а-я]*|говядин[а-я]*/g,'говядина').replace(/свин[а-я]*/g,'свинина').replace(/яйц[а-я]*/g,'яйцо').replace(/помидор[а-я]*|томат[а-я]*/g,'томат');
  const sourceWords=comparable(source);
  let nameWords=comparable(name);
  if(/шампиньон|вешенк/.test(nameWords))nameWords+=' грибы';
  const terms = sourceWords.split(/[^а-яa-z0-9]+/).filter(w=>w.length>=3).map(w=>w.length>5?w.slice(0,-2):w.length>=4?w.replace(/[аыяиое]$/,''):w);
  const productWords=nameWords.split(/[^а-яa-z0-9]+/);
  if(!terms.length || !terms.every(w=>productWords.some(word=>word.startsWith(w)))) return false;
  for(const [a,b] of [['говяж','свин'],['курин','индей'],['свеж','консерв'],['сливоч','раститель']]) {
    if(source.includes(a) && name.includes(b) && !source.includes(b)) return false;
  }
  if(/говяж|говядин/.test(source) && !/свин/.test(source) && /свин/.test(name)) return false;
  const fat = source.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if(fat && !name.includes(fat[1].replace(',','.')) && !name.includes(fat[1].replace('.',','))) return false;
  return true;
}

export function rankBrands(products) {
  const byBrand = new Map();
  const score = p => p.rating === null ? -1 : (p.rating * p.ratingCount + 4.3*30) / (p.ratingCount+30);
  for(const product of products) {
    const key = normal(product.brand);
    if(!key) continue;
    const current = byBrand.get(key);
    if(!current || score(product)>score(current) || (score(product)===score(current) && product.reviewCount>current.reviewCount)) byBrand.set(key,product);
  }
  return [...byBrand.values()].sort((a,b)=>score(b)-score(a) || b.reviewCount-a.reviewCount).slice(0,3);
}

export function parseProduct(detail, item, store) {
  if((item.storeCode && String(item.storeCode)!==store.code) || (detail.storeCode && String(detail.storeCode)!==store.code)) return null;
  const params = (detail.details ?? []).flatMap(d=>d.parameters ?? []);
  const field = pattern => params.find(p=>pattern.test(p.name))?.value;
  const brand = String(field(/^Бренд$|Торговая марка/i) ?? '');
  const name = String(detail.name ?? item.name);
  const sizeMatch = name.match(/(\d+(?:[.,]\d+)?)\s*(кг|мл|шт|г|л)(?=\s|$|[.,)])/i);
  let packSize = sizeMatch ? Number(sizeMatch[1].replace(',','.')) : null;
  let packUnit = sizeMatch?.[2].toLowerCase() ?? null;
  if(packUnit==='кг') { packSize*=1000; packUnit='г'; }
  if(packUnit==='л') { packSize*=1000; packUnit='мл'; }
  if(!packSize) {
    const weight = positive(String(field(/^Вес,? кг$/i)??'').replace(',','.'));
    const volume = positive(String(field(/^Объем,? л$/i)??'').replace(',','.'));
    if(weight) { packSize=weight*1000;packUnit='г'; }
    else if(volume) { packSize=volume*1000;packUnit='мл'; }
  }
  const weighted = detail.weighted ?? item.weighted;
  const isWeight = weighted?.isWeighted === true;
  if(isWeight) { packSize=1000; packUnit='г'; }
  if(!packSize || !['г','мл','шт'].includes(packUnit)) return null;
  const ratings=detail.ratings ?? item.ratings;
  const price = isWeight ? positive(weighted?.unitPrice) : positive(detail.price ?? item.price);
  return {
    sku:String(detail.id ?? item.id),name,brand,
    url:detail.pageUrl ?? `${ORIGIN}/product/${item.id}-${item.seoCode}?shopCode=${store.code}&shopType=${store.type}&catalogType=1`,
    price: price === null ? null : price/100,
    kind:isWeight?'weight':'pack',packSize,packUnit,
    rating:positive(ratings?.rating),ratingCount:Number(ratings?.scoresCount ?? 0),reviewCount:Number(ratings?.commentsCount ?? 0),
    inStock: detail.isMissing === true ? false : Number(detail.quantity ?? item.quantity ?? 0)>0,
    updatedAt:new Date().toISOString(),city:store.city,storeCode:store.code,storeAddress:store.address,
  };
}

export async function getProducts({city,storeCode,name}) {
  if(typeof name!=='string' || name.trim().length<2 || name.length>120) throw new Error('Некорректное название продукта');
  const stores = await getStores(city);
  const store = stores.find(s=>s.code===String(storeCode));
  if(!store) throw new Error('Выберите магазин из списка для вашего города');
  return cached(`products:${normal(city)}:${store.code}:${normal(name)}`, async()=>{
    const data = await request('/v2/goods/search', {
      term:name, pagination:{offset:0,limit:36}, sort:{order:'desc',type:'rating'},
      storeCode:store.code,storeType:store.type,catalogType:'1',includeAdultGoods:false,
    });
    const confidence = p => {const r=p.ratings;return r?.rating ? (r.rating*(r.scoresCount??0)+4.3*30)/((r.scoresCount??0)+30) : -1;};
    const candidates=(data.items ?? []).filter(p=>matchesIngredient(name,p.name) && Number(p.quantity ?? 0)>0).sort((a,b)=>confidence(b)-confidence(a)).slice(0,18);
    const products=[];
    // At most three simultaneous public detail requests. A failed detail is omitted.
    let cursor=0;
    await Promise.all(Array.from({length:Math.min(3,candidates.length)},async()=>{
      while(cursor<candidates.length && new Set(products.filter(p=>p.brand.trim()).map(p=>normal(p.brand))).size<3) {
        const item=candidates[cursor++];
        try {
          const detail=await request(`/v2/goods/${encodeURIComponent(item.id)}/stores/${store.code}?storetype=${store.type}&catalogtype=1`);
          const product=parseProduct(detail,item,store);
          if(product && matchesIngredient(name,product.name)) products.push(product);
        } catch { /* No fabricated fallback */ }
      }
    }));
    const ranked=rankBrands(products);
    return {products:ranked,store,updatedAt:new Date().toISOString(),source:ORIGIN,
      message:ranked.length?'':'Подходящие товары с подтверждённой маркой и упаковкой не найдены. Можно открыть поиск Магнита.'};
  });
}

export function magnitMiddleware(req,res,next) {
  const url=new URL(req.url,'http://127.0.0.1');
  if(!url.pathname.startsWith('/api/magnit/')) return next();
  const reply=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data));};
  (async()=>{
    if(req.method==='GET' && url.pathname==='/api/magnit/stores') return reply(200,{stores:await getStores(url.searchParams.get('city'))});
    if(req.method==='POST' && url.pathname==='/api/magnit/products') {
      let raw='';
      for await(const chunk of req) {raw+=chunk;if(Buffer.byteLength(raw)>12000)return reply(413,{error:'Слишком большой запрос'});}
      const body=JSON.parse(raw);
      return reply(200,await getProducts(body));
    }
    reply(404,{error:'Запрос не найден'});
  })().catch(error=>reply(502,{error:error instanceof Error?error.message:'Источник цен недоступен'}));
}

export function magnitPlugin() {
  return {name:'magnit-public-catalogue',configureServer(server){server.middlewares.use(magnitMiddleware);},configurePreviewServer(server){server.middlewares.use(magnitMiddleware);}};
}
