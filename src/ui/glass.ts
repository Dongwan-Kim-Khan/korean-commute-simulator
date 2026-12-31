/**
 * What a line of help says on a touch screen, where it is not what it says beside a keyboard. By its key (GameApi.hint).
 * null = nothing: the one button says it itself, right then, in the word that is written on it.
 */
export const ON_GLASS: Record<string, string | null> = {
  // the button turns into it
  struggle: null, return: null, dao: null, dansoNote: null, dansoLow: null, dansoHigh: null, yaho: null, scooter: null,
  singJump: null, singDuck: null, singLow: null, menuBoard: null, chain: null, kegs: null, cover: null, hang: null,
  // there is no choosing between moves
  mix: null,
  kick: '새치기한 사람 {hit}',
  run: '{fwd} 끝까지 밀면 뛰기',
  guard: '! 뜨면 {answer}',
  danso3: '하나, 둘, 셋에 {answer}',
  rider: '! 뜨면 {answer}',
  chairboss: '! 뜨면 {answer}',
  pullup: '멀리서 {hit}',
  padding: '롱패딩은 멀리서 {hit}',
  bowl: '뛰다가 {hit}',
  combo: '{hit} 연속으로 3번',
  bell: '빨간 버튼 앞으로',
  surf: '{mash} 빠져나오기',
  queueUp: '상자 위로 올라가기',
  gate: '문 {hit}',
  steer: '{steer} 방향  {jump} 넘기',
  roll: '{steer} 방향  {jump} 넘기',
  crush: '뒤에 온 사람 {hit}',
};
