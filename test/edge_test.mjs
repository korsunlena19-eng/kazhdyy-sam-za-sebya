/* Крайние случаи: поражение, время, ничья, потеря/сохранение ракушек, закрытый класс, помощь. node edge_test.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9334';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (cond, label, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra ? ' :: ' + extra : '')); if (!cond) problems.push('check failed: ' + label); };
const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
const page = list.filter((t) => t.type === 'page').find((p) => p.url.includes('127.0.0.1:8765')) || list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || ''); console.log('EXCEPTION', t.slice(0, 600)); problems.push('exception: ' + t.slice(0, 400)); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const t = m.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '); console.log('CONSOLE ERROR', t.slice(0, 500)); problems.push('console.error: ' + t.slice(0, 400)); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 40000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) { const d = r.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description) || '')); console.log('EVAL ERROR:', t.slice(0, 700)); problems.push('eval: ' + t.slice(0, 300)); return undefined; }
  return r.result.value;
}
async function waitFor(expr, timeoutMs = 25000, label = '') { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); } problems.push('timeout: ' + (label || expr)); console.log('TIMEOUT', label || expr); return null; }

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(800);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu');
await evaluate(`localStorage.clear()`);
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(900);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu2');
await sleep(400);

// ---------- закрытый класс нельзя запустить
let r = await evaluate(`(() => { const g = __game; g.selectClass('hammer'); const before = g.state; g.startRound('sword'); return JSON.stringify({sel: g.selected, state: g.state, unlocked: g.isUnlocked('hammer'), playDisabled: document.getElementById('btn-play').disabled, buyHidden: document.getElementById('btn-buy').classList.contains('hidden')}); })()`);
console.log('LOCKED:', r);
check(JSON.parse(r).state === 'menu' && !JSON.parse(r).unlocked && JSON.parse(r).playDisabled, 'закрытый класс не запускается и показывает «Купить»', r);

// ---------- без ракушек покупка не проходит
r = await evaluate(`(() => { const g = __game; g.wallet = 5; g.updateWalletUi(); g.updateClassInfo(); document.getElementById('btn-buy').click(); return JSON.stringify({wallet: g.wallet, unlocked: g.unlocked, hint: document.getElementById('buy-hint').textContent, buyText: document.getElementById('btn-buy').textContent}); })()`);
console.log('NO MONEY:', r);
check(JSON.parse(r).wallet === 5 && !JSON.parse(r).unlocked.includes('hammer'), 'покупка без ракушек не проходит', r);

// ---------- справка открывается/закрывается
await evaluate(`document.getElementById('btn-help').click()`);
await sleep(150);
r = await evaluate(`JSON.stringify({open: !document.getElementById('help-screen').classList.contains('hidden'), helpOpen: __game.helpOpen})`);
check(JSON.parse(r).open && JSON.parse(r).helpOpen, 'кнопка «Как играть» открывает справку', r);
await evaluate(`document.getElementById('btn-help-close').click()`);
r = await evaluate(`JSON.stringify({open: !document.getElementById('help-screen').classList.contains('hidden'), helpOpen: __game.helpOpen})`);
check(!JSON.parse(r).open && !JSON.parse(r).helpOpen, 'справка закрывается', r);

// ---------- поражение по здоровью
r = await evaluate(`(() => { const g = __game; g.selectClass('sword'); g.startRound('axe'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; const st0 = g.state; const roundsBefore = g.wallet; const shells0 = g.round.shells; g.bot.aiBlock = false; g.player.iframes = 0; g.player.blocking = false; g.applyDamage(g.player, 9999, g.bot, { special: true, srcX: g.bot.x, srcZ: g.bot.z }); const st1 = g.state; const dead = g.player.dead; g.simulate(2.5); return JSON.stringify({st0, st1, st2: g.state, dead, winner: g.winner, title: document.getElementById('res-title').textContent, sub: document.getElementById('res-sub').textContent, kicker: document.getElementById('res-kicker').textContent, wallet: g.wallet, shells0, resShells: document.getElementById('res-shells').textContent}); })()`);
console.log('DEFEAT:', r);
let o = JSON.parse(r);
check(o.st1 === 'roundover' && o.dead && o.st2 === 'results' && o.title === 'Поражение' && o.winner === 'bot', 'поражение по здоровью показывает экран «Поражение»', r);

// ---------- победа по времени (у игрока больше здоровья)
r = await evaluate(`(() => { const g = __game; g.selected = 'sword'; g.startRound('bow'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; g.player.hp = g.player.maxHp; g.bot.hp = Math.round(g.bot.maxHp * 0.4); g.round.timeLeft = 0.05; g.simulate(0.2); const st = g.state, w = g.winner, reason = g.endReason; g.simulate(2.3); return JSON.stringify({st, w, reason, st2: g.state, title: document.getElementById('res-title').textContent, kicker: document.getElementById('res-kicker').textContent, sub: document.getElementById('res-sub').textContent}); })()`);
console.log('TIMEOUT WIN:', r);
o = JSON.parse(r);
check(o.w === 'player' && o.reason === 'time' && o.title === 'Победа!' && o.kicker === 'Время вышло', 'победа по времени', r);

// ---------- ничья по времени
r = await evaluate(`(() => { const g = __game; g.selected = 'sword'; g.startRound('bow'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; g.player.hp = g.player.maxHp; g.bot.hp = g.bot.maxHp; g.round.timeLeft = 0.05; g.simulate(0.2); const st = g.state, w = g.winner; g.simulate(2.3); return JSON.stringify({st, w, title: document.getElementById('res-title').textContent, cls: document.getElementById('res-title').className}); })()`);
console.log('TIMEOUT DRAW:', r);
o = JSON.parse(r);
check(o.w === 'draw' && o.title === 'Ничья!', 'ничья по времени', r);

// ---------- ракушки остаются при выходе в меню и не удваиваются
r = await evaluate(`(() => { const g = __game; g.wallet = 0; g.unlocked = []; g.saveProgress(); g.updateWalletUi(); g.selected = 'sword'; g.startRound('bow'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; g.round.shells = 7; g.goMenu(); const w1 = g.wallet; g.startRound('bow'); g.simulate(0.2); g.goMenu(); const w2 = g.wallet; g.selected = 'sword'; g.startRound('bow'); g.simulate(3.4); g.round.shells = 3; g.round.timeLeft = 0.05; g.bot.hp = 1; g.simulate(0.2); const banked = g.round.shellsBanked; g.simulate(2.3); const w3 = g.wallet; return JSON.stringify({w1, w2, banked, bonus: g.round.bonus, earned: g.round.shellsTotal, resBonus: document.getElementById('res-bonus').textContent, w3, state: g.state, title: document.getElementById('res-title').textContent}); })()`);
console.log('BANK:', r);
o = JSON.parse(r);
check(o.w1 === 7 && o.w2 === 7, 'ракушки сохраняются при выходе в меню без удвоения', r);
check(o.banked === 3 && o.bonus === 5 && o.earned === 8 && o.w3 === 15, 'ракушки начисляются после раунда один раз, победа даёт бонус +5', r);

// ---------- Enter в меню запускает бой, клик по canvas с атакой работает
await evaluate(`__game.goMenu()`);
await sleep(200);
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
await sleep(250);
r = await evaluate(`__game.state`);
check(r === 'countdown', 'Enter в меню запускает раунд', r);
await evaluate(`__game.simulate(3.4)`);
r = await evaluate(`__game.state`);
check(r === 'fighting', 'раунд после Enter начинается', r);
// атака мышью (ЛКМ) по canvas
r = await evaluate(`(() => { const g = __game; g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; g.player.x = 0; g.player.z = 2.0; g.bot.x = 0; g.bot.z = 0.3; g.player.attackT = -1; g.player.hurtT = 0; g.bot.iframes = 0; g.bot.hp = g.bot.maxHp; g.player.dmgDealt = 0; g.snapCamera(); return 1; })()`);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 500, button: 'left', clickCount: 1 });
await evaluate(`__game.simulate(0.6)`);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 500, button: 'left', clickCount: 1 });
r = await evaluate(`JSON.stringify({dmg: Math.round(__game.player.dmgDealt), attacks: __game.player.attackCount, mouseAttack: __game.mouseAttack})`);
console.log('MOUSE:', r);
o = JSON.parse(r);
check(o.dmg > 0 && !o.mouseAttack, 'ЛКМ по полю наносит удар и отпускается', r);

// ---------- ПКМ — блок
await evaluate(`(() => { const g = __game; g.player.attackT = -1; g.player.hurtT = 0; g.player.dodgeT = -1; g.player.specialT = -1; return 1; })()`);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 500, button: 'right', clickCount: 1 });
await sleep(80);
await evaluate(`__game.simulate(0.15)`);
r = await evaluate(`JSON.stringify({mouseBlock: __game.mouseBlock, blocking: __game.player.blocking})`);
check(JSON.parse(r).mouseBlock && JSON.parse(r).blocking, 'ПКМ ставит блок', r);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 500, button: 'right', clickCount: 1 });
await sleep(80);
r = await evaluate(`__game.mouseBlock`);
check(r === false, 'ПКМ-блок отпускается', String(r));

console.log('ERRORS window:', await evaluate(`JSON.stringify(window.__errors || [])`));
console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'edge_log.json'), JSON.stringify({ problems }, null, 2));
process.exit(0);
