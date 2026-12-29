// Ověří, že se ryby nezasekávají u korálů a skály: node tests/stuck-fish.mjs
// Nechá běžet skutečný útes (tests/live-reef.mjs) deset minut na starém i mladém útesu s několika semeny.
// Ryba chce plavat (nespí, neodpočívá, neschovává se, nejí, není u čističe ani doma v sasance), ale poblíž
// kamene nebo korálu se přes 2,5 s posune o méně než 20 % toho, co by její rychlost měla dát.
// Každý souvislý výskyt takového vzorku je epizoda. Hlídá se počet, délka a druhy včetně kanice zvlášť.
// Potřebuje sestavený utes-web.html (npm run build).
import { spustVedle } from './live-reef.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const dir = path.dirname(fileURLToPath(import.meta.url));
if (!fs.existsSync(path.join(dir, '../utes-web.html'))) {
  console.error('chybí utes-web.html, nejdřív spusť npm run build');
  process.exit(1);
}

const KOD = (sec) => `{
  UVOD=false;
  const dt=1/60, TOTAL=Math.round(${sec}*60), KROK=6, WIN=25, RING=31;
  const AKT=new Set(['toulka','hejno','navrat','zvedavost','utek','lov','hajeni']);
  const aktivni=(F)=>{
    if(F.mimo||F.odch||F.chycen||F.doma||F.cist||F.klient||F.usk||F.zr||F.zas||F.ukr) return false;
    if((F.spi||0)>0.5) return false;
    if(LOV && (LOV.D===F || LOV.K===F) && LOV.faze && LOV.faze!=='plizi') return false;
    return AKT.has(F.po.stav);
  };
  const S2=new WeakMap(), epizody=[];
  let minOd=99, nRyby=0;
  const blizko=(F,o)=>{
    if(o < F.dl*0.45+1.6) return true;
    if(F.dotekT!==undefined && T-F.dotekT<0.6) return true;
    return false;
  };
  function vzorek(time){
    const vsechny=[];
    for(const F of RYBY) if(!F.mimo&&!F.chycen) vsechny.push(F);
    for(const h of HEJNA) for(const F of h.F) if(!F.mimo&&!F.chycen) vsechny.push(F);
    nRyby=Math.max(nRyby,vsechny.length);
    for(const F of vsechny){
      let st=S2.get(F);
      if(!st){ st={ring:new Float32Array(RING*7), n:0, ep:null}; S2.set(F,st); }
      const o=odstup(...F.p), act=aktivni(F), clo=blizko(F,o);
      if(o<minOd) minOd=o;
      const slot=st.n%RING, off=slot*7;
      st.ring[off]=F.p[0]; st.ring[off+1]=F.p[1]; st.ring[off+2]=F.p[2];
      st.ring[off+3]=act?1:0; st.ring[off+4]=clo?1:0; st.ring[off+5]=o; st.ring[off+6]=F.rych;
      if(st.n>=WIN){
        const old=((st.n-WIN)%RING)*7,
          net=Math.hypot(F.p[0]-st.ring[old],F.p[1]-st.ring[old+1],F.p[2]-st.ring[old+2]);
        let actN=0, cloN=0;
        for(let k=0;k<=WIN;k++){
          const q=((st.n-k)%RING)*7;
          if(st.ring[q+3]>0.5) actN++;
          if(st.ring[q+4]>0.5) cloN++;
        }
        const stuck=act && clo && actN===WIN+1 && cloN>0 && net < 0.2*F.rych*2.5;
        if(stuck){
          if(!st.ep){
            st.ep={first:time,last:time,sp:F.n,stav:F.po.stav,minNet:net,rych:F.rych,minOd:o,hej:F.hejno?1:0};
            epizody.push(st.ep);
          } else {
            st.ep.last=time;
            if(net<st.ep.minNet) st.ep.minNet=net;
            if(o<st.ep.minOd) st.ep.minOd=o;
            st.ep.stav=F.po.stav;
          }
        } else if(st.ep && time-st.ep.last>0.25){
          st.ep=null;
        }
      }
      st.n++;
    }
  }
  for(let i=0;i<TOTAL;i++){
    T+=dt; TK+=dt; krokZivota(dt);
    if(i%KROK===0) vzorek(T);
  }
  for(const e of epizody) e.span=e.last-e.first+0.1;
  const souhrn=(E)=>{
    let cas=0, span=0, maxC=0, maxS=0;
    const by={};
    for(const e of E){
      const plna=e.last-e.first+2.5;
      cas+=plna; span+=e.span;
      if(plna>maxC) maxC=plna;
      if(e.span>maxS) maxS=e.span;
      const k=e.sp+'/'+e.stav;
      if(!by[k]) by[k]={n:0,cas:0,max:0};
      by[k].n++; by[k].cas+=plna; by[k].max=Math.max(by[k].max,plna);
    }
    return {
      n:E.length, cas:+cas.toFixed(1), span:+span.toFixed(1), max:+maxC.toFixed(1), maxSpan:+maxS.toFixed(1), by,
      top:E.slice().sort((a,b)=>(b.last-b.first)-(a.last-a.first)).slice(0,5).map(e=>({
        sp:e.sp,stav:e.stav,dur:+(e.last-e.first+2.5).toFixed(1),span:+e.span.toFixed(1),
        minNet:+e.minNet.toFixed(2),rych:+e.rych.toFixed(1),minOd:+e.minOd.toFixed(1)
      }))
    };
  };
  window.VEN={
    vse:souhrn(epizody),
    kanic:souhrn(epizody.filter((e)=>e.sp==='kanic')),
    minOd:+minOd.toFixed(2), nRyby
  };
}`;

const SEC = 600,
  // starý útes má nejvíc korálů i ryb a dlouhá zaseknutí se v něm objeví jen s některými semeny, proto jich běží osm
  SEMENA = { 800: [1, 2, 3, 4, 5, 6, 7, 8], 60: [1, 2] },
  ulohy = [];
for (const dni of [800, 60]) for (const semeno of SEMENA[dni]) ulohy.push({ dni, semeno, adresa: `stav=0&dni=${dni}` });
const vysledky = await Promise.all(ulohy.map((u) => spustVedle(u.adresa, KOD(SEC), { semeno: u.semeno })));

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const popis = (v) => `${v.n} epizod, celkem ${v.cas.toFixed(1)} s (souvisle ${v.span.toFixed(1)} s), nejdelší ${v.max.toFixed(1)} s (souvisle ${v.maxSpan.toFixed(1)} s)`;
let celkem = 0,
  celkemSpan = 0,
  nej = 0,
  nejSpan = 0,
  minOd = 99,
  nRyby = 0,
  kanic = { n: 0, cas: 0, span: 0, max: 0, maxSpan: 0, by: {}, top: [] };
let epizodCelkem = 0;
for (let i = 0; i < ulohy.length; i++) {
  const u = ulohy[i],
    v = vysledky[i],
    s = v.vse;
  console.log(
    `  ${u.adresa} semeno ${u.semeno}: ${popis(s)}` +
      (s.top.length ? ` | ${s.top.map((e) => `${e.sp}/${e.stav} ${e.dur} s (${e.span} s, ${Math.round((e.minNet / e.rych / 2.5) * 100)} %)`).join(', ')}` : ''),
  );
  celkem += s.cas;
  celkemSpan += s.span;
  nej = Math.max(nej, s.max);
  nejSpan = Math.max(nejSpan, s.maxSpan);
  epizodCelkem += s.n;
  minOd = Math.min(minOd, v.minOd);
  nRyby = Math.max(nRyby, v.nRyby);
  kanic.cas += v.kanic.cas;
  kanic.span += v.kanic.span;
  kanic.max = Math.max(kanic.max, v.kanic.max);
  kanic.maxSpan = Math.max(kanic.maxSpan, v.kanic.maxSpan);
  kanic.n += v.kanic.n;
  for (const [k, q] of Object.entries(v.kanic.by)) {
    if (!kanic.by[k]) kanic.by[k] = { n: 0, cas: 0, max: 0 };
    kanic.by[k].n += q.n;
    kanic.by[k].cas += q.cas;
    kanic.by[k].max = Math.max(kanic.by[k].max, q.max);
  }
}
console.log(
  `celkem: ${epizodCelkem} epizod, ${celkem.toFixed(1)} s (souvisle ${celkemSpan.toFixed(1)} s), nejdelší ${nej.toFixed(1)} s (souvisle ${nejSpan.toFixed(1)} s)`,
);
console.log(
  `kanic zvlášť: ${kanic.n} epizod, ${kanic.cas.toFixed(1)} s (souvisle ${kanic.span.toFixed(1)} s), nejdelší ${kanic.max.toFixed(1)} s (souvisle ${kanic.maxSpan.toFixed(1)} s)` +
    (Object.keys(kanic.by).length ? ` [${Object.entries(kanic.by).map(([k, q]) => `${k} ${q.n}× ${q.cas.toFixed(1)} s`).join(', ')}]` : ''),
);
console.log(`nejhlubší odstup od překážky: ${minOd.toFixed(2)}, nejvíc ryb v útesu: ${nRyby}`);

// Stejný test na původním kódu (před #91) naměřil ve čtyřech útesech 135 epizod, celkem 745,8 s, nejdelší 49,8 s,
// a u kanice 3 epizody, 23,5 s, nejdelší 13,1 s. Meze platí na jeden útes, aby je víc semen nezměnilo. Celková doba se hodnotí celým oknem 2,5 s,
// souvislý výskyt je doba, po kterou byl příznak zaseknutí hlášený bez přestávky.
const STARY_CELKEM = +((745.8 / 4) * ulohy.length).toFixed(1),
  STARY_KANIC = +((23.5 / 4) * ulohy.length).toFixed(1);
over('žádné zaseknutí netrvá souvisle déle než 2 s', nejSpan <= 2, `nejdelší souvislý výskyt ${nejSpan.toFixed(1)} s (okno 2,5 s)`);
over(
  'zasekávání kleslo o víc než 90 % proti původnímu kódu',
  celkem <= STARY_CELKEM * 0.1,
  `${celkem.toFixed(1)} s z původních ${STARY_CELKEM} s (${(100 - (celkem / STARY_CELKEM) * 100).toFixed(1)} % dolů)`,
);
over(
  'kanic se nezasekává (proti původním 3 epizodám)',
  kanic.cas <= STARY_KANIC * 0.1,
  `${kanic.cas.toFixed(1)} s z původních ${STARY_KANIC} s`,
);
over(
  'žádná ryba nepropadne hluboko do skály (stejně jako před opravou)',
  minOd >= -32,
  `nejhlubší odstup ${minOd.toFixed(2)} (dřív -31,75)`,
);
process.exit(chyb ? 1 : 0);
