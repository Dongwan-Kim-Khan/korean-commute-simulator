import * as THREE from 'three';
import { installGrade } from './Grade';

/**
 * three works out where every part of the scene is, shown or not, and more than half of ours is not: the worlds of the
 * other days, people too far away. Whatever is hidden is left out with all it holds. The frame after it shows again puts
 * it right by itself, as every part works out its own matrix each time; getWorldPosition and the like do their own walk.
 */
const place = THREE.Object3D.prototype.updateMatrixWorld;
THREE.Object3D.prototype.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean): void {
  if (this.visible) place.call(this, force);
};

export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  installGrade();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.CustomToneMapping; // see Grade.ts
  renderer.toneMappingExposure = 1.0;
  return renderer;
}

/** How many of the canvas's pixels are drawn (see resizeRenderer). */
export const drawn = new THREE.Vector2();

/**
 * The canvas follows the window and `dpr`. `sharp` (0..1) is how much of it the picture is really drawn with, and that
 * changes while somebody plays. The canvas must not change with it: another size is a new allocation in the middle of a
 * fight, and WebKit does not show a canvas again that changed its size after it had been on the screen (26.4 on Windows,
 * any page, not only ours). So only the lower left part is drawn, and CSS pulls that part over the whole screen.
 */
export function resizeRenderer(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  sharp = 1,
): boolean {
  const canvas = renderer.domElement;
  const width = Math.max(1, Math.floor(cssWidth));
  const height = Math.max(1, Math.floor(cssHeight));
  const bufferWidth = Math.floor(width * dpr);
  const bufferHeight = Math.floor(height * dpr);
  const needsResize = canvas.width !== bufferWidth || canvas.height !== bufferHeight;

  if (needsResize) {
    renderer.setDrawingBufferSize(width, height, dpr);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const k = Math.min(1, Math.max(0.1, sharp));
  const w = Math.max(1, Math.round(bufferWidth * k));
  const h = Math.max(1, Math.round(bufferHeight * k));
  if (needsResize || w !== drawn.x || h !== drawn.y) {
    drawn.set(w, h);
    renderer.setViewport(0, 0, w / dpr, h / dpr);
    // half a pixel less, or the smoothing at the far edges would take in what lies beyond the drawn part
    canvas.style.transform = k === 1 ? '' : `scale(${bufferWidth / (w - 0.5)}, ${bufferHeight / (h - 0.5)})`;
  }

  return needsResize;
}
