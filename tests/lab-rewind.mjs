// A step back in the lab (src/lab.js) returns everything that further life depends on: node tests/lab-rewind.mjs
import { launchReef } from './live-reef.mjs';
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
// a step back in the lab (comma): after going back two seconds the same two seconds have to turn out exactly the same, with worms, urchins and slugs too
const z = await launchReef(
  'seed=1798000000000&state=0&days=800', // a huge number on purpose, it used to break the date
  `const fingerprint=()=>JSON.stringify([sR,FISH.map((F)=>[F.number,F.p]),SCHOOLS.map((h)=>h.F.map((F)=>F.p)),WORMS.map((g)=>g.w.map((w)=>[w.s,w.e])),URCHINS.map((J)=>J.u),SNAILS.map((P)=>[P.t,P.a.p,P.b&&P.b.p])]);
  for(let i=0;i<120;i++)LAB.step(false);
  const startedAt=fingerprint(),goOn=()=>{const V=[];for(let i=0;i<120;i++){LAB.step();V.push(fingerprint())}return V},A=goOn();
  for(let i=0;i<120;i++)LAB.back();
  const back=fingerprint()==startedAt,B=goOn();
  const number=()=>LAB.build('lab=fish:grouper&seed=4')&&FISH[0].number;
  window.OUT_DIR={date:[+NOW(),seasonal()],back,differs:A.findIndex((x,i)=>x!=B[i]),numbers:[number(),number()]}`,
);
over('two seconds back and forward again give the same', z.back && z.differs < 0, z.differs < 0 ? '' : 'they differ from step ' + z.differs);
over('a scene built again numbers the fish the same way', z.numbers[0] == z.numbers[1], z.numbers.join(', '));
over('a huge seed does not break the date', z.date.every(Number.isFinite), z.date.join(', '));
process.exit(errorCount ? 1 : 0);
