# 봇으로 해 보기

처음 한 번 `npx playwright install chromium`. 개발 서버(`npm run dev`, 5190)가 켜져 있으면 그걸 쓰고, 꺼져 있으면 시험 동안만 스스로 켰다가 끈다. 다른 포트는 `PORT=5300`.
게임 저장은 건드리지 않는다(`&fresh`).

```
node scripts/play/run.mjs mon 0.6 2            월요일을 실력 0.6인 봇이 두 배 속도로 (mon tue wed thu fri inf)
node scripts/play/run.mjs wed 0.7 1 400 3 "&from=boss"   중간 지점부터
node scripts/play/bal.mjs mon 2 400 "0.25,1" "0.6,2" "0.9,3"   여러 실력으로 한꺼번에
node scripts/play/day.mjs tue "new,0.3,1"     처음 하는 사람처럼 하는 봇. 안내대로만 하고 화살표를 따라간다
node scripts/play/tour.mjs tue t 0.6 8 12     8초마다 사진 12장 → artifacts/play/
node scripts/play/sibi.mjs mon "new,0.3,1"    얼마나 자주 시비가 붙는지: 먼저 덤빈 사람, 맞고 덤빈 사람, 공격, 깎인 체력
node scripts/play/perf.mjs mon 1 110          곳곳의 fps와 55 ms 넘게 멈춘 자리 (가운데 숫자 = CPU를 몇 배 느리게)
node scripts/play/start.mjs fri               첫 화면이 뜰 때 멈추는 시간
node scripts/play/spam.mjs spam danso,singer 60   점프+클릭만 하는 봇이 한 명과 싸우기. 보스는 이 봇이 못 깨야 한다 (mash = 제자리 연타, new = 초보, play = 보통)
node scripts/play/stars.mjs all              무한 열차 보스 21명을 차례로: 이긴 뒤 다음 칸으로 넘어가는지
node scripts/play/perfstars.mjs all          같은 보스들이 나올 때·화낼 때·끝날 때 화면이 멈칫하는지 (다른 일 없이 혼자 돌린다)
node scripts/play/trace.mjs king             그 보스와 싸우는 동안 무엇이 느렸는지 이름까지
node scripts/play/cars.mjs 1 200 0.8 4 34    무한 열차의 칸을 하나씩 200초 동안: 끝나지 않는 칸이 있으면 누가 어디 서 있는지 찍는다
node scripts/play/sit.mjs fri early          마지막 보스를 이기자마자 앉아도 하루가 끝나는지 (fri mon, stay up early)
node scripts/play/seen.mjs "&day=inf" inf 400 0.9 5   봇이 하면서 장면(카메라 컷)마다 주인공이 가려진 비율 → 많이 가려진 것은 artifacts/seen/에 사진
node assets_src/worlds/check.mjs             지도에서 두 면이 겹쳐 깜빡이는 곳, 글자가 가려진 간판 (굽기 전에)
node scripts/play/holes.mjs tue               여덟 방향을 둘러보며 새까만 구멍(벽이 빠진 곳) 찾기 → artifacts/holes/
node scripts/play/sound.mjs mon               한 판의 소리를 그대로 녹음 → artifacts/sound/ (ffmpeg 필요)
```

- `day.mjs`는 쓰러지면 이어서 하고, 끝나면 쓰러진 횟수와 무엇에 맞았는지 찍는다. 14초 넘게 못 나간 자리는 `STUCK`으로 나온다. `TRACE=5`를 앞에 붙이면 5초마다 자리를 찍는다. 야근 모드는 `"new,0.3,1,&late=1"`.
- 주소 옵션(`?day=` `?from=` `?fresh`)과 봇이 쓰는 콘솔 도구는 개발 서버와 `vite build --mode test`에만 있다. 공개용 빌드에는 없다.
- 수요일은 `run.mjs`를 속도 1로 돌린다. 두 배로 돌리면 봇이 우산 앞 상자를 못 올라갈 때가 있다(사람이 하는 속도에서는 올라간다).
