// Small tests of fish movement in the lab (src/lab.js): node tests/lab.mjs [part of the name]
// Every file tests/lab/*.json is one scene: an address (after #), how many seconds it runs and the limits it must not exceed:
//   stuck     longest time in seconds without movement when a fish should swim
//   depth     deepest push of the body into a coral or rock in cm
//   calm      highest speed at the end in cm/s (whether a fish slows down after an escape)
//   yMax      highest position, the surface is around 74
//   farther   largest distance from the centre of the scene in cm
//   arrived   at least how many times it swims to the target
//   captured  true/false, how the hunt ends
//   hunted    true: the hunt really started; playedOut true: and ended before the end of the scene
// knownBug: the number of an issue. The test should then fail; once it starts to pass, the test says so and the mark is deleted.
// All scenes run in one reef one after another and play out in under a second. Each can be opened in the browser: npm run dev and the address.
import fs from 'fs';
import { launchReef } from './live-reef.mjs';
import { DEV } from './repro.mjs';
const SCENES = fs
  .readdirSync('tests/lab')
  .filter((f) => f.endsWith('.json') && f.includes(process.argv[2] || ''))
  .map((f) => ({ f, ...JSON.parse(fs.readFileSync('tests/lab/' + f, 'utf8')) }));
const V = await launchReef(
  'lab=empty&seed=1',
  `window.OUT_DIR=${JSON.stringify(SCENES)}.map((s)=>{
    const run=()=>{
      const S=LAB.build(s.address),F=LAB.all(),n=Math.round(s.seconds*60),o=S.rock?[0,0,0]:[-5.5,-2.5,0];
      let farther=0,captured=false,hunted=!!HUNT;
      for(let i=0;i<n;i++){LAB.step(false);for(const f of F)farther=Math.max(farther,dist(f.p,o));hunted=hunted||!!HUNT;if(F.some((f)=>f.caught||f.gone))captured=true}
      const M=F.map(LAB.measurement),x=(k)=>+Math.max(0,...M.map((m)=>m[k])).toFixed(2);
      return {unknown:S.unknown,fishRow:F.length,stuck:x('worstStuck'),depth:x('depth'),yMax:+Math.max(...M.map((m)=>m.yMax)).toFixed(1),
        calm:+Math.max(...F.map((f)=>f.v)).toFixed(1),farther:+farther.toFixed(1),arrived:Math.min(...F.map((f)=>f.labArrived||0)),captured,hunted,playedOut:hunted&&!HUNT,fingerprint:JSON.stringify([F.map((f)=>f.p),sR])};
    };
    const a=run(),b=run();
    return {...a,equally:a.fingerprint==b.fingerprint,fingerprint:''};
  })`,
);
let errorCount = 0;
SCENES.forEach((s, i) => {
  const v = V[i],
    bad = Object.entries(s.bounds)
      .filter(([k, m]) => (typeof m == 'boolean' ? v[k] !== m : k == 'arrived' ? v[k] < m : !(v[k] <= m)))
      .map(([k, m]) => `${k} ${v[k]} (limit ${m})`);
  const waits = s.knownBug && bad.length; // it excuses only exceeded limits, not what follows
  if (s.knownBug && !bad.length) bad.push(`known bug #${s.knownBug} no longer shows, delete knownBug`);
  const between = bad.length;
  if (!v.equally) bad.push('the second run ended differently');
  if (v.unknown.length) bad.push('the lab does not know ' + v.unknown);
  if (!v.fishRow) bad.push('nothing swims in the scene');
  const ok = !bad.length || (waits && bad.length == between);
  if (!ok) errorCount++;
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${s.title}${ok && waits ? ` (known bug #${s.knownBug}: ${bad.join(', ')})` : bad.length ? ': ' + bad.join(', ') : ''}`);
  if (!ok) console.log(`  Repro: ${DEV}/#${s.address}&debug=vectors,trail,hitbox`);
});
process.exit(errorCount || !SCENES.length ? 1 : 0);
