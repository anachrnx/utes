// Frame of the film in the browser: starting from the mode switch and from #film, pause when leaving the app, a display that does not go dark,
// and the return to the mode and saved progress the player left. node tests/film-frame.mjs (after npm run build)
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import { PREP } from './compare-renderers.mjs';

const HTML = fs.readFileSync(new URL('../utes-web.html', import.meta.url), 'utf8'),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? HTML : '');
  });
await new Promise((r) => srv.listen(0, r));
const SCREENSHOTS = process.env.SCREENSHOTS; // a folder for pictures to be checked by eye
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + (typeof what == 'string' ? what : JSON.stringify(what)) : ''}`);
  if (!ok) errorCount++;
};
// The display lock counts how many are held. __refuse imitates a browser that waits for a tap
const MOCKS = () => {
  window.__held = 0;
  Object.defineProperty(navigator, 'wakeLock', {
    value: {
      async request() {
        if (window.__reject) throw new DOMException('', 'NotAllowedError');
        __held++;
        const z = { released: false, async release() { if (!z.released) { z.released = true; __held--; } } };
        window.__lock = z;
        return z;
      },
    },
  });
  let hiddenBy = false;
  Object.defineProperty(document, 'hidden', { get: () => hiddenBy });
  window.__hide = async (s) => {
    hiddenBy = s;
    if (s && window.__lock) await __lock.release(); // the browser itself takes the lock from a hidden page
    document.dispatchEvent(new Event('visibilitychange'));
  };
};
const b = await chromium.launch({ args: PREP });
const open = async (hash, vp, prepareFish) => {
  const c = await b.newContext({ viewport: vp, locale: 'cs-CZ', hasTouch: true });
  await c.addInitScript(MOCKS);
  if (prepareFish) await c.addInitScript(prepareFish);
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#${hash}`);
  await p.waitForFunction(() => window.DIRECTOR && !document.getElementById('load'), null, { polling: 200, timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1500);
  p.state = () =>
    p.evaluate(() => {
      const s = DIRECTOR.state();
      return { running: s.running, pause: s.pause, t: s.totalT, id: s.scriptId, holds: __held };
    });
  p.bar = () => p.isVisible('#film-pause');
  p.photo = (kind) => SCREENSHOTS && p.screenshot({ path: `${SCREENSHOTS}/${kind}.png` });
  return p;
};
const visible = (p) =>
  p.evaluate(() =>
    ['pn', 'research', 'research-panel', 'side-hide', 'free-camera', 'creature-card', 'research-timeline'].filter((i) =>
      document.getElementById(i)?.checkVisibility(),
    ),
  );
const save = (p) => p.evaluate(() => JSON.stringify([localStorage.getItem('utes'), localStorage.getItem('utes-panel')]));

try {
  for (const [kind, vp] of [
    ['narrow', { width: 466, height: 678 }],
    ['wideLayout', { width: 951, height: 537 }],
  ]) {
    const p = await open('state=0&days=60&panel=1', vp, () => {
      if (!localStorage.getItem('utes-panel')) localStorage.setItem('utes-panel', JSON.stringify({ mode: 'research' }));
    });
    const seenBefore = await visible(p),
      saveBefore = await save(p);
    await p.click('#pb');
    await p.waitForTimeout(700);
    await p.photo(kind + '-menu');
    over(`${kind}: the switch offers the Film`, await p.isVisible('#p_mode label[data-mode=film]'));
    await p.click('#p_mode label[data-mode=film]');
    await p.waitForTimeout(1500);
    let s = await p.state();
    over(`${kind}: Film in the switch starts the whole film`, s.running && s.t > 0 && s.id == 'one-day', s);
    const seenDuring = await visible(p);
    over(`${kind}: neither the menu nor Research is visible during the film`, seenDuring.length == 0, seenDuring);
    over(`${kind}: the display is held during the film`, s.holds == 1);
    over(`${kind}: the film starts without the bar`, !(await p.bar()));
    await p.photo(kind + '-film');

    await p.evaluate(() => __hide(true));
    s = await p.state();
    over(`${kind}: leaving the app pauses the film`, s.pause && s.holds == 0, s);
    await p.evaluate(() => __hide(false));
    await p.waitForTimeout(500);
    const s2 = await p.state();
    over(`${kind}: after returning the film waits for the player and the display may go dark`, s2.pause && s2.t == s.t && s2.holds == 0, s2);
    await p.waitForTimeout(4600);
    over(`${kind}: the bar stays during a pause`, await p.bar());
    await p.photo(kind + '-pause');
    await p.click('#film-pause');
    await p.waitForTimeout(500);
    s = await p.state();
    over(`${kind}: Continue starts the film again and holds the display`, !s.pause && s.t > s2.t && s.holds == 1, s);

    await p.click('#film-exit');
    await p.waitForTimeout(100);
    over(`${kind}: leaving is first covered by the glitter, the film still runs`, (await p.state()).running && (await p.isVisible('#film-back')));
    await p.waitForTimeout(600);
    s = await p.state();
    const needState = await p.evaluate(() => [
      document.documentElement.dataset.mode,
      document.querySelector('#p_mode input:checked').value,
      document.getElementById('pn').dataset.z,
      document.activeElement.id,
    ]);
    over(`${kind}: after the film Research is back, the menu is closed and the display is free`, !s.running && s.holds == 0 && needState.join() == 'research,research,1,pb', needState);
    const seenAfter = await visible(p);
    over(`${kind}: after the film the same is visible as before it`, seenAfter.join() == seenBefore.join(), [seenBefore, seenAfter]);
    over(`${kind}: the saved progress and settings have not changed`, (await save(p)) == saveBefore);
    await p.waitForTimeout(1500);
    over(`${kind}: the glitter disappears after leaving`, (await p.locator('#film-back').count()) == 0);
    over(`${kind}: without errors`, !p.errors.length, p.errors);
    await p.context().close();
  }
  // A film started while browsing the history: the player returns to the live reef, not to the day being browsed
  {
    const p = await open('state=0&days=60&panel=1&mode=research', { width: 951, height: 537 });
    const back = () => p.evaluate(() => document.getElementById('timeline_now').dataset.back);
    await p.evaluate(() => {
      const o = document.getElementById('timeline_pos');
      o.value = 20;
      o.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(500);
    const front = await back();
    await p.evaluate(() => document.querySelector('#p_mode input[value=film]').click());
    await p.waitForTimeout(700);
    const running = (await p.state()).running;
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    const needState = [front, running, await back(), await p.evaluate(() => document.getElementById('timeline_pos').value)];
    over('a film from the browsed history returns the live reef', needState.join() == '1,true,0,60' && !p.errors.length, [needState, p.errors]);
    await p.context().close();
  }
  // Keyboard: the arrow picks Film, a held arrow does not skip it, Esc ends it
  {
    const p = await open('state=0&days=60&panel=1', { width: 951, height: 537 });
    await p.click('#pb');
    await p.waitForTimeout(700);
    await p.focus('#p_mode input[value=research]');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.up('ArrowRight');
    const sc = await p.evaluate(() => [DIRECTOR.state().running, DIRECTOR.state().sceneIndex]);
    over('the arrow in the switch starts the film from the beginning', sc.join() == 'true,0', sc);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    over('Esc ends the film', !(await p.state()).running);
    await p.context().close();
  }
  // Bar: a tap shows and hides it, it disappears by itself after four seconds, the keyboard brings it back
  {
    const p = await open('panel=1&film=one-day', { width: 466, height: 678 });
    const tapOnce = async () => {
      await p.touchscreen.tap(233, 200);
      await p.waitForTimeout(500);
      return p.bar();
    };
    const taps = [await p.bar(), await tapOnce(), await tapOnce()];
    over('the bar is hidden, a tap shows it and another one hides it', taps.join() == 'false,true,false' && !(await p.state()).pause, taps);
    // a tap where a hidden button is must not end the film
    const where = await p.evaluate(() => {
      const o = document.getElementById('film-exit').getBoundingClientRect();
      return [o.x + o.width / 2, o.y + o.height / 2];
    });
    await p.touchscreen.tap(...where);
    await p.waitForTimeout(500);
    over('a tap on a hidden button only shows the bar', (await p.state()).running && (await p.bar()));
    await p.waitForTimeout(2500);
    const holds = await p.bar();
    await p.waitForTimeout(2200);
    over('the bar disappears by itself after four seconds', holds && !(await p.bar()), holds);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(300);
    const tab = [await p.bar(), await p.evaluate(() => document.activeElement.id)];
    over('Tab brings the bar back and picks pause', tab.join() == 'true,film-pause', tab);
    await p.keyboard.press('Space');
    await p.waitForTimeout(4600);
    over('space pauses the film and the bar stays', (await p.state()).pause && (await p.bar()));
    await p.keyboard.press('Space');
    await p.waitForTimeout(300);
    over('space starts the film again', !(await p.state()).pause);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    over('Esc ends the film together with the bar', !(await p.state()).running && !(await p.bar()));
    over('bar: no errors', !p.errors.length, p.errors);
    await p.context().close();
  }
  // Address #film: the browser does not hold the display at first because nobody has tapped yet
  {
    const p = await open('panel=1&film=one-day', { width: 466, height: 678 }, () => (window.__reject = true));
    let s = await p.state();
    over('#film starts the film by itself', s.running && s.id == 'one-day' && s.holds == 0, s);
    await p.evaluate(() => (window.__reject = false));
    await p.mouse.click(233, 200);
    await p.waitForTimeout(200);
    s = await p.state();
    over('the first tap holds the display', s.running && s.holds == 1, s);
    over('#film: without errors', !p.errors.length, p.errors);
    await p.context().close();
  }
  // Leaving is still finishing, the film ended by itself meanwhile and the player started another one: that one must not end with it
  {
    const p = await open('state=0&days=60&panel=1&film=one-day', { width: 951, height: 537 });
    await p.evaluate(() => {
      document.getElementById('film-exit').click();
      DIRECTOR.stop();
      DIRECTOR.launch('pilot');
    });
    await p.waitForTimeout(2000);
    const s = await p.state();
    over('leaving one film does not end the next', s.running && s.id == 'pilot' && (await p.locator('#film-back').count()) == 0, s);
    await p.context().close();
  }
  // iPhone Duo: the reef is visible under the Safari controls too, so the dimmer has to cover the whole canvas, not only the page window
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
    await p.waitForFunction(() => window.DIRECTOR && DIRECTOR.state().running, null, { polling: 200, timeout: 90000 });
    const duo = await p.evaluate(async () => {
      const r = (q) => {
        const o = document.querySelector(q).getBoundingClientRect();
        return [o.left, o.top, o.width, o.height].map(Math.round).join();
      };
      const curtain = r('#film-curtain');
      document.getElementById('film-exit').click();
      return { duo: document.documentElement.classList.contains('duo'), canvas: r('canvas'), curtain, back: r('#film-back') };
    });
    over('Duo: the dimmer and the glitter cover the whole canvas', duo.duo && duo.canvas == duo.curtain && duo.canvas == duo.back, duo);
    await c.close();
  }
  // Ending: the reef is exchanged under white, the film ends in the game by itself without glitter and without a jump of the picture
  {
    const p = await open('state=0&days=60&panel=1&film=one-day', { width: 951, height: 537 });
    const white = await p.evaluate(async () => {
      while (DIRECTOR.state().sceneId != 'return') DIRECTOR.skipScene();
      let cover = -1;
      while (DIRECTOR.state().sceneId == 'return') {
        const c = document.querySelector('#film-curtain');
        cover = +getComputedStyle(c).opacity;
        await new Promise(requestAnimationFrame);
      }
      return cover;
    });
    over('the reef is exchanged under white', white > 0.9, white);
    await p.waitForFunction(() => !DIRECTOR.state().running, null, { polling: 50, timeout: 40000 });
    await p.waitForTimeout(800);
    const s = await p.state();
    over('the film ends in the game by itself', !s.running && s.holds == 0 && !(await p.bar()) && (await p.locator('#film-back').count()) == 0, s);
    over('ending: no errors', !p.errors.length, p.errors);
    await p.photo('after-film');
    await p.context().close();
  }
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
