import { VILLAIN_INFO, type VillainKind } from '../entities/Npc';
import type { DayId } from './Campaign';
import type { VillainDef } from './cast/def';
import { VILLAINS, type VillainId } from './villains';

/** One page of the book of villains. */
export interface Page {
  key: string;
  name: string;
  /** What they do, and what works. */
  text: string;
  /** The day they are met first. */
  day: DayId;
}

/** On which day each of them turns up first, in that order (WHO=1 node scripts/play/day.mjs prints who came). */
const NAMED: Record<VillainId, DayId> = {
  cutin: 'mon', group: 'mon', jam: 'mon', iced: 'mon', loud: 'mon', turtle: 'mon', exit: 'mon', getoff: 'mon', flyer: 'mon', dao: 'mon', sticker: 'mon', smoke: 'mon', kick: 'mon',
  stair: 'mon', cardless: 'mon', early: 'mon', nail: 'mon', dumpling: 'mon', pullup: 'mon', claim: 'mon', danso: 'mon',
  keyboard: 'tue', meeting: 'tue', errand: 'tue', snitch: 'tue', coffee: 'tue', hallcall: 'tue', smalltalk: 'tue', threewide: 'tue', allfloors: 'tue', doorbtn: 'tue', cart: 'tue',
  round2: 'tue', tout: 'wed', cabber: 'wed', tambour: 'wed', singer: 'wed',
  shorts: 'fri', hiker: 'fri', stream: 'fri', rush: 'fri', bike: 'fri', trunk: 'fri', soup: 'fri', bed: 'fri',
  king: 'fri', box: 'fri', hang: 'fri', spin: 'fri', green: 'fri', quiz: 'fri', sun: 'fri', ham: 'fri', horn: 'fri', janggi: 'fri', split: 'fri', pizza: 'fri', pen: 'fri', duck: 'fri', moto: 'fri', couple: 'fri',
};
/** The ones without a name of their own. */
const PLAIN: [VillainKind, DayId, string][] = [
  ['boss', 'tue', '퇴근한 사람을 찾아온다'],
  ['thrower', 'wed', '손에 든 걸 던진다. 가까이 왔을 때 차면 그대로 돌아간다'],
  ['shover', 'thu', '두 손으로 민다. 밀려나면 뒤를 조심'],
  ['swinger', 'thu', '가방을 멘 채 한 바퀴 돈다. 가까이 있으면 다 맞는다. 뛰어넘거나 멀어진다'],
  ['clinger', 'thu', '팔을 붙잡고 안 놔준다. 치기를 여러 번 눌러 뿌리친다'],
  ['shoulder', 'thu', '좁지도 않은데 어깨로 밀고 간다. 붉은 느낌표가 뜨면 비키거나 받아친다'],
  ['umbrella', 'fri', '긴 우산으로 찌른다. 멀리서도 닿는다'],
];

/** How somebody is written down: by the name everybody knows them by, or by what they did. */
export const pageKey = (kind: VillainKind, who: string | null): string => (who ? `v:${who}` : kind);

const ORDER: DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
export const BOOK: Page[] = [
  ...(Object.keys(NAMED) as VillainId[]).map((id) => {
    const d: VillainDef = VILLAINS[id];
    return { key: `v:${id}`, name: d.name, text: d.page, day: NAMED[id] };
  }),
  ...PLAIN.map(([k, day, text]) => ({ key: k, name: VILLAIN_INFO[k].name, text, day })),
].sort((a, b) => ORDER.indexOf(a.day) - ORDER.indexOf(b.day));
