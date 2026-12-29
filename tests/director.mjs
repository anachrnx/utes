// Ověří režiséra filmu (src/director.js) bez kreslení v Node: node tests/director.mjs
// 1) Ověření validátoru scénářů (scripts/validate-script.mjs) na správných i chybných scénářích.
// 2) 20 nezávislých běhů pilotní scény: klíčová akce vždy v záběru, hrdina nikdy nesežrán, obsazení mimo záběr.
// 3) Vlastní scénář z čistých dat, čekání s limitem a záložní záběr, pauza / přeskok / ukončení,
//    odložení a nezměněný návrat hráčova útesu i po zavření stránky uprostřed, adaptér kamery (#63).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { overScenar, overScenare } from '../scripts/validate-script.mjs';
import { spustVedle } from './live-reef.mjs';

const KORE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENARE = JSON.parse(fs.readFileSync(path.join(KORE, 'data/film-scripts.json'), 'utf8'));
const klon = (o) => JSON.parse(JSON.stringify(o));

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};

// ---------- 1. Validátor scénářů při sestavení
{
  let ok = false;
  try {
    ok = overScenare(SCENARE) === true;
  } catch (e) {
    ok = false;
  }
  over('platné scénáře v data/film-scripts.json projdou ověřením', ok, `${SCENARE.scenare.length} scénáře`);

  const zaklad = () => klon(SCENARE.scenare[0]);
  const chyby = [
    ['chybějící id', (s) => delete s.id],
    ['nulová délka záběru', (s) => (s.sceny[0].zabery[0].sekund = 0)],
    ['neznámý druh v obsazení', (s) => (s.sceny[0].obsazeni[0].druh = 'zralok')],
    ['neplatná denní doba', (s) => (s.sceny[0].doba = 25)],
    ['neplatné počasí', (s) => (s.sceny[0].pocasi = 'snih')],
    ['neplatná vzdálenost kamery', (s) => (s.sceny[0].zabery[0].kamera.od.vzdalenost = -5)],
    [
      'lov na hrdinu s úspěchem',
      (s) =>
        s.sceny[0].zabery[0].akce.push({
          v: 1,
          typ: 'lov',
          dravec: 'murena',
          korist: 'hrdina',
          uspech: true,
        }),
    ],
    [
      'čekání bez záložního záběru',
      (s) => {
        s.sceny[0].zabery[0].cekej = { co: 'v_zaberu', role: 'hrdina', limit: 2 };
      },
    ],
    [
      'čekání bez limitu',
      (s) => {
        s.sceny[0].zabery[0].cekej = {
          co: 'v_zaberu',
          role: 'hrdina',
          zaloha: klon(s.sceny[0].zabery[0]),
        };
      },
    ],
    ['pastva bez míst', (s) => s.sceny[0].zabery[0].akce.push({ v: 0, typ: 'paseni', role: 'hrdina', body: [] })],
    ['směr, který není směr', (s) => s.sceny[0].zabery[0].akce.push({ v: 0, typ: 'pozice', role: 'hrdina', bod: [0, 0, 20], smer: 'vpravo' })],
    ['poloha mimo zeměkouli', (s) => (s.sceny[0].poloha = [120, 0])],
    [
      'navazující záběr, který začíná jinde',
      (s) => {
        const [a, b] = s.sceny[0].zabery;
        b.kamera.navazuje = true;
        b.kamera.od = { ...a.kamera.do, azimut: a.kamera.do.azimut + 0.2 };
      },
    ],
    ['zakázaný klíč misto', (s) => (s.sceny[0].zabery[0].misto = [0, 0, 0])],
    ['neznámá hudební nálada', (s) => (s.sceny[0].zabery[0].hudba = 'techno')],
    [
      'krátká dráha manty',
      (s) =>
        s.sceny[0].zabery[0].akce.push({
          v: 0,
          typ: 'host',
          kdo: 'manta',
          draha: [
            [0, 0, 0],
            [1, 1, 1],
          ],
        }),
    ],
  ];
  const neprosly = [];
  for (const [popis, pokaz] of chyby) {
    const s = zaklad();
    pokaz(s);
    let vyhodil = false;
    try {
      overScenar(s);
    } catch (e) {
      vyhodil = true;
    }
    if (!vyhodil) neprosly.push(popis);
  }
  over(
    'chyby ve scénáři zachytí validátor při sestavení',
    neprosly.length === 0,
    neprosly.length ? 'prošlo: ' + neprosly.join(', ') : `${chyby.length}/${chyby.length} zachyceno`,
  );
}

// Pomocný běh bez kreslení v Node (stejný krok simulace jako v life.js)
const SPOLECNE = `
  const dt = 1 / 60;
  const sim = (s, fn) => {
    const n = Math.round(s * 60);
    for (let i = 0; i < n; i++) {
      const m = FILM_BEZI ? filmKrok(dt) : 1;
      if (m > 0) {
        const sdt = dt * m;
        T += sdt;
        TK += sdt;
        kamera();
        krokZivota(sdt);
      }
      if (fn && fn(i) === false) return i / 60;
    }
    return s;
  };
`;
const spust = (kod, semeno = 1, adresa = 'stav=0&dni=60', okno = {}) =>
  spustVedle(adresa, `{${SPOLECNE}${kod}}`, { semeno, okno });

// ---------- 2. 20 běhů pilotní scény + ostatní testy souběžně
const pilotBehy = Promise.all(
  Array.from({ length: 20 }, (_, i) =>
    spust(
      `
      REZISER.spust('pilot');
      let behy = 0, mimoOk = true;
      sim(70, () => {
        behy++;
        if (!FILM_BEZI) return false;
      });
      const st = REZISER.stav();
      window.VEN = {
        semeno: ${i + 1},
        dokonceno: st.dokonceno,
        bezi: st.bezi,
        lovVypadVZaberu: st.lovVypadVZaberu,
        hrdinaZije: st.hrdinaZije,
        hrdinaUnikl: st.hrdinaUnikl,
        zalohaPouzita: st.zalohaPouzita,
        perutynVZaberu: !!st.vZaberuBylo.perutyn,
        hrdinaVZaberu: !!st.vZaberuBylo.hrdina,
        mimo: st.mimoZaberPriStartu,
        celkemT: st.celkemT,
      };
    `,
      i + 1,
    ),
  ),
);

const testHrdinaNesmrtelny = spust(`
  REZISER.spust('pilot');
  const h = REZISER.hrdina();
  const mur = MUR;
  const kan = RYBY.find((F) => F.n == 'kanic');
  // Přímý útok murény i kanice na hrdinu s vynuceným uspech: true
  if (mur && h) {
    h.p = posun(mur.hl, DIRY[mur.i].g, 6);
    h.filmCil = [...h.p];
    lovZacni('murena', { D: mur, K: h, h: h.hejno, uspech: true, misto: h.p, film: true });
    sim(6);
  }
  if (kan && h) {
    kan.p = posun(h.p, [-1, 0, 0], 5);
    lovZacni('kanic', { D: kan, K: h, h: h.hejno, uspech: true, misto: h.p, film: true });
    sim(6);
  }
  const anth = hejnoJ('anthias');
  window.VEN = {
    zije: !!h && !h.snedena && !h.chycen,
    vHejnu: !!anth && anth.F.includes(h),
    druh: h ? h.n : null,
  };
  REZISER.ukonci();
`);

const testZalohaAData = spust(`
  const vlastni = {
    id: 'vlastni-test',
    nazev: { cs: 'Vlastní scéna', en: 'Custom scene' },
    vek: 60,
    sceny: [
      {
        id: 'cekaci',
        nazev: { cs: 'Čekání', en: 'Waiting' },
        doba: 11,
        pocasi: 'jasno',
        mesic: 'uplnek',
        obsazeni: [{ role: 'perutyn', druh: 'perutyn', mimoZaber: 'vlevo', bod: [-20, -10, 20] }],
        zabery: [
          {
            id: 'c1',
            sekund: 8,
            kamera: {
              od: { cil: [-10, -5, 20], azimut: 0, vyska: 0, vzdalenost: 40 },
              do: { cil: [-10, -5, 20], azimut: 0, vyska: 0, vzdalenost: 40 },
            },
            cekej: {
              co: 'blizko',
              role: 'perutyn',
              bod: [500, 500, 500],
              vzdalenost: 1,
              limit: 2,
              zaloha: {
                sekund: 3,
                kamera: {
                  od: { cil: [-8, -4, 20], azimut: 0.1, vyska: 0, vzdalenost: 36 },
                  do: { cil: [-8, -4, 20], azimut: 0.1, vyska: 0, vzdalenost: 36 },
                },
                titulek: { cs: 'Záložní záběr', en: 'Backup shot' },
                hudba: 'klid',
              },
            },
            titulek: { cs: 'Čekám', en: 'Waiting' },
          },
        ],
      },
    ],
  };
  REZISER.spust(vlastni);
  sim(8, () => (FILM_BEZI ? true : false));
  const st = REZISER.stav();
  window.VEN = {
    dokonceno: st.dokonceno,
    zalohaPouzita: st.zalohaPouzita,
    udalostZaloha: st.udalosti.find((u) => u.typ == 'zaloha') || null,
    celkemT: st.celkemT,
  };
`);

const testPauzaPreskokKonec = spust(`
  const tri = {
    id: 'tri-sceny',
    nazev: { cs: 'Tři scény', en: 'Three scenes' },
    sceny: [0, 1, 2].map((i) => ({
      id: 's' + i,
      nazev: { cs: 'Scéna ' + i, en: 'Scene ' + i },
      doba: 10 + i * 4,
      pocasi: 'jasno',
      mesic: 'uplnek',
      zabery: [
        {
          id: 'z' + i,
          sekund: 10,
          kamera: {
            od: { cil: [-6, 0, 10], azimut: 0, vyska: 0, vzdalenost: 50 },
            do: { cil: [-6, 0, 10], azimut: 0, vyska: 0, vzdalenost: 50 },
          },
        },
      ],
    })),
  };
  REZISER.spust(tri);
  sim(1);
  const tPredPauzou = REZISER.stav().zaberT;
  const TPauza0 = T;
  REZISER.pozastav();
  const pauzaZapnuta = REZISER.stav().pauza;
  sim(2);
  const tPoPauze = REZISER.stav().zaberT;
  const TPauza1 = T;
  REZISER.pokracuj();
  sim(1);
  const tPoPokracovani = REZISER.stav().zaberT;
  REZISER.preskocScenu();
  const po1 = REZISER.stav().scenaIndex;
  REZISER.preskocScenu();
  const po2 = REZISER.stav().scenaIndex;
  REZISER.ukonci();
  const poUkonceni = REZISER.stav().bezi;
  // Přeskok z poslední scény musí film čistě dokončit
  REZISER.spust(tri);
  REZISER.preskocScenu();
  REZISER.preskocScenu();
  REZISER.preskocScenu();
  const poPoslednimPreskoku = REZISER.stav();
  window.VEN = {
    pauzaZapnuta,
    pauzaStala: Math.abs(tPoPauze - tPredPauzou) < 1e-6 && Math.abs(TPauza1 - TPauza0) < 1e-6,
    pokracoval: tPoPokracovani > tPoPauze + 0.8,
    po1,
    po2,
    poUkonceni,
    dokoncilPreskokem: !poPoslednimPreskoku.bezi && poPoslednimPreskoku.dokonceno,
  };
`);

const testOdlozeniUtesu = spust(
  `
  const uloziste = {
    utes: JSON.stringify({ dny: 42, den: '2026-12-20', prvni: false }),
    'utes-panel': JSON.stringify({ zvuk: 35, hudba: 20 }),
  };
  let zapisy = 0;
  localStorage.getItem = (k) => (k in uloziste ? uloziste[k] : null);
  localStorage.setItem = (k, v) => {
    zapisy++;
    uloziste[k] = String(v);
  };
  // Nastavíme konkrétní stav hráčova útesu před filmem
  DNU = 42;
  ST.dny = 42;
  ST.prvni = false;
  EKO.k = 0.61;
  EKO.zp = 0.14;
  kam.x = 0.5;
  kam.cx = 0.5;
  kam.y = -24;
  kam.cy = -24;
  POC = { mraky: 0.42, dest: 0.5, vitr: 19, mam: true, pevne: true };
  const rybyPred = RYBY.length;
  const prvniRyba = RYBY[0];
  const prvniPoz = [...prvniRyba.p];
  const hejnaPred = HEJNA.map((h) => h.F.length);
  const rozdPred = ROZD;
  const ulozPred = JSON.stringify(uloziste);

  REZISER.spust('pilot');
  sim(45); // projde přes perutýna i úder murény v noci
  // Simulace zavření stránky uprostřed filmu (pagehide / visibilitychange)
  ekoUloz();
  ulozST();
  const zapisyBěhem = zapisy;
  const ulozBěhem = JSON.stringify(uloziste);

  REZISER.ukonci();
  window.VEN = {
    zapisyBěhem,
    ulozStejne: ulozBěhem === ulozPred && JSON.stringify(uloziste) === ulozPred,
    dnuStejne: DNU === 42 && ST.dny === 42,
    ekoStejne: Math.abs(EKO.k - 0.61) < 1e-6 && Math.abs(EKO.zp - 0.14) < 1e-6,
    kamStejna: kam.x === 0.5 && kam.y === -24,
    pocStejne: POC.mraky === 0.42 && POC.vitr === 19,
    rozdStejne: ROZD === rozdPred,
    rybyStejne: RYBY.length === rybyPred && RYBY[0] === prvniRyba && vzdal(RYBY[0].p, prvniPoz) < 1e-6,
    hejnaStejna: JSON.stringify(HEJNA.map((h) => h.F.length)) === JSON.stringify(hejnaPred),
  };
`,
  7,
  'panel=1',
);

const testCelyFilmAKameraAdapter = spust(`
  // Ověření adaptéru kamery #63: nejprve záložní, pak připojená čistá funkce
  const zdrojZaloha = REZISER.kameraAdapter.zdroj();
  let volanoAdapter = 0;
  window.FILM_KAMERA = {
    vyhodnot(zaber, u, kontext) {
      volanoAdapter++;
      const od = zaber.kamera.od, do_ = zaber.kamera.do;
      const t = u * u * (3 - 2 * u);
      const cil = od.cil.map((v, i) => v + (do_.cil[i] - v) * t);
      const poza = {
        cil,
        azimut: od.azimut + (do_.azimut - od.azimut) * t,
        vyska: od.vyska + (do_.vyska - od.vyska) * t,
        vzdalenost: od.vzdalenost + (do_.vzdalenost - od.vzdalenost) * t,
      };
      return { poza, oko: [cil[0], cil[1], cil[2] + poza.vzdalenost], ostrost: poza.vzdalenost, cas: zaber.kamera.cas || 1, clona: 0, clonaBarva: 'cerna' };
    },
  };
  const zdrojPripojen = REZISER.kameraAdapter.zdroj();
  REZISER.spust('jeden-den');
  // Přeskočíme na scénu Návštěvník (manta nad útesem) a ověříme mantu v záběru
  while (FILM_BEZI && REZISER.stav().scenaId != 'navstevnik') REZISER.preskocScenu();
  sim(16);
  const mantaV = !!REZISER.stav().vZaberuBylo.manta;
  const mantaZ = HOST ? HOST.p[2] : null;
  // Ostatní scény přeskočíme a poslední necháme dojet do hry
  while (FILM_BEZI && REZISER.stav().scenaId != 'tvuj-utes') REZISER.preskocScenu();
  sim(28, () => FILM_BEZI);
  const konec = REZISER.stav();
  delete window.FILM_KAMERA;
  window.VEN = {
    zdrojZaloha,
    zdrojPripojen,
    volanoAdapter,
    mantaV,
    mantaNadUtesem: mantaZ !== null && mantaZ > 0,
    dokonceno: konec.dokonceno && !konec.bezi,
  };
`);

// Záložní záběr v hráčově útesu smí také stát v póze "hra"
const testZalohaHra = spust(`
  const od = { cil: [-6, 0, 10], azimut: 0, vyska: 0, vzdalenost: 50 },
    zaber = (id, poza, navic) => ({ id, sekund: 2, kamera: { od: poza, do: poza }, ...navic });
  kam.x = kam.cx = 0.4;
  kam.y = kam.cy = -24;
  kamera();
  const oko = [...OKO];
  REZISER.spust({
    id: 'zaloha-hra',
    nazev: { cs: 'x', en: 'x' },
    sceny: [
      { id: 'a', nazev: { cs: 'a', en: 'a' }, doba: 12, pocasi: 'jasno', mesic: 'nov', zabery: [zaber('a1', od)] },
      {
        id: 'b', nazev: { cs: 'b', en: 'b' }, doba: 'skutecna', pocasi: 'skutecne', mesic: 'skutecny', tvujUtes: true,
        zabery: [zaber('b1', od, { cekej: { co: 'v_zaberu', role: 'zelva', limit: 1, zaloha: zaber('b1z', 'hra') } })],
      },
    ],
  });
  let l = null;
  sim(12, () => {
    if (!FILM_BEZI) return false;
    if (REZISER.stav().zalohaPouzita) l = vzdal(OKO, oko);
  });
  window.VEN = { l };
`);

// Úvod filmu: jízda ze vzduchu pod hladinu bez zastavení, světlo nezávislé na místě hráče, ryby tam, kde mají být
const testUvod = (misto) =>
  spust(`
  if (${JSON.stringify(misto)}) MISTO = ${JSON.stringify(misto)};
  const mistoPred = JSON.stringify(MISTO);
  const film = structuredClone(FILM_SCENARE.scenare.find((s) => s.id == 'jeden-den'));
  film.sceny = film.sceny.slice(0, 3);
  REZISER.spust(film);
  const slunce = {}, jizda = [], mimo = {}, zady = [0, 0];
  let dal = 0;
  sim(200, () => {
    if (!FILM_BEZI) return false;
    const s = REZISER.stav(), z = s.zaberId;
    if (!slunce[z]) slunce[z] = [...L.S, L.uExp].map((v) => v.toFixed(3)).join();
    if (s.scenaId == 'nad-hladinou') jizda.push([s.celkemT, ...REZISER.okoPozy(s.poza)]);
    const kdo = { z08: 'hrdina', z11: 'bodlok', z12: 'zobec', z13: 'hrdina' }[z];
    if (kdo && s.zaberT > 1.5) {
      const F = REZISER.role(kdo), m = (mimo[z] = mimo[z] || [0, 0]);
      m[1]++;
      if (!vObraze(F.p, 1)) m[0]++;
      if (z == 'z08') { zady[1]++; if (F.f[0] < 0.5) zady[0]++; }
    }
  });
  if (FILM_BEZI) REZISER.zastav();
  window.VEN = { slunce, jizda, mimo, zady, mistoZpet: JSON.stringify(MISTO) == mistoPred && !FILM_MISTO };
`);

const [uvod, uvodJinde, piloti, nesmrtelny, zaloha, ovladani, odlozeni, cely, zalohaHra] = await Promise.all([
  testUvod(null),
  testUvod([-33.9, 151.2]),
  pilotBehy,
  testHrdinaNesmrtelny,
  testZalohaAData,
  testPauzaPreskokKonec,
  testOdlozeniUtesu,
  testCelyFilmAKameraAdapter,
  testZalohaHra,
]);

{
  const { jizda, mimo, zady } = uvod,
    v = jizda.slice(1).map((b, i) => Math.hypot(b[1] - jizda[i][1], b[2] - jizda[i][2], b[3] - jizda[i][3]) / Math.max(1e-3, b[0] - jizda[i][0])),
    stred = v.slice(120, -120),
    skok = Math.max(...stred.slice(1).map((x, i) => Math.abs(x - stred[i])));
  over('úvodní jízda se ve spojích nezastaví ani neškubne', Math.min(...stred) > 1 && skok < 1, `nejpomaleji ${Math.min(...stred).toFixed(1)}/s, největší změna ${skok.toFixed(2)}`);
  over('světlo filmu nezávisí na místě hráče a po filmu se jeho místo vrátí', JSON.stringify(uvod.slunce) == JSON.stringify(uvodJinde.slunce) && uvod.mistoZpet && uvodJinde.mistoZpet, [Object.values(uvod.slunce)[0], Object.values(uvodJinde.slunce)[0]]);
  for (const [i, u] of [uvod, uvodJinde].entries())
    over(`sledované ryby zůstávají v záběru (${i + 1})`, Object.keys(u.mimo).length == 4 && Object.values(u.mimo).every(([a, b]) => a / b < 0.15), JSON.stringify(u.mimo));
  over('hrdinka pluje v detailu z boku', zady[1] > 300 && zady[0] / zady[1] < 0.1, zady);
}

// Vyhodnocení 20 běhů pilotní scény
const dok = piloti.filter((p) => p.dokonceno && !p.bezi).length;
const vypadOk = piloti.filter((p) => p.lovVypadVZaberu).length;
const hrdinaOk = piloti.filter((p) => p.hrdinaZije && p.hrdinaUnikl).length;
const bezZalohy = piloti.filter((p) => !p.zalohaPouzita).length;
const mimoOk = piloti.filter((p) => p.mimo.perutyn === true && p.mimo.hrdina === true && p.mimo.obet === true).length;

over('20 běhů pilotní scény doběhne do konce', dok === 20, `${dok}/20`);
over('klíčová akce (úder murény) je v záběru 20 z 20', vypadOk === 20, `${vypadOk}/20`);
over('hrdina v pilotu vždy unikne a není sežrán', hrdinaOk === 20, `${hrdinaOk}/20`);
over('obsazení nastupující do záběru začíná mimo záběr', mimoOk === 20, `${mimoOk}/20`);
over('pilot nepotřebuje nouzový záložní záběr', bezZalohy === 20, `${bezZalohy}/20 bez zálohy`);
over(
  'hrdina není sežrán ani při přímém nuceném lovu',
  nesmrtelny.zije && nesmrtelny.vHejnu && nesmrtelny.druh === 'anthiasH',
  `druh=${nesmrtelny.druh}, žije=${nesmrtelny.zije}`,
);
over(
  'nový scénář z čistých dat a záložní záběr po limitu čekání',
  zaloha.dokonceno && zaloha.zalohaPouzita && !!zaloha.udalostZaloha && zaloha.udalostZaloha.cas >= 1.9,
  `záloha v ${zaloha.udalostZaloha ? zaloha.udalostZaloha.cas.toFixed(2) : '?'} s`,
);
over(
  'pauza, pokračování, přeskok scény i ukončení fungují kdykoli',
  ovladani.pauzaZapnuta &&
    ovladani.pauzaStala &&
    ovladani.pokracoval &&
    ovladani.po1 === 1 &&
    ovladani.po2 === 2 &&
    ovladani.poUkonceni === false &&
    ovladani.dokoncilPreskokem,
  JSON.stringify(ovladani),
);
over(
  'film nikdy nesahá do uloženého postupu ani při zavření stránky uprostřed',
  odlozeni.zapisyBěhem === 0 && odlozeni.ulozStejne,
  `zápisů=${odlozeni.zapisyBěhem}`,
);
over(
  'hráčův útes se po filmu vrátí beze změny',
  odlozeni.dnuStejne &&
    odlozeni.ekoStejne &&
    odlozeni.kamStejna &&
    odlozeni.pocStejne &&
    odlozeni.rozdStejne &&
    odlozeni.rybyStejne &&
    odlozeni.hejnaStejna,
  JSON.stringify(odlozeni),
);
over(
  'adaptér kamery (#63) a manta nad útesem v celém filmu',
  cely.zdrojZaloha === 'film-camera' &&
    cely.zdrojPripojen === 'film-camera' &&
    cely.volanoAdapter > 50 &&
    cely.mantaV &&
    cely.mantaNadUtesem &&
    cely.dokonceno,
  `volání=${cely.volanoAdapter}, mantaV=${cely.mantaV}, nadUtesem=${cely.mantaNadUtesem}`,
);

over('záložní záběr v hráčově útesu míří tam, kde ho hráč opustil', zalohaHra.l !== null && zalohaHra.l < 0.05, `vzdálenost ${zalohaHra.l}`);

process.exit(chyb ? 1 : 0);
