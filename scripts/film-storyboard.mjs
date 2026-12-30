// Film storyboard: the start, middle and end of every shot in one PNG. npm run film:storyboard
// Options: --shots=1-8,24  --film=one-day  --language=en  --out=file.png. Needs no build. Look at it before encoding the whole video.
// The list of shots is docs/film/shots.json, the picture comes from the real director through #lab=director; what the script lacks stays empty.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, PREP } from '../tests/browser-pool.mjs';
import { launchDev } from './dev.mjs';
import { sheet, drawAll } from './sheet.mjs';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d,
  file = o('out', 'tests/output/storyboard.png'),
  only = o('shots') && new Set(o('shots').split(',').flatMap((x) => { const [a, b = a] = x.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); })),
  SHOTS = JSON.parse(fs.readFileSync('docs/film/shots.json', 'utf8')).shots.filter((z) => !only || only.has(z.number)),
  WIDTH = 320,
  HEIGHT = 180,
  PAGES_COUNT = 3;
const startedAt = Date.now(),
  dev = await launchDev(0),
  b = await chromium.launch({ args: PREP }),
  finished = new Map();
let code = 0;
const time = (s) => s.toFixed(1) + ' s';
async function page(ordinal) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, locale: o('language', 'cs') == 'en' ? 'en-US' : 'cs-CZ' });
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => console.error('Page ERROR: ' + e.message));
  await p.goto(`${dev.url}/#lab=director&seed=1${o('film') ? '&film=' + o('film') : ''}`);
  await p.waitForFunction(() => window.REEF_LAB && DIRECTOR.state().shotId);
  await p.addStyleTag({ content: '#lab-m,#lab-c,#film-ovl{display:none!important}' });
  const available = await p.evaluate(() => REEF_LAB.shots);
  for (const [i, z] of SHOTS.entries()) {
    if (i % PAGES_COUNT != ordinal) continue;
    const m = available.find((x) => x.number == z.number);
    if (!m) {
      finished.set(z.number, ['start', 'middle', 'end'].map(() => ({ description: `${z.number} not in the script: ${z.scene}` })));
      continue;
    }
    const V = [];
    await p.evaluate((n) => REEF_LAB.shot(n), z.number);
    let nowState = 0;
    for (const [kind, s] of [['start', 0.4], ['middle', m.seconds / 2], ['end', m.seconds - 0.4]]) {
      const id = await p.evaluate(
        (d) => {
          DIRECTOR.resume();
          REEF_LAB.film(d);
          DIRECTOR.pauseIt();
          return DIRECTOR.state().shotId;
        },
        Math.max(0, s - nowState),
      );
      nowState = s;
      await drawAll(p);
      V.push({ description: `${z.number} ${kind} ${time(s)}${id == m.id ? '' : ' → ' + id}`, jpg: await p.screenshot({ type: 'jpeg', quality: 85 }) });
    }
    finished.set(z.number, V);
  }
  await p.close();
}
try {
  await Promise.all(Array.from({ length: Math.min(PAGES_COUNT, SHOTS.length) }, (_, i) => page(i)));
  const f = await sheet(b, SHOTS.flatMap((z) => finished.get(z.number)), { columnCount: SHOTS.length > 3 ? 6 : 3, width: WIDTH, height: HEIGHT, heading: `Film, ${SHOTS.length} shots: start, middle, end`, file });
  console.log(`${f} (${((Date.now() - startedAt) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  await b.close();
  dev.close();
}
process.exit(code);
