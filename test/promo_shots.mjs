/* Красивые скриншоты для README и обложки. node promo_shots.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'screenshots');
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
process.on('unhandledRejection', (e) => { console.log('FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) { const d = r.exceptionDetails; console.log('EVAL ERROR:', (d.text + ' ' + ((d.exception && d.exception.description) || '')).slice(0, 600)); problems.push('eval error'); return undefined; }
  return r.result.value;
}
async function screenshot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); console.log('SHOT', name); }
async function waitFor(expr, timeoutMs = 25000) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); } console.log('TIMEOUT', expr); return null; }

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(900);
await waitFor('!!(window.__game && window.__game.state === "menu")');
await evaluate(`localStorage.clear()`);
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(900);
await waitFor('!!(window.__game && window.__game.state === "menu")');
await sleep(500);

// ---------- меню
await evaluate(`(() => { const g = __game; g.wallet = 10; g.unlocked = ['axe']; g.selected = 'sword'; g.saveProgress(); g.renderClassCards(); g.updateClassInfo(); g.updateWalletUi(); g.rebuildPreview(); return 1; })()`);
await sleep(1300);
await screenshot('menu.png');

// ---------- бой: удар мечом
await evaluate(`(() => { const g = __game; g.startRound('axe'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; const P = g.player, B = g.bot; P.x = -0.5; P.z = 2.45; B.x = 0.1; B.z = 0.55; P.yaw = Math.atan2(B.x - P.x, B.z - P.z); B.yaw = Math.atan2(P.x - B.x, P.z - B.z); g.snapCamera(); g.simulate(0.3); return 1; })()`);
await sleep(900);
await evaluate(`(() => { const g = __game; g.player.attackT = -1; g.player.hurtT = 0; g.player.attackBuffer = 0; g.bot.iframes = 0; g.bot.hurtT = 0; g.keys.KeyJ = true; g.simulate(0.225); g.keys.KeyJ = false; g.state = 'paused'; return JSON.stringify({botHp: g.bot.hp, attackT: +g.player.attackT.toFixed(2), dmg: Math.round(g.player.dmgDealt)}); })()`);
await screenshot('fight.png');
await evaluate(`__game.state = 'fighting'; 1`);
await sleep(300);

// ---------- суперудар «Вихрь клинков»
await evaluate(`(() => { const g = __game; const P = g.player, B = g.bot; P.attackT = -1; P.attackBuffer = 0; P.hurtT = 0; P.specialT = -1; P.specialCd = 0; P.x = -0.4; P.z = 2.5; B.x = 0.5; B.z = 0.45; B.hp = B.maxHp; B.iframes = 0; B.hurtT = 0; P.dmgDealt = 0; g.snapCamera(); g.simulate(0.25); g.input.special = true; g.simulate(0.4); g.state = 'paused'; return JSON.stringify({special: P.specialT, botHp: B.hp}); })()`);
await screenshot('special.png');
await evaluate(`__game.state = 'fighting'; 1`);
await sleep(300);

// ---------- ракушки на песке
await evaluate(`(() => { const g = __game; const P = g.player, B = g.bot; g.simulate(1.2); P.specialCd = 0; P.specialT = -1; P.attackT = -1; P.hurtT = 0; P.x = 1.2; P.z = 4.5; B.x = -0.6; B.z = 0.8; B.hp = Math.round(B.maxHp * 0.55); g.round.shells = 2; g.round.shellTimer = 0; g.updateHud(true); g.snapCamera(); g.simulate(0.1); g.round.shellTimer = 0; g.simulate(0.1); const s = g.shells; s.forEach((sh, i) => { if (i === 0) { sh.x = 0.4; sh.z = 3.1; } if (i === 1) { sh.x = -1.4; sh.z = 1.8; } if (sh.node) { sh.node.pos[0] = sh.x; sh.node.pos[2] = sh.z; } }); g.simulate(0.12); return JSON.stringify({shells: g.shells.length, roundShells: g.round.shells}); })()`);
await sleep(900);
await evaluate(`__game.state = 'paused'; 1`);
await screenshot('shells.png');
await evaluate(`__game.state = 'fighting'; 1`);

// ---------- результаты
await evaluate(`(() => { const g = __game; const P = g.player, B = g.bot; B.hp = 1; B.iframes = 0; B.hurtT = 0; P.hurtT = 0; P.attackT = -1; P.specialT = -1; P.x = -0.3; P.z = 2.0; B.x = 0.3; B.z = 0.5; P.yaw = Math.atan2(B.x - P.x, B.z - P.z); g.snapCamera(); g.simulate(0.15); g.keys.KeyJ = true; g.simulate(0.45); g.keys.KeyJ = false; g.simulate(2.2); return JSON.stringify({state: g.state, winner: g.winner, shells: g.round.shellsBanked, wallet: g.wallet}); })()`);
await sleep(700);
await screenshot('results.png');
await sleep(300);

// ---------- мобильные скриншоты (ландшафт)
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await evaluate(`(() => { const g = __game; g.goMenu(); g.enableTouch(true); g.wallet = 10; g.unlocked = ['axe']; g.selected = 'bow'; g.saveProgress(); g.renderClassCards(); g.updateClassInfo(); g.updateWalletUi(); g.rebuildPreview(); return 1; })()`);
await sleep(1400);
await screenshot('mobile-menu.png');
await evaluate(`(() => { const g = __game; g.startRound('spear'); g.simulate(3.4); g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; }; const P = g.player, B = g.bot; P.x = -0.9; P.z = 2.6; B.x = 0.5; B.z = 0.4; P.yaw = Math.atan2(B.x - P.x, B.z - P.z); B.yaw = Math.atan2(P.x - B.x, P.z - B.z); g.snapCamera(); g.simulate(0.3); g.keys.KeyJ = true; g.simulate(0.225); g.keys.KeyJ = false; g.state = 'paused'; return 1; })()`);
await sleep(900);
await screenshot('mobile-fight.png');
await evaluate(`__game.state = 'fighting'; 1`);

// вернуть десктоп
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await evaluate(`__game.goMenu(); __game.enableTouch(false); 1`);
await sleep(300);
console.log('PROBLEMS:', problems.length, problems);
process.exit(0);
