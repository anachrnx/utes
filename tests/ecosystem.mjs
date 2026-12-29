// Ověří model početnosti druhů a potřeby zvířat: node tests/ecosystem.mjs
// Nejdřív spouští skutečný src/ecosystem.js bez prohlížeče. Hlídá, že nic nevymře ani se nepřemnoží, že se útes po výkyvu
// vrátí a že se načte i postup uložený starší verzí. Potom nechá žít celý útes (tests/live-reef.mjs) a hlídá, že potřeby
// opravdu rozhodují a že počet lovů a čištění zůstal, jaký býval. Druhá část potřebuje sestavený utes-web.html (npm run build).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spustVedle } from './live-reef.mjs';
const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/ecosystem.js'), 'utf8');
const otevri = (ST, NAHLED = false) =>
  new Function(
    'ST',
    'NAHLED',
    `let DNU=ST.dny,BOUR=0,NEPO=null;const TED=()=>new Date(2026,11,27),POC={mraky:0,dest:0},H=new Map(),ulozST=()=>{},
    addEventListener=()=>{},document={addEventListener(){}};
    ${src};
    return {EKO0,ekoKrok,ekoNacti,ekoUloz,ekoHistorie,ekoUdalost,ekoPriciny,ekoHistorieVzorek,historie:EKO_HIST,eko:()=>EKO}`,
  )(ST, NAHLED);
const V = { sv: 0.8, bour: 0, klaun: true, den: 200 },
  DRAVCI = ['kan', 'per', 'mur', 'kra'],
  KORIST = ['c', 'a', 'h', 'b'];
const { EKO0, ekoKrok } = otevri({ dny: 200 });
let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const pis = (n) =>
  Object.entries(n)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(', ');
// dny běží s péčí: ryby jsou syté a zpustlost nulová
const bez = (e, dny, v = V, pece = true, f = () => {}) => {
  for (let i = 0; i < dny; i++) {
    if (pece) {
      e.pe = 1;
      e.s = Math.max(e.s, 0.7);
    }
    ekoKrok(e, v, 1);
    f(e, i);
  }
  return e;
};
{
  const m = { min: 9, max: 0 };
  const e = bez(EKO0(), 800, V, true, (e) => {
    for (const x of Object.values(e.n)) {
      m.min = Math.min(m.min, x);
      m.max = Math.max(m.max, x);
    }
  });
  over('800 dní s péčí drží rovnováhu', m.min > 0.7 && m.max < 1.3, pis(e.n));
}
{
  const e = bez(EKO0(), 300, { ...V, den: 10 });
  over(
    'bez dravců se kořist přemnoží',
    KORIST.slice(0, 3).every((k) => e.n[k] > 1.2),
    pis(e.n),
  );
  const f = bez(e, 300);
  over(
    's dravci se zase srovná',
    KORIST.every((k) => f.n[k] < 1.2 && f.n[k] > 0.7),
    pis(f.n),
  );
}
{
  const e = EKO0();
  for (const k of KORIST) e.n[k] = 0.1;
  let d = 0;
  bez(e, 200, V, true, (e, i) => {
    if (!d && e.n.c > 0.7 && e.n.a > 0.7) d = i + 1;
  });
  over('vylovená hejna se vrátí', d > 5 && d < 120, `za ${d} dní na 70 %`);
}
{
  const e = EKO0();
  for (const k of DRAVCI) e.n[k] = 0.08;
  bez(e, 300);
  over(
    'dravci se vrátí',
    DRAVCI.every((k) => e.n[k] > 0.7),
    pis(e.n),
  );
}
{
  const e = bez(EKO0(), 120, V, false);
  over(
    'zanedbaný útes zeslábne, ale nevymře',
    Object.values(e.n).every((x) => x >= 0.08 && x < 0.9),
    pis(e.n),
  );
  bez(e, 200);
  over(
    'po návratu péče ožije',
    Object.values(e.n).every((x) => x > 0.65),
    pis(e.n),
  );
}
{
  const { n, ...stary } = EKO0();
  const ST = { dny: 60, eko: stary, ekoT: +new Date(2026, 11, 26) },
    u = otevri(ST);
  u.ekoNacti();
  over(
    'starý uložený útes se načte',
    Object.values(u.eko().n).every((x) => x > 0.9 && x < 1.1),
    pis(u.eko().n),
  );
  u.eko().n.c = 0.5;
  u.ekoUloz();
  ST.eko = JSON.parse(JSON.stringify(ST.eko));
  const w = otevri(ST);
  w.ekoNacti();
  over('početnost druhů se uloží', Math.abs(w.eko().n.c - 0.5) < 0.05, pis(w.eko().n));
  ST.eko.n = { c: 'x', a: 99, kan: null };
  const q = otevri(ST);
  q.ekoNacti();
  over(
    'poškozený záznam nevadí',
    Object.values(q.eko().n).every((x) => x >= 0.08 && x <= 1.6),
    pis(q.eko().n),
  );
}

{
  const u = otevri({ dny: 800 });
  for (let d = 0; d <= 800; d += d < 14 ? 0.25 : 1) {
    u.historie.t = d;
    u.ekoHistorieVzorek(true);
  }
  u.ekoUdalost('lov', 'murena', 'zluty', [1, 2, 3], 0.9);
  u.ekoUdalost('navstevnik', 'zelva', '', null, 0.8);
  const vse = u.ekoHistorie(0, 800), murena = u.ekoHistorie(0, 800, 'murena');
  over('historie 800 dní zůstává pod 200 kB', JSON.stringify(u.historie).length < 200000, `${u.historie.v.length} vzorků, ${JSON.stringify(u.historie).length} znaků`);
  over('události a hodnoty lze číst podle času i tvora', vse.udalosti.length == 2 && murena.udalosti.length == 1 && murena.udalosti[0][1] == 'lov' && murena.druh.vzorky.length == vse.vzorky.length);
  const e = u.eko(), a = u.ekoPriciny(e, V), puvodne = a.plankton.ziviny;
  e.z = 0.2;
  const b = u.ekoPriciny(e, V);
  over('příčina planktonu se přepočítá podle živin', b.plankton.ziviny != puvodne, `${puvodne.toFixed(3)} → ${b.plankton.ziviny.toFixed(3)}`);
  const ST = { dny: 40, eko: EKO0(), ekoHistorie: { t: 'bad', v: [{ nope: true }], u: 'bad' } };
  const poskozeny = otevri(ST);
  poskozeny.ekoNacti();
  over('poškozená historie nebrání načtení útesu', poskozeny.eko().r.length == 12);
}

// ---------- potřeby na živém útesu
// části běží souběžně, vypíšou se ale vždy ve stejném pořadí
const casti = [],
  cast = (f) => {
    const zapis = [];
    casti.push(f((...x) => zapis.push(x)).then(() => zapis));
  };
const DEN60 = 'stav=0&dni=60',
  SPOLECNE = `UVOD=false;
  const dt=1/60,krok=(s,f)=>{for(let i=0;i<s*60;i++){T+=dt;TK+=dt;krokZivota(dt);if(f&&f(i)===false)return i/60}return s},
    vsichni=()=>[...RYBY,...HEJNA.flatMap((h)=>h.F),...(MUR?[MUR]:[])],
    ryby=()=>RYBY.filter((F)=>['zluty','modry','klipka'].includes(F.n)&&!F.odch),
    klidno=()=>{lovKrok=()=>{};murCiha=()=>false;akceT=kliT=honT=1e9},
    dej=(F,o)=>Object.assign(F.po,{hlad:0,strach:0,unava:0,paraziti:0,samota:0,chce:'',drzi:0,t:0},o);
  `,
  zij = (kod, semeno = 1, adresa = DEN60) => spustVedle(adresa, `{${SPOLECNE}${kod}}`, { semeno }),
  SEMENA = [1, 2, 3],
  prumer = (a) => a.reduce((x, y) => x + y, 0) / a.length;
cast(async (over) => {
  const o = await zij(`krok(5);const spatne=[],druhy=new Set();
    krok(120,(i)=>{if(i%30)return;for(const F of vsichni()){const q=potreby(F);druhy.add(F.had?'murena':F.n);
      if(!POT_STAVY.includes(q.stav)||!POT_DUVODY.includes(q.duvod)||!['hlad','strach','unava','paraziti'].every((k)=>k in q.potreby)||
        !Object.values(q.potreby).every((v)=>v>=0&&v<=1))spatne.push([F.n,q])}});
    const K=KOR.map(podminky);
    window.VEN={spatne:spatne.slice(0,3),druhy:[...druhy],koraly:K.length,
      kor:K.every((k)=>['zdravi','svetlo','rasy','rust'].every((j)=>k[j]>=0&&k[j]<=1))}`);
  over(
    'každé zvíře vydá potřeby, stav a důvod',
    !o.spatne.length && o.druhy.length > 9,
    o.spatne.length ? JSON.stringify(o.spatne) : o.druhy.join(', '),
  );
  over('korály a sasanka vydají podmínky', o.kor && o.koraly > 0, `${o.koraly} korálů`);
});
cast(async (over) => {
  // tatáž ryba ve stejném útesu, jednou hladová a jednou sytá: za jak dlouho sní první sousto
  const doba = async (hlad, semeno) =>
    zij(
      `klidno();krok(3);const R=ryby(),d=R.map(()=>90);
      for(const F of R)dej(F,{hlad:${hlad}});
      const t0=T;krok(90,()=>R.forEach((F,i)=>{if(F.po.hlad<${hlad}-0.1&&d[i]==90)d[i]=T-t0;F.po.hlad=${hlad}}));
      window.VEN=d`,
      semeno,
    );
  const h = [],
    s = [];
  for (const [a, b] of await Promise.all(SEMENA.map((k) => Promise.all([doba(0.95, k), doba(0.25, k)])))) {
    h.push(...a);
    s.push(...b);
  }
  over(
    'hladová ryba jde za potravou dřív než sytá',
    prumer(h) < prumer(s) * 0.8,
    `${prumer(h).toFixed(0)} s proti ${prumer(s).toFixed(0)} s`,
  );
});
cast(async (over) => {
  let n = 0,
    kryt = 0,
    hned = 0,
    po = 0;
  for (const o of await Promise.all(
    SEMENA.map((k) =>
      zij(
        `klidno();krok(3);const R=ryby();
      for(const F of R){dej(F,{hlad:1,unava:1,paraziti:1});vystras(F,1)}
      const hned=R.filter((F)=>potreby(F).stav=='utek'&&potreby(F).duvod=='dravec').length,v=new Set();
      krok(40,()=>{for(const F of R)if(F.ukr&&F.ukr.tam&&F.po.stav=='kryt')v.add(F)});
      krok(60);window.VEN={n:R.length,hned,kryt:v.size,po:R.filter((F)=>F.po.chce=='strach').length}`,
        k,
      ),
    ),
  )) {
    n += o.n;
    kryt += o.kryt;
    hned += o.hned;
    po += o.po;
  }
  over('nebezpečí hned přebije všechno ostatní', hned == n, `${hned} z ${n}`);
  over('vystrašená ryba se schová', kryt >= n * 0.7, `${kryt} z ${n}`);
  over('strach zase opadne', !po, `bojí se ${po}`);
});
cast(async (over) => {
  let n = 0,
    spi = 0,
    svezi = 0;
  for (const o of await Promise.all(
    SEMENA.map((k) =>
      zij(
        `klidno();krok(3);const R=ryby(),v=new Set(),w=new Set();
      R.forEach((F,i)=>dej(F,{unava:i%2?0:0.95}));
      krok(60,()=>{R.forEach((F,i)=>{if(F.spi>0.5&&F.po.stav=='spanek')(i%2?w:v).add(F)})});
      window.VEN={n:R.filter((F,i)=>!(i%2)).length,spi:v.size,svezi:w.size}`,
        k,
      ),
    ),
  )) {
    n += o.n;
    spi += o.spi;
    svezi += o.svezi;
  }
  over('unavená ryba usne i ve dne, odpočatá ne', spi >= n * 0.7 && !svezi, `${spi} z ${n}`);
});
cast(async (over) => {
  const o = await zij(
    `krok(90);const s=(n)=>vsichni().filter((F)=>(F.had?'murena':F.n)==n).map((F)=>F.po.stav);
    window.VEN={den:[...s('zluty'),...s('modry')],noc:s('bleskova')}`,
    1,
    'stav=3&dni=60',
  );
  over(
    'v noci denní ryby spí a noční jsou vzhůru',
    o.den.every((x) => x == 'spanek' || x == 'kryt') && o.noc.length && !o.noc.includes('odpocinek'),
    `${o.den} / ${[...new Set(o.noc)]}`,
  );
});
cast(async (over) => {
  const o = await zij(`const ch=(h)=>{const D=RYBY.find((F)=>F.n=='kanic');dej(D,{hlad:h});return chutLovu(D)};
    krok(3);const v=[ch(0.1),ch(0.5),ch(1)],n0=vsichni().length;let nejm=1;
    krok(300,(i)=>{for(const F of vsichni()){F.po.hlad=F.po.paraziti=1;nejm=Math.min(nejm,slabost(F))}});
    window.VEN={v,n0,n:vsichni().length,nejm,pocty:Object.values(EKO.n)}`);
  over(
    'sytý dravec neloví, hladový tím spíš',
    o.v[0] == 0 && o.v[1] > 0 && o.v[2] > o.v[1],
    o.v.map((x) => x.toFixed(1)).join(', '),
  );
  over(
    'hlady nikdo neumírá, jen zpomalí',
    o.nejm >= 0.85 && o.n >= o.n0 - 3 && o.pocty.every((x) => x > 0.4),
    `zvířat ${o.n0} → ${o.n}`,
  );
});
cast(async (over) => {
  // dvacet minut života: před zavedením potřeb to bylo v průměru 14 lovů a 16 návštěv čističe
  const V = await Promise.all(
    SEMENA.map((k) =>
      zij(
        `const M=new Map();let l=null,c=null,lov=0,cist=0,zmen=0,skok=0,n=0,min=9,max=0;
      krok(1200,(i)=>{if(LOV&&LOV!==l)lov++;l=LOV;if(KLI&&KLI!==c)cist++;c=KLI;
        if(i%60==0)for(const q in EKO.n){min=Math.min(min,EKO.n[q]);max=Math.max(max,EKO.n[q])}
        const zv=(F)=>{const s=F.po.stav,m=M.get(F);if(!m){M.set(F,{s,i,b:''});n++;return}
          if(m.s!==s){zmen++;if(m.b===s&&i-m.i<60)skok++;m.b=m.s;m.s=s;m.i=i}};
        for(const F of RYBY)zv(F);for(const h of HEJNA)for(const F of h.F)zv(F);if(MUR)zv(MUR)});
      window.VEN={lov,cist,zmen:zmen/n/20,skok:skok/n/20,min,max}`,
        k,
      ),
    ),
  );
  const p = (k) => prumer(V.map((o) => o[k]));
  over('lovů je zhruba stejně jako dřív', p('lov') >= 7 && p('lov') <= 28, V.map((o) => o.lov).join(', '));
  over('čištění je zhruba stejně jako dřív', p('cist') >= 8 && p('cist') <= 32, V.map((o) => o.cist).join(', '));
  over(
    'stavy nepřeskakují tam a zpět',
    p('skok') < 0.05,
    `${p('skok').toFixed(3)} návratu do vteřiny na zvíře a minutu, změn ${p('zmen').toFixed(1)}`,
  );
  over(
    'živý útes drží početnost druhů',
    V.every((o) => o.min > 0.4 && o.max < 1.3),
    `${Math.min(...V.map((o) => o.min)).toFixed(2)} až ${Math.max(...V.map((o) => o.max)).toFixed(2)}`,
  );
});
for (const c of casti) for (const x of await c) over(...x);
process.exit(chyb ? 1 : 0);
