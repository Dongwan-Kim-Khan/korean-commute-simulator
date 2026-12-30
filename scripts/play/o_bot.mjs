// Tuesday for the bot in bot.mjs: sneaking, the chair, throwing people out of the lift, the way out.
// Runs in the page; bot.mjs hands it what it has every frame. Returns true when it dealt with the frame.
export function officeBot() {
  const S = { hit: 0, plan: new Map(), node: null, think: 0, mode: '', hide: null, hideT: 0, u: 0, part: '' };
  const CROSS = [1.8, 4.15, 10.73, 16.95, 23.13, 29.2, 34.4];
  const LANES = [-4.15, 0.45, 5.3];
  const EXTRA = [[34.6, 2.0], [36.8, 0.5], [15.3, -6.4], [24.4, -6.6], [29.2, -7.2], [4.15, -2.1], [4.15, 3.0], [10.72, -2.0], [10.6, 3.0], [17, -2.1], [17, 3], [23.15, -2.1], [23.15, 3.0], [31.7, 4.6], [31.3, 0.45], [31.3, -4.15], [31.3, 5.3], [34.4, 3.6], [13.4, -4.15], [13.38, -5.9], [11.72, -6.7]];
  const NODES = [];
  for (const x of CROSS) for (const z of LANES) NODES.push([x, z]);
  NODES.push(...EXTRA);
  let links = null;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function graph(D) {
    // which places can be walked between in a straight line
    links = NODES.map(() => []);
    const free = (x, z) => D.zoneCall('ask', 'free', x, z);
    for (let i = 0; i < NODES.length; i += 1) {
      for (let j = i + 1; j < NODES.length; j += 1) {
        const [ax, az] = NODES[i]; const [bx, bz] = NODES[j]; const d = Math.hypot(ax - bx, az - bz);
        if (d > 9.5) continue;
        let ok = true;
        for (let k = 0; k <= d / 0.4 && ok; k += 1) ok = free(ax + ((bx - ax) * k * 0.4) / d, az + ((bz - az) * k * 0.4) / d);
        if (ok) { links[i].push([j, d]); links[j].push([i, d]); }
      }
    }
  }

  function route(D, me, z, goal, care) {
    if (!links) graph(D);
    const danger = (x, y) => {
      const [lit, line] = D.zoneCall('ask', 'spy', x, y);
      const d = Math.hypot(x - z.boss[0], y - z.boss[1]);
      return (lit ? 26 : line && d < 9 ? 5 : 0) + (d < 2.6 ? 14 : 0);
    };
    const N = NODES.length;
    const cost = new Array(N).fill(1e9); const prev = new Array(N).fill(-1); const done = new Array(N).fill(false);
    const free = (x, y) => D.zoneCall('ask', 'free', x, y);
    const straight = (ax, az, bx, bz) => { const d = Math.hypot(ax - bx, az - bz); for (let k = 0; k <= d / 0.4; k += 1) if (k * 0.4 > 0.5 && !free(ax + ((bx - ax) * k * 0.4) / d, az + ((bz - az) * k * 0.4) / d)) return 1e9; return d; };
    const dang = NODES.map(([x, y]) => danger(x, y) * care);
    for (let i = 0; i < N; i += 1) { const [x, y] = NODES[i]; const d = Math.hypot(x - me.x, y - me.z); if (d < 9.5) cost[i] = straight(me.x, me.z, x, y) + dang[i]; }
    let gi = -1; let gd = 1e9;
    for (let i = 0; i < N; i += 1) { const d = Math.hypot(NODES[i][0] - goal[0], NODES[i][1] - goal[1]); if (d < gd) { gd = d; gi = i; } }
    for (;;) {
      let b = -1;
      for (let i = 0; i < N; i += 1) if (!done[i] && cost[i] < 1e8 && (b < 0 || cost[i] < cost[b])) b = i;
      if (b < 0 || b === gi) break;
      done[b] = true;
      for (const [j, d] of links[b]) {
        const [mx, mz] = [(NODES[b][0] + NODES[j][0]) / 2, (NODES[b][1] + NODES[j][1]) / 2];
        const c = cost[b] + d + dang[j] + danger(mx, mz) * care;
        if (c < cost[j]) { cost[j] = c; prev[j] = b; }
      }
    }
    if (cost[gi] > 1e8) return null;
    let i = gi; while (prev[i] >= 0) i = prev[i];
    return { at: NODES[i], cost: cost[gi], goal: gi === i && gd < 0.7 };
  }

  function sneak(c) {
    const { D, me, z, skill, rnd, key, tap, turn, n } = c;
    const to = (x, y, run) => { const off = turn(Math.atan2(x - me.x, y - me.z), 8); key('KeyW', off < 0.9); key('ShiftLeft', run && off < 0.5); return Math.hypot(x - me.x, y - me.z); };
    key('KeyA', false); key('KeyD', false); key('KeyS', false);
    if (z.mind === 'off') { key('KeyW', false); return true; }
    if (z.mate) { const d = to(z.mate[0], z.mate[1], false); if (d < 1.7) { key('KeyW', false); if (S.hit <= 0) { tap('KeyF'); S.hit = 30; } } return true; }
    const pest = D.foes().find((f) => f.who === 'meeting' && f.d < 2.3 && f.st !== 'ko' && f.npc === 'stand');
    if (pest && !(z.mind === 'chase' && skill > 0.6)) {
      const off = turn(Math.atan2(pest.x - me.x, pest.z - me.z), 9); key('KeyW', false); key('ShiftLeft', false);
      if (S.hit <= 0 && off < 0.5 && (rnd() < skill || pest.st === 'wind')) { if (rnd() < 0.3 + skill * 0.7) tap('KeyF'); S.hit = 26; }
      return true;
    }
    const goal = z.open ? [34.4, 0.45] : z.goal;
    // the last few metres, straight through the door
    if (z.open && me.x > 33.2 && Math.abs(me.z - 0.5) < 1.1) { turn(Math.atan2(38 - me.x, 0.5 - me.z), 9); key('KeyW', true); key('ShiftLeft', true); return true; }
    const bd = Math.hypot(z.boss[0] - me.x, z.boss[1] - me.z);
    const chased = z.mind === 'chase' || z.mind === 'rush';
    // his back is turned and he is near: the brave ones kick
    const behind = Math.cos(z.boss[2] - Math.atan2(z.boss[0] - me.x, z.boss[1] - me.z)) > 0.5;
    if (bd < 2.6 && behind && z.bst === 'stand' && !chased && skill > 0.5) { const d = to(z.boss[0], z.boss[1], false); if (d < 1.5 && S.hit <= 0) { tap('KeyF'); S.hit = 40; } return true; }
    if (goal[0] > 30 && Math.hypot(goal[0] - me.x, goal[1] - me.z) < 1.9 && !z.open) {
      const off = turn(Math.atan2(35.45 - me.x, 2.45 - me.z), 10); key('KeyW', off < 0.6); key('ShiftLeft', false);
      if (off < 0.35 && S.hit <= 0) { tap('KeyF'); S.hit = 26; }
      return true;
    }
    // after her: out of his sight first, nobody can clock out while he looks
    if (chased && !z.open) {
      S.think -= 1;
      if (S.think <= 0 || !S.node) {
        S.think = 40;
        let best = null; let top = -1e9;
        for (const [x, y] of NODES) {
          const d = Math.hypot(x - me.x, y - me.z); const e = Math.hypot(x - z.boss[0], y - z.boss[1]);
          if (d > 14 || d < 1.5) continue;
          const [, line] = D.zoneCall('ask', 'spy', x, y);
          const k = (line ? -14 : 0) + Math.min(e, 12) - d * 0.55 + rnd() * (1 - skill) * 6 + (x > me.x ? 1.5 : 0);
          if (k > top) { top = k; best = [x, y]; }
        }
        S.hide = best;
      }
      if (S.hide) {
        const w = D.zoneCall('ask', 'way', S.hide[0], S.hide[1]);
        const p = w && w.length ? w[0] : S.hide;
        if (Math.hypot(S.hide[0] - me.x, S.hide[1] - me.z) > 0.6) to(p[0], p[1], true); else { key('KeyW', false); key('ShiftLeft', false); }
      }
      return true;
    }
    S.think -= 1;
    if (S.think <= 0 || !S.node) {
      S.think = 14 + Math.floor((1 - skill) * 34);
      const care = chased ? 0.6 : rnd() < 0.25 + skill * 0.8 ? 0.4 + skill : 0;
      const r = route(D, me, z, goal, care);
      S.node = r?.at ?? null;
      S.wait = false;
      if (r && care > 0 && !chased) {
        const [lit] = D.zoneCall('ask', 'spy', me.x, me.z);
        const [next] = D.zoneCall('ask', 'spy', r.at[0], r.at[1]);
        // better to stay where nobody looks until he has gone by
        S.wait = !lit && next && bd < 10;
        if (lit && z.gauge > 0.12) {
          let best = null; let top = 1e9;
          for (let i = 0; i < 16; i += 1) for (const q of [0.9, 1.7, 2.8]) {
            const x = me.x + Math.sin((i / 16) * 6.283) * q; const y = me.z + Math.cos((i / 16) * 6.283) * q;
            if (!D.zoneCall('ask', 'free', x, y)) continue;
            const [l, line] = D.zoneCall('ask', 'spy', x, y);
            const k = q + (l ? 20 : line ? 4 : 0);
            if (k < top) { top = k; best = [x, y]; }
          }
          if (best) S.node = best;
        }
      }
    }
    if (S.wait) { key('KeyW', false); key('ShiftLeft', false); return true; }
    if (S.node) {
      const d = to(S.node[0], S.node[1], chased || bd > 7.5 || skill < 0.35);
      if (d < 0.45) S.think = 0;
    }
    void n;
    return true;
  }

  function chair(c) {
    const { D, me, z, skill, rnd, key, tap, turn, n } = c;
    if (z.chair === 'off') { const [gx, gz] = z.goal; turn(Math.atan2(gx - me.x, gz - me.z), 8); key('KeyW', true); return true; }
    key('ShiftLeft', false); key('KeyS', false); key('KeyW', skill > 0.4 && z.chair === 'on');
    const C = { hard: 12, burst: 5, ramp: -2, light: 2.4, wet: 2.6, man: -3 };
    if (n % (3 + Math.round((1 - skill) * 16)) === 0) {
      let best = 1e9; const see = 7 + skill * 9;
      for (let u = -1.4; u <= 1.41; u += 0.2) {
        let k = Math.abs(u - z.u) * 0.6 + Math.max(0, Math.abs(u) - 1.2) * 1.5 + rnd() * (1 - skill) * 3;
        for (const [act, ds, ou, hu] of z.next) {
          if (ds > see || ds < -0.5) continue;
          const over = hu + 0.42 - Math.abs(u - ou);
          if (over > 0) k += (C[act] ?? 3) * Math.min(1, over * 2.4) * (1.5 - ds / see);
        }
        if (k < best) { best = k; S.u = u; }
      }
    }
    const du = S.u - z.u;
    key('KeyA', du < -0.14); key('KeyD', du > 0.14);
    for (const [act, ds, ou, hu] of z.next) {
      if ((act === 'wet' || act === 'light') && ds > 0 && ds < z.v * 0.3 && Math.abs(ou - z.u) < hu + 0.35 && z.y === 0) {
        const id = 'j' + act + Math.round(z.s + ds);
        if (!S.plan.has(id)) { S.plan.set(id, 1); if (rnd() < 0.25 + skill * 0.7) tap('Space'); }
      }
    }
    if (z.rival) {
      const [st, ds, , t] = z.rival;
      if (Math.abs(ds) < 2 && S.hit <= 0) {
        if (st === 'wind' && t > 0.24 + (1 - skill) * 0.32) { S.hit = 40; if (rnd() < 0.25 + skill * 0.75) tap('KeyF'); }
      }
    }
    if (skill > 0.55 && S.hit <= 0 && z.v < 8 && !(z.rival && Math.abs(z.rival[1]) < 2.4)) { tap('KeyF'); S.hit = 46; }
    void D;
    return true;
  }

  /** Behind somebody, as seen from the doors, and then a kick. */
  function out(c, x, y) {
    const { me, key, tap, turn, skill } = c;
    const DX = 122.2; const DZ = 10.5;
    const l = Math.hypot(x - DX, y - DZ) || 1;
    const bx = Math.min(126.6, x + ((x - DX) / l) * 1.05); const bz = Math.max(8.55, Math.min(12.45, y + ((y - DZ) / l) * 1.05));
    const aim = Math.atan2(x - me.x, y - me.z);
    const line = Math.abs(wrap(aim - Math.atan2(DX - me.x, DZ - me.z)));
    const d = Math.hypot(x - me.x, y - me.z);
    key('ShiftLeft', false);
    if (d < 1.75 && line < 0.42 + (1 - skill) * 0.3) {
      const off = turn(aim, 10);
      key('KeyW', d > 1.3 && off < 0.4); key('KeyA', false); key('KeyD', false); key('KeyS', false);
      if (off < 0.3 && S.hit <= 0) { tap('KeyF'); S.hit = 24 + Math.floor((1 - skill) * 20); }
      return true;
    }
    // round them to the far side, eyes on them
    turn(aim, 8);
    const go = Math.atan2(bx - me.x, bz - me.z);
    const rel = wrap(go - aim);
    const far = Math.hypot(bx - me.x, bz - me.z) > 0.2;
    key('KeyW', far && Math.cos(rel) > 0.4); key('KeyS', far && Math.cos(rel) < -0.4);
    // yaw grows to the left
    key('KeyA', far && Math.sin(rel) > 0.4); key('KeyD', far && Math.sin(rel) < -0.4);
    return true;
  }

  function lift(c) {
    const { me, z, key, turn, rnd, skill } = c;
    for (const k of ['KeyA', 'KeyD', 'KeyS', 'ShiftLeft']) key(k, false);
    if (z.lift === 'boss') return false;
    if (z.lift === 'dizzy' && z.him) {
      if (z.door < 0.7) return out({ ...c, tap: () => {} }, z.him[0], z.him[1]);
      return out(c, z.him[0], z.him[1]);
    }
    if (z.lift === 'full' && z.n > z.limit) {
      const list = z.riders.filter((r) => r[1] < 126.4);
      if (S.who === undefined || !list.some((r) => Math.hypot(r[1] - S.who[1], r[2] - S.who[2]) < 0.6) || rnd() < 0.004) {
        const cost = (r) => { const l = Math.hypot(r[1] - 122.2, r[2] - 10.5); const bx = r[1] + ((r[1] - 122.2) / l) * 1.05; const bz = r[2] + ((r[2] - 10.5) / l) * 1.05; return Math.hypot(bx - me.x, bz - me.z) + l * 0.3 + (bx > 126.7 ? 3 : 0) + rnd() * (1 - skill) * 2; };
        S.who = list.sort((a, b) => cost(a) - cost(b))[0];
      }
      // no way round them: somebody else then
      S.same = S.last === S.who[0] + S.who[1].toFixed(0) ? (S.same ?? 0) + 1 : 0;
      S.last = S.who[0] + S.who[1].toFixed(0);
      if (S.same > 150) { S.same = 0; S.who = list[Math.floor(rnd() * list.length)]; S.last = S.who[0] + S.who[1].toFixed(0); }
      const now = list.filter((r) => S.who && Math.hypot(r[1] - S.who[1], r[2] - S.who[2]) < 0.6)[0];
      if (now) { S.who = now; return out(c, now[1], now[2]); }
      S.who = undefined;
    } else S.who = undefined;
    // out of the way at the back, eyes on the doors
    const d = Math.hypot(125.6 - me.x, 10.5 - me.z);
    if (d > 0.6 && z.lift === 'go') { turn(Math.atan2(125.6 - me.x, 10.5 - me.z), 6); key('KeyW', true); } else { turn(-Math.PI / 2, 6); key('KeyW', false); }
    return true;
  }

  function lobby(c) {
    const { me, z, key, tap, turn } = c;
    for (const k of ['KeyA', 'KeyD', 'KeyS']) key(k, false);
    if (z.lobby === 'door') { key('KeyW', true); key('ShiftLeft', false); return true; }
    if (!z.goal) { key('KeyW', true); key('ShiftLeft', false); return true; }
    const [gx, gz] = z.goal;
    const off = turn(Math.atan2(gx - me.x, gz - me.z), 8);
    key('KeyW', off < 0.8); key('ShiftLeft', me.x > 116 || me.x < 110);
    if (me.x > 113 && me.x < 114.5 && !z.gates[2] && S.hit <= 0) { tap('KeyF'); S.hit = 40; }
    return true;
  }

  window.__OFFICE_BOT__ = (c) => {
    S.hit -= 1;
    if (S.part !== c.z.part) { S.part = c.z.part; S.plan.clear(); S.node = null; }
    if (c.z.part === 'sneak') return sneak(c);
    if (c.z.part === 'chair') return chair(c);
    if (c.z.part === 'lift') return lift(c);
    return lobby(c);
  };
}
