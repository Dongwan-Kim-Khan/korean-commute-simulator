// faces for the book of villains: everybody before black and before white, so that the paper can come through. Then python faces.py in artifacts/faces: faces.webp → public, the order of the keys → src/ui/faces.ts
import { open } from './lib.mjs';
import fs from 'node:fs';
const out = 'artifacts/faces'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const g = await open({ q: `&day=inf&fresh&nostory&lock=0&seed=${process.env.SEED ?? 5}&fps=0`, w: 900, h: 600 });
await g.wait(500);
await g.page.addStyleTag({ content: '#hud,#key-hints,#key-own,#hint,#cue,#banner,#crosshair,#prompt,#target-tag,#toasts,#fx-layer,#vignette,.guide,#charge{display:none!important}' });
const pages = await g.page.evaluate(async () => {
  const D = window.__TOEGEUN_DEBUG__; D.zoneCall('quiet'); D.empty(); D.film(true); D.god(true); D.tokens(0);
  D.teleport(6.2, 0); D.look(Math.PI / 2, 0.02); for (let i = 0; i < 10; i++) D.tick(1 / 30);
  const { BOOK } = await import('/src/game/book.ts');
  return [...BOOK.map((p) => p.key), 'boss2'];
});
const BOSS = { boss: { skin: '#eec7a2', top: '#2b3550', bottom: '#20283c', hair: '#4a4644', hairStyle: 'short', outfit: 'suit', height: 1.0, width: 1.2, tie: '#c4373a', glasses: true, mask: false, scarf: undefined, earphones: false },
  boss2: { skin: '#eec7a2', top: '#7a5a3e', bottom: '#3a3f4c', hair: '#8d8a86', hairStyle: 'perm', outfit: 'coat', height: 1.0, width: 1.18, glasses: true, mask: false, scarf: '#8a2f2a', earphones: false } };
const STYLE = { thrower: 'throw', shover: 'shove', swinger: 'swing', clinger: 'hug', umbrella: 'poke', shoulder: 'charge' };
const list = [];
for (const [i, key] of pages.entries()) {
  const at = await g.page.evaluate(([key, boss, style]) => {
    const D = window.__TOEGEUN_DEBUG__; D.empty(); D.tick(1 / 30); const before = new Set(D.scene().children);
    try {
      if (key.startsWith('v:')) D.villain(key.slice(2), 1.75, 0, { awake: true, calm: true, sight: 0 });
      else if (boss) D.person('shover', 1.75, boss);
      else D.foe(style, 1.75, 0, { awake: true, calm: true });
    } catch (e) { return String(e); }
    for (let k = 0; k < 14; k++) D.tick(1 / 30);
    for (let k = 0; k < 5; k++) { D.facing(1.45); D.tick(1 / 120, 1); }
    const s = D.scene(); window.HIDE = [];
    const n = D.people();
    // only the one in front stays on the stage
    const heads = [];
    for (const o of s.children) if (o.visible && before.has(o)) window.HIDE.push(o);
    return { n: n.length, kids: s.children.map((o) => `${o.type}:${o.name}:${o.children.length}`).slice(0, 40), hide: window.HIDE.length };
  }, [key, BOSS[key] ?? null, STYLE[key] ?? null]);
  if (i === 0) console.log(JSON.stringify(at)); if (typeof at === 'string') { console.log(key, at); continue; }
  for (const [c, name] of [['#000000', 'b'], ['#ffffff', 'w']]) {
    await g.page.evaluate(([c]) => { const D = window.__TOEGEUN_DEBUG__; const s = D.scene(); for (const o of window.HIDE) o.visible = false; if (!window.BG) { window.BG = s.fog.color.clone(); } s.background = window.BG; window.BG.set(c); D.tick(0, 0); }, [c]);
    await g.page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}_${name}.png`, clip: { x: 300, y: 165, width: 300, height: 300 } });
  }
  await g.page.evaluate(() => { const s = window.__TOEGEUN_DEBUG__.scene(); s.background = null; for (const o of window.HIDE) o.visible = true; });
  list.push({ i, key });
}
fs.writeFileSync(`${out}/list.json`, JSON.stringify(list)); console.log(list.length, g.errors);
await g.browser.close(); process.exit(0);
