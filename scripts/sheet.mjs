// Puts pictures into one PNG with labels; the browser does the composing, so no extra library is needed.
import fs from 'fs';
import path from 'path';
const text = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// cells = [{ description, jpg (Buffer) or nothing }]
export async function sheet(b, cells, { columnCount, width, height, heading, file }) {
  const p = await b.newPage({ viewport: { width: columnCount * (width + 6) + 6, height: 400 } });
  try {
    await p.setContent(
      `<style>body{margin:0;background:#06151f;color:#d7eef4;font:13px/18px system-ui}h1{font:600 16px/28px system-ui;margin:0 8px}main{display:grid;grid-template-columns:repeat(${columnCount},${width}px);gap:6px;padding:6px}img,i{display:block;width:${width}px;height:${height}px;object-fit:cover;background:#12303f}</style><h1>${text(heading)}</h1><main>` +
        cells.map((c) => `<div>${c.jpg ? `<img src="data:image/jpeg;base64,${c.jpg.toString('base64')}">` : '<i></i>'}${text(c.description)}</div>`).join('') +
        '</main>',
    );
    await p.waitForFunction(() => [...document.images].every((i) => i.complete));
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    await p.screenshot({ path: file, fullPage: true });
  } finally {
    await p.close();
  }
  return path.resolve(file);
}
// waits until the picture is complete after a jump: it is put together in parts and the new look fades over the old one
export const drawAll = (p) =>
  p.evaluate(
    () =>
      new Promise((ok, ne) => {
        let calm = 0,
          n = 0;
        const f = () => {
          calm = REEF_LAB.wasDrawn ? calm + 1 : 0;
          if (++n > 25 && calm > 12) ok();
          else if (n > 1200) ne(Error('the picture did not finish drawing within 1200 frames'));
          else requestAnimationFrame(f);
        };
        f();
      }),
  );
