import type { Game } from './game/Game';
import { Front } from './ui/Front';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');

if (!canvas) {
  throw new Error('Missing #game-canvas element.');
}

// the first picture comes alive at once; the game is nearly all of the code and comes after it
const front = new Front();
let game: Game | null = null;

/** Nothing to be started here: a word instead of a dead button. */
function sorry(err: unknown, text: string, again?: () => void): void {
  console.error('game failed to start', err);
  const button = document.getElementById('btn-start');
  const note = document.getElementById('title-note');
  if (!button || !note) return;
  note.textContent = text;
  note.hidden = false;
  if (again) {
    button.classList.remove('wait');
    button.querySelector('b')!.textContent = '다시 받기';
    button.onclick = again;
  } else button.classList.add('dead');
}

void import('./game/Game').then(
  (code) => {
    try {
      game = new code.Game(canvas, front);
      game.start();
    } catch (err) {
      // no WebGL (blocklisted GPU, in-app browser)
      sorry(err, '여기서는 안 켜집니다. 크롬이나 사파리로 열어 주세요');
    }
  },
  (err: unknown) => sorry(err, '게임을 못 받았습니다', () => window.location.reload()),
);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game?.dispose();
  });
  // files change while somebody plays: the page reloads after the run and its receipt, not in the middle
  import.meta.hot.on('vite:beforeFullReload', async () => {
    const at = (): string | undefined => (window as { __THREE_GAME_DIAGNOSTICS__?: { phase?: string } }).__THREE_GAME_DIAGNOSTICS__?.phase;
    while (at() !== undefined && at() !== 'title') await new Promise((r) => window.setTimeout(r, 700));
  });
}
