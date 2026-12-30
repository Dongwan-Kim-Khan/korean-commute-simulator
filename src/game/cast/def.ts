import type { Npc } from '../../entities/Npc';
import type { PersonLook } from '../../entities/Person';
import type { PropKind } from '../../entities/Props';
import type { ArmOpts, Blow, BlowResult, FightStyle, Move } from '../Fight';
import type { GameApi } from '../zone';

/** Somebody everybody in Korea has met: their own outfit, their own thing in the hand, their own words, their own attack. */
export interface VillainDef {
  /** On the tag over their head and in the book. */
  name: string;
  /** The page in the book: what they do, and what works against it. */
  page: string;
  /** Ring distance, speed and hp to start from; also what they do if they have no moves of their own. */
  style: FightStyle;
  look?: Partial<PersonLook>;
  /** They come in a group: how the i-th of them differs. */
  party?(i: number): Partial<PersonLook>;
  /** What they throw when they throw something. */
  prop?: PropKind;
  lines: string[];
  arm?: ArmOpts;
  /** Things worn or carried that no other person has: hang them on n.person.handR / handL / head / chest. */
  dress?(n: Npc, game: GameApi): void;
  /** Moves of their own, made per person. */
  moves?(n: Npc, game: GameApi): Move[];
  /** Their own business, every frame, also before they have noticed anybody and while they sit. */
  tick?(n: Npc, game: GameApi, dt: number): void;
  /** Busy with something while they wait for their turn: not asleep in their seat. */
  busy?: boolean;
  /** First say in what a blow does to them. Null = the usual. */
  react?(b: Blow, n: Npc, game: GameApi): BlowResult | null;
  /** Their own way of getting about between moves (see Fighter.brain). */
  brain?(n: Npc, game: GameApi, dt: number, d: number): boolean;
  /** The last blow: what they lose. */
  onKo?(n: Npc, game: GameApi): void;
}

/** Keeps the names of a group while checking every definition in it. */
export const cast = <T extends Record<string, VillainDef>>(group: T): T => group;
