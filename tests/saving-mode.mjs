// Checks when and how the picture is reduced: node tests/saving-mode.mjs
// It runs the real src/saving-mode.js and the smoothness watch from src/life.js without a browser, on made-up frame lengths.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/'),
  readSaved = (f) => fs.readFileSync(SRC + f, 'utf8'),
  lifeOf = readSaved('life.js'),
  from = lifeOf.indexOf('// ---- smoothness:'),
  needState = lifeOf.indexOf('// ---- main loop');
if (from < 0 || needState < from) throw Error('src/life.js has changed: the smoothness watch is missing');
const open = ({ phone = true, choice = '', url = '', width = 669, storedMemory = {} } = {}) => {
  if (choice) storedMemory['utes-panel'] = JSON.stringify({ saving: choice });
  const localStorage = {
    getItem: (k) => storedMemory[k] ?? null,
    setItem: (k, v) => (storedMemory[k] = String(v)),
    removeItem: (k) => delete storedMemory[k],
  };
  return new Function(
    'localStorage',
    'IS_IPHONE',
    'location',
    'PL',
    `let RES_SCALE=0,RESOLUTION_FIXED=0,FPS=0,motionActive=false,dr=null,workNow=null,wanted=null,lastInputT=0;
    const IS_ANDROID=false,IS_IPAD=false,devicePixelRatio=3,SKINS_LATER=[],H=new Map(),calculate=()=>{},
    document={hidden:false},clampTo=(a,b,x)=>Math.max(a,Math.min(b,x));
    ${readSaved('saving-mode.js')};
    ${lifeOf.slice(from, needState)};
    return {watchIt,PL,moves:(x)=>(motionActive=x),state:()=>({mode:MODE.kind,resolutionLevel:measuredIdx,scale:RES_SCALE,SAVING,degrees:MODE.S})}`,
  )(localStorage, phone, { search: url }, { vw: width });
};
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what === '' ? '' : ': ' + what}`);
  if (!ok) errorCount++;
};
// s seconds of frames, f(i) is the length of the i-th in ms; returns after how many seconds the step first changed
const without = (u, s, f) => {
  const s0 = u.state().resolutionLevel;
  let change = 0;
  for (let i = 0, t = 0; t < s * 1000; i++) {
    const d = f(i);
    t += d;
    u.watchIt(d);
    if (!change && u.state().resolutionLevel != s0) change = t / 1000;
  }
  return change;
};
const smoothly = () => 1000 / 60,
  safari = (i) => (i % 3 ? 14 : 22), // jitter of Safari at 60 Hz
  mild = (i) => (i % 4 ? 1000 / 60 : 100 / 3), // every fourth frame dropped
  strong = () => 100 / 3;
const description = (u) =>
  `${u.state().mode}, step ${u.state().resolutionLevel}, resolution ${u.state().scale.toFixed(2)}`;
{
  const u = open();
  over('a phone starts in the automatic mode at full resolution', u.state().mode == 'auto' && u.state().scale == 0.8);
  const { halved, lookout, everyOther, textures, density, calmFps } = u.state().SAVING;
  over(
    'and without a single visible saving',
    !halved && lookout == 1 && everyOther == 1 && textures == 1 && !density && !calmFps,
  );
  without(u, 600, smoothly);
  without(u, 600, safari);
  over('a phone that keeps up stays at the full picture', u.state().resolutionLevel == 0, description(u));
  without(u, 300, (i) => (i % 900 == 400 ? 302 : i % 100 == 7 ? 39 : 1000 / 60));
  over('single freezes do not change the picture', u.state().resolutionLevel == 0, description(u));
}
{
  const storedMemory = {},
    u = open({ storedMemory }),
    z = without(u, 5, mild);
  over('dropped frames take something away within 4 seconds', z > 0 && z < 4, `${z.toFixed(1)} s, ${description(u)}`);
  over('the first step does not change the resolution', u.state().resolutionLevel == 1 && u.state().scale == 0.8);
  without(u, 30, smoothly);
  over('the step is remembered', open({ storedMemory }).state().resolutionLevel == 1);
  over('the other display has its own', open({ storedMemory, width: 380 }).state().resolutionLevel == 0);
  over('full quality does not follow it', open({ storedMemory, choice: '0' }).state().scale == 0.8);
  without(u, 300, smoothly);
  over('after minutes of calm the picture improves again', u.state().resolutionLevel == 0, description(u));
}
{
  const u = open();
  without(u, 5, strong);
  over('with a large delay it goes down two steps at once', u.state().resolutionLevel >= 2, description(u));
}
{
  const u = open();
  u.moves(true);
  without(u, 60, strong);
  over('nothing changes while moving', u.state().resolutionLevel == 0);
}
for (const s of open().state().degrees)
  over('a step does not touch textures', s.textures == 1, `resolution ${s.scale}`);
{
  const u = open({ choice: '1' }),
    r = u.state().SAVING;
  over(
    'Saving turns everything on at once',
    r.halved && r.textures < 1 && r.farStep > 1 && u.state().scale == 0.5,
    description(u),
  );
}
over('a computer has full quality', open({ phone: false }).state().mode == 'full');
over('?saving=auto tries a phone on a computer', open({ phone: false, url: '?saving=auto' }).state().mode == 'auto');
over('Full quality holds on a phone too', open({ choice: '0' }).state().mode == 'full');
process.exit(errorCount ? 1 : 0);
