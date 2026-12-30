import { dao } from './dao';
import { cast } from './def';
import { flyer } from './flyer';
import { kick } from './scooter';
import { smoke } from './smoke';
import { sticker } from './sticker';

/** Who is on the street. */
export const STREET_CAST = cast({
  dao,
  sticker,
  kick,
  smoke,
  flyer,
});
