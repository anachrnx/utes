// Laboratoř a vývojový server v prohlížeči: node tests/lab-browser.mjs
// Hlavní zkouška: adresa se semenem a přetočením ukáže v prohlížeči přesně ten útes, který běžel v Node (odkazy Repro).
import fs from 'fs';
import path from 'path';
import { chromium, PREP } from './browser-pool.mjs';
import { spustDev } from '../scripts/dev.mjs';
import { spustUtes } from './live-reef.mjs';
const VEN = process.env.OBRAZKY; // složka na snímky ke kontrole okem
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const dev = await spustDev(0),
  b = await chromium.launch({ args: PREP });
const otevri = async (adresa, hledat = '?webgl', okno = { width: 900, height: 600 }) => {
  const p = await b.newPage({ viewport: okno, locale: 'en-US' });
  p.setDefaultTimeout(20000);
  p.chyby = [];
  p.on('pageerror', (e) => p.chyby.push(e.message));
  p.on('console', (m) => m.type() == 'error' && !/404/.test(m.text()) && p.chyby.push(m.text().slice(0, 200)));
  // co je uvnitř útesu, je vidět jen přes tohle okénko
  await p.route((u) => u.pathname == '/', async (r) => {
    const o = await r.fetch();
    await r.fulfill({ response: o, body: (await o.text()).replace('requestAnimationFrame(smycka)})</script>', 'window.__lab={LAB,ryby:()=>JSON.stringify(RYBY.map(F=>F.p)),sr:()=>sR,T:()=>T,jadro:()=>gl.jadro||"WebGL2"};$&') });
  });
  await p.goto(`${dev.url}/${hledat}#${adresa}`);
  await p.waitForFunction(() => window.__lab, null, { timeout: 20000 });
  return p;
};
const foto = async (p, jm) => VEN && (fs.mkdirSync(VEN, { recursive: true }), await p.screenshot({ path: path.join(VEN, jm + '.png') }));
try {
  {
    const D = 'stav=0&dni=60',
      node = await spustUtes(D, 'UVOD=false;for(let i=0;i<1200;i++){T+=1/60;TK+=1/60;krokZivota(1/60)}window.VEN=[JSON.stringify(RYBY.map(F=>F.p)),sR]', { semeno: 3 });
    for (const hledat of ['?webgl', '']) {
      const p = await otevri(`semeno=3&${D}&skok=20&pauza=1&sleduj=1&debug=vektory,stopa,sdf`, hledat);
      await p.waitForFunction(() => __lab.LAB.kroku >= 1200);
      await p.waitForTimeout(500);
      const v = await p.evaluate(() => [__lab.ryby(), __lab.sr(), __lab.jadro()]);
      over(`Repro: 20 s útesu je v prohlížeči (${v[2]}) přesně jako v Node`, v[0] == node[0] && v[1] == node[1]);
      over('bez chyb', !p.chyby.length, p.chyby.slice(0, 2).join(' | '));
      await foto(p, 'repro' + (hledat ? '-webgl' : '-webgpu'));
      await p.close();
    }
  }
  {
    const p = await otevri('lab=ryba:kanic&koral=vetev@0,0,0+vetev@1.4,0,0&stav=lov&start=-3,0,0&cil=3,0,0&semeno=42&debug=sdf,vektory,stopa,hitbox');
    await p.waitForFunction(() => __lab.LAB.kroku > 120);
    await p.keyboard.press('Space');
    const a = await p.evaluate(() => [__lab.LAB.kroku, __lab.ryby()]);
    await p.waitForTimeout(400);
    over('mezerník zastaví čas', a[0] == (await p.evaluate(() => __lab.LAB.kroku)));
    for (let i = 0; i < 5; i++) await p.keyboard.press('.');
    const c = await p.evaluate(() => [__lab.LAB.kroku, __lab.ryby()]);
    over('tečka jde o krok dál', c[0] == a[0] + 5 && c[1] != a[1]);
    for (let i = 0; i < 5; i++) await p.keyboard.press(',');
    const d = await p.evaluate(() => [__lab.LAB.kroku, __lab.ryby()]);
    over('čárka vrátí přesně předchozí stav', d[0] == a[0] && d[1] == a[1]);
    await foto(p, 'lab');
    over('bez chyb', !p.chyby.length, p.chyby.slice(0, 2).join(' | '));
    await p.close();
  }
  {
    const p = await otevri('lab=reziser&zaber=9');
    await p.waitForFunction(() => window.REZISER.stav().zaberId == 'z09', null, { timeout: 20000 });
    await p.locator('#lab-s button[data-n="24"]').click();
    await p.waitForFunction(() => window.REZISER.stav().zaberId == 'z24', null, { timeout: 20000 });
    over('režisér skočí na záběr 24', true);
    await p.waitForTimeout(800);
    await foto(p, 'reziser');
    over('bez chyb', !p.chyby.length, p.chyby.slice(0, 2).join(' | '));
    await p.close();
  }
  {
    // záznamník: skutečné gesto s ?vykon, zkopírovaný text, přehrání v laboratoři
    const p = await otevri('stav=0&dni=60', '?webgl&vykon');
    await p.evaluate(() => (navigator.clipboard.writeText = async (x) => (window.__text = x)));
    await p.waitForTimeout(2500);
    await p.mouse.move(700, 400);
    await p.mouse.down();
    await p.mouse.move(700, 250, { steps: 8 });
    await p.mouse.up();
    await p.evaluate(() => console.error('zkušební chyba'));
    await p.waitForTimeout(1200);
    const poloha = await p.evaluate(() => __lab.ryby());
    await foto(p, 'zaznam-nahravka');
    await p.locator('#vykon-z').click();
    await p.waitForFunction(() => window.__text);
    const text = await p.evaluate(() => __text),
      D = JSON.parse(text.split('\n').find((r) => r.startsWith('UTES1:')).slice(6)),
      adresa = text.match(/https?:\/\/\S+#(lab=zaznam\S*)/)[1];
    over('záznam má dotyky, kameru, snímky, ryby a chybu', D.vstupy.some((x) => x[1] == 'down') && D.kamera.length > 3 && D.snimky.length > 60 && D.zvirata.length > 10 && text.includes('zkušební chyba'), `${(text.length / 1024).toFixed(0)} kB, ${D.zvirata.length} zvířat, ${D.vstupy.length} vstupů`);
    over('záznam drží jen posledních 5 s', D.vzorky.at(-1) <= 5300);
    await p.close();
    const q = await otevri(adresa);
    await q.locator('#lab-x').fill('nesmysl');
    over('cizí text laboratoř odmítne', (await q.locator('#lab-x').getAttribute('placeholder')).includes('no recording'));
    await q.locator('#lab-x').fill(text);
    await q.waitForFunction(() => __lab.LAB.zaznam);
    const konec = await q.evaluate(() => {
      const [, D] = __lab.LAB.zaznam;
      while (__lab.LAB.zaznam[0] < D.vzorky.at(-1) - 40) __lab.LAB.krok(false);
      return __lab.ryby();
    });
    const A = JSON.parse(poloha),
      B = JSON.parse(konec),
      blizko = A.filter((a) => B.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 6)).length;
    over('přehrání skončí s rybami tam, kde byly', blizko >= A.length * 0.8, `${blizko} z ${A.length} do 6 cm`);
    await q.waitForTimeout(1500);
    await foto(q, 'zaznam-prehrani');
    over('bez chyb', !q.chyby.length, q.chyby.slice(0, 2).join(' | '));
    await q.close();
  }
} catch (e) {
  over('zkouška doběhla', false, e.message.slice(0, 300));
} finally {
  await b.close();
  dev.zavri();
}
process.exit(chyb ? 1 : 0);
