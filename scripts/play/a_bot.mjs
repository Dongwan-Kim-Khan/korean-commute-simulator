// Wednesday's special parts for bot.mjs: arms across the alley, the way over the queue, what the singer calls, the taxi.
export const alleyBot = () => {
  let jump = 0; let slip = 0; let slid = 0; let up = false; let still = 0;
  window.__ALLEY_BOT__ = ({ me, z, foes, skill, rnd, key, tap, turn, n, plan }) => {
    const go = (x, zz, run = true) => { const off = turn(Math.atan2(x - me.x, zz - me.z), 14); key('KeyW', off < 1); key('ShiftLeft', run && off < 0.5); return off; };
    if (jump > 0) { jump -= 1; if (jump === 0) key('Space', false); }
    const hop = (f = 16) => { if (jump <= 0) { key('Space', true); jump = f; } };
    if (z.ride) { key('KeyW', false); key('ShiftLeft', false); return true; }
    if (z.carried) { key('KeyW', false); if (n % (12 + Math.round((1 - skill) * 20)) === 0) tap('Space'); return true; }
    const near = foes.filter((f) => f.awake && f.d < 3.2);
    if (z.phase === 'roofs' && me.z > 2 && me.z < 36.3 && near.length === 0) {
      key('KeyS', false); key('KeyA', false); key('KeyD', false);
      // somebody who minds their own business stands right in the way: out of it
      still = me.move === 'walk' && me.v < 0.35 ? still + 1 : 0; if (still > 80 && n % 24 === 0) tap('KeyF');
      if (me.move === 'walk') up = me.y > 0.5;
      if (!up && me.z < 13.8) {
        if (me.z > 7 && Math.abs(me.x - 74.75) > 0.5) { key('Space', false); go(me.x < 75.9 ? 76.6 : 75.2, 6.1, false); return true; }
        if (me.z < 7 && (Math.abs(me.x - 74.75) > 0.3 || me.z < 5.6)) { go(74.72, 6.2, false); return true; }
        const to = turn(0, 14); key('KeyW', to < 0.2); key('ShiftLeft', to < 0.2);
        if (to < 0.2 && me.z > 6.7 && me.move === 'walk') hop();
        return true;
      }
      if (me.z < 11.35 && up) { turn(me.x > 74.9 ? -0.12 : 0, 14); key('KeyW', true); key('ShiftLeft', true); if (me.move === 'walk') hop(); return true; }
      if (n % 50 === 0) slip = (rnd() - 0.5) * (1 - skill) * 1.6;
      turn(Math.atan2(77.6 + slip - me.x, 4), 10); key('KeyW', true); key('ShiftLeft', true);
      if (me.move === 'walk' && me.y > 2.4 && me.z > 26.9) hop();
      return true;
    }
    // past them: on, whoever minds their own business back there
    if (z.phase === 'roofs' && me.z >= 36.3 && near.length === 0 && z.goal) { key('KeyS', false); go(z.goal[0], z.goal[1]); return true; }
    if (z.chain && z.chain.on && me.x < z.chain.x && z.chain.x - me.x < 12) {
      // at a run, feet first
      const off = turn(Math.PI / 2, 12); slid -= 1;
      // a run-up first
      if (z.chain.x - me.x < 3.6 && me.v < 3 && slid <= 0 && me.x > 1.5) { key('KeyW', false); key('ShiftLeft', false); key('KeyS', true); return true; }
      key('KeyS', false); key('KeyW', off < 0.6); key('ShiftLeft', off < 0.3);
      if (z.chain.x - me.x < 2.5 && me.v > 3.4 && slid <= 0) { tap('KeyF'); slid = 40; }
      return true;
    }
    if (z.call) {
      // 숙여 / 뛰어, as the microphone comes round
      const [h, left, k] = z.call;
      if (left < 0.34 && left > 0) {
        const id = `call${k}`;
        if (!plan.has(id)) { plan.set(id, rnd() < 0.12 + skill * 0.85); if (plan.get(id)) { if (h === 'lo') hop(18); else plan.set('duck', 26); } }
      }
      if ((plan.get('duck') ?? 0) > 0) { const d = plan.get('duck') - 1; plan.set('duck', d); key('KeyW', true); key('ShiftLeft', true); if (d === 18) tap('KeyF'); return true; }
    }
    return false;
  };
};
