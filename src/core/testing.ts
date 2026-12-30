/**
 * The dev server, and a build made with `vite build --mode test`. Only there can the address change the game
 * (?day= ?from= ?fresh ...), and only there are the console hooks the bots drive it with.
 */
export const TESTING = import.meta.env.MODE !== 'production';

/** What the published game still reads from its address: how it is drawn, and the frame counter. */
const FOR_ALL = ['fps', 'q', 'lite'];

export function addressParams(): URLSearchParams {
  const all = new URLSearchParams(window.location.search);
  if (TESTING) return all;
  const out = new URLSearchParams();
  for (const k of FOR_ALL) {
    const v = all.get(k);
    if (v !== null) out.set(k, v);
  }
  return out;
}
