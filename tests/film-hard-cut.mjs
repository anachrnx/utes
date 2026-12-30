// Checks that a hard cut in the film never shows an unfinished picture: node tests/film-hard-cut.mjs [portrait|landscape] [--part=1/4] [--case=webgpu] [--names]
// Eight independent cases: two windows × two scripts × two engines; options see tests/cases.mjs.
// It runs the pilot on both engines (WebGL2 and WebGPU), takes the first frame after every cut,
// then freezes the film (time stands, the camera stays), lets everything being drawn finish and takes the same pose again.
// The first frame has to match the settled one. It stands on a frozen clock like compare-renderers.mjs.
// Needs Playwright with Chrome and a built utes-web.html (npm run build). Output: tests/output/
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP, MODE, BEGIN, page } from './compare-renderers.mjs';
import { runCases } from './cases.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  OUT_DIR = process.env.OUT_DIR || HERE + '/output';
fs.mkdirSync(OUT_DIR, { recursive: true });

// Windows: the Duo in portrait (outer display) and landscape. The framing differs, hence both.
const WINDOWS = { portrait: [382, 580], landscape: [951, 537] };
// Limit: the share of 16×16 px blocks with a difference of averages over 8/255. Live animals (spines of the urchin in shot p24) are still
// settling after a cut and make about 1.7%; a missing background picture makes tens of percent (test: with preparing the shot switched off it was 61%).
const BOUND = { blocks: 0.025, check: 3 }; // the same limit as when comparing the engines
const SETTLE = 45; // frames for which a frozen film is left to finish drawing

// In the browser: the pilot runs frame by frame and every cut gives a pair of pictures.
const RUN = async ({ settling, script }) => {
  const state = () => DIRECTOR.state();
  const orig = HTMLCanvasElement.prototype.toDataURL;
  const cv = document.getElementById('c');
  // The last frame of the previous shot: every frame is copied to one of two canvases (the other one holds the one before it) and it is read
  // only when a cut comes. Encoding an image for it 60× a second cost more than the drawing itself.
  const copy = [0, 1].map(() =>
    Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }).getContext('2d'),
  );
  let current = 0;
  const copyFrame = () => {
    current ^= 1;
    const x = copy[current];
    if (x.canvas.width != cv.width || x.canvas.height != cv.height)
      Object.assign(x.canvas, { width: cv.width, height: cv.height });
    x.globalCompositeOperation = 'copy';
    x.drawImage(cv, 0, 0);
  };
  window.__state = () => ''; // nobody compares the state of life here, so it is not put together
  let last = null,
    forces = false,
    change = null,
    curtain = null;
  // __step always takes the picture right after a frame is drawn; a real photo is returned only for the first frame of a new shot
  HTMLCanvasElement.prototype.toDataURL = function (...a) {
    if (this !== cv) return orig.apply(this, a);
    const z = state().shotId;
    const fresh = last !== null && z !== null && z !== last;
    if (z !== null) last = z;
    if (!fresh && !forces) {
      copyFrame();
      return '';
    }
    const data = orig.apply(this, a);
    if (fresh)
      change = { shot: z, time: state().totalT, curtain, picture: state().imageReady, data, preceding: copy[current] };
    if (!forces) copyFrame();
    return data;
  };
  const evaluated = DIRECTOR.cameraAdapter.evaluate;
  DIRECTOR.cameraAdapter.evaluate = function (shot, u, context) {
    const r = evaluated.call(this, shot, u, context);
    if (r) curtain = r.curtain;
    return r;
  };
  const N = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    const c = document.createElement('canvas');
    c.width = i.width;
    c.height = i.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0);
    return x.getImageData(0, 0, c.width, c.height).data;
  };
  DIRECTOR.launch(script);
  await __step(true);
  const recordings = [];
  let frameCount = 0;
  while (state().running && !state().completed && frameCount < 60 * 90) {
    await __step(true);
    frameCount++;
    if (!change) continue;
    const info = change;
    change = null;
    // freezing: time stands, camera and light stay, only tiles and textures are being finished
    DIRECTOR.pauseIt();
    for (let i = 0; i < settling; i++) await __step(false);
    forces = true;
    const settled = (await __step(true))[0];
    forces = false;
    DIRECTOR.resume();
    const [a, b] = [await N(info.data), await N(settled)];
    let sumOf = 0,
      over8 = 0,
      max = 0;
    const width = cv.width,
      difference = new ImageData(width, cv.height);
    for (let p = 0; p < a.length; p += 4) {
      const d = (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2])) / 3;
      sumOf += d;
      if (d > 8) over8++;
      if (d > max) max = d;
      difference.data[p] = difference.data[p + 1] = difference.data[p + 2] = Math.min(255, d * 4);
      difference.data[p + 3] = 255;
    }
    // 16×16 px blocks: a missing tile or shadow changes the average of a whole block, the movement of urchin spines and fish does not
    const BL = 16,
      bw = Math.ceil(width / BL),
      bh = Math.ceil(cv.height / BL);
    let blockCount = 0,
      blocksOver8 = 0,
      blockSum = 0;
    for (let by = 0; by < bh; by++)
      for (let bx = 0; bx < bw; bx++) {
        let ra = 0,
          rb = 0,
          m = 0;
        for (let y = by * BL; y < Math.min(cv.height, by * BL + BL); y++)
          for (let x = bx * BL; x < Math.min(width, bx * BL + BL); x++) {
            const p = (y * width + x) * 4;
            ra += a[p] + a[p + 1] + a[p + 2];
            rb += b[p] + b[p + 1] + b[p + 2];
            m++;
          }
        const d = Math.abs(ra - rb) / (3 * m);
        blockCount++;
        blockSum += d;
        if (d > 8) blocksOver8++;
      }
    const cd = document.createElement('canvas');
    cd.width = width;
    cd.height = cv.height;
    cd.getContext('2d').putImageData(difference, 0, 0);
    const n = a.length / 4;
    // sensitivity check: the last frame of the previous shot has to differ clearly from the settled new one
    const c = info.preceding.getImageData(0, 0, width, cv.height).data;
    let check = 0;
    for (let p = 0; p < c.length; p += 4)
      check += (Math.abs(c[p] - b[p]) + Math.abs(c[p + 1] - b[p + 1]) + Math.abs(c[p + 2] - b[p + 2])) / 3;
    recordings.push({
      check: check / n,
      shot: info.shot,
      time: info.time,
      curtain: info.curtain,
      picture: info.picture,
      average: sumOf / n,
      blocks: blocksOver8 / blockCount,
      blocksAverage: blockSum / blockCount,
      over8: over8 / n,
      max: Math.round(max),
      photoFirst: info.data,
      photoSettled: settled,
      photoDiff: cd.toDataURL('image/png'),
    });
  }
  return { recordings, frameCount, completed: state().completed, engine: __engine };
};

const browser = () => (browser.b ||= chromium.launch({ args: PREP })); // one for the whole run, every case has its own window
async function run(engine, port, windowSize, script) {
  const p = await (
      await browser()
    ).newPage({ viewport: { width: windowSize[0], height: windowSize[1] }, deviceScaleFactor: 1 }),
    errors = [];
  try {
    p.setDefaultTimeout(6e5);
    p.on('console', (m) => {
      const t = m.text();
      if (m.type() == 'error' && !/404/.test(t)) errors.push(t.slice(0, 300));
    });
    // with an error the case cannot pass any more, so it does not wait for the loading of a page that got stuck on it
    const crashed = new Promise((_, ne) => p.on('pageerror', (e) => (errors.push(e.message), ne(e))));
    crashed.catch(() => {});
    await p.addInitScript(BEGIN);
    await p.goto(
      `http://localhost:${port}/?${engine == 'webgl' ? 'webgl&' : ''}${MODE}#days=60&scale=${process.env.LIGHT ? '.3' : '1'}`,
    );
    await Promise.race([
      crashed,
      p.waitForFunction(() => window.__wait && __wait() && window.__state, null, { polling: 100 }),
    ]);
    const v = await p.evaluate(RUN, { settling: SETTLE, script });
    return { ...v, errors };
  } finally {
    await p.close();
  }
}

// Two scripts: the pilot as it is, and the pilot where every transition is a hard cut (also those that are a cross-fade in the film).
// The second one tests cuts to all places of the pilot, also distant ones where the picture of the reef may not be ready in advance.
const pilot = JSON.parse(fs.readFileSync(HERE + '/../data/film-scripts.json', 'utf8')).scripts.find(
  (s) => s.id == 'pilot',
);
const SCRIPTS = {
  pilot,
  'pilot-all-cuts': {
    ...structuredClone(pilot),
    id: 'pilot-all-cuts',
    scenes: structuredClone(pilot.scenes).map((sc) => ({
      ...sc,
      shots: sc.shots.map((z) => ({ ...z, camera: { ...z.camera, transition: 'cut' } })),
    })),
  },
};
// about how many seconds a case takes; after every cut it waits for settling, and where there are cuts everywhere it is longer
const S = { pilot: 22, 'pilot-all-cuts': 30 };
const pick = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const names = pick.length ? pick : Object.keys(WINDOWS);
if (names.some((j) => !WINDOWS[j])) {
  console.error(
    'Usage: node tests/film-hard-cut.mjs [' + Object.keys(WINDOWS).join('|') + '] [--part=1/4] [--case=name] [--names]',
  );
  process.exit(2);
}
const F = Buffer.from(page()),
  srv = http.createServer((q, r) => {
    if (/^\/(\?|$)/.test(q.url)) {
      r.setHeader('content-type', 'text/html');
      r.end(F);
    } else {
      r.statusCode = 404;
      r.end();
    }
  });
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
const checkOne = async (kind, sj, engine, over) => {
  const v = await run(engine, port, WINDOWS[kind], SCRIPTS[sj]);
  const hard = v.recordings.filter((z) => !(z.curtain > 0.02)); // a cut without a cross-fade: the first frame is visible right away
  const torn = hard.filter((z) => z.blocks >= BOUND.blocks);
  const worst = (k) => Math.max(0, ...hard.map((z) => z[k]));
  for (const z of v.recordings) {
    const basis = `${OUT_DIR}/film-cut-${kind}-${sj}-${engine}-${String(Math.round(z.time * 10)).padStart(4, '0')}`;
    if (torn.includes(z)) {
      fs.writeFileSync(basis + '-first.png', Buffer.from(z.photoFirst.split(',')[1], 'base64'));
      fs.writeFileSync(basis + '-settled.png', Buffer.from(z.photoSettled.split(',')[1], 'base64'));
      fs.writeFileSync(basis + '-difference.png', Buffer.from(z.photoDiff.split(',')[1], 'base64'));
      z.pictures = `${path.relative(process.cwd(), basis)}-{first,settled,difference}.png`;
    }
    delete z.photoFirst;
    delete z.photoSettled;
    delete z.photoDiff;
  }
  fs.writeFileSync(`${OUT_DIR}/film-cut-${kind}-${sj}-${engine}.json`, JSON.stringify(v, null, 1));
  over('the pilot finished', v.completed, `${v.frameCount} frames`);
  over('page without errors', !v.errors.length, v.errors.slice(0, 3).join(' | '));
  over('the right renderer draws', v.engine == (engine == 'webgl' ? 'WebGL2' : 'WebGPU'), v.engine);
  over(
    'the first frame after a cut is finished',
    hard.length > 0 && !torn.length,
    `cuts ${v.recordings.length} (without a cross-fade ${hard.length}), worst blocks over 8: ${(worst('blocks') * 100).toFixed(2)} % (pixels ${(worst('over8') * 100).toFixed(2)} %)` +
      torn
        .map(
          (z) =>
            `\n       cut at ${z.time.toFixed(1)} s, shot ${z.shot}: blocks above 8: ${(z.blocks * 100).toFixed(2)} %, pixels ${(z.over8 * 100).toFixed(3)} %, max ${z.max}, ${z.pictures}`,
        )
        .join(''),
  );
  // without this check the test would pass even on an empty picture: the previous shot has to differ noticeably from the settled one
  over(
    'the shots differ from each other (sensitivity)',
    worst('check') > BOUND.check,
    `${worst('check').toFixed(1)}/255`,
  );
};
const wrong = await runCases(
  names.flatMap((kind) =>
    Object.keys(SCRIPTS).flatMap((sj) =>
      ['webgl', 'webgpu'].map((engine) => ({
        kind: `${kind}/${sj}/${engine}`,
        s: S[sj],
        run: (over) => checkOne(kind, sj, engine, over),
      })),
    ),
  ),
);
await (await browser.b)?.close();
srv.close();
process.exit(wrong ? 1 : 0);
