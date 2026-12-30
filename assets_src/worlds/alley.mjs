import { M, World } from './kit.mjs';
import { C, m, parts } from './alley_parts.mjs';

/**
 * Wednesday: a wet night in an alley full of restaurants. The way goes along +x (in front of the barbecue
 * place, then the tents), round a corner along +z (over the heads of the queue), along +x again (claw
 * machines and neon), into a small square with a stage, and out to the main road where the taxis are.
 *
 *   a  x 0..36     z -3.7..3.7     in front of the barbecue place
 *   b  x 36..74    z -5.2..4.4     tents; a side street crosses at x 55..60
 *   c  x 74..82    z -5.2..50      the queue under umbrellas, everything to climb on along the walls
 *   d  x 82..126   z 41.5..50      claw machines, neon
 *   e  x 126..150  z 36..55        the square with the stage
 *   f  x 150..174  z 28..92        the main road
 *
 * The ground of all of it is one chunk ('floor'), drawn by the game with a mirror in it.
 */
export default function build() {
  const w = new World('alley', {
    density: 3.6,
    width: 1536,
    range: 4,
    // low clouds over a city: navy, a little pink from below
    sky: (dx, dy) => {
      const k = Math.max(0, dy);
      const low = Math.exp(-k * 3.4);
      return [0.06 + 0.085 * low, 0.07 + 0.05 * low, 0.155 + 0.075 * low];
    },
  });
  const p = parts(w);
  const { pick } = p;

  // fronts of a stretch along x: n = the side that looks to +z, s = the one that looks to -z; along z: e looks to -x, v to +x
  const n = (x, z, fn) => w.at(x, 0, z, 0, fn);
  const s = (x, z, fn) => w.at(x, 0, z, Math.PI, fn);
  const v = (x, z, fn) => w.at(x, 0, z, Math.PI / 2, fn);
  const e = (x, z, fn) => w.at(x, 0, z, -Math.PI / 2, fn);

  // ---------------------------------------------------------------- where one can walk
  const R = {};
  const room = (id, x0, x1, z0, z1) => {
    R[id] = w.room(id, x0, x1, z0, z1, 0, null, { space: 'alley' });
  };
  room('alley-1', 0, 36, -3.7, 3.7);
  room('alley-2', 36, 74, -5.2, 4.4);
  room('alley-2n', 55, 60, -17, -5.2);
  room('alley-2s', 55, 60, 4.4, 16);
  room('alley-3', 74, 82, -5.2, 50);
  room('alley-4', 82, 126, 41.5, 50);
  room('alley-5', 126, 150, 36, 55);
  room('alley-6', 150, 171, 40, 90);
  const use = (id) => {
    w.cur = R[id];
  };
  /** Something standing at (x, z) in the current room. */
  const block = (x, z, wx, wz, o = {}) => w.solid(x - wx / 2, x + wx / 2, z - wz / 2, z + wz / 2, { top: 9, stuff: 'wall', ...o });

  // ---------------------------------------------------------------- ground
  w.in('floor', () => {
    w.floor(0, 36, -3.7, 3.7, 0, m.road);
    w.floor(36, 74, -5.2, 4.4, 0, m.road);
    w.floor(55, 60, -17, -5.2, 0, m.road);
    w.floor(55, 60, 4.4, 16, 0, m.road);
    w.floor(74, 82, -5.2, 50, 0, m.road);
    w.floor(82, 126, 41.5, 50, 0, m.road);
    w.floor(126, 150, 36, 55, 0, m.slab);
    w.floor(150, 154.5, 28, 92, 0, m.slab);
    w.floor(154.5, 170, 28, 92, 0, m.road);
    w.floor(170, 174, 28, 92, 0, m.slab);
    // drain covers, manholes, words on the ground
    const drain = (x0, x1, z0, z1) => {
      w.quad([x0, 0.004, z1], [x1, 0.004, z1], [x1, 0.004, z0], [x0, 0.004, z0], M('#23262e', { pattern: 'rib', d: 1 }));
    };
    drain(0.5, 35.5, -3.62, -3.34);
    drain(36.5, 54.6, 4.02, 4.3);
    drain(60.4, 73.6, 4.02, 4.3);
    drain(82.5, 125.5, 49.62, 49.9);
    const hole = (x, z) => {
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2;
        const b = ((i + 1) / 14) * Math.PI * 2;
        w.tri([[x, 0.005, z], [x + Math.cos(b) * 0.36, 0.005, z + Math.sin(b) * 0.36], [x + Math.cos(a) * 0.36, 0.005, z + Math.sin(a) * 0.36]], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], m.dark);
      }
    };
    for (const [x, z] of [[12, 1.1], [27, -0.8], [51, 0.4], [65, 1.6], [78.4, 2.2], [93, 46.6], [112, 45]]) hole(x, z);
    w.sign(24, 0.006, 0.2, 2.6, 1.1, -Math.PI / 2, '일방통행', { style: 'floor', flat: true });
    w.sign(57.5, 0.006, -3.9, 3.4, 0.9, Math.PI, '천천히', { style: 'floor', flat: true });
    w.sign(57.5, 0.006, 3.3, 3.4, 0.9, 0, '천천히', { style: 'floor', flat: true });
    for (const [z0, z1] of [[-5.0, -4.75], [4.0, 4.25]]) for (let k = 0; k < 6; k += 1) w.quad([55.2 + k * 0.82, 0.005, z1], [55.65 + k * 0.82, 0.005, z1], [55.65 + k * 0.82, 0.005, z0], [55.2 + k * 0.82, 0.005, z0], m.cream);
    // the main road: lanes, a crossing
    for (const x of [162.1, 162.4]) w.floor(x - 0.06, x + 0.06, 28, 92, 0.006, m.yellow, { d: 0.6 });
    for (let z = 29; z < 92; z += 5) for (const x of [158.3, 166.2]) w.floor(x - 0.06, x + 0.06, z, z + 2.4, 0.006, m.cream, { d: 0.6 });
    for (let k = 0; k < 10; k += 1) w.floor(155 + k * 1.5, 155.75 + k * 1.5, 41, 44.6, 0.006, m.cream, { d: 0.6 });
    w.floor(154.4, 154.56, 28, 92, 0.012, m.sill, { d: 1 });
    w.floor(169.94, 170.1, 28, 92, 0.012, m.sill, { d: 1 });
  });

  // ================================================================ a: in front of the barbecue place
  w.in('a', () => {
    use('alley-1');
    // behind: building site, no way back
    v(0, 0, () => {
      w.wallZ(0, -3.7, 3.7, 0, 2.6, 1, m.shutterB);
      for (const x of [-3.6, -1.2, 1.2, 3.6]) w.box(x - 0.06, x + 0.06, 0, 2.75, 0, 0.1, m.steel, { small: true, skip: '-z-y' });
      w.sign(0, 1.6, 0.05, 2.0, 0.95, '+z', '공사 중\n돌아가세요', { style: 'bY' });
      for (const x of [-2.4, 2.4]) {
        w.ball(x, 2.82, 0.08, 0.12, 0.12, 0.1, m.nR, 8);
        w.glow(x, 2.82, 0.12, 1.2, '#ff4a3a', 0.4);
        w.bulb([x, 2.82, 0.3], 0.1, [46, 8, 5], { far: 6 });
      }
      w.wallZ(-3, -3.7, 3.7, 2.6, 12, 1, m.concrete);
    });
    n(8.2, -3.7, () => {
      p.grill(11);
      p.house(11, 9.6, m.brickD, { names: [['만', '화', '카', '페']], low: 0 });
      p.stack(-5.2, 3.6, [['고기', 'R', 1.15], ['껍데기', 'Y', 1.9]]);
      p.stack(5.35, 4.2, [['갈비', 'O', 1.1]]);
    });
    n(17, -3.7, () => {
      p.pub(6.4, '집에 왜 가', 'O');
      p.house(6.4, 12.3, m.tileG, { names: [['당', '구', '장']] });
      p.stack(-2.95, 3.5, [['호프', 'Y', 1.1], ['3층\n당구장', 'G', 1.0], ['헬스', 'W', 1.1]]);
      p.stack(3.0, 5.0, [['타로', 'P', 1.1]]);
    });
    n(23.6, -3.7, () => {
      w.wallZ(0, -3.3, 3.3, 0, 3.3, 1, m.tileW);
      p.glass(-2.9, 1.5, { pane: m.lit2, guests: 0.6, curtain: m.red });
      p.stairs(2.45, '2층 있어요', 'B');
      p.board(-0.6, 2.86, 4.7, 0.9, '밤샘 족발', 'R');
      p.house(6.6, 10.2, m.stucco, { names: [['댄', '스', '방']] });
      p.stack(3.05, 3.6, [['족발', 'R', 1.1], ['보쌈', 'W', 1.1], ['24시', 'Y', 0.8]]);
    });
    n(31.4, -3.7, () => {
      w.wallZ(0, -4.5, 4.5, 0, 3.3, 1, m.tileD);
      p.shutter(-4.1, -0.9);
      p.shutter(-0.6, 2.2, { mat: m.shutterB });
      w.sign(-2.4, 1.5, 0.07, 1.3, 0.6, '+z', '임대 문의', { style: 'paperred' });
      w.sign(0.8, 1.45, 0.07, 0.9, 1.0, '+z', '사장님\n퇴근\n했습니다', { style: 'paper' });
      p.vending(3.35, { paint: m.blue });
      p.house(9, 11.6, m.brick, { names: [['P', 'C', '방', '24']], low: 0 });
      p.stack(4.3, 3.6, [['피씨방', 'C', 1.9], ['고시원', 'W', 1.7]]);
      p.ac(-3.6, 3.36, 0.95);
      p.bags(-3.3, 0.62, 5);
    });
    block(34.75, -3.3, 1.1, 0.8, { top: 1.95, stuff: 'metal' });
    block(28.1, -3.15, 1.5, 0.9, { top: 0.7, stuff: 'soft', stand: false });

    s(3.6, 3.7, () => {
      w.wallZ(0, -3.5, 3.5, 0, 3.3, 1, m.concrete);
      p.shutter(-2.9, 0.4);
      p.house(7, 8.8, m.stuccoB, { low: 0 });
      p.ac(1.5, 0.04, 1.15);
      p.ac(2.6, 0.04, 1.15);
      p.ac(2.1, 0.78, 1.15);
      w.tube([1.2, 1.6, 0.1], [1.2, 3.3, 0.1], 0.05, m.steel, 6);
      w.sign(-1.3, 1.6, 0.07, 1.5, 0.62, '+z', '주차 금지', { style: 'paperred' });
      p.stack(-3.1, 3.7, [['찜닭', 'O', 1.1], ['막걸리', 'G', 1.7]]);
    });
    block(1.6, 3.4, 2.4, 0.8, { top: 1.5, stuff: 'metal' });
    s(11.2, 3.7, () => {
      p.singing(8, '별밤 노래방');
      p.house(8, 10.8, m.tileP, { names: [['별', '밤', '별']] });
      p.stack(3.85, 3.7, [['노래방', 'P', 2.3], ['타로', 'K', 0.9]]);
      p.stack(-3.75, 4.6, [['노래', 'C', 1.2]]);
    });
    s(18.9, 3.7, () => {
      p.soup(7.2);
      p.house(7.2, 9.0, m.brickY);
      p.stack(3.4, 3.5, [['국밥', 'Y', 1.2], ['24시', 'R', 0.8]]);
    });
    block(21.4, 3.17, 1.2, 0.95, { top: 1.15, stuff: 'metal' });
    s(25.8, 3.7, () => {
      p.pub(6.4, '딱 한 잔만', 'Y');
      p.house(6.4, 12.8, m.tileD, { names: [['네', '일', '샵']] });
      p.stack(3.05, 3.6, [['소주', 'G', 1.1], ['맥주', 'Y', 1.1], ['안주', 'O', 1.1]]);
    });
    s(32.6, 3.7, () => {
      w.wallZ(0, -3.4, 3.4, 0, 3.3, 1, m.tileG);
      p.shutter(-1.0, 2.9);
      p.stairs(-2.2, '전당포', 'Y');
      p.house(6.8, 9.8, m.stucco, { low: 0 });
      p.stack(3.2, 3.6, [['전당포', 'Y', 1.8], ['열쇠', 'W', 0.9]]);
      p.ac(2.2, 3.4, 0.95);
      p.crates(1.4, 0.4, [3, 2, 4]);
    });
    block(31.2, 3.25, 1.7, 0.8, { top: 1.0, stuff: 'wood', stand: false });

    // posts, wires
    p.pole(15.2, 3.32, { lamp: [0, -1.5], h: 9.4 });
    block(15.2, 3.32, 0.4, 0.4, { stuff: 'metal' });
    p.pole(27.0, -3.3, { lamp: [0, 1.4], h: 9.6 });
    block(27.0, -3.3, 0.4, 0.4, { stuff: 'metal' });
    p.wires([0, 8.4, 3.2], [15.2, 8.8, 3.3], 4);
    p.wires([15.2, 8.8, 3.3], [27, 9, -3.3], 4, 0.8);
    p.wires([27, 9, -3.3], [44, 8.8, 4.0], 4, 1.0);
    p.wires([15.2, 7.8, 3.3], [13, 6.4, -3.7], 2, 0.4);
    p.wires([27, 8, -3.3], [25, 6.2, 3.7], 2, 0.4);
    // bulbs from side to side in front of the barbecue place
    p.bulbs([2.5, 4.3, -3.6], [6.5, 4.5, 3.6]);
    p.bulbs([6.5, 4.5, 3.6], [11.5, 4.3, -3.6]);
    p.bulbs([11.5, 4.3, -3.6], [18.5, 4.6, 3.6]);

    // the gate of the alley, seen from inside and from the tents
    w.box(33.7, 34.1, 0, 5.9, -3.68, -3.38, m.red, { r: 0.04, skip: '-y' });
    w.box(33.7, 34.1, 0, 5.9, 3.38, 3.68, m.red, { r: 0.04, skip: '-y' });
    w.box(33.62, 34.18, 4.55, 5.95, -3.7, 3.7, m.dark, { r: 0.05 });
    for (const [f, x, d] of [['-x', 33.6, -1], ['+x', 34.2, 1]]) {
      w.sign(x + d * 0.012, 5.25, 0, 5.4, 1.15, f, '먹자골목', { style: 'arch' });
      w.panel([x + d * 0.04, 5.25, 0], d < 0 ? [0, 0, 2.7] : [0, 0.55, 0], d < 0 ? [0, 0.55, 0] : [0, 0, 2.7], [5.4, 3.0, 0.9], { far: 14 });
      w.glow(x + d * 0.3, 5.25, 0, 6.6, '#ffb24a', 0.22, { sy: 3 });
      for (let k = 0; k < 15; k += 1) {
        const z = -3.4 + (k * 6.8) / 14;
        w.ball(x + d * 0.02, 5.88, z, 0.05, 0.05, 0.05, k % 2 ? m.nY : m.nR, 6);
        w.ball(x + d * 0.02, 4.62, z, 0.05, 0.05, 0.05, k % 2 ? m.nR : m.nY, 6);
      }
    }
    block(33.9, -3.5, 0.4, 0.36);
    block(33.9, 3.5, 0.4, 0.36);

    // light pillars and things on the ground
    p.pillar(14.35, -3.05, '고기집', 'R', Math.PI / 2);
    block(14.35, -3.05, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.pillar(7.2, 3.1, '노래방', 'P', Math.PI / 2);
    block(7.2, 3.1, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.pillar(22.9, 3.05, '한 잔', 'Y', Math.PI / 2);
    block(22.9, 3.05, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.cat(1.6, 1.55, 3.4, Math.PI * 0.85);
    w.probe('a', 0, 36, -3.7, 3.7, 1.8);
  });

  // ================================================================ b: the tents
  w.in('b', () => {
    use('alley-2');
    w.wallX(36, -5.2, -3.7, 0, 10, 1, m.brick);
    w.wallX(36, 3.7, 4.4, 0, 9.8, 1, m.stucco);
    // north side: houses with their backs to the tents
    n(42, -5.2, () => {
      w.wallZ(0, -6, 6, 0, 3.3, 1, m.stuccoB);
      p.house(12, 11.2, m.stuccoB, { names: [['바', '둑', '학', '원']] });
      p.shutter(1.5, 5);
      p.ac(-4.8, 3.5);
      p.ac(-1.2, 3.5);
      p.stack(5.6, 3.6, [['닭발', 'R', 1.1], ['꼬치', 'O', 1.1], ['오뎅', 'Y', 1.1]]);
    });
    w.at(39.9, 0, -2.85, 0, () => p.tent(4.4, '이모네 포차'));
    block(39.9, -3.95, 4.5, 2.5, { top: 2.7, stuff: 'soft', stand: false });
    w.at(45, 0, -2.85, 0, () => p.tent(4.4, '첫차까지', { mat: m.tarpB, mat2: m.cream, menu: '오돌뼈  라면', menu2: '집 묻지 않음' }));
    block(45, -3.95, 4.5, 2.5, { top: 2.7, stuff: 'soft', stand: false });
    n(51.5, -5.2, () => {
      p.pub(7, '내일은 없다', 'P');
      p.house(7, 9.6, m.brick, { names: [['영', '어', '방']], low: 0 });
      p.stack(-3.2, 3.6, [['포차', 'O', 1.2], ['소주', 'G', 1.1]]);
      p.stack(3.3, 4.2, [['술', 'R', 0.9]]);
    });
    // south side
    s(41, 4.4, () => {
      w.wallZ(0, -5, 5, 0, 3.3, 1, m.wood);
      p.glass(-4.5, 1.4, { pane: m.lit4, guests: 0.8, e: [3.0, 1.6, 0.6] });
      p.glass(1.8, 4.5, { pane: m.lit, guests: 0.5, e: [2.8, 1.8, 0.8] });
      p.board(0, 2.84, 9, 1.1, '한 잔 더 호프', 'Y', { k: 1.1 });
      p.house(10, 10.4, m.brickD, { low: 0, names: [['피', '부', '관', '리']] });
      p.stack(4.7, 3.9, [['호프', 'Y', 1.2], ['치킨', 'R', 1.2]]);
      p.neon([[-4, 1.1, 0.1], [-3.2, 1.9, 0.1], [-2.4, 1.1, 0.1], [-4, 1.1, 0.1]], m.nPf);
    });
    s(50.4, 4.4, () => {
      p.fishShop(8.8);
      p.house(8.8, 8.9, m.tileW, { low: 0, names: [['치', '과', '의', '원']] });
      p.stack(4.25, 3.6, [['횟집', 'B', 1.3], ['조개', 'C', 1.1]]);
    });
    block(49.2, 4.0, 5.9, 0.9, { top: 1.45, stuff: 'glass', stand: 1.45 });
    // beyond the crossing
    n(64.2, -5.2, () => {
      w.wallZ(0, -4.2, 4.2, 0, 3.3, 1, m.tileD);
      p.glass(-3.8, -0.6, { pane: m.lit2, guests: 0.7, curtain: m.green });
      p.shutter(0.2, 3.7);
      p.board(-2.1, 2.84, 3.8, 0.9, '불타는 닭발', 'R');
      p.house(8.4, 12.2, m.tileD, { low: 0, names: [['기', '원', '바둑']] });
      p.stack(-4.0, 3.5, [['닭발', 'R', 1.1], ['만화방', 'Y', 1.8]]);
      p.stack(4.0, 3.7, [['족발', 'O', 1.1], ['찜질방', 'R', 1.8]]);
    });
    w.at(64.9, 0, -2.85, 0, () => p.tent(5.2, '비 오면 파전', { mat: m.red, mat2: m.cream, menu: '파전  막걸리', menu2: '안 오면 닭똥집' }));
    block(64.9, -3.95, 5.3, 2.5, { top: 2.7, stuff: 'soft', stand: false });
    n(71.2, -5.2, () => {
      w.wallZ(0, -2.8, 2.8, 0, 3.3, 1, m.brickY);
      p.stairs(-1.2, '사주 카페', 'P');
      p.vending(0.9);
      p.house(5.6, 9.4, m.brickY, { low: 0 });
      p.stack(2.4, 3.6, [['사주', 'P', 1.1], ['국수', 'W', 1.1]]);
      p.bags(2.1, 0.5, 4);
    });
    block(72.1, -4.8, 1.1, 0.8, { top: 1.95, stuff: 'metal' });
    s(63.6, 4.4, () => {
      w.wallZ(0, -3.6, 3.6, 0, 3.3, 1, m.tileW);
      p.glass(-3.2, 3.2, { pane: m.lit3, n: 5, e: [3.2, 3.5, 4.2] });
      p.board(0, 2.84, 6.8, 0.85, '새벽 편의점', 'G');
      p.house(7.2, 11.4, m.tileW, { low: 0, names: [['한', '의', '원']] });
      p.stack(3.4, 3.7, [['24', 'G', 0.9], ['택배', 'W', 1.0], ['복권', 'B', 1.1]]);
      p.awning(-3.2, 3.2, 2.45, 1.0, m.green, m.cream, { rise: 0.34 });
    });
    s(70.7, 4.4, () => {
      w.wallZ(0, -3.3, 3.3, 0, 3.3, 1, m.brick);
      p.shutter(-2.9, 0.2);
      p.glass(0.7, 2.9, { pane: m.lit, guests: 0.6, n: 2 });
      p.board(1.7, 2.84, 2.9, 0.85, '왕족발', 'R');
      p.house(6.6, 9.0, m.brick, { low: 0 });
      p.stack(-3.0, 3.6, [['곱창', 'O', 1.2], ['막창', 'R', 1.2]]);
    });

    // the side street: north arm and south arm, both end in a dark archway
    const arm = (x0, x1, z0, z1, end) => {
      w.wallX(x0, z0, z1, 0, 8.6, 1, m.brickD);
      w.wallX(x1, z0, z1, 0, 9.2, -1, m.tileD);
      const zc = (z0 + z1) / 2;
      v(x0, zc + 1.6, () => {
        p.win(0, 1.2, 1.2, 1.1, 1, { bars: true });
        p.win(3.2, 4.4, 1.3, 1.2, 2);
        p.win(0, 4.4, 1.3, 1.2, 0);
        p.ac(1.9, 0.02, 1.1);
        p.stack(-3.6, 3.4, [['배달', 'C', 1.1]]);
      });
      e(x1, zc - 1.4, () => {
        p.shutter(-1.6, 1.6, { mat: m.shutterB });
        p.win(0, 4.6, 1.4, 1.2, 1);
        p.win(-3, 4.6, 1.4, 1.2, 0);
        p.ac(-2.9, 0.02, 1.1);
        p.stack(3.4, 3.6, [['세탁', 'B', 1.1]]);
      });
      // the archway
      const d = end < zc ? 1 : -1;
      w.wallZ(end, x0, x1, 2.9, 9, d, m.concrete);
      w.wallZ(end, x0, x0 + 0.5, 0, 2.9, d, m.concrete);
      w.wallZ(end, x1 - 0.5, x1, 0, 2.9, d, m.concrete);
      w.wallZ(end - d * 3, x0, x1, 0, 3, d, M('#05060a', { glow: 1 }));
      w.wallX(x0 + 0.5, Math.min(end, end - d * 3), Math.max(end, end - d * 3), 0, 2.9, 1, m.dark);
      w.wallX(x1 - 0.5, Math.min(end, end - d * 3), Math.max(end, end - d * 3), 0, 2.9, -1, m.dark);
      w.sign((x0 + x1) / 2, 3.35, end + d * 0.03, 3.2, 0.6, d > 0 ? '+z' : '-z', '오토바이 조심', { style: 'bY' });
      w.panel([(x0 + x1) / 2, 3.35, end + d * 0.06], d > 0 ? [1.6, 0, 0] : [0, 0.3, 0], d > 0 ? [0, 0.3, 0] : [1.6, 0, 0], C.Y, { far: 9 });
      w.bulb([(x0 + x1) / 2, 4.6, zc], 0.12, [90, 62, 34], { far: 11 });
    };
    arm(55, 60, -17, -5.2, -17);
    arm(55, 60, 4.4, 16, 16);
    use('alley-2n');
    p.crates(55.5, -8.6, [2, 3], Math.PI / 2);
    block(55.5, -8.6, 0.8, 1.2, { top: 0.9, stuff: 'wood' });
    p.cat(55.5, 0.9, -8.9, 1.2);
    use('alley-2s');
    p.bags(59.3, 9.2, 5);
    block(59.4, 9.2, 0.9, 1.4, { top: 0.6, stuff: 'soft', stand: false });
    use('alley-2');

    p.pole(54.4, 4.0, { lamp: [1.2, -1.0], h: 9.2, y: 5.6 });
    block(54.4, 4.0, 0.4, 0.4, { stuff: 'metal' });
    p.pole(60.6, -4.7, { lamp: [-1.0, 1.4], h: 9.4, y: 5.5 });
    block(60.6, -4.7, 0.4, 0.4, { stuff: 'metal' });
    // the round mirror of the crossing
    w.cyl(60.7, 3.95, 0, 3.0, 0.05, m.orange, 8);
    w.at(60.7, 2.9, 3.9, Math.PI * 1.25, () => {
      w.tube([0, 0, 0], [0, 0, 0.06], 0.46, m.orange, 16, { step: 9 });
      p.disc(0, 0, 0.065, 0.4, m.lit3, 16);
    });
    block(60.7, 3.95, 0.3, 0.3, { stuff: 'metal' });
    p.wires([44, 8.8, 4.0], [54.4, 8.6, 4.0], 4);
    p.wires([54.4, 8.6, 4.0], [60.6, 8.8, -4.7], 4, 0.6);
    p.wires([60.6, 8.8, -4.7], [74, 8.8, -2], 4, 0.8);
    p.wires([54.4, 7.6, 4.0], [47, 6.2, -5.2], 2, 0.5);
    p.bulbs([37, 4.6, -5.0], [42, 4.6, 4.2], { sag: 0.7 });
    p.bulbs([42, 4.6, 4.2], [48, 4.7, -5.0], { sag: 0.7 });
    p.bulbs([48, 4.7, -5.0], [54, 4.9, 4.2], { sag: 0.7 });
    p.bulbs([61, 4.9, 4.2], [66, 4.6, -5.0], { sag: 0.7 });
    p.bulbs([66, 4.6, -5.0], [73, 4.8, 4.2], { sag: 0.7 });
    p.pillar(47.2, -2.55, '포차', 'O', Math.PI / 2);
    block(47.2, -2.55, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.pillar(60.9, -2.3, '닭발', 'R', Math.PI / 2);
    block(60.9, -2.3, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    w.probe('b', 36, 74, -5.2, 4.4, 1.9);
    w.probe('b2', 55, 60, -17, 16, 2.4);
  });

  // ================================================================ c: the corner and the queue
  w.in('c1', () => {
    use('alley-3');
    // the end of the view from the tents: the biggest sign in the street, pointing the wrong way
    e(82, -0.4, () => {
      w.wallZ(0, -4.8, 4.8, 0, 3.4, 1, m.black, [[-1.5, 1.5, 0, 2.6]]);
      for (const q of [-1, 1]) w.wallX(q * 1.5, -2.2, 0, 0, 2.6, -q, m.tileP);
      w.wallZ(-2.2, -1.5, 1.5, 0, 2.6, 1, m.tileP);
      w.ceil(-1.5, 1.5, -2.2, 0, 2.6, m.dark);
      w.floor(-1.5, 1.5, -2.2, 0, 0.01, m.red);
      w.bulb([0, 2.2, -1.2], 0.14, [190, 40, 130], { far: 9 });
      for (let k = 0; k < 4; k += 1) {
        // up one side, over the door and down the other: nothing across the floor
        const [a, t] = [1.62 + k * 0.12, 2.72 + k * 0.12];
        p.neon([[-a, 0.05, 0.05], [-a, t, 0.05], [a, t, 0.05], [a, 0.05, 0.05]], [m.nP, m.nV, m.nC, m.nB][k], 0.026);
      }
      w.wallZ(0, -4.8, 4.8, 3.4, 14, 1, m.tileD);
      w.wallX(-4.8, -3, 0, 0, 14, -1, m.tileD);
      w.wallX(4.8, -3, 0, 0, 14, 1, m.tileD);
      p.board(0, 3.55, 8.4, 1.5, '2차는 여기', 'P', { style: 'neonP', k: 1.5 });
      p.board(0, 5.4, 8.4, 1.05, '노래방  호프  포차  24시', 'Y');
      for (let f = 0; f < 2; f += 1) for (let k = 0; k < 4; k += 1) p.win(-3.6 + k * 2.4, 7.5 + f * 2.9, 1.7, 1.4, 1, { pane: pick([m.lit2, m.lit3, m.lit]), text: [['노', '래', '연', '습'], ['단', '체', '환', '영']][f][k], frame: m.frameD });
      p.stack(4.55, 3.6, [['노래방', 'P', 2.7], ['7층', 'C', 0.95], ['단체석', 'Y', 1.7]]);
      p.stack(-4.55, 5.0, [['포차', 'O', 1.2], ['주점', 'R', 1.2]]);
      // an arrow of bulbs, to the left of course
      for (let k = 0; k < 9; k += 1) w.ball(-3.9 + k * 0.32, 2.95, 0.1, 0.07, 0.07, 0.05, k % 2 ? m.nY : m.nO, 7);
      for (let k = 1; k < 4; k += 1) for (const q of [-1, 1]) w.ball(-3.9 + k * 0.24, 2.95 + q * k * 0.17, 0.1, 0.07, 0.07, 0.05, m.nO, 7);
    });
    // the north end of the corner: bins, a cat, a wall
    n(78, -5.2, () => {
      w.wallZ(0, -4, 4, 0, 7.4, 1, m.brickD);
      p.shutter(-2.6, 0.6);
      p.ac(1.9, 0.02, 1.15);
      p.ac(3.0, 0.02, 1.15);
      p.ac(2.4, 0.76, 1.15);
      p.win(-1.4, 4.3, 1.4, 1.2, 1);
      p.win(1.6, 4.3, 1.4, 1.2, 2);
      p.bags(-2.8, 0.5, 5);
      w.sign(-1, 1.6, 0.07, 1.6, 0.6, '+z', '여기 버리면\n다 보임', { style: 'paperred' });
    });
    block(80.4, -4.9, 2.4, 0.8, { top: 1.5, stuff: 'metal' });
    block(75.2, -4.7, 1.7, 0.9, { top: 0.7, stuff: 'soft', stand: false });
    p.cat(80.4, 1.5, -4.85, 0.3, m.orange);
    p.pole(81.55, 5.0, { lamp: [-1.5, 0], h: 9.4 });
    block(81.55, 5.0, 0.4, 0.4, { stuff: 'metal' });
    p.wires([74, 8.8, -2], [81.55, 8.8, 5], 4, 0.5);
    p.wires([81.55, 8.8, 5], [81.7, 8.8, 24], 3, 1.1);
    // the first houses on both sides
    v(74, 9, () => {
      w.wallZ(0, -4.6, 4.6, 0, 3.3, 1, m.tileW);
      p.shutter(1.2, 4.2, { mat: m.shutter });
      p.glass(-1.5, 0.7, { pane: m.lit2, n: 2 });
      p.house(9.2, 9.8, m.tileW, { low: 0, names: [['수', '학', '과', '외']] });
      p.stack(4.4, 3.8, [['분식', 'R', 1.1], ['김밥', 'Y', 1.1]]);
      p.stack(-4.3, 4.7, [['칼국수', 'O', 1.8]]);
      p.board(-0.4, 2.84, 2.9, 0.8, '새벽 김밥', 'O');
    });
    e(82, 9.6, () => {
      w.wallZ(0, -5.2, 5.2, 0, 3.3, 1, m.brickY);
      p.glass(-4.7, -1.2, { pane: m.lit, guests: 0.7 });
      p.shutter(-0.4, 3.6, { mat: m.shutterB });
      p.board(-2.9, 2.84, 4.2, 0.9, '곱창 하나', 'R');
      p.house(10.4, 11.2, m.brickY, { low: 0, names: [['태', '권', '도', '장']] });
      p.stack(-4.8, 3.7, [['곱창', 'R', 1.2], ['막창', 'O', 1.2]]);
      p.stack(4.9, 3.9, [['미용실', 'C', 1.8]]);
    });
    w.probe('c', 74, 82, -5.2, 50, 1.6);
  });

  w.in('c2', () => {
    use('alley-3');
    // ---- west: what to climb. crates, more crates, outdoor units, the first cloth roof
    v(74, 18, () => {
      w.wallZ(0, -4.4, 4.4, 0, 3.3, 1, m.stucco);
      p.glass(-3.9, 0.4, { pane: m.lit4, guests: 0.7 });
      p.glass(1.0, 3.9, { pane: m.lit, guests: 0.5 });
      p.house(8.8, 10.6, m.stucco, { names: [['피', '아', '노', '']] });
      p.stack(4.2, 4.3, [['우동', 'W', 1.1], ['라멘', 'R', 1.1]]);
      p.stack(-4.2, 5.2, [['꼬치', 'Y', 1.1]]);
    });
    // the building with the scaffold in front
    v(74, 27, () => {
      w.wallZ(0, -4.6, 4.6, 0, 11.4, 1, m.concrete);
      p.shutter(-3.8, -0.4);
      p.shutter(0.4, 3.8);
      for (const f of [0, 1]) for (let k = 0; k < 3; k += 1) p.win(-3 + k * 3, 4.3 + f * 2.8, 1.5, 1.3, 0, { frame: m.frameD });
      w.sign(0, 6.6, 0.12, 4.6, 1.0, '+z', '내부 공사 중', { style: 'bY' });
    });
    v(74, 36, () => {
      w.wallZ(0, -4.4, 4.4, 0, 3.3, 1, m.woodD);
      p.glass(-3.9, 3.9, { pane: m.lit2, guests: 0.95, n: 6, e: [4.0, 2.7, 1.2] });
      p.board(0, 2.85, 8.2, 1.15, '줄 서는 곱창', 'O', { k: 1.25 });
      p.house(8.8, 9.4, m.woodD, { names: [['맛', '집', '맛', '집']] });
      p.stack(4.2, 4.3, [['방송', 'B', 1.1], ['나옴', 'R', 1.1]]);
    });
    v(74, 45.2, () => {
      w.wallZ(0, -4.7, 4.7, 0, 3.3, 1, m.tileG);
      p.shutter(-0.6, 3.8);
      p.stairs(-2.6, '3층 당구장', 'G');
      p.house(9.4, 11.8, m.tileG, { names: [['스', '터', '디', '']] });
      p.stack(-4.4, 3.8, [['당구', 'G', 1.2], ['독서실', 'B', 1.8]]);
    });
    // ---- east
    e(82, 19.6, () => {
      w.wallZ(0, -4.7, 4.7, 0, 3.3, 1, m.tileD);
      p.glass(-4.2, -0.5, { pane: m.lit, guests: 0.7 });
      p.glass(0.3, 4.2, { pane: m.lit4, guests: 0.7 });
      p.house(9.4, 12.4, m.tileD, { names: [['P', 'C', '방', '']] });
      p.stack(-4.4, 4.0, [['치킨', 'Y', 1.2], ['피자', 'R', 1.2], ['PC', 'C', 0.9]]);
      p.stack(4.5, 4.4, [['맥주', 'O', 1.2]]);
    });
    e(82, 28.9, () => {
      w.wallZ(0, -4.4, 4.4, 0, 3.3, 1, m.brick);
      p.glass(-3.9, 1.0, { pane: m.lit2, guests: 0.7 });
      p.shutter(1.6, 4.0);
      p.house(8.8, 9.8, m.brick, { names: [['요', '가', '원', '']] });
      p.stack(4.2, 4.0, [['국수', 'W', 1.1], ['보쌈', 'O', 1.1]]);
    });
    e(82, 37.4, () => {
      w.wallZ(0, -3.9, 3.9, 0, 3.3, 1, m.tileW);
      p.glass(-3.4, 3.4, { pane: m.lit3, n: 5, e: [3.2, 3.4, 3.9] });
      p.board(0, 2.84, 7.2, 0.95, '번호표 뽑는 집', 'W');
      p.house(7.8, 11.2, m.tileW, { names: [['성', '형', '외']], low: 0 });
      p.stack(-3.7, 4.0, [['카페', 'W', 1.1], ['빙수', 'C', 1.1]]);
    });
    // how long the queue is
    w.box(75.4, 80.6, 5.3, 6.5, 35.9, 36.15, m.black, { r: 0.04 });
    w.sign(78, 5.9, 35.88, 5.0, 1.05, '-z', '현재 대기 87팀', { style: 'led', slot: 'queue' });
    for (const x of [75.6, 80.4]) w.tube([x, 6.5, 36], [x, 9.4, 36], 0.03, m.iron, 5, { step: 9, caps: false });
    w.panel([78, 5.9, 35.84], [0, 0.5, 0], [2.4, 0, 0], [4.2, 2.0, 0.4], { far: 11 });
    w.glow(78, 5.9, 35.7, 5.6, '#ffa040', 0.22, { sy: 2.4 });

    // steps of crates against the west wall
    for (let i = 0; i < 3; i += 1) for (let h = 0; h < [2, 4, 4][i]; h += 1) p.crate(74.42, h * 0.3, 7.9 + i * 0.5, pick([m.crateY, m.crateG, m.crateR, m.crateY]), Math.PI / 2, { open: false });
    for (let i = 0; i < 3; i += 1) for (let h = 0; h < [2, 4, 4][i]; h += 1) p.crate(74.82, h * 0.3, 7.9 + i * 0.5, pick([m.crateY, m.crateG, m.crateR, m.crateY]), Math.PI / 2, { open: false });
    w.solid(74, 75.05, 7.62, 8.15, { top: 0.6, stuff: 'wood' });
    w.solid(74, 75.05, 8.15, 9.2, { top: 1.2, stuff: 'wood' });
    // a rack of outdoor units
    w.at(74, 0, 10.25, Math.PI / 2, () => {
      w.box(-0.95, 0.95, 1.16, 1.24, 0, 1.0, m.iron, { small: false });
      for (const x of [-0.9, 0.9]) w.box(x - 0.04, x + 0.04, 0, 1.2, 0.9, 0.98, m.iron, { small: true });
      p.ac(-0.48, 1.24, 1.05, 0.34);
      p.ac(0.52, 1.24, 1.05, 0.34);
      w.box(-0.98, 0.98, 1.9, 1.96, 0.05, 1.0, m.steel, { r: 0.02 });
    });
    w.solid(74, 75.02, 9.28, 11.22, { top: 1.96, stand: 1.96, stuff: 'metal' });
    // cloth roofs to jump on: [x0, x1, z0, z1, height]
    w.data.awnings = [];
    const roof = (side, zc, L, y, deep, a, b) => {
      const at = side < 0 ? v : e;
      at(side < 0 ? 74 : 82, zc, () => p.awning(-L / 2, L / 2, y - 0.14, deep, a, b, { rise: 0.3 }));
      const x0 = side < 0 ? 74 : 82 - deep;
      w.solid(x0, x0 + deep, zc - L / 2, zc + L / 2, { top: y + 0.05, stand: y, base: y - 0.12, stuff: 'soft' });
      w.data.awnings.push([x0, x0 + deep, zc - L / 2, zc + L / 2, y]);
    };
    roof(-1, 12.9, 3.0, 2.35, 1.75, m.red, m.cream);
    roof(1, 17.4, 3.4, 2.45, 1.7, m.green, m.cream);
    roof(1, 34.6, 3.2, 2.55, 1.8, m.yellow, m.cream);
    // the scaffold: a deck over the queue, bars overhead
    const deck = [74, 79.2, 24.6, 27.6, 2.6];
    w.data.deck = deck;
    w.box(deck[0], deck[1], deck[4] - 0.08, deck[4], deck[2], deck[3], m.wood, { r: 0.02 });
    for (const x of [74.15, 76.6, 79.1]) for (const z of [deck[2] + 0.1, deck[3] - 0.1]) w.cyl(x, z, 0, 5.4, 0.035, m.steel, 7, { step: 2.7 });
    for (const z of [deck[2] + 0.1, deck[3] - 0.1]) for (const y of [deck[4] - 0.14, 5.3]) w.tube([74, y, z], [79.3, y, z], 0.03, m.steel, 6, { step: 2.6 });
    w.tube([76.6, 5.3, deck[3] - 0.1], [76.6, 5.3, 32.2], 0.035, m.orange, 7, { step: 1.5 });
    w.tube([79.1, 5.3, deck[3] - 0.1], [79.1, 5.3, 32.2], 0.035, m.orange, 7, { step: 1.5 });
    for (const x of [76.6, 79.1]) {
      w.tube([x, 5.3, 32.1], [x, 8.6, 32.1], 0.02, m.iron, 5, { step: 9, caps: false });
      w.rail(x, 27.4, x, 32.2, 4.72);
      w.tube([x, 4.72, 27.5], [x, 4.72, 32.2], 0.032, m.nO, 7, { step: 1.5 });
      for (const z of [28.6, 30.4, 32]) w.tube([x, 4.72, z], [x, 5.3, z], 0.018, m.iron, 5, { step: 9, caps: false });
    }
    w.solid(deck[0], deck[1], deck[2], deck[3], { top: deck[4], stand: deck[4], base: deck[4] - 0.1, stuff: 'metal' });
    w.bulb([76.6, 4.9, 26], 0.12, [120, 82, 42], { far: 9 });
    w.ball(76.6, 4.98, 26, 0.09, 0.1, 0.09, m.bulb, 8);
    w.glow(76.6, 4.95, 26, 1.6, '#ffc46b', 0.45);
    // the last platform: outdoor units on a frame, east side
    w.at(82, 0, 31.6, -Math.PI / 2, () => {
      w.box(-1.0, 1.0, 1.9, 1.98, 0, 1.25, m.iron);
      for (const x of [-0.95, 0.95]) w.box(x - 0.04, x + 0.04, 0, 1.95, 1.12, 1.2, m.iron, { small: true });
      p.ac(-0.48, 1.98, 1.05, 0.5);
      p.ac(0.52, 1.98, 1.05, 0.5);
      w.box(-1.02, 1.02, 2.64, 2.7, 0.05, 1.28, m.steel, { r: 0.02 });
    });
    w.solid(80.72, 82, 30.6, 32.6, { top: 2.7, stand: 2.7, base: 1.9, stuff: 'metal' });
    // the counter where the numbers are given out
    w.box(74.9, 76.1, 0, 1.0, 37.0, 37.6, m.wood, { r: 0.03, skip: '-y' });
    w.box(75.2, 75.75, 1.0, 1.45, 37.1, 37.45, m.dark, { r: 0.03 });
    w.sign(75.48, 1.24, 37.09, 0.48, 0.34, '-z', '번호표', { style: 'led' });
    w.solid(74.9, 76.1, 37, 37.6, { top: 1.0, stuff: 'wood' });
    p.wires([81.7, 8.8, 24], [74.3, 8.8, 40], 3, 1.0);
    p.bulbs([74.2, 6.2, 14], [81.8, 6.4, 19], { sag: 0.6 });
    p.bulbs([81.8, 6.4, 19], [74.2, 6.2, 24], { sag: 0.6 });
    p.bulbs([74.2, 6.4, 33], [81.8, 6.4, 38.5], { sag: 0.6 });

    // the end of the lane: telephones for nothing
    s(77.8, 50, () => {
      w.wallZ(0, -4.2, 3.8, 0, 3.4, 1, m.cream);
      p.glass(-3.8, 3.4, { pane: m.white, n: 5, top: 2.75, e: [4.4, 4.7, 5.4], frame: m.blue });
      for (let k = 0; k < 5; k += 1) w.sign(-3.0 + k * 1.44, 1.05, 0.075, 1.05, 1.25, '+z', ['공짜폰', '번호\n이동', '오늘만\n(매일)', '0원', '위약금\n대납'][k], { style: k % 2 ? 'bY' : 'bR' });
      p.board(-0.2, 2.9, 7.6, 1.25, '폰 바꿔 드림', 'B', { k: 1.4 });
      w.wallZ(0, -4.2, 3.8, 3.4, 12.4, 1, m.tileW);
      for (let f = 0; f < 2; f += 1) for (let k = 0; k < 3; k += 1) p.win(-2.6 + k * 2.6, 5.0 + f * 2.8, 1.8, 1.4, k === 1 ? 1 : 0, { text: k === 1 ? ['휴', '폰'][f] : undefined });
      p.stack(3.5, 4.4, [['폰', 'Y', 1.0], ['공짜', 'R', 1.2]]);
    });
    p.pole(74.5, 41.6, { lamp: [1.5, 0.4], h: 9.4 });
    block(74.5, 41.6, 0.4, 0.4, { stuff: 'metal' });
  });

  // ================================================================ d: claw machines and neon
  w.in('d', () => {
    use('alley-4');
    w.wallX(82, 41.2, 41.5, 0, 11, -1, m.tileW);
    n(88.2, 41.5, () => {
      p.arcade(12);
      p.house(12, 10.6, m.tileP, { names: [['보', '드', '카', '페']], low: 0 });
      p.stack(-5.7, 3.9, [['뽑기', 'P', 1.3], ['인형', 'Y', 1.2]]);
      p.stack(5.75, 3.9, [['뽑기', 'C', 1.3], ['게임장', 'P', 1.9]]);
    });
    n(98.3, 41.5, () => {
      w.wallZ(0, -4, 4, 0, 3.3, 1, m.tileD);
      p.stairs(-2.7, 'PC방 2층', 'C');
      p.glass(-1.4, 3.5, { pane: m.lit4, guests: 0.8, e: [2.9, 1.4, 0.6] });
      p.board(1.0, 2.84, 5.4, 0.95, '문어 다리 포차', 'R');
      p.house(8, 13, m.tileD, { names: [['피', '시', '방'], ['탁', '구', '장']] });
      p.stack(3.8, 3.8, [['문어', 'R', 1.1], ['PC', 'C', 1.0], ['탁구', 'G', 1.1]]);
      p.neon([[-1.0, 3.95, 0.1], [0.4, 4.15, 0.1], [1.8, 3.95, 0.1], [3.4, 4.15, 0.1]], m.nC, 0.03);
    });
    n(106.4, 41.5, () => {
      p.singing(8, '코인 노래방');
      p.house(8, 9.8, m.brickD, { names: [['오', '락', '실']] });
      p.stack(-3.8, 3.9, [['코인', 'Y', 1.1], ['노래방', 'P', 1.9]]);
    });
    n(114.4, 41.5, () => {
      w.wallZ(0, -4, 4, 0, 3.3, 1, m.stuccoB);
      p.shutter(-3.6, -0.2, { mat: m.shutterB });
      p.shutter(0.2, 3.6);
      w.sign(-1.9, 1.5, 0.07, 1.5, 0.8, '+z', '내일부터\n휴가', { style: 'paper' });
      p.house(8, 12, m.stuccoB, { names: [['검', '도', '관']] });
      p.stack(3.8, 3.8, [['순대국', 'Y', 1.8], ['해장', 'R', 1.1]]);
      p.ac(-3.0, 3.42);
      p.ac(-1.6, 3.42);
      p.bags(2.4, 0.5, 5);
    });
    block(116.9, 41.95, 1.7, 0.9, { top: 0.7, stuff: 'soft', stand: false });
    n(122.2, 41.5, () => {
      p.pub(7.4, '오늘만 마신다', 'G');
      p.house(7.4, 10.2, m.brick, { names: [['네', '컷', '방']], low: 0 });
      p.stack(-3.4, 3.8, [['호프', 'O', 1.1], ['네컷', 'P', 1.1]]);
      p.stack(3.5, 4.2, [['칵테일', 'C', 1.9]]);
    });
    // south side
    s(86.4, 50, () => {
      w.wallZ(0, -4.4, 4.4, 0, 3.3, 1, m.tileP);
      // the fortune teller's booth
      p.glass(-3.9, -1.2, { pane: M('#c78bff', { glow: 0.6 }), n: 2, e: [2.8, 1.2, 4.6] });
      p.board(-2.5, 2.84, 3.4, 0.9, '운명 타로', 'P', { style: 'neonP' });
      for (let k = 0; k < 5; k += 1) p.neon([[-3.6 + k * 0.5, 2.0, 0.1], [-3.45 + k * 0.5, 2.3, 0.1], [-3.3 + k * 0.5, 2.0, 0.1]], m.nY, 0.016);
      p.glass(-0.4, 3.9, { pane: m.lit3, n: 3, e: [3.0, 3.2, 3.8] });
      p.board(1.8, 2.84, 4.4, 0.9, '인생 두 컷', 'W');
      p.house(8.8, 11.8, m.tileP, { names: [['토', '익', '학', '원']] });
      p.stack(4.2, 3.8, [['타로', 'P', 1.2], ['사주', 'Y', 1.1]]);
      p.stack(-4.2, 4.3, [['사진', 'W', 1.1]]);
    });
    s(95.6, 50, () => {
      w.wallZ(0, -4.7, 4.7, 0, 3.3, 1, m.black);
      for (let k = 0; k < 7; k += 1) p.claw(-3.6 + k * 1.2, 0.5, 0, { paint: k % 2 ? m.box1 : m.box2, text: ['거의 다 됨', '한 번만 더', '아깝다', '이번엔 진짜', '뽑을 때까지', '손 떨지 마', '한 번만 더'][k] });
      p.board(0, 2.5, 9, 1.2, '뽑을 때까지', 'C', { style: 'neonC', k: 1.3 });
      p.house(9.4, 9.6, m.brickY, { y0: 3.3, names: [['방', '탈', '출', '']] });
      p.stack(4.5, 4.0, [['방탈출', 'G', 1.9]]);
      p.stack(-4.5, 4.4, [['오락실', 'Y', 1.9]]);
    });
    block(95.6, 49.45, 8.4, 0.95, { top: 1.95, stuff: 'glass' });
    s(105.4, 50, () => {
      w.wallZ(0, -5, 5, 0, 3.3, 1, m.tileW);
      p.glass(-4.5, -0.4, { pane: m.lit2, guests: 0.6 });
      p.board(-2.4, 2.84, 4.6, 0.95, '만원 전당포', 'Y');
      p.shutter(0.6, 4.4);
      p.house(10, 12.6, m.tileW, { names: [['한', '의', '원', ''], ['동', '물', '병', '원']] });
      p.stack(4.8, 3.8, [['전당포', 'Y', 1.8], ['귀금속', 'W', 1.8]]);
    });
    s(114.6, 50, () => {
      p.soup(8);
      p.house(8, 9.4, m.brickD, { names: [['국', '밥', '집']] });
      p.stack(3.8, 3.7, [['국밥', 'O', 1.2], ['순대', 'R', 1.2]]);
    });
    block(117.5, 49.47, 1.2, 0.95, { top: 1.15, stuff: 'metal' });
    s(122.4, 50, () => {
      w.wallZ(0, -3.6, 3.6, 0, 3.3, 1, m.stucco);
      p.vending(-2.4, { paint: m.blue });
      p.vending(-1.2);
      p.shutter(0, 3.1);
      p.house(7.2, 11.4, m.stucco, { names: [['세', '무', '사']], low: 0 });
      p.stack(3.4, 3.8, [['로또', 'Y', 1.1], ['열쇠', 'B', 1.1]]);
    });
    block(124.2, 49.6, 2.4, 0.8, { top: 1.95, stuff: 'metal' });
    // arches of light over the lane
    for (let k = 0; k < 7; k += 1) {
      const x = 86 + k * 6;
      const N = 14;
      const at = (i) => {
        const a = (i / N) * Math.PI;
        return [x, 3.9 + Math.sin(a) * 1.9, 45.75 - Math.cos(a) * 4.2];
      };
      const [a, b] = [[m.nP, m.nC], [m.nC, m.nB], [m.nV, m.nP], [m.nY, m.nP], [m.nC, m.nV], [m.nP, m.nB], [m.nB, m.nC]][k];
      for (let i = 0; i < N; i += 1) {
        w.tube(at(i), at(i + 1), 0.032, i % 2 ? a : b, 5, { step: 99, caps: false });
        const q = at(i + 0.5);
        w.ball(q[0], q[1] - 0.06, q[2], 0.06, 0.06, 0.06, m.white, 5);
      }
      const col = [[5, 1, 4], [0.8, 4, 5], [3.4, 1.6, 5.4], [5, 3, 2], [1, 4, 5], [5, 1, 4.4], [1, 2.4, 6]][k];
      for (const i of [3, 7, 11]) {
        const q = at(i);
        w.bulb([q[0], q[1] - 0.16, q[2]], 0.16, p.scale(col, 13), { far: 10 });
        w.glow(q[0], q[1], q[2], 2.4, ['#ff6fc4', '#58dcff', '#b48aff', '#ffb27a', '#58dcff', '#ff6fc4', '#5f8cff'][k], 0.22);
      }
    }
    p.pole(103.8, 41.9, { lamp: [0, 1.6], h: 9.6 });
    block(103.8, 41.9, 0.4, 0.4, { stuff: 'metal' });
    p.wires([74.5, 8.6, 41.6], [103.8, 9, 41.9], 4, 1.4);
    p.wires([103.8, 9, 41.9], [126, 9, 44], 4, 1.1);
    p.pillar(101.9, 48.95, '전당포', 'Y', Math.PI / 2);
    block(101.9, 48.95, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.pillar(94.9, 42.2, '뽑기', 'P', Math.PI / 2);
    block(94.9, 42.2, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.pillar(110.6, 42.2, '노래', 'C', Math.PI / 2);
    block(110.6, 42.2, 0.45, 0.75, { top: 1.5, stuff: 'soft', stand: false });
    p.cat(108.2, 0, 42.1, 0.4, m.orange);
    w.probe('d', 82, 126, 41.5, 50, 1.8);
  });

  // ================================================================ e: the square with the stage
  w.in('e', () => {
    use('alley-5');
    // the corners beside the lane
    w.wallX(126, 36, 41.5, 0, 10.2, 1, m.brick);
    w.wallX(126, 50, 55, 0, 11.4, 1, m.stucco);
    v(126, 38.7, () => {
      p.win(-1.2, 4.2, 1.3, 1.2, 1);
      p.win(1.2, 4.2, 1.3, 1.2, 0);
      p.ac(1.6, 0.02, 1.15);
      p.ac(0.4, 0.02, 1.15);
      w.sign(-1.2, 1.6, 0.04, 1.6, 1.0, '+z', '소변 금지\n카메라 있음', { style: 'paperred' });
    });
    v(126, 52.6, () => {
      p.vending(1.2);
      p.win(-1.0, 4.4, 1.5, 1.2, 2);
      p.crates(-1.2, 0.35, [4, 3]);
    });
    block(126.4, 37.7, 0.8, 2.6, { top: 0.72, stuff: 'metal' });
    block(126.4, 51.4, 0.8, 1.2, { top: 1.95, stuff: 'metal' });
    block(126.4, 53.8, 0.8, 1.3, { top: 1.0, stuff: 'wood', stand: false });
    n(131.6, 36, () => {
      p.pub(11, '마지막 잔', 'O');
      p.house(11, 10.8, m.tileD, { names: [['당', '구', '클', '럽']], low: 0 });
      p.stack(5.3, 3.9, [['술집', 'O', 1.2], ['안주', 'Y', 1.1]]);
    });
    n(143.5, 36, () => {
      w.wallZ(0, -6.4, 6.4, 0, 3.3, 1, m.tileP);
      p.glass(-5.8, -0.4, { pane: m.lit2, guests: 0.8 });
      p.shutter(0.6, 5.6);
      p.board(-3.1, 2.84, 5.8, 1.0, '뒤풀이 전문', 'Y');
      p.house(12.8, 12.4, m.tileP, { names: [['고', '시', '텔', '빈방']], low: 0 });
      p.stack(-6.1, 4.1, [['단체석', 'R', 1.8]]);
      p.stack(5.9, 4.1, [['사우나', 'P', 1.8]]);
    });
    s(132, 55, () => {
      w.wallZ(0, -6, 6, 0, 3.3, 1, m.brickD);
      p.glass(-5.4, 0.2, { pane: m.lit4, guests: 0.85 });
      p.glass(1.0, 5.4, { pane: m.lit, guests: 0.6 });
      p.board(-2.6, 2.84, 5.8, 1.0, '회식 환영', 'R');
      p.board(3.2, 2.84, 4.6, 0.9, '전 메뉴 안주', 'W');
      p.house(12, 9.8, m.brickD, { names: [['연', '회', '석', '']], low: 0 });
      p.stack(5.8, 3.9, [['회식', 'R', 1.2], ['2층', 'Y', 0.9]]);
    });
    s(144, 55, () => {
      w.wallZ(0, -6, 6, 0, 3.3, 1, m.stuccoB);
      p.shutter(-5.4, -1.0);
      p.stairs(0.6, '비상구 아님', 'G');
      p.house(12, 11.6, m.stuccoB, { names: [['', '인', '쇄', '소']], low: 0 });
      p.stack(-5.7, 4.0, [['인쇄', 'B', 1.1], ['도장', 'R', 1.1]]);
      p.ac(3.0, 0.02, 1.15);
      p.ac(4.2, 0.02, 1.15);
    });
    block(140.4, 54.6, 2.6, 0.8, { top: 0.72, stuff: 'metal' });

    // the singing place itself, over the whole east side up to the way out
    e(150, 43.2, () => {
      w.wallZ(0, -7.2, 7.2, 0, 13.6, 1, m.black);
      // a curtain of lights behind the stage
      for (let k = 0; k < 30; k += 1) {
        const x = -4.6 + (k * 9.2) / 29;
        w.flat([[x - 0.05, 0.6, 0.04], [x + 0.05, 0.6, 0.04], [x + 0.05, 3.7, 0.04], [x - 0.05, 3.7, 0.04]], [m.nP, m.nV, m.nB, m.nC, m.nV][k % 5]);
      }
      w.panel([0, 2.1, 0.1], [4.6, 0, 0], [0, 1.5, 0], [2.6, 0.9, 3.4], { far: 14 });
      p.board(0, 4.1, 11.6, 1.9, '별밤 노래방 본점', 'P', { style: 'neonP', k: 1.6 });
      p.board(0, 6.3, 11.6, 0.95, '한 곡만 더 부르고 가세요', 'Y');
      for (const q of [-1, 1]) for (let k = 0; k < 3; k += 1) p.frame(q * 6.2 - 0.5 + k * 0.12, q * 6.2 + 0.5 - k * 0.12, 0.4 + k * 0.12, 3.7 - k * 0.12, 0.06, [m.nC, m.nP, m.nY][k], 0.026);
      // the big microphone, in tubes
      p.neon(Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI * 2) * 0.95, 9.9 + Math.sin((i / 14) * Math.PI * 2) * 0.95, 0.1]), m.nY, 0.05);
      p.neon([[-0.6, 9.2, 0.1], [-0.3, 7.6, 0.1], [0.3, 7.6, 0.1], [0.6, 9.2, 0.1]], m.nY, 0.05);
      p.neon([[-0.95, 9.9, 0.1], [0.95, 9.9, 0.1]], m.nO, 0.03);
      p.neon([[0, 10.85, 0.1], [0, 8.95, 0.1]], m.nO, 0.03);
      w.glow(0, 9.6, 0.4, 5.2, '#ffd35a', 0.4);
      for (let k = 0; k < 3; k += 1) for (const q of [-1, 1]) p.neon([[q * (1.7 + k * 0.6), 9.2, 0.1], [q * (2.0 + k * 0.6), 9.9, 0.1], [q * (1.7 + k * 0.6), 10.6, 0.1]], m.nPf, 0.04);
      p.stack(-7.0, 4.2, [['노래방', 'P', 2.4], ['본점', 'Y', 1.1]]);
    });
    // the stage: a step up, a skirt of lights
    const st = [144.2, 149.8, 38.4, 48];
    w.data.stage = [...st, 0.42];
    w.floor(st[0], st[1], st[2], st[3], 0.42, m.dark, { d: 5 });
    w.wallX(st[0], st[2], st[3], 0, 0.42, -1, m.black);
    w.wallZ(st[2], st[0], st[1], 0, 0.42, -1, m.black);
    w.wallZ(st[3], st[0], st[1], 0, 0.42, 1, m.black);
    for (let k = 0; k < 24; k += 1) w.ball(st[0] - 0.02, 0.3, st[2] + 0.2 + (k * (st[3] - st[2] - 0.4)) / 23, 0.05, 0.05, 0.05, k % 2 ? m.nY : m.nP, 6);
    w.panel([st[0] - 0.05, 0.3, 43.2], [0, 0, 4.7], [0, 0.04, 0], [44, 20, 30], { far: 7 });
    for (const z of [st[2] + 0.5, st[3] - 0.5]) {
      // loudspeakers
      w.box(st[0] + 0.2, st[0] + 1.1, 0.42, 2.1, z - 0.42, z + 0.42, m.black, { r: 0.05, skip: '-y' });
      w.at(st[0] + 0.19, 0, z, -Math.PI / 2, () => {
        p.disc(0, 0.95, 0.012, 0.3, m.acD, 14);
        p.disc(0, 0.95, 0.016, 0.12, m.dark, 10);
        p.disc(0, 1.62, 0.012, 0.18, m.acD, 12);
        p.disc(0, 1.62, 0.016, 0.07, m.dark, 8);
      });
      // posts of the lamp bridge
      w.cyl(st[0] + 0.6, z, 2.1, 5.4, 0.06, m.steel, 8, { step: 2 });
    }
    w.tube([st[0] + 0.6, 5.4, st[2] + 0.5], [st[0] + 0.6, 5.4, st[3] - 0.5], 0.06, m.steel, 8, { step: 2 });
    w.tube([st[0] + 0.6, 5.05, st[2] + 0.5], [st[0] + 0.6, 5.05, st[3] - 0.5], 0.035, m.steel, 6, { step: 2 });
    [[m.nP, [120, 20, 90]], [m.nY, [150, 105, 40]], [m.nC, [20, 100, 120]], [m.nY, [150, 105, 40]], [m.nP, [120, 20, 90]]].forEach(([mat, c], k) => {
      const z = 39.8 + k * 1.72;
      w.box(st[0] + 0.45, st[0] + 0.75, 4.8, 5.0, z - 0.14, z + 0.14, m.black, { small: true });
      w.box(st[0] + 0.48, st[0] + 0.72, 4.76, 4.8, z - 0.11, z + 0.11, mat, { small: true });
      w.panel([st[0] + 0.6, 4.72, z], [0.12, 0, 0], [0, 0, 0.12], c.map((q) => q * 4.2), { far: 11 });
      w.glow(st[0] + 0.5, 4.72, z, 1.6, ['#ff6fc4', '#ffd68a', '#5fe0ff', '#ffd68a', '#ff6fc4'][k], 0.5);
    });
    block(st[0] + 0.65, st[2] + 0.5, 0.95, 0.9, { top: 2.1, stuff: 'wood' });
    block(st[0] + 0.65, st[3] - 0.5, 0.95, 0.9, { top: 2.1, stuff: 'wood' });

    // bulbs over the square, all from one post
    const c = [138, 6.6, 45.6];
    for (const q of [[126.3, 5.4, 37], [126.3, 5.4, 54], [132, 5.6, 36.2], [139, 5.8, 36.2], [133, 5.6, 54.8], [140, 5.8, 54.8], [145, 5.6, 54.8]]) p.bulbs(c, q, { sag: 0.7, at: [0.35, 0.75], e: [92, 60, 30] });
    p.pole(150.0 - 0.6, 54.5, { h: 8.6, lamp: [-1.4, -1.0], y: 5.4 });
    block(149.4, 54.5, 0.4, 0.4, { stuff: 'metal' });
    // the edges of the way out
    w.box(149.6, 150.4, 0, 9.6, 50.2, 50.5, m.black, { skip: '-y' });
    w.box(149.6, 150.4, 0, 9.6, 54.6, 55, m.stuccoB, { skip: '-y' });
    w.box(149.7, 150.3, 3.5, 4.5, 50.5, 54.6, m.dark, { r: 0.04 });
    w.sign(149.68, 4.0, 52.55, 3.7, 0.8, '-x', '큰길 나가는 곳', { style: 'bW' });
    w.panel([149.64, 4.0, 52.55], [0, 0, 1.8], [0, 0.4, 0], C.W, { far: 10 });
    w.probe('e', 126, 150, 36, 55, 1.9);
  });

  // ================================================================ f: the main road
  w.in('f', () => {
    use('alley-6');
    const row = [[30.8, 5.6], [36.4, 5.6], [42, 5.6], [47.6, 5.2]];
    row.forEach(([z, W], k) => v(150, z, () => {
      w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, pick([m.tileD, m.stucco, m.brick]));
      if (k % 2) p.glass(-W / 2 + 0.4, W / 2 - 0.4, { pane: m.lit3, e: [2.6, 2.8, 3.2] });
      else p.shutter(-W / 2 + 0.4, W / 2 - 0.4);
      // no sides: the singing place stands right behind them
      p.house(W, 11 + (k % 2) * 2.4, pick([m.tileD, m.stucco, m.brick]), { low: 0, D: 0 });
      p.board(0, 2.84, W - 0.5, 0.9, ['부동산', '약국', '안경', '은행'][k], ['B', 'G', 'W', 'B'][k]);
    }));
    [[58.4, 7.2], [65.8, 7.2], [73.2, 7.2], [80.6, 7.2], [88, 7.2]].forEach(([z, W], k) => v(150, z, () => {
      w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, [m.tileW, m.tileD, m.brickY, m.stuccoB, m.brick][k]);
      if (k !== 3) p.glass(-W / 2 + 0.5, W / 2 - 0.5, { pane: [m.lit3, m.lit, m.lit2, m.lit, m.lit4][k], n: 4, e: [3.0, 2.8, 2.6] });
      else p.shutter(-W / 2 + 0.5, W / 2 - 0.5);
      p.board(0, 2.84, W - 0.5, 1.0, ['편의점 24', '심야 약국', '통닭 한 마리', '문구점', '첫차 식당'][k], ['G', 'W', 'Y', 'B', 'R'][k]);
      p.house(W, 9.8 + (k % 3) * 2.2, [m.tileW, m.tileD, m.brickY, m.stuccoB, m.brick][k], { low: 0, names: [[['학', '원', ''], ['필', '라테', '스'], ['공', '인', '중개'], ['', '', ''], ['법', '무', '사']][k]] });
      p.stack(W / 2 - 0.3, 3.9, [[['편의점', 'G', 1.8], ['약', 'G', 0.95], ['통닭', 'Y', 1.2], ['복사', 'B', 1.1], ['식당', 'R', 1.2]][k]]);
    }));
    // the other side of the road: a row of bigger houses
    [[34, 12, 15], [46.4, 12.4, 19], [58.8, 12, 16], [70.8, 11.6, 21], [82.4, 11.4, 17]].forEach(([z, W, H], k) => e(174, z, () => {
      w.wallZ(0, -W / 2, W / 2, 0, H, 1, [m.tileD, m.stuccoB, m.tileG, m.concrete, m.tileD][k]);
      p.glass(-W / 2 + 0.6, W / 2 - 0.6, { pane: pick([m.lit3, m.lit2, m.lit]), n: 6, e: [2.4, 2.5, 2.6] });
      p.board(0, 2.9, W - 1.4, 1.2, ['가구 백화점', '24시 찜질방', '치과 5층', '노트북 수리', '헬스장 1+1'][k], ['O', 'R', 'W', 'B', 'Y'][k]);
      for (let f = 0; f < Math.floor((H - 5) / 2.9); f += 1) for (let q = 0; q < 5; q += 1) p.win(-W / 2 + (W * (q + 0.5)) / 5, 5 + f * 2.9, 1.5, 1.5, p.rnd() < 0.34 ? 1 : 0, { frame: m.frameD });
      p.stack(W / 2 - 0.4, 4.6, [[['찜질', 'R', 1.4], ['사우나', 'R', 2], ['치과', 'W', 1.4], ['수리', 'B', 1.4], ['PT', 'Y', 1.2]][k]]);
    }));
    // tall white lamps
    for (const [x, z, d] of [[154.0, 38, 1], [154.0, 58, 1], [154.0, 78, 1], [170.6, 48, -1], [170.6, 68, -1], [170.6, 88, -1]]) {
      w.cyl(x, z, 0, 7.8, 0.09, m.iron, 8, { step: 2.6 });
      w.tube([x, 7.8, z], [x + d * 2.4, 8.1, z], 0.05, m.iron, 6);
      w.box(x + d * 2.4 - 0.4, x + d * 2.4 + 0.4, 8.04, 8.14, z - 0.13, z + 0.13, m.white, { small: true });
      w.panel([x + d * 2.4, 8.0, z], [0.36, 0, 0], [0, 0, 0.13], [620, 560, 470], { far: 30 });
      w.glow(x + d * 2.4, 8.0, z, 3, '#fff0d0', 0.45);
      if (x < 160 && z > 41) block(x, z, 0.3, 0.3, { stuff: 'metal' });
    }
    // where the taxis stop
    w.cyl(153.7, 75.2, 0, 2.7, 0.05, m.iron, 8);
    w.box(153.4, 154.0, 2.7, 3.5, 75.1, 75.3, m.yellow, { r: 0.04 });
    for (const [f, z] of [['-z', 75.09], ['+z', 75.31]]) w.sign(153.7, 3.1, z, 0.56, 0.74, f, '택시', { style: 'bY' });
    w.bulb([153.7, 3.1, 74.8], 0.14, [60, 44, 12], { far: 7 });
    w.glow(153.7, 3.1, 75, 1.8, '#ffd35a', 0.4);
    block(153.7, 75.2, 0.3, 0.3, { stuff: 'metal' });
    // a shelter with a bench
    w.box(151.6, 153.0, 2.4, 2.5, 66, 70, m.steel, { r: 0.03 });
    for (const z of [66.1, 69.9]) w.cyl(151.7, z, 0, 2.4, 0.05, m.steel, 7);
    w.box(151.7, 152.2, 0.4, 0.47, 66.4, 69.6, m.wood, { r: 0.02 });
    w.sign(151.75, 1.5, 68, 1.6, 1.0, '+x', '첫차 05:12\n막차 끊김', { style: 'led' });
    w.panel([152.3, 2.38, 68], [0.5, 0, 0], [0, 0, 1.6], [8, 8.4, 9.6], { far: 8 });
    block(151.95, 68, 0.6, 3.4, { top: 0.47, stuff: 'wood' });
    w.probe('f', 150, 171, 40, 90, 2.4);
  });

  // ---------------------------------------------------------------- loose things, each in soft light of its own
  let px = 0;
  const thing = (id, r, body, light = [240, 190, 130]) => {
    const X = px;
    px += 14;
    const Z = -160;
    w.in(id, () => w.at(X, 0, Z, 0, () => {
      w.data[`at_${id}`] = [X, Z];
      body();
      w.bulb([-1.6, 5.4, 1.4], 0.25, light, { far: 11 });
      w.bulb([2.4, 3.2, -2.6], 0.25, [60, 24, 90], { far: 9 });
    }));
    w.in('_ground', () => w.at(X, 0, Z, 0, () => w.floor(-r - 3, r + 3, -r - 3, r + 3, 0, m.concrete, { d: 1 })));
  };

  /** A car along x, nose to +x. */
  const car = (paint, o = {}) => {
    const L2 = o.L ?? 2.15, W2 = 0.88, T = o.top ?? 1.44;
    w.box(-L2, L2, 0.3, 0.84, -W2, W2, paint, { r: 0.13 });
    const x0 = -L2 + (o.back ?? 0.35), x1 = L2 - (o.hood ?? 1.15), X0 = x0 + (o.van ? 0.1 : 0.45), X1 = x1 - 0.55, z0 = W2 - 0.06, z1 = W2 - 0.22;
    const g = M('#263145', { gloss: 0.7 });
    w.flat([[x0, 0.82, z0], [x1, 0.82, z0], [X1, T, z1], [X0, T, z1]], g);
    w.flat([[x1, 0.82, -z0], [x0, 0.82, -z0], [X0, T, -z1], [X1, T, -z1]], g);
    w.flat([[x1, 0.82, z0], [x1, 0.82, -z0], [X1, T, -z1], [X1, T, z1]], g);
    w.flat([[x0, 0.82, -z0], [x0, 0.82, z0], [X0, T, z1], [X0, T, -z1]], g);
    w.box(X0 - 0.03, X1 + 0.03, T - 0.03, T + 0.05, -z1 - 0.02, z1 + 0.02, paint, { r: 0.03, small: true });
    for (const q of [1, -1]) {
      const c = (X0 + X1) / 2;
      const a = q > 0 ? [[c - 0.05, 0.82, z0 + 0.004], [c + 0.05, 0.82, z0 + 0.004], [c + 0.05, T, z1 + 0.004], [c - 0.05, T, z1 + 0.004]] : [[c + 0.05, 0.82, -z0 - 0.004], [c - 0.05, 0.82, -z0 - 0.004], [c - 0.05, T, -z1 - 0.004], [c + 0.05, T, -z1 - 0.004]];
      w.flat(a, paint);
    }
    for (const x of [-L2 + 0.74, L2 - 0.78]) for (const q of [-1, 1]) {
      w.tube([x, 0.33, q * (W2 - 0.16)], [x, 0.33, q * (W2 + 0.03)], 0.33, m.tyre, 14, { step: 9 });
      w.tube([x, 0.33, q * (W2 + 0.03)], [x, 0.33, q * (W2 + 0.045)], 0.19, m.sill, 10, { step: 9 });
    }
    for (const q of [-1, 1]) {
      w.box(L2 - 0.03, L2 + 0.03, 0.56, 0.72, q * 0.6 - 0.18, q * 0.6 + 0.18, m.white, { small: true });
      w.box(-L2 - 0.03, -L2 + 0.03, 0.56, 0.74, q * 0.62 - 0.16, q * 0.62 + 0.16, m.nR, { small: true });
      w.glow(L2 + 0.1, 0.64, q * 0.6, 1.5, '#fff0cf', 0.5);
      w.glow(-L2 - 0.1, 0.64, q * 0.62, 1.1, '#ff4a3a', 0.45);
    }
    w.box(-L2 - 0.02, L2 + 0.02, 0.3, 0.42, -W2 - 0.015, W2 + 0.015, m.dark, { r: 0.04 });
  };
  const cab = (words, style, key) => {
    car(M(key === 'free' ? '#f08a2c' : '#dfe3e6', { gloss: 0.5 }));
    // the lamp on the roof
    w.box(-0.28, 0.12, 1.49, 1.7, -0.34, 0.34, m.dark, { r: 0.04 });
    w.sign(0.135, 1.6, 0, 0.62, 0.17, '+x', '택시', { style: 'taxi' });
    // from behind one has to see whether it is worth running
    w.sign(-0.295, 1.6, 0, 0.64, 0.2, '-x', words, { style });
    // on the glass, at the slope of the glass
    w.sign(-1.592, 1.127, 0, 0.7, 0.24, '-x', words, { style, pitch: -0.628 });
    w.sign(0.761, 1.108, -0.2, 0.6, 0.24, '+x', words, { style, pitch: -0.7255 });
    w.sign(-0.02, 1.62, 0.36, 0.3, 0.16, '+z', words, { style });
    w.glow(-0.08, 1.64, 0, 1.3, key === 'free' ? '#ff5a3a' : '#5aa0ff', 0.4);
  };
  thing('taxiFree', 2.6, () => cab('빈차', 'cabFree', 'free'));
  thing('taxiBusy', 2.6, () => cab('예약', 'cabBusy', 'busy'));
  thing('carA', 2.6, () => car(M('#3a4b66', { gloss: 0.5 })));
  // the beer lorry: a flat bed full of kegs, tail board toward -x
  thing('lorry', 3.4, () => {
    const c = M('#2f8a5a', { gloss: 0.35 });
    w.box(1.15, 2.7, 0.35, 1.1, -0.95, 0.95, c, { r: 0.1 });
    w.box(1.2, 2.55, 1.1, 2.1, -0.9, 0.9, c, { r: 0.14 });
    const g = M('#263145', { gloss: 0.7 });
    w.flat([[2.56, 1.2, 0.78], [2.56, 1.2, -0.78], [2.56, 1.95, -0.74], [2.56, 1.95, 0.74]], g);
    for (const q of [-1, 1]) w.flat(q > 0 ? [[1.4, 1.2, 0.905], [2.35, 1.2, 0.905], [2.35, 1.9, 0.905], [1.4, 1.9, 0.905]] : [[2.35, 1.2, -0.905], [1.4, 1.2, -0.905], [1.4, 1.9, -0.905], [2.35, 1.9, -0.905]], g);
    w.box(-2.5, 1.1, 0.7, 0.84, -0.98, 0.98, m.iron, { r: 0.02 });
    for (const q of [-1, 1]) for (const y of [1.2, 1.6]) w.tube([-2.4, y, q * 0.95], [1.1, y, q * 0.95], 0.025, m.steel, 5);
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) {
      const x = -0.35 + i * 0.44, z = -0.6 + j * 0.6;
      w.cyl(x, z, 0.84, 1.42, 0.21, m.steel, 12);
      w.cyl(x, z, 0.98, 1.02, 0.222, m.metal, 12, { caps: false });
      w.cyl(x, z, 1.24, 1.28, 0.222, m.metal, 12, { caps: false });
    }
    w.box(-3.9, -2.45, 0.02, 0.08, -0.9, 0.9, m.steel, { r: 0.02 });
    for (const x of [-1.5, 1.95]) for (const q of [-1, 1]) w.tube([x, 0.36, q * 0.72], [x, 0.36, q * 0.96], 0.36, m.tyre, 14, { step: 9 });
    w.sign(-0.6, 1.0, 0.99, 2.2, 0.5, '+z', '시원한 생맥주', { style: 'bY' });
    w.sign(-0.6, 1.0, -0.99, 2.2, 0.5, '-z', '시원한 생맥주', { style: 'bY' });
    for (const q of [-1, 1]) {
      w.box(2.66, 2.74, 0.6, 0.78, q * 0.62 - 0.16, q * 0.62 + 0.16, m.white, { small: true });
      w.box(-2.54, -2.48, 0.72, 0.82, q * 0.8 - 0.12, q * 0.8 + 0.12, m.nR, { small: true });
    }
  });
  return w;
}
