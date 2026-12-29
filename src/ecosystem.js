// ---------- ekosystém: světlo, počasí, živiny, plankton, řasy, korály, sasanka a ryby se drží navzájem
// Všechno se blíží k rovnováze a má dno, takže útes může zeslábnout, ale nic v něm neumře a vždy se vrátí.
// početnost druhů, 1 = běžný stav: c chromis, a anthias, h hlubinné hejno, b býložravci; kanic, perutýn, muréna, kranas
const POP0 = { c: 1, a: 1, h: 1, b: 1, kan: 1, per: 1, mur: 1, kra: 1 };
// kdo koho loví a od kterého dne na útesu žije
const POTRAVA = {
  kan: { od: 20, c: 0.25, a: 1, h: 0, b: 0.15 },
  per: { od: 16, c: 0.5, a: 0.6, h: 0.35, b: 0.1 },
  mur: { od: 26, c: 0.4, a: 0.4, h: 0.35, b: 0.5 },
  kra: { od: 34, c: 1, a: 0.3, h: 0.2, b: 0.6 },
};
const KORIST = ['c', 'a', 'h', 'b'],
  LOV_S = Object.fromEntries(KORIST.map((k) => [k, Object.values(POTRAVA).reduce((s, d) => s + d[k], 0)])),
  ZIVE = 240; // u otevřeného útesu běží rození a stárnutí ryb rychleji: minuta za čtyři hodiny
const EKO0 = () => ({
  z: 0.48,
  p: 0.4,
  r: Array(12).fill(0.32),
  k: 0.9,
  s: 0.73,
  a: 0.96,
  h: 1,
  kal: 0,
  sp: [],
  zp: 0,
  pe: 1,
  kh: 0,
  hl: 0,
  oc: [],
  sn: [],
  st: [],
  n: { ...POP0 },
  jz: [],
});
// jz jizvy po ulomení: [korál, střed lomu 3×, směr 3×, poloměr, výška, čerstvost 1–0] v souřadnicích korálu
// zp zpustlost, pe jak nedávno se někdo staral, kh hlína ve vodě, hl hlína na útesu; u každého korálu oc očištěno, sn sežráno hvězdicí, st zastíněno odpadem
const EKOP = ['oc', 'sn', 'st'],
  rocni = () => Math.cos(((TED().getMonth() + TED().getDate() / 30 - 7.5) / 12) * 2 * Math.PI); // 1 vrchol léta, -1 zima
let EKO = EKO0(),
  ekoRych = 1;
const e01 = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  eS = (a, b, x) => {
    x = e01((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  ekoRas = (e) => e.r.reduce((a, b) => a + b, 0) / e.r.length;
// Kořist roste k únosnosti prostředí a trochu jí vždy přiteče jako larvy z volné vody. Dravci berou hlavně hojné druhy: vzácná kořist
// se skryje mezi korály, takže nevymře. Dravců přibývá, když mají co jíst, a drží se navzájem na uzdě. Bez dravců by se hejna přemnožila o třetinu.
function popKrok(e, d, den, zive) {
  const n = e.n,
    R = ekoRas(e),
    ko = e01(e.k / 0.9, 0.2),
    up = (x) => (1.36 * x * x) / (0.36 + x * x),
    zp = 1 - 0.6 * e.zp,
    pl = e01(0.55 + (0.45 * e.p) / 0.4, 0.5, 1.2),
    unos = {
      c: 1.35 * pl * (0.4 + 0.6 * ko) * zp,
      a: 1.35 * pl * (0.4 + 0.6 * ko) * zp,
      h: 1.35 * pl * zp,
      b: 1.35 * e01(0.6 + (0.4 * R) / 0.3, 0.6, 1.2) * (0.6 + 0.4 * ko) * zp,
    },
    je = Object.entries(POTRAVA).filter(([, x]) => den >= x.od),
    s = {};
  for (const k of KORIST) {
    const P = je.reduce((a, [j, x]) => a + x[k] * n[j], 0) / LOV_S[k],
      m = zive && k != 'h' ? 0.35 : 1, // na otevřeném útesu je většina lovů skutečně vidět a odečítá se po jedné rybě
      vz = 1 - n[k] / unos[k];
    s[k] = 0.12 * n[k] * vz + 0.01 * Math.max(0, vz) - 0.0337 * P * up(n[k]) * (1.5 - 0.5 * ko) * m;
  }
  for (const [j, x] of Object.entries(POTRAVA)) {
    const w = KORIST.reduce((a, k) => a + x[k], 0),
      f = (KORIST.reduce((a, k) => a + x[k] * up(n[k]), 0) / w) * (0.5 + 0.5 * ko) * (1 - 0.7 * e.zp);
    s[j] = 0.05 * n[j] * (f - n[j]) + 0.004 * (1 - n[j]) * (1 - e.zp);
  }
  for (const k in s) n[k] = e01(n[k] + d * s[k], 0.08, 1.6);
}
// z živiny, p plankton, r řasy po devatenácti centimetrech výšky, k korály, s sytost ryb, a sasanka, h kolik ryb se tu drží, kal zákal. Čas ve dnech, v={sv světlo, bour bouřka, klaun}
function ekoKrok(e, v, dny) {
  for (let t = dny; t > 1e-9;) {
    const d = Math.min(t, 0.05);
    t -= d;
    const R = ekoRas(e),
      k = (c, x, r) => c + (x - c) * (1 - Math.exp(-r * d));
    {
      const de = v.des || 0;
      e.kh = k(e.kh, de, de > e.kh ? 3 : 1.4);
      e.hl = e01(e.hl + d * (0.9 * e.kh * (1 - e.hl) - 0.1 * e.hl));
      if (e.hl < 0.03 && !e.kh) e.oc = [];
      else for (const i in e.oc) e.oc[i] = e01(e.oc[i] - d * 1.2 * e.kh);
      for (const i in e.sn) e.sn[i] = e01(e.sn[i] - d * 0.07 * e.k);
      for (const i in e.st) e.st[i] = e01(e.st[i] + d * (i == v.stin ? 0.09 : -0.25));
    }
    // živý polyp ránu přeroste za pár týdnů, slabý korál pomaleji; když jsou všude řasy, usadí se v ní ony a hojení stojí
    for (const q of e.jz) q[9] -= d * 0.05 * e.k * (1 - 0.95 * eS(0.42, 0.75, R));
    e.jz = e.jz.filter((q) => q[9] > 0.02);
    e.pe = k(e.pe, 0, 0.3);
    e.zp = e01(e.zp + d * (e.pe < 0.06 ? 1 / 30 : e.pe > 0.2 ? -1 / 6 : 0));
    popKrok(e, v.zive ? d * ZIVE : d, v.den ?? Math.max(DNU, ST.dny), v.zive);
    const RO = v.rok || 0,
      zp = e.zp;
    e.kal = k(e.kal, v.bour, v.bour > e.kal ? 2.5 : 1.1);
    e.z = e01(e.z + d * (0.07 + 0.03 * e.s + 0.24 * v.bour - e.z * (0.12 + 0.25 * R)));
    e.p = k(
      e.p,
      e01(
        (0.08 + 0.95 * e.z * (0.4 + 0.6 * v.sv) + 0.22 * v.bour - 0.04 * e.h * (e.n.c + e.n.a)) * (1 + 0.15 * RO) +
          0.35 * zp,
      ),
      0.6,
    );
    for (let i = 0; i < e.r.length; i++) {
      const g =
        0.5 *
        (1 - 0.035 * i) *
        (0.5 + 0.5 * v.sv) *
        (0.35 + 1.1 * e.z) *
        (1 - 0.4 * e.kal) *
        (1 + 0.18 * RO) *
        (1 + 1.2 * zp);
      e.r[i] = e01(e.r[i] + d * (g * e.r[i] * (1 - e.r[i]) - e.r[i] * 0.215 * e.h * (0.55 + 0.45 * e.n.b)), 0.06, 0.97);
    }
    const kt =
      0.25 * (1 - 0.5 * zp) +
      0.75 *
        (0.3 + 0.7 * v.sv) *
        (1 - 0.85 * eS(0.45, 0.82, R)) *
        (1 - 0.45 * e.kal) *
        (0.62 + 0.38 * e.h) *
        (1 - 0.6 * zp) *
        (1 - 0.4 * e.hl * (1 - e.oc.reduce((a, b) => a + (b || 0), 0) / 50)) *
        (1 - 0.22 * eS(0.6, 0.95, e.p)) *
        (1 - 0.018 * e.jz.reduce((a, q) => a + q[9], 0));
    e.k = k(e.k, kt, kt > e.k ? 0.24 : 0.13);
    e.s = k(e.s, 0.1 + 0.18 * R + 0.08 * e.p, 0.22);
    const ht = (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, zp));
    e.h = k(e.h, ht, ht > e.h ? 0.55 : 0.2);
    const at = 0.3 + 0.7 * (v.klaun ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k);
    e.a = k(e.a, at, 0.35);
    for (const q of e.sp) q[3] -= d * 2.2;
    e.sp = e.sp.filter((q) => q[3] > 0.8);
  }
  return e;
}
// kolik z korálu i chybí: olámaný je bledší a hůř roste
const olamani = (e, i) => Math.min(1, 0.4 * e.jz.reduce((a, q) => a + (q[0] == i ? q[9] : 0), 0));
const ekoPece = (x) => {
    EKO.pe = e01(EKO.pe + x);
  },
  ekoSnez = () => {
    EKO.s = e01(EKO.s + 0.055 * (1 - EKO.s));
  },
  ekoZbytek = () => {
    EKO.z = e01(EKO.z + 0.014);
  };
// co je právě vidět na útesu: mění se jen po krocích, aby se hotový obraz překreslil a prolnul najednou
const ekoVid = () => ({
  r: new Float32Array(EKO.r),
  k: EKO.k,
  sp: new Float32Array(32).map((_, i) => (EKO.sp[i >> 2] || [0, 0, 0, 0])[i & 3]),
  n: EKO.sp.length,
  hl: EKO.hl,
  oc: [...EKO.oc],
  sn: [...EKO.sn],
  st: [...EKO.st],
  jz: EKO.jz.map((q) => [...q]),
});
let EKV = ekoVid(),
  ekoT = 0,
  ekoUl = 0;
const ekoNum = () => EKO.h,
  ekoVstup = () => {
    const b = Math.max(BOUR, POC.dest / 6);
    return {
      sv: 0.92 - 0.62 * Math.pow(POC.mraky, 1.4),
      bour: e01(BOUR),
      klaun: DNU >= 6,
      zive: ekoRych == 1,
      des: e01((POC.dest - 1.2) / 2.5),
      rok: rocni(),
      stin: NEPO && NEPO.st == 'lezi' && NEPO.typ != 'hvezda' ? NEPO.c : -1,
    };
  };
// spasené místo na skále: bodlok tu ukousl řasy
function ekoPase(F) {
  const q = [0, 1, 2].map((i) => F.p[i] + F.f[i] * F.dl),
    i = e01(Math.floor((56 - q[1]) / 19), 0, 11);
  zvukJev('pase', q);
  EKO.r[i] = e01(EKO.r[i] - 0.006, 0.06, 0.97);
  EKO.s = e01(EKO.s + 0.012 * (1 - EKO.s));
  const b = EKO.sp.find((s) => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) < 4);
  if (b) b[3] = Math.min(7, b[3] + 0.9);
  else {
    EKO.sp.push([...q, 3.6 + rn() * 1.4]);
    if (EKO.sp.length > 8) EKO.sp.shift();
  }
}
const ekoHost = (k) => {
  if (k == 'zelva') for (let i = 0; i < 5; i++) EKO.r[i] = e01(EKO.r[i] - 0.1 * EKO.r[i], 0.06, 0.97);
  else EKO.p = e01(EKO.p * 0.82);
};
function ekoNacti() {
  if (NAHLED) {
    if (H.has('pust')) {
      ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: true }, +H.get('pust'));
      EKV = ekoVid();
    }
    return;
  }
  const o = ST.eko;
  if (
    o &&
    Array.isArray(o.r) &&
    o.r.length == 12 &&
    ['z', 'p', 'k', 's', 'a', 'h', 'kal'].every((q) => isFinite(o[q]))
  ) {
    EKO = {
      ...EKO0(),
      ...o,
      ...Object.fromEntries(EKOP.map((q) => [q, Array.isArray(o[q]) ? Array.from(o[q], (x) => e01(+x || 0)) : []])),
      ...Object.fromEntries(['zp', 'kh', 'hl'].map((q) => [q, e01(+o[q] || 0)])),
      pe: o.pe === undefined ? 1 : e01(+o.pe || 0),
      r: o.r.map((x) => e01(+x || 0, 0.06, 0.97)),
      n: Object.fromEntries(Object.keys(POP0).map((q) => [q, o.n && isFinite(o.n[q]) ? e01(+o.n[q], 0.08, 1.6) : 1])), // starší uložené útesy početnost druhů neznají
      sp: (Array.isArray(o.sp) ? o.sp : []).filter((q) => q.length == 4 && q.every(isFinite)).slice(0, 8),
    };
    EKO.jz = (Array.isArray(o.jz) ? o.jz : [])
      .filter((q) => Array.isArray(q) && q.length == 10 && q.every(isFinite) && KOR[q[0]] && q[9] <= 1)
      .slice(0, 8);
    const d = e01((TED() - (ST.ekoT || 0)) / 864e5, 0, 120);
    if (ST.ekoT) ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: ST.dny >= 6, rok: rocni() }, d);
  }
  EKV = ekoVid();
}
const ekoUloz = () => {
  if (NAHLED || (typeof osaProhlizi == 'function' && osaProhlizi())) return;
  const z = (x) => +x.toFixed(4);
  ST.eko = {
    ...EKO,
    r: EKO.r.map(z),
    ...Object.fromEntries(EKOP.map((q) => [q, Array.from(EKO[q], (x) => z(x || 0))])),
    n: Object.fromEntries(Object.entries(EKO.n).map(([k, v]) => [k, z(v)])),
    sp: EKO.sp.map((q) => q.map(z)),
    jz: EKO.jz.map((q) => q.map(z)),
  };
  ST.ekoT = +TED();
  ulozST();
};
addEventListener('pagehide', ekoUloz);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ekoUloz();
});
function ekoTik(dt) {
  if (typeof osaProhlizi == 'function' && osaProhlizi()) return;
  ekoKrok(EKO, ekoVstup(), (dt / 86400) * ekoRych);
  ekoUl += dt;
  if (ekoUl > 60) {
    ekoUl = 0;
    ekoUloz();
  }
  ekoT -= dt;
  if (ekoT > 0 || prace || pohyb || PROL) return;
  ekoT = 2;
  const n = ekoVid();
  let m = Math.abs(n.k - EKV.k);
  for (let i = 0; i < 12; i++) m = Math.max(m, Math.abs(n.r[i] - EKV.r[i]));
  for (let i = 0; i < 32; i++) m = Math.max(m, Math.abs(n.sp[i] - EKV.sp[i]) * ((i & 3) == 3 ? 0.05 : 0.012));
  for (let i = 0; i < KOR.length; i++)
    m = Math.max(
      m,
      Math.abs((n.sn[i] || 0) - (EKV.sn[i] || 0)) * 0.5,
      Math.abs((n.st[i] || 0) - (EKV.st[i] || 0)) * 0.4,
    );
  m = Math.max(m, Math.abs(n.hl - EKV.hl) * 0.6, Math.abs(n.jz.length - EKV.jz.length));
  n.jz.forEach((q, i) => (m = Math.max(m, Math.abs(q[9] - (EKV.jz[i] || q)[9]) * 0.35)));
  if (m > 0.03) {
    EKV = n;
    ekoT = ekoRych > 1 ? 1.2 : 8;
    zadej(Ld, ekoRych > 1 ? 1 : 3);
  }
  if ((m > 0.03 || ekoRych > 1) && !H.has('stav')) noveSvetlo(ekoRych > 1 ? 1.2 : 9);
}
