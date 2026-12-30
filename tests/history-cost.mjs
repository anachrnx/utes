// Změří, kolik stojí záznam historie (#55): node tests/history-cost.mjs
// Pouští se ručně, když se mění záznam historie: čísla čte člověk a běh trvá minuty, takže ho sada nespouští.
// Že záznam nemění, co se na útesu stane, hlídá v sadě tests/history-same.mjs.
// Otevře vlastní útes v 800. dni s plnou historií a odehraje tytéž kroky se záznamem a bez něj. Ukládání po minutě je uvnitř.
// Běh bez záznamu se opakuje dvakrát: rozdíl mezi nimi je šum měření, menší rozdíl se poznat nedá.
// Nakonec změří zvlášť chvíle, kdy historie opravdu pracuje. Zpomaluje se i procesor (CPU=4), ať je vidět slabší telefon.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build).
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { PREP, stranka } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let pw;
try {
  pw = req('playwright');
} catch (e) {
  pw = req(execSync('npm root -g').toString().trim() + '/playwright');
}
const SEMENA = (process.env.SEMENA || '1,2,3,4,5').split(',').map(Number),
  CPU = +(process.env.CPU || 1),
  MINUT = +(process.env.MINUT || 3),
  ADRESA = 'https://utes.test/'; // přes https útes nic neposílá domácí službě
const HTML = stranka().replace(
  'window.__jadro=',
  `window.__mereni=async(zaznam,semeno,minut)=>{
    // osm set dní s péčí, čtyři vzorky denně a plný deník událostí
    EKO=EKO0();EKO_HIST.t=0;EKO_HIST.v=[];EKO_HIST.u=[];
    for(let i=0;i<3200;i++){EKO.pe=1;EKO.s=Math.max(EKO.s,.7);ekoKrok(EKO,{sv:.8,bour:0,klaun:true,den:i/4},.25);EKO_HIST.t+=.25;ekoHistorieVzorek()}
    for(let i=0;i<200;i++)ekoUdalost('okusovani',RYBY[i%RYBY.length],'',RYBY[i%RYBY.length].p,.22);
    const plna={v:EKO_HIST.v.length,u:EKO_HIST.u.length,kB:JSON.stringify(EKO_HIST).length/1e3};
    const vz=ekoHistorieVzorek,ud=ekoUdalost;let udalosti=0;
    if(zaznam)ekoUdalost=(...a)=>{udalosti++;ud(...a)};
    else{ekoHistorieVzorek=()=>{};ekoUdalost=()=>{};EKO_HIST.v=[];EKO_HIST.u=[]}
    sR=semeno*7919;let m=semeno*48271;Math.random=()=>(m=m*16807%2147483647)/2147483647;
    const kr=[],ul=[],n=Math.round(minut*3600);
    for(let i=0;i<n;i++){T+=1/60;const u=ekoUl,a=performance.now();krok(1/60);kr.push(performance.now()-a);if(ekoUl<u)ul.push(i);if(i%600==599)await new Promise(r=>setTimeout(r))}
    const stav=JSON.stringify([EKO.r,EKO.n,EKO.sp,RYBY.map(F=>F.p)]);
    const cas=(f,k=300)=>{const t=[];for(let i=0;i<k;i++){const a=performance.now();f();t.push(performance.now()-a)}return t};
    const chvile={ulozeni:cas(ekoUloz)};
    if(zaznam){chvile.vzorek=cas(()=>vz(true));chvile.udalost=cas(()=>ud('okusovani',RYBY[1],'',RYBY[1].p,.22))}
    return{plna,kr,ul,stav,chvile,udalosti,ulozeno:localStorage.getItem('utes').length/1e3}
  };window.__jadro=`,
);
const kv = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))],
  pr = (a) => a.reduce((x, y) => x + y, 0) / a.length,
  f = (x) => x.toFixed(3);
const JADRO = process.env.PROHLIZEC || 'chromium', // webkit = Safari; přesnost jeho hodin je 1 ms, čte se z průměrů
  b = await pw[JADRO].launch(JADRO == 'chromium' ? { args: PREP } : {});
const beh = async (zaznam, semeno) => {
  const k = await b.newContext({ viewport: { width: 960, height: 600 } }),
    p = await k.newPage(),
    ch = [];
  try {
    p.on('pageerror', (e) => ch.push(e.message));
    p.setDefaultTimeout(6e5);
    // COOP a COEP zpřesní performance.now na 5 µs
    await p.route('**/*', (r) =>
      r.request().url() == ADRESA || r.request().url().startsWith(ADRESA + '?')
        ? r.fulfill({
            contentType: 'text/html',
            body: HTML,
            headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
          })
        : r.fulfill({ status: 404 }),
    );
    // vlastní útes, ne ukázka: jen ten se ukládá. Smyčka stojí a hodiny taky, kroky dělá měření a oba běhy začínají stejně.
    await p.addInitScript(() => {
      localStorage.setItem('utes', JSON.stringify({ dny: 800, den: '', prvni: false }));
      window.requestAnimationFrame = () => 1;
      const D = Date,
        t = 1798000000000;
      window.Date = class extends D {
        constructor(...a) {
          a.length ? super(...a) : super(t);
        }
        static now() {
          return t;
        }
      };
    });
    await p.goto(ADRESA + '?webgl');
    await p.waitForFunction(() => window.__mereni, null, { polling: 200 });
    if (CPU > 1) await (await k.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const r = await p.evaluate(([z, s, m]) => __mereni(z, s, m), [zaznam, semeno, MINUT]);
    if (ch.length) throw Error(ch.join(' | '));
    return r;
  } finally {
    await k.close();
  }
};
let spatne = 0;
const vsechny = { se: [], bez: [], sum: [], par: [], parSum: [], ul: { se: [], bez: [], sum: [] }, chvile: { ulozeni: [], bezHistorie: [], vzorek: [], udalost: [] } };
console.log(`zpomalení procesoru ${CPU}×, ${MINUT} min hry na běh; časy v ms`);
for (const s of SEMENA) {
  // pořadí se střídá, ať zahřátí počítače nestraní jedné straně
  const poradi = s % 2 ? ['bez', 'se', 'sum'] : ['sum', 'se', 'bez'],
    r = {};
  for (const x of poradi) r[x] = await beh(x == 'se', s);
  const stejne = r.se.stav == r.bez.stav && r.bez.stav == r.sum.stav;
  if (!stejne) spatne++;
  for (const x of poradi) {
    vsechny[x].push(pr(r[x].kr));
    vsechny.ul[x].push(...r[x].ul.map((i) => r[x].kr[i]));
  }
  // oba běhy prožijí totéž, takže se dá porovnat krok s týmž krokem; medián přejde úklid paměti
  vsechny.par.push(kv(r.se.kr.map((t, i) => t - r.bez.kr[i]), 0.5));
  vsechny.parSum.push(kv(r.sum.kr.map((t, i) => t - r.bez.kr[i]), 0.5));
  vsechny.chvile.ulozeni.push(...r.se.chvile.ulozeni);
  vsechny.chvile.bezHistorie.push(...r.bez.chvile.ulozeni);
  vsechny.chvile.vzorek.push(...r.se.chvile.vzorek);
  vsechny.chvile.udalost.push(...r.se.chvile.udalost);
  if (s == SEMENA[0])
    console.log(`historie: ${r.se.plna.v} vzorků, ${r.se.plna.u} událostí, ${r.se.plna.kB.toFixed(0)} kB; uloženo ${r.se.ulozeno.toFixed(0)} kB, bez ní ${r.bez.ulozeno.toFixed(0)} kB`);
  const radek = (x) => `průměr ${f(pr(r[x].kr))} medián ${f(kv(r[x].kr, 0.5))} p99 ${f(kv(r[x].kr, 0.99))} max ${f(kv(r[x].kr, 1))}`;
  console.log(`semeno ${s}: se záznamem ${radek('se')} | bez ${radek('bez')} | bez podruhé ${radek('sum')} | událostí ${r.se.udalosti}, útes ${stejne ? 'shodný' : 'JINÝ'}`);
}
await b.close();
const rada = (a) => a.map(f).join(' ');
console.log(`krok, průměr po semenech: se záznamem ${rada(vsechny.se)} | bez ${rada(vsechny.bez)} | bez podruhé ${rada(vsechny.sum)}`);
console.log(`týž krok se záznamem − bez, medián po semenech: ${rada(vsechny.par)}; šum (bez podruhé − bez): ${rada(vsechny.parSum)}`);
console.log(`krok, ve kterém se ukládá (${vsechny.ul.se.length}×), medián: se záznamem ${f(kv(vsechny.ul.se, 0.5))} | bez ${f(kv(vsechny.ul.bez, 0.5))} | bez podruhé ${f(kv(vsechny.ul.sum, 0.5))}`);
for (const [k, a] of Object.entries(vsechny.chvile)) console.log(`${k}: medián ${f(kv(a, 0.5))}, p99 ${f(kv(a, 0.99))}`);
process.exit(spatne ? 1 : 0);
