import { SITE } from '../site';
import { copyText } from './Share';

/** What a phone gets instead of the game: the game at work (index.html), and a way to get the address over to a laptop. */
export function laptopOnly(): void {
  const at = `${location.origin}/`;
  const b = document.getElementById('laptop-send');
  const where = document.getElementById('laptop-at');
  if (where) where.textContent = location.host;
  if (!b) return;
  const copy = async (): Promise<void> => {
    b.textContent = (await copyText(at)) ? '복사했습니다' : '아래 주소를 노트북에서 여세요';
  };
  // the phone's own sheet where there is one: a message to oneself, AirDrop, mail
  const sheet = typeof navigator.share === 'function';
  if (sheet) b.textContent = '노트북으로 보내기';
  b.addEventListener('click', () => {
    if (!sheet) void copy();
    else navigator.share({ title: SITE.name, url: at }).catch((e: unknown) => {
      if ((e as Error | null)?.name !== 'AbortError') void copy();
    });
  });
}
