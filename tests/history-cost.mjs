// Measures how much recording the history costs (#55): node tests/history-cost.mjs
// It is started by hand when the recording of the history changes: a person reads the numbers and the run takes minutes, so the suite does not start it.
// In the suite tests/history-same.mjs checks that recording does not change what happens on the reef.
// It opens its own reef on day 800 with a full history and plays the same steps with and without recording. Saving every minute is included.
// The run without recording repeats twice: the difference between them is measurement noise, a smaller difference cannot be recognised.
// At the end it separately measures the moments when the history really works. The processor is slowed down too (CPU=4) to show a weaker phone.
// Needs Playwright with Chrome and a built utes-web.html (npm run build).
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { PREP, page } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let pw;
try {
  pw = req('playwright');
} catch (e) {
  pw = req(execSync('npm root -g').toString().trim() + '/playwright');
}
const SEEDS = (process.env.SEEDS || '1,2,3,4,5').split(',').map(Number),
  CPU = +(process.env.CPU || 1),
  MINUTES = +(process.env.MINUTES || 3),
  ADDRESS = 'https://utes.test/'; // over https the reef sends nothing to the home service
const HTML = page().replace(
  'window.__engine=',
  `window.__measure=async(recording,seed,minutes)=>{
    // eight hundred days with care, four samples a day and a full diary of events
    ECO=ECO0();ECO_HIST.t=0;ECO_HIST.v=[];ECO_HIST.u=[];
    for(let i=0;i<3200;i++){ECO.care=1;ECO.s=Math.max(ECO.s,.7);ecoStep(ECO,{sv:.8,storminess:0,clownfish:true,day:i/4},.25);ECO_HIST.t+=.25;ecoHistorySample()}
    for(let i=0;i<200;i++)ecoEvent('nibbling',FISH[i%FISH.length],'',FISH[i%FISH.length].p,.22);
    const full={v:ECO_HIST.v.length,u:ECO_HIST.u.length,kB:JSON.stringify(ECO_HIST).length/1e3};
    const vz=ecoHistorySample,ud=ecoEvent;let events=0;
    if(recording)ecoEvent=(...a)=>{events++;ud(...a)};
    else{ecoHistorySample=()=>{};ecoEvent=()=>{};ECO_HIST.v=[];ECO_HIST.u=[]}
    sR=seed*7919;let m=seed*48271;Math.random=()=>(m=m*16807%2147483647)/2147483647;
    const short=[],ul=[],n=Math.round(minutes*3600);
    for(let i=0;i<n;i++){T+=1/60;const u=ecoSaveT,a=performance.now();step(1/60);short.push(performance.now()-a);if(ecoSaveT<u)ul.push(i);if(i%600==599)await new Promise(r=>setTimeout(r))}
    const state=JSON.stringify([ECO.r,ECO.n,ECO.sp,FISH.map(F=>F.p)]);
    const time=(f,k=300)=>{const t=[];for(let i=0;i<k;i++){const a=performance.now();f();t.push(performance.now()-a)}return t};
    const moment={saving:time(ecoSave)};
    if(recording){moment.sample=time(()=>vz(true));moment.event=time(()=>ud('nibbling',FISH[1],'',FISH[1].p,.22))}
    return{full,short,ul,state,moment,events,savedState:localStorage.getItem('utes').length/1e3}
  };window.__engine=`,
);
const kv = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))],
  pr = (a) => a.reduce((x, y) => x + y, 0) / a.length,
  f = (x) => x.toFixed(3);
const ENGINE = process.env.BROWSER || 'chromium', // webkit = Safari; its clock is accurate to 1 ms, read from averages
  b = await pw[ENGINE].launch(ENGINE == 'chromium' ? { args: PREP } : {});
const run = async (recording, seed) => {
  const k = await b.newContext({ viewport: { width: 960, height: 600 } }),
    p = await k.newPage(),
    ch = [];
  try {
    p.on('pageerror', (e) => ch.push(e.message));
    p.setDefaultTimeout(6e5);
    // COOP and COEP make performance.now accurate to 5 µs
    await p.route('**/*', (r) =>
      r.request().url() == ADDRESS ||
      r
        .request()
        .url()
        .startsWith(ADDRESS + '?')
        ? r.fulfill({
            contentType: 'text/html',
            body: HTML,
            headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
          })
        : r.fulfill({ status: 404 }),
    );
    // the player's own reef, not the demo: only that one is saved. The loop stands and so does the clock, the measurement makes the steps and both runs start the same.
    await p.addInitScript(() => {
      localStorage.setItem('utes', JSON.stringify({ days: 800, day: '', first: false }));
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
    await p.goto(ADDRESS + '?webgl');
    await p.waitForFunction(() => window.__measure, null, { polling: 200 });
    if (CPU > 1) await (await k.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const r = await p.evaluate(([z, s, m]) => __measure(z, s, m), [recording, seed, MINUTES]);
    if (ch.length) throw Error(ch.join(' | '));
    return r;
  } finally {
    await k.close();
  }
};
let wrong = 0;
const all = {
  with: [],
  without: [],
  sum: [],
  pair: [],
  pairNoise: [],
  ul: { with: [], without: [], sum: [] },
  moment: { saving: [], withoutHistory: [], sample: [], event: [] },
};
console.log(`slowing down the processor ${CPU}×, ${MINUTES} min of the game per run; times in ms`);
for (const s of SEEDS) {
  // the order alternates so that warming up of the computer does not favour one side
  const order = s % 2 ? ['without', 'with', 'sum'] : ['sum', 'with', 'without'],
    r = {};
  for (const x of order) r[x] = await run(x == 'with', s);
  const equally = r.with.state == r.without.state && r.without.state == r.sum.state;
  if (!equally) wrong++;
  for (const x of order) {
    all[x].push(pr(r[x].short));
    all.ul[x].push(...r[x].ul.map((i) => r[x].short[i]));
  }
  // both runs live through the same, so a step can be compared with the same step; the median skips garbage collection
  all.pair.push(
    kv(
      r.with.short.map((t, i) => t - r.without.short[i]),
      0.5,
    ),
  );
  all.pairNoise.push(
    kv(
      r.sum.short.map((t, i) => t - r.without.short[i]),
      0.5,
    ),
  );
  all.moment.saving.push(...r.with.moment.saving);
  all.moment.withoutHistory.push(...r.without.moment.saving);
  all.moment.sample.push(...r.with.moment.sample);
  all.moment.event.push(...r.with.moment.event);
  if (s == SEEDS[0])
    console.log(
      `history: ${r.with.full.v} samples, ${r.with.full.u} events, ${r.with.full.kB.toFixed(0)} kB; saved ${r.with.savedState.toFixed(0)} kB, without it ${r.without.savedState.toFixed(0)} kB`,
    );
  const row = (x) =>
    `average ${f(pr(r[x].short))} median ${f(kv(r[x].short, 0.5))} p99 ${f(kv(r[x].short, 0.99))} max ${f(kv(r[x].short, 1))}`;
  console.log(
    `seed ${s}: with recording ${row('with')} | without ${row('without')} | without, second time ${row('sum')} | events ${r.with.events}, reef ${equally ? 'identical' : 'DIFFERENT'}`,
  );
}
await b.close();
const stream = (a) => a.map(f).join(' ');
console.log(
  `step, average over seeds: with recording ${stream(all.with)} | without ${stream(all.without)} | without, second time ${stream(all.sum)}`,
);
console.log(
  `the same step with recording − without, median over seeds: ${stream(all.pair)}; noise (second without − without): ${stream(all.pairNoise)}`,
);
console.log(
  `a step that saves (${all.ul.with.length}×), median: with recording ${f(kv(all.ul.with, 0.5))} | without ${f(kv(all.ul.without, 0.5))} | without, second time ${f(kv(all.ul.sum, 0.5))}`,
);
for (const [k, a] of Object.entries(all.moment)) console.log(`${k}: median ${f(kv(a, 0.5))}, p99 ${f(kv(a, 0.99))}`);
process.exit(wrong ? 1 : 0);
