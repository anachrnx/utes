// ---------- rare guests: the manta and the turtle. One of them comes once in 14–28 days, on the same visit when you are watching
let HOST = null,
  hostWhen = 1e9,
  hostWho = 'manta',
  hostRecord = false;
const dayNumber = () => {
  const d = NOW();
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
};
function hostSchedule() {
  if (HOST || hostWhen < 1e8 || (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) return;
  if (H.has('manta') || H.has('turtle')) {
    hostWho = H.has('turtle') ? 'turtle' : 'manta';
    hostWhen = T + (+(H.get('manta') || H.get('turtle')) || 0.2);
    return;
  }
  if (PREVIEW || DAYS < 3 || INTRO || RARE) return;
  const n = dayNumber();
  if (!ST.host || ST.host.day > n + 40) {
    ST.host = { day: n + 3 + Math.floor(rn() * 4), n: 0 };
    saveState();
  }
  if (n >= ST.host.day) {
    hostWho = ecoAlgae(ECO) * 1.35 + 0.12 * (ST.host.n % 2) > ECO.p * 1.1 + 0.06 ? 'turtle' : 'manta';
    hostWhen = T + 25 + rn() * 50;
    hostRecord = true;
  }
}
const hostSeen = () => {
  if (!hostRecord || (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) return;
  hostRecord = false;
  const attraction = eS(0.45, 0.8, Math.max(ecoAlgae(ECO), ECO.p));
  ST.host = { day: dayNumber() + 14 + Math.floor(rn() * (15 - 10 * attraction)), n: ST.host.n + 1 };
  saveState();
};
const TURTLE_PASSES = [
  [-112, -12, -74],
  [-74, -8, -56],
  [-42, -4, -38],
  [-20, 0, -24],
  [-12, 3, -9],
  [-27, 6, 4],
  [-58, 10, 8],
  [-104, 15, 2],
];
const spline = (t) => {
  const n = TURTLE_PASSES.length - 1,
    x = Math.max(0, Math.min(0.9999, t)) * n,
    i = Math.floor(x),
    f = x - i,
    g = (k) => TURTLE_PASSES[Math.max(0, Math.min(n, k))];
  return [0, 1, 2].map((k) => {
    const a = g(i - 1)[k],
      b = g(i)[k],
      c = g(i + 1)[k],
      d = g(i + 2)[k];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  });
};
function hostDraw(s, F) {
  if (F.who == 'turtle') turtleDraw(s, F);
  else mantaDraw(s, F);
}
function hostStart(who, options = null) {
  hostWhen = 1e9;
  hostRecord = false;
  if (!(options && options.quietly)) soundEffect(who);
  HOST = {
    manta: true,
    who,
    t: 0,
    y: EYE[1] + (who == 'turtle' ? -2 : 13),
    fl: 0,
    MF: new Float32Array(16),
    rr: who == 'turtle' ? 29 : 62,
    p: options && options.track ? [...options.track[0]] : [0, 0, 0],
    r: 0,
    track: options && options.track ? options.track : null,
    period: options && options.period ? options.period : 0,
  };
  if (HOST.track && who == 'manta') HOST.isNew = true; // at a cut, fish disappear from its path right away
  if (HOST.track && who == 'manta') mantaSwim(HOST, 0); // the direction and matrix right away: worms and fish nearby ask for them before the first step of the guest
}
function turtleMatrix(m) {
  const f = m.f,
    sd = norm(cross(f, [0, 1, 0])),
    r = m.r - 0.5 * f[0],
    u0 = cross(sd, f),
    up = [0, 1, 2].map((i) => u0[i] * Math.cos(r) - sd[i] * Math.sin(r)),
    q = cross(f, up),
    K = 40;
  m.MF.set([
    ...q.map((v) => -v * K),
    0,
    ...up.map((v) => v * K),
    0,
    ...f.map((v) => v * K),
    0,
    ...m.p.map((v, i) => v - up[i] * K * 0.28),
    1,
  ]);
}
function hostStep(dt) {
  if (!HOST && T > hostWhen && !motionActive) {
    hostWhen = 1e9;
    soundEffect(hostWho);
    ecoEvent('visitor', hostWho, '', [0, EYE[1], 0], 0.8);
    HOST = {
      manta: true,
      who: hostWho,
      t: H.has('host') ? +H.get('host') : 0,
      y: EYE[1] + (hostWho == 'turtle' ? -2 : 13),
      fl: 0,
      MF: new Float32Array(16),
      rr: hostWho == 'turtle' ? 29 : 62,
      p: [0, 0, 0],
      r: 0,
    };
  }
  if (!HOST) return;
  const m = HOST;
  m.t += dt * (m.who == 'turtle' ? m.ry || 1 : 1);
  if (m.t > (m.who == 'turtle' ? 14 : 13)) hostSeen();
  if (m.who == 'turtle') {
    const D = 30,
      u = m.t / D;
    if (u >= 1) {
      if (HOST && typeof creatureLeave == 'function') creatureLeave(HOST);
      HOST = null;
      ecoHost('turtle');
      return;
    }
    m.ry = turtleSwim(m, dt, m.kk || 0);
    const y = clampTo(-104, 20, m.y),
      point = (t) => {
        const p = spline(t);
        p[1] += y + 1;
        p[0] += 15 * (1 - clampTo(0, 1, (cv.width / cv.height - 0.45) / 0.9));
        for (let k = 0; k < 4; k++) {
          const o = MZ(...p);
          if (o < 15) {
            const g = grad(...p);
            for (let i = 0; i < 3; i++) p[i] += g[i] * (15 - o) * 0.6;
          }
        }
        return p;
      };
    const p = point(u),
      a = point(Math.min(1, u + 0.03)),
      b = point(Math.max(0, u - 0.03));
    const c_ = a.map((v, i) => v - b[i]),
      ch = Math.hypot(c_[0], c_[2]) || 1,
      c = norm([c_[0], clampTo(-0.24 * ch, 0.24 * ch, c_[1]), c_[2]]);
    m.f = m.f ? norm(m.f.map((v, i) => v + (c[i] - v) * (1 - Math.exp(-dt * 2)))) : c;
    const c2 = norm(point(Math.min(1, u + 0.1)).map((v, i) => v - p[i])),
      k = clampTo(-0.25, 0.12, (m.f[2] * c2[0] - m.f[0] * c2[2]) * 0.6);
    m.kk = m.f[2] * c2[0] - m.f[0] * c2[2];
    m.r += (k - m.r) * (1 - Math.exp(-dt * 1.2));
    m.p = m.p[0] ? m.p.map((v, i) => v + (p[i] - v) * (1 - Math.exp(-dt * 3))) : p;
    turtleMatrix(m);
    return;
  }
  if (mantaSwim(m, dt)) {
    if (HOST && typeof creatureLeave == 'function') creatureLeave(HOST);
    HOST = null;
    ecoHost('manta');
  }
}
