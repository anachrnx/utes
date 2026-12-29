// Manta ve filmu nesmí proplout rybami: node tests/manta-fish.mjs (po npm run build)
// Scéna s mantou běží s několika semeny a displeji. Křídlo se tu počítá znovu podle shaderu, ne přes mantaUhni().
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import { PREP, ZAC, stranka } from './compare-renderers.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scenare.find(
    (s) => s.id == 'jeden-den',
  ),
  SCENA = { ...FILM, sceny: FILM.sceny.filter((s) => s.id == 'navstevnik') };
const k = 'requestAnimationFrame(smycka)})</script>',
  html = stranka().replace(
    k,
    `{window.__bezObrazu=()=>{snimek=()=>{}};window.__krokuj=(d)=>krok(d);window.__semeno=(s)=>{sR=s};window.__dbg=(c)=>eval(c);}` +
      k,
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? html : '');
  });
await new Promise((r) => srv.listen(0, r));
let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}: ${co}`);
  if (!ok) chyb++;
};
// Poběží ve stránce: ryby, jejichž tělo je právě v křídle nebo trupu manty
const MERIDLO = `(() => {
  const PR = [[0,.335],[.08,.345],[.135,.335],[.19,.275],[.3,.205],[.45,.12],[.62,.01],[.78,-.105],[.9,-.205],[1,-.3]],
    ZA = [[0,-.47],[.05,-.455],[.1,-.395],[.18,-.315],[.3,-.235],[.45,-.19],[.62,-.18],[.78,-.205],[.9,-.258],[1,-.312]],
    K = 52,
    li = (P, x) => { let i = 0; while (i < P.length - 2 && P[i + 1][0] < x) i++; return P[i][1] + ((P[i + 1][1] - P[i][1]) * (x - P[i][0])) / (P[i + 1][0] - P[i][0]); };
  return () => {
    const m = HOST;
    if (!m || m.kdo != 'manta') return null;
    const M = m.MF, zb = m.zb ?? 1, ven = [];
    for (const [F, n] of [...RYBY.map((F) => [F, F.n]), ...HEJNA.flatMap((h) => h.F.map((F) => [F, 'hejno']))]) {
      if (F.mimo || F.chycen || F.ceka || F.stat !== undefined) continue;
      for (const s of [-0.4, 0, 0.4]) {
        const q = F.p.map((v, i) => v + (F.f ? F.f[i] * F.dl * s : 0) - M[12 + i]),
          [x, y, z] = [0, 4, 8].map((c) => (q[0] * M[c] + q[1] * M[c + 1] + q[2] * M[c + 2]) / K / K),
          a = Math.abs(z);
        if (a > 1) continue;
        const t = Math.max(0, Math.min(1, (a - 0.06) / 0.94)), b = t * t * (3 - 2 * t),
          h = (Math.sin(m.fl - b * 1.55 + x * 0.9) * 0.36 + 0.05) * b ** 1.35 * zb + 0.045 * b * (1 - zb) - Math.sin(m.fl) * 0.02 * zb * (1 - b) + 0.03 * a * a - 0.055 * a ** 4,
          tl = (0.004 + 0.086 * Math.exp(-((a / 0.185) ** 2)) + 0.034 * (1 - a) ** 1.7) * 0.8;
        if (x < li(PR, a) && x > li(ZA, a) && Math.abs(y - h) * K < tl * K + F.dl * 0.2) { ven.push(n); break; }
      }
    }
    return ven;
  };
})()`;
const b = await chromium.launch({ args: PREP });
const beh = async ([semeno, w, h, hz]) => {
  const jm = `semeno ${semeno}, ${w}×${h}, ${hz} sn/s`,
    p = await b.newPage({ viewport: { width: w, height: h } });
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => over(jm, false, e.message));
  await p.addInitScript(ZAC);
  await p.goto(`http://localhost:${srv.address().port}/?webgl&uspora=0#dni=60&mer=1`);
  await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__stav, null, { polling: 100 });
  const v = await p.evaluate(
    ([film, semeno, dt, meridlo]) => {
      __bezObrazu();
      __semeno(semeno);
      REZISER.spust(film);
      const zmer = __dbg(meridlo),
        body = () => __dbg('HEJNA.flatMap((h) => h.F).map((F) => [...F.p])'),
        uhyba = __dbg('(i) => !!mantaUhni(HOST, HEJNA.flatMap((h) => h.F)[i])'),
        o = { kroku: 0, dotyky: {}, rych: 0 };
      for (let n = 0; n < 60 * 60 && REZISER.stav().bezi; n++) {
        const pred = body();
        __krokuj(dt);
        const s = REZISER.stav(),
          r = zmer();
        if (!s.bezi || !r) continue;
        o.kroku++;
        for (const j of r) o.dotyky[`${s.zaberId} ${j}`] = (o.dotyky[`${s.zaberId} ${j}`] || 0) + 1;
        // při střihu smí ryba přeskočit, v záběru ne. Rychlejší cuknutí od korálu sem nepatří
        if (s.zaberT > dt * 1.5)
          body().forEach((q, i) => {
            const v = Math.hypot(...q.map((x, j) => x - pred[i][j])) / dt;
            if (v > o.rych && uhyba(i)) ((o.rych = v), (o.kde = `${s.zaberId} ${s.zaberT.toFixed(1)} s`));
          });
      }
      return o;
    },
    [SCENA, semeno, 1 / hz, MERIDLO],
  );
  over(`${jm}: manta je v celé scéně`, v.kroku > 40 * hz, `${v.kroku} kroků`);
  over(`${jm}: žádná ryba není v mantě`, !Object.keys(v.dotyky).length, JSON.stringify(v.dotyky));
  over(`${jm}: ryby uhýbají plynule`, v.rych < 30, `nejrychlejší ${v.rych.toFixed(0)} za vteřinu, ${v.kde}`);
  await p.close();
};
const BEHY = [1, 22, 333, 4444, 55555, 666666, 7777777, 88888888].map((s, i) => [
  s,
  ...[
    [951, 537],
    [382, 580],
    [669, 819],
  ][i % 3],
  [60, 60, 30, 60][i % 4],
]);
for (let i = 0; i < BEHY.length; i += 4) await Promise.all(BEHY.slice(i, i + 4).map(beh));
await b.close();
srv.close();
process.exit(chyb ? 1 : 0);
