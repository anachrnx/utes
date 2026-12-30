// Checks that music and effects really go to the output: node tests/sound.mjs (after npm run build)
// A part of a scenario name as a parameter runs only that one: node tests/sound.mjs music
// The iPhone is only imitated: a tap may start sound, a drag may not, and without the "playback" mode the silent mode mutes it.
import { PREP } from './compare-renderers.mjs';
import { chromium, withoutDrawing, lighten } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web';
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0],
    f = W + (u == '/' ? '/index.html' : u);
  if (!/^\/(assets\/)?[\w.-]*$/.test(u) || !fs.existsSync(f)) {
    r.statusCode = 404;
    return r.end();
  }
  let t = fs.readFileSync(f);
  if (u == '/')
    t = lighten(t.toString()).replace(
      'requestAnimationFrame(mainLoop)})</script>',
      'window.__sn=()=>FRAME_NO;window.__voice=()=>voiceTarget+","+musicTarget;requestAnimationFrame(mainLoop)})</script>',
    );
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html');
  r.end(t);
});
await new Promise((r) => srv.listen(0, r));

const PREPARE = ({ iphone, prefs }) => {
  localStorage.setItem('utes-panel', JSON.stringify({ scale: '.2', ...prefs }));
  // listening to everything that goes to the speaker
  const joinTo = AudioNode.prototype.connect;
  let an = null;
  AudioNode.prototype.connect = function (c, ...z) {
    if (c === this.context.destination) {
      an = this.context.createAnalyser();
      an.fftSize = 32768;
      joinTo.call(this, an);
    }
    return joinTo.call(this, c, ...z);
  };
  const mode = { type: 'auto' };
  if (iphone) {
    Object.defineProperty(navigator, 'audioSession', { value: mode });
    let taps = false,
      z = null;
    const allowed = new WeakSet(),
      release = AudioContext.prototype.resume;
    addEventListener('pointerdown', (e) => (z = [e.clientX, e.clientY]), true);
    addEventListener(
      'pointerup',
      (e) => {
        taps = z && Math.hypot(e.clientX - z[0], e.clientY - z[1]) < 10;
        setTimeout(() => (taps = false));
      },
      true,
    );
    AudioContext.prototype.resume = function () {
      if (taps) allowed.add(this);
      return allowed.has(this) ? release.call(this) : new Promise(() => {});
    };
    const OriginalCtx = AudioContext;
    window.AudioContext = class extends OriginalCtx {
      constructor(...a) {
        super(...a);
        this.suspend();
      }
    };
  }
  window.__sound = () => {
    if (!an) return { state: 'not created', db: -120, mode: mode.type };
    const x = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(x);
    const s = x.reduce((a, v) => a + v * v, 0) / x.length,
      hears = an.context.state == 'running' && (!iphone || mode.type == 'playback');
    return { state: an.context.state, db: hears ? Math.round(10 * Math.log10(s + 1e-12)) : -120, mode: mode.type };
  };
};
// opening the menu with the button and dragging a slider with a finger
const openMenu = async (p) => {
  const r = await p.locator('#pb').boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await p.waitForFunction(() => document.getElementById('pn').dataset.z == '0');
  await p.waitForTimeout(900);
};
const pull = async (p, id, a, b) => {
  const c = await p.context().newCDPSession(p),
    r = await p.locator('#' + id).boundingBox(),
    point = (k) => [{ x: r.x + r.width * k, y: r.y + r.height / 2 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(a) });
  for (let i = 1; i <= 5; i++)
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(a + ((b - a) * i) / 5) });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const hears = (p, ms = 20000) => p.waitForFunction(() => __sound().db > -45, null, { polling: 250, timeout: ms });
const silence = (p, ms) => p.waitForFunction(() => __sound().db < -60, null, { polling: 50, timeout: ms + 800 }); // the listening window is 0.7 s
const tapAt = async (p, what) => {
  const r = await p.locator(what).boundingBox();
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
};
const button = (p, l) => p.waitForSelector(`#film-sound[aria-label="${l}"]`, { state: 'visible' });
const straight = (is, ma, what) => {
  if (is !== ma) throw Error(`${what}: ${is} instead of ${ma}`);
};
const Z = [
  ['computer, the m key', {}, (p) => p.keyboard.press('m')],
  ...[
    ['effects', 'p_sound'],
    ['music', 'p_music'],
  ].map(([n, id]) => [
    `iPhone, dragging a slider: ${n}`,
    { iphone: true },
    async (p) => {
      await openMenu(p);
      await tapAt(p, '#z_settings'); // sound is in Settings
      await p.waitForTimeout(600);
      await pull(p, id, 0.05, 0.6);
      await hears(p);
      await pull(p, id, 0.6, 0);
      await p.waitForFunction(() => __sound().state == 'suspended' && __sound().mode == 'auto', null, { polling: 250 });
      await pull(p, id, 0.05, 0.6);
    },
  ]),
  ['iPhone, saved settings', { iphone: true, prefs: { sound: 45, music: 45 } }, (p) => p.touchscreen.tap(195, 300)],
  [
    'a film from the menu on an iPhone plays even without the sound on, can be muted and after it there is silence again',
    { iphone: true },
    async (p) => {
      const save = () => p.evaluate(() => localStorage.getItem('utes-panel'));
      await openMenu(p);
      const front = await save();
      await tapAt(p, '#p_mode label[data-mode=film]');
      await hears(p);
      await p.touchscreen.tap(195, 200); // shows the bar
      await button(p, 'Vypnout zvuk');
      await tapAt(p, '#film-sound');
      await silence(p, 1200);
      await button(p, 'Zapnout zvuk');
      await tapAt(p, '#film-sound');
      await hears(p);
      await tapAt(p, '#film-pause');
      await silence(p, 1200);
      await p.waitForFunction(() => __sound().state == 'suspended' && __sound().mode == 'auto', null, { polling: 100 });
      await tapAt(p, '#film-pause');
      await hears(p);
      await tapAt(p, '#film-exit');
      await p.waitForFunction(() => !DIRECTOR.state().running);
      await silence(p, 6000);
      await p.waitForFunction(() => __sound().state == 'suspended' && __sound().mode == 'auto', null, { polling: 250 });
      straight(await save(), front, 'saved settings');
      await tapAt(p, '#pb');
      await p.waitForFunction(() => document.getElementById('pn').dataset.z == '0');
      await p.locator('#p_mode label[data-mode=film]').click();
    },
  ],
  [
    'a film from the address on an iPhone: the sound offer at the start and the first tap starts it, does not turn it off',
    { iphone: true, address: '#film' },
    async (p) => {
      await p.waitForSelector('#film-tip', { state: 'visible' });
      straight(await p.evaluate(() => __sound().db), -120, 'before the tap');
      await tapAt(p, '#film-tip');
      await button(p, 'Vypnout zvuk'); // the bar shows and disappears again after a while
      await hears(p, 5000); // already the waves and wind in the opening, the music starts only after 16 s
      await p.waitForSelector('#film-tip', { state: 'hidden' });
    },
  ],
  [
    'a film from the address on an iPhone: the sound button on the bar starts it the first time',
    { iphone: true, address: '#film' },
    async (p) => {
      await p.waitForSelector('#film-tip', { state: 'visible' });
      await p.evaluate(() => (document.getElementById('film-ui').dataset.bar = '1')); // the bar without a tap that would start the sound
      await button(p, 'Zapnout zvuk');
      await tapAt(p, '#film-sound');
      await button(p, 'Vypnout zvuk');
      await hears(p);
    },
  ],
  [
    "a film on a computer: the m key mutes the film, the reef keeps the player's volumes",
    { prefs: { sound: 60, music: 0 }, address: '#film' },
    async (p) => {
      await p.waitForFunction(() => DIRECTOR.state().running);
      const front = await p.evaluate(() => localStorage.getItem('utes-panel'));
      await p.keyboard.press('ArrowUp'); // the first key only unlocks the sound
      await hears(p);
      straight(await p.evaluate(() => __voice()), '0.6,0', 'volumes in the film');
      await p.keyboard.press('m');
      await silence(p, 1200);
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => !DIRECTOR.state().running);
      straight(await p.evaluate(() => __voice()), '0.6,0', 'volumes after the film');
      straight(await p.evaluate(() => localStorage.getItem('utes-panel')), front, 'saved settings');
    },
  ],
];
const queueList = Z.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
if (!queueList.length)
  throw Error(`"${process.argv[2]}” does not match any script, there are: ${Z.map(([n]) => n).join(' | ')}`);
let bad = 0;
const b = await chromium.launch({
  args: PREP,
});
for (const [kind, o, f] of queueList) {
  const c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'cs-CZ' }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => ch.push(e.message));
  try {
    await withoutDrawing(p);
    await p.addInitScript(PREPARE, o);
    await p.goto(`http://localhost:${srv.address().port}/?webgl${o.address || ''}`);
    await p.waitForFunction(() => window.__sn && __sn() > 1, null, { polling: 200 });
    await f(p);
    await hears(p);
    if (ch.length) throw Error(ch.join(' | '));
    console.log('OK   ', kind, (await p.evaluate(() => __sound())).db + ' dB');
  } catch (e) {
    bad++;
    console.log(
      'ERROR',
      kind,
      e.message.split('\n')[0],
      ch.join(' | '),
      JSON.stringify(await p.evaluate(() => __sound()).catch(() => 0)),
    );
  }
  await c.close();
}
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
