// Ověří časovou osu útesu bez prohlížeče: node tests/timeline.mjs
// Testuje determinismus (stejný den -> stejný útes odkudkoli), plynulé přehrání prvních 60 dní po jednom zvířeti,
// nedotčenost uloženého postupu v #hra (i při zavření stránky uprostřed prohlížení), návrat do přítomnosti a adaptivní krok.
import { spustUtes, spustVedle } from './live-reef.mjs';

let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};

const SPOLECNE = `
  const otisk = () => ({
    dnu: DNU,
    bour: +BOUR.toFixed(6),
    koraly: KOR.map((c) => [+c.v.toFixed(6), c.den, +c.b.toFixed(6), c.M ? [...c.M].map((x) => +x.toFixed(5)) : null]),
    eko: {
      z: EKO.z, p: EKO.p, k: EKO.k, s: EKO.s, a: EKO.a, h: EKO.h, kal: EKO.kal, zp: EKO.zp,
      r: [...EKO.r], n: { ...EKO.n },
    },
    ryby: RYBY.map((F) => [F.osaId || F.n, F.n, +F.k.toFixed(5), F.p.map((x) => +x.toFixed(4)), F.po.hlad, F.po.paraziti]),
    hejna: HEJNA.map((h) => [h.j, h.M, h.c.map((x) => +x.toFixed(4)), h.F.map((F) => [F.n, +F.k.toFixed(5), F.p.map((x) => +x.toFixed(4))])]),
    mur: MUR ? [MUR.i, MUR.p.map((x) => +x.toFixed(4)), MUR.hl.map((x) => +x.toFixed(4))] : null,
  });
`;

const testy = [
  // 1. Determinismus: skok na libovolný den dá pokaždé přesně stejný útes
  (async () => {
    const o = await spustVedle(
      'stav=0&dni=60',
      `{${SPOLECNE}
        utesNaDen(0, { bezPrekresleni: true });
        const d0 = otisk();
        utesNaDen(30, { bezPrekresleni: true });
        const a30 = otisk();

        // skok na konec, posun kamery, jiný stav náhody a návrat zpět na 30. den
        utesNaDen(750, { bezPrekresleni: true });
        kam.y = -84; kam.cy = -84; kamera();
        for (let i = 0; i < 37; i++) rn();
        utesNaDen(30, { bezPrekresleni: true });
        const b30 = otisk();

        utesNaDen(45, { bezPrekresleni: true });
        const d45 = otisk();
        utesNaDen(300, { bezPrekresleni: true });
        const d300 = otisk();

        window.VEN = {
          stejne30: JSON.stringify(a30) === JSON.stringify(b30),
          d0Koraly: d0.koraly.filter((c) => c[0] > 0).length,
          d0Ryby: d0.ryby.length,
          d0Hejna: d0.hejna.length,
          d30Koraly: a30.koraly.filter((c) => c[0] > 0).length,
          d30Ryby: a30.ryby.length,
          d30Hejna: a30.hejna.length,
          d30Mur: !!a30.mur,
          d45Bour: d45.bour,
          d45Kal: d45.eko.kal,
          ekoSeMeni: Math.abs(d0.eko.k - a30.eko.k) > 0.05 && Math.abs(d0.eko.n.kan - d300.eko.n.kan) > 0.2,
          udalosti: osaUdalosti().map((u) => u.typ),
          vzorky: OSA_NAPOJENI.vzorky(0, 60).length,
        };
      }`,
      { semeno: 1 },
    );
    return [
      ['tažení na 30. den dá pokaždé stejný útes (korály, ryby, hejna, muréna, ekosystém)', o.stejne30],
      [
        '0. den má jen první korál a jednu rybu',
        o.d0Koraly === 1 && o.d0Ryby === 1 && o.d0Hejna === 0,
        `korálů ${o.d0Koraly}, ryb ${o.d0Ryby}, hejn ${o.d0Hejna}`,
      ],
      [
        '30. den má dorostlé korály, hejna, dravce i murénu',
        o.d30Koraly >= 25 && o.d30Ryby >= 8 && o.d30Hejna === 3 && o.d30Mur,
        `korálů ${o.d30Koraly}, ryb ${o.d30Ryby}, hejn ${o.d30Hejna}, muréna ${o.d30Mur}`,
      ],
      [
        'bouřkový den (45.) zvedne bouři i zákal',
        o.d45Bour > 0.7 && o.d45Kal > 0.15,
        `bouře ${o.d45Bour.toFixed(2)}, zákal ${o.d45Kal.toFixed(2)}`,
      ],
      ['ekosystém se s věkem útesu vyvíjí', o.ekoSeMeni],
      [
        'osa vydá značky korálů, příchodů, bouřek i lovů a vzorky pro grafy',
        ['koral', 'prichod', 'bourka', 'lov'].every((t) => o.udalosti.includes(t)) && o.vzorky >= 10,
        `${o.udalosti.length} značek, ${o.vzorky} vzorků`,
      ],
    ];
  })(),

  // 2. Přehrání prvních 60 dní za minutu: korály rostou a zvířata připlouvají po jednom bez mazání
  (async () => {
    const o = await spustVedle(
      'stav=0&dni=60',
      `{
        let pocetZvirat = () => RYBY.length + HEJNA.reduce((s, h) => s + h.F.length, 0) + (MUR ? 1 : 0);
        osaPrehraj(0);
        const prvniZluty = RYBY[0],
          kor0 = KOR.filter((c) => c.v > 0).length,
          v0 = KOR[0].v;
        let pred = pocetZvirat(),
          maxPrirustek = 0,
          prichodu = 0,
          prekresleni = 0,
          poslVyk = OSA.vykreslenDen;

        const dt = 1 / 60;
        for (let i = 0; i < 60 * 60; i++) {
          T += dt;
          TK += dt;
          krokZivota(dt);
          osaKrok(dt);
          if (OSA.vykreslenDen !== poslVyk) {
            prekresleni++;
            poslVyk = OSA.vykreslenDen;
          }
          const ted = pocetZvirat();
          if (ted > pred) {
            maxPrirustek = Math.max(maxPrirustek, ted - pred);
            prichodu++;
          }
          pred = ted;
        }
        window.VEN = {
          den: OSA.den,
          vykreslen: OSA.vykreslenDen,
          kor0,
          kor60: KOR.filter((c) => c.v > 0).length,
          v0,
          v60: KOR[0].v,
          stejnyZluty: RYBY.includes(prvniZluty),
          maxPrirustek,
          prichodu,
          zvirat60: pred,
          druhy: [...new Set([...RYBY.map((F) => F.n), ...HEJNA.map((h) => h.j), ...(MUR ? ['murena'] : [])])],
          prekresleni,
        };
      }`,
      { semeno: 2 },
    );
    return [
      [
        'prvních 60 dní se při 1× přehraje za minutu',
        Math.abs(o.den - 60) < 0.25 && o.vykreslen >= 58,
        `den ${o.den.toFixed(1)}, vykreslen ${o.vykreslen}`,
      ],
      [
        'korály během přehrávání viditelně rostou',
        o.kor0 === 1 && o.kor60 >= 38 && o.v60 > o.v0 + 0.25,
        `korálů ${o.kor0} → ${o.kor60}, hlavní ${o.v0.toFixed(2)} → ${o.v60.toFixed(2)}`,
      ],
      [
        'zvířata připlouvají po jednom a stávající ryby nemizí',
        o.stejnyZluty && o.maxPrirustek === 1 && o.prichodu >= 20,
        `max najednou ${o.maxPrirustek}, příchodů ${o.prichodu}, celkem ${o.zvirat60}`,
      ],
      [
        'v 60. dni jsou přítomné všechny hlavní druhy včetně dravců a murény',
        ['zluty', 'modry', 'klaun', 'klipka', 'perutyn', 'kanic', 'kranas', 'murena', 'drobna', 'anthias', 'bleskova'].every(
          (d) => o.druhy.includes(d),
        ),
        o.druhy.join(', '),
      ],
      [
        'překreslení dlaždic je dávkované (ne každý snímek)',
        o.prekresleni >= 20 && o.prekresleni <= 90,
        `${o.prekresleni} překreslení za 3600 snímků`,
      ],
    ];
  })(),

  // 3. Ochrana uloženého postupu v #hra + zavření stránky uprostřed prohlížení + bezpečný návrat
  (async () => {
    const ulozeno0 = JSON.stringify({
      dny: 42,
      den: '2026-12-28',
      prvni: false,
      videno: 40,
      host: { den: 20820, n: 2 },
      eko: {
        z: 0.45,
        p: 0.39,
        r: Array(12).fill(0.31),
        k: 0.87,
        s: 0.71,
        a: 0.92,
        h: 0.95,
        kal: 0.02,
        sp: [],
        zp: 0.04,
        pe: 0.8,
        kh: 0,
        hl: 0,
        oc: [],
        sn: [],
        st: [],
        n: { c: 0.93, a: 0.97, h: 1.02, b: 0.96, kan: 0.91, per: 0.95, mur: 0.98, kra: 0.94 },
        jz: [],
      },
      ekoT: 1797999000000,
    });
    const pamet = new Map([['utes', ulozeno0]]);
    const zapisy = [],
      pagehide = [];
    const o = await spustUtes(
      'panel=1',
      `{
        const puvDnu = DNU,
          puvEkoK = EKO.k,
          puvEkoNc = EKO.n.c,
          puvPrvniRyba = RYBY[0],
          puvRybyPocet = RYBY.length,
          udalostiDen = [];
        const stPred = localStorage.getItem('utes');

        // posluchač změny dne (pro grafy a ukazatele)
        OSA.posluchaci.push((s) => udalostiDen.push(s.den));

        // 1) vstup do časové osy, přehrávání, skok na 400. den, pokus o krmení a uložení
        utesNaDen(0, { bezPrekresleni: true });
        osaPrehraj(0);
        for (let i = 0; i < 180; i++) { T += 1/60; krokZivota(1/60); osaKrok(1/60); }
        utesNaDen(400, { bezPrekresleni: true });
        krm(400, 300);
        ekoUloz();
        ulozST();
        // simulace zavření stránky uprostřed prohlížení (pagehide)
        for (const f of window._pagehide) f();

        const zapisuBehemProhlizeni = window._zapisy.length,
          stPoZavreni = localStorage.getItem('utes'),
          prohliziPredNavratem = osaProhlizi();

        // 2) jedno klepnutí vrátí útes zpět do živé přítomnosti
        osaNavrat();
        const poNavratu = {
          prohlizi: osaProhlizi(),
          dnu: DNU,
          stDny: ST.dny,
          ekoK: EKO.k,
          ekoNc: EKO.n.c,
          stejnaRyba: RYBY[0] === puvPrvniRyba,
          rybyPocet: RYBY.length,
        };

        // 3) po návratu už ukládání zase normálně funguje a uloží přítomnost, ne 400. den
        ekoUloz();
        const ulozenoPoNavratu = JSON.parse(localStorage.getItem('utes'));

        window.VEN = {
          nahled: NAHLED,
          stStejny: stPred === stPoZavreni,
          zapisuBehemProhlizeni,
          prohliziPredNavratem,
          poNavratu,
          puvDnu,
          puvEkoK,
          puvEkoNc,
          puvRybyPocet,
          ulozenoPoNavratuDny: ulozenoPoNavratu.dny,
          ulozenoPoNavratuK: ulozenoPoNavratu.eko.k,
          oznameni: udalostiDen.length,
        };
      }`,
      {
        semeno: 3,
        okno: {
          _zapisy: zapisy,
          _pagehide: pagehide,
          addEventListener(t, f) {
            if (t == 'pagehide') pagehide.push(f);
          },
          localStorage: {
            getItem: (k) => (pamet.has(k) ? pamet.get(k) : null),
            setItem: (k, v) => {
              if (k == 'utes') zapisy.push(v);
              pamet.set(k, String(v));
            },
            removeItem: (k) => pamet.delete(k),
          },
        },
      },
    );
    return [
      [
        'prohlížení času v #hra nikdy nezapíše do localStorage (ani při krmení nebo zavření stránky)',
        !o.nahled && o.prohliziPredNavratem && o.zapisuBehemProhlizeni === 0 && o.stStejny,
        `zápisů ${o.zapisuBehemProhlizeni}, stav shodný: ${o.stStejny}`,
      ],
      [
        'návrat do přítomnosti obnoví přesný původní věk, ekosystém i ryby',
        !o.poNavratu.prohlizi &&
          o.poNavratu.dnu === o.puvDnu &&
          o.poNavratu.stDny === 42 &&
          Math.abs(o.poNavratu.ekoK - o.puvEkoK) < 1e-6 &&
          Math.abs(o.poNavratu.ekoNc - o.puvEkoNc) < 1e-6 &&
          o.poNavratu.stejnaRyba &&
          o.poNavratu.rybyPocet === o.puvRybyPocet,
        `dny ${o.poNavratu.dnu} == ${o.puvDnu}, ryby ${o.poNavratu.rybyPocet}`,
      ],
      [
        'po návratu ukládání funguje a uloží přítomnost (ne 400. den)',
        o.ulozenoPoNavratuDny === 42 && Math.abs(o.ulozenoPoNavratuK - o.puvEkoK) < 1e-3,
        `uloženo dny=${o.ulozenoPoNavratuDny}, k=${o.ulozenoPoNavratuK}`,
      ],
      ['změny dne ohlašují stav grafům a ukazatelům', o.oznameni >= 3, `${o.oznameni} oznámení`],
    ];
  })(),

  // 4. Adaptivní krok při pomalých snímcích (Duo)
  (async () => {
    const o = await spustVedle(
      'stav=0&dni=60',
      `{
        let prekresRychle = 0, prekresPomalu = 0;

        // hladký běh (60 FPS, 20 s při 2× = 40 dní)
        osaRychlost(2);
        osaPrehraj(0);
        let p = OSA.vykreslenDen;
        for (let i = 0; i < 20 * 60; i++) {
          T += 1/60;
          osaKrok(1/60);
          if (OSA.vykreslenDen !== p) { prekresRychle++; p = OSA.vykreslenDen; }
        }
        const adaptRychle = OSA.adapt, denRychle = OSA.den;

        // pomalé zařízení (~22 FPS, 20 s při 2× = 40 dní)
        OSA.snimekMs = 16.7;
        OSA.adapt = 1;
        osaPrehraj(0);
        p = OSA.vykreslenDen;
        for (let i = 0; i < 20 * 22; i++) {
          T += 1/22;
          osaKrok(1/22);
          if (OSA.vykreslenDen !== p) { prekresPomalu++; p = OSA.vykreslenDen; }
        }
        const adaptPomalu = OSA.adapt, denPomalu = OSA.den;

        window.VEN = { adaptRychle, adaptPomalu, prekresRychle, prekresPomalu, denRychle, denPomalu };
      }`,
      { semeno: 4 },
    );
    return [
      [
        'při pomalém vykreslování zvětší krok a méně překresluje místo cukání',
        o.adaptPomalu > o.adaptRychle * 1.5 && o.prekresPomalu < o.prekresRychle && Math.abs(o.denPomalu - 40) < 0.5,
        `adapt ${o.adaptRychle.toFixed(2)} → ${o.adaptPomalu.toFixed(2)}, překreslení ${o.prekresRychle} → ${o.prekresPomalu}`,
      ],
    ];
  })(),
  // 5. Tlačítko návratu do přítomnosti je po změně dne povolené (tažení, klávesnice, přehrávání)
  (async () => {
    const o = await spustVedle(
      'stav=0&dni=60',
      `{
        const el = () => ({ dataset: {}, style: { setProperty() {} }, textContent: '', innerHTML: '', value: '0', disabled: false, setAttribute(k, v) { this[k] = v; } });
        OSA.ui = {
          pruh: { addEventListener() {} },
          hraj: el(), rych: el(), den: el(), jev: el(), ted: el(),
          vypln: { style: { setProperty() {} } }, pos: el(), znacky: el(), udalosti: [],
        };
        osaObnovUi(true);
        const pred = { disabled: OSA.ui.ted.disabled, zpet: OSA.ui.ted.dataset.zpet, txt: OSA.ui.ted.textContent };
        // tažení posuvníkem i klávesnice mění den stejnou funkcí utesNaDen()
        utesNaDen(30, { bezPrekresleni: true });
        const poTazeni = { disabled: OSA.ui.ted.disabled, zpet: OSA.ui.ted.dataset.zpet, txt: OSA.ui.ted.textContent, aria: OSA.ui.ted['aria-label'] };
        // změna dne klávesnicí (PageDown/Home/End) jde přes stejnou cestu
        utesNaDen(45, { bezPrekresleni: true });
        const poKlavesnici = { disabled: OSA.ui.ted.disabled, zpet: OSA.ui.ted.dataset.zpet };
        osaNavrat();
        const poNavratu = { disabled: OSA.ui.ted.disabled, zpet: OSA.ui.ted.dataset.zpet, txt: OSA.ui.ted.textContent };
        window.VEN = { pred, poTazeni, poKlavesnici, poNavratu, ocekavaneZpet: osaText('zpet'), ocekavaneZivy: osaText('zivy') };
      }`,
      { semeno: 5 },
    );
    return [
      [
        'po tažení nebo změně dne klávesnicí je tlačítko Teď povolené a po návratu zase vypnuté',
        o.pred.disabled === true &&
          o.poTazeni.disabled === false &&
          o.poTazeni.zpet === '1' &&
          o.poTazeni.txt === o.ocekavaneZpet &&
          o.poKlavesnici.disabled === false &&
          o.poNavratu.disabled === true &&
          o.poNavratu.zpet === '0' &&
          o.poNavratu.txt === o.ocekavaneZivy,
        JSON.stringify(o),
      ],
    ];
  })(),

  // 6. Zásahy se kreslí přímo na časovou osu se začátkem a délkou, mají čitelný popis a reakci na klepnutí
  (async () => {
    const o = await spustVedle(
      'stav=0&dni=60',
      `{
        const el = () => ({ dataset: {}, style: { setProperty() {} }, textContent: '', innerHTML: '', value: '0', disabled: false, setAttribute(k, v) { this[k] = v; } });
        OSA.ui = {
          pruh: { addEventListener() {} },
          hraj: el(), rych: el(), den: el(), jev: el(), ted: el(),
          vypln: { style: { setProperty() {} } }, pos: el(), znacky: el(), udalosti: [],
        };
        EKO_HIST.t = 100;
        zasahSpust('otepleni', 0.75);
        const ud = osaUdalosti().filter((u) => u.typ == 'zasah');
        osaVykresliZnacky();
        const html = OSA.ui.znacky.innerHTML;
        const klik = ud[0] ? osaZasahDen(ud[0].den) : null;
        window.VEN = {
          ud,
          html,
          poKlikuDen: OSA.den,
          poKlikuProhlizi: OSA.prohlizi,
          klikDen: klik ? klik.den : null,
        };
      }`,
      { semeno: 6 },
    );
    const u = o.ud[0];
    return [
      [
        'zásah je značkou časové osy se začátkem, délkou a čitelným popisem',
        o.ud.length === 1 &&
          u.den === 100 &&
          Math.abs(u.konec - 118) < 0.01 &&
          Math.abs(u.delka - 18) < 0.01 &&
          u.sila === 75 &&
          u.popis.includes('Oteplení vody') &&
          u.popis.includes('100. den') &&
          u.popis.includes('18 dní'),
        JSON.stringify(o.ud),
      ],
      [
        'značka zásahu je tlačítko s délkou, popisem a klepnutí skočí na jeho den',
        o.html.includes('<button') &&
          o.html.includes('class="osa-zasah"') &&
          o.html.includes('data-zasah="otepleni"') &&
          o.html.includes('left:12.50%') &&
          o.html.includes('width:2.25%') &&
          o.html.includes('aria-label="Oteplení vody') &&
          o.html.includes('title="Oteplení vody'),
        o.html.slice(0, 180),
      ],
      ['klepnutí na značku zásahu nastaví jeho den a oznámí prohlížení', o.poKlikuDen === 100 && o.poKlikuProhlizi === true, `den ${o.poKlikuDen}`],
    ];
  })(),

];

for (const cast of await Promise.all(testy)) for (const r of cast) over(...r);
process.exit(chyb ? 1 : 0);
