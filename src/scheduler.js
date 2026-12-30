// ---------- schedule: the reef is stored in pictures from fixed places (a COLUMNS × ROWS grid). Every frame the real shape of the reef is drawn
// (only depth) and the colours are projected onto it from the pictures around the camera. The result depends only on the position of the camera, never on whether it moves:
// so nothing is redrawn after it stops. Further pictures are prepared in parts before their turn comes, and the camera does not go into an unfinished place
const COLUMNS = [-1, -0.5, 0, 0.5, 1],
  ROWS = [BOTTOM, -108, -96, -84, -72, -60, -48, -36, -24, -12, 0, 12, 24, TOP];
let workNow = null,
  CROSSFADE = null, // cross-fade of two lights: { a, b } are release numbers
  motionActive = false,
  PIECES = 1,
  chunkZ = 0,
  chunkD = 0,
  chunkS = 0,
  ISSUE = 0, // the release of the reef (light, growth) that is visible right now
  issueN = 0,
  NOW_LIGHT = null, // the light of this release
  SCARS = [], // broken projections of corals as they are in the pictures that are visible
  wanted = null, // a newer look waiting for the camera to stop
  standing = false; // the camera is waiting for a picture
const lerp1 = (a, b, k) => a + (b - a) * k;
let withView = (p, f) => {
  const a = [VP, IVP, EYE];
  if (!p.view) {
    OVERSCAN = OVERLAP;
    camera(...p.at);
    p.view = [VP, IVP, EYE];
  }
  OVERSCAN = OVERLAP;
  [VP, IVP, EYE] = p.view;
  f();
  OVERSCAN = [1, 1];
  [VP, IVP, EYE] = a;
};
// between which two places of the axis v lies and how far from the first (0..1); exactly on a place one is enough
const onAxis = (O, v) => {
  let i = 0;
  while (i < O.length - 2 && v >= O[i + 1]) i++;
  const q = clampTo(0, 1, (v - O[i]) / (O[i + 1] - O[i]));
  return q < 1e-5 ? [i, i, 0] : q > 1 - 1e-5 ? [i + 1, i + 1, 0] : [i, i + 1, q];
};
const keyOf = (s, r) => s * 100 + r,
  demand = (x, y) => {
    const [a, b] = onAxis(COLUMNS, x),
      [c, d] = onAxis(ROWS, y);
    return [...new Set([keyOf(a, c), keyOf(a, d), keyOf(b, c), keyOf(b, d)])];
  },
  imageZ = (k, v) => PICTURES.find((m) => m.hot && m.key == k && m.issued == v),
  seenIssue = () => (CROSSFADE ? [CROSSFADE.a, CROSSFADE.b] : [ISSUE]);
// may the camera go to (x,y)? All pictures from there have to be finished, including those still being drawn in the new light
const allowedAt = (x, y) =>
  demand(x, y).every(
    (k) => seenIssue().every((v) => imageZ(k, v)) && (!workNow || !workNow.keys || workNow.keys.includes(k)),
  );
// a new look of the reef; it shows by a cross-fade in dur seconds, at the earliest when the camera stops
let submitDraw = (l, dur) => {
  wanted = { l: { ...l, S: [...l.S] }, dur };
};
// a picture that is neither visible now nor awaited by the camera
const freeImage = (guard) => {
  const visibleNow = demand(whereTo.x, whereTo.y),
    v = seenIssue();
  let b = null,
    bs = -1;
  for (const m of PICTURES) {
    if (m.hot && ((v.includes(m.issued) && visibleNow.includes(m.key)) || guard(m))) continue;
    const s = !m.hot || !v.includes(m.issued) ? 1e6 : Math.abs(m.EYE[1] - EYE[1]) + Math.abs(m.EYE[0] - EYE[0]);
    if (s > bs) {
      bs = s;
      b = m;
    }
  }
  if (b) b.hot = false;
  return b;
};
const TILE_ROWS = (n) => {
  const K = [];
  for (let i = 0; i < 4; i++) {
    const d = (p, fa) => segmentPart(p.m, (i & 1) * R.tw, (i >> 1) * R.th, p.l, 1, 1, fa, p.scar);
    for (let j = 0; j < n; j++)
      K.push((p) => {
        CAST = { k: [j, n], nc: j > 0 };
        d(p, 4);
        CAST = WHOLE;
      });
    K.push(
      (p) => d(p, 6),
      (p) => {
        ALGAE_HALF = 0;
        d(p, 5);
        ALGAE_HALF = -1;
      },
      (p) => {
        ALGAE_HALF = 1;
        d(p, 7);
        ALGAE_HALF = -1;
      },
    );
  }
  for (const c of [1, 2, 3]) K.push((p) => finish(p.m, p.l, c));
  return K;
};
// one part of a picture; true = the picture is finished
function drawTile(p) {
  if (!p.K) p.K = TILE_ROWS((p.l.night || 0) > 0.3 ? 5 : 2);
  const v0 = gl.omitted || 0;
  withView(p, () => p.K[p.k](p));
  if ((gl.omitted || 0) != v0) {
    p.k = 0;
    p.m.hot = false;
    return false;
  }
  if (++p.k < p.K.length) return false;
  p.m.key = p.key;
  p.m.issued = p.issued;
  return true;
}
const beginIt = (p, k, m) => {
  p.m = m;
  p.key = k;
  p.at = [COLUMNS[Math.floor(k / 100)], ROWS[k % 100]];
  p.view = null;
  p.k = 0;
};
// which pictures should be at hand, from the most needed; it makes no sense to want more of them than there are in memory
function onDuty() {
  const { x, y } = whereTo,
    dx = whereTo.cx - x,
    s = whereTo.cy < y - 0.02 ? -1 : whereTo.cy > y + 0.02 ? 1 : (whereTo.vy || 0) > 0 ? 1 : -1, // when it does not move, rather down: the reef starts at the top
    [a, b] = onAxis(ROWS, y),
    V = demand(x, y),
    r = (i) => {
      if (i >= 0 && i < ROWS.length) V.push(...demand(x, ROWS[i]));
    };
  if (Math.abs(dx) > 1e-3) {
    const [c, d] = onAxis(COLUMNS, x),
      n = dx < 0 ? (c == d ? c - 1 : c) : c == d ? c + 1 : d;
    if (n >= 0 && n < COLUMNS.length) V.push(...demand(COLUMNS[n], y));
  }
  r(s < 0 ? a - 1 : b + 1);
  if (motionActive && Math.abs(whereTo.vy || 0) > 25) r(s < 0 ? a - 2 : b + 2);
  r(s < 0 ? b + 1 : a - 1);
  return [...new Set(V)].slice(0, PICTURES.length);
}
// one step of work; false = nothing to do
function doWork() {
  if (wanted && !workNow && !CROSSFADE && !motionActive && !dr) {
    workNow = { ...wanted, keys: demand(whereTo.x, whereTo.y), i: 0, issued: ++issueN, scar: ECO_VIEW.scar };
    wanted = null;
  }
  const p = workNow;
  if (p && p.keys) {
    if (!p.st) {
      p.st = shadowsStep(p.l);
      return true;
    }
    if (!p.m) {
      const m = freeImage((o) => o.issued == p.issued);
      if (!m) return false;
      beginIt(p, p.keys[p.i], m);
    }
    if (drawTile(p)) {
      p.m = null;
      if (++p.i >= p.keys.length) {
        workNow = null;
        SCARS = p.scar;
        if (p.dur > 0) CROSSFADE = { a: ISSUE, b: p.issued, t: 0, dur: p.dur, l: p.l };
        else {
          ISSUE = p.issued;
          NOW_LIGHT = p.l;
        }
      }
    }
    return true;
  }
  if (CROSSFADE) return false;
  const V = onDuty();
  const k = V.find((q) => !imageZ(q, ISSUE));
  // a picture in progress is thrown away when it is no longer of use, or when the camera waits for another one
  if (p && (!V.includes(p.key) || (standing && p.key != k))) workNow = null;
  if (!workNow) {
    if (k == null) return false;
    const m = freeImage((o) => o.issued == ISSUE && V.includes(o.key));
    if (!m) return false;
    workNow = { l: NOW_LIGHT, issued: ISSUE, scar: SCARS };
    beginIt(workNow, k, m);
  }
  if (drawTile(workNow)) workNow = null;
  return true;
}
// the first picture and a new size of the canvas: it starts from zero and preparing() is called until everything visible from the camera is finished
function sinceStart() {
  workNow = CROSSFADE = wanted = null;
  for (const m of PICTURES) m.hot = false;
  NOW_LIGHT = { ...Ld, S: [...Ld.S] };
  ISSUE = ++issueN;
  SCARS = ECO_VIEW.scar;
}
function preparing() {
  if (!shadowsStep(NOW_LIGHT)) return true;
  if (allowedAt(whereTo.x, whereTo.y)) return false;
  // a newer look waits: only a running loop can fade it in, so it would be awaited here forever
  const c = wanted;
  wanted = null;
  doWork();
  wanted = c;
  return true;
}
function workInMotion(dt) {
  chunks(dt);
  // while the camera waits, it is better to drop a frame than to stand still
  const n = standing ? Math.max(3, PIECES) : PIECES;
  chunkZ = Math.min(chunkZ + n, Math.max(1, n));
  for (; chunkZ >= 1; chunkZ--) if (!doWork()) return;
}
// a move along one axis, at most to where the pictures are finished; before an unfinished place the camera slows down smoothly
function brake(O, v, d, allowed) {
  if (!d) return 0;
  const s = d < 0 ? -1 : 1,
    [a, b] = onAxis(O, v);
  let i = s < 0 ? a : b,
    have = Math.abs(O[i] - v);
  for (; O[i + s] != null && have <= Math.abs(d) * 5; i += s) {
    if (!allowed((O[i] + O[i + s]) / 2)) break;
    have = Math.abs(O[i + s] - v);
  }
  // before the edge of the reef there is no reason to brake, the camera is heading there itself
  const e = Math.min(Math.abs(d), have, O[i + s] == null ? have : Math.max(0.02, have * 0.22));
  if (e < Math.abs(d) * 0.5) standing = true;
  return have - e < 1e-4 ? O[i] - v : s * e;
}
// how many parts per frame: if the refresh rate is kept, it adds some, otherwise it takes some away. The quality does not change, only the rate
function chunks(dt) {
  if (!motionActive || !dt) return;
  const c = FPS ? 1 / FPS : hz / 1000;
  if (dt > c * SLOW) chunkS++;
  if (++chunkD < 24) return;
  if (chunkS > 2) PIECES = PIECES > 1 ? PIECES - 1 : 0.5;
  else if (!chunkS) PIECES = PIECES < 1 ? 1 : Math.min(c > 0.012 ? 4 : 1, PIECES + 1);
  chunkD = chunkS = 0;
}
// what a frame is made of: release × column, every piece covers the previous one with the strength al
function layers() {
  const [a, b, q] = onAxis(COLUMNS, whereTo.x),
    [c, d, r] = onAxis(ROWS, whereTo.y),
    h = (k) => k * k * (3 - 2 * k),
    V = [];
  for (const v of seenIssue())
    for (const s of a == b ? [a] : [a, b]) {
      const m = imageZ(keyOf(s, c), v),
        n = imageZ(keyOf(s, d), v);
      if (m && n)
        V.push({ a: m, b: n, q: r, al: (s == a ? 1 : h(q)) * (CROSSFADE && v == CROSSFADE.b ? h(CROSSFADE.t) : 1) });
    }
  return V;
}
