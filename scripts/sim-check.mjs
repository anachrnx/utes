// Útes v Safari v simulátoru iPhonu Duo; simulátor se po sobě vždycky vypne. npm run sim:check
//   --hash=noc            co otevřít za #  (--dotaz=vykon totéž za ?)
//   --url=https://…       jiná adresa místo místního web/
//   --video=8             kromě snímku nahraje 8 s videa (převod přes scripts/video.mjs)
//   --cekej=25            kolik vteřin počkat po načtení stránky (u --url od otevření, výchozí 45)   --out=složka   --zarizeni="iPhone Duo"
// Simulátor je potřeba jen na to, co WebKit z Playwrightu neukáže: jak Safari ořízne stránku pod vlastními lištami.
// Rozměry a menu zkontroluje za pár vteřin tests/webkit-viewports.mjs.
import { spawn, spawnSync, execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { server } from '../tests/browser-pool.mjs';
import { zakoduj } from './video.mjs';
const o = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=') || d,
  // přímo, xcrun se umí zaseknout
  SIMCTL = '/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl',
  VEN = path.resolve(o('out', 'tests/output')),
  VIDEO = Math.min(60, +o('video', 0)),
  spi = (s) => new Promise((r) => setTimeout(r, s * 1000)),
  sim = async (a, s = 60) => (await promisify(execFile)(SIMCTL, a, { timeout: s * 1000, maxBuffer: 1e7 })).stdout;
if (process.platform != 'darwin' || !fs.existsSync(SIMCTL)) {
  console.error('simulátor je jen na Macu s Xcode');
  process.exit(1);
}

let udid = null,
  web = null,
  nahrava = null,
  hlidka = null,
  uklizeno = false;
// synchronně, ať to stihne i při ukončení signálem
const uklid = () => {
  if (uklizeno) return;
  uklizeno = true;
  nahrava?.kill('SIGINT');
  if (udid) {
    const r = spawnSync(SIMCTL, ['shutdown', udid], { timeout: 60000, encoding: 'utf8' });
    console.log(r.status === 0 || /current state: Shutdown/.test(r.stderr || '') ? 'simulátor je vypnutý' : `simulátor se nevypnul, vypni ho: ${SIMCTL} shutdown ${udid}`);
  }
  // hlídka už není potřeba; kdyby zůstala, mohla by vypnout simulátor dalšímu běhu
  try {
    if (hlidka) process.kill(-hlidka.pid, 'SIGKILL');
  } catch (e) {}
  web?.zavri();
};
for (const [s, kod] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(s, () => (uklid(), process.exit(kod)));
process.on('exit', uklid);

let kod = 0;
try {
  const jm = o('zarizeni', 'iPhone Duo'),
    seznam = Object.values(JSON.parse(await sim(['list', 'devices', '-j'])).devices).flat(),
    z = seznam.find((d) => d.name == jm && d.isAvailable);
  if (!z) throw Error(`simulátor „${jm}“ tu není, jsou: ${[...new Set(seznam.map((d) => d.name))].join(', ')}`);
  if (z.state != 'Shutdown') throw Error(`„${jm}“ už běží (${z.state}): nejspíš s ním pracuje jiné vlákno. Když ne, vypni ho: ${SIMCTL} shutdown ${z.udid}`);
  let url = o('url');
  if (!url) {
    if (!fs.existsSync('web/index.html')) throw Error('chybí web/, spusť npm run build');
    web = await server('web');
    url = `${web.url}/${o('dotaz') ? '?' + o('dotaz') : ''}${o('hash') ? '#' + o('hash') : ''}`;
  }
  udid = z.udid;
  // hlídka: vypne simulátor, i když tenhle proces někdo zabije přes SIGKILL
  hlidka = spawn('/bin/sh', ['-c', `while kill -0 ${process.pid} 2>/dev/null; do sleep 2; done; exec "${SIMCTL}" shutdown ${udid}`], { detached: true, stdio: 'ignore' });
  hlidka.unref();
  console.log(`spouštím ${jm}`);
  await sim(['bootstatus', udid, '-b'], 180);
  // hned po startu systém adresy ještě chvíli odmítá
  for (let i = 1; ; i++)
    try {
      await sim(['openurl', udid, url]);
      break;
    } catch (e) {
      if (i == 10) throw e;
      await spi(3);
    }
  // po studeném startu Safari načítá i půl minuty: čeká se, až si stáhne všechna data, a pak ještě na první obraz
  if (web) {
    const kon = Date.now() + 120000;
    while (web.videl.n < 5 || Date.now() - web.videl.naposled < 3000) {
      if (Date.now() > kon) throw Error('Safari stránku do dvou minut nenačetlo');
      await spi(0.5);
    }
  }
  await spi(+o('cekej', web ? 25 : 45));
  fs.mkdirSync(VEN, { recursive: true });
  const obr = path.join(VEN, 'sim.png');
  await sim(['io', udid, 'screenshot', '--display=1', obr]);
  console.log(obr);
  if (VIDEO) {
    const mov = path.join(VEN, 'sim.mov');
    nahrava = spawn(SIMCTL, ['io', udid, 'recordVideo', '--display=1', '--codec=h264', '--force', mov], { stdio: 'ignore' });
    const konec = new Promise((r) => nahrava.on('close', r));
    await spi(VIDEO + 1);
    nahrava.kill('SIGINT'); // teprve potom simctl soubor dopíše
    await Promise.race([konec, spi(20)]);
    nahrava = null;
    console.log(zakoduj(mov, path.join(VEN, 'sim.mp4'), { sirka: 720 }));
    fs.rmSync(mov);
  }
} catch (e) {
  console.error(e.message.split('\n')[0]);
  kod = 1;
} finally {
  uklid();
}
process.exit(kod);
