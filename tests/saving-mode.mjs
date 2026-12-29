// Ověří, kdy a jak se ubírá z obrazu: node tests/saving-mode.mjs
// Spouští skutečný src/saving-mode.js a hlídání plynulosti ze src/life.js bez prohlížeče, na vymyšlených délkách snímků.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/'),
  cti = (f) => fs.readFileSync(SRC + f, 'utf8'),
  zivot = cti('life.js'),
  od = zivot.indexOf('// ---- plynulost:'),
  po = zivot.indexOf('// ---- hlavní smyčka');
if (od < 0 || po < od) throw Error('src/life.js se změnil: chybí hlídání plynulosti');
const otevri = ({ telefon = true, volba = '', url = '', sirka = 669, pamet = {} } = {}) => {
  if (volba) pamet['utes-panel'] = JSON.stringify({ uspora: volba });
  const localStorage = {
    getItem: (k) => pamet[k] ?? null,
    setItem: (k, v) => (pamet[k] = String(v)),
    removeItem: (k) => delete pamet[k],
  };
  return new Function(
    'localStorage',
    'JE_IPHONE',
    'location',
    'PL',
    `let MERIT=0,MERPEV=0,FPS=0,pohyb=false,dr=null,prace=null,chci=null,posVst=0;
    const JE_ANDROID=false,JE_IPAD=false,devicePixelRatio=3,KUZE_POZDEJI=[],H=new Map(),pocitej=()=>{},
    document={hidden:false},mez=(a,b,x)=>Math.max(a,Math.min(b,x));
    ${cti('saving-mode.js')};
    ${zivot.slice(od, po)};
    return {hlidej,PL,hybe:(x)=>(pohyb=x),stav:()=>({rezim:REZIM.jm,stupen:merI,mer:MERIT,REZ,stupne:REZIM.S})}`,
  )(localStorage, telefon, { search: url }, { vw: sirka });
};
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co === '' ? '' : ': ' + co}`);
  if (!ok) chyb++;
};
// s vteřin snímků, f(i) je délka i-tého v ms; vrátí, po kolika vteřinách se stupeň poprvé změnil
const bez = (u, s, f) => {
  const s0 = u.stav().stupen;
  let zmena = 0;
  for (let i = 0, t = 0; t < s * 1000; i++) {
    const d = f(i);
    t += d;
    u.hlidej(d);
    if (!zmena && u.stav().stupen != s0) zmena = t / 1000;
  }
  return zmena;
};
const plynule = () => 1000 / 60,
  safari = (i) => (i % 3 ? 14 : 22), // kolísání Safari na 60 Hz
  mirne = (i) => (i % 4 ? 1000 / 60 : 100 / 3), // vynechaný každý čtvrtý snímek
  silne = () => 100 / 3;
const popis = (u) => `${u.stav().rezim}, stupeň ${u.stav().stupen}, rozlišení ${u.stav().mer.toFixed(2)}`;
{
  const u = otevri();
  over('telefon začíná v automatickém režimu v plném rozlišení', u.stav().rezim == 'auto' && u.stav().mer == 0.8);
  const { napul, rozhled, obkrok, textury, okraj, hustota, klidFps } = u.stav().REZ;
  over(
    'a bez jediné viditelné úspory',
    !napul && rozhled == 1 && obkrok == 1 && textury == 1 && okraj == 4 && !hustota && !klidFps,
  );
  bez(u, 600, plynule);
  bez(u, 600, safari);
  over('telefon, který stíhá, zůstane na plném obrazu', u.stav().stupen == 0, popis(u));
  bez(u, 300, (i) => (i % 900 == 400 ? 302 : i % 100 == 7 ? 39 : 1000 / 60));
  over('ojedinělá zaseknutí obraz nezmění', u.stav().stupen == 0, popis(u));
}
{
  const pamet = {},
    u = otevri({ pamet }),
    z = bez(u, 5, mirne);
  over('vynechané snímky uberou do 4 vteřin', z > 0 && z < 4, `${z.toFixed(1)} s, ${popis(u)}`);
  over('první stupeň nemění rozlišení', u.stav().stupen == 1 && u.stav().mer == 0.8);
  bez(u, 30, plynule);
  over('stupeň se zapamatuje', otevri({ pamet }).stav().stupen == 1);
  over('druhý displej má svůj', otevri({ pamet, sirka: 380 }).stav().stupen == 0);
  over('plná kvalita se jím neřídí', otevri({ pamet, volba: '0' }).stav().mer == 0.8);
  bez(u, 300, plynule);
  over('po minutách klidu se obraz zase zlepší', u.stav().stupen == 0, popis(u));
}
{
  const u = otevri();
  bez(u, 5, silne);
  over('při velkém zpoždění jde o dva stupně naráz', u.stav().stupen >= 2, popis(u));
}
{
  const u = otevri();
  u.hybe(true);
  bez(u, 60, silne);
  over('při posouvání se nic nemění', u.stav().stupen == 0);
}
for (const s of otevri().stav().stupne) over('stupeň nesahá na textury', s.textury == 1, `rozlišení ${s.mer}`);
{
  const u = otevri({ volba: '1' }),
    r = u.stav().REZ;
  over('Úsporně zapne všechno hned', r.napul && r.textury < 1 && r.dalKrok > 1 && u.stav().mer == 0.5, popis(u));
}
over('počítač má plnou kvalitu', otevri({ telefon: false }).stav().rezim == 'plna');
over('?uspora=auto zkusí telefon na počítači', otevri({ telefon: false, url: '?uspora=auto' }).stav().rezim == 'auto');
over('Plná kvalita platí i na telefonu', otevri({ volba: '0' }).stav().rezim == 'plna');
process.exit(chyb ? 1 : 0);
