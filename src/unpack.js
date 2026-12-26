// Protějšek scripts/pack.mjs: ve stránce rozbalí data. Volá ho i pack.mjs, když po sobě kontroluje výsledek.
const rozbal = async (t, D) => {
  const s = atob(t),
    c = new Uint8Array(s.length);
  for (let i = 0; i < c.length; i++) c[i] = s.charCodeAt(i);
  const o = new Uint8Array(
    await new Response(new Blob([c]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
  );
  let a = 0;
  const u = new Uint8Array(o.length);
  for (const [l, w, S] of D) {
    if (!S) u.set(o.subarray(a, a + l), a);
    else {
      const N = l / w,
        R = N / S,
        V = w == 1 ? new Uint8Array(N) : w == 2 ? new Uint16Array(N) : new Uint32Array(N);
      let k = a;
      for (let c = 0; c < S; c++) {
        let p = 0;
        for (let r = 0, q = c; r < R; r++, k++, q += S) {
          let d = o[k];
          if (w > 1) d |= o[k + N] << 8;
          if (w > 2) d |= (o[k + 2 * N] << 16) | (o[k + 3 * N] << 24);
          p = (p + ((d >>> 1) ^ -(d & 1))) | 0;
          V[q] = p;
        }
      }
      u.set(new Uint8Array(V.buffer), a);
    }
    a += l;
  }
  return u;
};
