'use strict';
const cv = document.getElementById('c'),
  gl =
    (await webgpuCore(cv)) ||
    cv.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
if (!gl.getExtension('EXT_color_buffer_float')) console.error('float buffer missing');
gl.getExtension('OES_texture_float_linear');
const AN = gl.getExtension('EXT_texture_filter_anisotropic');
// WEB is inserted by the build: on the web there are named addresses after #, in the single file (WEB is null) the options directly
const anchor = location.hash.slice(1),
  // test options (src/lab.js) work on the web too, so that a PR preview can be opened right at a given place
  LAB_OPTIONS = ['lab', 'seed', 'jump', 'follow', 'debug'],
  LAB_ADDRESS = LAB_OPTIONS.some((k) => new URLSearchParams(anchor).has(k)),
  H = new URLSearchParams(WEB && !LAB_ADDRESS ? WEB.addresses[anchor] || WEB.initial : anchor),
  numParam = (k, d) => (H.has(k) ? +H.get(k) : d);
if (LAB_ADDRESS) {
  // a fixed day and light: the player's saved reef is neither read nor overwritten
  if (!H.has('days')) H.set('days', 60);
  // state=hunt is a behaviour of fish in the lab; a number still picks the light (0 noon to 4 new moon)
  if (H.has('state') && isNaN(+H.get('state'))) {
    H.set('behavior', H.get('state'));
    H.delete('state');
  }
  if (!['state', 'time', 't'].some((k) => H.has(k))) H.set('state', 0);
}
const V3 = (a, b, c) => [a, b, c],
  norm = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  lerp = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], t)) : a + (b - a) * t),
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  addScaled = (a, b, k) => a.map((v, i) => v + b[i] * k);
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const viewDir = (e, t, u = [0, 1, 0]) => {
  const f = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]),
    s = norm(cross(u, f)),
    v = cross(f, s);
  return new Float32Array([
    s[0],
    v[0],
    f[0],
    0,
    s[1],
    v[1],
    f[1],
    0,
    s[2],
    v[2],
    f[2],
    0,
    -dot(s, e),
    -dot(v, e),
    -dot(f, e),
    1,
  ]);
};
const persp = (f, a, n, z) => {
  const t = 1 / Math.tan(f / 2);
  return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]);
};
const ortho = (r, n, f, ry = r) =>
  new Float32Array([1 / r, 0, 0, 0, 0, 1 / ry, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
if (WEB) addEventListener('hashchange', () => location.reload());
