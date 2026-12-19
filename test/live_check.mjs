/* Проверка живой версии обновления на GitHub Pages. node live_check.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9335';
const LIVE = 'https://korsunlena19-eng.github.io/kazhdyy-sam-za-sebya/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
const page = list.filter((t) => t.type === 'page').find((p) => p.url.includes('kazhdyy-sam-za-sebya')) || list.find((t) => t.type === 'page');
console.log('LIVE PAGE:', page && page.url);
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || ''); console.log('EXCEPTION', t.slice(0, 500)); problems.push(t.slice(0, 300)); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const t = m.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '); console.log('CONSOLE ERROR', t.slice(0, 400)); problems.push(t.slice(0, 300)); }
  if (m.method === 'Network.loadingFailed') { console.log('LOAD FAILED', m.params.errorText, m.params.type); problems.push('loadFailed ' + m.params.errorText); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 30000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) { console.log('EVAL ERROR:', (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return undefined; } return r.result.value; }
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: LIVE });
let ok = false;
for (let i = 0; i < 160; i++) { const v = await evaluate('!!(window.__game && window.__game.state === "menu")'); if (v) { ok = true; break; } await sleep(250); }
console.log('LIVE READY:', ok);
if (!ok) { console.log('PROBLEMS:', problems); process.exit(4); }
await sleep(600);
console.log('LIVE INFO:', await evaluate(`(() => { const g = __game; const ids = g.classes.map(c => c.id); return JSON.stringify({ state: g.state, total: g.classes.length, paid: g.classes.filter(c => c.cost > 0).length, last: ids[ids.length - 1], cards: document.querySelectorAll('.class-card').length, names: Array.from(document.querySelectorAll('.cc-name')).slice(-3).map(x => x.textContent), note: document.querySelector('.panel-note').textContent.slice(0, 40), scripts: Array.from(document.scripts).map(s => s.src).filter(Boolean).length, errors: window.__errors }); })()`));
// победа должна давать +5 ракушек
const win = await evaluate(`(() => {
  const g = __game;
  g.wallet = 0; g.unlocked = []; g.saveProgress();
  g.selected = 'sword';
  g.startRound('axe'); g.simulate(3.4);
  if (g.state !== 'fighting') return JSON.stringify({ err: 'bad state ' + g.state });
  g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; };
  const P = g.player, B = g.bot;
  B.hp = 1; B.iframes = 0; B.hurtT = 0; P.hurtT = 0; P.attackT = -1; P.yaw = Math.PI; P.x = 0; P.z = 2.0; B.x = 0; B.z = 0.2;
  g.keys.KeyJ = true; g.simulate(0.5); g.keys.KeyJ = false; g.simulate(2.2);
  return JSON.stringify({ state: g.state, winner: g.winner, title: document.getElementById('res-title').textContent, collected: document.getElementById('res-shells').textContent, bonus: document.getElementById('res-bonus').textContent, earned: document.getElementById('res-earned').textContent, wallet: g.wallet, resWallet: document.getElementById('res-wallet').textContent });
})()`);
console.log('LIVE WIN:', win);
const w = JSON.parse(win || '{}');
const winOk = w.state === 'results' && w.title === 'Победа!' && w.bonus === '+5' && w.wallet === 5 && w.resWallet === '5';
if (!winOk) problems.push('victory bonus check failed: ' + win);
// новый класс открывается и показывается в меню
const cls = await evaluate(`(() => { const g = __game; g.wallet = 100; g.unlocked = g.classes.map(c => c.id); g.saveProgress(); g.goMenu(); g.selectClass('paladin'); return JSON.stringify({ state: g.state, selected: g.selected, preview: g.previewRoot && g.previewRoot.name, name: document.getElementById('sel-name').textContent, special: document.getElementById('sel-special').textContent }); })()`);
console.log('LIVE CLASS:', cls);
const c = JSON.parse(cls || '{}');
if (!(c.selected === 'paladin' && c.name === 'Паладин' && c.special === 'Святой удар')) problems.push('paladin preview check failed: ' + cls);
await sleep(900);
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(path.join(ROOT, 'screenshots', 'live-check.png'), Buffer.from(shot.data, 'base64'));
console.log('SHOT live-check.png');
console.log('PROBLEMS:', problems.length, problems);
process.exit(problems.length ? 5 : 0);
