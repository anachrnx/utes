// ---------- kamera: hýbe s ní jen dotyk
const kam = { x: 0, y: 0, cx: 0, cy: 0 };
{
  const k = (H.get('kam') || '0,0').split(',').map(Number);
  kam.x = kam.cx = k[0];
  kam.y = kam.cy = k[1];
}
const NEAR = 8,
  FAR = 2200;
const NAHORE = 36,
  DOLE = -119;
let VP,
  IVP,
  OKO,
  PRES = [1, 1],
  TGY = 0.255,
  TGX = 0.38;
function kamera(px = kam.x, py = kam.y) {
  if (!arguments.length && typeof filmKameraAplikuj == 'function' && filmKameraAplikuj()) return;
  const a = cv.width / cv.height,
    f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
  TGY = Math.tan(f / 2);
  TGX = TGY * a;
  const oz = oddalZ(TGY),
    oy = oddalY(py, oz);
  OKO = [-4 + px * 17, oy, oz];
  const T = [-5.5 + px * 2.5, oy - 2.5, 0];
  const v = pohled(OKO, T),
    p = persp(f, a, NEAR, FAR);
  if (H.has('lupa')) {
    const [x, y, k] = H.get('lupa').split(',').map(Number);
    for (const c of [0, 4, 8, 12]) {
      p[c] = (p[c] + x * (c == 8 ? 1 : 0)) * k;
      p[c + 1] = (p[c + 1] + y * (c == 8 ? 1 : 0)) * k;
    }
  }
  for (const c of [0, 4, 8, 12]) {
    p[c] *= PRES[0];
    p[c + 1] *= PRES[1];
  }
  VP = mul(p, v);
  IVP = inv(VP);
}
// co se vejde do právě kresleného výřezu (VYR v rozsahu -1..1), podle skutečného úhlu záběru
let VYR = [-1, 1, -1, 1];
const videt = (y0, y1, z = 0, dz = 14, x0 = -1e9, x1 = 1e9) => {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  const oz = OKO[2];
  for (const q of [oz - z - dz, oz - z + dz]) {
    const v = Math.max(9, q),
      y = OKO[1] - (2.5 * v) / oz,
      h = (TGY / PRES[1]) * v,
      x = OKO[0] + ((-5.5 + ((OKO[0] + 4) / 17) * 2.5 - OKO[0]) * v) / oz,
      w = (TGX / PRES[0]) * v;
    a = Math.min(a, y + VYR[2] * h);
    b = Math.max(b, y + VYR[3] * h);
    c = Math.min(c, x + VYR[0] * w);
    d = Math.max(d, x + VYR[1] * w);
  }
  return y1 > a - 2 && y0 < b + 2 && x1 > c - 2 && x0 < d + 2;
}; // patro v záběru
function inv(m) {
  const r = new Float32Array(16),
    a = [...m];
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (let i = 0; i < 4; i++) {
    let p = i;
    for (let j = i + 1; j < 4; j++) if (Math.abs(a[j + i * 4]) > Math.abs(a[p + i * 4])) p = j;
    for (let k = 0; k < 4; k++) {
      [a[i + k * 4], a[p + k * 4]] = [a[p + k * 4], a[i + k * 4]];
      [I[i + k * 4], I[p + k * 4]] = [I[p + k * 4], I[i + k * 4]];
    }
    const d = a[i + i * 4];
    for (let k = 0; k < 4; k++) {
      a[i + k * 4] /= d;
      I[i + k * 4] /= d;
    }
    for (let j = 0; j < 4; j++)
      if (j != i) {
        const f = a[j + i * 4];
        for (let k = 0; k < 4; k++) {
          a[j + k * 4] -= f * a[i + k * 4];
          I[j + k * 4] -= f * I[i + k * 4];
        }
      }
  }
  r.set(I);
  return r;
}
let MB = new Float32Array(16),
  MD = new Float32Array(16),
  MR = new Float32Array(16),
  stinK = '',
  stinD_ = '';
