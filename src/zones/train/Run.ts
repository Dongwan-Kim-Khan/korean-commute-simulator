import type { PropKind } from '../../entities/Props';
import type { TrainStar } from '../../game/stars';
import type { GameApi } from '../../game/zone';

/**
 * What grows on the endless train: the people from car to car (rise), the player from what the cart sells (PERKS) and
 * from every boss. Both sides are one number, 전투력, in the same measure, so that they can be held against each other.
 */
export interface Rise {
  /** So many times what they are on their own. */
  hp: number;
  dmg: number;
  speed: number;
  wind: number;
  /** So many of them may strike at once. */
  tokens: number;
  /** All of it in one number. */
  might: number;
  /** Tied round their heads, the further in front the darker the belt. */
  band?: string;
}
/**
 * Up to the sixteenth car a steady climb. From there on every car is that much worse than the last one, a little faster than
 * the cart can keep up with: whoever buys well gets a long way, and nobody rides for ever.
 */
const steep = (i: number): number => 1.07 ** Math.max(0, i - 15);
/** What a boss is made of in car i, against what they are in cast/. */
export const starRise = (i: number): { hp: number; dmgK: number } => ({ hp: Math.round(30 * (1 + i * 0.06) * steep(i) ** 0.3), dmgK: (0.5 + i * 0.036) * steep(i) });
export function rise(i: number, boss = false): Rise {
  // more in what they do than in what they take: nobody wants to kick the same man twenty times
  const hp = (1 + i * 0.055) * steep(i) ** 0.3;
  const dmg = (1 + i * 0.045) * steep(i);
  const speed = 1 + Math.min(0.45, i * 0.022);
  const wind = Math.max(0.72, 1 - i * 0.014);
  const tokens = Math.min(5, 1 + Math.floor((i + 1) / 3));
  const might = 620 * Math.sqrt(hp) * dmg * (speed / wind) * (0.85 + 0.15 * tokens) * (boss ? 1.25 : 1);
  return { hp, dmg, speed, wind, tokens, might: Math.round(might / 10) * 10, band: i >= 12 ? '#e8b93c' : i >= 8 ? '#17161c' : i >= 4 ? '#d5222a' : undefined };
}

export interface Perk {
  id: string;
  prop: PropKind;
  name: string;
  /** What it does, in three words at the most. */
  text: string;
  cost: number;
  /** As often as this (0 = as often as one likes). */
  most: number;
  /** This much stronger, all in all. */
  worth: number;
  take(game: GameApi, run: Run): void;
}
export const PERKS: Perk[] = [
  { id: 'iron', prop: 'gIron', name: '무쇠 깔창', text: '공격이 세짐', cost: 1500, most: 5, worth: 0.12, take: (g) => void (g.mods.power *= 1.15) },
  { id: 'gloves', prop: 'gGloves', name: '목장갑', text: '주먹이 세짐', cost: 1000, most: 4, worth: 0.07, take: (g) => void (g.mods.fist *= 1.35) },
  { id: 'scratch', prop: 'gScratch', name: '효자손', text: '더 멀리 닿음', cost: 1200, most: 3, worth: 0.05, take: (g) => void (g.mods.reach += 0.16) },
  { id: 'legs', prop: 'gTights', name: '압박 스타킹', text: '빨라짐', cost: 1200, most: 4, worth: 0.05, take: (g) => { g.mods.speed *= 1.07; g.body.jumpBoost *= 1.05; } },
  { id: 'bell', prop: 'gBell', name: '아령', text: '풀스윙이 세짐', cost: 1200, most: 3, worth: 0.07, take: (g) => void (g.mods.bag *= 1.35) },
  { id: 'back', prop: 'gPatch', name: '파스 한 박스', text: '덜 아픔', cost: 1500, most: 5, worth: 0.1, take: (g) => void (g.mods.hurt *= 0.87) },
  { id: 'vita', prop: 'gVita', name: '비타민 음료', text: '체력이 늘어남', cost: 1500, most: 5, worth: 0.1, take: (g) => { grow(g, 25); g.heal(25); } },
  { id: 'corn', prop: 'gCorn', name: '찐 옥수수', text: '체력 +60', cost: 700, most: 0, worth: 0, take: (g) => g.heal(60) },
  { id: 'candy', prop: 'gCandy', name: '홍삼 사탕', text: '눕히면 회복', cost: 1800, most: 3, worth: 0.08, take: (g) => void (g.mods.leech += 2.5) },
  { id: 'steps', prop: 'gStep', name: '만보기', text: '걸으면 회복', cost: 1000, most: 3, worth: 0.05, take: (g) => void (g.mods.steps += 1.5) },
  { id: 'under', prop: 'gUnder', name: '빨간 내복', text: '위험할 때 세짐', cost: 1400, most: 3, worth: 0.07, take: (g) => void (g.mods.last *= 1.3) },
  { id: 'lid', prop: 'gLid', name: '냄비 뚜껑', text: '한 대씩 막아 줌', cost: 2400, most: 3, worth: 0.12, take: (g) => void (g.mods.lid += 1) },
  { id: 'eyes', prop: 'gGlasses', name: '돋보기안경', text: '받아치기 쉬움', cost: 1300, most: 3, worth: 0.07, take: (g) => void (g.fight.counterWindow += 0.07) },
  { id: 'brolly', prop: 'gBrolly', name: '3단 자동우산', text: '받아치면 다 밀림', cost: 1900, most: 3, worth: 0.09, take: (g) => void (g.mods.wave += 1) },
  { id: 'magnet', prop: 'gMagnet', name: '자석', text: '던진 게 빗나감', cost: 1300, most: 3, worth: 0.06, take: (g) => void (g.mods.magnet = Math.min(1, g.mods.magnet === 0 ? 0.4 : g.mods.magnet + 0.3)) },
  { id: 'towel', prop: 'gTowel', name: '때수건', text: '막아도 뚫음', cost: 1800, most: 1, worth: 0.09, take: (g) => void (g.mods.rough = true) },
  { id: 'power', prop: 'gPower', name: '보조 배터리', text: '빡침이 빨리 참', cost: 1400, most: 3, worth: 0.07, take: (g) => void (g.mods.rage *= 1.35) },
  { id: 'cells', prop: 'gCells', name: '건전지 네 개', text: '칸마다 총 +1', cost: 1000, most: 3, worth: 0.06, take: (g, r) => { r.reloads += 1; g.reload(1); } },
  { id: 'whistle', prop: 'gWhistle', name: '호루라기', text: '들어가면 다 움찔', cost: 1500, most: 3, worth: 0.07, take: (_, r) => void (r.whistle += 1) },
  { id: 'slow', prop: 'gDisc', name: '추억의 발라드', text: '다들 느려짐', cost: 1900, most: 3, worth: 0.1, take: (_, r) => void (r.lazy *= 0.93) },
  { id: 'pig', prop: 'gPig', name: '돼지 저금통', text: '돈이 더 들어옴', cost: 1600, most: 3, worth: 0, take: (g) => void (g.mods.money *= 1.3) },
  { id: 'grip', prop: 'gSpikes', name: '아이젠', text: '안 미끄러짐', cost: 700, most: 1, worth: 0.03, take: (_, r) => void (r.grippy = true) },
  { id: 'charm', prop: 'gCharm', name: '부적', text: '한 번 더 일어남', cost: 4000, most: 2, worth: 0.12, take: (g) => void (g.mods.revive += 1) },
];
/** Friday's cart hands one out for nothing: only what is worth something for the three cars that are left. */
const GIFTS = ['iron', 'gloves', 'legs', 'back', 'corn', 'candy', 'eyes', 'brolly', 'cells', 'slow', 'grip'];

/** More health, all of the new part full. */
function grow(g: GameApi, by: number): void {
  const had = g.health;
  g.mods.maxHp += by;
  // (the bar is kept as a share of the whole)
  g.heal(had - g.health);
}

/** The player of this one run, and what they have on them. */
export class Run {
  grippy = false;
  reloads = 0;
  lazy = 1;
  whistle = 0;
  /** Carts there have been before this one: everything gets dearer. */
  stops = 0;
  readonly had = new Map<Perk, number>();
  readonly trophies: TrainStar[] = [];
  /** What they set out with, and how much of that it has become. */
  readonly start: number;
  private grown = 1;

  constructor(game: GameApi) {
    const m = game.mods;
    const base = m.power ** 0.6 * (m.maxHp / 100 / m.hurt) ** 0.4 * m.speed ** 0.4 * m.jump ** 0.15;
    this.start = Math.round((1000 * base * (1 + m.regen * 0.03 + m.leech * 0.02 + m.revive * 0.1 + (m.ammo - 3) * 0.04)) / 10) * 10;
  }

  get might(): number {
    return Math.round((this.start * this.grown) / 10) * 10;
  }
  /** How much more it would be with this. */
  more(p: Perk): number {
    return Math.round((this.start * this.grown * p.worth) / 10) * 10;
  }

  level(p: Perk): number {
    return this.had.get(p) ?? 0;
  }
  price(p: Perk): number {
    return Math.round((p.cost * (1 + 0.35 * this.stops) * (1 + (p.most === 0 ? 0.1 : 0.45) * this.level(p))) / 100) * 100;
  }
  take(game: GameApi, p: Perk): void {
    p.take(game, this);
    this.had.set(p, this.level(p) + 1);
    this.grown *= 1 + p.worth;
  }
  /** Something of the boss's comes along. */
  won(game: GameApi, star: TrainStar): void {
    this.trophies.push(star);
    game.mods.power *= 1.06;
    grow(game, 5);
    game.heal(25);
    this.grown *= 1.07;
  }

  /** What may stand on the cart: nothing one has all of, nothing in `not`. `gift` = it is Friday's. */
  draw(game: GameApi, not: readonly (Perk | null)[], gift = false): Perk | null {
    const open = PERKS.filter((p) => !not.includes(p) && (gift ? GIFTS.includes(p.id) : p.most === 0 || this.level(p) < p.most));
    // something to eat for whoever needs it, and nothing for whoever does not
    const hurt = game.health < game.mods.maxHp * 0.65;
    const pool = open.filter((p) => p.id !== 'corn' || hurt || gift);
    const corn = pool.find((p) => p.id === 'corn');
    if (corn && !gift && game.rng() < 0.45) return corn;
    return pool.length > 0 ? pool[Math.floor(game.rng() * pool.length)] : null;
  }
}
