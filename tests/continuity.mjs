// Checks that the reef tells one story: node tests/continuity.mjs
// The diary records only what happened, an eaten fish takes its name with it, the sped-up time ages the whole reef at once
// and corals grow by how the reef is doing. Runs in Node without a browser (tests/live-reef.mjs).
import { launchBeside } from './live-reef.mjs';
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const [diary, time, growth, timeline, world] = await Promise.all([
  // ---- diary and names
  launchBeside(
    'days=60&state=0',
    `const U=ECO_HIST.u,types=()=>U.map(u=>u[1]),V={};
    V.day=ECO_HIST.t;
    camera();
    const h=SCHOOLS[0],K=h.F[2],D=FISH.find(F=>F.n=='grouper');
    // nobody saw an interrupted stalking
    huntStart('grouper',{D,K,h,success:true});huntEnd(1);V.stalking=types();
    // a missed strike is one entry
    huntStart('grouper',{D,K,h,success:false});HUNT.strikeWas=true;huntEnd(1);V.missed=types();
    // a catch is one entry and the fish that comes to its place has another name and an empty diary
    U.length=0;
    const id=K.cardId,name=K.cardName;
    huntStart('grouper',{D,K,h,success:true});HUNT.strikeWas=true;eatK();huntEnd(1);V.caught=types();
    const N=schoolAdd(h,'chromis');h.F.push(N);creatureAssign(N);
    V.newcomer={id:N.cardId==id,name:N.cardName!=name&&!!N.cardName,diary:creatureDiary({species:'animal',object:N}).length,previous:creatureDiary({species:'animal',object:K}).length};
    // grazing and bites do not push out a hunt or a visit
    U.length=0;ecoEvent('visitor','turtle','',null,.8);
    for(let i=0;i<900;i++){ECO_HIST.t+=.01;ecoEvent('nibbling','R'+i%40,'',null,.22);ecoEvent('food','R'+i%40,'',null,.35)}
    V.lasts=types().includes('visitor');V.count=U.length;
    U.length=0;for(let i=0;i<9;i++)ecoEvent('nibbling','Mango','',null,.22);V.grazing=U.length;
    // a crown-of-thorns starfish is not a new coral
    U.length=0;TROUBLE=null;troubleNew('starfish');TROUBLE.t=17;troublePosition(.1);troubleGone();V.starfish=types();
    // what happens while browsing another day does not belong in the diary
    U.length=0;reefToDay(300);ecoEvent('hunt','a','b',null,.6);V.browsing=U.length;timelineReturn();
    window.OUT_DIR=V`,
  ),
  // ---- sped-up time: age, corals and inhabitants go together
  launchBeside(
    'days=1&state=0',
    `const V={before:{day:DAYS,fishCount:FISH.length,corals:CORALS.filter(c=>c.v).length,schoolCount:SCHOOLS.length}};
    camera();ecoSpeed=43200;const original=FISH[0];
    for(let i=0;i<60*90;i++){ECO.care=1;ECO.s=Math.max(ECO.s,.7);T+=1/60;TK+=1/60;lifeStep(1/60)}
    V.after={day:DAYS,fishCount:FISH.length,corals:CORALS.filter(c=>c.v).length,schoolCount:SCHOOLS.length,speciesCount:new Set(FISH.map(F=>F.n)).size,moray:!!MORAY,stayed:FISH[0]===original,inSchools:SCHOOLS.map(h=>h.F.length)};
    ecoSpeed=1;const d=DAYS;for(let i=0;i<600;i++){T+=1/60;TK+=1/60;lifeStep(1/60)}V.still=DAYS==d;
    window.OUT_DIR=V`,
  ),
  // ---- growth by health
  launchBeside(
    'days=40&state=0',
    `const sizeF=()=>CORALS.filter(c=>c.v&&!c.hl).reduce((a,c)=>a+c.v,0),V={healthy:sizeF()};
    for(let i=0;i<60;i++)ecoStep(ECO,{sv:.8,storminess:0,clownfish:true,day:DAYS},1);
    V.k=ECO.k;V.loss=ECO.loss;ecoCoralGrowth();V.weak=sizeF();
    for(let i=0;i<160;i++){ECO.care=1;ECO.s=Math.max(ECO.s,.7);ecoStep(ECO,{sv:.8,storminess:0,clownfish:true,day:DAYS},1)}
    ecoCoralGrowth();V.returned=sizeF();
    const d0=DAYS;V.age=[0,60,200,800].map(d=>(DAYS=d,rockAge()));DAYS=60;const k0=ECO_VIEW.k;ECO_VIEW.k=.3;V.ageWeak=rockAge();ECO_VIEW.k=k0;
    const colors=()=>CORALS.filter(c=>c.bar&&!c.isNew).map(c=>c.bar.flat().map(v=>v.toFixed(3)).join());
    DAYS=60;growth();const b1=colors();DAYS=150;growth();V.colorsHold=colors().join()==b1.join();V.colorCount=new Set(b1).size;V.colonyCount=b1.length;DAYS=d0;growth();
    V.colorLimits=CORALS.every(c=>!c.bar||c.bar.flat().every(v=>v>=0&&v<=1.001));
    V.none=CORALS.filter(c=>c.v&&!(c.v>.3)).length;
    window.OUT_DIR=V`,
  ),
  // ---- the timeline reads the names the game really writes
  launchBeside(
    'days=60&state=0',
    `const U=ECO_HIST.u;U.length=0;
    const write=(d,...a)=>{ECO_HIST.t=d;ecoEvent(...a)};
    write(301,'visitor','turtle','',null,.8);write(311,'litter','bottle','',null,.55);write(321,'starfish','starfish','',null,.6);
    write(331,'new_coral','branch','',null,.7);write(341,'capture','Mango','Pip',null,1);write(351,'rarity','spawning','',null,1);
    window.OUT_DIR=timelineEvents().filter(u=>u.source=='history').map(u=>[u.day,u.type,u.description])`,
  ),
  // ---- shadows and visitors go with the reef
  launchBeside(
    'days=60&state=0',
    `const V={};camera();
    // growth by health changes the shadows too
    for(let i=0;i<400&&!shadowsStep(L);i++);const k0=shadowK;CORAL_LOSS=12;for(let i=0;i<400&&!shadowsStep(L);i++);V.shadows=k0!==shadowK;CORAL_LOSS=0;
    // a planned visit is written only when the visitor is seen
    HOST=null;hostWho='turtle';hostWhen=T-1;hostRecord=true;hostStep(1/60);
    V.host=!!HOST&&HOST.who=='turtle'&&hostRecord===true&&hostWhen>1e8;
    window.OUT_DIR=V`,
  ),
]);
over('the diary of the demo reef starts with its age', diary.day == 60, diary.day);
over('an interrupted stalking is not written', !diary.stalking.length, diary.stalking);
over('a missed strike is one entry', diary.missed.join() == 'hunt', diary.missed);
over('a catch is one entry', diary.caught.join() == 'capture', diary.caught);
over(
  'a new fish does not inherit the name or the diary of the eaten one',
  diary.newcomer.id && diary.newcomer.name && !diary.newcomer.diary && diary.newcomer.previous == 1,
  JSON.stringify(diary.newcomer),
);
over('grazing does not push out a rare visit', diary.lasts && diary.count <= 160, diary.count + ' entries');
over('the same grazing is written once a day', diary.grazing == 1, diary.grazing);
over('the starfish has its own entries', diary.starfish.join() == 'starfish,starfish_gone', diary.starfish);
over('browsing another day does not write into the diary', diary.browsing == 0, diary.browsing);
over('the sped-up time adds age', time.after.day > 40, `${time.before.day} → ${time.after.day}`);
over(
  'corals are added with age',
  time.after.corals > time.before.corals + 20,
  `${time.before.corals} → ${time.after.corals}`,
);
over(
  'new inhabitants swim in with age and the original ones stay',
  time.after.speciesCount >= 7 && time.after.moray && time.after.stayed && time.after.schoolCount == 3,
  JSON.stringify(time.after),
);
over('in real time the age stands still', time.still);
over(
  'a weak reef falls behind in growth',
  growth.loss > 20 && growth.weak < growth.healthy * 0.93,
  `${growth.healthy.toFixed(1)} → ${growth.weak.toFixed(1)}, health ${growth.k.toFixed(2)}`,
);
over(
  'a healthy reef catches up',
  Math.abs(growth.returned - growth.healthy) < growth.healthy * 0.01 && !growth.none,
  growth.returned.toFixed(1),
);
over(
  'the rock gets overgrown with age',
  growth.age[0] == 0 && growth.age.every((v, i, a) => !i || v > a[i - 1]),
  growth.age.map((v) => +v.toFixed(2)),
);
over('a weak reef gets overgrown more slowly', growth.ageWeak < growth.age[1] * 0.8, growth.ageWeak.toFixed(2));
over(
  'a coral keeps its colour for its whole life and colonies differ from each other',
  growth.colorsHold && growth.colorLimits && growth.colorCount > growth.colonyCount * 0.8,
  `${growth.colorCount} colours in ${growth.colonyCount} colonies`,
);
over(
  'the timeline shows all kinds of events and names them',
  timeline.map((u) => u[1]).join() == 'host,troublesome,troublesome,coral,hunt,host' &&
    timeline.every((u) => u[2].includes(' · ')),
  timeline.map((u) => u[2]).join(', '),
);
over('shadows are redrawn when corals fall behind in growth', world.shadows);
over('a planned visitor is written only after being seen', world.host);
console.log(errorCount ? `ERRORS: ${errorCount}` : 'ALL RIGHT');
process.exit(errorCount ? 1 : 0);
