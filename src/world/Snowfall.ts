import * as THREE from 'three';

/**
 * Falling snow: one cloud of flakes that is always round the eyes. Every flake keeps its place in the world
 * and only wraps from one side of the box to the other, so riding fast makes them stream past.
 */
const VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uBox;
uniform float uPx;
varying float vA;
void main() {
  float s = 0.65 + 0.7 * fract(aSeed.x * 91.7);
  vec3 p = aSeed * uBox;
  p.y -= uTime * 1.25 * s;
  p.x -= uTime * 0.4 * s - sin(uTime * (0.5 + s) + aSeed.z * 40.0) * 0.28;
  p.z += cos(uTime * 0.6 * s + aSeed.x * 30.0) * 0.28;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
  vec4 mv = viewMatrix * vec4(p + uCam, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = length(mv.xyz);
  float px = uPx * (0.014 + 0.017 * s) / max(0.3, -mv.z);
  gl_PointSize = clamp(px, 1.0, 13.0);
  vA = min(1.0, px) * smoothstep(uBox.x * 0.5, uBox.x * 0.28, d) * smoothstep(0.3, 1.3, d);
}
`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = vA * uAmount * smoothstep(1.0, 0.35, r);
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Snowfall {
  readonly points: THREE.Points;
  private readonly m: THREE.ShaderMaterial;
  private readonly size = new THREE.Vector4();

  constructor(count = 1100, color = '#dfe7ff') {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(count * 3);
    let r = 1234.5;
    for (let i = 0; i < seed.length; i += 1) {
      r = (r * 16807) % 2147483647;
      seed[i] = r / 2147483647;
    }
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); // three counts the points by it
    this.m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uBox: { value: new THREE.Vector3(26, 13, 26) },
        uPx: { value: 600 },
        uColor: { value: new THREE.Color(color) },
        uAmount: { value: 0.9 },
      },
    });
    this.points = new THREE.Points(g, this.m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.onBeforeRender = (renderer, _s, camera) => {
      // the part that is drawn, not the whole canvas (Renderer.ts)
      renderer.getCurrentViewport(this.size);
      this.m.uniforms.uPx.value = camera.projectionMatrix.elements[5] * this.size.w * 0.5;
      (this.m.uniforms.uCam.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
      this.m.uniformsNeedUpdate = true;
    };
  }

  /** amount 0 (under a roof) .. 1. */
  update(time: number, amount = 0.9): void {
    this.m.uniforms.uTime.value = time;
    this.m.uniforms.uAmount.value = amount;
    this.points.visible = amount > 0.01;
  }
}
