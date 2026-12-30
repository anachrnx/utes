// Menu: every creature and every action is in it once, the buttons do what they promise and the Lab tab is not on the production web.
// node tests/menu.mjs (after npm run build). The reef is not drawn, only the controls are tried, so a few seconds are enough.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, PREP, withoutDrawing } from './browser-pool.mjs';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web');
const PHONE = { width: 390, height: 844 },
  WIDE = { width: 1280, height: 800 },
  // the variables of the game are inside one function, the test has them exposed
  EXPOSED = `window.__game=()=>({who:hostWho,when:hostWhen,T,day:DAYS,mode:document.documentElement.dataset.mode,cloud:cloudFrom,blood:SETTINGS.blood,narratorOn:SETTINGS.narratorOn,lab:!!LAB,graph:researchOpened,hunt:HUNT&&HUNT.D.n});window.__atlas=menuAtlas;window.__rareSeen=(k)=>{RARE_SEEN[k]={date:'2026-12-30',day:7};rareAtlasShow()};requestAnimationFrame(mainLoop)`;
let bad = 0;
const over = (kind, ok, what = '') => {
  if (!ok) bad++;
  console.log(
    `${ok ? 'ok   ' : 'ERROR'} ${kind}${what === '' ? '' : ': ' + (typeof what == 'string' ? what : JSON.stringify(what))}`,
  );
};
const b = await chromium.launch({ args: PREP });
const open = async (viewport, address = 'http://localhost:4173/?webgl#game') => {
  const c = await b.newContext({
      viewport,
      locale: 'cs-CZ',
      reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'],
    }),
    p = await c.newPage();
  p.setDefaultTimeout(45000);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  // the same web on any host name, without a network
  await c.route('**/*', (r) => {
    const u = new URL(r.request().url()).pathname,
      f = path.join(W, u == '/' ? 'index.html' : u);
    if (!f.startsWith(W) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f);
    if (u == '/')
      body = body.toString().replace('BAKE = 4096', 'BAKE=256').replace('requestAnimationFrame(mainLoop)', EXPOSED);
    return r.fulfill({
      status: 200,
      contentType: u == '/' ? 'text/html; charset=utf-8' : 'application/octet-stream',
      body,
    });
  });
  await withoutDrawing(p);
  await p.goto(address);
  await finished(p);
  return p;
};
const finished = async (p) => {
  await p.waitForFunction(() => window.__game && !document.getElementById('loading'));
};
// a tap after which the page loads again: the address changes before the old page disappears, so a mark tells them apart
const loadsAgain = async (p, f) => {
  await p.evaluate(() => (window.__oldPage = 1));
  await f();
  await p.waitForFunction(() => !window.__oldPage);
  await finished(p);
};
const state = (p) => p.evaluate(() => __game()),
  opened = (p) => p.evaluate(() => document.getElementById('pn').dataset.z == '0'),
  tab = (p) => p.evaluate(() => document.getElementById('pt').dataset.s);

const trials = {
  async 'everything is in the menu once'(p) {
    await p.click('#pb');
    const m = await p.evaluate(() => {
      const all = (q) => [...document.querySelectorAll(q)];
      const names = all('#s_atlas summary b').map((x) => x.textContent),
        id = all('#pn [id]').map((x) => x.id);
      return {
        names: names.filter((x, i) => names.indexOf(x) != i),
        id: id.filter((x, i) => id.indexOf(x) != i),
        creatureCount: names.length,
        tabs: all('#pn nav button').map((x) => x.textContent),
        // what could be called and started before Atlas and Call were merged still works
        missing: [
          'p_turtle',
          'p_manta',
          'p_cleaner',
          'p_starfish',
          'p_cloud',
          'p_bottle',
          'p_net',
          'p_silt',
          'p_nibble',
          'p_swimThrough',
          'p_scratch',
          'p_cover',
          'p_collide',
          'p_v_spawning',
          'p_v_glow',
          'p_v_whale',
        ]
          .concat(
            ['yellowTang', 'blueTang', 'clownfish', 'butterflyfish', 'coralButterfly', 'powderTang', 'parrotfish'].map(
              (k) => 'p_f_' + k,
            ),
            ['groupers', 'lionfishes', 'jacks', 'morays'].map((k) => 'p_d_' + k),
          )
          .filter((i) => !document.getElementById(i) || !document.getElementById(i).onclick),
      };
    });
    over('neither creatures nor elements repeat', !m.names.length && !m.id.length && m.creatureCount > 30, m);
    over('all calls and events have stayed', !m.missing.length, m.missing);
  },
  async 'calling on a phone closes the menu, beside the reef it stays'(p) {
    for (const [window, staysOn] of [
      [PHONE, false],
      [WIDE, true],
    ]) {
      await p.setViewportSize(window);
      if (!(await opened(p))) await p.click('#pb');
      await p.click('#z_atlas');
      await p.click('#p_group label:nth-child(2)');
      await p.click(staysOn ? '#p_manta' : '#p_turtle');
      const row = await p.evaluate(() => document.querySelector('#pn .swim')?.className);
      over(`${window.width} px: the whole row of the creature swims, not only its button`, row == 'creature swim', row);
      await p.waitForTimeout(500);
      const s = await state(p);
      over(
        `${window.width} px: ${staysOn ? 'manta, the menu stays' : 'turtle, the menu closes'}`,
        s.who == (staysOn ? 'manta' : 'turtle') && (await opened(p)) == staysOn,
        s.who,
      );
    }
  },
  async 'the switch of groups stays under the finger'(p) {
    await p.click('#pb');
    await p.click('#z_atlas');
    const y = [];
    for (const k of ['visitors', 'fish', 'corals', 'invertebrates']) {
      await p.locator(`#p_group label:has([value=${k}])`).click();
      await p.waitForTimeout(700);
      y.push(await p.evaluate(() => Math.round(document.getElementById('p_group').getBoundingClientRect().y)));
    }
    over('does not move however long the list is', new Set(y).size == 1, y);
  },
  async 'the card of a creature leads to its description'(p) {
    await p.evaluate(() => __atlas('snail'));
    const m = await p.evaluate(() => {
      const d = document.getElementById('a_snail'),
        r = d.getBoundingClientRect(),
        o = document.querySelector('#pn .content').getBoundingClientRect();
      return [
        d.open,
        r.height > 100 && r.top >= o.top - 1 && r.top < o.bottom,
        document.querySelector('#p_group input:checked').value,
      ];
    });
    over('the menu opens at the description', (await opened(p)) && m.join() == 'true,true,invertebrates', m);
  },
  async 'a rare event has the date of the first encounter in the Atlas'(p) {
    const texts = await p.evaluate(() =>
      ['spawning', 'glow', 'whale'].map((k) => {
        __rareSeen(k);
        return document.getElementById('when_' + k)?.textContent;
      }),
    );
    over('the date and the day of the reef are shown', texts.every((t) => /2026-12-30.*7/.test(t)), texts);
  },
  async 'settings, details and back'(p) {
    await p.click('#pb');
    await p.click('#z_settings');
    await p.locator('#p_blood').check({ force: true });
    await p.locator('#p_voice').uncheck({ force: true });
    const s = await state(p),
      u = await p.evaluate(() => JSON.parse(localStorage.getItem('utes-panel')));
    over(
      'the switches take effect and are saved',
      s.blood == 1 && s.narratorOn == 0 && u.blood == 1 && u.narratorOn == 0,
      [s.blood, s.narratorOn, u.blood, u.narratorOn],
    );
    await p.locator('.link[data-s=conditions]').click();
    const before = await tab(p),
      chosen = await p.getAttribute('#z_settings', 'aria-selected');
    await p.click('#p_back');
    const after = await p.evaluate(() => [
      document.getElementById('pt').dataset.s,
      document.activeElement.dataset.s,
      document.querySelector('#pn .content').scrollTop > 100,
    ]);
    over(
      'Back leads to the row it left from',
      before == 'conditions' && chosen == 'true' && after.join() == 'settings,conditions,true',
      [before, chosen, ...after],
    );
    await p.click('#p_reset');
    const n = await state(p);
    over(
      'default settings come back in the switches too',
      !n.blood && !!n.narratorOn && !(await p.isChecked('#p_blood')) && (await p.isChecked('#p_voice')),
    );
  },
  async 'research from the Health tab'(p) {
    await p.click('#pb');
    await p.click('#z_coral');
    await p.click('#p_charts');
    const g = await state(p);
    over(
      'Charts in Research switch the mode, close the menu and open a chart',
      g.mode == 'research' && g.graph == 'k' && (await p.isVisible('#research-graph')) && !(await opened(p)),
      g.graph,
    );
    await p.waitForTimeout(400);
    await p.keyboard.press('Escape');
    await p.evaluate(() => document.getElementById('pb').click());
    over(
      'the mode switch knows it',
      (await p.evaluate(() => document.querySelector('#p_mode input:checked').value)) == 'research',
    );
  },
  async 'Lab: data, places, a scene and deleting'(p) {
    await p.click('#pb');
    await p.click('#z_lab');
    await p.click('#d_copy');
    await p.waitForTimeout(200);
    const t = await p.evaluate(() => navigator.clipboard.readText());
    over(
      'the data can be copied',
      /^Útes \d/.test(t) && t.includes('localhost:4173') && t.includes('WebGL2') && t.includes('390×844'),
      t.split('\n')[0],
    );
    await loadsAgain(p, () => p.click('[data-place=night]'));
    over('a place opens a demo', (await state(p)).day == 60);
    await p.click('#pb');
    await p.click('#z_lab');
    await loadsAgain(p, () => p.locator('#d_perf').check({ force: true }));
    const measurement = await p.isVisible('#perf-m');
    await loadsAgain(p, () => p.evaluate(() => history.back()));
    over(
      'Back in the browser returns the page before measuring',
      measurement && !(await p.locator('#perf-m').count()) && p.url().endsWith('?webgl#night'),
      p.url(),
    );
    await p.click('#pb');
    await p.click('#z_lab');
    await p.selectOption('#d_who', 'grouper');
    await p.selectOption('#d_action', 'hunt');
    await p.locator('#s_lab input[value=vectors]').check({ force: true });
    await loadsAgain(p, () => p.click('#d_scene'));
    const h = await p.evaluate(() => decodeURIComponent(location.hash));
    over(
      'the scene opens in the lab with the menu',
      (await state(p)).lab &&
        (await state(p)).hunt == 'grouper' &&
        (await p.isVisible('#lab-m')) &&
        (await p.isVisible('#pb')) &&
        /lab=fish:grouper.fish:butterflyfish&coral=.*state=hunt.*debug=vectors/.test(h),
      h,
    );
    await p.evaluate(() => localStorage.setItem('utes', '{"days":7}'));
    await p.click('#pb');
    await p.waitForTimeout(500);
    const top = await p.evaluate(() => {
      const r = document.getElementById('p_hide').getBoundingClientRect();
      return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#p_hide');
    });
    over('the bar of the lab does not cover an open menu', top);
    await p.click('#z_lab');
    await p.click('#d_wipe');
    over('the first tap only warns', (await p.evaluate(() => localStorage.getItem('utes'))) == '{"days":7}');
    await loadsAgain(p, () => p.click('#d_wipe'));
    over('the second deletes and the first day begins', (await state(p)).day < 1, (await state(p)).day);
  },
};
await Promise.all([
  // the trials go one after another in two windows, each on a fresh page
  ...[0, 1].map(async (o) => {
    for (const [kind, f] of Object.entries(trials).filter((_, i) => i % 2 == o)) {
      let p;
      try {
        p = await open(PHONE);
        await f(p);
        over(`${kind}: without errors`, !p.errors.length, p.errors.slice(0, 2));
      } catch (e) {
        over(kind, false, e.message.slice(0, 300) + ((p && p.errors[0]) || ''));
      }
      if (p) await p.context().close();
    }
  }),
  (async () => {
    for (const [host, lab] of [
      ['utes.mtesar.com', 0],
      ['utes.pages.dev', 0], // the production web on the address of the hosting
      ['utes-staging.mtesar.com', 1],
      ['pr-97.utes.pages.dev', 1],
    ]) {
      const p = await open(PHONE, `https://${host}/?webgl`);
      const n = [
        await p.locator('#z_lab').count(),
        await p.locator('#s_lab').count(),
        await p.locator('#pn nav button').count(),
      ];
      over(
        `${host}: ${lab ? 'Lab is there' : 'a player does not see Lab'}`,
        n.join() == [lab, lab, 4 + lab].join() && !p.errors.length,
        n,
      );
      await p.context().close();
    }
  })(),
]);
await b.close();
process.exit(bad ? 1 : 0);
