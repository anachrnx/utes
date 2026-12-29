// Hledá nejmenší scénu, ve které se ryby chovají špatně, a zmenší ji: npm run lab:find -- --hledej=zasek --druh=kanic
//   --hledej=zasek|hloubka|dal   zaseknutí mezi korály, průnik do korálu, odlet daleko od místa lovu
//   --mez=2.5                    od kdy je to chyba (s, cm, cm)      --kolik=400   kolik náhodných scén zkusit
//   --od=1                       první semeno hledání, stejné číslo zkusí stejné scény
//   --uloz=tests/lab/13-x.json   zapíše nejmenší scénu jako zkoušku pro tests/lab.mjs
//   --utes [--dni=800]           místo laboratoře hledá zaseknuté ryby na celém útesu (--kolik semen, 120 s každé)
// Běží jen v Node, bez obrazu. Výsledek je adresa pro npm run dev.
import fs from 'fs';
import { spustUtes, spustVedle } from '../tests/live-reef.mjs';
import { KOD } from '../tests/stuck-probe.mjs';
import { DEV, repro } from '../tests/repro.mjs';
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d,
  HLEDEJ = o('hledej', 'zasek'),
  MEZE = { zasek: 2.5, hloubka: 1.5, dal: 150 },
  MEZ = +o('mez', MEZE[HLEDEJ]),
  DRUH = o('druh', HLEDEJ == 'dal' ? 'kranas' : 'kanic'),
  OD = +o('od', 1),
  zac = Date.now();
if (!MEZE[HLEDEJ]) throw Error('--hledej=' + Object.keys(MEZE).join('|'));

if (process.argv.includes('--utes')) {
  const adresa = `stav=0&dni=${o('dni', 800)}`,
    V = await Promise.all(Array.from({ length: +o('kolik', 8) }, async (_, i) => ({ semeno: OD + i, v: await spustVedle(adresa, KOD(120), { semeno: OD + i }) }))),
    E = V.flatMap(({ semeno, v }) => v.vse.top.map((e) => ({ ...e, semeno }))).sort((a, b) => b.span - a.span);
  for (const e of E.slice(0, 5)) console.log(`${e.sp}/${e.stav} se ${e.dur} s nepohne\n  ${repro({ adresa, semeno: e.semeno, skok: Math.max(0, e.od - 3), sleduj: e.cislo })}`);
  console.log(`${E.length ? '' : 'nic nenalezeno, '}${V.length} útesů, ${((Date.now() - zac) / 1000).toFixed(1)} s`);
  process.exit(0);
}

const KOD_LAB = `{
  const HLEDEJ=${JSON.stringify(HLEDEJ)},MEZ=${MEZ},DRUH=${JSON.stringify(DRUH)},LOVI=!!UTOK[DRUH];
  let r=${OD}*48271%2147483647;
  const n=()=>(r=r*16807%2147483647)/2147483647,z=(v)=>+v.toFixed(1),b=(...m)=>m.map((v)=>z((n()*2-1)*v)).join();
  const TVARY=['koral',...Object.keys(TV)].filter((t)=>t!='sasanka');
  const adresa=(s)=>'lab=ryba:'+DRUH+(HLEDEJ=='dal'?'+ryba:klipka':'')+(s.K.length?'&koral='+s.K.map((k)=>k.t+'@'+k.p).join('+'):'')+(HLEDEJ=='dal'&&LOVI?'&stav=lov':'')+'&start='+s.a+(HLEDEJ=='dal'?'':'&cil='+s.c)+'&semeno='+s.semeno;
  // jak špatně to dopadlo a kdy se to poprvé přehouplo přes mez
  const zkus=(s)=>{
    LAB.postav(adresa(s));
    const F=LAB.vsechny().find((f)=>f.n==DRUH),o=[-5.5,-2.5,0];
    let nej=0,kdy=0;
    for(let i=0;i<s.sekund*60;i++){
      LAB.krok(false);
      if(i%6) continue;
      if(!F.p.every(isFinite)) return {nej:1e9,kdy:i/60};
      const m=LAB.mereni(F),v=HLEDEJ=='zasek'?m.zasek:HLEDEJ=='hloubka'?m.hloubka:vzdal(F.p,o);
      if(v>nej) nej=v;
      if(!kdy&&v>MEZ) kdy=i/60;
    }
    return {nej,kdy};
  };
  const nahodna=()=>({K:HLEDEJ=='dal'?[]:Array.from({length:2+Math.floor(n()*3)},()=>({t:TVARY[Math.floor(n()*TVARY.length)],p:b(1.6,0.8,0.8)})),
    a:HLEDEJ=='dal'?b(2,1,1):z(-2.5-n())+','+b(1,0.6),c:z(2.5+n())+','+b(1,0.6),semeno:1+Math.floor(n()*999),sekund:25});
  let nejl=null,zkuseno=0,nalezeno=0;
  for(;zkuseno<${+o('kolik', 400)};zkuseno++){
    const s=nahodna(),v=zkus(s);
    if(v.nej<=MEZ) continue;
    nalezeno++;
    if(!nejl||s.K.length<nejl.s.K.length||(s.K.length==nejl.s.K.length&&v.nej>nejl.v.nej)) nejl={s,v};
    if(nalezeno>=5) {zkuseno++;break}
  }
  // zmenšování: zkouší ubírat korály, zaokrouhlit čísla a zkrátit čas, dokud chyba zůstává
  if(nejl){
    let zmena=true;
    const zkusMensi=(s)=>{const v=zkus(s);if(v.nej>MEZ){nejl={s,v};return zmena=true}return false};
    while(zmena){
      zmena=false;
      for(let i=nejl.s.K.length-1;i>=0&&nejl.s.K.length;i--) if(zkusMensi({...nejl.s,K:nejl.s.K.filter((_,j)=>j!=i)})) break;
    }
    const cela=(p)=>p.split(',').map((v)=>Math.round(v)).join(),nula=(p)=>p.split(',').map((v,i)=>i==0?v:0).join();
    for(const f of [nula,cela]) for(const k of ['a','c']) if(f(nejl.s[k])!=nejl.s[k]) zkusMensi({...nejl.s,[k]:f(nejl.s[k])});
    for(let i=0;i<nejl.s.K.length;i++) for(const f of [nula,cela]){const p=f(nejl.s.K[i].p);if(p!=nejl.s.K[i].p) zkusMensi({...nejl.s,K:nejl.s.K.map((k,j)=>j==i?{...k,p}:k)})}
    if(nejl.s.semeno!=1) zkusMensi({...nejl.s,semeno:1});
    const kratky={...nejl.s,sekund:Math.ceil(nejl.v.kdy)+2};
    if(kratky.sekund<nejl.s.sekund) zkusMensi(kratky);
  }
  window.VEN={zkuseno,nalezeno,nejl:nejl&&{adresa:adresa(nejl.s),sekund:nejl.s.sekund,...nejl.v}};
}`;
const V = await spustUtes('lab=prazdno&semeno=1', KOD_LAB),
  cas = ((Date.now() - zac) / 1000).toFixed(1);
if (!V.nejl) {
  console.log(`nic nenalezeno: ${V.zkuseno} scén (${DRUH}, ${HLEDEJ} > ${MEZ}), ${cas} s`);
  process.exit(0);
}
const { adresa, sekund, nej, kdy } = V.nejl;
console.log(`${DRUH}: ${HLEDEJ} ${nej.toFixed(1)} (mez ${MEZ}) v čase ${kdy.toFixed(1)} s; ${V.nalezeno} nálezů z ${V.zkuseno} scén, ${cas} s`);
console.log(`Repro: ${DEV}/#${adresa}&skok=${Math.max(0, kdy - 2).toFixed(1)}&debug=vektory,stopa,hitbox`);
const zkouska = { nazev: `${DRUH}: ${HLEDEJ} nejvýš ${MEZ}`, adresa, sekund, meze: { [HLEDEJ]: MEZ } };
if (o('uloz')) {
  fs.writeFileSync(o('uloz'), JSON.stringify(zkouska, null, 2) + '\n');
  console.log(o('uloz'));
} else console.log(JSON.stringify(zkouska));
