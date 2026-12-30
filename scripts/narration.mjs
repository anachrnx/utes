// Processing and saving of the recorded film lines (issue #110, #117).
// As a module it offers shared processing (cleaning, trimming silence, two-pass loudnorm to −19 LUFS,
// AAC 64 kb/s mono 24 kHz) and safe saving of a single line without deleting the others.
// As a command: node scripts/narration.mjs <folder with WAVs and lines.json> [attempt, default t0]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { LANGUAGES, NARRATION_DIR, ID_TO_FILE, normalizePose, recordingSource } from './validate-narration.mjs';

export const TARGET_LUFS = -19;
export const TARGET_TP = -2;
export const TARGET_LRA = 7;
export const VOICE_LEAD = 0.6; // s; matches LEAD in src/narrator.js

const CLEANUP_FILTER = 'highpass=f=80:poles=2,afftdn=nr=8:nf=-55:tn=1:gs=10';

export function ffmpeg(args, opts = {}) {
  const p = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
  if (p.error) throw Error('ffmpeg cannot be started: ' + p.error.message);
  if (p.status) {
    const err = Buffer.isBuffer(p.stderr) ? p.stderr.toString('utf8') : String(p.stderr || '');
    throw Error('ffmpeg failed: ' + err.split('\n').slice(-6).join('\n'));
  }
  return opts.encoding === null ? p.stdout : p.stderr;
}

export function ffprobeJson(file, extra = []) {
  const p = spawnSync('ffprobe', ['-v', 'error', '-of', 'json', ...extra, file], { encoding: 'utf8' });
  if (p.error) throw Error('ffprobe cannot be started: ' + p.error.message);
  if (p.status) throw Error('ffprobe failed: ' + p.stderr.trim());
  return JSON.parse(p.stdout || '{}');
}

export function soundLength(file) {
  const info = ffprobeJson(file, ['-show_entries', 'format=duration:stream=duration,sample_rate']);
  const d = Number(info.format?.duration ?? info.streams?.[0]?.duration);
  return Number.isFinite(d) ? d : 0;
}

const FIELD_MEASURE = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'];

// Measures loudness; for a recording that is too short or quiet it returns null and single-pass levelling is used
export function measureLoudness(file) {
  const out = ffmpeg([
    '-i',
    file,
    '-af',
    `loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:print_format=json`,
    '-f',
    'null',
    '-',
  ]);
  const i = out.lastIndexOf('{');
  const end = i >= 0 ? out.indexOf('}', i) : -1;
  if (i < 0 || end < i) return null;
  try {
    const m = JSON.parse(out.slice(i, end + 1));
    return FIELD_MEASURE.every((k) => Number.isFinite(Number(m[k]))) ? m : null;
  } catch {
    return null;
  }
}

// Two-pass levelling to −19 LUFS and encoding to AAC 64 kb/s mono 24 kHz; writes atomically
export function encode(wav, target) {
  const m = measureLoudness(wav);
  const norm = m
    ? `loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
      `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
    : `loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=${TARGET_LRA}`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporaryFile = `${target}.${process.pid}.${Date.now()}.tmp.m4a`;
  try {
    // loudnorm works at 192 kHz inside, so the conversion to 24 kHz comes after it
    ffmpeg([
      '-i',
      wav,
      '-af',
      `${norm},aresample=24000`,
      '-ac',
      '1',
      '-c:a',
      'aac',
      '-b:a',
      '64k',
      '-movflags',
      '+faststart',
      temporaryFile,
    ]);
    fs.renameSync(temporaryFile, target);
  } catch (e) {
    fs.rmSync(temporaryFile, { force: true });
    throw e;
  }
}

function loadSamples(file, targetSampleRate = null) {
  const info = ffprobeJson(file, ['-select_streams', 'a:0', '-show_entries', 'stream=sample_rate']);
  const sampleRateHz = targetSampleRate || Number(info.streams?.[0]?.sample_rate) || 48000;
  const args = ['-i', file, '-ac', '1'];
  if (targetSampleRate) args.push('-ar', String(targetSampleRate));
  args.push('-f', 'f32le', 'pipe:1');
  const buf = ffmpeg(args, { encoding: null });
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return { samples: new Float32Array(ab), sampleRateHz };
}

// Measures the raw WAV before any processing: the real peak and clipping
export function analyzeRaw(wav) {
  const { samples, sampleRateHz } = loadSamples(wav);
  let tip = 0,
    trimmedSamples = 0,
    continuous = 0,
    maxConsecutive = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > tip) tip = a;
    if (a >= 0.995) {
      trimmedSamples++;
      continuous++;
      if (continuous > maxConsecutive) maxConsecutive = continuous;
    } else continuous = 0;
  }
  const peakDb = tip > 1e-9 ? 20 * Math.log10(tip) : -120;
  return {
    sampleRateHz,
    rawLength: sampleRateHz ? samples.length / sampleRateHz : 0,
    peakDb,
    trimmedSamples,
    maxConsecutive,
    overexposed: peakDb >= -0.3 && (trimmedSamples >= 3 || maxConsecutive >= 2),
  };
}

// Finds safe trim bounds on 10ms windows: first continuous speech, then it widens to quiet consonants and leaves a margin
export function findTrimBounds(samples, sampleRateHz) {
  const duration = sampleRateHz ? samples.length / sampleRateHz : 0;
  const step = Math.max(1, Math.round(sampleRateHz * 0.01)); // 10 ms
  const windowCount = Math.floor(samples.length / step);
  if (windowCount < 15) return { empty: true, duration };

  const db = new Float32Array(windowCount);
  let peakRmsDb = -120;
  for (let i = 0; i < windowCount; i++) {
    let s = 0;
    const basis = i * step;
    for (let j = 0; j < step; j++) {
      const v = samples[basis + j];
      s += v * v;
    }
    const rms = Math.sqrt(s / step);
    const toDb = rms > 1e-9 ? 20 * Math.log10(rms) : -120;
    db[i] = toDb;
    if (toDb > peakRmsDb) peakRmsDb = toDb;
  }
  if (peakRmsDb < -54) return { empty: true, duration, peakRmsDb };

  const sorted = Array.from(db).sort((a, b) => a - b);
  const p15 = sorted[Math.floor(windowCount * 0.15)];
  const sumDb = Math.min(p15, -50, peakRmsDb - 15);
  const coreThreshold = Math.max(-50, Math.min(-22, Math.max(sumDb + 12, peakRmsDb - 26)));

  // Continuous speech (at least 40 ms), so that a lone key click at the edge does not move the trim
  let first = -1,
    last = -1,
    stream = 0;
  for (let i = 0; i < windowCount; i++) {
    if (db[i] >= coreThreshold) {
      stream++;
      if (stream >= 4) {
        if (first < 0) first = i - 3;
        last = i;
      }
    } else stream = 0;
  }
  if (first < 0) {
    for (let i = 0; i < windowCount; i++) {
      if (db[i] >= coreThreshold) {
        if (first < 0) first = i;
        last = i;
      }
    }
  }
  if (first < 0) return { empty: true, duration, peakRmsDb, sumDb };

  // Widening to soft starts and ends of words (sibilants, breaths), at most 350 ms in front and 450 ms at the back
  const softThreshold = Math.max(-52, Math.min(coreThreshold - 6, sumDb + 5));
  let gap = 0;
  for (let i = first - 1; i >= Math.max(0, first - 35); i--) {
    if (db[i] >= softThreshold) {
      first = i;
      gap = 0;
    } else if (++gap > 2) break;
  }
  gap = 0;
  for (let i = last + 1; i <= Math.min(windowCount - 1, last + 45); i++) {
    if (db[i] >= softThreshold) {
      last = i;
      gap = 0;
    } else if (++gap > 3) break;
  }

  const activeLength = (last - first + 1) * 0.01;
  if (activeLength < 0.15) return { empty: true, duration, peakRmsDb, sumDb, activeLength };

  const from = Math.max(0, Math.round((first * 0.01 - 0.08) * 1000) / 1000);
  const to = Math.min(duration, Math.round(((last + 1) * 0.01 + 0.15) * 1000) / 1000);
  return { empty: false, from, to: to, activeLength, sumDb, peakRmsDb };
}

// Full processing of a live recording: analysis of the raw WAV, gentle cleaning, safe trimming of silence and shared encoding to −19 LUFS
export function processRecording(rawWav, targetM4a, { secondLimit = 0 } = {}) {
  const raw = analyzeRaw(rawWav);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-narration-'));
  try {
    const cleaned = path.join(tmp, 'cleaned.wav');
    ffmpeg(['-i', rawWav, '-af', CLEANUP_FILTER, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_f32le', cleaned]);
    const { samples, sampleRateHz } = loadSamples(cleaned, 48000);
    const bounds = findTrimBounds(samples, sampleRateHz);
    if (bounds.empty) {
      return {
        ok: false,
        empty: true,
        rawLength: raw.rawLength,
        duration: 0,
        trimFrom: 0,
        trimTo: 0,
        peakDb: raw.peakDb,
        lufs: null,
        truePeak: null,
        inputLufs: null,
        size: 0,
        warnings: [
          {
            code: 'empty',
            severity: 'error',
            text: 'The recording is empty or holds only silence. Check the microphone and try again.',
          },
        ],
      };
    }

    const trimLength = Math.max(0.1, bounds.to - bounds.from);
    const fadeIn = Math.min(0.015, trimLength * 0.15);
    const fadeOut = Math.min(0.03, trimLength * 0.2);
    const fadeOutOd = Math.max(0, trimLength - fadeOut);
    const trimmed = path.join(tmp, 'trimmed.wav');
    ffmpeg([
      '-i',
      cleaned,
      '-af',
      `atrim=start=${bounds.from.toFixed(3)}:end=${bounds.to.toFixed(3)},asetpts=PTS-STARTPTS,` +
        `afade=t=in:st=0:d=${fadeIn.toFixed(3)},afade=t=out:st=${fadeOutOd.toFixed(3)}:d=${fadeOut.toFixed(3)}`,
      '-ac',
      '1',
      '-ar',
      '48000',
      '-c:a',
      'pcm_f32le',
      trimmed,
    ]);

    const input = measureLoudness(trimmed);
    encode(trimmed, targetM4a);
    const output = measureLoudness(targetM4a);
    const duration = soundLength(targetM4a);
    const size = fs.statSync(targetM4a).size;
    const inputLufs = input ? Number(input.input_i) : null;
    const lufs = output ? Number(output.input_i) : null;
    const truePeak = output ? Number(output.input_tp) : null;

    const warnings = [];
    if (raw.overexposed) {
      warnings.push({
        code: 'overexposed',
        severity: 'warning',
        text: `The recording is clipped (peak ${raw.peakDb.toFixed(1)} dBFS, ${raw.trimmedSamples} clipped samples). Turn the input down or speak further from the microphone.`,
      });
    }
    if (raw.peakDb < -28 || (inputLufs !== null && inputLufs < -38)) {
      warnings.push({
        code: 'quiet',
        severity: 'warning',
        text: `The recording was too quiet (peak ${raw.peakDb.toFixed(1)} dBFS). Raising it to −19 LUFS may bring up noise, try speaking closer to the microphone.`,
      });
    }
    if (secondLimit > 0 && duration > secondLimit) {
      warnings.push({
        code: 'tooLong',
        severity: 'warning',
        text: `The recording (${duration.toFixed(1)} s) is longer than the subtitle on screen (${secondLimit.toFixed(1)} s), the film will cut off the end.`,
      });
    } else if (secondLimit > 0 && duration > secondLimit - VOICE_LEAD) {
      warnings.push({
        code: 'tooLong',
        severity: 'warning',
        text: `The recording (${duration.toFixed(1)} s) just fits the subtitle (${secondLimit.toFixed(1)} s; the voice starts with ${VOICE_LEAD.toFixed(1)} s of lead), the end may be cut off.`,
      });
    }

    return {
      ok: true,
      empty: false,
      rawLength: raw.rawLength,
      duration,
      trimFrom: bounds.from,
      trimTo: Math.max(0, raw.rawLength - bounds.to),
      peakDb: raw.peakDb,
      lufs,
      truePeak,
      inputLufs,
      size,
      warnings,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function loadNarration(folder = NARRATION_DIR) {
  const f = path.join(folder, 'narration.json');
  if (!fs.existsSync(f)) {
    return {
      note: 'Narration of the film subtitles. The files are made outside the build, see scripts/narration.mjs and scripts/record-narration.mjs.',
      rows: [],
    };
  }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

// Safely writes one recording in one language and changes only its line in narration.json; the other files stay as they are
export function saveRecordingToNarration({
  narrationPath = NARRATION_DIR,
  language,
  text,
  otherText = '',
  shot = '',
  sourceM4a,
  sourceType = 'author',
  defaultId = null,
}) {
  if (!LANGUAGES.includes(language)) throw Error(`unknown language: ${language}`);
  const cleanText = normalizePose(text);
  const cleanSpecies = normalizePose(otherText);
  if (!cleanText) throw Error('the text of a line must not be empty');
  const otherLang = LANGUAGES.find((j) => j != language);

  const narration = loadNarration(narrationPath);
  let row =
    (defaultId !== null ? narration.rows.find((r) => r.id == defaultId) : null) ||
    narration.rows.find((r) => r[language] == cleanText) ||
    (cleanSpecies ? narration.rows.find((r) => r[otherLang] == cleanSpecies) : null) ||
    (shot ? narration.rows.find((r) => r.shot == shot) : null);

  if (!row) {
    const nextId = narration.rows.reduce((m, r) => Math.max(m, r.id), -1) + 1;
    row = { id: defaultId !== null ? defaultId : nextId };
    narration.rows.push(row);
  }

  // Remember the sources of all languages present on the line (existing ones without a source field were synthetic)
  const sources = {};
  for (const j of LANGUAGES) {
    if (j == language) sources[j] = sourceType;
    else if (row[j]) sources[j] = recordingSource(row, j);
  }
  row[language] = cleanText;
  if (shot) row.shot = shot;
  row.source = sources;

  const target = path.join(narrationPath, ID_TO_FILE(language, row.id));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporarySound = `${target}.${process.pid}.${Date.now()}.tmp.m4a`;
  try {
    fs.copyFileSync(sourceM4a, temporarySound);
    fs.renameSync(temporarySound, target);
  } catch (e) {
    fs.rmSync(temporarySound, { force: true });
    throw e;
  }

  const jsonPath = path.join(narrationPath, 'narration.json');
  const temporaryJson = `${jsonPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(temporaryJson, JSON.stringify(narration, null, 1) + '\n');
    fs.renameSync(temporaryJson, jsonPath);
  } catch (e) {
    fs.rmSync(temporaryJson, { force: true });
    throw e;
  }
  return { row, file: target, narration };
}

// Batch conversion from a folder of WAV files (Colab output); does not delete the rest of data/narration/
if (path.resolve(process.argv[1] || '') == fileURLToPath(import.meta.url)) {
  const [, , input, attempt = 't0'] = process.argv;
  if (!input) {
    console.error('usage: node scripts/narration.mjs <folder with WAVs and lines.json> [attempt, default t0]');
    process.exit(1);
  }
  const rows = JSON.parse(fs.readFileSync(path.join(input, 'lines.json'), 'utf8'));
  const fileList = fs.readdirSync(input);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-batch-'));
  try {
    for (const r of rows) {
      for (const j of LANGUAGES) {
        if (!r[j]) continue;
        const title = fileList.find((f) =>
          new RegExp(`^film_${j}_${String(r.id).padStart(2, '0')}_[a-z]+_${attempt}\\.wav$`).test(f),
        );
        if (!title)
          throw Error(`missing recording for language ${j}, sentence ${r.id}, attempt ${attempt} in folder ${input}`);
        const finished = path.join(tmp, `${j}-${r.id}.m4a`);
        encode(path.join(input, title), finished);
        saveRecordingToNarration({
          narrationPath: NARRATION_DIR,
          language: j,
          text: r[j],
          otherText: r[LANGUAGES.find((x) => x != j)] || '',
          sourceM4a: finished,
          sourceType: 'synthetic',
          defaultId: r.id,
        });
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const narration = loadNarration(NARRATION_DIR);
  for (const j of LANGUAGES) {
    const rowsLang = narration.rows.filter((r) => r[j]);
    const size = rowsLang.reduce((s, r) => s + fs.statSync(path.join(NARRATION_DIR, ID_TO_FILE(j, r.id))).size, 0);
    console.log(`${j}: ${rowsLang.length} recordings, ${(size / 1e6).toFixed(2)} MB`);
  }
}
