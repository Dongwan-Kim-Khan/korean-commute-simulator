/** Fingers play (Game.setTouch): there are no keys, everything is the stick or a button. */
export const keyUi = { touch: false };

/** What to press, as pictures: a mouse or a key that shows how (once, again and again, held down). The name stays in it for readers. */
interface Key {
  name: string;
  /** Drawn as a mouse instead of a key. */
  mouse?: boolean;
  how?: 'tap' | 'mash' | 'hold';
  /** Written beside it. */
  note?: string;
  /** On a touch screen: the colour the button has then and the word that is on it, or the stick. */
  glass: readonly ['hit' | 'jump' | 'side' | 'stick' | '', string];
}
const KEYS: Record<string, Key> = {
  hit: { name: '클릭', mouse: true, how: 'tap', glass: ['hit', '공격'] },
  mash: { name: '클릭', mouse: true, how: 'mash', note: '연타', glass: ['hit', '연타'] },
  hold: { name: '클릭', mouse: true, how: 'hold', note: '꾹', glass: ['hit', '공격'] },
  answer: { name: '클릭', mouse: true, how: 'tap', glass: ['hit', '반격'] },
  jump: { name: 'Space', how: 'tap', glass: ['jump', '점프'] },
  jumps: { name: 'Space', how: 'mash', note: '연타', glass: ['hit', '연타'] },
  hang: { name: 'Space', how: 'hold', note: '꾹', glass: ['jump', '매달리기'] },
  run: { name: 'Shift', glass: ['', ''] },
  gun: { name: 'Q', glass: ['', ''] },
  side: { name: 'Shift+옆', glass: ['side', '회피'] },
  dodge: { name: 'Shift', how: 'tap', glass: ['side', '회피'] },
  steer: { name: 'A D', glass: ['stick', ''] },
  fwd: { name: 'W', glass: ['stick', ''] },
  back: { name: 'S', glass: ['stick', ''] },
  left: { name: 'A', glass: ['stick', ''] },
  right: { name: 'D', glass: ['stick', ''] },
};
const MOUSE = '<svg viewBox="0 0 26 36" aria-hidden="true"><rect x="2" y="2" width="22" height="32" rx="11" fill="#fdf8ef" stroke="#1d1a24" stroke-width="2.6"/><path class="lmb" d="M13 3.3V15H3.3V13A9.7 9.7 0 0 1 13 3.3Z"/><path d="M13 3v12M3 15h20" stroke="#1d1a24" stroke-width="2" fill="none"/></svg>';

function key(k: Key): Node[] {
  const e = document.createElement('kbd');
  if (keyUi.touch) {
    const [tint, word] = k.glass;
    e.className = `pill pill-${tint}${k.how === 'mash' ? ' mash' : ''}`;
    e.textContent = word;
    if (tint === 'stick') e.setAttribute('aria-label', '왼쪽 스틱');
    return [e];
  }
  if (k.how) e.classList.add(k.how);
  if (k.mouse) {
    e.classList.add('mouse');
    e.innerHTML = MOUSE;
    const s = document.createElement('span');
    s.className = 'sr';
    s.textContent = k.name;
    e.append(s);
  } else e.textContent = k.name;
  if (!k.note) return [e];
  const n = document.createElement('i');
  n.className = 'key-note';
  n.textContent = k.note;
  return [e, n];
}

/** Keys held together are one press on a touch screen, and what has no place there goes. */
function onGlass(text: string): string {
  return text
    .replace(/\{(run|gun)\}\s*/g, '')
    .replace(/\{(fwd|back|left|right|steer)\}(\s*\{(fwd|back|left|right|steer)\})+/g, '{$1}')
    .replace(/^\s*\+\s*/, '');
}

/** Writes `text` into `to`; {jump} {hit} {run}… become keys, or the button of a touch screen. */
export function words(to: HTMLElement, text: string): void {
  to.replaceChildren();
  for (const part of (keyUi.touch ? onGlass(text) : text).split(/(\{\w+\})/)) {
    const k = /^\{(\w+)\}$/.exec(part);
    const what = k ? KEYS[k[1]] : undefined;
    if (what) to.append(...key(what));
    else if (part.trim()) {
      const s = document.createElement('span');
      s.textContent = part.trim();
      to.append(s);
    }
  }
}
