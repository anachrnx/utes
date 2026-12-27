// ---------- plocha: jak velké je plátno (w,h) a kolik z něj je okno stránky (vw,vh), v bodech CSS
// Běží v hlavičce stránky před prvním vykreslením (vkládá ho scripts/build.mjs), takže tu ještě není body ani plátno: velikosti dává přes třídu duo a proměnné na <html>, styly jsou v sestavení.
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
    if (!duo) {
      e.style.backgroundColor = document.body.style.backgroundColor = '';
      scrollTo(0, 0);
    }
  }
  const w = duo ? screen.width : innerWidth,
    h = duo ? screen.height : innerHeight;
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
// Měří se hned a při každé změně okna, ne až u prvního snímku: načítání trvá vteřiny a teprve větší dokument pustí obsah pod ovládání Safari
zmerOkno();
addEventListener('resize', zmerOkno);
