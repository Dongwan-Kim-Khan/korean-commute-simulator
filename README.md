<p align="center">
  <a href="https://korean-commute-simulator.pages.dev"><img src="./public/og.jpg" width="100%" alt="뒤로 좀 들어가세요. 버스 손잡이에 매달린 게임 로고 옆에서 패딩 입은 승객들이 앞문 쪽을 막고 이쪽을 쳐다보고, 플레이어가 그 앞에 주먹을 들고 선 1인칭 게임 화면."></a>
</p>

<p align="center">
  <b>퇴근길 빌런들 참교육하고 집에 가는 1인칭 3D 게임</b>이에요.<br>
  새치기, 스피커폰 통화, 백팩 거북이, 도를 아십니까, 2차 가자… 빌런 68종을 지나야 집이에요.
</p>

<p align="center">
  <a href="https://korean-commute-simulator.pages.dev"><b>바로 퇴근하기 &rarr; korean-commute-simulator.pages.dev</b></a><br>
  설치할 것 없이 브라우저에서 열면 돼요. 폰에서도 돼요. 소리를 켜 주세요.
</p>

<p align="center">
  <img src="./assets/readme/play.webp" width="100%" alt="실제 게임 화면. 버스 정류장에서 새치기하는 사람들을 날아차기로 한 번에 쓰러뜨려 '스트라이크'가 뜨고, 비 오는 먹자골목에서 한 명을 차고, 지하철에서 넥타이를 머리에 묶으며 각성해 앞사람을 때려눕히고, 해바라기 탈을 쓴 보스를 박치기로 날려 '참교육 완료'가 뜬다.">
</p>

## 요일마다 퇴근길이 달라요

<p align="center">
  <img src="./assets/readme/days.webp" width="100%" alt="여섯 판의 실제 화면. 월: 버스 타고 지하철. 화: 야근하는 사무실, 정원 8명 승강기에 9명. 수: 회식 끝난 먹자골목. 목: 폭설 온 언덕길을 고무 대야로 내려가기. 금: 막차. 무한: 끝없는 무한 열차, 칸마다 나와 상대의 전투력이 보인다.">
</p>

금요일까지 집에 가면 무한 열차가 열려요. 칸마다 상대가 세지고, 네 칸마다 보스가 나와요.

<p align="center">
  <img src="./assets/readme/bosses.webp" width="100%" alt="무한 열차 보스 21명이 이름과 함께 등장하는 화면. 단소의 제임스, 금박지의 아서, 택배 상자의 랜슬롯, 손잡이의 피터, 해바라기의 빈센트, 햄스터 산책의 프란체스코, 피자 한 판의 마르게리타 등.">
</p>

## 조작

| 키 | 하는 일 |
|---|---|
| WASD · 마우스 | 이동 · 시점 |
| 클릭 | 공격. 꾹 누르면 가방 풀스윙 |
| Space | 점프. 손잡이 밑에서는 매달리기 |
| Shift | 달리기, 옆으로 피하기 |
| Q | 부장님 총 |
| ESC | 멈춤 |

폰에서는 왼쪽 스틱으로 걷고, 오른쪽 큰 단추로 싸워요. 단추가 그때 필요한 것(공격, 반격, 회피)으로 바뀌어요. 점프는 그 옆 작은 단추예요. 화면을 끌면 둘러봐요.

머리 위에 노란 `!`가 뜰 때 클릭하면 반격이에요. 기술 13가지는 게임 안 **연습 칸**에서 해 볼 수 있어요.

## 직접 띄우기

Node.js 22 이상이 필요해요.

```bash
npm install
npm run dev      # http://127.0.0.1:5190
npm run build    # dist/ 를 아무 정적 호스팅에 올리면 돼요
```

## 들여다보기

- 사람, 건물, 물건은 전부 코드로 만든 모양이에요. 3D 모델 파일이 없어서 지도 여섯 개를 다 합쳐도 3MB가 안 돼요.
- `src/game/cast/` 빌런이 한 명씩 들어 있어요. 하는 짓, 공격, 대사까지요.
- `assets_src/worlds/` 지도를 짓는 코드예요. 간판과 조명까지 미리 계산해서 `public/worlds/`에 넣어요.
- `scripts/play/` 사람 대신 게임을 해 보는 봇이에요. 끝까지 깰 수 있는지, 끊기는 데가 없는지 봐요.

## 쓴 것과 라이선스

- 코드: [MIT](LICENSE)
- [three.js](https://threejs.org), 처음 뼈대로 쓴 [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) (MIT)
- 소리: Freesound의 CC0 녹음 38개 · 음악: Google Flow Music(AI 작곡)
- 글꼴: Pretendard, Noto Serif KR, Black Han Sans (SIL OFL 1.1)

녹음한 사람 이름까지 전부 [`public/licenses.txt`](public/licenses.txt)에 있어요.

## 만든 사람

[@dongwan.zip](https://www.instagram.com/dongwan.zip/)
