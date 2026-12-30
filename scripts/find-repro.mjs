// Looks for the smallest scene in which fish behave badly and shrinks it: npm run lab:find -- --find=stuck --species=grouper
//   --find=stuck|depth|farther   stuck between corals, pushed into a coral, flying far from the place of the hunt
//   --limit=2.5                  from when it counts as a bug (s, cm, cm)      --count=400   how many random scenes to try
//   --from=1                     first seed of the search, the same number tries the same scenes
//   --save=tests/lab/13-x.json   writes the smallest scene as a test for tests/lab.mjs
//   --reef [--days=800]          instead of the lab looks for stuck fish on the whole reef (--count of seeds, 120 s each)
// Runs only in Node, without a picture. The result is an address for npm run dev.
import fs from 'fs';
import { launchReef, launchBeside } from '../tests/live-reef.mjs';
import { PROBE_CODE } from '../tests/stuck-probe.mjs';
import { DEV, repro } from '../tests/repro.mjs';
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d,
  SEARCH_FOR = o('find', 'stuck'),
  BOUNDS = { stuck: 2.5, depth: 1.5, farther: 150 },
  BOUND = +o('limit', BOUNDS[SEARCH_FOR]),
  SPECIES = o('species', SEARCH_FOR == 'farther' ? 'jack' : 'grouper'),
  START = +o('from', 1),
  startedAt = Date.now();
if (!BOUNDS[SEARCH_FOR]) throw Error('--find=' + Object.keys(BOUNDS).join('|'));

if (process.argv.includes('--reef')) {
  const address = `state=0&days=${o('days', 800)}`,
    V = await Promise.all(Array.from({ length: +o('count', 8) }, async (_, i) => ({ seed: START + i, v: await launchBeside(address, PROBE_CODE(120), { seed: START + i }) }))),
    E = V.flatMap(({ seed, v }) => v.all.top.map((e) => ({ ...e, seed }))).sort((a, b) => b.span - a.span);
  for (const e of E.slice(0, 5)) console.log(`${e.sp}/${e.state} stuck for ${e.dur} s without movement\n  ${repro({ address, seed: e.seed, jump: Math.max(0, e.from - 3), follow: e.number })}`);
  console.log(`${E.length ? '' : 'nothing found, '}${V.length} reefs, ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
  process.exit(0);
}

const LAB_CODE = `{
  const SEARCH_FOR=${JSON.stringify(SEARCH_FOR)},BOUND=${BOUND},SPECIES=${JSON.stringify(SPECIES)},HUNTS=!!ATTACK[SPECIES];
  let r=${START}*48271%2147483647;
  const n=()=>(r=r*16807%2147483647)/2147483647,z=(v)=>+v.toFixed(1),b=(...m)=>m.map((v)=>z((n()*2-1)*v)).join();
  const SHAPES=['coral',...Object.keys(TV)].filter((t)=>t!='anemone');
  const address=(s)=>'lab=fish:'+SPECIES+(SEARCH_FOR=='farther'?'+fish:butterflyfish':'')+(s.K.length?'&coral='+s.K.map((k)=>k.t+'@'+k.p).join('+'):'')+(SEARCH_FOR=='farther'&&HUNTS?'&state=hunt':'')+'&start='+s.a+(SEARCH_FOR=='farther'?'':'&target='+s.c)+'&seed='+s.seed;
  // how badly it ended and when it first crossed the limit
  const tryIt=(s)=>{
    LAB.build(address(s));
    const F=LAB.all().find((f)=>f.n==SPECIES),o=[-5.5,-2.5,0];
    let best=0,when=0;
    for(let i=0;i<s.seconds*60;i++){
      LAB.step(false);
      if(i%6) continue;
      if(!F.p.every(isFinite)) return {best:1e9,when:i/60};
      const m=LAB.measurement(F),v=SEARCH_FOR=='stuck'?m.stuck:SEARCH_FOR=='depth'?m.depth:dist(F.p,o);
      if(v>best) best=v;
      if(!when&&v>BOUND) when=i/60;
    }
    return {best,when};
  };
  const randomScene=()=>({K:SEARCH_FOR=='farther'?[]:Array.from({length:2+Math.floor(n()*3)},()=>({t:SHAPES[Math.floor(n()*SHAPES.length)],p:b(1.6,0.8,0.8)})),
    a:SEARCH_FOR=='farther'?b(2,1,1):z(-2.5-n())+','+b(1,0.6),c:z(2.5+n())+','+b(1,0.6),seed:1+Math.floor(n()*999),seconds:25});
  let bestCase=null,tried=0,found=0;
  for(;tried<${+o('count', 400)};tried++){
    const s=randomScene(),v=tryIt(s);
    if(v.best<=BOUND) continue;
    found++;
    if(!bestCase||s.K.length<bestCase.s.K.length||(s.K.length==bestCase.s.K.length&&v.best>bestCase.v.best)) bestCase={s,v};
    if(found>=5) {tried++;break}
  }
  // shrinking: tries to remove corals, round numbers and shorten the time as long as the bug stays
  if(bestCase){
    let change=true;
    const trySmaller=(s)=>{const v=tryIt(s);if(v.best>BOUND){bestCase={s,v};return change=true}return false};
    while(change){
      change=false;
      for(let i=bestCase.s.K.length-1;i>=0&&bestCase.s.K.length;i--) if(trySmaller({...bestCase.s,K:bestCase.s.K.filter((_,j)=>j!=i)})) break;
    }
    const wholeScene=(p)=>p.split(',').map((v)=>Math.round(v)).join(),zero=(p)=>p.split(',').map((v,i)=>i==0?v:0).join();
    for(const f of [zero,wholeScene]) for(const k of ['a','c']) if(f(bestCase.s[k])!=bestCase.s[k]) trySmaller({...bestCase.s,[k]:f(bestCase.s[k])});
    for(let i=0;i<bestCase.s.K.length;i++) for(const f of [zero,wholeScene]){const p=f(bestCase.s.K[i].p);if(p!=bestCase.s.K[i].p) trySmaller({...bestCase.s,K:bestCase.s.K.map((k,j)=>j==i?{...k,p}:k)})}
    if(bestCase.s.seed!=1) trySmaller({...bestCase.s,seed:1});
    const short={...bestCase.s,seconds:Math.ceil(bestCase.v.when)+2};
    if(short.seconds<bestCase.s.seconds) trySmaller(short);
  }
  window.OUT_DIR={tried,found,bestCase:bestCase&&{address:address(bestCase.s),seconds:bestCase.s.seconds,...bestCase.v}};
}`;
const V = await launchReef('lab=empty&seed=1', LAB_CODE),
  time = ((Date.now() - startedAt) / 1000).toFixed(1);
if (!V.bestCase) {
  console.log(`nothing found: ${V.tried} scenes (${SPECIES}, ${SEARCH_FOR} > ${BOUND}), ${time} s`);
  process.exit(0);
}
const { address, seconds, best, when } = V.bestCase;
console.log(`${SPECIES}: ${SEARCH_FOR} ${best.toFixed(1)} (limit ${BOUND}) in ${when.toFixed(1)} s; ${V.found} finds out of ${V.tried} scenes, ${time} s`);
console.log(`Repro: ${DEV}/#${address}&jump=${Math.max(0, when - 2).toFixed(1)}&debug=vectors,trail,hitbox`);
const trialRun = { title: `${SPECIES}: ${SEARCH_FOR} at most ${BOUND}`, address, seconds, bounds: { [SEARCH_FOR]: BOUND } };
if (o('save')) {
  fs.writeFileSync(o('save'), JSON.stringify(trialRun, null, 2) + '\n');
  console.log(o('save'));
} else console.log(JSON.stringify(trialRun));
