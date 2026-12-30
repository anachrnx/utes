// The reef in Safari in the iPhone Duo simulator; the simulator is always shut down afterwards. npm run sim:check
//   --hash=night          what to open after #  (--query=perf the same after ?)
//   --url=https://…       another address instead of the local web/
//   --video=8             also records 8 s of video besides the picture (converted by scripts/video.mjs)
//   --wait=25             how many seconds to wait after the page loads (with --url from opening it, 45 by default)   --out=folder   --device="iPhone Duo"
// The simulator is needed only for what WebKit from Playwright does not show: how Safari clips the page under its own bars.
// tests/webkit-viewports.mjs checks the sizes and the menu in a few seconds.
import { spawn, spawnSync, execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { server } from '../tests/browser-pool.mjs';
import { encode } from './video.mjs';
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=') || d,
  // directly, xcrun can hang
  SIMCTL = '/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl',
  OUT_DIR = path.resolve(o('out', 'tests/output')),
  VIDEO = Math.min(60, +o('video', 0)),
  sleeps = (s) => new Promise((r) => setTimeout(r, s * 1000)),
  sim = async (a, s = 60) => (await promisify(execFile)(SIMCTL, a, { timeout: s * 1000, maxBuffer: 1e7 })).stdout;
if (process.platform != 'darwin' || !fs.existsSync(SIMCTL)) {
  console.error('the simulator exists only on a Mac with Xcode');
  process.exit(1);
}

let udid = null,
  web = null,
  isRecording = null,
  watcher = null,
  cleanedUp = false;
// synchronous, so that it is done even when a signal ends the process
const cleanUp = () => {
  if (cleanedUp) return;
  cleanedUp = true;
  isRecording?.kill('SIGINT');
  if (udid) {
    const r = spawnSync(SIMCTL, ['shutdown', udid], { timeout: 60000, encoding: 'utf8' });
    console.log(r.status === 0 || /current state: Shutdown/.test(r.stderr || '') ? 'the simulator is shut down' : `the simulator did not shut down, shut it down with: ${SIMCTL} shutdown ${udid}`);
  }
  // the watchdog is not needed any more; if it stayed, it could shut down the simulator of another run
  try {
    if (watcher) process.kill(-watcher.pid, 'SIGKILL');
  } catch (e) {}
  web?.close();
};
for (const [s, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(s, () => (cleanUp(), process.exit(code)));
process.on('exit', cleanUp);

let code = 0;
try {
  const kind = o('device', 'iPhone Duo'),
    list = Object.values(JSON.parse(await sim(['list', 'devices', '-j'])).devices).flat(),
    z = list.find((d) => d.name == kind && d.isAvailable);
  if (!z) throw Error(`simulator "${kind}" is not here, there are: ${[...new Set(list.map((d) => d.name))].join(', ')}`);
  if (z.state != 'Shutdown') throw Error(`"${kind}" is already running (${z.state}): another thread is probably working with it. If not, shut it down with: ${SIMCTL} shutdown ${z.udid}`);
  let url = o('url');
  if (!url) {
    if (!fs.existsSync('web/index.html')) throw Error('web/ is missing, run npm run build');
    web = await server('web');
    url = `${web.url}/${o('query') ? '?' + o('query') : ''}${o('hash') ? '#' + o('hash') : ''}`;
  }
  udid = z.udid;
  // watchdog: shuts the simulator down even when somebody kills this process with SIGKILL
  watcher = spawn('/bin/sh', ['-c', `while kill -0 ${process.pid} 2>/dev/null; do sleep 2; done; exec "${SIMCTL}" shutdown ${udid}`], { detached: true, stdio: 'ignore' });
  watcher.unref();
  console.log(`starting ${kind}`);
  await sim(['bootstatus', udid, '-b'], 180);
  // right after the start the system still refuses addresses for a while
  for (let i = 1; ; i++)
    try {
      await sim(['openurl', udid, url]);
      break;
    } catch (e) {
      if (i == 10) throw e;
      await sleeps(3);
    }
  // after a cold start Safari can take half a minute to load: wait until it downloads all the data and then for the first picture
  if (web) {
    const ending = Date.now() + 120000;
    while (web.saw.n < 5 || Date.now() - web.saw.lastSeenAt < 3000) {
      if (Date.now() > ending) throw Error('Safari did not load the page within two minutes');
      await sleeps(0.5);
    }
  }
  await sleeps(+o('wait', web ? 25 : 45));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const image = path.join(OUT_DIR, 'sim.png');
  await sim(['io', udid, 'screenshot', '--display=1', image]);
  console.log(image);
  if (VIDEO) {
    const mov = path.join(OUT_DIR, 'sim.mov');
    isRecording = spawn(SIMCTL, ['io', udid, 'recordVideo', '--display=1', '--codec=h264', '--force', mov], { stdio: 'ignore' });
    const end = new Promise((r) => isRecording.on('close', r));
    await sleeps(VIDEO + 1);
    isRecording.kill('SIGINT'); // only then does simctl finish writing the file
    await Promise.race([end, sleeps(20)]);
    isRecording = null;
    console.log(encode(mov, path.join(OUT_DIR, 'sim.mp4'), { width: 720 }));
    fs.rmSync(mov);
  }
} catch (e) {
  console.error(e.message.split('\n')[0]);
  code = 1;
} finally {
  cleanUp();
}
process.exit(code);
