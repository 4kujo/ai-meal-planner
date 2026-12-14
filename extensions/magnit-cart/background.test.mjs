import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

let data, send, first;
async function loadWorker() {
  vi.resetModules();
  await import('./background.js');
}
beforeEach(async () => {
  data = {};
  const local = {
    get: async key => ({[key]:data[key]}),
    set: async value => Object.assign(data, structuredClone(value)),
    remove: async key => { delete data[key]; },
  };
  vi.stubGlobal('chrome', {storage:{local},runtime:{
    onStartup:{addListener:vi.fn()},
    onMessage:{addListener:listener=>{
      send = message => new Promise(resolve => listener({command:'pending', ...message},
        {tab:{id:1},url:'https://magnit.ru/ecom/cart'}, resolve));
    }},
  }});
  first = {id:'abcde12345',version:1,createdAt:Date.now(),city:'Ульяновск',storeCode:'123',
    items:[{sku:'123',name:'Молоко',quantity:1,kind:'pack'}]};
  await loadWorker();
});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});

describe('незавершённый перенос',()=>{
  it('переживает перезапуск, не сохраняет адрес или цены и удаляется после отмены',async()=>{
    await send({payload:{...first,addressId:'private',items:[{...first.items[0],price:123}]}});
    await loadWorker();
    expect(await send({})).toEqual({pendingMealPlanner:first});
    await send({clear:true,id:first.id});
    expect(await send({})).toEqual({});
  });
  it('не позволяет старой вкладке стереть новый список',async()=>{
    await send({payload:first});
    const next={...first,id:'next12345'};
    await Promise.all([send({payload:next}),send({clear:true,id:first.id})]);
    expect(await send({})).toEqual({pendingMealPlanner:next});
  });
  it('через сутки удаляет список и отклоняет старую ссылку',async()=>{
    vi.useFakeTimers();
    await send({payload:first});
    vi.setSystemTime(first.createdAt+86400001);
    expect(await send({})).toEqual({});
    expect(data).toEqual({});
    expect((await send({payload:first})).error).toContain('устарела');
  });
});
