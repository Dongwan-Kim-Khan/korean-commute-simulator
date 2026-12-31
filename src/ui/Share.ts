import { SITE } from '../site';

/** What is told about a run. */
export interface RunCard {
  /** 김 대리 · 월요일 */
  head: string;
  title: string;
  stars: { text: string; got: boolean }[];
  /** As on the receipt. */
  lines: string[];
  /** A word and its figure. */
  figures: [string, string][];
  /** The whole run in one line, for the message that goes with the picture. */
  words: string;
  /** The last thing the player saw. */
  scene: HTMLCanvasElement | null;
}

const W = 1080;
const H = 1350;
/** The scene fills the picture down to here, the receipt lies over its lower edge. */
const SCENE = 900;
const INK = '#23201c';
const SANS = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', system-ui, sans-serif";
const PAPER = `ui-monospace, 'D2Coding', 'Consolas', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', monospace`;

const link = (): string => `${window.location.origin}${window.location.pathname}`.replace(/\/(index\.html)?$/, '');
/** The address without its scheme, as people write it down. */
const address = (): string => link().replace(/^https?:\/\//, '');

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 === 0 ? r : r * 0.45;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}

/** Smaller letters rather than a second line. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, width: number): void {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${family}`;
    s -= 2;
  } while (s > 20 && g.measureText(text).width > width);
}

function paint(g: CanvasRenderingContext2D, c: RunCard): void {
  const dusk = g.createLinearGradient(0, 0, 0, H);
  dusk.addColorStop(0, '#26365c');
  dusk.addColorStop(0.55, '#7a4f68');
  dusk.addColorStop(1, '#14121f');
  g.fillStyle = dusk;
  g.fillRect(0, 0, W, H);
  if (c.scene) {
    const k = Math.max(W / c.scene.width, SCENE / c.scene.height);
    const w = c.scene.width * k;
    const h = c.scene.height * k;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, SCENE);
    g.clip();
    g.drawImage(c.scene, (W - w) / 2, (SCENE - h) / 2, w, h);
    g.restore();
    const down = g.createLinearGradient(0, SCENE - 420, 0, SCENE);
    down.addColorStop(0, 'rgba(20, 18, 31, 0)');
    down.addColorStop(1, '#14121f');
    g.fillStyle = down;
    g.fillRect(0, SCENE - 420, W, H - SCENE + 420);
  }

  // the sign of the bus
  g.fillStyle = '#0d0703';
  g.shadowColor = 'rgba(0, 0, 0, 0.55)';
  g.shadowBlur = 36;
  g.shadowOffsetY = 12;
  g.beginPath();
  g.roundRect(60, 54, W - 120, 138, 14);
  g.fill();
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.strokeStyle = '#2a160a';
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = '#ffa726';
  g.shadowColor = 'rgba(255, 140, 20, 0.75)';
  g.shadowBlur = 22;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fit(g, SITE.name, 900, 84, SANS, W - 220);
  g.fillText(SITE.name, W / 2, 126);
  g.shadowBlur = 0;

  // the receipt: as long as what is on it
  const x0 = 130;
  const x1 = W - 130;
  const pad = 46;
  const row = 58;
  const height = pad + 44 + 96 + (c.stars.length > 0 ? c.stars.length * row + 14 : 0) + c.lines.length * 52 + 18 + 26 + c.figures.length * row + pad;
  const y0 = H - 104 - height;
  const y1 = H - 104;
  g.save();
  g.translate(W / 2, (y0 + y1) / 2);
  g.rotate(-0.014);
  g.translate(-W / 2, -(y0 + y1) / 2);
  g.fillStyle = '#fbf8f1';
  g.shadowColor = 'rgba(0, 0, 0, 0.5)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 14;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y0);
  const teeth = 20;
  for (let i = 0; i <= teeth; i += 1) g.lineTo(x1 - ((x1 - x0) * i) / teeth, y1 + (i % 2 === 0 ? 0 : -16));
  g.closePath();
  g.fill();
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  const L = x0 + pad;
  const R = x1 - pad;
  const dash = (y: number): void => {
    g.strokeStyle = '#9a948a';
    g.lineWidth = 2;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(L, y);
    g.lineTo(R, y);
    g.stroke();
    g.setLineDash([]);
  };
  let y = y0 + pad;
  g.fillStyle = '#6a655c';
  fit(g, c.head, 500, 32, PAPER, R - L);
  g.fillText(c.head, W / 2, y);
  y += 32;
  dash(y);
  y += 58;
  g.fillStyle = INK;
  fit(g, c.title, 900, 68, PAPER, R - L);
  g.fillText(c.title, W / 2, y);
  y += 50;
  if (c.stars.length > 0) {
    y += 14;
    for (const s of c.stars) {
      y += row / 2;
      g.fillStyle = s.got ? '#f0a90a' : '#d8d0bd';
      star(g, L + 22, y, 23);
      g.fillStyle = s.got ? INK : '#8f887a';
      g.textAlign = 'left';
      fit(g, s.text, 800, 38, PAPER, R - L - 64);
      g.fillText(s.text, L + 62, y + 2);
      y += row / 2;
    }
  }
  g.fillStyle = INK;
  g.textAlign = 'left';
  for (const l of c.lines) {
    y += 26;
    fit(g, l, 500, 34, PAPER, R - L);
    g.fillText(l, L, y + 6);
    y += 26;
  }
  y += 24;
  dash(y);
  y += 20;
  for (const [word, figure] of c.figures) {
    y += row / 2;
    g.textAlign = 'right';
    fit(g, figure, 900, 40, PAPER, (R - L) * 0.62);
    const taken = g.measureText(figure).width;
    g.fillText(figure, R, y);
    g.textAlign = 'left';
    fit(g, word, 500, 36, PAPER, R - L - taken - 24);
    g.fillText(word, L, y);
    y += row / 2;
  }
  g.restore();

  g.fillStyle = '#fff';
  g.textAlign = 'center';
  fit(g, address(), 800, 40, SANS, W - 160);
  g.fillText(address(), W / 2, H - 48);
}

async function draw(c: RunCard): Promise<File | null> {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g || typeof g.roundRect !== 'function') return null;
  paint(g, c);
  const blob = await new Promise<Blob | null>((done) => cv.toBlob(done, 'image/jpeg', 0.9));
  return blob && new File([blob], '퇴근길.jpg', { type: 'image/jpeg' });
}

/**
 * A finished run as a picture, for friends. A phone hands it to its own share sheet; where there is none (a computer,
 * some app browsers) the picture is shown instead, to be kept or photographed.
 */
export class Share {
  private card: RunCard | null = null;
  private making: Promise<File | null> | null = null;
  private made: File | null = null;
  private url = '';

  /** Another run has ended. The picture is made a little later, when the receipt is up: the share sheet only opens right after a tap. */
  ready(card: RunCard): void {
    this.card = card;
    this.making = null;
    this.made = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = '';
    window.setTimeout(() => {
      if (this.card === card) void this.file();
    }, 1200);
  }

  private file(): Promise<File | null> {
    const card = this.card;
    if (!card) return Promise.resolve(null);
    this.making ??= draw(card)
      .catch(() => null)
      .then((f) => {
        if (this.card === card) this.made = f;
        return f;
      });
    return this.making;
  }

  get words(): string {
    return this.card?.words ?? SITE.name;
  }

  /** True: the phone has taken it (or the player thought better of it). False: show the picture. */
  async send(): Promise<boolean> {
    if (typeof navigator.share !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return false;
    const file = this.made ?? (await this.file());
    const picture: ShareData | null = file ? { files: [file], text: `${this.words}
${link()}` } : null;
    try {
      await navigator.share(picture && navigator.canShare?.(picture) ? picture : { text: this.words, url: link() });
      return true;
    } catch (e) {
      return (e as Error).name === 'AbortError';
    }
  }

  /** The picture to show on the page. */
  async picture(): Promise<string | null> {
    const file = this.made ?? (await this.file());
    if (file && !this.url) this.url = URL.createObjectURL(file);
    return this.url || null;
  }

  /** Line and address on the clipboard. */
  copy(): Promise<boolean> {
    return copyText(`${this.words}\n${link()}`);
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // no clipboard here (http, an old app browser): the way it was done before there was one
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}
