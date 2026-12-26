// jednoduchý strom krychlí a zásah paprskem
export function bvh(P, I) {
  const n = I.length / 3,
    C = new Float32Array(n * 3),
    L = new Float32Array(n * 6);
  for (let t = 0; t < n; t++)
    for (let k = 0; k < 3; k++) {
      const a = P[I[t * 3] * 3 + k],
        b = P[I[t * 3 + 1] * 3 + k],
        c = P[I[t * 3 + 2] * 3 + k];
      L[t * 6 + k] = Math.min(a, b, c);
      L[t * 6 + 3 + k] = Math.max(a, b, c);
      C[t * 3 + k] = (a + b + c) / 3;
    }
  const T = new Uint32Array(n);
  for (let i = 0; i < n; i++) T[i] = i;
  const N = new Float32Array(n * 2 * 6),
    D = new Int32Array(n * 2 * 2);
  let m = 1;
  const st = [[0, 0, n]];
  while (st.length) {
    const [id, s, e] = st.pop();
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9],
      q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) {
      const t = T[i];
      for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], L[t * 6 + k]);
        b[k + 3] = Math.max(b[k + 3], L[t * 6 + 3 + k]);
        q[k] = Math.min(q[k], C[t * 3 + k]);
        q[k + 3] = Math.max(q[k + 3], C[t * 3 + k]);
      }
    }
    N.set(b, id * 6);
    if (e - s <= 4) {
      D[id * 2] = -s - 1;
      D[id * 2 + 1] = e - s;
      continue;
    }
    let ax = 0;
    for (let k = 1; k < 3; k++) if (q[k + 3] - q[k] > q[ax + 3] - q[ax]) ax = k;
    const mid = (q[ax] + q[ax + 3]) / 2;
    let i = s,
      j = e - 1;
    while (i <= j) {
      if (C[T[i] * 3 + ax] < mid) i++;
      else {
        const x = T[i];
        T[i] = T[j];
        T[j] = x;
        j--;
      }
    }
    if (i == s || i == e) {
      T.subarray(s, e).sort((a, b) => C[a * 3 + ax] - C[b * 3 + ax]);
      i = (s + e) >> 1;
    }
    const l = m;
    m += 2;
    D[id * 2] = l;
    D[id * 2 + 1] = 0;
    st.push([l, s, i], [l + 1, i, e]);
  }
  // trojúhelníky v pořadí stromu
  const V = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const t = T[i];
    for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) V[i * 9 + v * 3 + k] = P[I[t * 3 + v] * 3 + k];
  }
  return { N, D, V };
}
const S = new Int32Array(128);
export function zasah(B, ox, oy, oz, dx, dy, dz, max) {
  // vzdálenost nejbližšího zásahu, nebo max
  const { N, D, V } = B,
    ix = 1 / dx,
    iy = 1 / dy,
    iz = 1 / dz;
  let sp = 0,
    best = max;
  S[sp++] = 0;
  while (sp) {
    const id = S[--sp],
      o = id * 6;
    let a = (N[o] - ox) * ix,
      b = (N[o + 3] - ox) * ix,
      lo = Math.min(a, b),
      hi = Math.max(a, b);
    a = (N[o + 1] - oy) * iy;
    b = (N[o + 4] - oy) * iy;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    a = (N[o + 2] - oz) * iz;
    b = (N[o + 5] - oz) * iz;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (hi < Math.max(lo, 0) || lo > best) continue;
    const l = D[id * 2];
    if (l > 0) {
      S[sp++] = l;
      S[sp++] = l + 1;
      continue;
    }
    const s = -l - 1,
      e = s + D[id * 2 + 1];
    for (let i = s; i < e; i++) {
      const q = i * 9,
        ax = V[q],
        ay = V[q + 1],
        az = V[q + 2],
        e1x = V[q + 3] - ax,
        e1y = V[q + 4] - ay,
        e1z = V[q + 5] - az,
        e2x = V[q + 6] - ax,
        e2y = V[q + 7] - ay,
        e2z = V[q + 8] - az;
      const px = dy * e2z - dz * e2y,
        py = dz * e2x - dx * e2z,
        pz = dx * e2y - dy * e2x,
        det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const id2 = 1 / det,
        tx = ox - ax,
        ty = oy - ay,
        tz = oz - az,
        u = (tx * px + ty * py + tz * pz) * id2;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y,
        qy = tz * e1x - tx * e1z,
        qz = tx * e1y - ty * e1x,
        v = (dx * qx + dy * qy + dz * qz) * id2;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * id2;
      if (t > 1e-4 && t < best) best = t;
    }
  }
  return best;
}
