import { magnitBridge } from './bridge.mjs';

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab?.id || !sender.url || new URL(sender.url).origin !== 'https://magnit.ru') return;
  if(message?.command==='pending') {
    const operation=message.clear?chrome.storage.session.remove('pendingMealPlanner'):
      message.payload?chrome.storage.session.set({pendingMealPlanner:message.payload}):chrome.storage.session.get('pendingMealPlanner');
    operation.then(value=>reply(value??{})).catch(()=>reply({error:'Не удалось сохранить список'}));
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
