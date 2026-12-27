// Ověří model početnosti druhů: node tests/ecosystem.mjs
// Spouští skutečný src/ecosystem.js bez prohlížeče. Hlídá, že nic nevymře ani se nepřemnoží, že se útes po výkyvu vrátí
// a že se načte i postup uložený starší verzí.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/ecosystem.js'), 'utf8');
const otevri = (ST, NAHLED = false) =>
  new Function(
    'ST',
    'NAHLED',
    `let DNU=ST.dny,BOUR=0,NEPO=null;const TED=()=>new Date(2026,11,27),POC={mraky:0,dest:0},H=new Map(),ulozST=()=>{},
    addEventListener=()=>{},document={addEventListener(){}};
    ${src};
    return {EKO0,ekoKrok,ekoNacti,ekoUloz,eko:()=>EKO}`,
  )(ST, NAHLED);
const V = { sv: 0.8, bour: 0, klaun: true, den: 200 },
  DRAVCI = ['kan', 'per', 'mur', 'kra'],
  KORIST = ['c', 'a', 'h', 'b'];
const { EKO0, ekoKrok } = otevri({ dny: 200 });
let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const pis = (n) =>
  Object.entries(n)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(', ');
// dny běží s péčí: ryby jsou syté a zpustlost nulová
const bez = (e, dny, v = V, pece = true, f = () => {}) => {
  for (let i = 0; i < dny; i++) {
    if (pece) {
      e.pe = 1;
      e.s = Math.max(e.s, 0.7);
    }
    ekoKrok(e, v, 1);
    f(e, i);
  }
  return e;
};
{
  const m = { min: 9, max: 0 };
  const e = bez(EKO0(), 800, V, true, (e) => {
    for (const x of Object.values(e.n)) {
      m.min = Math.min(m.min, x);
      m.max = Math.max(m.max, x);
    }
  });
  over('800 dní s péčí drží rovnováhu', m.min > 0.7 && m.max < 1.3, pis(e.n));
}
{
  const e = bez(EKO0(), 300, { ...V, den: 10 });
  over(
    'bez dravců se kořist přemnoží',
    KORIST.slice(0, 3).every((k) => e.n[k] > 1.2),
    pis(e.n),
  );
  const f = bez(e, 300);
  over(
    's dravci se zase srovná',
    KORIST.every((k) => f.n[k] < 1.2 && f.n[k] > 0.7),
    pis(f.n),
  );
}
{
  const e = EKO0();
  for (const k of KORIST) e.n[k] = 0.1;
  let d = 0;
  bez(e, 200, V, true, (e, i) => {
    if (!d && e.n.c > 0.7 && e.n.a > 0.7) d = i + 1;
  });
  over('vylovená hejna se vrátí', d > 5 && d < 120, `za ${d} dní na 70 %`);
}
{
  const e = EKO0();
  for (const k of DRAVCI) e.n[k] = 0.08;
  bez(e, 300);
  over(
    'dravci se vrátí',
    DRAVCI.every((k) => e.n[k] > 0.7),
    pis(e.n),
  );
}
{
  const e = bez(EKO0(), 120, V, false);
  over(
    'zanedbaný útes zeslábne, ale nevymře',
    Object.values(e.n).every((x) => x >= 0.08 && x < 0.9),
    pis(e.n),
  );
  bez(e, 200);
  over(
    'po návratu péče ožije',
    Object.values(e.n).every((x) => x > 0.65),
    pis(e.n),
  );
}
{
  const { n, ...stary } = EKO0();
  const ST = { dny: 60, eko: stary, ekoT: +new Date(2026, 11, 26) },
    u = otevri(ST);
  u.ekoNacti();
  over(
    'starý uložený útes se načte',
    Object.values(u.eko().n).every((x) => x > 0.9 && x < 1.1),
    pis(u.eko().n),
  );
  u.eko().n.c = 0.5;
  u.ekoUloz();
  ST.eko = JSON.parse(JSON.stringify(ST.eko));
  const w = otevri(ST);
  w.ekoNacti();
  over('početnost druhů se uloží', Math.abs(w.eko().n.c - 0.5) < 0.05, pis(w.eko().n));
  ST.eko.n = { c: 'x', a: 99, kan: null };
  const q = otevri(ST);
  q.ekoNacti();
  over(
    'poškozený záznam nevadí',
    Object.values(q.eko().n).every((x) => x >= 0.08 && x <= 1.6),
    pis(q.eko().n),
  );
}
process.exit(chyb ? 1 : 0);
