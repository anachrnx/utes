// Volná kamera na ±45° v několika hloubkách a vzdálenostech (#52): node tests/camera-angles.mjs (potřebuje Playwright a npm run build)
// Zkouška si ve shaderech obarví, co hráč nesmí vidět: fialově místa bez hotového obrazu, zeleně jádro útesu rozpuštěné do vody.
// Pak otáčí, přibližuje a oddaluje skutečnými klávesami a kolečkem s ctrl a obarvené body spočítá.
import fs from 'fs';
import http from 'http';
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { PREP } from './compare-renderers.mjs';
const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch (e) {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}
const FOTKY = process.env.FOTKY; // složka pro snímky bez obarvení k prohlédnutí okem
let S = fs.readFileSync(process.env.STRANKA || 'utes-web.html', 'utf8');
const vymen = (a, b) => {
  if (!S.includes(a)) throw Error('sestavení se změnilo: ' + a);
  S = S.replace(a, b);
};
if (!FOTKY) {
  vymen('float st=1.,lo=max(1.1,', 'float bez=0.;float st=1.,lo=max(1.1,');
  vymen('rgb*wb,f);', 'rgb*wb,f);bez=1.-f;');
  vymen('o=vec4(c+n/255.,uAl);', 'o=vec4(bez>.5?vec3(1.,0.,1.):c+n/255.,uAl);');
  vymen('float k=min(1.,ds/.45);', 'float k=min(1.,ds/.45);if(k>.5&&P.x<25.&&P.z>-150.){o0=vec4(0.,30.,0.,1.);o1=vec4(0.);return;}');
}
vymen(
  'requestAnimationFrame(smycka)})</script>',
  `window.__k=()=>{
    snimek(0);
    const c=document.createElement('canvas'),v=vrstvy();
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
    return{f:f/n,z:z/n,d:VOLNA_VZ||79,u:Math.asin(__uhel())*57.3,klid:!pohyb&&v.length==1};
  };window.__uhel=()=>{const a=IVP,p=(z)=>{const w=a[11]*z+a[15];return[(a[8]*z+a[12])/w,(a[10]*z+a[14])/w]},[m,n]=[p(-1),p(.9)],l=Math.hypot(m[0]-n[0],m[1]-n[1]);return(m[0]-n[0])/l};` +
    'requestAnimationFrame(smycka)})</script>',
);
const srv = http.createServer((q, r) => {
  r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
  r.setHeader('content-type', 'text/html');
  r.end(r.statusCode == 200 ? S : '');
});
await new Promise((r) => srv.listen(0, r));
let chyb = 0;
const over = (jm, ok, co) => {
  if (!ok) chyb++;
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}: ${co}`);
};
const b = await chromium.launch({ args: PREP });
const stranka = async ([w, h, hloubka]) => {
  const p = await b.newPage({ viewport: { width: w, height: h } }),
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/?webgl#t=20&stav=0&dni=60&panel=1&mer=1&bez=ryba0&kam=0,${hloubka}`);
  await p.waitForFunction(() => window.__k, null, { polling: 200 });
  await p.waitForTimeout(800);
  await p.mouse.move(w / 2, h / 2);
  const zoom = async (dy) => {
      await p.keyboard.down('Control');
      for (let i = 0; i < 12; i++) await p.mouse.wheel(0, dy);
      await p.keyboard.up('Control');
    },
    // počká, až kamera dojede a obraz se dokreslí; zaseknutá kamera skončí na čase
    klid = async () => {
      let k;
      for (let i = 0; i < 40; i++) {
        await p.waitForTimeout(150);
        if ((k = await p.evaluate(() => __k())).klid) break;
      }
      return k;
    },
    otoc = async (kl, n) => {
      for (let i = 0; i < n; i++) await p.keyboard.press(kl);
    };
  for (const [jm, dy, mez] of [['výchozí dálka', 0, (d) => d < 100], ['zblízka', -14, (d) => d < 60], ['celý útes', 40, (d) => d > 200]]) {
    if (dy) {
      // přibližuje se zpříma, z boku by kameru zastavila skála
      await otoc('ArrowLeft', 22);
      await zoom(dy);
    }
    for (const [s, kl] of [[-1, 'ArrowLeft'], [1, 'ArrowRight']]) {
      await otoc(kl, 50);
      const k = await klid(),
        kde = `${w}×${h}, hloubka ${hloubka}, ${jm}, ${s * 45}°`;
      if (FOTKY) await p.screenshot({ path: `${FOTKY}/${w}_${hloubka}_${dy}_${s}.jpg`, type: 'jpeg', quality: 80 });
      over(kde, k.klid && mez(k.d) && Math.abs(k.u - s * 45) < 2 && k.f < 0.3 && k.z < 0.1,
        `${k.d.toFixed(0)} cm, ${k.u.toFixed(0)}°, bez obrazu ${k.f.toFixed(2)} %, rozpuštěno ${k.z.toFixed(2)} %${k.klid ? '' : ', nedojela'}`);
    }
  }
  if (ch.length) over(`${w}×${h}, hloubka ${hloubka}, chyby na stránce`, false, ch[0]);
  await p.close();
};
try {
  const P = process.env.JEN ? [JSON.parse(process.env.JEN)] : [[960, 600], [466, 678]].flatMap(([w, h]) => [30, 0, -60, -119].map((y) => [w, h, y]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (P.length) await stranka(P.shift());
  }));
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
