import type { Npc } from '../entities/Npc';
import type { PersonLook } from '../entities/Person';
import type { Room } from '../world/Rooms';
import { ALLEY_CAST } from './cast/alley';
import { BUS_CAST } from './cast/bus';
import type { VillainDef } from './cast/def';
import { OFFICE_CAST } from './cast/office';
import { STREET_CAST } from './cast/street';
import { TRAIN_CAST } from './cast/train';
import { spawnFoe, type FoeOpts } from './foes';
import type { GameApi, Zone } from './zone';

/** The people everybody in Korea has met on the way home. Written down in cast/, one file per place. */
export const VILLAINS = { ...BUS_CAST, ...STREET_CAST, ...TRAIN_CAST, ...OFFICE_CAST, ...ALLEY_CAST };
export type VillainId = keyof typeof VILLAINS;

const PLAIN: Partial<PersonLook> = { mask: false, glasses: false, earphones: false, scarf: undefined, bag: undefined, lanyard: undefined, tie: undefined, hat: undefined, gloves: undefined, darkCircles: false, eyes: undefined };

let made = 0;
/** One of them, ready to fight. Everything in `opts` wins over the definition. */
export function spawnVillain(game: GameApi, zone: Zone, id: VillainId, room: Room, x: number, z: number, opts: FoeOpts = {}): Npc {
  const def: VillainDef = VILLAINS[id];
  const no = (made += 1);
  const n = spawnFoe(game, zone, def.style, room, x, z, {
    lines: def.lines, prop: def.prop, bare: !!def.dress, ...def.arm, ...opts,
    // nothing they happen to have on may hide who they are
    look: { ...(def.look || def.party ? PLAIN : null), ...def.look, ...def.party?.(no), ...opts.look },
  });
  n.who = id;
  n.label = def.name;
  n.data.no = no;
  def.dress?.(n, game);
  const f = n.f;
  if (!f) return n;
  if (def.moves) f.moves = def.moves(n, game);
  if (def.tick) f.tick = (m, dt) => def.tick!(m, game, dt);
  if (def.react) f.react = (b, m) => def.react!(b, m, game);
  if (def.brain) f.brain = (m, dt, d) => def.brain!(m, game, dt, d);
  if (def.onKo) {
    const also = f.onKo;
    f.onKo = (m) => {
      def.onKo!(m, game);
      also?.(m);
    };
  }
  return n;
}
