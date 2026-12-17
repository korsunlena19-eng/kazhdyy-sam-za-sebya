/* Проверка мобильной раскладки и сенсорного управления через CDP. Запуск: node mobile_test.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9334';
const OUT = path.join(ROOT, 'screenshots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (cond, label, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra ? ' :: ' + extra : '')); if (!cond) problems.push('check failed: ' + label + (extra ? ' :: ' + extra : '')); };

const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
const page = list.filter((t) => t.type === 'page').find((p) => p.url.includes('127.0.0.1:8765')) || list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || ''); console.log('EXCEPTION', t.slice(0, 500)); problems.push('exception: ' + t.slice(0, 300)); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const t = m.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '); console.log('CONSOLE ERROR', t.slice(0, 400)); problems.push('console.error: ' + t.slice(0, 300)); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 25000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) { const d = r.exceptionDetails; const t = d.text + ' ' + ((d.exception && d.exception.description) || ''); console.log('EVAL ERROR:', t.slice(0, 600)); problems.push('eval: ' + t.slice(0, 250)); return undefined; }
  return r.result.value;
}
async function screenshot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); console.log('SHOT', name); }
async function waitFor(expr, timeoutMs = 25000, label = '') { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); } problems.push('timeout: ' + (label || expr)); console.log('TIMEOUT', label || expr); return null; }
async function touch(type, x, y) {
  const points = type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }];
  await send('Input.dispatchTouchEvent', { type, touchPoints: points });
}
const rectOf = async (sel) => JSON.parse(await evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify({x:b.left+b.width/2, y:b.top+b.height/2, w:b.width, h:b.height, top:b.top, left:b.left, bottom:b.bottom, right:b.right}); })()`));

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low&touch=1' });
await sleep(800);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu');
await sleep(900);
await screenshot('mobile_menu_landscape.png');
let r = await evaluate(`(() => { const R = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return {l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom)}; }; const cc = document.getElementById('class-cards'); return JSON.stringify({ w: innerWidth, h: innerHeight, touch: document.body.classList.contains('touch'), cards: document.querySelectorAll('.class-card').length, play: R('#btn-play'), buyHint: R('#buy-hint'), classPanel: R('.class-panel'), infoPanel: R('.info-panel'), ccScroll: cc.scrollHeight, ccClient: cc.clientHeight, title: R('.brand h1') }); })()`);
console.log('MENU LAYOUT:', r);
let L = JSON.parse(r);
check(L.touch && L.cards === 6, 'мобильный режим: 6 классов, сенсорный UI', r);
check(L.play.b <= L.h && L.play.t >= 0 && L.play.l >= 0 && L.play.r <= L.w, 'кнопка «В бой!» видна в ландшафте 844×390', JSON.stringify(L.play));
check(L.classPanel.b <= L.h + 1 && L.infoPanel.b <= L.h + 1, 'панели помещаются по высоте', JSON.stringify({ c: L.classPanel, i: L.infoPanel }));

// ---------- бой на телефоне
await evaluate(`document.getElementById('btn-play').click()`);
await evaluate(`__game.simulate(3.5)`);
r = await evaluate(`JSON.stringify({state: __game.state, touchControls: getComputedStyle(document.getElementById('touch-controls')).display, keyHints: getComputedStyle(document.getElementById('key-hints')).display})`);
check(JSON.parse(r).state === 'fighting' && JSON.parse(r).touchControls !== 'none', 'бой начался, сенсорные кнопки показаны', r);
// заглушим ИИ и поставим бойцов рядом для проверок
await evaluate(`(() => { const g = __game; g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; g.player.x = 0; g.player.z = 3.0; g.bot.x = 0; g.bot.z = 0.5; g.player.yaw = Math.PI; g.bot.yaw = 0; g.player.attackT = -1; g.snapCamera(); return 1; })()`);
await sleep(700);
await screenshot('mobile_fight_landscape.png');

// джойстик
const joy = await rectOf('#joy');
await touch('touchStart', joy.x, joy.y);
await touch('touchMove', joy.x, joy.y - joy.h * 0.3);
await sleep(200);
r = await evaluate(`JSON.stringify({active: __game.joyActive, x: +__game.joyX.toFixed(2), y: +__game.joyY.toFixed(2), knob: document.getElementById('joy-knob').style.transform})`);
console.log('JOY:', r);
check(JSON.parse(r).active && JSON.parse(r).y > 0.5, 'джойстик ловит касание и тянется вверх', r);
const pz0 = await evaluate(`__game.player.z`);
await evaluate(`__game.simulate(0.4)`);
const pz1 = await evaluate(`__game.player.z`);
check(pz1 < pz0 - 0.5, 'джойстик двигает бойца', `z ${pz0.toFixed(2)} -> ${pz1.toFixed(2)}`);
await touch('touchEnd', 0, 0);
await sleep(150);
r = await evaluate(`JSON.stringify({active: __game.joyActive, x: __game.joyX, y: __game.joyY})`);
check(!JSON.parse(r).active, 'джойстик отпускается', r);

// кнопка удара (удержание)
await evaluate(`(() => { const g = __game; g.player.x = 0; g.player.z = 2.0; g.bot.x = 0; g.bot.z = 0.3; g.player.attackT = -1; g.bot.iframes = 0; g.player.hurtT = 0; g.player.dmgDealt = 0; g.player.attackCount = 0; g.bot.hp = g.bot.maxHp; g.snapCamera(); return 1; })()`);
const atk = await rectOf('#tbtn-attack');
await touch('touchStart', atk.x, atk.y);
await sleep(200);
r = await evaluate(`JSON.stringify({held: __game.touchAttack, atk: __game.player.attackCount, attackT: +(__game.player.attackT || 0).toFixed(2)})`);
console.log('ATTACK BTN (down):', r);
await evaluate(`__game.simulate(0.55)`);
await touch('touchEnd', atk.x, atk.y);
await sleep(200);
r = await evaluate(`JSON.stringify({held: __game.touchAttack, atk: __game.player.attackCount, botHp: __game.bot.hp, maxHp: __game.bot.maxHp, dmg: Math.round(__game.player.dmgDealt)})`);
console.log('ATTACK BTN (after):', r);
check(JSON.parse(r).dmg > 0 && !JSON.parse(r).held, 'кнопка «Удар» бьёт и отпускается', r);

// блок
const blk = await rectOf('.tbtn-block');
await evaluate(`(() => { const g = __game; g.touchAttack = false; g.player.attackT = -1; g.player.attackBuffer = 0; g.player.hurtT = 0; g.player.dodgeT = -1; g.player.specialT = -1; return 1; })()`);
await touch('touchStart', blk.x, blk.y);
await sleep(150);
await evaluate(`__game.simulate(0.1)`);
r = await evaluate(`JSON.stringify({held: __game.touchBlock, blocking: __game.player.blocking})`);
check(JSON.parse(r).held && JSON.parse(r).blocking, 'кнопка «Блок» ставит защиту', r);
await touch('touchEnd', blk.x, blk.y);
await sleep(150);
r = await evaluate(`__game.touchBlock`);
check(r === false, '«Блок» отпускается', String(r));

// рывок
const dg = await rectOf('.tbtn-dodge');
await evaluate(`(() => { const g = __game; g.player.attackT = -1; g.player.hurtT = 0; g.player.dodgeCd = 0; g.player.dodgeT = -1; return 1; })()`);
await touch('touchStart', dg.x, dg.y);
await sleep(80);
await touch('touchEnd', dg.x, dg.y);
await evaluate(`__game.simulate(0.1)`);
r = await evaluate(`JSON.stringify({dodgeCd: +__game.player.dodgeCd.toFixed(2), dodgeT: +__game.player.dodgeT.toFixed(2), iframes: +__game.player.iframes.toFixed(2)})`);
check(JSON.parse(r).dodgeCd > 0, 'кнопка «Рывок» запускает кувырок', r);
await evaluate(`__game.simulate(0.4)`);

// суперудар
const sp = await rectOf('#tbtn-special');
await evaluate(`(() => { const g = __game; g.player.x = 0; g.player.z = 2.0; g.bot.x = 0; g.bot.z = 0.3; g.player.attackT = -1; g.player.specialT = -1; g.player.specialCd = 0; g.player.hurtT = 0; g.player.dodgeT = -1; g.bot.iframes = 0; g.bot.hurtT = 0; g.bot.hp = g.bot.maxHp; g.player.specialCd = 0; return 1; })()`);
await touch('touchStart', sp.x, sp.y);
await sleep(80);
await touch('touchEnd', sp.x, sp.y);
await evaluate(`__game.simulate(0.9)`);
r = await evaluate(`JSON.stringify({cd: +__game.player.specialCd.toFixed(1), botHp: __game.bot.hp, maxHp: __game.bot.maxHp, specialBtn: document.getElementById('tbtn-special').textContent})`);
check(JSON.parse(r).cd > 0 && JSON.parse(r).botHp < JSON.parse(r).maxHp, 'кнопка «Супер» применяет суперудар', r);
await sleep(300);
await screenshot('mobile_fight_special.png');

// пауза кнопкой и возврат
const pauseBtn = await rectOf('#btn-pause');
await touch('touchStart', pauseBtn.x, pauseBtn.y); await sleep(60); await touch('touchEnd', pauseBtn.x, pauseBtn.y);
await sleep(300);
r = await evaluate(`JSON.stringify({state: __game.state, pauseVisible: !document.getElementById('pause-screen').classList.contains('hidden'), pauseCard: (() => { const b = document.querySelector('.pause-card').getBoundingClientRect(); return {t: Math.round(b.top), b: Math.round(b.bottom)}; })(), vh: innerHeight})`);
console.log('PAUSE MOBILE:', r);
check(JSON.parse(r).state === 'paused' && JSON.parse(r).pauseVisible, 'кнопка паузы работает на телефоне', r);
await screenshot('mobile_pause.png');
await evaluate(`document.getElementById('btn-resume').click()`);
await sleep(200);

// победа и результаты на телефоне
await evaluate(`(() => { const g = __game, P = g.player, B = g.bot; B.hp = 1; B.iframes = 0; B.hurtT = 0; B.aiBlock = false; B.blocking = false; P.x = 0; P.z = 2.0; B.x = 0; B.z = 0.3; P.attackT = -1; P.hurtT = 0; P.yaw = Math.PI; g.keys.KeyJ = true; g.simulate(0.5); g.keys.KeyJ = false; g.simulate(2.2); return g.state; })()`);
await sleep(500);
r = await evaluate(`JSON.stringify({state: __game.state, title: document.getElementById('res-title').textContent, overlay: !document.getElementById('results').classList.contains('hidden'), card: (() => { const b = document.querySelector('.result-card').getBoundingClientRect(); return {t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right)}; })(), w: innerWidth, h: innerHeight})`);
console.log('RESULTS MOBILE:', r);
check(JSON.parse(r).state === 'results' && JSON.parse(r).overlay, 'результаты на телефоне', r);
await screenshot('mobile_results.png');

// ---------- портрет
await evaluate(`__game.goMenu(); document.getElementById('results').classList.add('hidden'); 1`);
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await sleep(600);
await screenshot('mobile_menu_portrait.png');
r = await evaluate(`(() => { const R = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return {l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom)}; }; return JSON.stringify({ w: innerWidth, h: innerHeight, play: R('#btn-play'), classPanel: R('.class-panel'), infoPanel: R('.info-panel'), cols: (() => { const c = document.querySelector('.menu-cols'); const b = c.getBoundingClientRect(); return {t: Math.round(b.top), b: Math.round(b.bottom), scrollH: c.scrollHeight, clientH: c.clientHeight}; })(), overflowX: document.documentElement.scrollWidth > innerWidth }); })()`);
console.log('PORTRAIT MENU:', r);
L = JSON.parse(r);
check(L.play.b <= L.h && L.play.r <= L.w && L.play.l >= 0 && !L.overflowX, 'портретное меню: кнопка «В бой!» в пределах экрана', r);
await evaluate(`document.getElementById('btn-play').click()`);
await evaluate(`__game.simulate(3.5)`);
await sleep(700);
await screenshot('mobile_fight_portrait.png');
r = await evaluate(`JSON.stringify({state: __game.state, rotateHint: getComputedStyle(document.getElementById('rotate-hint')).display, touch: document.body.classList.contains('touch')})`);
console.log('PORTRAIT FIGHT:', r);
await evaluate(`__game.goMenu()`);
await sleep(300);

// вернуть десктопные метрики
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 1, mobile: false });
await sleep(300);

console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'mobile_log.json'), JSON.stringify({ problems }, null, 2));
process.exit(0);
