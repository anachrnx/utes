// Hlídá, že náhrada WebGL nad WebGPU (src/webgpu.js) umí každou funkci gl.*, kterou hra volá.
// Chybějící funkce se jinak projeví až ve chvíli, kdy na ni přijde řada, a pak přeruší každý snímek. node tests/webgpu-methods.mjs
import fs from 'fs';
// volají se jen ve větvi pro WebGL2 (podmínka na gl.jadro), v glsl-to-wgsl.js je gl jen místní Map
const JEN_WEBGL2 = ['getBufferSubData', 'readPixels', 'fenceSync', 'flush', 'clientWaitSync', 'deleteSync', 'getParameter'];
const zdroj = fs.readFileSync('src/webgpu.js', 'utf8'),
  chybi = [];
for (const f of fs.readdirSync('src').filter((f) => f.endsWith('.js') && f != 'webgpu.js' && f != 'gl.js' && f != 'glsl-to-wgsl.js')) {
  const s = fs.readFileSync('src/' + f, 'utf8');
  for (const [, m] of s.matchAll(/\bgl\.([a-z]\w*)\(/g))
    if (!JEN_WEBGL2.includes(m) && !new RegExp(`^\\s*${m}\\s*(:|\\(|,)`, 'm').test(zdroj) && !new RegExp(`\\.${m}\\s*=|[{,]\\s*${m}\\s*[:(,]`).test(zdroj)) chybi.push(`${f}: gl.${m}`);
}
const j = [...new Set(chybi)];
console.log(j.length ? 'CHYBA WebGPU neumí ' + j.join(', ') : 'ok    WebGPU umí všechny funkce gl, které hra volá');
process.exit(j.length ? 1 : 0);
