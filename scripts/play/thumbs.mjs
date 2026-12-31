/**
 * Somebody with a phone in both hands (runs inside the page, for day.mjs and spam.mjs).
 * Left thumb: the stick. Right thumb: the big button, and what is written on it, and the little one beside it, which jumps.
 * They know what the picture shows and nothing else, see a change of the button a while after it has happened, and now and
 * then not at all.
 * skill = how often they see it. mash = never looks at the button, hammers away. drag = turns the view with a finger too.
 */
export const thumbs = ([skill, seed, mash, drag, fast]) => {
  const D = window.__TOEGEUN_DEBUG__; let r = seed * 7919 + 13; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const W = innerWidth, H = innerHeight; const canvas = document.getElementById('game-canvas'); const stick = document.getElementById('stick'); const act = document.getElementById('btn-act'); const hop = document.getElementById('btn-jump');
  const fire = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const log = { events: [], led: 0, taps: {}, missed: 0, drags: 0, hops: 0 }; window.__BOT__ = log;
  // ---- left thumb
  const L = { on: false, x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, R: 1 };
  const push = (x, y, run) => { const l = Math.hypot(x, y); if (l < 0.05) { L.tx = 0; L.ty = 0; return; } const k = run ? 1.25 : 0.86; L.tx = (x / l) * k; L.ty = (y / l) * k; };
  const left = () => {
    const want = Math.hypot(L.tx, L.ty) > 0.02;
    if (!want && L.on) { fire(stick, 'pointerup', 11, L.cx + L.x * L.R, L.cy - L.y * L.R); L.on = false; L.x = 0; L.y = 0; return; }
    if (!want) return;
    if (!L.on) { const b = stick.getBoundingClientRect(); if (b.width === 0) return; L.cx = b.left + b.width / 2; L.cy = b.top + b.height / 2; L.R = b.width * 0.4; fire(stick, 'pointerdown', 11, L.cx, L.cy); L.on = true; L.x = 0; L.y = 0; }
    const dx = L.tx - L.x, dy = L.ty - L.y, d = Math.hypot(dx, dy), m = Math.min(1, 0.26 / Math.max(d, 1e-6)); L.x += dx * m; L.y += dy * m; fire(stick, 'pointermove', 11, L.cx + L.x * L.R, L.cy - L.y * L.R);
  };
  // ---- right thumb
  let downT = 0; let on = act; let click = 0; const T = { on: false, x: 0, y: 0, x0: 0, wait: 0 };
  const letGo = () => { if (T.on) { fire(canvas, 'pointerup', 12, T.x, T.y); T.on = false; T.wait = 8; } };
  const press = (el = act) => { letGo(); if (downT > 0) return; const q = el.getBoundingClientRect(); if (q.width === 0) return; on = el; fire(el, 'pointerdown', 12, q.left + q.width / 2 + (rnd() - 0.5) * 20, q.top + q.height / 2 + (rnd() - 0.5) * 20); downT = 4; if (el === hop) log.hops += 1; const v = /is-(\w+)/.exec(act.className)?.[1] ?? '?'; const k = act.classList.contains('wait') ? `early-${v}` : v; log.taps[k] = (log.taps[k] ?? 0) + 1; };
  const right = () => { if (T.wait > 0) T.wait -= 1; if (downT > 0) { downT -= 1; if (downT === 0) fire(on, 'pointerup', 12, W - 60, H - 60); } };
  const look = (a) => { if (!drag || downT > 0) return; if (!T.on) { if (T.wait > 0) return; T.x0 = T.x = W * 0.72; T.y = H * 0.4; fire(canvas, 'pointerdown', 12, T.x, T.y); T.on = true; log.drags += 1; } T.x += Math.max(-9, Math.min(9, (-a / 0.017) * 0.14)); fire(canvas, 'pointermove', 12, T.x, T.y); if (Math.abs(T.x - T.x0) > 110) letGo(); };
  // ---- what they have read off the button: late, and not always
  const REACT = Math.round((0.46 - 0.2 * skill) * 60); const queue = []; let seen = { v: 'hit', wait: false, mash: false }; let was = ''; let done = false; let due = 0; let again = 0;
  const read = () => {
    const c = act.className; const now = { v: /is-(\w+)/.exec(c)?.[1] ?? 'hit', wait: c.includes('wait'), mash: c.includes('mash') };
    const tag = JSON.stringify(now);
    if (tag !== was) { const other = !was || JSON.parse(was).v !== now.v; was = tag; const blind = other && (now.v === 'hit' ? false : rnd() > skill); again = 0; if (blind) { log.missed += 1; again = n + 150; } else queue.push([n + (other ? REACT + Math.floor(rnd() * 8) : 6), now]); }
    // still the same two and a half seconds later: nobody overlooks it for ever
    if (again && n >= again) { again = 0; queue.push([n, now]); }
    while (queue.length && queue[0][0] <= n) { const s = queue.shift()[1]; if (s.v !== seen.v) done = false; seen = s; }
  };
  let n = 0; let last = ''; let side = 0; let lane = 0; let lx = 0; let lz = 0; let still = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  D.fast(fast);
  D.bot(() => {
    n += 1; const ph = window.__THREE_GAME_DIAGNOSTICS__.phase;
    if (ph !== 'play') { push(0, 0); left(); letGo(); right(); return; }
    // a scene: the whole picture is the button
    if (window.__CINE_BOT__({ D, n, tap: () => { fire(canvas, 'pointerdown', 13, W * 0.6, H * 0.6); fire(canvas, 'pointerup', 13, W * 0.6, H * 0.6); }, rnd, good: 0.35 + skill * 0.6, pace: 9 })) { L.on = false; L.tx = L.ty = 0; T.on = false; downT = 0; queue.length = 0; return; }
    const me = D.body(); const z = D.zone?.() ?? {}; const st = D.stats(); const yaw = st.yaw;
    const tag = `${z.part ?? ''}${z.at ?? ''}${z.phase ?? ''}`; if (tag !== last) { last = tag; log.events.push([+D.time().toFixed(1), tag, 'hp' + me.hp]); }
    const cam = Math.atan(Math.tan(((W < H ? 84 : 68) * Math.PI) / 360) * (W / H));
    const angle = (x, q) => wrap(Math.atan2(x - me.x, q - me.z) - yaw);
    // (nobody walks backwards to a place they cannot see: they steer round to it)
    const go = (a, run) => (Math.abs(a) > 1.1 ? push(-Math.sign(a), 0.3, false) : push(-Math.sin(a), Math.cos(a), run));
    const end = () => { left(); right(); };
    read(); click -= 1;
    const all = D.foes().filter((f) => (!f.wall || (f.d < 1.1 && z.crush?.on !== false)) && f.st !== 'ko' && f.npc !== 'gone' && f.npc !== 'flying' && (f.room === st.room || f.d < 4) && (f.awake || f.d < 3.4) && !(z.sleepers !== undefined && f.npc === 'seated' && !f.awake)).map((f) => ({ ...f, a: angle(f.x, f.z) }));
    const inView = all.filter((f) => Math.abs(f.a) < cam + 0.1).sort((a, b) => a.d - b.d); const f = inView[0];
    // ---- the button
    if (mash) { if (n % 8 === 0) press(); }
    else if (seen.mash) { if (n % 7 === 0) press(); }
    else if (seen.v === 'hit') { if (click <= 0 && ((f && f.d < 4.2) || all.some((q) => q.d < 1.9) || me.move === 'ride' || me.move === 'hang')) { press(); click = me.move === 'ride' ? 24 : 13 + Math.floor(rnd() * 9); } }
    else if (seen.v === 'press') { if (click <= 0) { press(); click = 38; } }
    else if (!seen.wait && !done) { press(seen.v === 'jump' && rnd() < 0.5 ? hop : act); done = true; click = 14; due = n + 50; }
    else if (done && n > due) done = false;
    // for the fun of it
    if (!mash && downT === 0 && click <= 0 && rnd() < 0.003) { press(hop); click = 20; }
    // ---- the way
    // down the hill: round what they see coming (hops and kicks are the button's business); on a chair only this way and that
    if (me.move === 'ride' || z.phase === 'ride') {
      let to = Math.sin(n / 40 + seed) > 0.5 ? -1 : Math.sin(n / 40 + seed) < -0.5 ? 1 : 0;
      if (z.next) {
        if (n % (12 + Math.round((1 - skill) * 18)) === 0) {
          let best = 1e9; const lim = z.half - 0.6;
          for (let u = -lim; u <= lim + 0.01; u += 0.35) {
            let c = Math.abs(u - z.u) * 0.55 + rnd() * (1 - skill) * 2;
            for (const [id, dx, ou] of z.next) if (dx < 9 + skill * 9 && !/ramp|snowman/.test(id)) c += Math.max(0, Math.min(1, (1.6 - Math.abs(u - ou)) * 1.5)) * (/sand|ice|heap|trash/.test(id) ? 3 : 12) * (1.4 - dx / 20);
            if (c < best) { best = c; lane = u; }
          }
        }
        to = Math.abs(lane - z.u) < 0.25 ? 0 : Math.sign(lane - z.u);
      }
      push(to, 0.6); end(); return;
    }
    if (n % 40 === 0) { still = Math.hypot(me.x - lx, me.z - lz) < 0.15 && L.on ? still + 1 : 0; lx = me.x; lz = me.z; side = still > 2 ? (rnd() < 0.5 ? -1 : 1) : 0; }
    if (f && f.d < 7) { if (f.d > 1.35 && Math.abs(f.a) < 1.2) go(f.a, false); else push(0, 0); if (Math.abs(f.a) > 0.45) look(f.a); else letGo(); end(); return; }
    const by = all.filter((q) => q.awake && q.d < 4).sort((a, b) => a.d - b.d)[0]; if (by) { push(0, 0); look(by.a); end(); return; }
    if (side) { push(side, 0.2); end(); return; }
    const to = (x, q, near, run) => { const d = Math.hypot(x - me.x, q - me.z); const a = angle(x, q); if (d > near) go(a, run && Math.abs(a) < 0.5); else push(0, 0); if (Math.abs(a) > 0.5) look(a); else letGo(); return [d, a]; };
    if (z.press) { to(z.press[0], z.press[2], 0.95, false); end(); return; }
    if (z.lift === 'full' && z.lt > 6 && z.riders?.length) {
      let best = null; let bs = 99; for (const [, x, q] of z.riders) { const d = Math.hypot(x - me.x, q - me.z); const l = Math.hypot(122.2 - x, 10.5 - q); const k = ((x - me.x) * (122.2 - x) + (q - me.z) * (10.5 - q)) / (d * l || 1); if (d - k * 1.5 < bs) { bs = d - k * 1.5; best = [x, q, d]; } }
      const [d, a] = to(best[0], best[1], 1.0, false); if (d < 1.6 && Math.abs(a) < 0.4 && click <= 0) { press(); click = 26; } end(); return;
    }
    const h = document.getElementById('hint'); const text = h && !h.hidden ? h.textContent : '';
    if (/기록기 차기/.test(text) && Math.hypot(35.45 - me.x, 2.45 - me.z) < 3.2) { const [d, a] = to(35.45, 2.45, 1, false); if (d < 1.4 && Math.abs(a) < 0.3 && click <= 0) { press(); click = 30; } end(); return; }
    const gd = D.guide?.();
    if (gd) { log.led += 1; to(gd.x, gd.z, 0.2, false); end(); return; }
    if (z.goal) { const [gx, gz, sit] = z.goal; to(gx, gz, sit ? 0.28 : 0.4, true); } else { const a = wrap(Math.PI / 2 - yaw); go(a, true); if (Math.abs(a) > 0.5) look(a); else letGo(); }
    end();
  });
};
