// A large animal across the whole picture: node tests/big-fish.mjs [--case=grouper] [--part=1/2] [--names] (after npm run build), options see tests/cases.mjs
// 1) On a fine display the picture is wider than the fish canvas (1700 pixels). Both the grouper and the manta have to be complete, that is the same as on a coarse display.
// 2) An urchin on the rock behind the grouper must not be drawn over it.
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import { PREP, BEGIN, page } from './compare-renderers.mjs';
import { runCases } from './cases.mjs';

const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scripts.find(
  (s) => s.id == 'one-day',
);
const shot = (scene, id, drawTile) => {
  const s = structuredClone(FILM.scenes.find((x) => x.id == scene));
  s.shots = s.shots.slice(0, s.shots.findIndex((z) => z.id == id) + 1);
  return {
    film: { ...FILM, scenes: [s] },
    time: s.shots.slice(0, -1).reduce((a, z) => a + z.seconds, 0) + s.shots.at(-1).seconds * drawTile,
  };
};
const k = 'requestAnimationFrame(mainLoop)})</script>',
  html = page().replace(
    k,
    `{const _s=renderFrame;window.__sn=(v)=>{renderFrame=v?_s:()=>{}};window.__advance=(d)=>step(d);window.__dbg=(c)=>eval(c);}` +
      k,
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? html : '');
  });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: PREP });
const W = 1120,
  H = 632;
// both displays go through the same steps, so the fish stand in the same place; the picture is shrunk to 280 × 158 pixels
async function picture(engine, dpr, { film, time }, over) {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => over('error on the page', false, e.message));
  await p.addInitScript(BEGIN);
  await p.goto(`http://localhost:${srv.address().port}/?saving=0${engine == 'webgl' ? '&webgl' : ''}#days=60&scale=1`);
  await p.waitForFunction(() => window.__wait && __wait() && window.__state, null, { polling: 100 });
  // without WebGPU the page quietly switches to WebGL2 and the test would try the same thing twice
  const who = await p.evaluate(() => __engine);
  if ((who == 'WebGPU') != (engine == 'webgpu')) throw Error(`wanted ${engine}, the page draws through ${who}`);
  const v = await p.evaluate(
    async ([film, time]) => {
      DIRECTOR.launch(film);
      __sn(false);
      for (let i = 0; i < 60 * 60 && DIRECTOR.state().totalT < time; i++) __advance(1 / 60);
      __sn(true);
      DIRECTOR.pauseIt();
      // skins are baked gradually, without them a fish is not drawn
      for (let i = 0; i < 400 && !(__dbg('FILM_FRAME.cut()') && __dbg('FISH.every((F) => F.d.skin !== false)')); i++)
        await __step(false);
      const snap = async () => {
        for (let i = 0; i < 4; i++) await __step(false);
        const im = new Image();
        im.src = (await __step(true))[0];
        await im.decode();
        const c = document.createElement('canvas');
        c.width = 280;
        c.height = 158;
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(im, 0, 0, 280, 158);
        return [...x.getImageData(0, 0, 280, 158).data];
      };
      const s = await snap(),
        width = __dbg('cv.width');
      __dbg('URCHINS.forEach((j) => ((j.day0 = j.day), (j.day = 1e9)))');
      const without = await snap();
      return { s, without, width };
    },
    [film, time],
  );
  await p.close();
  return v;
}
// what percentage of pixels visibly differs
const diffPercent = (a, c) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 110) n++;
  return (n / (a.length / 4)) * 100;
};
const addCase = (kind, j, z) => ({
  kind: `${kind}/${j}`,
  async run(over) {
    const [coarse, fine] = await Promise.all([picture(j, 1, z, over), picture(j, 2, z, over)]);
    const r = diffPercent(coarse.s, fine.s);
    over(
      `${kind} (${j}) is complete on a fine display`,
      fine.width > 1700 && r < 4,
      `canvas ${fine.width}, different ${r.toFixed(2)} % of pixels`,
    );
    if (kind == 'grouper') {
      const e = Math.max(diffPercent(coarse.s, coarse.without), diffPercent(fine.s, fine.without));
      over(
        `the urchin behind the grouper (${j}) does not show through it`,
        e < 0.15,
        `different ${e.toFixed(2)} % of pixels`,
      );
    }
  },
});
let errorCount = 1;
try {
  errorCount = await runCases(
    ['webgl', 'webgpu'].flatMap((j) => [
      addCase('grouper', j, shot('cleaners-station', 'z15', 0.8)),
      addCase('manta', j, shot('visitor', 'z20', 0.4)),
    ]),
  );
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
