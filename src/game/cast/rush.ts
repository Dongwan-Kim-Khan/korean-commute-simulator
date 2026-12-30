import type { Npc } from '../../entities/Npc';
import { shape, shell, type PersonLook } from '../../entities/Person';
import { makeProp } from '../../entities/Props';
import * as THREE from 'three';
import { sameSpace } from '../../world/Rooms';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, near, spot, turnTo, walkTo } from './kit';

/**
 * 내리기도 전에 타는 사람들. A wall of black long padding that comes in as soon as the doors move, eyes on
 * the phone, shoulder to shoulder, all of them in step. Nobody in it stands on their own feet: hit the first
 * one with a run-up and the rest go down like pins.
 */
export function rushLook(i: number): Partial<PersonLook> {
  const k = ((i % 5) + 5) % 5;
  return {
    outfit: 'padding', top: ['#1c1f28', '#20232d', '#191b24', '#22252f', '#1d2029'][k], bottom: '#1a1c24', hairStyle: (['short', 'bob', 'cap', 'ponytail', 'twoblock'] as const)[k], hair: '#1b191d',
    hat: k === 2 ? '#1a1c24' : undefined, shoes: '#f4f1ea', mask: true, height: [1.0, 0.96, 1.04, 0.98, 1.02][k], width: 1.16, eyes: 0.72, darkCircles: true,
    wear: (t) => {
      // a hood nobody has zipped up, and the wires everybody has
      t.put('chest', shape('rushHood', () => new THREE.TorusGeometry(0.17, 0.07, 10, 22, Math.PI * 1.4).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.7 - Math.PI / 2 + Math.PI)), '#2a2d38', 0, 1.1, -0.03, { s: [1.05, 1.1, 1] });
      for (const s of [1, -1]) t.put('head', shape('budStem', () => new THREE.CapsuleGeometry(0.013, 0.05, 3, 8)), '#fbfaf4', s * 0.262, 1.385 - 0.07, 0.04, { r: [0.15, 0, 0] });
      if (k === 1) t.onHead(shell('muffs', (az) => (Math.abs(Math.abs(az) - 90) < 16 ? 90 : 3), () => 0.06), '#f4f1ea');
    },
  };
}

/** Everybody who came in with them, the one nearest to the player first. */
const crowd = (n: Npc, game: GameApi): Npc[] =>
  game.npcs.filter((m) => m.who === 'rush' && m.f && m.f.awake && m.f.state !== 'ko' && (m.state === 'stand' || m.state === 'walk') && sameSpace(m.room, n.room)).sort((a, b) => near(game, a) - near(game, b) || a.data.no - b.data.no);

export const rush: VillainDef = {
  name: '내리기도 전에 타는 사람',
  page: '문이 열리면 내릴 사람보다 먼저 들어온다. 서로 밀고 있어서 제 발로 서 있는 사람이 없다. 달려가서 맨 앞을 차면 뒤까지 다 넘어간다',
  style: 'shove',
  busy: true,
  lines: ['좀 들어갈게요', '안쪽 비었는데요', '밀지 마세요'],
  arm: { hp: 1.8, ring: 1.0, speedK: 0.9 },
  party: rushLook,
  dress: (n) => {
    const phone = makeProp('phone');
    phone.scale.setScalar(1.8);
    phone.position.set(0, -0.02, 0.05);
    phone.rotation.x = -0.9;
    n.person.handR.add(phone);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      const push = f.mv?.id === 'push' && (f.state === 'wind' || f.state === 'strike');
      // reading all the while, the other hand on the back in front
      hand(p, 'R', k, -0.1, 1.02 + Math.sin(t * 2 + n.data.no) * 0.01, 0.36);
      if (push) hand(p, 'L', k, 0.16, 1.02, f.state === 'strike' ? 0.45 : 0.2);
      p.add('head', push ? 0.05 : 0.34, 0, 0);
      p.add('chest', push ? 0.24 * Math.max(u, s) : 0.1, 0, 0);
    };
  },
  brain: (n, game, dt, d) => {
    const all = crowd(n, game);
    const i = all.indexOf(n);
    const f = n.f!;
    const p = game.player.pos;
    if (i < 0) return false;
    // ranks of three behind the first one, all moving on together
    const front = all[0];
    const dx = p.x - front.pos.x;
    const dz = p.y - front.pos.y;
    const l = Math.hypot(dx, dz) || 1;
    const row = Math.floor((i + 1) / 3);
    const col = i === 0 ? 0 : ((i + 1) % 3) - 1;
    const v = 1.75 * f.speedK * game.fight.speedK;
    if (i === 0) {
      if (d < 1.45 && f.cool <= 0 && game.fight.go(n, 'push')) return true;
      if (l > 1.35) walkTo(n, p.x, p.y, v, dt);
      else n.person.walkAmount *= 0.85;
      return true;
    }
    const x = front.pos.x - (dx / l) * row * 0.62 - (dz / l) * col * 0.56;
    const z = front.pos.y - (dz / l) * row * 0.62 + (dx / l) * col * 0.56;
    if (Math.hypot(x - n.pos.x, z - n.pos.y) > 0.12) walkTo(n, x, z, v * 1.5, dt, false);
    else n.person.walkAmount += (0.5 - n.person.walkAmount) * dt * 4;
    turnTo(n, Math.atan2(p.x - n.pos.x, p.y - n.pos.y), dt);
    if (d < 1.4 && f.cool <= 0) game.fight.go(n, 'push');
    return true;
  },
  moves: (n, game) => [
    {
      id: 'push', wind: 0.5, strike: 0.5, recover: 0.65, cool: [0.9, 1.7], near: 0, far: 1.6, answer: 2.0, running: true,
      act: (_, q, dt) => {
        if (q < 0.7) game.fight.dashOn(n, 2.4, dt);
        if (game.fight.tryHit(n, 1.0, 7, 7)) game.fx.pop('쑥', game.headPos(null), 'hit', 0.9);
      },
    },
  ],
  onKo: (n, game) => {
    // the phone was the only thing they were holding on to
    const phone = n.person.handR.children[n.person.handR.children.length - 1];
    if (!phone) return;
    const at = spot(n, -0.1, 1.1, 0.3);
    phone.removeFromParent();
    const m = makeProp('phone');
    m.scale.setScalar(1.8);
    m.position.copy(at);
    game.scene.add(m);
    game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 3, 3.4, (game.rng() - 0.5) * 3], rest: 0.02, flat: [-Math.PI / 2, 0], stay: 6, onLand: () => game.audio.clack() });
  },
};
