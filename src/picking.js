// ---------- picking under the finger: what is under a touch on the screen right now
// Returns { kind, object, x, y } for a creature, coral, the anemone or a small creature, otherwise null.
// x and y are the coordinates of the place found on the screen in CSS pixels. Computed only when called, not in every frame.
const FINGER_SIZE = 22; // how large a piece of the screen a finger covers (CSS pixels)
function findUnderFinger(px, py) {
  const m = VP;
  let best = null,
    bestSpecies = '',
    bestH = Infinity,
    bestX = 0,
    bestY = 0;
  // projects a world point to the screen with the same mapping as toImage(): [x, y, depth, scale]
  const proj = (p) => {
    const q = toImage(p);
    if (!q) return null;
    return [q[0], q[1], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q[2]];
  };
  const inImage = (x, y) => x >= 0 && x <= PL.vw && y >= 0 && y <= PL.vh;
  const segmentDist = (x1, y1, x2, y2) => {
    const dx = x2 - x1,
      dy = y2 - y1,
      l = dx * dx + dy * dy;
    let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  };
  const grab = (species, object, q) => {
    if (q[2] >= bestH) return;
    bestH = q[2];
    best = object;
    bestSpecies = species;
    bestX = q[0];
    bestY = q[1];
  };
  // a place with a round reach: corals, the anemone, small creatures, jellyfish
  const tryIt = (species, object, p, radius, cover) => {
    const q = proj(p);
    if (!q || !inImage(q[0], q[1])) return;
    const r = Math.max(FINGER_SIZE, radius * q[3]),
      dx = q[0] - px,
      dy = q[1] - py;
    if (dx * dx + dy * dy > r * r) return;
    if (cover && occluders(p)) return;
    grab(species, object, q);
  };
  // a fish is longer than wide: around its centre it is measured with an oval along the direction of the body, and the finger is added to it
  const tryFish = (species, object, F, cover) => {
    const p = F.p,
      q = proj(p);
    if (!q || !inImage(q[0], q[1])) return;
    const f = F.f,
      l = F.len * 1.05,
      h = F.len * 0.56;
    let up = null;
    if (F.MF && F.d) {
      const k = F.d.sizeF * F.k;
      if (k > 0 && (F.MF[4] || F.MF[5] || F.MF[6]))
        up = [F.MF[4] / k, F.MF[5] / k, F.MF[6] / k];
    }
    if (!up) up = norm(cross(norm(cross(f, [0, 1, 0])), f));
    const a = proj([p[0] + f[0] * l, p[1] + f[1] * l, p[2] + f[2] * l]),
      b = proj([p[0] - f[0] * l, p[1] - f[1] * l, p[2] - f[2] * l]),
      c = proj([p[0] + up[0] * h, p[1] + up[1] * h, p[2] + up[2] * h]),
      d = proj([p[0] - up[0] * h, p[1] - up[1] * h, p[2] - up[2] * h]);
    let hit = false;
    if (a && b && c && d) {
      const ax = [(a[0] - b[0]) / 2, (a[1] - b[1]) / 2],
        ay = [(c[0] - d[0]) / 2, (c[1] - d[1]) / 2],
        la = Math.hypot(ax[0], ax[1]),
        lb = Math.hypot(ay[0], ay[1]);
      if (la > 1e-3 && lb > 1e-3) {
        const ra = 1 + FINGER_SIZE / la,
          rb = 1 + FINGER_SIZE / lb;
        (ax[0] *= ra), (ax[1] *= ra), (ay[0] *= rb), (ay[1] *= rb);
        const det = ax[0] * ay[1] - ax[1] * ay[0],
          cx = (a[0] + b[0]) / 2,
          cy = (a[1] + b[1]) / 2;
        if (Math.abs(det) > 1e-3) {
          const dx = px - cx,
            dy = py - cy,
            u = (dx * ay[1] - dy * ay[0]) / det,
            v = (ax[0] * dy - ax[1] * dx) / det;
          hit = u * u + v * v <= 1;
        }
      }
    } else {
      const dx = q[0] - px,
        dy = q[1] - py,
        r = Math.max(FINGER_SIZE, h * q[3]);
      hit = dx * dx + dy * dy <= r * r;
    }
    if (!hit) return;
    if (cover && occluders(p)) return;
    grab(species, object, q);
  };
  // fish including those in schools
  const shownFish = shownCount();
  for (let i = 0; i < FISH.length; i++) {
    const F = FISH[i];
    if (F.outside || (F.d && F.d.skin === false) || (!F.host && i >= shownFish)) continue;
    tryFish('animal', F, F, true);
  }
  for (const h of SCHOOLS) {
    const n = Math.round(h.F.length * SETTINGS.fishes);
    for (let i = 0; i < n; i++) {
      const F = h.F[i];
      if (F.outside || (F.d && F.d.skin === false) || Math.abs(F.p[1] - EYE[1]) >= 34) continue;
      tryFish('animal', F, F, true);
    }
  }
  // moray: measured to the spine of its visible part
  if (MORAY && ECO.n.morays > 0.3 && !MORAY.isHidden && MORAY.st && Math.abs(MORAY.st[1] - EYE[1]) < 32 + MORAY.rr) {
    const q = proj(MORAY.st);
    if (q && inImage(q[0], q[1]) && (MORAY.state == 'hole' || !occluders(MORAY.st))) {
      const r = Math.max(FINGER_SIZE, 2 * q[3]),
        step = MORAY_LENGTH / (MORAY_POINTS - 1),
        n = Math.min(MORAY_POINTS, Math.max(1, Math.ceil((MORAY.emerged - MORAY.knock) / step) + 1));
      let pos = null,
        d = Infinity;
      for (let i = 0; i < n; i++) {
        const t = proj([MORAY.B[i * 4], MORAY.B[i * 4 + 1], MORAY.B[i * 4 + 2]]);
        if (!t) continue;
        d = Math.min(d, pos ? segmentDist(pos[0], pos[1], t[0], t[1]) : Math.hypot(t[0] - px, t[1] - py));
        pos = t;
      }
      if (d <= r) grab('animal', MORAY, q);
    }
  }
  // rare guests and jellyfish
  if (HOST && HOST.who && HOST.p) tryIt('animal', HOST, HOST.p, HOST.rr * 0.85, false);
  for (const h of JELLY_GROUPS) {
    if (!jellyVisible(h)) continue;
    for (const jelly of h.M) if (jelly.al > 0.02) tryIt('animal', jelly, jelly.p, jelly.k * 1.3, false);
  }
  // corals and the anemone
  for (const c of CORALS) {
    if (!c.v || c.hl || c.kind == 'anemone') continue;
    const k = c.r * c.v;
    tryIt(
      'coral',
      c,
      [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4],
      k * 0.85,
      false,
    );
  }
  const sf = anemonePrepare();
  if (sf) tryIt('anemone', ANEMONE, sf.p, sf.rr * 0.8, false);
  // urchins, slugs, shrimps, worms, feather stars and the crown-of-thorns starfish
  for (const g of WORMS) {
    if (!g.is || Math.abs(g.p[1] - EYE[1]) >= 24 + g.rr) continue;
    for (const w of g.w) tryIt('crumb', w, w.p, 1.6 * w.k, true);
  }
  for (const J of URCHINS)
    if (DAYS >= J.day) {
      const q = onTheWay(J.C, J.u),
        p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
      if (Math.abs(p[1] - EYE[1]) < 30) tryIt('crumb', J, p, J.k * 5.9, true);
    }
  for (const P of SNAILS)
    if (DAYS >= P.day && Math.abs(P.p[1] - EYE[1]) < 26) tryIt('crumb', P, P.p, 1.7 * P.k + 0.3, true);
  if (DAYS >= 15)
    for (const K of SHRIMPS)
      if (Math.abs(K.a.p[1] - EYE[1]) < 28)
        tryIt('crumb', K, K.a.p.map((v, i) => v + K.a.n[i] * 0.5), 4.4 * K.k, true);
  for (const l of CRINOIDS)
    if (l && DAYS >= l.day && Math.abs(l.a.p[1] - EYE[1]) < 28)
      tryIt('crumb', l, [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k], 3.6 * l.k, true);
  if (TROUBLE && TROUBLE.type == 'starfish' && TROUBLE.st != 'gone' && TROUBLE.M && Math.abs(TROUBLE.p[1] - EYE[1]) < 44)
    tryIt('crumb', TROUBLE, TROUBLE.p, TROUBLE.rr, true);
  return best ? { species: bestSpecies, object: best, x: bestX, y: bestY } : null;
}
