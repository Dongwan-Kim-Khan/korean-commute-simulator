import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type PersonLook } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { sameSpace } from '../../world/Rooms';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, loud, near, pan, sign, spot, turnTo } from './kit';

/**
 * 도를 아십니까. Always two, always calm, never in a hurry: they glide. One of them takes the arm and the other
 * goes on talking, and what they say comes at the player word by word. The words can be kicked back.
 */
declare module '../../entities/Props' {
  interface PropNames {
    tote: 1;
    leaflet: 1;
  }
}
defineProp('tote', (k, at) => {
  k.add(softBox(0.34, 0.36, 0.1, 0.35, 16), '#efe3c8', at(0, -0.24, 0));
  k.add(new THREE.TorusGeometry(0.1, 0.012, 6, 18, Math.PI), '#d9c79f', at(0, -0.07, 0.03, 0.9, 1.5, 1));
  k.add(new THREE.TorusGeometry(0.1, 0.012, 6, 18, Math.PI), '#d9c79f', at(0, -0.07, -0.03, 0.9, 1.5, 1));
  // something is written on it, by hand
  k.add(new THREE.CylinderGeometry(0.095, 0.095, 0.006, 24), '#b5523a', at(0, -0.25, 0.05, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.062, 0.062, 0.008, 20), '#efe3c8', at(0, -0.25, 0.051, 1, 1, 1, Math.PI / 2, 0, 0));
});
defineProp('leaflet', (k, at) => {
  k.add(new THREE.BoxGeometry(0.2, 0.28, 0.012), '#fff6df', at(0, 0.06, 0));
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 18), '#e0a23a', at(0, 0.1, 0.008, 1, 1, 1, Math.PI / 2, 0, 0));
  for (const y of [0, -0.03, -0.06]) k.add(new THREE.BoxGeometry(0.14, 0.011, 0.004), '#a58a63', at(0, y + 0.01, 0.008));
});

const WORDS = ['인상이 참 좋으세요', '화가 많으시네요', '조상님이 도우세요', '큰일 하실 분인데', '요즘 일이 잘 안 풀리죠', '기운이 맑으세요', '공부하는 학생인데요', '잠깐이면 돼요'];
const GRAB = ['잠깐만 얘기 좀 하실래요', '바쁘세요?', '좋은 말씀 드리려고요'];

export function daoLook(i: number): Partial<PersonLook> {
  const one = i % 2 === 0;
  return {
    outfit: 'coat', top: one ? '#d8c39c' : '#c9b8a4', bottom: '#8d7b66', hairStyle: one ? 'bob' : 'short', hair: '#2c2320', shoes: '#7b5b3f', height: one ? 0.98 : 1.02, width: 1.0, smile: true, eyes: 0, skin: '#f0c9a4',
    wear: (t) => {
      // a cardigan collar buttoned right up, and cheeks like in a brochure
      t.put('chest', shape('daoCollar', () => new THREE.CylinderGeometry(0.1, 0.13, 0.1, 18)), '#fbf4e4', 0, 1.115, 0.012);
      const cheek = shape('daoCheek', () => new THREE.SphereGeometry(0.04, 12, 8));
      for (const s of [1, -1]) t.put('head', cheek, '#f2a08c', s * 0.165, 1.385 - 0.09, 0.195, { s: [1, 0.72, 0.4], glow: 0.2 });
    },
  };
}

const WIDE = (text: string): number => 0.24 + text.length * 0.115;
/** A speech bubble with a tail, for real. */
let tail: THREE.BufferGeometry | null = null;
function word(text: string): THREE.Group {
  const g = new THREE.Group();
  const w = WIDE(text);
  g.add(sign(text, w, 0.34, { bg: '#fffdf5', ink: '#3a2b20', edge: '#3a2b20', both: true }));
  tail ??= new THREE.ConeGeometry(0.07, 0.16, 3).rotateX(Math.PI);
  const t = new THREE.Mesh(tail, (sign('.', 0.05, 0.05, { bg: '#fffdf5', ink: '#fffdf5' }).material as THREE.Material));
  t.position.set(0, -0.23, 0);
  g.add(t);
  return g;
}

/** The other one of the pair. */
function partner(n: Npc, game: GameApi): Npc | null {
  let best: Npc | null = null;
  let d = 9;
  for (const m of game.npcs) {
    if (m === n || m.who !== 'dao' || !m.f || m.f.state === 'ko' || m.state === 'gone' || !sameSpace(m.room, n.room)) continue;
    const e = m.pos.distanceTo(n.pos);
    if (e < d) {
      d = e;
      best = m;
    }
  }
  return best;
}

export const dao: VillainDef = {
  name: '도를 아십니까',
  page: '늘 둘이다. 한 명이 팔을 잡으면 다른 한 명이 말을 시작한다. 팔은 연타로 뿌리치고, 날아오는 말은 차서 돌려준다',
  style: 'hug',
  busy: true,
  lines: ['인상이 참 좋으세요', '혹시 이 근처 사세요', '잠깐만요 선생님'],
  arm: { hp: 4, ring: 2.3, speedK: 0.62 },
  party: daoLook,
  dress: (n) => {
    const bag = makeProp('tote');
    bag.position.set(0.02, 0.02, 0.02);
    bag.scale.setScalar(1.15);
    n.person.handL.add(bag);
    const paper = makeProp('leaflet');
    paper.scale.setScalar(1.25);
    paper.rotation.x = -0.15;
    paper.position.set(0, -0.02, 0.05);
    n.person.handR.add(paper);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      // they do not walk, they come nearer
      p.to('thL', 0.75, 0.02, 0, 0.02);
      p.to('thR', 0.75, 0.02, 0, -0.02);
      p.to('shL', 0.75, 0, 0, 0);
      p.to('shR', 0.75, 0, 0, 0);
      if (f.state === 'hold') {
        hand(p, 'R', 1, -0.06, 0.98, 0.44);
        hand(p, 'L', 1, 0.12, 0.92, 0.42);
        p.add('head', 0.1, 0, 0.22);
        return;
      }
      if (id === 'arm' && (f.state === 'wind' || f.state === 'strike')) {
        const out = f.state === 'strike' ? 1 : u * 0.6;
        hand(p, 'R', k, -0.16, 1.0, 0.2 + 0.25 * out);
        hand(p, 'L', k, 0.2, 0.9, 0.2 + 0.2 * out);
        p.add('head', 0.08, 0, 0.2);
        return;
      }
      if (id === 'talk' && (f.state === 'wind' || f.state === 'strike')) {
        hand(p, 'R', k, -0.24, 1.12 + Math.sin(t * 7) * 0.03, 0.36);
        hand(p, 'L', k, 0.16, 0.86, 0.3);
        n.person.mouthOpen = 0.25 + 0.45 * Math.abs(Math.sin(t * 11));
        p.add('head', 0.06, 0, Math.sin(t * 2.4) * 0.12);
        void s;
        return;
      }
      n.person.mouthOpen = 0;
      // hands folded, a small bow now and then
      const bow = Math.max(0, Math.sin(t * 1.1 + n.data.no * 1.7)) ** 6;
      hand(p, 'L', k, 0.06, 0.8, 0.27);
      hand(p, 'R', k, -0.06, 0.84, 0.3);
      p.add('chest', 0.32 * bow, 0, 0);
      p.add('head', 0.2 * bow, 0, Math.sin(t * 0.9 + n.data.no) * 0.1);
    };
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f || f.state === 'ko' || (n.state !== 'stand' && n.state !== 'walk')) return;
    n.person.browAngry = 0;
    // a light of their own round the head
    n.data.glow = (n.data.glow ?? 0) - dt;
    if (n.data.glow <= 0 && near(game, n) < 12) {
      n.data.glow = 0.9;
      const at = spot(n, (game.rng() - 0.5) * 0.7, 1.35 + game.rng() * 0.45, -0.1);
      game.fight.motes.icon('spark', at.x, at.y, at.z, { vy: 0.12, life: 1.2, size: 0.13, color: '#ffe9a8' });
    }
    if (f.awake) {
      // the other one keeps on at whoever is being held
      if (game.fight.holder && game.fight.holder !== n && game.fight.holder.who === 'dao' && near(game, n) < 4) {
        n.data.talk = (n.data.talk ?? 0) - dt;
        if (n.data.talk <= 0) {
          n.data.talk = 0.85;
          game.say(n, WORDS[Math.floor(game.rng() * WORDS.length)], 1.1);
        }
      }
      return;
    }
    n.data.mutter = (n.data.mutter ?? game.rng() * 2) - dt;
    if (n.data.mutter > 0 || near(game, n) > 11) return;
    n.data.mutter = 3 + game.rng() * 2;
    game.say(n, ['인상이 참 좋으세요', '잠깐만요', '혹시 학생이세요', '복이 많은 얼굴이에요'][Math.floor(game.rng() * 4)], 1.7);
  },
  brain: (n, game, dt, d) => {
    // side by side, at a pace that is worse than running
    const f = n.f!;
    const p = game.player.pos;
    const m = partner(n, game);
    const a = Math.atan2(n.pos.x - p.x, n.pos.y - p.y);
    if (f.cool <= 0 && !game.body.safe) {
      const hold = game.fight.holder !== null;
      const id = !hold && d < 2.4 && game.rng() < 0.6 ? 'arm' : d > 1.4 && d < 8 ? 'talk' : !hold && d < 2.4 ? 'arm' : null;
      if (id && game.fight.go(n, id)) return true;
    }
    // the second one stands to the side of the first, seen from the player
    const second = m && m.data.no < n.data.no;
    const base = second && m ? Math.atan2(m.pos.x - p.x, m.pos.y - p.y) : a;
    const at = second ? base + 0.42 : base;
    const r = 2.0;
    const x = p.x + Math.sin(at) * r;
    const z = p.y + Math.cos(at) * r;
    const dx = x - n.pos.x;
    const dz = z - n.pos.y;
    const l = Math.hypot(dx, dz);
    if (l > 0.08) {
      const v = Math.min(l * 3, 1.75 * f.speedK * 1.6);
      n.pos.x += (dx / l) * v * dt;
      n.pos.y += (dz / l) * v * dt;
    }
    n.person.walkAmount = 0;
    turnTo(n, Math.atan2(p.x - n.pos.x, p.y - n.pos.y), dt);
    return true;
  },
  moves: (n, game) => [
    {
      id: 'arm', wind: 0.6, strike: 0.42, recover: 0.9, cool: [2, 3.2], near: 0, far: 2.4, answer: 2.1,
      start: () => game.say(n, GRAB[Math.floor(game.rng() * GRAB.length)], 1.2, 'loud'),
      act: (_, __, dt) => {
        if (game.fight.dist(n) > 0.8) game.fight.dashOn(n, 3, dt);
        if (game.fight.tryHold(n, 1.05, '선생님 잠깐만요')) return true;
        return undefined;
      },
    },
    {
      id: 'talk', ask: 'back', wind: 0.62, strike: 1.5, recover: 0.7, cool: [2, 3.2], near: 1.2, far: 8,
      start: () => {
        n.data.said = Math.floor(game.rng() * WORDS.length);
        game.hint('dao', '{hit} 되받아치기', { dur: 3 });
      },
      act: (_, q) => {
        const f = n.f!;
        const k = Math.floor(q * 3);
        if (k < f.shots - 1 || f.shots > 3) return;
        f.shots += 1;
        f.landed = false;
        n.data.said = (n.data.said + 1) % WORDS.length;
        game.fight.aimAt(n, 1, 8);
        const m = word(WORDS[n.data.said]);
        const away = (f.shots - 3) * 0.16;
        game.fight.fire(n, {
          mesh: m, scale: 0.9, dmg: 5, speed: 4.6, fall: 0.6, spread: away, r: 0.46, life: 3, spin: [0, 0, 0], from: spot(n, -0.05, 1.3, 0.35),
          fly: (s) => {
            // readable all the way
            s.mesh.quaternion.copy(game.camera.quaternion);
            s.mesh.position.y += Math.sin(s.life * 7) * 0.05;
          },
          onBack: (who) => {
            if (who.who !== 'dao' || !who.f || who.f.hp <= 2) return false;
            who.f.hp -= 2;
            game.fight.stun(who, 1.8, false);
            game.say(who, ['아 네 바쁘시구나', '저희도 그런 거 아니에요', '말이 좀 통하시네요'][Math.floor(game.rng() * 3)], 1.5, 'loud');
            game.fx.pop('관심 없어요', game.headPos(who), 'strike', 1);
            return true;
          },
        });
        game.audio.synth('calm', (s) => {
          const v = loud(game, n, 12);
          s.tone([392, 440, 523][k % 3], 0.4, 'sine', 0.12 * v);
          s.tone([784, 880, 1046][k % 3], 0.5, 'sine', 0.05 * v, undefined, 0.02);
        }, pan(game, n));
      },
    },
  ],
  onKo: (n, game) => {
    n.person.mouthOpen = 0;
    const m = partner(n, game);
    if (m) game.later(800, () => {
      if (m.f && m.f.state !== 'ko') game.say(m, '저 혼자라도 말씀드릴게요', 1.8);
    });
    else game.say(n, '다음에 꼭 얘기해요', 1.6, 'loud');
  },
};
