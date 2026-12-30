import type { BlowKind } from './Fight';
import type { LegKind } from './ViewModel';

/** One blow of the player's: seconds from the press to the contact, then until the next one; how long it is seen. */
export interface Attack {
  leg: LegKind;
  kind: BlowKind;
  wind: number;
  cool: number;
  dur: number;
  dmg: number;
  /** Everybody within this reach (m) and this far to either side (cos of the half-angle); left out = the one aimed at. */
  area?: readonly [number, number];
  /** m/s the body goes while it does it: forward (+), to the right (+). */
  go?: readonly [number, number];
}

/**
 * One button. What comes out depends on how often it was pressed, where the player is going and what stands there:
 * in place a row of five, sideways a hook, backwards a kick to the rear while stepping away, held down the bag.
 */
export const ATTACKS = {
  front: { leg: 'front', kind: 'front', wind: 0.07, cool: 0.17, dur: 0.34, dmg: 1.1 },
  jab: { leg: 'jab', kind: 'punch', wind: 0.05, cool: 0.12, dur: 0.26, dmg: 0.7 },
  cross: { leg: 'cross', kind: 'punch', wind: 0.06, cool: 0.15, dur: 0.3, dmg: 0.9 },
  knee: { leg: 'knee', kind: 'knee', wind: 0.07, cool: 0.2, dur: 0.38, dmg: 1.3 },
  head: { leg: 'head', kind: 'head', wind: 0.1, cool: 0.22, dur: 0.38, dmg: 1.3 },
  push: { leg: 'push', kind: 'push', wind: 0.1, cool: 0.3, dur: 0.48, dmg: 1.4 },
  spin: { leg: 'spin', kind: 'spin', wind: 0.11, cool: 0.36, dur: 0.42, dmg: 1.6, area: [1.75, -0.3] },
  mule: { leg: 'mule', kind: 'mule', wind: 0.1, cool: 0.32, dur: 0.46, dmg: 1.6, go: [-5.4, 0] },
  hookL: { leg: 'hookL', kind: 'hook', wind: 0.08, cool: 0.2, dur: 0.34, dmg: 1.2, area: [1.75, 0.05], go: [0.6, -3.4] },
  hookR: { leg: 'hookR', kind: 'hook', wind: 0.08, cool: 0.2, dur: 0.34, dmg: 1.2, area: [1.75, 0.05], go: [0.6, 3.4] },
  /** Both feet, from a strap. */
  both: { leg: 'both', kind: 'both', wind: 0.1, cool: 0.32, dur: 0.46, dmg: 3, area: [2.0, 0.45] },
  /** Held down first: twice as much with the whole of it. */
  bag: { leg: 'bag', kind: 'bag', wind: 0.1, cool: 0.42, dur: 0.46, dmg: 1.8, area: [2.2, 0] },
} as const satisfies Record<string, Attack>;

/** Pressed again and again. The fourth depends on how near they are, the fifth clears the space. */
export const ROW = 5;

/** What can be learnt, for the list on the pause card and the time card (public/moves has a film of each). {tokens} as in Game.showHint. */
export type Trick = 'row' | 'push' | 'hook' | 'mule' | 'bag' | 'fly' | 'axe' | 'slide' | 'both' | 'stomp' | 'counter' | 'return' | 'dash';
export const TRICKS: Record<Trick, { name: string; how: string }> = {
  row: { name: '연속 공격', how: '{mash}' },
  counter: { name: '받아치기', how: '노란 ! {hit}' },
  bag: { name: '가방 풀스윙', how: '{hold} 놓기' },
  hook: { name: '옆 훅', how: '{left} {right} + {hit}' },
  mule: { name: '뒤차기', how: '{back} + {hit}' },
  push: { name: '밀어차기', how: '{fwd} + {hit} 네 번' },
  fly: { name: '날아차기', how: '{jump} 멀리 {hit}' },
  axe: { name: '내려찍기', how: '{jump} 코앞 {hit}' },
  slide: { name: '슬라이딩', how: '{run} {fwd} {hit}' },
  stomp: { name: '머리 밟기', how: '사람 앞에서 {jump} {jump}' },
  both: { name: '양발차기', how: '손잡이 {hang} {hit}' },
  return: { name: '되차기', how: '날아올 때 {hit}' },
  dash: { name: '옆걸음', how: '{side}' },
};
/** 원, the first time one of them works. */
export const FIND = 500;
export const TRICK_ORDER = Object.keys(TRICKS) as Trick[];
