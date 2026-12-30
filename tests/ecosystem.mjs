// Ověří model početnosti druhů a potřeby zvířat: node tests/ecosystem.mjs
// Nejdřív spouští skutečný src/ecosystem.js bez prohlížeče. Hlídá, že nic nevymře ani se nepřemnoží, že se útes po výkyvu
// vrátí a že se načte i postup uložený starší verzí. Potom nechá žít celý útes (tests/live-reef.mjs) a hlídá, že potřeby
// opravdu rozhodují a že počet lovů a čištění zůstal, jaký býval.
// Když něco z druhé části neprojde, vypíše adresy útesů, na kterých se to stalo.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spustVedle } from './live-reef.mjs';
import { repro } from './repro.mjs';
const dir = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(dir, '../src/ecosystem.js'), 'utf8');
const srcZas = fs.readFileSync(path.join(dir, '../src/disturbances.js'), 'utf8');
const otevri = (ST, NAHLED = false) =>
  new Function(
    'ST',
    'NAHLED',
    `let DNU=ST.dny,BOUR=0,NEPO=null;const TED=()=>new Date(2026,11,27),POC={mraky:0,dest:0},H=new Map(),ulozST=()=>{},
    addEventListener=()=>{},document={addEventListener(){}};
    let KORUB=0,rustDen=DNU,KUL=[];const KORUB_MAX=40,rust=()=>{rustDen=DNU},KOUL=()=>[];
    ${src};
    ${srcZas};
    return {ekoHistorie,ekoUdalost,ekoPriciny,ekoHistorieVzorek,historie:EKO_HIST,EKO0,ekoKrok,ekoNacti,ekoUloz,ekoVstup,ekoRas,eko:()=>EKO,ZASAHY_PORADI,zasahPridej,zasahVysvetleni,zasahPorovnejStav,zasahSrovnani,zasahSpust,zasahZnackyOsy}`,
  )(ST, NAHLED);
const V = { sv: 0.8, bour: 0, klaun: true, den: 200 },
  DRAVCI = ['kan', 'per', 'mur', 'kra'],
  KORIST = ['c', 'a', 'h', 'b'];
const { EKO0, ekoKrok, ekoRas, ZASAHY_PORADI, zasahPridej, zasahVysvetleni, zasahPorovnejStav } = otevri({
  dny: 200,
});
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
  const { n, bel, zas, zasLog, ...stary } = EKO0();
  const ST = { dny: 60, eko: stary, ekoT: +new Date(2026, 11, 26) },
    u = otevri(ST);
  u.ekoNacti();
  over(
    'starý uložený útes se načte',
    Object.values(u.eko().n).every((x) => x > 0.9 && x < 1.1) && !u.eko().bel && !u.eko().zas.length,
    pis(u.eko().n),
  );
  u.eko().n.c = 0.5;
  u.ekoUloz();
  ST.eko = JSON.parse(JSON.stringify(ST.eko));
  const w = otevri(ST);
  w.ekoNacti();
  over('početnost druhů se uloží', Math.abs(w.eko().n.c - 0.5) < 0.05, pis(w.eko().n));
  ST.eko.n = { c: 'x', a: 99, kan: null };
  ST.eko.zas = [{ typ: 'nesmysl', sila: 5 }, { typ: 'otepleni', sila: 'x', t: -2, delka: 999 }];
  const q = otevri(ST);
  q.ekoNacti();
  over(
    'poškozený záznam nevadí',
    Object.values(q.eko().n).every((x) => x >= 0.08 && x <= 1.6) && q.eko().zas.length == 1 && q.eko().zas[0].sila <= 1,
    pis(q.eko().n),
  );
}
// ---------- zásahy do útesu: směr každého zásahu, srovnání, vysvětlení a zotavení po všech najednou
{
  const zaklad = (dny) => bez(EKO0(), dny, V, true);
  const spust = (typ, dny, sila = 0.9) => {
    const e = EKO0();
    zasahPridej(e, typ, sila, 200);
    bez(e, dny, V, true);
    return e;
  };
  {
    const b = zaklad(10),
      e = spust('otepleni', 10);
    over(
      'zásah oteplení: korály bělají a slábnou, řasy rostou',
      e.bel > 0.55 && e.k < b.k - 0.18 && ekoRas(e) > ekoRas(b) + 0.06,
      `bel ${e.bel.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, r ${ekoRas(e).toFixed(2)} vs ${ekoRas(b).toFixed(2)}`,
    );
  }
  {
    const b = zaklad(14),
      e = spust('bylozravci', 14);
    over(
      'zásah vylovení býložravců: řasy přerůstají a korály slábnou',
      e.n.b < 0.35 && ekoRas(e) > ekoRas(b) + 0.08 && e.k < b.k - 0.03,
      `b ${e.n.b.toFixed(2)}, r ${ekoRas(e).toFixed(2)} vs ${ekoRas(b).toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(18),
      e = spust('dravci', 18);
    over(
      'zásah odlov dravců: kořist se přemnoží nad běžný stav',
      DRAVCI.every((k) => e.n[k] < 0.35) && KORIST.slice(0, 3).every((k) => e.n[k] > b.n[k] + 0.06),
      pis(e.n),
    );
  }
  {
    const b = zaklad(9),
      e = spust('ziviny', 9);
    over(
      'zásah splach živin: plankton a řasy kvetou, voda se zakalí',
      e.z > b.z + 0.15 && e.p > b.p + 0.25 && ekoRas(e) > ekoRas(b) + 0.06 && e.kal > 0.3,
      `z ${e.z.toFixed(2)}, p ${e.p.toFixed(2)}, r ${ekoRas(e).toFixed(2)}, kal ${e.kal.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(2),
      e = spust('boure', 2);
    over(
      'zásah bouřka: zvedne zákal, živiny a oslabí korály',
      e.kal > 0.3 && e.z > b.z + 0.05 && e.k < b.k - 0.02,
      `kal ${e.kal.toFixed(2)}, z ${e.z.toFixed(2)} vs ${b.z.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(6),
      e = spust('hvezda', 6);
    over(
      'zásah hvězdice: oslabí korály',
      e.k < b.k - 0.06,
      `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(6),
      e = spust('sit', 6);
    over(
      'zásah síť: oslabí korály a ryby',
      e.k < b.k - 0.04 && e.h < b.h - 0.04 && e.n.c < b.n.c,
      `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, h ${e.h.toFixed(2)} vs ${b.h.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(7),
      e = spust('lahev', 7);
    over(
      'zásah lahev: oslabí korály a mírně přidá živiny',
      e.k < b.k - 0.03 && e.z > b.z + 0.02,
      `k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}, z ${e.z.toFixed(2)} vs ${b.z.toFixed(2)}`,
    );
  }
  {
    const b = zaklad(4),
      e = spust('hlina', 4);
    over(
      'zásah hlína: zakalí vodu, usadí se na útesu a oslabí korály',
      e.kh > 0.35 && e.hl > 0.45 && e.k < b.k - 0.04,
      `kh ${e.kh.toFixed(2)}, hl ${e.hl.toFixed(2)}, k ${e.k.toFixed(2)} vs ${b.k.toFixed(2)}`,
    );
  }
  {
    const e = EKO0();
    for (const typ of ZASAHY_PORADI) zasahPridej(e, typ, 1, 200);
    let nejm = 9;
    bez(e, 28, V, true, (s) => {
      for (const x of Object.values(s.n)) nejm = Math.min(nejm, x);
    });
    bez(e, 260, V, true, (s) => {
      for (const x of Object.values(s.n)) nejm = Math.min(nejm, x);
    });
    over(
      'po všech zásazích najednou se útes s péčí zotaví a žádný druh nevymře',
      nejm >= 0.08 &&
        !e.zas.length &&
        e.bel < 0.02 &&
        e.kal < 0.02 &&
        e.hl < 0.05 &&
        e.k > 0.78 &&
        ekoRas(e) < 0.42 &&
        Object.values(e.n).every((x) => x > 0.7),
      `min ${nejm.toFixed(2)}, k ${e.k.toFixed(2)}, r ${ekoRas(e).toFixed(2)}, bel ${e.bel.toFixed(2)}, ${pis(e.n)}`,
    );
  }
  {
    // věta zásah skloňuje („Po odlovu dravců“), proto se hledá kmen slova, ne přesný název; nový zásah tu musí mít svůj
    const KMEN = {
      otepleni: /oteplení/i,
      bylozravci: /býložravc/i,
      dravci: /dravc/i,
      ziviny: /splach\S* živin/i,
      boure: /bouřk/i,
      hvezda: /trnová koruna/i,
      sit: /síť/i,
      lahev: /lahev/i,
      hlina: /hlína/i,
    };
    const vsez = ZASAHY_PORADI.every((typ) => {
      const e = EKO0();
      zasahPridej(e, typ, 0.8, 200);
      const v = zasahVysvetleni(e);
      return v.priciny.some((p) => p.typ == typ) && !!KMEN[typ] && KMEN[typ].test(v.text);
    });
    over('vysvětlení pojmenuje každý zásah jako příčinu', vsez && zasahVysvetleni(EKO0()).text === '');
  }
  {
    const ST = { dny: 200 },
      u = otevri(ST);
    u.zasahSpust('otepleni', 0.9);
    const vstup = u.ekoVstup();
    const otisk = JSON.stringify(u.eko());
    const sr = u.zasahSrovnani(14),
      ps = u.zasahPorovnejStav(u.eko(), 14, V, true);
    over(
      'srovnání bez zásahu nesahá na živý útes a ukáže rozdíl',
      vstup.teplo > 0 &&
        JSON.stringify(u.eko()) === otisk &&
        sr.vyhled.rozdil.koraly < -0.15 &&
        ps.rozdil.beleni > 0.3,
      `Δk ${sr.vyhled.rozdil.koraly.toFixed(2)}, Δbel ${ps.rozdil.beleni.toFixed(2)}`,
    );
    u.ekoUloz();
    const u2 = otevri({ dny: 200, eko: JSON.parse(JSON.stringify(ST.eko)), ekoT: ST.ekoT });
    u2.ekoNacti();
    over(
      'aktivní zásah se uloží a po načtení pokračuje',
      u2.eko().zas.length == 1 && u2.eko().zas[0].typ == 'otepleni',
      JSON.stringify(u2.eko().zas),
    );
  }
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
  // vysvětlení musí mířit tam, kam korály ve skutečnosti jdou
  const z = u.eko(), k0 = z.k, cil = u.ekoPriciny(z, V).koraly.cil;
  u.ekoKrok(z, V, 0.05);
  over('cíl korálů ve vysvětlení odpovídá skutečnému vývoji', cil > 0.3 && Math.sign(z.k - k0) == Math.sign(cil - k0), `cíl ${cil.toFixed(2)}, ${k0.toFixed(3)} → ${z.k.toFixed(3)}`);
  const ST = { dny: 40, eko: EKO0(), ekoHistorie: { t: 'bad', v: [{ nope: true }], u: 'bad' } };
  const poskozeny = otevri(ST);
  poskozeny.ekoNacti();
  over('poškozená historie nebrání načtení útesu', poskozeny.eko().r.length == 12);
}

// ---------- potřeby na živém útesu
// části běží souběžně, vypíšou se ale vždy ve stejném pořadí
const casti = [],
  cast = (f) => {
    const zapis = [],
      utesy = new Set();
    casti.push(
      f(
        (...x) => zapis.push(x),
        (kod, semeno = 1, adresa = DEN60) => {
          utesy.add(repro({ adresa, semeno }));
          return zij(kod, semeno, adresa);
        },
      ).then(() => ({ zapis, utesy })),
    );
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
  // pro porovnání potřeb je potřeba víc semen: se třemi semeny (9 rybami) vyšlo v úsporném režimu náhodně 29 s proti 32 s, přestože průměr ze 60 ryb je 30 s proti 53 s
  SEMENA_HLAD = Array.from({ length: 20 }, (_, i) => i + 1),
  // úkryt a spánek: ze tří semen je jen 9 a 6 ryb a výsledek skákal kolem prahu (4 z 6), ze 24 semen vychází 42 ze 48
  // schová se zhruba 84 % ryb (48 semen, 144 ryb); z 36 ryb jich náhodou vyšlo i 25, proto je vzorek dvojnásobný a hranice stejná
  SEMENA_KRYT = Array.from({ length: 24 }, (_, i) => i + 1),
  prumer = (a) => a.reduce((x, y) => x + y, 0) / a.length;
cast(async (over, zij) => {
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
cast(async (over, zij) => {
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
  for (const [a, b] of await Promise.all(SEMENA_HLAD.map((k) => Promise.all([doba(0.95, k), doba(0.25, k)])))) {
    h.push(...a);
    s.push(...b);
  }
  over(
    'hladová ryba jde za potravou dřív než sytá',
    prumer(h) < prumer(s) * 0.8,
    `${prumer(h).toFixed(0)} s proti ${prumer(s).toFixed(0)} s (${h.length} ryb)`,
  );
});
cast(async (over, zij) => {
  let n = 0,
    kryt = 0,
    hned = 0,
    po = 0;
  for (const o of await Promise.all(
    SEMENA_KRYT.map((k) =>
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
cast(async (over, zij) => {
  let n = 0,
    spi = 0,
    svezi = 0;
  for (const o of await Promise.all(
    SEMENA_KRYT.map((k) =>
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
cast(async (over, zij) => {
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
cast(async (over, zij) => {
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
cast(async (over, zij) => {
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
for (const c of casti) {
  const { zapis, utesy } = await c,
    pred = chyb;
  for (const x of zapis) over(...x);
  if (chyb > pred) for (const a of utesy) console.log(`  Repro: ${a}`);
}
process.exit(chyb ? 1 : 0);
