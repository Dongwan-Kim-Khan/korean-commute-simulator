/**
 * Paints the words of the worlds once, so that a slow laptop does not have to:
 *   SIGN_FONT=<path of Pretendard-Black.otf> node assets_src/worlds/signs.mjs [world ...]
 * The game's own SignBoard does the painting (src/world/Baked.ts), here in a browser with Pretendard Black (OFL).
 * Writes public/worlds/<world>.signs.webp and, into <world>.json, which words it holds. After a change to a text, a
 * sign style or a bake: run it again. Until then the game paints that board itself and says so in the console.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from '../../node_modules/vite/dist/node/index.js';
import { chromium } from '../../node_modules/@playwright/test/index.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// a heavy Korean font, for example Pretendard-Black.otf (OFL, https://github.com/orioncactus/pretendard): it is not part of the game
if (!process.env.SIGN_FONT) throw new Error('SIGN_FONT=<path of Pretendard-Black.otf>');
const FONT = process.env.SIGN_FONT;
/** Where the styles are, and how big the board is: the same as in the world's own loadBaked(). */
const WORLDS = { monday: ['MondayWorld', 2048], office: ['OfficeWorld', 2048], alley: ['AlleyWorld', 2048], hill: ['HillWorld', 1024], train: [null, 1024], store: ['StoreWorld', 1024] };

const which = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 5700 + Math.floor(Math.random() * 200), strictPort: false, hmr: false } });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGE', e.message));
  await page.route(`${base}signs-page`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>signs</title>' }));
  await page.goto(`${base}signs-page`);
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const face = new FontFace('Pretendard Variable', bytes.buffer, { weight: '100 900' });
    document.fonts.add(await face.load());
  }, readFileSync(FONT).toString('base64'));
  for (const w of which.length ? which : Object.keys(WORLDS)) {
    const [module, size] = WORLDS[w];
    const file = path.join(ROOT, 'public/worlds', `${w}.json`);
    const json = JSON.parse(readFileSync(file, 'utf8'));
    const { code, data, n } = await page.evaluate(async ([defs, mod, px]) => {
      const { SignBoard } = await import('/src/world/Baked.ts');
      const styles = mod ? (await import(`/src/world/${mod}.ts`)).SIGNS : {};
      const board = new SignBoard(defs, styles, px);
      const blob = await new Promise((ok) => board.texture.image.toBlob(ok, 'image/png'));
      const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
      return { code: board.code, data: url.slice(url.indexOf(',') + 1), n: new Set(defs.filter((d) => !d.slot).map((d) => d.text)).size };
    }, [json.signs, module, size]);
    const png = path.join(process.env.TEMP ?? '.', `signs_${w}.png`);
    writeFileSync(png, Buffer.from(data, 'base64'));
    const out = path.join(ROOT, 'public/worlds', `${w}.signs.webp`);
    const { execFileSync } = await import('node:child_process');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', ...(process.env.SIGN_Q ? ['-quality', process.env.SIGN_Q] : ['-lossless', '1', '-quality', '100']), '-compression_level', '6', out]);
    json.board = code;
    writeFileSync(file, JSON.stringify(json));
    console.log(`${w}: ${n} texts, ${size}px, ${(readFileSync(out).length / 1e3).toFixed(0)} KB, code ${code}`);
  }
} finally {
  await browser.close();
  await server.close();
}
