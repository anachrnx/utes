// Ověří, že na WebGPU po dokončení načítání nevznikne žádná render pipeline, ani souběžně: na telefonu trvá překlad stovky ms
// a kreslení, které na ni čeká, se zatím vynechá (ryba není vidět).
// Přivolá každého hosta, dravce a událost, projde čočky, hladinu, noc, bouři, změnu rozlišení, růst z prvního dne i film.
// Potřebuje Playwright s Chromem a sestavený utes-web.html (npm run build): node tests/webgpu-pipelines.mjs
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}

const TADY = path.dirname(fileURLToPath(import.meta.url)),
  PEC = process.env.PEC || '512';

const stranka = () => {
  const s = fs.readFileSync(path.join(TADY, '../utes-web.html'), 'utf8'),
    k = 'requestAnimationFrame(smycka)})</script>';
  if (!s.includes(k) || !s.includes('PEC = 4096')) throw Error('sestavení se změnilo');
  return s
    .replace('PEC = 4096', 'PEC = ' + PEC)
    .replace(
      k,
      `window.__nacteno={jadro:gl.jadro||'WebGL2',cas:performance.now()};` +
        `window.__oznacPo&&window.__oznacPo();` +
        `window.__test={kam,setHost:(u)=>{if(HOST){if(HOST.kdo=='zelva')HOST.t=u;else HOST.u=u;}},` +
        `stav:()=>({sn:SNIM,host:HOST&&HOST.kdo,nep:NEPO&&NEPO.typ,lov:LOV&&LOV.D&&LOV.D.n,ulomky:ULOMKY.length,med:SMECKY.some(medVidet),prol:!!PROL,prace:!!prace,dnu:DNU,mer:MERIT,vynech:gl.vynechane||0}),` +
        `silaNoc:()=>{ROZD+=12*3600e3;SVIT=1;noveSvetlo(0.2);zadej(Ld,0.2);},` +
        `skokKam:(x,y)=>{kam.x=kam.cx=x;kam.y=kam.cy=y;kamera();},` +
        `zalom:()=>{const c=KOR.find(q=>q.v&&KREHKE[q.jm]&&Math.abs(q.p[1]-OKO[1])<30)||KOR.find(q=>q.v&&KREHKE[q.jm]);if(c)ulom(c,posun(c.p,c.u,c.r*0.5),[0,0,1],14,RYBY[0]);},` +
        `cocka:(id)=>cockyNastav(id),` +
        `treni:()=>{TRENI=1;},` +
        `vymazCache:()=>{pSkala.p.cache.clear();pStin.p.cache.clear();pTvar.p.cache.clear();tvarK='';stinK='';zadej(Ld,0.1);},` +
        `hotove:()=>({tvar:!!tvarK,stin:!!stinK,obrazy:OBRAZY.filter(m=>m.hot).length,prol:!!PROL,prace:!!prace})};` +
        k,
    );
};

const HAK = () => {
  const R = {
    po: false,
    krok: 'nacitani',
    syncPred: 0,
    asyncPred: 0,
    syncPo: [],
    asyncPo: [],
    nacteniMs: 0,
    t0: performance.now(),
  };
  window.__roury = R;
  window.__oznacPo = () => {
    R.po = true;
    R.nacteniMs = performance.now() - R.t0;
  };
  const popis = (d) => ({
    krok: R.krok,
    cile: (d?.fragment?.targets || []).map((t) => (t ? t.format + (t.blend ? '+bl' : '') : 'null')).join(','),
    hl: d?.depthStencil ? `${d.depthStencil.format}/${d.depthStencil.depthCompare}/${+!!d.depthStencil.depthWriteEnabled}` : '-',
    ms: d?.multisample?.count || 1,
    cull: d?.primitive?.cullMode || 'none',
  });
  if (window.GPUDevice) {
    const oS = GPUDevice.prototype.createRenderPipeline,
      oA = GPUDevice.prototype.createRenderPipelineAsync;
    GPUDevice.prototype.createRenderPipeline = function (d) {
      if (R.po) R.syncPo.push(popis(d));
      else R.syncPred++;
      return oS.call(this, d);
    };
    GPUDevice.prototype.createRenderPipelineAsync = function (d) {
      if (R.po) R.asyncPo.push(popis(d));
      else R.asyncPred++;
      return oA.call(this, d);
    };
  }
};

const klik = async (p, id) => {
  await p.evaluate((id) => {
    const b = document.getElementById(id);
    if (!b) throw Error('chybí prvek #' + id);
    b.click();
  }, id);
};

const cekejSnimky = async (p, kolik) => {
  const od = await p.evaluate(() => __test.stav().sn);
  await p.waitForFunction((cil) => __test.stav().sn >= cil, od + kolik, { polling: 50 });
};

const krok = (p, jm) => p.evaluate((j) => (__roury.krok = j), jm);

async function behPlny(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HAK);
    await p.goto(`http://localhost:${port}/#cas=2026-12-26T11:30:00&mraky=0&dni=60&panel=1`);
    await p.waitForFunction(() => window.__nacteno && __test.stav().sn >= 10, null, { polling: 100 });
    const jadro = await p.evaluate(() => __nacteno.jadro);
    if (jadro != 'WebGPU') throw Error('očekáváno WebGPU, běží ' + jadro);

    // 1. První snímky po startu + KUZE_POZDEJI + nacvik
    await krok(p, 'po-startu');
    await cekejSnimky(p, 15);

    // 2. Posun šikmo a dolů (vícevrstvý pFin s prolnutím, chystání dílků)
    await krok(p, 'posun');
    await p.evaluate(() => {
      __test.kam.cx = 0.4;
      __test.kam.cy = -18;
    });
    await cekejSnimky(p, 15);

    // 3. Hosté: kareta, manta, ryby na přivolání, čistič
    await krok(p, 'kareta');
    await klik(p, 'p_zel');
    await cekejSnimky(p, 3);
    await p.evaluate(() => __test.setHost(16.5));
    await cekejSnimky(p, 6);

    await krok(p, 'manta');
    await klik(p, 'p_man');
    await cekejSnimky(p, 3);
    await p.evaluate(() => __test.setHost(0.55));
    await cekejSnimky(p, 6);

    await krok(p, 'ryby-hoste');
    for (const id of ['p_f_zluty', 'p_f_modry', 'p_f_klaun', 'p_f_klipka', 'p_f_pomec', 'p_f_beloprsy', 'p_f_ploskozubec', 'p_cis']) {
      await klik(p, id);
      await cekejSnimky(p, 2);
    }

    // 4. Dravci: kanic, perutýn, kranas, muréna (včetně stínu a díry)
    await krok(p, 'dravci');
    for (const id of ['p_d_kan', 'p_d_per', 'p_d_kra', 'p_d_mur']) {
      await klik(p, id);
      await cekejSnimky(p, 6);
    }

    // 5. Události: mrak, hvězdice, lahev (front+back), síť, hlína, náraz do korálu, chování u skály, krmení
    await krok(p, 'udalosti');
    for (const id of ['p_mra', 'p_hv', 'p_la', 'p_si', 'p_hl', 'p_oku', 'p_prp', 'p_drb', 'p_kry', 'p_nar']) {
      await klik(p, id);
      await cekejSnimky(p, 5);
    }
    await p.evaluate(() => {
      __test.zalom();
      const o = { clientX: 160, clientY: 100, isPrimary: true, bubbles: true };
      dispatchEvent(new PointerEvent('pointerdown', o));
      dispatchEvent(new PointerEvent('pointerup', o));
    });
    await cekejSnimky(p, 6);

    // čočky přes útes a pohled nad hladinu
    await krok(p, 'cocky');
    for (const id of ['zdravi', 'rasy', '']) {
      await p.evaluate((id) => __test.cocka(id), id);
      await cekejSnimky(p, 4);
    }
    await krok(p, 'hladina');
    await p.evaluate(() => __test.skokKam(0, 36));
    await cekejSnimky(p, 8);

    // 6. Noc, hloubka (svítící ryby pZar, medúzy pMed, polypy, tření) a bouře
    await krok(p, 'noc-hloubka-boure');
    await p.evaluate(() => {
      __test.silaNoc();
      __test.treni();
      __test.skokKam(0, -60);
      const b = document.querySelector('#p_poc [data-v="2"]');
      if (b) b.click();
    });
    await cekejSnimky(p, 20);
    await p.evaluate(() => __test.skokKam(0, -108));
    await cekejSnimky(p, 10);

    // 7. Změna rozlišení a velikosti okna
    await krok(p, 'rozliseni');
    await p.evaluate(() => {
      const b = document.querySelector('#pm [data-v="1"]');
      if (b) b.click();
    });
    await cekejSnimky(p, 4);
    await p.setViewportSize({ width: 420, height: 260 });
    await cekejSnimky(p, 6);

    const r = await p.evaluate(() => ({ ...__roury, stav: __test.stav() }));
    return { jmeno: 'plny-utes', r, ch };
  } finally {
    await b.close();
  }
}

async function behPrvniDen(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HAK);
    await p.goto(`http://localhost:${port}/#stav=0&dni=0&uvod=1&panel=1`);
    await p.waitForFunction(() => window.__nacteno && __test.stav().sn >= 4, null, { polling: 100 });
    await krok(p, 'rust-na-60-dni');
    await p.evaluate(() => {
      const d = document.getElementById('p_den');
      d.value = '60';
      d.dispatchEvent(new Event('change'));
    });
    await cekejSnimky(p, 20);
    const r = await p.evaluate(() => ({ ...__roury, stav: __test.stav() }));
    return { jmeno: 'prvni-den', r, ch };
  } finally {
    await b.close();
  }
}

// film staví vlastní útes: na prvním dni v něm přibudou všechny druhy naráz
const behFilm = (dni) => async (port) => {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HAK);
    await p.goto(`http://localhost:${port}/#stav=0&dni=${dni}&panel=1`);
    await p.waitForFunction(() => window.__nacteno && __test.stav().sn >= 4, null, { polling: 100 });
    await krok(p, 'film');
    await p.evaluate(() => REZISER.spust());
    await cekejSnimky(p, 20);
    for (let i = 2; i <= 7; i++) {
      await krok(p, 'film-scena-' + i);
      const bezel = await p.evaluate(() => REZISER.stav().bezi && (REZISER.preskocScenu(), true));
      if (!bezel) ch.push('film skončil před scénou ' + i);
      await cekejSnimky(p, 10);
    }
    await krok(p, 'po-filmu');
    await p.evaluate(() => REZISER.ukonci());
    await cekejSnimky(p, 10);
    const r = await p.evaluate(() => ({ ...__roury, stav: __test.stav() }));
    return { jmeno: 'film-den' + dni, r, ch };
  } finally {
    await b.close();
  }
};

async function behZaloha(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HAK);
    await p.goto(`http://localhost:${port}/#cas=2026-12-26T11:30:00&mraky=0&dni=60&panel=1`);
    await p.waitForFunction(() => window.__nacteno && __test.stav().sn >= 4, null, { polling: 100 });
    await krok(p, 'zaloha-chybne-roury');
    await p.evaluate(() => __test.vymazCache());
    await p.waitForFunction(
      () => {
        const h = __test.hotove();
        return h.tvar && h.stin && h.obrazy > 0 && !h.prace && !h.prol;
      },
      null,
      { polling: 100 },
    );
    const r = await p.evaluate(() => ({ ...__roury, stav: __test.stav(), hot: __test.hotove() }));
    if (!r.asyncPo.length) ch.push('záložní async překlad se nespustil');
    if (!r.stav.vynech) ch.push('kreslení se nevynechalo při chybějící rouře');
    return { jmeno: 'zaloha-beh', r, ch };
  } finally {
    await b.close();
  }
}

const F = Buffer.from(stranka()),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;

let zle = 0;
for (const beh of [behPlny, behPrvniDen, behFilm(0), behFilm(60), behZaloha]) {
  try {
    const { jmeno, r, ch } = await beh(port),
      ok = !r.syncPo.length && !ch.length && (beh == behZaloha || (!r.asyncPo.length && !r.stav.vynech));
    if (!ok) zle++;
    console.log(
      ok ? 'OK   ' : 'CHYBA',
      jmeno.padEnd(10),
      `načtení ${Math.round(r.nacteniMs)} ms | před: sync ${r.syncPred}, async ${r.asyncPred} | po: sync ${r.syncPo.length}, async ${r.asyncPo.length} | vynechano ${r.stav.vynech}`,
      ch.join(' | '),
    );
    if (r.syncPo.length) {
      const poKroku = {};
      for (const x of r.syncPo) poKroku[x.krok] = (poKroku[x.krok] || 0) + 1;
      console.log('      sync po načtení:', JSON.stringify(poKroku));
      console.log('      ukázka:', r.syncPo.slice(0, 8).map((x) => `${x.krok}(${x.cile};${x.hl};ms${x.ms};${x.cull})`).join(', '));
    }
    if (r.asyncPo.length) {
      const poKroku = {};
      for (const x of r.asyncPo) poKroku[x.krok] = (poKroku[x.krok] || 0) + 1;
      console.log('      async po načtení:', JSON.stringify(poKroku));
    }
  } catch (e) {
    zle++;
    console.log('CHYBA', beh.name, e.message.slice(0, 300));
  }
}
srv.close();
process.exit(zle ? 1 : 0);
