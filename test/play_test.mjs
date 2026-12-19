/* Проверка боевого процесса через CDP. Запуск: node play_test.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9334';
const OUT = path.join(ROOT, 'screenshots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
const page = list.filter((t) => t.type === 'page').find((p) => p.url.includes('127.0.0.1:8765')) || list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0; const pending = new Map(); const problems = []; const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); if (msg.error) p.reject(new Error(JSON.stringify(msg.error))); else p.resolve(msg.result); return; }
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = msg.params.args.map((a) => a.value !== undefined ? a.value : (a.description || a.type)).join(' ');
    logs.push({ type: msg.params.type, text });
    if (msg.params.type === 'error') { console.log('CONSOLE ERROR', text.slice(0, 500)); problems.push('console.error: ' + text.slice(0, 400)); }
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails; const text = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || '');
    logs.push({ type: 'exception', text }); problems.push('exception: ' + text.slice(0, 500)); console.log('EXCEPTION', text.slice(0, 800));
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 25000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression, awaitPromise = false) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) { const d = r.exceptionDetails; const text = d.text + ' ' + ((d.exception && (d.exception.description) || '')); console.log('EVAL ERROR:', text.slice(0, 700)); problems.push('eval: ' + text.slice(0, 300)); return undefined; }
  return r.result.value;
}
async function screenshot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('SHOT', name);
}
async function press(code, keyName, vk, holdMs) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  if (holdMs) await sleep(holdMs);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function waitFor(expr, timeoutMs = 20000, label = '') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); }
  problems.push('timeout: ' + (label || expr)); console.log('TIMEOUT', label || expr); return null;
}
function check(cond, label, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra ? ' :: ' + extra : '')); if (!cond) problems.push('check failed: ' + label + (extra ? ' :: ' + extra : '')); }

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 1, mobile: false });
await evaluate(`localStorage.clear()`).catch(() => {});
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(800);
await evaluate(`localStorage.clear()`);
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(600);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu');
await sleep(700);
await screenshot('desktop_menu.png');

// ---------- 1. старт раунда кнопкой
await evaluate(`document.getElementById('btn-play').click()`);
await sleep(200);
let st = await evaluate(`__game.state`);
check(st === 'countdown', 'клик «В бой!» запускает отсчёт', st);
await evaluate(`__game.simulate(3.4)`);
st = await evaluate(`__game.state`);
check(st === 'fighting', 'после отсчёта начинается бой', st);
await sleep(600);
await screenshot('desktop_fight_start.png');

// ---------- заглушка ИИ бота для точных проверок
await evaluate(`(() => { const g = __game; g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; const P = g.player, B = g.bot; P.x = 0; P.z = 4.5; B.x = 0; B.z = 2.0; P.yaw = Math.PI; B.yaw = 0; P.attackT = -1; B.attackT = -1; g.snapCamera(); return 1; })()`);
await sleep(500);
await screenshot('desktop_fight_idle.png');

// ---------- ходьба
let r = await evaluate(`(() => { const g = __game, P = g.player; P.x = 0; P.z = 6; g.keys.KeyW = true; g.simulate(0.5); g.keys.KeyW = false; return JSON.stringify({z: +P.z.toFixed(2), x: +P.x.toFixed(2)}); })()`);
check(JSON.parse(r).z < 4.0, 'W двигает к сопернику', r);
r = await evaluate(`(() => { const g = __game, P = g.player; g.keys.KeyD = true; g.simulate(0.3); g.keys.KeyD = false; return JSON.stringify({z: +P.z.toFixed(2), x: +P.x.toFixed(2)}); })()`);
check(JSON.parse(r).x !== 0, 'D двигает вбок', r);

// ---------- обычная атака
r = await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; P.x = 0; P.z = 2.0; B.x = 0; B.z = 0.0; B.hp = B.maxHp; P.attackT = -1; P.hurtT = 0; B.iframes = 0; P.iframe = 0; B.blockT = 0; B.blocking = false; P.dmgDealt = 0; g.keys.KeyJ = true; g.simulate(0.55); g.keys.KeyJ = false; const after1 = B.hp; g.simulate(0.6); return JSON.stringify({hpAfterHit: after1, maxHp: B.maxHp, hpLater: B.hp, dmg: Math.round(P.dmgDealt), attacks: P.attackCount, dist: +Math.hypot(B.x-P.x, B.z-P.z).toFixed(2)}); })()`);
console.log('ATTACK:', r);
check(JSON.parse(r).dmg > 0, 'удар J наносит урон', r);
await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; P.x = 0; P.z = 2.2; B.x = 0; B.z = 1.0; B.hp = B.maxHp; B.iframes = 0; P.attackT = -1; P.hurtT = 0; P.yaw = Math.PI; B.yaw = 0; g.snapCamera(); return 1; })()`);
await evaluate(`(() => { const g = __game; g.keys.KeyJ = true; g.simulate(0.25); return 1; })()`);
await sleep(300);
await screenshot('desktop_fight_hit.png');
await evaluate(`(() => { __game.keys.KeyJ = false; return 1; })()`);

// ---------- особый удар
r = await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; P.x = 0; P.z = 2.0; B.x = 0; B.z = 0.3; B.hp = B.maxHp; B.iframes = 0; B.hurtT = 0; P.attackT = -1; P.specialT = -1; P.specialCd = 0; P.hurtT = 0; P.dmgDealt = 0; const before = B.hp; g.input.special = true; g.simulate(0.9); return JSON.stringify({special: P.cls.special.type, before, after: B.hp, cd: +P.specialCd.toFixed(1), state: g.state}); })()`);
console.log('SPECIAL:', r);
check(JSON.parse(r).after < JSON.parse(r).before && JSON.parse(r).cd > 0, 'суперудар E срабатывает и уходит на перезарядку', r);
await sleep(300);
await screenshot('desktop_fight_special.png');

// ---------- ракушки
r = await evaluate(`(() => { const g = __game; g.round.shellTimer = 0; g.simulate(0.1); const s = g.shells[0]; if (!s) return JSON.stringify({err: 'no shell'}); const sx = s.x, sz = s.z; g.player.x = sx; g.player.z = sz; g.simulate(0.1); return JSON.stringify({spawned: g.round.shellCount, roundShells: g.round.shells, hud: document.getElementById('round-shells').textContent, shellsLeft: g.shells.length}); })()`);
console.log('SHELLS:', r);
check(JSON.parse(r).roundShells === 1, 'ракушка подбирается с поля', r);
await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; P.x = 0; P.z = 3.0; B.x = 0; B.z = 0.0; g.round.shellTimer = 0; g.simulate(0.1); g.snapCamera(); return 1; })()`);
await sleep(450);
await screenshot('desktop_fight_shell.png');

// ---------- пауза / продолжить (клавиша Escape)
await press('Escape', 'Escape', 27, 60);
await sleep(350);
r = await evaluate(`JSON.stringify({state: __game.state, overlay: !document.getElementById('pause-screen').classList.contains('hidden')})`);
check(JSON.parse(r).state === 'paused' && JSON.parse(r).overlay, 'Escape ставит на паузу', r);
await screenshot('desktop_pause.png');
await press('Escape', 'Escape', 27, 60);
await sleep(300);
r = await evaluate(`__game.state`);
check(r === 'fighting', 'Escape снимает паузу', r);

// ---------- победа и результаты
r = await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; B.hp = 1; B.iframes = 0; B.hurtT = 0; P.hurtT = 0; P.attackT = -1; P.yaw = Math.PI; P.x = 0; P.z = 2.0; B.x = 0; B.z = 0.2; g.keys.KeyJ = true; g.simulate(0.5); g.keys.KeyJ = false; return JSON.stringify({state: g.state, winner: g.winner, reason: g.endReason, dead: B.dead}); })()`);
console.log('KO:', r);
check(JSON.parse(r).state === 'roundover' && JSON.parse(r).winner === 'player', 'добивание бота завершает раунд победой', r);
await sleep(350);
await screenshot('desktop_roundover.png');
await evaluate(`__game.simulate(2.1)`);
await sleep(400);
r = await evaluate(`JSON.stringify({state: __game.state, title: document.getElementById('res-title').textContent, kicker: document.getElementById('res-kicker').textContent, sub: document.getElementById('res-sub').textContent, time: document.getElementById('res-time').textContent, dmg: document.getElementById('res-dmg').textContent, shells: document.getElementById('res-shells').textContent, bonus: document.getElementById('res-bonus').textContent, earned: document.getElementById('res-earned').textContent, wallet: __game.wallet, resWallet: document.getElementById('res-wallet').textContent, overlay: !document.getElementById('results').classList.contains('hidden')})`);
console.log('RESULTS:', r);
const rr = JSON.parse(r);
check(rr.state === 'results' && rr.overlay, 'экран результатов открывается', r);
check(rr.title === 'Победа!' && rr.shells === '+1' && rr.bonus === '+5' && rr.earned === '+6' && rr.wallet === 6, 'результаты: победа, +1 с арены, +5 за победу, кошелёк 6', r);
await screenshot('desktop_results.png');

// ---------- ещё раунд
await evaluate(`document.getElementById('btn-again').click()`);
await sleep(200);
r = await evaluate(`JSON.stringify({state: __game.state, resHidden: document.getElementById('results').classList.contains('hidden'), wallet: __game.wallet, bot: __game.bot.cls.id, hp: __game.player.hp, shells: __game.round.shells})`);
check(JSON.parse(r).state === 'countdown' && JSON.parse(r).resHidden, '«Ещё раунд» запускает новый бой', r);
await evaluate(`__game.simulate(3.4)`);
r = await evaluate(`__game.state`);
check(r === 'fighting', 'второй раунд начинается', r);
await sleep(500);
await screenshot('desktop_fight2.png');

// ---------- выход в меню
await evaluate(`__game.goMenu()`);
await sleep(400);
r = await evaluate(`JSON.stringify({state: __game.state, hudHidden: document.getElementById('hud').classList.contains('hidden'), menuHidden: document.getElementById('menu').classList.contains('hidden'), wallet: __game.wallet, walletUi: document.getElementById('wallet-count').textContent, roots: __game.roots.map(n => n.name)})`);
check(JSON.parse(r).state === 'menu' && JSON.parse(r).hudHidden && !JSON.parse(r).menuHidden, 'возврат в меню', r);
check(JSON.parse(r).roots.length === 1, 'после выхода в меню на сцене нет лишних бойцов', JSON.stringify(JSON.parse(r).roots));

// ---------- магазин
await evaluate(`(() => { __game.wallet = CLASS_BY_ID.axe.cost + 2; __game.saveProgress(); __game.updateWalletUi(); __game.updateClassInfo(); __game.selectClass('axe'); return 1; })()`);
await sleep(300);
r = await evaluate(`JSON.stringify({name: document.getElementById('sel-name').textContent, buyHidden: document.getElementById('btn-buy').classList.contains('hidden'), buyText: document.getElementById('btn-buy').textContent, playDisabled: document.getElementById('btn-play').disabled})`);
console.log('SHOP LOCKED:', r);
const shop = JSON.parse(r);
check(shop.name === 'Берсерк' && !shop.buyHidden && shop.playDisabled, 'закрытый класс показывает кнопку покупки', r);
await screenshot('desktop_menu_axe_locked.png');
await evaluate(`document.getElementById('btn-buy').click()`);
await sleep(300);
r = await evaluate(`JSON.stringify({wallet: __game.wallet, unlocked: __game.unlocked, playDisabled: document.getElementById('btn-play').disabled, buyHidden: document.getElementById('btn-buy').classList.contains('hidden'), playText: document.getElementById('btn-play').textContent, hint: document.getElementById('buy-hint').textContent})`);
console.log('SHOP BOUGHT:', r);
const bought = JSON.parse(r);
check(bought.wallet === 2 && bought.unlocked.includes('axe') && !bought.playDisabled && bought.buyHidden, 'покупка класса за ракушки', r);
await screenshot('desktop_menu_axe.png');

// ---------- выбор лучника и проверка сохранения
await evaluate(`__game.selectClass('bow')`);
await sleep(400);
await screenshot('desktop_menu_bow.png');

// ---------- сохранение между перезагрузками
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(700);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu reload');
await sleep(500);
r = await evaluate(`JSON.stringify({wallet: __game.wallet, unlocked: __game.unlocked, selected: __game.selected, cards: document.querySelectorAll('.class-card').length, locked: document.querySelectorAll('.class-card.locked').length})`);
console.log('RELOAD:', r);
const saved = JSON.parse(r);
check(saved.wallet === 2 && saved.unlocked.includes('axe') && saved.selected === 'bow', 'прогресс сохраняется после перезагрузки', r);

console.log('ERRORS window:', await evaluate(`JSON.stringify(window.__errors || [])`));
console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'play_log.json'), JSON.stringify({ logs, problems }, null, 2));
process.exit(0);
