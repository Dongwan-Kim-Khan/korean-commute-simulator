/** What to press, as pictures: a mouse or a key that shows how (once, again and again, held down). The name stays in it for readers. */
interface Key {
  name: string;
  /** Drawn as a mouse instead of a key. */
  mouse?: boolean;
  how?: 'tap' | 'mash' | 'hold';
  /** Written beside it. */
  note?: string;
}
const KEYS: Record<string, Key> = {
  hit: { name: '클릭', mouse: true, how: 'tap' },
  mash: { name: '클릭', mouse: true, how: 'mash', note: '연타' },
  hold: { name: '클릭', mouse: true, how: 'hold', note: '꾹' },
  jump: { name: 'Space', how: 'tap' },
  jumps: { name: 'Space', how: 'mash', note: '연타' },
  hang: { name: 'Space', how: 'hold', note: '꾹' },
  run: { name: 'Shift' },
  gun: { name: 'Q' },
  side: { name: 'Shift+옆' },
  dodge: { name: 'Shift', how: 'tap' },
  steer: { name: 'A D' },
  fwd: { name: 'W' },
  back: { name: 'S' },
  left: { name: 'A' },
  right: { name: 'D' },
};
const MOUSE = '<svg viewBox="0 0 26 36" aria-hidden="true"><rect x="2" y="2" width="22" height="32" rx="11" fill="#fdf8ef" stroke="#1d1a24" stroke-width="2.6"/><path class="lmb" d="M13 3.3V15H3.3V13A9.7 9.7 0 0 1 13 3.3Z"/><path d="M13 3v12M3 15h20" stroke="#1d1a24" stroke-width="2" fill="none"/></svg>';

function key(k: Key): Node[] {
  const e = document.createElement('kbd');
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

/** Writes `text` into `to`; {jump} {hit} {run}… become keys. */
export function words(to: HTMLElement, text: string): void {
  to.replaceChildren();
  for (const part of text.split(/(\{\w+\})/)) {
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
