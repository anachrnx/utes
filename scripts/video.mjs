// Video na Macu vždy přes hardwarový kodér, jinde přes procesor: node scripts/video.mjs <vstup> <výstup.mp4> [--fps=30] [--sirka=1080]
// Vstup je video, nebo snímky jako film-%04d.png. Před kódováním celého filmu nejdřív npm run film:storyboard.
import { spawnSync } from 'child_process';
let vybrany = null;
// přepínače kodéru pro ffmpeg; libx264 jen mimo Mac, na Macu by kódování na procesoru trvalo dlouho a topilo
export function kodek({ kvalita = 65 } = {}) {
  if (vybrany === null) {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
    if (r.error) throw Error('chybí ffmpeg');
    vybrany = process.platform == 'darwin' ? 'h264_videotoolbox' : 'libx264';
    if (!r.stdout.includes(vybrany)) {
      const chybi = vybrany;
      vybrany = null;
      throw Error(`tenhle ffmpeg neumí ${chybi}, nainstaluj úplný (brew install ffmpeg)`);
    }
  }
  return vybrany == 'libx264' ? ['-c:v', 'libx264', '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p'] : ['-c:v', vybrany, '-q:v', String(kvalita), '-pix_fmt', 'yuv420p'];
}
export function zakoduj(vstup, vystup, { fps = 30, sirka = 0 } = {}) {
  const snimky = /%\d*d/.test(vstup),
    r = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', ...(snimky ? ['-framerate', String(fps)] : []), '-i', vstup, '-vf', sirka ? `scale=${sirka}:-2` : 'crop=trunc(iw/2)*2:trunc(ih/2)*2', ...kodek(), '-movflags', '+faststart', vystup],
      { encoding: 'utf8' },
    );
  if (r.error || r.status !== 0) throw Error('ffmpeg selhal: ' + (r.error?.message || r.signal || '') + (r.stderr || '').slice(-400));
  return vystup;
}
if (import.meta.main) {
  const A = process.argv.slice(2),
    [vstup, vystup] = A.filter((a) => !a.startsWith('--')),
    o = (k) => +(A.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || undefined;
  if (!vystup) {
    console.error('node scripts/video.mjs <vstup> <výstup.mp4> [--fps=30] [--sirka=1080]');
    process.exit(1);
  }
  const z = Date.now();
  zakoduj(vstup, vystup, { fps: o('fps'), sirka: o('sirka') });
  console.log(`${vystup} (${kodek()[1]}, ${((Date.now() - z) / 1000).toFixed(1)} s)`);
}
