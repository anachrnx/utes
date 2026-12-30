// iPhone Duo in WebKit from Playwright: layout, menu and picture on the outer and the unfolded display. node tests/webkit-viewports.mjs
// It replaces the simulator everywhere except clipping under the Safari bars (npm run sim:check is for that). Needs npm run build and npx playwright install webkit.
import fs from 'fs';
import path from 'path';
import { webkit, DUO, server } from './browser-pool.mjs';
const OUT_DIR = process.env.SCREENSHOTS,
  WAITERS = {
    outer: { duo: true },
    innerHeightPx: { duo: false, device: 'ipad', layout: 'bottom' },
    innerWidthPx: { duo: false, device: 'ipad', layout: 'side' },
  };
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const web = await server(),
  b = await webkit.launch();
try {
  await Promise.all(
    Object.entries(DUO).map(async ([kind, displayInfo]) => {
      const p = await b.newPage({ ...displayInfo, locale: 'cs-CZ' }),
        errors = [],
        { width, height } = displayInfo.viewport;
      p.setDefaultTimeout(40000);
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => m.type() == 'error' && !/404/.test(m.text()) && errors.push(m.text().slice(0, 200)));
      await p.goto(`${web.url}/?webgl#game`);
      await p.waitForFunction(() => document.getElementById('c').width > 300 && typeof PL != 'undefined');
      const isHere = () => p.evaluate(() => ({ duo: PL.duo, device: PL.device, layout: PL.layout, c: document.getElementById('c').getBoundingClientRect().toJSON(), width: document.documentElement.scrollWidth, screen: screen.width }));
      // on the outer display the picture is as large as the whole display on purpose, not as the window: the reef shows through under the Safari bars
      const v = await isHere(),
        bad = Object.entries(WAITERS[kind]).filter(([k, x]) => v[k] !== x);
      over(`${kind} ${width}×${height}: device and layout`, !bad.length, `${v.device}, duo ${v.duo}, ${v.layout}`);
      over(`${kind}: the picture covers the whole window and the page is not wider`, v.c.x <= 0 && v.c.y <= 0 && v.c.right >= width && v.c.bottom >= height && v.width <= (v.duo ? v.screen : width), JSON.stringify([v.c.x, v.c.y, v.c.right, v.c.bottom, v.width]));
      if (OUT_DIR) {
        fs.mkdirSync(OUT_DIR, { recursive: true });
        await p.waitForTimeout(3000);
        await p.screenshot({ path: path.join(OUT_DIR, `webkit-${kind}.png`) });
      }
      over(`${kind}: without errors`, !errors.length, errors.slice(0, 2).join(' | '));
      await p.close();
    }),
  );
} catch (e) {
  over('the test finished', false, e.message.slice(0, 300));
} finally {
  await b.close();
  web.close();
}
process.exit(errorCount ? 1 : 0);
