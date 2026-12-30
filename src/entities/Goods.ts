import * as THREE from 'three';
import { defineProp, type PropKind } from './Props';
import { softBox } from './Toy';

/**
 * What is for sale: in the convenience store and on the cart of the 만물상. A little larger than life, so that one
 * look tells what it is. Unlike other props they stand on y = 0, their face to +z.
 */
declare module './Props' {
  interface PropNames {
    gCan: 1; gRice: 1; gPatch: 1; gInsole: 1; gBrace: 1; gSocks: 1; gHeat: 1; gBalls: 1; gBook: 1; gPill: 1;
    gIron: 1; gTights: 1; gCorn: 1; gGlasses: 1; gCandy: 1; gSpikes: 1; gCells: 1; gDisc: 1; basket: 1; gSack: 1;
    gGloves: 1; gScratch: 1; gLid: 1; gBrolly: 1; gVita: 1; gStep: 1; gPig: 1; gUnder: 1; gCharm: 1; gTowel: 1; gPower: 1; gMagnet: 1; gWhistle: 1; gBell: 1;
  }
}
const HALF = Math.PI / 2;

/** A flat thing cut out along an outline, d thick, standing up. */
function plate(points: [number, number][], d: number, bevel = 0.004): THREE.BufferGeometry {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -d / 2);
  return g;
}
/** The outline of a sole, heel at the bottom. */
function sole(k = 1): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    const y = 0.13 - Math.cos(a) * 0.13;
    const t = y / 0.26;
    // narrow at the arch, wide at the ball of the foot
    const half = (0.034 + 0.02 * Math.sin(Math.max(0, t - 0.35) * 2.4) - 0.006 * Math.exp(-(((t - 0.42) / 0.12) ** 2))) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6));
    out.push([Math.sign(Math.sin(a)) * half * k + 0.008 * Math.sin(t * 3), y * k]);
  }
  return out;
}

defineProp('gCan', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 20), '#1b2d6b', at(0, 0.115, 0));
  k.add(new THREE.CylinderGeometry(0.0505, 0.0505, 0.028, 20), '#ff4d3d', at(0, 0.04, 0));
  k.add(new THREE.CylinderGeometry(0.04, 0.05, 0.02, 20), '#dfe3ea', at(0, 0.224, 0));
  k.add(new THREE.CylinderGeometry(0.041, 0.041, 0.008, 20), '#aab2c0', at(0, 0.236, 0));
  k.add(new THREE.CylinderGeometry(0.05, 0.042, 0.016, 20), '#dfe3ea', at(0, 0.008, 0));
  // a flash of lightning
  k.add(plate([[0.012, 0.06], [-0.026, 0], [-0.003, 0], [-0.014, -0.058], [0.028, 0.012], [0.004, 0.012]], 0.006, 0.002), '#ffd23f', at(0, 0.128, 0.0515), 0, 0, null, 0.35);
});
defineProp('gRice', (k, at) => {
  const tri = (r: number, d: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    const c = 0.03;
    const P = [0, 1, 2].map((i) => [Math.sin((i * 2 * Math.PI) / 3) * r, Math.cos((i * 2 * Math.PI) / 3) * r]);
    P.forEach(([x, y], i) => {
      const [px, py] = P[(i + 2) % 3];
      const [nx, ny] = P[(i + 1) % 3];
      const l = Math.hypot(px - x, py - y);
      const a = [x + ((px - x) / l) * c, y + ((py - y) / l) * c];
      const b = [x + ((nx - x) / l) * c, y + ((ny - y) / l) * c];
      if (i === 0) s.moveTo(a[0], a[1]);
      else s.lineTo(a[0], a[1]);
      s.quadraticCurveTo(x, y, b[0], b[1]);
    });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3 });
    g.translate(0, 0, -d / 2);
    return g;
  };
  k.add(tri(0.115, 0.05), '#fbf8ef', at(0, 0.075, 0));
  k.add(softBox(0.11, 0.115, 0.082, 0.16, 14), '#1d2a24', at(0, 0.062, 0));
  k.add(new THREE.BoxGeometry(0.105, 0.046, 0.004), '#ff7a2a', at(0, 0.064, 0.042));
  k.add(new THREE.BoxGeometry(0.06, 0.014, 0.004), '#fffaf0', at(0, 0.066, 0.0445));
});
const patch = (n: number) => (k: Parameters<Parameters<typeof defineProp>[1]>[0], at: Parameters<Parameters<typeof defineProp>[1]>[1]): void => {
  for (let i = n - 1; i >= 0; i -= 1) {
    const z = -0.052 * i;
    k.add(new THREE.BoxGeometry(0.21, 0.16, 0.045), '#f7f6f0', at(0.012 * i, 0.08, z));
    k.add(new THREE.BoxGeometry(0.211, 0.045, 0.046), '#1f9a5a', at(0.012 * i, 0.03, z));
    if (i === 0) {
      // where it hurts, in rings (never a red cross on white: that sign is the Red Cross's own, by law)
      for (const [r, c, out] of [[0.032, '#ffb7a6', 0.0236], [0.021, '#ff7a5c', 0.0246], [0.0105, '#d8322c', 0.0256]] as [number, string, number][])
        k.add(new THREE.CylinderGeometry(r, r, 0.002, 22), c, at(-0.055, 0.107, out, 1, 1, 1, HALF, 0, 0));
      for (const [y, w] of [[0.118, 0.07], [0.094, 0.05]]) k.add(new THREE.BoxGeometry(w, 0.012, 0.003), '#8fa39a', at(0.035 + (w - 0.07) / 2, y, 0.0235));
    }
  }
  // one of them, out of the box
  k.add(softBox(0.12, 0.09, 0.012, 0.18, 12), '#f0cfa4', at(0.055, 0.047, 0.05, 1, 1, 1, -0.22, -0.12, 0.08));
};
defineProp('gPatch', patch(1));
defineProp('gInsole', (k, at) => {
  for (const s of [1, -1]) {
    k.add(plate(sole(0.98), 0.014, 0.006), '#3f8fe0', at(s * 0.056, 0.004, -0.01 * s, s, 1, 1, -0.1, 0, s * -0.05));
    k.add(plate(sole(0.62), 0.006, 0.004), '#fff3da', at(s * 0.058, 0.05, 0.008 - 0.01 * s, s, 1, 1, -0.1, 0, s * -0.05));
  }
});
defineProp('gIron', (k, at) => {
  for (const s of [1, -1]) {
    k.add(plate(sole(0.98), 0.014, 0.005), '#8792a4', at(s * 0.056, 0.004, 0, s, 1, 1, -0.1, 0, s * -0.05));
    for (const [x, y] of [[0, 0.035], [0.012, 0.13], [-0.012, 0.13], [0.018, 0.2], [-0.012, 0.2]]) k.add(new THREE.SphereGeometry(0.008, 8, 6), '#e9eef6', at(s * 0.06 + x, y, 0.024 - y * 0.1, 1, 1, 0.6));
  }
});
defineProp('gBrace', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.05, 0.046, 0.17, 18, 1, true), '#22262f', at(-0.02, 0.15, 0));
  k.add(new THREE.CylinderGeometry(0.044, 0.044, 0.168, 18), '#0e1015', at(-0.02, 0.149, 0));
  k.add(new THREE.SphereGeometry(0.052, 16, 12), '#22262f', at(-0.02, 0.066, 0, 1, 1, 0.94));
  k.add(new THREE.CylinderGeometry(0.045, 0.04, 0.11, 18), '#22262f', at(0.05, 0.05, 0, 1, 1, 0.92, 0, 0, HALF));
  k.add(new THREE.CylinderGeometry(0.034, 0.034, 0.112, 18), '#0e1015', at(0.051, 0.05, 0, 1, 1, 0.92, 0, 0, HALF));
  for (const [y, r] of [[0.215, 0.051], [0.13, 0.0495]]) k.add(new THREE.CylinderGeometry(r, r, 0.02, 18, 1, true), '#38c6ff', at(-0.02, y, 0));
  k.add(new THREE.TorusGeometry(0.05, 0.009, 8, 20), '#38c6ff', at(0.0, 0.082, 0, 1, 1, 1, 0.2, HALF * 0.55, 0.5));
});
defineProp('gSocks', (k, at) => {
  for (const [s, c] of [[1, '#e4584c'], [-1, '#ffb52e']] as const) {
    const x = s * 0.042;
    k.add(softBox(0.076, 0.17, 0.06, 0.55, 14), c, at(x, 0.15, -0.02));
    k.add(softBox(0.076, 0.066, 0.13, 0.6, 14), c, at(x, 0.036, 0.02));
    k.add(new THREE.CylinderGeometry(0.041, 0.041, 0.03, 16), '#fffaf0', at(x, 0.232, -0.02, 1, 1, 0.8));
    for (const y of [0.13, 0.17]) k.add(new THREE.CylinderGeometry(0.0405, 0.0405, 0.013, 16), '#fffaf0', at(x, y, -0.02, 1, 1, 0.8));
  }
});
defineProp('gHeat', (k, at) => {
  for (const [x, y, z, r] of [[0.03, 0.105, -0.03, -0.12], [-0.02, 0.1, 0.012, 0.06]] as const) {
    k.add(softBox(0.15, 0.2, 0.032, 0.22, 14), '#ff7a2a', at(x, y, z, 1, 1, 1, -0.08, 0, r));
    for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.146, 0.014, 0.01), '#e2433a', at(x + Math.sin(-r) * s * 0.09, y + s * 0.09, z, 1, 1, 1, -0.08, 0, r));
  }
  // a flame
  k.add(plate([[0, 0.055], [0.02, 0.02], [0.034, -0.004], [0.028, -0.034], [0, -0.046], [-0.028, -0.034], [-0.034, -0.004], [-0.016, 0.012]], 0.005, 0.002), '#fff3da', at(-0.02, 0.105, 0.029, 1, 1, 1, -0.08, 0, 0.06));
  k.add(plate([[0, 0.02], [0.014, -0.008], [0.01, -0.028], [-0.01, -0.028], [-0.014, -0.008]], 0.005, 0.002), '#e2433a', at(-0.02, 0.098, 0.033, 1, 1, 1, -0.08, 0, 0.06));
});
defineProp('gBalls', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.062, 0.058, 0.15, 20), '#ffd23f', at(0, 0.078, 0));
  for (let i = 0; i < 46; i += 1) {
    const a = i * 2.4;
    const y = 0.018 + ((i * 7) % 46) * 0.0028;
    k.add(new THREE.SphereGeometry(0.0125, 7, 5), i % 5 ? '#ffe47a' : '#ff9a30', at(Math.cos(a) * 0.057, y, Math.sin(a) * 0.057));
  }
  k.add(new THREE.CylinderGeometry(0.066, 0.066, 0.036, 20), '#e2433a', at(0, 0.17, 0));
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 16), '#b8302a', at(0, 0.193, 0));
});
defineProp('gBook', (k, at) => {
  k.add(new THREE.BoxGeometry(0.17, 0.225, 0.07), '#f3ead2', at(0.006, 0.115, 0));
  for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.184, 0.235, 0.01), '#7a1f2b', at(0, 0.118, s * 0.039));
  k.add(new THREE.BoxGeometry(0.012, 0.235, 0.086), '#7a1f2b', at(-0.088, 0.118, 0));
  k.add(new THREE.BoxGeometry(0.13, 0.05, 0.004), '#f0c86a', at(0.004, 0.17, 0.045));
  k.add(new THREE.BoxGeometry(0.08, 0.012, 0.004), '#f0c86a', at(0.004, 0.06, 0.045));
});
defineProp('gPill', (k, at) => {
  k.add(softBox(0.18, 0.06, 0.15, 0.14, 12), '#a3212b', at(0, 0.03, 0));
  k.add(new THREE.BoxGeometry(0.184, 0.012, 0.154), '#f0c86a', at(0, 0.058, 0));
  k.add(softBox(0.15, 0.03, 0.12, 0.3, 12), '#fff3da', at(0, 0.062, 0));
  k.add(softBox(0.18, 0.15, 0.014, 0.12, 12), '#a3212b', at(0, 0.128, -0.085, 1, 1, 1, -0.24, 0, 0));
  k.add(softBox(0.14, 0.11, 0.01, 0.16, 12), '#f0c86a', at(0, 0.128, -0.076, 1, 1, 1, -0.24, 0, 0));
  k.add(new THREE.SphereGeometry(0.043, 20, 14), '#ffcf4a', at(0, 0.1, 0.004), 0, 0, null, 0.3);
});
defineProp('gTights', (k, at) => {
  for (const s of [1, -1]) {
    const x = s * 0.042;
    k.add(new THREE.CylinderGeometry(0.043, 0.027, 0.22, 16), '#2b2440', at(x, 0.17, -0.01, 1, 1, 0.75));
    k.add(softBox(0.052, 0.055, 0.11, 0.6, 12), '#2b2440', at(x, 0.034, 0.018));
    k.add(new THREE.CylinderGeometry(0.0455, 0.0445, 0.034, 16), '#ff6fa8', at(x, 0.28, -0.01, 1, 1, 0.75));
    for (const y of [0.1, 0.15, 0.2]) k.add(new THREE.CylinderGeometry(0.0285 + (y - 0.06) * 0.075, 0.0285 + (y - 0.07) * 0.075, 0.008, 16), '#8a7ad0', at(x, y, -0.01, 1, 1, 0.77));
  }
});
defineProp('gCorn', (k, at) => {
  k.add(new THREE.CapsuleGeometry(0.047, 0.13, 6, 16), '#ffc42e', at(0, 0.15, 0));
  for (let i = 0; i < 9; i += 1) {
    for (let j = 0; j < 11; j += 1) {
      const a = (j / 11) * Math.PI * 2 + (i % 2) * 0.285;
      const y = 0.09 + i * 0.0172;
      const r = 0.047 * (i > 6 ? 1 - (i - 6) * 0.13 : 1);
      k.add(new THREE.SphereGeometry(0.0125, 6, 5), (i * 3 + j) % 7 === 0 ? '#ffe07a' : '#ffcf45', at(Math.cos(a) * r, y, Math.sin(a) * r, 1, 0.8, 1));
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    k.add(softBox(0.07, 0.17, 0.018, 0.7, 10), i % 2 ? '#7cc04a' : '#5ba63c', at(Math.cos(a) * 0.05, 0.075, Math.sin(a) * 0.05, 1, 1, 1, Math.sin(a) * 0.34, HALF - a, Math.cos(a) * -0.3));
  }
  k.add(new THREE.CylinderGeometry(0.014, 0.012, 0.04, 8), '#8fb85a', at(0, 0.012, 0));
});
defineProp('gGlasses', (k, at) => {
  k.add(softBox(0.13, 0.03, 0.07, 0.3, 10), '#4a3626', at(0, 0.015, 0));
  k.add(new THREE.CylinderGeometry(0.01, 0.014, 0.08, 10), '#4a3626', at(0, 0.06, -0.005));
  for (const s of [1, -1]) {
    k.add(new THREE.TorusGeometry(0.05, 0.009, 10, 26), '#d8433f', at(s * 0.062, 0.125, 0.012));
    k.add(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 24), '#d6f1ff', at(s * 0.062, 0.125, 0.012, 1, 1, 1, HALF, 0, 0), 0, 0, null, 0.35);
    k.add(new THREE.BoxGeometry(0.008, 0.01, 0.12), '#d8433f', at(s * 0.115, 0.13, -0.045));
  }
  k.add(new THREE.TorusGeometry(0.014, 0.006, 8, 12, Math.PI), '#d8433f', at(0, 0.127, 0.012));
});
defineProp('gCandy', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 20), '#7a1f1a', at(0, 0.067, 0));
  for (let i = 0; i < 30; i += 1) {
    const a = i * 2.4;
    k.add(new THREE.SphereGeometry(0.019, 8, 6), ['#ff5a48', '#e2433a', '#ff8a5a'][i % 3], at(Math.cos(a) * 0.06, 0.02 + ((i * 11) % 30) * 0.0036, Math.sin(a) * 0.06));
  }
  k.add(new THREE.BoxGeometry(0.09, 0.05, 0.01), '#fff3da', at(0, 0.066, 0.079));
  k.add(plate([[0, 0.016], [0.009, -0.004], [0.004, -0.018], [-0.004, -0.018], [-0.009, -0.004]], 0.004, 0.001), '#e2433a', at(0, 0.068, 0.086));
  k.add(new THREE.CylinderGeometry(0.074, 0.074, 0.032, 20), '#f0c86a', at(0, 0.148, 0));
});
defineProp('gSpikes', (k, at) => {
  k.add(new THREE.TorusGeometry(0.085, 0.014, 10, 28), '#22262f', at(0, 0.12, 0, 0.78, 1.18, 1, -0.12, 0, 0));
  for (const y of [0.07, 0.12, 0.17]) k.add(new THREE.BoxGeometry(0.12, 0.012, 0.012), '#8792a4', at(0, y, 0.01));
  for (const [x, y] of [[-0.04, 0.07], [0.04, 0.07], [-0.045, 0.12], [0.045, 0.12], [-0.035, 0.17], [0.035, 0.17], [0, 0.095], [0, 0.145]]) {
    k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 10), '#aab2c0', at(x, y, 0.018, 1, 1, 1, HALF, 0, 0));
    k.add(new THREE.ConeGeometry(0.011, 0.034, 10), '#eef2f8', at(x, y, 0.038, 1, 1, 1, HALF, 0, 0));
  }
});
defineProp('gCells', (k, at) => {
  for (let i = 0; i < 4; i += 1) {
    const x = -0.072 + i * 0.048;
    k.add(new THREE.CylinderGeometry(0.0225, 0.0225, 0.085, 16), '#22262f', at(x, 0.046, 0));
    k.add(new THREE.CylinderGeometry(0.0228, 0.0228, 0.055, 16), '#f0a52e', at(x, 0.115, 0));
    k.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 10), '#dfe3ea', at(x, 0.148, 0));
    k.add(new THREE.BoxGeometry(0.014, 0.004, 0.002), '#fffaf0', at(x, 0.112, 0.0225));
    k.add(new THREE.BoxGeometry(0.004, 0.014, 0.002), '#fffaf0', at(x, 0.112, 0.0226));
  }
});
defineProp('gDisc', (k, at) => {
  k.add(new THREE.BoxGeometry(0.2, 0.18, 0.018), '#2a2f3c', at(-0.02, 0.092, -0.022, 1, 1, 1, -0.1, 0, 0));
  k.add(new THREE.BoxGeometry(0.176, 0.17, 0.004), '#f3a6c4', at(-0.012, 0.093, -0.011, 1, 1, 1, -0.1, 0, 0));
  k.add(plate([[0, 0.032], [0.03, 0.058], [0.056, 0.03], [0.03, -0.02], [0, -0.05], [-0.03, -0.02], [-0.056, 0.03], [-0.03, 0.058]], 0.003, 0.002), '#e2433a', at(-0.03, 0.095, -0.006, 0.8, 0.8, 1, -0.1, 0, 0));
  k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.005, 30), '#dfe9ff', at(0.05, 0.078, 0.02, 1, 1, 1, HALF - 0.1, 0, 0), 0, 0, null, 0.2);
  k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.006, 26), '#b9d2ff', at(0.05, 0.078, 0.0205, 1, 1, 1, HALF - 0.1, 0, 0), 0, 0, null, 0.2);
  k.add(new THREE.CylinderGeometry(0.02, 0.02, 0.007, 16), '#2a2f3c', at(0.05, 0.078, 0.021, 1, 1, 1, HALF - 0.1, 0, 0));
});
// ---------------------------------------------------------------- only from the cart
defineProp('gGloves', (k, at) => {
  for (const [s, z] of [[1, 0.02], [-1, -0.02]] as const) {
    const x = s * 0.045;
    k.add(softBox(0.075, 0.09, 0.034, 0.5, 12), '#fbfaf2', at(x, 0.115, z));
    k.add(softBox(0.062, 0.07, 0.012, 0.5, 10), '#e2433a', at(x, 0.118, z + 0.017));
    for (let i = 0; i < 4; i += 1) {
      k.add(new THREE.CapsuleGeometry(0.0095, 0.05, 4, 8), '#fbfaf2', at(x - 0.028 + i * 0.0187, 0.185 - Math.abs(i - 1.6) * 0.006, z));
      k.add(new THREE.SphereGeometry(0.0098, 8, 6), '#e2433a', at(x - 0.028 + i * 0.0187, 0.206 - Math.abs(i - 1.6) * 0.006, z + 0.003));
    }
    k.add(new THREE.CapsuleGeometry(0.0105, 0.035, 4, 8), '#fbfaf2', at(x + s * 0.046, 0.125, z, 1, 1, 1, 0, 0, s * -0.7));
    k.add(softBox(0.07, 0.055, 0.032, 0.3, 10), '#e9e4d2', at(x, 0.045, z));
    k.add(new THREE.BoxGeometry(0.072, 0.008, 0.034), '#ffb52e', at(x, 0.024, z));
  }
});
defineProp('gScratch', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.0085, 0.011, 0.27, 10), '#d8a75c', at(0.012, 0.14, 0, 1, 1, 1, 0, 0, 0.08));
  k.add(softBox(0.06, 0.05, 0.014, 0.5, 10), '#e3b56a', at(0, 0.285, 0, 1, 1, 1, 0, 0, 0.08));
  for (let i = 0; i < 4; i += 1) k.add(new THREE.CapsuleGeometry(0.0062, 0.026, 4, 7), '#e3b56a', at(-0.0225 + i * 0.0148, 0.312, 0.008, 1, 1, 1, 0.9, 0, 0.08));
  k.add(new THREE.SphereGeometry(0.02, 12, 9), '#c0211a', at(0.024, 0.018, 0));
  k.add(new THREE.TorusGeometry(0.0118, 0.004, 6, 14), '#c0211a', at(0.017, 0.08, 0, 1, 1, 1, HALF, 0, 0));
});
defineProp('gLid', (k, at) => {
  k.add(new THREE.SphereGeometry(0.135, 28, 8, 0, Math.PI * 2, 0, HALF), '#e3c65a', at(0, 0.14, 0, 1, 0.34, 1, HALF, 0, 0));
  k.add(new THREE.TorusGeometry(0.135, 0.008, 8, 30), '#c9a93c', at(0, 0.14, 0));
  k.add(new THREE.TorusGeometry(0.085, 0.003, 6, 26), '#f6e08a', at(0, 0.14, 0.036));
  k.add(new THREE.CylinderGeometry(0.012, 0.014, 0.024, 12), '#22262f', at(0, 0.14, 0.055, 1, 1, 1, HALF, 0, 0));
  k.add(new THREE.SphereGeometry(0.025, 14, 9), '#22262f', at(0, 0.14, 0.074, 1, 1, 0.6));
});
defineProp('gBrolly', (k, at) => {
  k.add(new THREE.CapsuleGeometry(0.033, 0.15, 6, 16), '#2b4fae', at(0, 0.155, 0, 1, 1, 1, 0, 0, -0.16));
  for (let i = 0; i < 5; i += 1) k.add(softBox(0.012, 0.17, 0.02, 0.5, 8), i % 2 ? '#3f6bdc' : '#2b4fae', at(Math.sin(i * 1.257) * 0.03 + 0.001, 0.155, Math.cos(i * 1.257) * 0.03, 1, 1, 1, 0, i * 1.257, -0.16));
  k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 16), '#ffd23f', at(-0.004, 0.13, 0, 1, 1, 1, 0, 0, -0.16));
  k.add(new THREE.CylinderGeometry(0.02, 0.023, 0.07, 14), '#22262f', at(-0.02, 0.036, 0, 1, 1, 1, 0, 0, -0.16));
  k.add(new THREE.SphereGeometry(0.008, 8, 6), '#e2433a', at(-0.018, 0.05, 0.022));
  k.add(new THREE.CylinderGeometry(0.006, 0.01, 0.02, 8), '#dfe3ea', at(0.024, 0.27, 0, 1, 1, 1, 0, 0, -0.16));
});
defineProp('gVita', (k, at) => {
  k.add(softBox(0.21, 0.11, 0.13, 0.08, 10), '#ff9a30', at(0, 0.055, 0));
  k.add(new THREE.BoxGeometry(0.212, 0.03, 0.132), '#fffaf0', at(0, 0.06, 0));
  k.add(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 16), '#ffd23f', at(-0.06, 0.06, 0.067, 1, 1, 1, HALF, 0, 0));
  for (let i = 0; i < 3; i += 1) {
    const x = -0.06 + i * 0.06;
    k.add(new THREE.CylinderGeometry(0.023, 0.023, 0.09, 16), '#a35a22', at(x, 0.145, 0));
    k.add(new THREE.CylinderGeometry(0.0235, 0.0235, 0.034, 16), '#ffe14a', at(x, 0.145, 0));
    k.add(new THREE.CylinderGeometry(0.011, 0.02, 0.02, 12), '#a35a22', at(x, 0.2, 0));
    k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 12), '#fffaf0', at(x, 0.217, 0));
  }
});
defineProp('gStep', (k, at) => {
  k.add(softBox(0.16, 0.13, 0.04, 0.45, 16), '#38c6ff', at(0, 0.09, 0, 1, 1, 1, -0.16, 0, 0));
  k.add(softBox(0.11, 0.055, 0.01, 0.2, 10), '#dff0d2', at(0, 0.106, 0.018, 1, 1, 1, -0.16, 0, 0), 0, 0, null, 0.3);
  // 1 2 0, more or less
  for (const [x, w, h] of [[-0.032, 0.006, 0.034], [-0.004, 0.018, 0.006], [0.004, 0.006, 0.034], [0.03, 0.006, 0.034], [0.044, 0.006, 0.034]]) k.add(new THREE.BoxGeometry(w, h, 0.003), '#22362c', at(x, 0.107, 0.0245, 1, 1, 1, -0.16, 0, 0));
  for (const s of [1, -1]) k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 14), s > 0 ? '#ffd23f' : '#fffaf0', at(s * 0.03, 0.057, 0.026, 1, 1, 1, HALF - 0.16, 0, 0));
  k.add(softBox(0.05, 0.09, 0.012, 0.3, 8), '#22262f', at(0, 0.1, -0.034, 1, 1, 1, -0.16, 0, 0));
});
defineProp('gPig', (k, at) => {
  const P = '#ff9ab4';
  k.add(new THREE.SphereGeometry(0.095, 22, 16), P, at(0, 0.115, 0, 0.95, 0.86, 1.08));
  k.add(new THREE.CylinderGeometry(0.034, 0.036, 0.03, 16), '#ff7f9f', at(0, 0.11, 0.105, 1, 1, 0.82, HALF, 0, 0));
  for (const s of [1, -1]) {
    k.add(new THREE.SphereGeometry(0.0062, 8, 6), '#8a2f47', at(s * 0.012, 0.11, 0.12));
    k.add(new THREE.SphereGeometry(0.011, 10, 8), '#1d1a24', at(s * 0.042, 0.142, 0.081));
    k.add(new THREE.ConeGeometry(0.027, 0.045, 4), '#ff7f9f', at(s * 0.05, 0.196, 0.036, 1, 1, 0.5, 0.35, s * 0.4, s * -0.3));
    for (const z of [0.05, -0.05]) k.add(new THREE.CylinderGeometry(0.02, 0.018, 0.045, 12), '#ff7f9f', at(s * 0.048, 0.024, z));
  }
  k.add(new THREE.BoxGeometry(0.052, 0.006, 0.01), '#5a1f30', at(0, 0.197, -0.004));
  k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.005, 18), '#ffd23f', at(0, 0.216, -0.004, 1, 1, 1, 0, 0, HALF), 0, 0, null, 0.3);
  k.add(new THREE.TorusGeometry(0.014, 0.005, 6, 14, 5), '#ff7f9f', at(0, 0.13, -0.108));
});
defineProp('gUnder', (k, at) => {
  const R = '#d5222a';
  k.add(softBox(0.14, 0.14, 0.05, 0.3, 14), R, at(0, 0.155, 0));
  for (const s of [1, -1]) {
    k.add(softBox(0.05, 0.13, 0.045, 0.45, 10), R, at(s * 0.088, 0.16, 0, 1, 1, 1, 0, 0, s * 0.42));
    k.add(softBox(0.043, 0.024, 0.047, 0.4, 8), '#fff3da', at(s * 0.115, 0.101, 0, 1, 1, 1, 0, 0, s * 0.42));
    k.add(softBox(0.062, 0.1, 0.045, 0.4, 10), '#b81a22', at(s * 0.034, 0.05, -0.004));
  }
  k.add(new THREE.TorusGeometry(0.032, 0.009, 8, 18), '#fff3da', at(0, 0.224, 0.004, 1.1, 0.55, 1));
  for (const y of [0.195, 0.165, 0.135]) k.add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 10), '#fff3da', at(0, y, 0.027, 1, 1, 1, HALF, 0, 0));
});
defineProp('gCharm', (k, at) => {
  k.add(new THREE.BoxGeometry(0.115, 0.23, 0.005), '#ffd64a', at(0, 0.125, 0, 1, 1, 1, -0.12, 0, 0));
  const ink = (x: number, y: number, w: number, h: number, r = 0): void => void k.add(new THREE.BoxGeometry(w, h, 0.003), '#c0211a', at(x, y, 0.0045 - (y - 0.125) * 0.12, 1, 1, 1, -0.12, 0, r));
  ink(0, 0.21, 0.07, 0.008);
  ink(0, 0.192, 0.045, 0.008);
  ink(0, 0.15, 0.008, 0.085);
  for (const s of [1, -1]) {
    ink(s * 0.026, 0.165, 0.045, 0.008, s * 0.6);
    ink(s * 0.028, 0.128, 0.05, 0.008, s * -0.6);
    ink(s * 0.02, 0.07, 0.007, 0.05, s * 0.4);
  }
  ink(0, 0.092, 0.06, 0.008);
  ink(0, 0.048, 0.05, 0.008);
  k.add(new THREE.TorusGeometry(0.014, 0.004, 6, 16), '#c0211a', at(0, 0.071, 0.012, 1, 1, 1, -0.12, 0, 0));
});
defineProp('gTowel', (k, at) => {
  k.add(softBox(0.15, 0.21, 0.036, 0.3, 14), '#1f9a5a', at(0, 0.11, 0, 1, 1, 1, -0.1, 0, 0.05));
  for (let i = 0; i < 4; i += 1) k.add(new THREE.BoxGeometry(0.151, 0.007, 0.04), i % 2 ? '#0f5c36' : '#fffaf0', at(0.004 - i * 0.002, 0.06 + i * 0.034, 0, 1, 1, 1, -0.1, 0, 0.05));
  k.add(softBox(0.13, 0.014, 0.034, 0.4, 8), '#e9e4d2', at(0.004, 0.008, 0));
  k.add(new THREE.TorusGeometry(0.014, 0.0035, 6, 12), '#fffaf0', at(-0.06, 0.224, -0.012));
});
defineProp('gPower', (k, at) => {
  k.add(softBox(0.11, 0.2, 0.034, 0.24, 14), '#f4f6fa', at(0, 0.105, 0, 1, 1, 1, -0.1, 0, 0));
  for (let i = 0; i < 4; i += 1) k.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10), '#35e08a', at(-0.024 + i * 0.016, 0.062, 0.0235, 1, 1, 1, HALF - 0.1, 0, 0), 0, 0, null, 1);
  k.add(plate([[0.012, 0.045], [-0.02, 0], [-0.002, 0], [-0.01, -0.042], [0.021, 0.009], [0.003, 0.009]], 0.004, 0.001), '#ffb52e', at(0, 0.137, 0.0155, 1, 1, 1, -0.1, 0, 0), 0, 0, null, 0.4);
  k.add(new THREE.TorusGeometry(0.036, 0.005, 8, 20, Math.PI), '#22262f', at(0.036, 0.205, -0.02));
  k.add(softBox(0.018, 0.034, 0.01, 0.3, 8), '#22262f', at(0.072, 0.19, -0.02));
});
defineProp('gMagnet', (k, at) => {
  k.add(new THREE.TorusGeometry(0.066, 0.022, 12, 26, Math.PI), '#e2433a', at(0, 0.145, 0));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.075, 14), '#e2433a', at(s * 0.066, 0.11, 0));
    k.add(new THREE.CylinderGeometry(0.0225, 0.0225, 0.05, 14), '#eef2f8', at(s * 0.066, 0.05, 0));
    k.add(plate([[0.006, 0.02], [-0.009, 0], [-0.001, 0], [-0.005, -0.02], [0.01, 0.004], [0.002, 0.004]], 0.003, 0.001), '#ffd23f', at(s * 0.118, 0.052, 0, 1, 1, 1, 0, 0, s * -0.5), 0, 0, null, 0.5);
  }
});
defineProp('gWhistle', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 22), '#ff7a2a', at(-0.025, 0.09, 0, 1, 1, 1, HALF, 0, 0));
  k.add(softBox(0.12, 0.034, 0.05, 0.2, 10), '#ff7a2a', at(0.055, 0.128, 0));
  k.add(new THREE.BoxGeometry(0.022, 0.012, 0.04), '#3a1c0c', at(0.02, 0.146, 0));
  k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.052, 20), '#ffb07a', at(-0.025, 0.09, 0, 1, 1, 1, HALF, 0, 0));
  k.add(new THREE.SphereGeometry(0.016, 10, 8), '#fff3da', at(-0.018, 0.084, 0.02));
  k.add(new THREE.TorusGeometry(0.016, 0.004, 6, 14), '#aab2c0', at(-0.088, 0.09, 0));
  k.add(new THREE.TorusGeometry(0.05, 0.0048, 6, 24, 4.4), '#22262f', at(-0.09, 0.042, -0.01, 1, 0.8, 1, 0.2, 0, 0.8));
});
defineProp('gBell', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.12, 12), '#dfe3ea', at(0, 0.062, 0, 1, 1, 1, 0, 0, HALF));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), '#ff4f8a', at(s * 0.075, 0.062, 0, 1, 1, 1, 0, 0, HALF));
    k.add(new THREE.CylinderGeometry(0.035, 0.035, 0.054, 18), '#ffd0df', at(s * 0.075, 0.062, 0, 1, 1, 1, 0, 0, HALF));
  }
  // and a second one leaning on it
  k.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.12, 12), '#dfe3ea', at(0.0, 0.15, -0.02, 1, 1, 1, 0, 0.5, HALF));
  for (const s of [1, -1]) k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 6), '#7a5cff', at(s * 0.066, 0.15, -0.02 - s * 0.036, 1, 1, 1, 0, 0.5, HALF));
});

/** To carry it all in: open at the top, its handle up. */
defineProp('basket', (k, at) => {
  const RED = '#d8433f';
  const [W, H, D] = [0.4, 0.2, 0.28];
  k.add(new THREE.BoxGeometry(W * 0.86, 0.012, D * 0.86), RED, at(0, 0.006, 0));
  for (const s of [1, -1]) {
    // walls of slats, leaning out
    for (let i = 0; i < 4; i += 1) {
      const y = 0.03 + i * 0.045;
      const w = 0.86 + (y / H) * 0.14;
      k.add(softBox(W * w, 0.03, 0.012, 0.2, 8), RED, at(0, y, (s * D * w) / 2));
      k.add(softBox(0.012, 0.03, D * w, 0.2, 8), RED, at((s * W * w) / 2, y, 0));
    }
    k.add(softBox(W + 0.03, 0.022, 0.026, 0.3, 8), '#b8302a', at(0, H, (s * D) / 2));
    k.add(softBox(0.026, 0.022, D + 0.03, 0.3, 8), '#b8302a', at((s * W) / 2, H, 0));
  }
  k.add(new THREE.TorusGeometry(0.19, 0.009, 8, 24, Math.PI), '#2b3036', at(0, H, 0, 1.03, 0.82, 1));
  k.add(new THREE.CapsuleGeometry(0.016, 0.09, 4, 10), '#2b3036', at(0, H + 0.158, 0, 1, 1, 1, 0, 0, HALF));
});

/** What the clerk puts it in: white and thin, two handles up. */
defineProp('gSack', (k, at) => {
  k.add(softBox(0.27, 0.27, 0.17, 0.42, 14), '#f4f6f2', at(0, 0.135, 0));
  k.add(softBox(0.2, 0.05, 0.004, 0.3, 8), '#1f8a56', at(0, 0.15, 0.086));
  for (const s of [1, -1]) k.add(new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI), '#e6e9e2', at(0, 0.255, s * 0.045, 1.1, 1.5, 1));
});

export const GOODS: PropKind[] = ['gCan', 'gRice', 'gPatch', 'gInsole', 'gBrace', 'gSocks', 'gHeat', 'gBalls', 'gBook', 'gPill', 'gIron', 'gTights', 'gCorn', 'gGlasses', 'gCandy', 'gSpikes', 'gCells', 'gDisc', 'basket', 'gSack',
  'gGloves', 'gScratch', 'gLid', 'gBrolly', 'gVita', 'gStep', 'gPig', 'gUnder', 'gCharm', 'gTowel', 'gPower', 'gMagnet', 'gWhistle', 'gBell'];
