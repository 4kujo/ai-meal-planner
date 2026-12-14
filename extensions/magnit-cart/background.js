import { magnitBridge } from './bridge.mjs';

// Keep the shopping list across extension reloads, never the address, prices
// or cart snapshot. Serialise updates so an older tab cannot clear a newer list.
const storage = chrome.storage.local;
const key = 'pendingMealPlanner';
let pendingQueue = Promise.resolve();
function pending(message = {}) {
  const task = pendingQueue.then(async () => {
    const data = (await storage.get(key))[key];
    const valid = value => value?.version === 1 && /^[a-zA-Z0-9-]{8,80}$/.test(value.id) &&
      Number.isFinite(value.createdAt) && Date.now() - value.createdAt <= 86400000 &&
      value.createdAt <= Date.now() + 60000 && Array.isArray(value.items) &&
      value.items.length > 0 && value.items.length <= 150;
    if (data && !valid(data)) await storage.remove(key);
    if (message.clear) {
      if (data && data.id === message.id) await storage.remove(key);
      return {};
    }
    if (message.payload) {
      const list = message.payload;
      if (!valid(list)) return {error:'Ссылка устарела или повреждена. Повторите перенос из планировщика.'};
      const {id, version, createdAt, city, storeCode} = list;
      const items = list.items.map(({sku, kind, name, quantity}) => ({sku, kind, name, quantity}));
      await storage.set({[key]:{id, version, createdAt, city, storeCode, items}});
      return {};
    }
    return valid(data) ? {[key]:data} : {};
  });
  pendingQueue = task.catch(() => {});
  return task;
}
chrome.runtime.onStartup.addListener(() => { void pending(); });

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab?.id || !sender.url || new URL(sender.url).origin !== 'https://magnit.ru') return;
  if(message?.command==='pending') {
    pending(message).then(reply).catch(()=>reply({error:'Не удалось открыть или сохранить список в Chrome.'}));
    return true;
  }
  if (!['prepare', 'commit'].includes(message?.command)) return;
  chrome.scripting.executeScript({
    target: { tabId: sender.tab.id }, world: 'MAIN',
    func: magnitBridge, args: [message.command, message.payload, message.prepared ?? null],
  }).then(results => reply(results[0]?.result ?? { ok: false, error: 'Не удалось прочитать страницу Магнита. Обновите её.' }))
    .catch(() => reply({ ok: false, error: 'Расширение не получило доступ к странице. Откройте magnit.ru в этой вкладке.' }));
  return true;
});
