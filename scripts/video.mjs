// Video on a Mac always through the hardware encoder, elsewhere on the processor: node scripts/video.mjs <input> <output.mp4> [--fps=30] [--width=1080]
// The input is a video, or frames such as film-%04d.png. Before encoding the whole film first run npm run film:storyboard.
import { spawnSync } from 'child_process';
let chosen = null;
// encoder options for ffmpeg; libx264 only outside a Mac, encoding on the processor there would take long and heat it up
export function codec({ qualityName = 65 } = {}) {
  if (chosen === null) {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
    if (r.error) throw Error('ffmpeg is missing');
    chosen = process.platform == 'darwin' ? 'h264_videotoolbox' : 'libx264';
    if (!r.stdout.includes(chosen)) {
      const missing = chosen;
      chosen = null;
      throw Error(`this ffmpeg cannot do ${missing}, install the full one (brew install ffmpeg)`);
    }
  }
  return chosen == 'libx264' ? ['-c:v', 'libx264', '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p'] : ['-c:v', chosen, '-q:v', String(qualityName), '-pix_fmt', 'yuv420p'];
}
export function encode(input, output, { fps = 30, width = 0 } = {}) {
  const frameShots = /%\d*d/.test(input),
    r = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', ...(frameShots ? ['-framerate', String(fps)] : []), '-i', input, '-vf', width ? `scale=${width}:-2` : 'crop=trunc(iw/2)*2:trunc(ih/2)*2', ...codec(), '-movflags', '+faststart', output],
      { encoding: 'utf8' },
    );
  if (r.error || r.status !== 0) throw Error('ffmpeg failed: ' + (r.error?.message || r.signal || '') + (r.stderr || '').slice(-400));
  return output;
}
if (import.meta.main) {
  const A = process.argv.slice(2),
    [input, output] = A.filter((a) => !a.startsWith('--')),
    o = (k) => +(A.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || undefined;
  if (!output) {
    console.error('node scripts/video.mjs <input> <output.mp4> [--fps=30] [--width=1080]');
    process.exit(1);
  }
  const z = Date.now();
  encode(input, output, { fps: o('fps'), width: o('width') });
  console.log(`${output} (${codec()[1]}, ${((Date.now() - z) / 1000).toFixed(1)} s)`);
}
