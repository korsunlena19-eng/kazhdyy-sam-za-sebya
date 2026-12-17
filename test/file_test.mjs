/* Проверка запуска двойным щелчком (file://). node file_test.mjs [порт] */
const PORT = process.argv[2] || '9334';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
const page = list.filter((t) => t.type === 'page').find((p) => p.url.includes('127.0.0.1:8765')) || list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0; const pending = new Map(); const problems = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || ''); console.log('EXCEPTION', t.slice(0, 500)); problems.push(t.slice(0, 300)); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const t = m.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '); console.log('CONSOLE ERROR', t.slice(0, 400)); problems.push(t.slice(0, 300)); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 30000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) { console.log('EVAL ERROR:', (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return undefined; } return r.result.value; }
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const url = 'file:///C:/Users/korsu_5mzoy5s/Downloads/kazhdyy-sam-za-sebya/index.html';
await send('Page.navigate', { url });
await sleep(1200);
let ok = false;
for (let i = 0; i < 80; i++) { const v = await evaluate('!!(window.__game && window.__game.state === "menu")'); if (v) { ok = true; break; } await sleep(200); }
console.log('FILE READY:', ok);
await sleep(700);
console.log('FILE INFO:', await evaluate(`(() => { const g = __game; let storage = 'ok'; try { localStorage.setItem('ksz_t', '1'); localStorage.removeItem('ksz_t'); } catch (e) { storage = String(e.message); } return JSON.stringify({ state: g && g.state, cards: document.querySelectorAll('.class-card').length, storage: storage, sceneTris: g && g.arena && g.arena.triangles, sel: document.getElementById('sel-name').textContent }); })()`));
// запустим бой и проверим, что всё работает и с file://
await evaluate(`__game.startRound('bow'); __game.simulate(3.5); 1`);
console.log('FILE FIGHT:', await evaluate(`JSON.stringify({state: __game.state, hp: __game.player.hp, bot: __game.bot.cls.id})`));
console.log('PROBLEMS:', problems.length, problems);
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(500);
process.exit(0);
