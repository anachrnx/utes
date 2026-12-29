// ---------- plocha: jak velké je plátno (w,h) a kolik z něj je okno stránky (vw,vh), v bodech CSS
// Běží v hlavičce stránky před prvním vykreslením (vkládá ho scripts/build.mjs), takže tu ještě není body ani plátno: velikosti dává přes třídu duo a proměnné na <html>, styly jsou v sestavení.
// Vnější displej iPhonu Duo: Safari dá stránce jen část obrazovky, vpravo a dole má ovládání. Pod něj pustí obsah, jen když je dokument větší než okno, takže plátno přesahuje až k okraji skla.
// Stránka má proto minimum-scale=1 (scripts/build.mjs): jinak ji gesto prstů zmenší, aby se přesah vešel do okna, a kolem útesu zůstanou prázdné pruhy.
// Okno se měří přes clientWidth, innerWidth by se přesahem mohlo zvětšit. Poměr stran obrazovky odliší Duo od jiných iPhonů se zvětšenou stránkou; po rozevření je okno širší než screen.width a přesah zmizí
const PL = {
    w: innerWidth,
    h: innerHeight,
    vw: innerWidth,
    vh: innerHeight,
    duo: false,
    zar: '',
    roz: 'spodek',
    orientace: 'vyska',
    panelMax: 0,
    panelW: 0,
  },
  UA = navigator.userAgent,
  JE_IPHONE = /iPhone/.test(UA),
  JE_IPAD = /iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
  JE_ANDROID = /Android/.test(UA),
  JE_MAC = !JE_IPHONE && !JE_IPAD && /Macintosh|Mac OS X/.test(UA),
  JE_WIN = /Windows/.test(UA),
  PANEL_VYCHOZI_SIRKA = 384,
  MIN_BOK_SIRKA = 640,
  MIN_BOK_VYSKA = 520;
// Čisté rozhodnutí o rozložení podle zařízení, orientace a dostupného místa.
// Na šířku na rozevřeném Duu, tabletu a dost velkém počítači dává panel vedle útesu ('bok'),
// jinde tabuli zespodu ('spodek'). Útesu vždy zůstane alespoň polovina šířky okna.
function vyberRozlozeni(v) {
  const vw = Math.max(0, Number(v && v.vw) || 0),
    vh = Math.max(0, Number(v && v.vh) || 0),
    naSirku = vw > vh,
    orientace = naSirku ? 'sirka' : 'vyska',
    zar = (v && v.zar) || '',
    maly = Boolean(v && v.duo) || zar === 'duo' || zar === 'iphone' || zar === 'android',
    bok = !maly && naSirku && vw >= MIN_BOK_SIRKA && vh >= MIN_BOK_VYSKA,
    panelW = bok ? Math.min(PANEL_VYCHOZI_SIRKA, Math.floor(vw / 2)) : 0;
  return { rezim: bok ? 'bok' : 'spodek', orientace, panelW };
}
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
  PL.vw = duo ? vw : innerWidth;
  PL.vh = duo ? vh : innerHeight;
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
  const roz = vyberRozlozeni({ vw: PL.vw, vh: PL.vh, sw: screen.width, sh: screen.height, duo, zar });
  PL.roz = roz.rezim;
  if (e.dataset.roz != roz.rezim) e.dataset.roz = roz.rezim;
  PL.orientace = roz.orientace;
  PL.panelMax = roz.panelW;
  const bokW = roz.rezim === 'bok' && e.classList.contains('bok-panel') ? roz.panelW : 0;
  PL.panelW = bokW;
  PL.w = duo ? screen.width : Math.max(1, innerWidth - bokW);
  PL.h = duo ? screen.height : innerHeight;
  if (e.style.getPropertyValue('--panel-w') != roz.panelW + 'px') e.style.setProperty('--panel-w', roz.panelW + 'px');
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
