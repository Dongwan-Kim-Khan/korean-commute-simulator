import { words } from './keys';

/**
 * The words and signs over the picture are the browser's to draw, and it builds the means for each kind of drawing (an
 * outline, a ring, a shadow, a gradient) when it first comes up: fifteen milliseconds a piece, up to thirteen pieces for one
 * sign. To somebody who came for the first time that was a stutter of a tenth of a second, in the very moment in which the
 * first warning went up. So all of them are drawn once as soon as the title is up, too faint to be seen: one more of them
 * with every picture, so that a click is still answered in between, and all of them are gone again a second later. (Not
 * while the world is on its way: both are made by the same thread of the browser, and one would wait for the other.)
 */
const REST = 6; // pictures with all of them on it: some of it is only made when nothing else is waiting

/** What is made while playing (Fx, Tells, HpBars, Guide, menu.toast), one of each kind. */
const MADE = `
  ${['hit', 'gun', 'strike', 'good', 'small', 'snap'].map((s, i) => `<div class="pop pop-${s}" style="left:${12 + i * 14}%;top:24%;--s:1.2;--r:${i * 5 - 12}deg">퍽!</div>`).join('')}
  ${['say', 'loud', 'think', 'driver'].map((s, i) => `<div class="bubble bubble-${s}" style="left:${16 + i * 20}%;top:40%">저기요</div>`).join('')}
  <div class="tell tell-hit" style="transform:translate(300px,300px) scale(1.12)"><i style="transform:scale(1.7)"></i><b>!</b></div>
  <div class="tell tell-hit now" style="transform:translate(400px,300px) scale(0.83)"><i style="transform:scale(1.2)"></i><b>!</b></div>
  <div class="tell tell-jump big" style="transform:translate(500px,300px)"><i style="transform:scale(2.4)"></i><b>!</b></div>
  <div class="threat threat-hit" style="transform:translate(-50%,-50%) translate(120px,80px) rotate(1.1rad)"></div>
  <div class="threat threat-side" style="transform:translate(-50%,-50%) translate(-120px,80px) rotate(-2.2rad) scale(1.3)"></div>
  <div class="hp" style="width:74.6px;--n:4;transform:translate(640.4px,300.3px)"><i class="hp-lost" style="transform:scaleX(.8)"></i><i class="hp-fill" style="transform:scaleX(.6)"></i><em data-belt="2">2</em></div>
  <div class="guide" style="transform:translate(700px,400px) rotate(.6rad)"><svg viewBox="0 0 100 100"><path d="M50 8L88 60H64V92H36V60H12Z"/></svg></div>
  <div class="toast"><b>엄마</b><span>언제 와</span></div>
  <div id="versus" class="hard"><div class="vs-side me"><div class="vs-face"></div><div class="vs-num"><small>전투력</small><b>100</b></div></div><div class="vs-mid"><b>1번째 칸</b><span>전투력</span></div><div class="vs-side them"><div class="vs-num"><small>전투력</small><b>100</b></div><div class="vs-face"></div></div><em class="vs-odds">전투력</em></div>
  <div id="run-might" class="gauge might" style="position:absolute;left:30%;top:60%;width:260px"><span>전투력</span><b class="mine">100</b><div class="tug"><u></u></div><b class="theirs">100</b></div>
  <div id="run-money"><b>1,000</b>원</div>
  <div id="run-things"><i class="won"><span class="dots"><b class="got"></b><b></b></span><span class="shade" style="height:40%"></span></i></div>`;

/** Stands in for the drawn faces: they are not here yet, and any picture will do. */
function picture(): string {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffc79a';
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fill();
  return `url(${c.toDataURL()})`;
}

/** What stands on the page and is hidden: copies of it. The same ids are fine, whoever asks for one gets the first. */
const COPIES: [id: string, text: string | null, className?: string][] = [
  ['hud', null], ['awaken', '각성'], ['target-tag', null, 'villain'], ['prompt', '앉기'], ['cue', '{left} {right} + {hit}'], ['charge', null], ['hint', '{hit} {jump}'],
  ['style', null, 'up'], ['found', null], ['boss', null, 'fury'], ['banner', null], ['qte', null, 'tap'], ['qte', null, 'mash'], ['qte', null, 'neat'], ['skip', '{hit} 넘기기'], ['rays', null],
  ['namecard', null], ['vignette', null, 'red'], ['hurt', null],
];

/** The one button of a touch screen, in each of its colours and as it waits, calls and is shown for the first time. */
const THUMBS: [className: string, text: string][] = [
  ['is-hit', '공격'], ['is-answer wait', '반격'], ['is-answer now show', '반격'], ['is-jump now', '점프'], ['is-hang wait long', '매달리기'], ['is-side now show', '회피'], ['is-duck wait', '숙이기'], ['is-push wait', '밀치기'], ['is-press now', '앉기'], ['is-hit now mash', '연타'],
];

export function rehearse(app: HTMLElement): void {
  const box = document.createElement('div');
  box.id = 'rehearsal';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;inset:0;z-index:50;overflow:hidden;opacity:0.008;pointer-events:none;color:#fff';
  box.innerHTML = MADE;
  for (const e of box.querySelectorAll<HTMLElement>('.vs-face, #run-things i')) e.style.backgroundImage = picture();
  for (const [id, text, className] of COPIES) {
    const e = document.getElementById(id)?.cloneNode(true) as HTMLElement | undefined;
    if (!e) continue;
    e.hidden = false;
    if (className) e.classList.add(className);
    if (text) words(e, text);
    for (const t of e.querySelectorAll<HTMLElement>('b, p, span')) if (!t.textContent) t.textContent = '퍽!';
    // (the title keeps some of them out of sight, a scene others, and these two are only there when something happens)
    e.style.visibility = 'visible';
    if (id === 'vignette' || id === 'hurt') e.style.opacity = '0.6';
    if (id === 'style') e.dataset.rank = '3';
    for (const bar of e.querySelectorAll<HTMLElement>('.bar i, u')) bar.style.width = '55%';
    e.querySelector('#sleep-fill')?.classList.add('low');
    if (id === 'rays') e.style.setProperty('--lines', getComputedStyle(document.getElementById('rays')!).getPropertyValue('--lines'));
    e.style.setProperty('--q', '0.4');
    e.style.setProperty('--s', '1.6');
    e.style.setProperty('--dur', '1s');
    e.style.setProperty('--c', '#ffd23f');
    box.append(e);
  }
  if (document.documentElement.classList.contains('touch')) {
    for (const [className, text] of THUMBS) {
      const e = document.getElementById('thumbs')!.cloneNode(true) as HTMLElement;
      const b = e.querySelector<HTMLElement>('#btn-act')!;
      e.style.visibility = 'visible';
      b.className = className;
      b.style.setProperty('--rest', '0.6');
      b.querySelector('b')!.textContent = text;
      box.append(e);
    }
  }
  const all = [...box.children] as HTMLElement[];
  for (const e of all) e.style.display = 'none';
  app.append(box);
  let n = 0;
  const next = (): void => {
    if (n < all.length) all[n].style.removeProperty('display');
    n += 1;
    if (n > all.length + REST) box.remove();
    else requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}
