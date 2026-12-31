import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { ToyMood } from '../entities/Toy';
import type { AudioScene, MusicTrack } from '../systems/Audio';
import { WORLD, type Drive, type GameApi, type ShadowPut, type Way } from '../game/zone';
import { OfficeWorld } from '../world/OfficeWorld';
import type { Room } from '../world/Rooms';
import { Chair } from './office/Chair';
import type { Keys, Part, PartId, Tuesday } from './office/kit';
import { Lift } from './office/Lift';
import { Lobby } from './office/Lobby';
import { Sneak } from './office/Sneak';
import { WORDS } from './office/words';

/** Which part a checkpoint belongs to. */
const FROM: Record<string, PartId> = { corridor: 'chair', lift: 'lift', boss: 'lift', lobby: 'lobby' };

/**
 * Tuesday: nobody goes home before the boss does. Past him on tiptoe, down the corridor on an office chair,
 * nine floors in a lift that is always full, and out through the revolving door. Four parts, one file each
 * in ./office; this one only passes everything on to the part that is on.
 */
export class OfficeZone implements Tuesday {
  readonly id = 'office';
  readonly world = new OfficeWorld();
  readonly words = WORDS;
  private part: Part | null = null;
  private at: PartId = 'sneak';
  private from: string | null = null;
  private started = false;
  private game: GameApi | null = null;
  private readonly tint = new THREE.Color();
  private readonly light: ToyMood = { sky: '#e9eefb', ground: '#767583', key: '#fff1dd', rim: '#cfdcff', amb: 0.36, keyK: 0.34, rimK: 0.4, dir: [0.2, 0.92, 0.3] };

  build(game: GameApi): void {
    this.game = game;
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.world.group.visible = false;
  }

  async load(): Promise<void> {
    await this.world.load();
  }

  hide(): void {
    this.world.group.visible = false;
    this.part?.dispose();
    this.part = null;
  }

  // ---------------------------------------------------------------- a run

  reset(game: GameApi, from: string | null = null): void {
    this.world.group.visible = true;
    this.world.write('kiosk', '퇴근');
    this.part?.dispose();
    this.part = null;
    this.started = false;
    game.setEnvironment({ fog: '#1a2133', fogNear: 60, fogFar: 190 });
    Object.assign(this.world.gain, { off: 1.35, hall: 1.3, cab: 1.35, floor: 1.15 });
    this.from = from;
    this.at = (from && FROM[from]) || 'sneak';
    this.part = this.make(game, this.at, null);
  }

  private make(game: GameApi, id: PartId, prev: Part | null): Part {
    switch (id) {
      case 'chair':
        return new Chair(game, this);
      case 'lift':
        return new Lift(game, this, prev ? null : this.from, prev instanceof Chair ? prev.aboard : []);
      case 'lobby':
        return new Lobby(game, this, prev instanceof Lift ? prev.flying : null);
      default:
        return new Sneak(game, this);
    }
  }

  next(game: GameApi, id: PartId): void {
    const prev = this.part;
    prev?.dispose();
    this.at = id;
    this.part = this.make(game, id, prev);
    this.part.begin();
  }

  enter(): void {}

  begin(): void {
    this.started = true;
    this.part?.begin();
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    const r = this.world.rooms;
    switch (this.at) {
      case 'chair':
        return { room: r.hA, x: 36.6, z: 0.5, yaw: Math.PI / 2 };
      case 'lift':
        return { room: r.lift, x: 124.5, z: 10.5, yaw: -Math.PI / 2 };
      case 'lobby':
        return { room: r.f1, x: 120.6, z: 10.5, yaw: -Math.PI / 2 };
      default:
        return { room: r.office, x: 1.7, z: 0.8, yaw: Math.PI / 2 };
    }
  }

  onRoom(game: GameApi, from: Room, to: Room): void {
    void game;
    this.part?.entered(from, to);
  }

  drive(_game: GameApi, dt: number, d: Drive): void {
    this.part?.drive(dt, d);
  }

  keys(): Keys | null {
    return this.part?.keys() ?? null;
  }

  onHit(): boolean {
    return this.part?.hit() ?? false;
  }

  beside(): boolean {
    return this.part?.beside() ?? true;
  }

  update(_game: GameApi, dt: number): void {
    this.part?.update(dt);
  }

  updateNpc(_game: GameApi, n: Npc, dt: number): void {
    this.part?.npc(n, dt);
  }

  comply(_game: GameApi, n: Npc): void {
    this.part?.comply(n);
  }

  onSit(): boolean {
    return true;
  }

  animate(game: GameApi, dt: number): void {
    const w = this.world;
    if (!w.baked) return;
    const p = game.player.pos;
    this.part?.animate(dt);
    w.update(dt, game.time, p.x, p.y);
    for (const n of game.npcs) {
      w.probe(n.pos.x, n.pos.y, n.room, this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.42);
    }
  }

  shadows(_game: GameApi, put: ShadowPut): void {
    this.part?.shadows(put);
  }

  mood(): ToyMood {
    return this.light;
  }

  sound(): { scene: AudioScene; music: MusicTrack | null } {
    return { scene: this.snowy() ? 'street' : 'office', music: this.at === 'sneak' || this.at === 'chair' ? 'bus' : (this.part?.music() ?? null) };
  }

  snowy(): boolean {
    return this.game?.player.room === this.world.rooms?.out;
  }

  gripAt(): number {
    return 1;
  }

  objective(): string {
    return this.part?.objective() ?? '';
  }

  lost(): [string, string[]] | null {
    return this.part?.lost() ?? null;
  }

  /** Tests: stand somewhere and look at it. */
  peek(room: keyof OfficeWorld['rooms'], x: number, z: number, yaw: number, floor?: OfficeWorld['at']): void {
    const w = this.world;
    const at = floor ?? (/^f\w$/.test(room) ? (room as OfficeWorld['at']) : room[0] === 'h' || room === 'office' ? 'f9' : w.at);
    w.show(room === 'office' ? 'office' : room[0] === 'h' || room === 'f9' ? 'hall' : room === 'f1' || room === 'out' ? 'lobby' : 'lift', at);
    w.doorWant = 1;
    w.door = 1;
    this.game?.placePlayer(w.rooms[room], x, z, yaw);
  }

  guide(_game: GameApi, way: Way): number {
    return this.part?.lead(way) ?? 0;
  }

  ask(what: string, x: number, z: number): unknown {
    return this.part?.ask(what, x, z) ?? null;
  }

  debug(): Record<string, unknown> {
    return { office: true, part: this.at, at: `${this.at}${this.at === 'lift' ? this.world.at : ''} `, started: this.started, goal: this.part?.goal() ?? null, ...this.part?.debug() };
  }
}
