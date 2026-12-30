import type { PersonLook } from '../../entities/Person';

/** Everything that is said on Tuesday. */
export interface Words {
  /** The one nobody goes home before. */
  boss: string;
  bossLook: Partial<PersonLook>;
  /** Out of his room, on his round, when something is odd, when he sees the player. */
  hello: string;
  gone: string;
  round: string[];
  odd: string[];
  chase: string[];
  hand: string[];
  lost: string[];
  ouch: string[];
  noise: string[];
  /** The one at the next desk. */
  mate: string;
  mateLines: string[];
  /** The one who tells on you. */
  snitch: string[];
  /** Heads over the screens: what they shout. */
  heads2: string[];
  kiosk: string;
  heads: string;
  ride: string[];
  /** In the lift. */
  enter: string[];
  liftSay: string[];
  out: string[];
  talk: string;
  bye: string;
  /** While the revolving door carries him past, a bit at a time. */
  door: string[];
  last: string;
  pile: string;
  /** What the machine by the door wants to see, and whose room it was left in. */
  card: string;
  room: string;
  /** Somebody is in his room. */
  mine: string;
}

export const WORDS: Words = {
  boss: '부장님',
  bossLook: { skin: '#eec7a2', top: '#2b3550', bottom: '#20283c', hair: '#3a3532', hairStyle: 'short', outfit: 'suit', height: 1.24, width: 1.3, tie: '#c4373a', glasses: true, shoes: '#1d1b1a', mask: false, scarf: undefined, earphones: false, phone: false, backpack: undefined, bag: undefined, hat: undefined, gloves: undefined, lanyard: '#3c6fc0' },
  hello: '김 대리 벌써 가나',
  gone: '김 대리 자리에 없네',
  round: ['다들 고생이 많아', '저녁은 김밥으로 할까', '나 신경 쓰지 말고 일들 해', '이 대리 그거 다 됐나', '요즘은 다들 빨리 가더라', '내일 아침 회의 있는 거 알지'],
  odd: ['어', '거기 누구', '김 대리인가'],
  chase: ['김 대리 어디 가나', '가방은 왜 들었어', '김 대리 잠깐만'],
  hand: ['이거 내일 아침까지', '간단한 거야', '이것만 보고 가'],
  lost: ['방금 여기 있었는데', '화장실 갔나', '코트는 있는데'],
  ouch: ['누구야', '방금 누가 찼나', '아이고 허리야'],
  noise: ['뭐야 방금', '누가 전화 좀 받아', '저 프린터 또 저러네'],
  mate: '옆자리 최 대리',
  mateLines: ['이것만 하고 가', '이것도', '아 이것까지만'],
  snitch: ['부장님 김 대리 가는데요', '김 대리 퇴근해요'],
  heads2: ['어 벌써 가요?', '김 대리 가방 멨다', '6시 1분인데?', '누구 퇴근해?', '오늘 무슨 날이에요?'],
  kiosk: '퇴근 처리되었습니다',
  heads: '김 대리 퇴근해?',
  ride: ['김 대리 거기 서', '이것만 보고 가라니까', '의자는 두고 가'],
  enter: ['같이 가지 김 대리', '계단으로 왔어', '나 아직 할 말 남았는데', '김 대리 진짜 마지막'],
  liftSay: ['이번 주말에 등산 어때', '내일 여덟 시까지 와', '집에 뭐 있어', '요즘 힘든 거 있나', '우리 때는 막차가 퇴근이었어'],
  out: ['어 어', '잠깐 나 아직', '내일 보자고'],
  talk: '나 때는 말이야',
  bye: '조심히 들어가',
  door: ['김 대', '리 내', '일 여', '덟 시', '까지', '꼭', '와야'],
  last: '김 대리 이거 어떻게 나가나',
  pile: '보고서',
  card: '사원증',
  room: '부장실',
  mine: '내 방에 누구 있나',
};

export const pick = <T,>(rng: () => number, a: readonly T[]): T => a[Math.floor(rng() * a.length)];
