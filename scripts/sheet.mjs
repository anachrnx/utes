// Složí snímky do jednoho PNG s popisky; skládá prohlížeč, takže není potřeba žádná knihovna navíc.
import fs from 'fs';
import path from 'path';
const text = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// bunky = [{ popis, jpg (Buffer) nebo nic }]
export async function arch(b, bunky, { sloupcu, sirka, vyska, nadpis, soubor }) {
  const p = await b.newPage({ viewport: { width: sloupcu * (sirka + 6) + 6, height: 400 } });
  try {
    await p.setContent(
      `<style>body{margin:0;background:#06151f;color:#d7eef4;font:13px/18px system-ui}h1{font:600 16px/28px system-ui;margin:0 8px}main{display:grid;grid-template-columns:repeat(${sloupcu},${sirka}px);gap:6px;padding:6px}img,i{display:block;width:${sirka}px;height:${vyska}px;object-fit:cover;background:#12303f}</style><h1>${text(nadpis)}</h1><main>` +
        bunky.map((c) => `<div>${c.jpg ? `<img src="data:image/jpeg;base64,${c.jpg.toString('base64')}">` : '<i></i>'}${text(c.popis)}</div>`).join('') +
        '</main>',
    );
    await p.waitForFunction(() => [...document.images].every((i) => i.complete));
    fs.mkdirSync(path.dirname(path.resolve(soubor)), { recursive: true });
    await p.screenshot({ path: soubor, fullPage: true });
  } finally {
    await p.close();
  }
  return path.resolve(soubor);
}
// počká, až je obraz po skoku celý: skládá se po dílech a nová podoba se přes starou prolne
export const vykresli = (p) =>
  p.evaluate(
    () =>
      new Promise((ok, ne) => {
        let klid = 0,
          n = 0;
        const f = () => {
          klid = UTES_LAB.vykresleno ? klid + 1 : 0;
          if (++n > 25 && klid > 12) ok();
          else if (n > 1200) ne(Error('obraz se do 1200 snímků nedokreslil'));
          else requestAnimationFrame(f);
        };
        f();
      }),
  );
