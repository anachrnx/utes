// The lab and the development server in the browser: node tests/lab-browser.mjs
// Main test: an address with a seed and rewind shows in the browser exactly the reef that ran in Node (the Repro links).
import fs from 'fs';
import path from 'path';
import { chromium, PREP } from './browser-pool.mjs';
import { launchDev } from '../scripts/dev.mjs';
import { launchReef } from './live-reef.mjs';
const OUT_DIR = process.env.SCREENSHOTS; // a folder for pictures to be checked by eye
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const dev = await launchDev(0),
  b = await chromium.launch({ args: PREP });
const open = async (address, searchFor = '?webgl', windowEl = { width: 900, height: 600 }) => {
  const p = await b.newPage({ viewport: windowEl, locale: 'en-US' });
  p.setDefaultTimeout(20000);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() == 'error' && !/404/.test(m.text()) && p.errors.push(m.text().slice(0, 200)));
  // what is inside the reef can be seen only through this peephole
  await p.route((u) => u.pathname == '/', async (r) => {
    const o = await r.fetch();
    await r.fulfill({ response: o, body: (await o.text()).replace('requestAnimationFrame(mainLoop)})</script>', 'window.__lab={LAB,hosts:()=>[HOST&&[HOST.who,HOST.p],MORAY&&["moray",MORAY.hl]],coralCount:()=>CORALS.map(c=>c.kind+c.p.map(Math.round)).join(),fishes:()=>JSON.stringify(FISH.map(F=>F.p)),sr:()=>sR,T:()=>T,engine:()=>gl.engine||"WebGL2"};$&') });
  });
  await p.goto(`${dev.url}/${searchFor}#${address}`);
  await p.waitForFunction(() => window.__lab, null, { timeout: 20000 });
  return p;
};
const photo = async (p, kind) => OUT_DIR && (fs.mkdirSync(OUT_DIR, { recursive: true }), await p.screenshot({ path: path.join(OUT_DIR, kind + '.png') }));
try {
  {
    const D = 'state=0&days=60',
      node = await launchReef(D, 'INTRO=false;for(let i=0;i<1200;i++){T+=1/60;TK+=1/60;lifeStep(1/60)}window.OUT_DIR=[JSON.stringify(FISH.map(F=>F.p)),sR]', { seed: 3 });
    for (const searchFor of ['?webgl', '']) {
      const p = await open(`seed=3&${D}&jump=20&pause=1&follow=1&debug=vectors,trail,sdf`, searchFor);
      await p.waitForFunction(() => __lab.LAB.stepCount >= 1200);
      await p.waitForTimeout(500);
      const v = await p.evaluate(() => [__lab.fishes(), __lab.sr(), __lab.engine()]);
      over(`Repro: 20 s of the reef in the browser (${v[2]}) are exactly the same as in Node`, v[0] == node[0] && v[1] == node[1]);
      over('without errors', !p.errors.length, p.errors.slice(0, 2).join(' | '));
      await photo(p, 'repro' + (searchFor ? '-webgl' : '-webgpu'));
      await p.close();
    }
  }
  {
    const p = await open('lab=fish:grouper&coral=branch@0,0,0+branch@1.4,0,0&state=hunt&start=-3,0,0&target=3,0,0&seed=42&debug=sdf,vectors,trail,hitbox');
    await p.waitForFunction(() => __lab.LAB.stepCount > 120);
    await p.keyboard.press('Space');
    const a = await p.evaluate(() => [__lab.LAB.stepCount, __lab.fishes()]);
    await p.waitForTimeout(400);
    over('space stops time', a[0] == (await p.evaluate(() => __lab.LAB.stepCount)));
    for (let i = 0; i < 5; i++) await p.keyboard.press('.');
    const c = await p.evaluate(() => [__lab.LAB.stepCount, __lab.fishes()]);
    over('the dot goes one step further', c[0] == a[0] + 5 && c[1] != a[1]);
    for (let i = 0; i < 5; i++) await p.keyboard.press(',');
    const d = await p.evaluate(() => [__lab.LAB.stepCount, __lab.fishes()]);
    over('the comma returns exactly the previous state', d[0] == a[0] && d[1] == a[1]);
    await photo(p, 'lab');
    over('without errors', !p.errors.length, p.errors.slice(0, 2).join(' | '));
    await p.close();
  }
  {
    const p = await open('lab=director&shot=9');
    await p.waitForFunction(() => window.DIRECTOR.state().shotId == 'z09', null, { timeout: 20000 });
    await p.locator('#lab-s button[data-n="24"]').click();
    await p.waitForFunction(() => window.DIRECTOR.state().shotId == 'z24', null, { timeout: 20000 });
    over('the director jumps to shot 24', true);
    await p.waitForTimeout(800);
    await photo(p, 'director');
    over('without errors', !p.errors.length, p.errors.slice(0, 2).join(' | '));
    await p.close();
  }
  {
    // flight recorder: a real gesture with ?perf, the copied text, playback in the lab
    const p = await open('state=0&days=60', '?webgl&perf');
    await p.evaluate(() => (navigator.clipboard.writeText = async (x) => ((window.__position = __lab.fishes()), (window.__text = x))));
    await p.waitForTimeout(5000); // longer than the recording holds, to show that it drops the old part
    await p.mouse.move(700, 400);
    await p.mouse.down();
    await p.mouse.move(700, 250, { steps: 8 });
    await p.mouse.up();
    await p.evaluate(() => console.error('test error'));
    await p.waitForTimeout(1200);
    await photo(p, 'recording-source');
    await p.locator('#perf-z').click();
    await p.waitForFunction(() => window.__text);
    const [text, position] = await p.evaluate(() => [__text, __position]),
      D = JSON.parse(text.split('\n').find((r) => r.startsWith('UTES1:')).slice(6)),
      address = text.match(/https?:\/\/\S+#(lab=recording\S*)/)[1];
    over('the recording has touches, the camera, frames, fish and the error', D.inputs.some((x) => x[1] == 'down') && D.camera.length > 3 && D.frameShots.length > 5 && D.frameShots.at(-1)[0] - D.frameShots[0][0] > 4000 && D.animals.length > 10 && text.includes('test error'), `${(text.length / 1024).toFixed(0)} kB, ${D.animals.length} animals, ${D.inputs.length} inputs`);
    over('the recording holds only the last 5 s', D.samples.at(-1) > 4000 && D.samples.at(-1) <= 5300 && D.frameShots[0][0] >= -300, `${D.samples.at(-1)} ms`);
    await p.close();
    const q = await open(address);
    await q.locator('#lab-x').fill('nonsense');
    over('the lab refuses a foreign text', (await q.locator('#lab-x').getAttribute('placeholder')).includes('no recording'));
    await q.locator('#lab-x').fill(text);
    await q.waitForFunction(() => __lab.LAB.recording);
    const end = await q.evaluate(() => {
      const [, D] = __lab.LAB.recording;
      while (__lab.LAB.recording[0] < D.samples.at(-1) - 40) __lab.LAB.step(false);
      return __lab.fishes();
    });
    const A = JSON.parse(position),
      B = JSON.parse(end),
      close = A.filter((a) => B.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 6)).length;
    over('the playback ends with the fish where they were', close >= A.length * 0.8, `${close} of ${A.length} to 6 cm`);
    await q.waitForTimeout(1500);
    await photo(q, 'recording-replay');
    over('without errors', !q.errors.length, q.errors.slice(0, 2).join(' | '));
    await q.close();
  }
  {
    // a recording from the lab: the playback builds the same scene and shows the turtle and moray too, which are not among the fish
    const p = await open('lab=turtle+moray+fish:butterflyfish&coral=branch@-1,0,0&rock=1&start=-3,0,0&target=3,0,0&seed=2', '?webgl&perf');
    await p.evaluate(() => (navigator.clipboard.writeText = async (x) => ((window.__state = [__lab.hosts(), __lab.coralCount()]), (window.__text = x))));
    await p.waitForTimeout(3000);
    await p.evaluate(() => document.querySelector('#perf-z').click()); // the lab bar may cover the button
    await p.waitForFunction(() => window.__text);
    const [text, [hosts, coralCount]] = await p.evaluate(() => [__text, __state]);
    await photo(p, 'recording-hosts');
    await p.close();
    const q = await open(text.match(/https?:\/\/\S+#(lab=recording\S*)/)[1]);
    const row = text.split('\n').find((r) => r.startsWith('UTES1:'));
    const faulty = await q.evaluate((r) => ['UTES1:null', 'UTES1:{"v":1,"animals":[],"samples":[0,200]}', r.replace('"frames":[[', '"frames":[[null,')].map((t) => __lab.LAB.uploadTo(t)), row);
    over('the lab refuses an incomplete recording', faulty.every((v) => v === false), faulty.join(', '));
    await q.locator('#lab-x').fill(text);
    await q.waitForFunction(() => __lab.LAB.recording);
    const [h2, k2] = await q.evaluate(() => {
      const [, D] = __lab.LAB.recording;
      while (__lab.LAB.recording[0] < D.samples.at(-1) - 40) __lab.LAB.step(false);
      return [__lab.hosts(), __lab.coralCount()];
    });
    over('the turtle and the moray are in their places in the playback', hosts.every((h, i) => h && h2[i] && h[0] == h2[i][0] && Math.hypot(...h[1].map((v, j) => v - h2[i][1][j])) < 6), JSON.stringify([hosts, h2]).slice(0, 200));
    over('the same coral stands in the playback', coralCount == k2 && coralCount.includes('branch'));
    await q.waitForFunction(() => __lab.LAB.wasDrawn);
    await q.waitForTimeout(1500);
    await photo(q, 'replay-hosts');
    // the place of the coral on the screen: without it there is grey rock and water, with it green branches
    const green = (b64) =>
      q.evaluate(async (b) => {
        const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()),
          c = new OffscreenCanvas(i.width, i.height).getContext('2d');
        c.drawImage(i, 0, 0);
        const d = c.getImageData(0, 0, i.width, i.height).data;
        let n = 0;
        for (let k = 0; k < d.length; k += 4) if (d[k + 1] > d[k] * 1.25 && d[k + 1] > d[k + 2] * 1.15) n++;
        return n / (d.length / 4);
      }, b64.toString('base64'));
    const ratio = await green(await q.screenshot({ clip: { x: 320, y: 290, width: 130, height: 80 } }));
    over('the coral from the recording is in the picture too', ratio > 0.15, `${(ratio * 100).toFixed(0)} % green`);
    over('without errors', !q.errors.length, q.errors.slice(0, 2).join(' | '));
    await q.close();
  }
} catch (e) {
  over('the test finished', false, e.message.slice(0, 300));
} finally {
  await b.close();
  dev.close();
}
process.exit(errorCount ? 1 : 0);
