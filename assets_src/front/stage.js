// Runs inside the game (make.mjs puts it there): the people who will not move down inside the bus, the player in front of
// them with both fists up, and the kick that clears the way.
window.FRONT = (() => {
  const D = window.__TOEGEUN_DEBUG__;
  const G = D.game();
  const X = 16; // the Monday bus stands there …
  const Z = -1.65;
  const FLOOR = 6.4;
  const E = Math.PI / 2; // … and this way is toward the driver
  G.fx.bubble = () => ({ end() {} });
  G.fx.pop = () => undefined;
  for (const n of [...G.npcs]) if (n.state !== 'seated') G.removeNpc(n);
  G.zone.sleepers = [];
  G.zone.jobs?.splice(0);
  G.zone.nextBrake = 1e9;
  const stop = G.zone.s; // the bus waits

  // who, how far down the bus, how far to the side, and what they look like
  const LINE = [
    ['jam', 8.52, 0.44, { skin: '#f7d3b2', top: '#2c4a8f', hairStyle: 'short', hair: '#2a2221', height: 0.98 }],
    ['jam', 8.44, -0.36, { skin: '#efc39d', top: '#8f2c3a', hairStyle: 'bob', hair: '#4a3222', height: 0.95 }],
    ['jam', 7.86, 0.04, { skin: '#fae0c8', top: '#efe8da', hairStyle: 'twoblock', hair: '#22242f', height: 1.1, glasses: true }],
    ['loud', 7.78, 0.82, { height: 1.04 }],
    ['iced', 7.7, -0.8, { height: 1.02 }],
    ['jam', 7.14, 0.44, { skin: '#e2ae85', top: '#3f7a5f', hairStyle: 'ponytail', hair: '#74492e', height: 1.1 }],
    ['turtle', 7.02, -0.4, { height: 1.08 }],
    ['jam', 6.44, 0.03, { skin: '#f7d3b2', top: '#8570b8', hairStyle: 'cap', hat: '#e0a52e', hair: '#2a2221', height: 1.06 }],
    ['getoff', 6.36, 0.76, { height: 1.0 }],
    ['jam', 6.4, -0.72, { skin: '#efc39d', top: '#d4785a', hairStyle: 'beanie', hat: '#9a323f', hair: '#4a3222', height: 1.02 }],
  ];
  let loose = false;
  const crowd = LINE.map(([who, x, z, look]) => {
    const n = G.npcs[D.villain(who, 3, 0, { sight: 0, yaw: E, look, lines: [] })];
    n.home = [X + x, Z + z, E + Math.sin(x * 9 + z * 5) * 0.06];
    return n;
  });

  const down = new Set();
  const key = (code, on) => {
    if (on === down.has(code)) return;
    if (on) down.add(code);
    else down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
  };
  let view = { x: 10.12, z: 0.04, yaw: 0, pitch: 0.07 };
  /** Ticks since the kick began, and since it landed. */
  let kick = -1;
  let hit = -1;
  const LAND = 7;
  const before = () => {
    D.look(-E + view.yaw, view.pitch);
    G.guard = 0.6;
    G.zone.v = 0;
    G.zone.s = stop;
    for (const n of crowd) {
      if (!n.f || !n.standing || loose) continue;
      n.f.awake = false;
      n.f.calm = true;
      n.pos.set(n.home[0], n.home[1]);
      n.yaw = n.home[2];
      n.person.gaze.set(0, 0);
    }
    if (kick < 0) return;
    key('KeyF', kick < 6);
    kick += 1;
    if (hit < 0) {
      if (kick < LAND) return;
      loose = true;
      const [x, z] = crowd[0].home;
      G.fx.burst(G.camera.position.clone().set(x + 0.42, FLOOR + 1.12, z - 0.12), 1.35, 0.045);
    }
    hit += 1;
    crowd.forEach((n, i) => {
      if (n.standing && hit >= i * 0.84) G.api.strike(n, { kind: 'thrown', dx: -1, dz: 0, dmg: 99, full: true }, 1);
      if (n.state !== 'flying' || n.sent) return;
      n.sent = true;
      const r = Math.sin(i * 7.3 + 1) * 0.5 + 0.5;
      n.flyVel.set(-(8.6 + 3.2 * r + (n.home[0] - X - 6.3) * 1.1), 2.6 + 1.7 * ((i * 0.37) % 1), Math.sin(i * 3.1) * 0.5);
    });
  };
  return {
    /** Where the player stands, and which way they look from straight at the crowd (rad). fov: of the height (deg). */
    stand(v) {
      view = { ...view, ...v };
      D.teleport(X + view.x, Z + view.z);
      if (!v.fov) return;
      const c = G.camera;
      const real = c.updateProjectionMatrix.bind(c);
      c.updateProjectionMatrix = () => {
        c.fov = v.fov;
        real();
      };
    },
    /** `n` pictures of a sixtieth of a second go by. */
    pass(n) {
      for (let i = 0; i < n; i += 1) {
        before();
        D.tick(1 / 60, 1);
      }
    },
    blink() {
      for (const n of crowd) n.person.blinkTimer = 0.01;
    },
    kick() {
      for (const n of crowd) if (n.f) n.f.hp = 0.2;
      kick = 0;
    },
  };
})();
