import { mkdirSync } from 'node:fs';
import { fileURLToPath as here } from 'node:url';
import { chromium } from '../../node_modules/@playwright/test/index.mjs';
export let PORT = process.env.PORT ?? '5190';
/** The dev server if one is running; otherwise one of our own, only for as long as this script runs. */
export let own = null;
let up = null; // several runs at once share one server
let users = 0;
export const serve = () => (up ??= start());
async function start() {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/`, { signal: AbortSignal.timeout(2500) });
    if (r.ok) return;
  } catch { /* nobody there */ }
  const { createServer } = await import('../../node_modules/vite/dist/node/index.js');
  const { fileURLToPath } = await import('node:url');
  own = await createServer({ root: fileURLToPath(new URL('../../', import.meta.url)), logLevel: 'error', server: { host: '127.0.0.1', port: 5300 + Math.floor(Math.random() * 500), strictPort: false, hmr: false } });
  await own.listen();
  PORT = String(own.httpServer.address().port);
}
export async function open({ q = '', w = 1280, h = 720, mobile = false, start = true, out = here(new URL('../../artifacts/play', import.meta.url)), char = 'worker', init = '' } = {}) {
  await serve();
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium', args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] });
  users += 1;
  browser.on('disconnected', () => { users -= 1; setTimeout(() => { if (users > 0 || !own) return; own.close(); own = null; up = null; }, 600); });
  const [mw, mh] = Array.isArray(mobile) ? mobile : [390, 844];
  const ctx = await browser.newContext(mobile ? { viewport: { width: mw, height: mh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: w, height: h } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?char=${char}${q}`);
  await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.perf?.ready, null, { timeout: 60000 });
  const g = {
    page, browser, errors,
    wait: (ms) => page.waitForTimeout(ms),
    dbg: (fn, ...a) => page.evaluate(([f, args]) => window.__TOEGEUN_DEBUG__[f](...args), [fn, a]),
    st: () => page.evaluate(() => {
      const D = window.__TOEGEUN_DEBUG__; const d = window.__THREE_GAME_DIAGNOSTICS__; const s = D.stats();
      return { phase: d.phase, t: +d.elapsed.toFixed(1), x: +d.player.position.x.toFixed(2), z: +d.player.position.z.toFixed(2), v: +d.player.speed.toFixed(2), room: s.room, obj: D.objective(), force: d.forceCount, rage: Math.round(d.rage), sleepy: Math.round(d.sleepy), melee: s.melee, aim: s.aim, free: s.freeSeats, seated: s.seated, doze: s.doze, prompt: document.getElementById('prompt').hidden ? '' : document.getElementById('prompt').textContent };
    }),
    log: async (tag) => { const s = await g.st(); console.log(tag.padEnd(26), JSON.stringify(s)); return s; },
    shot: async (n) => { await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setPausedForScreenshot(true)); await page.screenshot({ path: `${out}/${n}.png` }); await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setPausedForScreenshot(false)); },
    look: (yaw, pitch = 0.12) => g.dbg('look', yaw, pitch),
    walk: async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); },
    hit: () => page.keyboard.press('KeyF'),
    people: (kinds) => g.dbg('people').then((p) => (kinds ? p.filter((n) => kinds.includes(n.kind)) : p)),
    text: () => page.evaluate(() => [...document.querySelectorAll('.bubble,.pop')].map((e) => e.textContent)),
    startRun: async () => { await page.click('#btn-start'); await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 60000 }); },
    result: () => page.evaluate(() => ({ phase: window.__THREE_GAME_DIAGNOSTICS__.phase, title: document.getElementById('result-title')?.textContent, stars: document.getElementById('result-stars')?.textContent, pay: document.getElementById('result-pay')?.textContent, body: document.getElementById('result-body')?.textContent })),
    close: async () => { console.log('ERRORS', JSON.stringify(errors.slice(0, 8))); await browser.close(); },
  };
  if (start) await g.startRun();
  return g;
}
export const PI = Math.PI;
