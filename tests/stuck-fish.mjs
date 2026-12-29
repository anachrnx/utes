// Ověří, že se ryby nezasekávají u korálů a skály: node tests/stuck-fish.mjs
// Nechá běžet skutečný útes (tests/live-reef.mjs) deset minut na starém i mladém útesu s několika semeny.
// Ryba chce plavat (nespí, neodpočívá, neschovává se, nejí, není u čističe ani doma v sasance), ale poblíž
// kamene nebo korálu se přes 2,5 s posune o méně než 20 % toho, co by její rychlost měla dát.
// Každý souvislý výskyt takového vzorku je epizoda. Hlídá se počet, délka a druhy včetně kanice zvlášť.
// U každého delšího zaseknutí vypíše adresu, která ho otevře v prohlížeči (npm run dev).
import { spustVedle } from './live-reef.mjs';
import { KOD } from './stuck-probe.mjs';
import { repro } from './repro.mjs';

const SEC = 600,
  // starý útes má nejvíc korálů i ryb a dlouhá zaseknutí se v něm objeví jen s některými semeny, proto jich běží osm
  SEMENA = { 800: [1, 2, 3, 4, 5, 6, 7, 8], 60: [1, 2] },
  ulohy = [];
for (const dni of [800, 60]) for (const semeno of SEMENA[dni]) ulohy.push({ dni, semeno, adresa: `stav=0&dni=${dni}` });
const vysledky = await Promise.all(ulohy.map((u) => spustVedle(u.adresa, KOD(SEC), { semeno: u.semeno })));

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const popis = (v) => `${v.n} epizod, celkem ${v.cas.toFixed(1)} s (souvisle ${v.span.toFixed(1)} s), nejdelší ${v.max.toFixed(1)} s (souvisle ${v.maxSpan.toFixed(1)} s)`;
let celkem = 0,
  celkemSpan = 0,
  nej = 0,
  nejSpan = 0,
  minOd = 99,
  nRyby = 0,
  kanic = { n: 0, cas: 0, span: 0, max: 0, maxSpan: 0, by: {}, top: [] };
let epizodCelkem = 0;
for (let i = 0; i < ulohy.length; i++) {
  const u = ulohy[i],
    v = vysledky[i],
    s = v.vse;
  console.log(
    `  ${u.adresa} semeno ${u.semeno}: ${popis(s)}` +
      (s.top.length ? ` | ${s.top.map((e) => `${e.sp}/${e.stav} ${e.dur} s (${e.span} s, ${Math.round((e.minNet / e.rych / 2.5) * 100)} %)`).join(', ')}` : ''),
  );
  for (const e of s.top)
    if (e.span > 2)
      console.log(`  Repro: ${repro({ adresa: u.adresa, semeno: u.semeno, skok: Math.max(0, e.od - 5), sleduj: e.cislo })}`);
  celkem += s.cas;
  celkemSpan += s.span;
  nej = Math.max(nej, s.max);
  nejSpan = Math.max(nejSpan, s.maxSpan);
  epizodCelkem += s.n;
  minOd = Math.min(minOd, v.minOd);
  nRyby = Math.max(nRyby, v.nRyby);
  kanic.cas += v.kanic.cas;
  kanic.span += v.kanic.span;
  kanic.max = Math.max(kanic.max, v.kanic.max);
  kanic.maxSpan = Math.max(kanic.maxSpan, v.kanic.maxSpan);
  kanic.n += v.kanic.n;
  for (const [k, q] of Object.entries(v.kanic.by)) {
    if (!kanic.by[k]) kanic.by[k] = { n: 0, cas: 0, max: 0 };
    kanic.by[k].n += q.n;
    kanic.by[k].cas += q.cas;
    kanic.by[k].max = Math.max(kanic.by[k].max, q.max);
  }
}
console.log(
  `celkem: ${epizodCelkem} epizod, ${celkem.toFixed(1)} s (souvisle ${celkemSpan.toFixed(1)} s), nejdelší ${nej.toFixed(1)} s (souvisle ${nejSpan.toFixed(1)} s)`,
);
console.log(
  `kanic zvlášť: ${kanic.n} epizod, ${kanic.cas.toFixed(1)} s (souvisle ${kanic.span.toFixed(1)} s), nejdelší ${kanic.max.toFixed(1)} s (souvisle ${kanic.maxSpan.toFixed(1)} s)` +
    (Object.keys(kanic.by).length ? ` [${Object.entries(kanic.by).map(([k, q]) => `${k} ${q.n}× ${q.cas.toFixed(1)} s`).join(', ')}]` : ''),
);
console.log(`nejhlubší odstup od překážky: ${minOd.toFixed(2)}, nejvíc ryb v útesu: ${nRyby}`);

// Stejný test na původním kódu (před #91) naměřil ve čtyřech útesech 135 epizod, celkem 745,8 s, nejdelší 49,8 s,
// a u kanice 3 epizody, 23,5 s, nejdelší 13,1 s. Meze platí na jeden útes, aby je víc semen nezměnilo. Celková doba se hodnotí celým oknem 2,5 s,
// souvislý výskyt je doba, po kterou byl příznak zaseknutí hlášený bez přestávky.
// Meze počítají s náhodou: na 21 semenech (300 s, dni=800) vyšlo na jeden útes 12,5 s se směrodatnou odchylkou 6,9 s,
// takže přísnější mez projde jen s vybranými semeny. Tady je mez zhruba dvě odchylky celého součtu nad průměrem.
const STARY_CELKEM = +((745.8 / 4) * ulohy.length).toFixed(1),
  STARY_KANIC = +((23.5 / 4) * ulohy.length).toFixed(1);
over('žádné zaseknutí netrvá souvisle déle než 2 s', nejSpan <= 2, `nejdelší souvislý výskyt ${nejSpan.toFixed(1)} s (okno 2,5 s)`);
over(
  'zasekávání kleslo o víc než 85 % proti původnímu kódu',
  celkem <= STARY_CELKEM * 0.15,
  `${celkem.toFixed(1)} s z původních ${STARY_CELKEM} s (${(100 - (celkem / STARY_CELKEM) * 100).toFixed(1)} % dolů)`,
);
over(
  'kanic se nezasekává (proti původním 3 epizodám)',
  kanic.cas <= STARY_KANIC * 0.25,
  `${kanic.cas.toFixed(1)} s z původních ${STARY_KANIC} s`,
);
over(
  'žádná ryba nepropadne hluboko do skály (stejně jako před opravou)',
  minOd >= -32,
  `nejhlubší odstup ${minOd.toFixed(2)} (dřív -31,75)`,
);
if (chyb) {
  // když žádné zaseknutí není samo dost dlouhé, ukáže se aspoň to nejhorší
  const [u, e] = ulohy.flatMap((u, i) => vysledky[i].vse.top.map((e) => [u, e])).sort((a, b) => b[1].span - a[1].span)[0] || [];
  if (e) console.log(`Nejhorší případ: ${repro({ adresa: u.adresa, semeno: u.semeno, skok: Math.max(0, e.od - 5), sleduj: e.cislo })}`);
}
process.exit(chyb ? 1 : 0);
