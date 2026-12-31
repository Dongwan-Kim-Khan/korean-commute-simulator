import { thousands } from '../game/Campaign';
import { tellUp } from './dom';
import { FACES } from './faces';

/** goods.webp: everything the cart sells, 8 beside each other, in the order of PERKS (zones/train/Run.ts). */
const GOODS_ROWS = 3;

/** One thing the player has bought. */
export interface Had {
  icon: number;
  n: number;
  of: number;
  id: string;
}

const make = (cls: string, tag = 'div'): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
};
const pic = (e: HTMLElement, sheet: string, i: number, rows: number): void => {
  e.style.backgroundImage = `url(${import.meta.env.BASE_URL}${sheet})`;
  e.style.backgroundPosition = `${((i % 8) / 7) * 100}% ${rows > 1 ? (Math.floor(i / 8) / (rows - 1)) * 100 : 0}%`;
};
export const facePic = (e: HTMLElement, key: string): void => pic(e, 'faces.webp', Math.max(0, FACES.indexOf(key)), Math.ceil(FACES.length / 8));

/** A number on its way to another one. */
class Count {
  private shown = -1;
  private text = '';
  constructor(private readonly e: HTMLElement, private readonly step: number) {}
  reset(): void {
    this.shown = -1;
  }
  to(v: number, dt: number): void {
    if (this.shown < 0) this.shown = v;
    this.shown = Math.abs(v - this.shown) < this.step * 2 ? v : this.shown + (v - this.shown) * (1 - Math.exp(-dt * 8));
    const now = thousands(this.shown === v ? v : Math.round(this.shown / this.step) * this.step);
    if (now === this.text) return;
    this.text = now;
    this.e.textContent = now;
  }
}

/** How it looks for whoever is this much weaker or stronger than the car. */
const ODDS: [number, string, string][] = [[1.7, '껌', 'easy'], [1.2, '가뿐함', 'easy'], [0.86, '해볼 만함', 'even'], [0.62, '위험', 'hard'], [0, '도망쳐', 'hard']];

/**
 * What only the endless train shows: how strong the player is against the car they are in (under the gauges, and as two
 * sides that run into each other when a car is entered), the wallet, and everything that has been bought so far.
 */
export class RunHud {
  private readonly might = make('gauge might');
  private readonly mine = make('mine', 'b');
  private readonly share = make('', 'u');
  private readonly theirs = make('theirs', 'b');
  private readonly plus = make('plus', 'em');
  private readonly wallet = make('');
  private readonly money = make('', 'b');
  private readonly bag = make('');
  private readonly card = make('');
  private readonly cMine = make('', 'b');
  private readonly cTheirs = make('', 'b');
  private readonly cFace = make('vs-face');
  private readonly cTitle = make('', 'b');
  private readonly cSub = make('', 'span');
  private readonly cOdds = make('vs-odds', 'em');
  private readonly nMine = new Count(this.mine, 10);
  private readonly nTheirs = new Count(this.theirs, 10);
  private readonly nMoney = new Count(this.money, 10);
  private on = false;
  private cardT = 0;
  private lidded: HTMLElement | null = null;
  private lidNow = -1;
  private shareNow = -1;

  constructor() {
    const label = make('', 'span');
    label.textContent = '전투력';
    const tug = make('tug');
    tug.append(this.share);
    this.might.append(label, this.mine, tug, this.theirs, this.plus);
    this.might.id = 'run-might';
    document.querySelector('#hud .gauges')?.append(this.might);
    this.wallet.id = 'run-money';
    this.wallet.append(this.money, '원');
    tellUp('money', this.wallet);
    this.bag.id = 'run-things';
    this.card.id = 'versus';
    tellUp('versus', this.card);
    const side = (cls: string, face: HTMLElement, n: HTMLElement): HTMLElement => {
      const s = make(`vs-side ${cls}`);
      const w = make('vs-num');
      const small = make('', 'small');
      small.textContent = '전투력';
      w.append(small, n);
      s.append(...(cls === 'me' ? [face, w] : [w, face]));
      return s;
    };
    const me = make('vs-face');
    facePic(me, 'me');
    const mid = make('vs-mid');
    mid.append(this.cTitle, this.cSub);
    this.card.append(side('me', me, this.cMine), mid, side('them', this.cFace, this.cTheirs), this.cOdds);
    const before = document.querySelector('.screen');
    before?.before(this.wallet, this.bag, this.card);
    this.show(false, true);
  }

  show(on: boolean, force = false): void {
    if (on === this.on && !force) return;
    this.on = on;
    for (const e of [this.might, this.wallet, this.bag]) e.hidden = !on;
    this.card.hidden = true;
    this.cardT = 0;
    for (const n of [this.nMine, this.nTheirs, this.nMoney]) n.reset();
    this.shareNow = -1;
  }

  /** A car: both of them come in from their side. */
  versus(o: { title: string; sub: string; mine: number; theirs: number; face: string }): void {
    this.cTitle.textContent = o.title;
    this.cSub.textContent = o.sub;
    this.cMine.textContent = thousands(o.mine);
    this.cTheirs.textContent = thousands(o.theirs);
    facePic(this.cFace, o.face);
    const [, word, cls] = ODDS.find(([least]) => o.mine / o.theirs >= least)!;
    this.cOdds.textContent = word;
    this.card.className = cls;
    this.card.hidden = true;
    void this.card.offsetWidth; // the animation starts over
    this.card.hidden = false;
    this.cardT = 2.5;
  }

  /** The number has grown: by how much, once, beside it. */
  grew(by: number): void {
    if (by <= 0) return;
    this.plus.textContent = `+${thousands(by)}`;
    this.might.classList.remove('up');
    void this.might.offsetWidth;
    this.might.classList.add('up');
  }

  /** What has come in, on its way into the wallet. */
  paid(by: number): void {
    const e = make('in', 'i');
    e.textContent = `${by > 0 ? '+' : '-'}${thousands(by)}`;
    if (by < 0) e.classList.add('out');
    this.wallet.append(e);
    e.addEventListener('animationend', () => e.remove());
    while (this.wallet.childElementCount > 5) this.wallet.children[1].remove();
  }

  /** Everything that has been bought, the bosses' faces in front. */
  things(list: readonly Had[], faces: readonly string[], fresh?: string): void {
    this.lidded = null;
    this.lidNow = -1;
    const won = faces.map((key) => {
      const e = make('won', 'i');
      facePic(e, key);
      return e;
    });
    const had = list.map((h) => {
      const e = make(h.id === fresh ? 'had new' : 'had', 'i');
      pic(e, 'goods.webp', h.icon, GOODS_ROWS);
      if (h.of > 1) {
        const dots = make('dots', 'u');
        for (let k = 0; k < h.of; k += 1) dots.append(make(k < h.n ? 'got' : '', 'b'));
        e.append(dots);
      }
      if (h.id === 'lid') {
        const shade = make('shade', 's');
        e.append(shade);
        this.lidded = shade;
      }
      return e;
    });
    this.bag.replaceChildren(...won, ...had);
  }

  /** Every frame. `lid` 0..1 = how far the lid is up again. */
  update(dt: number, mine: number, theirs: number, money: number, lid: number): void {
    if (!this.on) return;
    this.nMine.to(mine, dt);
    this.nTheirs.to(theirs, dt);
    this.nMoney.to(money, dt);
    const share = Math.round((mine / (mine + theirs)) * 100);
    if (share !== this.shareNow) {
      this.shareNow = share;
      this.share.style.width = `${share}%`;
      this.might.classList.toggle('behind', mine < theirs * 0.86);
    }
    if (this.lidded && Math.abs(lid - this.lidNow) > 0.02) {
      this.lidNow = lid;
      this.lidded.style.height = `${Math.round((1 - lid) * 100)}%`;
    }
    if (this.cardT > 0) {
      this.cardT -= dt;
      if (this.cardT <= 0) this.card.hidden = true;
    }
  }
}
