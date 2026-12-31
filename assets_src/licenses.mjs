// Writes public/licenses.txt: everything in the game that somebody else has made.   node assets_src/licenses.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const name = /name: '([^']+)'/.exec(readFileSync(new URL('src/site.ts', root), 'utf8'))[1];
const three = JSON.parse(readFileSync(new URL('node_modules/three/package.json', root), 'utf8')).version;
const mit = readFileSync(new URL('node_modules/three/LICENSE', root), 'utf8').trim();
const sounds = new Map();
for (const f of Object.values(JSON.parse(readFileSync(new URL('public/audio/CREDITS.json', root), 'utf8')).files)) for (const s of f.sources) sounds.set(s.source, s);
writeFileSync(new URL('public/licenses.txt', root), `${name}

three.js ${three}
https://threejs.org

${mit}


threejs-game-skills (처음 뼈대로 쓴 파일 몇 개)
https://github.com/majidmanzarpour/threejs-game-skills
Copyright (c) 2026 Majid Manzarpour
The MIT License (위와 같은 글)


Pretendard (간판 그림에 쓴 글꼴)
https://github.com/orioncactus/pretendard
Copyright (c) 2021, Kil Hyung-jin, with Reserved Font Name Pretendard.
SIL Open Font License, Version 1.1. https://openfontlicense.org


Noto Serif KR (이름 글꼴, 쓰는 글자만 남김)
https://github.com/notofonts/noto-cjk
© 2017-2023 Adobe (http://www.adobe.com/).
SIL Open Font License, Version 1.1. https://openfontlicense.org


Black Han Sans (첫 화면 글꼴, 쓰는 글자만 남김. 로고도 이 글꼴에서 시작해 다시 그림)
https://github.com/zesstype/Black-Han-Sans
Copyright 2015 The Black Han Sans Project Authors
SIL Open Font License, Version 1.1. https://openfontlicense.org


음악
Google Flow Music


소리: Freesound, CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

${[...sounds.values()].sort((a, b) => a.author.localeCompare(b.author)).map((s) => `${s.author}\n  ${s.title}\n  ${s.source}`).join('\n')}
`);
console.log(sounds.size, 'recordings');
