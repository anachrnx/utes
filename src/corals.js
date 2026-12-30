// ---------- corals: the main scan and places that get overgrown in time
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const COLORS = {
  branch: [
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
  brain: [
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
  plate: [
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
  sponge: [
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
  mushroom: [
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
  fan: [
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
  anemone: [
    [
      [0.3, 0.2, 0.1],
      [0.46, 0.32, 0.17],
      [0.62, 0.3, 0.52],
    ],
  ],
};
// The second row of colours: half of the colonies of every species have a richer shade (blue and turquoise branching coral, bright green
// brain coral…). Which row it is follows from the rest of the number c.b, so a coral keeps its colour for its whole life and changes it only when it is replaced.
const BLEACHED_COLORS = {
  branch: [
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
  brain: [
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
  plate: [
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
  sponge: [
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
  mushroom: [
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
  fan: [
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
// colour of one colony: the row by the rest of the number b and a slightly different brightness, so that two next to each other are not the same
const coralColor = (kind, b) => {
  const A = COLORS[kind],
    x = b * A.length,
    i = Math.min(A.length - 1, Math.floor(x)),
    z = x - i,
    q = BLEACHED_COLORS[kind] && z >= 0.5 ? BLEACHED_COLORS[kind][i] : A[i],
    j = 0.88 + 0.24 * ((z * 7.3) % 1);
  return [q[0].map((v) => v * j), q[1].map((v) => v * j), q[2]];
};
const FLUO = {
    branch: [0.12, 0.75, 0.3],
    brain: [0.1, 1.1, 0.32],
    plate: [1.0, 0.28, 0.1],
    sponge: [0.25, 0.1, 0.02],
    mushroom: [0.2, 0.6, 0.25],
    fan: [0.55, 0.08, 0.03],
    anemone: [0.25, 0.75, 0.35],
  },
  DETAIL_AMOUNT = { branch: 0.9, brain: 0.7, plate: 0.8, sponge: 1.2, mushroom: 0.3, fan: 0.4, anemone: 0.15 };
const smooth01 = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
let DAYS = numParam('days', 60);
const CORALS = [
  { kind: 'coral', p: [0, 0, 0], u: [0, 1, 0], k: 1, f: 0, b: 0.2, r: 11, day: -6, hl: true },
  ...DATA.places.map((m, i) => ({
    kind: m[0],
    p: m.slice(1, 4),
    u: m.slice(4, 7),
    k: m[7],
    f: m[8],
    b: m[9],
    r: m[10],
    day: Math.round(i < 39 ? 1 + i * 1.12 : 44 + (i - 38) * 6),
  })),
];
CORALS.forEach((c, i) => {
  c.i = i;
  c.b0 = c.b;
  c.d0 = c.day;
});
// after day two hundred the corals slowly take turns: every nine days one breaks off and a new one in another colour starts growing in its place
const TURNOVER = 9,
  turnover = (c) => {
    c.day = c.d0;
    c.b = c.b0;
    if (DAYS < 200 || c.hl || c.kind == 'anemone' || c.isNew) return;
    const n = CORALS.filter((q) => !q.isNew).length - 2,
      k = Math.floor((DAYS - 200) / TURNOVER) - ((c.i * 29) % n);
    if (k < 0) return;
    const m = Math.floor(k / n);
    c.day = 200 + (((c.i * 29) % n) + m * n) * TURNOVER;
    c.b = (c.b0 + 0.37 * (m + 1)) % 1;
  };
// How many days of growth a weak reef took from the corals (ECO.loss). A young coral falls behind in growth, a reef that is weak for long also shrinks a little;
// a healthy reef catches up again.
// How overgrown the rock is: bare light limestone at the start, over months pink algae cover it and after half a year colourful
// coats of sponges and corals. A weak reef gets overgrown more slowly. 0.42 is a healthy reef sixty days old.
const rockAge = () => (1 - Math.exp(-Math.max(0, DAYS) / 110)) * (0.55 + 0.45 * smooth01((ECO_VIEW.k - 0.35) / 0.4));
let CORAL_LOSS = 0,
  growthDay = -1; // for which age of the reef the computed sizes are valid
const CORAL_LOSS_MAX = 40;
function growth() {
  growthDay = DAYS;
  for (const c of CORALS) {
    turnover(c);
    if (c.colorB !== c.b && COLORS[c.kind]) {
      c.colorB = c.b;
      c.bar = coralColor(c.kind, c.b);
    }
    const age = DAYS - c.day,
      v = age < 0 ? age : Math.max(age * 0.3, age - CORAL_LOSS);
    c.v = v < 0 ? 0 : c.hl ? 0.7 + 0.3 * smooth01(DAYS / 24) : 0.34 + 0.66 * (1 - Math.exp(-v / 7));
    if (c.v)
      c.v *= (1 + 0.26 * (1 - Math.exp(-Math.max(0, v - 25) / 130))) * (1 - 0.14 * (CORAL_LOSS / CORAL_LOSS_MAX) ** 2);
    const k = c.k * c.v,
      y = c.u,
      q = Math.abs(y[1]) < 0.95 ? norm(cross([0, 1, 0], y)) : [1, 0, 0],
      z = cross(q, y);
    let C = Math.cos(c.f),
      S_ = Math.sin(c.f);
    if (c.kind == 'fan') {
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
      d = c.hl ? 0 : c.kind == 'coral' ? -1.9 : 0.6;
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
growth();
const BK = [
  [1, 1, 1],
  [0.72, 1.15, 0.75],
  [1.15, 0.78, 1.05],
  [1.1, 0.95, 0.7],
  // second row: blue, turquoise, purple and orange
  [0.6, 0.86, 1.4],
  [0.55, 1.2, 1.12],
  [1.0, 0.68, 1.42],
  [1.34, 0.76, 0.5],
];
// a scanned coral has its colour in the image, colonies differ only by the shade that multiplies it
const scanShade = (c) => (c.hl ? BK[0] : BK[Math.floor(c.b * 4) + ((c.b * 4) % 1 >= 0.5 ? 4 : 0)]);
const POLY = { brain: [1.25, 0.44], plate: [1.35, 0.34], branch: [1.75, 0.24], fan: [2.0, 0.22] };
const WHOLE = { k: null, u: null, nc: false };
const bled = (c) => {
    const i = Math.max(0, Math.min(11, Math.floor((56 - c.p[1]) / 19))),
      x = (0.8 - ECO_VIEW.k + (c.b - 0.5) * 0.16 + Math.max(0, ECO_VIEW.r[i] - 0.5) * 0.25) / 0.36,
      tb = ECO_VIEW.bleach ? Math.min(1.55, ECO_VIEW.bleach * (1.42 + (c.b - 0.5) * 0.28)) : 0;
    return Math.max(
      0,
      Math.min(1, x),
      tb,
      1.5 * (ECO_VIEW.sn[c.i] || 0),
      0.9 * (ECO_VIEW.st[c.i] || 0),
      0.8 * breaking(ECO_VIEW, c.i),
    );
  },
  coralSilt = (c) => ECO_VIEW.hl * (1 - (ECO_VIEW.oc[c.i] || 0)); // every coral bleaches at a slightly different moment; one eaten by a starfish or shaded by rubbish on its own as well
let CAST = WHOLE; // which part of the corals and rock is being drawn
function corals(s, scar = ECO_VIEW.scar) {
  let b = '',
    ci = 0;
  for (const c of CORALS) {
    ci++;
    if (c.kind == 'anemone') continue;
    if (CAST.k && ci % CAST.k[1] != CAST.k[0]) continue;
    if (
      !c.v ||
      !seesAt(
        c.p[1] - c.r * 1.9 - 4,
        c.p[1] + c.r * 1.9 + 4,
        c.p[2],
        c.r * 1.9,
        c.p[0] - c.r * 1.9 - 3,
        c.p[0] + c.r * 1.9 + 3,
      )
    )
      continue;
    if (c.kind == 'coral') {
      if (b != 'k') {
        identityOf(pCoral);
        un({ ...s, uScale: CORAL.scale, uPN: T_ROCK_NORMAL, uPA: T_ROCK_ALGAE });
        b = 'k';
      }
      un({
        uM: c.M,
        uSh: 0,
        uHli: coralSilt(c),
        uBle: bled(c),
        uC1: scanShade(c),
        uPat: c.hl ? 0 : 1,
        ...breaks(c, scar),
      });
      draw(CORAL);
      shells(c, CORAL, s, 1.25, 0.26);
    } else {
      if (b != 't') {
        identityOf(pCreature);
        un({ ...s, uDet: T_DET });
        b = 't';
      }
      const a = c.bar,
        t = TV[c.kind];
      un({
        uM: c.M,
        uHli: coralSilt(c),
        uBle: bled(c),
        uScale: t.scale,
        uC1: a[0],
        uC2: a[1],
        uC3: a[2],
        uFluo: FLUO[c.kind].map((v) => v * 0.26),
        uDe: DETAIL_AMOUNT[c.kind],
        uTrans: c.kind == 'mushroom' ? 0.45 : 0,
        uSh: 0,
        uMas: c.kind == 'mushroom' ? 2.6 : c.kind == 'fan' ? 0.75 : 0,
        ...breaks(c, scar),
      });
      draw(t);
      const h = POLY[c.kind];
      if (h) shells(c, t, s, h[0], h[1]);
    }
  }
}
// night brings out the polyps, every coral a little earlier or later; they are left out while dragging
function shells(c, t, s, hu, vy) {
  const o = smooth01(((s.night || 0) - c.b * 0.35) / 0.5);
  if (!s.uDt || o < 0.12) return;
  gl.disable(gl.CULL_FACE);
  for (let i = 1; i <= 4; i++) {
    un({ uSh: (vy * o * i) / 4, uPo: i / 4, uHu: hu * c.k * c.v, uPv: 0.25 + 0.75 * o });
    draw(t);
  }
  un({ uSh: 0 });
}
