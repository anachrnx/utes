// ---------- filmová kamera: čisté funkce pro záběry bez kreslení (#63)
//
// Rozhraní pro volnou kameru (#52) a režiséra filmu (#62):
//
//   Jednotky polohy (shodné s volnou kamerou a docs/film/shots.json):
//     poza = { cil: [x, y, z], azimut: rad, vyska: rad, vzdalenost: u }
//     (přijímá i zkrácený tvar z volné kamery: { c, a, e, d })
//     oko  = cil + d * [sin(a)*cos(e), sin(e), cos(a)*cos(e)]
//
//   Popis záběru (přijímá české i anglické názvy polí):
//     zaber = {
//       od / from:            poza | null          (null u obou = nad hladinou, mimoVodu: true)
//       do / to:              poza | null
//       subjekt / subject:    string | { id, polomer, delka, tretiny, naVysku, naSirku }
//       velikost / size:      'celek'|'wide' | 'stredni'|'medium' | 'detail'|'close-up' |
//                             'velky-detail'|'extreme-close-up' | 'sledovaci'|'tracking'
//       delka / length / sekund: sekundy (výchozí 10)
//       krivka / easing:      'plynula'|'easeInOut' | 'hladka'|'smooth' | 'linearni'|'linear' |
//                             'rozjezd'|'easeIn' | 'dojezd'|'easeOut' | 'sinus'|'sine' | 'staticky'|'hold'
//       ostreni / focus:      číslo | 'cil' | 'subjekt' | 'popredi' | 'pozadi' |
//                             { od, do, odCas, doCas, krivka, jednotky: 'pomer'|'s' }
//       rychlostCasu / timeSpeed: číslo | { od, do, odCas, doCas, krivka } | [{ t, rychlost }]
//       prechod / transition: { typ: 'prolnuti'|'strih'|'bila'|'cerna', vstup, vystup, barva }
//       tretiny / thirds:     false | 'auto' | { x, y, sila }
//       naVysku / portrait:   volitelné přepsání rámcování pro displej na výšku (pomer < 1)
//       naSirku / landscape:  volitelné přepsání rámcování pro displej na šířku (pomer >= 1)
//       odstup / clearance:   min. vzdálenost kamery od skály a korálů (výchozí 9)
//       odstupZvire:          min. vzdálenost kamery od povrchu zvířete (výchozí 4)
//       chveni / shake:       { sila, frekvence, utlum } (při klidném režimu vždy 0)
//       prizpusobPomeru:      true → na úzkém displeji zvětší odstup tak, aby se subjekt vešel
//     }
//
//   Kontext snímku (vše nepovinné):
//     kontext = {
//       pomer:            šířka / výška displeje (výchozí 16 / 9)
//       klidne:           prefers-reduced-motion (true → jízdy se změní v klidné prolnutí)
//       odstup:           (x, y, z) => vzdálenost od skály a korálů (stejná jako odstup v life.js)
//       zvirata:          [{ p: [x, y, z], r }] překážející zvířata
//       subjekt:          { poz: [x, y, z], smer: [x, y, z], polomer } |
//                         (t) => ({ poz, smer, polomer })
//       stavSledovani:    stav z filmKrokSledovani() pro O(1) plynulé sledování bez alokace
//       popredi / pozadi: číslo (vzdálenost) nebo [x, y, z] pro přeostření
//       bezpecnaZona:     { hore, dole, vlevo, vpravo } v podílu z pološířky/polovýšky (pro Safari a titulky)
//       kontrolujVyhled:  true → hlídá i mezeru mezi okem a cílem
//       rezerva:          pásmo měkkého vyhýbání překážkám před tvrdou mezí (výchozí 4)
//     }
//
//   Hlavní volání:
//     const stav = filmZaber(zaber, cas, kontext, volitelnyVystup);
//     -> {
//          oko: [x, y, z],          // poloha kamery ve světě
//          cil: [x, y, z],          // bod, kam kamera míří (už posunutý o třetiny)
//          smer: [x, y, z],         // jednotkový směr pohledu
//          poza: { c, a, e, d },    // připraveno přímo pro kamera(poza) ve volné kameře (#52)
//          azimut, vyska, vzdalenost,
//          uhel,                    // svislý zorný úhel v radiánech podle poměru stran
//          ostreni,                 // vzdálenost ostření pro uOs v tiles.js
//          rychlostCasu,            // násobitel kroku času (pomalý pohyb / časosběr)
//          prolnuti,                // 0..1 viditelnost aktuálního obrazu
//          strih,                   // 'prolnuti' | 'strih' | 'bila' | 'cerna'
//          prolnutiBarva,           // [r, g, b] nebo null (běžné prolnutí dvou obrazů)
//          fazeKlidne,              // 'od' | 'do' | null (při klidném režimu u jízd)
//          klidne,                  // true při zapnutém omezení pohybu
//          mimoVodu,                // true pro záběry s od: null, do: null (#66)
//          chveni,                  // aplikovaná velikost chvění (0 při klidném režimu)
//          bezpecne,                // true pokud kamera dodržela odstup od překážek
//          odstupKamery,            // zjištěný odstup (Infinity bez funkce odstup)
//          posunTretin: [sx, sy],   // skutečný posun subjektu v obraze (-1..1)
//          cas, delka, t, u,
//        }
//
//   Další veřejné funkce:
//     filmNovyVystup()                                      // předalokovaný objekt pro 60 snímků/s bez GC
//     filmNovyStav()                                        // předalokovaný stav pro sledování zvířete
//     filmKrokSledovani(stav, poz, smer, dt, volby, cil)    // plynulé sledování i při ostrém obratu
//     filmUhel(pomer)                                       // svislý zorný úhel (shodný s free-camera.js)
//     filmOko(poza, cil)                                    // poloha oka z kulových souřadnic
//     filmVzdalenostProVelikost(polomer, vel, pomer, volby) // vzdálenost podle velikosti záběru
//     filmRamecek(cil, oko, uhel, pomer, smer, volby, out)  // posun cíle na třetiny s prostorem vpřed
//     filmOdstupKamery(oko, odstupFn, zvirata)              // kombinovaný odstup od skály, korálů a zvířat
//     filmVyhniSePrekazkam(oko, cil, odstupFn, zvirata, min, volby, out)
//     filmOstreni(spec, cas, delka, dCil, dSub, kontext)    // vzdálenost ostření a přeostření
//     filmRychlostCasu(spec, cas, delka)                    // zpomalení, časosběr, klíčové body
//     filmPrechod(spec, cas, delka, klidne, jePosun, out)   // prolnutí, ostrý střih, bílá, klidný režim
//     filmFilmCas(zaber, cas, kroku)                        // přepočet skutečného času na filmový
//     filmPredchystej(zabery, cas, predstih, kontext)       // cíl pro předpřipravení dlaždic před střihem
//     filmZeScenare(surovy)                                 // převod položky z docs/film/shots.json
//
//   Soubor nic nekreslí, nemění globální stav ani nepřipojuje živou kameru.

const FILMKAM_TEXTY = {
  cs: {
    velikosti: {
      celek: 'Celek',
      stredni: 'Střední záběr',
      detail: 'Detail',
      'velky-detail': 'Velký detail',
      sledovaci: 'Sledovací záběr',
    },
    prechody: {
      prolnuti: 'Prolnutí',
      strih: 'Střih',
      bila: 'Prolnutí do bílé',
      cerna: 'Zatmění',
    },
  },
  en: {
    velikosti: {
      celek: 'Wide shot',
      stredni: 'Medium shot',
      detail: 'Close-up',
      'velky-detail': 'Extreme close-up',
      sledovaci: 'Tracking shot',
    },
    prechody: {
      prolnuti: 'Cross-fade',
      strih: 'Hard cut',
      bila: 'Fade to white',
      cerna: 'Fade to black',
    },
  },
};

const FILM_KONST = {
  near: 8,
  far: 2200,
  minOdstup: 9,
  minOdstupZvire: 4,
  rezerva: 4,
  vychoziDelka: 10,
  vychoziVstup: 0.8,
  vychoziVystup: 0.8,
  klidneFade: 0.7,
  klidneStrih: 0.45,
  predstih: 2.0,
  minVzdal: 4,
  maxVzdal: 600,
  maxVyska: 1.48,
  maxRychlostCasu: 60,
  tuhostPoz: 3.8,
  tuhostSmer: 1.6,
  vychoziPomer: 16 / 9,
};

// Podíl výšky a šířky záběru, který má zaujímat subjekt (průměr / tělo)
const FILM_VELIKOSTI = {
  celek: { klic: 'celek', podilH: 0.18, podilW: 0.22, prostorVpred: 0.24, minOdstup: 14 },
  stredni: { klic: 'stredni', podilH: 0.34, podilW: 0.38, prostorVpred: 0.32, minOdstup: 9 },
  detail: { klic: 'detail', podilH: 0.56, podilW: 0.54, prostorVpred: 0.28, minOdstup: 6 },
  'velky-detail': { klic: 'velky-detail', podilH: 0.72, podilW: 0.68, prostorVpred: 0.2, minOdstup: 4.5 },
  sledovaci: { klic: 'sledovaci', podilH: 0.3, podilW: 0.34, prostorVpred: 0.36, minOdstup: 8 },
};
const FILM_VELIKOSTI_ALIAS = {
  wide: 'celek',
  medium: 'stredni',
  'close-up': 'detail',
  closeup: 'detail',
  'extreme-close-up': 'velky-detail',
  tracking: 'sledovaci',
};

const FILM_KRIVKY = {
  linearni: (t) => t,
  hladka: (t) => t * t * (3 - 2 * t),
  plynula: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  rozjezd: (t) => t * t * t,
  dojezd: (t) => {
    const q = 1 - t;
    return 1 - q * q * q;
  },
  sinus: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  staticky: () => 0,
};
// Okraje záběru musí mít nulovou rychlost i zrychlení. Křivky, které to samy nesplňují
// (lineární, rozjezd, dojezd), se proto změkčí; uprostřed zůstane jejich tvar.
const filmHladce = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
const filmKameraKrivka = (krivka, t) => {
  if (krivka === FILM_KRIVKY.linearni || krivka === FILM_KRIVKY.rozjezd) return filmHladce(t);
  if (krivka === FILM_KRIVKY.dojezd) return krivka(t) * filmHladce(t);
  return krivka(t);
};
const FILM_KRIVKY_ALIAS = {
  linear: 'linearni',
  smooth: 'hladka',
  easeInOut: 'plynula',
  easeIn: 'rozjezd',
  easeOut: 'dojezd',
  sine: 'sinus',
  hold: 'staticky',
};

const FILM_PRECHODY_ALIAS = {
  crossfade: 'prolnuti',
  fade: 'prolnuti',
  cut: 'strih',
  hard: 'strih',
  white: 'bila',
  black: 'cerna',
};

// Vnitřní pomocné funkce bez alokací na horké cestě
const filmOmez = (a, b, x) => (x < a ? a : x > b ? b : x);
const filmVel = (jmeno) => {
  if (!jmeno) return FILM_VELIKOSTI.stredni;
  const k = FILM_VELIKOSTI_ALIAS[jmeno] || jmeno;
  return FILM_VELIKOSTI[k] || FILM_VELIKOSTI.stredni;
};
const filmKrivka = (jmeno) => {
  if (typeof jmeno === 'function') return jmeno;
  const k = FILM_KRIVKY_ALIAS[jmeno] || jmeno;
  return FILM_KRIVKY[k] || FILM_KRIVKY.plynula;
};
const filmTypPrechodu = (jmeno) => {
  if (!jmeno) return 'prolnuti';
  return FILM_PRECHODY_ALIAS[jmeno] || (jmeno === 'strih' || jmeno === 'bila' || jmeno === 'cerna' ? jmeno : 'prolnuti');
};
const filmNorm3 = (x, y, z, out) => {
  const l = Math.hypot(x, y, z);
  if (l > 1e-8) {
    out[0] = x / l;
    out[1] = y / l;
    out[2] = z / l;
  } else {
    out[0] = 0;
    out[1] = 0;
    out[2] = -1;
  }
  return out;
};
const filmCross3 = (ax, ay, az, bx, by, bz, out) => {
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
};
const filmRozdilUhel = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Kriticky tlumená pružina pro jednu složku (analytický krok, bez rozkmitu, nezávislá na dt)
const filmPruzina1 = (x, v, cil, w, dt, out) => {
  const e = Math.exp(-w * dt);
  const dx = x - cil;
  const tmp = (v + w * dx) * dt;
  out[0] = cil + (dx + tmp) * e;
  out[1] = (v - w * tmp) * e;
};

// Pracovní registry pro čisté vnitřní výpočty bez alokací
const FILM_TMP_POZ_A = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_POZ_B = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_POZ_M = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_OKO = [0, 0, 0];
const FILM_TMP_CIL = [0, 0, 0];
const FILM_TMP_SMER = [0, 0, -1];
const FILM_TMP_PRAVO = [1, 0, 0];
const FILM_TMP_NAHORU = [0, 1, 0];
const FILM_TMP_GRAD = [0, 0, 0];
const FILM_TMP_UNIK = [0, 0, 1];
const FILM_TMP_ZPET = [0, 0, 1];
const FILM_TMP_P2 = [0, 0];
const FILM_TMP_STAV = { poz: [0, 0, 0], vPoz: [0, 0, 0], smer: [1, 0, 0], vSmer: [0, 0, 0], maStav: false };
const FILM_TMP_RAM = { cil: [0, 0, 0], posun: [0, 0] };
const FILM_TMP_PRE = { prolnuti: 1, strih: 'prolnuti', barva: null, fazeKlidne: null, vstup: 0.8, vystup: 0.8 };
const FILM_TMP_VYH = { oko: [0, 0, 0], bezpecne: true, odstup: Infinity, posunuto: false };
const FILM_TMP_SUB = { poz: [0, 0, 0], smer: [1, 0, 0], polomer: 2 };
const FILM_TMP_RAM_OPTS = { tretiny: 'auto', velikost: 'stredni', bezpecnaZona: null };
const FILM_TMP_VYH_OPTS = { odstupZvire: FILM_KONST.minOdstupZvire, rezerva: FILM_KONST.rezerva, kontrolujVyhled: false };
const FILM_TMP_OST_CTX = { popredi: undefined, pozadi: undefined, oko: null };
const FILM_ZONA_NA_VYSKU = { hore: 0.18, dole: 0.34, vlevo: 0.08, vpravo: 0.08 };
const FILM_ZONA_NA_SIRKU = { hore: 0.12, dole: 0.24, vlevo: 0.06, vpravo: 0.06 };
const FILM_TMP_ZONA = { hore: 0.12, dole: 0.24, vlevo: 0.06, vpravo: 0.06 };
const FILM_TMP_BARVA_BILA = [1, 1, 1];
const FILM_TMP_BARVA_CERNA = [0, 0, 0];

// ---------- základní geometrie kamery (shodná s free-camera.js)
function filmUhel(pomer) {
  const a = pomer > 0 ? pomer : FILM_KONST.vychoziPomer;
  return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
}

function filmOko(poza, cil) {
  const out = cil || [0, 0, 0];
  const c = poza.c || poza.cil;
  const a = poza.a !== undefined ? poza.a : poza.azimut || 0;
  const e = poza.e !== undefined ? poza.e : poza.vyska || 0;
  const d = poza.d !== undefined ? poza.d : poza.vzdalenost !== undefined ? poza.vzdalenost : 79;
  const ce = Math.cos(e);
  out[0] = c[0] + d * Math.sin(a) * ce;
  out[1] = c[1] + d * Math.sin(e);
  out[2] = c[2] + d * Math.cos(a) * ce;
  return out;
}

function filmNormPoza(p, cil) {
  if (!p) return null;
  const out = cil || { c: [0, 0, 0], a: 0, e: 0, d: 79 };
  const c = p.c || p.cil || [0, 0, 0];
  out.c[0] = c[0];
  out.c[1] = c[1];
  out.c[2] = c[2];
  out.a = p.a !== undefined ? p.a : p.azimut || 0;
  out.e = filmOmez(-FILM_KONST.maxVyska, FILM_KONST.maxVyska, p.e !== undefined ? p.e : p.vyska || 0);
  out.d = filmOmez(
    FILM_KONST.minVzdal,
    FILM_KONST.maxVzdal,
    p.d !== undefined ? p.d : p.vzdalenost !== undefined ? p.vzdalenost : 79,
  );
  return out;
}

function filmMeziPoza(a, b, u, cil) {
  const out = cil || { c: [0, 0, 0], a: 0, e: 0, d: 79 };
  out.c[0] = a.c[0] + (b.c[0] - a.c[0]) * u;
  out.c[1] = a.c[1] + (b.c[1] - a.c[1]) * u;
  out.c[2] = a.c[2] + (b.c[2] - a.c[2]) * u;
  out.a = a.a + filmRozdilUhel(a.a, b.a) * u;
  out.e = a.e + (b.e - a.e) * u;
  // Logaritmická interpolace vzdálenosti udržuje rovnoměrnou zdánlivou rychlost přibližování
  out.d = a.d * Math.pow(Math.max(1e-3, b.d) / Math.max(1e-3, a.d), u);
  return out;
}

function filmRozdilPoz(a, b) {
  if (!a || !b) return 0;
  const dc = Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2]);
  const da = Math.abs(filmRozdilUhel(a.a, b.a));
  const de = Math.abs(a.e - b.e);
  const dd = Math.abs(Math.log(Math.max(1e-3, a.d) / Math.max(1e-3, b.d)));
  return Math.max(dc / 2, da / 0.04, de / 0.04, dd / 0.06);
}

// ---------- předalokované struktury (bez tvorby objektů v každém snímku)
function filmNovyVystup() {
  return {
    oko: [0, 0, 0],
    cil: [0, 0, 0],
    smer: [0, 0, -1],
    poza: { c: [0, 0, 0], a: 0, e: 0, d: 79 },
    azimut: 0,
    vyska: 0,
    vzdalenost: 79,
    uhel: 0.5,
    ostreni: 79,
    rychlostCasu: 1,
    prolnuti: 1,
    strih: 'prolnuti',
    prolnutiBarva: null,
    fazeKlidne: null,
    klidne: false,
    mimoVodu: false,
    chveni: 0,
    bezpecne: true,
    odstupKamery: Infinity,
    posunTretin: [0, 0],
    cas: 0,
    delka: FILM_KONST.vychoziDelka,
    t: 0,
    u: 0,
  };
}

function filmNovyStav() {
  return {
    poz: [0, 0, 0],
    vPoz: [0, 0, 0],
    smer: [1, 0, 0],
    vSmer: [0, 0, 0],
    maStav: false,
  };
}

// ---------- plynulé sledování zvířete, které se prudce otočí
function filmKrokSledovani(stav, poz, smer, dt, volby, cilStav) {
  const out = cilStav || filmNovyStav();
  const wPoz = (volby && volby.tuhostPoz) || FILM_KONST.tuhostPoz;
  const wSmer = (volby && volby.tuhostSmer) || FILM_KONST.tuhostSmer;

  const sm = smer && Math.hypot(smer[0], smer[1], smer[2]) > 1e-6 ? smer : null;
  if (!stav || !stav.maStav || dt <= 0) {
    out.poz[0] = poz[0];
    out.poz[1] = poz[1];
    out.poz[2] = poz[2];
    out.vPoz[0] = 0;
    out.vPoz[1] = 0;
    out.vPoz[2] = 0;
    if (sm) {
      const l = Math.hypot(sm[0], sm[1], sm[2]);
      out.smer[0] = sm[0] / l;
      out.smer[1] = sm[1] / l;
      out.smer[2] = sm[2] / l;
    } else if (stav && stav.maStav) {
      out.smer[0] = stav.smer[0];
      out.smer[1] = stav.smer[1];
      out.smer[2] = stav.smer[2];
    } else {
      out.smer[0] = 1;
      out.smer[1] = 0;
      out.smer[2] = 0;
    }
    out.vSmer[0] = 0;
    out.vSmer[1] = 0;
    out.vSmer[2] = 0;
    out.maStav = true;
    return out;
  }

  const d = Math.min(0.25, dt);
  for (let i = 0; i < 3; i++) {
    filmPruzina1(stav.poz[i], stav.vPoz[i], poz[i], wPoz, d, FILM_TMP_P2);
    out.poz[i] = FILM_TMP_P2[0];
    out.vPoz[i] = FILM_TMP_P2[1];
  }
  if (sm) {
    const l = Math.hypot(sm[0], sm[1], sm[2]);
    // Směr tlumíme i se změnou délky: při otočení o 180° projede prostor vpřed klidně středem bez trhnutí
    for (let i = 0; i < 3; i++) {
      filmPruzina1(stav.smer[i], stav.vSmer[i], sm[i] / l, wSmer, d, FILM_TMP_P2);
      out.smer[i] = FILM_TMP_P2[0];
      out.vSmer[i] = FILM_TMP_P2[1];
    }
  } else {
    for (let i = 0; i < 3; i++) {
      out.smer[i] = stav.smer[i];
      out.vSmer[i] = stav.vSmer[i];
    }
  }
  out.maStav = true;
  return out;
}

// Čistý deterministický odhad vyhlazeného sledování v libovolném čase t z trajektorie (t) => { poz, smer }
function filmSledujTrajektorii(fn, t, volby, out) {
  const res = out || filmNovyStav();
  const okno = (volby && volby.oknoSledovani) || 5.0;
  const krok = 1 / 30;
  const start = Math.max(0, t - okno);
  const p0 = fn(start);
  filmKrokSledovani(null, p0.poz, p0.smer, 0, volby, res);
  if (t <= start) return res;
  let ct = start;
  while (ct < t - 1e-6) {
    const dt = Math.min(krok, t - ct);
    ct += dt;
    const p = fn(ct);
    filmKrokSledovani(res, p.poz, p.smer, dt, volby, res);
  }
  return res;
}

// ---------- velikost záběru a rámcování na třetiny (na výšku i na šířku bez černých pruhů)
function filmVzdalenostProVelikost(polomer, velikost, pomer, volby) {
  const v = filmVel(velikost);
  const a = pomer > 0 ? pomer : FILM_KONST.vychoziPomer;
  const uhel = filmUhel(a);
  const tgy = Math.tan(uhel * 0.5);
  const tgx = tgy * a;
  const r = Math.max(0.5, polomer || 2);
  const podilH = (volby && volby.podilH) || v.podilH;
  const podilW = (volby && volby.podilW) || v.podilW;
  const dH = r / (podilH * tgy);
  const dW = r / (podilW * tgx);
  return filmOmez(FILM_KONST.minVzdal, FILM_KONST.maxVzdal, Math.max(dH, dW));
}

function filmBezpecnaZona(pomer, vlastni) {
  // Výchozí rezervy pro lišty Safari a titulky (bez černých pruhů)
  const z = pomer < 1 ? FILM_ZONA_NA_VYSKU : FILM_ZONA_NA_SIRKU;
  if (!vlastni) return z;
  FILM_TMP_ZONA.hore = vlastni.hore !== undefined ? vlastni.hore : z.hore;
  FILM_TMP_ZONA.dole = vlastni.dole !== undefined ? vlastni.dole : z.dole;
  FILM_TMP_ZONA.vlevo = vlastni.vlevo !== undefined ? vlastni.vlevo : z.vlevo;
  FILM_TMP_ZONA.vpravo = vlastni.vpravo !== undefined ? vlastni.vpravo : z.vpravo;
  return FILM_TMP_ZONA;
}

function filmRamecek(cilSub, oko, uhel, pomer, smerPlavani, volby, vystup) {
  const out = vystup || { cil: [0, 0, 0], posun: [0, 0] };
  const a = pomer > 0 ? pomer : FILM_KONST.vychoziPomer;
  const naVysku = a < 1;
  const opts = volby || {};
  const tretiny = opts.tretiny;

  const dx = cilSub[0] - oko[0];
  const dy = cilSub[1] - oko[1];
  const dz = cilSub[2] - oko[2];
  const d = Math.hypot(dx, dy, dz) || 1;

  if (tretiny === false) {
    out.cil[0] = cilSub[0];
    out.cil[1] = cilSub[1];
    out.cil[2] = cilSub[2];
    out.posun[0] = 0;
    out.posun[1] = 0;
    return out;
  }

  filmNorm3(dx, dy, dz, FILM_TMP_SMER);
  const nahoruRef = Math.abs(FILM_TMP_SMER[1]) > 0.98;
  filmCross3(
    FILM_TMP_SMER[0],
    FILM_TMP_SMER[1],
    FILM_TMP_SMER[2],
    0,
    nahoruRef ? 0 : 1,
    nahoruRef ? 1 : 0,
    FILM_TMP_PRAVO,
  );
  filmNorm3(FILM_TMP_PRAVO[0], FILM_TMP_PRAVO[1], FILM_TMP_PRAVO[2], FILM_TMP_PRAVO);
  filmCross3(
    FILM_TMP_PRAVO[0],
    FILM_TMP_PRAVO[1],
    FILM_TMP_PRAVO[2],
    FILM_TMP_SMER[0],
    FILM_TMP_SMER[1],
    FILM_TMP_SMER[2],
    FILM_TMP_NAHORU,
  );

  const z = filmBezpecnaZona(a, opts.bezpecnaZona);
  const v = filmVel(opts.velikost);
  let sx = 0;
  let sy = (z.dole - z.hore) * 0.5;

  if (tretiny && typeof tretiny === 'object' && (tretiny.x !== undefined || tretiny.y !== undefined)) {
    if (tretiny.x !== undefined) sx = tretiny.x;
    if (tretiny.y !== undefined) sy = tretiny.y;
  } else if (smerPlavani) {
    // Projekce směru plavání do os obrazovky: subjekt míří na protější třetinu, aby před sebou měl volno
    const vx =
      smerPlavani[0] * FILM_TMP_PRAVO[0] + smerPlavani[1] * FILM_TMP_PRAVO[1] + smerPlavani[2] * FILM_TMP_PRAVO[2];
    const vy =
      smerPlavani[0] * FILM_TMP_NAHORU[0] + smerPlavani[1] * FILM_TMP_NAHORU[1] + smerPlavani[2] * FILM_TMP_NAHORU[2];
    const sila =
      (tretiny && typeof tretiny === 'object' && tretiny.sila !== undefined ? tretiny.sila : 1) *
      (v.prostorVpred / 0.32);
    // Na šířku plná třetina (1/3); na výšku jemnější, aby tělo nezmizelo přes užší okraj
    const maxX = naVysku ? Math.min(0.26, 0.08 + 0.25 * a) : 1 / 3;
    const maxY = naVysku ? 0.22 : 0.16;
    sx = filmOmez(-maxX, maxX, -vx * maxX * sila);
    sy = sy + filmOmez(-maxY, maxY, -vy * maxY * sila);
  }

  // Držet subjekt uvnitř bezpečné oblasti mimo ovládání Safari a titulky
  const rezervaOkraje = 0.18;
  sx = filmOmez(-1 + z.vlevo + rezervaOkraje, 1 - z.vpravo - rezervaOkraje, sx);
  sy = filmOmez(-1 + z.dole + rezervaOkraje, 1 - z.hore - rezervaOkraje, sy);

  const tgy = Math.tan(uhel * 0.5);
  const tgx = tgy * a;
  const W = d * tgx;
  const H = d * tgy;

  // Posun cíle opačným směrem umístí subjekt přesně do souřadnic obrazovky (sx, sy)
  out.cil[0] = cilSub[0] - FILM_TMP_PRAVO[0] * (sx * W) - FILM_TMP_NAHORU[0] * (sy * H);
  out.cil[1] = cilSub[1] - FILM_TMP_PRAVO[1] * (sx * W) - FILM_TMP_NAHORU[1] * (sy * H);
  out.cil[2] = cilSub[2] - FILM_TMP_PRAVO[2] * (sx * W) - FILM_TMP_NAHORU[2] * (sy * H);
  out.posun[0] = sx;
  out.posun[1] = sy;
  return out;
}

// ---------- vyhýbání skále, korálům a zvířatům
function filmOdstupKamery(oko, odstupFn, zvirata, minZvireOdstup) {
  let d = odstupFn ? odstupFn(oko[0], oko[1], oko[2]) : Infinity;
  if (zvirata && zvirata.length) {
    const posunZ = minZvireOdstup || 0;
    for (let i = 0; i < zvirata.length; i++) {
      const z = zvirata[i];
      const p = z.p || z;
      const px = p[0] !== undefined ? p[0] : z.x || 0;
      const py = p[1] !== undefined ? p[1] : z.y || 0;
      const pz = p[2] !== undefined ? p[2] : z.z || 0;
      const r = (z.r !== undefined ? z.r : z.dl ? z.dl * 0.6 : 1.5) + posunZ;
      const dz = Math.hypot(oko[0] - px, oko[1] - py, oko[2] - pz) - r;
      if (dz < d) d = dz;
    }
  }
  return d;
}

function filmGradKamery(oko, odstupFn, zvirata, posunZ, out) {
  const e = 1.5;
  const x = oko[0],
    y = oko[1],
    z = oko[2];
  const dpx = filmOdstupKamery([x + e, y, z], odstupFn, zvirata, posunZ);
  const dmx = filmOdstupKamery([x - e, y, z], odstupFn, zvirata, posunZ);
  const dpy = filmOdstupKamery([x, y + e, z], odstupFn, zvirata, posunZ);
  const dmy = filmOdstupKamery([x, y - e, z], odstupFn, zvirata, posunZ);
  const dpz = filmOdstupKamery([x, y, z + e], odstupFn, zvirata, posunZ);
  const dmz = filmOdstupKamery([x, y, z - e], odstupFn, zvirata, posunZ);
  const gx = dpx - dmx,
    gy = dpy - dmy,
    gz = dpz - dmz;
  const l = Math.hypot(gx, gy, gz);
  if (l > 1e-6) {
    out[0] = gx / l;
    out[1] = gy / l;
    out[2] = gz / l;
    return true;
  }
  return false;
}

function filmVyhniSePrekazkam(oko, cil, odstupFn, zvirata, minOdstup, volby, vystup) {
  const out = vystup || { oko: [0, 0, 0], bezpecne: true, odstup: Infinity, posunuto: false };
  out.oko[0] = oko[0];
  out.oko[1] = oko[1];
  out.oko[2] = oko[2];
  out.posunuto = false;

  if (!odstupFn && (!zvirata || !zvirata.length)) {
    out.bezpecne = true;
    out.odstup = Infinity;
    return out;
  }

  const mOdstup = minOdstup !== undefined ? minOdstup : FILM_KONST.minOdstup;
  const mZvire = volby && volby.odstupZvire !== undefined ? volby.odstupZvire : FILM_KONST.minOdstupZvire;
  const rezerva = volby && volby.rezerva !== undefined ? volby.rezerva : FILM_KONST.rezerva;
  // Převod prahu zvířete do společného odstupu: surfDist - posunZ >= mOdstup <=> surfDist >= mZvire
  const posunZ = mZvire - mOdstup;

  let cur = filmOdstupKamery(out.oko, odstupFn, zvirata, posunZ);
  if (cur >= mOdstup + rezerva && !(volby && volby.kontrolujVyhled)) {
    out.bezpecne = true;
    out.odstup = cur;
    return out;
  }

  filmNorm3(out.oko[0] - cil[0], out.oko[1] - cil[1], out.oko[2] - cil[2], FILM_TMP_ZPET);

  // Měkké předběžné uhnutí v pásmu rezervy zamezuje skokům při těsném průletu kolem skály
  if (cur >= mOdstup && cur < mOdstup + rezerva && rezerva > 0) {
    const q = 1 - (cur - mOdstup) / rezerva;
    const sila = q * q * rezerva * 0.45;
    if (filmGradKamery(out.oko, odstupFn, zvirata, posunZ, FILM_TMP_GRAD)) {
      filmNorm3(
        FILM_TMP_GRAD[0] * 0.75 + FILM_TMP_ZPET[0] * 0.45,
        FILM_TMP_GRAD[1] * 0.75 + FILM_TMP_ZPET[1] * 0.45,
        FILM_TMP_GRAD[2] * 0.75 + FILM_TMP_ZPET[2] * 0.45,
        FILM_TMP_UNIK,
      );
      const px = out.oko[0] + FILM_TMP_UNIK[0] * sila;
      const py = out.oko[1] + FILM_TMP_UNIK[1] * sila;
      const pz = out.oko[2] + FILM_TMP_UNIK[2] * sila;
      const novy = filmOdstupKamery([px, py, pz], odstupFn, zvirata, posunZ);
      if (novy > cur) {
        out.oko[0] = px;
        out.oko[1] = py;
        out.oko[2] = pz;
        cur = novy;
        out.posunuto = true;
      }
    }
  }

  // Tvrdé odsunutí ven z překážky, aby kamera nikdy neprošla skálou, korálem ani zvířetem
  for (let i = 0; i < 36 && cur < mOdstup; i++) {
    const maGrad = filmGradKamery(out.oko, odstupFn, zvirata, posunZ, FILM_TMP_GRAD);
    if (maGrad) {
      filmNorm3(
        FILM_TMP_GRAD[0] * 0.8 + FILM_TMP_ZPET[0] * 0.4,
        FILM_TMP_GRAD[1] * 0.8 + FILM_TMP_ZPET[1] * 0.4,
        FILM_TMP_GRAD[2] * 0.8 + FILM_TMP_ZPET[2] * 0.4,
        FILM_TMP_UNIK,
      );
    } else {
      FILM_TMP_UNIK[0] = FILM_TMP_ZPET[0];
      FILM_TMP_UNIK[1] = FILM_TMP_ZPET[1];
      FILM_TMP_UNIK[2] = FILM_TMP_ZPET[2];
    }
    const krok = Math.max(0.6, (mOdstup - cur) * 1.15);
    out.oko[0] += FILM_TMP_UNIK[0] * krok;
    out.oko[1] += FILM_TMP_UNIK[1] * krok;
    out.oko[2] += FILM_TMP_UNIK[2] * krok;
    out.posunuto = true;
    const novy = filmOdstupKamery(out.oko, odstupFn, zvirata, posunZ);
    if (novy <= cur + 0.05) {
      // Sedlo nebo úzká mezera mezi dvěma překážkami: najít nejlepší volný směr do strany či vzhůru
      const rKrok = Math.max(2.5, (mOdstup - cur) * 1.25);
      const bx = out.oko[0] - FILM_TMP_UNIK[0] * krok;
      const by = out.oko[1] - FILM_TMP_UNIK[1] * krok;
      const bz = out.oko[2] - FILM_TMP_UNIK[2] * krok;
      let nejD = cur;
      let nejX = bx,
        nejY = by,
        nejZ = bz;
      for (let k = 0; k < 6; k++) {
        const sx = k === 1 ? 1 : k === 2 ? -1 : 0;
        const sy = k === 0 ? 1 : k === 4 ? -1 : 0;
        const sz = k === 3 ? 1 : k === 5 ? -1 : 0;
        const tx = bx + sx * rKrok;
        const ty = by + sy * rKrok;
        const tz = bz + sz * rKrok;
        const td = filmOdstupKamery([tx, ty, tz], odstupFn, zvirata, posunZ);
        if (td > nejD) {
          nejD = td;
          nejX = tx;
          nejY = ty;
          nejZ = tz;
        }
      }
      if (nejD > cur + 0.01) {
        out.oko[0] = nejX;
        out.oko[1] = nejY;
        out.oko[2] = nejZ;
        cur = nejD;
      } else {
        out.oko[0] = bx;
        out.oko[1] = by;
        out.oko[2] = bz + rKrok;
        cur = filmOdstupKamery(out.oko, odstupFn, zvirata, posunZ);
      }
    } else {
      cur = novy;
    }
  }

  // Volitelná kontrola přímého výhledu: pokud mezi okem a cílem stojí skála, zkusí se přitáhnout blíže k cíli
  if (volby && volby.kontrolujVyhled && odstupFn) {
    const vx = cil[0] - out.oko[0],
      vy = cil[1] - out.oko[1],
      vz = cil[2] - out.oko[2];
    const dist = Math.hypot(vx, vy, vz);
    let blok = -1;
    for (let s = 2; s < dist - 4; s += 2) {
      const f = s / dist;
      const d = odstupFn(out.oko[0] + vx * f, out.oko[1] + vy * f, out.oko[2] + vz * f);
      if (d < 1.5) blok = f;
    }
    if (blok > 0 && blok < 0.85) {
      const f = Math.min(0.85, blok + 3 / Math.max(1, dist));
      const nx = out.oko[0] + vx * f;
      const ny = out.oko[1] + vy * f;
      const nz = out.oko[2] + vz * f;
      const nd = filmOdstupKamery([nx, ny, nz], odstupFn, zvirata, posunZ);
      if (nd >= mOdstup * 0.7) {
        out.oko[0] = nx;
        out.oko[1] = ny;
        out.oko[2] = nz;
        cur = nd;
        out.posunuto = true;
      }
    }
  }

  out.odstup = cur;
  out.bezpecne = cur >= mOdstup - 0.05;
  return out;
}

// ---------- ostření a přeostření (opticky rovnoměrně přes převrácenou vzdálenost)
function filmHodnotaOstreni(val, dCil, dSubjekt, kontext) {
  if (typeof val === 'number' && isFinite(val)) {
    return filmOmez(FILM_KONST.near, FILM_KONST.far, val);
  }
  if (val === 'subjekt' || val === 'subject') {
    return filmOmez(FILM_KONST.near, FILM_KONST.far, dSubjekt !== undefined ? dSubjekt : dCil);
  }
  if (val === 'popredi' || val === 'foreground') {
    const p = kontext && kontext.popredi;
    if (typeof p === 'number' && isFinite(p)) return filmOmez(FILM_KONST.near, FILM_KONST.far, p);
    if (p && p.length === 3 && kontext.oko) {
      return filmOmez(FILM_KONST.near, FILM_KONST.far, Math.hypot(p[0] - kontext.oko[0], p[1] - kontext.oko[1], p[2] - kontext.oko[2]));
    }
    return filmOmez(FILM_KONST.near, FILM_KONST.far, dCil * 0.45);
  }
  if (val === 'pozadi' || val === 'background') {
    const p = kontext && kontext.pozadi;
    if (typeof p === 'number' && isFinite(p)) return filmOmez(FILM_KONST.near, FILM_KONST.far, p);
    if (p && p.length === 3 && kontext.oko) {
      return filmOmez(FILM_KONST.near, FILM_KONST.far, Math.hypot(p[0] - kontext.oko[0], p[1] - kontext.oko[1], p[2] - kontext.oko[2]));
    }
    return filmOmez(FILM_KONST.near, FILM_KONST.far, dCil * 1.6);
  }
  return filmOmez(FILM_KONST.near, FILM_KONST.far, dCil);
}

function filmOstreni(spec, cas, delka, dCil, dSubjekt, kontext) {
  if (spec === undefined || spec === null || spec === 'cil' || spec === 'target') {
    return filmOmez(FILM_KONST.near, FILM_KONST.far, dCil);
  }
  if (typeof spec !== 'object') {
    return filmHodnotaOstreni(spec, dCil, dSubjekt, kontext);
  }
  const od = spec.od !== undefined ? spec.od : spec.from !== undefined ? spec.from : 'cil';
  const kam = spec.do !== undefined ? spec.do : spec.to !== undefined ? spec.to : 'subjekt';
  const vSec = spec.jednotky === 's' || spec.units === 's';
  const odC = spec.odCas !== undefined ? spec.odCas : spec.start !== undefined ? spec.start : 0;
  const doC = spec.doCas !== undefined ? spec.doCas : spec.end !== undefined ? spec.end : vSec ? delka : 1;
  const t = vSec ? cas : delka > 0 ? cas / delka : 0;
  const q = doC > odC ? filmOmez(0, 1, (t - odC) / (doC - odC)) : t >= odC ? 1 : 0;
  const u = filmKameraKrivka(filmKrivka(spec.krivka || spec.easing || 'plynula'), q);
  const d0 = filmHodnotaOstreni(od, dCil, dSubjekt, kontext);
  const d1 = filmHodnotaOstreni(kam, dCil, dSubjekt, kontext);
  // Převrácená vzdálenost (dioptrie) dává plynulé optické přeostření jako na objektivu
  const invD = (1 / d0) + (1 / d1 - 1 / d0) * u;
  return filmOmez(FILM_KONST.near, FILM_KONST.far, invD > 1e-6 ? 1 / invD : d1);
}

// ---------- rychlost času (zpomalení útoku, časosběr západu)
function filmRychlostCasu(spec, cas, delka) {
  if (spec === undefined || spec === null) return 1;
  if (typeof spec === 'number' && isFinite(spec)) {
    return filmOmez(0, FILM_KONST.maxRychlostCasu, spec);
  }
  if (Array.isArray(spec) && spec.length > 0) {
    const t = delka > 0 ? filmOmez(0, 1, cas / delka) : 0;
    const val = (k) => (k.rychlost !== undefined ? k.rychlost : k.speed !== undefined ? k.speed : 1);
    const pos = (k) => (k.t !== undefined ? k.t : k.cas !== undefined ? k.cas / Math.max(1e-3, delka) : 0);
    if (t <= pos(spec[0])) return filmOmez(0, FILM_KONST.maxRychlostCasu, val(spec[0]));
    for (let i = 0; i < spec.length - 1; i++) {
      const a = spec[i],
        b = spec[i + 1];
      const ta = pos(a),
        tb = pos(b);
      if (t <= tb) {
        const q = tb > ta ? (t - ta) / (tb - ta) : 1;
        const u = filmKrivka(b.krivka || b.easing || 'hladka')(q);
        return filmOmez(0, FILM_KONST.maxRychlostCasu, val(a) + (val(b) - val(a)) * u);
      }
    }
    return filmOmez(0, FILM_KONST.maxRychlostCasu, val(spec[spec.length - 1]));
  }
  if (typeof spec === 'object') {
    const od = spec.od !== undefined ? spec.od : spec.from !== undefined ? spec.from : 1;
    const kam = spec.do !== undefined ? spec.do : spec.to !== undefined ? spec.to : od;
    const t = delka > 0 ? filmOmez(0, 1, cas / delka) : 0;
    const odC = spec.odCas !== undefined ? spec.odCas : spec.start !== undefined ? spec.start : 0;
    const doC = spec.doCas !== undefined ? spec.doCas : spec.end !== undefined ? spec.end : 1;
    const q = doC > odC ? filmOmez(0, 1, (t - odC) / (doC - odC)) : t >= odC ? 1 : 0;
    const u = filmKrivka(spec.krivka || spec.easing || 'hladka')(q);
    return filmOmez(0, FILM_KONST.maxRychlostCasu, od + (kam - od) * u);
  }
  return 1;
}

// Numerická integrace simulovaného času uvnitř záběru (např. pro údery ve zpomalení)
function filmFilmCas(zaber, cas, kroku) {
  const delka = zaber.delka || zaber.length || zaber.sekund || FILM_KONST.vychoziDelka;
  const spec = zaber.rychlostCasu !== undefined ? zaber.rychlostCasu : zaber.timeSpeed;
  const konec = filmOmez(0, delka, cas);
  if (typeof spec !== 'object' && typeof spec !== 'number') return konec;
  if (typeof spec === 'number') return konec * filmOmez(0, FILM_KONST.maxRychlostCasu, spec);
  const n = Math.max(4, kroku || 32);
  const dt = konec / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += filmRychlostCasu(spec, (i + 0.5) * dt, delka) * dt;
  return sum;
}

// ---------- přechod a prolnutí (včetně klidného režimu)
function filmPrechod(spec, cas, delka, klidne, jePosun, vystup) {
  const out = vystup || { prolnuti: 1, strih: 'prolnuti', barva: null, fazeKlidne: null, vstup: 0.8, vystup: 0.8 };
  const s = spec || {};
  const typ = filmTypPrechodu(s.typ || s.type);
  const pul = Math.max(0.01, delka * 0.45);
  let vstup = s.vstup !== undefined ? s.vstup : s.in !== undefined ? s.in : typ === 'strih' ? 0 : FILM_KONST.vychoziVstup;
  let vyst = s.vystup !== undefined ? s.vystup : s.out !== undefined ? s.out : typ === 'strih' ? 0 : FILM_KONST.vychoziVystup;
  let barva = s.barva || s.color || (typ === 'bila' ? FILM_TMP_BARVA_BILA : typ === 'cerna' ? FILM_TMP_BARVA_CERNA : null);
  let fazeKlidne = null;

  if (klidne && typ === 'strih') {
    vstup = Math.min(pul, Math.max(vstup, FILM_KONST.klidneStrih));
    vyst = Math.min(pul, Math.max(vyst, FILM_KONST.klidneStrih));
  }
  vstup = Math.min(pul, Math.max(0, vstup));
  vyst = Math.min(pul, Math.max(0, vyst));

  let p = 1;
  if (vstup > 0 && cas < vstup) p = Math.min(p, FILM_KRIVKY.hladka(filmOmez(0, 1, cas / vstup)));
  if (vyst > 0 && cas > delka - vyst) p = Math.min(p, FILM_KRIVKY.hladka(filmOmez(0, 1, (delka - cas) / vyst)));

  // V klidném režimu se jízda nahradí dvěma statickými obrazy a měkkým prolnutím uprostřed
  if (klidne && jePosun) {
    const f = Math.min(pul * 0.7, FILM_KONST.klidneFade);
    const stred = delka * 0.5;
    if (cas < stred) {
      fazeKlidne = 'od';
      if (cas > stred - f) {
        p = Math.min(p, FILM_KRIVKY.hladka(filmOmez(0, 1, (stred - cas) / f)));
      }
    } else {
      fazeKlidne = 'do';
      if (cas < stred + f) {
        p = Math.min(p, FILM_KRIVKY.hladka(filmOmez(0, 1, (cas - stred) / f)));
      }
    }
  }

  out.prolnuti = filmOmez(0, 1, p);
  out.strih = klidne && typ === 'strih' ? 'prolnuti' : typ;
  out.barva = barva;
  out.fazeKlidne = fazeKlidne;
  out.vstup = vstup;
  out.vystup = vyst;
  return out;
}

// ---------- hlavní vyhodnocení záběru
function filmZaber(zaber, cas, kontext, cil) {
  const out = cil || filmNovyVystup();
  const z = zaber || {};
  const ctx = kontext || {};
  const pomer = ctx.pomer > 0 ? ctx.pomer : FILM_KONST.vychoziPomer;
  const naVysku = pomer < 1;
  const klidne = Boolean(ctx.klidne);
  const delka = Math.max(0.1, z.delka !== undefined ? z.delka : z.length !== undefined ? z.length : z.sekund || FILM_KONST.vychoziDelka);
  const c = filmOmez(0, delka, cas || 0);
  const t = c / delka;

  // Přepsání pro orientaci displeje (Duo na výšku vs na šířku)
  const orient = naVysku ? z.naVysku || z.portrait : z.naSirku || z.landscape;
  const odRaw = (orient && (orient.od || orient.from)) || z.od || z.from || null;
  const doRaw = (orient && (orient.do || orient.to)) || z.do || z.to || odRaw;
  const krivka = filmKrivka((orient && (orient.krivka || orient.easing)) || z.krivka || z.easing || 'plynula');
  const velKlic = (orient && (orient.velikost || orient.size)) || z.velikost || z.size || null;
  const vel = filmVel(velKlic);
  const u = filmKameraKrivka(krivka, t);

  const prechodSpec = z.prechod || z.transition;
  const rychlostSpec = z.rychlostCasu !== undefined ? z.rychlostCasu : z.timeSpeed;
  const uhel = filmUhel(pomer);

  out.cas = c;
  out.delka = delka;
  out.t = t;
  out.u = u;
  out.uhel = uhel;
  out.klidne = klidne;
  out.rychlostCasu = filmRychlostCasu(rychlostSpec, c, delka);

  // Záběr nad hladinou (od: null, do: null, např. záběry 1 a 2 ve scénáři)
  if (!odRaw && !doRaw) {
    filmPrechod(prechodSpec, c, delka, klidne, false, FILM_TMP_PRE);
    out.mimoVodu = true;
    out.prolnuti = FILM_TMP_PRE.prolnuti;
    out.strih = FILM_TMP_PRE.strih;
    out.prolnutiBarva = FILM_TMP_PRE.barva;
    out.fazeKlidne = null;
    out.chveni = 0;
    out.bezpecne = true;
    out.odstupKamery = Infinity;
    out.ostreni = FILM_KONST.far * 0.5;
    out.posunTretin[0] = 0;
    out.posunTretin[1] = 0;
    return out;
  }
  out.mimoVodu = false;

  const pA = filmNormPoza(odRaw || doRaw, FILM_TMP_POZ_A);
  const pB = filmNormPoza(doRaw || odRaw, FILM_TMP_POZ_B);
  const jePosun = filmRozdilPoz(pA, pB) > 0.5;

  filmPrechod(prechodSpec, c, delka, klidne, jePosun, FILM_TMP_PRE);
  out.prolnuti = FILM_TMP_PRE.prolnuti;
  out.strih = FILM_TMP_PRE.strih;
  out.prolnutiBarva = FILM_TMP_PRE.barva;
  out.fazeKlidne = FILM_TMP_PRE.fazeKlidne;

  // V klidném režimu drží statický obraz od nebo do (přepne se v době prolnutí uprostřed)
  const uPohyb = klidne && jePosun ? (FILM_TMP_PRE.fazeKlidne === 'do' ? 1 : 0) : u;
  filmMeziPoza(pA, pB, uPohyb, FILM_TMP_POZ_M);

  // Sledování subjektu (předem vyhlazený stav nebo čisté vyhodnocení trajektorie)
  let maSubjekt = false;
  let dSubjekt = FILM_TMP_POZ_M.d;
  let smerPlavani = null;
  const subjSpec = z.subjekt || z.subject;
  const subjCtx = ctx.subjekt || null;
  let stavSub = null;

  if (ctx.stavSledovani && ctx.stavSledovani.maStav) {
    stavSub = ctx.stavSledovani;
    maSubjekt = true;
  } else if (typeof subjCtx === 'function') {
    const tSled = klidne && jePosun ? (FILM_TMP_PRE.fazeKlidne === 'do' ? delka : 0) : c;
    stavSub = filmSledujTrajektorii(subjCtx, tSled, z.sledovani || ctx.sledovani, FILM_TMP_STAV);
    maSubjekt = true;
  } else if (subjCtx && subjCtx.poz) {
    FILM_TMP_SUB.poz[0] = subjCtx.poz[0];
    FILM_TMP_SUB.poz[1] = subjCtx.poz[1];
    FILM_TMP_SUB.poz[2] = subjCtx.poz[2];
    if (subjCtx.smer) {
      FILM_TMP_SUB.smer[0] = subjCtx.smer[0];
      FILM_TMP_SUB.smer[1] = subjCtx.smer[1];
      FILM_TMP_SUB.smer[2] = subjCtx.smer[2];
      smerPlavani = FILM_TMP_SUB.smer;
    }
    FILM_TMP_SUB.polomer = subjCtx.polomer || 2;
    maSubjekt = true;
  }

  if (stavSub) {
    FILM_TMP_SUB.poz[0] = stavSub.poz[0];
    FILM_TMP_SUB.poz[1] = stavSub.poz[1];
    FILM_TMP_SUB.poz[2] = stavSub.poz[2];
    smerPlavani = stavSub.smer;
    FILM_TMP_SUB.polomer = (subjSpec && typeof subjSpec === 'object' && subjSpec.polomer) || (subjCtx && subjCtx.polomer) || 2;
  }

  // Pokud záběr sleduje subjekt, přenese cíl ke sledovanému zvířeti (a při zadání velikosti přepočítá vzdálenost)
  if (maSubjekt) {
    const vaha = subjSpec && typeof subjSpec === 'object' && subjSpec.vaha !== undefined ? subjSpec.vaha : 1;
    FILM_TMP_POZ_M.c[0] += (FILM_TMP_SUB.poz[0] - FILM_TMP_POZ_M.c[0]) * vaha;
    FILM_TMP_POZ_M.c[1] += (FILM_TMP_SUB.poz[1] - FILM_TMP_POZ_M.c[1]) * vaha;
    FILM_TMP_POZ_M.c[2] += (FILM_TMP_SUB.poz[2] - FILM_TMP_POZ_M.c[2]) * vaha;
    const polomer =
      (subjSpec && typeof subjSpec === 'object' && (subjSpec.polomer || (subjSpec.delka ? subjSpec.delka * 0.5 : 0))) ||
      FILM_TMP_SUB.polomer;
    const maExplicitniD =
      (odRaw && (odRaw.vzdalenost !== undefined || odRaw.d !== undefined)) ||
      (doRaw && (doRaw.vzdalenost !== undefined || doRaw.d !== undefined));
    if (velKlic && !maExplicitniD) {
      FILM_TMP_POZ_M.d = filmVzdalenostProVelikost(polomer, velKlic, pomer, z);
    } else if (z.prizpusobPomeru && naVysku) {
      // Na výšku mírně oddálí záběr, pokud by se subjekt nevešel na šířku užšího displeje
      const dFit = filmVzdalenostProVelikost(polomer, velKlic || 'stredni', pomer, z);
      if (dFit > FILM_TMP_POZ_M.d) FILM_TMP_POZ_M.d = Math.min(FILM_KONST.maxVzdal, FILM_TMP_POZ_M.d + (dFit - FILM_TMP_POZ_M.d) * 0.6);
    }
  }

  // Výchozí poloha oka před úpravou třetin
  filmOko(FILM_TMP_POZ_M, FILM_TMP_OKO);

  // Rámcování na třetiny: automaticky u sledovaného subjektu nebo když to záběr vyžaduje
  const tretinySpec = (orient && orient.tretiny !== undefined ? orient.tretiny : z.tretiny !== undefined ? z.tretiny : z.thirds);
  const pouzitTretiny = tretinySpec !== undefined ? tretinySpec : maSubjekt ? 'auto' : false;
  if (pouzitTretiny !== false) {
    FILM_TMP_RAM_OPTS.tretiny = pouzitTretiny;
    FILM_TMP_RAM_OPTS.velikost = velKlic || 'stredni';
    FILM_TMP_RAM_OPTS.bezpecnaZona = ctx.bezpecnaZona;
    filmRamecek(FILM_TMP_POZ_M.c, FILM_TMP_OKO, uhel, pomer, smerPlavani, FILM_TMP_RAM_OPTS, FILM_TMP_RAM);
    const dx = FILM_TMP_RAM.cil[0] - FILM_TMP_POZ_M.c[0];
    const dy = FILM_TMP_RAM.cil[1] - FILM_TMP_POZ_M.c[1];
    const dz = FILM_TMP_RAM.cil[2] - FILM_TMP_POZ_M.c[2];
    FILM_TMP_OKO[0] += dx;
    FILM_TMP_OKO[1] += dy;
    FILM_TMP_OKO[2] += dz;
    FILM_TMP_CIL[0] = FILM_TMP_RAM.cil[0];
    FILM_TMP_CIL[1] = FILM_TMP_RAM.cil[1];
    FILM_TMP_CIL[2] = FILM_TMP_RAM.cil[2];
    out.posunTretin[0] = FILM_TMP_RAM.posun[0];
    out.posunTretin[1] = FILM_TMP_RAM.posun[1];
  } else {
    FILM_TMP_CIL[0] = FILM_TMP_POZ_M.c[0];
    FILM_TMP_CIL[1] = FILM_TMP_POZ_M.c[1];
    FILM_TMP_CIL[2] = FILM_TMP_POZ_M.c[2];
    out.posunTretin[0] = 0;
    out.posunTretin[1] = 0;
  }

  // Jemné chvění (např. záběr 28 — vyděšený hrdina); při klidném režimu zcela vypnuto.
  // Okrajová obálka drží na začátku a na konci záběru nulovou polohu i rychlost.
  let chveniVel = 0;
  const chv = z.chveni || z.shake;
  if (!klidne && chv && chv.sila > 0) {
    const fr = chv.frekvence || 4.5;
    const utlum = chv.utlum !== undefined ? Math.exp(-chv.utlum * t) : 1;
    const okraj = Math.min(1, Math.min(t, 1 - t) / 0.12);
    chveniVel = chv.sila * utlum * okraj * okraj * (3 - 2 * okraj);
    FILM_TMP_OKO[0] += Math.sin(c * fr * 1.13) * chveniVel;
    FILM_TMP_OKO[1] += Math.sin(c * fr * 1.71 + 1.3) * chveniVel * 0.7;
  }
  out.chveni = chveniVel;

  // Vyhýbání skále, korálům a zvířatům
  const minOdstup =
    z.odstup !== undefined
      ? z.odstup
      : z.clearance !== undefined
        ? z.clearance
        : Math.min(FILM_KONST.minOdstup, vel.minOdstup);
  FILM_TMP_VYH_OPTS.odstupZvire = z.odstupZvire;
  FILM_TMP_VYH_OPTS.rezerva = ctx.rezerva;
  FILM_TMP_VYH_OPTS.kontrolujVyhled = Boolean(z.kontrolujVyhled || ctx.kontrolujVyhled);
  filmVyhniSePrekazkam(FILM_TMP_OKO, FILM_TMP_CIL, ctx.odstup, ctx.zvirata, minOdstup, FILM_TMP_VYH_OPTS, FILM_TMP_VYH);

  // Zapsání výsledku a dopočet kulových souřadnic pro volnou kameru (#52)
  out.oko[0] = FILM_TMP_VYH.oko[0];
  out.oko[1] = FILM_TMP_VYH.oko[1];
  out.oko[2] = FILM_TMP_VYH.oko[2];
  out.cil[0] = FILM_TMP_CIL[0];
  out.cil[1] = FILM_TMP_CIL[1];
  out.cil[2] = FILM_TMP_CIL[2];
  out.bezpecne = FILM_TMP_VYH.bezpecne;
  out.odstupKamery = FILM_TMP_VYH.odstup;

  const rx = out.oko[0] - out.cil[0];
  const ry = out.oko[1] - out.cil[1];
  const rz = out.oko[2] - out.cil[2];
  const d = Math.hypot(rx, ry, rz) || 1;
  out.vzdalenost = d;
  out.azimut = Math.atan2(rx, rz);
  out.vyska = Math.asin(filmOmez(-1, 1, ry / d));
  out.smer[0] = -rx / d;
  out.smer[1] = -ry / d;
  out.smer[2] = -rz / d;

  out.poza.c[0] = out.cil[0];
  out.poza.c[1] = out.cil[1];
  out.poza.c[2] = out.cil[2];
  out.poza.a = out.azimut;
  out.poza.e = out.vyska;
  out.poza.d = out.vzdalenost;

  if (maSubjekt) {
    dSubjekt = Math.hypot(
      FILM_TMP_SUB.poz[0] - out.oko[0],
      FILM_TMP_SUB.poz[1] - out.oko[1],
      FILM_TMP_SUB.poz[2] - out.oko[2],
    );
  } else {
    dSubjekt = d;
  }

  const ostreniSpec = z.ostreni !== undefined ? z.ostreni : z.focus;
  FILM_TMP_OST_CTX.popredi = ctx.popredi;
  FILM_TMP_OST_CTX.pozadi = ctx.pozadi;
  FILM_TMP_OST_CTX.oko = out.oko;
  out.ostreni = filmOstreni(ostreniSpec, c, delka, d, dSubjekt, FILM_TMP_OST_CTX);
  return out;
}

// ---------- předpřipravení dlaždic pro střih (vrací cílovou polohu příštího záběru)
function filmPredchystej(zabery, celkovyCas, predstih, kontext) {
  if (!zabery || !zabery.length) return null;
  const pr = predstih !== undefined ? predstih : FILM_KONST.predstih;
  let sum = 0;
  for (let i = 0; i < zabery.length; i++) {
    const z = zabery[i];
    const delka = z.delka !== undefined ? z.delka : z.length !== undefined ? z.length : z.sekund || FILM_KONST.vychoziDelka;
    const konec = sum + delka;
    if (celkovyCas < konec) {
      const zbyva = konec - celkovyCas;
      if (zbyva <= pr && i + 1 < zabery.length) {
        const dalsi = zabery[i + 1];
        const v = filmZaber(dalsi, 0, kontext);
        return {
          index: i + 1,
          zbyva,
          mimoVodu: v.mimoVodu,
          poza: v.poza,
          oko: v.oko,
          cil: v.cil,
        };
      }
      return null;
    }
    sum = konec;
  }
  return null;
}

// ---------- převod položky z docs/film/shots.json na datový záběr
function filmZeScenare(surovy) {
  const k = surovy.kamera || {};
  const z = {
    cislo: surovy.cislo,
    delka: surovy.sekund || FILM_KONST.vychoziDelka,
    od: k.od || null,
    do: k.do || null,
    scena: surovy.scena || '',
    svetlo: surovy.svetlo || '',
    titulek: surovy.titulek || '',
    pohyb: k.pohyb || '',
    krivka: 'plynula',
    prechod: { typ: 'prolnuti', vstup: FILM_KONST.vychoziVstup, vystup: FILM_KONST.vychoziVystup },
  };
  const p = (k.pohyb || '').toLowerCase();
  if (p.includes('prolnutí do bílé')) {
    z.prechod = { typ: 'bila', vstup: 0.8, vystup: 1.8, barva: [1, 1, 1] };
  }
  if (p.includes('chvění')) {
    z.chveni = { sila: 0.25, frekvence: 12, utlum: 1.6 };
  }
  if (p.includes('rychlý odjezd')) {
    z.krivka = 'dojezd';
  }
  if (p.includes('zpomalený') || (surovy.akce || '').toLowerCase().includes('zpomaleně')) {
    z.rychlostCasu = [
      { t: 0, rychlost: 1 },
      { t: 0.25, rychlost: 0.25 },
      { t: 0.55, rychlost: 0.25 },
      { t: 0.8, rychlost: 1 },
      { t: 1, rychlost: 1 },
    ];
  }
  if (p.includes('přeostření')) {
    z.ostreni = { od: 'popredi', do: 'subjekt', odCas: 0.25, doCas: 0.75, krivka: 'plynula' };
  }
  return z;
}
