import * as THREE from 'three';

/**
 * Rooms & openings — the one collision model every place shares (bus, street, station, subway car).
 *
 * A room is an axis-aligned box on the floor plane with a floor height (flat or a stair ramp),
 * an optional ceiling and solid obstacles inside. Openings in its four walls let walkers or
 * thrown bodies pass: a door/portal leads into the next room, a window pane / exit leaves the
 * world (the body becomes a star). Rooms that touch share a wall plane, so a door on one side
 * and a door on the other line up.
 */

/** What a solid thing is made of: only decides what a kick at it sounds and looks like. */
export type Stuff = 'wall' | 'metal' | 'wood' | 'snow' | 'glass' | 'seat' | 'car' | 'bus' | 'gate' | 'cabin' | 'soft';

/** 2D axis-aligned box on the floor plane (x, z). */
export interface Box2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Height (m above the floor) a flying body has to clear; a tall one bounces it back like a wall. Default: low furniture, 0.95. */
  top?: number;
  stuff?: Stuff;
  /** Height of the surface the player can stand on. Default: the top, if it is low enough to be furniture; false = never. */
  stand?: number | false;
  /** A bag on the floor and the like: everybody steps over it, nobody is kept out by it. */
  low?: boolean;
  /** Bottom height: there is room under it (a table, a half-shut shutter). Sliding goes below 0.75, walking below 1.75. */
  base?: number;
  /** A loose thing: what a kick along (dx, dz) does to it instead of just making a noise. */
  onKick?(dx: number, dz: number, power: number): void;
}

/** A bar or a row of straps overhead: the player can hang from it anywhere along the line. */
export interface Rail {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** World height of the hand. */
  y: number;
}

/** Where feet can stand on a box, above the floor (null = nowhere). */
export function standTop(b: Box2): number | null {
  if (b.stand === false) return null;
  if (b.stand !== undefined) return b.stand;
  if (b.stuff === 'seat' || b.stuff === 'gate') return null; // people sit in seats
  const top = b.top ?? 0.95;
  return top <= 1.5 ? top : null;
}

export interface Seat {
  id: number;
  pos: THREE.Vector3; // where the hips go (world)
  yaw: number;
  aisle: THREE.Vector2; // walk-to point in front of the seat
  occupant: 'npc' | 'player' | null;
  bag: boolean;
  /** Kept for the passenger who was kicked out of it: nobody else sits there, you included. */
  reserved: boolean;
  pink: boolean;
  /** A waiting bench: sitting on it is a rest, not the seat the run is about. */
  bench?: boolean;
}

export interface WindowPane {
  index: number;
  side: 1 | -1; // +z (left) or -z (right)
  minX: number;
  maxX: number;
  broken: number; // seconds until repaired (0 = intact)
  /** The owner takes the glass out. */
  smash?(): void;
}

export type WallSide = 'minX' | 'maxX' | 'minZ' | 'maxZ';

export interface Opening {
  side: WallSide;
  /** Span along the wall: x for minZ/maxZ walls, z for minX/maxX walls. */
  from: number;
  to: number;
  /** Height band (world y) a flying body has to be in to pass. */
  y0: number;
  y1: number;
  /**
   * pane   = window glass: thrown bodies break it and leave the world (star), walkers can't pass
   * door   = vehicle / building door: walkers pass when open; thrown bodies pass into `next`
   *          (or leave the world when next is null)
   * portal = always-open doorway between two rooms (stair landing, gate gap, shop door)
   * exit   = open edge thrown bodies leave through (e.g. over a railing) — walkers can't pass
   */
  kind: 'pane' | 'door' | 'portal' | 'exit';
  isOpen(): boolean;
  /** Room on the other side. null = outside the playable world. */
  next: Room | null;
  /** Window pane record, for kind 'pane' (the owner breaks / repairs it). */
  pane?: WindowPane;
  /** Called when a thrown body or item goes through (glass break, door sound…). */
  onPass?(x: number, y: number, z: number, person: boolean): void;
}

export interface Room {
  readonly id: string;
  /** Rooms with the same name here are one open place cut into cells (pavement + road): people reach and see across. */
  readonly space?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Floor height (world y) at (x, z). Flat rooms return a constant; stairs ramp. */
  floorAt(x: number, z: number): number;
  /** World y of the ceiling, or null for open sky. */
  ceil: number | null;
  readonly obstacles: Box2[];
  readonly openings: Opening[];
  readonly seats: Seat[];
  rails?: Rail[];
  /** Vehicle motion of the room along world x (inertia for everyone standing in it). */
  speed: number;
  accel: number;
  /** Neat standing spot for compliant / gun-snapped people. */
  takeSlot?(preferX: number, preferZ?: number): THREE.Vector2 | null;
  resetSlots?(): void;
}

/** The same room, or two cells of one open place. */
export function sameSpace(a: Room, b: Room): boolean {
  return a === b || (a.space !== undefined && a.space === b.space);
}

/** A plain box room with a flat floor. Fill obstacles / openings / seats after creating it. */
export function makeRoom(id: string, box: Box2, floor: number, ceil: number | null, space?: string): Room {
  return {
    id,
    space,
    minX: box.minX,
    maxX: box.maxX,
    minZ: box.minZ,
    maxZ: box.maxZ,
    floorAt: () => floor,
    ceil,
    obstacles: [],
    openings: [],
    seats: [],
    speed: 0,
    accel: 0,
  };
}

/** A stair / ramp room: floor goes linearly from y0 at the `from` wall to y1 at the opposite wall. */
export function makeRamp(id: string, box: Box2, from: WallSide, y0: number, y1: number, ceil: number | null): Room {
  const room = makeRoom(id, box, y0, ceil);
  room.floorAt = (x: number, z: number) => {
    let t: number;
    switch (from) {
      case 'minX':
        t = (x - room.minX) / (room.maxX - room.minX);
        break;
      case 'maxX':
        t = (room.maxX - x) / (room.maxX - room.minX);
        break;
      case 'minZ':
        t = (z - room.minZ) / (room.maxZ - room.minZ);
        break;
      default:
        t = (room.maxZ - z) / (room.maxZ - room.minZ);
    }
    return y0 + (y1 - y0) * THREE.MathUtils.clamp(t, 0, 1);
  };
  return room;
}

/** Link two rooms that share a wall with a walkable doorway on both sides. */
export function linkRooms(
  a: Room,
  aSide: WallSide,
  b: Room,
  from: number,
  to: number,
  kind: 'door' | 'portal' = 'portal',
  isOpen: () => boolean = () => true,
  height = 2.2,
): [Opening, Opening] {
  const opp: Record<WallSide, WallSide> = { minX: 'maxX', maxX: 'minX', minZ: 'maxZ', maxZ: 'minZ' };
  const fa = a.floorAt((a.minX + a.maxX) / 2, (a.minZ + a.maxZ) / 2);
  const fb = b.floorAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
  const oa: Opening = { side: aSide, from, to, y0: Math.min(fa, fb) - 0.5, y1: Math.max(fa, fb) + height, kind, isOpen, next: b };
  const ob: Opening = { side: opp[aSide], from, to, y0: oa.y0, y1: oa.y1, kind, isOpen, next: a };
  a.openings.push(oa);
  b.openings.push(ob);
  return [oa, ob];
}

/** Coordinate of a wall plane. */
export function wallAt(room: Room, side: WallSide): number {
  return room[side];
}

/** Along-wall coordinate of a point for a wall side. */
function along(side: WallSide, x: number, z: number): number {
  return side === 'minZ' || side === 'maxZ' ? x : z;
}

/**
 * Keep a walking circle (center p = (x, z), radius r) inside its room. Walkers pass through
 * open door / portal openings; when the center crosses the wall plane the walker changes room.
 * With `slip`, walking into the wall up to that far beside an open doorway slides sideways into it (nobody
 * wants to hunt for the last few centimetres of a door frame they cannot see).
 * `pass` lets a body through boxes it is above or below (the jumping, sliding player).
 * Returns the room the walker is in afterwards.
 */
export function moveWalker(p: THREE.Vector2, r: number, room: Room, slip = 0, pass?: (b: Box2, room: Room) => boolean): Room {
  let cur = room;
  // At most two hops per step (a door straight into a portal is fine)
  for (let hop = 0; hop < 2; hop += 1) {
    const next = crossOpening(p, r, cur);
    if (!next) break;
    cur = next;
  }
  clampInRoom(p, r, cur, slip);
  for (const b of cur.obstacles) if (!pass || !pass(b, cur)) pushOutBox(p, r, b);
  return cur;
}

function crossOpening(p: THREE.Vector2, r: number, room: Room): Room | null {
  for (const o of room.openings) {
    if (!o.next || (o.kind !== 'door' && o.kind !== 'portal') || !o.isOpen()) continue;
    const a = along(o.side, p.x, p.y);
    if (a < o.from + r * 0.6 || a > o.to - r * 0.6) continue;
    const crossed =
      (o.side === 'minX' && p.x < room.minX) ||
      (o.side === 'maxX' && p.x > room.maxX) ||
      (o.side === 'minZ' && p.y < room.minZ) ||
      (o.side === 'maxZ' && p.y > room.maxZ);
    if (crossed) return o.next;
  }
  return null;
}

function clampInRoom(p: THREE.Vector2, r: number, room: Room, slip: number): void {
  const sides: WallSide[] = ['minX', 'maxX', 'minZ', 'maxZ'];
  for (const side of sides) {
    const isX = side === 'minX' || side === 'maxX';
    const v = isX ? p.x : p.y;
    const lim = side === 'minX' || side === 'minZ' ? room[side] + r : room[side] - r;
    const beyond = side === 'minX' || side === 'minZ' ? v < lim : v > lim;
    if (!beyond) continue;
    // inside an open walkable doorway on this wall? then let it through, but keep off the jambs
    let door: Opening | null = null;
    const a = along(side, p.x, p.y);
    for (const o of room.openings) {
      if (o.side !== side || !o.next || (o.kind !== 'door' && o.kind !== 'portal') || !o.isOpen()) continue;
      if (a >= o.from && a <= o.to) {
        door = o;
        break;
      }
    }
    if (door) {
      const lo = door.from + r;
      const hi = door.to - r;
      const c = lo <= hi ? THREE.MathUtils.clamp(a, lo, hi) : (door.from + door.to) / 2;
      if (isX) p.y = c;
      else p.x = c;
      continue;
    }
    if (slip > 0) {
      const push = Math.abs(v - lim);
      let best: Opening | null = null;
      let near = Infinity;
      for (const o of room.openings) {
        if (o.side !== side || !o.next || (o.kind !== 'door' && o.kind !== 'portal') || !o.isOpen()) continue;
        const off = a < o.from ? o.from - a : a - o.to;
        // a door wins over the open kerb beside the bus
        const inner = sameSpace(room, o.next);
        if (off > (inner ? slip * 0.5 : slip) || off + (inner ? 1 : 0) >= near) continue;
        near = off + (inner ? 1 : 0);
        best = o;
      }
      if (best) {
        const off = a < best.from ? best.from - a : a - best.to;
        const step = Math.min(push, off + r) * (a < best.from ? 1 : -1);
        if (isX) p.y += step;
        else p.x += step;
      }
    }
    if (isX) p.x = lim;
    else p.y = lim;
  }
}

export function pushOutBox(p: THREE.Vector2, r: number, b: Box2): void {
  const cx = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
  const cz = THREE.MathUtils.clamp(p.y, b.minZ, b.maxZ);
  const dx = p.x - cx;
  const dz = p.y - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    p.x = cx + (dx / d) * r;
    p.y = cz + (dz / d) * r;
  } else {
    // center inside the box: push out along the shallowest axis
    const left = p.x - b.minX;
    const right = b.maxX - p.x;
    const down = p.y - b.minZ;
    const up = b.maxZ - p.y;
    const m = Math.min(left, right, down, up);
    if (m === left) p.x = b.minX - r;
    else if (m === right) p.x = b.maxX + r;
    else if (m === down) p.y = b.minZ - r;
    else p.y = b.maxZ + r;
  }
}

/**
 * A flying point (x, z) went past one of the room's walls (with margin). Returns which wall,
 * preferring the one it is furthest beyond, or null when still inside.
 */
export function wallCrossed(room: Room, x: number, z: number, margin: number): WallSide | null {
  let best: WallSide | null = null;
  let depth = 0;
  const test = (side: WallSide, d: number) => {
    if (d > depth) {
      depth = d;
      best = side;
    }
  };
  test('minX', room.minX + margin - x);
  test('maxX', x - (room.maxX - margin));
  test('minZ', room.minZ + margin - z);
  test('maxZ', z - (room.maxZ - margin));
  return best;
}

/** Opening on `side` covering the along-wall coordinate and height of a flying body. */
export function openingAt(room: Room, side: WallSide, x: number, y: number, z: number, person: boolean): Opening | null {
  const a = along(side, x, z);
  for (const o of room.openings) {
    if (o.side !== side || !o.isOpen()) continue;
    if (a < o.from - 0.03 || a > o.to + 0.03) continue;
    const slack = person ? 0.25 : 0.05;
    if (y < o.y0 - slack || y > o.y1 + slack) continue;
    return o;
  }
  return null;
}

/** Outward normal of a wall. */
export function wallNormal(side: WallSide): { x: number; z: number } {
  switch (side) {
    case 'minX':
      return { x: -1, z: 0 };
    case 'maxX':
      return { x: 1, z: 0 };
    case 'minZ':
      return { x: 0, z: -1 };
    default:
      return { x: 0, z: 1 };
  }
}

/** Is (x, z) inside the room's floor box (with optional margin)? */
export function inRoom(room: Room, x: number, z: number, margin = 0): boolean {
  return x >= room.minX - margin && x <= room.maxX + margin && z >= room.minZ - margin && z <= room.maxZ + margin;
}

/**
 * Slide a room (box, obstacles, seats, x-based openings) along world x. Rooms built around a
 * local anchor use this once their place in the scrolling street is known.
 */
export function shiftRoom(room: Room, dx: number): void {
  if (dx === 0) return;
  room.minX += dx;
  room.maxX += dx;
  for (const b of room.obstacles) {
    b.minX += dx;
    b.maxX += dx;
  }
  for (const s of room.seats) {
    s.pos.x += dx;
    s.aisle.x += dx;
  }
  for (const o of room.openings) {
    if (o.side === 'minZ' || o.side === 'maxZ') {
      o.from += dx;
      o.to += dx;
    }
  }
}
