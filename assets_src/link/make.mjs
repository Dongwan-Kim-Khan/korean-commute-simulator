// The picture a link shows (public/og.jpg, 1200 x 630): the first picture of the game with its name (src/ui/front, src/ui/logo.html);
// and the icons, out of a picture taken in the game (face.jpg: 2400 x 1260).
//   node assets_src/link/make.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const here = new URL('./', import.meta.url);
const pub = new URL('../../public/', here);
const ui = new URL('../../src/ui/', here);
const data = (type, f, from = here) => `data:${type};base64,${readFileSync(new URL(f, from)).toString('base64')}`;
const page = readFileSync(new URL('../../index.html', here), 'utf8');
const line = /class="tagline">([^<]+)</.exec(page)[1];
const b = await chromium.launch({ channel: 'chromium' });
const shot = async (w, h, html, file, type = 'png') => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>@font-face{font-family:F;src:url(${data('font/woff2', 'fonts/front.woff2', ui)})}*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;position:relative;font-family:F}.logo svg{position:absolute;overflow:visible}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  await p.screenshot({ path: fileURLToPath(new URL(file, pub)), ...(type === 'jpeg' ? { type, quality: 86 } : { type }) });
  await p.close();
};
mkdirSync(new URL('icons/', pub), { recursive: true });
await shot(1200, 630, `<img src="${data('image/webp', 'front/wide.webp', ui)}" style="position:absolute;width:1300px;left:0;top:-62px">
<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(16,10,24,.5),rgba(16,10,24,.2) 40%,transparent 58%)"></div>
<div class="logo" style="position:absolute;left:22px;top:96px;width:528px;height:338px">${readFileSync(new URL('logo.html', ui), 'utf8')}</div>
<div style="position:absolute;left:22px;top:444px;width:528px;text-align:center"><span style="display:inline-block;padding:11px 26px 12px;border-radius:9px;background:#140c07;box-shadow:0 0 0 4px #1d1a24,inset 0 0 0 3px #40230d;color:#ffab33;font-size:33px;letter-spacing:.02em">${line}</span></div>`, 'og.jpg', 'jpeg');
// the face under the hat; k = how much of the picture around it
const icon = (size, x, y, k) => `<img src="${data('image/jpeg', 'face.jpg')}" style="position:absolute;width:${(2400 * size) / k}px;left:${(-(x - k / 2) * size) / k}px;top:${(-(y - k / 2) * size) / k}px">`;
const X = 1258, Y = 672;
for (const s of [32, 180, 192, 512]) await shot(s, s, icon(s, X, Y, s < 64 ? 640 : 760), `icons/icon-${s}.png`);
await shot(512, 512, icon(512, X, Y, 980), 'icons/icon-512-mask.png');
await b.close();
console.log('public/og.jpg, public/icons/*');
