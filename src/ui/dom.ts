/** Hidden or not, written only when it is news: the same value again has the browser work the styles out again. */
export function hide(e: HTMLElement, off: boolean): void {
  if (e.hidden !== off) e.hidden = off;
}

/** Where on the picture it stands (px), without a new layout: its own transform still counts from there. */
export function place(e: HTMLElement, x: number, y: number): void {
  e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

/** A class on the app for as long as `e` is to be seen. (With `:has()` all that hangs on it is worked out again with every word that flies up.) */
export function tellUp(name: string, e: HTMLElement): void {
  const app = document.getElementById('app');
  const tell = (): void => void app?.classList.toggle(`up-${name}`, !e.hidden);
  new MutationObserver(tell).observe(e, { attributes: true, attributeFilter: ['hidden'] });
  tell();
}
