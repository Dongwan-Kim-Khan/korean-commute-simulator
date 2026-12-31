// The picture on the title (src/ui/front): the people at the front door of the bus, the same people with their eyes shut,
// and the kick that clears the way, upright and on its side. All of it is taken in the game itself.
//   npm run dev, and in another window:   node assets_src/front/make.mjs [tall|wide] [--show=<folder for the pictures as they were taken>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--'));
const show = args.find((a) => a.startsWith('--show='))?.slice(7);
const port = process.env.PORT ?? '5190';
const here = new URL('./', import.meta.url);
const out = fileURLToPath(new URL('../../src/ui/front/', here));
mkdirSync(out, { recursive: true });
if (show) mkdirSync(show, { recursive: true });

/** `at`: which sixtieth of a second of the kick is on each picture of its sheet (src/ui/film.ts knows how long each one stays). */
const at = [2, 4, 6, 8, 10, 13, 17, 21, 24, 26, 28, 31, 34, 39, 46, 56];
const SHAPES = {
  tall: { w: 900, h: 1600, small: [414, 736], stand: { x: 10.12, pitch: 0.1 } },
  wide: { w: 1600, h: 900, small: [768, 432], stand: { x: 10, yaw: 0.32, pitch: 0.06, fov: 60 } },
};
const COLS = 4;

const b = await chromium.launch({ channel: 'chromium', args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] });
const desk = await (await b.newContext()).newPage(); // cuts and packs them
await desk.goto('about:blank');
/** Pictures drawn into one, `f` says how: a function of (canvas context, images). */
const pack = async (w, h, pics, quality, f, extra) => {
  const url = await desk.evaluate(async ([w, h, pics, quality, code, extra]) => {
    const imgs = await Promise.all(pics.map(async (p) => { const i = new Image(); i.src = p; await i.decode(); return i; }));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
    (0, eval)(`(${code})`)(g, imgs, w, h, extra);
    return new Promise((ok) => c.toBlob((x) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(x); }, 'image/webp', quality));
  }, [w, h, pics, quality, f.toString(), extra]);
  return Buffer.from(url.split(',')[1], 'base64');
};
const save = (name, data) => { writeFileSync(out + name, data); console.log(name, Math.round(data.length / 1000) + ' KB'); };

for (const [shape, s] of Object.entries(SHAPES)) {
  if (only && only !== shape) continue;
  const c = await b.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.warn(shape, e.message));
  // as many pixels as asked for, and a left hand that is a fist as well
  const swap = (file, pairs) => p.route((u) => u.pathname.endsWith(file), async (route) => {
    const r = await route.fetch(); let t = await r.text();
    for (const [a, q] of pairs) { if (!a.test(t)) throw new Error(`${file}: ${a}`); t = t.replace(a, q); }
    await route.fulfill({ response: r, body: t });
  });
  await swap('/src/game/Game.ts', [[/const budget = /, 'const budget = 90 + '], [/this\.lowQ \? 1 : 1\.5/, 'this.lowQ ? 1 : 4']]);
  await swap('/src/game/ViewModel.ts', [[/L\.toCurl \+= \(0?\.3 - L\.toCurl\) \* q/, 'for (const a of [L, R]) a.toCurl += (0.95 - a.toCurl) * Math.min(1, q * 1.7)']]);
  await p.goto(`http://127.0.0.1:${port}/?day=mon&from=bus&fresh&nostory&lock=0&fps=0&q=high&fixedres&seed=3`);
  await p.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.perf?.ready, null, { timeout: 90000 });
  await p.click('#btn-start');
  await p.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 60000 });
  await p.addStyleTag({ content: '#app > :not(canvas) { visibility: hidden !important } #app > :not(canvas) * { visibility: hidden !important }' });
  await p.evaluate(() => { window.__TOEGEUN_DEBUG__.film(true); window.__TOEGEUN_DEBUG__.god(true); });
  await p.addScriptTag({ content: readFileSync(new URL('stage.js', here), 'utf8') });
  const take = async (name) => { const png = await p.screenshot(); if (show) writeFileSync(`${show}/${shape}_${name}.png`, png); return `data:image/png;base64,${png.toString('base64')}`; };
  await p.evaluate((v) => { window.FRONT.stand(v); window.FRONT.pass(80); }, s.stand);
  const open = await take('open');
  await p.evaluate(() => { window.FRONT.blink(); window.FRONT.pass(4); });
  const shut = await take('shut');
  await p.evaluate(() => window.FRONT.pass(40));
  await p.evaluate(() => window.FRONT.kick());
  const kick = []; let t = 0;
  for (const n of at) { await p.evaluate((k) => window.FRONT.pass(k), n - t); t = n; kick.push(await take(`kick${String(n).padStart(2, '0')}`)); }
  await c.close();

  save(`${shape}.webp`, await pack(s.w, s.h, [open], 0.8, (g, [a], w, h) => g.drawImage(a, 0, 0, w, h)));
  // only what the lids have changed, a little wider than that
  save(`${shape}-blink.webp`, await pack(s.w, s.h, [open, shut], 0.72, (g, [a, q], w, h) => {
    g.drawImage(a, 0, 0, w, h); const o = g.getImageData(0, 0, w, h).data;
    g.drawImage(q, 0, 0, w, h); const all = g.getImageData(0, 0, w, h); const d = all.data;
    const hit = new Uint8Array(w * h);
    for (let i = 0; i < hit.length; i += 1) hit[i] = Math.abs(d[i * 4] - o[i * 4]) + Math.abs(d[i * 4 + 1] - o[i * 4 + 1]) + Math.abs(d[i * 4 + 2] - o[i * 4 + 2]) > 90 ? 1 : 0;
    const R = Math.round(w / 110); const row = new Uint8Array(w * h); const wide = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (hit[y * w + x]) for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k += 1) row[y * w + k] = 1;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (row[y * w + x]) for (let k = Math.max(0, y - R); k <= Math.min(h - 1, y + R); k += 1) wide[k * w + x] = 1;
    for (let i = 0; i < wide.length; i += 1) if (!wide[i]) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = d[i * 4 + 3] = 0;
    g.putImageData(all, 0, 0);
  }));
  const [fw, fh] = s.small;
  save(`${shape}-kick.webp`, await pack(fw * COLS, fh * Math.ceil(at.length / COLS), kick, 0.62, (g, all, _w, _h, [fw, fh, cols]) => all.forEach((a, i) => g.drawImage(a, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh)), [fw, fh, COLS]));
}
await b.close();
