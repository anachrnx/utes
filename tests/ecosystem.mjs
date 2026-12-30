// Checks the model of species abundance and the needs of animals: node tests/ecosystem.mjs
// First it runs the real src/ecosystem.js without a browser. It watches that nothing dies out or overgrows, that the reef returns after a swing
// and that progress saved by an older version loads. Then it lets a whole reef live (tests/live-reef.mjs) and watches that the needs
// really decide and that the number of hunts and cleanings stays as it was.
// When something from the second part fails, it prints the addresses of the reefs where it happened.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launchBeside } from './live-reef.mjs';
import { repro } from './repro.mjs';
const dir = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(dir, '../src/ecosystem.js'), 'utf8');
const srcDisturbances = fs.readFileSync(path.join(dir, '../src/disturbances.js'), 'utf8');
const open = (ST, PREVIEW = false) =>
  new Function(
    'ST',
    'PREVIEW',
    `let DAYS=ST.days,STORM=0,TROUBLE=null;const NOW=()=>new Date(2026,11,27),WEATHER={clouds:0,rain:0},H=new Map(),saveState=()=>{},
    addEventListener=()=>{},document={addEventListener(){}};
    let CORAL_LOSS=0,growthDay=DAYS,COLLISION_FIELD=[];const CORAL_LOSS_MAX=40,growth=()=>{growthDay=DAYS},GET_COLLISION_FIELD=()=>[];
    ${src};
    ${srcDisturbances};
    return {ecoHistory,ecoEvent,ecoCauses,ecoHistorySample,history:ECO_HIST,ECO0,ecoStep,ecoLoad,ecoSave,ecoInput,ecoAlgae,eco:()=>ECO,DISTURBANCE_ORDER,disturbanceAdd,disturbanceExplanation,disturbanceCompareState,disturbanceComparison,disturbanceLaunch,disturbanceTimelineMarkers}`,
  )(ST, PREVIEW);
const V = { sv: 0.8, storminess: 0, clownfish: true, day: 200 },
  PREDATORS = ['groupers', 'lionfishes', 'morays', 'jacks'],
  PREY = ['c', 'a', 'h', 'b'];
const { ECO0, ecoStep, ecoAlgae, DISTURBANCE_ORDER, disturbanceAdd, disturbanceExplanation, disturbanceCompareState } =
  open({
    days: 200,
  });
let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const sand = (n) =>
  Object.entries(n)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(', ');
// the days run with care: fish are full and neglect is zero
const without = (e, days, v = V, careLevel = true, f = () => {}) => {
  for (let i = 0; i < days; i++) {
    if (careLevel) {
      e.care = 1;
      e.s = Math.max(e.s, 0.7);
    }
    ecoStep(e, v, 1);
    f(e, i);
  }
  return e;
};
{
  const m = { min: 9, max: 0 };
  const e = without(ECO0(), 800, V, true, (e) => {
    for (const x of Object.values(e.n)) {
      m.min = Math.min(m.min, x);
      m.max = Math.max(m.max, x);
    }
  });
  over('800 days with care keep the balance', m.min > 0.7 && m.max < 1.3, sand(e.n));
}
{
  const e = without(ECO0(), 300, { ...V, day: 10 });
  over(
    'without predators the prey overgrows',
    PREY.slice(0, 3).every((k) => e.n[k] > 1.2),
    sand(e.n),
  );
  const f = without(e, 300);
  over(
    'with predators it settles again',
    PREY.every((k) => f.n[k] < 1.2 && f.n[k] > 0.7),
    sand(f.n),
  );
}
{
  const e = ECO0();
  for (const k of PREY) e.n[k] = 0.1;
  let d = 0;
  without(e, 200, V, true, (e, i) => {
    if (!d && e.n.c > 0.7 && e.n.a > 0.7) d = i + 1;
  });
  over('fished-out schools return', d > 5 && d < 120, `in ${d} days to 70%`);
}
{
  const e = ECO0();
  for (const k of PREDATORS) e.n[k] = 0.08;
  without(e, 300);
  over(
    'predators return',
    PREDATORS.every((k) => e.n[k] > 0.7),
    sand(e.n),
  );
}
{
  const e = without(ECO0(), 120, V, false);
  over(
    'a neglected reef weakens but does not die out',
    Object.values(e.n).every((x) => x >= 0.08 && x < 0.9),
    sand(e.n),
  );
  without(e, 200);
  over(
    'it recovers when care returns',
    Object.values(e.n).every((x) => x > 0.65),
    sand(e.n),
  );
}
{
  const { n, bleach, disturbances, disturbanceLog, ...old } = ECO0();
  const ST = { days: 60, eco: old, ecoT: +new Date(2026, 11, 26) },
    u = open(ST);
  u.ecoLoad();
  over(
    'an old saved reef loads',
    Object.values(u.eco().n).every((x) => x > 0.9 && x < 1.1) && !u.eco().bleach && !u.eco().disturbances.length,
    sand(u.eco().n),
  );
  u.eco().n.c = 0.5;
  u.ecoSave();
  ST.eco = JSON.parse(JSON.stringify(ST.eco));
  const w = open(ST);
  w.ecoLoad();
  over('the abundance of species is saved', Math.abs(w.eco().n.c - 0.5) < 0.05, sand(w.eco().n));
  ST.eco.n = { c: 'x', a: 99, groupers: null };
  ST.eco.disturbances = [
    { type: 'nonsense', power: 5 },
    { type: 'warming', power: 'x', t: -2, duration: 999 },
  ];
  const q = open(ST);
  q.ecoLoad();
  over(
    'a damaged record does not matter',
    Object.values(q.eco().n).every((x) => x >= 0.08 && x <= 1.6) &&
      q.eco().disturbances.length == 1 &&
      q.eco().disturbances[0].power <= 1,
    sand(q.eco().n),
  );
}
// ---------- disturbances of the reef: the direction of each, comparison, explanation and recovery after all at once
{
  const basis = (days) => without(ECO0(), days, V, true);
  const launch = (type, days, power = 0.9) => {
    const e = ECO0();
    disturbanceAdd(e, type, power, 200);
    without(e, days, V, true);
    return e;
  };
  {
    const b = basis(10),
      e = launch('warming', 10);
    over(
      'warming: corals bleach and weaken, algae grow',
      e.bleach > 0.55 && e.k < b.k - 0.18 && ecoAlgae(e) > ecoAlgae(b) + 0.06,
      `bleach ${e.bleach.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, r ${ecoAlgae(e).toFixed(2)} vs ${ecoAlgae(b).toFixed(2)}`,
    );
  }
  {
    const b = basis(14),
      e = launch('grazers', 14);
    over(
      'fishing out grazers: algae overgrow and corals weaken',
      e.n.b < 0.35 && ecoAlgae(e) > ecoAlgae(b) + 0.08 && e.k < b.k - 0.03,
      `b ${e.n.b.toFixed(2)}, r ${ecoAlgae(e).toFixed(2)} vs ${ecoAlgae(b).toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const b = basis(18),
      e = launch('predators', 18);
    over(
      'hunting predators: prey grows above the usual state',
      PREDATORS.every((k) => e.n[k] < 0.35) && PREY.slice(0, 3).every((k) => e.n[k] > b.n[k] + 0.06),
      sand(e.n),
    );
  }
  {
    const b = basis(9),
      e = launch('nutrients', 9);
    over(
      'nutrient runoff: plankton and algae bloom, the water gets murky',
      e.z > b.z + 0.15 && e.p > b.p + 0.25 && ecoAlgae(e) > ecoAlgae(b) + 0.06 && e.turbidity > 0.3,
      `z ${e.z.toFixed(2)}, p ${e.p.toFixed(2)}, r ${ecoAlgae(e).toFixed(2)}, turbidity ${e.turbidity.toFixed(2)}`,
    );
  }
  {
    const b = basis(2),
      e = launch('storm', 2);
    over(
      'storm: raises turbidity and nutrients and weakens corals',
      e.turbidity > 0.3 && e.z > b.z + 0.05 && e.k < b.k - 0.02,
      `turbidity ${e.turbidity.toFixed(2)}, z ${e.z.toFixed(2)} vs ${b.z.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const b = basis(6),
      e = launch('starfish', 6);
    over('starfish: weakens corals', e.k < b.k - 0.06, `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`);
  }
  {
    const b = basis(6),
      e = launch('net', 6);
    over(
      'net: weakens corals and fish',
      e.k < b.k - 0.04 && e.h < b.h - 0.04 && e.n.c < b.n.c,
      `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, h ${e.h.toFixed(2)} vs ${b.h.toFixed(2)}`,
    );
  }
  {
    const b = basis(7),
      e = launch('bottle', 7);
    over(
      'bottle: weakens corals and adds a few nutrients',
      e.k < b.k - 0.03 && e.z > b.z + 0.02,
      `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, z ${e.z.toFixed(2)} vs ${b.z.toFixed(2)}`,
    );
  }
  {
    const b = basis(4),
      e = launch('silt', 4);
    over(
      'silt: makes the water murky, settles on the reef and weakens corals',
      e.kh > 0.35 && e.hl > 0.45 && e.k < b.k - 0.04,
      `kh ${e.kh.toFixed(2)}, hl ${e.hl.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const e = ECO0();
    for (const type of DISTURBANCE_ORDER) disturbanceAdd(e, type, 1, 200);
    let minimum = 9;
    without(e, 28, V, true, (s) => {
      for (const x of Object.values(s.n)) minimum = Math.min(minimum, x);
    });
    without(e, 260, V, true, (s) => {
      for (const x of Object.values(s.n)) minimum = Math.min(minimum, x);
    });
    over(
      'after all disturbances at once the reef recovers with care and no species dies out',
      minimum >= 0.08 &&
        !e.disturbances.length &&
        e.bleach < 0.02 &&
        e.turbidity < 0.02 &&
        e.hl < 0.05 &&
        e.k > 0.78 &&
        ecoAlgae(e) < 0.42 &&
        Object.values(e.n).every((x) => x > 0.7),
      `min ${minimum.toFixed(2)}, k ${e.k.toFixed(2)}, r ${ecoAlgae(e).toFixed(2)}, bleach ${e.bleach.toFixed(2)}, ${sand(e.n)}`,
    );
  }
  {
    // the sentence inflects the disturbance ("Po odlovu dravců"), so the stem of the word is looked for, not the exact title; a new disturbance has to have its own here
    const STEMS = {
      warming: /oteplení/i,
      grazers: /býložravc/i,
      predators: /dravc/i,
      nutrients: /splach\S* živin/i,
      storm: /bouřk/i,
      starfish: /trnová koruna/i,
      net: /síť/i,
      bottle: /lahev/i,
      silt: /hlína/i,
    };
    const insert = DISTURBANCE_ORDER.every((type) => {
      const e = ECO0();
      disturbanceAdd(e, type, 0.8, 200);
      const v = disturbanceExplanation(e);
      return v.causes.some((p) => p.type == type) && !!STEMS[type] && STEMS[type].test(v.text);
    });
    over('the explanation names every disturbance as a cause', insert && disturbanceExplanation(ECO0()).text === '');
  }
  {
    const ST = { days: 200 },
      u = open(ST);
    u.disturbanceLaunch('warming', 0.9);
    const input = u.ecoInput();
    const fingerprint = JSON.stringify(u.eco());
    const sr = u.disturbanceComparison(14),
      ps = u.disturbanceCompareState(u.eco(), 14, V, true);
    over(
      'the comparison without the disturbance does not touch the live reef and shows the difference',
      input.warmth > 0 &&
        JSON.stringify(u.eco()) === fingerprint &&
        sr.forecast.difference.corals < -0.15 &&
        ps.difference.bleaching > 0.3,
      `Δk ${sr.forecast.difference.corals.toFixed(2)}, Δbel ${ps.difference.bleaching.toFixed(2)}`,
    );
    u.ecoSave();
    const u2 = open({ days: 200, eco: JSON.parse(JSON.stringify(ST.eco)), ecoT: ST.ecoT });
    u2.ecoLoad();
    over(
      'an active disturbance is saved and goes on after loading',
      u2.eco().disturbances.length == 1 && u2.eco().disturbances[0].type == 'warming',
      JSON.stringify(u2.eco().disturbances),
    );
  }
}

{
  const u = open({ days: 800 });
  for (let d = 0; d <= 800; d += d < 14 ? 0.25 : 1) {
    u.history.t = d;
    u.ecoHistorySample(true);
  }
  u.ecoEvent('hunt', 'moray', 'yellowTang', [1, 2, 3], 0.9);
  u.ecoEvent('visitor', 'turtle', '', null, 0.8);
  const all = u.ecoHistory(0, 800),
    moray = u.ecoHistory(0, 800, 'moray');
  over(
    'a history of 800 days stays under 200 kB',
    JSON.stringify(u.history).length < 200000,
    `${u.history.v.length} samples, ${JSON.stringify(u.history).length} characters`,
  );
  over(
    'events and values can be read by time and by creature',
    all.events.length == 2 &&
      moray.events.length == 1 &&
      moray.events[0][1] == 'hunt' &&
      moray.species.samples.length == all.samples.length,
  );
  const e = u.eco(),
    a = u.ecoCauses(e, V),
    originally = a.plankton.nutrients;
  e.z = 0.2;
  const b = u.ecoCauses(e, V);
  over(
    'the cause of plankton is recomputed by nutrients',
    b.plankton.nutrients != originally,
    `${originally.toFixed(3)} → ${b.plankton.nutrients.toFixed(3)}`,
  );
  // the explanation has to point where the corals really go
  const z = u.eco(),
    k0 = z.k,
    target = u.ecoCauses(z, V).corals.target;
  u.ecoStep(z, V, 0.05);
  over(
    'the target of corals in the explanation matches the real development',
    target > 0.3 && Math.sign(z.k - k0) == Math.sign(target - k0),
    `target ${target.toFixed(2)}, ${k0.toFixed(3)} → ${z.k.toFixed(3)}`,
  );
  const ST = { days: 40, eco: ECO0(), ecoHistory: { t: 'bad', v: [{ nope: true }], u: 'bad' } };
  const damaged = open(ST);
  damaged.ecoLoad();
  over('a damaged history does not prevent the reef from loading', damaged.eco().r.length == 12);
}

// ---------- needs on a live reef
// the parts run in parallel but are always printed in the same order
const parts = [],
  cast = (f) => {
    const write = [],
      reefs = new Set();
    parts.push(
      f(
        (...x) => write.push(x),
        (code, seed = 1, address = DAY60) => {
          reefs.add(repro({ address, seed }));
          return live(code, seed, address);
        },
      ).then(() => ({ write, reefs })),
    );
  };
const DAY60 = 'state=0&days=60',
  SHARED = `INTRO=false;
  const dt=1/60,step=(s,f)=>{for(let i=0;i<s*60;i++){T+=dt;TK+=dt;lifeStep(dt);if(f&&f(i)===false)return i/60}return s},
    everyone=()=>[...FISH,...SCHOOLS.flatMap((h)=>h.F),...(MORAY?[MORAY]:[])],
    fishes=()=>FISH.filter((F)=>['yellowTang','blueTang','butterflyfish'].includes(F.n)&&!F.leaving),
    calmDown=()=>{huntStep=()=>{};morayLurks=()=>false;actionT=calmT=chaseT=1e9},
    setNeeds=(F,o)=>Object.assign(F.needState,{hunger:0,fear:0,tiredness:0,parasites:0,loneliness:0,wants:'',holds:0,t:0},o);
  `,
  live = (code, seed = 1, address = DAY60) => launchBeside(address, `{${SHARED}${code}}`, { seed }),
  SEEDS = [1, 2, 3],
  // comparing needs takes more seeds: with three seeds (9 fish) it came out as 29 s against 32 s by chance in the quiet mode, although the average of 60 fish is 30 s against 53 s
  SEEDS_HUNGER = Array.from({ length: 20 }, (_, i) => i + 1),
  // shelter and sleep: three seeds give only 9 and 6 fish and the result jumped around the threshold (4 of 6), with 24 seeds it is 42 of 48
  // about 84% of fish hide (48 seeds, 144 fish); of 36 fish it was by chance as few as 25, so the sample is doubled and the limit is the same
  SEEDS_COVER = Array.from({ length: 24 }, (_, i) => i + 1),
  average = (a) => a.reduce((x, y) => x + y, 0) / a.length;
cast(async (over, live) => {
  const o = await live(`step(5);const wrong=[],kinds=new Set();
    step(120,(i)=>{if(i%30)return;for(const F of everyone()){const q=needsOf(F);kinds.add(F.eel?'moray':F.n);
      if(!NEED_STATES.includes(q.state)||!NEED_REASONS.includes(q.reason)||!['hunger','fear','tiredness','parasites'].every((k)=>k in q.needs)||
        !Object.values(q.needs).every((v)=>v>=0&&v<=1))wrong.push([F.n,q])}});
    const K=CORALS.map(conditions);
    window.OUT_DIR={wrong:wrong.slice(0,3),kinds:[...kinds],corals:K.length,
      coralSpot:K.every((k)=>['health','light','algae','growth'].every((j)=>k[j]>=0&&k[j]<=1))}`);
  over(
    'every animal gives needs, a state and a reason',
    !o.wrong.length && o.kinds.length > 9,
    o.wrong.length ? JSON.stringify(o.wrong) : o.kinds.join(', '),
  );
  over('corals and the anemone give conditions', o.coralSpot && o.corals > 0, `${o.corals} corals`);
});
cast(async (over, live) => {
  // the same fish on the same reef, once hungry and once full: how soon it eats the first bite
  const period = async (hunger, seed) =>
    live(
      `calmDown();step(3);const R=fishes(),d=R.map(()=>90);
      for(const F of R)setNeeds(F,{hunger:${hunger}});
      const t0=T;step(90,()=>R.forEach((F,i)=>{if(F.needState.hunger<${hunger}-0.1&&d[i]==90)d[i]=T-t0;F.needState.hunger=${hunger}}));
      window.OUT_DIR=d`,
      seed,
    );
  const h = [],
    s = [];
  for (const [a, b] of await Promise.all(SEEDS_HUNGER.map((k) => Promise.all([period(0.95, k), period(0.25, k)])))) {
    h.push(...a);
    s.push(...b);
  }
  over(
    'a hungry fish goes for food earlier than a full one',
    average(h) < average(s) * 0.8,
    `${average(h).toFixed(0)} s against ${average(s).toFixed(0)} s (${h.length} fish)`,
  );
});
cast(async (over, live) => {
  let n = 0,
    cover = 0,
    immediately = 0,
    after = 0;
  for (const o of await Promise.all(
    SEEDS_COVER.map((k) =>
      live(
        `calmDown();step(3);const R=fishes();
      for(const F of R){setNeeds(F,{hunger:1,tiredness:1,parasites:1});frighten(F,1)}
      const immediately=R.filter((F)=>needsOf(F).state=='flee'&&needsOf(F).reason=='predator').length,v=new Set();
      step(40,()=>{for(const F of R)if(F.shelterSpot&&F.shelterSpot.arrived&&F.needState.state=='cover')v.add(F)});
      step(60);window.OUT_DIR={n:R.length,immediately,cover:v.size,after:R.filter((F)=>F.needState.wants=='fear').length}`,
        k,
      ),
    ),
  )) {
    n += o.n;
    cover += o.cover;
    immediately += o.immediately;
    after += o.after;
  }
  over('danger overrides everything else right away', immediately == n, `${immediately} of ${n}`);
  over('a frightened fish hides', cover >= n * 0.7, `${cover} of ${n}`);
  over('the fear goes away again', !after, `afraid ${after}`);
});
cast(async (over, live) => {
  let n = 0,
    sleeps = 0,
    fresh = 0;
  for (const o of await Promise.all(
    SEEDS_COVER.map((k) =>
      live(
        `calmDown();step(3);const R=fishes(),v=new Set(),w=new Set();
      R.forEach((F,i)=>setNeeds(F,{tiredness:i%2?0:0.95}));
      step(60,()=>{R.forEach((F,i)=>{if(F.sleeps>0.5&&F.needState.state=='sleep')(i%2?w:v).add(F)})});
      window.OUT_DIR={n:R.filter((F,i)=>!(i%2)).length,sleeps:v.size,fresh:w.size}`,
        k,
      ),
    ),
  )) {
    n += o.n;
    sleeps += o.sleeps;
    fresh += o.fresh;
  }
  over(
    'a tired fish falls asleep even by day, a rested one does not',
    sleeps >= n * 0.7 && !fresh,
    `${sleeps} of ${n}`,
  );
});
cast(async (over, live) => {
  const o = await live(
    `step(90);const s=(n)=>everyone().filter((F)=>(F.eel?'moray':F.n)==n).map((F)=>F.needState.state);
    window.OUT_DIR={day:[...s('yellowTang'),...s('blueTang')],night:s('flashlight')}`,
    1,
    'state=3&days=60',
  );
  over(
    'at night day fish sleep and night fish are awake',
    o.day.every((x) => x == 'sleep' || x == 'cover') && o.night.length && !o.night.includes('rest'),
    `${o.day} / ${[...new Set(o.night)]}`,
  );
});
cast(async (over, live) => {
  const o =
    await live(`const ch=(h)=>{const D=FISH.find((F)=>F.n=='grouper');setNeeds(D,{hunger:h});return huntAppetite(D)};
    step(3);const v=[ch(0.1),ch(0.5),ch(1)],n0=everyone().length;let minimum=1;
    step(300,(i)=>{for(const F of everyone()){F.needState.hunger=F.needState.parasites=1;minimum=Math.min(minimum,weakness(F))}});
    window.OUT_DIR={v,n0,n:everyone().length,minimum,counts:Object.values(ECO.n)}`);
  over(
    'a full predator does not hunt, a hungry one all the more',
    o.v[0] == 0 && o.v[1] > 0 && o.v[2] > o.v[1],
    o.v.map((x) => x.toFixed(1)).join(', '),
  );
  over(
    'nobody dies of hunger, they only slow down',
    o.minimum >= 0.85 && o.n >= o.n0 - 3 && o.counts.every((x) => x > 0.4),
    `animals ${o.n0} → ${o.n}`,
  );
});
cast(async (over, live) => {
  // twenty minutes of life: before the needs were introduced it was 14 hunts and 16 visits to the cleaner on average
  const V = await Promise.all(
    SEEDS.map((k) =>
      live(
        `const M=new Map();let l=null,c=null,hunt=0,cleaned=0,alter=0,jump=0,n=0,min=9,max=0;
      step(1200,(i)=>{if(HUNT&&HUNT!==l)hunt++;l=HUNT;if(CALM&&CALM!==c)cleaned++;c=CALM;
        if(i%60==0)for(const q in ECO.n){min=Math.min(min,ECO.n[q]);max=Math.max(max,ECO.n[q])}
        const zv=(F)=>{const s=F.needState.state,m=M.get(F);if(!m){M.set(F,{s,i,b:''});n++;return}
          if(m.s!==s){alter++;if(m.b===s&&i-m.i<60)jump++;m.b=m.s;m.s=s;m.i=i}};
        for(const F of FISH)zv(F);for(const h of SCHOOLS)for(const F of h.F)zv(F);if(MORAY)zv(MORAY)});
      window.OUT_DIR={hunt,cleaned,alter:alter/n/20,jump:jump/n/20,min,max}`,
        k,
      ),
    ),
  );
  const p = (k) => average(V.map((o) => o[k]));
  over('there are about as many hunts as before', p('hunt') >= 7 && p('hunt') <= 28, V.map((o) => o.hunt).join(', '));
  over(
    'there is about as much cleaning as before',
    p('cleaned') >= 8 && p('cleaned') <= 32,
    V.map((o) => o.cleaned).join(', '),
  );
  over(
    'the states do not jump back and forth',
    p('jump') < 0.05,
    `${p('jump').toFixed(3)} returns within a second per animal and minute, changes ${p('alter').toFixed(1)}`,
  );
  over(
    'a live reef keeps the abundance of species',
    V.every((o) => o.min > 0.4 && o.max < 1.3),
    `${Math.min(...V.map((o) => o.min)).toFixed(2)} to ${Math.max(...V.map((o) => o.max)).toFixed(2)}`,
  );
});
for (const c of parts) {
  const { write, reefs } = await c,
    front = errorCount;
  for (const x of write) over(...x);
  if (errorCount > front) for (const a of reefs) console.log(`  Repro: ${a}`);
}
process.exit(errorCount ? 1 : 0);
