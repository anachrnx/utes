// Checks that a reef with a seed is fully repeatable (src/random.js): node tests/random.mjs
// There must be no Math.random in src/, the streams are independent and #seed=n gives the same reef as seed n in tests/live-reef.mjs.
import fs from 'fs';
import { launchReef } from './live-reef.mjs';
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const wrong = fs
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
over('nothing in src/ draws random numbers outside src/random.js', !wrong.length, wrong.join(', '));

const code = (sound) => `INTRO=false;const z=rng('sound'),h=rng('surface');
  for(let i=0;i<300;i++){if(${sound})for(let j=0;j<7;j++){z();h()}T+=1/60;TK+=1/60;lifeStep(1/60)}
  window.OUT_DIR={fishes:JSON.stringify(FISH.map(F=>F.p)),sR,now:+NOW(),
    streams:['corals','weather','sound','rarity','surface'].map(j=>newStream(seedStream(j))()),
    average:(()=>{let s=0;const r=newStream(seedStream('sound'));for(let i=0;i<20000;i++)s+=r();return s/20000})()}`;
const D = 'state=0&days=60',
  a = await launchReef(D, code(false), { seed: 5 }),
  b = await launchReef(D + '&seed=5', code(true), { seed: 77 }), // the clock of the page is different, the address decides
  c = await launchReef(D, code(false), { seed: 6 });
over('#seed=5 gives the same reef as seed 5 in a test', a.fishes == b.fishes && a.sR == b.sR && a.now == b.now);
over('drawing sounds does not change the life of the reef', a.sR == b.sR && a.fishes == b.fishes);
over('another seed gives another reef', a.fishes != c.fishes);
over('every stream is different', new Set(a.streams).size == a.streams.length, a.streams.map((x) => x.toFixed(3)).join(', '));
over('the streams depend on the seed', a.streams.every((x, i) => x != c.streams[i]));
over('a stream is even', Math.abs(a.average - 0.5) < 0.01, a.average.toFixed(4));
process.exit(errorCount ? 1 : 0);
