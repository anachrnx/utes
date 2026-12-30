// Checks picking under the finger on a live reef: 20 taps on visible creatures, at least 18 have to hit the right one,
// and a tap into open water returns null. node tests/picking.mjs (after npm run build)
// Needs Playwright with Chrome and a built utes-web.html.
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html');

// It runs inside the page: it moves the life of the reef, goes through several vertical views and picks from the visible creatures
// those that nothing nearer covers. Only then it calls findUnderFinger() and compares the result with the target.
function provedTest() {
  measureCanvas();
  camera();
  const dt = 1 / 60;
  for (let i = 0; i < 180; i++) {
    T += dt;
    TK += dt;
    lifeStep(dt);
  }
  const proj = (p) => {
    const q = toImage(p);
    if (!q) return null;
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [q[0], q[1], w, q[2]];
  };
  const description = (o) => {
    if (!o) return 'null';
    if (o === ANEMONE) return 'anemone';
    if (o === MORAY) return 'moray';
    if (o === HOST) return 'host';
    if (o.kind) return 'coral ' + o.kind;
    if (o.type) return o.type;
    if (o.p && o.d && typeof o.n == 'string') return 'fish ' + o.n;
    if (o.q && o.h) return 'jellyfish';
    if (o.q && o.e !== undefined && o.b) return 'worm';
    if (o.C) return 'urchin';
    if (o.a && o.M && o.day !== undefined) return 'crinoid';
    if (o.a && o.t !== undefined) return 'snail';
    if (o.a) return 'shrimp';
    return '?';
  };
  // one view: all visible ones in the picture, and which of them are not covered by something nearer
  const viewDir = (whereToY) => {
    camera(0, whereToY);
    const K = [];
    const add = (species, object, p, r, visible, title) => {
      if (!visible) return;
      const q = proj(p);
      if (!q || q[0] < 0 || q[0] > PL.vw || q[1] < 0 || q[1] > PL.vh) return;
      K.push({ species, object, title, x: q[0], y: q[1], w: q[2], r: Math.max(22, r * q[3]), whereToY });
    };
    const shownFish = shownCount();
    for (let i = 0; i < FISH.length; i++) {
      const F = FISH[i];
      if (F.outside || (F.d && F.d.skin === false) || (!F.host && i >= shownFish)) continue;
      add('animal', F, F.p, F.rr || F.len * 1.1, !occluders(F.p), 'fish ' + F.n);
    }
    for (const h of SCHOOLS) {
      const n = Math.round(h.F.length * SETTINGS.fishes);
      for (let i = 0; i < n; i++) {
        const F = h.F[i];
        if (F.outside || (F.d && F.d.skin === false) || Math.abs(F.p[1] - EYE[1]) >= 34) continue;
        add('animal', F, F.p, F.len * 1.1, !occluders(F.p), 'school ' + F.n);
      }
    }
    if (MORAY && ECO.n.morays > 0.3 && !MORAY.isHidden && MORAY.st && Math.abs(MORAY.st[1] - EYE[1]) < 32 + MORAY.rr)
      add(
        'animal',
        MORAY,
        MORAY.st,
        MORAY.rr + (MORAY.state == 'hole' ? 3 : 0),
        MORAY.state == 'hole' || !occluders(MORAY.st),
        'moray',
      );
    if (HOST && HOST.who && HOST.p) add('animal', HOST, HOST.p, HOST.rr, true, 'host');
    for (const h of JELLY_GROUPS) {
      if (!jellyVisible(h)) continue;
      for (const m of h.M) if (m.al > 0.02) add('animal', m, m.p, m.k * 2.4, true, 'jellyfish');
    }
    for (const c of CORALS) {
      if (!c.v || c.hl || c.kind == 'anemone') continue;
      const k = c.r * c.v;
      add(
        'coral',
        c,
        [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4],
        k,
        true,
        'coral ' + c.kind,
      );
    }
    const sf = anemonePrepare();
    if (sf) add('anemone', ANEMONE, sf.p, sf.rr, true, 'anemone');
    for (const g of WORMS) {
      if (!g.is || Math.abs(g.p[1] - EYE[1]) >= 24 + g.rr) continue;
      for (const w of g.w) add('crumb', w, w.p, 1.6 * w.k, !occluders(w.p), 'worm');
    }
    for (const J of URCHINS)
      if (DAYS >= J.day) {
        const q = onTheWay(J.C, J.u),
          p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
        if (Math.abs(p[1] - EYE[1]) < 30) add('crumb', J, p, J.k * 5.9, !occluders(p), 'urchin');
      }
    for (const P of SNAILS)
      if (DAYS >= P.day && Math.abs(P.p[1] - EYE[1]) < 26)
        add('crumb', P, P.p, 1.7 * P.k + 0.3, !occluders(P.p), 'snail');
    if (DAYS >= 15)
      for (const K of SHRIMPS)
        if (Math.abs(K.a.p[1] - EYE[1]) < 28)
          add(
            'crumb',
            K,
            K.a.p.map((v, i) => v + K.a.n[i] * 0.5),
            4.4 * K.k,
            !occluders(K.a.p),
            'shrimp',
          );
    for (const l of CRINOIDS)
      if (l && DAYS >= l.day && Math.abs(l.a.p[1] - EYE[1]) < 28)
        add(
          'crumb',
          l,
          [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k],
          3.6 * l.k,
          !occluders(l.a.p),
          'crinoid',
        );
    if (TROUBLE && TROUBLE.type == 'starfish' && TROUBLE.st != 'gone' && TROUBLE.M && Math.abs(TROUBLE.p[1] - EYE[1]) < 44)
      add('crumb', TROUBLE, TROUBLE.p, TROUBLE.rr, !occluders(TROUBLE.p), 'starfish');
    const sortBy = [...K].sort((a, b) => a.w - b.w);
    const free = K.filter((t) => !sortBy.some((o) => o.w < t.w - 0.01 && Math.hypot(o.x - t.x, o.y - t.y) <= o.r));
    return { whereToY, K, free };
  };
  const views = [0, -18, -36, -54, -72, -90, -108].map(viewDir);
  const free = [],
    seen = new Set();
  for (const p of views)
    for (const t of p.free) {
      if (seen.has(t.object)) continue;
      seen.add(t.object);
      free.push(t);
    }
  const quotas = { animal: 10, crumb: 5, coral: 4, anemone: 1 },
    chosen = [];
  for (const species of Object.keys(quotas)) {
    const S = free
      .filter((t) => t.species == species)
      .sort((a, b) => a.whereToY - b.whereToY || a.y - b.y || a.x - b.x);
    const n = Math.min(quotas[species], S.length);
    if (species == 'crumb') {
      // one from every kind of small life (worm, slug, urchin, shrimp, feather star)
      const grouped = new Map();
      for (const t of S) {
        if (!grouped.has(t.title)) grouped.set(t.title, []);
        grouped.get(t.title).push(t);
      }
      const J = [...grouped.keys()];
      for (let i = 0; i < n; i++) {
        const g = grouped.get(J[i % J.length]),
          order = Math.floor(i / J.length),
          total = Math.ceil((n - (i % J.length)) / J.length);
        chosen.push(g[Math.floor(((order + 0.5) * g.length) / total)]);
      }
    } else for (let i = 0; i < n; i++) chosen.push(S[Math.floor((i * S.length) / n)]);
  }
  const hits = chosen.map((t) => {
    camera(0, t.whereToY);
    const r = findUnderFinger(t.x, t.y),
      correct = !!r && r.object === t.object && r.species === t.species;
    return {
      target: t.title,
      species: t.species,
      whereToY: t.whereToY,
      x: Math.round(t.x),
      y: Math.round(t.y),
      result: r ? description(r.object) : null,
      resultKind: r ? r.species : null,
      correct,
    };
  });
  const openWater = views.map((p) => {
    let best = null,
      bestDist = -Infinity;
    for (let y = 15; y < PL.vh; y += 15)
      for (let x = 15; x < PL.vw; x += 15) {
        let d = Infinity;
        for (const t of p.K) d = Math.min(d, Math.hypot(t.x - x, t.y - y) - t.r);
        if (d > bestDist) {
          bestDist = d;
          best = { x, y };
        }
      }
    camera(0, p.whereToY);
    const r = findUnderFinger(best.x, best.y);
    return {
      whereToY: p.whereToY,
      x: best.x,
      y: best.y,
      clearance: Math.round(bestDist),
      result: r ? description(r.object) : null,
      correct: !r,
    };
  });
  return {
    count: chosen.length,
    hitCount: hits.filter((x) => x.correct).length,
    hits,
    openWater,
  };
}

const html = fs
  .readFileSync(HTML, 'utf8')
  .replace('BAKE = 4096', 'BAKE = 256')
  .replace(
    'requestAnimationFrame(mainLoop)})</script>',
    `window.__pickTest=${provedTest.toString()};window.__ready=1})</script>`,
  );
if (!html.includes('window.__pickTest')) throw Error('the build has changed: the end of the loop is missing');
const srv = http.createServer((q, r) => {
  r.setHeader('content-type', 'text/html');
  r.end(html);
});
await new Promise((r) => srv.listen(0, r));
let bad = 0;
const b = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 }),
    ch = [];
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => ch.push(e.message));
  p.on('console', (m) => {
    if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 300));
  });
  await p.goto(
    `http://localhost:${srv.address().port}/?webgl#t=20&state=0&days=60&time=2026-12-26T11:30:00&clouds=0`,
  );
  await p.waitForFunction(() => window.__ready && window.__pickTest);
  const v = await p.evaluate(() => window.__pickTest());
  for (const t of v.hits)
    console.log(
      `${t.correct ? 'ok   ' : 'ERROR'} view ${String(t.whereToY).padStart(4)} ${t.species.padEnd(7)} ${t.target.padEnd(13)} to ${t.x},${t.y} -> ${t.result}`,
    );
  for (const w of v.openWater)
    console.log(
      `${w.correct ? 'ok   ' : 'ERROR'} open water, view ${String(w.whereToY).padStart(4)} to ${w.x},${w.y} (clearance ${w.clearance} px) -> ${w.result}`,
    );
  const ok = v.count >= 20 && v.hitCount >= 18 && v.openWater.every((w) => w.correct) && !ch.length;
  console.log(
    `${ok ? 'OK   ' : 'ERROR'} hit ${v.hitCount} of ${v.count}, open water ${v.openWater.filter((w) => w.correct).length}/${v.openWater.length}${ch.length ? ', errors: ' + ch.join(' | ') : ''}`,
  );
  if (!ok) bad++;
} catch (e) {
  console.log('ERROR', e.message.slice(0, 400));
  bad++;
} finally {
  await b.close();
  srv.close();
}
process.exit(bad ? 1 : 0);
