import { copyText } from './Share';

/** What a phone gets instead of the game: where to play it, and the address to send to oneself. */
export function laptopOnly(): void {
  const at = `${location.origin}/`;
  const b = document.getElementById('laptop-copy');
  const where = document.getElementById('laptop-at');
  if (where) where.textContent = location.host;
  b?.addEventListener('click', () => void copyText(at).then((ok) => {
    b.textContent = ok ? '복사했습니다' : '아래 주소를 노트북에서 여세요';
  }));
}
