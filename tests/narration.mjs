// Checks the narration check and the shared sound processing: node tests/narration.mjs
// A missing or small file and an exceeded limit have to fail the build, a line in one language passes.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import {
  ID_TO_FILE,
  LANGUAGE_LIMIT,
  NARRATION_DIR,
  checkNarration,
  filmReplicas,
  filmSubtitles,
  recordingSource,
} from '../scripts/validate-narration.mjs';
import { TARGET_LUFS, ffprobeJson, findTrimBounds, saveRecordingToNarration, measureLoudness, processRecording } from '../scripts/narration.mjs';

let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const reports = (f) => {
  try {
    f();
    return '';
  } catch (e) {
    return e.message;
  }
};
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// Makes a 16-bit mono WAV with silence before and after a signal similar to speech (several harmonics + a syllable envelope)
function makeWav(filePath, { silenceBefore = 1.2, rec = 1.8, silenceAfter = 1.2, amplitude = 0.25, sr = 48000 } = {}) {
  const total = Math.round((silenceBefore + rec + silenceAfter) * sr);
  const from = Math.round(silenceBefore * sr);
  const to = from + Math.round(rec * sr);
  const b = Buffer.alloc(44 + total * 2);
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
      const u = (i - from) / (to - from);
      // A soft rise and fall (imitates the first and last consonants) + modulation of syllables
      const edge = Math.min(1, t / 0.08) * Math.min(1, (rec - t) / 0.08);
      const syllables = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.5 * t);
      const voice =
        0.5 * Math.sin(2 * Math.PI * 165 * t) +
        0.3 * Math.sin(2 * Math.PI * 330 * t) +
        0.15 * Math.sin(2 * Math.PI * 690 * t) +
        0.05 * Math.sin(2 * Math.PI * 1450 * t);
      v = voice * edge * syllables * amplitude * (0.85 + 0.15 * Math.sin(Math.PI * u));
    }
    const clamped = Math.max(-1, Math.min(1, v));
    b.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, b);
}

const scripts = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8'));
const narration = JSON.parse(fs.readFileSync(path.join(NARRATION_DIR, 'narration.json'), 'utf8'));

// real data in the repository
over('the real recordings pass', reports(() => checkNarration(narration, scripts)) === '');
const subtitles = filmSubtitles(scripts);
const replicas = filmReplicas(scripts);
over('the lines have the 29 fixed subtitles in the order of the main film', replicas.length == 29 && replicas[0].shot == 'z01' && replicas.at(-1).shot == 'z38');
over('a sentence with a variable number is not recorded', !subtitles.some((t) => (t.cs + t.en).includes('{N}')));
over(
  'subtitles are normalised to one line',
  subtitles.every((t) => !/\s{2}|\n/.test(t.cs + t.en)),
);
over('the length of a subtitle on the screen respects subtitleFrom and subtitleTo', replicas[0].lasting == 8 && replicas[1].lasting == 6 && replicas.at(-1).lasting == 10.5);
over('an older line without the source field counts as synthetic', recordingSource(narration.rows[0], 'cs') == 'synthetic');

// a made-up folder with contents that can be recorded and destroyed
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'narration-'));
try {
  const rows = [{ id: 0, cs: 'Ahoj.', en: 'Hello.' }];
  const write = (size = 2000, langs = ['cs', 'en']) => {
    for (const j of langs) {
      const f = path.join(tmp, ID_TO_FILE(j, 0));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, Buffer.alloc(size));
    }
  };
  write();
  over('a valid recording passes', reports(() => checkNarration({ rows }, { scripts: [] }, tmp)) === '');
  fs.rmSync(path.join(tmp, ID_TO_FILE('en', 0)));
  over('a missing file fails the check', /missing file/.test(reports(() => checkNarration({ rows }, { scripts: [] }, tmp))));

  // a line in one language (only Czech, no English)
  const onlyCs = [{ id: 0, cs: 'Ahoj.', source: { cs: 'author' } }];
  over('a line in only one language passes the check', reports(() => checkNarration({ rows: onlyCs }, { scripts: [] }, tmp)) === '');
  const withSubtitle = (cs, en) => ({ scripts: [{ scenes: [{ shots: [{ subtitle: { cs, en } }] }] }] });
  const resultCs = checkNarration({ rows: onlyCs }, withSubtitle('Ahoj.', 'Hello.'), tmp);
  over('a line in one language warns only about the missing other language', resultCs.length == 1 && resultCs[0].includes('(en)'));
  over(
    'a line without any language fails the check',
    /at least one language/.test(reports(() => checkNarration({ rows: [{ id: 0 }] }, { scripts: [] }, tmp))),
  );
  over(
    'an unknown source fails the check',
    /unknown source/.test(reports(() => checkNarration({ rows: [{ id: 0, cs: 'Ahoj.', source: { cs: 'robot' } }] }, { scripts: [] }, tmp))),
  );
  over(
    'a source for a missing language fails the check',
    /missing language/.test(reports(() => checkNarration({ rows: [{ id: 0, cs: 'Ahoj.', source: { cs: 'author', en: 'author' } }] }, { scripts: [] }, tmp))),
  );

  write(10);
  over(
    'a file that is too small fails the check',
    /empty|damaged/.test(reports(() => checkNarration({ rows }, { scripts: [] }, tmp))),
  );
  write(LANGUAGE_LIMIT + 1);
  over('an exceeded limit of a language fails the check', /limit/.test(reports(() => checkNarration({ rows }, { scripts: [] }, tmp))));
  write();
  over(
    'a duplicate id fails the check',
    /duplicate/.test(reports(() => checkNarration({ rows: [rows[0], rows[0]] }, { scripts: [] }, tmp))),
  );
  over(
    'a text with a line break fails the check',
    /without a line break/.test(reports(() => checkNarration({ rows: [{ id: 0, cs: 'a\nb', en: 'x' }] }, { scripts: [] }, tmp))),
  );

  // warnings: a subtitle without a recording and a recording without a subtitle
  const v1 = checkNarration({ rows }, withSubtitle('Jiná věta.', 'Another sentence.'), tmp);
  over('a subtitle without a recording only warns', v1.some((v) => v.startsWith('subtitle without a recording')) && v1.length == 2);
  const v2 = checkNarration({ rows }, withSubtitle('Ahoj.', 'Hello.'), tmp);
  over('a matching subtitle gives no warning', v2.length == 0);

  // a pure Node test of the silence trimming algorithm (runs in CI without ffmpeg too)
  const sr = 48000;
  const samples = new Float32Array(Math.round(4.0 * sr));
  for (let i = Math.round(1.2 * sr); i < Math.round(2.8 * sr); i++) {
    samples[i] = 0.25 * Math.sin((2 * Math.PI * 220 * i) / sr);
  }
  const bounds = findTrimBounds(samples, sr);
  over('findTrimLimits trims silence with a reserve without biting off', !bounds.empty && bounds.from > 0.9 && bounds.from < 1.2 && bounds.to > 2.8 && bounds.to < 3.1);
  over('findTrimLimits recognises empty silence', findTrimBounds(new Float32Array(sr), sr).empty);

  // sound processing through ffmpeg (skipped only in an environment without ffmpeg, for example plain Node in GitHub CI)
  const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
  const m4aToSave = path.join(tmp, 'norm.m4a');
  if (hasFfmpeg) {
    const wavNorm = path.join(tmp, 'norm.wav');
    makeWav(wavNorm, { silenceBefore: 1.4, rec: 1.8, silenceAfter: 1.4, amplitude: 0.25 });
    const rNorm = processRecording(wavNorm, m4aToSave, { secondLimit: 6 });
    const mNorm = measureLoudness(m4aToSave);
    const pNorm = ffprobeJson(m4aToSave, ['-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels']);
    const currentAt = pNorm.streams?.[0] || {};
    over('a clean recording is trimmed without biting off', rNorm.ok && rNorm.duration > 1.7 && rNorm.duration < 2.5, `${rNorm.duration?.toFixed(2)} s`);
    over(
      'the loudness comes out near −19 LUFS',
      mNorm && Math.abs(Number(mNorm.input_i) - TARGET_LUFS) < 2.0,
      `${mNorm?.input_i} LUFS`,
    );
    over(
      'the output format is AAC 24 kHz mono',
      currentAt.codec_name == 'aac' && currentAt.sample_rate == '24000' && currentAt.channels == 1,
      JSON.stringify(currentAt),
    );
    over('a clean recording gives no warning', rNorm.warnings.length == 0, JSON.stringify(rNorm.warnings));

    const wavSilence = path.join(tmp, 'silence.wav');
    makeWav(wavSilence, { silenceBefore: 1, rec: 1, silenceAfter: 1, amplitude: 0 });
    const rSilence = processRecording(wavSilence, path.join(tmp, 'silence.m4a'), { secondLimit: 6 });
    over('an empty recording reports an error', !rSilence.ok && rSilence.empty && rSilence.warnings.some((w) => w.code == 'empty'));

    const wavClip = path.join(tmp, 'clip.wav');
    makeWav(wavClip, { silenceBefore: 0.5, rec: 1.4, silenceAfter: 0.5, amplitude: 2.2 });
    const rClip = processRecording(wavClip, path.join(tmp, 'clip.m4a'), { secondLimit: 6 });
    over('a clipped recording warns', rClip.ok && rClip.warnings.some((w) => w.code == 'overexposed'));

    const wavQuiet = path.join(tmp, 'quiet.wav');
    makeWav(wavQuiet, { silenceBefore: 0.5, rec: 1.4, silenceAfter: 0.5, amplitude: 0.025 });
    const rQuiet = processRecording(wavQuiet, path.join(tmp, 'quiet.m4a'), { secondLimit: 6 });
    over('a recording that is too quiet warns', rQuiet.ok && rQuiet.warnings.some((w) => w.code == 'quiet'), JSON.stringify(rQuiet.warnings));

    const rLong = processRecording(wavNorm, path.join(tmp, 'longFrames.m4a'), { secondLimit: 1.5 });
    over('a recording longer than the subtitle warns', rLong.ok && rLong.warnings.some((w) => w.code == 'tooLong'));
  } else {
    console.log('skip  sound processing through ffmpeg (ffmpeg/ffprobe is not in PATH)');
    fs.writeFileSync(m4aToSave, Buffer.alloc(2000));
  }

  // saving a single line to a copy of data/narration/ must not change the other files
  const copy = path.join(tmp, 'copy-narration');
  fs.cpSync(NARRATION_DIR, copy, { recursive: true });
  const fingerprintsBefore = new Map();
  for (const j of ['cs', 'en'])
    for (const f of fs.readdirSync(path.join(copy, j)))
      fingerprintsBefore.set(`${j}/${f}`, sha256(path.join(copy, j, f)));

  const ul = saveRecordingToNarration({
    narrationPath: copy,
    language: 'cs',
    text: 'Pod hladinou začíná ráno.',
    otherText: 'Below the surface, morning begins.',
    shot: 'z03',
    sourceM4a: m4aToSave,
    sourceType: 'author',
  });
  let equally = true;
  for (const [k, h] of fingerprintsBefore) if (sha256(path.join(copy, k)) != h) equally = false;
  over('saving a new Czech line leaves all other files unchanged', equally);
  over(
    'the new Czech line has no English file and passes checkNarration',
    !fs.existsSync(path.join(copy, ID_TO_FILE('en', ul.row.id))) &&
      ul.row.source?.cs == 'author' &&
      reports(() => checkNarration(ul.narration, scripts, copy)) === '',
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(errorCount ? `\n${errorCount} errors` : '\nall right');
process.exit(errorCount ? 1 : 0);
