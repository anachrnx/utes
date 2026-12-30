// Přiblížení skončí tam, kam hráč ukázal (#53): oddálí celý útes, prsty nebo ctrl a kolečkem přiblíží zvolený korál a ten musí být
// uprostřed obrazu. node tests/zoom-in.mjs (potřebuje Playwright a npm run build)
// JEN='[466,678,"prsty"]' pustí jen jednu stránku, FOTKY=<složka> uloží snímky k prohlédnutí okem.
import fs from 'fs';
import http from 'http';
import { chromium, PREP } from './browser-pool.mjs';
const HAK = 'requestAnimationFrame(smycka)})</script>',
  S = fs.readFileSync(process.env.STRANKA || 'utes-web.html', 'utf8'),
  FOTKY = process.env.FOTKY;
if (!S.includes(HAK)) throw Error('sestavení se změnilo');
const F = Buffer.from(
    S.replace(
      HAK,
      `window.__k=()=>({x:OKO[0],y:OKO[1],d:VOLNA_VZ||79,klid:!pohyb});` +
        // korály a místo na obrazovce, kde je střed každého z nich; zakryté se nenabízejí
        `window.__koraly=()=>KOR.map((c,i)=>{if(!c.v||c.hl||c.jm=='sasanka')return null;const k=c.r*c.v*.4,p=c.p.map((v,j)=>v+c.u[j]*k),q=naObr(p);` +
        `return q&&{i,jm:c.jm,x:q[0],y:q[1],p,kryty:zakryte(p,c)}}).filter(Boolean);` + HAK,
    ),
  ),
  srv = http.createServer((q, r) => {
    r.statusCode = /^\/(\?|$)/.test(q.url) ? 200 : 404;
    r.setHeader('content-type', 'text/html');
    r.end(r.statusCode == 200 ? F : '');
  });
await new Promise((r) => srv.listen(0, r));
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const b = await chromium.launch({ args: PREP });
const stranka = async ([w, h, cim]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    jm = `${w}×${h}, ${cim}`,
    ch = [];
  p.on('pageerror', (e) => ch.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/#stav=0&dni=60&panel=1`);
  await p.waitForFunction(() => window.__k, null, { polling: 100 });
  await p.waitForTimeout(3000);
  const s = await c.newCDPSession(p),
    T = (type, pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }),
    // počká, až kamera dojede a obraz se dokreslí
    klid = async () => {
      await p.waitForTimeout(200);
      await p.waitForFunction(() => __k().klid, null, { polling: 50, timeout: 10000 }).catch(() => {});
      return p.evaluate(() => __k());
    },
    // rozteče prstů jedna po druhé; prsty zůstanou celou dobu na skle a jejich střed na místě
    stisk = async (x, y, ...r) => {
      const m = (d) => [[x - d / 2, y], [x + d / 2, y]];
      await T('touchStart', [m(r[0])[0]]);
      await T('touchStart', m(r[0]));
      for (let j = 1; j < r.length; j++)
        for (let i = 1; i <= 12; i++) {
          await T('touchMove', m(r[j - 1] + ((r[j] - r[j - 1]) * i) / 12));
          await p.waitForTimeout(16);
        }
      await T('touchEnd', []);
      return klid();
    },
    kolecko = async (dy, n) => {
      await p.keyboard.down('Control');
      for (let i = 0; i < n; i++) {
        await p.mouse.wheel(0, dy);
        await p.waitForTimeout(16);
      }
      await p.keyboard.up('Control');
      return klid();
    },
    ven = async () => {
      if (cim == 'prsty') return stisk(w / 2, h / 2, 420, 60);
      await p.mouse.move(w / 2, h / 2);
      return kolecko(10, 22);
    },
    koral = (i) => p.evaluate((i) => __koraly().find((k) => k.i == i), i),
    odStredu = (k) => Math.hypot(k.x - w / 2, k.y - h / 2),
    foto = (n) => FOTKY && p.screenshot({ path: `${FOTKY}/${w}_${cim}_${n}.jpg`, type: 'jpeg', quality: 80 });
  if (cim == 'prsty') {
    // rozteč nesmí narazit na největší dálku, tam by se z tahu kus ztratil
    const zac = await p.evaluate(() => __k()),
      zpet = await stisk(w / 2, h / 2, 330, 160, 330);
    over(`${jm}: oddálení a přiblížení jedním tahem se vrátí na začátek`, Math.abs(zpet.y - zac.y) < 3 && Math.abs(zpet.d - zac.d) < 3,
      `výška ${zac.y.toFixed(1)} → ${zpet.y.toFixed(1)}, dálka ${zac.d.toFixed(0)} → ${zpet.d.toFixed(0)}`);
  }
  const celek = await ven();
  await foto('celek');
  // korály nejvíc vlevo, vpravo, nahoře a dole; u kraje musí zbýt místo na prsty, pod -119 už kamera nesmí
  const vid = (await p.evaluate(() => __koraly())).filter((k) => !k.kryty && k.p[1] > -119 && k.x > 60 && k.x < w - 60 && k.y > 40 && k.y < h - 40),
    nej = (f) => vid.reduce((a, k) => (f(k) > f(a) ? k : a)),
    cile = { vlevo: nej((k) => -k.x), vpravo: nej((k) => k.x), nahoře: nej((k) => -k.y), dole: nej((k) => (k.x < w * 0.7 ? k.y : 0)) };
  let prvni = true;
  for (const [kde, { i, jm: druh, p: P }] of Object.entries(cile)) {
    const od = prvni ? celek : await ven();
    prvni = false;
    let k = await koral(i),
      v = od,
      ztracen = false;
    const zac = odStredu(k);
    if (cim != 'prsty') await p.mouse.move(k.x, k.y);
    for (let n = 0; n < 6 && v.d > 80 && !ztracen; n++) {
      if (cim == 'prsty') {
        // každé další sevření začne tam, kde korál právě je; dálka se mění s mocninou 1,5 rozteče (VOLNA_ZOOM)
        const r = Math.min(2 * Math.min(k.x, w - k.x) - 8, 330);
        v = await stisk(k.x, k.y, r / Math.min(4, (v.d / 76) ** (1 / 1.5)), r);
      } else v = await kolecko(-6, Math.min(10, Math.ceil(Math.log(v.d / 76) / 0.06))); // myš se mezitím nehne
      k = await koral(i);
      ztracen = !k || k.x < 0 || k.x > w || k.y < 0 || k.y > h;
    }
    await foto(kde);
    over(`${jm}: korál ${kde} skončí uprostřed`, !ztracen && v.d < 90 && odStredu(k) < 0.08 * Math.min(w, h),
      `${druh} [${P.map((x) => x.toFixed(0))}] ${zac.toFixed(0)} → ${k ? odStredu(k).toFixed(0) : '?'} px od středu, dálka ${od.d.toFixed(0)} → ${v.d.toFixed(0)}${ztracen ? ', zmizel z obrazu' : ''}`);
  }
  const znovu = await ven();
  over(`${jm}: pak se zase vejde celý útes`, znovu.d > 200 && ['x', 'y', 'd'].every((o) => Math.abs(znovu[o] - celek[o]) < 1),
    `oko ${celek.x.toFixed(1)}, ${celek.y.toFixed(1)} → ${znovu.x.toFixed(1)}, ${znovu.y.toFixed(1)}, dálka ${znovu.d.toFixed(0)}`);
  if (ch.length) over(`${jm}: chyby na stránce`, false, ch[0]);
  await c.close();
};
try {
  await Promise.all(
    (process.env.JEN ? [JSON.parse(process.env.JEN)] : [[466, 678, 'prsty'], [466, 678, 'kolečko']]).map(stranka),
  );
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
