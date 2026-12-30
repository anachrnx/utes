// Záznam historie (#55) jen zapisuje, nesmí změnit, co se na útesu stane: node tests/history-same.mjs [--jen=semeno-3] [--vypis]
// Vlastní útes v 800. dni s plnou historií odehraje v Node tytéž tři minuty se záznamem a bez něj
// a na konci musí být do poslední číslice stejný. Rozejde se třeba tehdy, když si záznam vezme číslo z řady náhody, kterou žijí ryby.
// Kolik záznam stojí času, se měří ručně: node tests/history-cost.mjs
import os from 'os';
import { fileURLToPath } from 'url';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { spustUtes } from './live-reef.mjs';
import { spustPripady } from './pripady.mjs';
const SEMENA = [1, 2, 3, 4, 5],
  MINUT = 3;

const KOD = (zaznam, semeno) => `
  sR=${semeno}*7919;let m=${semeno}*48271;Math.random=()=>(m=m*16807%2147483647)/2147483647;
  // sítě ryb se v Node nekreslí, zbytek kroku běží celý (kreslí se naprázdno)
  delete window.rybaStin;delete window.rybaVrstva;
  if(!${zaznam}){ekoHistorieVzorek=()=>{};ekoUdalost=()=>{}}
  // osm set dní s péčí, čtyři vzorky denně a plný deník událostí
  EKO=EKO0();EKO_HIST.t=0;EKO_HIST.v=[];EKO_HIST.u=[];
  for(let i=0;i<3200;i++){EKO.pe=1;EKO.s=Math.max(EKO.s,.7);ekoKrok(EKO,{sv:.8,bour:0,klaun:true,den:i/4},.25);EKO_HIST.t+=.25;ekoHistorieVzorek()}
  // běžné věci (pastva) deník slučuje na jednu za den a zvíře, zaplní ho jen ty zajímavé
  for(let i=0;i<200;i++)ekoUdalost('uloveni',RYBY[i%RYBY.length],'',RYBY[i%RYBY.length].p,.9);
  const plna={v:EKO_HIST.v.length,u:EKO_HIST.u.length},zac=JSON.stringify(RYBY.map(F=>F.p));
  let udalosti=0,vzorku=0;
  const ud=ekoUdalost,vz=ekoHistorieVzorek;
  ekoUdalost=(...a)=>{udalosti++;ud(...a)};
  ekoHistorieVzorek=(...a)=>{const t=EKO_HIST.v.at(-1);vz(...a);if(EKO_HIST.v.at(-1)!==t)vzorku++};
  for(let i=0;i<${MINUT * 3600};i++){
    T+=1/60;krok(1/60);
    // sám od sebe útes za tři minuty zapíše jen pár událostí a žádný vzorek, tak se zapisuje i každých deset vteřin schválně
    if(i%600==599){ekoHistorieVzorek(true);ekoUdalost('okusovani',RYBY[1],'',RYBY[1].p,.22)}
  }
  window.VEN={plna,udalosti,vzorku,vlastni:!NAHLED,ulozeni:window.ULOZENI.n,kB:window.ULOZENI.kB,hnulySe:zac!=JSON.stringify(RYBY.map(F=>F.p)),
    stav:{ekosystem:JSON.stringify([EKO.r,EKO.n,EKO.sp]),ryby:JSON.stringify(RYBY.map(F=>F.p)),hejna:JSON.stringify(HEJNA.map(h=>h.F.map(F=>F.p))),nahoda:JSON.stringify([sR,m])}};
`;

if (!isMainThread) {
  // Vlastní útes, ne ukázka: jen ten se ukládá. Úložiště má funkce, takže se musí založit až ve vlákně, a proto tu není spustVedle.
  const data = new Map([['utes', JSON.stringify({ dny: 800, den: '', prvni: false })]]),
    ULOZENI = { n: 0, kB: 0 };
  parentPort.postMessage(
    await spustUtes('', workerData.kod, {
      okno: {
        ULOZENI,
        localStorage: {
          getItem: (k) => data.get(k) ?? null,
          setItem: (k, v) => {
            data.set(k, String(v));
            if (k == 'utes') Object.assign(ULOZENI, { n: ULOZENI.n + 1, kB: v.length / 1e3 });
          },
          removeItem: (k) => data.delete(k),
        },
      },
    }),
  );
} else {
  process.chdir(fileURLToPath(new URL('..', import.meta.url))); // sestavení čte soubory podle složky a vlákno si ji změnit nesmí
  const NARAZ = Math.max(1, +process.env.LIVE_REEF_WORKERS || Math.min(4, os.availableParallelism() - 1)),
    cekaji = [];
  let bezi = 0;
  const beh = async (zaznam, semeno) => {
    if (bezi >= NARAZ) await new Promise((r) => cekaji.push(r));
    else bezi++;
    try {
      return await new Promise((ok, ne) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: { kod: KOD(zaznam, semeno) } });
        w.once('message', ok).once('error', ne).once('exit', () => ne(Error('útes skončil bez výsledku')));
      });
    } finally {
      if (cekaji.length) cekaji.shift()();
      else bezi--;
    }
  };
  const stavy = new Map();
  const chyb = await spustPripady(
    SEMENA.map((s) => ({
      jm: `semeno-${s}`,
      beh: async (over) => {
        const [se, bez] = await Promise.all([beh(true, s), beh(false, s)]),
          jine = (a, b) => Object.keys(a.stav).filter((k) => a.stav[k] !== b.stav[k]).join(', '),
          rozdil = jine(se, bez);
        // když se rozejdou, druhý běh bez záznamu řekne, jestli za to může záznam, nebo útes ani sám se sebou nevyjde stejně
        over(
          'útes se záznamem historie je stejný jako bez něj',
          !rozdil,
          rozdil && `liší se ${rozdil}; ${jine(bez, await beh(false, s)) ? 'dva běhy bez záznamu se ale liší taky, chyba je v opakovatelnosti útesu' : 'dva běhy bez záznamu jsou shodné, mění to záznam'}`,
        );
        // bez tohohle by test prošel i na útesu, kde se nic neděje nebo nic nezapisuje
        over(
          'historie byla plná, psalo se do ní a ukládala se',
          se.plna.v >= 600 && se.plna.u == 160 && se.udalosti >= MINUT * 6 && se.vzorku >= MINUT * 6 && !bez.plna.v && se.vlastni && se.ulozeni >= MINUT - 1 && se.kB > bez.kB + 50 && se.hnulySe,
          { ...se.plna, udalosti: se.udalosti, vzorku: se.vzorku, ulozeni: se.ulozeni, kB: [se.kB, bez.kB] },
        );
        const dvojce = [...stavy].find(([, v]) => v == se.stav.ryby);
        stavy.set(s, se.stav.ryby);
        over('jiné semeno dá jiný útes', !dvojce, dvojce && 'stejný jako semeno ' + dvojce[0]);
      },
    })),
    { naraz: NARAZ },
  );
  process.exit(chyb ? 1 : 0);
}
