// Checks the narrator of the film: node tests/narrator.mjs (after npm run build)
// The film is only imitated (DIRECTOR.voice) and instead of recordings a 9 kHz tone is sent, where the music does not reach,
// so it does not matter whether the test browser can play AAC. A part of a scenario name as a parameter runs only that one.
import { PREP } from './compare-renderers.mjs';
import { chromium, withoutDrawing, lighten, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const W = path.dirname(fileURLToPath(import.meta.url)) + '/../web';
const LENGTH = 3; // s, length of the test recording
const SENTENCE = 'Ve skále čeká muréna.',
  OTHER_LINE = 'Ryby opouštějí noční úkryty.';

function toneWav() {
  const sr = 24000,
    n = sr * LENGTH,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin((i / sr) * 2 * Math.PI * 9000) * 6000, 44 + i * 2);
  return b;
}
const TONE = toneWav();
// every scenario has its own server so that they can run side by side
async function server() {
  const S = { given: [], broken: false };
  S.srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0],
      f = W + (u == '/' ? '/index.html' : u);
    if (u.startsWith('/assets/narration/')) S.given.push(u);
    if (!/^\/(assets\/(narration\/)?)?[\w.-]*$/.test(u) || !fs.existsSync(f) || (S.broken && u.endsWith('.m4a'))) {
      r.statusCode = 404;
      return r.end();
    }
    let t = u.endsWith('.m4a') ? TONE : fs.readFileSync(f);
    if (u == '/')
      t = lighten(t.toString()).replace(
        'requestAnimationFrame(mainLoop)})</script>',
        'window.__sn=()=>FRAME_NO;window.__vy=NARRATOR;window.__hu=()=>HU?HU.hu.gain.value:0;window.__zv=v=>{soundVolume(v);musicVolume(v)};' +
          'window.__film=null;window.__play=DIRECTOR.voice;DIRECTOR.voice=()=>window.__film;requestAnimationFrame(mainLoop)})</script>',
      );
    r.setHeader('content-type', u.endsWith('.json') ? 'application/json' : 'text/html');
    r.end(t);
  });
  await new Promise((r) => S.srv.listen(0, r));
  return S;
}

const PREPARE = (prefs) => {
  localStorage.setItem('utes-panel', JSON.stringify({ scale: '.2', ...prefs }));
  localStorage.setItem('utes-language', 'cs');
  const joinTo = AudioNode.prototype.connect;
  let an = null;
  AudioNode.prototype.connect = function (c, ...z) {
    if (c === this.context.destination) {
      an = this.context.createAnalyser();
      an.fftSize = 4096;
      an.smoothingTimeConstant = 0;
      joinTo.call(this, an);
    }
    return joinTo.call(this, c, ...z);
  };
  // by how many dB the tone stands out above its surroundings in the spectrum
  window.__ton = () => {
    if (!an || an.context.state != 'running') return -99;
    const x = new Float32Array(an.frequencyBinCount),
      k = Math.round((9000 / an.context.sampleRate) * an.fftSize);
    an.getFloatFrequencyData(x);
    const tip = Math.max(...x.slice(k - 2, k + 3));
    if (!(tip > -60)) return -99; // below that there is only computing noise
    const surroundings = [...x.slice(k - 60, k - 20), ...x.slice(k + 20, k + 60)].sort((a, b) => a - b)[40];
    return tip - surroundings;
  };
};
const sounds = (p) => p.waitForFunction(() => __ton() > 25, null, { polling: 50, timeout: 8000 }),
  goesQuiet = (p, ms = 1500) => p.waitForFunction(() => __ton() < 15, null, { polling: 50, timeout: ms }),
  film = (p, f) => p.evaluate((f) => void (window.__film = f), f),
  silentFor = async (p, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) {
      const t = await p.evaluate(() => __ton());
      if (t > 25) throw Error(`the voice speaks and should not (${t.toFixed()} dB)`);
    }
  },
  must = (ok, what) => {
    if (!ok) throw Error(what);
  };

const Z = [
  [
    'without sound nothing is downloaded',
    {},
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await p.waitForTimeout(1500);
      must(!S.given.length, 'downloaded: ' + S.given);
    },
  ],
  [
    'outside the film nothing is downloaded',
    { sound: 45, music: 45 },
    async (p, S) => {
      await p.waitForTimeout(1500);
      must(!S.given.length, 'downloaded: ' + S.given);
    },
  ],
  [
    'the voice reads the subtitle, the music steps back and returns',
    { music: 45 },
    async (p, S) => {
      await p.waitForFunction(() => __hu() > 0.85, null, { polling: 100 });
      await film(p, { subtitle: SENTENCE.replace(' waits', '\nwaits'), pause: false }); // subtitles wrap, the recording does not
      await sounds(p);
      await p.waitForFunction(() => __hu() < 0.45, null, { polling: 50, timeout: 3000 });
      await goesQuiet(p, 6000);
      await p.waitForFunction(() => __hu() > 0.8, null, { polling: 100, timeout: 6000 });
      await silentFor(p, 1500); // the same subtitle stays on, it is not said twice
      must(
        S.given.some((u) => /cs-03\./.test(u)) && !S.given.some((u) => /\/en-/.test(u)),
        'another language was downloaded: ' + S.given,
      );
    },
  ],
  [
    'the voice speaks even with only the sound of the reef',
    { sound: 45 },
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
    },
  ],
  [
    'a subtitle without a recording stays silent',
    { sound: 45, music: 45 },
    async (p, S) => {
      await film(p, { subtitle: 'Takovou větu nikdo nenamluvil.', pause: false });
      await silentFor(p, 2500);
      await film(p, { subtitle: OTHER_LINE, pause: false });
      await sounds(p);
    },
  ],
  [
    'a pause stops the voice and it goes on from the same place',
    { music: 45 },
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
      await p.waitForTimeout(1000);
      await film(p, { subtitle: SENTENCE, pause: true });
      await goesQuiet(p);
      await silentFor(p, 1500);
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
      const t = Date.now();
      await goesQuiet(p, 6000);
      const rest = (Date.now() - t) / 1000;
      must(rest > 0.8 && rest < LENGTH - 0.3, `after the pause the voice spoke ${rest} s`);
    },
  ],
  [
    'a pause in which the film puts the sound to sleep too does not drop the sentence',
    { music: 45 },
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
      await p.waitForTimeout(1000);
      await film(p, { subtitle: SENTENCE, pause: true });
      await p.evaluate(() => __zv(0)); // during a pause soundPlaying() is false
      await goesQuiet(p);
      await silentFor(p, 1500);
      await p.evaluate(() => __zv(45));
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
      const t = Date.now();
      await goesQuiet(p, 6000);
      const rest = (Date.now() - t) / 1000;
      must(rest > 0.8 && rest < LENGTH - 0.3, `after the pause the voice spoke ${rest} s`);
    },
  ],
  [
    'the end of a subtitle and the end of the film cut the voice off',
    { music: 45 },
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await sounds(p);
      await film(p, { subtitle: '', pause: false });
      await goesQuiet(p);
      await film(p, { subtitle: OTHER_LINE, pause: false });
      await sounds(p);
      await film(p, null);
      await goesQuiet(p);
    },
  ],
  [
    'the real film: the voice reads its subtitles, stands still during a pause and ends with the end',
    { music: 45 },
    async (p, S) => {
      await p.evaluate(() => {
        DIRECTOR.voice = __play;
        DIRECTOR.launch('pilot');
      });
      await sounds(p);
      must(
        S.given.some((u) => /cs-00\./.test(u)),
        'the first subtitle of the pilot has recording 00, downloaded: ' + S.given,
      );
      await p.evaluate(() => DIRECTOR.pauseIt());
      await goesQuiet(p);
      await silentFor(p, 700);
      await p.evaluate(() => DIRECTOR.resume());
      await sounds(p);
      await p.evaluate(() => DIRECTOR.stop());
      await goesQuiet(p);
    },
  ],
  [
    'sound turned on only during a subtitle',
    {},
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await p.waitForTimeout(500);
      await p.evaluate(() => __zv(45));
      await sounds(p);
      await p.evaluate(() => __zv(0));
      await goesQuiet(p);
    },
  ],
  [
    'a narrator that is off downloads nothing and is silent',
    { music: 45, narratorOn: 0 },
    async (p, S) => {
      await film(p, { subtitle: SENTENCE, pause: false });
      await silentFor(p, 2000);
      must(!S.given.length, 'downloaded: ' + S.given);
      await p.evaluate(() => __vy.toggle(true));
      await sounds(p);
    },
  ],
  [
    'missing recordings do not stop the film',
    { music: 45 },
    async (p, S) => {
      S.broken = true;
      await film(p, { subtitle: SENTENCE, pause: false });
      await silentFor(p, 2000);
      const s = await p.evaluate(() => __sn());
      S.broken = false;
      await film(p, { subtitle: OTHER_LINE, pause: false });
      await sounds(p);
      must((await p.evaluate(() => __sn())) > s, 'the picture stands still');
    },
  ],
];
let bad = 0;
const queueList = Z.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
if (!queueList.length)
  throw Error(`"${process.argv[2]}” does not match any script, there are: ${Z.map(([n]) => n).join(' | ')}`);
const b = await chromium.launch({ args: PREP });
async function tryIt([kind, prefs, f]) {
  const S = await server(),
    c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true }),
    p = await c.newPage(),
    ch = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => ch.push(e.message));
  try {
    await withoutDrawing(p);
    await p.addInitScript(PREPARE, prefs);
    await p.goto(`http://localhost:${S.srv.address().port}/?webgl`);
    await p.waitForFunction(() => window.__sn && __sn() > 1, null, { polling: 200 });
    await p.touchscreen.tap(195, 300);
    await f(p, S);
    if (ch.length) throw Error(ch.join(' | '));
    console.log('OK   ', kind);
  } catch (e) {
    bad++;
    console.log('ERROR', kind, e.message.split('\n')[0], ch.join(' | '));
  }
  await c.close();
  S.srv.close();
}
await Promise.all(
  // without a graphics card four pages next to each other do not load in time
  Array.from({ length: PREP === PREP_SW ? 1 : 4 }, async () => {
    while (queueList.length) await tryIt(queueList.shift());
  }),
);
await b.close();
process.exit(bad ? 1 : 0);
