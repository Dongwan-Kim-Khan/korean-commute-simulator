/**
 * Things that end up on the player's own face: round stickers that stay for a while, flyers across the view,
 * smoke, a camera flash. Plain DOM over the picture (under the HUD), moved with the Web Animations API, so
 * it costs nothing while there is nothing to show.
 */
export class Overlay {
  private readonly root: HTMLDivElement;
  private readonly fogEl: HTMLDivElement;
  private readonly whiteEl: HTMLDivElement;
  private readonly darkEl: HTMLDivElement;
  private darkNow = 0;
  private darkWant = 0;
  private haze = 0;
  private hazeWant = 0;
  private hazeColor = '';
  private white = 0;
  private whiteT = 0;
  private spot = 0;
  /** Stickers on the face right now. */
  stuck = 0;

  constructor(layer: HTMLElement) {
    const make = (css: string): HTMLDivElement => {
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;inset:0;pointer-events:none;${css}`;
      return d;
    };
    this.root = make('overflow:hidden;');
    this.fogEl = make('opacity:0;display:none;');
    this.whiteEl = make('opacity:0;display:none;background:radial-gradient(circle at 50% 45%,#fff 0%,#fffdf2 45%,rgba(255,250,230,.92) 100%);');
    this.darkEl = make('opacity:0;display:none;background:#05060d;');
    this.root.append(this.darkEl, this.fogEl, this.whiteEl);
    // under the words and tags of the same layer
    layer.prepend(this.root);
  }

  private spawn(css: string, html = ''): HTMLDivElement {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;pointer-events:none;${css}`;
    d.innerHTML = html;
    this.root.append(d);
    return d;
  }

  /** A round sticker lands on the view (never right in the middle) and peels off after `dur` seconds. */
  sticker(color: string, text: string, dur = 5): void {
    // round the middle, one place after the other
    const spots = [[24, 34], [73, 30], [31, 68], [68, 66], [16, 54], [83, 52], [48, 20], [50, 80]];
    const [x, y] = spots[this.spot % spots.length];
    this.spot += 3;
    const turn = ((this.spot * 37) % 50) - 25;
    const el = this.spawn(
      `left:${x + ((this.spot * 7) % 9) - 4}%;top:${y + ((this.spot * 5) % 9) - 4}%;width:23vmin;height:23vmin;margin:-11.5vmin;border-radius:50%;background:${color};` +
        'border:1vmin solid #fffdf6;box-shadow:0 1.2vmin 2.4vmin rgba(20,10,30,.35),inset -1.6vmin -1.6vmin 0 rgba(0,0,0,.1);display:flex;align-items:center;justify-content:center;' +
        "font:900 5.6vmin/1 'Pretendard Variable',Pretendard,'Malgun Gothic',sans-serif;color:#fffdf6;text-align:center;letter-spacing:-.03em;white-space:pre;",
    );
    el.textContent = text;
    this.stuck += 1;
    const t = `rotate(${turn}deg)`;
    const a = el.animate(
      [
        { transform: `${t} scale(2.3)`, opacity: 0 },
        { transform: `${t} scale(.88)`, opacity: 1, offset: 0.022 },
        { transform: `${t} scale(1)`, opacity: 1, offset: 0.04 },
        { transform: `${t} scale(1)`, opacity: 1, offset: 0.86 },
        { transform: `rotate(${turn + 14}deg) translate(3vmin,1vmin) scale(.98)`, opacity: 1, offset: 0.91 },
        { transform: `rotate(${turn + 60}deg) translate(26vmin,64vmin) scale(.8)`, opacity: 0.9 },
      ],
      { duration: dur * 1000, easing: 'ease-in' },
    );
    a.onfinish = () => {
      this.stuck = Math.max(0, this.stuck - 1);
      el.remove();
    };
  }

  /** One sheet of paper sails across the view. */
  sheet(color: string, title: string, small = '', dur = 1.5): void {
    this.spot += 1;
    const from = this.spot % 2 ? -1 : 1;
    const y = 14 + ((this.spot * 23) % 46);
    const el = this.spawn(
      `left:50%;top:${y}%;width:34vmin;height:46vmin;margin:-10vmin -17vmin;background:${color};border-radius:.8vmin;box-shadow:0 1.4vmin 3vmin rgba(20,10,30,.35);padding:2.6vmin 2vmin;box-sizing:border-box;` +
        "font:900 6.4vmin/1.05 'Pretendard Variable',Pretendard,'Malgun Gothic',sans-serif;color:#2a1f26;text-align:center;letter-spacing:-.04em;white-space:pre;",
    );
    const b = document.createElement('div');
    b.textContent = title;
    const s = document.createElement('div');
    s.textContent = small;
    s.style.cssText = 'font-size:3vmin;font-weight:700;margin-top:2vmin;letter-spacing:-.02em;line-height:1.3;';
    el.append(b, s);
    const r = ((this.spot * 31) % 40) - 20;
    const k = 60 + ((this.spot * 17) % 30);
    const a = el.animate(
      [
        { transform: `translate(${from * -110}vmin,-20vmin) rotate(${r - 50}deg) rotateY(40deg)`, opacity: 1 },
        { transform: `translate(${from * -8}vmin,2vmin) rotate(${r}deg) rotateY(-14deg)`, opacity: 1, offset: 0.3, easing: 'ease-out' },
        { transform: `translate(${from * 6}vmin,6vmin) rotate(${r + 10}deg) rotateY(18deg)`, opacity: 1, offset: 0.66, easing: 'ease-in' },
        { transform: `translate(${from * k}vmin,96vmin) rotate(${r + 80}deg) rotateY(60deg)`, opacity: 1 },
      ],
      { duration: dur * 1000 },
    );
    a.onfinish = () => el.remove();
  }

  /** Dazzled: white, clearing up over `sec` seconds. */
  blind(strength: number, sec: number): void {
    if (strength * sec < this.white * this.whiteT) return;
    this.white = strength;
    this.whiteT = sec;
    this.whiteEl.style.display = '';
    this.whiteEl.getAnimations().forEach((a) => a.cancel());
    const a = this.whiteEl.animate([{ opacity: strength }, { opacity: strength * 0.86, offset: 0.3 }, { opacity: 0 }], { duration: sec * 1000, easing: 'ease-in' });
    a.onfinish = () => {
      this.white = 0;
      this.whiteEl.style.display = 'none';
    };
  }

  /** How thick the smoke (or steam) before the eyes is this frame, 0..1. */
  fog(k: number, color = '200,200,205'): void {
    if (k > this.hazeWant) {
      this.hazeWant = k;
      if (color !== this.hazeColor) {
        this.hazeColor = color;
        this.fogEl.style.background = `radial-gradient(ellipse at 50% 52%,rgba(${color},.30) 0%,rgba(${color},.62) 46%,rgba(${color},.95) 100%)`;
      }
    }
  }

  /** The lamps are failing: how dark it is this frame, 0..1 (call it as long as it lasts). */
  dim(k: number): void {
    this.darkWant = Math.max(this.darkWant, k);
  }

  update(dt: number): void {
    const dark = this.darkWant;
    this.darkWant = 0;
    if (dark !== this.darkNow) {
      this.darkNow += (dark - this.darkNow) * (1 - Math.exp(-dt * 30));
      if (Math.abs(dark - this.darkNow) < 0.01) this.darkNow = dark;
      this.darkEl.style.display = this.darkNow > 0 ? '' : 'none';
      this.darkEl.style.opacity = this.darkNow.toFixed(3);
    }
    const want = this.hazeWant;
    this.hazeWant = 0;
    this.haze += (want - this.haze) * (1 - Math.exp(-dt * (want > this.haze ? 5 : 2.4)));
    if (this.haze < 0.01 && want === 0) {
      if (this.haze !== 0) {
        this.haze = 0;
        this.fogEl.style.display = 'none';
      }
      return;
    }
    this.fogEl.style.display = '';
    this.fogEl.style.opacity = this.haze.toFixed(3);
  }

  clear(): void {
    for (const el of [...this.root.children]) {
      if (el === this.fogEl || el === this.whiteEl || el === this.darkEl) continue;
      el.remove();
    }
    this.whiteEl.getAnimations().forEach((a) => a.cancel());
    this.whiteEl.style.display = 'none';
    this.fogEl.style.display = 'none';
    this.darkEl.style.display = 'none';
    this.darkNow = 0;
    this.darkWant = 0;
    this.haze = 0;
    this.hazeWant = 0;
    this.white = 0;
    this.stuck = 0;
  }
}
