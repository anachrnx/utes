// ---------- režisér filmu: přehrává scénář zapsaný jako čistá data se živými zvířaty útesu
// Viditelné texty držíme pohromadě v jednom objektu pro budoucí přesun do src/texts.js (#68).
const FILM_TEXTY = {
  cs: {
    ovladani: 'Ovládání filmu',
    pozastavit: 'Pozastavit',
    pokracovat: 'Pokračovat',
    preskocit: 'Další scéna',
    ukoncit: 'Ukončit film',
    ztlumit: 'Vypnout zvuk',
    ozvucit: 'Zapnout zvuk',
    pauza: 'Pozastaveno',
    scena: 'Scéna',
    den: (n) => (n == 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní'),
  },
  en: {
    ovladani: 'Film controls',
    pozastavit: 'Pause',
    pokracovat: 'Resume',
    preskocit: 'Next scene',
    ukoncit: 'Exit film',
    ztlumit: 'Turn off sound',
    ozvucit: 'Turn on sound',
    pauza: 'Paused',
    scena: 'Scene',
    den: (n) => (n == 1 ? 'day' : 'days'),
  },
};

// Sdílené příznaky viditelné pro háčky v ostatních souborech (při vypnutém filmu nemění nic).
var FILM_BEZI = false,
  FILM_JAS = 1,
  FILM_MISTO = null,
  FILM_HUDBA = null;

const REZISER = (() => {
  // Jazyk řídí globální JAZYK z src/texts.js ('cs' nebo 'en')
  const jazyk = () => (typeof JAZYK == 'string' && FILM_TEXTY[JAZYK] ? JAZYK : 'cs');
  const txt = (k) => (FILM_TEXTY[jazyk()] || FILM_TEXTY.cs)[k];
  const preloz = (t) => (typeof t == 'string' ? t : t ? t[jazyk()] ?? t.cs ?? '' : '');

  // ---- hudební nálady pro src/music.js (přes FILM_HUDBA)
  const NALADY = {
    ticho: { sila: 0, m: null },
    klid: { sila: 0.7, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.35 } },
    rano: { sila: 0.85, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 164.81, d: 1.15 } },
    den: { sila: 1.0, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.08 } },
    hrave: { sila: 0.95, m: { s: [0, 2, 4, 7, 9, 11, 12], p: [0, 4, 5, 1], z: 164.81, d: 0.95 } },
    valcik: { sila: 0.85, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 5, 1, 4], z: 146.83, d: 1.02 } },
    uzas: { sila: 1.0, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 3, 4, 0], z: 130.81, d: 1.6 } },
    soumrak: { sila: 0.85, m: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 5, 3, 4], z: 130.81, d: 1.38 } },
    napeti: { sila: 0.85, m: { s: [0, 1, 3, 5, 7, 8, 10], p: [0, 5, 0, 4], z: 116.54, d: 1.0 } },
    napeti_tep: { sila: 0.8, m: { s: [0, 2, 3, 5, 7, 8, 10], p: [0, 0, 5, 4], z: 110.0, d: 1.0 } },
    napeti_ostinato: { sila: 0.92, m: { s: [0, 1, 3, 5, 6, 8, 10], p: [0, 1, 0, 4], z: 116.54, d: 0.78 } },
    vrchol: { sila: 1.15, m: { s: [0, 1, 3, 6, 7, 8, 11], p: [0, 4, 5, 0], z: 123.47, d: 0.62 } },
    noc: { sila: 0.65, m: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 3, 6, 0], z: 130.81, d: 1.65 } },
    hrdina: { sila: 0.75, m: { s: [0, 2, 4, 7, 9, 11, 12], p: [0, 5, 3, 0], z: 146.83, d: 1.45 } },
    usvit: { sila: 0.9, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 3, 4, 0], z: 146.83, d: 1.2 } },
    navrat: { sila: 0.95, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.18 } },
  };

  // ---- čisté funkce záložní kamery + jediný adaptér na kameru z #63 (src/film-camera.js)
  const ZMEKCENI = {
    linearni: (t) => t,
    hladce: (t) => t * t * (3 - 2 * t),
    najezd: (t) => t * t,
    dojezd: (t) => 1 - (1 - t) * (1 - t),
  };

  function pozaOko(p, cil) {
    const ca = Math.sin(p.azimut),
      sa = Math.cos(p.azimut),
      ce = Math.cos(p.vyska),
      se = Math.sin(p.vyska);
    return [
      cil[0] + p.vzdalenost * ca * ce,
      cil[1] + p.vzdalenost * se,
      cil[2] + p.vzdalenost * sa * ce,
    ];
  }

  // Záložní čistá funkce vyhodnocení záběru, dokud není připojený src/film-camera.js (#63)
  function zalozniKameraVyhodnot(zaber, u, kontext) {
    const k = zaber.kamera || {},
      od = k.od || { cil: [-5.5, 3, 0], azimut: 0, vyska: 0.03, vzdalenost: 79 },
      do_ = k.do || od,
      t = mez(0, 1, u),
      f = ZMEKCENI[k.easing || 'hladce'] || ZMEKCENI.hladce,
      q = kontext.klidne ? 0.5 : f(t);
    const cil = [
      od.cil[0] + (do_.cil[0] - od.cil[0]) * q,
      od.cil[1] + (do_.cil[1] - od.cil[1]) * q,
      od.cil[2] + (do_.cil[2] - od.cil[2]) * q,
    ];
    if (kontext.subjekt && !kontext.klidne) {
      for (let i = 0; i < 3; i++) cil[i] += mez(-8, 8, (kontext.subjekt[i] - cil[i]) * 0.35);
    }
    let azimut = od.azimut + (do_.azimut - od.azimut) * q,
      vyska = od.vyska + (do_.vyska - od.vyska) * q;
    const vzdalenost = od.vzdalenost * Math.pow(do_.vzdalenost / od.vzdalenost, q);
    const chv = !kontext.klidne && k.chveni ? k.chveni : 0;
    if (chv > 0) {
      const c = kontext.casZaberu || 0;
      azimut += Math.sin(c * 11.3) * 0.008 * chv;
      vyska += Math.cos(c * 8.7 + 1.2) * 0.006 * chv;
    }
    const poza = { cil, azimut, vyska, vzdalenost },
      oko = pozaOko(poza, cil),
      ostrost = kontext.ostriNa ? vzdal(oko, kontext.ostriNa) : vzdalenost;
    let clona = 0,
      clonaBarva = 'cerna';
    const prechod = k.prechod || 'strih';
    if (prechod == 'prolnuti' || prechod == 'cerna' || prechod == 'bila' || kontext.klidne) {
      const tr = kontext.klidne ? 0.35 : 0.6;
      const zCas = kontext.casZaberu || 0,
        zDelka = zaber.sekund || 1;
      if (!kontext.prvni && zCas < tr && prechod != 'strih') clona = Math.max(clona, 1 - zCas / tr);
      if (prechod == 'bila' && zDelka - zCas < 1.6) {
        clona = Math.max(clona, 1 - (zDelka - zCas) / 1.6);
        clonaBarva = 'bila';
      }
    }
    return {
      poza,
      oko,
      ostrost,
      cas: k.cas || 1,
      clona: mez(0, 1, clona),
      clonaBarva,
    };
  }

  // Jediný adaptér na kameru z #63 (src/film-camera.js).
  // Připraví vstup pro filmZaber, namapuje výsledek zpět a při nečíselném výsledku použije záložní kameru.
  const filmKameraBuf = typeof filmNovyVystup == 'function' ? filmNovyVystup() : null;
  const filmKameraVstup = {
    od: null,
    do: null,
    delka: 10,
    krivka: 'plynula',
    velikost: undefined,
    prechod: null,
    chveni: null,
    ostreni: undefined,
    rychlostCasu: undefined,
  };
  const filmKameraPrechod = { typ: 'prolnuti' };
  const filmKameraChveni = { sila: 0, frekvence: 4.5 };
  const filmKameraSubjekt = { poz: null, polomer: 2 };
  const filmKameraKontext = { pomer: 16 / 9, klidne: false, odstup: null, subjekt: null, pozadi: null };
  const filmKameraVysledek = {
    poza: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 79 },
    oko: [0, 0, 0],
    ostrost: 79,
    cas: 1,
    clona: 0,
    clonaBarva: 'cerna',
  };
  const filmKameraKrivky = { hladce: 'hladka', plynula: 'plynula', linearni: 'linearni', dojezd: 'dojezd', najezd: 'rozjezd' };

  function filmKameraVyhodnot(zaber, u, kontext) {
    if (typeof filmZaber != 'function' || !filmKameraBuf) return null;
    const k = zaber.kamera || {},
      sekund = zaber.sekund || 1,
      tAb = Math.max(0, Math.min(1, u)) * sekund,
      cas = kontext.casZaberu !== undefined ? kontext.casZaberu : tAb;
    const v = filmKameraVstup,
      nadHladinou = !!(k.nadHladinou || (!k.od && !k.do));
    v.od = nadHladinou ? null : k.od || null;
    v.do = nadHladinou ? null : k.do || k.od || null;
    v.delka = sekund;
    v.krivka = filmKameraKrivky[k.easing] || k.easing || 'plynula';
    v.velikost = k.velikost;
    if (typeof k.prechod == 'string') {
      filmKameraPrechod.typ = k.prechod;
      v.prechod = filmKameraPrechod;
    } else v.prechod = k.prechod || null;
    if (typeof k.chveni == 'number') {
      filmKameraChveni.sila = k.chveni;
      v.chveni = filmKameraChveni;
    } else v.chveni = k.chveni || null;
    if (kontext.ostriNa && !kontext.subjekt) {
      filmKameraKontext.pozadi = kontext.ostriNa;
      v.ostreni = 'pozadi';
    } else {
      filmKameraKontext.pozadi = null;
      v.ostreni = k.ostriNa ? (kontext.subjekt ? 'subjekt' : undefined) : undefined;
    }
    v.rychlostCasu = k.cas !== undefined ? k.cas : undefined;

    const ctx = filmKameraKontext;
    ctx.pomer = kontext.pomer > 0 ? kontext.pomer : 16 / 9;
    ctx.klidne = !!kontext.klidne;
    ctx.odstup = typeof odstup == 'function' ? odstup : null;
    if (Array.isArray(kontext.subjekt)) {
      filmKameraSubjekt.poz = kontext.subjekt;
      ctx.subjekt = filmKameraSubjekt;
    } else ctx.subjekt = null;

    const o = filmZaber(v, cas, ctx, filmKameraBuf);
    if (o.mimoVodu) {
      const q = o.u,
        od = k.od || k.do,
        doo = k.do || k.od,
        r = filmKameraVysledek,
        p = r.poza;
      let cx, cy, cz, az, vy, d;
      if (od && doo) {
        cx = od.cil[0] + (doo.cil[0] - od.cil[0]) * q;
        cy = od.cil[1] + (doo.cil[1] - od.cil[1]) * q;
        cz = od.cil[2] + (doo.cil[2] - od.cil[2]) * q;
        az = od.azimut + (doo.azimut - od.azimut) * q;
        vy = od.vyska + (doo.vyska - od.vyska) * q;
        d = od.vzdalenost * Math.pow(Math.max(1e-3, doo.vzdalenost) / Math.max(1e-3, od.vzdalenost), q);
      } else {
        cx = -5.5 + 1 * q;
        cy = 73.5 - 1 * q;
        cz = -18 * q;
        az = 0.02 * q;
        vy = 0.082 - 0.002 * q;
        d = 79 + q;
      }
      p.cil[0] = cx;
      p.cil[1] = cy;
      p.cil[2] = cz;
      p.azimut = az;
      p.vyska = vy;
      p.vzdalenost = d;
      const ce = Math.cos(vy),
        se = Math.sin(vy);
      r.oko[0] = cx + d * Math.sin(az) * ce;
      r.oko[1] = cy + d * se;
      r.oko[2] = cz + d * Math.cos(az) * ce;
      if (
        !Number.isFinite(r.oko[0]) ||
        !Number.isFinite(r.oko[1]) ||
        !Number.isFinite(r.oko[2]) ||
        !Number.isFinite(o.rychlostCasu) ||
        !Number.isFinite(o.prolnuti)
      )
        return null;
      r.ostrost = o.ostreni;
      r.cas = o.rychlostCasu;
      r.clona = Math.max(0, Math.min(1, 1 - o.prolnuti));
      r.clonaBarva = o.prolnutiBarva && o.prolnutiBarva[0] > 0.5 ? 'bila' : 'cerna';
      return r;
    }
    const cisla = [
      o.oko[0],
      o.oko[1],
      o.oko[2],
      o.cil[0],
      o.cil[1],
      o.cil[2],
      o.azimut,
      o.vyska,
      o.vzdalenost,
      o.ostreni,
      o.rychlostCasu,
      o.prolnuti,
    ];
    for (let i = 0; i < cisla.length; i++) if (!Number.isFinite(cisla[i])) return null;

    const r = filmKameraVysledek,
      p = r.poza;
    p.cil[0] = o.cil[0];
    p.cil[1] = o.cil[1];
    p.cil[2] = o.cil[2];
    p.azimut = o.azimut;
    p.vyska = o.vyska;
    p.vzdalenost = o.vzdalenost;
    r.oko[0] = o.oko[0];
    r.oko[1] = o.oko[1];
    r.oko[2] = o.oko[2];
    r.ostrost = o.ostreni;
    r.cas = o.rychlostCasu;
    r.clona = Math.max(0, Math.min(1, 1 - o.prolnuti));
    r.clonaBarva = o.prolnutiBarva && o.prolnutiBarva[0] > 0.5 ? 'bila' : 'cerna';
    return r;
  }

  // Navazující jízda: záběr s kamera.navazuje pokračuje z konce předchozího bez zastavení. Rychlost v místě spoje
  // je společná oběma záběrům, na začátku a na konci celé jízdy je nulová.
  const slozkyPozy = (p) => [...p.cil, p.azimut, p.vyska, Math.log(p.vzdalenost)];
  const navazuje = (z) => !!(z && z.kamera && z.kamera.navazuje);
  function jizdaPoza(zabery, i, u) {
    const z = zabery[i],
      A = slozkyPozy(z.kamera.od),
      B = slozkyPozy(z.kamera.do),
      spoj = (a, b) => {
        const P = slozkyPozy(a.kamera.od),
          K = slozkyPozy(a.kamera.do),
          Q = slozkyPozy(b.kamera.do);
        // harmonický průměr: kamera spoj nikdy nepřejede a při obratu se v něm otočí
        return P.map((v, j) => {
          const x = (K[j] - v) / a.sekund,
            y = (Q[j] - K[j]) / b.sekund;
          return x * y > 0 ? (2 * x * y) / (x + y) : 0;
        });
      },
      va = navazuje(z) ? spoj(zabery[i - 1], z) : null,
      vb = navazuje(zabery[i + 1]) ? spoj(z, zabery[i + 1]) : null,
      t = mez(0, 1, u),
      t2 = t * t,
      t3 = t2 * t,
      q = A.map(
        (a, j) =>
          (2 * t3 - 3 * t2 + 1) * a +
          (t3 - 2 * t2 + t) * z.sekund * (va ? va[j] : 0) +
          (3 * t2 - 2 * t3) * B[j] +
          (t3 - t2) * z.sekund * (vb ? vb[j] : 0),
      );
    return { cil: [q[0], q[1], q[2]], azimut: q[3], vyska: q[4], vzdalenost: Math.exp(q[5]) };
  }
  // Záběr, který je součástí jízdy, dostane do kamery hotovou pózu pro tento okamžik
  function zaberVJizde(u) {
    const sc = scenar.sceny[scenaI],
      z = zaberAktivni;
    if (z !== zaberPuvodni || jeKlidne() || !(navazuje(z) || navazuje(sc.zabery[zaberI + 1]))) return z;
    const poza = jizdaPoza(sc.zabery, zaberI, u);
    return { ...z, kamera: { ...z.kamera, od: poza, do: poza } };
  }

  const kameraAdapter = {
    zdroj() {
      if (typeof filmKameraPoza == 'function') return 'film-camera';
      if (window.FILM_KAMERA && typeof window.FILM_KAMERA.vyhodnot == 'function') return 'film-camera';
      if (typeof filmZaber == 'function') return 'film-camera';
      return 'zaloha';
    },
    vyhodnot(zaber, u, kontext) {
      if (typeof filmKameraPoza == 'function') return filmKameraPoza(zaber, u, kontext);
      if (window.FILM_KAMERA && typeof window.FILM_KAMERA.vyhodnot == 'function')
        return window.FILM_KAMERA.vyhodnot(zaber, u, kontext);
      const vysledek = filmKameraVyhodnot(zaber, u, kontext);
      return vysledek || zalozniKameraVyhodnot(zaber, u, kontext);
    },
  };

  // ---- hrdina: menší samice anthiase s bílou tečkou u ocasu (jen ve filmu)
  function pripravHrdinuDruh() {
    if (DR.anthiasH) return;
    const zak = ANT(false);
    // Přidá zřetelnou bílou tečku u ocasního násadce (x ~ 842, y ~ 433 v bodech předlohy)
    zak.vel = 0.36;
    zak.barva =
      zak.barva +
      `\nc=mix(c,vec3(.96,.97,.99),smoothstep(20.,10.,length(p-vec2(842.,433.)))*.95);`;
    DR.anthiasH = zak;
    if (typeof POVAHA == 'object') POVAHA.anthiasH = POVAHA.anthias;
  }
  pripravHrdinuDruh(); // hned, ať se jeho kůže na WebGPU přeloží při načítání jako u ostatních druhů

  // ---- odložení a návrat hráčova útesu (nikdy nesahá do localStorage)
  let odlozeno = null,
    vymeneno = false; // film už hraje na hráčově útesu (závěr), hráčův život proto běží dál a nevrací se zpátky v čase

  function klon(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function odlozUtes() {
    if (odlozeno) return;
    odlozeno = {
      ST: klon(ST),
      DNU,
      EKO: klon(EKO),
      EKV: {
        ...EKV,
        r: new Float32Array(EKV.r),
        k: EKV.k,
        sp: new Float32Array(EKV.sp),
        n: EKV.n,
        hl: EKV.hl,
        oc: [...EKV.oc],
        sn: [...EKV.sn],
        st: [...EKV.st],
        jz: EKV.jz.map((q) => [...q]),
      },
      ekoRych,
      ROZD,
      POC: { ...POC },
      BOUR,
      SVIT,
      TRENI,
      L: { ...L, S: [...L.S] },
      Lz: { ...Lz, S: [...Lz.S] },
      Ld: { ...Ld, S: [...Ld.S] },
      Lt,
      DUR,
      mrakOd,
      UVOD,
      UKAZ,
      VOLA,
      DOTEK,
      kam: { x: kam.x, y: kam.y, cx: kam.cx, cy: kam.cy, vx: kam.vx || 0, vy: kam.vy || 0 },
      setr: [...setr],
      RYBY: RYBY.slice(),
      HEJNA: HEJNA.slice(),
      MUR,
      LOV,
      lovT,
      lovChci,
      KLI,
      kliT,
      HON,
      honT,
      AKCE,
      akceT,
      krytT,
      ZRNA: ZRNA.slice(),
      DROBKY: DROBKY.slice(),
      HOST,
      hostKdy,
      hostKdo,
      hostZapsat,
      NEPO,
      LAKA,
      korDelka: KOR.length,
      JIZVY: JIZVY.map((q) => [...q]),
      NAS: { ...NAS },
      T,
      TK,
      sR,
      svT,
      poT,
    };
  }

  // to, co se ukládá: po filmu se musí do posledního čísla rovnat stavu před ním
  function obnovPostup(s) {
    for (const k in ST) delete ST[k];
    Object.assign(ST, klon(s.ST));
    DNU = s.DNU;
    EKO = klon(s.EKO);
    EKV = {
      ...s.EKV,
      r: new Float32Array(s.EKV.r),
      k: s.EKV.k,
      sp: new Float32Array(s.EKV.sp),
      n: s.EKV.n,
      hl: s.EKV.hl,
      oc: [...s.EKV.oc],
      sn: [...s.EKV.sn],
      st: [...s.EKV.st],
      jz: s.EKV.jz.map((q) => [...q]),
    };
    ekoRych = s.ekoRych;
  }

  function obnovStavUtesu(s) {
    obnovPostup(s);
    ROZD = s.ROZD;
    POC = { ...s.POC };
    BOUR = s.BOUR;
    SVIT = s.SVIT;
    TRENI = s.TRENI;
    L = { ...s.L, S: [...s.L.S] };
    Lz = { ...s.Lz, S: [...s.Lz.S] };
    Ld = { ...s.Ld, S: [...s.Ld.S] };
    Lt = s.Lt;
    DUR = s.DUR;
    mrakOd = s.mrakOd;
    UVOD = s.UVOD;
    UKAZ = s.UKAZ;
    VOLA = s.VOLA;
    DOTEK = s.DOTEK;
    while (KOR.length > s.korDelka) KOR.pop();
    KORUB = EKO.ub;
    rust();
    KUL = KOUL();
    RYBY.length = 0;
    RYBY.push(...s.RYBY);
    HEJNA.length = 0;
    HEJNA.push(...s.HEJNA);
    MUR = s.MUR;
    LOV = s.LOV;
    lovT = s.lovT;
    lovChci = s.lovChci;
    KLI = s.KLI;
    kliT = s.kliT;
    HON = s.HON;
    honT = s.honT;
    AKCE = s.AKCE;
    akceT = s.akceT;
    krytT = s.krytT;
    ZRNA.length = 0;
    ZRNA.push(...s.ZRNA);
    DROBKY.length = 0;
    DROBKY.push(...s.DROBKY);
    HOST = s.HOST;
    hostKdy = s.hostKdy;
    hostKdo = s.hostKdo;
    hostZapsat = s.hostZapsat;
    NEPO = s.NEPO;
    LAKA = s.LAKA;
    JIZVY = s.JIZVY.map((q) => [...q]);
    Object.assign(NAS, s.NAS);
    svT = s.svT;
    poT = s.poT;
    obnovKameru(s);
    T = s.T;
    TK = s.TK;
    sR = s.sR;
  }

  function obnovKameru(s) {
    Object.assign(kam, s.kam);
    setr = [...s.setr];
  }

  // Závěr filmu se odehrává už na hráčově útesu. Vymění se na střihu, který schová třpyt hladiny.
  function vymenUtes() {
    if (vymeneno || !odlozeno) return;
    vymeneno = true;
    role.clear();
    hrdina = null;
    obnovStavUtesu(odlozeno);
    udalosti.push({ typ: 'utes_vymenen', cas: celkemT });
  }

  // Póza, ve které hra ukazuje útes v místě, kde ho hráč před filmem opustil: poslední záběr do ní dojede a hra naváže
  function pozaHry() {
    const o = [OKO, VP, IVP, TGX, TGY],
      k = odlozeno ? odlozeno.kam : kam;
    kamera(k.x, k.y);
    const oko = OKO,
      cil = [-5.5 + k.x * 2.5, oko[1] - 2.5, 0],
      d = vzdal(oko, cil);
    [OKO, VP, IVP, TGX, TGY] = o;
    return { cil, azimut: Math.atan2(oko[0] - cil[0], oko[2] - cil[2]), vyska: Math.asin(2.5 / d), vzdalenost: d };
  }

  function vratUtes() {
    if (!odlozeno) return;
    const s = odlozeno;
    odlozeno = null;
    const jenKamera = vymeneno;
    vymeneno = false;
    FILM_JAS = 1;
    FILM_MISTO = null;
    FILM_HUDBA = null;
    aktivniPoza = null;
    ostreniMa = false;
    titAkt = titCil = '';
    titOp = 0;
    titFaze = 'drzi';
    hudbaAkt = hudbaCil = null;
    hudbaHlas = hudbaZaklad = 1;
    hudbaFaze = 'drzi';
    if (jenKamera) {
      obnovPostup(s);
      obnovKameru(s);
    } else obnovStavUtesu(s);
    if (typeof odZacatku == 'function') odZacatku();
    kamera();
    // hráčův útes musí být na první pohled celý
    const v0 = gl.vynechane || 0;
    for (let i = 0; i < 512 && pripravuj(); i++) if ((gl.vynechane || 0) != v0) break;
    if (typeof nadStrih == 'function') nadStrih();
  }

  // ---- příprava filmového útesu a obsazení
  let scenar = null,
    scenaI = -1,
    zaberI = -1,
    zaberAktivni = null,
    zaberPuvodni = null,
    zaberT = 0,
    celkemT = 0,
    pauza = false,
    dokonceno = false,
    aktivniPoza = null,
    aktivniOko = null,
    aktivniOstreni = 77,
    ostreniCil = 77, // bez tlumení: obraz útesu je zaostřený hned od střihu
    ostreniV = 0,
    ostreniMa = false,
    obrazPripraven = true,
    titAkt = '',
    titCil = '',
    titOp = 0,
    titFaze = 'drzi',
    hudbaAkt = null,
    hudbaCil = null,
    hudbaHlas = 1,
    hudbaZaklad = 1,
    hudbaFaze = 'drzi',
    aktivniClona = 0,
    aktivniClonaBarva = 'cerna',
    akceProvedene = null,
    cekani = null,
    role = new Map(),
    hrdina = null,
    udalosti = [],
    vZaberuBylo = {},
    mimoZaberPriStartu = {},
    lovVypadVZaberu = false,
    hrdinaUnikl = false,
    zalohaPouzita = false,
    klidneMQ = null,
    ui = null;

  const jeKlidne = () => !!(klidneMQ && klidneMQ.matches);

  function zalozFilmovyUtes(s) {
    DNU = s.vek ?? 60;
    EKO = EKO0();
    EKV = ekoVid();
    ekoRych = 1;
    BOUR = 0;
    UVOD = false;
    UKAZ = null;
    VOLA = null;
    DOTEK = null;
    LOV = null;
    lovChci = null;
    lovT = 999;
    KLI = null;
    kliT = 999;
    HON = null;
    honT = 999;
    AKCE = null;
    akceT = 999;
    krytT = 999;
    HOST = null;
    hostKdy = 1e9;
    NEPO = null;
    LAKA = null;
    ZRNA.length = 0;
    DROBKY.length = 0;
    RYBY.length = 0;
    HEJNA.length = 0;
    MUR = null;
    KORUB = 0;
    rust();
    KUL = KOUL();
    osazeni();
    if (MUR) {
      MUR.filmSkryta = true;
      MUR.zas = 40;
    }
    pripravHrdinuDruh();
    role.clear();
    hrdina = null;
    // Zajistit anthias hejno a označit hrdinu
    const h = hejnoJ('anthias');
    if (h && h.F.length) {
      const samice = h.F.find((F) => F.n == 'anthias') || h.F[0];
      nastavHrdinu(samice, s.hrdina);
    }
  }

  function nastavHrdinu(F, spec) {
    const vel = (spec && spec.velikost) || 0.78;
    F.hrdina = true;
    F.n = 'anthiasH';
    F.d = druhR('anthiasH');
    F.k = vel;
    F.kc = null;
    F.dl = 6.6 * F.d.vel * F.k;
    F.mimo = false;
    F.pryc = false;
    F.odch = false;
    hrdina = F;
    role.set('hrdina', F);
  }

  // Obloha filmu nezávisí na poloze, dni ani časovém pásmu hráče: jinak by zlaté ráno bylo v zimě tma a v létě poledne.
  // Hodiny platí pro 24. prosince 2026 ve střední Evropě (tak majitel schválil soumrak a noc). Scéna může mít jinou
  // zeměpisnou polohu, třeba kvůli slunci vysoko v poledne.
  const FILM_POLOHA = [50, 15],
    FILM_DEN = Date.UTC(2026, 11, 24);
  let filmPoloha = FILM_POLOHA;
  function filmovyCas(h, nov) {
    const t0 = FILM_DEN + (h - 1) * 36e5;
    let b = t0,
      bs = -9;
    for (let i = -15; i <= 15; i++) {
      const t = t0 + i * 864e5,
        f = mesic(new Date(t)).faze,
        s = nov ? -f : f;
      if (s > bs) {
        bs = s;
        b = t;
      }
    }
    ROZD = b - Date.now();
  }

  function aplikujSvetlo(o) {
    if (!o) return;
    if (o.jasNoci !== undefined) FILM_JAS = o.jasNoci;
    if (o.doba === 'skutecna' && odlozeno) {
      ROZD = odlozeno.ROZD;
      FILM_MISTO = null;
    } else if (typeof o.doba == 'number') {
      if (o.poloha) filmPoloha = o.poloha;
      FILM_MISTO = filmPoloha;
      filmovyCas(o.doba, o.mesic == 'nov');
    }
    if (o.pocasi !== undefined) {
      if (o.pocasi === 'skutecne' && odlozeno) POC = { ...odlozeno.POC };
      else nastavPocasi(o.pocasi, odlozeno ? odlozeno.POC : POC);
    }
    SVIT = mesNoc();
    const dur = o.prechod ?? 0.8;
    if (dur <= 0.01) {
      Ld = podobaTed();
      L = { ...Ld, S: [...Ld.S] };
      Lz = L;
      Lt = 1;
      if (typeof zadej == 'function') zadej(Ld, 0.2);
    } else {
      noveSvetlo(Math.max(0.35, dur));
    }
  }

  // Plynulá změna hudební nálady: stará nejdřív ztiší na nulu, teprve pak pustí novou.
  function aplikujHudbu(nalada) {
    if (!nalada) return;
    const n = NALADY[nalada];
    if (!n) return;
    if (hudbaCil === nalada && hudbaFaze !== 'out') return;
    if (hudbaCil === nalada && hudbaFaze === 'out' && hudbaAkt === nalada) {
      hudbaFaze = 'in';
      return;
    }
    hudbaCil = nalada;
    if (hudbaAkt === nalada) {
      hudbaFaze = hudbaHlas < 1 ? 'in' : 'drzi';
      if (hudbaFaze === 'drzi') FILM_HUDBA = { sila: n.sila, m: n.m };
      return;
    }
    if (!FILM_HUDBA || typeof FILM_HUDBA != 'object') FILM_HUDBA = { sila: hudbaZaklad * hudbaHlas, m: null };
    if (hudbaHlas > 0.001) {
      hudbaFaze = 'out';
    } else {
      hudbaHlas = 0;
      hudbaAkt = nalada;
      hudbaZaklad = n.sila;
      FILM_HUDBA = { sila: 0, m: n.m };
      hudbaFaze = n.sila > 0 ? 'in' : 'drzi';
    }
  }

  function krokHudby(dt) {
    if (!hudbaCil || !(dt > 0)) return;
    const n = NALADY[hudbaCil] || NALADY.ticho;
    const rychlost = jeKlidne() ? 2.4 : 1.5;
    if (hudbaFaze === 'out') {
      hudbaHlas = Math.max(0, hudbaHlas - dt * rychlost);
      if (!FILM_HUDBA || typeof FILM_HUDBA != 'object') FILM_HUDBA = { sila: 0, m: null };
      FILM_HUDBA.sila = hudbaZaklad * hudbaHlas;
      if (hudbaHlas <= 0.001) {
        hudbaHlas = 0;
        hudbaAkt = hudbaCil;
        hudbaZaklad = n.sila;
        FILM_HUDBA = { sila: 0, m: n.m };
        if (n.m === null) {
          hudbaFaze = 'drzi';
          if (typeof HU != 'undefined' && HU) HU.hraje = false;
        } else hudbaFaze = 'in';
      }
    } else if (hudbaFaze === 'in') {
      hudbaHlas = Math.min(1, hudbaHlas + dt * rychlost);
      if (!FILM_HUDBA || typeof FILM_HUDBA != 'object') FILM_HUDBA = { sila: 0, m: n.m };
      FILM_HUDBA.sila = hudbaZaklad * hudbaHlas;
      if (hudbaHlas >= 1) {
        hudbaHlas = 1;
        hudbaFaze = 'drzi';
        FILM_HUDBA.sila = hudbaZaklad;
      }
    } else {
      if (!FILM_HUDBA || typeof FILM_HUDBA != 'object') FILM_HUDBA = { sila: hudbaZaklad, m: n.m };
      else {
        FILM_HUDBA.sila = hudbaZaklad;
        if (FILM_HUDBA.m !== n.m) FILM_HUDBA.m = n.m;
      }
    }
  }

  // Ostření: tlumená pružina přes střih udrží ostrost bez skoku i při změně záběru.
  const ostreniBuf = [0, 0];
  function krokOstreni(cil, dt) {
    if (!Number.isFinite(cil)) return aktivniOstreni;
    if (!ostreniMa || !(dt > 0)) {
      aktivniOstreni = cil;
      ostreniV = 0;
      ostreniMa = true;
      return aktivniOstreni;
    }
    const d = Math.min(0.05, dt);
    if (typeof filmPruzina1 == 'function') {
      filmPruzina1(aktivniOstreni, ostreniV, cil, 3.2, d, ostreniBuf);
      aktivniOstreni = Math.max(FILM_KONST.near, Math.min(FILM_KONST.far, ostreniBuf[0]));
      ostreniV = ostreniBuf[1];
    } else {
      const k = 1 - Math.exp(-d * 3.2);
      aktivniOstreni += (cil - aktivniOstreni) * k;
    }
    return aktivniOstreni;
  }

  // Kamera zvíře sleduje se zpožděním: drobné cuknutí ryby s obrazem nehne
  let sledP = null,
    sledV = [0, 0, 0];
  function krokSledovani(p, dt) {
    if (!sledP || !(dt > 0)) {
      sledP = [...p];
      sledV = [0, 0, 0];
    } else
      for (let i = 0; i < 3; i++) {
        filmPruzina1(sledP[i], sledV[i], p[i], 2.2, Math.min(0.05, dt), ostreniBuf);
        sledP[i] = ostreniBuf[0];
        sledV[i] = ostreniBuf[1];
      }
    return sledP;
  }

  // Titulky: starý text nejdřív zmizí, nový se pak objeví; nikdy se nepřepnou natvrdo.
  function aplikujTitulek() {
    if (!ui || !ui.tit) return;
    if (ui.tit.textContent !== titAkt) {
      ui.tit.textContent = titAkt;
      // název filmu je velký uprostřed obrazu, ostatní texty jsou titulky dole
      if (titAkt) ui.tit.classList.toggle('nazev', !!(zaberAktivni && zaberAktivni.nazevFilmu));
    }
    if (ui.tit.style) ui.tit.style.opacity = titOp.toFixed(3);
  }
  function nastavTitulek(text) {
    text = text || '';
    if (text === titCil && titFaze !== 'out') return;
    titCil = text;
    if (text === titAkt && titFaze !== 'out') {
      if (titOp < 1 && text) titFaze = 'in';
      return;
    }
    if (titOp > 0.001 && titAkt !== '') {
      titFaze = 'out';
    } else {
      titAkt = text;
      titOp = 0;
      titFaze = text ? 'in' : 'drzi';
    }
    aplikujTitulek();
  }
  function krokTitulku(dt) {
    if (!(dt > 0)) return;
    const krok = dt / (jeKlidne() ? 0.12 : 0.35);
    if (titFaze === 'out') {
      titOp = Math.max(0, titOp - krok);
      if (titOp <= 0.001) {
        titOp = 0;
        titAkt = titCil;
        titFaze = titAkt ? 'in' : 'drzi';
      }
      aplikujTitulek();
    } else if (titFaze === 'in') {
      titOp = Math.min(1, titOp + krok);
      if (titOp >= 1) {
        titOp = 1;
        titFaze = 'drzi';
      }
      aplikujTitulek();
    }
  }

  function videtRoli(F) {
    if (!F) return false;
    if (F.had) return typeof vObraze == 'function' ? vObraze(F.hl, 0.95) : false;
    return !F.mimo && typeof vidiSe == 'function' && vidiSe(F);
  }

  // Před dalším střihem nechá herce doplavat tam, kam ho příští záběr potřebuje,
  // aby se ve viditelném obrazu neobjevil skokem.
  function predstihniDalsiZaber() {
    const sc = scenar && scenar.sceny[scenaI];
    if (!sc || !zaberPuvodni || zaberAktivni !== zaberPuvodni) return;
    const dalsi = sc.zabery[zaberI + 1];
    if (!dalsi || !dalsi.akce) return;
    for (const a of dalsi.akce) {
      if (!a || a.v > 0.05) continue;
      if (a.typ == 'ukryt' || a.typ == 'pozice') {
        const F = najdiRoli(a.role);
        if (!F || F.had || F.mimo) continue;
        const c = najdiVolno(a.cil ?? a.bod, F.dl * 0.4);
        if (vzdal(F.p, c) > 4) {
          F.filmCil = c;
          F.filmRych = Math.max(F.filmRych || F.rych || 5, 7);
          F.filmUkryt = false;
          F.filmChveni = 0;
        }
      } else if (a.typ == 'lov' && a.bod) {
        const K = a.korist ? najdiRoli(a.korist) : null;
        const unikne = a.unikne ? najdiRoli(a.unikne) : null;
        if (K && !K.had && vzdal(K.p, a.bod) > 8) {
          K.filmCil = [...a.bod];
          K.filmRych = (K.rych || 6) * 1.3;
        }
        if (unikne && !unikne.had) {
          const vedle = [a.bod[0] - 1.4, a.bod[1] + 1.1, a.bod[2] + 0.5];
          if (vzdal(unikne.p, vedle) > 8) {
            unikne.filmCil = vedle;
            unikne.filmRych = (unikne.rych || 6) * 1.3;
          }
        }
      }
    }
  }

  // Uvidí současný záběr rybu v bodě p na začátku nebo na konci své jízdy?
  function videtVJizde(p, dl) {
    const k = zaberPuvodni.kamera,
      ted = aktivniPoza;
    const vidi = [k.od, k.do].some((q) => {
      if (!q || q == 'hra') return false;
      postavKameru(q);
      const l = vzdal(OKO, p);
      return l < dl * 2 || vidiSe({ p, dl }) || vObraze(p, 1 + dl / l / TGY);
    });
    postavKameru(ted);
    return vidi;
  }

  // Záběr s volno: true chce před kamerou jen své herce: ostatní velké ryby odplavou stranou, dokud takové záběry trvají.
  // Přesune se na střihu, kdy to není vidět; kdyby odplouvala, protáhla by se nejdřív celým obrazem.
  function uvolniVyhled(volno) {
    const herci = new Set(role.values()),
      c = aktivniPoza.cil;
    let i = 0;
    for (const F of RYBY) {
      if (!volno) {
        if (F.filmPryc) F.filmPryc = F.filmCil = null;
        continue;
      }
      if (herci.has(F) || F.filmPase || F.doma || F.cist || F.mimo) continue;
      // odklizená z minulého záběru zůstane, kde je, jen když nestojí před tou novou kamerou
      if (F.filmPryc ? !videtVJizde(F.p, F.dl) : F.filmCil) continue;
      const strana = F.p[0] < c[0] + 4 ? -1 : 1,
        misto = (s, d) =>
          najdiVolno([c[0] + s * (38 + (i % 4) * 5 + d), c[1] + ((i % 3) - 1) * 12, 26 - (i % 2) * 8], F.dl),
        kam = [misto(strana, 0), misto(-strana, 0), misto(strana, 40), misto(-strana, 40)],
        cil = kam.find((p) => !videtVJizde(p, F.dl)) || kam[0];
      i++;
      F.filmPryc = true;
      F.filmCil = cil;
      F.filmRych = Math.max(F.rych || 5, 7);
      F.p = [...cil];
    }
  }

  function krokNavedeni() {
    for (const F of role.values()) {
      if (!F || !F.filmDo || !F.filmCil) continue;
      const zb = F.filmDo.map((v, i) => v - F.p[i]),
        l = Math.hypot(...zb),
        dal = F.cv ? F.filmRych / 1.6 : F.dl * 0.6 + 4, // ryba z hejna zrychluje se vzdáleností cíle, ostatní drží zadanou rychlost
        k = Math.min(1, dal / (l || 1));
      F.filmCil = F.p.map((v, i) => v + zb[i] * k);
      if (k == 1) F.filmDo = null;
    }
  }

  // Místo k pastvě za bodem p: kam až se ryba tělem vejde (stuj) a nejbližší povrch skály před ní (bod)
  function naSkale(p, dl) {
    const stuj = [...p],
      r = dl * 0.7 + 0.6; // blíž ke skále se ryba při plavání sama nepustí
    for (let i = 0; i < 80 && odstup(...stuj) > r; i++) stuj[2] -= Math.max(0.25, (odstup(...stuj) - r) * 0.6);
    const bod = [...stuj];
    for (let k = 0; k < 6 && odstup(...bod) > 0.3; k++) {
      const o = odstup(...bod),
        g = norm([0, 1, 2].map((i) => odstup(...bod.map((v, j) => v + (i == j ? 0.4 : 0))) - o));
      for (let i = 0; i < 3; i++) bod[i] -= g[i] * o;
    }
    return { stuj, bod };
  }
  // Pasoucí se ryba oplave jedno určené místo za druhým. Ke každému se nejdřív postaví ze strany, takže je při soustu
  // vidět z boku; bez vedení by zůstala viset u prvního kamene nebo odplavala, kam sama chce.
  function krokPastvy() {
    for (const F of role.values()) {
      const P = F && F.filmPase;
      if (!P || F.utek) continue;
      if (F.filmPaseI >= 0) {
        const c = P[F.filmPaseI].bod;
        if (F.filmCil) {
          if (vzdal(F.filmCil, F.p) > F.dl * 0.6 + 1.6) continue;
          F.filmCil = null;
          F.cil = c;
          F.pase = true;
          F.jite = 0;
          F.lhuta = 6;
          continue;
        }
        if (F.pase && F.cil === c) continue;
      }
      F.filmPaseI = (F.filmPaseI + 1) % P.length;
      const { stuj, bod } = P[F.filmPaseI],
        vedle = [stuj[0] + (F.p[0] < bod[0] ? -0.5 : 0.5) * F.dl, stuj[1], stuj[2]];
      F.filmCil = odstup(...vedle) > F.dl * 0.3 ? vedle : stuj;
      F.filmRych = F.rych * 0.75;
    }
  }

  // Najde volný bod ve vodě co nejblíže p
  function najdiVolno(p, minOdstup = 3.5) {
    if (odstup(...p) >= minOdstup) return [...p];
    let b = [...p],
      bo = odstup(...p);
    for (let r = 2; r <= 14; r += 3) {
      for (const d of [
        [0, 0, 1],
        [-1, 0, 0.5],
        [1, 0, 0.5],
        [0, 1, 0.5],
        [0, -1, 0.5],
        [-1, 0.4, 1],
        [1, 0.4, 1],
      ]) {
        const q = [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r],
          o = odstup(...q);
        if (o > bo) {
          bo = o;
          b = q;
          if (bo >= minOdstup) return b;
        }
      }
    }
    return b;
  }

  // Nastaví kameru na pózu (používá se před umístěním obsazení i v každém snímku)
  function aplikujPozuNaKameru(poza) {
    postavKameru(poza);
    if (ostreniMa && typeof OSTRE != 'undefined') OSTRE = aktivniOstreni;
    // Mřížka obrazů hry se ve filmu nepoužívá (film-picture.js), jen se drží poblíž
    kam.x = kam.cx = SLOUPY.reduce((a, b) => (Math.abs(b - (OKO[0] + 4) / 17) < Math.abs(a - (OKO[0] + 4) / 17) ? b : a));
    kam.y = kam.cy = RADY.reduce((a, b) => (Math.abs(b - poza.cil[1] + 3) < Math.abs(a - poza.cil[1] + 3) ? b : a));
  }
  function postavKameru(poza) {
    const a = cv.width / Math.max(1, cv.height),
      f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    OKO = pozaOko(poza, poza.cil);
    const v = pohled(OKO, poza.cil),
      p = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      p[c] *= PRES[0];
      p[c + 1] *= PRES[1];
    }
    VP = mul(p, v);
    IVP = inv(VP);
  }

  // Vypočte bod mimo záběr aktuální kamery (VP/OKO) ze zvolené strany
  function bodMimoZaber(cil, strana, F) {
    const sm = norm(OKO.map((v, i) => cil[i] - v)),
      vpravo = norm(cross(sm, [0, 1, 0])),
      nahoru = cross(vpravo, sm),
      hl = Math.max(12, dot(cil.map((v, i) => v - OKO[i]), sm)),
      sir = TGX * hl,
      vys = TGY * hl,
      rezerva = Math.min(5, (F ? F.dl : 5) * 0.55) + 1.5;
    let posunV = [0, 0, 0];
    if (strana == 'vlevo') posunV = vpravo.map((v) => -v * (sir + rezerva));
    else if (strana == 'vpravo') posunV = vpravo.map((v) => v * (sir + rezerva));
    else if (strana == 'nahore') posunV = nahoru.map((v) => v * (vys + rezerva));
    else if (strana == 'dole') posunV = nahoru.map((v) => -v * (vys + rezerva));
    else posunV = sm.map((v) => v * (rezerva * 2));
    let p = najdiVolno([cil[0] + posunV[0], cil[1] + posunV[1], cil[2] + posunV[2]], (F ? F.dl : 4) * 0.6);
    // Pokud by volný bod přece jen vykukoval do obrazu, posunout ho ještě kousek dál za okraj
    const test = { p };
    for (let k = 0; k < 5 && vidiSe(test); k++) {
      p = [p[0] + posunV[0] * 0.15, p[1] + posunV[1] * 0.15, p[2] + posunV[2] * 0.15];
      test.p = p;
    }
    return p;
  }

  function ziskejNeboZaloz(spec) {
    if (spec.hrdina || spec.role == 'hrdina') {
      if (!hrdina) {
        const h = hejnoJ('anthias');
        if (h && h.F.length) nastavHrdinu(h.F[0], scenar && scenar.hrdina);
        else {
          const F = nova('anthiasH', { maly: false, rych: 6 });
          nastavHrdinu(F, scenar && scenar.hrdina);
          RYBY.push(F);
        }
      }
      return hrdina;
    }
    if (role.has(spec.role)) {
      const ex = role.get(spec.role);
      if (ex && !ex.snedena) return ex;
    }
    if (spec.druh == 'murena') {
      const d = spec.dira ?? 0;
      if (!MUR || MUR.i != d) MUR = murNova(Math.min(d, DIRY.length - 1));
      MUR.stav = 'dira';
      MUR.zas = 0;
      MUR.klid = 0;
      MUR.mt = 999;
      MUR.filmSkryta = false;
      role.set(spec.role, MUR);
      return MUR;
    }
    if (spec.druh == 'anthias' || spec.druh == 'drobna' || spec.druh == 'bleskova') {
      const h = hejnoJ(spec.druh);
      if (h) {
        const pouzite = new Set(role.values());
        let F = h.F.find((G) => !G.hrdina && !G.snedena && !G.pryc && !pouzite.has(G) && G.n == spec.druh);
        if (!F) {
          F = hejnuNova(h, spec.druh);
          h.F.push(F);
        }
        if (spec.velikost) {
          F.k = spec.velikost;
          F.dl = 6.6 * F.d.vel * F.k;
        }
        role.set(spec.role, F);
        return F;
      }
    }
    const pouzite = new Set(role.values());
    let F = RYBY.find((G) => G.n == spec.druh && !pouzite.has(G));
    if (!F) {
      const drav = ['kanic', 'perutyn', 'kranas'].includes(spec.druh) ? 1 : 0;
      F = nova(spec.druh, {
        drav,
        rych: drav ? (spec.druh == 'perutyn' ? 3.4 : spec.druh == 'kranas' ? 14 : 5) : 4.8,
        k: spec.velikost || 1,
      });
      RYBY.push(F);
    }
    role.set(spec.role, F);
    return F;
  }

  // Kdo v nové scéně nehraje, přestane plnit úkoly z té předchozí, jinak by bodlok pásl skálu dál před kamerou i v dramatu
  function propustObsazeni(sc) {
    if (HOST && HOST.draha) HOST = null; // manta doplula se svou scénou, do další už nepatří
    const hraje = new Set([sc, ...sc.zabery].flatMap((x) => (x.obsazeni || []).map((o) => o.role)));
    for (const [r, F] of [...role]) {
      if (r == 'hrdina' || hraje.has(r)) continue;
      role.delete(r);
      if (F && !F.had) {
        F.filmCil = F.filmDo = F.filmPase = null;
        F.filmUkryt = false;
      }
    }
  }

  function umistiObsazeni(seznam) {
    if (!seznam || !seznam.length) return;
    for (const o of seznam) {
      const F = ziskejNeboZaloz(o);
      if (!F) continue;
      if (F.had) {
        const D = DIRY[F.i];
        F.stav = 'dira';
        F.zas = 0;
        F.klid = 0;
        F.mt = 999;
        F.hl = posun(posun(D.p, D.n, 6), D.g, 9);
        F.f = [...D.g];
        F.ST = murOblouk(F, D);
        murTelo(F, F.ST, 0);
        continue;
      }
      F.mimo = false;
      F.odch = false;
      F.pryc = false;
      F.ukr = null;
      F.usnul = false;
      F.spi = 0;
      F.utek = null;
      F.chycen = false;
      F.filmCil = F.filmDo = null;
      F.filmPase = null;
      F.filmUkryt = false;
      F.filmChveni = 0;
      priprav(F);
      const cil = o.bod || (aktivniPoza ? aktivniPoza.cil : [0, 0, 20]);
      if (o.mimoZaber) {
        F.p = bodMimoZaber(cil, o.mimoZaber, F);
        const sm = norm(cil.map((v, i) => v - F.p[i]));
        F.f = sm;
        F.yaw = F.vy = Math.atan2(sm[2], sm[0]);
        F.pit = F.vp = Math.asin(mez(-0.4, 0.4, sm[1]));
        F.v = F.rych;
        F.dr = [0, 0, 0];
        if (F.cv) F.cv = sm.map((v) => v * F.rych);
        mimoZaberPriStartu[o.role] = !vidiSe(F);
      } else if (o.bod) {
        F.p = najdiVolno(o.bod, F.dl * 0.5);
        F.v = F.rych * 0.6;
        F.dr = [0, 0, 0];
        natoc(F, o.smer);
      }
      matice(F);
    }
  }

  // Otočí zvíře při střihu, aby v záběru rovnou plulo správným směrem
  function natoc(F, smer) {
    if (!smer) return;
    F.f = norm(smer);
    F.yaw = F.vy = Math.atan2(F.f[2], F.f[0]);
    F.pit = F.vp = Math.asin(mez(-0.4, 0.4, F.f[1]));
    F.om = F.pr = 0;
    if (F.cv) F.cv = F.f.map((v) => v * F.rych);
  }

  function najdiRoli(jmeno) {
    if (!jmeno) return null;
    if (jmeno == 'manta' || jmeno == 'zelva') return HOST && HOST.kdo == jmeno ? HOST : null;
    if (jmeno == 'murena') return MUR;
    if (role.has(jmeno)) return role.get(jmeno);
    return RYBY.find((F) => F.n == jmeno && !F.odch) || null;
  }

  // ---- spouštění akcí ze scénáře
  function provedAkci(a, priCut = false) {
    if (a.typ == 'hejno') {
      const h = hejnoJ(a.druh);
      if (!h) return;
      if (a.cil) {
        h.filmCil = [...a.cil];
        h.w = [...a.cil];
        h.t = 20;
        if (!h.V || vzdal(h.V.p, a.cil) > (a.hned && priCut ? 1 : 35)) {
          let videt = false;
          if (!priCut && FILM_BEZI) for (const F of h.F) if (videtRoli(F)) { videt = true; break; }
          if (!videt) {
            h.c = [...a.cil];
            if (h.V) {
              h.V.p = [...a.cil];
              natoc(h.V, a.smer);
            }
            for (const F of h.F)
              if (!F.hrdina && !role.has('obet') && F !== role.get('obet')) {
                F.p = najdiVolno([a.cil[0] + F.of[0], a.cil[1] + F.of[1], a.cil[2] + F.of[2]], 2.5);
                natoc(F, a.smer);
                F.mimo = false;
              }
          }
        }
      }
      if (a.rozptyl !== undefined) h.filmRozptyl = a.rozptyl;
      if (a.bezSpanku !== undefined) h.filmBezSpanku = !!a.bezSpanku;
      h.kryt = null;
      return;
    }
    if (a.typ == 'naved') {
      const F = najdiRoli(a.role);
      if (!F || F.had) return;
      F.filmPase = null;
      // plynule: ryba míří vždy jen kousek před sebe po přímce k cíli, takže celou cestu klidně pluje
      F.filmDo = a.plynule ? [...a.cil] : null;
      F.filmCil = a.plynule ? [...F.p] : [...a.cil];
      F.filmRych = a.rychlost || F.rych;
      F.filmUkryt = false;
      F.filmChveni = 0;
      F.ukr = null;
      F.usnul = false;
      F.mimo = false;
      F.odch = false;
      return;
    }
    if (a.typ == 'paseni') {
      const F = najdiRoli(a.role);
      if (!F || F.had) return;
      F.filmCil = null;
      F.ukr = null;
      F.usnul = false;
      F.filmPase = a.body.map((p) => naSkale(p, F.dl));
      F.filmPaseI = -1;
      return;
    }
    if (a.typ == 'ukryt') {
      const F = najdiRoli(a.role);
      if (!F || F.had) return;
      const c = najdiVolno(a.cil, F.dl * 0.4);
      if (vzdal(F.p, c) > (priCut ? 1 : 12) && (priCut || !videtRoli(F))) {
        F.p = [...c];
        F.v = 0;
        F.dr = [0, 0, 0];
        if (F.cv) F.cv = [0, 0, 0];
        F.ujizd = null;
        F.yaw = F.vy = 0.35;
        F.pit = F.vp = F.om = 0;
      }
      F.filmCil = c;
      F.filmUkryt = true;
      F.filmChveni = a.chveni || 0;
      F.utek = null;
      F.mimo = false;
      return;
    }
    if (a.typ == 'pozice') {
      const F = najdiRoli(a.role);
      if (!F || F.had) return;
      const c = najdiVolno(a.bod || a.cil, F.dl * 0.5);
      if (priCut || !videtRoli(F)) {
        F.p = c;
        F.mimo = false;
        natoc(F, a.smer);
        matice(F);
      } else {
        F.filmCil = c;
        F.filmRych = Math.max(F.filmRych || F.rych || 5, 6);
        F.filmUkryt = false;
        F.mimo = false;
      }
      return;
    }
    if (a.typ == 'lov') {
      const D = a.dravec == 'murena' ? MUR : najdiRoli(a.dravec) || RYBY.find((F) => F.n == a.dravec);
      const K = a.korist ? najdiRoli(a.korist) : null;
      const unikne = a.unikne ? najdiRoli(a.unikne) : null;
      if (!D) return;
      if (LOV) lovKonec(0);
      if (D.had) {
        D.stav = 'dira';
        D.zas = 0;
        D.klid = 0;
        D.mt = 999;
      }
      if (K && a.bod) {
        K.filmCil = [...a.bod];
        K.filmRych = (K.rych || 6) * 1.3;
        // Aby byl výpad murény spolehlivě v záběru, přiblížíme kořist k bodu lovu, pokud byla daleko
        if (vzdal(K.p, a.bod) > 10 && (priCut || !videtRoli(K))) K.p = najdiVolno(a.bod, 2.5);
      }
      if (unikne && a.bod) {
        const vedle = [a.bod[0] - 1.4, a.bod[1] + 1.1, a.bod[2] + 0.5];
        if (vzdal(unikne.p, vedle) > 10 && (priCut || !videtRoli(unikne))) unikne.p = najdiVolno(vedle, 2.5);
        unikne.filmCil = vedle;
      }
      const uspech = K && K.hrdina ? false : !!a.uspech;
      lovZacni(a.dravec, {
        D,
        K: K || undefined,
        h: K && K.hejno ? K.hejno : undefined,
        uspech,
        misto: a.bod ? [...a.bod] : undefined,
        unikne,
        film: true,
      });
      udalosti.push({ typ: 'lov_start', dravec: a.dravec, uspech, cas: celkemT });
      return;
    }
    if (a.typ == 'rozprskni') {
      const h = hejnoJ(a.druh);
      if (!h) return;
      h.filmCil = null;
      h.filmRozptyl = null;
      for (const F of h.F)
        if (!F.hrdina) {
          F.filmCil = null;
          F.filmUkryt = false;
        }
      lekni(h, a.od, 1);
      udalosti.push({ typ: 'rozprskni', druh: a.druh, cas: celkemT });
      return;
    }
    if (a.typ == 'cisteni') {
      const F = a.klient ? najdiRoli(a.klient) : null;
      if (F && a.kde) {
        // čištění podle scénáře; hned = klient už při střihu stojí u stanice
        F.filmCil = F.filmDo = null;
        if (!KLI || KLI.F !== F) cisteniZacni(F, 600);
        KLI.yaw = a.yaw ?? KLI.yaw;
        if (a.hned && priCut) {
          F.p = kStanici(F);
          natoc(F, [Math.cos(KLI.yaw), 0.08, Math.sin(KLI.yaw)]);
          F.dr = [0, 0, 0];
          F.v = 0.3;
          matice(F);
          KLI.tam = true;
        }
        cisteniFilm(a.kde);
        return;
      }
      if (F && typeof cisteniZacni == 'function') {
        if (STAN && vzdal(F.p, STAN.p) > 45) {
          const c = najdiVolno(posun(STAN.p, STAN.n, 16), F.dl * 0.6);
          if (priCut || !videtRoli(F)) F.p = c;
          else {
            F.filmCil = c;
            F.filmRych = Math.max(F.filmRych || F.rych || 5, 6);
          }
        }
        cisteniZacni(F, a.doba || 20);
      }
      return;
    }
    if (a.typ == 'host') {
      if (typeof hostZacni == 'function') {
        hostZacni(a.kdo, { draha: a.draha, doba: a.doba, tise: a.tise });
        udalosti.push({ typ: 'host_start', kdo: a.kdo, cas: celkemT });
      }
      return;
    }
    if (a.typ == 'zalez') {
      const F = najdiRoli(a.role);
      if (F && F.had) F.filmSkryta = true;
      return;
    }
    if (a.typ == 'mrak') mrakOd = T;
  }

  // ---- vyhodnocení podmínky čekání s limitem
  function splnenoCekani(q) {
    if (q.co == 'v_zaberu') {
      const F = najdiRoli(q.role);
      return !!(F && !F.mimo && vidiSe(F));
    }
    if (q.co == 'lov_vypad') {
      const f = LOV && (LOV.vypadByl || LOV.faze == 'vypad' || LOV.faze == 'stisk' || LOV.faze == 'polyka' || LOV.faze == 'zpet');
      if (!f) return false;
      const p = LOV.D.had ? LOV.D.hl : LOV.D.p;
      return vObraze(p, 0.95);
    }
    if (q.co == 'lov_hotovo') {
      return !!(LOV && (LOV.faze == 'stisk' || LOV.faze == 'polyka' || LOV.faze == 'zpet' || LOV.faze == 'mimo'));
    }
    if (q.co == 'host_v_zaberu') {
      return !!(HOST && HOST.kdo == q.role && vObraze(HOST.p, 0.95));
    }
    if (q.co == 'cisteni') {
      return !!(KLI && KLI.tam && vObraze(KLI.F.p, 0.95));
    }
    if (q.co == 'blizko') {
      const F = najdiRoli(q.role);
      return !!(F && !F.mimo && vzdal(F.p, q.bod) <= q.vzdalenost);
    }
    return true;
  }

  // ---- titulky (včetně {N} stáří hráčova útesu a českého skloňování)
  function sestavTitulek(z) {
    const vekHrace = odlozeno ? odlozeno.DNU : DNU;
    let t = vekHrace <= 0 && z.titulekBezUtesu ? preloz(z.titulekBezUtesu) : preloz(z.titulek);
    if (!t) return '';
    if (t.includes('{N}')) {
      const sklon = (FILM_TEXTY[jazyk()] || FILM_TEXTY.cs).den(vekHrace);
      t = t.replace(/\{N\}\s*(?:dní|dny|den|days|day)/g, `${vekHrace} ${sklon}`).replace(/\{N\}/g, String(vekHrace));
    }
    return t;
  }

  // Titulek může přijít až v průběhu záběru (titulekOd) a skončit před jeho koncem (titulekDo), v sekundách
  function titulekTed() {
    const z = zaberAktivni;
    if (!z || zaberT < (z.titulekOd ?? 0) || zaberT >= (z.titulekDo ?? 1e9)) return '';
    return sestavTitulek(z);
  }

  // ---- řízení scén a záběrů
  function spustScenu(index) {
    if (!scenar || index >= scenar.sceny.length) return dokonciFilm();
    if (LOV) lovKonec(0);
    scenaI = index;
    if (KLI && KLI.film) {
      KLI.F.klient = false;
      KLI = null;
    }
    let sc = scenar.sceny[scenaI];
    if (sc.tvujUtes) {
      vymenUtes();
      const hra = pozaHry();
      sc = klon(sc);
      for (const { kamera: k } of sc.zabery.flatMap((z) => (z.cekej && z.cekej.zaloha ? [z, z.cekej.zaloha] : [z])))
        for (const q of ['od', 'do']) if (k && k[q] == 'hra') k[q] = hra;
      scenar.sceny[scenaI] = sc;
    }
    FILM_JAS = sc.jasNoci ?? 1;
    filmPoloha = FILM_POLOHA;
    aplikujSvetlo(sc);
    udalosti.push({ typ: 'scena', id: sc.id, index: scenaI, cas: celkemT });
    // Před umístěním obsazení scény nastavit kameru na první záběr, aby mimoZaber platil přesně pro něj
    const prvni = sc.zabery[0];
    if (prvni && prvni.kamera && prvni.kamera.od) {
      aktivniPoza = prvni.kamera.od;
      aplikujPozuNaKameru(aktivniPoza);
    }
    propustObsazeni(sc);
    umistiObsazeni(sc.obsazeni);
    spustZaber(0);
  }

  function spustZaber(index, nahradni = null) {
    const sc = scenar.sceny[scenaI];
    if (!nahradni && index >= sc.zabery.length) return spustScenu(scenaI + 1);
    if (!nahradni) {
      zaberI = index;
      zaberPuvodni = sc.zabery[zaberI];
      zaberAktivni = zaberPuvodni;
    } else {
      zaberAktivni = nahradni;
    }
    zaberT = 0;
    akceProvedene = new Set();
    cekani =
      !nahradni && zaberAktivni.cekej
        ? { spec: zaberAktivni.cekej, cekano: 0, splneno: false }
        : null;
    if (zaberAktivni.svetlo) aplikujSvetlo(zaberAktivni.svetlo);
    if (zaberAktivni.hudba) aplikujHudbu(zaberAktivni.hudba);
    // První vyhodnocení kamery ještě před umístěním obsazení záběru
    const kamVysl = kameraAdapter.vyhodnot(zaberVJizde(0), 0, {
      dt: 0,
      casZaberu: 0,
      prvni: scenaI === 0 && zaberI === 0 && !nahradni,
      subjekt: null,
      ostriNa: null,
      pomer: cv.width / Math.max(1, cv.height),
      klidne: jeKlidne(),
    });
    aktivniPoza = kamVysl.poza;
    aktivniOko = kamVysl.oko;
    ostreniCil = kamVysl.ostrost;
    if (!ostreniMa) {
      aktivniOstreni = kamVysl.ostrost;
      ostreniV = 0;
      ostreniMa = true;
    }
    aktivniClona = kamVysl.clona;
    aktivniClonaBarva = kamVysl.clonaBarva;
    // plynulé pokračování jízdy není střih: obrazy útesu se dál vyměňují prolnutím
    const pokracuje = navazuje(zaberAktivni) && zaberI > 0 && !jeKlidne();
    aplikujPozuNaKameru(aktivniPoza);
    if (zaberAktivni.obsazeni) umistiObsazeni(zaberAktivni.obsazeni);
    uvolniVyhled(!!(zaberPuvodni && zaberPuvodni.volno));
    predstihniDalsiZaber();
    // Akce v čase 0 spustíme hned
    spustAkceDo(0, true);
    // Záběr, který sleduje zvíře, se postaví podle toho, kde zvíře po střihu opravdu je
    const sleduje = najdiRoli((zaberAktivni.kamera || {}).subjekt);
    sledP = null;
    if (sleduje) {
      const v = kameraAdapter.vyhodnot(zaberVJizde(0), 0, {
        dt: 0,
        casZaberu: 0,
        prvni: scenaI === 0 && zaberI === 0 && !nahradni,
        subjekt: krokSledovani(sleduje.had ? sleduje.hl : sleduje.p, 0),
        ostriNa: null,
        pomer: cv.width / Math.max(1, cv.height),
        klidne: jeKlidne(),
      });
      aktivniPoza = v.poza;
      aktivniOko = v.oko;
      ostreniCil = v.ostrost;
      aplikujPozuNaKameru(aktivniPoza);
    }
    obrazPripraven = pokracuje || FILM_OBRAZ.strih();
    if (!pokracuje && typeof nadStrih == 'function') nadStrih();
    aktualizujUI();
    udalosti.push({
      typ: nahradni ? 'zaloha' : 'zaber',
      id: zaberPuvodni ? zaberPuvodni.id : '',
      cas: celkemT,
    });
  }

  function spustAkceDo(t, priCut = false) {
    const ak = zaberAktivni && zaberAktivni.akce;
    if (!ak) return;
    for (let i = 0; i < ak.length; i++) {
      if (!akceProvedene.has(i) && t >= ak[i].v) {
        akceProvedene.add(i);
        provedAkci(ak[i], priCut);
      }
    }
  }

  function sledujTelemetrii() {
    for (const [jmeno, F] of role.entries()) {
      if (F && !F.mimo && (F.had ? vObraze(F.hl, 0.95) : vidiSe(F))) vZaberuBylo[jmeno] = true;
    }
    if (HOST && vObraze(HOST.p, 0.95)) vZaberuBylo[HOST.kdo] = true;
    if (LOV && (LOV.vypadByl || LOV.faze == 'vypad' || LOV.faze == 'stisk' || LOV.faze == 'zpet')) {
      const p = LOV.D.had ? LOV.D.hl : LOV.D.p;
      if (vObraze(p, 0.95)) lovVypadVZaberu = true;
      if (LOV.unikne && LOV.unikne.hrdina && LOV.unikne.utek) hrdinaUnikl = true;
      if (LOV.faze == 'stisk' && zaberAktivni && zaberAktivni.hudba == 'vrchol') {
        aplikujHudbu('ticho'); // na úderu hudba plynule utichne (žádné ostré uříznutí)
      }
    }
    if (hrdina && hrdina.utek) hrdinaUnikl = true;
  }

  // ---- krok režiséra z hlavní smyčky (vrací časové měřítko pro simulaci: 0 = pauza)
  function krokFilmu(dt) {
    if (!FILM_BEZI || !zaberAktivni) return 1;
    if (pauza) return 0;
    const realDt = Math.min(0.05, Math.max(0, dt));
    zaberT += realDt;
    celkemT += realDt;
    if (ui && ui.tip && !ui.tip.hidden && celkemT > TIP_S) ui.tip.hidden = true;
    spustAkceDo(zaberT, false);
    nastavTitulek(titulekTed());
    krokTitulku(realDt);
    krokHudby(realDt);

    // Vyhodnocení kamery přes jediný adaptér (#63 nebo záložní)
    const kSpec = zaberAktivni.kamera || {},
      sub = kSpec.subjekt ? najdiRoli(kSpec.subjekt) : null,
      ost = Array.isArray(kSpec.ostriNa)
        ? kSpec.ostriNa
        : typeof kSpec.ostriNa == 'string'
          ? najdiRoli(kSpec.ostriNa)
          : null,
      u = zaberT / Math.max(0.01, zaberAktivni.sekund);
    const kamVysl = kameraAdapter.vyhodnot(zaberVJizde(u), u, {
      dt: realDt,
      casZaberu: zaberT,
      prvni: scenaI === 0 && zaberI === 0 && zaberAktivni === zaberPuvodni,
      subjekt: sub ? krokSledovani(sub.had ? sub.hl : sub.p, realDt) : null,
      ostriNa: Array.isArray(ost) ? ost : ost ? (ost.had ? ost.hl : ost.p) : null,
      pomer: cv.width / Math.max(1, cv.height),
      klidne: jeKlidne(),
    });
    aktivniPoza = kamVysl.poza;
    aktivniOko = kamVysl.oko;
    ostreniCil = kamVysl.ostrost;
    aktivniOstreni = krokOstreni(kamVysl.ostrost, realDt);
    kamVysl.ostrost = aktivniOstreni;
    aktivniClona = kamVysl.clona;
    aktivniClonaBarva = kamVysl.clonaBarva;
    aplikujPozuNaKameru(aktivniPoza);
    krokPastvy();
    krokNavedeni();
    sledujTelemetrii();

    // Čekání na akci s časovým limitem -> přepnutí na záložní záběr
    if (cekani && !cekani.splneno) {
      if (splnenoCekani(cekani.spec)) {
        cekani.splneno = true;
        udalosti.push({ typ: 'cekani_ok', co: cekani.spec.co, cas: celkemT });
      } else {
        cekani.cekano += realDt;
        if (cekani.cekano >= cekani.spec.limit) {
          zalohaPouzita = true;
          const zal = cekani.spec.zaloha;
          cekani = null;
          spustZaber(zaberI, zal);
          return 1;
        }
      }
    }

    aktualizujClonu();
    if (zaberT >= zaberAktivni.sekund) {
      spustZaber(zaberI + 1);
    }
    return kamVysl.cas || 1;
  }

  // ---- uživatelské rozhraní filmu (přístupné, klávesnice, bezpečné pro iPhone Duo, reduced motion)
  const UI_CSS = `#film-ui{position:fixed;inset:0;z-index:9;pointer-events:none;color:#eef8fa;font:15px/21px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;user-select:none}
html[data-rezim=film] body{cursor:default}
html[data-film-kurzor="0"] body{cursor:none}
html[data-rezim=film] :is(#volna-kamera,#bok-skr,#vyzkum-panel,#vyzkum-osa,#creature-card){display:none!important}
.duo #film-ui{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#film-clona{position:absolute;inset:0;background:#020d15;opacity:0;pointer-events:none;transition:opacity .12s linear}
#film-clona[data-barva="bila"]{background:#eef7fb}
/* na Duu je útes vidět i pod ovládáním Safari, mimo okno stránky: stmívat se musí celé plátno, jinak tam zůstane svítit pruh */
.duo :is(#film-clona,#film-zpet){position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}
#film-tit{position:absolute;left:max(20px,env(safe-area-inset-left));right:max(20px,env(safe-area-inset-right));bottom:max(82px,calc(env(safe-area-inset-bottom) + 74px));text-align:center;font-size:clamp(16px,2.4vw,22px);line-height:1.38;font-weight:500;text-shadow:0 2px 12px rgba(0,8,16,.92),0 1px 3px rgba(0,0,0,.95);white-space:pre-line;pointer-events:none}
#film-tit:empty{display:none}
#film-zpet{position:fixed;inset:0;z-index:10;background:#cfe6ee;pointer-events:none;animation:film-zpet .26s ease-in both}
#film-zpet.pryc{opacity:0;animation:none;transition:opacity 1s ease-out}
@keyframes film-zpet{from{opacity:0}}
#film-ovl{position:absolute;left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:8px;pointer-events:none}
#film-tit.nazev{bottom:auto;top:26%;font-size:clamp(30px,6.4vw,58px);line-height:1.12;font-weight:600;letter-spacing:.01em;text-shadow:0 2px 26px rgba(20,8,0,.5),0 1px 4px rgba(20,8,0,.45)}
#film-pruh{transition:opacity .25s linear,visibility 0s}
#film-ui[data-lista="0"] #film-pruh{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .4s linear,visibility 0s .4s}
[data-zar=duo] #film-tit,[data-zar=duo] #film-ovl{right:84px}
#film-pruh{display:inline-flex;align-items:center;gap:6px;padding:4px 6px;border-radius:999px;pointer-events:auto;background:rgba(6,30,44,.72);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 1px rgba(220,245,252,.22),0 8px 24px rgba(0,10,18,.42)}
#film-pruh button{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:#eef8fa;font:500 14px/1 inherit;cursor:pointer;touch-action:manipulation}
#film-pruh button:hover{background:rgba(214,240,247,.16)}
#film-pruh button:active{transform:scale(.96)}
#film-pruh button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#film-pruh svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#film-scena i{font-style:normal}
#film-tip{position:absolute;left:50%;bottom:0;transform:translateX(-50%);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;border:0;border-radius:999px;pointer-events:auto;cursor:pointer;touch-action:manipulation;white-space:nowrap;color:#eef8fa;font:500 15px/1 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif;background:rgba(6,30,44,.72);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 1px rgba(220,245,252,.22),0 8px 24px rgba(0,10,18,.42)}
#film-tip svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#film-tip[hidden],#film-ui[data-lista="1"] #film-tip{display:none}
#film-scena{padding:0 8px;font-size:12.5px;color:rgba(226,243,247,.78);white-space:nowrap}
@media(max-width:560px){#film-pruh button span,#film-scena i{display:none}#film-pruh button{padding:0 12px}}
@media(prefers-reduced-motion:reduce){#film-ui *,#film-clona,#film-zpet{transition-duration:.01s!important;animation-duration:.01s!important}}`;

  const IKONY = {
    pauza: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
    hraj: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>',
    dal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l9 6-9 6z" fill="currentColor"/><path d="M17 6v12"/></svg>',
    konec: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    zvuk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>',
    nezvuk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  };

  function zalozUI() {
    if (ui || typeof document == 'undefined' || !document.body) return;
    if (!document.getElementById('film-styl')) {
      const st = document.createElement('style');
      st.id = 'film-styl';
      st.textContent = UI_CSS;
      document.head.append(st);
    }
    const el = document.createElement('div');
    el.id = 'film-ui';
    el.innerHTML =
      `<div id="film-clona" aria-hidden="true"></div>` +
      `<div id="film-tit" role="status" aria-live="polite"></div>` +
      `<div id="film-ovl" role="toolbar" aria-label="${txt('ovladani')}">` +
      `<div id="film-pruh">` +
      `<button type="button" id="film-pauza" aria-label="${txt('pozastavit')}" aria-pressed="false">${IKONY.pauza}<span>${txt('pozastavit')}</span></button>` +
      `<button type="button" id="film-dal" aria-label="${txt('preskocit')}">${IKONY.dal}<span>${txt('preskocit')}</span></button>` +
      `<span id="film-scena" aria-live="off"></span>` +
      `<button type="button" id="film-zvuk"></button>` +
      `<button type="button" id="film-konec" aria-label="${txt('ukoncit')}">${IKONY.konec}<span>${txt('ukoncit')}</span></button>` +
      `</div>` +
      `<button type="button" id="film-tip" tabindex="-1" hidden>${IKONY.nezvuk}${txt('ozvucit')}</button>` +
      `</div>`;
    document.body.append(el);
    const bP = el.querySelector('#film-pauza'),
      bD = el.querySelector('#film-dal'),
      bK = el.querySelector('#film-konec');
    if (bP) bP.onclick = () => prepniPauzu();
    if (bD) bD.onclick = () => preskocScenu();
    if (bK) bK.onclick = () => odejdi();
    el.querySelector('#film-zvuk').onclick = () => prepniZvuk();
    for (const ev of ['pointerdown', 'pointerup', 'wheel'])
      el.addEventListener(ev, (e) => e.stopPropagation());
    ui = {
      el,
      clona: el.querySelector('#film-clona'),
      tit: el.querySelector('#film-tit'),
      scena: el.querySelector('#film-scena'),
      pauza: bP,
      zvuk: el.querySelector('#film-zvuk'),
      tip: el.querySelector('#film-tip'),
    };
    const pn = document.getElementById('pn');
    if (pn) {
      ui.pnSkryte = pn.hidden;
      pn.hidden = true;
    }
  }

  // ---- ovládací lišta: během filmu není vidět. Ukáže ji klepnutí, myš nebo klávesa, za chvíli zase zmizí;
  // při pauze, a když je na ní zaměření z klávesnice nebo kurzor myši, zůstává.
  const LISTA_S = 4000;
  let listaCas = 0;
  function listaDrzi() {
    const pr = ui.el.querySelector('#film-pruh');
    return pauza || !!pr.querySelector(':focus-visible') || pr.matches(':hover');
  }
  function nastavListu(videt) {
    if (!ui) return;
    ui.el.dataset.lista = videt ? '1' : '0';
    document.documentElement.dataset.filmKurzor = videt ? '1' : '0';
    if (!videt && ui.el.contains(document.activeElement)) document.activeElement.blur();
  }
  function ukazListu() {
    if (!ui) return;
    nastavListu(true);
    clearTimeout(listaCas);
    listaCas = setTimeout(schovejListu, LISTA_S);
  }
  function schovejListu() {
    if (!ui) return;
    if (listaDrzi()) return ukazListu();
    nastavListu(false);
  }
  const listaVidet = () => !!ui && ui.el.dataset.lista == '1';
  // Klepnutí mimo tlačítka lištu ukáže, další ji hned schová. Při pauze zůstává
  function klepnuti(e) {
    if (!FILM_BEZI || !ui) return;
    if (e.target.closest && e.target.closest('#film-pruh')) return ukazListu();
    if (listaVidet() && !pauza && e.pointerType != 'mouse') {
      clearTimeout(listaCas);
      nastavListu(false);
    } else ukazListu();
  }
  addEventListener('click', klepnuti, true);
  addEventListener('pointermove', (e) => FILM_BEZI && e.pointerType == 'mouse' && (e.movementX || e.movementY) && ukazListu(), true);
  addEventListener('focusin', (e) => FILM_BEZI && ui && ui.el.contains(e.target) && ukazListu());

  function zrusUI() {
    if (!ui) return;
    clearTimeout(listaCas);
    delete document.documentElement.dataset.filmKurzor;
    const pn = document.getElementById('pn');
    if (pn && ui.pnSkryte !== undefined) pn.hidden = ui.pnSkryte;
    if (ui.el && ui.el.remove) ui.el.remove();
    ui = null;
  }

  function aktualizujClonu() {
    if (!ui || !ui.clona) return;
    ui.clona.style.opacity = aktivniClona.toFixed(3);
    ui.clona.dataset.barva = aktivniClonaBarva;
  }

  function aktualizujUI() {
    if (!ui) return;
    nastavTitulek(titulekTed());
    if (ui.scena && scenar && scenar.sceny[scenaI]) {
      const sc = scenar.sceny[scenaI];
      ui.scena.textContent = `${scenaI + 1}/${scenar.sceny.length}`;
      if (pauza) {
        const stoji = document.createElement('i');
        stoji.textContent = ' · ' + txt('pauza');
        ui.scena.append(stoji);
      }
      ui.scena.title = preloz(sc.nazev);
    }
    if (ui.pauza) {
      const l = pauza ? txt('pokracovat') : txt('pozastavit');
      ui.pauza.setAttribute('aria-label', l);
      ui.pauza.setAttribute('aria-pressed', String(pauza));
      ui.pauza.innerHTML = `${pauza ? IKONY.hraj : IKONY.pauza}<span>${l}</span>`;
    }
    aktualizujClonu();
  }

  // ---- zvuk: film hraje i hráči, který má útes ztlumený, a jeho nastavení nemění. Ztlumení filmu platí do zavření stránky.
  // Film otevřený rovnou z adresy smí prohlížeč ozvučit až po doteku: do té doby to lišta i nabídka na začátku říkají.
  const TIP_S = 15;
  let ztlumeno = false,
    zvukOd = 0,
    zvukPredem = true; // hrál zvuk v okamžiku stisku? Stisk sám ho může odblokovat a nesmí ho pak hned vypnout
  const zvukCeka = () => FILM_BEZI && !ztlumeno && !pauza && !zvukBezi();
  function nastavZvuk() {
    zvukOd = performance.now();
    try {
      zvukFilm(!FILM_BEZI ? null : ztlumeno ? 'ticho' : pauza ? 'stoji' : 'hraje');
    } catch (e) {
      console.warn(e); // bez zvuku film běží dál
    }
    aktualizujZvuk();
    setTimeout(aktualizujZvuk, 750); // rozběh zvuku chvíli trvá, zatím se nehlásí jako vypnutý
  }
  function aktualizujZvuk() {
    if (!ui || !ui.zvuk) return;
    const ceka = zvukCeka() && performance.now() - zvukOd > 700,
      l = txt(ztlumeno || ceka ? 'ozvucit' : 'ztlumit');
    if (ui.zvuk.title != l) {
      ui.zvuk.title = l;
      ui.zvuk.setAttribute('aria-label', l);
      ui.zvuk.innerHTML = ztlumeno || ceka ? IKONY.nezvuk : IKONY.zvuk;
    }
    const tip = ui.tip;
    if (ceka && celkemT < TIP_S) tip.hidden = false;
    else if (!tip.hidden) setTimeout(() => (tip.hidden = !zvukCeka() || celkemT > TIP_S), 400); // až po kliknutí, které zvuk pustilo
  }
  function prepniZvuk() {
    if (zvukCeka() || (!ztlumeno && !pauza && !zvukPredem)) zvukPust();
    else ztlumeno = !ztlumeno;
    zvukPredem = true;
    nastavZvuk();
  }
  zvukStav = aktualizujZvuk;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (zvukPredem = !zvukCeka()), true);

  // Klávesnice při filmu: mezerník/p = pauza, šipka vpravo/n = další scéna, m = zvuk, Esc/q = ukončit
  addEventListener(
    'keydown',
    (e) => {
      if (!FILM_BEZI) return;
      // skrytou lištu ukáže každá klávesa; Tab navíc hned zaměří její první tlačítko
      if (ui && !/^(Escape|q|Shift|Control|Alt|Meta)$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const skryta = !listaVidet();
        ukazListu();
        if (e.key == 'Tab' && skryta) {
          e.preventDefault();
          ui.pauza.focus({ focusVisible: true });
          return;
        }
        // na zaměřeném tlačítku mačká mezerník a Enter to tlačítko, ne pauzu
        if ((e.key == ' ' || e.key == 'Enter') && e.target.closest && e.target.closest('#film-pruh button')) {
          e.stopImmediatePropagation();
          if (e.repeat) e.preventDefault();
          return;
        }
      }
      // držená šipka, která film v přepínači vybrala, nesmí hned přeskakovat scény
      if (e.repeat && /^( |k|p|ArrowRight|n|m)$/.test(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.key == ' ' || e.key == 'k' || e.key == 'p') {
        e.preventDefault();
        e.stopImmediatePropagation();
        prepniPauzu();
      } else if (e.key == 'ArrowRight' || e.key == 'n') {
        e.preventDefault();
        e.stopImmediatePropagation();
        preskocScenu();
      } else if (e.key == 'm' && !e.metaKey && !e.ctrlKey) {
        e.stopImmediatePropagation();
        prepniZvuk();
      } else if (e.key == 'Escape' || e.key == 'q') {
        e.preventDefault();
        e.stopImmediatePropagation();
        odejdi();
      }
    },
    true,
  );

  // ---- displej během filmu nezhasne, pokud to prohlížeč dovolí; při pauze a po filmu zase smí
  let zamek = null,
    zamekZada = false;
  async function hlidejDisplej() {
    if (!FILM_BEZI || pauza) {
      const z = zamek;
      zamek = null;
      if (z) await z.release().catch(() => {});
      return;
    }
    if (zamekZada || (zamek && !zamek.released) || document.hidden || !navigator.wakeLock) return;
    zamekZada = true;
    try {
      zamek = await navigator.wakeLock.request('screen');
    } catch (e) {
      zamek = null; // úsporný režim telefonu, nebo prohlížeč čeká na první klepnutí
    }
    zamekZada = false;
    if (!FILM_BEZI || pauza) hlidejDisplej(); // film mezitím skončil nebo stojí
  }
  for (const e of ['click', 'pointerup', 'keyup']) addEventListener(e, () => FILM_BEZI && hlidejDisplej(), true);
  // Odchod z aplikace film pozastaví. Po návratu čeká, až hráč sám pokračuje
  document.addEventListener('visibilitychange', () => {
    if (!FILM_BEZI) return;
    if (document.hidden) pozastav();
    else hlidejDisplej();
  });

  // ---- veřejné ovládání režiséra
  function najdiScenar(co) {
    if (co && typeof co == 'object') return co;
    const seznam = (typeof FILM_SCENARE != 'undefined' && FILM_SCENARE && FILM_SCENARE.scenare) || [];
    return seznam.find((s) => s.id == (co || 'jeden-den')) || null;
  }

  function spust(co) {
    const s = najdiScenar(co);
    if (!s) throw Error('Neznámý scénář: ' + co);
    if (FILM_BEZI) ukonci();
    klidneMQ = typeof matchMedia == 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : null;
    vyzkumFilmZacal();
    odlozUtes();
    FILM_BEZI = true;
    scenar = { ...s, sceny: [...s.sceny] };
    sezeni++;
    scenaI = -1;
    zaberI = -1;
    zaberAktivni = null;
    zaberPuvodni = null;
    zaberT = 0;
    celkemT = 0;
    pauza = false;
    dokonceno = false;
    aktivniOstreni = 77;
    ostreniV = 0;
    ostreniMa = false;
    obrazPripraven = true;
    titAkt = titCil = '';
    titOp = 0;
    titFaze = 'drzi';
    hudbaAkt = hudbaCil = null;
    hudbaHlas = 0; // první nálada nastoupí z ticha
    hudbaZaklad = 1;
    hudbaFaze = 'drzi';
    FILM_HUDBA = { sila: 0, m: null };
    udalosti = [];
    vZaberuBylo = {};
    mimoZaberPriStartu = {};
    lovVypadVZaberu = false;
    hrdinaUnikl = false;
    zalohaPouzita = false;
    zalozFilmovyUtes(s);
    zalozUI();
    nastavListu(false);
    spustScenu(0);
    nastavZvuk();
    hlidejDisplej();
    return true;
  }

  function pozastav() {
    if (!FILM_BEZI || pauza) return;
    pauza = true;
    udalosti.push({ typ: 'pauza', cas: celkemT });
    aktualizujUI();
    nastavZvuk();
    ukazListu();
    hlidejDisplej();
  }

  function pokracuj() {
    if (!FILM_BEZI || !pauza) return;
    pauza = false;
    udalosti.push({ typ: 'pokracuj', cas: celkemT });
    aktualizujUI();
    nastavZvuk();
    ukazListu();
    hlidejDisplej();
  }

  function prepniPauzu() {
    pauza ? pokracuj() : pozastav();
  }

  function preskocScenu() {
    if (!FILM_BEZI || !scenar) return;
    udalosti.push({ typ: 'preskok', zeSceny: scenaI, cas: celkemT });
    const stala = pauza;
    pauza = false;
    spustScenu(scenaI + 1);
    if (stala) nastavZvuk();
    hlidejDisplej();
  }

  function dokonciFilm() {
    dokonceno = true;
    udalosti.push({ typ: 'konec', cas: celkemT });
    zrusUI();
    FILM_BEZI = false;
    vratUtes();
    scenar = null;
    zaberAktivni = null;
    zaberPuvodni = null;
    pauza = false;
    nastavZvuk();
    vyzkumFilmSkoncil();
    hlidejDisplej();
  }

  function ukonci() {
    if (!FILM_BEZI) return;
    udalosti.push({ typ: 'ukonceno', cas: celkemT });
    zrusUI();
    FILM_BEZI = false;
    vratUtes();
    scenar = null;
    zaberAktivni = null;
    zaberPuvodni = null;
    pauza = false;
    nastavZvuk();
    vyzkumFilmSkoncil();
    hlidejDisplej();
  }

  // Hráč film opouští: vrátí se stejnou cestou jako na konci filmu, třpytem hladiny, jen za okamžik
  let odchazi = 0,
    sezeni = 0; // kolikáté promítání běží: odchod z jednoho nesmí ukončit další
  function odejdi() {
    if (!FILM_BEZI || odchazi) return;
    const el = document.createElement('div');
    el.id = 'film-zpet';
    document.body.append(el);
    const S = jeKlidne() ? 0 : 280,
      toto = sezeni;
    odchazi = setTimeout(() => {
      odchazi = 0;
      if (toto == sezeni) ukonci();
      // nejdřív se nakreslí hráčův útes, teprve pak se třpyt rozplyne
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          el.classList.add('pryc');
          setTimeout(() => el.remove(), 1100);
        }),
      );
    }, S);
  }

  function kameraAplikuj() {
    if (!FILM_BEZI || !aktivniPoza) return false;
    aplikujPozuNaKameru(aktivniPoza);
    return true;
  }

  function stav() {
    return {
      bezi: FILM_BEZI,
      pauza,
      dokonceno,
      scenarId: scenar ? scenar.id : null,
      scenaIndex: scenaI,
      scenaId: scenar && scenar.sceny[scenaI] ? scenar.sceny[scenaI].id : null,
      zaberIndex: zaberI,
      zaberId: zaberPuvodni ? zaberPuvodni.id : null,
      zaberT,
      celkemT,
      kameraZdroj: kameraAdapter.zdroj(),
      poza: aktivniPoza,
      ostreni: aktivniOstreni,
      obrazPripraven,
      titulek: titAkt,
      titulekOpacita: titOp,
      hudbaSila: FILM_HUDBA && typeof FILM_HUDBA == 'object' ? FILM_HUDBA.sila : null,
      hrdinaZije: !hrdina || (!hrdina.snedena && !hrdina.chycen),
      hrdinaUnikl,
      lovVypadVZaberu,
      zalohaPouzita,
      vZaberuBylo: { ...vZaberuBylo },
      mimoZaberPriStartu: { ...mimoZaberPriStartu },
      udalosti: udalosti.slice(),
    };
  }

  return {
    spust,
    pozastav,
    pokracuj,
    prepniPauzu,
    preskocScenu,
    ukonci,
    krok: krokFilmu,
    kameraAplikuj,
    postavKameru,
    okoPozy: (p) => pozaOko(p, p.cil),
    poza: () => aktivniPoza,
    ostreni: () => ostreniCil,
    kameraAdapter,
    stav,
    hrdina: () => hrdina,
    role: (j) => najdiRoli(j),
    // co má číst vypravěč (narrator.js); text je cílový titulek, ne ten, který teprve mizí z obrazu
    hlas: () => (FILM_BEZI ? { titulek: titCil, pauza } : null),
  };
})();

var filmKrok = (dt) => REZISER.krok(dt),
  filmKameraAplikuj = () => REZISER.kameraAplikuj();
window.REZISER = REZISER;

// Spuštění z adresy: #film, #film=pilot nebo #film=jeden-den
if (H.has('film')) {
  const jaky = H.get('film');
  setTimeout(() => {
    try {
      REZISER.spust(jaky);
    } catch (e) {
      console.error(e);
    }
  }, 0);
}
