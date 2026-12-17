/* Быстрая проверка загрузки игры через CDP (headless Edge). Запуск: node smoke.mjs [порт] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '9334';
const OUT = path.join(ROOT, 'screenshots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findPages() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const j = await r.json();
      const pages = j.filter((t) => t.type === 'page');
      if (pages.length) return pages;
    } catch (e) { /* not up */ }
    await sleep(250);
  }
  throw new Error('CDP endpoint not available');
}

const pages = await findPages();
const page = pages.find((p) => p.url.includes('127.0.0.1:8765/index.html')) || pages.find((p) => p.url.startsWith('http')) || pages[0];
console.log('PAGE:', page.url);

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0;
const pending = new Map();
const problems = [];
const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) p.reject(new Error(JSON.stringify(msg.error))); else p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = msg.params.args.map((a) => a.value !== undefined ? a.value : (a.description || a.type)).join(' ');
    logs.push({ type: msg.params.type, text });
    if (msg.params.type === 'error' || msg.params.type === 'warning') console.log('CONSOLE', msg.params.type, text.slice(0, 600));
    if (msg.params.type === 'error') problems.push('console.error: ' + text.slice(0, 400));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    const text = d.text + ' ' + ((d.exception && (d.exception.description || d.exception.value)) || '');
    logs.push({ type: 'exception', text });
    problems.push('exception: ' + text.slice(0, 600));
    console.log('EXCEPTION:', text.slice(0, 900));
  } else if (msg.method === 'Log.entryAdded') {
    const e = msg.params.entry;
    if (e.level === 'error' || e.level === 'warning') console.log('LOG', e.level, e.text.slice(0, 300), e.url || '');
    if (e.level === 'error' && !/favicon/.test(e.text)) problems.push('log.error: ' + e.text.slice(0, 300));
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expression, awaitPromise = false) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    const text = d.text + ' ' + ((d.exception && d.exception.description) || '');
    console.log('EVAL ERROR:', text.slice(0, 800));
    problems.push('eval: ' + expression.slice(0, 100) + ' -> ' + text.slice(0, 400));
    return undefined;
  }
  return r.result.value;
}
async function screenshot(name, clip) {
  const params = { format: 'png' };
  if (clip) params.clip = clip;
  const r = await send('Page.captureScreenshot', params);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('SHOT', name);
}
async function waitFor(expr, timeoutMs = 25000, label = '') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await evaluate(expr);
    if (v) return v;
    await sleep(200);
  }
  problems.push('timeout: ' + (label || expr));
  console.log('TIMEOUT', label || expr);
  return null;
}

await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8765/index.html' });
await sleep(800);

const ready = await waitFor('!!(window.__game && window.__game.state === "menu")', 30000, 'menu');
console.log('READY:', ready);
await sleep(1500);
const info = await evaluate(`(() => { const g = window.__game; if (!g) return 'no game';
  return JSON.stringify({ state: g.state, roots: g.roots.length, tris: g.renderer.stats.tris, draws: g.renderer.stats.draws,
    arenaTris: g.arena.triangles, torches: g.torches.length, preview: !!g.preview, wallet: g.wallet, selected: g.selected,
    renderer: g.renderer.gl.getParameter(g.renderer.gl.VERSION), errors: window.__errors });
})()`);
console.log('INFO:', info);
console.log('UI:', await evaluate(`JSON.stringify({ cards: document.querySelectorAll('.class-card').length,
  name: document.getElementById('sel-name').textContent, canvas: [document.getElementById('game-canvas').clientWidth, document.getElementById('game-canvas').clientHeight],
  loadingHidden: document.getElementById('loading').classList.contains('hidden'), menuHidden: document.getElementById('menu').classList.contains('hidden') })`));
await screenshot('desktop_menu.png');

console.log('PROBLEMS:', problems.length);
for (const p of problems) console.log(' -', p);
fs.writeFileSync(path.join(ROOT, 'test', 'smoke_log.json'), JSON.stringify({ logs, problems }, null, 2));
process.exit(0);
