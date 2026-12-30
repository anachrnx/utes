// Checks the frequency and starting of rare events over 365 simulated days without drawing: node tests/rare-events.mjs
// The first part runs the real src/sky.js, src/ecosystem.js and src/rare-events.js right in Node (5 years × 365 days).
// The second part runs the built utes-web.html in Node without a browser (tests/live-reef.mjs): a demo visitor (10 min),
// direct addresses, the ban during the intro, writing to the diary and the Atlas and the translation of the whale shader to WGSL for WebGPU.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launchReef, launchBeside } from './live-reef.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};

// ---- 1. A direct run of the planner in Node without drawing
const skySrc = read('src/sky.js');
const ecoSrc = read('src/ecosystem.js');
const glslCommonSrc = read('src/glsl-common.js');
const postSrc = read('src/postprocess.js');
const wgslSrc = read('src/glsl-to-wgsl.js');
const rareSrc = read('src/rare-events.js');
const randomSrc = read('src/random.js');

const FILM_SRC = postSrc.match(/const FILM = `[\s\S]*?`;/)[0];

const openPlanner = () => {
  const ST = { days: 60 };
  const lerp = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], t)) : a + (b - a) * t);
  const norm = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const limit = (a, b, x) => Math.max(a, Math.min(b, x));
  const H = new Map();
  const LIGHT_STATES = [
    {
      kind: 'noon',
      night: 0,
      S: [0, 1, 0],
      uSl: [1, 1, 1],
      uUpColor: [1, 1, 1],
      uHorizon: [1, 1, 1],
      uDown: [1, 1, 1],
      uGlow: [1, 1, 1],
      uSig: [1, 1, 1],
      uCaustics: 1,
      uZK: 1,
      uExp: 1,
      uSaturation: 1,
      uWB: [1, 1, 1],
    },
    {
      kind: 'overcast',
      night: 0,
      S: [0, 1, 0],
      uSl: [1, 1, 1],
      uUpColor: [1, 1, 1],
      uHorizon: [1, 1, 1],
      uDown: [1, 1, 1],
      uGlow: [1, 1, 1],
      uSig: [1, 1, 1],
      uCaustics: 1,
      uZK: 1,
      uExp: 1,
      uSaturation: 1,
      uWB: [1, 1, 1],
    },
    {
      kind: 'sunset',
      night: 0,
      S: [0, 1, 0],
      uSl: [1, 1, 1],
      uUpColor: [1, 1, 1],
      uHorizon: [1, 1, 1],
      uDown: [1, 1, 1],
      uGlow: [1, 1, 1],
      uSig: [1, 1, 1],
      uCaustics: 1,
      uZK: 1,
      uExp: 1,
      uSaturation: 1,
      uWB: [1, 1, 1],
    },
    {
      kind: 'moon',
      night: 1,
      S: [0, 1, 0],
      uSl: [1, 1, 1],
      uUpColor: [1, 1, 1],
      uHorizon: [1, 1, 1],
      uDown: [1, 1, 1],
      uGlow: [1, 1, 1],
      uSig: [1, 1, 1],
      uCaustics: 1,
      uZK: 1,
      uExp: 1,
      uSaturation: 1,
      uWB: [1, 1, 1],
    },
    {
      kind: 'new',
      night: 1,
      S: [0, 1, 0],
      uSl: [1, 1, 1],
      uUpColor: [1, 1, 1],
      uHorizon: [1, 1, 1],
      uDown: [1, 1, 1],
      uGlow: [1, 1, 1],
      uSig: [1, 1, 1],
      uCaustics: 1,
      uZK: 1,
      uExp: 1,
      uSaturation: 1,
      uWB: [1, 1, 1],
    },
  ];
  // Take only the definition of FILM and HL for a possible check of the whale shader
  const filmMatch = postSrc.match(/const FILM = `[\s\S]*?`;/);
  const FILM = filmMatch ? new Function(`${filmMatch[0]}; return FILM;`)() : '';
  const fn = new Function(
    'ST',
    'lerp',
    'norm',
    'cross',
    'limit',
    'H',
    'LIGHT_STATES',
    'FILM',
    'window',
    `let DAYS=60,STORM=0,TROUBLE=null,HOST=null,INTRO=false,SHOWCASE=null,SPAWNING=0,T=0,EYE=[0,0,79],L={night:0},Lz=L,Ld=L,Lt=1,DURATION=1,motionActive=false,CORAL_LOSS=0,growthDay=-1,COLLISION_FIELD=[];const CORAL_LOSS_MAX=40,growth=()=>{},GET_COLLISION_FIELD=()=>[];
    const LAB_ADDRESS=false,PREVIEW=false,CORALS=[],FISH=[],SCHOOLS=[],SWARMS=[],REEF_SETTINGS={},saveState=()=>{},submitDraw=()=>{},reefDay=()=>DAYS,
      numParam=()=>0,rn=()=>0.5,today=()=>'2026-6-1',dayNumber=()=>20600,addEventListener=()=>{},
      document={addEventListener(){},getElementById(){return null}},cv={width:960,height:600},gl=null;
    ${glslCommonSrc.replace(/const VS =[\s\S]*/, '')}
    ${randomSrc}
    ${skySrc}
    ${ecoSrc}
    ${rareSrc}
    return { ECO0, ecoStep, moon, sun, ss, daysAfterFullMoon, rareYear, rareCandidates, rarePick, rareForDemo,
      RARE_KEYS, RARE_SPACING, RARE_PAUSE, RARE_TEXTS  };`,
  );
  return fn(ST, lerp, norm, cross, limit, H, LIGHT_STATES, FILM, globalThis);
};

const M = openPlanner();

// A helper deterministic generator for simulating a year
const lcg = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function simulateYear(
  seed,
  { ecoState = null, stormWeight = 0.12, turbidityFixed = null, intro = false, hostDays = new Set() } = {},
) {
  const rnd = lcg(seed * 9973 + 17),
    e = ecoState ? ecoState() : M.ECO0(),
    storedMemory = { last: {}, lastAny: -1e9 },
    counts = { spawning: 0, glow: 0, whale: 0 },
    recordings = [];
  let concurrency = 0,
    badConditions = 0,
    pauseBroken = 0,
    lastDay = -1e9;
  const year0 = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));

  for (let d = 0; d < 365; d++) {
    const dayDate = new Date(+year0 + d * 864e5),
      nightDate = new Date(Date.UTC(dayDate.getUTCFullYear(), dayDate.getUTCMonth(), dayDate.getUTCDate(), 23, 30, 0));
    const storminess = rnd() < stormWeight ? 0.55 + rnd() * 0.4 : rnd() * 0.18;
    const clouds = storminess > 0.4 ? 0.85 : rnd() * 0.45;
    if (!ecoState) {
      e.care = 1;
      e.s = Math.max(e.s, 0.7);
      M.ecoStep(e, { sv: 0.9 - 0.5 * clouds, storminess, clownfish: true, year: M.rareYear(dayDate), day: 60 + d }, 1);
    }
    const turbidity = turbidityFixed ?? e.turbidity;
    const isGuest = hostDays.has(d);
    let perDay = 0;

    // Evaluate both a day and a night visit on the given day (like a player who looks in by day and in the evening)
    for (const [time, isNight] of [
      [dayDate, false],
      [nightDate, true],
    ]) {
      const dayNo = Math.round(Date.UTC(time.getUTCFullYear(), time.getUTCMonth(), time.getUTCDate()) / 864e5);
      const moonOf = M.moon(time);
      const state = {
        t: time,
        dayNumber: dayNo,
        daysOf: 60 + d,
        night: isNight ? 1 : 0,
        clouds,
        storminess,
        k: e.k,
        p: e.p,
        turbidity,
        kh: e.kh,
        neglect: e.neglect,
        year: M.rareYear(time),
        moon: moonOf,
        intro,
        host: isGuest,
        trouble: false,
        active: perDay > 0,
      };
      const k = M.rarePick(state, storedMemory, rnd);
      if (k) {
        if (perDay > 0 || isGuest || intro) concurrency++;
        if (dayNo - lastDay < M.RARE_PAUSE) pauseBroken++;
        // Check that every event is ecologically valid
        if (k == 'spawning') {
          const afterFull = M.daysAfterFullMoon(time);
          if (
            !isNight ||
            afterFull < 1 ||
            afterFull > 4 ||
            state.k < 0.55 ||
            storminess >= 0.38 ||
            time.getMonth() < 4 ||
            time.getMonth() > 6
          )
            badConditions++;
        } else if (k == 'glow') {
          if (!isNight || moonOf.phase >= 0.36 || state.p < 0.35 || storminess >= 0.42) badConditions++;
        } else if (k == 'whale') {
          if (state.year >= 0.38 || turbidity >= 0.42 || storminess >= 0.48) badConditions++;
        }
        perDay++;
        counts[k]++;
        storedMemory.last[k] = dayNo;
        storedMemory.lastAny = dayNo;
        lastDay = dayNo;
        recordings.push({ day: d, k, date: time.toISOString().slice(0, 10), phase: +moonOf.phase.toFixed(2) });
      }
    }
  }
  return { counts, recordings, concurrency, badConditions, pauseBroken };
}

// 5 simulated years (1825 days) on a healthy reef
const years = [1, 2, 3, 4, 5].map((s) => simulateYear(s));
const averageOf = (k) => years.reduce((a, r) => a + r.counts[k], 0) / years.length;
const rangeText = (k) => `${Math.min(...years.map((r) => r.counts[k]))}–${Math.max(...years.map((r) => r.counts[k]))}`;

over(
  'coral spawning once a year after the full moon (365 days × 5)',
  years.every((r) => r.counts.spawning === 1),
  `a year ${rangeText('spawning')} (${years[0].recordings
    .filter((z) => z.k == 'spawning')
    .map((z) => z.date)
    .join(', ')})`,
);
over(
  'the glowing night rarely over the year (365 days × 5)',
  averageOf('glow') >= 2 && averageOf('glow') <= 10 && years.every((r) => r.counts.glow >= 1 && r.counts.glow <= 12),
  `average ${averageOf('glow').toFixed(1)}/year (range ${rangeText('glow')})`,
);
over(
  'the whale song rarely in the migration season (365 days × 5)',
  averageOf('whale') >= 2 &&
    averageOf('whale') <= 10 &&
    years.every((r) => r.counts.whale >= 1 && r.counts.whale <= 12),
  `average ${averageOf('whale').toFixed(1)}/year (range ${rangeText('whale')})`,
);
over(
  'never two large events at once and the gap is kept',
  years.every((r) => r.concurrency === 0 && r.pauseBroken === 0),
  `overlaps ${years.reduce((a, r) => a + r.concurrency, 0)}, pause ${years.reduce((a, r) => a + r.pauseBroken, 0)}`,
);
over(
  'every start matches the state of the reef, the moon, the season and the weather',
  years.every((r) => r.badConditions === 0),
  `violations ${years.reduce((a, r) => a + r.badConditions, 0)}`,
);

// Tests of causes: sick corals, poor plankton, murky stormy water, the intro and a guest
const sick = simulateYear(1, {
  ecoState: () => ({ ...M.ECO0(), k: 0.25, p: 0.15, turbidity: 0.1, kh: 0, neglect: 0.6 }),
});
over(
  'weakened corals do not spawn and poor water does not glow',
  sick.counts.spawning === 0 && sick.counts.glow === 0,
  JSON.stringify(sick.counts),
);
const turbid = simulateYear(1, { stormWeight: 0.95, turbidityFixed: 0.85 });
over(
  'rare events do not happen in murky stormy water',
  turbid.counts.spawning === 0 && turbid.counts.glow === 0 && turbid.counts.whale === 0,
  JSON.stringify(turbid.counts),
);
const inIntro = simulateYear(1, { intro: true });
over(
  'no rare event starts during the intro',
  inIntro.counts.spawning === 0 && inIntro.counts.glow === 0 && inIntro.counts.whale === 0,
  JSON.stringify(inIntro.counts),
);
const withGuests = simulateYear(1, { hostDays: new Set(Array.from({ length: 365 }, (_, i) => i)) });
over(
  'when a manta or a turtle is on the reef, a second large event does not happen',
  withGuests.counts.spawning === 0 && withGuests.counts.glow === 0 && withGuests.counts.whale === 0,
  JSON.stringify(withGuests.counts),
);

// Translation of the coral spawning shader to WGSL (WebGPU) without a browser
{
  const glslToWgsl = new Function(`${wgslSrc}; return glslToWgsl;`)();
  // take the shaders from the source: only prog(...) calls with the real shared pieces
  const shaderSpawning = () => {
    const src = read('src/coral-spawning.js'),
      calling = src.slice(src.indexOf('const pSpawning = prog('), src.indexOf('let spawningReady'));
    return new Function(`${glslCommonSrc};${FILM_SRC};let v;const prog=(a,b)=>(v=[a,b]);${calling};return v;`)();
  };
  let okWgsl = true,
    err = '';
  try {
    const r = glslToWgsl(...shaderSpawning());
    if (!r.vs || !r.fs) throw Error('empty WGSL');
  } catch (e) {
    okWgsl = false;
    err = e.message;
  }
  over('the coral spawning shader translates cleanly to WGSL for WebGPU', okWgsl, err);
}

// Texts cs/en together
over(
  'visible texts have cs and en for all 3 events',
  ['cs', 'en'].every((j) => M.RARE_TEXTS[j] && M.RARE_KEYS.every((k) => M.RARE_TEXTS[j].events[k]?.title)),
  Object.keys(M.RARE_TEXTS).join(', '),
);

// ---- 2. The whole built reef without drawing (tests/live-reef.mjs)
const step10 = `const dt=1/60,step=(s)=>{for(let i=0;i<s*60;i++){T+=dt;TK+=dt;lifeStep(dt);if(i%1200===0)rareSchedule()}};`;

const [demoDay, demoNight, demoIntro, urlSpawning, urlGlow, urlWhale] = await Promise.all([
  // A demo visitor by day for 10 minutes (600 s)
  launchBeside(
    'time=2026-12-26T11:30:00&clouds=0&days=60&panel=1',
    `{INTRO=false;let saw=[];rareSchedule();${step10}
     for(let m=0;m<10;m++){step(60);if(RARE&&!saw.includes(RARE.k))saw.push(RARE.k)}
     window.OUT_DIR={saw,diary:RARE_DIARY.map(z=>z.k)}}`,
    { seed: 1 },
  ),
  // A demo visitor at night for 10 minutes (600 s)
  launchBeside(
    'time=2027-01-07T23:30:00&clouds=0&days=60&panel=1',
    `{INTRO=false;let saw=[];rareSchedule();${step10}
     for(let m=0;m<10;m++){step(60);if(RARE&&!saw.includes(RARE.k))saw.push(RARE.k)}
     window.OUT_DIR={saw,diary:RARE_DIARY.map(z=>z.k)}}`,
    { seed: 2 },
  ),
  // During the intro nothing starts even in 10 minutes
  launchBeside(
    'time=2026-12-26T11:30:00&clouds=0&days=60&intro=1',
    `{rareSchedule();${step10}
     let seen=false;for(let m=0;m<10;m++){step(60);if(RARE)seen=true}
     window.OUT_DIR={seen,diary:RARE_DIARY.length}}`,
    { seed: 3 },
  ),
  // Direct address #spawning
  launchBeside(
    'time=2026-06-01T23:30:00&clouds=0&days=60&panel=1&rare=spawning',
    `{rareSchedule();for(let i=0;i<180;i++){T+=1/60;lifeStep(1/60)}
     nb=0;rarePoints();
     window.OUT_DIR={k:RARE&&RARE.k,spawning:SPAWNING,points:(spawningCreate(),spawningReady),log:RARE_DIARY.length,seen:!!RARE_SEEN.spawning,
       atlas:ATLAS_ALL.some(a=>a.k=='v_spawning')}}`,
    { seed: 4 },
  ),
  // Direct address #glow
  launchBeside(
    'time=2027-01-07T23:30:00&clouds=0&days=60&panel=1&rare=glow',
    `{rareSchedule();for(let i=0;i<300;i++){T+=1/60;lifeStep(1/60)}
     nb=0;rarePoints();
     window.OUT_DIR={k:RARE&&RARE.k,power:rarePower('glow'),points:nb,log:RARE_DIARY.length,seen:!!RARE_SEEN.glow,
       atlas:ATLAS_ALL.some(a=>a.k=='v_glow')}}`,
    { seed: 5 },
  ),
  // Direct address #whale
  launchBeside(
    'time=2026-12-26T11:30:00&clouds=0&days=60&panel=1&rare=whale',
    `{rareSchedule();for(let i=0;i<180;i++){T+=1/60;lifeStep(1/60)}
     window.OUT_DIR={k:RARE&&RARE.k,power:rarePower('whale'),log:RARE_DIARY.length,seen:!!RARE_SEEN.whale,
       atlas:ATLAS_ALL.some(a=>a.k=='v_whale')}}`,
    { seed: 6 },
  ),
]);
// An old saved state without ST.rare loads safely (on the main thread because of a function in localStorage)
const oldSave = await launchReef(
  'panel=1',
  `{window.OUT_DIR={days:ST.days,k:ECO.k,ok:typeof rareSchedule=='function'}}`,
  {
    seed: 7,
    window: {
      localStorage: {
        getItem: (k) => (k == 'utes' ? JSON.stringify({ days: 42, day: '2026-12-20', first: false }) : null),
        setItem() {},
        removeItem() {},
      },
    },
  },
);

over(
  'a demo visitor (day, 10 min) sees at least one rare event',
  demoDay.diary.length >= 1,
  demoDay.diary.join(', ') || 'none',
);
over(
  'a demo visitor (night, 10 min) sees at least one rare event',
  demoNight.diary.length >= 1,
  demoNight.diary.join(', ') || 'none',
);
over('nothing starts on a live reef during the intro', !demoIntro.seen && demoIntro.diary === 0);
over(
  'the address #spawning starts spawning, draws the eggs, writes to the log and the Atlas',
  urlSpawning.k == 'spawning' &&
    urlSpawning.spawning > 0.5 &&
    urlSpawning.points > 50 &&
    urlSpawning.log >= 1 &&
    urlSpawning.seen &&
    urlSpawning.atlas,
  `SPAWNING=${urlSpawning.spawning.toFixed(2)}, points=${urlSpawning.points}`,
);
over(
  'the address #glow starts the glowing night, lights the plankton, writes to the log and the Atlas',
  urlGlow.k == 'glow' &&
    urlGlow.power > 0.5 &&
    urlGlow.points > 10 &&
    urlGlow.log >= 1 &&
    urlGlow.seen &&
    urlGlow.atlas,
  `power=${urlGlow.power.toFixed(2)}, points=${urlGlow.points}`,
);
over(
  'the address #whale starts the whale song, writes to the log and the Atlas',
  urlWhale.k == 'whale' && urlWhale.power > 0.5 && urlWhale.log >= 1 && urlWhale.seen && urlWhale.atlas,
  `power=${urlWhale.power.toFixed(2)}`,
);
over(
  'old saved progress without ST.rare loads without a loss',
  oldSave.days === 42 && oldSave.ok,
  `days=${oldSave.days}`,
);

process.exit(errorCount ? 1 : 0);
