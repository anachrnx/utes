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
    await r.fulfill({ response: o, body: (await o.text()).replace('requestAnimationFrame(smycka)})</script>', 'window.__lab={LAB,hoste:()=>[HOST&&[HOST.kdo,HOST.p],MUR&&["murena",MUR.hl]],koralu:()=>KOR.map(c=>c.jm+c.p.map(Math.round)).join(),ryby:()=>JSON.stringify(RYBY.map(F=>F.p)),sr:()=>sR,T:()=>T,jadro:()=>gl.jadro||"WebGL2"};$&') });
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
    await p.evaluate(() => (navigator.clipboard.writeText = async (x) => ((window.__poloha = __lab.ryby()), (window.__text = x))));
    await p.waitForTimeout(5000); // déle, než kolik záznam drží, ať je vidět, že staré zahazuje
    await p.mouse.move(700, 400);
    await p.mouse.down();
    await p.mouse.move(700, 250, { steps: 8 });
    await p.mouse.up();
    await p.evaluate(() => console.error('zkušební chyba'));
    await p.waitForTimeout(1200);
    await foto(p, 'zaznam-nahravka');
    await p.locator('#vykon-z').click();
    await p.waitForFunction(() => window.__text);
    const [text, poloha] = await p.evaluate(() => [__text, __poloha]),
      D = JSON.parse(text.split('\n').find((r) => r.startsWith('UTES1:')).slice(6)),
      adresa = text.match(/https?:\/\/\S+#(lab=zaznam\S*)/)[1];
    over('záznam má dotyky, kameru, snímky, ryby a chybu', D.vstupy.some((x) => x[1] == 'down') && D.kamera.length > 3 && D.snimky.length > 5 && D.snimky.at(-1)[0] - D.snimky[0][0] > 4000 && D.zvirata.length > 10 && text.includes('zkušební chyba'), `${(text.length / 1024).toFixed(0)} kB, ${D.zvirata.length} zvířat, ${D.vstupy.length} vstupů`);
    over('záznam drží jen posledních 5 s', D.vzorky.at(-1) > 4000 && D.vzorky.at(-1) <= 5300 && D.snimky[0][0] >= -300, `${D.vzorky.at(-1)} ms`);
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
  {
    // záznam z laboratoře: přehrání postaví stejnou scénu a ukáže i želvu a murénu, které nejsou mezi rybami
    const p = await otevri('lab=zelva+murena+ryba:klipka&koral=vetev@-1,0,0&skala=1&start=-3,0,0&cil=3,0,0&semeno=2', '?webgl&vykon');
    await p.evaluate(() => (navigator.clipboard.writeText = async (x) => ((window.__stav = [__lab.hoste(), __lab.koralu()]), (window.__text = x))));
    await p.waitForTimeout(3000);
    await p.evaluate(() => document.querySelector('#vykon-z').click()); // lišta laboratoře může tlačítko zakrývat
    await p.waitForFunction(() => window.__text);
    const [text, [hoste, koralu]] = await p.evaluate(() => [__text, __stav]);
    await foto(p, 'zaznam-hoste');
    await p.close();
    const q = await otevri(text.match(/https?:\/\/\S+#(lab=zaznam\S*)/)[1]);
    const radek = text.split('\n').find((r) => r.startsWith('UTES1:'));
    const vadne = await q.evaluate((r) => ['UTES1:null', 'UTES1:{"v":1,"zvirata":[],"vzorky":[0,200]}', r.replace('"snimky":[[', '"snimky":[[null,')].map((t) => __lab.LAB.nahraj(t)), radek);
    over('neúplný záznam laboratoř odmítne', vadne.every((v) => v === false), vadne.join(', '));
    await q.locator('#lab-x').fill(text);
    await q.waitForFunction(() => __lab.LAB.zaznam);
    const [h2, k2] = await q.evaluate(() => {
      const [, D] = __lab.LAB.zaznam;
      while (__lab.LAB.zaznam[0] < D.vzorky.at(-1) - 40) __lab.LAB.krok(false);
      return [__lab.hoste(), __lab.koralu()];
    });
    over('v přehrání jsou želva i muréna na svém místě', hoste.every((h, i) => h && h2[i] && h[0] == h2[i][0] && Math.hypot(...h[1].map((v, j) => v - h2[i][1][j])) < 6), JSON.stringify([hoste, h2]).slice(0, 200));
    over('v přehrání stojí stejný korál', koralu == k2 && koralu.includes('vetev'));
    await q.waitForFunction(() => __lab.LAB.vykresleno);
    await q.waitForTimeout(1500);
    await foto(q, 'prehrani-hoste');
    // místo korálu na obrazovce: bez něj je tam šedá skála a voda, s ním zelené větve
    const zelena = (b64) =>
      q.evaluate(async (b) => {
        const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()),
          c = new OffscreenCanvas(i.width, i.height).getContext('2d');
        c.drawImage(i, 0, 0);
        const d = c.getImageData(0, 0, i.width, i.height).data;
        let n = 0;
        for (let k = 0; k < d.length; k += 4) if (d[k + 1] > d[k] * 1.25 && d[k + 1] > d[k + 2] * 1.15) n++;
        return n / (d.length / 4);
      }, b64.toString('base64'));
    const podil = await zelena(await q.screenshot({ clip: { x: 320, y: 290, width: 130, height: 80 } }));
    over('korál ze záznamu je i na obraze', podil > 0.15, `${(podil * 100).toFixed(0)} % zelené`);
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
