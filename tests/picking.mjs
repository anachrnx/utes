// Ověří výběr pod prstem na živém útesu: 20 klepnutí na viditelné tvory, aspoň 18 musí trefit toho správného,
// a klepnutí do volné vody vrátí null. node tests/picking.mjs (po npm run build)
// Potřebuje Playwright s Chromem a sestavený utes-web.html.
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html');

// Běží uvnitř stránky: posune život útesu, projde několik svislých pohledů a vybere z viditelných tvorů
// ty, které nezakrývá nic bližšího. Teprve pak zavolá najdiPodPrstem() a porovná výsledek s cílem.
function provedTest() {
  zmerPlatno();
  kamera();
  const dt = 1 / 60;
  for (let i = 0; i < 180; i++) {
    T += dt;
    TK += dt;
    krokZivota(dt);
  }
  const proj = (p) => {
    const q = naObr(p);
    if (!q) return null;
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [q[0], q[1], w, q[2]];
  };
  const popis = (o) => {
    if (!o) return 'null';
    if (o === SAS) return 'sasanka';
    if (o === MUR) return 'murena';
    if (o === HOST) return 'host';
    if (o.jm) return 'koral ' + o.jm;
    if (o.typ) return o.typ;
    if (o.p && o.d && typeof o.n == 'string') return 'ryba ' + o.n;
    if (o.q && o.h) return 'meduza';
    if (o.q && o.e !== undefined && o.b) return 'cerv';
    if (o.C) return 'jezek';
    if (o.a && o.M && o.den !== undefined) return 'lilie';
    if (o.a && o.t !== undefined) return 'plz';
    if (o.a) return 'kreveta';
    return '?';
  };
  // jeden pohled: všichni viditelní, kteří jsou v obraze, a kteří z nich nejsou zakrytí něčím bližším
  const pohled = (kamY) => {
    kamera(0, kamY);
    const K = [];
    const pridej = (druh, objekt, p, r, videt, nazev) => {
      if (!videt) return;
      const q = proj(p);
      if (!q || q[0] < 0 || q[0] > PL.vw || q[1] < 0 || q[1] > PL.vh) return;
      K.push({ druh, objekt, nazev, x: q[0], y: q[1], w: q[2], r: Math.max(22, r * q[3]), kamY });
    };
    const zobr = zobrazenych();
    for (let i = 0; i < RYBY.length; i++) {
      const F = RYBY[i];
      if (F.mimo || (F.d && F.d.kuze === false) || (!F.host && i >= zobr)) continue;
      pridej('zvire', F, F.p, F.rr || F.dl * 1.1, !zakryte(F.p), 'ryba ' + F.n);
    }
    for (const h of HEJNA) {
      const n = Math.round(h.F.length * NAS.ryby);
      for (let i = 0; i < n; i++) {
        const F = h.F[i];
        if (F.mimo || (F.d && F.d.kuze === false) || Math.abs(F.p[1] - OKO[1]) >= 34) continue;
        pridej('zvire', F, F.p, F.dl * 1.1, !zakryte(F.p), 'hejno ' + F.n);
      }
    }
    if (MUR && EKO.n.mur > 0.3 && !MUR.skryta && MUR.st && Math.abs(MUR.st[1] - OKO[1]) < 32 + MUR.rr)
      pridej(
        'zvire',
        MUR,
        MUR.st,
        MUR.rr + (MUR.stav == 'dira' ? 3 : 0),
        MUR.stav == 'dira' || !zakryte(MUR.st),
        'murena',
      );
    if (HOST && HOST.kdo && HOST.p) pridej('zvire', HOST, HOST.p, HOST.rr, true, 'host');
    for (const h of SMECKY) {
      if (!medVidet(h)) continue;
      for (const m of h.M) if (m.al > 0.02) pridej('zvire', m, m.p, m.k * 2.4, true, 'meduza');
    }
    for (const c of KOR) {
      if (!c.v || c.hl || c.jm == 'sasanka') continue;
      const k = c.r * c.v;
      pridej(
        'koral',
        c,
        [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4],
        k,
        true,
        'koral ' + c.jm,
      );
    }
    const sf = sasPriprav();
    if (sf) pridej('sasanka', SAS, sf.p, sf.rr, true, 'sasanka');
    for (const g of CERVI) {
      if (!g.je || Math.abs(g.p[1] - OKO[1]) >= 24 + g.rr) continue;
      for (const w of g.w) pridej('drobek', w, w.p, 1.6 * w.k, !zakryte(w.p), 'cerv');
    }
    for (const J of JEZCI)
      if (DNU >= J.den) {
        const q = naCeste(J.C, J.u),
          p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
        if (Math.abs(p[1] - OKO[1]) < 30) pridej('drobek', J, p, J.k * 5.9, !zakryte(p), 'jezek');
      }
    for (const P of PLZI)
      if (DNU >= P.den && Math.abs(P.p[1] - OKO[1]) < 26)
        pridej('drobek', P, P.p, 1.7 * P.k + 0.3, !zakryte(P.p), 'plz');
    if (DNU >= 15)
      for (const K of KREV)
        if (Math.abs(K.a.p[1] - OKO[1]) < 28)
          pridej(
            'drobek',
            K,
            K.a.p.map((v, i) => v + K.a.n[i] * 0.5),
            4.4 * K.k,
            !zakryte(K.a.p),
            'kreveta',
          );
    for (const l of LILIE)
      if (l && DNU >= l.den && Math.abs(l.a.p[1] - OKO[1]) < 28)
        pridej(
          'drobek',
          l,
          [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k],
          3.6 * l.k,
          !zakryte(l.a.p),
          'lilie',
        );
    if (NEPO && NEPO.typ == 'hvezda' && NEPO.st != 'pryc' && NEPO.M && Math.abs(NEPO.p[1] - OKO[1]) < 44)
      pridej('drobek', NEPO, NEPO.p, NEPO.rr, !zakryte(NEPO.p), 'hvezda');
    const seraz = [...K].sort((a, b) => a.w - b.w);
    const volne = K.filter((t) => !seraz.some((o) => o.w < t.w - 0.01 && Math.hypot(o.x - t.x, o.y - t.y) <= o.r));
    return { kamY, K, volne };
  };
  const pohledy = [0, -18, -36, -54, -72, -90, -108].map(pohled);
  const volne = [],
    videne = new Set();
  for (const p of pohledy)
    for (const t of p.volne) {
      if (videne.has(t.objekt)) continue;
      videne.add(t.objekt);
      volne.push(t);
    }
  const kvoty = { zvire: 10, drobek: 5, koral: 4, sasanka: 1 },
    vybrane = [];
  for (const druh of Object.keys(kvoty)) {
    const S = volne
      .filter((t) => t.druh == druh)
      .sort((a, b) => a.kamY - b.kamY || a.y - b.y || a.x - b.x);
    const n = Math.min(kvoty[druh], S.length);
    if (druh == 'drobek') {
      // po jednom od každého druhu drobného života (červ, plž, ježek, kreveta, lilijice)
      const skup = new Map();
      for (const t of S) {
        if (!skup.has(t.nazev)) skup.set(t.nazev, []);
        skup.get(t.nazev).push(t);
      }
      const J = [...skup.keys()];
      for (let i = 0; i < n; i++) {
        const g = skup.get(J[i % J.length]),
          poradi = Math.floor(i / J.length),
          celkem = Math.ceil((n - (i % J.length)) / J.length);
        vybrane.push(g[Math.floor(((poradi + 0.5) * g.length) / celkem)]);
      }
    } else for (let i = 0; i < n; i++) vybrane.push(S[Math.floor((i * S.length) / n)]);
  }
  const trefy = vybrane.map((t) => {
    kamera(0, t.kamY);
    const r = najdiPodPrstem(t.x, t.y),
      spravne = !!r && r.objekt === t.objekt && r.druh === t.druh;
    return {
      cil: t.nazev,
      druh: t.druh,
      kamY: t.kamY,
      x: Math.round(t.x),
      y: Math.round(t.y),
      vysledek: r ? popis(r.objekt) : null,
      druhVysledku: r ? r.druh : null,
      spravne,
    };
  });
  const volnaVoda = pohledy.map((p) => {
    let nej = null,
      nejVzd = -Infinity;
    for (let y = 15; y < PL.vh; y += 15)
      for (let x = 15; x < PL.vw; x += 15) {
        let d = Infinity;
        for (const t of p.K) d = Math.min(d, Math.hypot(t.x - x, t.y - y) - t.r);
        if (d > nejVzd) {
          nejVzd = d;
          nej = { x, y };
        }
      }
    kamera(0, p.kamY);
    const r = najdiPodPrstem(nej.x, nej.y);
    return {
      kamY: p.kamY,
      x: nej.x,
      y: nej.y,
      odstup: Math.round(nejVzd),
      vysledek: r ? popis(r.objekt) : null,
      spravne: !r,
    };
  });
  return {
    pocet: vybrane.length,
    trefenych: trefy.filter((x) => x.spravne).length,
    trefy,
    volnaVoda,
  };
}

const html = fs
  .readFileSync(HTML, 'utf8')
  .replace('PEC = 4096', 'PEC = 256')
  .replace(
    'requestAnimationFrame(smycka)})</script>',
    `window.__pickTest=${provedTest.toString()};window.__ready=1})</script>`,
  );
if (!html.includes('window.__pickTest')) throw Error('sestavení se změnilo: chybí konec smyčky');
const srv = http.createServer((q, r) => {
  r.setHeader('content-type', 'text/html');
  r.end(html);
});
await new Promise((r) => srv.listen(0, r));
let zle = 0;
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
    `http://localhost:${srv.address().port}/?webgl#t=20&stav=0&dni=60&cas=2026-12-26T11:30:00&mraky=0`,
  );
  await p.waitForFunction(() => window.__ready && window.__pickTest);
  const v = await p.evaluate(() => window.__pickTest());
  for (const t of v.trefy)
    console.log(
      `${t.spravne ? 'ok   ' : 'CHYBA'} pohled ${String(t.kamY).padStart(4)} ${t.druh.padEnd(7)} ${t.cil.padEnd(13)} na ${t.x},${t.y} -> ${t.vysledek}`,
    );
  for (const w of v.volnaVoda)
    console.log(
      `${w.spravne ? 'ok   ' : 'CHYBA'} volná voda pohled ${String(w.kamY).padStart(4)} na ${w.x},${w.y} (odstup ${w.odstup} px) -> ${w.vysledek}`,
    );
  const ok = v.pocet >= 20 && v.trefenych >= 18 && v.volnaVoda.every((w) => w.spravne) && !ch.length;
  console.log(
    `${ok ? 'OK   ' : 'CHYBA'} trefeno ${v.trefenych} z ${v.pocet}, volná voda ${v.volnaVoda.filter((w) => w.spravne).length}/${v.volnaVoda.length}${ch.length ? ', chyby: ' + ch.join(' | ') : ''}`,
  );
  if (!ok) zle++;
} catch (e) {
  console.log('CHYBA', e.message.slice(0, 400));
  zle++;
} finally {
  await b.close();
  srv.close();
}
process.exit(zle ? 1 : 0);
