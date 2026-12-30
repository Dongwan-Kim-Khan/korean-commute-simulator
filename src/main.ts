import { Game } from './game/Game';
import { laptopOnly } from './ui/laptop';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');

if (!canvas) {
  throw new Error('Missing #game-canvas element.');
}

let game: Game | null = null;
if ((window as { __PHONE__?: boolean }).__PHONE__) laptopOnly();
else try {
  game = new Game(canvas);
  game.start();
} catch (err) {
  // no WebGL (blocklisted GPU, in-app browser): say so instead of leaving a dead card reader
  console.error('game failed to start', err);
  document.getElementById('btn-start')?.classList.add('dead');
  const screen = document.querySelector('.reader-screen');
  if (screen) screen.textContent = '여기서는 안 켜집니다. 크롬이나 엣지로 열어 주세요';
}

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
