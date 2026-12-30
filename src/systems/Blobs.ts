import * as THREE from 'three';

/**
 * Soft round contact shadows, one instanced quad each: under everybody's feet, under thrown people and
 * things, and under the player (the only way to judge a jump in first person). Cheaper than a shadow map and
 * the same in every place, whatever its lights do.
 */
const MAX = 160;

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aA;
varying vec2 vP;
varying float vA;
void main() {
  vP = uv * 2.0 - 1.0;
  vA = aA;
  vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  // toward the eye: never fights with the floor it lies on
  mvPosition.xyz *= 1.0 - 0.0035;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor;
varying vec2 vP;
varying float vA;
void main() {
  float r = length(vP);
  float a = vA * (1.0 - smoothstep(0.12, 1.0, r));
  #ifdef USE_FOG
    a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;

export class Blobs {
  readonly mesh: THREE.InstancedMesh;
  private readonly alpha: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', this.alpha);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: new THREE.Color('#0b0a1c') } },
    });
    this.mesh = new THREE.InstancedMesh(g, m, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
  }

  begin(): void {
    this.n = 0;
  }

  /** A shadow on the floor at (x, y, z), radius r; `up` = height of the feet above it (higher = smaller, fainter). */
  put(x: number, y: number, z: number, r: number, up = 0, a = 0.5, stretch = 1, yaw = 0): void {
    if (this.n >= MAX) return;
    const k = 1 / (1 + Math.max(0, up) * 0.9);
    const i = this.n;
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    const rr = r * (0.55 + 0.45 * k);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    m[o] = rr * c; m[o + 1] = 0; m[o + 2] = -rr * s; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = rr * stretch * s; m[o + 9] = 0; m[o + 10] = rr * stretch * c; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y + 0.012; m[o + 14] = z; m[o + 15] = 1;
    (this.alpha.array as Float32Array)[i] = a * k;
    this.n += 1;
  }

  end(): void {
    this.mesh.count = this.n;
    if (this.n === 0) return;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, this.n * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alpha.clearUpdateRanges();
    this.alpha.addUpdateRange(0, this.n);
    this.alpha.needsUpdate = true;
  }
}
