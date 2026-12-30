// The manta in the film must not swim through fish: node tests/manta-fish.mjs (after npm run build)
// The scene with the manta runs with several seeds and displays. The wing is computed again here by the shader, not through mantaDodge().
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import { PREP, BEGIN, page } from './compare-renderers.mjs';

const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scripts.find(
    (s) => s.id == 'one-day',
  ),
  SCENE = { ...FILM, scenes: FILM.scenes.filter((s) => s.id == 'visitor') };
const k = 'requestAnimationFrame(mainLoop)})</script>',
  html = page().replace(
    k,
    `{window.__noPicture=()=>{renderFrame=()=>{}};window.__advance=(d)=>step(d);window.__seed=(s)=>{sR=s};window.__dbg=(c)=>eval(c);}` +
      k,
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? html : '');
  });
await new Promise((r) => srv.listen(0, r));
let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}: ${what}`);
  if (!ok) errorCount++;
};
// Runs in the page: fish whose body is right now in the wing or body of the manta
const METER = `(() => {
  const PR = [[0,.335],[.08,.345],[.135,.335],[.19,.275],[.3,.205],[.45,.12],[.62,.01],[.78,-.105],[.9,-.205],[1,-.3]],
    ZA = [[0,-.47],[.05,-.455],[.1,-.395],[.18,-.315],[.3,-.235],[.45,-.19],[.62,-.18],[.78,-.205],[.9,-.258],[1,-.312]],
    K = 52,
    li = (P, x) => { let i = 0; while (i < P.length - 2 && P[i + 1][0] < x) i++; return P[i][1] + ((P[i + 1][1] - P[i][1]) * (x - P[i][0])) / (P[i + 1][0] - P[i][0]); };
  return () => {
    const m = HOST;
    if (!m || m.who != 'manta') return null;
    const M = m.MF, zb = m.zb ?? 1, out = [];
    for (const [F, n] of [...FISH.map((F) => [F, F.n]), ...SCHOOLS.flatMap((h) => h.F.map((F) => [F, 'school']))]) {
      if (F.outside || F.caught || F.waits || F.stationIndex !== undefined) continue;
      for (const s of [-0.4, 0, 0.4]) {
        const q = F.p.map((v, i) => v + (F.f ? F.f[i] * F.len * s : 0) - M[12 + i]),
          [x, y, z] = [0, 4, 8].map((c) => (q[0] * M[c] + q[1] * M[c + 1] + q[2] * M[c + 2]) / K / K),
          a = Math.abs(z);
        if (a > 1) continue;
        const t = Math.max(0, Math.min(1, (a - 0.06) / 0.94)), b = t * t * (3 - 2 * t),
          h = (Math.sin(m.fl - b * 1.55 + x * 0.9) * 0.36 + 0.05) * b ** 1.35 * zb + 0.045 * b * (1 - zb) - Math.sin(m.fl) * 0.02 * zb * (1 - b) + 0.03 * a * a - 0.055 * a ** 4,
          tl = (0.004 + 0.086 * Math.exp(-((a / 0.185) ** 2)) + 0.034 * (1 - a) ** 1.7) * 0.8;
        if (x < li(PR, a) && x > li(ZA, a) && Math.abs(y - h) * K < tl * K + F.len * 0.2) { out.push(n); break; }
      }
    }
    return out;
  };
})()`;
const b = await chromium.launch({ args: PREP });
const run = async ([seed, w, h, hz]) => {
  const kind = `seed ${seed}, ${w}×${h}, ${hz} sn/s`,
    p = await b.newPage({ viewport: { width: w, height: h } });
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => over(kind, false, e.message));
  await p.addInitScript(BEGIN);
  await p.goto(`http://localhost:${srv.address().port}/?webgl&saving=0#days=60&scale=1`);
  await p.waitForFunction(() => window.__wait && __wait() && window.__state, null, { polling: 100 });
  const v = await p.evaluate(
    ([film, seed, dt, meter]) => {
      __noPicture();
      __seed(seed);
      DIRECTOR.launch(film);
      const measureFish = __dbg(meter),
        body = () => __dbg('SCHOOLS.flatMap((h) => h.F).map((F) => [...F.p])'),
        dodges = __dbg('(i) => !!mantaDodge(HOST, SCHOOLS.flatMap((h) => h.F)[i])'),
        o = { stepCount: 0, touches: {}, rate: 0 };
      for (let n = 0; n < 60 * 60 && DIRECTOR.state().running; n++) {
        const front = body();
        __advance(dt);
        const s = DIRECTOR.state(),
          r = measureFish();
        if (!s.running || !r) continue;
        o.stepCount++;
        for (const j of r) o.touches[`${s.shotId} ${j}`] = (o.touches[`${s.shotId} ${j}`] || 0) + 1;
        // at a cut a fish may jump, in a shot it must not. A faster twitch away from a coral does not belong here
        if (s.shotT > dt * 1.5)
          body().forEach((q, i) => {
            const v = Math.hypot(...q.map((x, j) => x - front[i][j])) / dt;
            if (v > o.rate && dodges(i)) ((o.rate = v), (o.where = `${s.shotId} ${s.shotT.toFixed(1)} s`));
          });
      }
      return o;
    },
    [SCENE, seed, 1 / hz, METER],
  );
  over(`${kind}: the manta is in the whole scene`, v.stepCount > 40 * hz, `${v.stepCount} steps`);
  over(`${kind}: no fish is inside the manta`, !Object.keys(v.touches).length, JSON.stringify(v.touches));
  over(`${kind}: fish dodge smoothly`, v.rate < 30, `fastest ${v.rate.toFixed(0)} per second, ${v.where}`);
  await p.close();
};
const RUNS = [1, 22, 333, 4444, 55555, 666666, 7777777, 88888888].map((s, i) => [
  s,
  ...[
    [951, 537],
    [382, 580],
    [669, 819],
  ][i % 3],
  [60, 60, 30, 60][i % 4],
]);
for (let i = 0; i < RUNS.length; i += 4) await Promise.all(RUNS.slice(i, i + 4).map(run));
await b.close();
srv.close();
process.exit(errorCount ? 1 : 0);
