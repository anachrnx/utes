// Obrázkový scénář filmu: začátek, prostředek a konec každého záběru v jednom PNG. npm run film:storyboard
// Volby: --zabery=1-8,24  --film=jeden-den  --jazyk=en  --out=soubor.png. Nepotřebuje sestavení. Kontroluje se před kódováním celého videa.
// Seznam záběrů je docs/film/shots.json, obraz dává skutečný režisér přes #lab=reziser; co scénář nemá, zůstane prázdné.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, PREP } from '../tests/browser-pool.mjs';
import { spustDev } from './dev.mjs';
import { arch, vykresli } from './sheet.mjs';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d,
  soubor = o('out', 'tests/output/storyboard.png'),
  jen = o('zabery') && new Set(o('zabery').split(',').flatMap((x) => { const [a, b = a] = x.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); })),
  SHOTS = JSON.parse(fs.readFileSync('docs/film/shots.json', 'utf8')).zabery.filter((z) => !jen || jen.has(z.cislo)),
  SIRKA = 320,
  VYSKA = 180,
  STRANEK = 3;
const zac = Date.now(),
  dev = await spustDev(0),
  b = await chromium.launch({ args: PREP }),
  hotove = new Map();
let kod = 0;
const cas = (s) => s.toFixed(1) + ' s';
async function stranka(kolikata) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, locale: o('jazyk', 'cs') == 'en' ? 'en-US' : 'cs-CZ' });
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => console.error('CHYBA stránky: ' + e.message));
  await p.goto(`${dev.url}/#lab=reziser&semeno=1${o('film') ? '&film=' + o('film') : ''}`);
  await p.waitForFunction(() => window.UTES_LAB && REZISER.stav().zaberId);
  await p.addStyleTag({ content: '#lab-m,#lab-c,#film-ovl{display:none!important}' });
  const maji = await p.evaluate(() => UTES_LAB.zabery);
  for (const [i, z] of SHOTS.entries()) {
    if (i % STRANEK != kolikata) continue;
    const m = maji.find((x) => x.cislo == z.cislo);
    if (!m) {
      hotove.set(z.cislo, ['začátek', 'prostředek', 'konec'].map(() => ({ popis: `${z.cislo} není ve scénáři: ${z.scena}` })));
      continue;
    }
    const V = [];
    await p.evaluate((n) => UTES_LAB.zaber(n), z.cislo);
    let ted = 0;
    for (const [jm, s] of [['začátek', 0.4], ['prostředek', m.sekund / 2], ['konec', m.sekund - 0.4]]) {
      const id = await p.evaluate(
        (d) => {
          REZISER.pokracuj();
          UTES_LAB.film(d);
          REZISER.pozastav();
          return REZISER.stav().zaberId;
        },
        Math.max(0, s - ted),
      );
      ted = s;
      await vykresli(p);
      V.push({ popis: `${z.cislo} ${jm} ${cas(s)}${id == m.id ? '' : ' → ' + id}`, jpg: await p.screenshot({ type: 'jpeg', quality: 85 }) });
    }
    hotove.set(z.cislo, V);
  }
  await p.close();
}
try {
  await Promise.all(Array.from({ length: Math.min(STRANEK, SHOTS.length) }, (_, i) => stranka(i)));
  const f = await arch(b, SHOTS.flatMap((z) => hotove.get(z.cislo)), { sloupcu: SHOTS.length > 3 ? 6 : 3, sirka: SIRKA, vyska: VYSKA, nadpis: `Film, ${SHOTS.length} záběrů: začátek, prostředek, konec`, soubor });
  console.log(`${f} (${((Date.now() - zac) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error(e.message);
  kod = 1;
} finally {
  await b.close();
  dev.zavri();
}
process.exit(kod);
