// ---------- barva okraje na vnějším displeji iPhonu Duo
// pojistka: kam Safari obsah nepustí, tam dá barvu pozadí stránky. Bere se průměr obrazu u pravého okraje okna; čte se přes buffer až příště, ať to nebrzdí
let okB = null,
  okN = 0,
  okT = 0,
  okK = 0;
function barvaOkraje(d) {
  const c = [0, 0, 0];
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) c[i % 4] += (d[i] / d.length) * 4;
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = `rgb(${c.map(Math.round)})`;
  // tlačítko menu se podle jasu obrazu přepne na tmavé sklo; dvě meze, ať na rozhraní nebliká
  const e = document.documentElement,
    j = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  if (j < 60) e.dataset.tma = 1;
  else if (j > 80) delete e.dataset.tma;
}
function okraj() {
  const t = performance.now();
  if (!PL.duo || t - okT < (okK > 2 ? 1500 : 120)) return;
  okT = t;
  okK++;
  // jádro na WebGPU čtení přes buffer nemá: hotové plátno se zmenší na pár bodů, až se snímek na konci úlohy odešle
  if (gl.jadro) {
    okN = 1;
    queueMicrotask(() => {
      okB = okB || new OffscreenCanvas(1, 8).getContext('2d', { willReadFrequently: true });
      okB.drawImage(cv, Math.min(W - 2, Math.round((W * PL.vw) / PL.w)), 0, 2, Hh, 0, 0, 1, 8);
      barvaOkraje(okB.getImageData(0, 0, 1, 8).data);
    });
    return;
  }
  if (!okB) okB = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, okB);
  if (okN) {
    const d = new Uint8Array(okN * 4);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
    barvaOkraje(d);
  }
  okN = Hh;
  gl.bufferData(gl.PIXEL_PACK_BUFFER, okN * 4, gl.STREAM_READ);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(Math.min(W - 1, Math.round((W * PL.vw) / PL.w)), 0, 1, Hh, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
}
