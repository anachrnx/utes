// Celý film „Jeden den na útesu" bez kreslení: node tests/film-full.mjs
// 1) Deset běhů na vnějším i vnitřním displeji iPhone Duo: doběhne do konce, trvá 6–9 minut, klíčové chvíle jsou v záběru,
//    uložený postup je po filmu stejný a poslední obraz filmu je první obraz hry.
// 2) Odchod uprostřed každé scény i přeskočení filmu: hráč se vždy vrátí do svého útesu, kamera tam, kde ji nechal.
import fs from 'fs';
import { spustVedle } from './live-reef.mjs';
import { vyberPripady } from './pripady.mjs';

const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scenare.find(
  (s) => s.id == 'jeden-den',
);
const DELKA = FILM.sceny.flatMap((s) => s.zabery).reduce((a, z) => a + z.sekund, 0);
let chyb = 0; // --dil=2/5, --jen=vnejsi a --vypis viz tests/pripady.mjs
const over = (jm, ok, co = '') => {
  console.log(
    `${ok ? 'ok   ' : 'CHYBA'} ${jm}${co === '' ? '' : ': ' + (typeof co == 'string' ? co : JSON.stringify(co))}`,
  );
  if (!ok) chyb++;
};
const HRAC = `
  const dt = 1 / 60;
  const krok = () => {
    const m = FILM_BEZI ? filmKrok(dt) : 1;
    if (m > 0) {
      T += dt * m;
      TK += dt * m;
      kamera();
      krokZivota(dt * m);
    }
  };
  const uloziste = {
    utes: JSON.stringify({ dny: 42, den: '2026-12-20', prvni: false }),
    'utes-panel': JSON.stringify({ zvuk: 35, hudba: 20 }),
  };
  localStorage.getItem = (k) => (k in uloziste ? uloziste[k] : null);
  let zapisy = 0;
  localStorage.setItem = (k, v) => { zapisy++; uloziste[k] = String(v); };
  DNU = ST.dny = 42;
  ST.prvni = false;
  EKO.k = 0.61;
  EKO.zp = 0.14;
  kam.x = kam.cx = 0.4;
  kam.y = kam.cy = -24;
  const ulozPred = JSON.stringify(uloziste), RYBA = RYBY[0], rybPred = RYBY.length;
  kamera();
  const okoPred = [...OKO];
  // co musí být po filmu stejné, ať skončil jakkoli
  const vraceno = () => {
    kamera();
    return {
      postup: DNU === 42 && ST.dny === 42 && Math.abs(EKO.k - 0.61) < 1e-6 && Math.abs(EKO.zp - 0.14) < 1e-6,
      ulozeno: zapisy === 0 && JSON.stringify(uloziste) === ulozPred,
      ryby: RYBY.length === rybPred && RYBY[0] === RYBA,
      kamera: vzdal(OKO, okoPred) < 1e-6,
      hoste: (!HOST || !HOST.draha) && (!KLI || !KLI.film) && (!MUR || !MUR.filmSkryta),
      naPokyn: RYBY.concat(...HEJNA.map((h) => h.F)).filter((F) => F.filmCil || F.filmPryc || F.filmPase || F.filmUkryt).length,
    };
  };
`;
const dobre = (v) => v.postup && v.ulozeno && v.ryby && v.kamera && v.hoste && !v.naPokyn;
const OKNA = {
  vnejsi: [[382, 580]],
  vnitrni: [
    [669, 819],
    [951, 537],
  ],
};
const okno = ([w, h]) => ({ innerWidth: w, innerHeight: h });

const behy = Object.entries(OKNA).flatMap(([jm, o]) =>
  Array.from({ length: +(process.env.BEHU || 10) }, (_, i) => ({
    jm: `${jm}, běh ${i + 1}`,
    s: 10,
    beh: () => spustVedle(
      'stav=0&dni=60&panel=1',
      `{${HRAC}
      REZISER.spust('jeden-den');
      const vid = {}, tit = [];
      let kroku = 0, okoKonec = null, cistic = 1e9, posledni = '', zije = true;
      while (FILM_BEZI && kroku++ < 60 * 600) {
        krok();
        const s = REZISER.stav();
        if (!FILM_BEZI) break;
        okoKonec = [...OKO];
        if (s.scenaId != 'tvuj-utes') zije = zije && s.hrdinaZije;
        for (const r of Object.keys(s.vZaberuBylo)) (vid[s.scenaId] ??= {})[r] = 1;
        if (s.titulek && s.titulek != posledni) tit.push((posledni = s.titulek));
        // čistič opravdu v tlamě: hlavou za čenichem klienta
        if (s.zaberId == 'z16' && KLI && KLI.tam) {
          const G = KLI.F, C = CIST(), d = C.p.map((v, j) => v - G.p[j]);
          cistic = Math.min(cistic, dot(d, G.f) - C.dl / 2 - cenich(G));
        }
      }
      const st = REZISER.stav();
      window.VEN = {
        dokonceno: st.dokonceno, sekund: kroku / 60, vid, tit: tit.length, konec: tit[tit.length - 1] || '', cistic,
        lov: st.lovVypadVZaberu, zije, navazuje: vzdal(okoKonec, okoPred), vraceno: vraceno(),
        vymena: st.udalosti.filter((u) => u.typ == 'utes_vymenen').length,
        poradi: st.udalosti.filter((u) => u.typ == 'scena').map((u) => u.id),
      };}`,
      { semeno: i + 1, okno: okno(o[i % o.length]) },
    ).then((v) => ({ ...v, jm })),
  })),
);
const odchody = [0.2, 0.7].flatMap((cast) =>
  FILM.sceny.map((s) => ({
    jm: `odchod ze scény ${s.id} v ${cast * 100} %`,
    s: 1,
    beh: () => spustVedle(
      'stav=0&dni=60&panel=1',
      `{${HRAC}
      REZISER.spust('jeden-den');
      while (REZISER.stav().scenaId != '${s.id}') REZISER.preskocScenu();
      for (let i = 0; i < ${Math.round(
        Math.min(
          20,
          s.zabery.reduce((a, z) => a + z.sekund, 0),
        ) *
          cast *
          60,
      )} && FILM_BEZI; i++) krok();
      const bezel = FILM_BEZI;
      REZISER.ukonci();
      const v = vraceno();
      for (let i = 0; i < 120; i++) krok();
      window.VEN = { bezel, v };}`,
      { semeno: 3 },
    ).then((v) => ({ ...v, kde: `${s.id} ${cast}` })),
  })),
);
const den0 = {
  jm: 'hráč bez útesu',
  s: 1,
  beh: () => spustVedle(
  'stav=0&dni=0&panel=1',
  `{${HRAC}
  DNU = ST.dny = 0;
  REZISER.spust('jeden-den');
  while (REZISER.stav().scenaId != 'tvuj-utes') REZISER.preskocScenu();
  let t = '';
  for (let i = 0; i < 60 * 30 && FILM_BEZI; i++) { krok(); t = REZISER.stav().titulek || t; }
  window.VEN = { t, konec: REZISER.stav().dokonceno };}`,
  { semeno: 1 },
  ),
};

const MOJE = new Set(vyberPripady([...behy, ...odchody, den0])),
  // z vybraných případů; co patří do jiného dílu, se tu nehodnotí
  pust = (P) => Promise.all(P.filter((p) => MOJE.has(p)).map((p) => p.beh())),
  [V, O, D] = await Promise.all([pust(behy), pust(odchody), pust([den0])]);
for (const jm of Object.keys(OKNA)) {
  if (!V.some((v) => v.jm == jm)) continue;
  const B = V.filter((v) => v.jm == jm),
    kolik = (f) => B.filter(f).length,
    vsech = (co, f, detail = () => '') =>
      over(`${jm}: ${co}`, kolik(f) == B.length, `${kolik(f)}/${B.length} ${detail(B.find((b) => !f(b)) || B[0])}`);
  vsech('film doběhne do konce a projde všechny scény', (v) => v.dokonceno && v.poradi.length == FILM.sceny.length);
  vsech(
    'trvá 6–9 minut',
    (v) => v.sekund > 360 && v.sekund < 540,
    (v) => `${(v.sekund / 60).toFixed(2)} min`,
  );
  vsech(
    'nezdržuje se čekáním',
    (v) => Math.abs(v.sekund - DELKA) < 12,
    (v) => `${(v.sekund - DELKA).toFixed(1)} s navíc`,
  );
  vsech('hrdinka přežije a úder murény je vidět', (v) => v.lov && v.zije);
  vsech('kanic a manta jsou v záběru', (v) => v.vid['cistici-stanice']?.kanic && v.vid.navstevnik?.manta);
  vsech(
    'čistič vpluje klientovi do tlamy',
    (v) => v.cistic < -0.5,
    (v) => `hlava ${(-v.cistic).toFixed(2)} za čenichem`,
  );
  vsech(
    'závěr mluví o skutečném stáří útesu',
    (v) => /42/.test(v.konec),
    (v) => v.konec.replace(/\n/g, ' '),
  );
  vsech('útes se vymění právě jednou', (v) => v.vymena == 1);
  vsech(
    'poslední obraz filmu je první obraz hry',
    (v) => v.navazuje < 0.05,
    (v) => v.navazuje.toFixed(3),
  );
  vsech(
    'uložený postup je před filmem a po něm stejný',
    (v) => dobre(v.vraceno),
    (v) => JSON.stringify(v.vraceno),
  );
}
if (O.length) {
  const spatne = O.filter((o) => !o.bezel || !dobre(o.v));
  over(`odchod uprostřed kterékoli scény vrátí hráčův útes (${O.length} pokusů)`, !spatne.length, spatne.slice(0, 3));
}
for (const d of D) over('hráč bez útesu uslyší jiný závěr', d.konec && !/\d/.test(d.t) && d.t.length > 10, d.t.replace(/\n/g, ' '));
process.exit(chyb ? 1 : 0);
