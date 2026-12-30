// Local tool for recording the film narrator with your own voice (issue #117).
// Started with `just record` (or `node scripts/record-narration.mjs`).
// Listens only on 127.0.0.1, accepts writes only from its own page and is not part of the web build.
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import {
  ID_TO_FILE,
  LANGUAGES,
  LANGUAGE_LIMIT,
  NARRATION_DIR,
  filmReplicas,
  recordingSource,
} from './validate-narration.mjs';
import {
  TARGET_LUFS,
  VOICE_LEAD,
  soundLength,
  loadNarration,
  saveRecordingToNarration,
  processRecording,
} from './narration.mjs';

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPTS_DIR, '..');
const UI_FILE = path.join(SCRIPTS_DIR, 'record-narration-ui.html');
const MAX_BODY = 32 * 1024 * 1024; // 32 MB (~220 s mono 48 kHz 24-bit WAV)

// Permanent folder for raw (unprocessed) recordings outside the repository and worktree
export function defaultRawFolder() {
  if (process.env.UTES_NARRATION_RAW) return path.resolve(process.env.UTES_NARRATION_RAW);
  if (process.platform == 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'utes-narace');
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(xdg, 'utes-narace');
}

const WORKLET_JS = `class AudioCapture extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) {
      const copy = new Float32Array(ch.length);
      copy.set(ch);
      this.port.postMessage(copy.buffer, [copy.buffer]);
    }
    return true;
  }
}
registerProcessor('audio-capture', AudioCapture);
`;

const timestamp = (d = new Date()) =>
  d.getFullYear() +
  String(d.getMonth() + 1).padStart(2, '0') +
  String(d.getDate()).padStart(2, '0') +
  '-' +
  String(d.getHours()).padStart(2, '0') +
  String(d.getMinutes()).padStart(2, '0') +
  String(d.getSeconds()).padStart(2, '0');

function safeToken(accepted, expected) {
  if (typeof accepted != 'string') return false;
  const a = Buffer.from(accepted);
  const b = Buffer.from(expected);
  return a.length == b.length && crypto.timingSafeEqual(a, b);
}

// Supports HTTP Range (206 Partial Content), which Safari needs to play <audio>
function sendFileRange(req, res, filePath, contentType) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const { size } = fs.statSync(filePath);
  const headersMap = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const to = m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    if (from > to || from < 0 || from >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, {
      ...headersMap,
      'Content-Range': `bytes ${from}-${to}/${size}`,
      'Content-Length': to - from + 1,
    });
    fs.createReadStream(filePath, { start: from, end: to }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headersMap, 'Content-Length': size });
  fs.createReadStream(filePath).pipe(res);
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(Object.assign(Error('The file is too large.'), { status: 413 }));
        req.destroy();
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

// Puts together the current state of all lines from the film scripts and data/narration/narration.json
export function assembleState({ scriptsFile, narrationDir, rawDir, lengthCache = new Map() }) {
  const scripts = JSON.parse(fs.readFileSync(scriptsFile, 'utf8'));
  const replicas = filmReplicas(scripts);
  const narration = loadNarration(narrationDir);

  const readLength = (file) => {
    if (!fs.existsSync(file)) return null;
    const st = fs.statSync(file);
    const key = `${file}:${st.size}:${st.mtimeMs}`;
    if (lengthCache.has(key)) return lengthCache.get(key);
    const d = Math.round(soundLength(file) * 100) / 100;
    lengthCache.set(key, d);
    return d;
  };

  const usedRows = Object.fromEntries(LANGUAGES.map((j) => [j, new Set()]));
  const exactTexts = Object.fromEntries(LANGUAGES.map((j) => [j, new Set(replicas.map((r) => r[j]).filter(Boolean))]));

  const items = replicas.map((rep, index) => {
    const states = {};
    for (const j of LANGUAGES) {
      const otherLang = LANGUAGES.find((x) => x != j);
      const exact = narration.rows.find((r) => r[j] == rep[j]);
      if (exact) {
        usedRows[j].add(exact.id);
        const f = path.join(narrationDir, ID_TO_FILE(j, exact.id));
        const exists = fs.existsSync(f);
        states[j] = exists
          ? {
              state: recordingSource(exact, j) == 'author' ? 'author' : 'synthetic',
              id: exact.id,
              size: fs.statSync(f).size,
              duration: readLength(f),
              source: recordingSource(exact, j),
            }
          : { state: 'missing' };
        continue;
      }

      // A line that belongs to the same film line (through the other language or the same shot), but its text has changed
      const changed = narration.rows.find(
        (r) =>
          r[j] &&
          !exactTexts[j].has(r[j]) &&
          ((rep[otherLang] && r[otherLang] == rep[otherLang]) || (r.shot && r.shot == rep.shotKey)),
      );
      if (changed) {
        usedRows[j].add(changed.id);
        const f = path.join(narrationDir, ID_TO_FILE(j, changed.id));
        states[j] = fs.existsSync(f)
          ? {
              state: 'changed',
              id: changed.id,
              oldText: changed[j],
              oldSource: recordingSource(changed, j),
              size: fs.statSync(f).size,
              duration: readLength(f),
            }
          : { state: 'missing' };
        continue;
      }
      states[j] = { state: 'missing' };
    }
    return { index, ...rep, states };
  });

  // Recordings in narration.json that no longer belong to any line of the film (e.g. the old 09 and 12)
  const orphaned = Object.fromEntries(
    LANGUAGES.map((j) => [
      j,
      narration.rows
        .filter((r) => r[j] && !usedRows[j].has(r.id))
        .map((r) => {
          const f = path.join(narrationDir, ID_TO_FILE(j, r.id));
          return {
            id: r.id,
            text: r[j],
            source: recordingSource(r, j),
            size: fs.existsSync(f) ? fs.statSync(f).size : 0,
            duration: readLength(f),
          };
        }),
    ]),
  );

  const summary = Object.fromEntries(
    LANGUAGES.map((j) => {
      const counts = { author: 0, synthetic: 0, changed: 0, missing: 0, total: items.length };
      for (const p of items) counts[p.states[j].state]++;
      const byteCount = narration.rows
        .filter((r) => r[j])
        .reduce((s, r) => {
          const f = path.join(narrationDir, ID_TO_FILE(j, r.id));
          return s + (fs.existsSync(f) ? fs.statSync(f).size : 0);
        }, 0);
      return [j, { ...counts, byteCount, byteLimit: LANGUAGE_LIMIT, orphanCount: orphaned[j].length }];
    }),
  );

  return {
    targetLufs: TARGET_LUFS,
    voiceLead: VOICE_LEAD,
    rawFolder: rawDir,
    narrationFolder: narrationDir,
    summary,
    replicas: items,
    orphaned,
  };
}

export async function startServer({
  port = 4177,
  narrationDir = path.join(ROOT, NARRATION_DIR),
  scriptsFile = path.join(ROOT, 'data/film-scripts.json'),
  rawDir = defaultRawFolder(),
} = {}) {
  const token = crypto.randomBytes(24).toString('hex');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-recorder-'));
  const previews = new Map();
  const lengthCache = new Map();
  let realPort = port;

  const deletePreview = (id) => {
    const n = previews.get(id);
    if (!n) return;
    previews.delete(id);
    fs.rmSync(n.rawWav, { force: true });
    fs.rmSync(n.readyM4a, { force: true });
  };

  const checkWrite = (req) => {
    const expectedHost = `127.0.0.1:${realPort}`;
    const expectedOrigin = `http://${expectedHost}`;
    if (req.headers.host !== expectedHost) return 'invalid Host header';
    if (req.headers.origin !== expectedOrigin) return 'the request does not come from the local page of the tool';
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && sfs !== 'same-origin') return 'foreign origin of the request';
    if (!safeToken(req.headers['x-recorder-token'], token)) return 'the verification token is missing or does not match';
    return null;
  };

  const json = (res, code, data) => {
    const buf = Buffer.from(JSON.stringify(data));
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': buf.length,
    });
    res.end(buf);
  };

  const server = http.createServer(async (req, res) => {
    try {
      const expectedHost = `127.0.0.1:${realPort}`;
      if (req.headers.host && req.headers.host !== expectedHost) {
        return json(res, 403, { error: 'Access only through 127.0.0.1.' });
      }
      const url = new URL(req.url, `http://${expectedHost}`);
      const p = url.pathname;

      if (req.method == 'GET' && p == '/') {
        const html = fs.readFileSync(UI_FILE, 'utf8').replace('__RECORDER_TOKEN__', token);
        const buf = Buffer.from(html);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy':
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'",
          'Content-Length': buf.length,
        });
        return res.end(buf);
      }

      if (req.method == 'GET' && p == '/worklet.js') {
        const buf = Buffer.from(WORKLET_JS);
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Length': buf.length,
        });
        return res.end(buf);
      }

      if (req.method == 'GET' && p == '/api/state') {
        return json(res, 200, assembleState({ scriptsFile, narrationDir, rawDir, lengthCache }));
      }

      const audioMatch = /^\/api\/audio\/(cs|en)\/(\d+)$/.exec(p);
      if (req.method == 'GET' && audioMatch) {
        const [, language, pageId] = audioMatch;
        const filePath = path.join(narrationDir, ID_TO_FILE(language, Number(pageId)));
        return sendFileRange(req, res, filePath, 'audio/mp4');
      }

      const previewAudioMatch = /^\/api\/preview\/([0-9a-f]{16,32})\/(finished|raw)$/.exec(p);
      if (req.method == 'GET' && previewAudioMatch) {
        const [, id, kind] = previewAudioMatch;
        const recording = previews.get(id);
        if (!recording) return json(res, 404, { error: 'The preview no longer exists.' });
        return sendFileRange(
          req,
          res,
          kind == 'finished' ? recording.readyM4a : recording.rawWav,
          kind == 'finished' ? 'audio/mp4' : 'audio/wav',
        );
      }

      if (req.method == 'POST' && p == '/api/preview') {
        const block = checkWrite(req);
        if (block) return json(res, 403, { error: block });
        const language = url.searchParams.get('language');
        const index = Number(url.searchParams.get('index'));
        if (!LANGUAGES.includes(language) || !Number.isInteger(index) || index < 0)
          return json(res, 400, { error: 'Invalid language or line number.' });

        const state = assembleState({ scriptsFile, narrationDir, rawDir, lengthCache });
        const replica = state.replicas[index];
        if (!replica) return json(res, 404, { error: 'The line does not exist.' });

        const body = await readBody(req);
        if (body.length < 44 || body.toString('ascii', 0, 4) != 'RIFF' || body.toString('ascii', 8, 12) != 'WAVE')
          return json(res, 400, { error: 'A lossless WAV file is expected.' });

        const previewId = crypto.randomBytes(12).toString('hex');
        const rawWav = path.join(tmpDir, `${previewId}.wav`);
        const readyM4a = path.join(tmpDir, `${previewId}.m4a`);
        fs.writeFileSync(rawWav, body);

        const result = processRecording(rawWav, readyM4a, { secondLimit: replica.lasting });
        if (!result.ok) {
          fs.rmSync(rawWav, { force: true });
          fs.rmSync(readyM4a, { force: true });
          return json(res, 200, { previewId: null, ...result });
        }

        // Clean up older previews of the same line, with a limit of 12 temporary previews in total
        for (const [k, v] of previews) {
          if (v.language == language && v.index == index) deletePreview(k);
        }
        while (previews.size >= 12) deletePreview(previews.keys().next().value);

        previews.set(previewId, { previewId, language, index, replica, rawWav, readyM4a, result });
        return json(res, 200, {
          previewId,
          ...result,
          urlReady: `/api/preview/${previewId}/finished`,
          urlRaw: `/api/preview/${previewId}/raw`,
        });
      }

      if (req.method == 'POST' && p == '/api/save') {
        const block = checkWrite(req);
        if (block) return json(res, 403, { error: block });
        const { previewId } = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
        const recording = previews.get(previewId);
        if (!recording) return json(res, 404, { error: 'The preview to save was not found. Record the line again.' });
        if (!recording.result.ok || recording.result.empty)
          return json(res, 400, { error: 'An empty recording cannot be saved.' });

        const otherLang = LANGUAGES.find((x) => x != recording.language);
        const savedState = saveRecordingToNarration({
          narrationPath: narrationDir,
          language: recording.language,
          text: recording.replica[recording.language],
          otherText: recording.replica[otherLang],
          shot: recording.replica.shotKey,
          sourceM4a: recording.readyM4a,
          sourceType: 'author',
        });

        // Keep the raw unprocessed WAV outside the repository under a unique name so that it is never overwritten
        const safeShot = (recording.replica.shotKey || `r${recording.index}`).replace(/[^a-z0-9_.-]/gi, '_');
        const rawLangDir = path.join(rawDir, recording.language);
        fs.mkdirSync(rawLangDir, { recursive: true });
        const rawName = `${String(savedState.row.id).padStart(2, '0')}-${safeShot}-${timestamp()}.wav`;
        let rawTarget = path.join(rawLangDir, rawName);
        if (fs.existsSync(rawTarget)) {
          rawTarget = path.join(
            rawLangDir,
            `${String(savedState.row.id).padStart(2, '0')}-${safeShot}-${timestamp()}-${crypto.randomBytes(2).toString('hex')}.wav`,
          );
        }
        fs.copyFileSync(recording.rawWav, rawTarget);
        fs.appendFileSync(
          path.join(rawDir, 'overview.jsonl'),
          JSON.stringify({
            time: new Date().toISOString(),
            language: recording.language,
            id: savedState.row.id,
            shot: recording.replica.shotKey,
            text: recording.replica[recording.language],
            rawFile: rawTarget,
            readyFile: path.relative(ROOT, savedState.file),
            duration: recording.result.duration,
            lufs: recording.result.lufs,
          }) + '\n',
        );

        deletePreview(previewId);
        return json(res, 200, {
          ok: true,
          id: savedState.row.id,
          file: savedState.file,
          rawFile: rawTarget,
          state: assembleState({ scriptsFile, narrationDir, rawDir, lengthCache }),
        });
      }

      if (req.method == 'POST' && p == '/api/discard') {
        const block = checkWrite(req);
        if (block) return json(res, 403, { error: block });
        const { previewId } = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
        deletePreview(previewId);
        return json(res, 200, { ok: true });
      }

      json(res, 404, { error: 'Unknown path.' });
    } catch (e) {
      json(res, e.status || 500, { error: e.message || String(e) });
    }
  });

  const listenOn = (targetPort) =>
    new Promise((resolve, reject) => {
      const onFailure = (err) => {
        server.off('listening', toStart);
        reject(err);
      };
      const toStart = () => {
        server.off('error', onFailure);
        resolve(server.address().port);
      };
      server.once('error', onFailure);
      server.once('listening', toStart);
      server.listen(targetPort, '127.0.0.1');
    });

  try {
    realPort = await listenOn(port);
  } catch (e) {
    if (e.code == 'EADDRINUSE' && port !== 0) realPort = await listenOn(0);
    else throw e;
  }

  const close = () =>
    new Promise((resolve) => {
      for (const k of [...previews.keys()]) deletePreview(k);
      fs.rmSync(tmpDir, { recursive: true, force: true });
      server.close(() => resolve());
    });

  return {
    server,
    port: realPort,
    url: `http://127.0.0.1:${realPort}/`,
    token,
    rawDir,
    narrationDir,
    close,
  };
}

function openBrowser(url) {
  const command = process.platform == 'darwin' ? 'open' : process.platform == 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform == 'win32' ? ['/c', 'start', '', url] : [url];
  const p = spawn(command, args, { stdio: 'ignore', detached: true });
  p.unref();
}

// Start from the command line: `just record` or `node scripts/record-narration.mjs [--no-open] [--port N]`
if (path.resolve(process.argv[1] || '') == fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let port = 4177,
    openLabel = !process.env.NO_OPEN,
    narrationDir = path.join(ROOT, NARRATION_DIR),
    scriptsFile = path.join(ROOT, 'data/film-scripts.json'),
    rawDir = defaultRawFolder();

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a == '--no-open') openLabel = false;
    else if (a == '--port') port = Number(args[++i]);
    else if (a == '--narration-dir') narrationDir = path.resolve(args[++i]);
    else if (a == '--scripts-file') scriptsFile = path.resolve(args[++i]);
    else if (a == '--raw-dir') rawDir = path.resolve(args[++i]);
    else if (a == '--help' || a == '-h') {
      console.log(
        'usage: just record  (or node scripts/record-narration.mjs [--no-open] [--port N] [--narration-dir path] [--raw-dir path])',
      );
      process.exit(0);
    } else {
      console.error('unknown option:', a);
      process.exit(1);
    }
  }

  const run = await startServer({ port, narrationDir, scriptsFile, rawDir });
  console.log(`Narrator recording runs at ${run.url}`);
  console.log(`Raw recordings are saved to: ${run.rawDir}`);
  console.log('Stop it with Ctrl+C.');
  if (openLabel) openBrowser(run.url);

  const end = async () => {
    await run.close();
    process.exit(0);
  };
  process.on('SIGINT', end);
  process.on('SIGTERM', end);
}
