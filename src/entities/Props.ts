import * as THREE from 'three';
import { Sink, softBox, TOY } from './Toy';

/**
 * Small loose things in the toy look: what gets thrown, carried, kicked and picked up. Origin = the middle.
 * More of them can be made anywhere:
 *   declare module '../entities/Props' { interface PropNames { danso: 1 } }
 *   defineProp('danso', (k, at) => k.add(new THREE.CylinderGeometry(…), '#c9a15a', at(0, 0, 0)));
 */
export interface PropNames {
  cup: 1; paper: 1; slipper: 1; snowball: 1; flyers: 1; stapler: 1; bottle: 1; umbrella: 1; phone: 1; box: 1; money: 1; drink: 1; gimbap: 1; keyring: 1; mug: 1; folder: 1;
  socks: 1; headset: 1; mic: 1;
}
export type PropKind = keyof PropNames;

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => M.compose(A.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), B.set(sx, sy, sz));

const cache = new Map<PropKind, THREE.BufferGeometry>();
const makers = new Map<PropKind, (k: Sink, place: typeof at) => void>();
export function defineProp(kind: PropKind, make: (k: Sink, at: (x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, rx?: number, ry?: number, rz?: number) => THREE.Matrix4) => void): void {
  makers.set(kind, make);
}

function build(kind: PropKind): THREE.BufferGeometry {
  const k = new Sink();
  makers.get(kind)?.(k, at);
  switch (kind) {
    case 'cup':
      k.add(new THREE.CylinderGeometry(0.044, 0.034, 0.11, 14), '#fbf6ea', at(0, 0, 0));
      k.add(new THREE.CylinderGeometry(0.0445, 0.039, 0.05, 14), '#b0764a', at(0, -0.004, 0));
      k.add(new THREE.CylinderGeometry(0.047, 0.047, 0.014, 14), '#3a332f', at(0, 0.06, 0));
      break;
    case 'mug':
      k.add(new THREE.CylinderGeometry(0.045, 0.042, 0.095, 16), '#4588dc', at(0, 0, 0));
      k.add(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 16), '#4a2c1c', at(0, 0.047, 0));
      k.add(new THREE.TorusGeometry(0.027, 0.008, 8, 16), '#4588dc', at(0.052, 0, 0));
      break;
    case 'paper': {
      const g = new THREE.IcosahedronGeometry(0.06, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const s = 0.84 + 0.3 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73));
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
      }
      g.computeVertexNormals();
      k.add(g, '#fbf9f2');
      break;
    }
    case 'snowball':
      k.add(new THREE.SphereGeometry(0.07, 12, 9), '#f6fbff', at(0, 0, 0, 1, 0.94, 1.03), 0, 0, null, 0.12);
      break;
    case 'slipper':
      k.add(softBox(0.1, 0.03, 0.26, 0.62, 14), '#3c4a6a', at(0, -0.02, 0));
      k.add(new THREE.TorusGeometry(0.05, 0.018, 8, 14, Math.PI), '#e0453f', at(0, -0.012, -0.045, 1, 1, 2.1));
      break;
    case 'flyers':
      for (let i = 0; i < 5; i += 1) k.add(new THREE.BoxGeometry(0.15, 0.006, 0.21), ['#ffe14a', '#ff6a5a', '#fff8e6'][i % 3], at(0.004 * i, i * 0.007 - 0.014, 0, 1, 1, 1, 0, i * 0.12, 0));
      k.add(new THREE.BoxGeometry(0.11, 0.002, 0.03), '#d0303a', at(0.016, 0.0185, -0.05, 1, 1, 1, 0, 0.48, 0));
      break;
    case 'stapler':
      k.add(softBox(0.04, 0.03, 0.16, 0.3, 12), '#d8433f', at(0, 0.012, 0));
      k.add(softBox(0.042, 0.014, 0.17, 0.3, 12), '#2d3038', at(0, -0.018, 0));
      break;
    case 'bottle':
      k.add(new THREE.CylinderGeometry(0.034, 0.036, 0.15, 14), '#3f9a5c', at(0, -0.03, 0));
      k.add(new THREE.SphereGeometry(0.0345, 14, 8), '#3f9a5c', at(0, 0.045, 0, 1, 0.9, 1));
      k.add(new THREE.CylinderGeometry(0.0125, 0.017, 0.07, 10), '#3f9a5c', at(0, 0.1, 0));
      k.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.02, 10), '#f3c33c', at(0, 0.135, 0));
      k.add(new THREE.CylinderGeometry(0.0368, 0.0372, 0.06, 14), '#f7f4ea', at(0, -0.035, 0));
      break;
    case 'umbrella':
      k.add(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 8), '#c9ccd4', at(0, 0, 0));
      k.add(new THREE.ConeGeometry(0.05, 0.62, 10).rotateX(Math.PI), '#33559a', at(0, 0.08, 0));
      k.add(new THREE.TorusGeometry(0.04, 0.0095, 8, 14, Math.PI), '#4a3222', at(0.04, -0.47, 0, 1, 1, 1, Math.PI, 0, 0));
      break;
    case 'phone':
      k.add(softBox(0.078, 0.155, 0.014, 0.2, 14), '#20242d');
      k.add(new THREE.BoxGeometry(0.068, 0.14, 0.003), '#a9d2ff', at(0, 0, 0.0075), 0, 0, null, 0.85);
      break;
    case 'box':
      k.add(softBox(0.4, 0.3, 0.32, 0.12, 16), '#c99a62');
      k.add(new THREE.BoxGeometry(0.405, 0.012, 0.06), '#e8d3a4', at(0, 0.148, 0));
      k.add(new THREE.BoxGeometry(0.06, 0.1, 0.002), '#e8d3a4', at(0, 0.1, 0.161));
      break;
    case 'money':
      k.add(new THREE.BoxGeometry(0.17, 0.008, 0.08), '#7fbf7a');
      k.add(new THREE.BoxGeometry(0.04, 0.0095, 0.082), '#f6f0dc');
      break;
    case 'drink':
      k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 14), '#e9ba3a');
      k.add(new THREE.CylinderGeometry(0.0305, 0.0305, 0.05, 14), '#8a4a24', at(0, 0, 0));
      k.add(new THREE.CylinderGeometry(0.026, 0.03, 0.01, 14), '#d9dce2', at(0, 0.064, 0));
      break;
    case 'gimbap':
      k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 3), '#1f2a24', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
      k.add(new THREE.CylinderGeometry(0.0775, 0.0775, 0.038, 3), '#fbf8ef', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
      break;
    case 'folder':
      k.add(new THREE.BoxGeometry(0.23, 0.02, 0.31), '#4f7fd0');
      k.add(new THREE.BoxGeometry(0.215, 0.016, 0.3), '#fbf9f2', at(0.004, 0.012, 0));
      break;
    case 'keyring':
      k.add(new THREE.TorusGeometry(0.025, 0.004, 6, 14), '#d9b25a', at(0, 0.05, 0));
      k.add(new THREE.SphereGeometry(0.035, 12, 9), '#f3bd3c');
      break;
    case 'socks':
      k.add(softBox(0.07, 0.16, 0.06, 0.6, 12), '#e4584c');
      k.add(softBox(0.07, 0.06, 0.12, 0.6, 12), '#e4584c', at(0, -0.06, 0.035));
      k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12), '#fbf6ea', at(0, 0.075, 0));
      break;
    case 'headset':
      k.add(new THREE.TorusGeometry(0.1, 0.013, 8, 20, Math.PI), '#e6e2f2');
      for (const s of [1, -1]) k.add(softBox(0.035, 0.08, 0.075, 0.6, 12), '#f48940', at(s * 0.1, -0.02, 0));
      break;
    case 'mic':
      k.add(new THREE.CylinderGeometry(0.02, 0.015, 0.17, 12), '#2d3038', at(0, -0.05, 0));
      k.add(new THREE.SphereGeometry(0.038, 12, 10), '#c9ccd4', at(0, 0.06, 0));
      break;
  }
  return k.build(false);
}

export function makeProp(kind: PropKind, material: THREE.Material = TOY): THREE.Mesh {
  let g = cache.get(kind);
  if (!g) {
    g = build(kind);
    cache.set(kind, g);
  }
  return new THREE.Mesh(g, material);
}
