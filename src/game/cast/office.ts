import { cast } from './def';

/** Who is still at work. */
export const OFFICE_CAST = cast({
  // ---- the open-plan floor
  meeting: { name: '5분만 시간 돼요', page: '5분이 아니다. 팔을 잡히면 여러 번 차서 뿌리친다', style: 'hug', lines: ['잠깐 5분만 시간 돼요?'] },
  errand: { name: '이것만 하고 가', page: '이것만이 다섯 개다', style: 'throw', prop: 'paper', lines: ['이것만 하고 가요'] },
  keyboard: { name: '키보드 부수는 사람', page: '엔터를 주먹으로 친다. 바닥이 울릴 때 뛰어넘는다', style: 'noise', lines: ['다다다다다'] },
  snitch: { name: '이르는 사람', page: '남의 퇴근 시간을 제일 잘 안다', style: 'shove', lines: ['부장님 저기요'] },
  // ---- the corridor
  coffee: { name: '커피 여섯 잔', page: '회의실까지 한 번에 나른다. 앞은 안 보인다', style: 'shove', lines: ['뜨거워요'], look: { outfit: 'casual', top: '#c98a3c', lanyard: '#3c6fc0' } },
  hallcall: { name: '복도 통화', page: '통화하면서 걸으면 똑바로 못 간다', style: 'noise', lines: ['네 네 지금 가고 있습니다'], look: { outfit: 'suit', top: '#39435e' } },
  smalltalk: { name: '복도 한가운데 수다', page: '길 한가운데서 만나서 길 한가운데서 이야기한다', style: 'shove', lines: ['그래서 어떻게 됐어'] },
  threewide: { name: '셋이 나란히', page: '복도 폭이 딱 셋이다', style: 'shove', lines: ['점심 뭐 먹지'], look: { outfit: 'suit', top: '#50596b', lanyard: '#3c6fc0' } },
  // ---- the lift
  allfloors: { name: '전 층 누른 사람', page: '버튼에 기대서 졸았다. 모든 층에 선다', style: 'shove', lines: ['다 눌렀나 봐요'], look: { outfit: 'hoodie', top: '#6f7f92', darkCircles: true, eyes: 0.5, hairStyle: 'short' } },
  doorbtn: { name: '닫힘 버튼 연타', page: '사람이 오는 걸 보고 누른다', style: 'shove', lines: ['닫힘 닫힘 닫힘'], look: { outfit: 'suit', top: '#50596b', tie: '#3f8f8d', glasses: true } },
  cart: { name: '짐차 밀고 타기', page: '조금만 들어간다고 하고 세 명 자리를 쓴다', style: 'charge', lines: ['조금만 들어갈게요'], look: { outfit: 'uniform', top: '#3a6ea8', hairStyle: 'cap' } },
});
