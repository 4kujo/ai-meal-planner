import {beforeEach,describe,it,expect,vi} from 'vitest';
vi.mock('./magnit.mjs',()=>({getStores:vi.fn(),getProducts:vi.fn()}));
import {getStores,getProducts} from './magnit.mjs';
import {catalogueWorker} from './worker.mjs';
const origin='https://4kujo.github.io';
const send=(path,init={})=>catalogueWorker(new Request('https://catalogue.example'+path,{...init,headers:{Origin:origin,...init.headers}}));
beforeEach(()=>vi.resetAllMocks());
describe('каталог для GitHub Pages',()=>{
  it('поддерживает CORS без пользовательских credentials',async()=>{
    const response=await send('/api/magnit/products',{method:'OPTIONS'});
    expect(response.status).toBe(204);expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    expect(response.headers.has('Access-Control-Allow-Credentials')).toBe(false);
  });
  it('не превращается в универсальный прокси',async()=>{
    expect((await send('/api/magnit/carts',{method:'POST'})).status).toBe(404);
    expect((await send('/api/magnit/stores?city=Ульяновск',{headers:{Origin:'https://other.example'}})).status).toBe(403);
    expect(getStores).not.toHaveBeenCalled();
  });
  it('возвращает актуальные магазины и варианты теми же функциями',async()=>{
    getStores.mockResolvedValue([{code:'997309'}]);
    const stores=await send('/api/magnit/stores?city=Ульяновск');
    expect(await stores.json()).toEqual({stores:[{code:'997309'}]});
    getProducts.mockResolvedValue({products:[{sku:'123'}]});
    const response=await send('/api/magnit/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({city:'Ульяновск',storeCode:'997309',name:'молоко',token:'not-forwarded'})});
    expect((await response.json()).products).toHaveLength(1);
    expect(getProducts).toHaveBeenCalledWith({city:'Ульяновск',storeCode:'997309',name:'молоко'});
  });
  it('ограничивает размер тела и проверяет формат до обращения к Магниту',async()=>{
    expect((await send('/api/magnit/products',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(12001)})).status).toBe(413);
    expect((await send('/api/magnit/products',{method:'POST',headers:{'Content-Type':'application/json'},body:'invalid'})).status).toBe(400);
    expect(getProducts).not.toHaveBeenCalled();
  });
  it('показывает сбой источника вместо выдуманных цен',async()=>{
    getStores.mockRejectedValue(Error('Каталог временно недоступен'));
    const response=await send('/api/magnit/stores?city=Ульяновск');
    expect(response.status).toBe(502);expect((await response.json()).error).toContain('недоступен');
  });
});
