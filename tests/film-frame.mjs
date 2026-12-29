// Rámec filmu v prohlížeči: spuštění z přepínače režimů a z #film, pauza při odchodu z aplikace, displej, který nezhasne,
// a návrat do režimu i uloženého postupu, ze kterých hráč odešel. node tests/film-frame.mjs (po npm run build)
import { createRequire } from 'module';
import { execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import { PREP } from './compare-renderers.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const HTML = fs.readFileSync(new URL('../utes-web.html', import.meta.url), 'utf8'),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? HTML : '');
  });
await new Promise((r) => srv.listen(0, r));
const OBRAZKY = process.env.OBRAZKY; // složka na snímky ke kontrole okem
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + (typeof co == 'string' ? co : JSON.stringify(co)) : ''}`);
  if (!ok) chyb++;
};
// Zámek displeje počítá, kolik jich drží. __odmitni napodobí prohlížeč, který čeká na klepnutí
const ATRAPY = () => {
  window.__drzi = 0;
  Object.defineProperty(navigator, 'wakeLock', {
    value: {
      async request() {
        if (window.__odmitni) throw new DOMException('', 'NotAllowedError');
        __drzi++;
        const z = { released: false, async release() { if (!z.released) { z.released = true; __drzi--; } } };
        window.__zamek = z;
        return z;
      },
    },
  });
  let skryto = false;
  Object.defineProperty(document, 'hidden', { get: () => skryto });
  window.__skryj = async (s) => {
    skryto = s;
    if (s && window.__zamek) await __zamek.release(); // skryté stránce zámek bere sám prohlížeč
    document.dispatchEvent(new Event('visibilitychange'));
  };
};
const b = await chromium.launch({ args: PREP });
const otevri = async (hash, vp, priprav) => {
  const c = await b.newContext({ viewport: vp, locale: 'cs-CZ', hasTouch: true });
  await c.addInitScript(ATRAPY);
  if (priprav) await c.addInitScript(priprav);
  const p = await c.newPage();
  p.chyby = [];
  p.on('pageerror', (e) => p.chyby.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#${hash}`);
  await p.waitForFunction(() => window.REZISER && !document.getElementById('load'), null, { polling: 200, timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1500);
  p.stav = () =>
    p.evaluate(() => {
      const s = REZISER.stav();
      return { bezi: s.bezi, pauza: s.pauza, t: s.celkemT, id: s.scenarId, drzi: __drzi };
    });
  p.lista = () => p.isVisible('#film-pauza');
  p.foto = (jm) => OBRAZKY && p.screenshot({ path: `${OBRAZKY}/${jm}.png` });
  return p;
};
const videt = (p) =>
  p.evaluate(() =>
    ['pn', 'vyzkum', 'vyzkum-panel', 'bok-skr', 'volna-kamera', 'creature-card', 'vyzkum-osa'].filter((i) =>
      document.getElementById(i)?.checkVisibility(),
    ),
  );
const uloz = (p) => p.evaluate(() => JSON.stringify([localStorage.getItem('utes'), localStorage.getItem('utes-panel')]));

try {
  for (const [jm, vp] of [
    ['uzky', { width: 466, height: 678 }],
    ['siroky', { width: 951, height: 537 }],
  ]) {
    const p = await otevri('stav=0&dni=60&panel=1', vp, () => {
      if (!localStorage.getItem('utes-panel')) localStorage.setItem('utes-panel', JSON.stringify({ rezim: 'vyzkum' }));
    });
    const videtPred = await videt(p),
      ulozPred = await uloz(p);
    await p.click('#pb');
    await p.waitForTimeout(700);
    await p.foto(jm + '-menu');
    over(`${jm}: přepínač nabízí Film`, await p.isVisible('#p_rez label[data-rezim=film]'));
    await p.click('#p_rez label[data-rezim=film]');
    await p.waitForTimeout(1500);
    let s = await p.stav();
    over(`${jm}: Film z přepínače spustí celý film`, s.bezi && s.t > 0 && s.id == 'jeden-den', s);
    const videtBehem = await videt(p);
    over(`${jm}: během filmu není vidět menu ani Výzkum`, videtBehem.length == 0, videtBehem);
    over(`${jm}: displej je během filmu držený`, s.drzi == 1);
    over(`${jm}: film začíná bez lišty`, !(await p.lista()));
    await p.foto(jm + '-film');

    await p.evaluate(() => __skryj(true));
    s = await p.stav();
    over(`${jm}: odchod z aplikace film pozastaví`, s.pauza && s.drzi == 0, s);
    await p.evaluate(() => __skryj(false));
    await p.waitForTimeout(500);
    const s2 = await p.stav();
    over(`${jm}: po návratu film čeká na hráče a displej smí zhasnout`, s2.pauza && s2.t == s.t && s2.drzi == 0, s2);
    await p.waitForTimeout(4600);
    over(`${jm}: při pauze lišta zůstává`, await p.lista());
    await p.foto(jm + '-pauza');
    await p.click('#film-pauza');
    await p.waitForTimeout(500);
    s = await p.stav();
    over(`${jm}: Pokračovat film rozjede a displej zase drží`, !s.pauza && s.t > s2.t && s.drzi == 1, s);

    await p.click('#film-konec');
    await p.waitForTimeout(100);
    over(`${jm}: odchod nejdřív zakryje třpyt, film ještě běží`, (await p.stav()).bezi && (await p.isVisible('#film-zpet')));
    await p.waitForTimeout(600);
    s = await p.stav();
    const po = await p.evaluate(() => [
      document.documentElement.dataset.rezim,
      document.querySelector('#p_rez input:checked').value,
      document.getElementById('pn').dataset.z,
      document.activeElement.id,
    ]);
    over(`${jm}: po filmu se vrátí Výzkum, menu je zavřené a displej volný`, !s.bezi && s.drzi == 0 && po.join() == 'vyzkum,vyzkum,1,pb', po);
    const videtPo = await videt(p);
    over(`${jm}: po filmu je vidět totéž co před ním`, videtPo.join() == videtPred.join(), [videtPred, videtPo]);
    over(`${jm}: uložený postup a nastavení se nezměnily`, (await uloz(p)) == ulozPred);
    await p.waitForTimeout(1500);
    over(`${jm}: třpyt po odchodu zmizí`, (await p.locator('#film-zpet').count()) == 0);
    over(`${jm}: bez chyb`, !p.chyby.length, p.chyby);
    await p.context().close();
  }
  // Film spuštěný při prohlížení historie: hráč se vrátí do živého útesu, ne do prohlíženého dne
  {
    const p = await otevri('stav=0&dni=60&panel=1&rezim=vyzkum', { width: 951, height: 537 });
    const zpet = () => p.evaluate(() => document.getElementById('osa_ted').dataset.zpet);
    await p.evaluate(() => {
      const o = document.getElementById('osa_pos');
      o.value = 20;
      o.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(500);
    const pred = await zpet();
    await p.evaluate(() => document.querySelector('#p_rez input[value=film]').click());
    await p.waitForTimeout(700);
    const bezi = (await p.stav()).bezi;
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    const po = [pred, bezi, await zpet(), await p.evaluate(() => document.getElementById('osa_pos').value)];
    over('film z prohlížené historie vrátí živý útes', po.join() == '1,true,0,60' && !p.chyby.length, [po, p.chyby]);
    await p.context().close();
  }
  // Klávesnice: šipka vybere Film, držená šipka ho nepřeskakuje, Esc ho ukončí
  {
    const p = await otevri('stav=0&dni=60&panel=1', { width: 951, height: 537 });
    await p.click('#pb');
    await p.waitForTimeout(700);
    await p.focus('#p_rez input[value=vyzkum]');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.up('ArrowRight');
    const sc = await p.evaluate(() => [REZISER.stav().bezi, REZISER.stav().scenaIndex]);
    over('šipka v přepínači spustí film od začátku', sc.join() == 'true,0', sc);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    over('Esc film ukončí', !(await p.stav()).bezi);
    await p.context().close();
  }
  // Lišta: klepnutí ji ukáže a zase schová, sama zmizí po čtyřech vteřinách, klávesnice ji vyvolá
  {
    const p = await otevri('panel=1&film=jeden-den', { width: 466, height: 678 });
    const klepni = async () => {
      await p.touchscreen.tap(233, 200);
      await p.waitForTimeout(500);
      return p.lista();
    };
    const klep = [await p.lista(), await klepni(), await klepni()];
    over('lišta je schovaná, klepnutí ji ukáže a druhé schová', klep.join() == 'false,true,false' && !(await p.stav()).pauza, klep);
    // klepnutí tam, kde je tlačítko schované, film nesmí ukončit
    const kde = await p.evaluate(() => {
      const o = document.getElementById('film-konec').getBoundingClientRect();
      return [o.x + o.width / 2, o.y + o.height / 2];
    });
    await p.touchscreen.tap(...kde);
    await p.waitForTimeout(500);
    over('klepnutí na schované tlačítko lištu jen ukáže', (await p.stav()).bezi && (await p.lista()));
    await p.waitForTimeout(2500);
    const drzi = await p.lista();
    await p.waitForTimeout(2200);
    over('lišta sama zmizí po čtyřech vteřinách', drzi && !(await p.lista()), drzi);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(300);
    const tab = [await p.lista(), await p.evaluate(() => document.activeElement.id)];
    over('Tab lištu vyvolá a vybere pauzu', tab.join() == 'true,film-pauza', tab);
    await p.keyboard.press('Space');
    await p.waitForTimeout(4600);
    over('mezerník film pozastaví a lišta zůstane', (await p.stav()).pauza && (await p.lista()));
    await p.keyboard.press('Space');
    await p.waitForTimeout(300);
    over('mezerník film zase rozjede', !(await p.stav()).pauza);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    over('Esc ukončí film i s lištou', !(await p.stav()).bezi && !(await p.lista()));
    over('lišta: bez chyb', !p.chyby.length, p.chyby);
    await p.context().close();
  }
  // Adresa #film: prohlížeč displej nejdřív nepodrží, protože ještě nikdo neklepl
  {
    const p = await otevri('panel=1&film=jeden-den', { width: 466, height: 678 }, () => (window.__odmitni = true));
    let s = await p.stav();
    over('#film spustí film sám', s.bezi && s.id == 'jeden-den' && s.drzi == 0, s);
    await p.evaluate(() => (window.__odmitni = false));
    await p.mouse.click(233, 200);
    await p.waitForTimeout(200);
    s = await p.stav();
    over('první klepnutí displej podrží', s.bezi && s.drzi == 1, s);
    over('#film: bez chyb', !p.chyby.length, p.chyby);
    await p.context().close();
  }
  // Odchod ještě dobíhá, film mezitím skončil sám a hráč pustil další: ten se nesmí ukončit s ním
  {
    const p = await otevri('stav=0&dni=60&panel=1&film=jeden-den', { width: 951, height: 537 });
    await p.evaluate(() => {
      document.getElementById('film-konec').click();
      REZISER.ukonci();
      REZISER.spust('pilot');
    });
    await p.waitForTimeout(2000);
    const s = await p.stav();
    over('odchod z jednoho filmu neukončí další', s.bezi && s.id == 'pilot' && (await p.locator('#film-zpet').count()) == 0, s);
    await p.context().close();
  }
  // iPhone Duo: útes je vidět i pod ovládáním Safari, takže stmívačka musí krýt celé plátno, ne jen okno stránky
  {
    const c = await b.newContext({
      viewport: { width: 382, height: 580 },
      screen: { width: 466, height: 678 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Version/27.1 Mobile/15E148 Safari/604.1',
      hasTouch: true,
      locale: 'cs-CZ',
    });
    const p = await c.newPage();
    await p.goto(`http://localhost:${srv.address().port}/#panel=1&film=pilot`);
    await p.waitForFunction(() => window.REZISER && REZISER.stav().bezi, null, { polling: 200, timeout: 90000 });
    const duo = await p.evaluate(async () => {
      const r = (q) => {
        const o = document.querySelector(q).getBoundingClientRect();
        return [o.left, o.top, o.width, o.height].map(Math.round).join();
      };
      const clona = r('#film-clona');
      document.getElementById('film-konec').click();
      return { duo: document.documentElement.classList.contains('duo'), platno: r('canvas'), clona, zpet: r('#film-zpet') };
    });
    over('Duo: stmívačka i třpyt kryjí celé plátno', duo.duo && duo.platno == duo.clona && duo.platno == duo.zpet, duo);
    await c.close();
  }
  // Závěr: útes se vymění pod bílou, film sám skončí ve hře bez třpytu a bez skoku obrazu
  {
    const p = await otevri('stav=0&dni=60&panel=1&film=jeden-den', { width: 951, height: 537 });
    const bila = await p.evaluate(async () => {
      while (REZISER.stav().scenaId != 'navrat') REZISER.preskocScenu();
      let kryt = -1;
      while (REZISER.stav().scenaId == 'navrat') {
        const c = document.querySelector('#film-clona');
        kryt = +getComputedStyle(c).opacity;
        await new Promise(requestAnimationFrame);
      }
      return kryt;
    });
    over('útes se vymění pod bílou', bila > 0.9, bila);
    await p.waitForFunction(() => !REZISER.stav().bezi, null, { polling: 50, timeout: 40000 });
    await p.waitForTimeout(800);
    const s = await p.stav();
    over('film skončí sám ve hře', !s.bezi && s.drzi == 0 && !(await p.lista()) && (await p.locator('#film-zpet').count()) == 0, s);
    over('závěr: bez chyb', !p.chyby.length, p.chyby);
    await p.foto('po-filmu');
    await p.context().close();
  }
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
