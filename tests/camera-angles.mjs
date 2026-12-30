// Free camera at ±45° at several depths and distances (#52): node tests/camera-angles.mjs (needs Playwright and npm run build)
// The test colours in the shaders what the player must not see: purple for places without a finished picture, green for the core of the reef dissolved into the water.
// Then it turns and zooms in and out with real keys and the wheel with ctrl and counts the coloured pixels.
import fs from 'fs';
import http from 'http';
import { chromium } from './browser-pool.mjs';
import { PREP } from './compare-renderers.mjs';
const PHOTOS = process.env.PHOTOS; // a folder for pictures without colouring, to be checked by eye
let S = fs.readFileSync(process.env.PAGE || 'utes-web.html', 'utf8');
const swapIn = (a, b) => {
  if (!S.includes(a)) throw Error('the build has changed: ' + a);
  S = S.replace(a, b);
};
if (!PHOTOS) {
  swapIn('float st=1.,lo=max(1.1,', 'float without=0.;float st=1.,lo=max(1.1,');
  swapIn('rgb*wb,f);', 'rgb*wb,f);without=1.-f;');
  swapIn('o=vec4(c+n/255.,uAl);', 'o=vec4(without>.5?vec3(1.,0.,1.):c+n/255.,uAl);');
  swapIn('float k=min(1.,ds/.45);', 'float k=min(1.,ds/.45);if(k>.5&&P.x<25.&&P.z>-150.){o0=vec4(0.,30.,0.,1.);o1=vec4(0.);return;}');
}
swapIn(
  'requestAnimationFrame(mainLoop)})</script>',
  `window.__k=()=>{
    renderFrame(0);
    const c=document.createElement('canvas'),v=layers();
    c.width=cv.width;c.height=cv.height;
    const x=c.getContext('2d');
    x.drawImage(cv,0,0);
    const d=x.getImageData(0,0,c.width,c.height).data;
    let f=0,z=0;
    for(let i=0;i<d.length;i+=4){
      if(d[i]>180&&d[i+2]>180&&d[i+1]<90)f++;
      if(d[i+1]>235&&d[i+1]-d[i]>40&&d[i+1]-d[i+2]>35)z++;
    }
    const n=d.length/400;
    return{f:f/n,z:z/n,d:FREE_DIST||79,u:Math.asin(__angle())*57.3,calm:!motionActive&&v.length==1};
  };window.__angle=()=>{const a=IVP,p=(z)=>{const w=a[11]*z+a[15];return[(a[8]*z+a[12])/w,(a[10]*z+a[14])/w]},[m,n]=[p(-1),p(.9)],l=Math.hypot(m[0]-n[0],m[1]-n[1]);return(m[0]-n[0])/l};` +
    'requestAnimationFrame(mainLoop)})</script>',
);
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? S : '');
});
await new Promise((r) => srv.listen(0, r));
let errorCount = 0;
const over = (kind, ok, what) => {
  if (!ok) errorCount++;
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}: ${what}`);
};
const b = await chromium.launch({ args: PREP });
const page = async ([w, h, depth]) => {
  const p = await b.newPage({ viewport: { width: w, height: h } }),
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/?webgl#t=20&state=0&days=60&panel=1&scale=1&without=fish0&at=0,${depth}`);
  await p.waitForFunction(() => window.__k, null, { polling: 200 });
  await p.waitForTimeout(800);
  await p.mouse.move(w / 2, h / 2);
  const zoom = async (dy) => {
      await p.keyboard.down('Control');
      for (let i = 0; i < 12; i++) await p.mouse.wheel(0, dy);
      await p.keyboard.up('Control');
    },
    // waits until the camera arrives and the picture is finished; a stuck camera runs out of time
    calm = async () => {
      let k;
      for (let i = 0; i < 40; i++) {
        await p.waitForTimeout(150);
        if ((k = await p.evaluate(() => __k())).calm) break;
      }
      return k;
    },
    rotateTo = async (kl, n) => {
      for (let i = 0; i < n; i++) await p.keyboard.press(kl);
    };
  for (const [kind, dy, limit] of [['default distance', 0, (d) => d < 100], ['close up', -14, (d) => d < 60], ['whole reef', 40, (d) => d > 200]]) {
    if (dy) {
      // it zooms in straight on, from the side the rock would stop the camera
      await rotateTo('ArrowLeft', 22);
      await zoom(dy);
    }
    for (const [s, kl] of [[-1, 'ArrowLeft'], [1, 'ArrowRight']]) {
      await rotateTo(kl, 50);
      const k = await calm(),
        where = `${w}×${h}, depth ${depth}, ${kind}, ${s * 45}°`;
      if (PHOTOS) await p.screenshot({ path: `${PHOTOS}/${w}_${depth}_${dy}_${s}.jpg`, type: 'jpeg', quality: 80 });
      over(where, k.calm && limit(k.d) && Math.abs(k.u - s * 45) < 2 && k.f < 0.3 && k.z < 0.1,
        `${k.d.toFixed(0)} cm, ${k.u.toFixed(0)}°, without a picture ${k.f.toFixed(2)} %, dissolved ${k.z.toFixed(2)} %${k.calm ? '' : ', did not arrive'}`);
    }
  }
  if (ch.length) over(`${w}×${h}, depth ${depth}, errors on the page`, false, ch[0]);
  await p.close();
};
try {
  const P = process.env.ONLY ? [JSON.parse(process.env.ONLY)] : [[960, 600], [466, 678]].flatMap(([w, h]) => [30, 0, -60, -119].map((y) => [w, h, y]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (P.length) await page(P.shift());
  }));
} finally {
  await b.close();
  srv.close();
}
process.exit(errorCount ? 1 : 0);
