// iPhone Duo ve WebKitu z Playwrightu: rozvržení, menu a obraz na vnějším i rozevřeném displeji. node tests/webkit-viewports.mjs
// Nahrazuje simulátor všude kromě ořezu pod lištami Safari (na ten je npm run sim:check). Potřebuje npm run build a npx playwright install webkit.
import fs from 'fs';
import path from 'path';
import { webkit, DUO, server } from './browser-pool.mjs';
const VEN = process.env.OBRAZKY,
  CEKAM = {
    vnejsi: { duo: true },
    vnitrniVyska: { duo: false, zar: 'ipad', roz: 'spodek' },
    vnitrniSirka: { duo: false, zar: 'ipad', roz: 'bok' },
  };
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const web = await server(),
  b = await webkit.launch();
try {
  await Promise.all(
    Object.entries(DUO).map(async ([jm, displej]) => {
      const p = await b.newPage({ ...displej, locale: 'cs-CZ' }),
        chyby = [],
        { width, height } = displej.viewport;
      p.setDefaultTimeout(40000);
      p.on('pageerror', (e) => chyby.push(e.message));
      p.on('console', (m) => m.type() == 'error' && !/404/.test(m.text()) && chyby.push(m.text().slice(0, 200)));
      await p.goto(`${web.url}/?webgl#hra`);
      await p.waitForFunction(() => document.getElementById('c').width > 300 && typeof PL != 'undefined');
      const jeTu = () => p.evaluate(() => ({ duo: PL.duo, zar: PL.zar, roz: PL.roz, c: document.getElementById('c').getBoundingClientRect().toJSON(), sirka: document.documentElement.scrollWidth, obrazovka: screen.width }));
      // na vnějším displeji je obraz schválně velký jako celý displej, ne jako okno: útes prosvítá pod lištami Safari
      const v = await jeTu(),
        zle = Object.entries(CEKAM[jm]).filter(([k, x]) => v[k] !== x);
      over(`${jm} ${width}×${height}: zařízení a rozvržení`, !zle.length, `${v.zar}, duo ${v.duo}, ${v.roz}`);
      over(`${jm}: obraz pokrývá celé okno a stránka není širší`, v.c.x <= 0 && v.c.y <= 0 && v.c.right >= width && v.c.bottom >= height && v.sirka <= (v.duo ? v.obrazovka : width), JSON.stringify([v.c.x, v.c.y, v.c.right, v.c.bottom, v.sirka]));
      if (VEN) {
        fs.mkdirSync(VEN, { recursive: true });
        await p.waitForTimeout(3000);
        await p.screenshot({ path: path.join(VEN, `webkit-${jm}.png`) });
      }
      over(`${jm}: bez chyb`, !chyby.length, chyby.slice(0, 2).join(' | '));
      await p.close();
    }),
  );
} catch (e) {
  over('zkouška doběhla', false, e.message.slice(0, 300));
} finally {
  await b.close();
  web.zavri();
}
process.exit(chyb ? 1 : 0);
