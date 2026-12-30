// Zooming in ends where the player pointed (#53): it zooms out to the whole reef, zooms in with fingers or ctrl and the wheel to a chosen coral and that has to be
// in the middle of the picture. node tests/zoom-in.mjs (needs Playwright and npm run build)
// ONLY='[466,678,"fingers"]' runs only one page, PHOTOS=<folder> saves pictures to be checked by eye.
import fs from 'fs';
import http from 'http';
import { chromium, PREP } from './browser-pool.mjs';
const HOOK = 'requestAnimationFrame(mainLoop)})</script>',
  S = fs.readFileSync(process.env.PAGE || 'utes-web.html', 'utf8'),
  PHOTOS = process.env.PHOTOS;
if (!S.includes(HOOK)) throw Error('the build has changed');
const F = Buffer.from(
    S.replace(
      HOOK,
      `window.__k=()=>({x:EYE[0],y:EYE[1],d:FREE_DIST||79,calm:!motionActive});` +
        // corals and the place on the screen where the centre of each is; covered ones are not offered
        `window.__corals=()=>CORALS.map((c,i)=>{if(!c.v||c.hl||c.kind=='anemone')return null;const k=c.r*c.v*.4,p=c.p.map((v,j)=>v+c.u[j]*k),q=toImage(p);` +
        `return q&&{i,kind:c.kind,x:q[0],y:q[1],p,covered:occluders(p,c)}}).filter(Boolean);` +
        HOOK,
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const b = await chromium.launch({ args: PREP });
const page = async ([w, h, withWhat]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    kind = `${w}×${h}, ${withWhat}`,
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#state=0&days=60&panel=1`);
  await p.waitForFunction(() => window.__k, null, { polling: 100 });
  await p.waitForTimeout(3000);
  const s = await c.newCDPSession(p),
    T = (type, pts) =>
      s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }),
    // waits until the camera arrives and the picture is finished
    calm = async () => {
      await p.waitForTimeout(200);
      await p.waitForFunction(() => __k().calm, null, { polling: 50, timeout: 10000 }).catch(() => {});
      return p.evaluate(() => __k());
    },
    // distances of the fingers one after another; the fingers stay on the glass all the time and their centre in place
    press = async (x, y, ...r) => {
      const m = (d) => [
        [x - d / 2, y],
        [x + d / 2, y],
      ];
      await T('touchStart', [m(r[0])[0]]);
      await T('touchStart', m(r[0]));
      for (let j = 1; j < r.length; j++)
        for (let i = 1; i <= 12; i++) {
          await T('touchMove', m(r[j - 1] + ((r[j] - r[j - 1]) * i) / 12));
          await p.waitForTimeout(16);
        }
      await T('touchEnd', []);
      return calm();
    },
    wheel = async (dy, n) => {
      await p.keyboard.down('Control');
      for (let i = 0; i < n; i++) {
        await p.mouse.wheel(0, dy);
        await p.waitForTimeout(16);
      }
      await p.keyboard.up('Control');
      return calm();
    },
    out = async () => {
      if (withWhat == 'fingers') return press(w / 2, h / 2, 420, 60);
      await p.mouse.move(w / 2, h / 2);
      return wheel(10, 22);
    },
    coral = (i) => p.evaluate((i) => __corals().find((k) => k.i == i), i),
    fromCenter = (k) => Math.hypot(k.x - w / 2, k.y - h / 2),
    photo = (n) => PHOTOS && p.screenshot({ path: `${PHOTOS}/${w}_${withWhat}_${n}.jpg`, type: 'jpeg', quality: 80 });
  if (withWhat == 'fingers') {
    // the spread must not hit the largest distance, a piece of the drag would get lost there
    const startedAt = await p.evaluate(() => __k()),
      back = await press(w / 2, h / 2, 330, 160, 330);
    over(
      `${kind}: zooming out and in with one gesture returns to the start`,
      Math.abs(back.y - startedAt.y) < 3 && Math.abs(back.d - startedAt.d) < 3,
      `height ${startedAt.y.toFixed(1)} → ${back.y.toFixed(1)}, distance ${startedAt.d.toFixed(0)} → ${back.d.toFixed(0)}`,
    );
  }
  const wide = await out();
  await photo('wide');
  // corals farthest to the left, right, top and bottom; at the edge there must be room for the fingers, below -119 the camera may not go
  const visibleNow = (await p.evaluate(() => __corals())).filter(
      (k) => !k.covered && k.p[1] > -119 && k.x > 60 && k.x < w - 60 && k.y > 40 && k.y < h - 40,
    ),
    best = (f) => visibleNow.reduce((a, k) => (f(k) > f(a) ? k : a)),
    targets = {
      left: best((k) => -k.x),
      right: best((k) => k.x),
      top: best((k) => -k.y),
      below: best((k) => (k.x < w * 0.7 ? k.y : 0)),
    };
  let first = true;
  for (const [where, { i, kind: species, p: P }] of Object.entries(targets)) {
    const from = first ? wide : await out();
    first = false;
    let k = await coral(i),
      v = from,
      lost = false;
    const startedAt = fromCenter(k);
    if (withWhat != 'fingers') await p.mouse.move(k.x, k.y);
    for (let n = 0; n < 6 && v.d > 80 && !lost; n++) {
      if (withWhat == 'fingers') {
        // every further pinch starts where the coral is right now; the distance changes with the power 1.5 of the spread (FREE_ZOOM)
        const r = Math.min(2 * Math.min(k.x, w - k.x) - 8, 330);
        v = await press(k.x, k.y, r / Math.min(4, (v.d / 76) ** (1 / 1.5)), r);
      } else v = await wheel(-6, Math.min(10, Math.ceil(Math.log(v.d / 76) / 0.06))); // the mouse does not move meanwhile
      k = await coral(i);
      lost = !k || k.x < 0 || k.x > w || k.y < 0 || k.y > h;
    }
    await photo(where);
    over(
      `${kind}: coral ${where} ends in the middle`,
      !lost && v.d < 90 && fromCenter(k) < 0.08 * Math.min(w, h),
      `${species} [${P.map((x) => x.toFixed(0))}] ${startedAt.toFixed(0)} → ${k ? fromCenter(k).toFixed(0) : '?'} px from the centre, distance ${from.d.toFixed(0)} → ${v.d.toFixed(0)}${lost ? ', disappeared from the picture' : ''}`,
    );
  }
  const again = await out();
  over(
    `${kind}: then the whole reef fits again`,
    again.d > 200 && ['x', 'y', 'd'].every((o) => Math.abs(again[o] - wide[o]) < 1),
    `eye ${wide.x.toFixed(1)}, ${wide.y.toFixed(1)} → ${again.x.toFixed(1)}, ${again.y.toFixed(1)}, distance ${again.d.toFixed(0)}`,
  );
  if (ch.length) over(`${kind}: errors on the page`, false, ch[0]);
  await c.close();
};
try {
  await Promise.all(
    (process.env.ONLY
      ? [JSON.parse(process.env.ONLY)]
      : [
          [466, 678, 'fingers'],
          [466, 678, 'wheel'],
        ]
    ).map(page),
  );
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
