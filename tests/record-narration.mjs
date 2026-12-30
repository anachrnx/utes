// Checks the whole procedure of the narrator recording tool with a fake microphone (issue #117):
// NODE_PATH=~/Developer/mtesar.com/node_modules node tests/record-narration.mjs [--screenshot path.png]
// It always tests on a copy of the data outside the repository and never changes the real data/narration/.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { NARRATION_DIR, ID_TO_FILE, checkNarration } from '../scripts/validate-narration.mjs';
import { TARGET_LUFS, soundLength, ffprobeJson, measureLoudness } from '../scripts/narration.mjs';
import { startServer } from '../scripts/record-narration.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}

let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const scIdx = process.argv.indexOf('--screenshot');
const screenshotPath = scIdx >= 0 ? process.argv[scIdx + 1] : null;

// Fake microphone: 1.0 s silence + 1.8 s speech signal + 2.5 s silence (a 4 s recording always catches the whole speech and its edges)
function makeMicWav(filePath) {
  const sr = 48000,
    silenceBefore = 1.0,
    rec = 1.8,
    silenceAfter = 2.5,
    total = Math.round((silenceBefore + rec + silenceAfter) * sr),
    from = Math.round(silenceBefore * sr),
    to = from + Math.round(rec * sr),
    b = Buffer.alloc(44 + total * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + total * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(total * 2, 40);
  for (let i = 0; i < total; i++) {
    let v = 0;
    if (i >= from && i < to) {
      const t = (i - from) / sr;
      const edge = Math.min(1, t / 0.08) * Math.min(1, (rec - t) / 0.08);
      const syllables = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.4 * t);
      const voice =
        0.5 * Math.sin(2 * Math.PI * 170 * t) +
        0.3 * Math.sin(2 * Math.PI * 340 * t) +
        0.15 * Math.sin(2 * Math.PI * 710 * t) +
        0.05 * Math.sin(2 * Math.PI * 1500 * t);
      v = voice * edge * syllables * 0.28;
    }
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, b);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-test-recorder-'));
let run = null;
let browser = null;

try {
  const narrationCopy = path.join(tmp, 'narration');
  const scriptCopy = path.join(tmp, 'film-scripts.json');
  const rawFilesDir = path.join(tmp, 'raw');
  const micWav = path.join(tmp, 'microphone.wav');

  fs.cpSync(NARRATION_DIR, narrationCopy, { recursive: true });
  fs.copyFileSync('data/film-scripts.json', scriptCopy);
  makeMicWav(micWav);

  // Hashes of all original .m4a files before the test
  const fingerprintsBefore = new Map();
  for (const j of ['cs', 'en'])
    for (const f of fs.readdirSync(path.join(narrationCopy, j)))
      fingerprintsBefore.set(`${j}/${f}`, sha256(path.join(narrationCopy, j, f)));

  run = await startServer({
    port: 0,
    narrationDir: narrationCopy,
    scriptsFile: scriptCopy,
    rawDir: rawFilesDir,
  });

  // Check that the server listens only on 127.0.0.1 and refuses a foreign write
  over('the server listens only on 127.0.0.1', run.server.address().address == '127.0.0.1');
  const withoutToken = await fetch(`${run.url}api/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: run.url.slice(0, -1) },
    body: JSON.stringify({ previewId: 'abc' }),
  });
  over('a write without a token is refused (403)', withoutToken.status == 403);
  const foreignOrigin = await fetch(`${run.url}api/save`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://example.com',
      'X-Recorder-Token': run.token,
    },
    body: JSON.stringify({ previewId: 'abc' }),
  });
  over('a write from a foreign origin is refused (403)', foreignOrigin.status == 403);

  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${micWav}`,
    ],
  });
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(run.url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.line-item');

  const replicaCounts = await page.locator('.line-item').count();
  const firstText = await page.locator('.line-item .line-text').first().textContent();
  const lastText = await page.locator('.line-item .line-text').last().textContent();
  const wholeText = await page.locator('#line-list').textContent();
  const shownPath = await page.locator('#raw-path').textContent();
  over('the page shows 29 lines in the order of the film without {N}', replicaCounts == 29 && firstText == 'Jeden den na útesu' && lastText.startsWith('Dnes má první den') && !wholeText.includes('{N}'));
  over('the tool shows the path to the folder with raw recordings', shownPath == rawFilesDir);

  // Switching the language
  await page.click('#lang-en');
  const firstEn = await page.locator('.line-item .line-text').first().textContent();
  over('the language switch changes the lines to English', firstEn == 'One day on the reef');
  await page.click('#lang-cs');

  // Click on the 2nd line (z03: Pod hladinou začíná ráno. — missing in both languages)
  await page.locator('.line-item[data-index="1"]').click();
  const currentPrompt = await page.locator('#prompt-main').textContent();
  over('a click on a line shows it on the reading panel', currentPrompt == 'Pod hladinou začíná ráno.');

  // Recording from the fake microphone: click -> 4.1 s -> stop
  await page.click('#btn-rec');
  await page.waitForFunction(() => document.querySelector('#btn-rec')?.classList.contains('recording'), { timeout: 5000 });
  await page.waitForTimeout(4100);
  await page.click('#btn-rec');

  // Preview of the finished result before saving
  await page.waitForFunction(() => !document.querySelector('#preview-card')?.classList.contains('hidden'), { timeout: 15000 });
  const previewSrc = await page.locator('#preview-audio').getAttribute('src');
  const previewStats = await page.locator('#preview-stats').textContent();
  over('after stopping, a preview of the finished recording shows', Boolean(previewSrc && previewSrc.includes('/finished') && previewStats.includes('LUFS')), previewStats);

  // Check of Range (206) for Safari
  const rangeRes = await fetch(`${run.url}${previewSrc.replace(/^\//, '')}`, { headers: { Range: 'bytes=0-1023' } });
  over('playing the preview supports HTTP Range (Safari)', rangeRes.status == 206);

  if (screenshotPath) {
    fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: false });
  }

  // Saving
  await page.click('#btn-save-next');
  await page.waitForFunction(() => document.querySelector('#preview-card')?.classList.contains('hidden'), { timeout: 10000 });
  const stateAfterSave = await page.locator('.line-item[data-index="1"] .badge').textContent();
  over('after saving the line has the state Own', stateAfterSave == 'Own', stateAfterSave);

  // Check of the saved file, trimming, loudness, the raw copy and the unchanged other files
  const newNarration = JSON.parse(fs.readFileSync(path.join(narrationCopy, 'narration.json'), 'utf8'));
  const newLine = newNarration.rows.find((r) => r.cs == 'Pod hladinou začíná ráno.');
  const newM4a = newLine ? path.join(narrationCopy, ID_TO_FILE('cs', newLine.id)) : '';
  over(
    'only the Czech file with the source author was created, no English one',
    Boolean(newLine && newLine.source?.cs == 'author' && !newLine.en && fs.existsSync(newM4a) && !fs.existsSync(path.join(narrationCopy, ID_TO_FILE('en', newLine.id)))),
  );

  const duration = soundLength(newM4a);
  const measurement = measureLoudness(newM4a);
  const info = ffprobeJson(newM4a, ['-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels']);
  const s = info.streams?.[0] || {};
  over('the saved recording has its silence trimmed (from ~4.1 s to ~2 s)', duration > 1.5 && duration < 2.8, `${duration.toFixed(2)} s`);
  over('the saved recording has a loudness near −19 LUFS', measurement && Math.abs(Number(measurement.input_i) - TARGET_LUFS) < 2.5, `${measurement?.input_i} LUFS`);
  over('the saved recording is AAC 24 kHz mono', s.codec_name == 'aac' && s.sample_rate == '24000' && s.channels == 1);

  let allSame = true;
  for (const [k, h] of fingerprintsBefore) if (sha256(path.join(narrationCopy, k)) != h) allSame = false;
  over('all other recordings stayed the same byte by byte', allSame);

  const rawCs = fs.existsSync(path.join(rawFilesDir, 'cs')) ? fs.readdirSync(path.join(rawFilesDir, 'cs')).filter((f) => f.endsWith('.wav')) : [];
  over('the raw WAV was saved outside the repository', rawCs.length == 1 && fs.statSync(path.join(rawFilesDir, 'cs', rawCs[0])).size > 100000);

  // Check of the state "Text changed": we change the text of the line just saved in the copy of the script and load the page again
  const scriptsData = JSON.parse(fs.readFileSync(scriptCopy, 'utf8'));
  const z03 = scriptsData.scripts.find((x) => x.id == 'one-day').scenes[0].shots.find((z) => z.id == 'z03');
  z03.subtitle.cs = 'Pod hladinou se probouzí ráno.';
  fs.writeFileSync(scriptCopy, JSON.stringify(scriptsData, null, 2));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.line-item[data-index="1"]');
  const changedState = await page.locator('.line-item[data-index="1"] .badge').textContent();
  await page.locator('.line-item[data-index="1"]').click();
  const changedBox = await page.locator('#changed-box').textContent();
  over('a changed subtitle shows the state Text changed and the original wording', changedState == 'Text changed' && changedBox.includes('Pod hladinou začíná ráno.'), changedState);

  // Validation by checkNarration with a line in one language (the original script is put back for the check)
  const originalScripts = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8'));
  let validationOk = true;
  try {
    checkNarration(newNarration, originalScripts, narrationCopy);
  } catch (e) {
    validationOk = false;
    console.error(e);
  }
  over('a copy of the data with a line in one language passes checkNarration', validationOk);

  // Check that the tool is not a part of the web build (if web/ exists)
  if (fs.existsSync('web/index.html')) {
    const webHtml = fs.readFileSync('web/index.html', 'utf8');
    const webFiles = fs.readdirSync('web', { recursive: true }).map(String);
    over(
      'the recording tool is not a part of the web build',
      !webHtml.includes('record-narration') && !webFiles.some((f) => f.includes('record-narration')),
    );
  }

  // Check that src/narrator.js can handle a line in one language (it is silent in the other one and does not crash)
  const narratorCode = fs.readFileSync('src/narrator.js', 'utf8');
  const testList = {
    rows: [{ id: 17, cs: 'Pod hladinou začíná ráno.', file: { cs: ['assets/narration/cs-17.0123456789.m4a', 12000] } }],
  };
  const tryLanguage = async (language) => {
    const fn = new Function(
      'LANG',
      'NARRATION_LIST',
      'fetch',
      'AU',
      'soundPlaying',
      'voiceTarget',
      'musicTarget',
      `${narratorCode}; return NARRATOR;`,
    );
    const downloaded = [];
    const narrator = fn(
      language,
      '/narration.json',
      async (u) => {
        downloaded.push(u);
        return { ok: true, json: async () => testList, arrayBuffer: async () => new ArrayBuffer(0) };
      },
      { a: { currentTime: 1, decodeAudioData: async () => ({}) }, om: {} },
      () => true,
      0.5,
      0.5,
    );
    narrator.follow({ subtitle: language == 'cs' ? 'Pod hladinou začíná ráno.' : 'Below the surface, morning begins.', pause: false });
    await new Promise((r) => setTimeout(r, 30));
    return downloaded;
  };
  const downloadedCs = await tryLanguage('cs');
  const downloadedEn = await tryLanguage('en');
  over(
    'a line in one language plays in Czech and is silent in English without an error',
    downloadedCs.some((u) => u.includes('cs-17.')) && !downloadedEn.some((u) => u.endsWith('.m4a')),
  );

  over('no JS error happened on the page', pageErrors.length == 0, pageErrors.join(' | '));
} finally {
  if (browser) await browser.close();
  if (run) await run.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(errorCount ? `\n${errorCount} errors` : '\nall right');
process.exit(errorCount ? 1 : 0);
