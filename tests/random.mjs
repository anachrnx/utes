// Ověří, že je útes se semenem úplně opakovatelný (src/random.js): node tests/random.mjs
// V src/ nesmí být Math.random, řady jsou na sobě nezávislé a #semeno=n dá tentýž útes jako semeno n v tests/live-reef.mjs.
import fs from 'fs';
import { spustUtes } from './live-reef.mjs';
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const spatne = fs
  .readdirSync('src')
  .filter((f) => f.endsWith('.js'))
  .flatMap((f) =>
    fs
      .readFileSync('src/' + f, 'utf8')
      .split('\n')
      .map((r, i) => [f + ':' + (i + 1), r.replace(/\/\/.*$/, '')]),
  )
  .filter(([, r]) => /Math\.random/.test(r))
  .map(([m]) => m);
over('v src/ se nelosuje mimo src/random.js', !spatne.length, spatne.join(', '));

const kod = (zvuk) => `UVOD=false;const z=rng('zvuk'),h=rng('hladina');
  for(let i=0;i<300;i++){if(${zvuk})for(let j=0;j<7;j++){z();h()}T+=1/60;TK+=1/60;krokZivota(1/60)}
  window.VEN={ryby:JSON.stringify(RYBY.map(F=>F.p)),sR,ted:+TED(),
    rady:['korali','pocasi','zvuk','vzacne','hladina'].map(j=>novaRada(semenoRady(j))()),
    prumer:(()=>{let s=0;const r=novaRada(semenoRady('zvuk'));for(let i=0;i<20000;i++)s+=r();return s/20000})()}`;
const D = 'stav=0&dni=60',
  a = await spustUtes(D, kod(false), { semeno: 5 }),
  b = await spustUtes(D + '&semeno=5', kod(true), { semeno: 77 }), // hodiny stránky jsou jiné, rozhoduje adresa
  c = await spustUtes(D, kod(false), { semeno: 6 });
over('#semeno=5 dá stejný útes jako semeno 5 v testu', a.ryby == b.ryby && a.sR == b.sR && a.ted == b.ted);
over('losování zvuků nezmění život útesu', a.sR == b.sR && a.ryby == b.ryby);
over('jiné semeno dá jiný útes', a.ryby != c.ryby);
over('každá řada je jiná', new Set(a.rady).size == a.rady.length, a.rady.map((x) => x.toFixed(3)).join(', '));
over('řady závisejí na semeni', a.rady.every((x, i) => x != c.rady[i]));
over('řada je rovnoměrná', Math.abs(a.prumer - 0.5) < 0.01, a.prumer.toFixed(4));
process.exit(chyb ? 1 : 0);
