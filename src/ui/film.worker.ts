import { Film } from './film';

/** The other end of Front.ts: the canvas first, and from then on what the film is to do. */
let film: Film | null = null;
const port = self as unknown as { postMessage(what: string): void; onmessage: ((e: MessageEvent) => void) | null };
port.onmessage = ({ data }) => {
  if (data.canvas) film = new Film(data.canvas, (what) => port.postMessage(what));
  else if (data.load) void film?.load(data.load[0], data.load[1]);
  else if (data.play) film?.play(data.play[0], data.play[1]);
  else film?.clear();
};
