// Checks the creature card in a real browser: long presses on visible creatures, gestures, the diary and names in #game,
// an old save without the new data, the English page and the placement in the wide layout. node tests/creature-card.mjs (after npm run build)
// Needs Playwright with Chrome and a built utes-web.html. The single cases (--case=, --part=, --names) are described in tests/cases.mjs
import { chromium, withoutDrawing, lighten, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
import { runCases, chooseCases } from './cases.mjs';

const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html');

const HELPER = `
window.__cardTest = {
  targets() {
    const out = [], seen = new Set();
    const add = (species, obj, p) => {
      if (!obj || seen.has(obj)) return;
      const q = toImage(p);
      if (!q || q[0] < 6 || q[1] < 6 || q[0] > PL.vw - 6 || q[1] > PL.vh - 6) return;
      if (document.elementFromPoint(q[0], q[1]) !== cv) return;
      const r = findUnderFinger(q[0], q[1]);
      if (!r || r.object !== obj) return;
      seen.add(obj);
      const id =
        obj.cardId ||
        (r.species == 'animal' && (obj.n || obj.eel || (obj.who && !obj.kind)) ? creatureAssign(obj) : creatureAtlasKey(r)) ||
        '';
      out.push({
        x: Math.round(q[0] * 10) / 10,
        y: Math.round(q[1] * 10) / 10,
        id: String(id),
        kind: r.species,
        n: obj.n || obj.kind || obj.who || obj.type || '',
        school: !!obj.school,
      });
    };
    for (let i = 0; i < FISH.length; i++) {
      const F = FISH[i];
      if (F.outside || (F.d && F.d.skin === false) || (!F.host && i >= shownCount())) continue;
      add('animal', F, F.p);
    }
    for (const h of SCHOOLS) {
      const n = Math.round(h.F.length * SETTINGS.fishes);
      for (let i = 0; i < n; i++) {
        const F = h.F[i];
        if (F.outside || (F.d && F.d.skin === false) || Math.abs(F.p[1] - EYE[1]) >= 34) continue;
        add('animal', F, F.p);
      }
    }
    if (MORAY && ECO.n.morays > 0.3 && !MORAY.isHidden && MORAY.st && Math.abs(MORAY.st[1] - EYE[1]) < 32 + MORAY.rr)
      add('animal', MORAY, MORAY.st);
    if (HOST && HOST.who && HOST.p) add('animal', HOST, HOST.p);
    for (const c of CORALS) {
      if (!c.v || c.hl || c.kind == 'anemone') continue;
      const k = c.r * c.v;
      add('coral', c, [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4]);
    }
    const sf = anemonePrepare();
    if (sf) add('anemone', ANEMONE, sf.p);
    for (const J of URCHINS)
      if (DAYS >= J.day) {
        const q = onTheWay(J.C, J.u),
          p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
        if (Math.abs(p[1] - EYE[1]) < 30) add('crumb', J, p);
      }
    for (const P of SNAILS) if (DAYS >= P.day && Math.abs(P.p[1] - EYE[1]) < 26) add('crumb', P, P.p);
    if (DAYS >= 15)
      for (const K of SHRIMPS)
        if (Math.abs(K.a.p[1] - EYE[1]) < 28)
          add('crumb', K, K.a.p.map((v, i) => v + K.a.n[i] * 0.5));
    for (const l of CRINOIDS)
      if (l && DAYS >= l.day && Math.abs(l.a.p[1] - EYE[1]) < 28)
        add('crumb', l, [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k]);
    if (TROUBLE && TROUBLE.type == 'starfish' && TROUBLE.st != 'gone' && TROUBLE.M && Math.abs(TROUBLE.p[1] - EYE[1]) < 44)
      add('crumb', TROUBLE, TROUBLE.p);
    return out;
  },
  freeWater() {
    let best = null, bestD = -1;
    for (let y = 24; y < PL.vh - 24; y += 12)
      for (let x = 24; x < PL.vw - 24; x += 12) {
        if (document.elementFromPoint(x, y) !== cv) continue;
        if (findUnderFinger(x, y)) continue;
        const d = Math.min(x, PL.vw - x, y, PL.vh - y);
        if (d > bestD) { bestD = d; best = { x, y }; }
      }
    return best;
  },
  state() {
    const e = document.getElementById('creature-card');
    const r = e && !e.hidden ? e.getBoundingClientRect() : null;
    return {
      hidden: !e || e.hidden,
      visible: !!(e && !e.hidden && r.width > 0 && r.height > 0),
      rect: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null,
      active: document.activeElement ? String(document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : '',
      inCard: !!(e && document.activeElement && e.contains(document.activeElement)),
      grains: FOOD_GRAINS.length,
      feeding: ECO_HIST.u.filter((u) => u[1] == 'feeding').length,
      at: [whereTo.x, whereTo.y, whereTo.cx, whereTo.cy],
      layout: PL.layout,
      vw: PL.vw,
      vh: PL.vh,
      diary: e ? [...e.querySelectorAll('.cc-diary li')].map((x) => x.textContent) : [],
      name: e ? e.querySelector('.cc-name')?.textContent || '' : '',
      species: e ? e.querySelector('.cc-species')?.textContent || '' : '',
      age: e ? (e.querySelector('.cc-age')?.textContent || '').replace(/^\s*·\s*/, '') : '',
      stateText: e ? e.querySelector('.cc-state')?.textContent || '' : '',
      id: e ? e.dataset.creature || '' : '',
      scroll: e
        ? (() => {
            const sc = e.querySelector('.cc-scroll');
            return sc ? { sh: sc.scrollHeight, ch: sc.clientHeight, st: sc.scrollTop, more: e.dataset.more || '' } : null;
          })()
        : null,
      hasMeter: e ? !!e.querySelector('meter') : false,
      bars: e
        ? [...e.querySelectorAll('.cc-bar')].map((b) => {
            const r = b.getBoundingClientRect(),
              fill = b.querySelector('b');
            return {
              h: Math.round(r.height * 10) / 10,
              fill: fill ? fill.style.transform : '',
              color: fill ? getComputedStyle(fill).backgroundColor : '',
              high: !!b.closest('label')?.classList.contains('cc-high'),
            };
          })
        : [],
      hasChart: e ? !!e.querySelector('.cc-chart') : false,
      hasDiary: e ? !!e.querySelector('.cc-diary') : false,
      hasAtlas: e ? !!e.querySelector('.cc-atlas:not([hidden])') : false,
    };
  },
  follow() {
    const x = CREATURE_STATE.target,
      e = document.getElementById('creature-card');
    if (!x || !e || !x.object) return null;
    const p = x.object.p || x.object.st || x.object.hl,
      q = p ? toImage(p) : null,
      r = e.getBoundingClientRect();
    return {
      gone: !!creatureIsGone(x),
      q: q ? [q[0], q[1]] : null,
      y: q ? q[1] : null,
      cardTop: r.top,
      whereToCy: whereTo.cy,
      whereToY: whereTo.y,
      below: BOTTOM,
      top: TOP,
      above: !!(q && q[1] < r.top && q[1] >= 0),
      atLimit: !!(q && q[1] >= r.top && whereTo.cy <= BOTTOM + 0.5),
    };
  },
  namesInfo() {
    const all = [];
    const add = (G) => {
      if (!G) return;
      if (!G.cardId || !G.cardName) creatureAssign(G);
      all.push(String(G.cardName || ''));
    };
    for (const G of FISH) if (!G.outside) add(G);
    for (const h of SCHOOLS) for (const G of h.F) if (!G.outside) add(G);
    if (MORAY) add(MORAY);
    if (HOST) add(HOST);
    const dup = [...new Set(all.filter((n, i) => all.indexOf(n) !== i))],
      old = all.filter((n) => /^.* \d+$/.test(n));
    return { count: all.length, empty: all.filter((n) => !n).length, dup, old, names: all };
  },
  // what the card would say about creatures that cannot be reliably met in the picture
  smallNames() {
    const w = (species, object) => object && creatureWords({ species, object });
    return Object.fromEntries(
      Object.entries({
        snail: w('crumb', SNAILS[0]),
        worm: w('crumb', WORMS[0] && WORMS[0].w[0]),
        urchin: w('crumb', URCHINS[0]),
        jellyfish: w('animal', JELLY_GROUPS[0] && JELLY_GROUPS[0].M[0]),
      }).map(([k, v]) => [k, v ? { key: v.key, name: v.name, species: tx('species.' + k) } : null]),
    );
  },
  placeFishCenter() {
    const F = FISH.find((f) => f.n && !f.outside) || FISH[0];
    if (!F) return null;
    F.p = onSurface(PL.vw / 2, PL.vh / 2, 18);
    F.f = [1, 0, 0];
    F.outside = false;
    F.leaving = false;
    F.target = null;
    F.zr = null;
    F.v = 0;
    return { x: PL.vw / 2, y: PL.vh / 2, id: F.cardId || creatureAssign(F), n: F.n };
  },
  eventForTarget(type) {
    const x = CREATURE_STATE.target;
    if (!x) return false;
    ecoEvent(type, x.object, '', x.object.p || null, 0.4);
    return true;
  },
  clearFood() {
    FOOD_GRAINS.length = 0;
  },
  // stops both the world and the camera: between picking the place and the touch nothing then swims under the finger
  stop(on) {
    this.step = this.step || step;
    step = on ? () => {} : this.step;
  },
  // the next press gets stuck: a frame lasts from 300 to 1000 ms, so the release of the finger comes before the hold timer
  jank() {
    const stuck = () => {
      const a = performance.now();
      while (performance.now() - a < 700);
    };
    addEventListener('pointerdown', () => setTimeout(stuck, 300), { capture: true, once: true });
  },
  focusCanvas() {
    cv.focus();
  },
  cardTexts() {
    const e = document.getElementById('creature-card');
    if (!e) return [];
    const out = [];
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) out.push(n.textContent.trim());
    for (const q of e.querySelectorAll('*'))
      for (const a of ['aria-label', 'title', 'alt', 'placeholder'])
        if (q.hasAttribute(a)) out.push(q.getAttribute(a));
    return out.filter(Boolean);
  },

};
`;

const SHOTS = process.env.CARD_SHOTS; // folder for pictures of the card for a manual check
let b, URL_;
const DAY = 'time=2026-12-26T11:30:00&clouds=0';
const NIGHT = 'time=2027-01-07T23:30:00&clouds=0';

const page = async (context, address) => {
  const p = await context.newPage(),
    ch = [];
  p.setDefaultTimeout(110000);
  if (PREP === PREP_SW && !SHOTS) await withoutDrawing(p); // on a processor the reef is drawn for minutes
  p.on('pageerror', (e) => ch.push(e.message));
  p.on('console', (m) => {
    if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 300));
  });
  await p.goto(URL_ + address + (SHOTS ? '' : '&scale=.2'));
  await p.waitForFunction(() => window.__cardTest && window.__cardTest.targets().length > 0);
  return { p, ch };
};
const long = async (p, t, ms = 650) => {
  await p.mouse.move(t.x, t.y);
  await p.mouse.down();
  await p.waitForTimeout(ms);
  await p.mouse.up();
  await p.waitForTimeout(90);
};
const close = async (p) => {
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => {
    const e = document.getElementById('creature-card');
    return !e || e.hidden;
  });
};
// shift: which unused creature it should be; this way pages next to each other do not all try the first one
const pick = async (p, used = new Set(), animals = true, shift = 0) => {
  const ts = await p.evaluate(() => __cardTest.targets());
  const byRule = (t) => `${t.kind}:${t.id}:${t.n}`;
  let S = ts.filter((t) => (animals ? t.kind == 'animal' : true));
  if (!S.length) S = ts;
  const big = S.filter((t) => !t.school);
  if (big.length) S = big;
  const free = S.filter((t) => !used.has(byRule(t)));
  const V = free.length ? free : S;
  return V[shift % V.length] || null;
};

// writes an event to the creature with the open card and waits until the card shows it
const writeToDiary = async (p) => {
  const front = await p.evaluate(() => __cardTest.state().diary.join());
  await p.evaluate(() => __cardTest.eventForTarget('nibbling'));
  await p
    .waitForFunction((x) => __cardTest.state().diary.join() != x, front, { polling: 50, timeout: 10000 })
    .catch(() => {});
};

// the i-th of twenty long presses: whether it opened the right card and where the creature is after three seconds of following
const onePress = async (p, i, used) => {
  const v = { i, hit: false, where: '' };
  // the first six from the default place, then in turns a bit lower and higher so that more creatures take turns
  let t = await pick(p, used, true, i);
  if (!t || i >= 6) {
    await p.evaluate((d) => dispatchEvent(new WheelEvent('wheel', { deltaY: d })), i % 2 ? 90 : -90);
    await p.waitForTimeout(260);
  }
  // the world stands still only from the pick until the card opens, following the creature then runs live
  await p.evaluate(() => __cardTest.stop(true));
  t = await pick(p, used, true, i);
  if (!t) {
    await p.evaluate(() => __cardTest.stop(false));
    v.failure = `${i}: no visible creature`;
    return v;
  }
  used.add(`${t.kind}:${t.id}:${t.n}`);
  await long(p, t);
  const s = await p.evaluate(() => __cardTest.state());
  await p.evaluate(() => __cardTest.stop(false));
  v.hit = s.visible && s.id === t.id;
  v.failure = `${i}: target ${t.kind} ${t.id} to ${t.x},${t.y} -> ${s.visible ? 'card ' + s.id : 'closed'}`;
  if (s.visible) {
    v.card = s;
    await p.waitForTimeout(3000);
    const f = await p.evaluate(() => __cardTest.follow());
    // somebody may have hunted the creature meanwhile or it swam away, then there is nothing to follow and it counts as a limit
    v.where = f && f.above ? 'above' : f && (f.atLimit || f.gone) ? 'limit' : 'elsewhere';
    v.following = `${i}: ${t.kind} ${t.id} gone=${f && f.gone} y=${f && f.y ? f.y.toFixed(0) : '?'} top=${f ? f.cardTop.toFixed(0) : '?'} cy=${f ? f.whereToCy.toFixed(1) : '?'}`;
    await close(p);
  }
  await p.waitForTimeout(120);
  return v;
};

// a case gets open(settings, address, preparation) = a new page in its own context; all are closed after it, even when it fails
const addCase = (kind, s, body) => ({
  kind,
  s,
  async run(over) {
    const windows = [];
    try {
      await body(over, async (o, address, prepare) => {
        const c = await b.newContext({
          locale: 'cs-CZ',
          viewport: { width: 430, height: 620 },
          reducedMotion: 'reduce',
          ...o,
        });
        windows.push(c);
        if (prepare) await c.addInitScript(prepare);
        return page(c, address);
      });
    } finally {
      for (const c of windows) await c.close();
    }
  },
});

const CASES = [
  // Long presses, following a creature above the card, names, sentences, bars and a hint of scrolling
  addCase('twenty long presses', 25, async (over, open) => {
    const { p, ch } = await open({}, `/?webgl#${DAY}&days=60&panel=1`);
    const names = await p.evaluate(() => __cardTest.namesInfo());
    over(
      'live fish have short names without repeats',
      names.count > 0 && !names.empty && !names.dup.length && !names.old.length,
      `${names.count} fish, repeats ${names.dup.slice(0, 3).join(',') || 0}, old names ${names.old.slice(0, 3).join(',') || 0}`,
    );
    const smallFish = await p.evaluate(() => __cardTest.smallNames());
    over(
      'small creatures and jellyfish have the name of the species on the card',
      Object.entries(smallFish).every(([k, v]) => v && v.key === k && v.name === v.species),
      Object.entries(smallFish)
        .map(([k, v]) => `${k}: ${v ? v.name : 'missing'}`)
        .join(', '),
    );
    // on the iPhone Duo the document is larger than the window; without this a pinch in Safari would shrink it and strips would stay around the reef
    const vp = await p.evaluate(() => document.querySelector('meta[name=viewport]').content);
    over('the page cannot be shrunk below its size', /minimum-scale=1(,|$)/.test(vp), vp);
    // 20 presses on five pages next to each other (without a graphics card only on two, more would not load), counted together. The order, the mixing of creatures and the camera moves are the same as on one
    const PAGES_COUNT = PREP === PREP_SW ? 2 : 5,
      PRESSES = 20;
    const pages = [
      { p, ch },
      ...(await Promise.all(Array.from({ length: PAGES_COUNT - 1 }, () => open({}, `/?webgl#${DAY}&days=60&panel=1`)))),
    ];
    const presses = await Promise.all(
      pages.map(async ({ p }, k) => {
        const used = new Set(),
          out = [];
        for (let i = k; i < PRESSES; i += PAGES_COUNT) out.push(await onePress(p, i, used));
        return out;
      }),
    );
    const V = presses.flat().sort((a, b) => a.i - b.i),
      howMany = (what) => V.filter((v) => v.where == what).length,
      hits = V.filter((v) => v.hit).length,
      above = howMany('above'),
      limitCount = howMany('limit'),
      elsewhere = howMany('elsewhere'),
      failure = V.filter((v) => !v.hit).map((v) => v.failure),
      following = V.filter((v) => v.where == 'elsewhere').map((v) => v.following),
      first = V.find((v) => v.card)?.card;
    over('there were exactly 20 presses', V.length == PRESSES, V.length);
    over(
      '20 long presses open the right card at least 18 times',
      hits >= 18,
      `${hits}/20${failure.length ? ', ' + failure.slice(0, 4).join(' | ') : ''}`,
    );
    over(
      '3 s after opening the creature is above the top edge of the card at least 18 times (outside the camera limit)',
      elsewhere === 0 && above >= Math.min(18, 20 - limitCount),
      `${above}/20 above the card, ${limitCount} at the camera limit, ${elsewhere} elsewhere${following.length ? ': ' + following.slice(0, 3).join(' | ') : ''}`,
    );
    if (first) {
      const r = first.rect;
      over(
        'on a phone the card is at most half of the height and entirely in the window',
        first.visible && r.height <= 310.5 && r.left >= -1 && r.right <= 431 && r.top >= -1 && r.bottom <= 621,
        r ? `${Math.round(r.width)}×${Math.round(r.height)} of 430×620` : 'invisible',
      );
      over(
        'after opening the focus is inside the card',
        first.inCard && first.active.includes('cc-close'),
        first.active,
      );
      over('in the bottom layout the card is outside the side panel', first.layout === 'bottom');
      over(
        'the state sentence is complete and the age talks about the reef',
        /\.$/.test(first.stateText) &&
          !/běžné chování|kvůli/.test(first.stateText) &&
          !/v této záloze/.test(first.age) &&
          (!first.age || /^Na útesu \d+ (den|dny|dní)$/.test(first.age)),
        `${first.stateText} | ${first.age}`,
      );
      over(
        'the need bars are not the default meter, they are 6 px high and have a number',
        !first.hasMeter &&
          first.bars.length > 0 &&
          first.bars.every((b) => b.h >= 5.5 && b.h <= 6.5 && b.fill.startsWith('scaleX')),
        `${first.bars.length} bars, height ${first.bars.map((b) => b.h).join('/')}`,
      );
      over(
        'the card hints at scrolling and has a graph, a diary and a link to the Atlas',
        first.hasChart &&
          first.hasDiary &&
          first.hasAtlas &&
          first.scroll &&
          first.scroll.more === 'true' &&
          first.scroll.sh > first.scroll.ch,
        first.scroll
          ? `content ${first.scroll.sh}px, window ${first.scroll.ch}px, fade ${first.scroll.more}`
          : 'without scrolling',
      );
    } else over('on a phone the card is at most half of the height and entirely in the window', false, 'no target');
    const errorsS = pages.flatMap((x) => x.ch);
    over('no page errors during long presses', !errorsS.length, errorsS.slice(0, 3).join(' | '));
  }),
  // A tap, a drag and Enter on the canvas are not confused with a long press
  addCase('tap, drag and keyboard', 6, async (over, open) => {
    const { p, ch } = await open({}, `/?webgl#${DAY}&days=60&panel=1`);
    let t = await pick(p, new Set(), true);
    await p.evaluate(() => __cardTest.clearFood());
    const front = await p.evaluate(() => __cardTest.state());
    // a tap on a creature feeds but does not open the card
    await p.mouse.move(t.x, t.y);
    await p.mouse.down();
    await p.waitForTimeout(45);
    await p.mouse.up();
    await p.waitForTimeout(160);
    const afterTaps = await p.evaluate(() => __cardTest.state());
    over(
      'a tap on a creature does not open the card and feeds',
      afterTaps.hidden && (afterTaps.grains > front.grains || afterTaps.feeding > front.feeding),
      `grains ${front.grains}→${afterTaps.grains}, feeding ${front.feeding}→${afterTaps.feeding}`,
    );

    // a drag from a creature moves the camera, does not open the card and does not feed
    t = await pick(p, new Set(), true);
    const frontD = await p.evaluate(() => __cardTest.state());
    const dx = t.x < 300 ? 90 : -90;
    await p.mouse.move(t.x, t.y);
    await p.mouse.down();
    for (let i = 1; i <= 6; i++) {
      await p.mouse.move(t.x + (dx * i) / 6, t.y + i * 2);
      await p.waitForTimeout(22);
    }
    await p.waitForTimeout(520);
    await p.mouse.up();
    await p.waitForTimeout(120);
    const afterDrag = await p.evaluate(() => __cardTest.state());
    over(
      'a drag does not open the card and moves the camera',
      afterDrag.hidden &&
        Math.abs(afterDrag.at[2] - frontD.at[2]) + Math.abs(afterDrag.at[1] - frontD.at[1]) > 0.01 &&
        afterDrag.feeding === frontD.feeding,
      `card ${afterDrag.hidden ? 'closed' : 'open'}, at ${frontD.at.map((x) => x.toFixed(2)).join(',')} → ${afterDrag.at.map((x) => x.toFixed(2)).join(',')}`,
    );

    // keyboard: Enter in the middle of the picture opens the card and Esc returns the focus to the canvas
    // another fish may swim in front of the one in the middle, hence up to three attempts
    let center, afterClick;
    for (let k = 0; k < 3; k++) {
      center = await p.evaluate(() => __cardTest.placeFishCenter());
      await p.waitForTimeout(30);
      await p.evaluate(() => __cardTest.focusCanvas());
      await p.keyboard.press('Enter');
      await p.waitForTimeout(100);
      afterClick = await p.evaluate(() => __cardTest.state());
      if (!afterClick.visible || afterClick.id === center.id || k == 2) break;
      await p.keyboard.press('Escape');
      await p.waitForTimeout(80);
    }
    over(
      'Enter on the canvas opens the card of the creature in the middle',
      afterClick.visible && afterClick.id === center.id && afterClick.inCard,
      `${afterClick.visible ? afterClick.id : 'closed'}, focus ${afterClick.active}`,
    );
    await p.keyboard.press('Escape');
    await p.waitForTimeout(80);
    const afterEsc = await p.evaluate(() => __cardTest.state());
    over(
      'Esc closes the card and returns the focus to the canvas',
      afterEsc.hidden && afterEsc.active === 'c',
      `fokus ${afterEsc.active}`,
    );
    over('no page errors during gestures', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // A long press on a creature and into open water, in the original and the free camera
  addCase('long press and empty water', 12, async (over, open) => {
    const { p, ch } = await open({}, `/?webgl#${DAY}&days=60&panel=1`);
    // a long press on a creature opens its card, on open water it does nothing; not even when the picture freezes while holding
    const presses = async (where) => {
      await p.evaluate(() => __cardTest.stop(true));
      for (const stuck of [false, true]) {
        const how = `${where}${stuck ? ', frozen picture' : ''}`;
        const target = await pick(p, new Set(), true);
        if (stuck) await p.evaluate(() => __cardTest.jank());
        await long(p, target);
        const afterLong = await p.evaluate(() => __cardTest.state());
        over(
          `a long press opens the right card (${how})`,
          afterLong.visible && afterLong.id === target.id,
          `${target.kind} ${target.id} → ${afterLong.visible ? afterLong.id : 'closed'}`,
        );
        if (afterLong.visible) {
          await p.locator('#creature-card .cc-close').click();
          const afterClose = await p.evaluate(() => __cardTest.state());
          over(`the Close card button closes it (${how})`, afterClose.hidden);
        }

        const w = await p.evaluate(() => __cardTest.freeWater());
        await p.evaluate(() => __cardTest.clearFood());
        const frontW = await p.evaluate(() => __cardTest.state());
        if (w) {
          if (stuck) await p.evaluate(() => __cardTest.jank());
          await long(p, w);
          const afterWait = await p.evaluate(() => __cardTest.state());
          over(
            `a long press on open water does nothing (${how})`,
            afterWait.hidden && afterWait.feeding === frontW.feeding && afterWait.grains === 0,
            `card ${afterWait.hidden ? 'closed' : 'open'}, feeding ${frontW.feeding}→${afterWait.feeding}, grains ${afterWait.grains}`,
          );
          if (!afterWait.hidden) await close(p);
        } else over(`a long press on open water does nothing (${how})`, false, 'no open water found');
      }
      await p.evaluate(() => __cardTest.stop(false));
    };
    await presses('original camera');

    // the free camera has its own gestures; a pinch on the touchpad turns it on (wheel with ctrl)
    await p.evaluate(() => dispatchEvent(new WheelEvent('wheel', { deltaY: -12, ctrlKey: true, cancelable: true })));
    await p.waitForTimeout(1200);
    over('the free camera is on', await p.locator('#free-camera button').isVisible());
    await presses('free camera');
    await p.locator('#free-camera button').click();
    await p.locator('#free-camera').waitFor({ state: 'hidden' });
    over('no page errors during gestures', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // A renamed fish in #game has the same name and diary after a reload
  addCase('renaming in #game', 7, async (over, open) => {
    const { p, ch } = await open({}, '/?webgl#game');
    let t = await pick(p, new Set(), true);
    if (!t) throw Error('#game has no visible fish');
    await long(p, t);
    const opened = await p.evaluate(() => __cardTest.state());
    const isNew = 'Berta';
    await p.locator('#creature-card .cc-name').fill(isNew);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    // Write a real event to the diary through the usual way of the history
    await writeToDiary(p);
    const front = await p.evaluate(() => __cardTest.state());
    const diaryBefore = JSON.stringify(front.diary);
    over(
      'renaming and diary before the reload',
      opened.visible &&
        front.visible &&
        front.name === isNew &&
        front.diary.length > 0 &&
        !front.diary[0].includes('none'),
      `${front.name}; ${front.diary.join(' | ')}`,
    );
    await close(p);
    await p.reload();
    await p.waitForFunction(() => window.__cardTest && window.__cardTest.targets().length > 0);
    t = await pick(p, new Set(), true);
    if (!t) throw Error('no visible fish after the reload');
    await long(p, t);
    const after = await p.evaluate(() => __cardTest.state());
    over(
      'after the reload it has the same name and diary',
      after.visible && after.name === isNew && JSON.stringify(after.diary) === diaryBefore,
      `name ${after.name}; diary ${after.diary.join(' | ')}`,
    );
    over('no page errors in #game', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // An old save without the new data loads
  addCase('old save', 4, async (over, open) => {
    const oldSave = () => {
      const d = new Date(),
        day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!sessionStorage.getItem('old-save-set')) {
        localStorage.setItem('utes', JSON.stringify({ days: 60, day, first: false }));
        localStorage.setItem('utes-panel', JSON.stringify({ sunRays: 0.8, fishes: 0.5 }));
        sessionStorage.setItem('old-save-set', '1');
      }
    };
    const { p, ch } = await open({}, '/?webgl#game', oldSave);
    const t = await pick(p, new Set(), true);
    if (t) await long(p, t);
    const s = await p.evaluate(() => ({
      state: __cardTest.state(),
      panel: JSON.parse(localStorage.getItem('utes-panel') || '{}'),
    }));
    over(
      'an old save without the new data loads and the card opens',
      !ch.length &&
        s.state.visible &&
        s.state.name.length > 0 &&
        !/undefined|null/.test(s.state.name) &&
        s.panel.sunRays === 0.8,
      ch.length ? ch.slice(0, 2).join(' | ') : `${s.state.name}, panel ${JSON.stringify(s.panel)}`,
    );
  }),
  // The English page has no Czech in the card
  addCase('English card', 5, async (over, open) => {
    const { p, ch } = await open({ locale: 'en-US' }, `/?webgl#${DAY}&days=60&panel=1`);
    const t = await pick(p, new Set(), true);
    await long(p, t);
    await writeToDiary(p);
    const texts = await p.evaluate(() => __cardTest.cardTexts());
    const inCzech = (T) => [...new Set(T)].filter((x) => /[áčďéěíňóřšťúůýž]/i.test(x)).map((x) => x.slice(0, 80));
    const keys = (T) => T.filter((x) => /^(card|species|atlas|value)\.[\w.]+$/.test(x));
    over(
      'the English card has neither Czech nor keys',
      !inCzech(texts).length && !keys(texts).length && texts.includes('Close card'),
      [...inCzech(texts), ...keys(texts)].slice(0, 3).join(' | ') || `in English: ${texts.slice(0, 6).join(' / ')}`,
    );
    if (texts.includes('Close card')) await close(p);
    // the coral card in English too
    const coralSpot = (await p.evaluate(() => __cardTest.targets())).find(
      (x) => x.kind == 'coral' || x.kind == 'anemone',
    );
    if (coralSpot) {
      await long(p, coralSpot);
      const t2 = await p.evaluate(() => __cardTest.cardTexts());
      over(
        'the English coral card has no Czech',
        !inCzech(t2).length && !keys(t2).length,
        [...inCzech(t2), ...keys(t2)].slice(0, 3).join(' | '),
      );
    }
    over('no page errors in English', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // The wide layout puts the card into #research-panel
  addCase('wide layout', 4, async (over, open) => {
    const { p, ch } = await open({ viewport: { width: 960, height: 600 } }, `/?webgl#${DAY}&days=60&panel=1`);
    const t = await pick(p, new Set(), true);
    await long(p, t);
    const v = await p.evaluate(() => {
      const e = document.getElementById('creature-card'),
        st = __cardTest.state();
      return {
        layout: st.layout,
        visible: !!(e && !e.hidden && e.getBoundingClientRect().width > 0),
        parent: e && e.parentElement ? e.parentElement.id : '',
        inPanel: !!(e && e.closest('#research-panel')),
        vh: innerHeight,
      };
    });
    over(
      'in the wide layout the card is in #research-panel',
      v.layout === 'side' && v.visible && v.parent === 'research-panel' && v.inPanel,
      JSON.stringify(v),
    );
    over('no page errors in the wide layout', !ch.length, ch.slice(0, 3).join(' | '));
  }),
];
// Optionally pictures of the card on a 430×620 phone (day, night and a coral)
if (SHOTS)
  CASES.push(
    addCase('pictures of the card', 10, async (over, open) => {
      fs.mkdirSync(SHOTS, { recursive: true });
      for (const [kind, address, species] of [
        ['card-day', `/?webgl#${DAY}&days=60&panel=1`, 'animal'],
        ['card-night', `/?webgl#${NIGHT}&days=60&panel=1`, 'animal'],
        ['card-coral', `/?webgl#${DAY}&days=60&panel=1`, 'coral'],
      ]) {
        const { p } = await open({}, address);
        const t =
          species == 'coral'
            ? (await p.evaluate(() => __cardTest.targets())).find((x) => x.kind == 'coral' || x.kind == 'anemone')
            : await pick(p, new Set(), true);
        if (t) {
          await long(p, t);
          await p.waitForTimeout(350);
          await p.screenshot({ path: path.join(SHOTS, kind + '.png') });
        }
        over('picture ' + kind, !!t);
      }
    }),
  );
chooseCases(CASES); // --names ends here, without a browser

const wholeScene = fs.readFileSync(HTML, 'utf8'),
  html = (SHOTS ? wholeScene.replace('BAKE = 4096', 'BAKE = 256') : lighten(wholeScene)).replace(
    'requestAnimationFrame(mainLoop)})</script>',
    () => HELPER + ';requestAnimationFrame(mainLoop)})</script>',
  );
if (!html.includes('window.__cardTest')) throw Error('the build has changed: the end of the loop is missing');
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u == '/state' || u == '/alive') {
    r.setHeader('content-type', 'application/json');
    r.end('{}');
    return;
  }
  if (u != '/' && u != '/index.html') {
    r.statusCode = 404;
    r.end();
    return;
  }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(html);
});
await new Promise((r) => srv.listen(0, r));
URL_ = `http://localhost:${srv.address().port}`;
b = await chromium.launch({ args: PREP });
let errorCount = 1;
try {
  errorCount = await runCases(CASES);
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
