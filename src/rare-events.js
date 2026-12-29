// ---------- vzácné události: tření korálů, svítící noc a zpěv velryby se stínem v hlubině.
// Jeden společný plánovač rozhoduje podle stavu útesu, roční doby, měsíce a počasí; nikdy dvě velké věci najednou a nikdy při úvodu.
// Visible UI texts stay together here with cs and en until src/texts.js (#68) is wired in.
const VZAC_TEXTY = {
  cs: {
    sekce: 'Vzácné chvíle',
    kdy: 'Kdy nastává',
    prvni: 'První setkání',
    ted: 'Právě teď',
    nevid: 'Zatím neviděno',
    poprve: 'Poprvé',
    den: (d) => `${Math.round(d)}. den`,
    privolat: 'Přivolat',
    udalosti: {
      treni: {
        nazev: 'Tření korálů',
        kratky: 'Tření korálů',
        podtitul: 'hromadný výtěr po úplňku',
        aria: 'Tření korálů, spustit',
        kdy: 'Klidná noc v pozdním jaru, těsně po úplňku, když jsou korály zdravé',
        popis:
          'Jednou za rok, za teplé noci těsně po úplňku, vypustí korály v jediný okamžik tisíce růžových vajíček. Stoupají jako tichý obrácený sníh k hladině a hejna drobných ryb se kolem nich srocují.',
      },
      svit: {
        nazev: 'Svítící noc',
        kratky: 'Svítící noc',
        podtitul: 'bioluminiscence planktonu',
        aria: 'Svítící noc, spustit',
        kdy: 'Tmavá noc kolem novu v klidné vodě bohaté na plankton',
        popis:
          'Za tmavých nocí bez měsíce se ve vodě nahromadí světélkující obrněnky. Každý pohyb ryby, záchvěv proudu i dotek ruky rozsvítí modrozelenou stopu, která pomalu dohasíná.',
      },
      velryba: {
        nazev: 'Zpěv velryby',
        kratky: 'Zpěv velryby',
        podtitul: 'stín keporkaka v hlubině',
        aria: 'Zpěv velryby, spustit',
        kdy: 'Čistá, klidná voda v období tahu (podzim až jaro)',
        popis:
          'Daleko za hranou útesu táhne otevřeným mořem keporkak. Přes kilometry vody doléhá jeho hluboký táhlý zpěv a v modré prázdnotě se na chvíli mihne obrovský pomalý stín.',
      },
    },
  },
  en: {
    sekce: 'Rare moments',
    kdy: 'When it happens',
    prvni: 'First sighting',
    ted: 'Happening now',
    nevid: 'Not seen yet',
    poprve: 'First seen',
    den: (d) => `day ${Math.round(d)}`,
    privolat: 'Summon',
    udalosti: {
      treni: {
        nazev: 'Coral spawning',
        kratky: 'Coral spawning',
        podtitul: 'mass broadcast spawn after full moon',
        aria: 'Coral spawning, start',
        kdy: 'A calm late-spring night just after a full moon when corals are healthy',
        popis:
          'Once a year, on a warm night right after the full moon, corals release thousands of rose-pink gamete bundles together. They rise like silent upside-down snow toward the surface.',
      },
      svit: {
        nazev: 'Glowing night',
        kratky: 'Glowing night',
        podtitul: 'bioluminescent plankton bloom',
        aria: 'Glowing night, start',
        kdy: 'A dark night around the new moon in calm, plankton-rich water',
        popis:
          'On moonless nights when plankton thrives, glowing dinoflagellates fill the reef. Every darting fish, ripple of current, or touch leaves a vivid electric-blue trail.',
      },
      velryba: {
        nazev: 'Whale song',
        kratky: 'Whale song',
        podtitul: 'distant humpback shadow in the blue',
        aria: 'Whale song, start',
        kdy: 'Clear, calm water during migration season (autumn through spring)',
        popis:
          'Far beyond the reef drop-off, a humpback whale glides through the open ocean. Its haunting low song carries across miles of water as a vast silhouette drifts through the blue.',
      },
    },
  },
};
const vzacT = () => VZAC_TEXTY[typeof JAZYK == 'string' && VZAC_TEXTY[JAZYK] ? JAZYK : 'cs'];
const VZAC_KLICE = ['treni', 'svit', 'velryba'];
// Délka a náběh jednotlivých událostí v reálném čase (vteřiny)
const VZAC_DELKA = { treni: 110, svit: 100, velryba: 75 };
// Nejkratší rozestupy ve dnech mezi opakováním téže události a mezi jakýmikoli dvěma vzácnými událostmi
const VZAC_ODSTUP = { treni: 300, svit: 24, velryba: 26 };
const VZAC_PAUZA = 4;

// ---- čisté ekologické vyhodnocení: lze spustit v Node bez kreslení (tests/rare-events.mjs)
// Kolik nocí uplynulo od vrcholu úplňku (1..6), nebo -1 když úplněk v posledních dnech nebyl
function dnyPoUplnku(t) {
  const denMs = 864e5;
  for (let d = 1; d <= 6; d++) {
    const f0 = mesic(new Date(+t - (d + 1) * denMs)).faze,
      f1 = mesic(new Date(+t - d * denMs)).faze,
      f2 = mesic(new Date(+t - (d - 1) * denMs)).faze;
    if (f1 >= f0 && f1 >= f2 && f1 > 0.94) return d;
  }
  return -1;
}
// Roční doba z libovolného data: +1 léto, -1 zima (stejný vzorec jako rocni() v ecosystem.js)
const vzacRok = (t) => Math.cos(((t.getMonth() + t.getDate() / 30 - 7.5) / 12) * 2 * Math.PI);
const vzacDenCislo = (t) => Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);

// Ohodnotí vhodnost každé ze tří událostí (0 = nemůže nastat, >0 = pravděpodobnost v daný den/okamžik)
function vzacKandidati(s, pamet = {}) {
  if (s.uvod || s.host || s.nepo || s.aktivni) return [];
  const den = s.denCislo ?? vzacDenCislo(s.t),
    posl = pamet.posl || {},
    poslVse = pamet.poslVse ?? -1e9;
  if (den - poslVse < VZAC_PAUZA) return [];
  const rok = s.rok ?? vzacRok(s.t),
    mes = s.mesic || mesic(s.t),
    poUplnku = s.poUplnku ?? dnyPoUplnku(s.t),
    noc = s.noc ?? ss(1, -9, slunce(s.t).alt),
    mSvit = s.mesSvit ?? mes.faze * ss(-3, 18, mes.alt) * (1 - 0.6 * (s.mraky || 0)),
    mesicRoku = s.t.getMonth(), // 0..11
    out = [];

  // 1. Tření korálů: jediná klidná noc po úplňku v pozdním jaru / začátku léta (květen–červenec), zdravé korály
  if (
    den - (posl.treni ?? -1e9) >= VZAC_ODSTUP.treni &&
    s.dnu >= 10 &&
    noc > 0.55 &&
    s.bour < 0.38 &&
    s.k >= 0.55 &&
    s.zp < 0.45 &&
    mesicRoku >= 4 &&
    mesicRoku <= 6 &&
    poUplnku >= 1 &&
    poUplnku <= 4
  ) {
    // První klidná noc po úplňku v květnu–červnu má nejvyšší prioritu (při bouřce korály počkají o 1–3 noci)
    const okno = mesicRoku == 4 || mesicRoku == 5 ? 1 : 0.7;
    const p = okno * (poUplnku <= 2 ? 0.92 : 0.75) * eS(0.52, 0.85, s.k) * (1 - s.bour);
    if (p > 0.05) out.push({ k: 'treni', p, vaha: 3 });
  }

  // 2. Svítící noc: tmavá klidná noc kolem novu, dostatek planktonu, teplejší část roku
  if (
    den - (posl.svit ?? -1e9) >= VZAC_ODSTUP.svit &&
    s.dnu >= 4 &&
    noc > 0.55 &&
    s.bour < 0.42 &&
    s.p >= 0.35 &&
    mes.faze < 0.36 &&
    mSvit < 0.25 &&
    rok > -0.35
  ) {
    const tma = 1 - mes.faze / 0.36,
      pl = eS(0.33, 0.65, s.p),
      teplo = eS(-0.35, 0.6, rok);
    const p = 0.04 + 0.24 * tma * (0.45 + 0.55 * pl) * (0.5 + 0.5 * teplo) * (1 - s.bour * 0.8);
    if (p > 0.01) out.push({ k: 'svit', p, vaha: 1.5 });
  }

  // 3. Zpěv velryby: období tahu (chladnější polovina roku, listopad–květen), čistá a klidná voda
  if (
    den - (posl.velryba ?? -1e9) >= VZAC_ODSTUP.velryba &&
    s.dnu >= 5 &&
    s.bour < 0.48 &&
    s.kal < 0.42 &&
    s.kh < 0.38 &&
    rok < 0.38
  ) {
    const tah = eS(0.38, -0.55, rok),
      cisto = (1 - s.kal / 0.45) * (1 - s.kh / 0.45);
    const p = 0.025 + 0.14 * tah * (0.5 + 0.5 * cisto) * (1 - s.bour * 0.7);
    if (p > 0.01) out.push({ k: 'velryba', p, vaha: 1.2 });
  }

  return out;
}

// Vybere nejvýše jednu událost pro daný stav útesu; rnd je náhoda v [0,1)
function vzacVyber(s, pamet = {}, rnd = rn) {
  const kand = vzacKandidati(s, pamet);
  if (!kand.length) return null;
  kand.sort((a, b) => b.vaha - a.vaha || b.p - a.p);
  for (const c of kand) if (rnd() < c.p) return c.k;
  return null;
}

// Pro ukázkový útes (návštěvník, který zůstane 10 minut): vybere událost, která nejlépe sedí k aktuální době a stavu útesu
function vzacProDemo(s) {
  if (s.uvod) return null;
  const noc = s.noc ?? ss(1, -9, slunce(s.t).alt),
    mes = s.mesic || mesic(s.t);
  if (noc > 0.55) {
    if (s.dnu >= 10 && s.k >= 0.5 && (mes.faze > 0.65 || dnyPoUplnku(s.t) >= 1)) return 'treni';
    return 'svit';
  }
  return 'velryba';
}

// ---- napojení na historii (#55) a ukládání prvního setkání do Atlasu
// Až bude v ecosystem.js funkce ekoUdalost(), zapisují se události rovnou tam; do té doby i do VZAC_DENIK.
const VZAC_DENIK = [];
const VZAC_VIDENO = {};
function vzacNactiStav() {
  if (NAHLED) return;
  const v = ST.vzac;
  if (!v || typeof v != 'object') return;
  if (v.prvni && typeof v.prvni == 'object') {
    for (const k of VZAC_KLICE) {
      const z = v.prvni[k];
      if (z && typeof z == 'object' && typeof z.datum == 'string') VZAC_VIDENO[k] = { datum: z.datum, den: +z.den || 0 };
    }
  }
}
vzacNactiStav();

function vzacZapisDoLogu(k, bod) {
  const zaznam = { k, den: DNU, datum: denTed(), t: +TED(), bod: bod ? bod.map((x) => +x.toFixed(1)) : null };
  VZAC_DENIK.push(zaznam);
  if (VZAC_DENIK.length > 60) VZAC_DENIK.shift();
  if (typeof ekoUdalost == 'function') ekoUdalost('vzacne', k, '', bod || [0, OKO ? OKO[1] : 0, 0], 1);
}

function vzacZapisVideni(k) {
  const den = denCislo();
  if (!VZAC_VIDENO[k]) VZAC_VIDENO[k] = { datum: denTed(), den: DNU };
  if (NAHLED) return;
  if (!ST.vzac || typeof ST.vzac != 'object') ST.vzac = { posl: {}, poslVse: -1e9, prvni: {} };
  if (!ST.vzac.posl || typeof ST.vzac.posl != 'object') ST.vzac.posl = {};
  if (!ST.vzac.prvni || typeof ST.vzac.prvni != 'object') ST.vzac.prvni = {};
  if (!ST.vzac.prvni[k]) ST.vzac.prvni[k] = { datum: VZAC_VIDENO[k].datum, den: VZAC_VIDENO[k].den };
  ST.vzac.posl[k] = den;
  ST.vzac.poslVse = den;
  ulozST();
}

// ---- živý běh a plánovač
let VZAC = null, // { k, t, dur, u, sila, rucni, zapsano, zvukT, velryba? }
  vzacKdy = 1e9,
  vzacChystany = null,
  vzacDemoHotovo = false;

// Zda je událost k právě aktivní a jakou má sílu (0..1)
const vzacSila = (k) => (VZAC && VZAC.k == k ? VZAC.sila : 0);

function vzacZastav() {
  VZAC = null;
  vzacChystany = null;
  vzacKdy = 1e9;
  TRENI = 0;
  svitVycisti();
}

function vzacAktualniStav() {
  return {
    t: TED(),
    dnu: DNU,
    noc: L.noc || 0,
    mraky: POC.mraky || 0,
    bour: BOUR,
    k: EKO.k,
    p: EKO.p,
    kal: EKO.kal,
    kh: EKO.kh,
    zp: EKO.zp,
    rok: rocni(),
    uvod: UVOD,
    host: !!HOST,
    nepo: !!NEPO,
    aktivni: !!VZAC,
  };
}

function vzacSpust(k, rucni = false, zAdresy = false) {
  if (!VZAC_KLICE.includes(k)) return;
  if (!rucni && (UVOD || UKAZ || HOST || NEPO || VZAC)) return;
  if (rucni) {
    UVOD = false;
    HOST = null;
    hostKdy = 1e9;
    svitVycisti();
  }
  const dur = VZAC_DELKA[k] || 90,
    t0 = zAdresy ? (k == 'velryba' ? dur * 0.42 : 8) : 0;
  VZAC = {
    k,
    t: t0,
    dur,
    sila: zAdresy ? 0.9 : 0,
    rucni,
    zapsano: false,
    zvukT: k == 'velryba' ? 1.2 : 0.4,
    fraze: 0,
    vel: null,
  };
  if (k == 'velryba') vzacZalozVelrybu(VZAC, t0 / dur);
  if (k == 'svit' && zAdresy) svitPredsej();
  const bod = [OKO ? OKO[0] : 0, OKO ? OKO[1] : 0, k == 'velryba' ? -190 : 0];
  vzacZapisDoLogu(k, bod);
  if (zAdresy || rucni) {
    VZAC.zapsano = true;
    vzacZapisVideni(k);
  }
}

// Jeden společný plánovač: stará se o normální útes, ukázkový útes (do 10 minut) i přímé adresy (#treni, #svit, #velryba)
function vzacNaplanuj() {
  if (VZAC) return;
  const vUrl = H.get('vzac') || (H.has('treni') ? 'treni' : '');
  if (vUrl && VZAC_KLICE.includes(vUrl) && !vzacChystany && vzacKdy > 1e8) {
    vzacSpust(vUrl, true, true);
    return;
  }
  if (UVOD || UKAZ || HOST || NEPO) return;
  // Ukázkový útes (výchozí návštěva webu): návštěvník, který vydrží 10 minut, uvidí aspoň jednu vhodnou událost
  if (NAHLED && !H.has('t') && !H.has('mereni')) {
    if (!vzacDemoHotovo && vzacKdy > 1e8) {
      const k = vzacProDemo(vzacAktualniStav());
      if (k) {
        vzacChystany = k;
        vzacKdy = T + 150 + rn() * 210; // 2,5 až 6 minut: jistě pod 10 minut, ale nenaruší první vteřiny
      }
    }
    return;
  }
  if (NAHLED || vzacKdy < 1e8) return;
  const pamet = (ST.vzac && typeof ST.vzac == 'object' ? ST.vzac : null) || { posl: {}, poslVse: -1e9 };
  const k = vzacVyber(vzacAktualniStav(), pamet, rn);
  if (k) {
    vzacChystany = k;
    vzacKdy = T + 20 + rn() * 45;
  }
}

// ---- bioluminiscence: pevně přidělený kruhový zásobník bez alokací za snímek
const SVIT_MAX = 720;
const SVIT_B = Array.from({ length: SVIT_MAX }, () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  t: 1,
  d: 1,
  k: 0,
  r: 0.1,
  cr: 0.08,
  cg: 0.78,
  cb: 1.45,
}));
let svitI = 0,
  svitPocet = 0,
  svitStopaP = null,
  svitStopaZ = 0,
  svitRuch = 0;

function svitVycisti() {
  for (let i = 0; i < SVIT_MAX; i++) SVIT_B[i].t = SVIT_B[i].d;
  svitPocet = 0;
  svitRuch = 0;
}

function svitPridej(x, y, z, vx, vy, vz, k, r, d, cr = 0.08, cg = 0.78, cb = 1.45) {
  const b = SVIT_B[svitI];
  svitI = (svitI + 1) % SVIT_MAX;
  b.x = x;
  b.y = y;
  b.z = z;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  b.t = 0;
  b.d = d;
  b.k = k;
  b.r = r;
  b.cr = cr;
  b.cg = cg;
  b.cb = cb;
  svitPocet = Math.min(SVIT_MAX, svitPocet + 1);
}

// Dotek prstu za svítící noci zanechá bohatší tyrkysovou stopu
if (typeof addEventListener == 'function') {
  addEventListener('pointermove', (e) => {
    const s = vzacSila('svit');
    if (s < 0.05 || H.has('sporic') || e.isPrimary === false || !OKO) return;
    const p = naPlose(e.clientX, e.clientY, 24);
    if (svitStopaP) {
      const l = Math.hypot(p[0] - svitStopaP[0], p[1] - svitStopaP[1]);
      if (l > 0.3 && l < 30) {
        svitStopaZ = Math.min(18, svitStopaZ + l * 2.2);
        svitRuch = Math.min(1, svitRuch + l * 0.05);
        for (; svitStopaZ >= 1; svitStopaZ--) {
          const u = rn();
          svitPridej(
            svitStopaP[0] + (p[0] - svitStopaP[0]) * u + (rn() - 0.5) * 2.2,
            svitStopaP[1] + (p[1] - svitStopaP[1]) * u + (rn() - 0.5) * 2.2,
            24 + (rn() - 0.5) * 2.5,
            (rn() - 0.5) * 1.4,
            (rn() - 0.5) * 1.4,
            (rn() - 0.5) * 0.8,
            (0.65 + rn() * 0.55) * s,
            0.12 + rn() * 0.1,
            1.4 + rn() * 1.8,
            0.05,
            0.88,
            1.5,
          );
        }
      } else if (l <= 0.3) return;
    }
    svitStopaP = p;
  });
  addEventListener('pointerup', () => {
    svitStopaP = null;
  });
}

function svitPredsej() {
  if (!OKO) return;
  // Při otevření přímé adresy #svit předpřipraví první záblesky kolem ryb a rojů
  for (let i = 0; i < RYBY.length; i++) {
    const F = RYBY[i];
    if (F.mimo || Math.abs(F.p[1] - OKO[1]) > 34) continue;
    for (let k = 0; k < 10; k++) {
      const u = -(0.4 + k * 0.22) * (F.dl || 12) * 0.45;
      svitPridej(
        F.p[0] + F.f[0] * u + (rn() - 0.5) * 2.5,
        F.p[1] + F.f[1] * u + (rn() - 0.5) * 2,
        F.p[2] + F.f[2] * u + (rn() - 0.5) * 2,
        (rn() - 0.5) * 0.8,
        (rn() - 0.5) * 0.6,
        (rn() - 0.5) * 0.4,
        0.95 - k * 0.06,
        0.16 + rn() * 0.14,
        2.2 + rn() * 1.4,
        0.08,
        1.05,
        1.95,
      );
    }
  }
  for (let i = 0; i < 65; i++) {
    const px = OKO[0] - 38 + rn() * 68,
      py = OKO[1] - 20 + rn() * 40,
      pz = -12 + rn() * 38;
    if (odstup(px, py, pz) > 1)
      svitPridej(px, py, pz, (rn() - 0.5) * 0.6, 0.2 + (rn() - 0.5) * 0.4, 0, 0.65 + rn() * 0.45, 0.12 + rn() * 0.14, 2.4 + rn() * 1.6, 0.06, 0.95, 1.85);
  }
}

function svitKrok(dt, s) {
  svitRuch *= Math.exp(-dt * 1.8);
  if (s > 0.02 && OKO) {
    // Ryby a hejna rozvíří výrazné modrozelené stopy podle pohybu a rychlosti
    for (let i = 0; i < RYBY.length; i++) {
      const F = RYBY[i];
      if (F.mimo || Math.abs(F.p[1] - OKO[1]) > 36) continue;
      const v = F.usnul ? 0.9 : Math.max(1.4, F.v || 3),
        m = (0.55 + v * 0.65) * (F.dl || 16) * 0.11 * s * dt * 6;
      if (v > 6) svitRuch = Math.min(1, svitRuch + dt * 0.4);
      for (let n = m + rn(); n >= 1; n--) {
        const dl = F.dl || 16,
          u = (rn() * 1.4 - 1.05) * dl,
          w = (rn() - 0.5) * dl * 0.6,
          modra = rn() < 0.35;
        svitPridej(
          F.p[0] + F.f[0] * u + (rn() - 0.5) * 1.8,
          F.p[1] + F.f[1] * u + w,
          F.p[2] + F.f[2] * u + (rn() - 0.5) * 2.0,
          -F.f[0] * v * 0.14 + (rn() - 0.5) * 1.1,
          -F.f[1] * v * 0.14 + (rn() - 0.5) * 0.9,
          (rn() - 0.5) * 0.7,
          (0.85 + 0.65 * Math.min(1, v / 6)) * s,
          0.14 + rn() * 0.14,
          1.7 + rn() * 2.3,
          modra ? 0.06 : 0.14,
          modra ? 0.82 : 1.15,
          1.95,
        );
      }
    }
    for (let j = 0; j < HEJNA.length; j++) {
      const h = HEJNA[j];
      if (Math.abs(h.c[1] - OKO[1]) > 40) continue;
      for (let i = 0; i < h.F.length; i++) {
        const F = h.F[i];
        if (F.mimo || F.spi || (F.v || 0) < 0.8) continue;
        if (rn() < dt * 8.5 * s) {
          svitPridej(
            F.p[0] - F.f[0] * F.dl * 0.8 + (rn() - 0.5),
            F.p[1] + (rn() - 0.5),
            F.p[2] - F.f[2] * F.dl * 0.8 + (rn() - 0.5),
            -F.f[0] * 0.6 + (rn() - 0.5) * 0.8,
            (rn() - 0.5) * 0.8,
            (rn() - 0.5) * 0.5,
            (0.78 + rn() * 0.45) * s,
            0.12 + rn() * 0.11,
            1.5 + rn() * 1.8,
            0.08,
            1.05,
            1.9,
          );
        }
      }
    }
    // Proud procházející roji planktonu rozsvěcí táhlé vlny
    for (let i = 0; i < ROJE.length; i++) {
      const r = ROJE[i];
      if (!r.c || Math.abs(r.y - OKO[1]) > 38 || !rojJe(r, i)) continue;
      if (rn() < dt * 18 * s) {
        const k = r.K[(rn() * r.K.length) | 0],
          p = rojP(r, k);
        svitPridej(
          p[0],
          p[1],
          p[2],
          (rn() - 0.5) * 0.7,
          0.25 + (rn() - 0.5) * 0.6,
          (rn() - 0.5) * 0.4,
          (0.68 + 0.4 * Math.sin(T * 1.3 + i)) * s,
          0.12 + rn() * 0.12,
          1.6 + rn() * 1.8,
          0.06,
          0.95,
          1.85,
        );
      }
    }
    // Jemné volné záblesky unášené proudem před kamerou
    if (rn() < dt * 28 * s) {
      const px = OKO[0] - 38 + rn() * 68,
        py = OKO[1] - 20 + rn() * 40,
        pz = -12 + rn() * 38;
      if (odstup(px, py, pz) > 1.2)
        svitPridej(
          px,
          py,
          pz,
          (rn() - 0.5) * 0.9,
          (rn() - 0.5) * 0.6,
          (rn() - 0.5) * 0.4,
          (0.55 + rn() * 0.45) * s,
          0.1 + rn() * 0.1,
          1.5 + rn() * 1.8,
          0.06,
          0.92,
          1.85,
        );
    }
  }
  if (!svitPocet) return;
  let zive = 0;
  for (let i = 0; i < SVIT_MAX; i++) {
    const b = SVIT_B[i];
    if (b.t >= b.d) continue;
    b.t += dt;
    if (b.t < b.d) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.vx *= Math.exp(-dt * 1.2);
      b.vy *= Math.exp(-dt * 1.2);
      zive++;
    }
  }
  svitPocet = zive;
}

// ---- velryba (keporkak): procedurální síť a shader bez vnějšího modelu, jen stín v modré dálce
let VELRYBA_SIT = null,
  pVelryba = null;
const VELRYBA_VS =
  HL +
  `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP,uMF;
uniform float uF;
out vec3 P,N,Q;
out vec4 E;
void main(){
  vec3 p=aP,n=aN;
  E=aE;
  Q=aP;
  // pomalý svislý záběr ocasu keporkaka; hlava zůstává klidná
  float s=clamp((.26-p.x)/.80,0.,1.);
  float vl=sin(uF-s*2.35);
  float dy=vl*.115*s*s;
  float ddx=cos(uF-s*2.35)*2.35*.115*s*s/.80;
  if(aE.w>.5&&aE.w<1.5){
    // dlouhé prsní ploutve jen lehce dýchají s tělem
    dy+=sin(uF-.9)*.028*aE.z*aE.z;
  }
  p.y+=dy;
  n=normalize(vec3(n.x+ddx*n.y,n.y,n.z));
  vec4 w=uMF*vec4(p,1.);
  P=w.xyz;
  N=mat3(uMF)*n;
  gl_Position=uVP*w;
}`;
const VELRYBA_FS =
  HL +
  VODA +
  FILM +
  `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform vec2 uPosun,uRoz;
uniform sampler2D uHl,uPa;
uniform mat4 uVPc;
uniform float uVAl;
void main(){
  vec4 c4=uVPc*vec4(P,1.);
  c4.xyz=c4.xyz/c4.w*.5+.5;
  if(c4.z>textureLod(uHl,c4.xy,0.).r+3e-6)discard;
  vec3 n=normalize(N),v=normalize(uOko-P);
  if(dot(n,v)<0.)n=-n;
  float br=smoothstep(.25,-.45,E.y);
  // tmavý oceánský stín s jemným světlejším břichem a bílými skvrnami na spodku dlouhých ploutví
  vec3 tm=vec3(.009,.020,.038),sv=vec3(.036,.056,.078);
  vec3 al=mix(tm,sv,br*.55);
  if(E.w>.5&&E.w<1.5)al=mix(al,vec3(.08,.11,.13),br*smoothstep(.2,.85,E.z)*.55);
  float nl=max(dot(n,uS)*.55+.35,0.);
  float hr=pow(1.-max(dot(n,v),0.),2.6);
  vec3 c=al*(uSl*nl*.22+okoli(n)*.52)+uNah*hr*.045*max(n.y+.25,0.);
  vec3 blz=uOko+(P-uOko)*.78;
  c=mlha(c*ut(P.y),blz);
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  vec3 f=film(c+texture(uPa,q).rgb*.32,q);
  float a=clamp(uVAl*.82*smoothstep(.0,.36,max(dot(n,v),0.)+.12),0.,1.);
  o=vec4(f*a,a);
}`;

if (typeof gl != 'undefined' && gl && typeof sitD == 'function') {
  VELRYBA_SIT = (() => {
    const V = [],
      I = [];
    // 1. Tělo: oblý čenich, hlubší hrdlo, hřbetní hrbol, štíhlý ocasní násadec
    const nx = 34,
      na = 20;
    const profil = (u) => {
      const nos = Math.pow(Math.sin(Math.min(1, u / 0.28) * Math.PI * 0.5), 0.72);
      const zad = Math.pow(Math.max(0.01, 1 - Math.max(0, u - 0.26) / 0.74), 1.32);
      const k = Math.min(1, u / 0.05);
      const rx = (0.014 * k + 0.088 * nos * zad) * (1 - 0.08 * Math.sin(u * Math.PI));
      const hrb = 0.028 * Math.exp(-Math.pow((u - 0.63) / 0.045, 2));
      const yH = 0.018 * k + 0.072 * Math.pow(Math.sin(Math.min(1, u / 0.34) * Math.PI * 0.5), 0.8) * zad + hrb;
      const hrdlo = Math.exp(-Math.pow((u - 0.29) / 0.19, 2)) * 0.032 * k;
      const yD = 0.016 * k + 0.068 * nos * zad + hrdlo;
      return [rx, yH, yD];
    };
    const bodT = (i, j) => {
      const u = i / nx,
        x = 0.5 - u * 0.94,
        a = (j / na) * 6.28319,
        [rx, yH, yD] = profil(u),
        sa = Math.sin(a),
        ca = Math.cos(a),
        ploch = u < 0.24 && sa > 0 ? 1 - 0.18 * (1 - u / 0.24) * sa : 1;
      const y = (sa >= 0 ? sa * yH * ploch : sa * yD) + 0.012 * Math.sin(u * Math.PI);
      const z = ca * rx;
      return [x, y, z, u, sa];
    };
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= na; j++) {
        const p = bodT(i, j),
          px = bodT(Math.min(nx, i + 1), j),
          mx = bodT(Math.max(0, i - 1), j),
          pa = bodT(i, (j + 1) % na),
          ma = bodT(i, (j + na - 1) % na);
        const ex = [px[0] - mx[0], px[1] - mx[1], px[2] - mx[2]],
          ea = [pa[0] - ma[0], pa[1] - ma[1], pa[2] - ma[2]];
        let N = cross(ea, ex);
        if (Math.hypot(...N) < 1e-8) N = [i ? -1 : 1, 0, 0];
        N = norm(N);
        V.push(p[0], p[1], p[2], N[0], N[1], N[2], p[3], p[4], 0, 0);
      }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < na; j++) {
        const a = i * (na + 1) + j,
          b = a + na + 1;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }

    // Pomocník na křídlovou plochu (prsní ploutve a ocasní ploutev)
    const kridlo = (ns, nc, f, typ) => {
      const b0 = V.length / 10;
      for (let i = 0; i <= ns; i++)
        for (let j = 0; j <= nc; j++) {
          const s = i / ns,
            c = j / nc,
            p = f(s, c),
            ps = f(Math.min(1, s + 0.04), c),
            ms = f(Math.max(0, s - 0.04), c),
            pc = f(s, (c + 0.08) % 1),
            mc = f(s, (c + 0.92) % 1);
          const es = [ps[0] - ms[0], ps[1] - ms[1], ps[2] - ms[2]],
            ec = [pc[0] - mc[0], pc[1] - mc[1], pc[2] - mc[2]];
          let N = cross(es, ec);
          if (Math.hypot(...N) < 1e-8) N = [0, p[4] >= 0 ? 1 : -1, 0];
          N = norm(N);
          V.push(p[0], p[1], p[2], N[0], N[1], N[2], p[3], p[4], s, typ);
        }
      for (let i = 0; i < ns; i++)
        for (let j = 0; j < nc; j++) {
          const a = b0 + i * (nc + 1) + j,
            b = a + nc + 1;
          I.push(a, b, a + 1, a + 1, b, b + 1);
        }
    };

    // 2. Dlouhé křídlovité prsní ploutve keporkaka
    for (const str of [-1, 1])
      kridlo(
        14,
        10,
        (s, c) => {
          const a = c * 6.28319,
            ca = Math.cos(a),
            sa = Math.sin(a),
            hl = 0.092 * Math.sin(Math.pow(s, 0.75) * 2.55 + 0.25) * (1 - 0.55 * s),
            tl = 0.011 * (1 - 0.72 * s) * Math.sqrt(Math.max(0.05, 1 - ca * ca * 0.4)),
            hrb = ca > 0.3 ? 0.004 * Math.sin(s * 22) * (1 - s) : 0;
          const x = 0.19 - s * 0.25 - 0.03 * Math.sin(s * Math.PI) + ca * hl * 0.5 + hrb,
            y = -0.042 - s * 0.075 - 0.015 * s * s + sa * tl,
            z = str * (0.076 + s * 0.295);
          return [x, y, z, (0.5 - x) / 0.94, sa];
        },
        1,
      );

    // 3. Široká ocasní ploutev se zářezem uprostřed
    for (const str of [-1, 1])
      kridlo(
        12,
        10,
        (s, c) => {
          const a = c * 6.28319,
            ca = Math.cos(a),
            sa = Math.sin(a),
            hl = (0.095 - 0.052 * s) * Math.sin(Math.min(1, s * 2.2 + 0.2) * Math.PI * 0.5) * (1 - 0.35 * s * s),
            tl = 0.0095 * (1 - 0.75 * s);
          const x = -0.42 - s * 0.115 - 0.015 * s * s + ca * hl * 0.55,
            y = 0.002 + sa * tl,
            z = str * (0.008 + s * 0.235);
          return [x, y, z, (0.5 - x) / 0.94, sa];
        },
        2,
      );

    return sitD(V, I);
  })();
  pVelryba = prog(VELRYBA_VS, VELRYBA_FS, 'velryba');
  PREDEM.push(pVelryba);
}

// Dráha velryby napříč otevřenou modrou vodou vysoko za hranou útesu
const ZDRV = [
  [-210, 4, -225],
  [-145, 11, -198],
  [-88, 17, -182],
  [-38, 19, -178],
  [12, 17, -190],
  [70, 12, -218],
];
function velrybaBod(u, y0) {
  const n = ZDRV.length - 1,
    x = mez(0, 0.9999, u) * n,
    i = x | 0,
    f = x - i,
    g = (k) => ZDRV[mez(0, n, k)];
  const p = [0, 1, 2].map((k) => {
    const a = g(i - 1)[k],
      b = g(i)[k],
      c = g(i + 1)[k],
      d = g(i + 2)[k];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  });
  p[1] += mez(-94, 20, y0);
  // Na úzkém displeji telefonu posune dráhu blíž k modrému levému pruhu
  const asp = cv.width / Math.max(1, cv.height);
  p[0] += 30 * (1 - mez(0, 1, (asp - 0.45) / 0.9));
  return p;
}

function vzacZalozVelrybu(V, u0 = 0) {
  const y0 = OKO ? OKO[1] + 8 : 8;
  V.vel = {
    manta: true,
    kdo: 'velryba',
    y0,
    u: u0,
    fl: u0 * 24,
    al: 0,
    rr: 95,
    p: velrybaBod(u0, y0),
    f: [1, 0, 0],
    MF: new Float32Array(16),
  };
  velrybaPlave(V.vel, 0);
}

function velrybaPlave(w, dt) {
  w.fl += dt * 1.05; // pomalé, důstojné tempo ocasu (asi 6 vteřin na záběr)
  const p = velrybaBod(w.u, w.y0),
    a = velrybaBod(Math.min(1, w.u + 0.025), w.y0),
    b = velrybaBod(Math.max(0, w.u - 0.025), w.y0),
    f = norm([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
  w.p = p;
  w.f = f;
  // Jemný náklon do oblouku a zvednutí ocasu
  const sd = norm(cross(f, [0, 1, 0])),
    r = -0.14 + 0.1 * Math.sin(w.u * Math.PI),
    u0 = cross(sd, f),
    up = [0, 1, 2].map((i) => u0[i] * Math.cos(r) + sd[i] * Math.sin(r)),
    q = cross(f, up),
    K = 148;
  w.MF.set([
    f[0] * K,
    f[1] * K,
    f[2] * K,
    0,
    up[0] * K,
    up[1] * K,
    up[2] * K,
    0,
    q[0] * K,
    q[1] * K,
    q[2] * K,
    0,
    p[0],
    p[1],
    p[2],
    1,
  ]);
  w.al = ss(0, 0.16, w.u) * ss(1, 0.82, w.u);
}

function velrybaKresli(s, F) {
  if (!VELRYBA_SIT || !pVelryba) return;
  jed(pVelryba);
  un({ ...s, uMF: F.MF, uF: F.fl || 0, uVAl: F.al ?? 0 });
  gl.disable(gl.BLEND);
  kresli(VELRYBA_SIT);
}

// ---- hlavní krok a kreslení všech tří událostí
function vzacKrok(dt) {
  if (!VZAC && T > vzacKdy && !pohyb) {
    if (UVOD || UKAZ || HOST || NEPO) {
      vzacKdy = T + 15;
    } else {
      const k = vzacChystany;
      vzacChystany = null;
      vzacKdy = 1e9;
      if (NAHLED) vzacDemoHotovo = true;
      if (k) vzacSpust(k, false, false);
    }
  }
  if (VZAC) {
    const V = VZAC;
    V.t += dt;
    const u = V.t / V.dur;
    if (u >= 1) {
      VZAC = null;
    } else {
      V.sila = ss(0, 0.12, u) * ss(1, 0.86, u);
      if (!V.zapsano && V.t > 10) {
        V.zapsano = true;
        vzacZapisVideni(V.k);
      }
      if (V.k == 'velryba' && V.vel) {
        V.vel.u = u;
        velrybaPlave(V.vel, dt);
      } else if (V.k == 'treni') {
        // Při tření si drobné planktonové ryby pochutnají na vajíčkách
        for (let j = 0; j < HEJNA.length; j++) {
          const S = HEJNA[j].F;
          for (let i = 0; i < S.length; i++) if (!S[i].mimo && !S[i].spi) potUber(S[i], 'hlad', 0.025 * dt * V.sila);
        }
      }
    }
  }
  const cilTreni = vzacSila('treni');
  TRENI += (cilTreni - TRENI) * (1 - Math.exp(-dt * 1.5));
  svitKrok(dt, vzacSila('svit'));
}

function vzacKresli(s) {
  if (VZAC && VZAC.k == 'velryba' && VZAC.vel && VZAC.vel.al > 0.005) rybaVrstva(s, [VZAC.vel]);
}

function vzacBody() {
  // 1. Tření korálů: růžové a broskvové shluky vajíček ze všech živých korálů + jemné zářivé tečky
  if (TRENI > 0.015) {
    const zdr = eS(0.3, 0.72, EKO.k);
    for (let ci = 0; ci < KOR.length; ci++) {
      const c = KOR[ci];
      if (!c.v || c.jm == 'sasanka' || c.jm == 'houba' || Math.abs(c.p[1] - OKO[1]) > 64) continue;
      const jeHlavni = c.jm == 'koral' || c.jm == 'vetev',
        m = c.hl ? 240 : jeHlavni ? 75 : 42;
      for (let i = 0; i < m; i++) {
        const h1 = Math.sin(i * 12.99 + c.f * 7) * 43758.5,
          a = h1 - Math.floor(h1),
          h2 = Math.sin(i * 78.23 + c.f * 3) * 24634.6,
          b = h2 - Math.floor(h2),
          t = (T * (0.042 + 0.014 * a) + b) % 1,
          q = Math.sqrt(a) * c.r * 0.85,
          f = i * 2.4;
        const px = c.p[0] + Math.cos(f) * q + Math.sin(T * 0.42 + i) * t * 4.5 - t * t * 8.5,
          py = c.p[1] + 4.5 * c.k + t * 62,
          pz = c.p[2] + Math.sin(f) * q + Math.cos(T * 0.35 + i) * t * 3.2;
        const al = 0.88 * TRENI * (0.45 + 0.55 * zdr) * Math.min(1, t * 14) * Math.min(1, (1 - t) * 4);
        const brosk = (i & 3) == 0;
        bodPridej(
          [px, py, pz],
          0.08 + 0.045 * a,
          brosk ? [1.5, 0.88, 0.7] : [1.38, 0.68, 0.66],
          al,
        );
        // Každá desátá má měkký růžový závoj kolem sebe
        if (i % 10 == 0) bodPridej([px, py, pz], -(0.32 + 0.14 * a), [1.15, 0.56, 0.55], al * 0.28);
      }
    }
  }
  // 2. Svítící noc: bioluminiscenční stopy za rybami a vlny v planktonu
  if (svitPocet) {
    for (let i = 0; i < SVIT_MAX; i++) {
      const b = SVIT_B[i];
      if (b.t >= b.d) continue;
      const u = b.t / b.d,
        a = b.k * Math.min(1, b.t * 14) * (1 - u) * (1 - u);
      if (a > 0.004) bodPridej([b.x, b.y, b.z], -b.r * 7.2, [b.cr, b.cg, b.cb], a);
    }
  }
}

// ---- procedurální zvuk všech tří událostí (bez nahrávek, jen Web Audio přes HU.ef a dozvuk)
function vzacZpivejVelrybu(pan, sila) {
  const { a } = AU,
    t = a.currentTime + 0.04,
    v = (0.13 + 0.08 * sila) * (0.7 + 0.3 * Math.random()),
    typ = Math.random();
  // Dva charakteristické motivy keporkaka: hluboké táhlé sténání a vysoký volavý oblouk
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(typ < 0.55 ? 420 : 780, t);
  lp.Q.value = 1.6;
  const g0 = a.createGain();
  g0.gain.value = 1;
  lp.connect(g0);
  hPan(g0, pan).connect(HU.ef);

  const lfo = a.createOscillator(),
    lfoG = a.createGain();
  lfo.frequency.value = hN(3.2, 5.4);

  if (typ < 0.55) {
    // Hluboký zpěv (72–145 Hz) s druhou a třetí harmonickou
    const f0 = hN(72, 108),
      f1 = f0 * hN(1.22, 1.55),
      f2 = f0 * hN(0.76, 0.92),
      dl = hN(3.8, 5.6);
    lfoG.gain.value = f0 * 0.028;
    lfo.connect(lfoG);
    for (const [m, w, tv] of [
      [1, 1, 'sine'],
      [2, 0.42, 'triangle'],
      [3, 0.16, 'sine'],
    ]) {
      const o = a.createOscillator(),
        g = a.createGain();
      o.type = tv;
      o.frequency.setValueAtTime(f0 * m, t);
      o.frequency.exponentialRampToValueAtTime(f1 * m, t + dl * 0.38);
      o.frequency.exponentialRampToValueAtTime(f2 * m, t + dl);
      if (m == 1) lfoG.connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * w, t + dl * 0.25);
      g.gain.setValueAtTime(v * w * 0.85, t + dl * 0.65);
      g.gain.linearRampToValueAtTime(0, t + dl);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + dl + 0.15);
    }
    lfo.start(t);
    lfo.stop(t + dl + 0.15);
  } else {
    // Vzdálené táhlé volání (185 → 380 → 145 Hz)
    const f0 = hN(175, 240),
      f1 = f0 * hN(1.45, 1.9),
      f2 = f0 * hN(0.72, 0.88),
      dl = hN(2.6, 4.2);
    lfoG.gain.value = f0 * 0.032;
    lfo.connect(lfoG);
    for (const [m, w] of [
      [1, 0.85],
      [2, 0.28],
    ]) {
      const o = a.createOscillator(),
        g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0 * m, t);
      o.frequency.exponentialRampToValueAtTime(f1 * m, t + dl * 0.42);
      o.frequency.exponentialRampToValueAtTime(f2 * m, t + dl);
      if (m == 1) lfoG.connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * 0.72 * w, t + dl * 0.22);
      g.gain.linearRampToValueAtTime(0, t + dl);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + dl + 0.15);
    }
    lfo.start(t);
    lfo.stop(t + dl + 0.15);
  }
  // Tichá hlubinná ozvěna proudu, když obr proplouvá poblíž
  hTon(HU.ef, t + 0.2, 46, v * 0.32, { nb: 1.4, dl: 4.5, pan: pan * 0.6, do_: 38 });
}

function vzacZvukKrok(dt) {
  if (!VZAC || !AU || !HU || AU.a.state != 'running' || !hlasC) return;
  const V = VZAC,
    s = V.sila;
  if (s < 0.05) return;
  V.zvukT -= dt;
  if (V.zvukT > 0) return;
  const t = AU.a.currentTime + 0.02;

  if (V.k == 'velryba') {
    const pan = V.vel ? mez(-0.85, 0.85, (V.vel.p[0] + 60) / 140) : hN(-0.6, 0.6);
    vzacZpivejVelrybu(pan, s);
    V.zvukT = hN(7.5, 13.5);
  } else if (V.k == 'treni') {
    // Jemný šum stoupajících vajíček a měkký sborový tón
    for (let i = 0; i < 3; i++)
      hBubl(t + i * hN(0.08, 0.22), hN(950, 2100), hN(0.014, 0.032) * s, hN(-0.8, 0.8));
    if (Math.random() < 0.35) {
      const f = [293.66, 329.63, 440, 587.33][(Math.random() * 4) | 0];
      hTon(HU.ef, t, f, 0.016 * s, { nb: 1.2, dl: 3.6, pan: hN(-0.7, 0.7) });
    }
    V.zvukT = hN(0.45, 1.25);
  } else if (V.k == 'svit') {
    // Jiskřivé skleněné záblesky, výraznější při pohybu ryb
    const ziv = 0.55 + 0.9 * svitRuch,
      f = hN(1150, 2600);
    hTon(HU.ef, t, f, hN(0.012, 0.03) * s * ziv, { nb: 0.006, dl: hN(0.35, 0.85), pan: hN(-0.85, 0.85), do_: f * 1.04 });
    if (Math.random() < 0.28) hSum(t, 1800, 3200, 2.6, 0.018 * s * ziv, 0.15, 0.9, hN(-0.7, 0.7));
    V.zvukT = hN(0.28, 0.9) / ziv;
  }
}

// ---- kresby, Atlas a menu pro ruční spuštění
const VZAC_KRESBY = {
  v_treni:
    '<g fill="none" stroke="#b98a4a" stroke-width="2.6" stroke-linecap="round"><path d="M16 30V20M16 25l-6-4v-5M16 23l6-4v-5M16 20l-2-5"/></g><g fill="#f5a29c"><circle cx="10" cy="11" r="1.4"/><circle cx="15" cy="8" r="1.6"/><circle cx="21" cy="10" r="1.3"/><circle cx="13" cy="4" r="1.1"/><circle cx="19" cy="5" r="1.5"/><circle cx="25" cy="13" r="1.1"/><circle cx="7" cy="15" r="1"/></g><g fill="#ffd2b0"><circle cx="17" cy="13" r="1.2"/><circle cx="12" cy="14" r="1.1"/><circle cx="22" cy="6" r="1"/></g>',
  v_svit:
    '<path d="M5 20c5-4 11-5 17-3 3 1 5 2 6 3-1 1-3 2-6 3-6 2-12 1-17-3z" fill="#174c70"/><path d="M5 20l-3-4v8z" fill="#174c70"/><path d="M6 21c5-5 11-6 17-4" fill="none" stroke="#63e5ff" stroke-width="1.6" stroke-linecap="round"/><g fill="#7bf0ff"><circle cx="11" cy="11" r="1.6"/><circle cx="20" cy="9" r="1.3"/><circle cx="26" cy="14" r="1.4"/><circle cx="8" cy="26" r="1.2"/><circle cx="18" cy="26" r="1.5"/><circle cx="25" cy="24" r="1"/><circle cx="15" cy="6" r="1"/></g>',
  v_velryba:
    '<path d="M2 18c4-5 10-8 17-7 5 1 9 3 11 5-3 2-7 3-11 3-4 0-7-1-10 0-3 1-5 3-7 5 0-2 0-4 0-6z" fill="#3a6f92"/><path d="M16 17c-2 4-5 8-9 10 2-4 3-7 3-10z" fill="#639bb8"/><path d="M3 18c-1-3-2-5-2-7 2 2 4 4 5 6z" fill="#3a6f92"/><path d="M24 9c2 2 2 6 0 8M27 7c3 3 3 9 0 12" fill="none" stroke="#9ad7ea" stroke-width="1.4" stroke-linecap="round"/>',
};

function vzacAtlasPridej(atlas, kresby) {
  Object.assign(kresby, VZAC_KRESBY);
  const T_ = vzacT();
  atlas.push([
    T_.sekce,
    VZAC_KLICE.map((k) => {
      const u = T_.udalosti[k];
      return {
        k: 'v_' + k,
        vk: k,
        n: u.nazev,
        la: u.podtitul,
        pri: 'p_v_' + k,
        t: u.popis,
        tu: () => !!(VZAC && VZAC.k == k),
        dl: `<dt>${T_.kdy}</dt><dd>${u.kdy}</dd><dt>${T_.prvni}</dt><dd id="av_${k}">${T_.nevid}</dd>`,
        stav: () => {
          if (VZAC && VZAC.k == k) return [T_.ted, 1];
          const z = VZAC_VIDENO[k];
          return z ? [T_.poprve + ' ' + z.datum, 1] : [T_.nevid, 0];
        },
      };
    }),
  ]);
}

function vzacAtlasUkaz() {
  const T_ = vzacT();
  for (const k of VZAC_KLICE) {
    const e = document.getElementById('av_' + k);
    if (!e) continue;
    const z = VZAC_VIDENO[k];
    e.textContent = z ? `${z.datum} (${T_.den(z.den)})` : T_.nevid;
  }
}

function vzacMenuHtml() {
  const T_ = vzacT();
  return `<h3>${T_.sekce}</h3><div class="pr" style="grid-template-columns:repeat(3,minmax(0,1fr))">${VZAC_KLICE.map((k) => {
    const u = T_.udalosti[k];
    return vec_('p_v_' + k, 'v_' + k, u.kratky, u.aria);
  }).join('')}</div>`;
}

function vzacPanelZapoj(privolej, { casNa, vek, vybNa, $ }) {
  privolej('p_v_treni', () => {
    if (DNU < 10) {
      $('p_den').value = 60;
      vek();
    }
    if ((L.noc || 0) < 0.55) {
      vybNa('p_mes', '1');
      casNa(23.5);
    }
    vzacSpust('treni', true, false);
  });
  privolej('p_v_svit', () => {
    if ((L.noc || 0) < 0.55) {
      vybNa('p_mes', '0');
      casNa(23.5);
    }
    vzacSpust('svit', true, false);
  });
  privolej('p_v_velryba', () => {
    vzacSpust('velryba', true, false);
  });
}
