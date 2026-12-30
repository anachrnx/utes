// Translates all shaders of the game from GLSL to WGSL without a browser: node tests/glsl-wgsl.mjs
// It watches that the translator (src/glsl-to-wgsl.js) does not refuse any and nothing of GLSL stays in the result. Whether the WGSL is valid
// only a browser can tell: tests/webgpu-pipelines.mjs and compare-renderers.mjs.
import { launchReef } from './live-reef.mjs';
const V = await launchReef(
  'state=0&days=60',
  `window.OUT_DIR=PROGRAMS.map((p,i)=>{const [v,f]=p.p.S||[];try{const x=glslToWgsl(v,f);return {i,vs:x.vs,fs:x.fs,sizeF:x.sizeF}}catch(e){return {i,error:e.message}}})`,
);
const LEFTOVERS = /\b(gl_\w+\s*\(|texture\s*\(|textureLod\s*\(|uniform\s+(high|medium|low)p|layout\s*\(|precision\s+|#version|discard\s*\()/;
const bad = V.filter((x) => x.error || !/@vertex/.test(x.vs) || (x.fs && !/@fragment/.test(x.fs)) || !(x.sizeF > 0) || LEFTOVERS.test(x.vs + (x.fs || '')));
for (const x of bad) console.log(`ERROR shader ${x.i}: ${x.error || (x.vs + (x.fs || '')).match(LEFTOVERS)?.[0] || 'incomplete result'}`);
const ok = !bad.length && V.length > 20;
console.log(`${ok ? 'ok   ' : 'ERROR'} translated ${V.length - bad.length} of ${V.length} programs`);
process.exit(ok ? 0 : 1);
