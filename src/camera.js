// ---------- camera: only touch moves it
const whereTo = { x: 0, y: 0, cx: 0, cy: 0 };
{
  const k = (H.get('at') || '0,0').split(',').map(Number);
  whereTo.x = whereTo.cx = k[0];
  whereTo.y = whereTo.cy = k[1];
}
const NEAR = 8,
  FAR = 2200;
const TOP = 36,
  BOTTOM = -119;
let VP,
  IVP,
  EYE,
  OVERSCAN = [1, 1],
  TGY = 0.255,
  TGX = 0.38;
function camera(px = whereTo.x, py = whereTo.y) {
  if (!arguments.length && typeof filmCameraApply == 'function' && filmCameraApply()) return;
  const a = cv.width / cv.height,
    f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
  TGY = Math.tan(f / 2);
  TGX = TGY * a;
  const oz = zoomOutZ(TGY),
    oy = zoomOutY(py, oz);
  EYE = [-4 + px * 17, oy, oz];
  const T = [-5.5 + px * 2.5, oy - 2.5, 0];
  const v = viewDir(EYE, T),
    p = persp(f, a, NEAR, FAR);
  if (H.has('magnifier')) {
    const [x, y, k] = H.get('magnifier').split(',').map(Number);
    for (const c of [0, 4, 8, 12]) {
      p[c] = (p[c] + x * (c == 8 ? 1 : 0)) * k;
      p[c + 1] = (p[c + 1] + y * (c == 8 ? 1 : 0)) * k;
    }
  }
  for (const c of [0, 4, 8, 12]) {
    p[c] *= OVERSCAN[0];
    p[c + 1] *= OVERSCAN[1];
  }
  VP = mul(p, v);
  IVP = inv(VP);
}
// what fits into the viewport being drawn (VIEW_RECT in the range -1..1), by the real field of view
let VIEW_RECT = [-1, 1, -1, 1];
let seesAt = (y0, y1, z = 0, dz = 14, x0 = -1e9, x1 = 1e9) => {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  const oz = EYE[2];
  for (const q of [oz - z - dz, oz - z + dz]) {
    const v = Math.max(9, q),
      y = EYE[1] - (2.5 * v) / oz,
      h = (TGY / OVERSCAN[1]) * v,
      x = EYE[0] + ((-5.5 + ((EYE[0] + 4) / 17) * 2.5 - EYE[0]) * v) / oz,
      w = (TGX / OVERSCAN[0]) * v;
    a = Math.min(a, y + VIEW_RECT[2] * h);
    b = Math.max(b, y + VIEW_RECT[3] * h);
    c = Math.min(c, x + VIEW_RECT[0] * w);
    d = Math.max(d, x + VIEW_RECT[1] * w);
  }
  return y1 > a - 2 && y0 < b + 2 && x1 > c - 2 && x0 < d + 2;
}; // floor in the shot
// the same for a camera that looks from anywhere in any direction (free camera, film): by the real projection
const seesFromView = (y0, y1, z = 0, dz = 14, x0 = -1e9, x1 = 1e9) => {
  let outside = [0, 0, 0, 0, 0];
  for (const x of [Math.max(-160, x0), Math.min(175, x1)])
    for (const y of [y0 - 2, y1 + 2])
      for (const k of [z - dz - 6, z + dz + 6]) {
        const w = VP[3] * x + VP[7] * y + VP[11] * k + VP[15],
          h = VP[0] * x + VP[4] * y + VP[8] * k + VP[12],
          v = VP[1] * x + VP[5] * y + VP[9] * k + VP[13];
        if (h < VIEW_RECT[0] * w) outside[0]++;
        if (h > VIEW_RECT[1] * w) outside[1]++;
        if (v < VIEW_RECT[2] * w) outside[2]++;
        if (v > VIEW_RECT[3] * w) outside[3]++;
        if (w < 0) outside[4]++;
      }
  return outside.every((n) => n < 8);
};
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
  shadowK = '',
  shadowD = '';
