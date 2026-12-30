// Checks that on WebGPU no render pipeline is created after loading, not even in parallel: on a phone the compilation takes hundreds of ms
// and the drawing that waits for it is skipped meanwhile (a fish is not visible).
// It calls every guest, predator and event, goes through the lenses, the surface, night, a storm, a change of resolution, growth from the first day and the film.
// Needs Playwright with Chrome and a built utes-web.html (npm run build): node tests/webgpu-pipelines.mjs
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';


const HERE = path.dirname(fileURLToPath(import.meta.url)),
  BAKE = process.env.BAKE || '512';

const page = () => {
  const s = fs.readFileSync(path.join(HERE, '../utes-web.html'), 'utf8'),
    k = 'requestAnimationFrame(mainLoop)})</script>';
  if (!s.includes(k) || !s.includes('BAKE = 4096')) throw Error('the build has changed');
  return s
    .replace('BAKE = 4096', 'BAKE = ' + BAKE)
    .replace(
      k,
      `window.__loaded={engine:gl.engine||'WebGL2',time:performance.now()};` +
        `window.__markAfter&&window.__markAfter();` +
        `window.__test={whereTo,setHost:(u)=>{if(HOST){if(HOST.who=='turtle')HOST.t=u;else HOST.u=u;}},` +
        `state:()=>({sn:FRAME_NO,host:HOST&&HOST.who,trouble:TROUBLE&&TROUBLE.type,hunt:HUNT&&HUNT.D&&HUNT.D.n,fragments:FRAGMENTS.length,jelly:JELLY_GROUPS.some(jellyVisible),blendT:!!CROSSFADE,work:!!workNow,daysOf:DAYS,scale:RES_SCALE,omit:gl.omitted||0}),` +
        `powerNight:()=>{TIME_SHIFT+=12*3600e3;GLOW=1;newLight(0.2);submitDraw(Ld,0.2);},` +
        `jumpTo:(x,y)=>{whereTo.x=whereTo.cx=x;whereTo.y=whereTo.cy=y;camera();},` +
        `wrap:()=>{const c=CORALS.find(q=>q.v&&FRAGILE[q.kind]&&Math.abs(q.p[1]-EYE[1])<30)||CORALS.find(q=>q.v&&FRAGILE[q.kind]);if(c)breakOff(c,addScaled(c.p,c.u,c.r*0.5),[0,0,1],14,FISH[0]);},` +
        `lens:(id)=>lensSet(id),` +
        `spawning:()=>{SPAWNING=1;},` +
        `clearCache:()=>{pRock.p.cache.clear();pShadow.p.cache.clear();pShape.p.cache.clear();shapeK='';shadowK='';submitDraw(Ld,0.1);},` +
        `finished:()=>({shape:!!shapeK,shadowAt:!!shadowK,pictures:PICTURES.filter(m=>m.hot).length,blendT:!!CROSSFADE,work:!!workNow})};` +
        k,
    );
};

const HOOK = () => {
  const R = {
    after: false,
    step: 'loading',
    syncBefore: 0,
    asyncBefore: 0,
    syncAfter: [],
    asyncAfter: [],
    loadMs: 0,
    t0: performance.now(),
  };
  window.__pipelines = R;
  window.__markAfter = () => {
    R.after = true;
    R.loadMs = performance.now() - R.t0;
  };
  const description = (d) => ({
    step: R.step,
    targets: (d?.fragment?.targets || []).map((t) => (t ? t.format + (t.blend ? '+bl' : '') : 'null')).join(','),
    hl: d?.depthStencil ? `${d.depthStencil.format}/${d.depthStencil.depthCompare}/${+!!d.depthStencil.depthWriteEnabled}` : '-',
    ms: d?.multisample?.count || 1,
    cull: d?.primitive?.cullMode || 'none',
  });
  if (window.GPUDevice) {
    const oS = GPUDevice.prototype.createRenderPipeline,
      oA = GPUDevice.prototype.createRenderPipelineAsync;
    GPUDevice.prototype.createRenderPipeline = function (d) {
      if (R.after) R.syncAfter.push(description(d));
      else R.syncBefore++;
      return oS.call(this, d);
    };
    GPUDevice.prototype.createRenderPipelineAsync = function (d) {
      if (R.after) R.asyncAfter.push(description(d));
      else R.asyncBefore++;
      return oA.call(this, d);
    };
  }
};

const clicked = async (p, id) => {
  await p.evaluate((id) => {
    const b = document.getElementById(id);
    if (!b) throw Error('missing element #' + id);
    b.click();
  }, id);
};

const waitFrames = async (p, howMany) => {
  const from = await p.evaluate(() => __test.state().sn);
  await p.waitForFunction((target) => __test.state().sn >= target, from + howMany, { polling: 50 });
};

const step = (p, kind) => p.evaluate((j) => (__pipelines.step = j), kind);

async function runFull(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HOOK);
    await p.goto(`http://localhost:${port}/#time=2026-12-26T11:30:00&clouds=0&days=60&panel=1`);
    await p.waitForFunction(() => window.__loaded && __test.state().sn >= 10, null, { polling: 100 });
    const engine = await p.evaluate(() => __loaded.engine);
    if (engine != 'WebGPU') throw Error('expected WebGPU, running ' + engine);

    // 1. First frames after the start + SKINS_LATER + rehearsal
    await step(p, 'after-start');
    await waitFrames(p, 15);

    // 2. A diagonal and downward move (multi-layer pFinal with a cross-fade, preparing tiles)
    await step(p, 'shift');
    await p.evaluate(() => {
      __test.whereTo.cx = 0.4;
      __test.whereTo.cy = -18;
    });
    await waitFrames(p, 15);

    // 3. Guests: turtle, manta, fish called from the menu, cleaner
    await step(p, 'seaTurtle');
    await clicked(p, 'p_turtle');
    await waitFrames(p, 3);
    await p.evaluate(() => __test.setHost(16.5));
    await waitFrames(p, 6);

    await step(p, 'manta');
    await clicked(p, 'p_manta');
    await waitFrames(p, 3);
    await p.evaluate(() => __test.setHost(0.55));
    await waitFrames(p, 6);

    await step(p, 'fishes-hosts');
    for (const id of ['p_f_yellowTang', 'p_f_blueTang', 'p_f_clownfish', 'p_f_butterflyfish', 'p_f_coralButterfly', 'p_f_powderTang', 'p_f_parrotfish', 'p_cleaner']) {
      await clicked(p, id);
      await waitFrames(p, 2);
    }

    // 4. Predators: grouper, lionfish, jack, moray (including the shadow and the hole)
    await step(p, 'predators');
    for (const id of ['p_d_groupers', 'p_d_lionfishes', 'p_d_jacks', 'p_d_morays']) {
      await clicked(p, id);
      await waitFrames(p, 6);
    }

    // 5. Events: cloud, starfish, bottle (front+back), net, silt, collision with a coral, behaviour at the rock, feeding
    await step(p, 'events');
    for (const id of ['p_cloud', 'p_starfish', 'p_bottle', 'p_net', 'p_silt', 'p_nibble', 'p_swimThrough', 'p_scratch', 'p_cover', 'p_collide']) {
      await clicked(p, id);
      await waitFrames(p, 5);
    }
    await p.evaluate(() => {
      __test.wrap();
      const o = { clientX: 160, clientY: 100, isPrimary: true, bubbles: true };
      dispatchEvent(new PointerEvent('pointerdown', o));
      dispatchEvent(new PointerEvent('pointerup', o));
    });
    await waitFrames(p, 6);

    // lenses over the reef and the view above the surface
    await step(p, 'lens');
    for (const id of ['health', 'algae', '']) {
      await p.evaluate((id) => __test.lens(id), id);
      await waitFrames(p, 4);
    }
    await step(p, 'surface');
    await p.evaluate(() => __test.jumpTo(0, 36));
    await waitFrames(p, 8);

    // 6. Night, the deep (flashlight fish pGlow, jellyfish pJelly, polyps, spawning) and a storm
    await step(p, 'night-depth-storm');
    await p.evaluate(() => {
      __test.powerNight();
      __test.spawning();
      __test.jumpTo(0, -60);
      const b = document.querySelector('#p_weather [data-v="2"]');
      if (b) b.click();
    });
    await waitFrames(p, 20);
    await p.evaluate(() => __test.jumpTo(0, -108));
    await waitFrames(p, 10);

    // 7. A change of the resolution and the window size
    await step(p, 'resolution');
    await p.evaluate(() => {
      const b = document.querySelector('#pm [data-v="1"]');
      if (b) b.click();
    });
    await waitFrames(p, 4);
    await p.setViewportSize({ width: 420, height: 260 });
    await waitFrames(p, 6);

    const r = await p.evaluate(() => ({ ...__pipelines, state: __test.state() }));
    return { name: 'solid-reef', r, ch };
  } finally {
    await b.close();
  }
}

async function runFirstDay(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HOOK);
    await p.goto(`http://localhost:${port}/#state=0&days=0&intro=1&panel=1`);
    await p.waitForFunction(() => window.__loaded && __test.state().sn >= 4, null, { polling: 100 });
    await step(p, 'growth-to-60-days');
    await p.evaluate(() => {
      const d = document.getElementById('p_day');
      d.value = '60';
      d.dispatchEvent(new Event('change'));
    });
    await waitFrames(p, 20);
    const r = await p.evaluate(() => ({ ...__pipelines, state: __test.state() }));
    return { name: 'first-day', r, ch };
  } finally {
    await b.close();
  }
}

// the film builds its own reef: on its first day all species arrive at once
const runFilm = (days) => async (port) => {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HOOK);
    await p.goto(`http://localhost:${port}/#state=0&days=${days}&panel=1`);
    await p.waitForFunction(() => window.__loaded && __test.state().sn >= 4, null, { polling: 100 });
    await step(p, 'film');
    await p.evaluate(() => DIRECTOR.launch());
    await waitFrames(p, 20);
    for (let i = 2; i <= 7; i++) {
      await step(p, 'film-scene-' + i);
      const bezel = await p.evaluate(() => DIRECTOR.state().running && (DIRECTOR.skipScene(), true));
      if (!bezel) ch.push('the film ended before scene ' + i);
      await waitFrames(p, 10);
    }
    await step(p, 'after-film');
    await p.evaluate(() => DIRECTOR.stop());
    await waitFrames(p, 10);
    const r = await p.evaluate(() => ({ ...__pipelines, state: __test.state() }));
    return { name: 'film-day' + days, r, ch };
  } finally {
    await b.close();
  }
};

async function runBackup(port) {
  const b = await chromium.launch({ args: PREP });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 200 } }),
      ch = [];
    p.setDefaultTimeout(180000);
    p.on('pageerror', (e) => ch.push(e.message));
    p.on('console', (m) => {
      if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 240));
    });
    await p.addInitScript(HOOK);
    await p.goto(`http://localhost:${port}/#time=2026-12-26T11:30:00&clouds=0&days=60&panel=1`);
    await p.waitForFunction(() => window.__loaded && __test.state().sn >= 4, null, { polling: 100 });
    await step(p, 'backup-faulty-pipelines');
    await p.evaluate(() => __test.clearCache());
    await p.waitForFunction(
      () => {
        const h = __test.finished();
        return h.shape && h.shadowAt && h.pictures > 0 && !h.work && !h.blendT;
      },
      null,
      { polling: 100 },
    );
    const r = await p.evaluate(() => ({ ...__pipelines, state: __test.state(), hot: __test.finished() }));
    if (!r.asyncAfter.length) ch.push('the fallback async compilation did not start');
    if (!r.state.omit) ch.push('drawing was not skipped with a missing pipeline');
    return { name: 'backup-run', r, ch };
  } finally {
    await b.close();
  }
}

const F = Buffer.from(page()),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;

let bad = 0;
for (const run of [runFull, runFirstDay, runFilm(0), runFilm(60), runBackup]) {
  try {
    const { name, r, ch } = await run(port),
      ok = !r.syncAfter.length && !ch.length && (run == runBackup || (!r.asyncAfter.length && !r.state.omit));
    if (!ok) bad++;
    console.log(
      ok ? 'OK   ' : 'ERROR',
      name.padEnd(10),
      `loading ${Math.round(r.loadMs)} ms | before: sync ${r.syncBefore}, async ${r.asyncBefore} | after: sync ${r.syncAfter.length}, async ${r.asyncAfter.length} | skipped ${r.state.omit}`,
      ch.join(' | '),
    );
    if (r.syncAfter.length) {
      const byStep = {};
      for (const x of r.syncAfter) byStep[x.step] = (byStep[x.step] || 0) + 1;
      console.log('      sync after loading:', JSON.stringify(byStep));
      console.log('      sample:', r.syncAfter.slice(0, 8).map((x) => `${x.step}(${x.targets};${x.hl};ms${x.ms};${x.cull})`).join(', '));
    }
    if (r.asyncAfter.length) {
      const byStep = {};
      for (const x of r.asyncAfter) byStep[x.step] = (byStep[x.step] || 0) + 1;
      console.log('      async after loading:', JSON.stringify(byStep));
    }
  } catch (e) {
    bad++;
    console.log('ERROR', run.name, e.message.slice(0, 300));
  }
}
srv.close();
process.exit(bad ? 1 : 0);
