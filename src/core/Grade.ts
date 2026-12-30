import * as THREE from 'three';

/**
 * One grade for the whole game, in place of the ACES curve (which turned every warm lamp grey-pink and made
 * the interiors look like overcast daylight): colours keep their hue as they get bright, a touch more
 * saturation, navy in the shadows and cream in the lights. Lives in three's own tone-mapping hook, so the
 * canvas, the bloom chain and the first-person hands all go through the same few lines.
 */
const GRADE = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  // contrast round middle grey
  color = 0.18 * pow( max( color, vec3( 0.0 ) ) / 0.18, vec3( 1.13 ) );
  // shoulder on the brightest channel: hue stays, only the peak bends
  float peak = max( color.r, max( color.g, color.b ) );
  const float s = 0.68;
  if ( peak > s ) {
    float d = 1.0 - s;
    float np = 1.0 - d * d / ( peak + d - s );
    color *= np / peak;
    color = mix( color, vec3( np ), 1.0 - 1.0 / ( 0.14 * ( peak - np ) + 1.0 ) );
  }
  float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = max( vec3( 0.0 ), mix( vec3( l ), color, 1.17 ) );
  // split tone: navy blacks, cream lights
  float sh = 1.0 - smoothstep( 0.0, 0.22, l );
  color = mix( color, color * vec3( 0.92, 0.97, 1.16 ) + vec3( 0.0006, 0.0009, 0.0034 ), sh * 0.8 );
  color *= mix( vec3( 1.0 ), vec3( 1.015, 1.0, 0.972 ), smoothstep( 0.2, 0.85, l ) );
  return clamp( color, 0.0, 1.0 );
}`;

let done = false;
/** Must run before the first shader is compiled. */
export function installGrade(): void {
  if (done) return;
  done = true;
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  const before = chunk.tonemapping_pars_fragment;
  const after = before.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE);
  if (after === before) console.warn('grade: tone mapping hook not found');
  chunk.tonemapping_pars_fragment = after;
}
