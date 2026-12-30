// noise and the shape of the reef (units cm; x right, y up, z towards the viewer; the coral sits at the origin)
const pm = new Uint8Array(512);
{
  let s = 1337;
  const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) pm[i] = a[i & 255];
}
const G = new Float32Array(256 * 3);
{
  let s = 99;
  const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 256; i++) {
    const z = r() * 2 - 1,
      a = r() * 6.2831853,
      q = Math.sqrt(1 - z * z);
    G[i * 3] = q * Math.cos(a);
    G[i * 3 + 1] = q * Math.sin(a);
    G[i * 3 + 2] = z;
  }
}
export function sum(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  x -= X;
  y -= Y;
  z -= Z;
  const u = x * x * x * (x * (x * 6 - 15) + 10),
    v = y * y * y * (y * (y * 6 - 15) + 10),
    w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = X & 255,
    B = Y & 255,
    C = Z & 255;
  const g = (i, j, k, a, b, c) => {
    const h = pm[pm[pm[(A + i) & 255] + ((B + j) & 255)] + ((C + k) & 255)] * 3;
    return G[h] * a + G[h + 1] * b + G[h + 2] * c;
  };
  const l = (a, b, t) => a + (b - a) * t;
  return (
    1.5 *
    l(
      l(
        l(g(0, 0, 0, x, y, z), g(1, 0, 0, x - 1, y, z), u),
        l(g(0, 1, 0, x, y - 1, z), g(1, 1, 0, x - 1, y - 1, z), u),
        v,
      ),
      l(
        l(g(0, 0, 1, x, y, z - 1), g(1, 0, 1, x - 1, y, z - 1), u),
        l(g(0, 1, 1, x, y - 1, z - 1), g(1, 1, 1, x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    )
  );
}
export function cells(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  let a = 9,
    b = 9;
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (let k = -1; k < 2; k++) {
        const h = pm[pm[pm[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)];
        const dx = X + i + pm[h] / 255 - x,
          dy = Y + j + pm[h + 1] / 255 - y,
          dz = Z + k + pm[h + 2] / 255 - z,
          d = dx * dx + dy * dy + dz * dz;
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
  return [Math.sqrt(a), Math.sqrt(b)];
}
const sm = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const el = (x, y, z, cx, cy, cz, a, b, c) => {
  const p = (x - cx) / a,
    q = (y - cy) / b,
    r = (z - cz) / c,
    k = Math.hypot(p, q, r);
  return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.hypot(p / a, q / b, r / c);
};
export function roughness(x, y, z) {
  // smooth base: wall, ledge under the coral, bulge
  const o = sum(y * 0.006 + 3, z * 0.004, 1.7) * 46 + sum(y * 0.017, z * 0.013 + 9, 5.1) * 20;
  let d = (-(x - 43 - o * (z < -60 ? 1 : Math.max(0, -z) / 60)) * 3.6 + (z + 6)) / 3.736;
  d = sm(d, el(x, y, z, 6, -15.5, -6, 27, 14.5, 21), 14);
  d = sm(d, el(x, y, z, -15, -37, -10, 24, 15, 20), 12);
  d = sm(d, el(x, y, z, 39, 16, -20, 15, 20, 17), 12);
  d = sm(d, el(x, y, z, 20, -46, -1, 30, 17, 19), 12);
  d = sm(d, el(x, y, z, -6, -68, -22, 34, 22, 30), 14);
  d = sm(d, el(x, y, z, 10, -93, -8, 29, 12, 22), 12);
  d = sm(d, el(x, y, z, -18, -113, -17, 22, 13, 19), 12);
  d = sm(d, el(x, y, z, 27, -139, 0, 31, 15, 19), 12);
  d = sm(d, el(x, y, z, -9, -162, -18, 33, 18, 26), 14);
  {
    const c = -el(x, y, z, 15, -117, 2, 16, 8, 17),
      h = Math.max(9 - Math.abs(d - c), 0) / 9;
    d = Math.max(d, c) + h * h * 9 * 0.25;
  }
  return d;
}
export function reef(x, y, z, level = 9) {
  let d = roughness(x, y, z);
  if (Math.abs(d) > 11) return d;
  const wx = x + sum(x * 0.09, y * 0.09, z * 0.09 + 7) * 4,
    wy = y + sum(x * 0.09 + 31, y * 0.09, z * 0.09) * 4,
    wz = z + sum(x * 0.09, y * 0.09 + 17, z * 0.09) * 4;
  const kl = Math.min(1, Math.max(0, (Math.hypot(x, z) - 5) / 9)); // calmer at the foot of the coral
  d -= sum(wx * 0.055, wy * 0.055, wz * 0.055) * 6.5 * (0.35 + 0.65 * kl);
  if (level < 2) return d;
  const [a, b] = cells(wx * 0.115, wy * 0.13, wz * 0.115);
  d -= (0.55 - a) * 4.6 * (0.3 + 0.7 * kl);
  d += Math.max(0, 0.17 - (b - a)) * 9 * (0.3 + 0.7 * kl); // gaps between the heads
  if (level < 3) return d;
  const [c] = cells(wx * 0.31 + 5, wy * 0.31, wz * 0.31);
  d -= (0.5 - c) * 1.7;
  d -= sum(x * 0.42, y * 0.42, z * 0.42) * 1.0;
  const n = sum(x * 0.17 + 40, y * 0.17, z * 0.17);
  if (n > 0.22) d += (n - 0.22) * 7 * kl; // small caves
  if (level < 4) return d;
  d -= sum(x * 0.95, y * 0.95, z * 0.95) * 0.55;
  d -= (0.5 - cells(x * 0.72, y * 0.72, z * 0.72)[0]) * 0.85;
  return d;
}
