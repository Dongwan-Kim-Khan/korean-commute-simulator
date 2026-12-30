/**
 * What is written when somebody big turns up: the line over it, and the name. Always an everyday thing, 의, and a name
 * from far away, meant dead seriously. All of them are made up. The letters are cut out of the font by
 * assets_src/fonts.py: run it after changing anything here.
 */
export type Star = 'danso' | 'singer' | 'chief' | 'bike' | 'trunk' | 'soup' | 'bed'
  | 'king' | 'box' | 'hang' | 'spin' | 'green' | 'quiz' | 'sun' | 'ham' | 'horn' | 'janggi' | 'split' | 'pizza' | 'pen' | 'duck' | 'moto' | 'couple';
export const STARS: Record<Star, { over: string; name: string }> = {
  danso: { over: '1호선 단소 살인마', name: '단소의 제임스' },
  singer: { over: '지금 열 번째 곡', name: '유선 마이크의 안토니오' },
  chief: { over: '수평적인 조직문화', name: '결재판의 스티브' },
  bike: { over: '출근 시간 휴대 금지', name: '접이식의 로빈' },
  trunk: { over: '공항 가는 길', name: '28인치의 안젤라' },
  soup: { over: '객실 내 취식 금지', name: '국물의 세바스찬' },
  bed: { over: '막차 한 줄 전세', name: '7인석의 엘리자베스' },
  // the bosses of the endless train
  king: { over: '1호선의 마지막 왕', name: '금박지의 아서' },
  box: { over: '취급주의 기사단', name: '택배 상자의 랜슬롯' },
  hang: { over: '중력 파업 중', name: '손잡이의 피터' },
  spin: { over: '객실 바닥 청소 중', name: '헤드스핀의 브루노' },
  green: { over: '오늘의 날씨', name: '크로마키의 다니엘' },
  quiz: { over: '못 맞히면 못 지나감', name: '넌센스 퀴즈의 에드워드' },
  sun: { over: '온몸이 해를 봄', name: '해바라기의 빈센트' },
  ham: { over: '목줄은 했음', name: '햄스터 산책의 프란체스코' },
  horn: { over: '종점이 가까웠다', name: '확성기의 루치아노' },
  janggi: { over: '훈수 사절', name: '장기판의 카스파로' },
  split: { over: '두 자리는 기본', name: '180도의 장클로드' },
  pizza: { over: '닫히는 문에 끼인', name: '피자 한 판의 마르게리타' },
  pen: { over: '최종_진짜최종_v37', name: '빨간 펜의 데이비드' },
  duck: { over: '제설 말고 제작 중', name: '눈오리 집게의 스벤' },
  moto: { over: '손수 제작', name: '빨간 박스의 발렌티노' },
  couple: { over: '한쪽씩 나눠 듣는 중', name: '유선 이어폰의 로미오와 줄리엣' },
};
/** Not somebody but everybody (zones/train/Crush.ts). */
export const CROWD = { over: '뒤에서 밀고 들어오는', name: '퇴근 인파' };
/** When it is over. */
export const DONE = '참교육 완료';
