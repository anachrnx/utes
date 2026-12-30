// ---------- zásahy do útesu: oteplení, vylovení býložravců, odlov dravců, splach živin a klasické pohromy
// Každý zásah je popsaný daty (síla, průběh ve dnech, vliv na vstupy ekoVstup()).
// Všechny viditelné texty jsou pohromadě v ZASAHY_TEXTY (cs/en) kvůli pozdějšímu přesunu do src/texts.js (#68).
const ZASAHY_TEXTY = {
  cs: {
    nadpis: 'Zásahy do útesu',
    velkeNadpis: 'Dlouhodobé zásahy',
    udalostiNadpis: 'Náhlé události',
    sila: 'Síla zásahu',
    slaby: 'Slabý',
    stredni: 'Střední',
    silny: 'Silný',
    aktivni: 'Probíhá',
    zotaveni: 'Zotavuje se',
    dnu: (n) => (n < 1 ? 'méně než den' : n == 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`),
    zbyva: (n) =>
      n < 1 ? 'zbývá méně než den' : n == 1 ? 'zbývá 1 den' : n < 5 ? `zbývají ${n} dny` : `zbývá ${n} dní`,
    hraUpozorneni:
      'Následky zásahu se uloží do tvého útesu. Péčí se ale dá všechno napravit a žádný druh nevymře. Opravdu chceš zásah spustit?',
    hraPotvrdit: 'Spustit zásah',
    hraZrusit: 'Zrušit',
    srovnatOtevrit: 'Srovnat bez zásahu',
    srovnatZavrit: 'Skrýt srovnání',
    srovnatNadpis: 'Útes se zásahem a bez něj',
    srovnatTed: (d) => `${d.toFixed(1).replace('.', ',')} dne od zásahu`,
    srovnatVyhled: (d) => `Výhled na ${d} dní, se zásahem a bez něj`,
    legendaSe: 'Se zásahem',
    legendaBez: 'Bez zásahu',
    osaNadpis: 'Zásahy na časové ose',
    osaDen: (d) => `${Math.round(d)}. den`,
    pricinaZotaveni: (jm) => `Útes se zotavuje po zásahu: ${jm}.`,
    pricinaVypis: (casti) => casti.join(' '),
    veliciny: {
      koraly: 'Korály',
      beleni: 'Bělení',
      rasy: 'Řasy',
      plankton: 'Plankton',
      zakal: 'Zákal vody',
      bylozravci: 'Býložravci',
      dravci: 'Dravci',
      korist: 'Kořist',
    },
    druhy: {
      otepleni: {
        nazev: 'Oteplení vody',
        kratky: 'Oteplení',
        popis: 'Korály bělají a slábnou, řasy se šíří.',
        pricina: (s) => `Kvůli oteplení vody (${s} %) korály bělají a slábnou a řasy se šíří.`,
      },
      bylozravci: {
        nazev: 'Vylovení býložravců',
        kratky: 'Bez býložravců',
        popis: 'Ubude ryb, které spásají řasy. Řasy přerostou a korály zeslábnou.',
        pricina: (s) => `Po vylovení býložravců (${s} %) řasy přerůstají a korály slábnou.`,
      },
      dravci: {
        nazev: 'Odlov dravců',
        kratky: 'Bez dravců',
        popis: 'Ubude dravců a hejna jejich kořisti se přemnoží.',
        pricina: (s) => `Po odlovu dravců (${s} %) se jejich kořist přemnožuje.`,
      },
      ziviny: {
        nazev: 'Splach živin',
        kratky: 'Splach živin',
        popis: 'Plankton a řasy se přemnoží a voda se zakalí.',
        pricina: (s) => `Kvůli splachu živin (${s} %) se přemnožil plankton i řasy a voda se zakalila.`,
      },
      boure: {
        nazev: 'Bouřka',
        kratky: 'Bouřka',
        popis: 'Zakalí vodu a korály mají méně světla.',
        pricina: (s) => `Bouřka (${s} %) zakalila vodu, rozvířila živiny a ubrala korálům světlo.`,
      },
      hvezda: {
        nazev: 'Hvězdice trnová koruna',
        kratky: 'Hvězdice',
        popis: 'Žere korály a oslabuje je.',
        pricina: (s) => `Trnová koruna (${s} %) žere korály a oslabuje je.`,
      },
      sit: {
        nazev: 'Rybářská síť',
        kratky: 'Síť',
        popis: 'Stíní korálům a překáží rybám.',
        pricina: (s) => `Rybářská síť (${s} %) stíní korálům a překáží rybám.`,
      },
      lahev: {
        nazev: 'Plastová lahev',
        kratky: 'Lahev',
        popis: 'Stíní korálu a špiní vodu.',
        pricina: (s) => `Plastová lahev (${s} %) stíní korálu a trochu špiní vodu.`,
      },
      hlina: {
        nazev: 'Hlína po dešti',
        kratky: 'Hlína',
        popis: 'Zakalí vodu a usadí se na korálech.',
        pricina: (s) => `Hlína po dešti (${s} %) zakalila vodu a dusí korály.`,
      },
    },
  },
  en: {
    nadpis: 'Reef disturbances',
    velkeNadpis: 'Long-lasting disturbances',
    udalostiNadpis: 'Sudden events',
    sila: 'Disturbance strength',
    slaby: 'Mild',
    stredni: 'Moderate',
    silny: 'Strong',
    aktivni: 'Active',
    zotaveni: 'Recovering',
    dnu: (n) => (n < 1 ? 'less than a day' : n == 1 ? '1 day' : `${n} days`),
    zbyva: (n) => (n < 1 ? 'less than a day left' : n == 1 ? '1 day left' : `${n} days left`),
    hraUpozorneni:
      'The effects of this disturbance will be saved to your reef. With care the reef can fully recover, and no species will die out. Start it anyway?',
    hraPotvrdit: 'Start disturbance',
    hraZrusit: 'Cancel',
    srovnatOtevrit: 'Compare without disturbance',
    srovnatZavrit: 'Hide comparison',
    srovnatNadpis: 'The reef with and without the disturbance',
    srovnatTed: (d) => `${d.toFixed(1)} days after the disturbance`,
    srovnatVyhled: (d) => `${d}-day outlook, with and without the disturbance`,
    legendaSe: 'With disturbance',
    legendaBez: 'Without disturbance',
    osaNadpis: 'Disturbances on the timeline',
    osaDen: (d) => `Day ${Math.round(d)}`,
    pricinaZotaveni: (jm) => `The reef is recovering from: ${jm}.`,
    pricinaVypis: (casti) => casti.join(' '),
    veliciny: {
      koraly: 'Corals',
      beleni: 'Bleaching',
      rasy: 'Algae',
      plankton: 'Plankton',
      zakal: 'Cloudy water',
      bylozravci: 'Grazers',
      dravci: 'Predators',
      korist: 'Prey',
    },
    druhy: {
      otepleni: {
        nazev: 'Water warming',
        kratky: 'Warming',
        popis: 'Corals bleach and weaken, algae spread.',
        pricina: (s) => `Warmer water (${s}%) is bleaching and weakening the corals while algae spread.`,
      },
      bylozravci: {
        nazev: 'Overfishing of grazers',
        kratky: 'No grazers',
        popis: 'With fewer fish to graze them, algae overgrow the corals.',
        pricina: (s) => `With grazers fished out (${s}%), algae are overgrowing the corals and weakening them.`,
      },
      dravci: {
        nazev: 'Removing predators',
        kratky: 'No predators',
        popis: 'With fewer predators, their prey multiplies.',
        pricina: (s) => `With predators removed (${s}%), their prey is multiplying.`,
      },
      ziviny: {
        nazev: 'Nutrient run-off',
        kratky: 'Run-off',
        popis: 'Plankton and algae bloom and the water turns cloudy.',
        pricina: (s) => `Nutrient run-off (${s}%) made plankton and algae bloom and turned the water cloudy.`,
      },
      boure: {
        nazev: 'Storm',
        kratky: 'Storm',
        popis: 'Clouds the water and leaves corals with less light.',
        pricina: (s) => `A storm (${s}%) clouded the water, stirred up nutrients and left the corals with less light.`,
      },
      hvezda: {
        nazev: 'Crown-of-thorns starfish',
        kratky: 'Starfish',
        popis: 'Feeds on corals and weakens them.',
        pricina: (s) => `A crown-of-thorns starfish (${s}%) is feeding on corals and weakening them.`,
      },
      sit: {
        nazev: 'Fishing net',
        kratky: 'Net',
        popis: 'Shades corals and gets in the way of fish.',
        pricina: (s) => `A fishing net (${s}%) is shading the corals and getting in the way of the fish.`,
      },
      lahev: {
        nazev: 'Plastic bottle',
        kratky: 'Bottle',
        popis: 'Shades a coral and pollutes the water.',
        pricina: (s) => `A plastic bottle (${s}%) is shading a coral and slightly polluting the water.`,
      },
      hlina: {
        nazev: 'Silt after rain',
        kratky: 'Silt',
        popis: 'Clouds the water and settles on corals.',
        pricina: (s) => `Silt washed in by rain (${s}%) has clouded the water and is smothering the corals.`,
      },
    },
  },
};

const zasahJazyk = () => (typeof JAZYK == 'string' && ZASAHY_TEXTY[JAZYK] ? JAZYK : 'cs'),
  zT = () => ZASAHY_TEXTY[zasahJazyk()];

// Ikony pro dlouhodobé zásahy a bouřku (klasické pohromy berou kresbu z KRESBY, pokud existuje)
const ZASAHY_IKONY = {
  otepleni:
    '<svg viewBox="0 0 32 32" fill="none"><rect x="13" y="4" width="6" height="16" rx="3" stroke="#ffd23f" stroke-width="1.8"/><circle cx="16" cy="23" r="4.5" fill="#ff6b4a"/><path d="M16 11v12" stroke="#ff6b4a" stroke-width="2.6" stroke-linecap="round"/><path d="M23 7h4M23 11h3M23 15h4" stroke="#ffd23f" stroke-width="1.5" stroke-linecap="round"/></svg>',
  bylozravci:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M6 17c4-4 10-5 15-3 3 1 5 3 6 4-2 2-4 3-7 4-5 1-10 0-14-5z" fill="#e6c44c"/><path d="M3 13l4 4-4 4z" fill="#c99b2e"/><path d="M5 7l22 18" stroke="#ff8a5c" stroke-width="2.2" stroke-linecap="round"/></svg>',
  dravci:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M5 17c4-5 10-7 16-5 4 1 6 3 8 5-3 3-6 4-10 4-5 0-10-1-14-4z" fill="#d96846"/><path d="M12 12l4-5 3 5" fill="#b84a2a"/><path d="M5 7l22 18" stroke="#ff8a5c" stroke-width="2.2" stroke-linecap="round"/></svg>',
  ziviny:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M4 21c4-2 8 2 12 0s8 2 12 0v7H4z" fill="#4f9a62" opacity=".75"/><circle cx="9" cy="14" r="2.4" fill="#8ad87a"/><circle cx="16" cy="11" r="3" fill="#6cc768"/><circle cx="23" cy="15" r="2.2" fill="#8ad87a"/><circle cx="13" cy="18" r="1.8" fill="#a8e48c"/><circle cx="20" cy="19" r="1.6" fill="#a8e48c"/></svg>',
  boure:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M8 19a5 5 0 0 1-.4-10A7 7 0 0 1 21 8a5.5 5.5 0 0 1 1 11z" fill="#9fb8c4"/><path d="M17 19l-3 6h4l-3 5" stroke="#ffd23f" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

// ---------- data zásahů: délka ve dnech, náběh, doznění, jaké veličiny ovlivňují a jak mění vstupy v ekoVstup()
const ZASAHY_DRUHY = {
  otepleni: {
    skupina: 'velke',
    delka: 18,
    nabeh: 1.8,
    dozneni: 4.5,
    veliciny: ['koraly', 'beleni', 'rasy', 'ryby'],
    vstup(u, v) {
      v.teplo = e01((v.teplo || 0) + u);
    },
    okamzik(sila) {
      EKO.bel = Math.max(EKO.bel || 0, 0.22 * sila);
      ekoT = 0;
      if (typeof ekoVid == 'function') EKV = ekoVid();
      if (typeof zadej == 'function' && typeof Ld != 'undefined') zadej(Ld, 2.2);
      if (typeof noveSvetlo == 'function') noveSvetlo(2.2);
    },
  },
  bylozravci: {
    skupina: 'velke',
    delka: 21,
    nabeh: 1.2,
    dozneni: 4,
    veliciny: ['bylozravci', 'rasy', 'koraly'],
    vstup(u, v) {
      v.lovByl = e01((v.lovByl || 0) + u);
    },
    okamzik(sila) {
      EKO.n.b = e01(EKO.n.b * (1 - 0.35 * sila), 0.08, 1.6);
      ekoT = 0;
    },
  },
  dravci: {
    skupina: 'velke',
    delka: 24,
    nabeh: 1.2,
    dozneni: 4,
    veliciny: ['dravci', 'korist', 'ryby'],
    vstup(u, v) {
      v.lovDrav = e01((v.lovDrav || 0) + u);
    },
    okamzik(sila) {
      for (const k of ['kan', 'per', 'mur', 'kra']) EKO.n[k] = e01(EKO.n[k] * (1 - 0.45 * sila), 0.08, 1.6);
      ekoT = 0;
    },
  },
  ziviny: {
    skupina: 'velke',
    delka: 16,
    nabeh: 1.4,
    dozneni: 4,
    veliciny: ['ziviny', 'plankton', 'rasy', 'zakal', 'voda', 'koraly'],
    vstup(u, v) {
      v.splach = e01((v.splach || 0) + u);
    },
    okamzik(sila) {
      EKO.z = e01(EKO.z + 0.2 * sila);
      EKO.p = e01(EKO.p + 0.22 * sila);
      EKO.kal = Math.max(EKO.kal, 0.38 * sila);
      ekoT = 0;
      if (typeof noveSvetlo == 'function') noveSvetlo(2.2);
    },
  },
  boure: {
    skupina: 'udalosti',
    delka: 4,
    nabeh: 0.35,
    dozneni: 1.2,
    veliciny: ['zakal', 'voda', 'ziviny', 'plankton', 'koraly'],
    vstup(u, v) {
      v.bour = e01(Math.max(v.bour || 0, u));
      v.des = e01(Math.max(v.des || 0, 0.55 * u));
      v.sv = e01((v.sv ?? 0.8) * (1 - 0.35 * u), 0.12, 1);
    },
    okamzik(sila) {
      if (typeof BOUR != 'undefined') BOUR = Math.max(BOUR, 0.85 * sila);
      EKO.kal = Math.max(EKO.kal, 0.55 * sila);
      ekoT = 0;
      if (typeof noveSvetlo == 'function') noveSvetlo(2.2);
    },
  },
  hvezda: {
    skupina: 'udalosti',
    delka: 10,
    nabeh: 0.6,
    dozneni: 2,
    veliciny: ['koraly'],
    vstup(u, v) {
      v.hvezda = e01((v.hvezda || 0) + u);
    },
    okamzik() {
      if (typeof UVOD != 'undefined') UVOD = false;
      if (typeof neporNova == 'function') neporNova('hvezda');
    },
  },
  sit: {
    skupina: 'udalosti',
    delka: 10,
    nabeh: 0.6,
    dozneni: 2,
    veliciny: ['koraly', 'ryby', 'korist'],
    vstup(u, v) {
      v.sit = e01((v.sit || 0) + u);
    },
    okamzik() {
      if (typeof UVOD != 'undefined') UVOD = false;
      if (typeof neporNova == 'function') neporNova('sit');
    },
  },
  lahev: {
    skupina: 'udalosti',
    delka: 12,
    nabeh: 0.6,
    dozneni: 2,
    veliciny: ['koraly', 'ziviny'],
    vstup(u, v) {
      v.lahev = e01((v.lahev || 0) + u);
    },
    okamzik() {
      if (typeof UVOD != 'undefined') UVOD = false;
      if (typeof neporNova == 'function') neporNova('lahev');
    },
  },
  hlina: {
    skupina: 'udalosti',
    delka: 8,
    nabeh: 0.4,
    dozneni: 2.5,
    veliciny: ['zakal', 'voda', 'koraly', 'hl'],
    vstup(u, v) {
      v.des = e01(Math.max(v.des || 0, u));
    },
    okamzik(sila) {
      EKO.kh = Math.max(EKO.kh, 0.75 * sila);
      EKO.hl = Math.max(EKO.hl, 0.85 * sila);
      EKO.oc = [];
      ekoT = 0;
      if (typeof ekoVid == 'function') EKV = ekoVid();
      if (typeof noveSvetlo == 'function') noveSvetlo(3);
      if (typeof zadej == 'function' && typeof Ld != 'undefined') zadej(Ld, 2.5);
    },
  },
};

const ZASAHY_PORADI = Object.keys(ZASAHY_DRUHY);
const ZASAH_MAX_AKT = 12,
  ZASAH_MAX_LOG = 16;

// průběh jednoho zásahu v čase t (ve dnech): plynulý náběh, vrchol a doznění v rozsahu 0–1
function zasahPrubeh(z) {
  const d = ZASAHY_DRUHY[z && z.typ];
  if (!d || z.t < 0 || z.t >= z.delka) return 0;
  const nab = Math.min(d.nabeh, z.delka * 0.4),
    doz = Math.min(d.dozneni, z.delka * 0.5),
    nah = nab > 0 ? eS(0, nab, z.t + 0.25 * nab) : 1,
    dolu = doz > 0 ? 1 - eS(z.delka - doz, z.delka, z.t) : 1;
  return e01(nah * dolu);
}

// ---------- jediné napojení na historii (#55): až bude ekoUdalost v repozitáři, označí zásahy na časové ose
function zasahDoHistorie(akce, z) {
  if (typeof ekoUdalost == 'function') ekoUdalost('zasah:' + z.typ, akce, z.typ, null, Math.max(0.5, z.sila));
  if (typeof osaVykresliZnacky == 'function') osaVykresliZnacky();
}

// ---------- napojení na ekoVstup() a ekoKrok()
function zasahDoVstupu(zaklad, e) {
  const Z = e && e.zas;
  if (!Z || !Z.length) return zaklad;
  const v = { ...zaklad, _zaklad: zaklad };
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i],
      d = ZASAHY_DRUHY[z.typ];
    if (!d) continue;
    const u = z.sila * zasahPrubeh(z);
    if (u > 1e-4) d.vstup(u, v);
  }
  return v;
}

// srovnávací základ živého útesu (stav těsně před zásahem); nikdy nemění živý EKO
let ZAS_SROV = null;

function zasahKrokVstup(e, v, d) {
  if (e === EKO && ZAS_SROV) ZAS_SROV.uplynulo += d;
  const Z = e && e.zas;
  if (!Z || !Z.length) return v;
  const zaklad = v._zaklad || v,
    w = zasahDoVstupu(zaklad, e);
  for (let i = Z.length - 1; i >= 0; i--) {
    Z[i].t += d;
    if (Z[i].t >= Z[i].delka) {
      const kon = Z[i];
      Z.splice(i, 1);
      if (e === EKO) zasahDoHistorie('konec', kon);
    }
  }
  return w;
}

// kolik bouřky právě dodává zásah Bouřka (0 když neběží → žádná změna živého útesu)
function zasahBoure() {
  if (!EKO.zas || !EKO.zas.length) return 0;
  let b = 0;
  for (let i = 0; i < EKO.zas.length; i++) {
    const z = EKO.zas[i];
    if (z.typ == 'boure') b = Math.max(b, z.sila * zasahPrubeh(z));
  }
  return b;
}

// jemné zvýraznění zakalené zelené vody při rozkvětu planktonu/živin a teplého závoje při oteplení;
// když je útes v normálu a žádný zásah neběží, nezmění ani číslo
function zasahSvetlo(l) {
  const Z = EKO.zas,
    maZas = Z && Z.length > 0;
  if (!maZas && (EKO.bel || 0) < 0.02 && EKO.p < 0.58) return;
  let sp = 0,
    te = 0;
  if (maZas)
    for (let i = 0; i < Z.length; i++) {
      const u = Z[i].sila * zasahPrubeh(Z[i]);
      if (Z[i].typ == 'ziviny') sp = Math.min(1, sp + u);
      else if (Z[i].typ == 'otepleni') te = Math.min(1, te + u);
    }
  const kalZel = Math.max(sp * 0.7, Math.max(0, EKO.p - 0.55) * 1.4);
  if (kalZel > 0.01) {
    l.uSig = l.uSig.map((v, i) => v * (1 + [0.85, 0.35, 1.05][i] * kalZel));
    l.uHor = l.uHor.map((v, i) => v * (1 + [0.22, 0.42, -0.35][i] * kalZel));
    l.uDol = l.uDol.map((v, i) => v * (1 + [0.28, 0.48, -0.3][i] * kalZel));
    l.uKau *= 1 - 0.3 * Math.min(1, kalZel);
  }
  const tep = Math.max(te * 0.5, (EKO.bel || 0) * 0.25);
  if (tep > 0.01) {
    l.uWB = [l.uWB[0] * (1 + 0.06 * tep), l.uWB[1], l.uWB[2] * (1 - 0.05 * tep)];
  }
}

// ---------- ukládání a načítání (staré uložené útesy bez zas/bel se načtou bez zásahu)
function zasahOcistiZaznam(q) {
  if (!q || typeof q != 'object' || !ZASAHY_DRUHY[q.typ]) return null;
  const d = ZASAHY_DRUHY[q.typ],
    sila = e01(+q.sila || 0, 0.1, 1),
    delka = e01(+q.delka || d.delka, 0.5, 90),
    t = e01(+q.t || 0, 0, delka),
    start = isFinite(+q.start) ? +q.start : 0;
  if (t >= delka) return null;
  return { typ: q.typ, sila, t, delka, start };
}

function zasahOcistiLog(q) {
  if (!q || typeof q != 'object' || !ZASAHY_DRUHY[q.typ]) return null;
  const d = ZASAHY_DRUHY[q.typ];
  return {
    typ: q.typ,
    sila: e01(+q.sila || 0, 0.1, 1),
    delka: e01(+q.delka || d.delka, 0.5, 90),
    start: isFinite(+q.start) ? +q.start : 0,
  };
}

function zasahNacti(o) {
  if (!o || typeof o != 'object') return { bel: 0, zas: [], zasLog: [] };
  const zas = Array.isArray(o.zas) ? o.zas.map(zasahOcistiZaznam).filter(Boolean).slice(-ZASAH_MAX_AKT) : [],
    zasLog = Array.isArray(o.zasLog) ? o.zasLog.map(zasahOcistiLog).filter(Boolean).slice(-ZASAH_MAX_LOG) : [];
  return { bel: e01(+o.bel || 0), zas, zasLog };
}

function zasahUloz(e) {
  const z = (x) => +(+x || 0).toFixed(4);
  return {
    bel: z(e.bel || 0),
    zas: (e.zas || []).slice(-ZASAH_MAX_AKT).map((q) => ({
      typ: q.typ,
      sila: z(q.sila),
      t: z(q.t),
      delka: z(q.delka),
      start: z(q.start),
    })),
    zasLog: (e.zasLog || []).slice(-ZASAH_MAX_LOG).map((q) => ({
      typ: q.typ,
      sila: z(q.sila),
      delka: z(q.delka),
      start: z(q.start),
    })),
  };
}

// ---------- čisté přidání zásahu do ekosystému (používá živý útes i testy)
function zasahPridej(e, typ, sila = 0.75, startDen) {
  const d = ZASAHY_DRUHY[typ];
  if (!d) return null;
  if (!Array.isArray(e.zas)) e.zas = [];
  if (!Array.isArray(e.zasLog)) e.zasLog = [];
  const s = e01(+sila || 0.75, 0.1, 1),
    start =
      startDen !== undefined
        ? +startDen
        : typeof EKO_HIST != 'undefined' && isFinite(EKO_HIST.t)
          ? EKO_HIST.t
          : typeof DNU != 'undefined'
            ? DNU
            : 0,
    z = { typ, sila: s, t: 0, delka: d.delka, start };
  const exist = e.zas.find((q) => q.typ == typ);
  if (exist) {
    exist.sila = Math.max(exist.sila, s);
    exist.t = 0;
    exist.delka = d.delka;
    exist.start = start;
  } else {
    e.zas.push(z);
    if (e.zas.length > ZASAH_MAX_AKT) e.zas.shift();
  }
  e.zasLog.push({ typ, sila: s, delka: d.delka, start });
  if (e.zasLog.length > ZASAH_MAX_LOG) e.zasLog.shift();
  return exist || z;
}

function zasahOdstranen(typ) {
  if (!EKO.zas || !EKO.zas.length) return;
  const i = EKO.zas.findIndex((q) => q.typ == typ);
  if (i >= 0) {
    const z = EKO.zas[i];
    EKO.zas.splice(i, 1);
    zasahDoHistorie('odstranen', z);
    zasahObnovUI();
  }
}

// ---------- klonování a srovnávací běh bez zásahu (nikdy nesahá na živý EKO)
function zasahKlon(e) {
  return {
    ...e,
    r: [...e.r],
    sp: e.sp.map((q) => [...q]),
    oc: [...e.oc],
    sn: [...e.sn],
    st: [...e.st],
    n: { ...e.n },
    jz: e.jz.map((q) => [...q]),
    bel: e.bel || 0,
    zas: (e.zas || []).map((q) => ({ ...q })),
    zasLog: (e.zasLog || []).map((q) => ({ ...q })),
  };
}

const zasahSouhrn = (e) => {
  const r = ekoRas(e),
    korist = (e.n.c + e.n.a + e.n.h + e.n.b) / 4,
    dravci = (e.n.kan + e.n.per + e.n.mur + e.n.kra) / 4;
  return {
    koraly: e.k,
    beleni: e.bel || 0,
    rasy: r,
    plankton: e.p,
    ziviny: e.z,
    zakal: Math.max(e.kal, e.kh || 0),
    hlina: e.hl,
    ryby: e.h,
    sasanka: e.a,
    bylozravci: e.n.b,
    korist,
    dravci,
  };
};

// srovná stav se zásahem a bez něj po zvolený počet dní na samostatných kopiích
function zasahPorovnejStav(stav, dny = 14, v, pece = true) {
  const zaklV = {
    sv: v && isFinite(v.sv) ? v.sv : 0.8,
    bour: v && isFinite(v.bour) ? v.bour : 0,
    klaun: v && v.klaun !== undefined ? v.klaun : typeof DNU != 'undefined' ? DNU >= 6 : true,
    rok: v && isFinite(v.rok) ? v.rok : typeof rocni == 'function' ? rocni() : 0,
    den: v && isFinite(v.den) ? v.den : typeof DNU != 'undefined' ? DNU : 60,
    zive: false,
  };
  const s = zasahKlon(stav),
    bez = zasahKlon(stav);
  bez.zas = [];
  bez.zasLog = [];
  const serie = [{ den: 0, s: zasahSouhrn(s), bez: zasahSouhrn(bez) }],
    kroku = Math.max(1, Math.ceil(dny)),
    krok = dny / kroku;
  for (let i = 1; i <= kroku; i++) {
    if (pece) {
      s.pe = Math.max(s.pe, 0.8);
      bez.pe = Math.max(bez.pe, 0.8);
      s.s = Math.max(s.s, 0.65);
      bez.s = Math.max(bez.s, 0.65);
    }
    ekoKrok(s, zaklV, krok);
    ekoKrok(bez, zaklV, krok);
    serie.push({ den: +(i * krok).toFixed(2), s: zasahSouhrn(s), bez: zasahSouhrn(bez) });
  }
  const so = zasahSouhrn(s),
    bo = zasahSouhrn(bez),
    rozdil = {};
  for (const k in so) rozdil[k] = +(so[k] - bo[k]).toFixed(4);
  return { dny, s: so, bez: bo, rozdil, serie };
}

// srovnání pro živý útes: dopočítá jak by vypadal útes bez zásahu teď i za vyhledDni dopředu
function zasahSrovnani(vyhledDni = 14) {
  const zaklV = {
    sv: 0.8,
    bour: 0,
    klaun: typeof DNU != 'undefined' ? DNU >= 6 : true,
    rok: typeof rocni == 'function' ? rocni() : 0,
    den: typeof DNU != 'undefined' ? Math.max(DNU, (typeof ST != 'undefined' && ST.dny) || 0) : 60,
    zive: false,
  };
  let ted = null;
  if (ZAS_SROV && ZAS_SROV.vychozi) {
    const bezTed = zasahKlon(ZAS_SROV.vychozi);
    bezTed.zas = [];
    bezTed.zasLog = [];
    if (ZAS_SROV.uplynulo > 1e-4) {
      const cele = Math.floor(ZAS_SROV.uplynulo),
        zb = ZAS_SROV.uplynulo - cele;
      for (let i = 0; i < cele; i++) {
        bezTed.pe = Math.max(bezTed.pe, 0.8);
        bezTed.s = Math.max(bezTed.s, 0.65);
        ekoKrok(bezTed, zaklV, 1);
      }
      if (zb > 1e-4) ekoKrok(bezTed, zaklV, zb);
    }
    const sTed = zasahSouhrn(EKO),
      bTed = zasahSouhrn(bezTed),
      rozdil = {};
    for (const k in sTed) rozdil[k] = +(sTed[k] - bTed[k]).toFixed(4);
    ted = { uplynulo: ZAS_SROV.uplynulo, s: sTed, bez: bTed, rozdil };
  }
  const vyhled = zasahPorovnejStav(EKO, vyhledDni, zaklV, true);
  return { ted, vyhled, uplynulo: ZAS_SROV ? ZAS_SROV.uplynulo : 0 };
}

// ---------- vysvětlení: pojmenuje zásah jako příčinu stavu útesu nebo konkrétní veličiny
function zasahVysvetleni(e = EKO, velicina = '') {
  const T = zT(),
    priciny = [],
    aktivni = e && Array.isArray(e.zas) ? e.zas : [],
    log = e && Array.isArray(e.zasLog) ? e.zasLog : [];
  for (let i = 0; i < aktivni.length; i++) {
    const z = aktivni[i],
      d = ZASAHY_DRUHY[z.typ],
      tx = T.druhy[z.typ];
    if (!d || !tx) continue;
    if (velicina && !d.veliciny.includes(velicina)) continue;
    const pct = Math.round(z.sila * 100);
    priciny.push({
      typ: z.typ,
      nazev: tx.nazev,
      sila: z.sila,
      aktivni: true,
      zbyvaDni: Math.max(0, z.delka - z.t),
      popis: tx.pricina(pct),
    });
  }
  if (!priciny.length && log.length) {
    const posl = log[log.length - 1],
      d = ZASAHY_DRUHY[posl.typ],
      tx = T.druhy[posl.typ],
      dozniva =
        (e.bel || 0) > 0.06 ||
        e.k < 0.78 ||
        ekoRas(e) > 0.44 ||
        e.p > 0.58 ||
        e.kal > 0.1 ||
        e.hl > 0.08 ||
        e.n.b < 0.75 ||
        e.n.kan < 0.75;
    if (d && tx && dozniva && (!velicina || d.veliciny.includes(velicina))) {
      priciny.push({
        typ: posl.typ,
        nazev: tx.nazev,
        sila: posl.sila,
        aktivni: false,
        zbyvaDni: 0,
        popis: T.pricinaZotaveni(tx.nazev),
      });
    }
  }
  priciny.sort((a, b) => b.sila - a.sila);
  return {
    priciny,
    text: priciny.length ? T.pricinaVypis(priciny.map((p) => p.popis)) : '',
  };
}

// značky zásahů pro časovou osu (#55 / #57)
function zasahZnackyOsy(e = EKO) {
  const T = zT(),
    log = e && Array.isArray(e.zasLog) ? e.zasLog : [],
    akt = e && Array.isArray(e.zas) ? e.zas : [];
  return log.map((q) => ({
    typ: q.typ,
    nazev: (T.druhy[q.typ] || {}).nazev || q.typ,
    start: q.start,
    konec: +(q.start + q.delka).toFixed(2),
    sila: q.sila,
    aktivni: akt.some((a) => a.typ == q.typ),
  }));
}

// ---------- spuštění zásahu na živém útesu a kontrola #hra
const zasahPotrebujeDotaz = () =>
  typeof NAHLED != 'undefined' && !NAHLED && typeof ST != 'undefined' && !ST.zasPotvrzeno;

function zasahSpust(typ, sila = 0.75) {
  const d = ZASAHY_DRUHY[typ];
  if (!d) return null;
  if (!ZAS_SROV || !EKO.zas || !EKO.zas.length) {
    ZAS_SROV = { vychozi: zasahKlon(EKO), uplynulo: 0 };
  }
  const z = zasahPridej(EKO, typ, sila);
  if (!z) return null;
  if (d.okamzik) d.okamzik(z.sila);
  zasahDoHistorie('start', z);
  if (typeof ekoUloz == 'function') ekoUloz();
  zasahObnovUI();
  return z;
}

function zasahReset() {
  ZAS_SROV = null;
  if (EKO) {
    EKO.bel = 0;
    EKO.zas = [];
    EKO.zasLog = [];
  }
  zasahObnovUI();
}

// ---------- uživatelské rozhraní: připojuje se do #vyzkum-panel (#56), jinak do záložky Přivolat (#s_ryba)
let zasUI = null,
  zasCeka = null,
  zasSrovOtevreno = false,
  zasSila = 0.75,
  zasSledovac = null,
  zasPoslKlic = '';

const ZASAHY_CSS = `#zasahy-box{--zp-fg:var(--pena,#eef8fa);--zp-tl:var(--tlum,rgba(226,243,247,.78));--zp-ak:var(--zluta,#ffd23f);--zp-pl:var(--plo,rgba(214,240,247,.12));margin-top:16px;color:var(--zp-fg);font:14px/19px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#zasahy-box *{box-sizing:border-box}#zasahy-box[hidden],#zasahy-box [hidden]{display:none!important}
#zasahy-box h3{margin:14px 0 8px;font-size:13px;line-height:18px;font-weight:500;color:var(--zp-tl)}
#zasahy-box h3:first-child{margin-top:0}
#zasahy-box button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;touch-action:manipulation;padding:0}
#zasahy-box :focus-visible,#zasahy-box .z-sila input:focus-visible+span{outline:2px solid var(--zp-ak);outline-offset:2px}
#zasahy-box .z-rad{display:grid;grid-template-columns:88px minmax(0,1fr);gap:10px;align-items:center;margin-bottom:10px;font-size:13px}
#zasahy-box .z-sila{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));height:38px;padding:3px;border-radius:19px;background:var(--zp-pl)}
#zasahy-box .z-sila label{position:relative;display:block;cursor:pointer}
#zasahy-box .z-sila input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}
#zasahy-box .z-sila span{display:grid;place-items:center;height:32px;border-radius:16px;font-size:12.5px;transition:background-color .2s,color .2s}
#zasahy-box .z-sila input:checked+span{background:var(--zp-fg);color:#07344a;font-weight:600}
#zasahy-box .z-velke{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#zasahy-box .z-velke button{display:grid;grid-template-columns:36px minmax(0,1fr);align-items:center;gap:8px;min-height:56px;padding:8px 10px;border-radius:16px;background:var(--zp-pl);text-align:left;transition:background-color .18s,transform .18s}
#zasahy-box .z-velke button:active,#zasahy-box .z-ud button:active{transform:scale(.97)}
#zasahy-box .z-velke svg{width:34px;height:34px;flex:none}
#zasahy-box .z-velke b{display:block;font-size:13px;line-height:16px;font-weight:600}
#zasahy-box .z-velke small{display:block;font-size:11.5px;line-height:14px;color:var(--zp-tl);margin-top:2px;text-align:left}
#zasahy-box .z-velke button.je,#zasahy-box .z-ud button.je{box-shadow:inset 0 0 0 1.5px var(--zp-ak);background:rgba(255,210,63,.14)}
#zasahy-box .z-ud{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 -4px}
#zasahy-box .z-ud button{display:grid;justify-items:center;align-content:center;gap:4px;height:68px;border-radius:14px;font-size:12px;line-height:15px;transition:background-color .18s,transform .18s}
#zasahy-box .z-ud svg{width:30px;height:30px}
#zasahy-box .z-dotaz{margin-top:10px;padding:12px;border-radius:16px;background:rgba(255,154,98,.16);box-shadow:inset 0 0 0 1px rgba(255,180,120,.45)}
#zasahy-box .z-dotaz p{margin:0 0 10px;font-size:13px;line-height:18px}
#zasahy-box .z-akce{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#zasahy-box .z-tl{height:38px;border-radius:19px;background:var(--zp-pl);font-size:13px;font-weight:600;padding:0 12px}
#zasahy-box .z-tl.hl{background:var(--zp-ak);color:#07344a}
#zasahy-box .z-stav{margin-top:12px;padding:10px 12px;border-radius:16px;background:var(--zp-pl);display:grid;gap:8px}
#zasahy-box .z-cipy{display:flex;flex-wrap:wrap;gap:6px}
#zasahy-box .z-cip{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:12px;background:rgba(255,210,63,.18);color:var(--zp-fg)}
#zasahy-box .z-vysv{margin:0;font-size:13px;line-height:18px;color:var(--zp-fg)}
#zasahy-box .z-osa{display:flex;flex-wrap:wrap;gap:6px;font-size:11.5px;color:var(--zp-tl)}
#zasahy-box .z-osa span{padding:2px 7px;border-radius:8px;background:rgba(214,240,247,.08)}
#zasahy-box .z-srov{margin-top:8px;display:grid;gap:8px}
#zasahy-box .z-srov h4{margin:0;font-size:12.5px;font-weight:600;color:var(--zp-tl)}
#zasahy-box .z-graf{width:100%;height:78px;border-radius:12px;background:rgba(3,18,28,.35);display:block}
#zasahy-box .z-leg{display:flex;gap:14px;font-size:11.5px;color:var(--zp-tl)}
#zasahy-box .z-leg i{display:inline-block;width:16px;height:0;vertical-align:middle;margin-right:5px;border-top:2px solid var(--zp-ak)}
#zasahy-box .z-leg i.bez{border-top:2px dashed #8fe0d2}
#zasahy-box .z-tab{display:grid;gap:6px;font-size:12px}
#zasahy-box .z-r{display:grid;grid-template-columns:76px minmax(0,1fr) 64px;align-items:center;gap:8px}
#zasahy-box .z-bar{position:relative;height:8px;border-radius:4px;background:rgba(214,240,247,.14);overflow:hidden}
#zasahy-box .z-bar b{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#ff9a62;opacity:.9}
#zasahy-box .z-bar s{position:absolute;top:0;bottom:0;width:2px;background:#8fe0d2;text-decoration:none}
#zasahy-box .z-cis{text-align:right;font-variant-numeric:tabular-nums;color:var(--zp-tl)}
@media(hover:hover){#zasahy-box .z-velke button:hover,#zasahy-box .z-ud button:hover,#zasahy-box .z-tl:hover{background:rgba(214,240,247,.2)}#zasahy-box .z-tl.hl:hover{background:#ffe06e}}
@media(max-width:359px){#zasahy-box .z-velke{grid-template-columns:1fr}#zasahy-box .z-rad{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){#zasahy-box *{transition-duration:.01s!important}}`;

function zasahIkona(k) {
  if (ZASAHY_IKONY[k]) return ZASAHY_IKONY[k].replace('<svg ', '<svg aria-hidden="true" ');
  if (typeof KRESBY != 'undefined' && KRESBY[k]) return KRESBY[k].replace('<svg ', '<svg aria-hidden="true" ');
  return '';
}

function zasahKresliGraf(serie) {
  if (!serie || serie.length < 2) return '';
  const W = 280,
    H_ = 74,
    px = (i) => 8 + (i / (serie.length - 1)) * (W - 16),
    py = (v) => H_ - 8 - e01(v) * (H_ - 16),
    cesta = (f) => serie.map((q, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(f(q)).toFixed(1)}`).join('');
  return `<svg class="z-graf" viewBox="0 0 ${W} ${H_}" role="img" aria-label="${zT().srovnatNadpis}">
<path d="${cesta((q) => q.bez.koraly)}" fill="none" stroke="#8fe0d2" stroke-width="1.8" stroke-dasharray="4 3"/>
<path d="${cesta((q) => q.s.koraly)}" fill="none" stroke="#ffd23f" stroke-width="2.2"/>
<path d="${cesta((q) => q.bez.rasy)}" fill="none" stroke="#8fe0d2" stroke-width="1.3" stroke-dasharray="3 3" opacity=".55"/>
<path d="${cesta((q) => q.s.rasy)}" fill="none" stroke="#ff9a62" stroke-width="1.6" opacity=".85"/>
</svg>`;
}

function zasahSestavUI() {
  const T = zT(),
    box = document.createElement('section');
  box.id = 'zasahy-box';
  box.setAttribute('aria-label', T.nadpis);
  const velke = ZASAHY_PORADI.filter((k) => ZASAHY_DRUHY[k].skupina == 'velke'),
    ud = ZASAHY_PORADI.filter((k) => ZASAHY_DRUHY[k].skupina == 'udalosti');
  box.innerHTML = `<h3>${T.nadpis}</h3>
<div class="z-rad"><span>${T.sila}</span><div class="z-sila" role="radiogroup" aria-label="${T.sila}">${[
    [0.4, T.slaby],
    [0.75, T.stredni],
    [1, T.silny],
  ]
    .map(
      ([h, n]) =>
        `<label><input type="radio" name="zas_sila" value="${h}"${h == zasSila ? ' checked' : ''}><span>${n}</span></label>`,
    )
    .join('')}</div></div>
<div class="z-velke">${velke
    .map(
      (k) =>
        `<button type="button" data-zas="${k}" aria-label="${T.druhy[k].nazev}: ${T.druhy[k].popis}">${zasahIkona(k)}<span><b>${T.druhy[k].kratky}</b><small>${T.druhy[k].popis}</small></span></button>`,
    )
    .join('')}</div>
<h3>${T.udalostiNadpis}</h3>
<div class="z-ud">${ud
    .map(
      (k) =>
        `<button type="button" data-zas="${k}" aria-label="${T.druhy[k].nazev}: ${T.druhy[k].popis}">${zasahIkona(k)}<span>${T.druhy[k].kratky}</span></button>`,
    )
    .join('')}</div>
<div id="zas_dotaz" class="z-dotaz" role="alertdialog" aria-label="${T.nadpis}" hidden><p>${T.hraUpozorneni}</p><div class="z-akce"><button type="button" id="zas_ano" class="z-tl hl">${T.hraPotvrdit}</button><button type="button" id="zas_ne" class="z-tl">${T.hraZrusit}</button></div></div>
<div id="zas_stav" class="z-stav" hidden><div id="zas_cipy" class="z-cipy"></div><p id="zas_vysv" class="z-vysv" aria-live="polite"></p><div id="zas_osa" class="z-osa" aria-label="${T.osaNadpis}"></div><button type="button" id="zas_srov_btn" class="z-tl" aria-expanded="false" aria-controls="zas_srov">${T.srovnatOtevrit}</button><div id="zas_srov" class="z-srov" hidden></div></div>`;

  for (const inp of box.querySelectorAll('input[name=zas_sila]')) {
    inp.onchange = () => {
      zasSila = +inp.value;
    };
  }
  let posledniTl = null;
  const spustNeboZeptej = (typ, tl) => {
    if (zasahPotrebujeDotaz()) {
      zasCeka = { typ, sila: zasSila };
      posledniTl = tl;
      const d = box.querySelector('#zas_dotaz');
      d.hidden = false;
      if (d.scrollIntoView) d.scrollIntoView({ block: 'nearest' });
      box.querySelector('#zas_ano').focus();
      return;
    }
    zasahSpust(typ, zasSila);
  };
  for (const b of box.querySelectorAll('button[data-zas]')) {
    b.onclick = () => spustNeboZeptej(b.dataset.zas, b);
  }
  box.querySelector('#zas_ano').onclick = () => {
    const c = zasCeka;
    zasCeka = null;
    box.querySelector('#zas_dotaz').hidden = true;
    if (typeof ST != 'undefined') {
      ST.zasPotvrzeno = true;
      if (typeof ulozST == 'function') ulozST();
    }
    if (c) zasahSpust(c.typ, c.sila);
  };
  const zrusDotaz = () => {
    zasCeka = null;
    box.querySelector('#zas_dotaz').hidden = true;
    if (posledniTl) posledniTl.focus();
  };
  box.querySelector('#zas_ne').onclick = zrusDotaz;
  box.querySelector('#zas_dotaz').addEventListener('keydown', (e) => {
    if (e.key == 'Escape') {
      e.stopPropagation();
      zrusDotaz();
    }
  });
  box.querySelector('#zas_srov_btn').onclick = () => {
    zasSrovOtevreno = !zasSrovOtevreno;
    zasahObnovUI();
    if (zasSrovOtevreno) {
      const s = box.querySelector('#zas_srov');
      if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
    }
  };
  return box;
}

function zasahObnovUI() {
  if (!zasUI || !zasUI.isConnected) return;
  const T = zT(),
    akt = EKO.zas || [],
    log = EKO.zasLog || [],
    klic =
      akt.map((z) => `${z.typ}:${z.sila.toFixed(2)}:${Math.ceil(z.delka - z.t)}`).join(',') +
      '|' +
      log.length +
      '|' +
      (zasSrovOtevreno ? '1:' + (ZAS_SROV ? ZAS_SROV.uplynulo.toFixed(1) : '0') + ':' + EKO.k.toFixed(2) : '0');
  if (klic == zasPoslKlic) return;
  zasPoslKlic = klic;
  for (const b of zasUI.querySelectorAll('button[data-zas]')) {
    const je = akt.some((z) => z.typ == b.dataset.zas);
    b.classList.toggle('je', je);
    b.setAttribute('aria-pressed', je ? 'true' : 'false');
  }
  const stav = zasUI.querySelector('#zas_stav');
  if (!akt.length && !log.length) {
    stav.hidden = true;
    return;
  }
  stav.hidden = false;
  const cipy = zasUI.querySelector('#zas_cipy');
  cipy.innerHTML = akt.length
    ? akt
        .map((z) => {
          const tx = T.druhy[z.typ] || { kratky: z.typ };
          return `<span class="z-cip">${tx.kratky} ${Math.round(z.sila * 100)} % · ${T.zbyva(Math.ceil(z.delka - z.t))}</span>`;
        })
        .join('')
    : `<span class="z-cip">${T.zotaveni}</span>`;
  const vys = zasahVysvetleni(EKO);
  zasUI.querySelector('#zas_vysv').textContent = vys.text;
  const zn = zasahZnackyOsy(EKO).slice(-5);
  zasUI.querySelector('#zas_osa').innerHTML = zn
    .map((q) => `<span>${T.osaDen(q.start)}: ${q.nazev} (${Math.round(q.sila * 100)} %)</span>`)
    .join('');
  const btn = zasUI.querySelector('#zas_srov_btn'),
    srov = zasUI.querySelector('#zas_srov');
  btn.textContent = zasSrovOtevreno ? T.srovnatZavrit : T.srovnatOtevrit;
  btn.setAttribute('aria-expanded', zasSrovOtevreno ? 'true' : 'false');
  srov.hidden = !zasSrovOtevreno;
  if (!zasSrovOtevreno) return;
  const sr = zasahSrovnani(14),
    vyb = sr.ted && sr.ted.uplynulo >= 0.5 ? sr.ted : sr.vyhled,
    tit = sr.ted && sr.ted.uplynulo >= 0.5 ? T.srovnatTed(sr.ted.uplynulo) : T.srovnatVyhled(sr.vyhled.dny),
    radky = [
      ['koraly', 1],
      ['beleni', 1],
      ['rasy', 1],
      ['plankton', 1],
      ['zakal', 1],
      ['bylozravci', 1.6],
      ['dravci', 1.6],
      ['korist', 1.6],
    ];
  srov.innerHTML = `<h4>${tit}</h4>${zasahKresliGraf(sr.vyhled.serie)}<div class="z-leg"><span><i></i>${T.legendaSe}</span><span><i class="bez"></i>${T.legendaBez}</span></div><div class="z-tab">${radky
    .map(([k, max]) => {
      const a = vyb.s[k],
        b = vyb.bez[k],
        pa = Math.round(e01(a / max) * 100),
        pb = Math.round(e01(b / max) * 100),
        roz = Math.round((a - b) * 100);
      return `<div class="z-r"><span>${T.veliciny[k]}</span><span class="z-bar"><b style="width:${pa}%"></b><s style="left:${pb}%"></s></span><span class="z-cis">${roz > 0 ? '+' : ''}${roz} %</span></div>`;
    })
    .join('')}</div>`;
}

// Připojí ovládání zásahů do #vyzkum-panel (#56); když chybí, přidá ho na konec záložky Přivolat (#s_ryba).
// Když se #vyzkum-panel objeví později, ovládání se do něj samo přesune.
function zasahPripojUI() {
  if (typeof document == 'undefined' || !document.body) return;
  if (!document.getElementById('zasahy-css')) {
    const st = document.createElement('style');
    st.id = 'zasahy-css';
    st.textContent = ZASAHY_CSS;
    document.head.append(st);
  }
  if (!zasUI) zasUI = zasahSestavUI();
  const cil = document.getElementById('vyzkum-panel') || document.getElementById('s_ryba');
  if (cil && zasUI.parentElement !== cil) cil.append(zasUI);
  zasahObnovUI();
  if (!zasSledovac && typeof MutationObserver != 'undefined' && !document.getElementById('vyzkum-panel')) {
    zasSledovac = new MutationObserver(() => {
      const vp = document.getElementById('vyzkum-panel');
      if (vp && zasUI && zasUI.parentElement !== vp) {
        vp.append(zasUI);
        zasahObnovUI();
        zasSledovac.disconnect();
        zasSledovac = null;
      }
    });
    zasSledovac.observe(document.body, { childList: true, subtree: true });
  }
}

// volitelná adresa pro testování/ukázky: #...&zasah=otepleni&sila=1
if (typeof H != 'undefined' && H.has('zasah')) {
  const typ = H.get('zasah'),
    s = H.has('sila') ? +H.get('sila') : 0.85;
  if (ZASAHY_DRUHY[typ]) {
    setTimeout(() => {
      zasahSpust(typ, s);
      if (H.has('zasdny')) {
        const dn = Math.min(30, Math.max(0, +H.get('zasdny') || 0));
        for (let i = 0; i < dn; i++) ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: DNU >= 6, rok: rocni() }, 1);
        ekoT = 0;
        EKV = ekoVid();
        if (typeof zadej == 'function' && typeof Ld != 'undefined') zadej(Ld, 0.5);
        if (typeof noveSvetlo == 'function') noveSvetlo(0.5);
        zasahObnovUI();
      }
    }, 0);
  }
}
