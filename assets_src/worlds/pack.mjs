/**
 * The vertices and triangles of a baked world, small enough for a phone on the road (monday: 7.0 MB, 0.5 MB packed).
 * Places are rounded to 1/2048 m and written as the step from the vertex before; light as green and how far red and blue
 * are from it, again as steps; every byte of a number in a run of its own, so that gzip finds the zeros. The file is
 * gzipped by itself, because hosts leave .bin alone. src/world/unpack.ts reads it.
 *
 *   node assets_src/worlds/pack.mjs raw.bin world.json out.bin      an old file (28 bytes a vertex, then uint32 triangles)
 */
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STRIDE = 28;
const STEP = 2048;
const zigzag = (d) => (d << 1) ^ (d >> 31);

/** raw: 28 bytes a vertex (f32×3 place, u8×4 paint, u8×4 light, u16×2 place on the light map, u8×4 kind); idx: numbers inside each chunk. */
export function pack(raw, verts, idx) {
  const out = [];
  // three bytes a step
  const run = (n, step) => {
    const b = Buffer.alloc(n * 3);
    for (let i = 0; i < n; i += 1) {
      const z = zigzag(step(i));
      if (z > 0xffffff) throw new Error(`pack: a step of ${z} does not fit`);
      b[i] = z & 255;
      b[n + i] = (z >> 8) & 255;
      b[2 * n + i] = z >> 16;
    }
    out.push(b);
  };
  for (let a = 0; a < 3; a += 1) {
    let last = 0;
    run(verts, (i) => {
      const q = Math.round(raw.readFloatLE(i * STRIDE + a * 4) * STEP);
      const d = q - last;
      last = q;
      return d;
    });
  }
  // paint as it is
  const paint = Buffer.alloc(verts * 4);
  for (let i = 0; i < verts; i += 1) raw.copy(paint, i * 4, i * STRIDE + 12, i * STRIDE + 16);
  out.push(paint);
  const light = Buffer.alloc(verts * 4);
  const p = [0, 0, 0, 0];
  for (let i = 0; i < verts; i += 1) {
    const [r, g, b, a] = raw.subarray(i * STRIDE + 16, i * STRIDE + 20);
    [g, (r - g) & 255, (b - g) & 255, a].forEach((v, k) => {
      light[k * verts + i] = (v - p[k]) & 255;
      p[k] = v;
    });
  }
  out.push(light);
  const map = Buffer.alloc(verts * 4);
  for (let k = 0; k < 2; k += 1) {
    let last = 0;
    for (let i = 0; i < verts; i += 1) {
      const v = raw.readUInt16LE(i * STRIDE + 20 + k * 2);
      const d = (v - last) & 65535;
      last = v;
      map[k * 2 * verts + i] = d & 255;
      map[(k * 2 + 1) * verts + i] = d >> 8;
    }
  }
  out.push(map);
  const kind = Buffer.alloc(verts * 4);
  for (let i = 0; i < verts; i += 1) for (let k = 0; k < 4; k += 1) kind[k * verts + i] = raw[i * STRIDE + 24 + k];
  out.push(kind);
  let last = 0;
  run(idx.length, (i) => {
    const d = idx[i] - last;
    last = idx[i];
    return d;
  });
  return gzipSync(Buffer.concat(out), { level: 9 });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [from, jsonFile, to] = process.argv.slice(2);
  const json = JSON.parse(readFileSync(jsonFile, 'utf8'));
  const b = readFileSync(from);
  if (b[0] === 0x1f && b[1] === 0x8b) throw new Error(`${from} is packed already`);
  const idx = new Uint32Array(b.buffer.slice(b.byteOffset + json.verts * STRIDE, b.byteOffset + b.length));
  const small = pack(b.subarray(0, json.verts * STRIDE), json.verts, idx);
  writeFileSync(to, small);
  console.log(`${path.basename(to)}: ${(b.length / 1e6).toFixed(2)} MB -> ${(small.length / 1e3).toFixed(0)} KB`);
}
