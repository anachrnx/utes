// Ověří četnost a spouštění vzácných událostí přes 365 simulovaných dní bez kreslení: node tests/rare-events.mjs
// První část spouští skutečný src/sky.js, src/ecosystem.js a src/rare-events.js přímo v Node (5 let × 365 dní).
// Druhá část spustí sestavený utes-web.html v Node bez prohlížeče (tests/live-reef.mjs): ukázkový návštěvník (10 min),
// přímé adresy, zákaz během úvodu, zápis do deníku i Atlasu a překlad shaderu velryby do WGSL pro WebGPU.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spustUtes, spustVedle } from './live-reef.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};

// ---- 1. Přímý běh plánovače v Node bez kreslení
const skySrc = read('src/sky.js');
const ecoSrc = read('src/ecosystem.js');
const glslCommonSrc = read('src/glsl-common.js');
const postSrc = read('src/postprocess.js');
const wgslSrc = read('src/glsl-to-wgsl.js');
const rareSrc = read('src/rare-events.js');
const randomSrc = read('src/random.js');

const FILM_SRC = postSrc.match(/const FILM = `[\s\S]*?`;/)[0];

const otevriPlanovac = () => {
  const ST = { dny: 60 };
  const lerp = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], t)) : a + (b - a) * t);
  const norm = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mez = (a, b, x) => Math.max(a, Math.min(b, x));
  const H = new Map();
  const STAVY = [
    { jm: 'poledne', noc: 0, S: [0, 1, 0], uSl: [1, 1, 1], uNah: [1, 1, 1], uHor: [1, 1, 1], uDol: [1, 1, 1], uZar: [1, 1, 1], uSig: [1, 1, 1], uKau: 1, uZK: 1, uExp: 1, uSat: 1, uWB: [1, 1, 1] },
    { jm: 'zatazeno', noc: 0, S: [0, 1, 0], uSl: [1, 1, 1], uNah: [1, 1, 1], uHor: [1, 1, 1], uDol: [1, 1, 1], uZar: [1, 1, 1], uSig: [1, 1, 1], uKau: 1, uZK: 1, uExp: 1, uSat: 1, uWB: [1, 1, 1] },
    { jm: 'zapad', noc: 0, S: [0, 1, 0], uSl: [1, 1, 1], uNah: [1, 1, 1], uHor: [1, 1, 1], uDol: [1, 1, 1], uZar: [1, 1, 1], uSig: [1, 1, 1], uKau: 1, uZK: 1, uExp: 1, uSat: 1, uWB: [1, 1, 1] },
    { jm: 'mesic', noc: 1, S: [0, 1, 0], uSl: [1, 1, 1], uNah: [1, 1, 1], uHor: [1, 1, 1], uDol: [1, 1, 1], uZar: [1, 1, 1], uSig: [1, 1, 1], uKau: 1, uZK: 1, uExp: 1, uSat: 1, uWB: [1, 1, 1] },
    { jm: 'nov', noc: 1, S: [0, 1, 0], uSl: [1, 1, 1], uNah: [1, 1, 1], uHor: [1, 1, 1], uDol: [1, 1, 1], uZar: [1, 1, 1], uSig: [1, 1, 1], uKau: 1, uZK: 1, uExp: 1, uSat: 1, uWB: [1, 1, 1] },
  ];
  // Vytáhneme jen definici FILM a HL pro případné ověření shaderu velryby
  const filmMatch = postSrc.match(/const FILM = `[\s\S]*?`;/);
  const FILM = filmMatch ? new Function(`${filmMatch[0]}; return FILM;`)() : '';
  const fn = new Function(
    'ST',
    'lerp',
    'norm',
    'cross',
    'mez',
    'H',
    'STAVY',
    'FILM',
    'window',
    `let DNU=60,BOUR=0,NEPO=null,HOST=null,UVOD=false,UKAZ=null,TRENI=0,T=0,OKO=[0,0,79],L={noc:0},Lz=L,Ld=L,Lt=1,DUR=1,pohyb=false,KORUB=0,rustDen=-1,KUL=[];const KORUB_MAX=40,rust=()=>{},KOUL=()=>[];
    const LAB_ADRESA=false,NAHLED=false,KOR=[],RYBY=[],HEJNA=[],ROJE=[],UTES_NAST={},ulozST=()=>{},zadej=()=>{},denUtesu=()=>DNU,
      cis=()=>0,rn=()=>0.5,denTed=()=>'2026-6-1',denCislo=()=>20600,addEventListener=()=>{},
      document={addEventListener(){},getElementById(){return null}},cv={width:960,height:600},gl=null;
    ${glslCommonSrc.replace(/const VS =[\s\S]*/, '')}
    ${randomSrc}
    ${skySrc}
    ${ecoSrc}
    ${rareSrc}
    return { EKO0, ekoKrok, mesic, slunce, ss, dnyPoUplnku, vzacRok, vzacKandidati, vzacVyber, vzacProDemo,
      VZAC_KLICE, VZAC_ODSTUP, VZAC_PAUZA, VZAC_TEXTY  };`,
  );
  return fn(ST, lerp, norm, cross, mez, H, STAVY, FILM, globalThis);
};

const M = otevriPlanovac();

// Pomocný deterministický generátor pro simulaci roku
const lcg = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

function simulujRok(semeno, { stavEko = null, bourkaP = 0.12, kalPevny = null, uvod = false, hostDny = new Set() } = {}) {
  const rnd = lcg(semeno * 9973 + 17),
    e = stavEko ? stavEko() : M.EKO0(),
    pamet = { posl: {}, poslVse: -1e9 },
    pocty = { treni: 0, svit: 0, velryba: 0 },
    zaznamy = [];
  let soubeh = 0,
    spatnePodminky = 0,
    pauzaPorusena = 0,
    poslDen = -1e9;
  const rok0 = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));

  for (let d = 0; d < 365; d++) {
    const tDen = new Date(+rok0 + d * 864e5),
      tNoc = new Date(Date.UTC(tDen.getUTCFullYear(), tDen.getUTCMonth(), tDen.getUTCDate(), 23, 30, 0));
    const bour = rnd() < bourkaP ? 0.55 + rnd() * 0.4 : rnd() * 0.18;
    const mraky = bour > 0.4 ? 0.85 : rnd() * 0.45;
    if (!stavEko) {
      e.pe = 1;
      e.s = Math.max(e.s, 0.7);
      M.ekoKrok(e, { sv: 0.9 - 0.5 * mraky, bour, klaun: true, rok: M.vzacRok(tDen), den: 60 + d }, 1);
    }
    const kal = kalPevny ?? e.kal;
    const jeHost = hostDny.has(d);
    let zaDen = 0;

    // Vyhodnotíme jak denní, tak noční návštěvu v daném dni (jako hráč, který se podívá během dne i večer)
    for (const [cas, jeNoc] of [
      [tDen, false],
      [tNoc, true],
    ]) {
      const denC = Math.round(Date.UTC(cas.getUTCFullYear(), cas.getUTCMonth(), cas.getUTCDate()) / 864e5);
      const mes = M.mesic(cas);
      const stav = {
        t: cas,
        denCislo: denC,
        dnu: 60 + d,
        noc: jeNoc ? 1 : 0,
        mraky,
        bour,
        k: e.k,
        p: e.p,
        kal,
        kh: e.kh,
        zp: e.zp,
        rok: M.vzacRok(cas),
        mesic: mes,
        uvod,
        host: jeHost,
        nepo: false,
        aktivni: zaDen > 0,
      };
      const k = M.vzacVyber(stav, pamet, rnd);
      if (k) {
        if (zaDen > 0 || jeHost || uvod) soubeh++;
        if (denC - poslDen < M.VZAC_PAUZA) pauzaPorusena++;
        // Ověříme ekologickou platnost každého zásahu
        if (k == 'treni') {
          const poU = M.dnyPoUplnku(cas);
          if (!jeNoc || poU < 1 || poU > 4 || stav.k < 0.55 || bour >= 0.38 || cas.getMonth() < 4 || cas.getMonth() > 6)
            spatnePodminky++;
        } else if (k == 'svit') {
          if (!jeNoc || mes.faze >= 0.36 || stav.p < 0.35 || bour >= 0.42) spatnePodminky++;
        } else if (k == 'velryba') {
          if (stav.rok >= 0.38 || kal >= 0.42 || bour >= 0.48) spatnePodminky++;
        }
        zaDen++;
        pocty[k]++;
        pamet.posl[k] = denC;
        pamet.poslVse = denC;
        poslDen = denC;
        zaznamy.push({ den: d, k, datum: cas.toISOString().slice(0, 10), faze: +mes.faze.toFixed(2) });
      }
    }
  }
  return { pocty, zaznamy, soubeh, spatnePodminky, pauzaPorusena };
}

// 5 simulovaných let (1825 dní) na zdravém útesu
const roky = [1, 2, 3, 4, 5].map((s) => simulujRok(s));
const prum = (k) => roky.reduce((a, r) => a + r.pocty[k], 0) / roky.length;
const rozp = (k) => `${Math.min(...roky.map((r) => r.pocty[k]))}–${Math.max(...roky.map((r) => r.pocty[k]))}`;

over(
  'tření korálů jednou ročně po úplňku (365 dní × 5)',
  roky.every((r) => r.pocty.treni === 1),
  `ročně ${rozp('treni')} (${roky[0].zaznamy.filter((z) => z.k == 'treni').map((z) => z.datum).join(', ')})`,
);
over(
  'svítící noc vzácně přes rok (365 dní × 5)',
  prum('svit') >= 2 && prum('svit') <= 10 && roky.every((r) => r.pocty.svit >= 1 && r.pocty.svit <= 12),
  `průměr ${prum('svit').toFixed(1)}/rok (rozsah ${rozp('svit')})`,
);
over(
  'zpěv velryby vzácně v období tahu (365 dní × 5)',
  prum('velryba') >= 2 && prum('velryba') <= 10 && roky.every((r) => r.pocty.velryba >= 1 && r.pocty.velryba <= 12),
  `průměr ${prum('velryba').toFixed(1)}/rok (rozsah ${rozp('velryba')})`,
);
over(
  'nikdy dvě velké události najednou a dodržený odstup',
  roky.every((r) => r.soubeh === 0 && r.pauzaPorusena === 0),
  `souběhy ${roky.reduce((a, r) => a + r.soubeh, 0)}, pauza ${roky.reduce((a, r) => a + r.pauzaPorusena, 0)}`,
);
over(
  'každé spuštění odpovídá stavu útesu, měsíci, sezóně a počasí',
  roky.every((r) => r.spatnePodminky === 0),
  `porušení ${roky.reduce((a, r) => a + r.spatnePodminky, 0)}`,
);

// Příčinné zkoušky: nemocné korály, chudý plankton, kalná bouřlivá voda, úvod a host
const nemocny = simulujRok(1, { stavEko: () => ({ ...M.EKO0(), k: 0.25, p: 0.15, kal: 0.1, kh: 0, zp: 0.6 }) });
over(
  'oslabené korály se netřou a chudá voda nesvítí',
  nemocny.pocty.treni === 0 && nemocny.pocty.svit === 0,
  JSON.stringify(nemocny.pocty),
);
const kalny = simulujRok(1, { bourkaP: 0.95, kalPevny: 0.85 });
over(
  'v kalné bouřlivé vodě vzácné události nenastávají',
  kalny.pocty.treni === 0 && kalny.pocty.svit === 0 && kalny.pocty.velryba === 0,
  JSON.stringify(kalny.pocty),
);
const vUvodu = simulujRok(1, { uvod: true });
over(
  'během úvodu se nespustí žádná vzácná událost',
  vUvodu.pocty.treni === 0 && vUvodu.pocty.svit === 0 && vUvodu.pocty.velryba === 0,
  JSON.stringify(vUvodu.pocty),
);
const sHosty = simulujRok(1, { hostDny: new Set(Array.from({ length: 365 }, (_, i) => i)) });
over(
  'když je na útesu manta nebo kareta, druhá velká událost nenastane',
  sHosty.pocty.treni === 0 && sHosty.pocty.svit === 0 && sHosty.pocty.velryba === 0,
  JSON.stringify(sHosty.pocty),
);

// Překlad shaderu tření korálů do WGSL (WebGPU) bez prohlížeče
{
  const glslNaWgsl = new Function(`${wgslSrc}; return glslNaWgsl;`)();
  // shadery vytáhneme ze zdroje: jen volání prog(...) s pravými společnými kusy
  const shaderTreni = () => {
    const src = read('src/coral-spawning.js'),
      volani = src.slice(src.indexOf('const pTreni = prog('), src.indexOf("let treniMa"));
    return new Function(`${glslCommonSrc};${FILM_SRC};let v;const prog=(a,b)=>(v=[a,b]);${volani};return v;`)();
  };
  let okWgsl = true,
    err = '';
  try {
    const r = glslNaWgsl(...shaderTreni());
    if (!r.vs || !r.fs) throw Error('prázdný WGSL');
  } catch (e) {
    okWgsl = false;
    err = e.message;
  }
  over('shader tření korálů se čistě přeloží do WGSL pro WebGPU', okWgsl, err);
}

// Texty cs/en pohromadě
over(
  'viditelné texty mají cs i en pro všechny 3 události',
  ['cs', 'en'].every((j) => M.VZAC_TEXTY[j] && M.VZAC_KLICE.every((k) => M.VZAC_TEXTY[j].udalosti[k]?.nazev)),
  Object.keys(M.VZAC_TEXTY).join(', '),
);

// ---- 2. Celý sestavený útes bez kreslení (tests/live-reef.mjs)
const krok10 = `const dt=1/60,krok=(s)=>{for(let i=0;i<s*60;i++){T+=dt;TK+=dt;krokZivota(dt);if(i%1200===0)vzacNaplanuj()}};`;

const [demoDen, demoNoc, demoUvod, urlTreni, urlSvit, urlVelryba] = await Promise.all([
  // Ukázkový návštěvník ve dne po dobu 10 minut (600 s)
  spustVedle(
    'cas=2026-12-26T11:30:00&mraky=0&dni=60&panel=1',
    `{UVOD=false;let videl=[];vzacNaplanuj();${krok10}
     for(let m=0;m<10;m++){krok(60);if(VZAC&&!videl.includes(VZAC.k))videl.push(VZAC.k)}
     window.VEN={videl,denik:VZAC_DENIK.map(z=>z.k)}}`,
    { semeno: 1 },
  ),
  // Ukázkový návštěvník v noci po dobu 10 minut (600 s)
  spustVedle(
    'cas=2027-01-07T23:30:00&mraky=0&dni=60&panel=1',
    `{UVOD=false;let videl=[];vzacNaplanuj();${krok10}
     for(let m=0;m<10;m++){krok(60);if(VZAC&&!videl.includes(VZAC.k))videl.push(VZAC.k)}
     window.VEN={videl,denik:VZAC_DENIK.map(z=>z.k)}}`,
    { semeno: 2 },
  ),
  // Během úvodu se nic nespustí ani za 10 minut
  spustVedle(
    'cas=2026-12-26T11:30:00&mraky=0&dni=60&uvod=1',
    `{vzacNaplanuj();${krok10}
     let byla=false;for(let m=0;m<10;m++){krok(60);if(VZAC)byla=true}
     window.VEN={byla,denik:VZAC_DENIK.length}}`,
    { semeno: 3 },
  ),
  // Přímá adresa #treni
  spustVedle(
    'cas=2026-06-01T23:30:00&mraky=0&dni=60&panel=1&vzac=treni',
    `{vzacNaplanuj();for(let i=0;i<180;i++){T+=1/60;krokZivota(1/60)}
     nb=0;vzacBody();
     window.VEN={k:VZAC&&VZAC.k,treni:TRENI,bodu:(treniZaloz(),treniMa),log:VZAC_DENIK.length,videno:!!VZAC_VIDENO.treni,
       atlas:ATLAS_VSE.some(a=>a.k=='v_treni')}}`,
    { semeno: 4 },
  ),
  // Přímá adresa #svit
  spustVedle(
    'cas=2027-01-07T23:30:00&mraky=0&dni=60&panel=1&vzac=svit',
    `{vzacNaplanuj();for(let i=0;i<300;i++){T+=1/60;krokZivota(1/60)}
     nb=0;vzacBody();
     window.VEN={k:VZAC&&VZAC.k,sila:vzacSila('svit'),bodu:nb,log:VZAC_DENIK.length,videno:!!VZAC_VIDENO.svit,
       atlas:ATLAS_VSE.some(a=>a.k=='v_svit')}}`,
    { semeno: 5 },
  ),
  // Přímá adresa #velryba
  spustVedle(
    'cas=2026-12-26T11:30:00&mraky=0&dni=60&panel=1&vzac=velryba',
    `{vzacNaplanuj();for(let i=0;i<180;i++){T+=1/60;krokZivota(1/60)}
     window.VEN={k:VZAC&&VZAC.k,sila:vzacSila('velryba'),log:VZAC_DENIK.length,videno:!!VZAC_VIDENO.velryba,
       atlas:ATLAS_VSE.some(a=>a.k=='v_velryba')}}`,
    { semeno: 6 },
  ),
]);
// Starý uložený stav bez ST.vzac se bezpečně načte (na hlavním vlákně kvůli funkci v localStorage)
const starySave = await spustUtes(
  'panel=1',
  `{window.VEN={dny:ST.dny,k:EKO.k,ok:typeof vzacNaplanuj=='function'}}`,
  {
    semeno: 7,
    okno: {
      localStorage: {
        getItem: (k) => (k == 'utes' ? JSON.stringify({ dny: 42, den: '2026-12-20', prvni: false }) : null),
        setItem() {},
        removeItem() {},
      },
    },
  },
);

over(
  'ukázkový návštěvník (den, 10 min) uvidí aspoň jednu vzácnou událost',
  demoDen.denik.length >= 1,
  demoDen.denik.join(', ') || 'žádná',
);
over(
  'ukázkový návštěvník (noc, 10 min) uvidí aspoň jednu vzácnou událost',
  demoNoc.denik.length >= 1,
  demoNoc.denik.join(', ') || 'žádná',
);
over('v živém útesu se při úvodu nic nespustí', !demoUvod.byla && demoUvod.denik === 0);
over(
  'adresa #treni spustí tření, vykreslí vajíčka, zapíše do logu i Atlasu',
  urlTreni.k == 'treni' && urlTreni.treni > 0.5 && urlTreni.bodu > 50 && urlTreni.log >= 1 && urlTreni.videno && urlTreni.atlas,
  `TRENI=${urlTreni.treni.toFixed(2)}, bodů=${urlTreni.bodu}`,
);
over(
  'adresa #svit spustí svítící noc, rozsvítí plankton, zapíše do logu i Atlasu',
  urlSvit.k == 'svit' && urlSvit.sila > 0.5 && urlSvit.bodu > 10 && urlSvit.log >= 1 && urlSvit.videno && urlSvit.atlas,
  `síla=${urlSvit.sila.toFixed(2)}, bodů=${urlSvit.bodu}`,
);
over(
  'adresa #velryba spustí zpěv velryby, zapíše do logu i Atlasu',
  urlVelryba.k == 'velryba' && urlVelryba.sila > 0.5 && urlVelryba.log >= 1 && urlVelryba.videno && urlVelryba.atlas,
  `síla=${urlVelryba.sila.toFixed(2)}`,
);
over(
  'starý uložený postup bez ST.vzac se načte beze ztráty',
  starySave.dny === 42 && starySave.ok,
  `dny=${starySave.dny}`,
);

process.exit(chyb ? 1 : 0);
