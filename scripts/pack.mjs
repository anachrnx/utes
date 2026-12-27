// Bezeztrátové zabalení dat: rozdíly sousedních hodnot rozložené po bajtech + deflate. Rozbaluje rozbal() přímo ve stránce.
import fs from 'fs';
import z from 'zlib';
const sit = (u) => {
  if (u.length < 24) return null;
  const n = u.readUInt32LE(0),
    m = u.readUInt32LE(4),
    ib = u.readUInt32LE(12),
    v = 20 + n * 20;
  for (const w of [4, 2])
    if (v + m * w == u.length)
      return [
        [20, 1, 0],
        [n * 20, 2, 10],
        [m * w, w, 1],
      ];
  return null;
};
// Stínění a barvy vrcholů mají 16 bitů, ale spodních šest je jen šum: na obraze není vidět a špatně se balí. Zaokrouhlí se na deset bitů.
// uv = v prvních dvou hodnotách jsou souřadnice do textury, ty zůstanou přesné
export const round = (u, uv) => {
  if (!sit(u)) return u;
  const o = Buffer.from(u);
  for (let v = 20, end = 20 + u.readUInt32LE(0) * 20; v < end; v += 20)
    for (const a of uv ? [6, 16, 18] : [6, 12, 14, 16, 18])
      o.writeUInt16LE(Math.min(65535, (u.readUInt16LE(v + a) + 32) & ~63), v + a);
  return o;
};
// úsek = [délka, velikost čísla (1, 2, 4 bajty), po kolika číslech se opakuje záznam]; 0 = beze změny
const zabal = (u, D) => {
  const o = Buffer.alloc(u.length);
  let a = 0;
  for (const [l, w, s] of D) {
    if (!s) u.copy(o, a, a, a + l);
    else {
      const N = l / w,
        R = N / s;
      let k = 0;
      for (let c = 0; c < s; c++) {
        let p = 0;
        for (let r = 0; r < R; r++, k++) {
          const q = a + (r * s + c) * w,
            x = w == 1 ? u[q] : w == 2 ? u.readUInt16LE(q) : u.readUInt32LE(q);
          let d = w == 4 ? (x - p) | 0 : w == 2 ? ((x - p) << 16) >> 16 : ((x - p) << 24) >> 24;
          p = x;
          d = ((d << 1) ^ (d >> 31)) >>> 0;
          for (let b = 0; b < w; b++) o[a + b * N + k] = (d >>> (8 * b)) & 255;
        }
      }
    }
    a += l;
  }
  return z.deflateRawSync(o, { level: 9 });
};
export const UNPACK_SOURCE = fs.readFileSync(new URL('../src/unpack.js', import.meta.url), 'utf8');
const rozbal = new Function(UNPACK_SOURCE + ';return rozbal')();
export async function pack(u) {
  const L = u.length,
    K = [[[L, 1, 0]]];
  const m = sit(u);
  if (m) K.push(m);
  for (const [w, s] of [
    [4, 12],
    [4, 1],
    [1, 20],
    [1, 4],
    [2, 2],
  ])
    if (!m && L % (w * s) == 0) K.push([[L, w, s]]);
  let b = null;
  for (const D of K) {
    const c = zabal(u, D);
    if (!b || c.length < b.c.length) b = { c, D };
  }
  if (Buffer.compare(Buffer.from(await rozbal(b.c, b.D)), u)) throw Error('rozbalená data nesedí');
  return b;
}
