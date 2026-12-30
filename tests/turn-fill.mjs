// Sides of corals and rock that only come into view while turning must not be grainy or flat brown patches: node tests/turn-fill.mjs
// The camera jumps by 25° (by 20° from close up at the moray) before the new picture is ready, so the page has to fill in the places without a picture by itself.
// After a while the picture is ready and the same places are compared: how grainy they are, how the colour differs and whether a light patch is left of a shade.
// Where the backup (the whole reef from far away) shows through under the sharp picture, the rock must not be blue from the water between it and the backup.
// Time stands still and the fish are switched off.
// Needs Playwright and npm run build. PHOTOS=<folder> saves the pictures, PAGE=<utes-web.html> tries another build.
import fs from 'fs';
import http from 'http';
import { chromium } from './browser-pool.mjs';
import { PREP, BEGIN, page } from './compare-renderers.mjs';
const PHOTOS = process.env.PHOTOS;
let S = process.env.PAGE
  ? fs.readFileSync(process.env.PAGE, 'utf8').replace('BAKE = 4096', 'BAKE = 2048')
  : page();
const swap = (a, b) => {
  if (!S.includes(a)) throw Error('the build has changed: ' + a);
  S = S.split(a).join(b);
};
// __m = 1 shows in white, in place of the picture, the places that no finished picture has seen
swap('float st=1.,lo=max(1.1,', 'float gap=0.;float st=1.,lo=max(1.1,');
swap('rgb*wb,f);', 'rgb*wb,f);gap=1.-f;');
swap('o=vec4(c+n/255.,uAl);', 'o=uAl>1.5?vec4(vec3(step(.9,gap)),1.):vec4(c+n/255.,uAl);');
swap('uAl: al', 'uAl: window.__m ? 2 : al');
swap(
  'requestAnimationFrame(mainLoop)})</script>',
  `window.__state=window.__state||(()=>0);window.__turn=(deg,z)=>{const p=z||FREE_POSE()||freeDefault(whereTo.x,whereTo.y);p.a=deg/57.29578;FREE_POSE(p)};` +
    'requestAnimationFrame(mainLoop)})</script>',
);
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? S : '');
});
await new Promise((r) => srv.listen(0, r));
let errorCount = 0;
const over = (kind, ok, what) => {
  if (!ok) errorCount++;
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}: ${what}`);
};
const b = await chromium.launch({ args: PREP });
try {
  const p = await b.newPage({ viewport: { width: 382, height: 580 } }),
    ch = [];
  p.setDefaultTimeout(6e5);
  p.on('pageerror', (e) => ch.push(e.message));
  await p.addInitScript(BEGIN);
  await p.goto(`http://localhost:${srv.address().port}/?webgl#t=20&state=0&days=60&scale=1&panel=1&without=fish0`);
  await p.waitForFunction(() => window.__wait && __wait() && window.__turn, null, { polling: 200 });
  const steps = (n) =>
      p.evaluate(async (n) => {
        for (let i = 0; i < n; i++) await __step();
      }, n),
    photo = async (kind, m = 0) => {
      const o = await p.evaluate(async (m) => {
        window.__m = m;
        const o = (await __step(true))[0];
        window.__m = 0;
        return o;
      }, m);
      if (PHOTOS) fs.writeFileSync(`${PHOTOS}/${kind}.png`, Buffer.from(o.split(',')[1], 'base64'));
      return o;
    };
  await steps(3);
  // The limits keep a distance on both sides. Grain: 6.0 to 9.7 before the fix, 2.2 to 3.2 after it. Blue area at the moray: 4.3 % of the picture, 0.3 % after it.
  const MORAY = { c: [8.7, -7.7, 19.5], a: 0, e: 0.0316, d: 45 };
  for (const [place, deg, z] of [
    ['initial view', 25],
    ['initial view', -25],
    ['at the moray', 20, MORAY],
    ['at the moray', -20, MORAY],
  ]) {
    const kind = `${place}, turned by ${deg}°`;
    await p.evaluate((z) => __turn(0, z), z);
    await steps(70);
    await p.evaluate((a) => __turn(a), deg);
    const before = await photo(`${z ? 'moray' : 'initial'}${deg}-moving`),
      gaps = await photo(`${z ? 'moray' : 'initial'}${deg}-no-picture`, 1);
    await steps(70);
    const finished = await photo(`${z ? 'moray' : 'initial'}${deg}-finished`),
      r = await p.evaluate(
        async (U) => {
          const [A, M, B] = await Promise.all(
              U.map(async (u) => {
                const i = new Image();
                i.src = u;
                await i.decode();
                const c = document.createElement('canvas');
                c.width = i.width;
                c.height = i.height;
                const x = c.getContext('2d', { willReadFrequently: true });
                x.drawImage(i, 0, 0);
                return x.getImageData(0, 0, c.width, c.height);
              }),
            ),
            w = A.width,
            h = A.height,
            outside = (x, y) => M.data[(y * w + x) * 4] > 250,
            brightness = (o, x, y) => {
              const i = (y * w + x) * 4;
              return (o.data[i] + o.data[i + 1] + o.data[i + 2]) / 3;
            };
          // Grain is a point that differs from its four neighbours. The colour is compared by squares of 12 × 12, so that fine drawing does not decide.
          let n = 0,
            zA = 0,
            zB = 0,
            color = 0,
            lighter = 0,
            squares = 0;
          for (let y = 1; y < h - 1; y++)
            for (let x = 1; x < w - 1; x++) {
              if (!outside(x, y) || !outside(x - 1, y) || !outside(x + 1, y) || !outside(x, y - 1) || !outside(x, y + 1)) continue;
              const grain = (o) =>
                Math.abs(
                  brightness(o, x, y) - (brightness(o, x - 1, y) + brightness(o, x + 1, y) + brightness(o, x, y - 1) + brightness(o, x, y + 1)) / 4,
                );
              n++;
              zA += grain(A);
              zB += grain(B);
            }
          for (let y = 0; y + 12 <= h; y += 12)
            for (let x = 0; x + 12 <= w; x += 12) {
              const s = [0, 0, 0, 0, 0, 0, 0];
              for (let j = y; j < y + 12; j++)
                for (let i = x; i < x + 12; i++)
                  if (outside(i, j)) {
                    const k = (j * w + i) * 4;
                    s[6]++;
                    for (let c = 0; c < 3; c++) ((s[c] += A.data[k + c]), (s[c + 3] += B.data[k + c]));
                  }
              if (s[6] < 100) continue;
              squares++;
              color += Math.hypot(s[0] - s[3], s[1] - s[4], s[2] - s[5]) / s[6];
              lighter += Math.max(0, s[0] + s[1] + s[2] - s[3] - s[4] - s[5]) / 3 / s[6];
            }
          // how much bluer a point is than in the finished picture; here the whole picture counts, not only the places without a picture
          let blue = 0;
          for (let k = 0; k < w * h * 4; k += 4)
            if (A.data[k + 2] - A.data[k + 1] - (B.data[k + 2] - B.data[k + 1]) > 40) blue++;
          return {
            share: (100 * n) / w / h,
            blue: (100 * blue) / w / h,
            grain: zA / n,
            finished: zB / n,
            color: color / squares,
            lighter: lighter / squares,
            squares,
          };
        },
        [before, gaps, finished],
      );
    over(
      `${kind}: there are places without a picture, the test has something to measure`,
      r.share > 1 && r.squares >= 8,
      `${r.share.toFixed(1)} % of the picture`,
    );
    over(
      `${kind}: filled-in places are not grainy`,
      r.grain < 4.5,
      `${r.grain.toFixed(1)}, finished picture ${r.finished.toFixed(1)}`,
    );
    over(`${kind}: rock from the backup is not blue`, r.blue < 1.5, `${r.blue.toFixed(1)} % of the picture is bluer`);
    // only safeguards: a light patch in the shade and a completely different colour, black for example
    if (z) over(`${kind}: no light patches in place of a shade`, r.lighter < 12, `lighter by ${r.lighter.toFixed(1)} of 255`);
    over(`${kind}: the filled-in colour is not completely different`, r.color < 65, `difference ${r.color.toFixed(0)} of 255`);
  }
  over('no errors on the page', !ch.length, ch.slice(0, 2).join(' | ') || 'none');
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
