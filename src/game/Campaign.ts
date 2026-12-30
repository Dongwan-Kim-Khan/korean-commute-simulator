import { BOOK } from './book';
import type { ZoneId } from './zone';

/**
 * One week of getting home: five days, three stars each, wages to spend at the convenience store, things to
 * have done once, and a train without an end after Friday. Everything here is data and bookkeeping; the Game
 * runs the day, the Menu shows it.
 */
/** 'store' and 'drill' are no days of the week: a visit to the convenience store or the practice car runs like one, and nothing of it is counted. */
export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'inf' | 'store' | 'drill';
export type Aside = 'store' | 'drill';
export const aside = (d: DayId): d is Aside => d === 'store' || d === 'drill';
export const DAY_ORDER: DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'inf'];

/** What happened in one run. Zones add to it through GameApi.stat(). */
export interface RunStats {
  time: number;
  taught: number;
  strikes: number;
  bowl: number;
  counters: number;
  /** Out of the way in the last moment. */
  dodges: number;
  returns: number;
  hurt: number;
  streak: number;
  /** Sent off while it looked good (Style.ts). */
  style: number;
  innocents: number;
  slides: number;
  flies: number;
  swings: number;
  stomps: number;
  windows: number;
  retries: number;
  caught: number;
  seen: number;
  rides: number;
  snowmen: number;
  bikes: number;
  tumbles: number;
  cars: number;
  bells: number;
  /** Won that came in on the way, and what of it went again (the cart on the endless train). */
  tips: number;
  paid: number;
}
export type StatKey = keyof RunStats;
export const newStats = (): RunStats => ({
  time: 0, taught: 0, strikes: 0, bowl: 0, counters: 0, dodges: 0, returns: 0, hurt: 0, streak: 0, style: 0, innocents: 0, slides: 0, flies: 0, swings: 0, stomps: 0,
  windows: 0, retries: 0, caught: 0, seen: 0, rides: 0, snowmen: 0, bikes: 0, tumbles: 0, cars: 0, bells: 0, tips: 0, paid: 0,
});

export interface Mission {
  text: string;
  /** Shown while playing: how far along (null = nothing to count). */
  now?(s: RunStats): string | null;
  done(s: RunStats): boolean;
}

/** One line in the phone: who says it ('me' = the player), or a time stamp / notice between lines. */
export interface Msg {
  from: string;
  text: string;
}
export interface Chat {
  /** Name at the top of the screen. */
  room: string;
  lines: Msg[];
}

export interface DayDef {
  id: DayId;
  day: string;
  /** What the time card says about it. */
  place: string;
  zones: ZoneId[];
  start: ZoneId;
  clock: [number, number];
  missions: Mission[];
  intro: Chat[];
  outro: Chat[];
}

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const within = (sec: number): Mission => ({
  text: `${Math.floor(sec / 60)}분${sec % 60 ? ` ${sec % 60}초` : ''} 안에`,
  now: (s) => mmss(Math.max(0, sec - s.time)),
  done: (s) => s.time <= sec,
});
const count = (text: string, key: StatKey, n: number): Mission => ({ text, now: (s) => `${Math.min(n, s[key])}/${n}`, done: (s) => s[key] >= n });
const none = (text: string, key: StatKey, max = 0): Mission => ({ text, now: (s) => (s[key] > max ? '실패' : null), done: (s) => s[key] <= max });
const home: Mission = { text: '집 도착', done: () => true };

const me = (text: string): Msg => ({ from: 'me', text });
const say = (from: string, text: string): Msg => ({ from, text });
const note = (text: string): Msg => ({ from: '', text });

export const DAYS: Record<DayId, DayDef> = {
  mon: {
    id: 'mon',
    day: '월',
    place: '버스 타고 지하철',
    zones: ['monday'],
    start: 'monday',
    clock: [17, 42],
    missions: [home, within(330), count('받아치기 3번', 'counters', 3)],
    intro: [
      { room: '부장님', lines: [say('부장님', '김대리 퇴근했어?'), me('네 방금 나왔습니다'), say('부장님', '아 그래 ㅎㅎ'), say('부장님', '내일 회의 자료만 오늘 좀 보내줘'), me('집 가서 보내드리겠습니다')] },
    ],
    outro: [{ room: '부장님', lines: [say('부장님', '김대리 자료 아직이야?'), say('부장님', '김대리?'), note('읽음')] }],
  },
  tue: {
    id: 'tue',
    day: '화',
    place: '야근하는 사무실',
    zones: ['office'],
    start: 'office',
    clock: [18, 0],
    missions: [home, none('한 번도 안 들키기', 'seen'), count('의자로 4명 치기', 'rides', 4)],
    intro: [
      { room: '우리 팀 6', lines: [say('부장님', '저녁 시켰습니다~ 다들 남아 있지?'), say('박 과장', '넵'), say('이 사원', '넵'), me('저는 집에 일이 있어서 먼저 가보겠습니다'), say('부장님', '무슨 일?'), me('집에 가는 일이요'), say('부장님', '김대리 사원증 내 방에 있던데 ㅎㅎ')] },
    ],
    outro: [{ room: '우리 팀 6', lines: [say('부장님', '김대리 자리에 없네?'), say('이 사원', '가방도 없는데요'), say('부장님', '이 사원은 남아 있네 ㅎㅎ')] }],
  },
  wed: {
    id: 'wed',
    day: '수',
    place: '회식 끝난 먹자골목',
    zones: ['alley'],
    start: 'alley',
    clock: [21, 30],
    missions: [home, none('한 번도 안 붙잡히기', 'caught'), count('날아온 거 5번 되받아치기', 'returns', 5)],
    intro: [
      { room: '부장님', lines: [say('부장님', '오늘 회식인 거 알지'), me('네 1차만 하고 가겠습니다'), say('부장님', '당연하지 1차만 해 ㅎㅎ'), note('오후 9:30'), say('부장님', '김대리 어디 가'), say('부장님', '2차 노래방이야')] },
    ],
    outro: [{ room: '부장님', lines: [say('부장님', '김대리 노래 예약해 놨는데'), say('부장님', '화장실 간 거지?'), me('네 저희 집 화장실이요')] }],
  },
  thu: {
    id: 'thu',
    day: '목',
    place: '폭설 온 언덕길',
    zones: ['hill'],
    start: 'hill',
    clock: [18, 20],
    missions: [home, none('안 넘어지고 내려오기', 'tumbles'), count('눈사람 20개', 'snowmen', 20)],
    intro: [
      { room: '안전 안내 문자', lines: [note('대설경보. 언덕길 버스 운행 중단. 외출을 자제해 주시기 바랍니다.')] },
      { room: '부장님', lines: [me('부장님 눈이 많이 와서 버스가 끊겼습니다'), say('부장님', '저런 조심해서 가'), say('부장님', '내일 출근은 하지?')] },
    ],
    outro: [{ room: '부장님', lines: [say('부장님', '잘 들어갔어?'), me('네 도착했습니다'), say('부장님', '다행이다 내일 마감이거든')] }],
  },
  fri: {
    id: 'fri',
    day: '금',
    place: '금요일 막차',
    zones: ['train'],
    start: 'train',
    clock: [23, 48],
    missions: [home, none('안 쓰러지고', 'retries'), count('날아차기로 8명', 'flies', 8)],
    intro: [
      { room: '부장님', lines: [say('부장님', '김대리 오늘 고생했어'), me('네 부장님도 고생하셨습니다'), say('부장님', '막차 타?'), me('네'), say('부장님', '나도 그거 타는데'), say('부장님', '앞칸이야 이리 와')] },
    ],
    outro: [{ room: '부장님', lines: [note('토요일 오전 5:12'), say('부장님', '김대리 여기 어디야'), me('종점입니다')] }],
  },
  inf: {
    id: 'inf',
    day: '∞',
    place: '끝없는 막차',
    zones: ['train'],
    start: 'train',
    clock: [23, 59],
    missions: [count('5칸 지나기', 'cars', 5), count('10칸 지나기', 'cars', 10), count('20칸 지나기', 'cars', 20)],
    intro: [],
    outro: [],
  },
  store: {
    id: 'store',
    day: '',
    place: '편의점',
    zones: ['store'],
    start: 'store',
    clock: [23, 10],
    missions: [],
    intro: [],
    outro: [],
  },
  drill: {
    id: 'drill',
    day: '',
    place: '회송 열차',
    zones: ['train'],
    start: 'train',
    clock: [0, 40],
    missions: [],
    intro: [],
    outro: [],
  },
};

// ------------------------------------------------------------------ the convenience store

export type UpgradeId = 'drink' | 'shoes' | 'patch' | 'warmer' | 'gimbap' | 'wrap' | 'socks' | 'herb' | 'refill';
export interface Upgrade {
  id: UpgradeId;
  name: string;
  /** What it does, per level, in a word or two. */
  text: string;
  cost: number[];
}
export const UPGRADES: Upgrade[] = [
  { id: 'drink', name: '에너지음료', text: '체력 +20', cost: [8000, 16000, 28000] },
  { id: 'gimbap', name: '삼각김밥', text: '참교육하면 회복', cost: [10000, 22000] },
  { id: 'patch', name: '파스', text: '덜 아픔', cost: [10000, 22000] },
  { id: 'shoes', name: '푹신한 깔창', text: '더 빨리 달림', cost: [9000, 20000] },
  { id: 'wrap', name: '발목 보호대', text: '발차기 세짐', cost: [14000, 30000] },
  { id: 'socks', name: '쫀쫀한 양말', text: '더 높이 뜀', cost: [9000] },
  { id: 'warmer', name: '핫팩', text: '안 맞으면 회복', cost: [18000] },
  { id: 'refill', name: '비비탄', text: '총 +1', cost: [15000] },
  { id: 'herb', name: '청심환', text: '한 번 부활', cost: [35000] },
];

// ------------------------------------------------------------------ things to have done once

export interface Totals extends RunStats {
  runs: number;
  clears: number;
  spent: number;
}
export interface Achievement {
  id: string;
  name: string;
  text: string;
  /** Checked after every run and purchase; `run` is the last one when it was finished. */
  done(save: SaveData, run: { day: DayId; won: boolean; stats: RunStats } | null): boolean;
  /** Progress to show, when it is a matter of counting. */
  now?(save: SaveData): [number, number];
}
const total = (id: string, name: string, text: string, key: StatKey, n: number): Achievement => ({ id, name, text, done: (s) => s.totals[key] >= n, now: (s) => [Math.min(n, s.totals[key]), n] });

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', name: '칼퇴', text: '월요일에 집 도착', done: (s) => s.cleared.includes('mon') },
  { id: 'week', name: '한 주 버팀', text: '금요일까지 다 깨기', done: (s) => (['mon', 'tue', 'wed', 'thu', 'fri'] as DayId[]).every((d) => s.cleared.includes(d)) },
  { id: 'star8', name: '근태 양호', text: '별 8개', done: (s) => starCount(s) >= 8, now: (s) => [Math.min(8, starCount(s)), 8] },
  { id: 'star15', name: '개근', text: '한 주 별 15개 전부', done: (s) => starCount(s, false) >= 15, now: (s) => [starCount(s, false), 15] },
  { id: 'streak15', name: '몸 풀림', text: '15연타', done: (s) => s.totals.streak >= 15, now: (s) => [Math.min(15, s.totals.streak), 15] },
  { id: 'streak40', name: '야근 체질', text: '40연타', done: (s) => s.totals.streak >= 40, now: (s) => [Math.min(40, s.totals.streak), 40] },
  total('counter30', '눈치 100단', '받아치기 30번', 'counters', 30),
  total('return15', '반송 처리', '날아온 물건 15번 되받아치기', 'returns', 15),
  total('swing15', '손잡이 두 개 쓰는 사람', '매달려서 양발차기로 15명', 'swings', 15),
  total('fly40', '붕 뜬 사람', '날아차기로 40명', 'flies', 40),
  total('slide30', '바닥 청소', '슬라이딩으로 30명', 'slides', 30),
  total('stomp10', '사람 징검다리', '머리 밟고 10번 뛰기', 'stomps', 10),
  { id: 'bowl5', name: '스트라이크', text: '한 번에 5명 쓰러뜨리기', done: (s) => s.totals.bowl >= 5, now: (s) => [Math.min(5, s.totals.bowl), 5] },
  total('window12', '밤하늘의 별', '창밖으로 12명', 'windows', 12),
  { id: 'nohit', name: '옷 구김 없음', text: '한 대도 안 맞고 하루 깨기', done: (_, r) => !!r && r.won && r.day !== 'inf' && r.stats.hurt === 0 },
  { id: 'kind', name: '모르는 사람은 안 건드림', text: '애먼 사람 안 치고 하루 깨기', done: (_, r) => !!r && r.won && r.day !== 'inf' && r.stats.innocents === 0 && r.stats.taught >= 5 },
  total('chair15', '의자 면허', '의자로 15명 치기', 'rides', 15),
  total('snow60', '눈사람 미안', '눈사람 60개', 'snowmen', 60),
  { id: 'inf10', name: '막차가 안 끝남', text: '무한 열차 10칸', done: (s) => s.totals.cars >= 10, now: (s) => [Math.min(10, s.totals.cars), 10] },
  { id: 'inf25', name: '이 구역 승무원', text: '무한 열차 25칸', done: (s) => s.totals.cars >= 25, now: (s) => [Math.min(25, s.totals.cars), 25] },
  { id: 'shop', name: '단골', text: '편의점 물건 다 사기', done: (s) => UPGRADES.every((u) => (s.upgrades[u.id] ?? 0) >= u.cost.length) },
  { id: 'dex', name: '빌런 박사', text: '도감 다 채우기', done: (s) => BOOK.every((p) => (s.dex[p.key] ?? 0) > 0), now: (s) => [BOOK.filter((p) => (s.dex[p.key] ?? 0) > 0).length, BOOK.length] },
  { id: 'late1', name: '야근 수당', text: '야근 모드로 하루 깨기', done: (s) => s.late.length > 0 },
  { id: 'late5', name: '주 52시간', text: '야근 모드로 금요일까지 다 깨기', done: (s) => s.late.length >= 5, now: (s) => [s.late.length, 5] },
  { id: 'bell', name: '내릴게요', text: '벨 10번 누르기', done: (s) => s.totals.bells >= 10 },
];
/** Totals that are a record, not a sum. */
const RECORDS: StatKey[] = ['streak', 'bowl', 'cars'];

// ------------------------------------------------------------------ saved progress

export interface SaveData {
  v: 1;
  /** Bit mask of the three stars, per day. */
  stars: Partial<Record<DayId, number>>;
  cleared: DayId[];
  best: Partial<Record<DayId, number>>;
  money: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  achievements: string[];
  dex: Partial<Record<string, number>>;
  totals: Totals;
  /** Chats already read: they can be skipped at once. */
  read: string[];
  /** One-line lessons already given. */
  hints: string[];
  /** Days got through in overtime. */
  late: DayId[];
}
const KEY = 'toegeun-save-v1';

const fresh = (): SaveData => ({
  v: 1, stars: {}, cleared: [], best: {}, money: 0, upgrades: {}, achievements: [], dex: {}, totals: { ...newStats(), runs: 0, clears: 0, spent: 0 }, read: [], hints: [], late: [],
});

const bits = (m: number): number => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export function starCount(s: SaveData, endless = true): number {
  let c = 0;
  for (const d of DAY_ORDER) if (endless || d !== 'inf') c += bits(s.stars[d] ?? 0);
  return c;
}

/** What the day and the bought things change about the player. */
export interface Mods {
  speed: number;
  power: number;
  jump: number;
  hurt: number;
  maxHp: number;
  /** Tired by the second, standing. */
  drain: number;
  /** Health back per second after a while without being hit. */
  regen: number;
  /** Health back per villain. */
  leech: number;
  ammo: number;
  /** Get up again once. */
  revive: number;
  // ---- what only the cart of the endless train has (zones/train/Perks.ts)
  /** Bare hands and forehead, and the bag with everything behind it: this much harder. */
  fist: number;
  bag: number;
  /** Arms and legs this much longer (m). */
  reach: number;
  /** 빡침 fills, and money comes in, this much faster. */
  rage: number;
  money: number;
  /** With less than 40 % of the health left: this much harder. */
  last: number;
  /** How good the lid is that takes a blow now and then, and the umbrella that opens with every 받아치기 (0 = none). */
  lid: number;
  wave: number;
  /** Of the things that are thrown at the player this share just drops (0..1). */
  magnet: number;
  /** Health for every 10 m on foot. */
  steps: number;
  /** Arms up and long padding are no help against it. */
  rough: boolean;
}

export interface Payslip {
  lines: [string, number][];
  sum: number;
  stars: number;
  fresh: number;
  record: boolean;
  unlocked: Achievement[];
}

export class Campaign {
  data: SaveData;

  constructor(private readonly keep = true) {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = this.keep ? window.localStorage.getItem(KEY) : null;
      if (raw) {
        const d = JSON.parse(raw) as SaveData;
        if (d && d.v === 1) {
          const f = fresh();
          return { ...f, ...d, totals: { ...f.totals, ...d.totals } };
        }
      }
    } catch {
      /* storage blocked or broken: start over */
    }
    return fresh();
  }

  save(): void {
    if (!this.keep) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* private mode */
    }
  }

  wipe(): void {
    this.data = fresh();
    this.save();
  }

  /** Days there is something to play for (the others are passed over). */
  built: (day: DayId) => boolean = () => true;

  open(day: DayId): boolean {
    if (!this.built(day)) return false;
    let i = DAY_ORDER.indexOf(day) - 1;
    while (i >= 0 && !this.built(DAY_ORDER[i])) i -= 1;
    return i < 0 || this.data.cleared.includes(DAY_ORDER[i]);
  }

  /** The day to go on with: the first one not cleared yet. */
  next(): DayId {
    return DAY_ORDER.find((d) => !this.data.cleared.includes(d) && this.open(d)) ?? 'inf';
  }

  level(id: UpgradeId): number {
    return this.data.upgrades[id] ?? 0;
  }

  price(u: Upgrade): number | null {
    return u.cost[this.level(u.id)] ?? null;
  }

  buy(u: Upgrade): boolean {
    const p = this.price(u);
    if (p === null || this.data.money < p) return false;
    this.data.money -= p;
    this.data.totals.spent += p;
    this.data.upgrades[u.id] = this.level(u.id) + 1;
    this.save();
    return true;
  }

  mods(): Mods {
    return {
      speed: 1 + 0.07 * this.level('shoes'),
      power: 1 + 0.18 * this.level('wrap'),
      jump: 1 + 0.12 * this.level('socks'),
      hurt: 1 - 0.14 * this.level('patch'),
      maxHp: 100 + 20 * this.level('drink'),
      drain: 0,
      regen: this.level('warmer') * 1.6,
      leech: this.level('gimbap') * 2.5,
      ammo: 3 + this.level('refill'),
      revive: this.level('herb'),
      fist: 1, bag: 1, reach: 0, rage: 1, money: 1, last: 1, lid: 0, wave: 0, magnet: 0, steps: 0, rough: false,
    };
  }

  /** A run is over: stars, wages, totals. `late` = in overtime: twice the money, and a stamp. */
  settle(day: DayId, won: boolean, s: RunStats, late = false): Payslip {
    const d = this.data;
    const def = DAYS[day];
    d.totals.runs += 1;
    for (const k of Object.keys(s) as StatKey[]) d.totals[k] = RECORDS.includes(k) ? Math.max(d.totals[k], s[k]) : d.totals[k] + s[k];
    let stars = 0;
    let gained = 0;
    let record = false;
    const lines: [string, number][] = [];
    if (won) {
      def.missions.forEach((m, i) => {
        if (m.done(s)) stars |= 1 << i;
      });
      const before = d.stars[day] ?? 0;
      gained = stars & ~before;
      d.stars[day] = before | stars;
      if (!d.cleared.includes(day)) {
        d.cleared.push(day);
        d.totals.clears += 1;
      }
      const b = d.best[day];
      if (day === 'inf') {
        record = b === undefined || s.cars > b;
        if (record) d.best[day] = s.cars;
      } else {
        record = b === undefined || s.time < b;
        if (record) d.best[day] = Math.round(s.time);
      }
      if (day !== 'inf') lines.push(['일당', 9000]);
      if (bits(gained) > 0) lines.push([`새 별 ${bits(gained)}개`, bits(gained) * 4000]);
    }
    // on the endless train all of that has come in on the way
    if (day === 'inf') {
      if (s.tips > s.paid) lines.push(['지갑', s.tips - s.paid]);
    } else {
      if (s.taught > 0) lines.push([`참교육 ${s.taught}명`, s.taught * 300]);
      if (s.counters > 0) lines.push([`받아치기 ${s.counters}번`, s.counters * 300]);
      if (s.style > 0) lines.push([`사이다 ${s.style}번`, s.style * 500]);
      if (s.tips > 0) lines.push(['보너스', s.tips]);
    }
    if (s.innocents > 0) lines.push([`애먼 사람 ${s.innocents}명`, -Math.min(s.innocents, 6) * 500]);
    let sum = Math.max(0, lines.reduce((a, l) => a + l[1], 0));
    if (won && late) {
      if (!d.late.includes(day)) d.late.push(day);
      lines.push(['야근 수당', sum]);
      sum *= 2;
    }
    d.money += sum;
    const unlocked = this.check({ day, won, stats: s });
    this.save();
    return { lines, sum, stars, fresh: gained, record, unlocked };
  }

  /** Achievements that have just come true. */
  check(run: { day: DayId; won: boolean; stats: RunStats } | null = null): Achievement[] {
    const out = ACHIEVEMENTS.filter((a) => !this.data.achievements.includes(a.id) && a.done(this.data, run));
    for (const a of out) this.data.achievements.push(a.id);
    if (out.length > 0) this.save();
    return out;
  }

  meet(kind: string): void {
    this.data.dex[kind] = (this.data.dex[kind] ?? 0) + 1;
  }

  /** True the first time only. */
  once(list: 'hints' | 'read', key: string): boolean {
    if (this.data[list].includes(key)) return false;
    this.data[list].push(key);
    this.save();
    return true;
  }
}

/** 12,340 (toLocaleString loads a table for it: a tenth of a second on a slow phone). */
export const thousands = (n: number): string => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+$)/g, ',');
export const won = (n: number): string => `${n < 0 ? '-' : ''}${thousands(n)}원`;
export { mmss };
