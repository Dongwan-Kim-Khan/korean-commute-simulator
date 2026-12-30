import * as THREE from 'three';
import { Person, type PersonLook } from './Person';
import type { Zone } from '../game/zone';
import type { Fighter } from '../game/Fight';
import type { Room, Seat } from '../world/Rooms';

/** Villains are defined by what they do — never by age, gender, illness or poverty. */
export type VillainKind =
  // bus
  | 'blocker' | 'phone' | 'backpack' | 'bagseat'
  // street
  | 'wall4' | 'uturn' | 'zigzag'
  // subway (1호선 느낌)
  | 'spread' | 'doorlean' | 'speaker' | 'shoes' | 'lying' | 'pusher' | 'gate' | 'doorbag'
  // the ones who fight back: 어깨빵, 밀치기, 백팩 휘두르기, 우산 찌르기, 던지기, 붙잡기, 고성방가
  | 'shoulder' | 'shover' | 'swinger' | 'umbrella' | 'thrower' | 'clinger' | 'singer' | 'boss'
  | 'none';
export type NpcState = 'stand' | 'walk' | 'seated' | 'grabbed' | 'flying' | 'down' | 'gone' | 'attention';

export const VILLAIN_INFO: Record<VillainKind, { name: string; icon: string }> = {
  blocker: { name: '앞문 정체단', icon: '⛔' },
  phone: { name: '스피커폰 통화', icon: '📱' },
  backpack: { name: '백팩 거북이', icon: '🎒' },
  bagseat: { name: '옆자리 가방', icon: '👜' },
  wall4: { name: '인간 벽', icon: '' },
  uturn: { name: '갑자기 멈춤', icon: '' },
  zigzag: { name: '카톡 지그재그', icon: '' },
  spread: { name: '쩍벌', icon: '' },
  doorlean: { name: '문 기대기', icon: '' },
  speaker: { name: '휴대 스피커', icon: '' },
  shoes: { name: '신발 벗고 발 올리기', icon: '' },
  lying: { name: '좌석 눕기', icon: '' },
  pusher: { name: '먼저 타기', icon: '' },
  gate: { name: '개찰구 카드 찾기', icon: '' },
  doorbag: { name: '문에 가방 끼우기', icon: '' },
  shoulder: { name: '어깨빵', icon: '' },
  shover: { name: '밀치기', icon: '' },
  swinger: { name: '백팩 휘두르기', icon: '' },
  umbrella: { name: '장우산 찌르기', icon: '' },
  thrower: { name: '집어던지기', icon: '' },
  clinger: { name: '붙잡고 늘어지기', icon: '' },
  singer: { name: '고성방가', icon: '' },
  boss: { name: '부장님', icon: '' },
  none: { name: '승객', icon: '' },
};

export class Npc {
  readonly person: Person;
  readonly pos = new THREE.Vector2();
  readonly vel = new THREE.Vector2();
  yaw = Math.PI / 2;
  state: NpcState = 'stand';
  readonly kind: VillainKind;
  resolved = false;
  /**
   * 흘깃보기: seconds left of sneaking looks at the player after they hit / threw / shot somebody.
   * Pure staging (eyes, brows, sweat, half a step back) — it never feeds a gauge or a penalty.
   */
  glanceT = 0;
  glanceDelay = 0;
  /** 0 = eyes only and looks away when caught, 1 = stares openly with the head turned. */
  glanceBold = 0;
  glancePhase = 0;
  /** Seconds the eyes stay averted after being caught looking. */
  avertT = 0;
  /** Metres still to shuffle away from the player. */
  backOff = 0;
  target: THREE.Vector2 | null = null;
  seat: Seat | null = null;
  /** The seat this passenger was kicked out of: held for them, and they walk back to it. */
  homeSeat: Seat | null = null;
  downTimer = 0;
  /** Flying body state. */
  readonly flyPos = new THREE.Vector3();
  readonly flyVel = new THREE.Vector3();
  readonly spin = new THREE.Vector3();
  outside = false;
  outsideTimer = 0;
  chainHits = 0;
  /** Set for the ones who fight back (see Fight). */
  f: Fighter | null = null;
  /** Name on the tag, if it is not the one of the kind. */
  label: string | null = null;
  /** The other half of somebody who fights back: whatever hits this one is felt by that one. */
  lead: Npc | null = null;
  /** When the last blow of the player's landed (game time). */
  struckAt = -9;
  /** Which of the villains this is (villains.ts). */
  who: string | null = null;
  hasPhone: boolean;
  hasBackpack: boolean;
  hasBag: boolean;
  talkTimer = 0;
  turnTimer = 0;
  turnTarget = 0;
  /** Seconds since this NPC last bumped the player. */
  bumpCooldown = 0;
  readonly radius = 0.27;
  /** Root above the floor (sitting on something, hopping). */
  lift = 0;
  /** Drawn this far along x from where they are (m): in a vehicle that is not at its stop yet. */
  aboard = 0;
  bubbleCooldown = 0;
  thrownOut = false;
  /** Brake slide offset velocity. */
  slide = 0;
  /** Warning-shot snap to a rear slot: -1 = inactive. */
  snapT = -1;
  snapDelay = 0;
  readonly snapFrom = new THREE.Vector2();
  readonly snapTo = new THREE.Vector2();
  /** Mid-air hit chain root (for STRIKE counting). */
  chain: { count: number; striked: boolean } | null = null;
  getUpT = 0;
  flyTime = 0;
  readonly home = new THREE.Vector2();
  /** Room the NPC stands / sits in (flying bodies carry it through doors). */
  room!: Room;
  /** Zone that spawned it (villain behaviour + compliance). */
  zone: Zone | null = null;
  /**
   * A thing the player can snatch with 잡기 instead of lifting the person (speaker box, bag in a
   * door…). Game moves the mesh into the player's hand, it can then be thrown, and the owner zone's
   * comply() runs. `label` is the action word on the button (e.g. '스피커 뺏기').
   */
  snatch: { mesh: THREE.Object3D; label: string } | null = null;
  /** Free per-zone state (timers, phases) so zones need no subclass. */
  readonly data: Record<string, number> = {};

  constructor(look: PersonLook, kind: VillainKind) {
    this.person = new Person(look);
    this.kind = kind;
    this.hasPhone = Boolean(look.phone);
    this.hasBackpack = Boolean(look.backpack);
    this.hasBag = Boolean(look.bag);
  }

  get isVillain(): boolean {
    return this.kind !== 'none' && !this.resolved;
  }

  get standing(): boolean {
    return this.state === 'stand' || this.state === 'walk' || this.state === 'attention';
  }

  get canInteract(): boolean {
    return this.state === 'stand' || this.state === 'walk' || this.state === 'seated' || this.state === 'attention';
  }

  sync(): void {
    const r = this.person.root;
    if (this.state === 'flying' || this.state === 'grabbed') return;
    const floor = this.room ? this.room.floorAt(this.pos.x, this.pos.y) : 0;
    r.position.set(this.pos.x + this.aboard, this.seat && this.state === 'seated' ? this.seat.pos.y : floor + this.lift, this.pos.y);
    r.rotation.set(0, this.yaw, 0);
  }

  startFlying(vel: THREE.Vector3, spin: THREE.Vector3): void {
    this.state = 'flying';
    const r = this.person.root;
    this.flyPos.set(this.pos.x, (this.room ? this.room.floorAt(this.pos.x, this.pos.y) : 0) + 0.05, this.pos.y);
    this.flyVel.copy(vel);
    this.spin.copy(spin);
    r.position.copy(this.flyPos);
    this.person.armsUp = 1;
    this.person.walkAmount = 0;
    if (this.seat) {
      this.seat.occupant = null;
      this.seat = null;
    }
    this.person.sitting = false;
  }
}
