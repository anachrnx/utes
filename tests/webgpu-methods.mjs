// Watches that the WebGL replacement over WebGPU (src/webgpu.js) knows every gl.* function the game calls.
// A missing function otherwise shows only when its turn comes, and then it breaks every frame. node tests/webgpu-methods.mjs
import fs from 'fs';
// called only in the branch for WebGL2 (a condition on gl.engine), in glsl-to-wgsl.js gl is only a local Map
const WEBGL2_ONLY = ['getBufferSubData', 'readPixels', 'fenceSync', 'flush', 'clientWaitSync', 'deleteSync', 'getParameter'];
const source = fs.readFileSync('src/webgpu.js', 'utf8'),
  missing = [];
for (const f of fs.readdirSync('src').filter((f) => f.endsWith('.js') && f != 'webgpu.js' && f != 'gl.js' && f != 'glsl-to-wgsl.js')) {
  const s = fs.readFileSync('src/' + f, 'utf8');
  for (const [, m] of s.matchAll(/\bgl\.([a-z]\w*)\(/g))
    if (!WEBGL2_ONLY.includes(m) && !new RegExp(`^\\s*${m}\\s*(:|\\(|,)`, 'm').test(source) && !new RegExp(`\\.${m}\\s*=|[{,]\\s*${m}\\s*[:(,]`).test(source)) missing.push(`${f}: gl.${m}`);
}
const j = [...new Set(missing)];
console.log(j.length ? 'ERROR WebGPU does not know ' + j.join(', ') : 'ok    WebGPU knows all gl functions the game calls');
process.exit(j.length ? 1 : 0);
