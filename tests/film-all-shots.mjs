// Goes through all shots of the film in Node after a jump by #lab=director and watches that the life of the reef does not crash in any: node tests/film-all-shots.mjs
// A jump to a shot builds the scene differently from the whole film, so it finds fish that the director leads alone and the school does not know about yet.
import { launchReef } from './live-reef.mjs';
const v = await launchReef(
  'lab=director&seed=1',
  `const errors=[];
  for(const z of LAB.shots){try{LAB.shot(z.number);LAB.film(z.seconds);
    // the next jump builds the fish again, so the position is watched right away
    const n=[...FISH,...SCHOOLS.flatMap((h)=>h.F)].filter((F)=>!F.p.every(isFinite)).length;if(n)errors.push(z.id+': '+n+' fish without a position')}catch(e){errors.push(z.id+': '+e.message)}}
  window.OUT_DIR={n:LAB.shots.length,errors}`,
  { window: { history: { replaceState() {} } } },
);
const ok = v.n > 20 && !v.errors.length;
console.log(`${ok ? 'ok   ' : 'ERROR'} ${v.n} shots run without an error after a jump${v.errors.length ? ': ' + v.errors.join(' | ') : ''}`);
process.exit(ok ? 0 : 1);
