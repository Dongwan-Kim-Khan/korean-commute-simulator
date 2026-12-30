/** gzip by hand (RFC 1951/1952), for the few browsers without DecompressionStream. Loaded only by them. */
const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_X = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_X = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface Codes {
  count: Uint16Array;
  symbol: Uint16Array;
}
function codes(lengths: Uint8Array): Codes {
  const count = new Uint16Array(16);
  for (const l of lengths) count[l] += 1;
  count[0] = 0;
  const offs = new Uint16Array(16);
  for (let i = 1; i < 16; i += 1) offs[i] = offs[i - 1] + count[i - 1];
  const symbol = new Uint16Array(lengths.length);
  lengths.forEach((l, s) => {
    if (l) symbol[offs[l]++] = s;
  });
  return { count, symbol };
}

export function gunzip(src: Uint8Array): Uint8Array {
  // header: name and comment, if there are any, end with a zero
  let pos = 10;
  const flags = src[3];
  if (flags & 4) pos += 2 + (src[pos] | (src[pos + 1] << 8));
  for (const bit of [8, 16]) if (flags & bit) while (src[pos++] !== 0);
  if (flags & 2) pos += 2;
  const end = src.length;
  const size = (src[end - 4] | (src[end - 3] << 8) | (src[end - 2] << 16) | (src[end - 1] << 24)) >>> 0;
  const out = new Uint8Array(size);
  let n = 0;
  let hold = 0;
  let have = 0;
  const bits = (k: number): number => {
    while (have < k) {
      hold |= src[pos++] << have;
      have += 8;
    }
    const v = hold & ((1 << k) - 1);
    hold >>>= k;
    have -= k;
    return v;
  };
  const read = (c: Codes): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let l = 1; l < 16; l += 1) {
      code |= bits(1);
      const m = c.count[l];
      if (code - m < first) return c.symbol[index + (code - first)];
      index += m;
      first = (first + m) << 1;
      code <<= 1;
    }
    throw new Error('inflate: bad code');
  };
  const fixedLit = codes(Uint8Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
  const fixedDist = codes(new Uint8Array(30).fill(5));
  for (let last = 0; !last; ) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      hold = 0;
      have = 0;
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      out.set(src.subarray(pos, pos + len), n);
      pos += len;
      n += len;
      continue;
    }
    let lit = fixedLit;
    let dist = fixedDist;
    if (type === 2) {
      const nl = bits(5) + 257;
      const nd = bits(5) + 1;
      const nc = bits(4) + 4;
      const small = new Uint8Array(19);
      for (let i = 0; i < nc; i += 1) small[ORDER[i]] = bits(3);
      const by = codes(small);
      const all = new Uint8Array(nl + nd);
      for (let i = 0; i < nl + nd; ) {
        const s = read(by);
        if (s < 16) all[i++] = s;
        else {
          const v = s === 16 ? all[i - 1] : 0;
          let again = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
          while (again--) all[i++] = v;
        }
      }
      lit = codes(all.subarray(0, nl));
      dist = codes(all.subarray(nl));
    }
    for (;;) {
      const s = read(lit);
      if (s === 256) break;
      if (s < 256) {
        out[n++] = s;
        continue;
      }
      const len = LEN[s - 257] + bits(LEN_X[s - 257]);
      const d = read(dist);
      const back = DIST[d] + bits(DIST_X[d]);
      for (let i = 0; i < len; i += 1, n += 1) out[n] = out[n - back];
    }
  }
  return out;
}
