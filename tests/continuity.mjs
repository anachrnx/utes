// Hlídá, že útes vypráví jeden příběh: node tests/continuity.mjs
// Deník zapisuje jen to, co se stalo, sežraná ryba si jméno bere s sebou, zrychlený čas stárne celý útes najednou
// a korály rostou podle toho, jak se útesu daří. Běží v Node bez prohlížeče (tests/live-reef.mjs).
import { spustVedle } from './live-reef.mjs';
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const [denik, cas, rust, osa, svet] = await Promise.all([
  // ---- deník a jména
  spustVedle(
    'dni=60&stav=0',
    `const U=EKO_HIST.u,typy=()=>U.map(u=>u[1]),V={};
    V.den=EKO_HIST.t;
    kamera();
    const h=HEJNA[0],K=h.F[2],D=RYBY.find(F=>F.n=='kanic');
    // přerušené plížení nikdo neviděl
    lovZacni('kanic',{D,K,h,uspech:true});lovKonec(1);V.plizeni=typy();
    // výpad naprázdno je jeden záznam
    lovZacni('kanic',{D,K,h,uspech:false});LOV.vypadByl=true;lovKonec(1);V.naprazdno=typy();
    // úlovek je jeden záznam a ryba, která přijde na její místo, má jiné jméno a čistý deník
    U.length=0;
    const id=K.cardId,jmeno=K.cardName;
    lovZacni('kanic',{D,K,h,uspech:true});LOV.vypadByl=true;snezK();lovKonec(1);V.ulovek=typy();
    const N=hejnuNova(h,'drobna');h.F.push(N);creatureAssign(N);
    V.nova={id:N.cardId==id,jmeno:N.cardName!=jmeno&&!!N.cardName,denik:creatureDiary({druh:'zvire',objekt:N}).length,stara:creatureDiary({druh:'zvire',objekt:K}).length};
    // pastva a sousta nevytlačí lov ani návštěvu
    U.length=0;ekoUdalost('navstevnik','zelva','',null,.8);
    for(let i=0;i<900;i++){EKO_HIST.t+=.01;ekoUdalost('okusovani','R'+i%40,'',null,.22);ekoUdalost('jidlo','R'+i%40,'',null,.35)}
    V.vydrzi=typy().includes('navstevnik');V.pocet=U.length;
    U.length=0;for(let i=0;i<9;i++)ekoUdalost('okusovani','Mango','',null,.22);V.pastva=U.length;
    // trnová koruna není nový korál
    U.length=0;NEPO=null;neporNova('hvezda');NEPO.t=17;neporPoloha(.1);neporPryc();V.hvezda=typy();
    // co se děje při prohlížení jiného dne, do deníku nepatří
    U.length=0;utesNaDen(300);ekoUdalost('lov','a','b',null,.6);V.prohlizeni=U.length;osaNavrat();
    window.VEN=V`,
  ),
  // ---- zrychlený čas: věk, korály i obyvatelé jdou spolu
  spustVedle(
    'dni=1&stav=0',
    `const V={pred:{den:DNU,ryb:RYBY.length,korali:KOR.filter(c=>c.v).length,hejn:HEJNA.length}};
    kamera();ekoRych=43200;const puvodni=RYBY[0];
    for(let i=0;i<60*90;i++){EKO.pe=1;EKO.s=Math.max(EKO.s,.7);T+=1/60;TK+=1/60;krokZivota(1/60)}
    V.po={den:DNU,ryb:RYBY.length,korali:KOR.filter(c=>c.v).length,hejn:HEJNA.length,druhu:new Set(RYBY.map(F=>F.n)).size,murena:!!MUR,zustala:RYBY[0]===puvodni,vHejnech:HEJNA.map(h=>h.F.length)};
    ekoRych=1;const d=DNU;for(let i=0;i<600;i++){T+=1/60;TK+=1/60;krokZivota(1/60)}V.stoji=DNU==d;
    window.VEN=V`,
  ),
  // ---- růst podle zdraví
  spustVedle(
    'dni=40&stav=0',
    `const vel=()=>KOR.filter(c=>c.v&&!c.hl).reduce((a,c)=>a+c.v,0),V={zdrava:vel()};
    for(let i=0;i<60;i++)ekoKrok(EKO,{sv:.8,bour:0,klaun:true,den:DNU},1);
    V.k=EKO.k;V.ub=EKO.ub;ekoRustKoralu();V.slaba=vel();
    for(let i=0;i<160;i++){EKO.pe=1;EKO.s=Math.max(EKO.s,.7);ekoKrok(EKO,{sv:.8,bour:0,klaun:true,den:DNU},1)}
    ekoRustKoralu();V.vracena=vel();
    const d0=DNU;V.vek=[0,60,200,800].map(d=>(DNU=d,vekSkaly()));DNU=60;const k0=EKV.k;EKV.k=.3;V.vekSlaby=vekSkaly();EKV.k=k0;
    const barvy=()=>KOR.filter(c=>c.bar&&!c.novy).map(c=>c.bar.flat().map(v=>v.toFixed(3)).join());
    DNU=60;rust();const b1=barvy();DNU=150;rust();V.barvyDrzi=barvy().join()==b1.join();V.barev=new Set(b1).size;V.kolonii=b1.length;DNU=d0;rust();
    V.barvyMeze=KOR.every(c=>!c.bar||c.bar.flat().every(v=>v>=0&&v<=1.001));
    V.zadna=KOR.filter(c=>c.v&&!(c.v>.3)).length;
    window.VEN=V`,
  ),
  // ---- časová osa čte názvy, které hra opravdu zapisuje
  spustVedle(
    'dni=60&stav=0',
    `const U=EKO_HIST.u;U.length=0;
    const zapis=(d,...a)=>{EKO_HIST.t=d;ekoUdalost(...a)};
    zapis(301,'navstevnik','zelva','',null,.8);zapis(311,'odpad','lahev','',null,.55);zapis(321,'hvezda','hvezda','',null,.6);
    zapis(331,'nova_koral','vetev','',null,.7);zapis(341,'uloveni','Mango','Pip',null,1);zapis(351,'vzacne','treni','',null,1);
    window.VEN=osaUdalosti().filter(u=>u.zdroj=='historie').map(u=>[u.den,u.typ,u.popis])`,
  ),
  // ---- stíny a hosté jdou s útesem
  spustVedle(
    'dni=60&stav=0',
    `const V={};kamera();
    // růst se zdravím mění i stíny
    for(let i=0;i<400&&!stinyKrok(L);i++);const k0=stinK;KORUB=12;for(let i=0;i<400&&!stinyKrok(L);i++);V.stiny=k0!==stinK;KORUB=0;
    // plánovaná návštěva se zapíše, až když je host vidět
    HOST=null;hostKdo='zelva';hostKdy=T-1;hostZapsat=true;hostKrok(1/60);
    V.host=!!HOST&&HOST.kdo=='zelva'&&hostZapsat===true&&hostKdy>1e8;
    window.VEN=V`,
  ),
]);
over('deník ukázkového útesu začíná jeho věkem', denik.den == 60, denik.den);
over('přerušené plížení se nezapíše', !denik.plizeni.length, denik.plizeni);
over('výpad naprázdno je jeden záznam', denik.naprazdno.join() == 'lov', denik.naprazdno);
over('úlovek je jeden záznam', denik.ulovek.join() == 'uloveni', denik.ulovek);
over(
  'nová ryba nedědí jméno ani deník té sežrané',
  denik.nova.id && denik.nova.jmeno && !denik.nova.denik && denik.nova.stara == 1,
  JSON.stringify(denik.nova),
);
over('pastva nevytlačí vzácnou návštěvu', denik.vydrzi && denik.pocet <= 160, denik.pocet + ' záznamů');
over('táž pastva se za den zapíše jednou', denik.pastva == 1, denik.pastva);
over('hvězdice má vlastní záznamy', denik.hvezda.join() == 'hvezda,hvezda_pryc', denik.hvezda);
over('prohlížení jiného dne nepíše do deníku', denik.prohlizeni == 0, denik.prohlizeni);
over('zrychlený čas přidává věk', cas.po.den > 40, `${cas.pred.den} → ${cas.po.den}`);
over('s věkem přibývají korály', cas.po.korali > cas.pred.korali + 20, `${cas.pred.korali} → ${cas.po.korali}`);
over(
  's věkem připlouvají noví obyvatelé a ti původní zůstávají',
  cas.po.druhu >= 7 && cas.po.murena && cas.po.zustala && cas.po.hejn == 3,
  JSON.stringify(cas.po),
);
over('ve skutečném čase věk stojí', cas.stoji);
over('slabý útes zaostává v růstu', rust.ub > 20 && rust.slaba < rust.zdrava * 0.93, `${rust.zdrava.toFixed(1)} → ${rust.slaba.toFixed(1)}, zdraví ${rust.k.toFixed(2)}`);
over('zdravý útes ztrátu dožene', Math.abs(rust.vracena - rust.zdrava) < rust.zdrava * 0.01 && !rust.zadna, rust.vracena.toFixed(1));
over('skála s věkem zarůstá', rust.vek[0] == 0 && rust.vek.every((v, i, a) => !i || v > a[i - 1]), rust.vek.map((v) => +v.toFixed(2)));
over('slabý útes zarůstá pomaleji', rust.vekSlaby < rust.vek[1] * 0.8, rust.vekSlaby.toFixed(2));
over('korál drží barvu celý život a kolonie se od sebe liší', rust.barvyDrzi && rust.barvyMeze && rust.barev > rust.kolonii * 0.8, `${rust.barev} barev na ${rust.kolonii} kolonií`);
over(
  'časová osa ukáže všechny druhy událostí a pojmenuje je',
  osa.map((u) => u[1]).join() == 'host,nepor,nepor,koral,lov,host' && osa.every((u) => u[2].includes(' · ')),
  osa.map((u) => u[2]).join(', '),
);
over('stíny se překreslí, když se korály zpozdí v růstu', svet.stiny);
over('plánovaný host se zapíše až po spatření', svet.host);
console.log(chyb ? `CHYB: ${chyb}` : 'VŠE V POŘÁDKU');
process.exit(chyb ? 1 : 0);
