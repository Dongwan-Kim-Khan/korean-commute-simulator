/** Reads what assets_src/worlds/pack.mjs has written: the vertices and triangles of a baked world. */
export interface Unpacked {
  /** Three floats a vertex. */
  place: Float32Array;
  /** 16 bytes a vertex: paint (4), light (4), place on the light map (2 × uint16, low byte first), kind (4). */
  rest: Uint8Array;
  index: Uint32Array;
}
const STEP = 2048;
export const REST = 16;

async function gunzip(packed: ArrayBuffer): Promise<Uint8Array> {
  const head = new Uint8Array(packed, 0, 2);
  // a host that knows .gz may have taken it off already
  if (head[0] !== 0x1f || head[1] !== 0x8b) return new Uint8Array(packed);
  if (typeof DecompressionStream === 'function') {
    const s = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  // Safari before 16.4
  const { gunzip: slow } = await import('./inflate');
  return slow(new Uint8Array(packed));
}

export async function unpack(packed: ArrayBuffer, n: number): Promise<Unpacked> {
  const b = await gunzip(packed);
  const tris = (b.length - n * (9 + 16)) / 3;
  if (tris < 0 || tris !== Math.floor(tris)) throw new Error('world file cut short');
  let o = 0;
  const place = new Float32Array(n * 3);
  for (let a = 0; a < 3; a += 1) {
    const mid = o + n;
    const high = mid + n;
    let q = 0;
    for (let i = 0; i < n; i += 1) {
      const z = b[o + i] | (b[mid + i] << 8) | (b[high + i] << 16);
      q += (z >>> 1) ^ -(z & 1);
      place[i * 3 + a] = q / STEP;
    }
    o += n * 3;
  }
  const rest = new Uint8Array(n * REST);
  for (let i = 0; i < n; i += 1) {
    const r = i * REST;
    const p = o + i * 4;
    rest[r] = b[p];
    rest[r + 1] = b[p + 1];
    rest[r + 2] = b[p + 2];
    rest[r + 3] = b[p + 3];
  }
  o += n * 4;
  let green = 0;
  let red = 0;
  let blue = 0;
  let own = 0;
  for (let i = 0; i < n; i += 1) {
    green = (green + b[o + i]) & 255;
    red = (red + b[o + n + i]) & 255;
    blue = (blue + b[o + 2 * n + i]) & 255;
    own = (own + b[o + 3 * n + i]) & 255;
    const r = i * REST + 4;
    rest[r] = red + green;
    rest[r + 1] = green;
    rest[r + 2] = blue + green;
    rest[r + 3] = own;
  }
  o += n * 4;
  for (let k = 0; k < 2; k += 1) {
    let v = 0;
    for (let i = 0; i < n; i += 1) {
      v = (v + b[o + i] + (b[o + n + i] << 8)) & 65535;
      const r = i * REST + 8 + k * 2;
      rest[r] = v & 255;
      rest[r + 1] = v >> 8;
    }
    o += n * 2;
  }
  for (let k = 0; k < 4; k += 1) {
    for (let i = 0; i < n; i += 1) rest[i * REST + 12 + k] = b[o + i];
    o += n;
  }
  const index = new Uint32Array(tris);
  let at = 0;
  for (let i = 0; i < tris; i += 1) {
    const z = b[o + i] | (b[o + tris + i] << 8) | (b[o + 2 * tris + i] << 16);
    at += (z >>> 1) ^ -(z & 1);
    index[i] = at;
  }
  return { place, rest, index };
}
