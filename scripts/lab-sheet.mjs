// Overview sheet of one species, 4×3 cells: angles, movement and night. npm run lab:sheet -- grouper [--out=file.png]
// Needs no build, takes src/ directly. Species: all fish of the reef, turtle, manta and moray.
import { chromium, PREP } from '../tests/browser-pool.mjs';
import { launchDev } from './dev.mjs';
import { sheet, drawAll } from './sheet.mjs';
const A = process.argv.slice(2),
  species = A.find((a) => !a.startsWith('--')),
  file = (A.find((a) => a.startsWith('--out=')) || '').slice(6) || `tests/output/lab-${species}.png`,
  WIDTH = 440,
  HEIGHT = 320;
if (!species) {
  console.error('npm run lab:sheet -- <species>, e.g. grouper, lionfish, turtle');
  process.exit(1);
}
const LARGE = { turtle: 1, manta: 1, moray: 1 }[species],
  P = (yaw) => ({ description: { 0: 'side', 45: 'diagonally towards us', 90: 'from the front', 180: 'the other side', '-90': 'from behind', '-45': 'diagonally away from us' }[yaw], q: `&behavior=stand&yaw=${yaw}&start=0,0,0`, s: 1 }),
  // faster movement: the fish swims through the middle, the picture is taken when it is in the centre
  filePath = (description, q, s) => ({ description, q, s }),
  DAY = LARGE
    ? [0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86].map((k) => ({ description: `after ${(k * 20).toFixed(0)} s`, q: '&start=-8,0,0&target=8,0,0', s: k * 20 }))
    : [P(0), P(45), P(90), P(180), filePath('swim', '&behavior=swim&start=-1.5,0,0&target=4,0,0', 2), filePath('swims, half a stroke later', '&behavior=swim&start=-1.5,0,0&target=4,0,0', 2.3), filePath('turns', '&behavior=swim&start=0,0,0&yaw=180&target=4,0,0', 0.8), filePath('escape', '&behavior=flee&start=-1,0,0&target=4,0,0', 0.4)],
  NIGHT = LARGE ? [0.38, 0.5, 0.62, 0.74].map((k) => ({ description: `night, after ${(k * 20).toFixed(0)} s`, q: '&start=-8,0,0&target=8,0,0', s: k * 20 })) : [P(0), P(45), P(-90), filePath('swim', '&behavior=swim&start=-1.5,0,0&target=4,0,0', 2)].map((c) => ({ ...c, description: 'night, ' + c.description }));
const startedAt = Date.now(),
  dev = await launchDev(0),
  b = await chromium.launch({ args: PREP });
let code = 0;
try {
  // day and night are two pages side by side, each goes through its cells in order
  const row = async (cells, state) => {
    const p = await b.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => console.error('Page ERROR: ' + e.message));
    const initial = species == 'moray' ? '&rock=1' : '';
    await p.goto(`${dev.url}/#lab=${LARGE ? species : 'fish:' + species}${initial}&state=${state}&seed=1&pause=1`);
    await p.waitForFunction(() => window.REEF_LAB);
    await p.addStyleTag({ content: 'body>:not(#c){display:none!important}' });
    const out = [];
    for (const c of cells) {
      const nothing = await p.evaluate(
        ([address, s, species]) => {
          const S = REEF_LAB.build(address);
          if (S.unknown.length) return S.unknown.join(' ');
          REEF_LAB.jumpTo(s);
          const F = REEF_LAB.findBy(species);
          REEF_LAB.magnifier(species, F && F.len ? F.len * 2 : species == 'manta' ? 130 : 60, 0.8);
        },
        [`lab=${LARGE ? species : 'fish:' + species}${initial}${c.q}&seed=1`, c.s, species],
      );
      if (nothing) throw Error('the lab does not know: ' + nothing);
      await drawAll(p);
      out.push({ description: c.description, jpg: await p.screenshot({ type: 'jpeg', quality: 92 }) });
    }
    await p.close();
    return out;
  };
  const halfTime = [DAY.slice(0, 4), DAY.slice(4)],
    rows = await Promise.all([row(halfTime[0], 0), row(halfTime[1], 0), row(NIGHT, 4)]);
  const f = await sheet(b, rows.flat(), { columnCount: 4, width: WIDTH, height: HEIGHT, heading: `${species}: angles, movement, night`, file });
  console.log(`${f} (${((Date.now() - startedAt) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  await b.close();
  dev.close();
}
process.exit(code);
