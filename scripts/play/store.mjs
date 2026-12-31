// a whole visit with real clicks: from the title card, take, too dear, put back, walk out unpaid, pay, home, and the save
import { open } from './lib.mjs';
import fs from 'node:fs';
const out = 'artifacts/store'; fs.mkdirSync(out, { recursive: true });
const g = await open({ q: '&day=mon&fresh&nostory&lock=0&seed=3&fps=0', w: 1280, h: 720, out, start: false });
const D = (f, ...a) => g.page.evaluate(([f, a]) => window.__TOEGEUN_DEBUG__[f](...a), [f, a]);
const shot = (n) => g.page.screenshot({ path: `${out}/${n}.png` });
const phase = () => g.page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.phase);
await D('money', 30000);
await g.wait(3500);
await g.page.evaluate(() => document.getElementById('btn-card').click()); // from the first picture to the time card
await g.wait(300);
const t0 = Date.now();
await g.page.click('#btn-shop');
await g.page.waitForFunction(() => window.__TOEGEUN_DEBUG__.stats().zone === 'store' && window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 30000 });
console.log('들어가기까지 ms', Date.now() - t0);
await g.wait(500);
const at = async (id, back = 1.25) => {
  const z = await D('zone'); const [x, y, zz, yaw] = z.spots[id];
  await D('teleport', x + Math.sin(yaw) * back, zz + Math.cos(yaw) * back);
  const b = await D('body'); const dx = x - b.x, dz = zz - b.z;
  await D('look', Math.atan2(dx, dz), Math.atan2(1.55 - y - 0.1, Math.hypot(dx, dz))); await g.wait(250);
};
const click = async () => { await g.page.mouse.move(640, 360); await g.page.mouse.down(); await g.wait(40); await g.page.mouse.up(); await g.wait(420); };
const ware = () => g.page.evaluate(() => { const e = document.getElementById('ware'); return e.hidden ? null : e.className + '|' + e.innerText.replace(/\n/g, ' '); });
await g.walk('KeyW', 1500); await g.wait(200);
console.log((await D('zone')).phase);
await at('drink'); await click(); console.log(await ware(), (await D('zone')).basket);
await click(); console.log('돈 모자람?', await ware(), (await D('zone')).basket);
await click(); console.log(await ware(), (await D('zone')).basket);
await at('socks'); await click(); console.log(await ware(), (await D('zone')).basket); await shot('e_socks');
await click(); console.log('다시 놓기', await ware(), (await D('zone')).basket);
await at('gimbap'); await click(); console.log(await ware(), (await D('zone')).basket); await shot('e_two');
// out without paying
await D('teleport', 1.6, 3.4); await D('look', -Math.PI / 2, 0.05); await g.walk('KeyW', 900); await g.wait(200);
let z = await D('zone'); console.log('문', z.door, await D('body').then((b) => b.x), await g.text()); await shot('f_unpaid');
// the till
await D('teleport', 2.5, 3.75); await D('look', Math.atan2(3.36 - 2.5, 5.02 - 3.75), 0.25); await g.wait(300);
console.log((await D('zone')).looks, await g.page.evaluate(() => document.getElementById('prompt').innerText)); await shot('g_till');
await click();
for (let i = 0; i < 7; i++) { await g.wait(320); await shot(`h_pay${i}`); }
await g.wait(1500); z = await D('zone'); const s = await D('save');
console.log(z.phase, z.wallet, s.money, s.upgrades, s.totals.spent); await shot('i_after');
await D('teleport', 1.6, 3.4); await D('look', -Math.PI / 2, 0.05); await g.walk('KeyW', 1900); await g.wait(300);
await g.page.waitForFunction(() => window.__TOEGEUN_DEBUG__.stats().zone !== 'store', null, { timeout: 30000 });
await g.wait(900); await shot('j_home'); console.log('집', await phase(), await g.page.evaluate(() => [document.getElementById('screen-title').hidden, document.getElementById('app').className, document.getElementById('tc-money').textContent, document.getElementById('curtain').className]));
// again, and out by the pause card
await g.page.click('#btn-shop'); await g.page.waitForFunction(() => window.__TOEGEUN_DEBUG__.stats().zone === 'store' && window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 30000 });
await g.wait(500); await D('halt'); await g.wait(200); await shot('k_pause'); await g.page.click('#btn-quit');
await g.page.waitForFunction(() => window.__TOEGEUN_DEBUG__.stats().zone !== 'store', null, { timeout: 30000 }); await g.wait(600);
console.log('멈춤에서 나가기', await phase());
await shot('l_title'); console.log(await g.page.evaluate(() => { const r = document.getElementById('btn-start').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [r.x, r.y, r.width, r.height, e?.id, e?.className]; }));
await g.startRun(); await g.wait(600); console.log(await g.st());
console.log(g.errors); await g.browser.close(); process.exit(0);
