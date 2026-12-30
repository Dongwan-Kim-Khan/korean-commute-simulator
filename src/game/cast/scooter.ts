import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { Person, shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { inRoom } from '../../world/Rooms';
import type { VillainDef } from './def';
import { hand, loud, pan, spot, turnTo } from './kit';

/**
 * 킥보드 둘이 타기. One scooter, two people, the helmet hangs on the handlebar. A bell, then straight at
 * whoever is on the pavement. Any hit takes both of them off, and the scooter goes on by itself.
 */
declare module '../../entities/Props' {
  interface PropNames {
    scooter: 1;
  }
}
const DECK = 0.15;
defineProp('scooter', (k, at) => {
  k.add(softBox(0.19, 0.07, 1.0, 0.4, 14), '#2a2d3a', at(0, 0.12, -0.1));
  k.add(softBox(0.15, 0.02, 0.8, 0.4, 12), '#ff5a3c', at(0, 0.158, -0.1));
  for (const z of [0.5, -0.62]) {
    k.add(new THREE.TorusGeometry(0.085, 0.035, 10, 22), '#15171f', at(0, 0.115, z, 1, 1, 1, 0, Math.PI / 2, 0));
    k.add(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 14), '#e9edf5', at(0, 0.115, z, 1, 1, 1, 0, 0, Math.PI / 2));
  }
  k.add(new THREE.CylinderGeometry(0.03, 0.034, 0.98, 12), '#ff5a3c', at(0, 0.62, 0.44, 1, 1, 1, -0.12, 0, 0));
  k.add(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 10), '#15171f', at(0, 1.1, 0.38, 1, 1, 1, 0, 0, Math.PI / 2));
  k.add(new THREE.SphereGeometry(0.055, 12, 9), '#fff4c8', at(0, 0.98, 0.45), 0, 0, null, 1);
  // the helmet, where it does nobody any good
  k.add(new THREE.SphereGeometry(0.13, 16, 9, 0, Math.PI * 2, 0, Math.PI / 1.8), '#fbfaf4', at(0.26, 0.96, 0.4, 1, 0.9, 1.15, 0.4, 0, 0.3));
});

interface Kit {
  board: THREE.Object3D;
  mate: Person;
}
const kits = new WeakMap<Npc, Kit>();

export const kick: VillainDef = {
  name: '킥보드 둘이 타기',
  page: '한 대에 둘이 타고 헬멧은 손잡이에 걸어 둔다. 벨이 울리면 옆으로 비키거나 뛰어넘는다. 한 번만 맞아도 둘 다 떨어진다',
  style: 'charge',
  busy: true,
  lines: ['비켜요 비켜', '브레이크가 좀 안 들어요', '야 꽉 잡아'],
  arm: { hp: 1, ring: 5, sight: 11 },
  look: {
    outfit: 'casual', top: '#e8343f', bottom: '#2a2d3a', hairStyle: 'twoblock', hair: '#2c2320', shoes: '#fbfaf4', height: 0.98, width: 1.02, sleeves: '#fbfaf4',
    wear: (t) => t.put('chest', shape('letter', () => softBox(0.12, 0.13, 0.03, 0.4, 10)), '#fbfaf4', 0.09, 0.95, t.front(0.205)),
  },
  dress: (n, game) => {
    const board = makeProp('scooter');
    n.person.root.add(board);
    const mate = new Person({ skin: '#f2c9a0', top: '#ffd23c', bottom: '#4a6cff', hair: '#7a3b2a', hairStyle: 'bob', outfit: 'hoodie', height: 0.94, width: 1, shoes: '#ff6fa8' });
    mate.root.position.set(0, 0, -0.36);
    mate.reach = 0.8;
    n.person.root.add(mate.root);
    kits.set(n, { board, mate });
    n.data.turn = game.rng() < 0.5 ? 1 : -1;
    n.person.own = (p) => {
      if (n.f?.state === 'ko' || !board.parent) return;
      hand(p, 'L', 1, 0.22, 0.97, 0.36);
      hand(p, 'R', 1, -0.22, 0.97, 0.36);
      p.to('thL', 1, 0.05, 0, 0);
      p.to('thR', 1, -0.05, 0, 0);
      p.to('shL', 1, 0.1, 0, 0);
      p.to('shR', 1, 0.1, 0, 0);
    };
  },
  react: () => 'ko',
  tick: (n, game, dt) => {
    const c = kits.get(n);
    const f = n.f;
    if (!c?.board.parent || !f || f.state === 'ko' || n.state !== 'stand') return;
    n.lift = DECK;
    c.board.position.y = -DECK;
    c.mate.local.copy(n.person.local);
    c.mate.armsUp = f.state === 'strike' ? 0.5 : 0;
    c.mate.mouthOpen = f.state === 'strike' ? 1 : 0.2;
    c.mate.animate(dt, game.time, 0.5);
  },
  brain: (n, game, dt, d) => {
    // round in a wide curve until there is room for a run
    const f = n.f!;
    const p = game.player.pos;
    n.person.walkAmount = 0;
    if (d > 3.2 && d < 9 && f.cool <= 0 && game.fight.go(n, 'ride')) return true;
    const away = Math.atan2(n.pos.x - p.x, n.pos.y - p.y);
    const want = d < 5 ? away + n.data.turn * 0.5 : d > 8 ? away + Math.PI : away + n.data.turn * 1.57;
    turnTo(n, want, dt, 4);
    const v = 3.2 * f.speedK;
    const x = n.pos.x + Math.sin(n.yaw) * v * dt;
    const z = n.pos.y + Math.cos(n.yaw) * v * dt;
    if (inRoom(n.room, x + Math.sin(n.yaw) * 0.5, z + Math.cos(n.yaw) * 0.5, 0.2)) n.pos.set(x, z);
    else {
      n.data.turn *= -1;
      turnTo(n, away + Math.PI, dt, 12);
      f.cool = Math.min(f.cool, 0.3);
      if (d > 2.2) game.fight.go(n, 'ride');
    }
    return true;
  },
  moves: (n, game) => [
    {
      id: 'ride', wind: 0.75, strike: 1.5, recover: 0.9, cool: [1.4, 2.4], near: 2.2, far: 9, answer: 2.9, running: true,
      start: () => {
        const v = loud(game, n, 16);
        game.audio.handlebar(v, pan(game, n));
        game.hint('scooter', '{jump} 뛰어넘기', { dur: 3 });
      },
      act: (_, __, dt) => {
        const x = n.pos.x;
        const z = n.pos.y;
        const go = game.fight.dashOn(n, 7.2, dt);
        n.person.walkAmount = 0;
        n.person.run = 0;
        game.fight.bowl(n, 0.9, 2);
        if (game.fight.tryHit(n, 0.95, 14, 9, { high: 0.8 })) game.fx.pop('쌩', game.headPos(null), 'hit', 1.1);
        const at = spot(n, 0, 0.1, -0.7);
        if (game.rng() < 0.4) game.fight.motes.puff(at.x, at.y, at.z, { vy: 0.3, life: 0.5, size: 0.12, grow: 1, color: '#e4e0da' });
        if (!go) {
          n.pos.set(x, z);
          game.audio.wallThud(0.8);
          game.fight.stun(n, 1.5);
          return true;
        }
        return undefined;
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n);
    n.lift = 0;
    if (!c?.board.parent) return;
    const f = n.f!;
    const s = Math.sin(n.yaw);
    const k = Math.cos(n.yaw);
    // the one at the back
    game.fight.bits.drop(c.mate.root, n.room, { v: [-s * 1.5 + (game.rng() - 0.5) * 3, 5, -k * 1.5 + (game.rng() - 0.5) * 3], spin: [6, 2, 5], stay: 2.2, rest: 0.25, flat: [-Math.PI / 2, 0], onLand: () => game.audio.wallThud(0.6) });
    // and the scooter, which was never told
    c.board.removeFromParent();
    const l = game.fight.things.put(makeProp('scooter'), n.room, n.pos.x, n.pos.y, { rx: 0.2, rz: 0.55, h: 0.02, way: 'slide', speed: 8, drag: 2.4, dmg: 3, noise: 'metal' }, n.yaw);
    l.met.add(n);
    const fast = f.mv?.id === 'ride';
    game.fight.things.push(l, s, k, fast ? 7 : 4, 0);
    l.data.w = 0;
    l.met.add(n);
    game.later(500, () => game.say(n, '야 네가 꽉 잡으랬잖아', 1.5, 'loud'));
  },
};
