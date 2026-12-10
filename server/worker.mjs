import { getStores, getProducts } from './magnit.mjs';

/** Public catalogue only: no user sessions, credentials or ordering endpoints. */
export async function catalogueWorker(request) {
  const origin=request.headers.get('Origin');
  const allowed=new Set(['https://4kujo.github.io','http://127.0.0.1:5173','http://127.0.0.1:4173']);
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'});
  if(origin && !allowed.has(origin))return new Response(JSON.stringify({error:'Источник запроса не разрешён'}),{status:403,headers});
  if(origin)headers.set('Access-Control-Allow-Origin',origin);
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(request.method==='OPTIONS'){
    headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type');
    headers.set('Access-Control-Max-Age','86400');
    return new Response(null,{status:204,headers});
  }
  const url=new URL(request.url);
  if(request.method==='GET' && (url.pathname==='/' || url.pathname==='/api/magnit/health'))return reply(200,{service:'AI Meal Planner — каталог Магнита',status:'ok'});
  try{
    if(url.pathname==='/api/magnit/stores' && request.method==='GET'){
      const city=url.searchParams.get('city')??'';
      if(city.trim().length<2||city.length>100)return reply(400,{error:'Укажите название города'});
      return reply(200,{stores:await getStores(city)});
    }
    if(url.pathname==='/api/magnit/products' && request.method==='POST'){
      if(!(request.headers.get('Content-Type')??'').includes('application/json'))return reply(415,{error:'Ожидается JSON'});
      const reader=request.body?.getReader();let size=0;let raw='';const decoder=new TextDecoder();
      if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){await reader.cancel();return reply(413,{error:'Слишком большой запрос'});}raw+=decoder.decode(value,{stream:true});}
      raw+=decoder.decode();
      let body;try{body=JSON.parse(raw);}catch{return reply(400,{error:'Некорректный JSON'});}
      if(!body || typeof body.city!=='string' || body.city.trim().length<2 || body.city.length>100 || typeof body.name!=='string'||body.name.trim().length<2||body.name.length>120||!/^\d{1,20}$/.test(String(body.storeCode??'')))return reply(400,{error:'Укажите город, магазин и название продукта'});
      return reply(200,await getProducts({city:body.city,name:body.name,storeCode:String(body.storeCode)}));
    }
    return reply(404,{error:'Запрос не найден'});
  }catch(error){return reply(502,{error:error instanceof Error?error.message:'Источник цен недоступен'});}
}

export default { fetch:catalogueWorker };
