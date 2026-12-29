// ---------- potřeby zvířat: hlad, strach, únava, paraziti a společnost rozhodují, co zvíře dělá.
// Každé má F.po s hodnotami 0–1. Nejsilnější potřeba vyhrává (P.chce) a podle ní se řídí ostatní soubory; co zvíře opravdu dělá, říká jeden stav a jeden důvod.
// Počítá se zhruba dvakrát za vteřinu, každé zvíře v jiném snímku. Nikdo hlady neumírá, nejvýš zpomalí.
// Ven to vydává jen potreby(F) a pro korály podminky(c). Vrací klíče, ne věty: texty patří tomu, kdo je ukazuje.
const POT_STAVY = [
    'toulka', // jen tak plave
    'jidlo', // hledá potravu nebo žere
    'cihani', // hladový dravec čeká na místě
    'lov',
    'utek', // uhýbá dravci nebo sousedovi
    'kryt', // schovává se
    'hejno', // drží se v hejnu
    'navrat', // vrací se k hejnu
    'cisteni', // čeká u čističe nebo se nechává čistit
    'obsluha', // čistič čistí
    'drbani', // drbe se o skálu
    'hajeni', // vyhání souseda od svých řas
    'zvedavost', // plave za prstem nebo prozkoumává útes
    'odpocinek',
    'spanek',
    'pryc', // není na útesu nebo odplouvá
    'uloven',
  ],
  POT_DUVODY = [
    'pohoda', // nic mu nechybí
    'hlad',
    'krmeni', // někdo nasypal potravu
    'sytost',
    'dravec',
    'soused',
    'spolecnost',
    'samota',
    'paraziti',
    'klient',
    'rasy',
    'volani',
    'zvedavost',
    'unava',
    'noc',
    'den',
    'slabyUtes',
    'malo',
    'navsteva',
  ];
// od jaké hodnoty se potřeba ozve a pod jakou zase utichne; mezera brání přeskakování mezi stavy
const PRAH = {
  strach: [0.5, 0.2],
  hlad: [0.55, 0.2],
  unava: [0.75, 0.25],
  paraziti: [0.7, 0.25],
  samota: [0.5, 0.15],
};
const POT_KROK = 0.5, // vteřin mezi výpočty jednoho zvířete
  POT_DRZI = 4, // nejkratší doba jednoho rozhodnutí; strach nečeká
  POT_NAVIC = 0.15; // o kolik musí být jiná potřeba silnější, aby přebila tu současnou
// povaha druhu: hlad a paraziti přibývají za vteřinu, plach násobí strach, vydrz dělí únavu
const POVAHA0 = { hlad: 0.002, paraziti: 0.0015, plach: 1, vydrz: 1 },
  POVAHA = {
    zluty: { hlad: 0.0026, paraziti: 0.0011, plach: 1, vydrz: 1 },
    modry: { hlad: 0.0019, paraziti: 0.0016, plach: 1.3, vydrz: 1.4 },
    klipka: { hlad: 0.0021, paraziti: 0.0012, plach: 1.15, vydrz: 0.8 },
    pomec: { hlad: 0.0021, paraziti: 0.0014, plach: 1.1, vydrz: 0.9 },
    beloprsy: { hlad: 0.0024, paraziti: 0.0017, plach: 0.9, vydrz: 1.2 },
    ploskozubec: { hlad: 0.0028, paraziti: 0.0019, plach: 0.85, vydrz: 1 },
    klaun: { hlad: 0.0025, paraziti: 0.0004, plach: 0.8, vydrz: 1 },
    cistic: { hlad: 0.003, paraziti: 0, plach: 0.4, vydrz: 1.5 },
    drobna: { hlad: 0.0036, paraziti: 0.0005, plach: 1.2, vydrz: 1 },
    anthias: { hlad: 0.0034, paraziti: 0.0005, plach: 1, vydrz: 1 },
    anthiasM: { hlad: 0.0038, paraziti: 0.0006, plach: 0.8, vydrz: 1.1 },
    bleskova: { hlad: 0.0015, paraziti: 0.0004, plach: 1.3, vydrz: 1 },
    kanic: { hlad: 0.0012, paraziti: 0.0016, plach: 0, vydrz: 0.8 },
    perutyn: { hlad: 0.0014, paraziti: 0.0004, plach: 0, vydrz: 1 },
    kranas: { hlad: 0.0024, paraziti: 0.0006, plach: 0, vydrz: 2 },
    murena: { hlad: 0.0009, paraziti: 0.0006, plach: 0, vydrz: 0.8 },
  };
const potNove = () => ({
  hlad: 0.1 + rn() * 0.5,
  strach: 0,
  unava: rn() * 0.3,
  paraziti: rn() * 0.6,
  samota: 0,
  chce: '', // potřeba, která právě rozhoduje
  drzi: 0, // jak dlouho ještě rozhodnutí platí
  lek: 0, // do kdy po leknutí jen prchá, teprve pak hledá úkryt
  t: rn() * POT_KROK,
  stav: 'toulka',
  duvod: 'pohoda',
});
const potUber = (F, co, o) => {
    F.po[co] = Math.max(0, F.po[co] - o);
  },
  seBoji = (F) => F.po.chce == 'strach',
  // jen hodně hladové zvíře je o něco pomalejší
  slabost = (F) => 1 - 0.15 * mez(0, 1, (F.po.hlad - 0.7) / 0.3),
  // chuť lovit: sytý dravec neloví, hladový tím spíš
  chutLovu = (F) => (F.po.hlad < 0.3 || F.po.chce == 'unava' ? 0 : 0.4 + F.po.hlad);
// leknutí platí hned, bez čekání na další výpočet
function vystras(F, s) {
  const P = F.po;
  s = Math.min(1, s * (POVAHA[F.n] || POVAHA0).plach);
  if (s <= P.strach) return;
  P.strach = s;
  if (s < PRAH.strach[0] || P.chce == 'strach') return;
  P.chce = 'strach';
  P.lek = T + 1.2 + rn() * 1.8;
  potStav(F, P);
}
// kam teď má ryba namířeno: 0 nikam, 1 spát, 2 schovat se
function kUkrytu(F) {
  if (F.doma || T < F.pozvan) return 0;
  if (seBoji(F) && !F.drav && !F.kor && T > F.po.lek) return 2;
  return vNoci() || (F.po.chce == 'unava' && !F.drav) ? 1 : 0;
}
// co může zvíře s danou potřebou udělat; na co nemá odpověď, to o jeho stavu nerozhoduje
function potMuze(F, co) {
  if (co == 'samota') return !!F.maly;
  if (co == 'unava') return !F.maly && !F.doma && !F.cist;
  if (co == 'paraziti') return !F.maly && !F.doma && !F.cist && !F.drav && !F.had && !F.mlade && !!STAN && DNU >= 18;
  return true;
}
function potRozhodni(F, P) {
  const b = P.chce;
  if (P.strach >= PRAH.strach[0] || (b == 'strach' && P.strach > PRAH.strach[1])) {
    P.chce = 'strach';
    P.drzi = 0;
    return;
  }
  const trva = b && b != 'strach' && P[b] > PRAH[b][1] && potMuze(F, b);
  if (trva && P.drzi > 0) return;
  let x = trva ? b : '',
    m = trva ? P[b] + POT_NAVIC : 0;
  for (const k in PRAH)
    if (k != 'strach' && k != b && P[k] >= PRAH[k][0] && P[k] > m && potMuze(F, k)) {
      x = k;
      m = P[k];
    }
  if (x != b) {
    P.chce = x;
    P.drzi = POT_DRZI;
  }
}
// jak blízko je nebezpečí: klidný dravec jen znervózní, ten na lovu vyděsí
function potHrozba(F, P, d) {
  if (F.drav || F.had || (LOV && LOV.K === F)) return 0;
  let s = 0;
  for (let i = 0; i < RYBY.length; i++) {
    const G = RYBY[i];
    if (!G.drav || G.mimo || (KLI && KLI.F === G)) continue;
    const l = vzdal(G.p, F.p);
    if (LOV && LOV.D === G) {
      if (l < 22 && LOV.faze != 'polyka') s = Math.max(s, P.strach + 0.24 * d);
    } else if (l < 8 + F.dl) s = Math.max(s, 0.35);
  }
  if (MUR && !MUR.skryta && vzdal(MUR.hl, F.p) < 10) s = Math.max(s, LOV && LOV.D === MUR ? P.strach + 0.24 * d : 0.35);
  return s;
}
function potZvire(F, d) {
  const P = F.po,
    Q = POVAHA[F.had ? 'murena' : F.n] || POVAHA0,
    noc = vNoci(),
    h = F.hejno,
    spi = (F.spi || 0) > 0.5,
    lovi = !!LOV && LOV.D === F,
    // jak moc se namáhá: 1 je běžné tempo
    tempo = F.mimo ? 0.6 : F.had ? (lovi ? 3 : F.stav == 'plave' ? 1.2 : 0.4) : Math.min(3, F.v / (F.rych || 5));
  P.drzi -= d;
  // hlad
  let z = Q.hlad * (spi ? 0.25 : 0.6 + 0.4 * tempo);
  if (F.doma && P.chce == 'hlad' && !noc)
    z -= 0.02; // klaun u sasanky chytá plankton
  else if (F.cist && KLI && KLI.tam) z -= 0.03;
  else if (h && h.hlub && noc) z -= 0.012; // hlubinné hejno loví plankton potmě
  P.hlad = mez(0, 1, P.hlad + z * d);
  // strach: v úkrytu a mezi větvemi opadá rychleji, cestou do úkrytu pomaleji, aby to ryba nevzdala v půlce
  P.strach *= Math.exp(-d * ((F.ukr && F.ukr.tam) || (h && h.kryt) ? 0.2 : F.ukr ? 0.05 : 0.11));
  const s = potHrozba(F, P, d);
  if (s > P.strach) vystras(F, s / (Q.plach || 1));
  // únava: noční zvířata odpočívají ve dne, ostatní v noci
  const nocni = F.drav ? F.n != 'kanic' : F.had || (h && h.hlub),
    lezi = spi || (nocni ? !lovi && tempo < 0.8 && (!noc || F.drav || F.had) : noc && (F.doma || F.cist));
  z = lezi
    ? spi
      ? -0.012
      : -0.004
    : (0.0003 + 0.012 * Math.max(0, tempo - 1.4) + (noc && !nocni ? 0.002 : 0)) / Q.vydrz;
  P.unava = mez(0, 1, P.unava + z * d);
  // paraziti
  P.paraziti = mez(0, 1, P.paraziti + (KLI && KLI.tam && KLI.F === F ? -0.06 : Q.paraziti) * d);
  // společnost
  if (h && h.V) {
    const daleko = !F.pryc && !h.kryt && !F.kor && !spi && vzdal(F.p, h.V.p) > Math.max(h.R[0], h.R[2]) * 1.5 + 8;
    P.samota = mez(0, 1, P.samota + (daleko ? 0.1 : -0.12) * d);
  }
  potRozhodni(F, P);
  potStav(F, P);
}
const potDej = (P, s, d) => {
  P.stav = s;
  P.duvod = d;
};
// stav vychází z toho, co zvíře opravdu dělá, a teprve pak z toho, co by chtělo
function potStav(F, P) {
  const noc = vNoci(),
    c = P.chce,
    A = AKCE && AKCE.F === F ? AKCE.typ : '';
  if (F.chycen) return potDej(P, 'uloven', 'dravec');
  if (LOV && LOV.D === F) return potDej(P, 'lov', 'hlad');
  if (F.odch || F.pryc) {
    const n = F.drav ? DRUHY_D[F.n]?.e : F.doma || F.cist || F.hejno || F.mlade ? null : 'b';
    return potDej(P, 'pryc', F.host ? 'navsteva' : n && EKO.n[n] < 0.45 && EKO.zp < 0.5 ? 'malo' : 'slabyUtes');
  }
  if (F.mimo) return potDej(P, 'pryc', F.n == 'kranas' ? 'zvedavost' : 'slabyUtes');
  if (F.utek) return potDej(P, 'utek', 'dravec');
  if (c == 'strach')
    return potDej(P, F.maly && !F.hejno.kryt ? 'hejno' : T < P.lek && !F.maly ? 'utek' : 'kryt', 'dravec');
  if (F.klient) return potDej(P, 'cisteni', 'paraziti');
  if (F.hon) return F.hon == 'lovi' ? potDej(P, 'hajeni', 'rasy') : potDej(P, 'utek', 'soused');
  if (F.zr && !F.zr.pryc) return potDej(P, 'jidlo', P.hlad > PRAH.hlad[1] ? 'hlad' : 'krmeni');
  if (F.vol !== undefined) return potDej(P, 'zvedavost', 'volani');
  if (A == 'okus') return potDej(P, 'jidlo', 'hlad');
  if (A == 'drbani') return potDej(P, 'drbani', 'paraziti');
  if (A) return potDej(P, 'zvedavost', 'zvedavost');
  if (F.had) {
    if (F.stav == 'plave') return potDej(P, 'toulka', 'zvedavost');
    return c == 'hlad' ? potDej(P, 'cihani', 'hlad') : potDej(P, 'odpocinek', c == 'unava' ? 'unava' : 'sytost');
  }
  if (F.cist)
    return noc
      ? potDej(P, 'odpocinek', 'noc')
      : KLI && KLI.tam
        ? potDej(P, 'obsluha', 'klient')
        : c == 'hlad'
          ? potDej(P, 'jidlo', 'hlad')
          : potDej(P, 'toulka', 'pohoda');
  if (F.maly) {
    if (F.hejno.kryt) return potDej(P, 'kryt', 'dravec');
    if (F.hejno.hlub && !noc) return potDej(P, 'odpocinek', 'den');
    if (F.hn && noc && !F.hejno.hlub) return potDej(P, 'spanek', 'noc');
    return c == 'samota'
      ? potDej(P, 'navrat', 'samota')
      : c == 'hlad'
        ? potDej(P, 'jidlo', 'hlad')
        : potDej(P, 'hejno', 'spolecnost');
  }
  if (F.doma && noc) return potDej(P, 'odpocinek', 'noc');
  if (F.drav && !(F.n == 'kanic' && noc)) {
    if (F.n == 'kranas') return c == 'hlad' ? potDej(P, 'jidlo', 'hlad') : potDej(P, 'toulka', 'pohoda');
    return c == 'hlad' ? potDej(P, 'cihani', 'hlad') : potDej(P, 'odpocinek', c == 'unava' ? 'unava' : 'sytost');
  }
  if (kUkrytu(F) == 1) return potDej(P, 'spanek', noc ? 'noc' : 'unava');
  if (c == 'hlad' || F.pase) return potDej(P, 'jidlo', 'hlad');
  if (c == 'paraziti') return potDej(P, 'cisteni', 'paraziti');
  potDej(P, 'toulka', 'pohoda');
}
const potTik = (F, dt) => {
  const P = F.po;
  if ((P.t -= dt) > 0) return;
  const d = POT_KROK - P.t;
  P.t = POT_KROK;
  potZvire(F, d);
};
function potrebyKrok(dt) {
  for (let i = 0; i < RYBY.length; i++) potTik(RYBY[i], dt);
  for (let j = 0; j < HEJNA.length; j++) {
    const S = HEJNA[j].F;
    for (let i = 0; i < S.length; i++) potTik(S[i], dt);
  }
  if (MUR) potTik(MUR, dt);
}
// ---- pro karty, značky, grafy a titulky. F je ryba z RYBY nebo z hejna, nebo muréna
const potreby = (F) => {
  const P = F.po,
    o = { hlad: P.hlad, strach: P.strach, unava: P.unava, paraziti: P.paraziti };
  if (F.maly) o.samota = P.samota;
  return { potreby: o, stav: P.stav, duvod: P.duvod };
};
// korály a sasanka nemají potřeby, ale podmínky, také 0–1; c je korál z KOR
const podminky = (c) => ({
  zdravi: e01((c.jm == 'sasanka' ? EKO.a : EKO.k) * (1 - 0.6 * olamani(EKO, c.i)) * (1 - 0.6 * (EKO.sn[c.i] || 0))),
  svetlo: e01(Math.exp(1.12 * Math.min(c.p[1] + 12, 0) * 0.0143) * ekoVstup().sv * (1 - 0.7 * (EKO.st[c.i] || 0))),
  rasy: EKO.r[e01(Math.floor((56 - c.p[1]) / 19), 0, 11)],
  rust: e01(c.v),
});
