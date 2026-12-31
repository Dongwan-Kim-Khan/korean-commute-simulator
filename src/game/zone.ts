import type * as THREE from 'three';
import type { Npc, VillainKind } from '../entities/Npc';
import type { Person, PersonLook } from '../entities/Person';
import type { Audio, AudioScene, MusicTrack } from '../systems/Audio';
import type { MoodName, ToyMood } from '../entities/Toy';
import type { LegKind, Worn } from './ViewModel';
import type { Body } from './Body';
import type { Trick } from './Attacks';
import type { DayId, Mods, RunStats, StatKey, UpgradeId } from './Campaign';
import type { PropKind } from '../entities/Props';
import type { Cine } from './Cine';
import type { Ask, Blow, Fight } from './Fight';
import type { Feel } from '../systems/Feel';
import type { Fx } from '../systems/Fx';
import type { Room, Seat } from '../world/Rooms';

/**
 * A day is a Zone (monday, office, alley, hill, train): it owns its geometry, its people and its villain behaviour; the
 * Game owns the player, the verbs (공격 · 던지기 · 부장님 총), flight physics, gauges, camera and HUD, and hands
 * the zones a GameApi. Zones never import Game. World y = up.
 */

export type ZoneId = 'monday' | 'office' | 'alley' | 'hill' | 'train' | 'store';
/** Something the player is looking at and can reach: 공격 presses it, or takes it. */
export interface Button {
  at: THREE.Vector3;
  /** {hit} and the like become keys. */
  word: string;
  /** A thing for sale: what hangs over it. */
  ware?: Ware;
}
export interface Ware {
  name: string;
  does: string;
  /** '' = it costs nothing. */
  price: string;
  poor?: boolean;
  /** How many of it one has, out of how many (no dots when there is only one). */
  had?: number;
  of?: number;
  /** What it adds to the number that says how strong one is. */
  more?: string;
}
export type BubbleKind = 'say' | 'driver' | 'loud' | 'think';

export interface PlayerView {
  readonly pos: THREE.Vector2; // (x, z)
  readonly vel: THREE.Vector2; // writable: bumps, ice
  readonly yaw: number;
  readonly room: Room;
  readonly person: Person;
  readonly seat: Seat | null;
  /** Knocked over (or only just back on their feet): nothing knocks them over again meanwhile. */
  readonly down: boolean;
}

export interface Environment {
  fog: string;
  fogNear: number;
  fogFar: number;
}

/** What the player asks of whatever carries them. */
export interface Drive {
  /** To the right (+) and forward (+), -1..1. */
  x: number;
  y: number;
  jump: boolean;
  held: boolean;
}
/** A round shadow on the ground at (x, y, z), radius r; `up` = how high the thing is above it. */
export type ShadowPut = (x: number, y: number, z: number, r: number, up?: number, a?: number, stretch?: number, yaw?: number) => void;

export interface SpawnOpts {
  /** Parent object (defaults to the scene). Vehicles parent their passengers so they ride along. */
  parent?: THREE.Object3D;
}

export interface GameApi {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly fx: Fx;
  readonly audio: Audio;
  readonly feel: Feel;
  readonly npcs: readonly Npc[];
  readonly player: PlayerView;
  readonly phase: 'title' | 'play' | 'won' | 'lost';
  /** Seconds of play this run (gameplay time). */
  readonly playTime: number;
  /** Gameplay clock (scaled by hitstop / slowmo). */
  readonly time: number;
  rng(): number;

  spawnNpc(kind: VillainKind, look: PersonLook, x: number, z: number, yaw: number, room: Room, owner: Zone, opts?: SpawnOpts): Npc;
  removeNpc(n: Npc): void;
  /** A kicked passenger who will not walk back: their reserved seat is free again. */
  releaseHome(n: Npc): void;
  /** Keep a just-spawned person out of the run (not in npcs, not drawn) until releaseNpc. */
  holdNpc(n: Npc): void;
  releaseNpc(n: Npc): void;
  seatNpc(n: Npc, seat: Seat): void;
  /** Out of the seat, on their feet in front of it. */
  getUp(n: Npc): void;
  randomLook(kind: VillainKind | 'stand' | 'seat'): PersonLook;
  headPos(n: Npc | null): THREE.Vector3;
  /** Turn an NPC's eyes (only the eyes) toward a floor point. */
  lookAt(n: Npc, p: THREE.Vector2, gain: number): void;
  say(n: Npc | null, text: string, dur?: number, kind?: BubbleKind): { end(): void };
  /** Bubble anchored to any moving point (driver, speaker box, PA). */
  sayAt(follow: () => THREE.Vector3, text: string, dur?: number, kind?: BubbleKind): { end(): void };
  /** A delayed call that is dropped if the run ended or restarted meanwhile. */
  later(ms: number, fn: () => void): void;
  addRage(v: number): void;
  hitstop(seconds: number): void;
  slowmo(seconds: number): void;
  /** Count a villain as taught once: score, rage relief, receipt. */
  credit(n: Npc): void;
  /** Move the player to a place (zone hand-over without a cut, tests). */
  placePlayer(room: Room, x: number, z: number, yaw: number): void;
  /** Sweep the player off their feet along (vx, vz) m/s. False if they are down already. */
  knockDown(vx: number, vz: number): boolean;
  /** Somebody was hit by a moving car: up and away, a star like anyone thrown through a window. */
  launch(n: Npc, vx: number, vz: number): void;
  setEnvironment(env: Partial<Environment>): void;
  /** End the run. Lines go on the receipt under the totals. */
  finish(result: 'won' | 'lost', title: string, lines: string[]): void;
  /** Clock jump on the HUD (e.g. dozing on the bus) in minutes. */
  addMinutes(min: number): void;

  // ---- fights, moves and words
  readonly day: DayId;
  /** Overtime: the same day, harder. */
  readonly late: boolean;
  /** Played with the fingers: whoever aims, aims roughly. */
  readonly touch: boolean;
  readonly stats: RunStats;
  readonly fight: Fight;
  /** The moments in which the camera is not the player's eyes. */
  readonly cine: Cine;
  readonly body: Body;
  readonly camYaw: number;
  readonly camPitch: number;
  /** Health points left. */
  readonly health: number;
  stat(key: StatKey, by?: number): void;
  /** Money that comes in during the run, and from where. */
  tip(won: number, at?: THREE.Vector3): void;
  /** What has come in so far and is not spent: it is paid out on the receipt. */
  readonly purse: { left(): number; pay(won: number): boolean };
  /** How often the player has got the better of this one, ever. */
  known(who: string): number;
  /** The player takes a blow along (dx, dz). False = it did not touch them. */
  hurt(dmg: number, dx: number, dz: number, push: number, from?: Npc | null): boolean;
  /** Something of the player's hits somebody. */
  strike(n: Npc, b: Blow, power?: number): void;
  heal(points: number): void;
  /** Big words in the middle for a moment. */
  banner(title: string, sub?: string): void;
  /** A one-line lesson: once per save unless `again`. {jump} {hit} {run} {gun} {side} become keys or buttons. */
  hint(key: string, text: string, opts?: { dur?: number; again?: boolean }): void;
  /** The boss's health at the top (null = no boss). */
  boss(name: string, left: number | null): void;
  /** Somebody writes to the player during the run. */
  message(from: string, text: string): void;
  /** From here on a fall does not send the player back to the start. */
  checkpoint(id: string): void;
  /** May the camera leave the player's eyes now? The last time has to be `gap` seconds ago (-1 = any time). */
  mayCut(gap: number): boolean;
  /** ... and for people without a name? Only now and then: one clock for all there is of it. */
  mayShow(): boolean;
  /** That was it for a while. */
  shown(): void;
  /** That was the last one here: seen from outside, if it has been a while. */
  lastDown(n: Npc): void;
  /** Turn the view. */
  aim(yaw: number, pitch?: number): void;
  /** Lean the head to a side (rad, + = left ear down) while something carries the player. */
  tilt(roll: number): void;
  /** A leg goes out, for the eyes only. */
  swing(leg: LegKind, dur?: number): void;
  /** Some of the special back. */
  reload(n?: number): void;
  /** What the player is like in this run; may be changed on the way. */
  readonly mods: Mods;
  /** The lid: 1 = up, 0 = has just taken one. */
  readonly lid: number;
  /** The wallet, for the store. */
  readonly shop: {
    money(): number;
    level(id: UpgradeId): number;
    /** Takes the money and gives what was paid (0 = no). */
    buy(id: UpgradeId): number;
    /** All of it paid. */
    done(): void;
  };
  /** Bought and put on: seen on the player's own hands and feet (null = nothing of the kind). */
  wear(what: Worn | null): void;
  /** The left hand carries a basket with these in it (null = no basket). */
  carry(things: readonly PropKind[] | null): void;
  /** Has this one worked before? */
  knows(id: Trick): boolean;
  /** Out of the store or the practice car, back to the week. */
  leave(): void;
  /** Eyelids, 0 open .. 1 shut. */
  doze(lid: number): void;
  /** No getting up from the seat. */
  pinSeat(on: boolean): void;
  /** From now on sitting down is what counts: the seat just left is as good as any, and whoever sits already has done it (true). */
  nowSit(): boolean;
}

/** Where somebody who is lost has to go. */
export interface Way {
  /** The arrow stands here: over the place, or over the next corner on the way to it. */
  at: THREE.Vector3;
  /** Near enough (m). */
  near: number;
  /** Which place this is about: another number = all over again. */
  id: number;
  /** How far there still is to walk (m), where that is not the straight line to `at`; -1 = it is. */
  left: number;
  /** Once it shows it goes away after this many metres. */
  keep: number;
  /** There is something to press, this high up (m): it has to be looked at. */
  look?: number;
}

/** Name of the group on the stage that holds a whole world: the ones not played today are left alone (Game.away). */
export const WORLD = 'world';

export interface Zone {
  readonly id: ZoneId;
  /** Static geometry, once at start-up. */
  build(game: GameApi): void;
  /** Fetch what this leg needs (its world file); called when its day is picked. */
  load?(game: GameApi): Promise<void>;
  /** New run: (re)spawn this zone's people and reset its state. Called for every zone of the day; `from` = checkpoint to go on from. */
  reset(game: GameApi, from?: string | null): void;
  /** Another day is on: nothing of this place shows. */
  hide?(game: GameApi): void;
  /** The run starts now (after the title and the phone). */
  begin?(game: GameApi): void;
  /** Every frame, also behind the title and the receipt: things that move by themselves. */
  animate?(game: GameApi, dt: number): void;
  /** The light on people here, when it is not one of Monday's places. */
  mood?(game: GameApi): MoodName | ToyMood;
  sound?(game: GameApi): { scene: AudioScene; music: MusicTrack | null };
  /** Snow underfoot. */
  snowy?(game: GameApi): boolean;
  gripAt?(room: Room, x: number, z: number): number;
  onRoom?(game: GameApi, from: Room, to: Room): void;
  /** A thrown thing has come to rest here: from now on it goes wherever this place goes. */
  settle?(mesh: THREE.Object3D, room: Room): void;
  /** The body is being carried (move 'ride'): where it goes this frame. */
  drive?(game: GameApi, dt: number, d: Drive): void;
  /** The keys at the bottom while they mean something else here: [key, word] (the same array every time, null = the usual ones). */
  keys?(game: GameApi): readonly (readonly [string, string])[] | null;
  /** 공격 while being carried. True = dealt with. */
  onHit?(game: GameApi): boolean;
  /** Somebody (or something) is near enough for that. Without it a tap while being carried is a jump. */
  beside?(game: GameApi): boolean;
  /** What the place itself asks for right now, for the one button of a touch screen (a strap, a crate, a chain). */
  asks?(game: GameApi): Ask | null;
  button?(game: GameApi): Button | null;
  /** A finger came down on the picture along `ray`: the thing it meant, if there is something to take there. */
  pick?(game: GameApi, ray: THREE.Ray): THREE.Vector3 | null;
  press?(game: GameApi, at: THREE.Vector3): void;
  /** Shadows of things that are not people. */
  shadows?(game: GameApi, put: ShadowPut): void;
  /** Title and lines of the receipt when the player goes down here. */
  lost?(game: GameApi): [string, string[]] | null;
  /** The run starts here. */
  enter(game: GameApi): void;
  /** Every frame while the run is going (active or not — zones may idle cheaply). */
  update(game: GameApi, dt: number): void;
  /** Villain behaviour for NPCs this zone spawned (called before the shared state machine). */
  updateNpc?(game: GameApi, n: Npc, dt: number): void;
  /** Somebody of the fight is down for good. */
  down?(game: GameApi, n: Npc): void;
  /** What one of this zone's villains does once taught (by hand or by the 부장님 총). */
  comply?(game: GameApi, n: Npc): void;
  /** The player sat on a seat in one of this zone's rooms. Return true if the zone handled it. */
  onSit?(game: GameApi, seat: Seat): boolean;
  /**
   * Where to go next, written into `way`. Returns after how many seconds of getting nowhere an arrow may say so;
   * 0 = nowhere yet (then it points at whoever is still in the way).
   */
  guide?(game: GameApi, way: Way): number;
  /** HUD objective line while the player is in this zone. */
  objective(game: GameApi): string;
  /** Where the player starts. */
  testStart(game: GameApi): { room: Room; x: number; z: number; yaw: number };
}

