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
    await p.foto(jm + '-film');

    await p.evaluate(() => __skryj(true));
    s = await p.stav();
    over(`${jm}: odchod z aplikace film pozastaví`, s.pauza && s.drzi == 0, s);
    await p.evaluate(() => __skryj(false));
    await p.waitForTimeout(500);
    const s2 = await p.stav();
    over(`${jm}: po návratu film čeká na hráče a displej smí zhasnout`, s2.pauza && s2.t == s.t && s2.drzi == 0, s2);
    await p.foto(jm + '-pauza');
    await p.click('#film-pauza');
    await p.waitForTimeout(500);
    s = await p.stav();
    over(`${jm}: Pokračovat film rozjede a displej zase drží`, !s.pauza && s.t > s2.t && s.drzi == 1, s);

    await p.click('#film-konec');
    await p.waitForTimeout(500);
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
    await p.waitForTimeout(300);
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
    over('Esc film ukončí', !(await p.stav()).bezi);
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
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
