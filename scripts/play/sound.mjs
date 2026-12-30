// What the game really sounds like: a bot plays a day, everything that goes to the speakers is written to a wav, with the list of what was played when.
//   node sound.mjs mon [bot|new|thumb] [skill 0.6] [seed 1] [seconds 400] [extra &from=boss]     → artifacts/sound/<day>.wav + .json
//   RAW=1 takes it before the compressors instead of after them; PHONE=1 plays on a phone's screen (the game mixes for small speakers there); NAME=x names the files
import { fileURLToPath as here } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [day, mode = 'bot', skill = '0.6', seed = '1', secs = '400', extra = ''] = process.argv.slice(2);
const out = here(new URL('../../artifacts/sound', import.meta.url)); mkdirSync(out, { recursive: true });
// everything on its way to the speakers goes to a recorder as well (plain samples, nothing squeezed)
const tap = (raw) => {
  const link = AudioNode.prototype.connect; window.__REC__ = { parts: [], t0: 0, on: false };
  AudioNode.prototype.connect = function (to, ...a) {
    const r = link.call(this, to, ...a);
    if (raw ? to instanceof DynamicsCompressorNode && !(this instanceof DynamicsCompressorNode) && !window.__REC__.stream : to instanceof AudioDestinationNode) {
      const c = this.context; if (!c.__tap) { c.__tap = c.createMediaStreamDestination(); window.__REC__.stream = c.__tap.stream; window.__REC__.ctx = c; }
      link.call(this, c.__tap);
    }
    return r;
  };
};
const g = await open({ q: `&day=${day}&fresh&lock=0&seed=${seed}${extra.includes('story') ? '' : '&nostory'}${extra}`, w: 640, h: 360, mobile: process.env.PHONE ? [393, 659] : false, init: `(${tap.toString()})(${process.env.RAW ? 1 : 0})` });
const start = await g.page.evaluate(() => { const R = window.__REC__; if (!R.stream) return 'no audio'; const type = ['audio/webm;codecs=pcm', 'audio/webm;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)); R.rec = new MediaRecorder(R.stream, { mimeType: type, audioBitsPerSecond: 256000 }); R.rec.ondataavailable = (e) => R.parts.push(e.data); R.rec.start(1000); R.at = R.ctx.currentTime; R.game0 = window.__TOEGEUN_DEBUG__.time(); return type + ' ' + R.ctx.sampleRate + ' ' + R.ctx.state; });
console.log(day, start);
// LEAP=moto: straight to that boss (day inf)
if (process.env.LEAP) await g.page.evaluate((w) => window.__TOEGEUN_DEBUG__.leap(3, w), process.env.LEAP);
await install(g, { skill: +skill, fast: 1, jumpy: +skill * 0.3, seed: +seed });
const t0 = Date.now(); const ev = []; const parts = []; let last = '';
// DO='[[8,"hp",20],[18,"hp",100]]': at that second, that function of the test console
const todo = JSON.parse(process.env.DO ?? '[]'); const seen = [];
while (Date.now() - t0 < +secs * 1000) {
  await g.wait(400);
  while (todo.length && Date.now() - t0 > todo[0][0] * 1000) { const [, fn, ...a] = todo.shift(); await g.dbg(fn, ...a); }
  const s = await g.page.evaluate(() => { const A = window.__TOEGEUN_AUDIO__; const R = window.__REC__; const l = A?.log?.splice(0) ?? []; return { l: l.map((e) => [+(e.t - R.at).toFixed(2), e.e]), now: +(R.ctx.currentTime - R.at).toFixed(2), st: A?.state(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, z: window.__TOEGEUN_DEBUG__.zone?.() ?? {}, ob: window.__TOEGEUN_DEBUG__.objective() }; });
  if (s.st) { const q = [s.st.music[s.st.musicWant ?? ''] ?? '', s.st.tight, s.st.busNear, s.st.loops.bus_idle, s.st.loops.bus_drive]; if (JSON.stringify(q) !== JSON.stringify(seen.at(-1)?.[1])) seen.push([s.now, q]); }
  ev.push(...s.l); const tag = `${s.z.part ?? ''}${s.z.at ?? ''}${s.z.phase ?? ''}`; if (tag !== last) { last = tag; parts.push([s.now, tag, s.ob]); }
  if (s.ph === 'lost') { parts.push([s.now, 'FALL', '']); await g.page.waitForSelector('#btn-retry', { state: 'visible', timeout: 9000 }).catch(() => {}); await g.wait(1500); await g.page.click((await g.page.isVisible('#btn-next')) ? '#btn-next' : '#btn-retry').catch(() => {}); await g.page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 20000 }).catch(() => {}); }
  if (s.ph === 'won') { parts.push([s.now, 'WON', '']); await g.wait(4500); break; }
}
const b64 = await g.page.evaluate(async () => { const R = window.__REC__; await new Promise((ok) => { R.rec.onstop = ok; R.rec.stop(); }); const blob = new Blob(R.parts, { type: R.rec.mimeType }); return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(blob); }); });
await g.browser.close();
const name = process.env.NAME ?? `${day}${extra.includes('student') ? '_student' : ''}`;
writeFileSync(`${out}/${name}.webm`, Buffer.from(b64, 'base64'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${name}.webm`, '-c:a', 'pcm_f32le', `${out}/${name}.wav`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${name}.wav`, '-c:a', 'libmp3lame', '-b:a', '160k', `${out}/${name}.mp3`]);
writeFileSync(`${out}/${name}.json`, JSON.stringify({ day, parts, ev, seen }));
console.log(day, 'parts', parts.map((p) => `${p[1]}@${Math.round(p[0])}`).join(' '), '| sounds', ev.length);
if (g.errors.length) console.log('ERR', [...new Set(g.errors)].slice(0, 4));
