// Adaptive quality check: feeds AdaptiveQuality synthetic frame-time series and asserts what it decides.
//   node scripts/quality.mjs
// No browser: the controller is pure (frame times in, scale and lite tier out).
import { AdaptiveQuality } from '../src/core/AdaptiveQuality.ts';

const R60 = 1000 / 60;
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`);
};

/** Deterministic noise in -1..1. */
function noise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s / 2 ** 32) * 2 - 1;
  };
}

/**
 * Plays `seconds` of frames. model(scale, lite, t) -> { ms, render } is the frame the device would give.
 * events: [{ at: seconds, ms }] extra frames inserted (hitches); hold: [{ at }] calls q.hold() (zone change).
 */
function play(q, seconds, model, events = []) {
  const rnd = noise(7);
  const trace = [];
  let t = 0;
  let last = q.scale;
  const pending = [...events].sort((a, b) => a.at - b.at);
  while (t < seconds) {
    const ev = pending.length && pending[0].at <= t ? pending.shift() : null;
    if (ev?.hold) q.hold();
    let { ms, render } = model(q.scale, q.lite, t);
    ms *= 1 + rnd() * 0.02;
    if (ev?.ms) ms = ev.ms;
    q.push(ms, render);
    t += ms / 1000;
    if (q.scale !== last) {
      trace.push({ t: +t.toFixed(1), scale: q.scale });
      last = q.scale;
    }
  }
  return trace;
}

const reversals = (trace, start = 1) => {
  let n = 0;
  let prev = start;
  let dir = 0;
  for (const p of trace) {
    const d = Math.sign(p.scale - prev);
    if (dir !== 0 && d !== dir) n += 1;
    dir = d;
    prev = p.scale;
  }
  return n;
};

const tailMedian = (model, q, seconds) => {
  const xs = [];
  for (let t = 0; t < seconds; t += 0.05) xs.push(model(q.scale, q.lite, t).ms);
  xs.sort((a, b) => a - b);
  return xs[Math.floor(xs.length / 2)];
};

// GPU-bound frame: 4 ms fixed + 16 ms at full scale, scaling with pixels; vsync 60 Hz either smooth or quantized
const gpu = (extra = 0) => (s) => ({ ms: Math.max(R60, 4 + 16 * s * s + extra), render: 4 });
const gpuVsync = (s) => ({ ms: Math.ceil((4 + 16 * s * s) / R60 - 0.02) * R60, render: 4 });

// (a) one 400 ms hitch in a healthy 60 fps run, and a hitch right after a zone change: no step
{
  const q = new AdaptiveQuality();
  const trace = play(q, 60, () => ({ ms: R60, render: 4 }), [{ at: 20, ms: 400 }, { at: 40, hold: true }, { at: 40.1, ms: 600 }]);
  check('(a) 400 ms hitch causes no step', q.scale === 1 && q.changes === 0 && !q.lite, JSON.stringify(trace));
}
{
  const q = new AdaptiveQuality();
  play(q, 60, () => ({ ms: R60, render: 4 }), [{ at: 20, ms: 1600 }, { at: 21, ms: 450 }, { at: 22, ms: 450 }]);
  check('(a) a burst of hitches in single windows causes no step', q.scale === 1 && q.changes === 0);
}
{
  const q = new AdaptiveQuality();
  play(q, 30, () => ({ ms: R60, render: 4 }), [{ at: 10, ms: 9000 }]);
  check('(a) a tab return gap (9 s frame) causes no step', q.scale === 1 && q.changes === 0);
}

// (b) steady 20 ms on a 60 Hz display, both smooth and quantized by vsync: steps down until it fits, then holds
for (const [name, model] of [['smooth', gpu()], ['vsync-quantized', gpuVsync]]) {
  const q = new AdaptiveQuality();
  const trace = play(q, 300, model);
  const first = trace[0]?.t ?? 999;
  const lastChange = trace.at(-1)?.t ?? 0;
  const med = tailMedian(model, q, 20);
  check(`(b) ${name}: steps down`, q.scale < 1 && first < 15, `first step at ${first}s, scale ${q.scale}`);
  check(`(b) ${name}: frame fits at the end`, med <= R60 * 1.12, `median ${med.toFixed(1)} ms at scale ${q.scale}`);
  check(`(b) ${name}: no sawtooth in 5 min`, q.changes <= 9 && reversals(trace) <= 4 && q.scale >= 0.7, `${q.changes} changes, ${reversals(trace)} reversals, last at ${lastChange}s ${JSON.stringify(trace.map((p) => p.scale))}`);
  check(`(b) ${name}: lite stays off (GPU-bound)`, !q.lite);
}

// (c) headroom comes back after a load spike: climbs to 1.0 and stays
{
  const q = new AdaptiveQuality();
  // 14 ms at full scale once the load is gone: real headroom
  const model = (s, l, t) => ({ ms: Math.max(R60, 3 + 11 * s * s + (t < 25 ? 9 : 0)), render: 4 });
  const trace = play(q, 300, model);
  const down = trace.some((p) => p.scale < 1);
  check('(c) steps down under load', down, JSON.stringify(trace.slice(0, 4)));
  check('(c) climbs back to 1.0 with headroom', q.scale === 1, `scale ${q.scale}, trace ${JSON.stringify(trace.map((p) => p.scale))}`);
  check('(c) no sawtooth', reversals(trace) <= 2, `${q.changes} changes`);
}
{
  const q = new AdaptiveQuality();
  play(q, 120, () => ({ ms: 9, render: 4 }));
  check('(c) a fast device never moves', q.changes === 0 && q.scale === 1);
}

// (d) CPU-bound: the frame does not depend on the scale; the lite tier gets 15 percent off the CPU side
{
  const q = new AdaptiveQuality();
  const model = (s, lite) => (lite ? { ms: 29, render: 21 } : { ms: 34, render: 26 });
  const trace = play(q, 300, model);
  const liteAt = (() => {
    const p = new AdaptiveQuality();
    let t = 0;
    while (!p.lite && t < 300) {
      const f = model(p.scale, p.lite);
      p.push(f.ms, f.render);
      t += f.ms / 1000;
    }
    return t;
  })();
  check('(d) CPU-bound: lite tier raised', q.lite && liteAt < 30, `lite after ${liteAt.toFixed(1)} s`);
  check('(d) CPU-bound: shrinking stops after a few steps', Math.min(...trace.map((p) => p.scale), 1) >= 0.75 && q.changes <= 8, `${q.changes} changes, ${JSON.stringify(trace.slice(0, 8))}`);
  check('(d) CPU-bound: scale put back', trace.length === 0 || q.scale >= 0.9 || q.locked === false, `scale ${q.scale}`);
}
// a display capped at 30 fps with an idle CPU: the scale goes back to full and stays, lite stays off
{
  const q = new AdaptiveQuality();
  const trace = play(q, 300, () => ({ ms: 1000 / 30, render: 3 }));
  check('(d) 30 fps cap with an idle CPU: no lite, scale back to 1.0', !q.lite && q.scale === 1 && Math.min(...trace.map((p) => p.scale), 1) >= 0.75, `${q.changes} changes ${JSON.stringify(trace.slice(0, 6))}`);
}
// a 90 Hz phone running at 11 ms is not slow
{
  const q = new AdaptiveQuality();
  play(q, 60, () => ({ ms: 11.2, render: 4 }));
  check('(d) 90 Hz phone at 11 ms: not slow', q.changes === 0 && q.scale === 1);
}
// this laptop at 1x: street frames 17-19 ms, CPU submit 4.5 ms: may soften a little, never lite
{
  const q = new AdaptiveQuality();
  play(q, 300, (s) => ({ ms: Math.max(R60, 6 + 13 * s * s), render: 4.5 }));
  check('(d) laptop at 1x never raises lite', !q.lite);
}
// session restart with the tier already on: stays on
{
  const q = new AdaptiveQuality(true);
  play(q, 20, () => ({ ms: R60, render: 4 }));
  check('(d) lite given at construction stays on', q.lite);
}

// (e) a 1x screen: Game.pixelRatioCap is min(devicePixelRatio, ...) * scale, so every scale step changes the pixels.
// The old cap (no devicePixelRatio inside the min) left the first steps at the same canvas, which scored as 'no gain'.
{
  const px = (s, old) => (old ? Math.min(1, 1.23 * s) : s) ** 2;
  const run = (old) => {
    const q = new AdaptiveQuality();
    const model = (s) => {
      const ms = Math.max(R60, 4 + 16 * px(s, old));
      return { ms, render: ms * 0.7 };
    };
    const trace = play(q, 120, model);
    return { q, trace, med: tailMedian(model, q, 120) };
  };
  const now = run(false);
  check('(e) 1x screen: steps down until it fits', now.q.scale < 1 && now.med <= R60 * 1.12, `scale ${now.q.scale}, median ${now.med.toFixed(1)} ms`);
  check('(e) 1x screen: no give-up, lite stays off', !now.q.lite && !now.q.locked, JSON.stringify(now.trace));
  const old = run(true);
  check('(e) control: the old cap gives up and raises lite', old.q.lite || old.q.locked, `scale ${old.q.scale}, lite ${old.q.lite}`);
}

// (f) a tab return after hold(): the one huge frame must not use up the hold, nor move the retry clock
{
  const q = new AdaptiveQuality();
  play(q, 5, () => ({ ms: R60, render: 4 }));
  q.hold();
  q.push(20000, 4);
  // the browser needs a few seconds to get going again: 1.9 s of the hold plus one slow window
  for (let t = 0; t < 2900; t += 45) q.push(45, 4);
  play(q, 10, () => ({ ms: R60, render: 4 }));
  check('(f) recovery frames after a tab return are not judged', q.scale === 1 && q.changes === 0, `scale ${q.scale}`);
}
{
  const q = new AdaptiveQuality();
  play(q, 8, (s) => ({ ms: Math.max(R60, 4 + 16 * s * s), render: 4 }));
  const down = q.scale;
  q.hold();
  q.push(300000, 4);
  play(q, 6, () => ({ ms: R60, render: 4 }));
  check('(f) a 5 minute gap does not open the climb retry', down < 1 && q.scale === down, `down ${down}, scale ${q.scale}`);
}

// (g) pictures come on the beat of the screen: a chip that needs 19 ms shows as 16.7, 16.7 .. 33.3, one in seven a beat late
const onBeat = (cost) => {
  let debt = 0;
  return (s) => {
    debt = Math.max(0, debt + cost(s) - R60);
    const late = debt >= R60;
    if (late) debt -= R60;
    return { ms: late ? 2 * R60 : R60, render: 4 };
  };
};
const lateShare = (model, scale) => {
  let n = 0;
  for (let i = 0; i < 1200; i += 1) if (model(scale, false, 0).ms > R60 * 1.5) n += 1;
  return n / 1200;
};
for (const [name, cost] of [['19 ms', (s) => 4 + 15 * s * s], ['22 ms', (s) => 5 + 17 * s * s], ['19 ms, half of it whatever the size', (s) => 10 + 9 * s * s]]) {
  const q = new AdaptiveQuality();
  const trace = play(q, 300, onBeat(cost));
  const share = lateShare(onBeat(cost), q.scale);
  check(`(g) ${name} on the beat: seen, and put right`, q.scale < 1 && (trace[0]?.t ?? 999) < 9 && share <= 0.03, `first at ${trace[0]?.t}s, scale ${q.scale}, late before ${(lateShare(onBeat(cost), 1) * 100).toFixed(0)}% after ${(share * 100).toFixed(0)}%, ${JSON.stringify(trace.map((p) => p.scale))}`);
  check(`(g) ${name} on the beat: no sawtooth, no lite`, q.changes <= 9 && !q.lite && !q.locked, `${q.changes} changes`);
}
// a 120 Hz screen and a chip that needs 10 ms: 8.3 and 16.7 in turns, about 100 pictures a second. Nothing to put right
{
  const q = new AdaptiveQuality();
  let i = 0;
  play(q, 60, () => ({ ms: (i += 1) % 5 === 0 ? 1000 / 60 : 1000 / 120, render: 3 }));
  check('(g) 120 Hz screen at 100 pictures a second: left alone', q.changes === 0 && q.scale === 1, `scale ${q.scale}`);
}
// other programs take the processor now and then: that has nothing to do with the size of the picture
const jitter = (share, seed) => {
  const rnd = noise(seed);
  return () => ({ ms: rnd() * 0.5 + 0.5 < share ? 2 * R60 : R60, render: 4 });
};
{
  let sum = 0;
  let n = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const q = new AdaptiveQuality();
    const model = jitter(0.04, seed);
    play(q, 300, (s) => {
      sum += s;
      n += 1;
      return model();
    });
  }
  check('(g) one picture in 25 late for another reason: as good as left alone', sum / n >= 0.98, `scale ${(sum / n).toFixed(3)} on average`);
}
{
  const low = [];
  let back = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const q = new AdaptiveQuality();
    const trace = play(q, 60, jitter(0.2, seed));
    low.push(Math.min(1, ...trace.map((p) => p.scale)));
    if (q.scale === 1) back += 1;
  }
  check('(g) one in five late whatever the size: tried, given up, back to full', back >= 4 && Math.min(...low) >= 0.7, `lowest ${JSON.stringify(low)}, back ${back} of 5`);
}

console.log(fails === 0 ? 'RESULT PASS' : `RESULT FAIL ${fails}`);
process.exit(fails === 0 ? 0 : 1);
