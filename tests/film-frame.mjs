// Frame of the film in the browser: starting from the mode switch and from #film, pause when leaving the app, a display that does not go dark,
// and the return to the mode and saved progress the player left. node tests/film-frame.mjs (after npm run build)
// The single cases (--case=, --part=, --names) are described in tests/cases.mjs
import { chromium, withoutDrawing, lighten, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import { PREP } from './compare-renderers.mjs';
import { runCases, chooseCases } from './cases.mjs';

const SCREENSHOTS = process.env.SCREENSHOTS; // folder for pictures to check by eye, in full resolution
// WebGPU computed by the processor takes minutes to start, so without a graphics card the film is tried on WebGL2
const ENGINE = PREP === PREP_SW ? '?webgl' : '',
  SCALE = SCREENSHOTS ? '' : '&scale=.2';
let b, URL_;
// The display lock counts how many are held. __reject imitates a browser that waits for a tap
const MOCKS = () => {
  window.__held = 0;
  Object.defineProperty(navigator, 'wakeLock', {
    value: {
      async request() {
        if (window.__reject) throw new DOMException('', 'NotAllowedError');
        __held++;
        const z = {
          released: false,
          async release() {
            if (!z.released) {
              z.released = true;
              __held--;
            }
          },
        };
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
// the first picture of the reef is drawn and the loading screen is fading out
const loaded = (p) =>
  p.waitForFunction(() => window.DIRECTOR && !document.querySelector('#loading:not(.gone)'), null, {
    polling: 50,
    timeout: 110000,
  });
// a condition waited for at most ms; when it does not come, the check that follows it reports it
const az = (p, f, arg = null, ms = 5000) =>
  p.waitForFunction(f, arg, { polling: 20, timeout: ms }).then(
    () => true,
    () => false,
  );
const running = (p, expected) => az(p, (a) => DIRECTOR.state().running == a, expected);
const playing = (p, from = 0) => az(p, (t) => DIRECTOR.state().totalT > t, from);
const menu = async (p) => {
  await p.click('#pb');
  await az(
    p,
    () => document.getElementById('pn').dataset.z == '0' && !document.getElementById('pt').getAnimations().length,
  );
};
// the film has ended and the player's reef is drawn again: at that moment the shimmer starts to fade out
const goBack = async (p) => {
  await running(p, false);
  await az(p, () => document.querySelector('#film-back.gone'));
};
const open = async (openWindow, hash, vp, prepareFish) => {
  const c = await openWindow({ viewport: vp, locale: 'cs-CZ', hasTouch: true });
  await c.addInitScript(MOCKS);
  if (prepareFish) await c.addInitScript(prepareFish);
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.goto(`${URL_}/${ENGINE}#${hash}${SCALE}`);
  await loaded(p);
  if (/film=/.test(hash)) await playing(p);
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
const save = (p) =>
  p.evaluate(() => JSON.stringify([localStorage.getItem('utes'), localStorage.getItem('utes-panel')]));

// a case gets openWindow(settings) = a new clean browser context; all are closed after it, even when it fails
const addCase = (kind, s, body) => ({
  kind,
  s,
  async run(over) {
    const windows = [];
    try {
      await body(over, async (o) => {
        const c = await b.newContext(o);
        windows.push(c);
        if (PREP === PREP_SW && !SCREENSHOTS) await withoutDrawing(c); // on a processor the reef is drawn for minutes
        return c;
      });
    } finally {
      for (const c of windows) await c.close();
    }
  },
});

// The film from the mode switch, from the menu to the return to Research
const fromSwitch = (kind, vp) =>
  addCase(`${kind}: the film from the switch and back`, 15, async (over, openWindow) => {
    const p = await open(openWindow, 'state=0&days=60&panel=1', vp, () => {
      if (!localStorage.getItem('utes-panel')) localStorage.setItem('utes-panel', JSON.stringify({ mode: 'research' }));
    });
    const seenBefore = await visible(p),
      saveBefore = await save(p);
    await menu(p);
    await p.photo(kind + '-menu');
    over(`${kind}: the switch offers the Film`, await p.isVisible('#p_mode label[data-mode=film]'));
    await p.click('#p_mode label[data-mode=film]');
    await Promise.all([playing(p), p.waitForTimeout(1500)]); // neither the bar nor the menu may show even a while after the start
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
    over(
      `${kind}: after returning the film waits for the player and the display may go dark`,
      s2.pause && s2.t == s.t && s2.holds == 0,
      s2,
    );
    await p.waitForTimeout(4600);
    over(`${kind}: the bar stays during a pause`, await p.bar());
    await p.photo(kind + '-pause');
    await p.click('#film-pause');
    await az(p, (t) => DIRECTOR.state().totalT > t && __held == 1, s2.t);
    s = await p.state();
    over(`${kind}: Continue starts the film again and holds the display`, !s.pause && s.t > s2.t && s.holds == 1, s);

    // a tenth of a second after the tap, measured in the page: the film ends already after 0.28 s
    const [shouldLeave] = await Promise.all([
      p.evaluate(
        () =>
          new Promise((r) => {
            const state = () =>
              r([
                DIRECTOR.state().running,
                !!document.getElementById('film-back')?.checkVisibility({ visibilityProperty: true }),
              ]);
            document
              .getElementById('film-exit')
              .addEventListener('click', () => setTimeout(state, 100), { once: true });
          }),
      ),
      p.click('#film-exit'),
    ]);
    over(
      `${kind}: leaving is first covered by the glitter, the film still runs`,
      shouldLeave.join() == 'true,true',
      shouldLeave,
    );
    await goBack(p);
    s = await p.state();
    const after = await p.evaluate(() => [
      document.documentElement.dataset.mode,
      document.querySelector('#p_mode input:checked').value,
      document.getElementById('pn').dataset.z,
      document.activeElement.id,
    ]);
    over(
      `${kind}: after the film Research is back, the menu is closed and the display is free`,
      !s.running && s.holds == 0 && after.join() == 'research,research,1,pb',
      after,
    );
    const seenAfter = await visible(p);
    over(`${kind}: after the film the same is visible as before it`, seenAfter.join() == seenBefore.join(), [
      seenBefore,
      seenAfter,
    ]);
    over(`${kind}: the saved progress and settings have not changed`, (await save(p)) == saveBefore);
    await az(p, () => !document.getElementById('film-back'), null, 1500);
    over(`${kind}: the glitter disappears after leaving`, (await p.locator('#film-back').count()) == 0);
    over(`${kind}: without errors`, !p.errors.length, p.errors);
  });

const CASES = [
  fromSwitch('narrow', { width: 466, height: 678 }),
  fromSwitch('wideLayout', { width: 951, height: 537 }),
  // A film started while browsing the history: the player returns to the live reef, not to the day being browsed
  addCase('film from history', 5, async (over, openWindow) => {
    const p = await open(openWindow, 'state=0&days=60&panel=1&mode=research', { width: 951, height: 537 });
    const back = () => p.evaluate(() => document.getElementById('timeline_now').dataset.back);
    await p.evaluate(() => {
      const o = document.getElementById('timeline_pos');
      o.value = 20;
      o.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await az(p, () => document.getElementById('timeline_now').dataset.back == '1');
    const front = await back();
    await p.evaluate(() => document.querySelector('#p_mode input[value=film]').click());
    await playing(p);
    const bezel = (await p.state()).running;
    await p.keyboard.press('Escape');
    await goBack(p);
    const after = [
      front,
      bezel,
      await back(),
      await p.evaluate(() => document.getElementById('timeline_pos').value),
    ];
    over(
      'a film from the browsed history returns the live reef',
      after.join() == '1,true,0,60' && !p.errors.length,
      [after, p.errors],
    );
  }),
  // Keyboard: the arrow picks Film, a held arrow does not skip it, Esc ends it
  addCase('keyboard in the switch', 4, async (over, openWindow) => {
    const p = await open(openWindow, 'state=0&days=60&panel=1', { width: 951, height: 537 });
    await menu(p);
    await p.focus('#p_mode input[value=research]');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.down('ArrowRight');
    await p.keyboard.up('ArrowRight');
    const sc = await p.evaluate(() => [DIRECTOR.state().running, DIRECTOR.state().sceneIndex]);
    over('the arrow in the switch starts the film from the beginning', sc.join() == 'true,0', sc);
    await p.keyboard.press('Escape');
    await running(p, false);
    over('Esc ends the film', !(await p.state()).running);
  }),
  // Bar: a tap shows and hides it, it disappears by itself after four seconds, the keyboard brings it back
  addCase('bar', 16, async (over, openWindow) => {
    const p = await open(openWindow, 'panel=1&film=one-day', { width: 466, height: 678 });
    // Taps and returns whether the bar is visible and the film running so many ms after the tap. The page measures the time, so the load of the computer does not matter
    const tapOnce = async (x, y, times) => {
      const [states] = await Promise.all([
        p.evaluate(
          (times) =>
            new Promise((finished) => {
              const states = [],
                write = () => {
                  const l = document.getElementById('film-pause');
                  states.push([!!l && l.checkVisibility({ visibilityProperty: true }), DIRECTOR.state().running]);
                  if (states.length == times.length) finished(states);
                };
              addEventListener('click', () => times.forEach((ms) => setTimeout(write, ms)), {
                capture: true,
                once: true,
              });
            }),
          times,
        ),
        p.touchscreen.tap(x, y),
      ]);
      return states;
    };
    const taps = [await p.bar(), (await tapOnce(233, 200, [500]))[0][0], (await tapOnce(233, 200, [500]))[0][0]];
    over(
      'the bar is hidden, a tap shows it and another one hides it',
      taps.join() == 'false,true,false' && !(await p.state()).pause,
      taps,
    );
    // a tap where a hidden button is must not end the film
    const where = await p.evaluate(() => {
      const o = document.getElementById('film-exit').getBoundingClientRect();
      return [o.x + o.width / 2, o.y + o.height / 2];
    });
    const [immediately, after3, after5] = await tapOnce(...where, [500, 3000, 5200]);
    over('a tap on a hidden button only shows the bar', immediately.join() == 'true,true', immediately);
    over('the bar disappears by itself after four seconds', after3[0] && !after5[0] && after5[1], [after3, after5]);
    await p.keyboard.press('Tab');
    await az(p, () => document.activeElement.id == 'film-pause');
    const tab = [await p.bar(), await p.evaluate(() => document.activeElement.id)];
    over('Tab brings the bar back and picks pause', tab.join() == 'true,film-pause', tab);
    await p.keyboard.press('Space');
    await p.waitForTimeout(4600);
    over('space pauses the film and the bar stays', (await p.state()).pause && (await p.bar()));
    await p.keyboard.press('Space');
    await az(p, () => !DIRECTOR.state().pause);
    over('space starts the film again', !(await p.state()).pause);
    await p.keyboard.press('Escape');
    await running(p, false);
    over('Esc ends the film together with the bar', !(await p.state()).running && !(await p.bar()));
    over('bar: no errors', !p.errors.length, p.errors);
  }),
  // Address #film: the browser does not hold the display at first because nobody has tapped yet
  addCase('address #film', 4, async (over, openWindow) => {
    const p = await open(
      openWindow,
      'panel=1&film=one-day',
      { width: 466, height: 678 },
      () => (window.__reject = true),
    );
    let s = await p.state();
    over('#film starts the film by itself', s.running && s.id == 'one-day' && s.holds == 0, s);
    await p.evaluate(() => (window.__reject = false));
    await p.mouse.click(233, 200);
    await az(p, () => __held == 1);
    s = await p.state();
    over('the first tap holds the display', s.running && s.holds == 1, s);
    over('#film: without errors', !p.errors.length, p.errors);
  }),
  // Leaving is still finishing, the film ended by itself meanwhile and the player started another one: that one must not end with it
  addCase('leaving and the next film right away', 5, async (over, openWindow) => {
    const p = await open(openWindow, 'state=0&days=60&panel=1&film=one-day', { width: 951, height: 537 });
    await p.evaluate(() => {
      document.getElementById('film-exit').click();
      DIRECTOR.stop();
      DIRECTOR.launch('pilot');
    });
    await p.waitForTimeout(2000);
    const s = await p.state();
    over(
      'leaving one film does not end the next',
      s.running && s.id == 'pilot' && (await p.locator('#film-back').count()) == 0,
      s,
    );
  }),
  // iPhone Duo: the reef is visible under the Safari controls too, so the dimmer has to cover the whole canvas, not only the page window
  addCase('curtain on the Duo', 3, async (over, openWindow) => {
    const c = await openWindow({
      viewport: { width: 382, height: 580 },
      screen: { width: 466, height: 678 },
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Version/27.1 Mobile/15E148 Safari/604.1',
      hasTouch: true,
      locale: 'cs-CZ',
    });
    const p = await c.newPage();
    await p.goto(`${URL_}/${ENGINE}#panel=1&film=pilot${SCALE}`);
    await p.waitForFunction(() => window.DIRECTOR && DIRECTOR.state().running, null, { polling: 50, timeout: 110000 });
    const duo = await p.evaluate(async () => {
      const r = (q) => {
        const o = document.querySelector(q).getBoundingClientRect();
        return [o.left, o.top, o.width, o.height].map(Math.round).join();
      };
      const curtain = r('#film-curtain');
      document.getElementById('film-exit').click();
      return {
        duo: document.documentElement.classList.contains('duo'),
        canvas: r('canvas'),
        curtain,
        back: r('#film-back'),
      };
    });
    over(
      'Duo: the dimmer and the glitter cover the whole canvas',
      duo.duo && duo.canvas == duo.curtain && duo.canvas == duo.back,
      duo,
    );
  }),
  // Ending: the reef is exchanged under white, the film ends in the game by itself without glitter and without a jump of the picture
  addCase('end of the film', 15, async (over, openWindow) => {
    const p = await open(openWindow, 'state=0&days=60&panel=1&film=one-day', { width: 951, height: 537 });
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
    over(
      'the film ends in the game by itself',
      !s.running && s.holds == 0 && !(await p.bar()) && (await p.locator('#film-back').count()) == 0,
      s,
    );
    over('ending: no errors', !p.errors.length, p.errors);
    await p.photo('after-film');
  }),
];
chooseCases(CASES); // --names ends here, without a browser

const WHOLE = fs.readFileSync(new URL('../utes-web.html', import.meta.url), 'utf8'),
  HTML = SCREENSHOTS ? WHOLE : lighten(WHOLE),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? HTML : '');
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
