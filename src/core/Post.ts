import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Post stack: a soft bloom on the warm lamps, signs and lit windows (the night look), plus
 * optional ambient occlusion in the corners and under seats (desktop, ?fx=1).
 */
export class Post {
  private readonly composer: EffectComposer;
  private ao: GTAOPass | null = null;
  private w = 0;
  private h = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    ao = false,
  ) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // the composer's own target has no MSAA by default: keep the edges clean
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, camera));
    if (ao) {
      this.ao = new GTAOPass(scene, camera, size.x, size.y);
      this.ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1, thickness: 1, scale: 1.1, samples: 12 });
      this.ao.blendIntensity = 0.9;
      this.composer.addPass(this.ao);
    }
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.24, 0.5, 1.9));
    this.composer.addPass(new OutputPass());
  }

  render(): void {
    const c = this.renderer.domElement;
    if (c.width !== this.w || c.height !== this.h) {
      this.w = c.width;
      this.h = c.height;
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(c.clientWidth, c.clientHeight);
    }
    // count every pass, not just the last one (diagnostics)
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.composer.render();
  }
}
