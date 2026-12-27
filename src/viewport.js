// ---------- plocha: jak velké je plátno (w,h) a kolik z něj je okno stránky (vw,vh), v bodech CSS
// Vnější displej iPhonu Duo: Safari dá stránce jen část obrazovky, vpravo a dole má ovládání. Pod něj pustí obsah, jen když je dokument větší než okno, takže plátno přesahuje až k okraji skla.
// Okno se měří přes clientWidth, innerWidth by se přesahem mohlo zvětšit. Poměr stran obrazovky odliší Duo od jiných iPhonů se zvětšenou stránkou; po rozevření je okno širší než screen.width a přesah zmizí
const PL = { w: innerWidth, h: innerHeight, vw: innerWidth, vh: innerHeight, duo: false, zar: '' },
  UA = navigator.userAgent,
  JE_IPHONE = /iPhone/.test(UA),
  JE_IPAD = /iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
  JE_ANDROID = /Android/.test(UA),
  JE_MAC = !JE_IPHONE && !JE_IPAD && /Macintosh|Mac OS X/.test(UA),
  JE_WIN = /Windows/.test(UA);
function zmerOkno() {
  const e = document.documentElement,
    vw = e.clientWidth,
    vh = e.clientHeight,
    dx = screen.width - vw,
    dy = screen.height - vh,
    duo =
      JE_IPHONE &&
      screen.width / screen.height > 0.6 &&
      screen.width < screen.height &&
      dx >= 40 &&
      dx <= 200 &&
      dy >= 0 &&
      dy <= 200;
  if (duo != PL.duo) {
    PL.duo = duo;
    e.classList.toggle('duo', duo);
    for (const x of [e, document.body]) x.style.overflow = duo ? 'visible' : '';
    if (!duo) {
      cv.style.width = cv.style.height = e.style.backgroundColor = document.body.style.backgroundColor = '';
      scrollTo(0, 0);
    }
  }
  const w = duo ? screen.width : innerWidth,
    h = duo ? screen.height : innerHeight;
  if (duo && (w != PL.w || h != PL.h || !cv.style.width)) {
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  }
  PL.w = w;
  PL.h = h;
  PL.vw = duo ? vw : w;
  PL.vh = duo ? vh : h;
  const velke = PL.vw >= 600,
    zar = duo
      ? 'duo'
      : JE_IPHONE || JE_IPAD
        ? velke
          ? 'ipad'
          : 'iphone'
        : JE_ANDROID
          ? velke
            ? 'android-velky'
            : 'android'
          : JE_MAC
            ? 'mac'
            : JE_WIN
              ? 'win'
              : 'linux';
  if (zar != PL.zar) {
    PL.zar = zar;
    e.dataset.zar = zar;
  }
  if (duo)
    for (const k of ['w', 'h', 'vw', 'vh'])
      if (e.style.getPropertyValue('--' + k) != PL[k] + 'px') e.style.setProperty('--' + k, PL[k] + 'px');
}
addEventListener('scroll', () => {
  if (PL.duo && (scrollX || scrollY)) scrollTo(0, 0);
});
// Duo se pozná hned při spuštění, ne až u prvního snímku: načítání trvá vteřiny a teprve větší dokument pustí obsah pod ovládání Safari
zmerOkno();
addEventListener('resize', zmerOkno);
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
