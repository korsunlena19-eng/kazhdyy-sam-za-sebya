/* Проверка каждого класса: обычная атака наносит урон, суперудар даёт свой эффект. node classes_test.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9334';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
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
async function evaluate(expression) { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) { const d = r.exceptionDetails; console.log('EVAL ERROR:', (d.text + ' ' + ((d.exception && d.exception.description) || '')).slice(0, 700)); problems.push('eval error'); return undefined; } return r.result.value; }
async function waitFor(expr, timeoutMs = 25000) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); } console.log('TIMEOUT', expr); return null; }
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setTouchEmulationEnabled', { enabled: false });
await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 640, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(900);
await waitFor('!!(window.__game && window.__game.state === "menu")');
await sleep(500);
const ids = await evaluate(`(() => { const g = __game; g.wallet = 0; g.unlocked = g.classes.map(c => c.id); g.saveProgress(); return JSON.stringify(g.classes.map(c => c.id)); })()`);
const classes = JSON.parse(ids);
console.log('CLASSES:', classes.length);
for (const id of classes) {
  const r = await evaluate(`(() => {
    const g = __game, c = CLASS_BY_ID[${JSON.stringify(id)}];
    g.unlocked = g.classes.map(x => x.id);
    g.selected = ${JSON.stringify(id)};
    g.botThinkOrig = g.botThinkOrig || g.botThink;
    g.botThink = g.botThinkOrig;
    g.startRound('sword');
    g.simulate(3.4);
    if (g.state !== 'fighting') return { id: ${JSON.stringify(id)}, err: 'not fighting: ' + g.state };
    g.botThink = function (f) { f.aiMoveX = 0; f.aiMoveZ = 0; f.aiBlock = false; f.aiBlock = false; };
    const P = g.player, B = g.bot;
    function place(dist) {
      P.x = 0; P.z = dist; B.x = 0; B.z = 0; P.yaw = Math.PI; B.yaw = 0;
      P.hurtT = 0; B.hurtT = 0; B.iframes = 0; P.iframes = 0; P.attackT = -1; P.specialT = -1; P.dodgeT = -1;
      P.blocking = false; P.attackBuffer = 0; P.kvx = 0; P.kvz = 0; B.kvx = 0; B.kvz = 0;
      B.hp = B.maxHp; P.hp = P.maxHp; B.dead = false; P.dead = false; B.specialT = -1; B.attackT = -1;
      g.snapCamera();
    }
    const isRanged = c.attackType === 'ranged';
    // --- обычная атака
    place(isRanged ? 4.0 : Math.max(1.2, Math.min(c.range - 0.35, 2.2)));
    P.attackCount = 0; P.dmgDealt = 0;
    const hp0 = B.hp;
    g.keys.KeyJ = true; g.simulate(isRanged ? 1.05 : 0.9); g.keys.KeyJ = false;
    const attackDmg = hp0 - B.hp;
    // --- суперудар
    const st = c.special.type;
    const dist = st === 'lunge' || st === 'dash' ? 3.0 : (st === 'orb' ? 4.0 : (st === 'volley' ? 3.2 : 2.2));
    place(dist);
    B.hp = B.maxHp; P.hp = Math.round(P.maxHp * 0.5); P.specialCd = 0; P.specialT = -1; P.attackT = -1; P.hurtT = 0; P.blocking = false; P.dodgeT = -1;
    const php0 = P.hp, bhp0 = B.hp;
    g.input.special = true; g.simulate(0.06);
    let t = 0; while (P.specialT >= 0 && t < 3) { g.simulate(0.1); t += 0.1; }
    g.simulate(0.4);
    const specialHp = B.hp;
    const ok = st === 'heal' ? P.hp > php0 : B.hp < bhp0;
    return { id: c.id, attackDmg: Math.round(attackDmg), special: st, specialDmg: Math.round(bhp0 - specialHp), healed: P.hp - php0, effectOk: ok, state: g.state, err: null };
  })()`);
  if (!r || r.err) { console.log('FAIL', id, r && r.err); problems.push(id + ': ' + (r && r.err)); continue; }
  const ok = r.attackDmg > 0 && r.effectOk;
  console.log((ok ? 'PASS ' : 'FAIL ') + r.id.padEnd(10) + ' атака=' + String(r.attackDmg).padStart(3) + '  супер=' + r.special.padEnd(6) + ' урон=' + String(r.specialDmg).padStart(3) + ' лечение=' + (r.healed || 0) + '  [' + r.state + ']');
  if (!ok) problems.push(r.id + ': attack=' + r.attackDmg + ' special=' + r.special + ' effectOk=' + r.effectOk + ' dmg=' + r.specialDmg + ' healed=' + r.healed);
}
console.log('ERRORS window:', await evaluate(`JSON.stringify(window.__errors || [])`));
console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'classes_log.json'), JSON.stringify({ problems }, null, 2));
process.exit(0);
