/* Прогон всех классов против всех: скрипт «нажимает» W+атаку+супер, ИИ бота — настоящий.
   Проверяет отсутствие ошибок во всех ветках боя и собирает статистику. node balance.mjs [порт] [сколько классов (6)] */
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
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 90000); pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } }); ws.send(JSON.stringify({ id, method, params })); });
process.on('unhandledRejection', (e) => { console.log('TEST FAILED:', e && e.message); process.exit(3); });
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) { const d = r.exceptionDetails; const t = d.text + ' ' + ((d.exception && (d.exception.description) || '')); console.log('EVAL ERROR:', t.slice(0, 800)); problems.push('eval: ' + t.slice(0, 400)); return undefined; }
  return r.result.value;
}
async function waitFor(expr, timeoutMs = 25000, label = '') { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const v = await evaluate(expr); if (v) return v; await sleep(150); } problems.push('timeout: ' + (label || expr)); return null; }

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 640, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html?fx=low' });
await sleep(800);
await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu');
await sleep(500);
await evaluate(`(() => { const g = __game; g.botThinkOrig = g.botThink; g.wallet = 0; g.unlocked = g.classes.map(c => c.id); g.saveProgress(); return g.classes.length; })()`);

const ids = await evaluate(`__game.classes.map(c => c.id)`);
const sampleArg = parseInt(process.argv[3] || '6', 10);
const sample = Math.max(1, Math.min(ids.length - 1, isNaN(sampleArg) ? 6 : sampleArg));
const results = [];
for (const pId of ids) {
  const pool = ids.filter((id) => id !== pId);
  const bots = [];
  for (let k = 0; k < sample; k++) {
    const pickBot = pool[Math.floor(k * pool.length / sample) % pool.length];
    if (bots.indexOf(pickBot) < 0) bots.push(pickBot);
  }
  for (const bId of bots) {
    const t0 = Date.now();
    const r = await evaluate(`(() => {
      const g = __game;
      g.botThink = g.botThinkOrig;
      g.selected = ${JSON.stringify(pId)};
      g.startRound(${JSON.stringify(bId)});
      g.simulate(3.4);
      if (g.state !== 'fighting') return { err: 'bad state ' + g.state };
      g.keys.KeyW = true; g.keys.KeyJ = true;
      let t = 0, err = null;
      try {
        while (t < 80 && g.state === 'fighting') {
          if (g.player.specialCd <= 0.05 && g.player.attackT < 0 && g.player.hurtT <= 0) g.input.special = true;
          const dx = g.bot.x - g.player.x, dz = g.bot.z - g.player.z;
          if (g.bot.attackT >= 0 && g.bot.attackT < 0.12 && Math.hypot(dx, dz) < 3.2) g.input.dodge = true;
          g.simulate(0.25); t += 0.25;
        }
      } catch (e) { err = String(e && e.stack || e); }
      g.keys.KeyW = false; g.keys.KeyJ = false;
      if (g.state === 'roundover') { try { g.simulate(2.2); } catch (e) { err = err || String(e && e.stack || e); } }
      return { p: ${JSON.stringify(pId)}, b: ${JSON.stringify(bId)}, state: g.state, winner: g.winner, time: +g.round.time.toFixed(1), pHp: Math.round(g.player.hp), bHp: g.bot ? Math.round(g.bot.hp) : -1, shells: g.round.shells, err: err, attackCount: g.player.attackCount, specialsUsed: g.player.specialCdMax ? 1 : 0 };
    })()`);
    if (!r || r.err) { problems.push('match error ' + pId + ' vs ' + bId + ': ' + (r && r.err)); console.log('ERR', pId, bId, r && r.err); }
    else if (r.state !== 'results') { problems.push('match did not finish: ' + pId + ' vs ' + bId + ' state=' + r.state + ' t=' + r.time); }
    results.push(r);
    console.log(`${pId.padEnd(8)} vs ${bId.padEnd(8)} -> ${String(r && r.winner).padEnd(6)} ${String(r && r.time).padStart(5)}s  pHp=${r && r.pHp} bHp=${r && r.bHp}  (${((Date.now() - t0) / 1000).toFixed(1)}s wall)`);
  }
}
console.log('\n=== ИТОГИ ===');
for (const pId of ids) {
  const mine = results.filter((r) => r && r.p === pId);
  const wins = mine.filter((r) => r.winner === 'player').length;
  const losses = mine.filter((r) => r.winner === 'bot').length;
  const draws = mine.filter((r) => r.winner === 'draw').length;
  const avgT = mine.reduce((s, r) => s + (r.time || 0), 0) / Math.max(1, mine.length);
  console.log(`${pId.padEnd(8)}: побед ${wins}, поражений ${losses}, ничьих ${draws}, среднее время ${avgT.toFixed(1)}с`);
}
const botWins = results.filter((r) => r && r.winner === 'bot').length;
console.log(`Всего матчей: ${results.length}, побед игрока: ${results.filter((r) => r && r.winner === 'player').length}, побед бота: ${botWins}`);
console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'balance_log.json'), JSON.stringify({ results, problems }, null, 2));
// вернуть сохранение профиля в исходное (не обязательно)
process.exit(0);
