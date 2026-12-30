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
  bel: 0,
  ub: 0,
  zas: [],
  zasLog: [],
});
// Historie používá dny útesu, ne čas procesoru. V novější části ukládá čtyři vzorky za den,
// ve starší části jeden za den; oba kruhy mají pevné meze: 900 vzorků po nejvýš 130 znacích a 160 událostí
// po nejvýš 140 znacích, dohromady pod 140 kB. Délka se proto nemusí měřit převodem celé historie na text.
const EKO_HIST_VZORKU = 900,
  EKO_HIST_UDALOSTI = 160,
  EKO_HIST_BEZNYCH = 60, // tolik z nich smí zabrat pastva, sousta a čištění
  EKO_HIST_BEZNA = 0.4,
  EKO_HIST = { t: 0, v: [], u: [] },
  ekoHodnota = (e) => [
    e.z, e.p, e.k, e.a, e.h, e.kal, e.zp,
    e.r.reduce((a, b) => a + b, 0) / e.r.length,
    ...Object.keys(POP0).map((q) => e.n[q] || 0),
  ].map((x) => +x.toFixed(3));
function ekoHistorieVzorek(force = false) {
  if (!force && EKO_HIST.t - (EKO_HIST.v.at(-1)?.[0] ?? -Infinity) < 0.25 - 1e-6) return;
  EKO_HIST.v.push([+EKO_HIST.t.toFixed(3), ...ekoHodnota(EKO)]);
  const hranice = EKO_HIST.t - 14;
  EKO_HIST.v = EKO_HIST.v.filter((q) => q[0] >= hranice || q[0] - Math.floor(q[0]) < 0.26);
  while (EKO_HIST.v.length > EKO_HIST_VZORKU) EKO_HIST.v.shift();
}
// Běžné věci (pastva, sousto, čištění) se u téhož zvířete za jeden den píšou jednou a mají v deníku jen svůj díl místa,
// jinak by za chvíli vytlačily lov, návštěvu želvy nebo nový korál.
function ekoUdalost(typ, kdo = '', koho = '', p = null, zajimavost = 0.5) {
  // co se stane ve filmu nebo při prohlížení jiného dne, do deníku živého útesu nepatří
  if ((typeof osaProhlizi == 'function' && osaProhlizi()) || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
  const bod = Array.isArray(p) ? p.slice(0, 3).map((x) => +(+x).toFixed(1)) : null;
  const jmeno = (x) =>
    typeof creatureRef == 'function' ? creatureRef(x) : String(x?.cardName || x?.n || x || '');
  const U = EKO_HIST.u,
    z = [+EKO_HIST.t.toFixed(3), String(typ).slice(0, 24), String(jmeno(kdo)).slice(0, 24), String(jmeno(koho)).slice(0, 24), bod, +e01(+zajimavost || 0)],
    bezna = (u) => u[5] < EKO_HIST_BEZNA;
  if (bezna(z)) {
    const den = Math.floor(z[0]);
    let kolik = 0;
    for (let i = U.length - 1; i >= 0; i--) {
      if (!bezna(U[i])) continue;
      if (Math.floor(U[i][0]) == den && U[i][1] == z[1] && U[i][2] == z[2] && U[i][3] == z[3]) {
        U.splice(i, 1);
        break;
      }
      kolik++;
    }
    if (kolik >= EKO_HIST_BEZNYCH) U.splice(U.findIndex(bezna), 1);
  }
  U.push(z);
  if (U.length > EKO_HIST_UDALOSTI) {
    const i = U.findIndex(bezna);
    U.splice(Math.max(0, i), 1);
  }
}
function ekoHistorie(od = -Infinity, doo = Infinity, tvor) {
  const j = (x) => x == null ? '' : String(x?.n || x), t = j(tvor);
  const vzorky = EKO_HIST.v.filter((q) => q[0] >= od && q[0] <= doo);
  const druh = { kanic: 'kan', perutyn: 'per', murena: 'mur', kranas: 'kra' }[t] || t,
    index = ['c', 'a', 'h', 'b', 'kan', 'per', 'mur', 'kra'].indexOf(druh);
  return {
    udalosti: EKO_HIST.u.filter((q) => q[0] >= od && q[0] <= doo && (!t || q[2] == t || q[3] == t || q[2] == druh || q[3] == druh)),
    vzorky,
    druh: index < 0 ? null : { jmeno: t, vzorky: vzorky.map((q) => [q[0], q[9 + index]]) },
  };
}
// Příspěvky jsou členy skutečných rovnic v ekoKrok/popKrok; znaménko ukazuje směr změny.
// Vstupy zásahů (#60) se počítají stejným způsobem jako v ekoKrok, takže cíl i trend odpovídají simulaci.
function ekoPriciny(e, v = {}) {
  const zaklad = v && v._zaklad ? v._zaklad : v || {};
  let w = { sv: 0.8, bour: 0, klaun: true, rok: 0, den: typeof DNU != 'undefined' ? DNU : 60, zive: false, ...zaklad };
  if (typeof zasahDoVstupu == 'function' && e && Array.isArray(e.zas) && e.zas.length) w = zasahDoVstupu(w, e);
  const te = e01(w.teplo || 0), lb = e01(w.lovByl || 0), sp = e01(w.splach || 0),
    hv = e01(w.hvezda || 0), si = e01(w.sit || 0), la = e01(w.lahev || 0),
    R = ekoRas(e), zp = e.zp, RO = w.rok || 0,
    kalC = sp > 0 ? e01(Math.max(w.bour || 0, 0.62 * sp)) : e01(w.bour || 0),
    pcil = e01((0.08 + 0.95 * e.z * (0.4 + 0.6 * w.sv) + 0.22 * w.bour + 0.28 * sp - 0.04 * e.h * (e.n.c + e.n.a)) * (1 + 0.15 * RO) + 0.35 * zp),
    koralZaklad = 0.25 * (1 - 0.5 * zp),
    koralFaktory = {
      svetlo: 0.3 + 0.7 * w.sv,
      rasy: 1 - 0.85 * eS(0.45, 0.82, R),
      zakal: 1 - 0.45 * e.kal,
      ryby: 0.62 + 0.38 * e.h,
      zpustlost: 1 - 0.6 * zp,
      hlina: 1 - 0.4 * e.hl * (1 - e.oc.reduce((a, b) => a + (b || 0), 0) / 50),
      plankton: 1 - 0.22 * eS(0.6, 0.95, e.p),
      jizvy: 1 - 0.018 * e.jz.reduce((a, q) => a + q[9], 0),
      teplo: 1 - 0.72 * te,
      beleni: 1 - 0.25 * (e.bel || 0),
      hvezda: 1 - 0.35 * hv,
      sit: 1 - 0.26 * si,
      lahev: 1 - 0.18 * la,
    },
    koralRust = Object.values(koralFaktory).reduce((a, b) => a * b, 1),
    koralCil = koralZaklad + 0.75 * koralRust;
  const up = (x) => (1.36 * x * x) / (0.36 + x * x), ko = e01(e.k / 0.9, 0.2), pl = e01(0.55 + (0.45 * e.p) / 0.4, 0.5, 1.2),
    kapacita = {
      c: 1.35 * pl * (0.4 + 0.6 * ko) * (1 - 0.6 * zp),
      a: 1.35 * pl * (0.4 + 0.6 * ko) * (1 - 0.6 * zp),
      h: 1.35 * pl * (1 - 0.6 * zp),
      b: 1.35 * e01(0.6 + (0.4 * R) / 0.3, 0.6, 1.2) * (0.6 + 0.4 * ko) * (1 - 0.6 * zp),
    };
  const druhy = {};
  for (const q of KORIST) {
    const P = Object.entries(POTRAVA).filter(([, x]) => (w.den ?? Math.max(DNU, ST.dny)) >= x.od).reduce((a, [j, x]) => a + x[q] * e.n[j], 0) / LOV_S[q], vz = 1 - e.n[q] / kapacita[q];
    druhy[q] = {
      rust: 0.12 * e.n[q] * vz + 0.01 * Math.max(0, vz),
      lov: -0.0337 * P * up(e.n[q]) * (1.5 - 0.5 * ko) * (w.zive && q != 'h' ? 0.35 : 1),
    };
    if (si > 0) druhy[q].sit = -0.06 * si * e.n[q];
    if (w.lovDrav > 0) druhy[q].lovDrav = bezDravcu(e01(w.lovDrav), e.n[q]);
  }
  for (const [j, x] of Object.entries(POTRAVA)) {
    const ww = KORIST.reduce((a, q) => a + x[q], 0), f = (KORIST.reduce((a, q) => a + x[q] * up(e.n[q]), 0) / ww) * (0.5 + 0.5 * ko) * (1 - 0.7 * zp);
    druhy[j] = { potrava: 0.05 * e.n[j] * f, rovnovaha: -0.05 * e.n[j] * e.n[j], prirodni_prirustek: 0.004 * (1 - e.n[j]) * (1 - zp) };
    if (e01(w.lovDrav || 0) > 0) druhy[j].lovDrav = -0.55 * e01(w.lovDrav || 0) * e.n[j];
  }
  if (lb > 0) druhy.b.lovByl = -0.65 * lb * e.n.b;
  const rustRas = e.r.reduce((a, x, i) => a + 0.5 * (1 - 0.035 * i) * (0.5 + 0.5 * w.sv) * (0.35 + 1.1 * e.z) * (1 - 0.4 * e.kal) * (1 + 0.18 * RO) * (1 + 1.2 * zp) * (1 + 0.55 * te + 0.45 * sp) * x * (1 - x), 0) / e.r.length;
  const okusRas = -e.r.reduce((a, x) => a + x * 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb), 0) / e.r.length;
  const gPrum = 0.5 * 0.8075 * (0.5 + 0.5 * w.sv) * (0.35 + 1.1 * e.z) * (1 - 0.4 * e.kal) * (1 + 0.18 * RO) * (1 + 1.2 * zp) * (1 + 0.55 * te + 0.45 * sp);
  const sPrum = 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb);
  const sCil = 0.1 + 0.18 * R + 0.08 * e.p,
    hCil = (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, zp)) * (1 - 0.18 * si),
    aCil = 0.3 + 0.7 * (w.klaun ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k),
    zpRust = e.pe < 0.06 ? 1 / 30 : e.pe > 0.2 ? -1 / 6 : 0,
    doplnovani = 0.07 + 0.03 * e.s + 0.24 * w.bour + 0.52 * sp + 0.06 * la,
    odtok = 0.12 + 0.25 * R,
    kh = e.kh || 0,
    des = e01(w.des || 0);
  return {
    ziviny: {
      doplnovani,
      spotreba: -e.z * odtok,
      odtok,
      cil: e01(doplnovani / Math.max(1e-6, odtok)),
      zmena: doplnovani - e.z * odtok,
    },
    plankton: { ziviny: 0.95 * e.z * (0.4 + 0.6 * w.sv) * (1 + 0.15 * RO), boure: 0.22 * w.bour, ryby: -0.04 * e.h * (e.n.c + e.n.a) * (1 + 0.15 * RO), zpustlost: 0.35 * zp, splach: 0.28 * sp, cil: pcil, zmena: 0.6 * (pcil - e.p) },
    rasy: { rust: rustRas, okusovani: okusRas, cil: e01(gPrum > 1e-4 ? 1 - sPrum / gPrum : 0.06, 0.06, 0.97), zmena: rustRas + okusRas },
    koraly: {
      cil: koralCil,
      zmena: (koralCil - e.k) * (koralCil > e.k ? 0.24 : 0.13),
      zaklad: koralZaklad,
      ...Object.fromEntries(Object.entries(koralFaktory).map(([q, x]) => [q, x ? 0.75 * (x - 1) * koralRust / x : 0])),
    },
    sytost: { rasove_pole: 0.18 * R, plankton: 0.08 * e.p, cil: sCil, zmena: 0.22 * (sCil - e.s) },
    ryby: { koraly: 0.35 * e.k, sytost: 0.65 * e.s, pustost: -eS(0.3, 0.9, zp), sit: -0.18 * si, cil: hCil, zmena: (hCil - e.h) * (hCil > e.h ? 0.55 : 0.2) },
    sasanka: { klaun: w.klaun ? 0.4 + 0.6 * e.h : 0.35, koraly: 0.45 + 0.55 * e.k, cil: aCil, zmena: 0.35 * (aCil - e.a) },
    zakal: { bourka: w.bour, splach: sp, cil: kalC, zmena: (kalC - e.kal) * (kalC > e.kal ? 2.5 : 1.1) },
    hlina: { kh, des, cil: kh > 0.02 ? e01((0.9 * kh) / (0.9 * kh + 0.1)) : 0, zmena: 0.9 * kh * (1 - e.hl) - 0.1 * e.hl },
    zpustlost: { pece: zpRust, cil: e.pe < 0.06 ? 1 : e.pe > 0.2 ? 0 : e.zp, zmena: zpRust },
    druhy,
  };
}
// jz jizvy po ulomení: [korál, střed lomu 3×, směr 3×, poloměr, výška, čerstvost 1–0] v souřadnicích korálu
// ub zameškané dny růstu korálů, zp zpustlost, pe jak nedávno se někdo staral, kh hlína ve vodě, hl hlína na útesu; u každého korálu oc očištěno, sn sežráno hvězdicí, st zastíněno odpadem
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
// když někdo vyloví dravce, dorostou i mláďata, která by jinak padla dřív, než je kdo uvidí: kořist přeroste obvyklý stav
const bezDravcu = (lov, n) => 0.2 * lov * n * (1 - n / 1.6);
function popKrok(e, d, den, zive, v) {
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
  if (v) {
    if (v.lovByl > 0) s.b -= 0.65 * v.lovByl * n.b;
    if (v.lovDrav > 0) {
      for (const j in POTRAVA) s[j] -= 0.55 * v.lovDrav * n[j];
      for (const k of KORIST) s[k] += bezDravcu(v.lovDrav, n[k]);
    }
    if (v.sit > 0) for (const k of KORIST) s[k] -= 0.06 * v.sit * n[k];
  }
  for (const k in s) n[k] = e01(n[k] + d * s[k], 0.08, 1.6);
}
// z živiny, p plankton, r řasy po devatenácti centimetrech výšky, k korály, s sytost ryb, a sasanka, h kolik ryb se tu drží, kal zákal. Čas ve dnech, v={sv světlo, bour bouřka, klaun}
function ekoKrok(e, v, dny) {
  for (let t = dny; t > 1e-9;) {
    const d = Math.min(t, 0.05);
    t -= d;
    const w = typeof zasahKrokVstup == 'function' ? zasahKrokVstup(e, v, d) : v,
      R = ekoRas(e),
      k = (c, x, r) => c + (x - c) * (1 - Math.exp(-r * d));
    {
      const de = w.des || 0;
      e.kh = k(e.kh, de, de > e.kh ? 3 : 1.4);
      e.hl = e01(e.hl + d * (0.9 * e.kh * (1 - e.hl) - 0.1 * e.hl));
      if (e.hl < 0.03 && !e.kh) e.oc = [];
      else for (const i in e.oc) e.oc[i] = e01(e.oc[i] - d * 1.2 * e.kh);
      for (const i in e.sn) e.sn[i] = e01(e.sn[i] - d * 0.07 * e.k);
      for (const i in e.st) e.st[i] = e01(e.st[i] + d * (i == w.stin ? 0.09 : -0.25));
    }
    // živý polyp ránu přeroste za pár týdnů, slabý korál pomaleji; když jsou všude řasy, usadí se v ní ony a hojení stojí
    for (const q of e.jz) q[9] -= d * 0.05 * e.k * (1 - 0.95 * eS(0.42, 0.75, R));
    e.jz = e.jz.filter((q) => q[9] > 0.02);
    e.pe = k(e.pe, 0, 0.3);
    e.zp = e01(e.zp + d * (e.pe < 0.06 ? 1 / 30 : e.pe > 0.2 ? -1 / 6 : 0));
    popKrok(e, w.zive ? d * ZIVE : d, w.den ?? Math.max(DNU, ST.dny), w.zive, w);
    const RO = w.rok || 0,
      zp = e.zp,
      te = e01(w.teplo || 0),
      lb = e01(w.lovByl || 0),
      sp = e01(w.splach || 0),
      hv = e01(w.hvezda || 0),
      si = e01(w.sit || 0),
      la = e01(w.lahev || 0);
    if (te > 0 || e.bel > 0) {
      e.bel = k(e.bel || 0, e01(te * 1.15), te > (e.bel || 0) ? 0.55 : 0.1 * (0.35 + 0.65 * e.k));
      if (e.bel < 0.002 && !te) e.bel = 0;
    }
    const kalC = sp > 0 ? e01(Math.max(w.bour || 0, 0.62 * sp)) : w.bour;
    e.kal = k(e.kal, kalC, kalC > e.kal ? 2.5 : 1.1);
    e.z = e01(e.z + d * (0.07 + 0.03 * e.s + 0.24 * w.bour + 0.52 * sp + 0.06 * la - e.z * (0.12 + 0.25 * R)));
    e.p = k(
      e.p,
      e01(
        (0.08 + 0.95 * e.z * (0.4 + 0.6 * w.sv) + 0.22 * w.bour + 0.28 * sp - 0.04 * e.h * (e.n.c + e.n.a)) *
          (1 + 0.15 * RO) +
          0.35 * zp,
      ),
      0.6,
    );
    for (let i = 0; i < e.r.length; i++) {
      const g =
        0.5 *
        (1 - 0.035 * i) *
        (0.5 + 0.5 * w.sv) *
        (0.35 + 1.1 * e.z) *
        (1 - 0.4 * e.kal) *
        (1 + 0.18 * RO) *
        (1 + 1.2 * zp) *
        (1 + 0.55 * te + 0.45 * sp);
      e.r[i] = e01(
        e.r[i] + d * (g * e.r[i] * (1 - e.r[i]) - e.r[i] * 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb)),
        0.06,
        0.97,
      );
    }
    const kt =
      0.25 * (1 - 0.5 * zp) +
      0.75 *
        (0.3 + 0.7 * w.sv) *
        (1 - 0.85 * eS(0.45, 0.82, R)) *
        (1 - 0.45 * e.kal) *
        (0.62 + 0.38 * e.h) *
        (1 - 0.6 * zp) *
        (1 - 0.4 * e.hl * (1 - e.oc.reduce((a, b) => a + (b || 0), 0) / 50)) *
        (1 - 0.22 * eS(0.6, 0.95, e.p)) *
        (1 - 0.018 * e.jz.reduce((a, q) => a + q[9], 0)) *
        (1 - 0.72 * te) *
        (1 - 0.25 * (e.bel || 0)) *
        (1 - 0.35 * hv) *
        (1 - 0.26 * si) *
        (1 - 0.18 * la);
    e.k = k(e.k, kt, kt > e.k ? 0.24 : 0.13);
    // slabé korály nerostou: zameškané dny se sčítají a zdravý útes je pomalu dohání
    e.ub = e01((e.ub || 0) + d * (eS(0.7, 0.42, e.k) - 0.5 * eS(0.72, 0.85, e.k)), 0, KORUB_MAX);
    e.s = k(e.s, 0.1 + 0.18 * R + 0.08 * e.p, 0.22);
    const ht = (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, zp)) * (1 - 0.18 * si);
    e.h = k(e.h, ht, ht > e.h ? 0.55 : 0.2);
    const at = 0.3 + 0.7 * (w.klaun ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k);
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
  bel: EKO.bel || 0,
  kal: EKO.kal,
  p: EKO.p,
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
  ekoUl = 0,
  ekoBourek = false;
const ekoNum = () => EKO.h,
  ekoVstup = () => {
    const b = Math.max(BOUR, POC.dest / 6),
      v = {
        sv: 0.92 - 0.62 * Math.pow(POC.mraky, 1.4),
        bour: e01(BOUR),
        klaun: DNU >= 6,
        zive: ekoRych == 1,
        des: e01((POC.dest - 1.2) / 2.5),
        rok: rocni(),
        stin: NEPO && NEPO.st == 'lezi' && NEPO.typ != 'hvezda' ? NEPO.c : -1,
      };
    return typeof zasahDoVstupu == 'function' ? zasahDoVstupu(v, EKO) : v;
  };
// spasené místo na skále: bodlok tu ukousl řasy
function ekoPase(F) {
  const q = [0, 1, 2].map((i) => F.p[i] + F.f[i] * F.dl),
    i = e01(Math.floor((56 - q[1]) / 19), 0, 11);
  zvukJev('pase', q);
  ekoUdalost('okusovani', F, '', q, 0.22);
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
    EKO_HIST.t = DNU; // ukázkový útes má svůj věk, události v deníku nesmí začínat dnem nula
    if (H.has('pust')) {
      ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: true }, +H.get('pust'));
      EKV = ekoVid();
      ekoRustKoralu();
    }
    return;
  }
  let maHistorii = false;
  try {
    const h = ST.ekoHistorie;
    if (h && Array.isArray(h.v) && Array.isArray(h.u) && h.v.length <= 1000 && h.u.length <= 200) {
      maHistorii = true;
      EKO_HIST.t = isFinite(h.t) ? +h.t : +(ST.dny || 0);
      EKO_HIST.v = h.v.filter((q) => Array.isArray(q) && q.length == 17 && q.every(isFinite)).slice(-EKO_HIST_VZORKU);
      EKO_HIST.u = h.u.filter((q) => Array.isArray(q) && q.length == 6 && isFinite(q[0]) && typeof q[1] == 'string')
        .filter((q) => !(q[1] == 'lov' && q[5] > 0.9)) // dřív se úspěšný lov zapsal dvakrát: jako lov i jako úlovek
        .map((q) => (q[1] == 'nova_koral' && q[2] == 'clovek' ? [q[0], 'hvezda_pryc', ...q.slice(2)] : q)) // odehnaná hvězdice se dřív zapisovala jako nový korál
        .slice(-EKO_HIST_UDALOSTI);
    } else EKO_HIST.t = +(ST.dny || 0);
  } catch {
    EKO_HIST.t = +(ST.dny || 0);
    EKO_HIST.v = [];
    EKO_HIST.u = [];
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
      ub: e01(+o.ub || 0, 0, KORUB_MAX),
      pe: o.pe === undefined ? 1 : e01(+o.pe || 0),
      r: o.r.map((x) => e01(+x || 0, 0.06, 0.97)),
      n: Object.fromEntries(Object.keys(POP0).map((q) => [q, o.n && isFinite(o.n[q]) ? e01(+o.n[q], 0.08, 1.6) : 1])), // starší uložené útesy početnost druhů neznají
      sp: (Array.isArray(o.sp) ? o.sp : []).filter((q) => q.length == 4 && q.every(isFinite)).slice(0, 8),
      ...(typeof zasahNacti == 'function' ? zasahNacti(o) : { bel: e01(+o.bel || 0), zas: [], zasLog: [] }),
    };
    EKO.jz = (Array.isArray(o.jz) ? o.jz : [])
      .filter((q) => Array.isArray(q) && q.length == 10 && q.every(isFinite) && KOR[q[0]] && q[9] <= 1)
      .slice(0, 8);
    const d = e01((TED() - (ST.ekoT || 0)) / 864e5, 0, 120);
    if (!maHistorii) EKO_HIST.t = Math.max(0, (ST.dny || 0) - d);
    if (ST.ekoT) {
      const v = { sv: 0.8, bour: 0, klaun: ST.dny >= 6, rok: rocni() }, cele = Math.floor(d);
      for (let i = 0; i < cele; i++) {
        ekoKrok(EKO, v, 1);
        EKO_HIST.t += 1;
        ekoHistorieVzorek(true);
      }
      const zbytek = d - cele;
      if (zbytek > 0) {
        ekoKrok(EKO, v, zbytek);
        EKO_HIST.t += zbytek;
      }
    }
  }
  if (!ST.ekoT && !maHistorii) EKO_HIST.t = +(ST.dny || 0);
  EKO_HIST.t = Math.max(EKO_HIST.t, +(ST.dny || 0));
  EKV = ekoVid();
  KORUB = EKO.ub;
}
// Přepočítá velikost korálů, když se změnil věk útesu nebo počet zameškaných dnů. Vrátí, jestli je co překreslit.
function ekoRustKoralu() {
  if (DNU == rustDen && Math.abs(EKO.ub - KORUB) < 0.5) return false;
  KORUB = EKO.ub;
  rust();
  KUL = KOUL();
  return true;
}
const ekoUloz = () => {
  if (NAHLED || (typeof osaProhlizi == 'function' && osaProhlizi()) || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
  const z = (x) => +x.toFixed(4);
  ST.eko = {
    ...EKO,
    r: EKO.r.map(z),
    ...Object.fromEntries(EKOP.map((q) => [q, Array.from(EKO[q], (x) => z(x || 0))])),
    n: Object.fromEntries(Object.entries(EKO.n).map(([k, v]) => [k, z(v)])),
    sp: EKO.sp.map((q) => q.map(z)),
    jz: EKO.jz.map((q) => q.map(z)),
    ...(typeof zasahUloz == 'function' ? zasahUloz(EKO) : { bel: z(EKO.bel || 0) }),
  };
  ST.ekoHistorie = EKO_HIST;
  ST.ekoT = +TED();
  ulozST();
};
addEventListener('pagehide', ekoUloz);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ekoUloz();
});
function ekoTik(dt) {
  if (typeof osaProhlizi == 'function' && osaProhlizi()) return;
  const dny = (dt / 86400) * ekoRych;
  ekoKrok(EKO, ekoVstup(), dny);
  if (ekoRych > 1) utesZestarne(dny); // zrychlený čas platí pro celý útes, ne jen pro ukazatele
  EKO_HIST.t += dny;
  ekoHistorieVzorek();
  if (BOUR > 0.75 && !ekoBourek) ekoUdalost('bourka', '', '', null, 0.7);
  ekoBourek = BOUR > 0.25;
  ekoUl += dt;
  if (ekoUl > 60) {
    ekoUl = 0;
    ekoUloz();
  }
  ekoT -= dt;
  if (ekoT > 0 || prace || pohyb || PROL) return;
  ekoT = 2;
  const n = ekoVid();
  let m = Math.max(Math.abs(n.k - EKV.k), Math.abs((n.bel || 0) - (EKV.bel || 0)));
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
  if (ekoRustKoralu()) m = 1;
  const mv = Math.max(m, Math.abs((n.kal || 0) - (EKV.kal || 0)), Math.abs((n.p || 0) - (EKV.p || 0)));
  if (m > 0.03) {
    EKV = n;
    ekoT = ekoRych > 1 ? 1.2 : 8;
    zadej(Ld, ekoRych > 1 ? 1 : 3);
  } else if (mv > 0.03) {
    EKV.kal = n.kal;
    EKV.p = n.p;
  }
  if ((mv > 0.03 || ekoRych > 1) && !H.has('stav')) noveSvetlo(ekoRych > 1 ? 1.2 : 9);
}
