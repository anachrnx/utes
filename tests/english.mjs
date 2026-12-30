// No Czech may stay in the English version and nothing in the menu may be cut off in any language: node tests/english.mjs (after npm run build)
// The language is taken from the browser, the choice in the menu overrides it. The only Czech words in the English page are the name Útes and "Čeština" at the switch.
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web';
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0],
    f = W + (u == '/' ? '/index.html' : u);
  if (!/^\/(assets\/)?[\w.-]*$/.test(u) || !fs.existsSync(f)) {
    r.statusCode = 404;
    return r.end();
  }
  let t = fs.readFileSync(f);
  if (u == '/') t = t.toString().replace('BAKE = 4096', 'BAKE=256');
  r.setHeader(
    'content-type',
    u == '/' || u.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream',
  );
  r.end(t);
});
await new Promise((r) => srv.listen(0, r));
const URL_ = `http://localhost:${srv.address().port}`;

// everything read by a person or a screen reader: texts, labels, title and description of the page
const texts = () => {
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
const inCzech = (T) =>
  [...new Set(T)].filter((t) => /[áčďéěíňóřšťúůýž]/i.test(t.replace(/Útes/g, ''))).map((t) => t.slice(0, 80));
// a key that would get on the screen instead of a text
const keys = (T) => T.filter((t) => /^(menu|atlas|species|picture|diag|perf|summon|page|tab)\.[\w.]+$/.test(t));

// elements whose content does not fit or sticks out of the sheet
const clipped = () => {
  const out = [],
    tab = document.getElementById('pt').getBoundingClientRect();
  for (const e of document.querySelectorAll('#pn button,#pn span,#pn b,#pn i,#pn em,#pn h3,#pn output,#pn dt,#pn dd')) {
    const r = e.getBoundingClientRect();
    if (!r.width || e.closest('[hidden],details:not([open])>div') || e.id == 'pb' || e.closest('#pb')) continue;
    // the subtitle in the header is shortened with an ellipsis on the narrowest phone on purpose, the build does not fit there in any language
    if (e.id == 'na_p' && innerWidth < 360) continue;
    const kind = e.id || e.textContent.trim().slice(0, 30);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display != 'inline') out.push('text ' + kind);
    if (r.right > tab.right + 1 || r.left < tab.left - 1) out.push('outside ' + kind);
    // a label must not overflow a neighbouring cell or its button
    const b = e.parentElement.closest('button,label,summary');
    if (b) {
      const o = b.getBoundingClientRect();
      if (r.right > o.right + 1 || r.left < o.left - 1) out.push('out of the button ' + kind);
    }
  }
  return [...new Set(out)];
};

const b = await chromium.launch({
  args: PREP,
});
let bad = 0;
const over = (kind, errors) => {
  if (errors.length) bad++;
  console.log(errors.length ? 'ERROR' : 'OK   ', kind, errors.join(' | '));
};
const open = async (locale, viewport, address = '/?webgl') => {
  const c = await b.newContext({ locale, viewport, reducedMotion: 'reduce' }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => ch.push(e.message));
  await p.addInitScript(
    () => localStorage.getItem('utes-panel') || localStorage.setItem('utes-panel', '{"scale":".2"}'),
  );
  await p.goto(URL_ + address);
  await p.waitForSelector('#pn', { state: 'attached' });
  return { c, p, ch };
};

// all tabs, the screens about the reef and the opened atlas; returns the texts and places cut off
const walk = async (p) => {
  const T = [],
    U = [];
  await p.locator('#pb').click();
  const gather = async (where) => {
    await p.waitForTimeout(700);
    T.push(...(await p.evaluate(texts)));
    U.push(...(await p.evaluate(clipped)).map((x) => `${where}: ${x}`));
  };
  for (const z of ['more', 'fish', 'atlas', 'coral', 'picture']) {
    await p.locator('#z_' + z).click();
    if (z == 'atlas') await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.name = '')));
    await gather(z);
    if (z == 'atlas') {
      await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await gather('atlas open');
    }
  }
  for (const s of ['news', 'licence', 'conditions']) {
    await p.locator('#z_more').click();
    await p.locator(`#s_more button[data-s=${s}]`).click();
    await gather(s);
  }
  return { T, U };
};

// a phone, a narrow phone and a window of the size of the outer Duo display with Safari; widths in portrait and landscape
const WINDOWS = [
  [320, 568],
  [390, 700],
  [700, 390],
  [960, 600],
];
for (const [w, h] of WINDOWS)
  for (const language of ['en-US', 'cs-CZ']) {
    const { c, p, ch } = await open(language, { width: w, height: h });
    const { T, U } = await walk(p);
    const en = language == 'en-US';
    over(`${language} ${w}×${h}`, [
      ...ch,
      ...U,
      ...keys(T),
      ...(en ? inCzech(T) : []),
      ...(T.includes(en ? 'Summon' : 'Přivolat') ? [] : ['the menu is in another language']),
    ]);
    await c.close();
  }

// states that change at run time: time of day, weather, age and state of the reef
{
  const { c, p, ch } = await open('en-US', { width: 390, height: 700 });
  const T = [];
  await p.locator('#pb').click();
  const gather = async () => T.push(...(await p.evaluate(texts)));
  for (const h of [2, 7, 8, 10, 12, 16, 17.5, 23]) {
    await p.locator('#p_time').fill(String(h));
    for (const v of ['0', '1', '2']) {
      await p.locator(`#p_weather input[value="${v}"]`).check({ force: true });
      await gather();
    }
  }
  await p.locator('#z_coral').click();
  for (const d of [0, 6, 60, 800]) {
    await p.locator('#p_day').fill(String(d));
    await p.locator('#p_moon0').click();
    await gather();
  }
  await p.locator('#z_atlas').click();
  await p.waitForTimeout(700);
  await gather();
  over('en-US time of day, weather and age', [...ch, ...inCzech(T), ...keys(T)]);
  await c.close();
}

// pipeline measurement, the game from the first day
for (const address of ['/?webgl&pipelines', '/?webgl&perf', '/?webgl#game']) {
  const { c, p, ch } = await open('en-US', { width: 390, height: 700 }, address);
  await p.waitForTimeout(3000);
  over('en-US ' + address, [...ch, ...inCzech(await p.evaluate(texts))]);
  await c.close();
}

// the switch in the menu: by keyboard, the choice survives a reload and the saved settings stay
{
  const { c, p, ch } = await open('cs-CZ', { width: 390, height: 700 });
  await p.evaluate(() => localStorage.setItem('utes-panel', '{"scale":".2","fishes":0.5}'));
  await p.locator('#pb').click();
  await p.waitForTimeout(900);
  await p.locator('#p_lang input[value=cs]').focus();
  await Promise.all([p.waitForEvent('load'), p.keyboard.press('ArrowRight')]);
  await p.waitForSelector('#pn', { state: 'attached' });
  await p.reload();
  await p.waitForSelector('#pn', { state: 'attached' });
  const s = await p.evaluate(() => ({
    lang: document.documentElement.lang,
    language: localStorage.getItem('utes-language'),
    fishes: JSON.parse(localStorage.getItem('utes-panel')).fishes,
    manifest: document.querySelector('link[rel=manifest]').getAttribute('href'),
  }));
  over('switching to English', [
    ...ch,
    ...(s.lang == 'en' && s.language == 'en' && s.fishes == 0.5 && s.manifest == 'manifest.en.webmanifest'
      ? []
      : [JSON.stringify(s)]),
  ]);
  await c.close();
}

// the loading screen (the data do not download) and the 404 page
for (const [address, waiting] of [
  ['/?webgl', 'The reef could not be downloaded.'],
  ['/404.html', 'Nothing swims here.'],
]) {
  const c = await b.newContext({ locale: 'en-US' }),
    p = await c.newPage();
  await p.route('**/assets/**', (r) => r.abort());
  await p.goto(URL_ + address);
  await p.waitForTimeout(500);
  const T = await p.evaluate(texts);
  over('en-US ' + (address == '/?webgl' ? 'loading' : '404'), [
    ...inCzech(T),
    ...(T.some((t) => t.includes(waiting)) ? [] : ['missing ' + waiting]),
  ]);
  await c.close();
}
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
