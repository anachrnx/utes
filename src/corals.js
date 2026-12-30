// ---------- koráli: hlavní sken a místa, která časem zarostou
const JED = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const BARVY = {
  vetev: [
    [
      [0.42, 0.27, 0.09],
      [0.55, 0.38, 0.14],
      [0.72, 0.72, 0.95],
    ],
    [
      [0.18, 0.28, 0.08],
      [0.3, 0.42, 0.12],
      [0.8, 0.85, 0.45],
    ],
    [
      [0.38, 0.17, 0.24],
      [0.52, 0.26, 0.34],
      [0.95, 0.72, 0.82],
    ],
  ],
  mozek: [
    [
      [0.075, 0.11, 0.045],
      [0.34, 0.36, 0.12],
      [0.3, 0.3, 0.1],
    ],
    [
      [0.1, 0.045, 0.055],
      [0.42, 0.2, 0.14],
      [0.3, 0.2, 0.1],
    ],
    [
      [0.04, 0.13, 0.12],
      [0.34, 0.3, 0.16],
      [0.2, 0.2, 0.1],
    ],
  ],
  talir: [
    [
      [0.34, 0.1, 0.075],
      [0.46, 0.17, 0.1],
      [0.85, 0.62, 0.48],
    ],
    [
      [0.14, 0.18, 0.07],
      [0.25, 0.32, 0.11],
      [0.75, 0.8, 0.52],
    ],
    [
      [0.18, 0.1, 0.3],
      [0.3, 0.18, 0.44],
      [0.8, 0.7, 0.95],
    ],
  ],
  houba: [
    [
      [0.55, 0.3, 0.03],
      [0.72, 0.44, 0.05],
      [0.8, 0.56, 0.12],
    ],
    [
      [0.3, 0.06, 0.16],
      [0.46, 0.11, 0.25],
      [0.56, 0.2, 0.36],
    ],
  ],
  klobouk: [
    [
      [0.1, 0.065, 0.03],
      [0.4, 0.27, 0.12],
      [0.7, 0.6, 0.38],
    ],
    [
      [0.07, 0.09, 0.045],
      [0.24, 0.32, 0.13],
      [0.58, 0.7, 0.42],
    ],
    [
      [0.1, 0.05, 0.07],
      [0.36, 0.2, 0.28],
      [0.72, 0.52, 0.62],
    ],
  ],
  vejir: [
    [
      [0.48, 0.035, 0.03],
      [0.62, 0.07, 0.05],
      [0.72, 0.16, 0.1],
    ],
    [
      [0.6, 0.2, 0.02],
      [0.74, 0.32, 0.05],
      [0.8, 0.42, 0.12],
    ],
    [
      [0.34, 0.05, 0.26],
      [0.5, 0.1, 0.38],
      [0.62, 0.2, 0.5],
    ],
  ],
  sasanka: [
    [
      [0.3, 0.2, 0.1],
      [0.46, 0.32, 0.17],
      [0.62, 0.3, 0.52],
    ],
  ],
};
// Druhá řada barev: polovina kolonií každého druhu má sytější odstín (modrá a tyrkysová větevníková, zářivě zelený
// mozkovník…). Která řada to je, určuje zbytek čísla c.b, takže korál drží barvu celý život a mění ji až s výměnou.
const BARVY_B = {
  vetev: [
    [
      [0.08, 0.13, 0.32],
      [0.14, 0.23, 0.5],
      [0.58, 0.78, 1.0],
    ],
    [
      [0.04, 0.23, 0.19],
      [0.08, 0.38, 0.31],
      [0.62, 0.98, 0.76],
    ],
    [
      [0.27, 0.09, 0.36],
      [0.42, 0.16, 0.53],
      [0.92, 0.66, 1.0],
    ],
  ],
  mozek: [
    [
      [0.045, 0.16, 0.05],
      [0.2, 0.46, 0.11],
      [0.3, 0.42, 0.14],
    ],
    [
      [0.17, 0.04, 0.03],
      [0.54, 0.17, 0.07],
      [0.42, 0.2, 0.1],
    ],
    [
      [0.11, 0.045, 0.18],
      [0.2, 0.42, 0.25],
      [0.26, 0.2, 0.32],
    ],
  ],
  talir: [
    [
      [0.44, 0.17, 0.03],
      [0.58, 0.27, 0.05],
      [0.95, 0.76, 0.42],
    ],
    [
      [0.04, 0.2, 0.19],
      [0.09, 0.33, 0.31],
      [0.58, 0.92, 0.84],
    ],
    [
      [0.38, 0.08, 0.2],
      [0.52, 0.15, 0.3],
      [0.96, 0.66, 0.82],
    ],
  ],
  houba: [
    [
      [0.58, 0.15, 0.03],
      [0.74, 0.25, 0.05],
      [0.84, 0.4, 0.14],
    ],
    [
      [0.15, 0.1, 0.38],
      [0.25, 0.18, 0.52],
      [0.42, 0.32, 0.68],
    ],
  ],
  klobouk: [
    [
      [0.14, 0.1, 0.05],
      [0.5, 0.39, 0.18],
      [0.82, 0.76, 0.5],
    ],
    [
      [0.045, 0.11, 0.08],
      [0.16, 0.4, 0.26],
      [0.5, 0.84, 0.6],
    ],
    [
      [0.09, 0.05, 0.13],
      [0.32, 0.21, 0.46],
      [0.7, 0.57, 0.86],
    ],
  ],
  vejir: [
    [
      [0.42, 0.03, 0.12],
      [0.58, 0.07, 0.21],
      [0.72, 0.18, 0.35],
    ],
    [
      [0.62, 0.38, 0.03],
      [0.78, 0.52, 0.08],
      [0.86, 0.64, 0.2],
    ],
    [
      [0.19, 0.06, 0.4],
      [0.33, 0.12, 0.56],
      [0.52, 0.26, 0.72],
    ],
  ],
};
// barva jedné kolonie: řada podle zbytku čísla b a k tomu o kousek jiný jas, aby dvě vedle sebe nebyly stejné
const barvaKoralu = (jm, b) => {
  const A = BARVY[jm],
    x = b * A.length,
    i = Math.min(A.length - 1, Math.floor(x)),
    z = x - i,
    q = BARVY_B[jm] && z >= 0.5 ? BARVY_B[jm][i] : A[i],
    j = 0.88 + 0.24 * ((z * 7.3) % 1);
  return [q[0].map((v) => v * j), q[1].map((v) => v * j), q[2]];
};
const FLUO = {
    vetev: [0.12, 0.75, 0.3],
    mozek: [0.1, 1.1, 0.32],
    talir: [1.0, 0.28, 0.1],
    houba: [0.25, 0.1, 0.02],
    klobouk: [0.2, 0.6, 0.25],
    vejir: [0.55, 0.08, 0.03],
    sasanka: [0.25, 0.75, 0.35],
  },
  DETA = { vetev: 0.9, mozek: 0.7, talir: 0.8, houba: 1.2, klobouk: 0.3, vejir: 0.4, sasanka: 0.15 };
const smooth01 = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
let DNU = cis('dni', 60);
const KOR = [
  { jm: 'koral', p: [0, 0, 0], u: [0, 1, 0], k: 1, f: 0, b: 0.2, r: 11, den: -6, hl: true },
  ...DATA.mista.map((m, i) => ({
    jm: m[0],
    p: m.slice(1, 4),
    u: m.slice(4, 7),
    k: m[7],
    f: m[8],
    b: m[9],
    r: m[10],
    den: Math.round(i < 39 ? 1 + i * 1.12 : 44 + (i - 38) * 6),
  })),
];
KOR.forEach((c, i) => {
  c.i = i;
  c.b0 = c.b;
  c.d0 = c.den;
});
// po dvoustém dni se korály pomalu střídají: každých devět dní se jeden ulomí a na jeho místě začne růst nový, v jiné barvě
const OBM = 9,
  obmena = (c) => {
    c.den = c.d0;
    c.b = c.b0;
    if (DNU < 200 || c.hl || c.jm == 'sasanka' || c.novy) return;
    const n = KOR.filter((q) => !q.novy).length - 2,
      k = Math.floor((DNU - 200) / OBM) - ((c.i * 29) % n);
    if (k < 0) return;
    const m = Math.floor(k / n);
    c.den = 200 + (((c.i * 29) % n) + m * n) * OBM;
    c.b = (c.b0 + 0.37 * (m + 1)) % 1;
  };
// Kolik dní růstu korálům ubral slabý útes (EKO.ub). Mladý korál zaostane v růstu, dlouho slabý útes se i trochu zmenší;
// zdravý útes ztrátu zase dožene.
// Jak je skála zarostlá: na začátku holý světlý vápenec, během měsíců ji potáhnou růžové řasy a po půl roce pestré
// povlaky hub a korálů. Slabý útes zarůstá pomaleji. 0.42 je šedesátidenní zdravý útes.
const vekSkaly = () => (1 - Math.exp(-Math.max(0, DNU) / 110)) * (0.55 + 0.45 * smooth01((EKV.k - 0.35) / 0.4));
let KORUB = 0,
  rustDen = -1; // pro který věk útesu platí spočítané velikosti
const KORUB_MAX = 40;
function rust() {
  rustDen = DNU;
  for (const c of KOR) {
    obmena(c);
    if (c.barB !== c.b && BARVY[c.jm]) {
      c.barB = c.b;
      c.bar = barvaKoralu(c.jm, c.b);
    }
    const stari = DNU - c.den,
      v = stari < 0 ? stari : Math.max(stari * 0.3, stari - KORUB);
    c.v = v < 0 ? 0 : c.hl ? 0.7 + 0.3 * smooth01(DNU / 24) : 0.34 + 0.66 * (1 - Math.exp(-v / 7));
    if (c.v) c.v *= (1 + 0.26 * (1 - Math.exp(-Math.max(0, v - 25) / 130))) * (1 - 0.14 * (KORUB / KORUB_MAX) ** 2);
    const k = c.k * c.v,
      y = c.u,
      q = Math.abs(y[1]) < 0.95 ? norm(cross([0, 1, 0], y)) : [1, 0, 0],
      z = cross(q, y);
    let C = Math.cos(c.f),
      S_ = Math.sin(c.f);
    if (c.jm == 'vejir') {
      const a = (c.b - 0.5) * 0.9;
      C = Math.cos(a);
      S_ = Math.sin(a);
      const g = [0, 0, 1],
        e = norm(cross(y, g)),
        h = cross(e, y);
      const X = [0, 1, 2].map((i) => e[i] * C + h[i] * S_),
        Z = cross(X, y);
      c.M = new Float32Array([
        ...X.map((v) => v * k),
        0,
        ...y.map((v) => v * k),
        0,
        ...Z.map((v) => v * k),
        0,
        ...c.p.map((v, i) => v - y[i] * 0.7 * k),
        1,
      ]);
      continue;
    }
    const X = [0, 1, 2].map((i) => q[i] * C + z[i] * S_),
      Z = cross(X, y),
      d = c.hl ? 0 : c.jm == 'koral' ? -1.9 : 0.6;
    c.M = c.hl
      ? new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, -2.2 * (1 - k), 0, 1])
      : new Float32Array([
          ...X.map((v) => v * k),
          0,
          ...y.map((v) => v * k),
          0,
          ...Z.map((v) => v * k),
          0,
          ...c.p.map((v, i) => v - y[i] * d * k),
          1,
        ]);
  }
}
rust();
const BK = [
  [1, 1, 1],
  [0.72, 1.15, 0.75],
  [1.15, 0.78, 1.05],
  [1.1, 0.95, 0.7],
  // druhá řada: modrý, tyrkysový, fialový a oranžový
  [0.6, 0.86, 1.4],
  [0.55, 1.2, 1.12],
  [1.0, 0.68, 1.42],
  [1.34, 0.76, 0.5],
];
// skenovaný korál má barvu v obrázku, kolonie se liší jen odstínem, kterým se násobí
const odstinSkenu = (c) => (c.hl ? BK[0] : BK[Math.floor(c.b * 4) + ((c.b * 4) % 1 >= 0.5 ? 4 : 0)]);
const POLY = { mozek: [1.25, 0.44], talir: [1.35, 0.34], vetev: [1.75, 0.24], vejir: [2.0, 0.22] };
const CELE = { k: null, u: null, nc: false };
const bled = (c) => {
    const i = Math.max(0, Math.min(11, Math.floor((56 - c.p[1]) / 19))),
      x = (0.8 - EKV.k + (c.b - 0.5) * 0.16 + Math.max(0, EKV.r[i] - 0.5) * 0.25) / 0.36,
      tb = EKV.bel ? Math.min(1.55, EKV.bel * (1.42 + (c.b - 0.5) * 0.28)) : 0;
    return Math.max(0, Math.min(1, x), tb, 1.5 * (EKV.sn[c.i] || 0), 0.9 * (EKV.st[c.i] || 0), 0.8 * olamani(EKV, c.i));
  },
  hliC = (c) => EKV.hl * (1 - (EKV.oc[c.i] || 0)); // každý korál bledne trochu jinak brzy; sežraný hvězdicí nebo zastíněný odpadem i sám za sebe
let CAST = CELE; // kolikátá část korálů a skály se právě kreslí
function koraly(s, jz = EKV.jz) {
  let b = '',
    ci = 0;
  for (const c of KOR) {
    ci++;
    if (c.jm == 'sasanka') continue;
    if (CAST.k && ci % CAST.k[1] != CAST.k[0]) continue;
    if (
      !c.v ||
      !videt(
        c.p[1] - c.r * 1.9 - 4,
        c.p[1] + c.r * 1.9 + 4,
        c.p[2],
        c.r * 1.9,
        c.p[0] - c.r * 1.9 - 3,
        c.p[0] + c.r * 1.9 + 3,
      )
    )
      continue;
    if (c.jm == 'koral') {
      if (b != 'k') {
        jed(pKoral);
        un({ ...s, uMer: KORAL.mer, uPN: T_PN, uPA: T_PA });
        b = 'k';
      }
      un({
        uM: c.M,
        uSh: 0,
        uHli: hliC(c),
        uBle: bled(c),
        uC1: odstinSkenu(c),
        uPat: c.hl ? 0 : 1,
        ...lomy(c, jz),
      });
      kresli(KORAL);
      slupky(c, KORAL, s, 1.25, 0.26);
    } else {
      if (b != 't') {
        jed(pTvor);
        un({ ...s, uDet: T_DET });
        b = 't';
      }
      const a = c.bar,
        t = TV[c.jm];
      un({
        uM: c.M,
        uHli: hliC(c),
        uBle: bled(c),
        uMer: t.mer,
        uC1: a[0],
        uC2: a[1],
        uC3: a[2],
        uFlu: FLUO[c.jm].map((v) => v * 0.26),
        uDe: DETA[c.jm],
        uPru: c.jm == 'klobouk' ? 0.45 : 0,
        uSh: 0,
        uMas: c.jm == 'klobouk' ? 2.6 : c.jm == 'vejir' ? 0.75 : 0,
        ...lomy(c, jz),
      });
      kresli(t);
      const h = POLY[c.jm];
      if (h) slupky(c, t, s, h[0], h[1]);
    }
  }
}
// noc vysouvá polypy, každý korál o kousek dřív nebo později; při tažení se vynechají
function slupky(c, t, s, hu, vy) {
  const o = smooth01(((s.noc || 0) - c.b * 0.35) / 0.5);
  if (!s.uDt || o < 0.12) return;
  gl.disable(gl.CULL_FACE);
  for (let i = 1; i <= 4; i++) {
    un({ uSh: (vy * o * i) / 4, uPo: i / 4, uHu: hu * c.k * c.v, uPv: 0.25 + 0.75 * o });
    kresli(t);
  }
  un({ uSh: 0 });
}
