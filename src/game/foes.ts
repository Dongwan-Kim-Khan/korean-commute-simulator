import type { Npc, VillainKind } from '../entities/Npc';
import type { PersonLook } from '../entities/Person';
import { makeProp, type PropKind } from '../entities/Props';
import type { Room } from '../world/Rooms';
import type { ArmOpts, FightStyle } from './Fight';
import type { GameApi, Zone } from './zone';

/** Who fights how: the page in the villain book, what they wear and hold, what they say when they see the player. */
const KIND: Record<FightStyle, VillainKind> = {
  shove: 'shover', swing: 'swinger', charge: 'shoulder', poke: 'umbrella', throw: 'thrower', hug: 'clinger', noise: 'singer', boss: 'boss',
};
const LINES: Record<FightStyle, string[]> = {
  shove: ['비켜요', '좀 지나갑시다', '왜 거기 서 있어요'],
  swing: ['뒤에 누구 있어요?', '가방이 좀 큰데', '돌아설게요'],
  charge: ['급해요 급해', '지나갈게요', '앞에 비켜요'],
  poke: ['우산이 좀 길어서요', '앞으로 좀 가세요', '빨리빨리'],
  throw: ['이것 좀 버려 줘요', '받아요', '여기요'],
  hug: ['어디 가세요', '같이 가요', '잠깐만 얘기 좀 해요'],
  noise: ['한 곡만 더', '박수 주세요', '마이크 어디 갔어'],
  boss: ['어디 가나', '잠깐 나 좀 보지'],
};
const pick = <T,>(rng: () => number, a: readonly T[]): T => a[Math.floor(rng() * a.length)];

export interface FoeOpts extends ArmOpts {
  look?: Partial<PersonLook>;
  yaw?: number;
  /** Nothing in the hand: whoever asked for them dresses them. */
  bare?: boolean;
}

/** Somebody who means trouble: never somebody's grandparent. */
export function foeLook(game: GameApi): PersonLook {
  const rng = (): number => game.rng();
  const look: PersonLook = { ...game.randomLook('stand'), phone: false };
  look.hair = pick(rng, ['#1e1b1c', '#2c2320', '#4a3020', '#6b4526', '#8a5a2c', '#23304a', '#7a2f3a'] as const);
  if (look.hairStyle === 'bald' || look.hairStyle === 'perm' || look.hairStyle === 'bun') look.hairStyle = pick(rng, ['short', 'twoblock', 'bob', 'ponytail', 'cap'] as const);
  return look;
}

export function spawnFoe(game: GameApi, zone: Zone, style: FightStyle, room: Room, x: number, z: number, opts: FoeOpts = {}): Npc {
  const { look: extra, yaw, bare, ...arm } = opts;
  const rng = (): number => game.rng();
  const kind = KIND[style];
  const look = foeLook(game);
  if (arm.armor) {
    look.outfit = 'padding';
    look.width = 1.16;
    look.top = pick(rng, ['#22262e', '#e9e4d6', '#2c3f6b', '#5a2430']);
  } else if (look.outfit === 'padding') look.outfit = pick(rng, ['coat', 'hoodie', 'casual'] as const);
  if (style === 'swing' && !bare) look.backpack = pick(rng, ['#2b2f36', '#3f5f4a', '#6a3a3a', '#26446a']);
  else look.backpack = undefined;
  if (style === 'noise' && !bare) look.headband = '#c4373a';
  Object.assign(look, extra);
  const n = game.spawnNpc(kind, look, x, z, yaw ?? -Math.PI / 2, room, zone);
  const prop: PropKind = arm.prop ?? pick(rng, ['cup', 'drink', 'paper', 'slipper'] as const);
  game.fight.arm(n, style, { lines: LINES[style], ...arm, prop });
  if (bare) return n;
  const hold = (p: PropKind, rx: number, y: number, s = 1): void => {
    const m = makeProp(p);
    m.rotation.x = rx;
    m.position.set(0, y, 0.03);
    m.scale.setScalar(s);
    n.person.handR.add(m);
  };
  if (style === 'poke') hold('umbrella', -Math.PI / 2, -0.03, 1.05);
  else if (style === 'throw') hold(prop, 0, -0.05, 1.2);
  else if (style === 'noise') {
    hold('mic', 0.3, -0.03, 1.2);
    n.person.phoneUp = true;
  }
  return n;
}
