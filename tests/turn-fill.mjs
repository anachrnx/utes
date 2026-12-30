// Boky korálů a skály, které při otáčení teprve vyjedou do obrazu, nesmějí být zrnité ani ploché hnědé skvrny: node tests/turn-fill.mjs
// Kamera skočí o 25° (zblízka u murény o 20°) dřív, než je hotový nový obraz, takže stránka musí místa bez obrazu dokreslit sama.
// Za chvíli je obraz hotový a na stejných místech se porovná: jak zrní, jak se liší barva a jestli ze stínu nezbyla světlá skvrna.
// Kde pod ostrým obrazem prosvítá záloha (celý útes z dálky), nesmí být skála modrá od vody, která je mezi ní a zálohou.
// Čas stojí a ryby jsou vypnuté.
// Potřebuje Playwright a npm run build. FOTKY=<složka> uloží snímky, STRANKA=<utes-web.html> zkusí jiné sestavení.
import fs from 'fs';
import http from 'http';
import { chromium } from './browser-pool.mjs';
import { PREP, ZAC, stranka } from './compare-renderers.mjs';
const FOTKY = process.env.FOTKY;
let S = process.env.STRANKA
  ? fs.readFileSync(process.env.STRANKA, 'utf8').replace('PEC = 4096', 'PEC = 2048')
  : stranka();
const vymen = (a, b) => {
  if (!S.includes(a)) throw Error('sestavení se změnilo: ' + a);
  S = S.split(a).join(b);
};
// __m = 1 místo obrazu ukáže bíle místa, která žádný hotový obraz neviděl
vymen('float st=1.,lo=max(1.1,', 'float bez=0.;float st=1.,lo=max(1.1,');
vymen('rgb*wb,f);', 'rgb*wb,f);bez=1.-f;');
vymen('o=vec4(c+n/255.,uAl);', 'o=uAl>1.5?vec4(vec3(step(.9,bez)),1.):vec4(c+n/255.,uAl);');
vymen('uAl: al', 'uAl: window.__m ? 2 : al');
vymen(
  'requestAnimationFrame(smycka)})</script>',
  `window.__stav=window.__stav||(()=>0);window.__otoc=(st,z)=>{const p=z||VOLNA_POZA()||volnaVychozi(kam.x,kam.y);p.a=st/57.29578;VOLNA_POZA(p)};` +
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
try {
  const p = await b.newPage({ viewport: { width: 382, height: 580 } }),
    ch = [];
  p.setDefaultTimeout(6e5);
  p.on('pageerror', (e) => ch.push(e.message));
  await p.addInitScript(ZAC);
  await p.goto(`http://localhost:${srv.address().port}/?webgl#t=20&stav=0&dni=60&mer=1&panel=1&bez=ryba0`);
  await p.waitForFunction(() => window.__cekaj && __cekaj() && window.__otoc, null, { polling: 200 });
  const krok = (n) =>
      p.evaluate(async (n) => {
        for (let i = 0; i < n; i++) await __krok();
      }, n),
    foto = async (jm, m = 0) => {
      const o = await p.evaluate(async (m) => {
        window.__m = m;
        const o = (await __krok(true))[0];
        window.__m = 0;
        return o;
      }, m);
      if (FOTKY) fs.writeFileSync(`${FOTKY}/${jm}.png`, Buffer.from(o.split(',')[1], 'base64'));
      return o;
    };
  await krok(3);
  // Meze mají odstup na obě strany. Zrno: před opravou 6,0 až 9,7, po ní 2,2 až 3,2. Modrá plocha u murény: 4,3 % obrazu, po ní 0,3 %.
  const MURENA = { c: [8.7, -7.7, 19.5], a: 0, e: 0.0316, d: 45 };
  for (const [misto, st, z] of [
    ['výchozí pohled', 25],
    ['výchozí pohled', -25],
    ['u murény', 20, MURENA],
    ['u murény', -20, MURENA],
  ]) {
    const jm = `${misto}, otočení o ${st}°`;
    await p.evaluate((z) => __otoc(0, z), z);
    await krok(70);
    await p.evaluate((a) => __otoc(a), st);
    const stare = await foto(`${z ? 'murena' : 'vychozi'}${st}-v-pohybu`),
      kde = await foto(`${z ? 'murena' : 'vychozi'}${st}-bez-obrazu`, 1);
    await krok(70);
    const hotove = await foto(`${z ? 'murena' : 'vychozi'}${st}-hotovy`),
      r = await p.evaluate(
        async (U) => {
          const [A, M, B] = await Promise.all(
              U.map(async (u) => {
                const i = new Image();
                i.src = u;
                await i.decode();
                const c = document.createElement('canvas');
                c.width = i.width;
                c.height = i.height;
                const x = c.getContext('2d', { willReadFrequently: true });
                x.drawImage(i, 0, 0);
                return x.getImageData(0, 0, c.width, c.height);
              }),
            ),
            w = A.width,
            h = A.height,
            mimo = (x, y) => M.data[(y * w + x) * 4] > 250,
            jas = (o, x, y) => {
              const i = (y * w + x) * 4;
              return (o.data[i] + o.data[i + 1] + o.data[i + 2]) / 3;
            };
          // Zrno je bod, který vybočuje ze svých čtyř sousedů. Barva se porovnává po čtverečcích 12 × 12, aby nerozhodovala jemná kresba.
          let n = 0,
            zA = 0,
            zB = 0,
            barva = 0,
            svetlo = 0,
            ctv = 0;
          for (let y = 1; y < h - 1; y++)
            for (let x = 1; x < w - 1; x++) {
              if (!mimo(x, y) || !mimo(x - 1, y) || !mimo(x + 1, y) || !mimo(x, y - 1) || !mimo(x, y + 1)) continue;
              const zrno = (o) =>
                Math.abs(
                  jas(o, x, y) - (jas(o, x - 1, y) + jas(o, x + 1, y) + jas(o, x, y - 1) + jas(o, x, y + 1)) / 4,
                );
              n++;
              zA += zrno(A);
              zB += zrno(B);
            }
          for (let y = 0; y + 12 <= h; y += 12)
            for (let x = 0; x + 12 <= w; x += 12) {
              const s = [0, 0, 0, 0, 0, 0, 0];
              for (let j = y; j < y + 12; j++)
                for (let i = x; i < x + 12; i++)
                  if (mimo(i, j)) {
                    const k = (j * w + i) * 4;
                    s[6]++;
                    for (let c = 0; c < 3; c++) ((s[c] += A.data[k + c]), (s[c + 3] += B.data[k + c]));
                  }
              if (s[6] < 100) continue;
              ctv++;
              barva += Math.hypot(s[0] - s[3], s[1] - s[4], s[2] - s[5]) / s[6];
              svetlo += Math.max(0, s[0] + s[1] + s[2] - s[3] - s[4] - s[5]) / 3 / s[6];
            }
          // o kolik je bod modřejší než na hotovém obrazu; tady se počítá celý obraz, ne jen místa bez obrazu
          let modra = 0;
          for (let k = 0; k < w * h * 4; k += 4)
            if (A.data[k + 2] - A.data[k + 1] - (B.data[k + 2] - B.data[k + 1]) > 40) modra++;
          return {
            podil: (100 * n) / w / h,
            modra: (100 * modra) / w / h,
            zrneni: zA / n,
            hotove: zB / n,
            barva: barva / ctv,
            svetlo: svetlo / ctv,
            ctv,
          };
        },
        [stare, kde, hotove],
      );
    over(
      `${jm}: jsou místa bez obrazu, zkouška má co měřit`,
      r.podil > 1 && r.ctv >= 8,
      `${r.podil.toFixed(1)} % obrazu`,
    );
    over(
      `${jm}: dokreslená místa nezrní`,
      r.zrneni < 4.5,
      `${r.zrneni.toFixed(1)}, hotový obraz ${r.hotove.toFixed(1)}`,
    );
    over(`${jm}: skála ze zálohy není modrá`, r.modra < 1.5, `modřejší je ${r.modra.toFixed(1)} % obrazu`);
    // jen pojistky: světlá skvrna ve stínu a úplně jiná barva, třeba černá
    if (z) over(`${jm}: místo stínu nejsou světlé skvrny`, r.svetlo < 12, `světlejší o ${r.svetlo.toFixed(1)} z 255`);
    over(`${jm}: dokreslená barva není úplně jiná`, r.barva < 65, `rozdíl ${r.barva.toFixed(0)} z 255`);
  }
  over('bez chyb na stránce', !ch.length, ch.slice(0, 2).join(' | ') || 'žádné');
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
