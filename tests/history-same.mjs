// Recording the history (#55) only writes, it must not change what happens on the reef: node tests/history-same.mjs [--case=seed-3] [--names]
// It plays the same three minutes of its own reef on day 800 with a full history in Node with and without recording
// and at the end it has to be the same to the last digit. It diverges for example when recording takes a number from the random stream the fish live by.
// How much time recording costs is measured by hand: node tests/history-cost.mjs
import os from 'os';
import { fileURLToPath } from 'url';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { launchReef } from './live-reef.mjs';
import { runCases } from './cases.mjs';
const SEEDS = [1, 2, 3, 4, 5],
  MINUTES = 3;

const PROBE_CODE = (recording, seed) => `
  sR=${seed}*7919;let m=${seed}*48271;Math.random=()=>(m=m*16807%2147483647)/2147483647;
  // fish meshes are not drawn in Node, the rest of the step runs completely (it draws into nothing)
  delete window.fishShadow;delete window.fishLayer;
  if(!${recording}){ecoHistorySample=()=>{};ecoEvent=()=>{}}
  // eight hundred days with care, four samples a day and a full diary of events
  ECO=ECO0();ECO_HIST.t=0;ECO_HIST.v=[];ECO_HIST.u=[];
  for(let i=0;i<3200;i++){ECO.care=1;ECO.s=Math.max(ECO.s,.7);ecoStep(ECO,{sv:.8,storminess:0,clownfish:true,day:i/4},.25);ECO_HIST.t+=.25;ecoHistorySample()}
  // the diary merges common things (grazing) into one a day for each animal, only the notable ones fill it
  for(let i=0;i<200;i++)ecoEvent('capture',FISH[i%FISH.length],'',FISH[i%FISH.length].p,.9);
  const full={v:ECO_HIST.v.length,u:ECO_HIST.u.length},startedAt=JSON.stringify(FISH.map(F=>F.p));
  let events=0,sampleCount=0;
  const ud=ecoEvent,vz=ecoHistorySample;
  ecoEvent=(...a)=>{events++;ud(...a)};
  ecoHistorySample=(...a)=>{const t=ECO_HIST.v.at(-1);vz(...a);if(ECO_HIST.v.at(-1)!==t)sampleCount++};
  for(let i=0;i<${MINUTES * 3600};i++){
    T+=1/60;step(1/60);
    // by itself the reef writes only a few events and no sample in three minutes, so something is written every ten seconds on purpose as well
    if(i%600==599){ecoHistorySample(true);ecoEvent('nibbling',FISH[1],'',FISH[1].p,.22)}
  }
  window.OUT_DIR={full,events,sampleCount,custom:!PREVIEW,saving:window.SAVES.n,kB:window.SAVES.kB,moved:startedAt!=JSON.stringify(FISH.map(F=>F.p)),
    state:{ecosystem:JSON.stringify([ECO.r,ECO.n,ECO.sp]),fishes:JSON.stringify(FISH.map(F=>F.p)),schools:JSON.stringify(SCHOOLS.map(h=>h.F.map(F=>F.p))),randomNumber:JSON.stringify([sR,m])}};
`;

if (!isMainThread) {
  // The player's own reef, not a demo: only that one is saved. The storage has functions, so it has to be created in the thread, and that is why launchBeside is not used here.
  const data = new Map([['utes', JSON.stringify({ days: 800, day: '', first: false })]]),
    SAVES = { n: 0, kB: 0 };
  parentPort.postMessage(
    await launchReef('', workerData.code, {
      window: {
        SAVES,
        localStorage: {
          getItem: (k) => data.get(k) ?? null,
          setItem: (k, v) => {
            data.set(k, String(v));
            if (k == 'utes') Object.assign(SAVES, { n: SAVES.n + 1, kB: v.length / 1e3 });
          },
          removeItem: (k) => data.delete(k),
        },
      },
    }),
  );
} else {
  process.chdir(fileURLToPath(new URL('..', import.meta.url))); // the build reads files relative to the folder and a thread must not change it
  const AT_ONCE = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
    waiting = [];
  let running = 0;
  const run = async (recording, seed) => {
    if (running >= AT_ONCE) await new Promise((r) => waiting.push(r));
    else running++;
    try {
      return await new Promise((ok, ne) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: { code: PROBE_CODE(recording, seed) } });
        w.once('message', ok)
          .once('error', ne)
          .once('exit', () => ne(Error('the reef ended without a result')));
      });
    } finally {
      if (waiting.length) waiting.shift()();
      else running--;
    }
  };
  const states = new Map();
  const errorCount = await runCases(
    SEEDS.map((s) => ({
      kind: `seed-${s}`,
      run: async (over) => {
        const [se, without] = await Promise.all([run(true, s), run(false, s)]),
          differs = (a, b) =>
            Object.keys(a.state)
              .filter((k) => a.state[k] !== b.state[k])
              .join(', '),
          difference = differs(se, without);
        // when they diverge, a second run without recording tells whether recording is to blame, or the reef does not come out the same even with itself
        over(
          'a reef with recorded history is the same as without it',
          !difference,
          difference &&
            `different ${difference}; ${differs(without, await run(false, s)) ? 'but two runs without recording differ too, the error is in the repeatability of the reef' : 'two runs without recording are the same, recording changes it'}`,
        );
        // without this the test would pass even on a reef where nothing happens or nothing is written
        over(
          'the history was full, it was written to and saved',
          se.full.v >= 600 &&
            se.full.u == 160 &&
            se.events >= MINUTES * 6 &&
            se.sampleCount >= MINUTES * 6 &&
            !without.full.v &&
            se.custom &&
            se.saving >= MINUTES - 1 &&
            se.kB > without.kB + 50 &&
            se.moved,
          { ...se.full, events: se.events, sampleCount: se.sampleCount, saving: se.saving, kB: [se.kB, without.kB] },
        );
        const pairs = [...states].find(([, v]) => v == se.state.fishes);
        states.set(s, se.state.fishes);
        over('another seed gives another reef', !pairs, pairs && 'the same as seed ' + pairs[0]);
      },
    })),
    { atOnce: AT_ONCE },
  );
  process.exit(errorCount ? 1 : 0);
}
