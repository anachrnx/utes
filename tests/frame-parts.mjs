// Checks that the report from ?pipelines and ?perf says what ran in a long frame.
// It artificially delays sending to the graphics, code outside the game and a change of light, and looks for them in the copied report.
// Needs Playwright with Chrome and a built utes-web.html (npm run build): node tests/frame-parts.mjs
import { chromium } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';

const K = 'requestAnimationFrame(mainLoop)})</script>',
  source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html'), 'utf8');
if (!source.includes(K) || !source.includes('BAKE = 4096')) throw Error('the build has changed');
const F = Buffer.from(
  source
    .replace('BAKE = 4096', 'BAKE = 512')
    .replace(K, `window.__t={sn:()=>FRAME_NO,night:()=>{TIME_SHIFT+=12*3600e3;GLOW=1;newLight(0.2)},parts:()=>!!PARTS};` + K),
);
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? F : '');
});
await new Promise((r) => srv.listen(0, r));

// it starts before the game, so the delay lies inside its measurement
const HOOK = () => {
  const wait = (ms) => {
    const t = performance.now();
    while (performance.now() - t < ms);
  };
  let delayBy = 0;
  if (window.GPUQueue) {
    const s0 = GPUQueue.prototype.submit;
    GPUQueue.prototype.submit = function (...a) {
      if (delayBy) wait(delayBy);
      delayBy = 0;
      return s0.apply(this, a);
    };
    window.__originalSubmit = GPUQueue.prototype.submit;
  }
  const st = window.setTimeout.bind(window);
  window.__delayGpu = (ms) => (delayBy = ms);
  window.__delayOutside = (ms) => st(() => wait(ms), 0);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.__message = t) } });
};

let bad = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${ok || !what ? '' : ': ' + what}`);
  if (!ok) bad++;
};
const b = await chromium.launch({ args: PREP });
const open = async (question) => {
  const p = await (await b.newContext({ locale: 'en-US', viewport: { width: 320, height: 200 } })).newPage(),
    ch = [];
  p.setDefaultTimeout(100000);
  p.on('pageerror', (e) => ch.push(e.message));
  await p.addInitScript(HOOK);
  await p.goto(`http://localhost:${srv.address().port}/${question}#time=2026-12-26T11:30:00&clouds=0&days=60`);
  await p.waitForFunction(() => window.__t && __t.sn() > 8, null, { polling: 100 });
  return { p, ch };
};
// long frames from the report: [length, breakdown]
const frameShots = (z) =>
  [...z.matchAll(/^ {2}\+[\d.]+s: (\d+) ms.*\n( {6}code .*)$/gm)].map((m) => {
    const [, js, parts, itStood] = m[2].match(/code (\d+) ms \((.*?)\) \| main thread stopped (\d+) ms/);
    return { ms: +m[1], js: +js, parts, itStood: +itStood, text: m[2] };
  });
const tryIt = async (question, copy) => {
  const { p, ch } = await open(question);
  if (question == '?perf') await p.click('#perf-b'); // it measures for a minute
  await p.evaluate(() => __delayGpu(700));
  await p.waitForTimeout(2000);
  await p.evaluate(() => __delayOutside(900));
  await p.waitForTimeout(2000);
  await p.evaluate(() => __t.night());
  await p.waitForTimeout(1000);
  await p.evaluate(() => __delayGpu(600));
  await p.waitForTimeout(1500);
  if (question == '?perf') await p.waitForFunction(() => !document.getElementById('perf-b').disabled);
  await p.click(copy);
  await p.waitForFunction(() => window.__message);
  const z = await p.evaluate(() => __message),
    S = frameShots(z);
  if (process.env.SHOWCASE) console.log(z);
  over(question + ' runs on WebGPU', /WebGPU/.test(z));
  over(
    question + ' names a delay inside the game',
    S.some((s) => s.ms >= 650 && /^sending to GPU (6[5-9]\d|[789]\d\d)/.test(s.parts)),
    z,
  );
  over(
    question + ' recognises a stop outside the code of the game',
    S.some((s) => s.ms >= 850 && s.itStood >= 850 && s.js < s.ms - 700),
    z,
  );
  over(
    question + ' says how long before it the light changed',
    S.some((s) => /sending to GPU [5-9]\d\d/.test(s.parts) && /since light [0-3]\.\d s/.test(s.text)),
    z,
  );
  over(question + ' has the average and the numbers of changes', /Average frame: code [\d.]+ ms, GPU [\d.]+ ms \| changes of light [1-9]/.test(z), z);
  over(question + ' describes the camera', S.length > 0 && S.every((s) => /pieces \d+ \| camera: moving [01], fingers \d, free [01], waiting [01] \|/.test(s.text)), z);
  over(question + ' without page errors', !ch.length, ch.join(' | '));
  await p.context().close();
};
const without = async () => {
  const { p, ch } = await open('');
  const r = await p.evaluate(() => [__t.parts(), !window.GPUQueue || GPUQueue.prototype.submit === __originalSubmit]);
  over('without the parameter in the address nothing is measured', !r[0] && r[1] && !ch.length, JSON.stringify(r) + ch.join(' | '));
  await p.context().close();
};
for (const r of await Promise.allSettled([tryIt('?pipelines', '#rm-k'), without(), tryIt('?perf', '#perf-k')])) if (r.reason) over('running the test', false, r.reason.message);
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
