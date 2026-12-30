// V anglické verzi nesmí zůstat čeština a v žádném jazyce se nesmí nic v menu uříznout: node tests/english.mjs (po npm run build)
// Jazyk se bere z prohlížeče, volba v menu ho přebije. Jediná česká slova v anglické stránce jsou jméno Útes a „Čeština“ u přepínače.
// Jednotlivé případy (--jen=, --dil=, --vypis) popisuje tests/pripady.mjs
import { chromium, bezKresleni, odlehci } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
import { spustPripady, vyberPripady } from './pripady.mjs';

let b, URL_;

// všechno, co čte člověk nebo čtečka: texty, popisky, titulek a popis stránky
const texty = () => {
  const out = [document.title, document.documentElement.lang];
  for (const m of document.querySelectorAll('meta[name=description],meta[property^=og],meta[name^=twitter]'))
    out.push(m.content);
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());)
    if (!n.parentElement.closest('script,style,[lang=cs]:not(html)')) out.push(n.textContent.trim());
  for (const e of document.body.querySelectorAll('*'))
    for (const a of ['aria-label', 'aria-valuetext', 'title', 'alt', 'placeholder'])
      if (e.hasAttribute(a)) out.push(e.getAttribute(a));
  return out.filter(Boolean);
};
const cesky = (T) =>
  [...new Set(T)].filter((t) => /[áčďéěíňóřšťúůýž]/i.test(t.replace(/Útes/g, ''))).map((t) => t.slice(0, 80));
// klíč, který by se místo textu dostal na obrazovku
const klice = (T) => T.filter((t) => /^(menu|atlas|species|picture|diag|perf|summon|page|tab|settings|eco|reef|behaviour|value|mode|dev|lab)\.[\w.]+$/.test(t));

// prvky, jejichž obsah se nevejde nebo přečuhuje z tabule
const uriznute = () => {
  const out = [],
    tab = document.getElementById('pt').getBoundingClientRect();
  for (const e of document.querySelectorAll('#pn button,#pn span,#pn b,#pn i,#pn em,#pn h3,#pn output,#pn dt,#pn dd')) {
    const r = e.getBoundingClientRect();
    if (!r.width || e.closest('[hidden],details:not([open])>div') || e.id == 'pb' || e.closest('#pb')) continue;
    // podtitulek v záhlaví se na nejužším telefonu zkracuje třemi tečkami schválně, sestavení se tam nevejde v žádném jazyce
    if (e.id == 'na_p' && innerWidth < 360) continue;
    const jm = e.id || e.textContent.trim().slice(0, 30);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display != 'inline') out.push('text ' + jm);
    if (r.right > tab.right + 1 || r.left < tab.left - 1) out.push('mimo ' + jm);
    // popisek nesmí přetéct přes sousední políčko ani z tlačítka
    const b = e.parentElement.closest('button,label,summary');
    if (b) {
      const o = b.getBoundingClientRect();
      if (r.right > o.right + 1 || r.left < o.left - 1) out.push('z tlačítka ' + jm);
    }
  }
  return [...new Set(out)];
};

const zkus = (over, jm, chyby) => over(jm, !chyby.length, chyby.join(' | '));
// případ dostane okno(jazyk, velikost, adresa) = nová stránka ve vlastním kontextu; všechny se po něm zavřou, i když selže
const pripad = (jm, s, telo) => ({
  jm,
  s,
  async beh(over) {
    const okna = [];
    const okno = async (locale, viewport, adresa = '/?webgl') => {
      const c = await b.newContext({ locale, viewport, reducedMotion: 'reduce' }),
        p = await c.newPage(),
        ch = [];
      okna.push(c);
      p.setDefaultTimeout(110000);
      p.on('pageerror', (e) => ch.push(e.message));
      await bezKresleni(p);
      await p.addInitScript(() => localStorage.getItem('utes-panel') || localStorage.setItem('utes-panel', '{"mer":".2"}'));
      await p.goto(URL_ + adresa);
      await p.waitForSelector('#pn', { state: 'attached' });
      return { p, ch };
    };
    try {
      await telo(over, okno);
    } finally {
      for (const c of okna) await c.close();
    }
  },
});
// útes je nakreslený a běží, takže menu ukazuje skutečné hodnoty a ne prázdná místa
const bezi = (p) => p.waitForFunction(() => !document.querySelector('#nacitani:not(.pryc)'), null, { polling: 50 });
// menu dojelo: žádný jeho přechod už neběží a rozložení je po dvou snímcích spočítané
const klid = () =>
  new Promise((hotovo) => {
    let ticho = 0;
    const krok = () => {
      const jede = document.getElementById('pn').getAnimations({ subtree: true }).some((a) => a.playState == 'running' || a.pending);
      ticho = jede ? 0 : ticho + 1;
      ticho > 2 ? hotovo() : requestAnimationFrame(krok);
    };
    krok();
  });

// všechny záložky, obrazovky o útesu a rozbalený atlas; vrací texty a uříznutá místa
const projdi = async (p) => {
  const T = [],
    U = [];
  await bezi(p);
  await p.locator('#pb').click();
  const sber = async (kde) => {
    await p.evaluate(klid);
    T.push(...(await p.evaluate(texty)));
    U.push(...(await p.evaluate(uriznute)).map((x) => `${kde}: ${x}`));
  };
  for (const z of ['more', 'atlas', 'koral', 'nast', 'lab']) {
    await p.locator('#z_' + z).click();
    if (z != 'atlas') {
      await sber(z);
      continue;
    }
    for (const sk of ['fish', 'visitors', 'invertebrates', 'corals']) {
      await p.locator(`#p_sk input[value=${sk}]`).check({ force: true });
      await p.evaluate(() => document.querySelectorAll('details').forEach((d) => ((d.name = ''), (d.open = false))));
      await sber('život ' + sk);
      await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await sber(`život ${sk} otevřený`);
    }
  }
  for (const s of ['obraz', 'novinky', 'licence', 'podminky']) {
    await p.locator('#z_nast').click();
    await p.locator(`#s_nast button[data-s=${s}]`).click();
    // hlavička s počtem snímků a rozlišením je nejdelší, vyplní se až po půl vteřině běhu
    if (s == 'obraz') await p.waitForFunction(() => /\d FPS/.test(document.querySelector('#pn header').textContent));
    await sber(s);
  }
  return { T, U };
};

// telefon, úzký telefon a okno o velikosti vnějšího displeje Dua se Safari; šířka na výšku i na šířku
const OKNA = [
  [320, 568],
  [390, 700],
  [700, 390],
  [960, 600],
];
const PRIPADY = OKNA.flatMap(([w, h]) =>
  ['en-US', 'cs-CZ'].map((jazyk) =>
    pripad(`menu ${jazyk} ${w}×${h}`, 4, async (over, okno) => {
      const { p, ch } = await okno(jazyk, { width: w, height: h });
      const { T, U } = await projdi(p);
      const en = jazyk == 'en-US';
      zkus(over, `${jazyk} ${w}×${h}`, [
        ...ch,
        ...U,
        ...klice(T),
        ...(en ? cesky(T) : []),
        ...(T.includes(en ? 'Summon' : 'Přivolat') ? [] : ['menu je v jiném jazyce']),
      ]);
    }),
  ),
);

PRIPADY.push(
  // stavy, které se mění za běhu: denní doba, počasí, stáří a stav útesu
  pripad('denní doba, počasí a stáří', 5, async (over, okno) => {
    const { p, ch } = await okno('en-US', { width: 390, height: 700 });
    const T = [];
    await bezi(p);
    await p.locator('#pb').click();
    const sber = async () => T.push(...(await p.evaluate(texty)));
    for (const h of [2, 7, 8, 10, 12, 16, 17.5, 23]) {
      await p.locator('#p_cas').fill(String(h));
      for (const v of ['0', '1', '2']) {
        await p.locator(`#p_poc input[value="${v}"]`).check({ force: true });
        await sber();
      }
    }
    await p.locator('#z_koral').click();
    for (const d of [0, 6, 60, 800]) {
      await p.locator('#p_den').fill(String(d));
      await p.locator('#p_mes0').click();
      await sber();
    }
    await p.locator('#z_atlas').click();
    await p.evaluate(klid);
    await sber();
    zkus(over, 'en-US denní doba, počasí a stáří', [...ch, ...cesky(T), ...klice(T)]);
  }),
  // měření rour, hra od prvního dne
  ...['/?webgl&roury', '/?webgl&vykon', '/?webgl#hra'].map((adresa) =>
    pripad('adresa ' + adresa, 5, async (over, okno) => {
      const { p, ch } = await okno('en-US', { width: 390, height: 700 }, adresa);
      await Promise.all([bezi(p), p.waitForTimeout(3000)]);
      zkus(over, 'en-US ' + adresa, [...ch, ...cesky(await p.evaluate(texty))]);
    }),
  ),
  // přepínač v menu: klávesnicí, volba přežije obnovení a uložené nastavení zůstane
  pripad('přepínač jazyka', 5, async (over, okno) => {
    const { p, ch } = await okno('cs-CZ', { width: 390, height: 700 });
    await p.evaluate(() => localStorage.setItem('utes-panel', '{"mer":".2","ryby":0.5}'));
    await p.locator('#pb').click();
    await p.locator('#z_nast').click();
    await p.evaluate(klid);
    await p.locator('#p_jaz input[value=cs]').focus();
    await Promise.all([p.waitForEvent('load'), p.keyboard.press('ArrowRight')]);
    await p.waitForSelector('#pn', { state: 'attached' });
    await p.reload();
    await p.waitForSelector('#pn', { state: 'attached' });
    const s = await p.evaluate(() => ({
      lang: document.documentElement.lang,
      jazyk: localStorage.getItem('utes-jazyk'),
      ryby: JSON.parse(localStorage.getItem('utes-panel')).ryby,
      manifest: document.querySelector('link[rel=manifest]').getAttribute('href'),
    }));
    zkus(over, 'přepnutí na angličtinu', [
      ...ch,
      ...(s.lang == 'en' && s.jazyk == 'en' && s.ryby == 0.5 && s.manifest == 'manifest.en.webmanifest'
        ? []
        : [JSON.stringify(s)]),
    ]);
  }),
  // načítací obrazovka (data se nestáhnou) a stránka 404
  ...[
    ['načítání', '/?webgl', 'The reef could not be downloaded.'],
    ['404', '/404.html', 'Nothing swims here.'],
  ].map(([jm, adresa, cekam]) => ({
    jm: 'stránka ' + jm,
    s: 1.5,
    async beh(over) {
      const c = await b.newContext({ locale: 'en-US' });
      try {
        const p = await c.newPage();
        await p.route('**/assets/**', (r) => r.abort());
        await p.goto(URL_ + adresa);
        await p.waitForTimeout(500);
        const T = await p.evaluate(texty);
        zkus(over, 'en-US ' + jm, [...cesky(T), ...(T.some((t) => t.includes(cekam)) ? [] : ['chybí ' + cekam])]);
      } finally {
        await c.close();
      }
    },
  })),
);
vyberPripady(PRIPADY); // --vypis tady skončí, bez prohlížeče

const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web',
  INDEX = odlehci(fs.readFileSync(W + '/index.html', 'utf8'));
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0],
    f = W + (u == '/' ? '/index.html' : u);
  if (!/^\/(assets\/)?[\w.-]*$/.test(u) || !fs.existsSync(f)) {
    r.statusCode = 404;
    return r.end();
  }
  r.setHeader(
    'content-type',
    u == '/' || u.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream',
  );
  r.end(u == '/' ? INDEX : fs.readFileSync(f));
});
await new Promise((r) => srv.listen(0, r));
URL_ = `http://localhost:${srv.address().port}`;
b = await chromium.launch({ args: PREP });
let chyb = 1;
try {
  chyb = await spustPripady(PRIPADY, { naraz: 3 }); // víc oken naráz by zahltilo počítač
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
