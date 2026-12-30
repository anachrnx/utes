// ---------- limits of the free camera (#52): pure functions without page state
// Used by the free camera and by tests without a browser. The default pose matches the original camera from src/camera.js exactly.
const FREE_BOTTOM = -119;
const FREE_HEIGHT_CEILING = 84; // ABOVE_SURFACE_Y (74) + a calm view from above the surface
const FREE_MIN_DIST = 24;
const FREE_CENTER_X = -5.5; // horizontal centre of the reef, the original camera points there
const FREE_EDGE_X = [-38, 42]; // how far to the sides the centre of the shot may go, there are no corals further out

// An exact inverted pose to the original camera: eye [-4 + kx*17, 5.5 + ky, 79], target [-5.5 + kx*2.5, 3 + ky, 0]
function freeDefault(kx = 0, ky = 0) {
  const ox = -4 + kx * 17,
    oy = 5.5 + ky,
    oz = 79,
    cx = -5.5 + kx * 2.5,
    cy = 3 + ky,
    cz = 0,
    dx = ox - cx,
    dy = oy - cy,
    dz = oz - cz,
    d = Math.hypot(dx, dy, dz);
  return { c: [cx, cy, cz], a: Math.atan2(dx, dz), e: Math.asin(dy / d), d };
}

function freeCopy(p) {
  return { c: [p.c[0], p.c[1], p.c[2]], a: p.a, e: p.e, d: p.d };
}

function freeEye(p) {
  const ce = Math.cos(p.e);
  return [
    p.c[0] + p.d * Math.sin(p.a) * ce,
    p.c[1] + p.d * Math.sin(p.e),
    p.c[2] + p.d * Math.cos(p.a) * ce,
  ];
}

function freeBetween(a, b, t) {
  return {
    c: [
      a.c[0] + (b.c[0] - a.c[0]) * t,
      a.c[1] + (b.c[1] - a.c[1]) * t,
      a.c[2] + (b.c[2] - a.c[2]) * t,
    ],
    a: a.a + (b.a - a.a) * t,
    e: a.e + (b.e - a.e) * t,
    d: a.d * Math.pow(b.d / a.d, t),
  };
}

function freeDiffers(a, b) {
  return (
    Math.abs(a.a - b.a) + Math.abs(a.e - b.e) > 0.0002 ||
    Math.abs(a.d - b.d) > 0.02 ||
    Math.abs(a.c[0] - b.c[0]) > 0.02 ||
    Math.abs(a.c[1] - b.c[1]) > 0.02 ||
    Math.abs(a.c[2] - b.c[2]) > 0.02
  );
}

// Maximum distance: up to the full height of the reef (the whole-reef function in src/whole-reef.js)
function freeDistMax(tgy) {
  return wholeDistance(tgy);
}

// Limits the height of the eye to a calm ceiling above the surface. First it takes away the positive tilt of the view,
// and only when that is not enough it moves the target; the way back down is therefore smooth, without a jump.
function freeClampHeight(p, ceiling = FREE_HEIGHT_CEILING) {
  let e = p.e,
    cy = p.c[1],
    ey = cy + p.d * Math.sin(e);
  if (ey > ceiling) {
    const maxSin = (ceiling - cy) / p.d;
    if (maxSin < Math.sin(e) && maxSin >= Math.sin(-0.35)) e = Math.asin(maxSin);
    ey = cy + p.d * Math.sin(e);
    if (ey > ceiling) cy = ceiling - p.d * Math.sin(e);
  }
  if (cy === p.c[1] && e === p.e) return p;
  return { c: [p.c[0], cy, p.c[2]], a: p.a, e, d: p.d };
}

// how strongly the centre of the shot is pulled to the middle of the reef: 0 at the default distance, 1 one range further
const freeRatio = (d, baseD, range = 60) => Math.min(1, Math.max(0, d - baseD) / range);

// The pose the camera really draws: when zooming out, the centre of the view moves to the middle of the reef,
// but the point p.c aimed at by the player stays; after zooming in the view returns to it.
// When the range is the whole way to the largest distance, the aimed point keeps getting closer to the centre while zooming in and never leaves the picture on the way.
function freeLook(p, baseD, ceiling = FREE_HEIGHT_CEILING, range = 60) {
  const k = freeRatio(p.d, baseD, range),
    cx = k ? lerp(p.c[0], FREE_CENTER_X, k) : p.c[0],
    cy = k ? lerp(p.c[1], WHOLE_CENTER_Y, k) : p.c[1];
  let e = p.e,
    cy2 = cy,
    ey = cy2 + p.d * Math.sin(e);
  if (ey > ceiling) {
    const maxSin = (ceiling - cy2) / p.d;
    if (maxSin < Math.sin(e) && maxSin >= Math.sin(-0.35)) e = Math.asin(maxSin);
    ey = cy2 + p.d * Math.sin(e);
    if (ey > ceiling) cy2 = ceiling - p.d * Math.sin(e);
  }
  if (cx === p.c[0] && cy2 === p.c[1] && e === p.e) return p;
  return { c: [cx, cy2, p.c[2]], a: p.a, e, d: p.d };
}

// Zooming to a place: z = { d, c, v, w } is the distance, the aimed point and the centre of the shot at the start of the pinch and the place the player pointed at.
// The place under the fingers moves evenly to the centre of the picture; it gets there at the default distance, from close up after zooming in to 60%.
// Returns a new aimed point for the distance d. Further than at the start of the pinch nothing changes, so pinching there and back ends where it began.
function freeZoomTo(z, d, baseD, range = 60) {
  if (d >= z.d) return [...z.c];
  const targetD = Math.min(z.d * 0.6, baseD),
    f = Math.max(0, (d - targetD) / (z.d - targetD)),
    k = freeRatio(d, baseD, range);
  return [FREE_CENTER_X, WHOLE_CENTER_Y, z.c[2]].map((s, i) =>
    i == 2 || k == 1 ? z.w[i] : (z.w[i] + (z.v[i] - z.w[i]) * f - s * k) / (1 - k),
  );
}
