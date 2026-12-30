// Rámec filmu v prohlížeči: spuštění z přepínače režimů a z #film, pauza při odchodu z aplikace, displej, který nezhasne,
// a návrat do režimu i uloženého postupu, ze kterých hráč odešel. node tests/film-frame.mjs (po npm run build)
// Jednotlivé případy (--jen=, --dil=, --vypis) popisuje tests/pripady.mjs
import { chromium, bezKresleni, odlehci, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import { PREP } from './compare-renderers.mjs';
import { spustPripady, vyberPripady } from './pripady.mjs';

const OBRAZKY = process.env.OBRAZKY; // složka na snímky ke kontrole okem, v plném rozlišení
// WebGPU počítané procesorem startuje minuty, bez grafické karty se proto film zkouší na WebGL2
const JADRO = PREP === PREP_SW ? '?webgl' : '',
  MER = OBRAZKY ? '' : '&mer=.2';
let b, URL_;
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
// první snímek útesu je nakreslený a načítací obrazovka se rozplývá
const nacteno = (p) =>
  p.waitForFunction(() => window.REZISER && !document.querySelector('#nacitani:not(.pryc)'), null, { polling: 50, timeout: 110000 });
// podmínka, na kterou se čeká nejvýš ms; když nenastane, nahlásí to až kontrola, která na ni navazuje
const az = (p, f, arg = null, ms = 5000) => p.waitForFunction(f, arg, { polling: 20, timeout: ms }).then(
  () => true,
  () => false,
);
const bezi = (p, ano) => az(p, (a) => REZISER.stav().bezi == a, ano);
const hraje = (p, od = 0) => az(p, (t) => REZISER.stav().celkemT > t, od);
const menu = async (p) => {
  await p.click('#pb');
  await az(p, () => document.getElementById('pn').dataset.z == '0' && !document.getElementById('pt').getAnimations().length);
};
// film skončil a hráčův útes je zase nakreslený: v tu chvíli se začne rozplývat třpyt
const zpatky = async (p) => {
  await bezi(p, false);
  await az(p, () => document.querySelector('#film-zpet.pryc'));
};
const otevri = async (okno, hash, vp, priprav) => {
  const c = await okno({ viewport: vp, locale: 'cs-CZ', hasTouch: true });
  await c.addInitScript(ATRAPY);
  if (priprav) await c.addInitScript(priprav);
  const p = await c.newPage();
  p.chyby = [];
  p.on('pageerror', (e) => p.chyby.push(e.message));
  await p.goto(`${URL_}/${JADRO}#${hash}${MER}`);
  await nacteno(p);
  if (/film=/.test(hash)) await hraje(p);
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

// případ dostane okno(nastavení) = nový čistý kontext prohlížeče; všechny se po něm zavřou, i když selže
const pripad = (jm, s, telo) => ({
  jm,
  s,
  async beh(over) {
    const okna = [];
    try {
      await telo(over, async (o) => {
        const c = await b.newContext(o);
        okna.push(c);
        if (PREP === PREP_SW && !OBRAZKY) await bezKresleni(c); // procesorem se útes kreslí minuty
        return c;
      });
    } finally {
      for (const c of okna) await c.close();
    }
  },
});

// Film z přepínače režimů od menu až po návrat do Výzkumu
const zPrepinace = (jm, vp) =>
  pripad(`${jm}: film z přepínače a zpátky`, 15, async (over, okno) => {
    const p = await otevri(okno, 'stav=0&dni=60&panel=1', vp, () => {
      if (!localStorage.getItem('utes-panel')) localStorage.setItem('utes-panel', JSON.stringify({ rezim: 'vyzkum' }));
    });
    const videtPred = await videt(p),
      ulozPred = await uloz(p);
    await menu(p);
    await p.foto(jm + '-menu');
    over(`${jm}: přepínač nabízí Film`, await p.isVisible('#p_rez label[data-rezim=film]'));
    await p.click('#p_rez label[data-rezim=film]');
    await Promise.all([hraje(p), p.waitForTimeout(1500)]); // lišta ani menu se nesmí ukázat ani chvíli po začátku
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
    await az(p, (t) => REZISER.stav().celkemT > t && __drzi == 1, s2.t);
    s = await p.stav();
    over(`${jm}: Pokračovat film rozjede a displej zase drží`, !s.pauza && s.t > s2.t && s.drzi == 1, s);

    // desetinu vteřiny po klepnutí, měřeno ve stránce: film končí už za 0,28 s
    const [odchod] = await Promise.all([
      p.evaluate(
        () =>
          new Promise((r) => {
            const stav = () => r([REZISER.stav().bezi, !!document.getElementById('film-zpet')?.checkVisibility({ visibilityProperty: true })]);
            document.getElementById('film-konec').addEventListener('click', () => setTimeout(stav, 100), { once: true });
          }),
      ),
      p.click('#film-konec'),
    ]);
    over(`${jm}: odchod nejdřív zakryje třpyt, film ještě běží`, odchod.join() == 'true,true', odchod);
    await zpatky(p);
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
    await az(p, () => !document.getElementById('film-zpet'), null, 1500);
    over(`${jm}: třpyt po odchodu zmizí`, (await p.locator('#film-zpet').count()) == 0);
    over(`${jm}: bez chyb`, !p.chyby.length, p.chyby);
  });

const PRIPADY = [
  zPrepinace('uzky', { width: 466, height: 678 }),
  zPrepinace('siroky', { width: 951, height: 537 }),
  // Film spuštěný při prohlížení historie: hráč se vrátí do živého útesu, ne do prohlíženého dne
  pripad('film z historie', 5, async (over, okno) => {
    const p = await otevri(okno, 'stav=0&dni=60&panel=1&rezim=vyzkum', { width: 951, height: 537 });
    const zpet = () => p.evaluate(() => document.getElementById('osa_ted').dataset.zpet);
    await p.evaluate(() => {
      const o = document.getElementById('osa_pos');
      o.value = 20;
      o.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await az(p, () => document.getElementById('osa_ted').dataset.zpet == '1');
    const pred = await zpet();
    await p.evaluate(() => document.querySelector('#p_rez input[value=film]').click());
    await hraje(p);
    const bezel = (await p.stav()).bezi;
    await p.keyboard.press('Escape');
    await zpatky(p);
    const po = [pred, bezel, await zpet(), await p.evaluate(() => document.getElementById('osa_pos').value)];
    over('film z prohlížené historie vrátí živý útes', po.join() == '1,true,0,60' && !p.chyby.length, [po, p.chyby]);
  }),
  // Klávesnice: šipka vybere Film, držená šipka ho nepřeskakuje, Esc ho ukončí
  pripad('klávesnice v přepínači', 4, async (over, okno) => {
    const p = await otevri(okno, 'stav=0&dni=60&panel=1', { width: 951, height: 537 });
    await menu(p);
    await p.focus('#p_rez input[value=vyzkum]');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.up('ArrowRight');
    const sc = await p.evaluate(() => [REZISER.stav().bezi, REZISER.stav().scenaIndex]);
    over('šipka v přepínači spustí film od začátku', sc.join() == 'true,0', sc);
    await p.keyboard.press('Escape');
    await bezi(p, false);
    over('Esc film ukončí', !(await p.stav()).bezi);
  }),
  // Lišta: klepnutí ji ukáže a zase schová, sama zmizí po čtyřech vteřinách, klávesnice ji vyvolá
  pripad('lišta', 16, async (over, okno) => {
    const p = await otevri(okno, 'panel=1&film=jeden-den', { width: 466, height: 678 });
    // Klepne a vrátí, jestli je lišta vidět a film běží tolik ms po klepnutí. Čas měří stránka, takže na vytížení počítače nezáleží
    const klepni = async (x, y, casy) => {
      const [stavy] = await Promise.all([
        p.evaluate(
          (casy) =>
            new Promise((hotovo) => {
              const stavy = [],
                zapis = () => {
                  const l = document.getElementById('film-pauza');
                  stavy.push([!!l && l.checkVisibility({ visibilityProperty: true }), REZISER.stav().bezi]);
                  if (stavy.length == casy.length) hotovo(stavy);
                };
              addEventListener('click', () => casy.forEach((ms) => setTimeout(zapis, ms)), { capture: true, once: true });
            }),
          casy,
        ),
        p.touchscreen.tap(x, y),
      ]);
      return stavy;
    };
    const klep = [await p.lista(), (await klepni(233, 200, [500]))[0][0], (await klepni(233, 200, [500]))[0][0]];
    over('lišta je schovaná, klepnutí ji ukáže a druhé schová', klep.join() == 'false,true,false' && !(await p.stav()).pauza, klep);
    // klepnutí tam, kde je tlačítko schované, film nesmí ukončit
    const kde = await p.evaluate(() => {
      const o = document.getElementById('film-konec').getBoundingClientRect();
      return [o.x + o.width / 2, o.y + o.height / 2];
    });
    const [hned, po3, po5] = await klepni(...kde, [500, 3000, 5200]);
    over('klepnutí na schované tlačítko lištu jen ukáže', hned.join() == 'true,true', hned);
    over('lišta sama zmizí po čtyřech vteřinách', po3[0] && !po5[0] && po5[1], [po3, po5]);
    await p.keyboard.press('Tab');
    await az(p, () => document.activeElement.id == 'film-pauza');
    const tab = [await p.lista(), await p.evaluate(() => document.activeElement.id)];
    over('Tab lištu vyvolá a vybere pauzu', tab.join() == 'true,film-pauza', tab);
    await p.keyboard.press('Space');
    await p.waitForTimeout(4600);
    over('mezerník film pozastaví a lišta zůstane', (await p.stav()).pauza && (await p.lista()));
    await p.keyboard.press('Space');
    await az(p, () => !REZISER.stav().pauza);
    over('mezerník film zase rozjede', !(await p.stav()).pauza);
    await p.keyboard.press('Escape');
    await bezi(p, false);
    over('Esc ukončí film i s lištou', !(await p.stav()).bezi && !(await p.lista()));
    over('lišta: bez chyb', !p.chyby.length, p.chyby);
  }),
  // Adresa #film: prohlížeč displej nejdřív nepodrží, protože ještě nikdo neklepl
  pripad('adresa #film', 4, async (over, okno) => {
    const p = await otevri(okno, 'panel=1&film=jeden-den', { width: 466, height: 678 }, () => (window.__odmitni = true));
    let s = await p.stav();
    over('#film spustí film sám', s.bezi && s.id == 'jeden-den' && s.drzi == 0, s);
    await p.evaluate(() => (window.__odmitni = false));
    await p.mouse.click(233, 200);
    await az(p, () => __drzi == 1);
    s = await p.stav();
    over('první klepnutí displej podrží', s.bezi && s.drzi == 1, s);
    over('#film: bez chyb', !p.chyby.length, p.chyby);
  }),
  // Odchod ještě dobíhá, film mezitím skončil sám a hráč pustil další: ten se nesmí ukončit s ním
  pripad('odchod a hned další film', 5, async (over, okno) => {
    const p = await otevri(okno, 'stav=0&dni=60&panel=1&film=jeden-den', { width: 951, height: 537 });
    await p.evaluate(() => {
      document.getElementById('film-konec').click();
      REZISER.ukonci();
      REZISER.spust('pilot');
    });
    await p.waitForTimeout(2000);
    const s = await p.stav();
    over('odchod z jednoho filmu neukončí další', s.bezi && s.id == 'pilot' && (await p.locator('#film-zpet').count()) == 0, s);
  }),
  // iPhone Duo: útes je vidět i pod ovládáním Safari, takže stmívačka musí krýt celé plátno, ne jen okno stránky
  pripad('stmívačka na Duu', 3, async (over, okno) => {
    const c = await okno({
      viewport: { width: 382, height: 580 },
      screen: { width: 466, height: 678 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Version/27.1 Mobile/15E148 Safari/604.1',
      hasTouch: true,
      locale: 'cs-CZ',
    });
    const p = await c.newPage();
    await p.goto(`${URL_}/${JADRO}#panel=1&film=pilot${MER}`);
    await p.waitForFunction(() => window.REZISER && REZISER.stav().bezi, null, { polling: 50, timeout: 110000 });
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
  }),
  // Závěr: útes se vymění pod bílou, film sám skončí ve hře bez třpytu a bez skoku obrazu
  pripad('závěr filmu', 15, async (over, okno) => {
    const p = await otevri(okno, 'stav=0&dni=60&panel=1&film=jeden-den', { width: 951, height: 537 });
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
  }),
];
vyberPripady(PRIPADY); // --vypis tady skončí, bez prohlížeče

const CELA = fs.readFileSync(new URL('../utes-web.html', import.meta.url), 'utf8'),
  HTML = OBRAZKY ? CELA : odlehci(CELA),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? HTML : '');
  });
await new Promise((r) => srv.listen(0, r));
URL_ = `http://localhost:${srv.address().port}`;
b = await chromium.launch({ args: PREP });
let chyb = 1;
try {
  chyb = await spustPripady(PRIPADY);
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
