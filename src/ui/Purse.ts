import { won } from '../game/Campaign';

/** In the store, top left: what is in the wallet, and what the things in the basket come to. */
export class Purse {
  private readonly box = document.createElement('div');
  private readonly money = document.createElement('b');
  private readonly sum = document.createElement('span');
  private shown = -1;
  private due = -1;

  constructor() {
    this.box.id = 'purse';
    this.box.hidden = true;
    this.box.append(this.money, this.sum);
    const card = document.querySelector('.screen');
    if (card) card.before(this.box);
    else document.getElementById('app')?.append(this.box);
  }

  show(on: boolean): void {
    this.box.hidden = !on;
    this.shown = -1;
    this.due = -1;
  }

  /** Every frame: the number runs to where it belongs. */
  update(money: number, due: number, dt: number): void {
    if (this.box.hidden) return;
    const from = this.shown < 0 ? money : this.shown;
    const next = Math.abs(money - from) < 60 ? money : from + (money - from) * (1 - Math.exp(-dt * 7));
    if (next !== this.shown) {
      this.shown = next;
      this.money.textContent = won(Math.round(next / 100) * 100 === Math.round(money / 100) * 100 ? money : Math.round(next / 100) * 100);
    }
    if (due !== this.due) {
      this.due = due;
      this.sum.textContent = due > 0 ? `-${won(due)}` : '';
    }
  }
}
