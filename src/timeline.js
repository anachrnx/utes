// ---------- časová osa útesu: deterministické přehrání života útesu od prvního korálu
// Jeden čas řídí věk (DNU), korály (KOR), ryby a hejna (RYBY, HEJNA, MUR) i stav ekosystému (EKO).
// Prohlížení času nikdy nezapisuje do uloženého postupu v #hra; návrat do přítomnosti (i zavření stránky uprostřed) ho nechá nedotčený.

// Viditelné texty pohromadě kvůli pozdějšímu přesunu do src/texts.js (#68)
const OSA_TEXTY = {
  cs: {
    oblast: 'Časová osa útesu',
    prehrat: 'Přehrát život útesu',
    pozastavit: 'Pozastavit přehrávání',
    rychlost: 'Rychlost přehrávání',
    posuvnik: 'Den života útesu',
    den: (d) => `${Math.round(d)}. den`,
    denHodnota: (d) => `${Math.round(d)}. den z ${OSA_MAX_DEN}`,
    zpet: 'Teď',
    zpetPopis: 'Vrátit se do přítomnosti',
    zivy: 'Živě',
    dnu: (n) => (n < 1 ? 'méně než den' : n == 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`),
    zasahPopis: (nazev, den, dnu, sila) => `${nazev} · ${den}. den · ${dnu} · ${sila} %`,
    udalost: {
      koral: 'Nový korál',
      prichod: 'Příchod druhu',
      lov: 'Lov',
      bourka: 'Bouřka',
      cisteni: 'Čištění',
      host: 'Vzácný host',
      nepor: 'Zátěž útesu',
      obmena: 'Obměna korálů',
    },
    druhy: {
      sasanka: 'Sasanka',
      drobna: 'Chromis',
      modry: 'Bodlok pestrý',
      klaun: 'Klaun očkatý',
      anthias: 'Anthias',
      klipka: 'Zobec obecný',
      bleskova: 'Hlubinné hejno',
      perutyn: 'Perutýn',
      cistic: 'Čistič',
      kanic: 'Kanic',
      murena: 'Muréna',
      kranas: 'Kranas',
    },
  },
  en: {
    oblast: 'Reef timeline',
    prehrat: 'Play reef life',
    pozastavit: 'Pause playback',
    rychlost: 'Playback speed',
    posuvnik: 'Day of reef life',
    den: (d) => `Day ${Math.round(d)}`,
    denHodnota: (d) => `Day ${Math.round(d)} of ${OSA_MAX_DEN}`,
    zpet: 'Now',
    zpetPopis: 'Return to the present',
    zivy: 'Live',
    dnu: (n) => (n < 1 ? 'less than a day' : n == 1 ? '1 day' : `${n} days`),
    zasahPopis: (nazev, den, dnu, sila) => `${nazev} · day ${den} · ${dnu} · ${sila}%`,
    udalost: {
      koral: 'New coral',
      prichod: 'Species arrival',
      lov: 'Hunt',
      bourka: 'Storm',
      cisteni: 'Cleaning',
      host: 'Rare visitor',
      nepor: 'Reef stress',
      obmena: 'Coral turnover',
    },
    druhy: {
      sasanka: 'Anemone',
      drobna: 'Chromis',
      modry: 'Blue tang',
      klaun: 'Clownfish',
      anthias: 'Anthias',
      klipka: 'Butterflyfish',
      bleskova: 'Deep school',
      perutyn: 'Lionfish',
      cistic: 'Cleaner wrasse',
      kanic: 'Grouper',
      murena: 'Moray eel',
      kranas: 'Trevally',
    },
  },
};

const OSA_MAX_DEN = 800,
  OSA_RYCHLOSTI = [0.5, 1, 2, 5, 15], // dní za vteřinu; 1× přehraje prvních 60 dní za minutu
  OSA_BOURE = [45, 165, 340, 580],
  OSA_PRICHOD_PAUZA = 0.36, // vteřin mezi příchody jednotlivých zvířat při 1×
  OSA_KROK_UZLU = 5; // rozestup uložených záchytných dnů ekosystému

// Jediné místo napojení na paralelní větve (#55 historie, #56 režim Výzkum a vyzkum-osa, #61 grafy, #68 texty)
const OSA_NAPOJENI = {
  jazyk: () => (typeof JAZYK == 'string' && OSA_TEXTY[JAZYK] ? JAZYK : 'cs'),
  slot: () => {
    const el = typeof document != 'undefined' && document.getElementById('vyzkum-osa');
    return el && el.nodeType === 1 ? el : null;
  },
  historie: (od, doo) => (typeof ekoHistorie == 'function' ? ekoHistorie(od, doo) : null),
  oznam: (stav) => {
    if (typeof panelObnov == 'function') panelObnov();
    if (typeof vyzkumObnov == 'function') vyzkumObnov(stav);
    for (const f of OSA.posluchaci)
      try {
        f(stav);
      } catch (e) {}
    if (typeof CustomEvent == 'function') dispatchEvent(new CustomEvent('utes:den', { detail: stav }));
  },
  vzorky: (od = 0, doo = OSA.den) => osaVzorkyDo(od, doo),
};

const osaText = (k) => {
  const j = OSA_NAPOJENI.jazyk();
  return (OSA_TEXTY[j] || OSA_TEXTY.cs)[k];
};

// ---------- deterministický stav ekosystému pro libovolný den 0..800
const OSA_UZLY = [];

const osaKlonEko = (e) => ({
  ...e,
  r: [...e.r],
  sp: e.sp.map((q) => [...q]),
  oc: [...e.oc],
  sn: [...e.sn],
  st: [...e.st],
  n: { ...e.n },
  jz: e.jz.map((q) => [...q]),
});

const osaEkoZacatek = () => ({
  ...EKO0(),
  z: 0.42,
  p: 0.34,
  r: Array(12).fill(0.24),
  k: 0.62,
  s: 0.62,
  a: 0.55,
  h: 0.58,
  kal: 0.04,
  pe: 1,
  zp: 0,
  n: { c: 0.35, a: 0.25, h: 0.25, b: 0.45, kan: 0.15, per: 0.15, mur: 0.15, kra: 0.15 },
});

function osaVstupProDen(den) {
  let bour = 0;
  for (let i = 0; i < OSA_BOURE.length; i++) {
    const d = Math.abs(den - OSA_BOURE[i]);
    if (d < 2) {
      const q = 1 - d / 2;
      bour = Math.max(bour, 0.85 * q * q);
    }
  }
  return {
    sv: 0.85 - 0.5 * bour,
    bour,
    klaun: den >= 6,
    zive: false,
    des: bour > 0.35 ? (bour - 0.35) * 1.1 : 0,
    rok: Math.cos((den / 365) * 2 * Math.PI - 0.4),
    den,
    stin: -1,
  };
}

function osaPosunEko(e, od, doo) {
  let t = od;
  while (t < doo - 1e-6) {
    const krok = Math.min(0.5, doo - t);
    // pravidelná péče udrží útes při životě, ale nechá projevit růst, dravce, sezónu i bouřky
    e.pe = Math.max(e.pe, 0.72);
    e.s = Math.max(e.s, 0.64);
    ekoKrok(e, osaVstupProDen(t + krok * 0.5), krok);
    t += krok;
  }
  return e;
}

function osaEkoProDen(den) {
  const d = mez(0, OSA_MAX_DEN, +den || 0),
    u = Math.floor(d / OSA_KROK_UZLU);
  if (!OSA_UZLY.length) OSA_UZLY[0] = osaEkoZacatek();
  for (let i = OSA_UZLY.length; i <= u; i++) {
    const e = osaKlonEko(OSA_UZLY[i - 1]);
    osaPosunEko(e, (i - 1) * OSA_KROK_UZLU, i * OSA_KROK_UZLU);
    OSA_UZLY[i] = e;
  }
  const e = osaKlonEko(OSA_UZLY[u]);
  osaPosunEko(e, u * OSA_KROK_UZLU, d);
  // pokud už existuje živá historie (#55) se vzorkem přesně pro tento den v #hra, lze ji číst přes OSA_NAPOJENI.vzorky
  return e;
}

const OSA_VZORKY_CACHE = { od: null, doo: null, vzorky: null };
function osaVzorkyDo(od = 0, doo = OSA.den) {
  const a = Math.max(0, Math.floor(+od || 0)),
    b = Math.min(OSA_MAX_DEN, Math.ceil(+doo || 0));
  if (OSA_VZORKY_CACHE.od === a && OSA_VZORKY_CACHE.doo === b && OSA_VZORKY_CACHE.vzorky) return OSA_VZORKY_CACHE.vzorky;
  const krok = Math.max(1, Math.ceil((b - a) / 80)),
    out = [];
  for (let d = a; d <= b; d += krok) {
    const e = osaEkoProDen(d);
    out.push([
      d,
      e.z,
      e.p,
      e.k,
      e.a,
      e.h,
      e.kal,
      e.zp,
      ekoRas(e),
      e.n.c,
      e.n.a,
      e.n.h,
      e.n.b,
      e.n.kan,
      e.n.per,
      e.n.mur,
      e.n.kra,
      e.s,
      e.hl,
    ]);
  }
  OSA_VZORKY_CACHE.od = a;
  OSA_VZORKY_CACHE.doo = b;
  OSA_VZORKY_CACHE.vzorky = out;
  return out;
}

// ---------- deterministický seznam zvířat pro libovolný den (odpovídá osazeni() + dravciOsad())
const osaSemeno = (den, sul = 0) => {
  const k = Math.round(den * 100) + 1;
  let h = (Math.imul(k ^ 0x5f356495, 2654435761) ^ Math.imul((sul + 1) ^ 0x27d4eb2d, 2246822519)) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return (h % 2147483646) + 1;
};

const osaKusu = (den, od, a, b) => Math.round(a + (b - a) * Math.sqrt(mez(0, 1, (den - od) / (OSA_MAX_DEN - od))));

// pořadí příchodu jednotlivých ryb a dravců na útes
const OSA_RYBY_PLAN = [
  { id: 'zluty:0', od: 0, j: 'zluty', o: () => ({ pasmo: [-46, 26], p: [-26, 6, 12] }) },
  { id: 'modry:0', od: 3, j: 'modry', o: () => ({ pasmo: [-78, 18], rych: 6.2, p: [-34, -20, 6] }) },
  { id: 'klaun:0', od: 6, j: 'klaun', o: () => ({ doma: 1, rych: 4.4 }) },
  { id: 'klaun:1', od: 6, j: 'klaun', o: () => ({ doma: 1, k: 0.8, rych: 4.8 }) },
  { id: 'klipka:0', od: 10, j: 'klipka', o: () => ({ pasmo: [-100, -8], rych: 3.2, p: [-20, -60, 12] }) },
  {
    id: 'perutyn:0',
    od: 16,
    j: 'perutyn',
    drav: 1,
    o: () => ({ drav: 1, pasmo: [-46, 6], rych: 3.4, p: [-22, -16, 14], k: 0.95 }),
  },
  {
    id: 'cistic:0',
    od: 18,
    j: 'cistic',
    vyz: () => !!STAN,
    o: () => ({ cist: 1, rych: 5, pasmo: [-40, 10], p: STAN.p.map((v, i) => v + STAN.n[i] * 6) }),
  },
  { id: 'kanic:0', od: 20, j: 'kanic', drav: 1, o: () => ({ drav: 1, pasmo: [-40, 8], rych: 5, p: [-24, -4, 16] }) },
  {
    id: 'kranas:0',
    od: 34,
    j: 'kranas',
    drav: 1,
    o: () => ({ drav: 1, pasmo: [-90, 20], rych: 14, mimo: true, p: [-100, 0, -40], pt: 60 + rn() * 60 }),
  },
  { id: 'zluty:1', od: 120, j: 'zluty', o: () => ({ pasmo: [-70, 10], k: 0.86, p: [-30, -34, 10] }) },
  {
    id: 'klaun:2',
    od: 160,
    j: 'klaun',
    mladeK: (d) => 0.42 + 0.3 * ss(160, 260, d),
    o: (d) => ({ doma: 1, k: 0.42 + 0.3 * ss(160, 260, d), rych: 5 }),
  },
  { id: 'klipka:1', od: 200, j: 'klipka', o: () => ({ pasmo: [-110, -30], rych: 3.1, k: 0.92, p: [-16, -70, 12] }) },
  {
    id: 'perutyn:1',
    od: 260,
    j: 'perutyn',
    drav: 1,
    o: () => ({ drav: 1, pasmo: [-104, -58], rych: 3.2, p: [-20, -80, 10], k: 0.85, druhy: 1 }),
  },
  { id: 'modry:1', od: 300, j: 'modry', o: () => ({ pasmo: [-90, 6], k: 0.85, rych: 6.4, p: [-36, -50, 6] }) },
  {
    id: 'kanic:1',
    od: 400,
    j: 'kanic',
    drav: 1,
    o: () => ({ drav: 1, pasmo: [-96, -44], rych: 4.8, p: [-22, -66, 12], k: 0.82, druhy: 1 }),
  },
  {
    id: 'klaun:3',
    od: 420,
    j: 'klaun',
    mladeK: (d) => 0.4 + 0.3 * ss(420, 520, d),
    o: (d) => ({ doma: 1, k: 0.4 + 0.3 * ss(420, 520, d), rych: 5.2 }),
  },
  {
    id: 'kranas:1',
    od: 520,
    j: 'kranas',
    drav: 1,
    o: () => ({ drav: 1, pasmo: [-90, 20], rych: 14, mimo: true, k: 0.9, druhy: 1, p: [-104, 4, -44], pt: 60 }),
  },
];

const OSA_HEJNA_PLAN = [
  {
    j: 'drobna',
    od: 2,
    a: 8,
    b: 22,
    e: 'c',
    o: () => ({ c: [-30, 14, -14], R: [15, 7, 9], rych: 6.5, pasmo: [-14, 26] }),
  },
  {
    j: 'anthias',
    od: 8,
    a: 4,
    b: 11,
    e: 'a',
    o: () => ({ c: [-14, -6, 4], R: [11, 6, 7], rych: 6, pasmo: [-46, 8], od: 60 }),
  },
  {
    j: 'bleskova',
    od: 14,
    a: 6,
    b: 16,
    e: 'h',
    o: () => ({ c: [-10, -104, -6], R: [17, 8, 10], rych: 6, pasmo: [-128, -92], hlub: true }),
  },
];

// deterministické stanoviště dravce: nezávisí na poloze kamery ani viditelnosti
function osaStanoviste(F) {
  if (!ANK || !ANK.length) return null;
  let b = null,
    bs = -1e9;
  for (let i = 0; i < 200; i++) {
    const a = ANK[(rn() * ANK.length) | 0];
    if (a.p[1] < F.pasmo[0] || a.p[1] > F.pasmo[1] || a.p[2] < -20 || a.n[2] < 0 || Math.abs(a.p[0] + 2) > 20) continue;
    const p = posun(a.p, a.n, F.dl * 0.75),
      o = odstup(...p);
    if (o < F.dl * 0.45 || o > F.dl * 1.2 || (SAS && SAS.v && vzdal(p, SAS.p) < 15 + F.dl)) continue;
    if (STAN && vzdal(p, STAN.p) < 12 + F.dl * 0.5) continue;
    if (RYBY.some((G) => G !== F && G.drav && G.sta && vzdal(p, G.sta.p) < 26)) continue;
    const l = vzdal(p, F.p),
      s = -a.O * 0.5 - Math.abs(l - 24) * 0.012 + rn() * 0.5;
    if (s > bs) {
      bs = s;
      b = p;
    }
  }
  if (!b) return null;
  return { p: b, yaw: b[0] > -2 ? 2.9 + rn() * 0.2 : rn() < 0.5 ? 0.15 + rn() * 0.2 : 2.9 };
}

function osaVytvorRybu(pol, den, prichod) {
  const F = nova(pol.j, { ...pol.o(den), osaId: pol.id });
  if (F.doma && SAS) {
    const cil = [SAS.p[0] + rn() * 4 - 2, SAS.p[1] + 9 + rn() * 3, SAS.p[2] + 4];
    if (prichod) {
      F.p = [SAS.p[0] - 28, SAS.p[1] + 10, SAS.p[2] + 8];
      F.f = [1, 0, 0];
      F.cil = cil;
    } else F.p = cil;
  } else if (F.drav && !F.mimo) {
    const s = osaStanoviste(F);
    if (s) {
      F.sta = s;
      if (prichod) {
        F.p = [-68, s.p[1], Math.max(8, s.p[2])];
        F.f = [1, 0, 0];
        priprav(F);
      } else {
        F.p = [...s.p];
        priprav(F);
        F.yaw = F.vy = s.yaw;
      }
    }
  } else if (prichod && !F.mimo) {
    const cil = [...F.p];
    F.p = [-68, cil[1], Math.max(8, cil[2])];
    F.f = [1, 0, 0];
    F.cil = cil;
    priprav(F);
  }
  return F;
}

function osaVytvorHejno(pl, den, kolik) {
  const m = osaKusu(den, pl.od, pl.a, pl.b),
    o = pl.o();
  o.c = volno(o.c, o.R[1] + 3);
  const h = { j: pl.j, M: m, c: [...o.c], w: null, t: 0, ...o, F: [] };
  for (let i = 0; i < kolik; i++) {
    const F = hejnuNova(h, pl.j == 'anthias' && !i ? 'anthiasM' : pl.j);
    F.por = (F.fz * 7.31) % 1;
    h.F.push(F);
  }
  return h;
}

// ---------- stav časové osy a ochrana uloženého postupu v #hra
const OSA = {
  prohlizi: false, // true při prohlížení nebo přehrávání; blokuje jakýkoli zápis do #hra
  prehrava: false,
  den: DNU,
  vykreslenDen: DNU,
  rychlost: 1,
  pritomnost: null, // kompletní záloha živého útesu před vstupem do časové osy
  prichodT: 0,
  prekresT: 0,
  snimekMs: 16.7,
  adapt: 1, // zvětšuje krok při pomalém vykreslování (Duo), aby obraz necukal
  tahne: false,
  tahT: 0,
  koren: null,
  ui: null,
  posledniDenUi: -1,
  posledniJevUi: '',
  hledaniSlotuT: 0,
  posluchaci: [],
};

const osaProhlizi = () => OSA.prohlizi;

function osaZalohujPritomnost() {
  if (OSA.pritomnost) return;
  OSA.pritomnost = {
    st: JSON.parse(JSON.stringify(ST)),
    dnu: DNU,
    eko: osaKlonEko(EKO),
    ekoRych,
    rozd: ROZD,
    poc: { ...POC },
    bour: BOUR,
    uvod: UVOD,
    ukaz: UKAZ,
    sr: sR,
    korDelka: KOR.length,
    ryby: RYBY.slice(),
    hejna: HEJNA.slice(),
    mur: MUR,
    lov: LOV,
    kli: KLI,
    akce: AKCE,
    chci: CHCI,
    host: HOST,
    hostKdy,
    hostKdo,
    hostZapsat,
    nepo: NEPO,
    zrna: ZRNA.slice(),
  };
  OSA.prohlizi = true;
}

// návrat do přítomnosti jedním klepnutím: obnoví přesně živý stav útesu i ST před prohlížením
function osaNavrat() {
  OSA.prehrava = false;
  if (!OSA.pritomnost) {
    OSA.prohlizi = false;
    osaObnovUi(true);
    return false;
  }
  const z = OSA.pritomnost;
  OSA.pritomnost = null;
  OSA.prohlizi = false;
  for (const k in ST) delete ST[k];
  Object.assign(ST, z.st);
  DNU = z.dnu;
  EKO = z.eko;
  ekoRych = z.ekoRych;
  ROZD = z.rozd;
  POC = z.poc;
  BOUR = z.bour;
  UVOD = z.uvod;
  UKAZ = z.ukaz;
  sR = z.sr;
  if (KOR.length > z.korDelka) KOR.length = z.korDelka;
  KORUB = EKO.ub;
  rust();
  KUL = KOUL();
  cervDen = -1;
  if (typeof cervUmisti == 'function') cervUmisti();
  koliM = '';
  RYBY.length = 0;
  RYBY.push(...z.ryby);
  HEJNA.length = 0;
  HEJNA.push(...z.hejna);
  MUR = z.mur;
  LOV = z.lov;
  KLI = z.kli;
  AKCE = z.akce;
  CHCI = z.chci;
  HOST = z.host;
  hostKdy = z.hostKdy;
  hostKdo = z.hostKdo;
  hostZapsat = z.hostZapsat;
  NEPO = z.nepo;
  ZRNA.length = 0;
  ZRNA.push(...z.zrna);
  EKV = ekoVid();
  JIZVY = EKV.jz;
  OSA.den = DNU;
  OSA.vykreslenDen = DNU;
  if (typeof zadej == 'function') zadej(Ld, 0.35);
  if (!H.has('stav') && typeof noveSvetlo == 'function') noveSvetlo(0.4);
  osaObnovUi(true);
  OSA_NAPOJENI.oznam(osaStav());
  return true;
}

// ---------- hlavní funkce: nastaví celý útes na zadaný den
// plynule: false (výchozí) = deterministický skok pro tahání posuvníkem a testy (stejný den -> stejný útes)
// plynule: true = přehrání dopředu bez mazání ryb, zvířata připlouvají po jednom
function utesNaDen(den, volby = {}) {
  const cil = mez(0, OSA_MAX_DEN, Math.round((+den || 0) * 100) / 100),
    plynule = !!volby.plynule,
    bezPrekresleni = !!volby.bezPrekresleni;
  if (!OSA.prohlizi) osaZalohujPritomnost();

  // deterministická podoba korálů a ekosystému
  if (OSA.pritomnost && KOR.length > OSA.pritomnost.korDelka) KOR.length = OSA.pritomnost.korDelka;
  DNU = cil;
  EKO = osaEkoProDen(cil);
  KORUB = EKO.ub;
  rust();
  KUL = KOUL();
  cervDen = -1;
  if (typeof cervUmisti == 'function') cervUmisti();
  koliM = '';

  EKV = ekoVid();
  JIZVY = EKV.jz;
  BOUR = osaVstupProDen(cil).bour;
  UVOD = false;
  UKAZ = null;

  if (!plynule) {
    // deterministické osazení pro přesný den: nezávisí na předchozím stavu ani na poloze kamery
    LOV = null;
    KLI = null;
    AKCE = null;
    CHCI = null;
    HOST = null;
    NEPO = null;
    ZRNA.length = 0;
    RYBY.length = 0;
    HEJNA.length = 0;
    MUR = null;

    const puvodniSr = sR;
    sR = osaSemeno(cil, 1);
    if (!H.has('prehlidka')) {
      for (let i = 0; i < OSA_RYBY_PLAN.length; i++) {
        const pol = OSA_RYBY_PLAN[i];
        if (cil < pol.od || (pol.vyz && !pol.vyz())) continue;
        sR = osaSemeno(cil, 10 + i);
        RYBY.push(osaVytvorRybu(pol, cil, false));
      }
      for (let i = 0; i < OSA_HEJNA_PLAN.length; i++) {
        const pl = OSA_HEJNA_PLAN[i];
        if (cil < pl.od) continue;
        sR = osaSemeno(cil, 100 + i);
        const m = osaKusu(cil, pl.od, pl.a, pl.b),
          kolik = Math.max(3, Math.round(m * EKO.n[pl.e]));
        HEJNA.push(osaVytvorHejno(pl, cil, kolik));
      }
      if (cil >= 26 && DIRY.length) {
        sR = osaSemeno(cil, 200);
        MUR = murNova(0);
      }
    }
    sR = puvodniSr;
  } else {
    // dorůstání mláďat klaunů a aktualizace cílových počtů hejn bez mazání stávajících ryb
    for (let i = 0; i < OSA_RYBY_PLAN.length; i++) {
      const pol = OSA_RYBY_PLAN[i];
      if (!pol.mladeK) continue;
      const F = RYBY.find((r) => r.osaId == pol.id);
      if (F) {
        F.k = pol.mladeK(cil);
        F.dl = 6.6 * F.d.vel * F.k;
      }
    }
    for (let i = 0; i < OSA_HEJNA_PLAN.length; i++) {
      const pl = OSA_HEJNA_PLAN[i],
        h = HEJNA.find((q) => q.j == pl.j);
      if (h) h.M = osaKusu(cil, pl.od, pl.a, pl.b);
    }
  }

  if (!volby.zachovejCas) OSA.den = cil;
  OSA.vykreslenDen = cil;
  if (!bezPrekresleni && typeof zadej == 'function') {
    const dur = volby.dur ?? (plynule ? 0.35 : 0.25);
    zadej(Ld, dur);
    if (!H.has('stav') && typeof noveSvetlo == 'function') noveSvetlo(dur + 0.1);
  }
  osaObnovUi(false);
  OSA_NAPOJENI.oznam(osaStav());
  return osaStav();
}

// během přehrávání připlouvá nejvýš jedno nové zvíře najednou
function osaDoplnZvirata(den, dt) {
  if (H.has('prehlidka')) return false;
  if ((OSA.prichodT -= dt) > 0) return false;
  const pauza = OSA_PRICHOD_PAUZA / mez(0.5, 4, OSA.rychlost);
  const puvodniSr = sR;

  // 1. jednotlivé ryby a dravci
  for (let i = 0; i < OSA_RYBY_PLAN.length; i++) {
    const pol = OSA_RYBY_PLAN[i];
    if (den < pol.od || (pol.vyz && !pol.vyz())) continue;
    if (RYBY.some((F) => F.osaId == pol.id)) continue;
    sR = osaSemeno(pol.od, 10 + i);
    const F = osaVytvorRybu(pol, den, true);
    RYBY.push(F);
    sR = puvodniSr;
    OSA.prichodT = pauza;
    return true;
  }

  // 2. muréna v díře
  if (den >= 26 && !MUR && DIRY.length) {
    sR = osaSemeno(26, 200);
    MUR = murNova(0);
    sR = puvodniSr;
    OSA.prichodT = pauza;
    return true;
  }

  // 3. hejna: založit a pak připlouvat po jedné rybce z volné vody
  for (let i = 0; i < OSA_HEJNA_PLAN.length; i++) {
    const pl = OSA_HEJNA_PLAN[i];
    if (den < pl.od) continue;
    let h = HEJNA.find((q) => q.j == pl.j);
    if (!h) {
      sR = osaSemeno(pl.od, 100 + i);
      h = osaVytvorHejno(pl, den, 0);
      HEJNA.push(h);
    }
    h.M = osaKusu(den, pl.od, pl.a, pl.b);
    const cil = Math.max(3, Math.round(h.M * EKO.n[pl.e])),
      zivych = h.F.filter((F) => !F.pryc).length;
    if (zivych < cil) {
      sR = osaSemeno(pl.od + zivych * 0.1, 300 + i * 31 + zivych);
      const druhJ = pl.j == 'anthias' && !h.F.some((F) => F.n == 'anthiasM') ? 'anthiasM' : pl.j,
        F = hejnuNova(h, druhJ);
      F.kc = F.k;
      F.k *= 0.55;
      F.p = [-93, mez(-110, 20, h.c[1]), -40];
      F.por = (F.fz * 7.31) % 1;
      h.F.push(F);
      sR = puvodniSr;
      OSA.prichodT = pauza * 0.7;
      return true;
    }
    if (zivych > cil + 1 && !h.kryt) {
      const F = h.F.filter((q) => !q.pryc && !tedLovi(q)).at(-1);
      if (F) {
        F.pryc = true;
        F.por = 9;
      }
    }
  }
  sR = puvodniSr;
  return false;
}

// Kdo na útes patří mezi dnem pred (už tu je) a dnem den (právě připlouvá). Pro zrychlený čas živého útesu:
// ryby, které tu jsou, zůstávají, jen přibudou nové a hejna mohou víc narůst.
function osaPribyli(pred, den) {
  if (H.has('prehlidka') || LAB) return;
  const nove = (od) => od > pred && od <= den;
  for (const pol of OSA_RYBY_PLAN) {
    if (nove(pol.od) && !(pol.vyz && !pol.vyz())) RYBY.push(osaVytvorRybu(pol, den, true));
    else if (pol.mladeK && pol.od <= pred) {
      const F = RYBY.find((r) => r.osaId == pol.id) || RYBY.filter((r) => r.doma)[pol.id.split(':')[1]];
      if (F) {
        F.k = pol.mladeK(den);
        F.dl = 6.6 * F.d.vel * F.k;
      }
    }
  }
  if (nove(26) && !MUR && DIRY.length) MUR = murNova(0);
  for (const pl of OSA_HEJNA_PLAN) {
    if (den < pl.od) continue;
    const h = HEJNA.find((q) => q.j == pl.j);
    if (h) h.M = osaKusu(den, pl.od, pl.a, pl.b);
    else {
      const n = osaVytvorHejno(pl, den, 3); // zbytek hejna připlouvá po jednom v populaceKrok()
      for (const F of n.F) F.p = [-93, mez(-110, 20, n.c[1]), -40];
      HEJNA.push(n);
    }
  }
  if (typeof creatureAssignAll == 'function') creatureAssignAll();
}

// ---------- události pro značky na časové ose
function osaUdalosti() {
  const seznam = [],
    pridano = new Set(),
    pridej = (den, typ, popis, zdroj = 'utes') => {
      const k = `${Math.round(den * 2)}:${typ}`;
      if (pridano.has(k) || den < 0 || den > OSA_MAX_DEN) return;
      pridano.add(k);
      seznam.push({ den, typ, popis, zdroj });
    };
  const jazyk = OSA_NAPOJENI.jazyk(),
    zasT = typeof ZASAHY_TEXTY != 'undefined' ? ZASAHY_TEXTY[jazyk] || ZASAHY_TEXTY.cs : null;
  const pridejZasah = (typ, start, delka, sila, zdroj = 'zasah') => {
    if (!isFinite(start) || start < 0 || start > OSA_MAX_DEN) return;
    if (seznam.some((x) => x.typ == 'zasah' && x.druh == typ && Math.abs(x.den - start) < 0.11)) return;
    const tx = zasT && zasT.druhy && zasT.druhy[typ],
      nazev = tx ? tx.nazev : typ,
      delkaDni = Math.max(0, +delka || 0),
      konec = Math.min(OSA_MAX_DEN, start + delkaDni),
      silaPct = Math.round(Math.min(1, Math.max(0, +sila || 0)) * 100),
      dnuTxt = zasT && typeof zasT.dnu == 'function' ? zasT.dnu(Math.round(delkaDni)) : osaText('dnu')(Math.round(delkaDni)),
      popis = osaText('zasahPopis')(nazev, Math.round(start), dnuTxt, silaPct);
    seznam.push({ den: start, typ: 'zasah', druh: typ, nazev, popis, zdroj, konec, delka: delkaDni, sila: silaPct });
  };

  // zásahy (#60) ze živého útesu i ze zálohy před vstupem do časové osy
  for (const e of [typeof EKO != 'undefined' ? EKO : null, OSA.pritomnost && OSA.pritomnost.eko]) {
    if (!e) continue;
    if (typeof zasahZnackyOsy == 'function') {
      try {
        for (const q of zasahZnackyOsy(e)) pridejZasah(q.typ, q.start, q.konec - q.start, q.sila, 'zasah');
      } catch (x) {}
    } else if (Array.isArray(e.zasLog)) {
      for (const q of e.zasLog) pridejZasah(q.typ, q.start, q.delka, q.sila, 'zasah');
    }
  }

  // skutečné zaznamenané události z historie (#55), pokud je připojená
  const h = OSA_NAPOJENI.historie(0, OSA_MAX_DEN);
  if (h && Array.isArray(h.udalosti)) {
    const mapa = {
      lov: 'lov',
      uloveni: 'lov',
      bourka: 'bourka',
      nova_koral: 'koral',
      navstevnik: 'host',
      vzacne: 'host',
      hvezda: 'nepor',
      odpad: 'nepor',
    };
    for (const u of h.udalosti) {
      const jm = u && u[1];
      if (typeof jm == 'string' && jm.indexOf('zasah:') === 0) {
        if (u[2] === 'start' || !u[2]) {
          const druh = jm.slice(6),
            d = typeof ZASAHY_DRUHY != 'undefined' ? ZASAHY_DRUHY[druh] : null;
          pridejZasah(druh, u[0], d ? d.delka : 0, u[5] || 0.5, 'historie');
        }
        continue;
      }
      const typ = mapa[jm];
      if (!typ) continue;
      pridej(u[0], typ, osaPopisUdalosti(typ, u), 'historie');
    }
  }

  // klíčové milníky vzniku a života útesu (korály, příchody druhů, bouřky, lovy dravců, obměna)
  const druhyT = osaText('druhy'),
    udT = osaText('udalost');
  pridej(1, 'koral', druhyT.sasanka);
  for (const d of [2, 10, 25, 44, 100, 200]) {
    if (KOR.some((c) => !c.hl && c.den == d)) pridej(d, 'koral', udT.koral);
  }
  for (const [d, j] of [
    [2, 'drobna'],
    [3, 'modry'],
    [6, 'klaun'],
    [8, 'anthias'],
    [10, 'klipka'],
    [14, 'bleskova'],
    [16, 'perutyn'],
    [18, 'cistic'],
    [20, 'kanic'],
    [26, 'murena'],
    [34, 'kranas'],
  ])
    pridej(d, 'prichod', druhyT[j]);
  for (const d of OSA_BOURE) pridej(d, 'bourka', udT.bourka);
  // první lovy zavedených dravců jako orientační značky, pokud ještě nejsou v historii
  if (!seznam.some((u) => u.typ == 'lov')) {
    pridej(22, 'lov', `${udT.lov} · ${druhyT.kanic}`);
    pridej(38, 'lov', `${udT.lov} · ${druhyT.kranas}`);
  }
  pridej(200, 'obmena', udT.obmena);
  seznam.sort((a, b) => a.den - b.den);
  return seznam;
}

// čitelný popis zapsané události: druh události a koho se týká, jménem zvířete nebo druhu
function osaPopisUdalosti(typ, u) {
  const co = osaText('udalost')[typ],
    kdo = u[2],
    vzac = typeof vzacT == 'function' && u[1] == 'vzacne' ? vzacT().udalosti[kdo] : null,
    nazev = vzac
      ? vzac.nazev
      : { lahev: tx('event.bottle'), sit: tx('event.net') }[kdo] ||
        (creatureHasText('species.' + kdo) ? creatureSpeciesName(kdo) : kdo == 'clovek' ? '' : kdo);
  return nazev ? `${co} · ${nazev}` : co;
}

const osaStav = () => ({
  den: OSA.den,
  vykreslenDen: OSA.vykreslenDen,
  maxDen: OSA_MAX_DEN,
  prohlizi: OSA.prohlizi,
  prehrava: OSA.prehrava,
  rychlost: OSA.rychlost,
  adapt: OSA.adapt,
  eko: EKO,
});

// ---------- přehrávání a adaptivní krok (plynulé i na iPhonu Duo)
function osaPrehraj(odDne) {
  if (odDne !== undefined) {
    utesNaDen(odDne, { plynule: false });
  } else if (!OSA.prohlizi || OSA.den >= OSA_MAX_DEN - 0.05) {
    // od prvního korálu
    utesNaDen(0, { plynule: false });
  }
  OSA.prehrava = true;
  OSA.prichodT = 0;
  OSA.prekresT = 0;
  osaObnovUi(true);
}

function osaPozastav() {
  if (!OSA.prehrava) return;
  OSA.prehrava = false;
  // dotáhne poslední krok korálů na přesný zobrazený den
  if (Math.abs(OSA.den - OSA.vykreslenDen) > 0.05) utesNaDen(Math.round(OSA.den), { plynule: true });
  else osaObnovUi(true);
}

function osaPrepni() {
  if (OSA.prehrava) osaPozastav();
  else osaPrehraj();
}

function osaRychlost(v) {
  if (v === undefined) {
    const i = OSA_RYCHLOSTI.indexOf(OSA.rychlost);
    OSA.rychlost = OSA_RYCHLOSTI[(i + 1) % OSA_RYCHLOSTI.length];
  } else {
    OSA.rychlost = mez(0.25, 30, +v || 1);
  }
  osaObnovUi(true);
  return OSA.rychlost;
}

// volá se v krok(dt) jednou za snímek; při vypnuté ose skoro nic nedělá
function osaKrok(dt) {
  if (!OSA.koren) {
    if ((OSA.hledaniSlotuT -= dt) <= 0) {
      OSA.hledaniSlotuT = 0.5;
      const sl = OSA_NAPOJENI.slot();
      if (sl) osaPripoj(sl);
    }
    if (!OSA.prohlizi) return;
  }

  // měření času snímku bez alokací pro adaptivní velikost kroku
  const ms = dt * 1000;
  if (ms > 1 && ms < 250) OSA.snimekMs = OSA.snimekMs * 0.9 + ms * 0.1;
  const cilMs = typeof hz == 'number' ? Math.max(16.7, hz) : 16.7;
  if (OSA.snimekMs > cilMs * 1.35) OSA.adapt = Math.min(5, OSA.adapt + dt * 0.8);
  else if (OSA.snimekMs < cilMs * 1.1) OSA.adapt = Math.max(1, OSA.adapt - dt * 0.25);

  if (OSA.tahne && OSA.tahT > 0) {
    OSA.tahT -= dt;
    if (OSA.tahT <= 0 && Math.abs(OSA.den - OSA.vykreslenDen) > 0.01) {
      utesNaDen(Math.round(OSA.den), { plynule: false, dur: 0.12 });
    }
  }

  if (!OSA.prehrava) return;

  // plynulý posun času přehrávání
  const dalsi = Math.min(OSA_MAX_DEN, OSA.den + dt * OSA.rychlost);
  OSA.den = dalsi;

  // zvířata připlouvají po jednom bez zadrhávání obrazu
  osaDoplnZvirata(dalsi, dt);

  // překreslení korálů a ekosystému respektuje rozpracované dlaždice a výkon zařízení (větší krok místo cukání)
  OSA.prekresT -= dt;
  const rozdil = dalsi - OSA.vykreslenDen,
    minKrok = Math.max(0.5, 0.9 * OSA.adapt * Math.max(1, OSA.rychlost * 0.45)),
    volnoNaObraz = !prace && !PROL && !pohyb && !dr;

  if (dalsi >= OSA_MAX_DEN) {
    utesNaDen(OSA_MAX_DEN, { plynule: true, dur: 0.3 });
    OSA.prehrava = false;
    osaObnovUi(true);
    return;
  }

  if (rozdil >= minKrok && OSA.prekresT <= 0 && (volnoNaObraz || rozdil >= minKrok * 2.5)) {
    const krokDen = Math.min(OSA_MAX_DEN, Math.floor(dalsi));
    if (krokDen > OSA.vykreslenDen) {
      utesNaDen(krokDen, { plynule: true, zachovejCas: true, dur: Math.min(0.45, 0.35 / Math.max(1, OSA.rychlost * 0.35)) });
      OSA.prekresT = 0.55 * OSA.adapt;
    }
  } else {
    // jen lehká aktualizace zobrazeného dne na posuvníku
    osaObnovUi(false);
  }
}

// ---------- ovládání časové osy v elementu #vyzkum-osa (vytvoří si ho samo za adresou #osa)
const OSA_IKONY = {
  hraj: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5 18.5 12 7.5 18.5z" fill="currentColor" stroke="none"/></svg>',
  pauza: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor" stroke="none"/></svg>',
};

const OSA_CSS = `#vyzkum-osa.osa-samostatna{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(560px,calc(100vw - 156px));z-index:7;pointer-events:none}
.duo #vyzkum-osa.osa-samostatna{position:absolute;left:12px;top:calc(var(--vh) - 12px);bottom:auto;right:auto;width:calc(var(--vw) - 24px);transform:translateY(-100%)}
@media(max-width:599px){#vyzkum-osa.osa-samostatna{left:max(10px,env(safe-area-inset-left));right:max(72px,calc(env(safe-area-inset-right) + 64px));width:auto;transform:none;bottom:max(12px,env(safe-area-inset-bottom))}:is([data-zar=mac],[data-zar=win],[data-zar=linux]) #vyzkum-osa.osa-samostatna{left:12px;right:12px;bottom:62px}}
@media(max-height:480px){#vyzkum-osa.osa-samostatna{bottom:max(8px,env(safe-area-inset-bottom))}}
.osa-pruh{--pena:#eef8fa;--tlum:rgba(226,243,247,.78);--zluta:#ffd23f;--plo:rgba(214,240,247,.14);--klid:cubic-bezier(.22,.9,.24,1);pointer-events:auto;width:100%;box-sizing:border-box;padding:8px 14px 6px;border-radius:22px;color:var(--pena);font:13.5px/18px -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 55%,rgba(255,255,255,.08)),rgba(7,38,54,.68);-webkit-backdrop-filter:blur(22px) saturate(1.65);backdrop-filter:blur(22px) saturate(1.65);box-shadow:inset 0 1px .5px rgba(255,255,255,.36),inset 0 0 0 .5px rgba(214,242,248,.22),0 10px 30px rgba(1,14,24,.34)}
.osa-pruh *{box-sizing:border-box}.osa-pruh :where(button,input){font:inherit;color:inherit;margin:0;touch-action:manipulation}.osa-pruh :where(button){border:0;background:none;padding:0;cursor:pointer}
.osa-pruh :focus-visible{outline:2px solid var(--zluta);outline-offset:2px}
.osa-horni{display:flex;align-items:center;gap:8px;min-height:34px}
.osa-hraj{position:relative;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.16);transition:transform .18s var(--klid),background-color .18s}
.osa-hraj::after{content:"";position:absolute;inset:-5px}.osa-hraj:active{transform:scale(.92)}.osa-hraj svg{width:17px;height:17px;display:block}
.osa-rych{position:relative;flex:none;height:30px;min-width:44px;padding:0 10px;border-radius:15px;background:var(--plo);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;transition:transform .18s var(--klid),background-color .18s}
.osa-rych::after{content:"";position:absolute;inset:-7px -2px}.osa-rych:active{transform:scale(.94)}
.osa-popis{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px;overflow:hidden}
.osa-den{flex:none;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.osa-jev{min-width:0;font-size:12px;color:var(--tlum);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.osa-ted{position:relative;flex:none;height:30px;padding:0 12px;border-radius:15px;font-size:12.5px;font-weight:600;background:var(--plo);color:var(--tlum);transition:transform .18s var(--klid),background-color .18s,color .18s}
.osa-ted::after{content:"";position:absolute;inset:-7px -2px}.osa-ted:active{transform:scale(.94)}
.osa-ted[data-zpet="1"]{background:rgba(255,210,63,.2);color:var(--zluta);box-shadow:inset 0 0 0 1px rgba(255,210,63,.45)}
.osa-stopa{position:relative;height:34px;display:flex;align-items:center}
.osa-linka{position:absolute;left:10px;right:10px;height:5px;border-radius:3px;background:rgba(214,240,247,.22);pointer-events:none;overflow:hidden}
.osa-linka i{display:block;height:100%;width:var(--f,0%);border-radius:3px;background:linear-gradient(90deg,#7be0c3,var(--zluta))}
.osa-znacky{position:absolute;left:10px;right:10px;top:50%;height:0;pointer-events:none}
.osa-znacky span{position:absolute;top:-5px;width:4px;height:10px;margin-left:-2px;border-radius:2px;opacity:.88}
.osa-znacky span[data-t="koral"]{background:#7be0c3;height:8px;top:-4px;opacity:.75}
.osa-znacky span[data-t="prichod"]{background:#ffd23f}
.osa-znacky span[data-t="bourka"]{background:#7ab8ff;height:12px;top:-6px}
.osa-znacky span[data-t="lov"]{background:#ff8a5c;height:11px;top:-5.5px}
.osa-znacky span[data-t="cisteni"]{background:#9ce6f5}
.osa-znacky span[data-t="host"]{background:#ffe57f;height:12px;top:-6px}
.osa-znacky span[data-t="nepor"]{background:#f07088}
.osa-znacky span[data-t="obmena"]{background:#b8a6ff}
.osa-znacky .osa-zasah{position:absolute;top:-6px;height:12px;min-width:6px;padding:0;margin:0;border:0;border-radius:3px;background:#f07088;opacity:.88;pointer-events:auto;cursor:pointer;z-index:2;box-shadow:0 0 0 1px rgba(4,24,38,.35)}
.osa-znacky .osa-zasah::after{content:"";position:absolute;inset:-8px -4px}
.osa-znacky .osa-zasah:active{opacity:1}
.osa-pos{position:relative;z-index:1;-webkit-appearance:none;appearance:none;width:100%;height:34px;background:none;cursor:pointer;touch-action:none}
.osa-pos::-webkit-slider-runnable-track{height:5px;background:none}.osa-pos::-moz-range-track{height:5px;background:none}
.osa-pos::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-7.5px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#dff3f7 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.45);transition:transform .18s var(--klid)}
.osa-pos::-moz-range-thumb{width:20px;height:20px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#dff3f7 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.45)}
.osa-pos:active::-webkit-slider-thumb{transform:scale(1.18)}
@media(hover:hover){.osa-hraj:hover,.osa-rych:hover,.osa-ted:hover{background:rgba(214,240,247,.26)}.osa-ted[data-zpet="1"]:hover{background:rgba(255,210,63,.3)}}
@media(max-height:480px){.osa-pruh{padding:5px 12px 4px;border-radius:18px}.osa-stopa,.osa-pos{height:28px}}
@media(prefers-reduced-motion:reduce){.osa-pruh *,.osa-pruh *::before{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){.osa-pruh{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.38)}}`;

let osaStylPridan = false;

function osaNejblizsiJev(den, udalosti) {
  let nej = null,
    nejD = 2.5;
  for (let i = 0; i < udalosti.length; i++) {
    const d = Math.abs(udalosti[i].den - den);
    if (d <= nejD) {
      nejD = d;
      nej = udalosti[i];
    }
  }
  return nej;
}

function osaVykresliZnacky() {
  if (!OSA.ui) return;
  const ud = osaUdalosti(),
    esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  OSA.ui.udalosti = ud;
  OSA.ui.znacky.innerHTML = ud
    .map((u) => {
      if (u.typ == 'zasah') {
        const l = Math.max(0, Math.min(100, (u.den / OSA_MAX_DEN) * 100)),
          k = Math.max(l, Math.min(100, (u.konec / OSA_MAX_DEN) * 100)),
          w = Math.max(0.55, k - l),
          popis = esc(u.popis);
        return `<button type="button" class="osa-zasah" data-t="zasah" data-zasah="${esc(u.druh)}" data-den="${u.den}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%" title="${popis}" aria-label="${popis}"></button>`;
      }
      const p = ((u.den / OSA_MAX_DEN) * 100).toFixed(2);
      return `<span data-t="${u.typ}" aria-hidden="true" style="left:${p}%" title="${esc(osaText('den')(u.den) + ' · ' + u.popis)}"></span>`;
    })
    .join('');
}

function osaObnovUi(vse) {
  const ui = OSA.ui;
  if (!ui) return;
  const d = Math.round(OSA.den),
    pct = `${((OSA.den / OSA_MAX_DEN) * 100).toFixed(2)}%`;
  ui.vypln.style.setProperty('--f', pct);
  if (!OSA.tahne && ui.pos.value != d) ui.pos.value = d;
  const zpet = !!OSA.prohlizi,
    zpetTxt = zpet ? osaText('zpet') : osaText('zivy'),
    zpetAria = zpet ? osaText('zpetPopis') : osaText('zivy');
  if (ui.ted.dataset.zpet != String(zpet ? 1 : 0) || ui.ted.textContent != zpetTxt) {
    ui.ted.dataset.zpet = zpet ? '1' : '0';
    ui.ted.textContent = zpetTxt;
    ui.ted.setAttribute('aria-label', zpetAria);
  }
  ui.ted.disabled = !zpet;
  if (vse || d !== OSA.posledniDenUi) {
    OSA.posledniDenUi = d;
    ui.den.textContent = osaText('den')(d);
    ui.pos.setAttribute('aria-valuetext', osaText('denHodnota')(d));
    const jev = osaNejblizsiJev(OSA.den, ui.udalosti || []),
      txt = jev ? `· ${jev.popis}` : '';
    if (txt !== OSA.posledniJevUi) {
      OSA.posledniJevUi = txt;
      ui.jev.textContent = txt;
    }
  }
  if (!vse) return;
  ui.hraj.innerHTML = OSA.prehrava ? OSA_IKONY.pauza : OSA_IKONY.hraj;
  ui.hraj.setAttribute('aria-label', OSA.prehrava ? osaText('pozastavit') : osaText('prehrat'));
  ui.hraj.setAttribute('aria-pressed', String(OSA.prehrava));
  ui.rych.textContent = OSA.rychlost + '×';
  ui.rych.setAttribute('aria-label', `${osaText('rychlost')}: ${OSA.rychlost}×`);
}

// Klepnutí nebo Enter na značce zásahu skočí na jeho začátek a ukáže jeho popis v pruhu osy.
function osaZasahDen(den) {
  const d = +den;
  if (!isFinite(d)) return false;
  if (OSA.prehrava) {
    OSA.prehrava = false;
    osaObnovUi(true);
  }
  return utesNaDen(Math.max(0, Math.min(OSA_MAX_DEN, d)), { plynule: false, dur: 0.2 });
}

function osaPripoj(cil) {
  const koren = cil || OSA_NAPOJENI.slot();
  if (!koren || OSA.koren === koren) return koren;
  if (!osaStylPridan && typeof document != 'undefined' && document.head) {
    const st = document.createElement('style');
    st.id = 'osa-styl';
    st.textContent = OSA_CSS;
    document.head.append(st);
    osaStylPridan = true;
  }
  OSA.koren = koren;
  OSA.den = DNU;
  OSA.vykreslenDen = DNU;
  koren.innerHTML = `<section class="osa-pruh" role="region" aria-label="${osaText('oblast')}">
<div class="osa-horni">
<button type="button" class="osa-hraj" id="osa_hraj" aria-label="${osaText('prehrat')}" aria-pressed="false">${OSA_IKONY.hraj}</button>
<button type="button" class="osa-rych" id="osa_rych" aria-label="${osaText('rychlost')}: 1×">1×</button>
<div class="osa-popis"><span class="osa-den" id="osa_den"></span><span class="osa-jev" id="osa_jev" aria-live="polite"></span></div>
<button type="button" class="osa-ted" id="osa_ted" data-zpet="0" disabled>${osaText('zivy')}</button>
</div>
<div class="osa-stopa">
<div class="osa-linka" aria-hidden="true"><i id="osa_vypln"></i></div>
<div class="osa-znacky" id="osa_znacky"></div>
<input type="range" class="osa-pos" id="osa_pos" min="0" max="${OSA_MAX_DEN}" step="1" value="${Math.round(DNU)}" aria-label="${osaText('posuvnik')}">
</div>
</section>`;

  const pruh = koren.firstElementChild;
  OSA.ui = {
    pruh,
    hraj: pruh.querySelector('#osa_hraj'),
    rych: pruh.querySelector('#osa_rych'),
    den: pruh.querySelector('#osa_den'),
    jev: pruh.querySelector('#osa_jev'),
    ted: pruh.querySelector('#osa_ted'),
    vypln: pruh.querySelector('#osa_vypln'),
    znacky: pruh.querySelector('#osa_znacky'),
    pos: pruh.querySelector('#osa_pos'),
    udalosti: [],
  };

  // tažení po ose nesmí posouvat kameru ani krmit ryby; tah zahájený na útesu ale pustíme dokončit
  for (const e of ['pointerdown', 'wheel', 'keydown']) pruh.addEventListener(e, (x) => x.stopPropagation());
  for (const e of ['pointermove', 'pointerup', 'pointercancel'])
    pruh.addEventListener(e, (x) => {
      if (!dr) x.stopPropagation();
    });

  const ui = OSA.ui;
  ui.hraj.onclick = () => osaPrepni();
  ui.rych.onclick = () => osaRychlost();
  ui.ted.onclick = () => osaNavrat();
  pruh.addEventListener('click', (e) => {
    const b = e.target && typeof e.target.closest == 'function' ? e.target.closest('.osa-zasah') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    osaZasahDen(b.dataset.den);
  });

  ui.pos.addEventListener('pointerdown', () => {
    OSA.tahne = true;
    if (OSA.prehrava) OSA.prehrava = false;
    osaObnovUi(true);
  });
  const konecTahu = () => {
    if (!OSA.tahne) return;
    OSA.tahne = false;
    OSA.tahT = 0;
    utesNaDen(+ui.pos.value, { plynule: false, dur: 0.2 });
  };
  ui.pos.addEventListener('pointerup', konecTahu);
  ui.pos.addEventListener('pointercancel', konecTahu);

  ui.pos.oninput = (e) => {
    const v = +e.target.value;
    if (OSA.prehrava) {
      OSA.prehrava = false;
      osaObnovUi(true);
    }
    OSA.den = v;
    if (OSA.tahne) {
      // při živém tažení aktualizuj čtení hned, těžké překreslení dávkuj nejvýš co ~120 ms
      osaObnovUi(false);
      if (OSA.tahT <= 0) {
        utesNaDen(v, { plynule: false, dur: 0.1 });
        OSA.tahT = 0.12;
      }
    } else {
      // klávesnice nebo přímá změna hodnoty
      utesNaDen(v, { plynule: false, dur: 0.2 });
    }
  };
  ui.pos.onchange = (e) => {
    OSA.tahne = false;
    OSA.tahT = 0;
    utesNaDen(+e.target.value, { plynule: false, dur: 0.2 });
  };

  pruh.addEventListener('keydown', (e) => {
    if (e.key == ' ' && e.target !== ui.hraj && e.target !== ui.rych && e.target !== ui.ted && !(e.target && e.target.classList && e.target.classList.contains('osa-zasah'))) {
      e.preventDefault();
      osaPrepni();
    } else if (e.key == 'PageUp') {
      e.preventDefault();
      utesNaDen(Math.min(OSA_MAX_DEN, Math.round(OSA.den) + 10), { plynule: false });
    } else if (e.key == 'PageDown') {
      e.preventDefault();
      utesNaDen(Math.max(0, Math.round(OSA.den) - 10), { plynule: false });
    } else if (e.key == 'Home') {
      e.preventDefault();
      utesNaDen(0, { plynule: false });
    } else if (e.key == 'End') {
      e.preventDefault();
      utesNaDen(OSA_MAX_DEN, { plynule: false });
    }
  });

  osaVykresliZnacky();
  osaObnovUi(true);
  return koren;
}

// automatické připojení: buď do existujícího #vyzkum-osa (#56), nebo při testovací adrese #osa do vlastního prvku
{
  const slot = OSA_NAPOJENI.slot();
  if (slot) osaPripoj(slot);
  else if (H.has('osa') && typeof document != 'undefined' && document.body) {
    const d = document.createElement('div');
    d.id = 'vyzkum-osa';
    d.className = 'osa-samostatna';
    document.body.append(d);
    osaPripoj(d);
  } else if (typeof MutationObserver == 'function' && typeof document != 'undefined' && document.body && document.body.nodeType === 1) {
    const poz = new MutationObserver(() => {
      const s = OSA_NAPOJENI.slot();
      if (s) {
        poz.disconnect();
        osaPripoj(s);
      }
    });
    poz.observe(document.body, { childList: true, subtree: true });
  }
}
