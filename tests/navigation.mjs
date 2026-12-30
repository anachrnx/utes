// Ovládání kamery je všude stejné: otáčení jde za prstem z každé dálky stejně rychle a s dojezdem jako posun nahoru a dolů,
// jeden tah projede hladinou bez zastávky a přiblížení na nic nečeká. node tests/navigation.mjs
// Celý útes běží v Node bez kreslení, dotyky a kolečko jdou skutečnými posluchači událostí a čas po snímcích, takže čísla vyjdou pokaždé stejně.
// Že kamera nepředběhne vykreslený obraz a že je co vidět, hlídají v prohlížeči tests/free-camera.mjs a tests/camera-angles.mjs.
// LIVE_REEF_HTML=<starší utes-web.html> pustí totéž na jiném sestavení.
import { spustVedle } from './live-reef.mjs';
const OBSLUHA = `
  HODINY.zapnute = true;
  const V = [],
    over = (jm, ok, co = '') => V.push([jm, !!ok, co]),
    snimky = (n = 1, kazdy) => {
      for (let i = 0; i < n; i++) {
        HODINY.krok(1000 / 60);
        krok(1 / 60);
        kazdy && kazdy(i);
      }
    },
    // odkud se kamera doopravdy dívá, z výsledné matice pohledu
    uhel = () => {
      const m = IVP,
        bod = (z) => [8, 10].map((i) => (m[i] * z + m[i + 4]) / (m[11] * z + m[15])),
        a = bod(-1),
        b = bod(0.9);
      return (Math.atan2(a[0] - b[0], a[1] - b[1]) * 180) / Math.PI;
    },
    dalka = () => VOLNA_VZ || 79,
    vyska = () => OKO[1],
    prst = (typ, x, y, id = 1) => POSLI('pointer' + typ, { clientX: x, clientY: y, pointerId: id, isPrimary: id == 1 }),
    // tah středem displeje; drz = kolik snímků prst na konci stojí (déle než 70 ms = bez dojezdu)
    tah = (dx, dy, { n = 20, drz = 0, po = 0, kazdy } = {}) => {
      const x = PL.w / 2 - dx / 2,
        y = PL.h / 2 - dy / 2;
      prst('down', x, y);
      snimky(1, kazdy);
      for (let i = 1; i <= n; i++) {
        prst('move', x + (dx * i) / n, y + (dy * i) / n);
        snimky(1, kazdy);
      }
      snimky(drz, kazdy);
      prst('up', x + dx, y + dy);
      snimky(po, kazdy);
    },
    // sevření nebo roztažení dvou prstů uprostřed displeje, rozteče v bodech
    stisk = (od, doo, { n = 12, po = 0, kazdy } = {}) => {
      const x = PL.w / 2,
        y = PL.h / 2;
      prst('down', x, y - od / 2, 1);
      prst('down', x, y + od / 2, 2);
      snimky(1, kazdy);
      for (let i = 1; i <= n; i++) {
        const r = od + ((doo - od) * i) / n;
        prst('move', x, y - r / 2, 1);
        prst('move', x, y + r / 2, 2);
        snimky(1, kazdy);
      }
      prst('up', x, y - doo / 2, 1);
      prst('up', x, y + doo / 2, 2);
      snimky(po, kazdy);
    },
    // rychlost otáčení ve stupních na šířku displeje a jak rovnoměrně kamera za prstem jede
    otacej = (smer) => {
      const U = [];
      tah(smer * PL.w * 0.4, 0, { n: 40, drz: 40, kazdy: () => U.push(uhel()) });
      // prvních pár bodů se ještě neví, kam tah míří; počítá se až jeho rovnoměrná část
      const kroky = U.slice(21, 41).map((u, i) => (u - U[20 + i]) * -smer),
        rychlost = kroky.reduce((a, b) => a + b) / (0.01 * 20),
        cekani = Math.min(...kroky) / (Math.max(...kroky) || 1);
      const konec = uhel();
      snimky(60);
      return { rychlost, cekani, poPusteni: Math.abs(uhel() - konec), konec };
    },
    zblizka = () => stisk(110, 330, { po: 60 }),
    celek = () => { for (let i = 0; i < 2; i++) stisk(PL.h * 0.8, 60, { po: 60 }); };
  snimky(30);
`;
const scena = (okno, jm, kod, adresa = '') =>
  spustVedle('stav=0&dni=60&bez=ryba0' + adresa, `{${OBSLUHA}${kod}\n;window.VEN=V}`, { ovladani: okno }).then((v) => v.map(([a, ...z]) => [`${okno.join('×')}, ${jm}: ${a}`, ...z]));
const DUO = [382, 580],
  ROZEVRENE = [951, 537],
  testy = [];
for (const okno of [DUO, ROZEVRENE]) {
  testy.push(
    scena(okno, 'otáčení', `
      const M = [];
      const zmer = (kde) => {
        const d0 = dalka(), y0 = vyska();
        for (const s of [1, -1]) {
          const o = otacej(s);
          M.push([kde, o]);
          over(kde + ' jede ' + (s > 0 ? 'doprava' : 'doleva') + ' rovnoměrně a po puštění zůstane', o.cekani > 0.75 && o.poPusteni < 0.2,
            'nejpomalejší snímek ' + (o.cekani * 100).toFixed(0) + ' % nejrychlejšího, po puštění ujede ' + o.poPusteni.toFixed(1) + '°');
        }
        over(kde + ' se otáčením nemění dálka ani výška', Math.abs(dalka() - d0) < 1 && Math.abs(vyska() - y0) < 1, d0.toFixed(0) + ' → ' + dalka().toFixed(0) + ' cm');
      };
      zmer('hned po načtení');
      stisk(150, 200, { po: 60 }); zmer('z 50 cm');
      celek(); zmer('celý útes');
      const r = M.map(([, o]) => o.rychlost);
      over('rychlost je ze všech dálek stejná', Math.max(...r) / Math.min(...r) < 1.05 && Math.min(...r) > 90, M.map(([k, o]) => k + ' ' + o.rychlost.toFixed(0)).join(', ') + ' °/šířku');
    `),
    scena(okno, 'nad hladinu', `
      for (const [kde, priprav] of [['výchozí dálka', () => {}], ['celý útes', celek], ['zblízka', zblizka]]) {
        priprav();
        const y0 = vyska(), Y = [];
        tah(0, PL.h * 0.95, { n: 50, drz: 30, kazdy: () => Y.push(vyska()) });
        // zblízka je cesta k hladině na jeden tah dlouhá, tam stačí, že se nikde nezastaví
        for (let i = 0; i < 12 && vyska() < 80; i++) tah(0, PL.h * 0.8, { n: 30, drz: 10 });
        const jizda = Y.slice(8, 50), konec = jizda.findIndex((y) => y > 80), K = konec < 0 ? jizda : jizda.slice(0, konec),
          nejmensi = Math.min(...K.slice(1).map((y, i) => y - K[i]));
        over(kde + ', tah se cestou nahoru nezastaví', nejmensi > 0.1, y0.toFixed(0) + ' → ' + Y.at(-1).toFixed(0) + ' cm, nejmenší krok ' + nejmensi.toFixed(2) + ' cm');
        if (kde != 'zblízka') over(kde + ', stačí jeden tah', Y.at(-1) > 78, Y.at(-1).toFixed(0) + ' cm, hladina 74');
        over(kde + ', kamera dojede nad hladinu', vyska() > 78, vyska().toFixed(0) + ' cm');
        for (let i = 0; i < 3; i++) tah(0, -PL.h * 0.8, { drz: 10 });
        over(kde + ', a zase zpátky pod ni', vyska() < 70, vyska().toFixed(0) + ' cm');
      }
    `, '&kam=0,30'),
  );
}
testy.push(
  scena(DUO, 'kolečko a švih', `
    const Y = [];
    snimky(90, () => { POSLI('wheel', { deltaY: -40, clientX: 200, clientY: 300 }); Y.push(vyska()); });
    snimky(60);
    // na začátku se ještě chystají obrazy pro rozjezd, měří se od 25 cm výš: kraj původní kamery je na 41 cm, hladina na 74
    const K = Y.filter((y) => y > 25 && y < 80), nej = Math.min(...K.slice(1).map((y, i) => y - K[i]));
    over('jedno nepřerušené kolečko vyjede nad hladinu bez zastávky', vyska() > 78 && nej > 0.1, vyska().toFixed(0) + ' cm, nejmenší krok ' + nej.toFixed(2));
    for (let i = 0; i < 3; i++) tah(0, -PL.h * 0.5, { drz: 10 });
    const u0 = uhel();
    snimky(30, () => POSLI('wheel', { deltaX: 4, clientX: 200, clientY: 300 }));
    snimky(60);
    over('dva prsty do strany na touchpadu otáčejí stejně jako tah', Math.abs((uhel() - u0) / (120 / PL.w) - 103) < 6, ((uhel() - u0) / (120 / PL.w)).toFixed(0) + ' °/šířku');
  `),
  scena(DUO, 'švih k hladině', `
    tah(0, PL.h * 0.45, { n: 9, po: 180 });
    over('dojezd projede hladinou i přes hranici původní kamery', vyska() > 60, vyska().toFixed(0) + ' cm');
  `),
  scena(DUO, 'dojezd', `
    // stejně dlouhý a rychlý švih do strany a dolů musí ujet stejný kus displeje
    const y0 = vyska(), n = 10, px = 60;
    tah(0, -px, { n, po: 200 });
    const dolu = (y0 - vyska()) / (2 * TGY * 74) * PL.h;
    const u0 = uhel();
    tah(-px, 0, { n, po: 200 });
    const stranou = ((uhel() - u0) / 103.13) * PL.w;
    over('po švihu dojede otáčení stejně daleko jako posun', stranou > px * 1.2 && Math.abs(stranou / dolu - 1) < 0.25, 'do strany ' + stranou.toFixed(0) + ' bodů, dolů ' + dolu.toFixed(0) + ', prst ' + px);
  `),
  ...[DUO, ROZEVRENE].map((okno) =>
    scena(okno, 'přiblížení', `
      const dojezd = (cil, ven) => { let n = 0; while (n < 900 && (ven ? dalka() < cil : dalka() > cil)) { snimky(1); n++; } return n; };
      const max = Math.max(79, Math.round(116 / TGY));
      let D = [];
      stisk(PL.h * 0.7, PL.h * 0.7 / 4, { kazdy: () => D.push(dalka()) });
      const ven = dojezd(max * 0.95, true);
      over('oddálení na celý útes dojede do čtvrt vteřiny po puštění', ven <= 15, ven + ' snímků');
      snimky(60);
      stisk(120, 360);
      const dovnitr = dojezd(max / 4.5, false);
      over('jedno roztažení prstů stačí z celého útesu k jeho kusu', dovnitr <= 15, dovnitr + ' snímků, ' + dalka().toFixed(0) + ' cm');
      snimky(60);
      stisk(110, 330, { po: 60 });
      stisk(PL.h * 0.9, 50);
      stisk(PL.h * 0.9, 50);
      const zpet = dojezd(max * 0.95, true);
      over('z detailu zpátky na celý útes', zpet <= 15, zpet + ' snímků');
    `),
  ),
  scena(DUO, 'změna světla', `
    // noc přichází pomalu: nové světlo se prolíná devět vteřin a kamera na ně nesmí čekat
    stisk(200, 205, { po: 60 });
    zadej(Ld, 9);
    snimky(40);
    stisk(PL.h * 0.7, PL.h * 0.7 / 4);
    let n = 0;
    while (n < 900 && dalka() < 225) { snimky(1); n++; }
    over('oddálení uprostřed prolínání světla nečeká', n <= 15, n + ' snímků');
  `),
  scena(DUO, 'jeden prst zůstal na skle', `
    stisk(200, 260, { po: 60 });
    const x = PL.w / 2, y = PL.h / 2, u0 = uhel(), y0 = vyska();
    prst('down', x - 60, y, 1); prst('down', x + 60, y, 2); snimky(1);
    for (let i = 1; i <= 10; i++) { prst('move', x - 60 - i * 4, y, 1); prst('move', x + 60 + i * 4, y, 2); snimky(1); }
    prst('up', x + 100, y, 2);
    for (let i = 1; i <= 5; i++) { prst('move', x - 100 - i * 2, y, 1); snimky(1); }
    prst('up', x - 110, y, 1);
    snimky(60);
    over('konec přiblížení útesem neškubne', Math.abs(uhel() - u0) < 0.3, 'otočení o ' + (uhel() - u0).toFixed(1) + '°');
  `),
  scena(DUO, 'ryba před kamerou', `
    stisk(200, 205, { po: 90 });
    const d0 = dalka(), U = [], F = RYBY.find((f) => !f.mimo);
    const drz = () => { F.p = [OKO[0], OKO[1], OKO[2] - 1]; };
    drz();
    const x0 = PL.w * 0.7;
    prst('down', x0, 300);
    for (let i = 1; i <= 30; i++) { drz(); prst('move', x0 - i * 4, 300); snimky(1); U.push(uhel()); }
    snimky(6); prst('up', x0 - 120, 300);
    const K = U.slice(12).map((u, i) => u - U[11 + i]);
    over('otáčení se o ni nezadrhne', Math.min(...K) > 0.75 * Math.max(...K), 'krok ' + Math.min(...K).toFixed(2) + ' až ' + Math.max(...K).toFixed(2) + '°');
    F.p = [0, -300, 0]; F.mimo = 1;
    snimky(150);
    over('a dálka zůstane, jakou si hráč nastavil', Math.abs(dalka() - d0) < 1, d0.toFixed(1) + ' → ' + dalka().toFixed(1) + ' cm');
  `),
);
let chyb = 0;
for (const t of testy)
  for (const [jm, ok, co] of await t) {
    console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
    if (!ok) chyb++;
  }
process.exit(chyb ? 1 : 0);
