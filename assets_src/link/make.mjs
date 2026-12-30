// The picture a link shows (public/og.jpg, 1200 x 630) and the icons, out of two pictures taken in the game
// (scene.jpg, face.jpg: 2400 x 1260). The name comes from src/site.ts.
//   SIGN_FONT=<path of Pretendard-Black.otf> node assets_src/link/make.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const here = new URL('./', import.meta.url);
const pub = new URL('../../public/', here);
// a heavy Korean font, for example Pretendard-Black.otf (OFL, https://github.com/orioncactus/pretendard): it is not part of the game
if (!process.env.SIGN_FONT) throw new Error('SIGN_FONT=<path of Pretendard-Black.otf>');
const font = readFileSync(process.env.SIGN_FONT).toString('base64');
const name = /name: '([^']+)'/.exec(readFileSync(new URL('../../src/site.ts', here), 'utf8'))[1];
const pic = (f) => `data:image/jpeg;base64,${readFileSync(new URL(f, here)).toString('base64')}`;
const b = await chromium.launch({ channel: 'chromium' });
const shot = async (w, h, html, file, type = 'png') => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>@font-face{font-family:P;src:url(data:font/otf;base64,${font})}*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;position:relative;font-family:P}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  await p.screenshot({ path: fileURLToPath(new URL(file, pub)), ...(type === 'jpeg' ? { type, quality: 86 } : { type }) });
  await p.close();
};
mkdirSync(new URL('icons/', pub), { recursive: true });
// the bus sign over the ceiling of the train
await shot(1200, 630, `<img src="${pic('scene.jpg')}" style="position:absolute;width:1200px">
<div style="position:absolute;left:50%;top:30px;transform:translateX(-50%);padding:14px 44px 20px;border-radius:12px;background:#0d0703;box-shadow:inset 0 0 0 5px #2a160a,0 14px 34px rgba(0,0,0,.55);white-space:nowrap">
<div style="position:absolute;inset:6px;border-radius:8px;background:radial-gradient(circle,rgba(255,150,40,.13) 1.3px,transparent 1.6px) 0 0/7px 7px"></div>
<div style="position:relative;font-size:86px;line-height:1.12;letter-spacing:-.01em;color:#ffa726;text-shadow:0 0 20px rgba(255,140,20,.8)">${name}</div></div>`, 'og.jpg', 'jpeg');
// the face under the hat; k = how much of the picture around it
const icon = (size, x, y, k) => `<img src="${pic('face.jpg')}" style="position:absolute;width:${(2400 * size) / k}px;left:${(-(x - k / 2) * size) / k}px;top:${(-(y - k / 2) * size) / k}px">`;
const X = 1258, Y = 672;
for (const s of [32, 180, 192, 512]) await shot(s, s, icon(s, X, Y, s < 64 ? 640 : 760), `icons/icon-${s}.png`);
await shot(512, 512, icon(512, X, Y, 980), 'icons/icon-512-mask.png');
await b.close();
console.log('public/og.jpg, public/icons/*');
