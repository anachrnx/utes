// ---------- vzácní hosté: manta a kareta. Jeden z nich připluje jednou za 14–28 dní, na stejné návštěvě, kdy se díváš
let HOST = null,
  hostKdy = 1e9,
  hostKdo = 'manta',
  hostZapsat = false;
const denCislo = () => {
  const d = TED();
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
};
function hostNaplanuj() {
  if (HOST || hostKdy < 1e8 || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
  if (H.has('manta') || H.has('zelva')) {
    hostKdo = H.has('zelva') ? 'zelva' : 'manta';
    hostKdy = T + (+(H.get('manta') || H.get('zelva')) || 0.2);
    return;
  }
  if (NAHLED || DNU < 3 || UVOD || VZAC) return;
  const n = denCislo();
  if (!ST.host || ST.host.den > n + 40) {
    ST.host = { den: n + 3 + Math.floor(rn() * 4), n: 0 };
    ulozST();
  }
  if (n >= ST.host.den) {
    hostKdo = ekoRas(EKO) * 1.35 + 0.12 * (ST.host.n % 2) > EKO.p * 1.1 + 0.06 ? 'zelva' : 'manta';
    hostKdy = T + 25 + rn() * 50;
    hostZapsat = true;
  }
}
const hostViden = () => {
  if (!hostZapsat || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
  hostZapsat = false;
  const laka = eS(0.45, 0.8, Math.max(ekoRas(EKO), EKO.p));
  ST.host = { den: denCislo() + 14 + Math.floor(rn() * (15 - 10 * laka)), n: ST.host.n + 1 };
  ulozST();
};
const ZDR = [
  [-112, -12, -74],
  [-74, -8, -56],
  [-42, -4, -38],
  [-20, 0, -24],
  [-12, 3, -9],
  [-27, 6, 4],
  [-58, 10, 8],
  [-104, 15, 2],
];
const splajn = (t) => {
  const n = ZDR.length - 1,
    x = Math.max(0, Math.min(0.9999, t)) * n,
    i = Math.floor(x),
    f = x - i,
    g = (k) => ZDR[Math.max(0, Math.min(n, k))];
  return [0, 1, 2].map((k) => {
    const a = g(i - 1)[k],
      b = g(i)[k],
      c = g(i + 1)[k],
      d = g(i + 2)[k];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  });
};
function hostKresli(s, F) {
  if (F.kdo == 'zelva') zelKresli(s, F);
  else mantaKresli(s, F);
}
function hostZacni(kdo, moznosti = null) {
  hostKdy = 1e9;
  hostZapsat = false;
  if (!(moznosti && moznosti.tise)) zvukJev(kdo);
  HOST = {
    manta: true,
    kdo,
    t: 0,
    y: OKO[1] + (kdo == 'zelva' ? -2 : 13),
    fl: 0,
    MF: new Float32Array(16),
    rr: kdo == 'zelva' ? 29 : 62,
    p: moznosti && moznosti.draha ? [...moznosti.draha[0]] : [0, 0, 0],
    r: 0,
    draha: moznosti && moznosti.draha ? moznosti.draha : null,
    doba: moznosti && moznosti.doba ? moznosti.doba : 0,
  };
  if (HOST.draha && kdo == 'manta') HOST.novy = true; // při střihu ryby z její cesty zmizí rovnou
  if (HOST.draha && kdo == 'manta') mantaPlave(HOST, 0); // směr a matice hned: červi a ryby poblíž se na ně ptají ještě před prvním krokem hosta
}
function zelMatice(m) {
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
function hostKrok(dt) {
  if (!HOST && T > hostKdy && !pohyb) {
    hostKdy = 1e9;
    zvukJev(hostKdo);
    ekoUdalost('navstevnik', hostKdo, '', [0, OKO[1], 0], 0.8);
    HOST = {
      manta: true,
      kdo: hostKdo,
      t: H.has('host') ? +H.get('host') : 0,
      y: OKO[1] + (hostKdo == 'zelva' ? -2 : 13),
      fl: 0,
      MF: new Float32Array(16),
      rr: hostKdo == 'zelva' ? 29 : 62,
      p: [0, 0, 0],
      r: 0,
    };
  }
  if (!HOST) return;
  const m = HOST;
  m.t += dt * (m.kdo == 'zelva' ? m.ry || 1 : 1);
  if (m.t > (m.kdo == 'zelva' ? 14 : 13)) hostViden();
  if (m.kdo == 'zelva') {
    const D = 30,
      u = m.t / D;
    if (u >= 1) {
      if (HOST && typeof creatureLeave == 'function') creatureLeave(HOST);
      HOST = null;
      ekoHost('zelva');
      return;
    }
    m.ry = zelPlave(m, dt, m.kk || 0);
    const y = mez(-104, 20, m.y),
      bod = (t) => {
        const p = splajn(t);
        p[1] += y + 1;
        p[0] += 15 * (1 - mez(0, 1, (cv.width / cv.height - 0.45) / 0.9));
        for (let k = 0; k < 4; k++) {
          const o = MZ(...p);
          if (o < 15) {
            const g = grad(...p);
            for (let i = 0; i < 3; i++) p[i] += g[i] * (15 - o) * 0.6;
          }
        }
        return p;
      };
    const p = bod(u),
      a = bod(Math.min(1, u + 0.03)),
      b = bod(Math.max(0, u - 0.03));
    const c_ = a.map((v, i) => v - b[i]),
      ch = Math.hypot(c_[0], c_[2]) || 1,
      c = norm([c_[0], mez(-0.24 * ch, 0.24 * ch, c_[1]), c_[2]]);
    m.f = m.f ? norm(m.f.map((v, i) => v + (c[i] - v) * (1 - Math.exp(-dt * 2)))) : c;
    const c2 = norm(bod(Math.min(1, u + 0.1)).map((v, i) => v - p[i])),
      k = mez(-0.25, 0.12, (m.f[2] * c2[0] - m.f[0] * c2[2]) * 0.6);
    m.kk = m.f[2] * c2[0] - m.f[0] * c2[2];
    m.r += (k - m.r) * (1 - Math.exp(-dt * 1.2));
    m.p = m.p[0] ? m.p.map((v, i) => v + (p[i] - v) * (1 - Math.exp(-dt * 3))) : p;
    zelMatice(m);
    return;
  }
  if (mantaPlave(m, dt)) {
    if (HOST && typeof creatureLeave == 'function') creatureLeave(HOST);
    HOST = null;
    ekoHost('manta');
  }
}
