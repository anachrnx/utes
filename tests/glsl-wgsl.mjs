// Přeloží všechny shadery hry z GLSL do WGSL bez prohlížeče: node tests/glsl-wgsl.mjs
// Hlídá, že překladač (src/glsl-to-wgsl.js) žádný neodmítne a nic z GLSL ve výsledku nezbude. Jestli je WGSL platné,
// řekne až prohlížeč: tests/webgpu-pipelines.mjs a compare-renderers.mjs.
import { spustUtes } from './live-reef.mjs';
const V = await spustUtes(
  'stav=0&dni=60',
  `window.VEN=PROGRAMY.map((p,i)=>{const [v,f]=p.p.S||[];try{const x=glslNaWgsl(v,f);return {i,vs:x.vs,fs:x.fs,vel:x.vel}}catch(e){return {i,chyba:e.message}}})`,
);
const ZBYTKY = /\b(gl_\w+\s*\(|texture\s*\(|textureLod\s*\(|uniform\s+(high|medium|low)p|layout\s*\(|precision\s+|#version|discard\s*\()/;
const zle = V.filter((x) => x.chyba || !/@vertex/.test(x.vs) || (x.fs && !/@fragment/.test(x.fs)) || !(x.vel > 0) || ZBYTKY.test(x.vs + (x.fs || '')));
for (const x of zle) console.log(`CHYBA shader ${x.i}: ${x.chyba || (x.vs + (x.fs || '')).match(ZBYTKY)?.[0] || 'neúplný výsledek'}`);
const ok = !zle.length && V.length > 20;
console.log(`${ok ? 'ok   ' : 'CHYBA'} přeloženo ${V.length - zle.length} z ${V.length} programů`);
process.exit(ok ? 0 : 1);
