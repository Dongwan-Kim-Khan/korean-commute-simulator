import { TRICKS, TRICK_ORDER } from '../game/Attacks';
import { BOOK, type Page } from '../game/book';
import { SITE } from '../site';
import {
  ACHIEVEMENTS, DAYS, DAY_ORDER, UPGRADES, mmss, won,
  type Achievement, type Aside, type Campaign, type Chat, type DayId, type Payslip, type RunStats,
} from '../game/Campaign';
import { facePic } from './RunHud';
import { keyUi, words } from './keys';
import { Share } from './Share';

/**
 * Everything on paper and glass around the game: the time card (pick a day), the list of
 * things to do, the book of villains, the phone with the story, the receipt after a run, and the small notices
 * during one. Plain DOM; the Game tells it what to show and hears what was pressed.
 */
export interface MenuHost {
  pick(day: DayId): void;
  /** Off to the convenience store or the practice car. */
  visit(where: Aside): void;
  sound(name: 'tap' | 'no' | 'ping' | 'send' | 'stamp' | 'coin'): void;
  /** The day in overtime, or not. */
  late(on: boolean): void;
  /** What is on the screen right now. */
  scene(): HTMLCanvasElement | null;
}

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Missing #${id}`);
  return e;
};
const make = (tag: string, cls = '', text = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const button = (cls: string, fn: () => void): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.addEventListener('click', fn);
  return b;
};
/** Somewhere else, in a page of its own. */
const link = (cls: string, text: string, href: string): HTMLAnchorElement => {
  const a = document.createElement('a');
  a.className = cls;
  a.textContent = text;
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
};
type Sheet = 'todo' | 'dex' | 'moves' | 'send' | 'sources';
const SHEETS: Record<Sheet, string> = { todo: '도전과제', dex: '빌런 도감', moves: '기술', send: '자랑하기', sources: '출처' };

const NAME = '김 대리';
const LATE = '야근';

export class Menu {
  day: DayId = 'mon';
  /** Overtime picked: only for a day that has been got through once. */
  late = false;
  private readonly days = $('tc-days');
  private readonly sheet = $('sheet');
  private readonly sheetBody = $('sheet-body');
  private readonly phone = $('phone');
  private readonly phoneLog = $('phone-log');
  private phoneRun: { chats: Chat[]; i: number; j: number; timer: number; done: () => void; end: string; may: () => boolean; left: boolean } | null = null;
  private open: Sheet | null = null;
  private readonly share = new Share();

  constructor(private readonly camp: Campaign, private readonly host: MenuHost) {
    for (const id of ['btn-shop', 'btn-visit']) $(id).addEventListener('click', () => this.host.visit('store'));
    for (const id of ['btn-moves', 'btn-drill']) $(id).addEventListener('click', () => this.host.visit('drill'));
    $('btn-todo').addEventListener('click', () => this.show('todo'));
    $('btn-dex').addEventListener('click', () => this.show('dex'));
    $('btn-pause-moves').addEventListener('click', (e) => {
      // a click anywhere else on that card goes on with the run
      e.stopPropagation();
      this.show('moves');
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.open !== null) this.show(null);
    });
    $('btn-share').addEventListener('click', () => {
      this.host.sound('tap');
      void this.share.send().then((sent) => {
        if (!sent) this.show('send');
      });
    });
    $('btn-story').addEventListener('click', () => {
      this.host.sound('tap');
      const d = DAYS[this.day];
      const all = [...d.intro, ...(this.camp.data.cleared.includes(this.day) ? d.outro : [])];
      this.story(all, '닫기', () => {});
    });
    $('btn-late').addEventListener('click', () => {
      this.late = !this.late;
      this.host.sound(this.late ? 'stamp' : 'tap');
      this.card();
      this.host.late(this.late);
    });
    $('sheet-close').addEventListener('click', () => this.show(null));
    this.sheet.addEventListener('click', (e) => {
      if (e.target === this.sheet) this.show(null);
    });
    this.phone.addEventListener('click', () => this.more());
    $('phone-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      this.endStory();
    });
  }

  get busy(): boolean {
    return this.open !== null || this.phoneRun !== null;
  }

  // ---------------------------------------------------------------- the time card

  setDay(day: DayId): void {
    this.day = day;
    if (!this.mayLate(day)) this.late = false;
    this.card();
  }

  private mayLate(day: DayId): boolean {
    return day !== 'inf' && this.camp.data.cleared.includes(day);
  }

  /** Draw the card again (a star, a purchase, another day). */
  card(): void {
    const c = this.camp;
    $('tc-who').textContent = NAME;
    this.days.replaceChildren();
    for (const id of DAY_ORDER) {
      const def = DAYS[id];
      const open = c.open(id);
      const li = make('li');
      const b = button(`tc-day${id === this.day ? ' on' : ''}${open ? '' : ' shut'}`, () => {
        if (!open) {
          this.host.sound('no');
          b.classList.remove('nudge');
          void b.offsetWidth;
          b.classList.add('nudge');
          return;
        }
        if (id === this.day) return;
        this.host.sound('tap');
        this.setDay(id);
        this.host.pick(id);
      });
      b.setAttribute('aria-pressed', String(id === this.day));
      b.append(make('b', '', def.day));
      const place = make('span', 'tc-place', open ? def.place : c.built(id) ? '아직' : '만드는 중');
      if (c.data.late.includes(id)) place.append(make('i', 'tc-late', LATE));
      b.append(place);
      const best = c.data.best[id];
      b.append(make('span', 'tc-time', best === undefined ? '' : id === 'inf' ? `${best}칸` : mmss(best)));
      const st = make('span', 'tc-stars');
      const got = c.data.stars[id] ?? 0;
      for (let i = 0; i < 3; i += 1) st.append(make('i', got & (1 << i) ? 'got' : ''));
      b.append(st);
      li.append(b);
      this.days.append(li);
    }
    // on a phone the days are only their letter: which one it is stands below
    const now = $('tc-now');
    const def = DAYS[this.day];
    const best = c.data.best[this.day];
    now.replaceChildren(make('b', '', def.place));
    if (c.data.late.includes(this.day)) now.append(make('i', 'tc-late', LATE));
    if (best !== undefined) now.append(make('span', 'tc-time', this.day === 'inf' ? `${best}칸` : mmss(best)));
    const goals = $('tc-goals');
    goals.replaceChildren();
    const got = c.data.stars[this.day] ?? 0;
    DAYS[this.day].missions.forEach((m, i) => goals.append(make('li', got & (1 << i) ? 'got' : '', m.text)));
    $('btn-story').hidden = DAYS[this.day].intro.length === 0;
    const late = $('btn-late');
    late.hidden = !this.mayLate(this.day);
    late.classList.toggle('on', this.late);
    late.setAttribute('aria-pressed', String(this.late));
    late.replaceChildren(make('b', '', `${LATE} 모드`), make('small', '', this.late ? '더 세다. 돈은 두 배' : '끔'));
    $('tc-money').textContent = won(c.data.money);
    $('tc-todo').textContent = `${c.data.achievements.length}/${ACHIEVEMENTS.length}`;
    $('tc-moves').textContent = `${TRICK_ORDER.filter((t) => this.knows(t)).length}/${TRICK_ORDER.length}`;
    $('tc-dex').textContent = `${BOOK.filter((p) => (c.data.dex[p.key] ?? 0) > 0).length}/${BOOK.length}`;
    $('btn-shop').classList.toggle('dot', this.cheap());
  }

  /** Something in the store that the money is enough for. */
  private cheap(): boolean {
    return UPGRADES.some((u) => (this.camp.price(u) ?? Infinity) <= this.camp.data.money);
  }

  // ---------------------------------------------------------------- to-do list, villain book

  show(what: Sheet | null): void {
    this.host.sound('tap');
    this.open = what;
    this.sheet.hidden = what === null;
    if (what === null) {
      this.card();
      return;
    }
    $('sheet-title').textContent = SHEETS[what];
    this.sheet.className = `screen sheet-${what}`;
    this.fill();
    this.sheetBody.scrollTop = 0;
  }

  private knows(id: string): boolean {
    return this.camp.data.hints.includes(`trick-${id}`);
  }

  /** Their picture, off the sheet with all of them. */
  private face(key: string): HTMLElement {
    const e = make('span', 'face-pic');
    facePic(e, key);
    return e;
  }

  private fill(): void {
    const c = this.camp;
    const body = this.sheetBody;
    body.replaceChildren();
    $('sheet-side').textContent = this.open === 'todo' ? `${c.data.achievements.length}/${ACHIEVEMENTS.length}` : this.open === 'dex' ? `${BOOK.filter((p) => (c.data.dex[p.key] ?? 0) > 0).length}/${BOOK.length}` : '';
    if (this.open === 'todo') {
      for (const a of ACHIEVEMENTS) {
        const got = c.data.achievements.includes(a.id);
        const row = make('div', `todo${got ? ' got' : ''}`);
        const words = make('div', 'row-words');
        words.append(make('b', '', a.name), make('small', '', a.text));
        row.append(make('i', 'tick'), words);
        const now = a.now?.(c.data);
        if (now && !got) row.append(make('span', 'todo-now', `${now[0]}/${now[1]}`));
        body.append(row);
      }
    } else if (this.open === 'dex') {
      // one line about whoever is looked at
      const about = make('div', 'who');
      const tell = (p: Page | null, card: HTMLElement | null): void => {
        about.hidden = p === null;
        for (const q of body.querySelectorAll('.face.on')) q.classList.remove('on');
        card?.classList.add('on');
        if (p) about.replaceChildren(this.face(p.key), make('b', '', p.name), make('small', '', p.text));
      };
      for (const day of new Set(BOOK.map((p) => p.day))) {
        const all = BOOK.filter((p) => p.day === day);
        const count = (p: Page): number => c.data.dex[p.key] ?? 0;
        const head = make('div', 'pages-day');
        head.append(make('b', '', `${DAYS[day].day}요일`), make('span', '', `${all.filter((p) => count(p) > 0).length}/${all.length}`));
        const grid = make('div', 'faces');
        for (const p of [...all].sort((a, b) => Number(count(b) > 0) - Number(count(a) > 0))) {
          const n = count(p);
          // everybody still to come is a shadow
          const card = button(`face-card${n > 0 ? '' : ' shut'}`, () => {
            this.host.sound(n > 0 ? 'tap' : 'no');
            if (n > 0) tell(p, card);
          });
          card.classList.add('face');
          card.append(this.face(p.key), make('b', '', n > 0 ? p.name : '?'));
          if (n > 0) card.append(make('i', '', `×${n}`));
          grid.append(card);
        }
        body.append(head, grid);
      }
      tell(null, null);
      body.append(about);
      const foot = make('div', 'sheet-foot');
      const sources = button('plain', () => this.show('sources'));
      sources.textContent = '소리·글꼴 출처';
      foot.append(make('p', '', '여기 없는 빌런을 봤으면 제보해 주세요. 다음 업데이트에 넣습니다.'), link('go', '인스타로 제보하기', SITE.insta), sources);
      body.append(foot);
    } else if (this.open === 'moves') {
      $('sheet-side').textContent = `${TRICK_ORDER.filter((t) => this.knows(t)).length}/${TRICK_ORDER.length}`;
      const grid = make('div', 'films');
      for (const id of TRICK_ORDER) {
        const t = TRICKS[id];
        const got = this.knows(id);
        const card = make('div', `film${got ? ' got' : ''}`);
        const how = make('span', 'move-how');
        words(how, t.how);
        // not done yet: what it is stays open
        let v = make('div', 'film-dark', '?');
        if (got) {
          const film = document.createElement('video');
          film.src = `${import.meta.env.BASE_URL}moves/${id}.mp4`;
          film.muted = film.loop = film.autoplay = film.playsInline = true;
          film.setAttribute('aria-hidden', 'true');
          v = film;
        }
        card.append(v, make('i', 'tick'), how);
        if (got) card.append(make('b', '', t.name));
        grid.append(card);
      }
      body.append(grid);
    } else if (this.open === 'send') this.sent(body);
    else if (this.open === 'sources') this.sources(body);
  }

  /** The picture of the run, to keep or to send. */
  private sent(body: HTMLElement): void {
    const img = document.createElement('img');
    img.className = 'sent';
    img.alt = this.share.words;
    const row = make('div', 'sent-row');
    const keep = link('go', '그림 저장', '');
    keep.download = '퇴근길.jpg';
    const copy = button('go', () => {
      void this.share.copy().then((ok) => {
        copy.textContent = ok ? '복사했습니다' : '복사가 안 됩니다';
      });
    });
    copy.textContent = '주소 복사';
    row.append(keep, copy);
    body.append(img, ...(keyUi.touch ? [make('p', 'sent-tip', '그림을 길게 눌러도 저장됩니다')] : []), row);
    void this.share.picture().then((src) => {
      if (src) {
        img.src = src;
        keep.href = src;
      } else for (const e of [img, keep]) e.remove();
    });
  }

  private sources(body: HTMLElement): void {
    const list = make('dl', 'sources');
    const say = (what: string, who: string | Node): void => {
      const dd = make('dd');
      dd.append(who);
      list.append(make('dt', '', what), dd);
    };
    say('만든 사람', link('', SITE.handle, SITE.insta));
    say('음악', 'Google Flow Music으로 만든 곡');
    say('간판 글꼴', 'Pretendard (SIL Open Font License 1.1)');
    say('이름 글꼴', 'Noto Serif KR (SIL Open Font License 1.1)');
    say('첫 화면 글꼴', 'Black Han Sans (SIL Open Font License 1.1)');
    say('3D', 'three.js (MIT License)');
    const names = make('span', '', 'Freesound에 CC0로 올라온 녹음');
    say('소리', names);
    body.append(list, link('plain', '라이선스 전문', `${import.meta.env.BASE_URL}licenses.txt`));
    void fetch(`${import.meta.env.BASE_URL}audio/CREDITS.json`)
      .then((r) => r.json() as Promise<{ files: Record<string, { sources: { author: string }[] }> }>)
      .then((c) => {
        const who = new Set(Object.values(c.files).flatMap((f) => f.sources.map((s) => s.author)).filter((n) => !n.startsWith('deleted_')));
        names.append(make('small', '', [...who].join(', ')));
      })
      .catch(() => undefined);
  }

  // ---------------------------------------------------------------- the phone

  /** Play these chats, then go on once `may` says so. Every tap brings the next line at once. */
  story(chats: Chat[], end: string, done: () => void, may: () => boolean = () => true): void {
    this.endStory(false);
    if (chats.length === 0) {
      done();
      return;
    }
    this.phoneRun = { chats, i: 0, j: 0, timer: 0, done, end, may, left: false };
    this.phone.hidden = false;
    this.phoneLog.replaceChildren();
    $('phone-room').textContent = chats[0].room;
    $('phone-skip').textContent = '건너뛰기';
    this.wait(420);
  }

  private wait(ms: number): void {
    const r = this.phoneRun;
    if (!r) return;
    window.clearTimeout(r.timer);
    r.timer = window.setTimeout(() => this.line(), ms);
  }

  private line(): void {
    const r = this.phoneRun;
    if (!r) return;
    const chat = r.chats[r.i];
    if (!chat) return;
    const m = chat.lines[r.j];
    if (!m) {
      // the next chat, or the end
      if (r.i + 1 < r.chats.length) {
        r.i += 1;
        r.j = 0;
        $('phone-room').textContent = r.chats[r.i].room;
        this.phoneLog.replaceChildren();
        this.wait(300);
      } else if (!r.left) $('phone-skip').textContent = r.end;
      return;
    }
    const mine = m.from === 'me';
    const row = make('div', mine ? 'msg mine' : m.from === '' ? 'msg note' : 'msg');
    const prev = r.j > 0 ? chat.lines[r.j - 1].from : null;
    if (!mine && m.from !== '' && prev !== m.from) row.append(make('span', 'msg-who', m.from));
    row.append(make('p', '', m.text));
    this.phoneLog.append(row);
    this.phoneLog.scrollTop = this.phoneLog.scrollHeight;
    if (m.from !== '') this.host.sound(mine ? 'send' : 'ping');
    r.j += 1;
    const next = chat.lines[r.j];
    if (next) this.wait(520 + next.text.length * 45 + (next.from !== m.from ? 260 : 0));
    else if (r.i + 1 < r.chats.length) this.wait(1500);
    else this.wait(500);
  }

  /** A tap: do not wait for the next line. */
  private more(): void {
    const r = this.phoneRun;
    if (!r) return;
    const chat = r.chats[r.i];
    if (r.i === r.chats.length - 1 && r.j >= chat.lines.length) return;
    this.wait(0);
  }

  /** Space / Enter while the phone is up: next line, and on when there is none left. */
  press(): void {
    const r = this.phoneRun;
    if (!r) return;
    if (r.i === r.chats.length - 1 && r.j >= r.chats[r.i].lines.length) this.endStory();
    else this.more();
  }

  /** Whoever has put the phone away already may go now. */
  goOn(): void {
    if (this.phoneRun?.left) this.endStory();
  }

  /** The phone goes away and nothing comes of it. */
  hangUp(): void {
    this.endStory(false);
  }

  private endStory(go = true): void {
    const r = this.phoneRun;
    if (!r) return;
    if (go && !r.may()) {
      // the day is not here yet: the last lines stay to be read, and it goes on by itself
      r.left = true;
      $('phone-skip').textContent = '불러오는 중';
      return;
    }
    window.clearTimeout(r.timer);
    this.phoneRun = null;
    this.phone.hidden = true;
    if (go) r.done();
  }

  // ---------------------------------------------------------------- after the run

  /** What the run brought: stars, wages. */
  receipt(o: { day: DayId; late: boolean; won: boolean; title: string; lines: string[]; stats: RunStats; pay: Payslip | null; checkpoint: boolean }): void {
    const def = DAYS[o.day];
    $('receipt-head').textContent = `${NAME} · ${o.day === 'inf' ? '무한 열차' : `${def.day}요일${o.late ? ` ${LATE}` : ''}`}`;
    $('result-title').textContent = o.title;
    const stars = $('result-stars');
    stars.replaceChildren();
    stars.hidden = !o.won;
    if (o.won && o.pay) {
      def.missions.forEach((m, i) => {
        const got = (o.pay!.stars & (1 << i)) !== 0;
        const li = make('li', `${got ? 'got' : ''}${o.pay!.fresh & (1 << i) ? ' new' : ''}`, m.text);
        li.style.setProperty('--i', String(i));
        const now = got ? null : m.now?.(o.stats);
        if (now && now !== '실패') li.append(make('small', '', now));
        stars.append(li);
        if (got) window.setTimeout(() => this.host.sound('stamp'), 350 + i * 260);
      });
    }
    const lines = [...o.lines];
    if (o.won && o.day !== 'inf') lines.push(`걸린 시간  ${mmss(o.stats.time)}${o.pay?.record ? '  신기록' : ''}`);
    else if (o.pay?.record) lines.push('신기록');
    $('result-body').textContent = lines.join('\n');
    const pay = $('result-pay');
    pay.replaceChildren();
    if (o.pay && o.pay.lines.length > 0) {
      for (const [name, v] of o.pay.lines) {
        const li = make('li', v < 0 ? 'minus' : '');
        li.append(make('span', '', name), make('b', '', won(v)));
        pay.append(li);
      }
      const li = make('li', 'sum');
      li.append(make('span', '', '받은 돈'), make('b', '', won(o.pay.sum)));
      pay.append(li);
    }
    pay.hidden = !o.pay || o.pay.lines.length === 0;
    const i = DAY_ORDER.indexOf(o.day);
    const next = o.won && i + 1 < DAY_ORDER.length ? DAY_ORDER[i + 1] : null;
    $('btn-next').hidden = !next && !(o.checkpoint && !o.won);
    $('btn-next').textContent = next ? (next === 'inf' ? '무한 열차 타기' : `${DAYS[next].day}요일로`) : '여기서부터 다시';
    $('btn-next').dataset.do = next ?? 'resume';
    const visit = $('btn-visit');
    $('btn-drill').replaceChildren(make('span', '', '연습 칸'), make('small', '', `${TRICK_ORDER.filter((t) => this.knows(t)).length}/${TRICK_ORDER.length}`));
    visit.replaceChildren(make('span', '', '편의점'), make('small', '', won(this.camp.data.money)));
    visit.classList.toggle('dot', this.cheap());
    $('btn-retry').textContent = o.won ? '다시 하기' : '처음부터';
    $('btn-retry').classList.toggle('quiet', !$('btn-next').hidden);
    // beside the receipt; a phone has no room there, so it reads them on the paper itself
    const day = o.day === 'inf' ? '무한 열차' : `${def.day}요일`;
    this.share.ready({
      head: $('receipt-head').textContent ?? '',
      title: o.title,
      stars: o.won && o.pay ? def.missions.map((m, k) => ({ text: m.text, got: (o.pay!.stars & (1 << k)) !== 0 })) : [],
      lines: o.lines,
      figures: [[o.won && o.day !== 'inf' ? '걸린 시간' : '버틴 시간', mmss(o.stats.time)], ['참교육', `${o.stats.taught}명`]],
      words: o.day === 'inf' ? `${day} ${o.title}` : o.won ? `${day} 퇴근 ${mmss(o.stats.time)}, 참교육 ${o.stats.taught}명` : `${day} 퇴근 실패. ${o.lines[0] ?? o.title}`,
      scene: this.host.scene(),
    });
    const medals = $('result-medals');
    medals.replaceChildren();
    for (const a of o.pay?.unlocked ?? []) {
      this.achieved(a);
      const li = make('li', '', '');
      li.append(make('b', '', a.name), make('small', '', a.text));
      medals.append(li);
    }
  }

  // ---------------------------------------------------------------- notices

  achieved(a: Achievement): void {
    this.toast(a.name, a.text, 'medal');
  }

  /** A notice at the edge of the screen: an achievement, or somebody writing during the run. */
  toast(head: string, text: string, kind: 'medal' | 'msg' = 'msg'): void {
    const box = $('toasts');
    const t = make('div', `toast ${kind}`);
    t.append(make('b', '', head), make('span', '', text));
    box.append(t);
    while (box.children.length > 3) box.firstElementChild?.remove();
    if (kind === 'medal') this.host.sound('stamp');
    else this.host.sound('ping');
    window.setTimeout(() => t.classList.add('out'), kind === 'medal' ? 4200 : 3600);
    window.setTimeout(() => t.remove(), kind === 'medal' ? 4600 : 4000);
  }

  clearToasts(): void {
    $('toasts').replaceChildren();
  }
}
