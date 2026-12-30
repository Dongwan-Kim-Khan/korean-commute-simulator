import { officeBot } from './o_bot.mjs';
import { alleyBot } from './a_bot.mjs';
// the pictures in between: mashes when it says 연타, presses once when a ring closes
export function cineBot() {
  let was = null; let since = 0; let last = 0; let ok = true; let off = 0;
  window.__CINE_BOT__ = ({ D, n, tap, rnd, good = 0.8, pace = 9 }) => {
    const c = D.cine();
    if (!c.on) { was = null; return false; }
    const w = c.want ? c.want : 'film';
    if (w !== was) { was = w; since = n; ok = rnd() < good; off = (rnd() - 0.45) * 0.2; }
    if (w === 'mash') { if (n - last >= pace) { last = n; tap('KeyF'); } }
    // a little early or late, as people are; whoever does not get it presses far too soon and then too late
    else if (w === 'hit' || w === 'jump') { if (c.due < 9 && c.due <= (ok ? off : 0.4) && since >= 0) { since = -1e6; tap(w === 'jump' ? 'Space' : 'KeyF'); } }
    else if (n - since === 60 && !window.__NOSKIP__) tap('KeyF');
    return true;
  };
}
// a player that plays by itself.   import { install } ...; skill 0..1 = how often it answers an attack in time
export async function install(g, { skill = 0.5, fast = 1, jumpy = 0, react = 0.24, seed = 1 } = {}) {
  await g.page.evaluate(officeBot);
  await g.page.evaluate(alleyBot);
  await g.page.evaluate(cineBot);
  await g.page.evaluate(([skill, fast, jumpy, react, seed]) => {
    const D = window.__TOEGEUN_DEBUG__;
    let r = seed * 7919 + 13;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const down = new Set();
    const key = (code, on) => {
      if (on === down.has(code)) return;
      if (on) down.add(code); else down.delete(code);
      window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
    };
    const taps = [];
    const tap = (code) => { key(code, false); key(code, true); taps.push([code, 2]); };
    const free = () => { for (const c of [...down]) key(c, false); };
    let yaw = null; let n = 0; const plan = new Map(); let hitT = 0; let wait = 0; let stuck = 0; let lastX = 0; let lastZ = 0; let side = 0;
    const log = { events: [], ko: 0 };
    let lastZone = ''; let aimId = ''; let aimT = 0; const lag = Math.round((0.5 - 0.3 * skill) * 60);
    window.__BOT__ = log;
    D.fast(fast);
    D.bot(() => {
      n += 1;
      for (let i = taps.length - 1; i >= 0; i -= 1) { taps[i][1] -= 1; if (taps[i][1] <= 0) { key(taps[i][0], false); taps.splice(i, 1); } }
      const ph = window.__THREE_GAME_DIAGNOSTICS__.phase;
      if (ph !== 'play') { free(); return; }
      const me = D.body(); const z = D.zone?.() ?? {};
      const tag = `${z.at ?? ''}${z.phase ?? ''}`;
      if (tag !== lastZone) { lastZone = tag; log.events.push([+D.time().toFixed(1), tag, 'hp' + me.hp, 'streak' + me.streak]); }
      if (z.phase === 'ride' || z.phase === 'home') {
        // down the hill: the clearest line, hops, and an answer to whoever rides up
        yaw = null; hitT -= 1;
        key('ShiftLeft', false); key('KeyW', skill > 0.45 && z.gap !== null && z.gap < 16);
        const HU = { carA: 0.92, carB: 0.92, carC: 0.92, truck: 0.92, barrier: 1.15, heap: 1.2, sand: 1.0, ramp: 1.0, trash: 0.8, snowman: 0.5, plow: 1.35, ice: 0.95 };
        const C = { carA: 12, carB: 12, carC: 12, truck: 14, barrier: 8, heap: 2.5, sand: 2, ramp: -2, trash: 2.5, snowman: -2.2, plow: 14, ice: 1.5 };
        if (n % (3 + Math.round((1 - skill) * 14)) === 0) {
          let best = 1e9; const lim = z.half - 0.6; const see = 12 + skill * 12;
          for (let u = -lim; u <= lim + 0.01; u += 0.35) {
            let c = Math.abs(u - z.u) * 0.55 + Math.max(0, Math.abs(u) - lim + 0.4) * 0.8 + rnd() * (1 - skill) * 2;
            for (const [id, dx, ou] of z.next) {
              if (dx > see) continue;
              const over = (HU[id] ?? 0.9) + 0.55 - Math.abs(u - ou);
              if (over > 0) c += (C[id] ?? 3) * Math.min(1, over * 2) * (id === 'sand' ? 1 - skill : 1) * (1.4 - dx / see);
            }
            if (c < best) { best = c; plan.set('u', u); }
          }
        }
        const du = (plan.get('u') ?? 0) - z.u;
        key('KeyA', du < -0.22); key('KeyD', du > 0.22);
        for (const [id, dx, ou] of z.next) if ((id === 'sand' || id === 'barrier') && dx > 0 && dx < z.v * 0.3 && Math.abs(ou - z.u) < HU[id] + 0.4 && !z.off) { if (!plan.has('j' + id + Math.round(z.x + dx))) { plan.set('j' + id + Math.round(z.x + dx), 1); if (rnd() < 0.35 + skill * 0.65) tap('Space'); } }
        for (const [s, dx, du2, hp, t] of z.riders) {
          if (Math.abs(dx) > 2.2 || Math.abs(du2) > 2.4 || hitT > 0) continue;
          if (s === 'wind' && t > 0.3 + (1 - skill) * 0.3) { tap('KeyF'); hitT = 30; if (rnd() > skill) hitT = 60; }
          else if (s === 'side' && skill > 0.6 && t < 0.4) { tap('KeyF'); hitT = 45; }
        }
        return;
      }
      if (window.__CINE_BOT__({ D, n, tap, rnd, good: 0.45 + skill * 0.5, pace: 11 - Math.round(skill * 4) })) { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) key(c, false); return; }
      const st = D.stats();
      // on Monday's bus the ones asleep in their seats are only passengers
      // (a crowd that has stopped coming is only a crowd)
      const foes = D.foes().filter((f) => (!f.wall || (f.d < 1.1 && z.crush?.on !== false)) && f.st !== 'ko' && f.npc !== 'gone' && f.npc !== 'flying' && (f.room === st.room || f.d < 4) && !(z.sleepers !== undefined && f.npc === 'seated' && !f.awake));
      if (yaw === null) yaw = st.yaw;
      const turn = (a, rate = 9) => { let d = a - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += Math.max(-rate / 60, Math.min(rate / 60, d)); D.look(yaw, 0.12); return Math.abs(d); };
      hitT -= 1; wait -= 1;
      // stuck?
      if (n % 30 === 0) { if (Math.hypot(me.x - lastX, me.z - lastZ) < 0.12 && down.has('KeyW')) stuck += 1; else stuck = 0; lastX = me.x; lastZ = me.z; side = stuck > 1 ? (rnd() < 0.5 ? -1 : 1) : 0; }
      key('KeyA', side < 0); key('KeyD', side > 0);
      if (me.held) { if (hitT <= 0) { tap('KeyF'); hitT = 11; } return; }
      // Tuesday has a player of its own (o_bot.mjs); its boss fight is one like the others
      if (z.alley && window.__ALLEY_BOT__({ me, z, foes, skill, rnd, key, tap, turn, n, plan })) return;
      if (z.office && window.__OFFICE_BOT__({ D, me, z, skill, rnd, key, tap, turn, n })) return;
      // the brake on Monday's bus: hold on to a strap
      if (z.phase === 'bus' && z.brake > 0.45 && z.brake < 2.3) {
        if (!plan.has('brk' + Math.round(z.s / 40))) plan.set('brk' + Math.round(z.s / 40), rnd() < 0.15 + skill * 0.85);
        if (plan.get('brk' + Math.round(z.s / 40))) { key('KeyW', false); key('ShiftLeft', false); key('Space', true); return; }
      } else if (z.phase === 'bus' && me.move === 'hang') key('Space', false);
      // a button to press
      if (z.press && foes.filter((f) => f.d < 2.4 && f.awake).length === 0) {
        const [bx, by, bz] = z.press; const d = Math.hypot(bx - me.x, bz - me.z);
        const off = turn(Math.atan2(bx - me.x, bz - me.z)); D.look(yaw, d < 1.6 ? Math.atan2(me.y + 1.6 - by, Math.max(0.3, d)) : 0.12);
        key('KeyW', d > 0.95); key('ShiftLeft', false);
        if (d < 1.4 && off < 0.08 && hitT <= 0) { tap('KeyF'); hitT = 40; }
        return;
      }
      if (foes.length === 0) {
        if (z.goal) { const [gx, gz, sit] = z.goal; turn(Math.atan2(gx - me.x, gz - me.z)); const far = Math.hypot(gx - me.x, gz - me.z) > (sit ? 0.28 : 0.4); key('KeyW', far); key('ShiftLeft', far && Math.hypot(gx - me.x, gz - me.z) > 4);  }
        else { turn(Math.PI / 2); key('KeyW', true); key('ShiftLeft', me.x % 16.6 < 13); }
        return;
      }
      // ---- moves of their own (villains.ts): what they ask for, by name; anything unknown is stepped out of
      const JUMP = new Set(['sweep', 'low', 'scoot', 'roll']);
      const HANG = new Set(['whirl']);
      const PASS = new Set(['one', 'two', 'play', 'high', 'clip', 'thumb', 'toss']);
      const air = D.air();
      // along the floor: over it
      for (const s of air.rings) if (s > 0.02 && s < 0.2) { const id = 'ring' + Math.round(D.time() * 1.4); if (!plan.has(id)) { plan.set(id, 1); if (rnd() < 0.2 + skill * 0.8) tap('Space'); } }
      // through the air: back where it came from
      const shot = air.shots.filter((s) => !s.back && !s.solid && s.d < 2.7).sort((a, b) => a.d - b.d)[0];
      if (shot && hitT <= 0) {
        const id = 'shot' + Math.round(D.time() * 2.4);
        if (!plan.has(id)) plan.set(id, rnd() < 0.15 + skill * 0.75);
        if (plan.get(id)) { turn(Math.atan2(shot.x - me.x, shot.z - me.z), 20); tap('KeyF'); hitT = 14; return; }
      }
      // the mark on the floor is under these very feet: Shift, a moment before it lands
      const th = D.threat(0.9);
      if (th && th.ask === 'side' && !taps.some((q) => q[0] === 'ShiftLeft')) {
        const id = 'th' + Math.round((D.time() + th.left) * 1.5);
        if (!plan.has(id)) plan.set(id, rnd() < 0.15 + skill * 0.8);
        if (plan.get(id) && th.left < 0.42 - skill * 0.2) { plan.set(id, false); key('KeyW', false); tap('ShiftLeft'); return; }
      }
      const own = foes.filter((f) => f.mv && (f.st === 'wind' || f.st === 'strike') && f.d < 8).sort((a, b) => a.d - b.d)[0];
      if (own) {
        const id = own.i + own.mv + Math.round((D.time() - own.t) * 1.2);
        if (!plan.has(id)) plan.set(id, rnd() < 0.1 + skill * 0.85);
        const good = plan.get(id);
        const off = turn(Math.atan2(own.x - me.x, own.z - me.z), 8 + skill * 6);
        key('ShiftLeft', false); key('KeyS', false);
        if (own.ask === 'hang' && z.rails !== 0) {
          // under a strap, and up
          key('KeyW', false);
          if (good) { const s = me.z > 0 ? 1 : -1; const facing = Math.sin(yaw) >= 0 ? 1 : -1; const go = Math.abs(me.z) < 0.72; key(facing * s > 0 ? 'KeyD' : 'KeyA', go); key('Space', own.st === 'strike' && own.d < 4.2 || own.t > own.wind - 0.1); if (me.move === 'hang' && own.st === 'stagger') { tap('KeyF'); } }
          return;
        }
        key('Space', false);
        if (own.ans) {
          key('KeyW', own.d > own.ans * 0.8);
          if (good && hitT <= 0 && off < 0.5 && ((own.st === 'wind' && own.t > own.wind - react) || (own.st === 'strike' && own.d < own.ans * 0.8))) { tap('KeyF'); hitT = 28; }
          else if (!good && hitT <= 0 && own.d < 1.7 && off < 0.6) { tap('KeyF'); hitT = 24; }
          return;
        }
        if (own.ask ? own.ask === 'jump' || own.ask === 'hang' : JUMP.has(own.mv)) { key('KeyW', false); if (good && own.d < 3 && !plan.has(id + 'j') && (own.st === 'strike' || own.t > own.wind - 0.06)) { plan.set(id + 'j', 1); tap('Space'); } return; }
        if (own.ask ? own.ask === 'side' && D.threat(0.9) : !PASS.has(own.mv)) { key('KeyW', false); const s = plan.get(id + 's') ?? (rnd() < 0.5 ? 1 : -1); plan.set(id + 's', s); if (good && own.d < 5) { key('KeyA', s < 0); key('KeyD', s > 0); } return; }
        if (own.mv === 'play' && good) { key('KeyW', false); return; }
        if (own.mv === 'one' || own.mv === 'two') { key('KeyW', false); key('KeyS', good && own.d < 2.6); return; }
      } else if (down.has('Space') && !taps.some((q) => q[0] === 'Space')) {
        // still up there: both feet, if somebody dizzy is in front
        const f = foes.sort((a, b) => a.d - b.d)[0];
        if (me.move === 'hang' && f && f.st === 'stagger' && f.d < 2.3) { turn(Math.atan2(f.x - me.x, f.z - me.z), 16); if (hitT <= 0) { tap('KeyF'); hitT = 30; } if (n % 60 === 0) key('Space', false); return; }
        key('Space', false);
      }
      key('KeyS', false);
      // whoever is about to hit first, then the nearest
      const winding = foes.filter((f) => (f.st === 'wind' || (f.st === 'strike' && f.style === 'charge')) && f.d < 8).sort((a, b) => a.d - b.d);
      const t = winding[0] ?? foes.sort((a, b) => a.d - b.d)[0];
      const idT = t.style + Math.round(t.hp * 10) + (t.d > 2 ? 'f' : 'n'); if (t.i !== aimId) { aimId = t.i; aimT = lag; } aimT -= 1;
      const off = turn(Math.atan2(t.x - me.x, t.z - me.z), 7 + skill * 6);
      if (winding.length) {
        const f = winding[0]; const id = f.style + f.x.toFixed(0) + Math.round(D.time() / 1.6);
        if (!plan.has(id)) plan.set(id, rnd() < skill);
        key('ShiftLeft', false);
        if (plan.get(id)) {
          // answers in the window, late or early by a human amount
          const W = { shove: 0.6, swing: 0.72, charge: 0.78, poke: 0.55, throw: 0.62, hug: 0.5, noise: 0.6, boss: 0.7 }[f.style] ?? 0.6;
          key('KeyW', f.d > 1.6 && f.style !== 'charge' && f.style !== 'throw');
          if (f.st === 'wind' && f.t > W - react && off < 0.5 && hitT <= 0) { tap('KeyF'); hitT = 26; }
          if (f.st === 'strike' && f.d < 2.3 && hitT <= 0) { tap('KeyF'); hitT = 26; }
        } else { key('KeyW', false); if (hitT <= 0 && f.d < 1.7) { tap('KeyF'); hitT = 22; } }
        return;
      }
      if (t.d > 1.35) {
        key('KeyW', true); key('ShiftLeft', t.d > 2.6);
        if (jumpy && t.d < 3.2 && t.d > 2 && hitT <= 0 && rnd() < jumpy) { tap('Space'); hitT = 14; window.setTimeout(() => tap('KeyF'), 160 / fast); return; }
        if (t.d < 1.9 && off < 0.6 && hitT <= 0 && aimT <= 0) { tap('KeyF'); hitT = 16 + Math.floor((1 - skill) * 14); }
      } else { key('KeyW', false); key('ShiftLeft', false); if (hitT <= 0 && off < 0.6 && aimT <= 0) { tap('KeyF'); hitT = 16 + Math.floor((1 - skill) * 14); } }
    });
  }, [skill, fast, jumpy, react, seed]);
}
