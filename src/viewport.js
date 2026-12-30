// ---------- area: how large the canvas is (w,h) and how much of it is the page window (vw,vh), in CSS pixels
// It runs in the head of the page before the first paint (inserted by scripts/build.mjs), so there is no body or canvas here yet: sizes are given through the class duo and variables on <html>, the styles are in the build.
// Outer display of the iPhone Duo: Safari gives the page only a part of the screen, its controls are on the right and at the bottom. It lets the content under them only when the document is larger than the window, so the canvas reaches to the edge of the glass.
// That is why the page has minimum-scale=1 (scripts/build.mjs): otherwise a pinch would shrink it so that the overscan fits the window, and empty strips would stay around the reef.
// The window is measured through clientWidth, innerWidth could grow with the overscan. The aspect ratio of the screen tells the Duo from other iPhones with a zoomed page; after unfolding the window is wider than screen.width and the overscan disappears
const PL = {
    w: innerWidth,
    h: innerHeight,
    vw: innerWidth,
    vh: innerHeight,
    duo: false,
    device: '',
    layout: 'bottom',
    orientation: 'height',
    panelMax: 0,
    panelW: 0,
  },
  UA = navigator.userAgent,
  IS_IPHONE = /iPhone/.test(UA),
  IS_IPAD = /iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
  IS_ANDROID = /Android/.test(UA),
  IS_MAC = !IS_IPHONE && !IS_IPAD && /Macintosh|Mac OS X/.test(UA),
  IS_WIN = /Windows/.test(UA),
  PANEL_DEFAULT_WIDTH = 384,
  MIN_SIDE_WIDTH = 640,
  MIN_SIDE_HEIGHT = 520;
// A pure decision about the layout by device, orientation and available space.
// In landscape on an unfolded Duo, a tablet and a computer that is large enough it puts the panel beside the reef ('side'),
// elsewhere a sheet from the bottom ('bottom'). At least half of the window width always stays for the reef.
function pickLayout(v) {
  const vw = Math.max(0, Number(v && v.vw) || 0),
    vh = Math.max(0, Number(v && v.vh) || 0),
    landscape = vw > vh,
    orientation = landscape ? 'width' : 'height',
    device = (v && v.device) || '',
    small = Boolean(v && v.duo) || device === 'duo' || device === 'iphone' || device === 'android',
    side = !small && landscape && vw >= MIN_SIDE_WIDTH && vh >= MIN_SIDE_HEIGHT,
    panelW = side ? Math.min(PANEL_DEFAULT_WIDTH, Math.floor(vw / 2)) : 0;
  return { mode: side ? 'side' : 'bottom', orientation, panelW };
}
function measureWindow() {
  const e = document.documentElement,
    vw = e.clientWidth,
    vh = e.clientHeight,
    dx = screen.width - vw,
    dy = screen.height - vh,
    duo =
      IS_IPHONE &&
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
  const big = PL.vw >= 600,
    device = duo
      ? 'duo'
      : IS_IPHONE || IS_IPAD
        ? big
          ? 'ipad'
          : 'iphone'
        : IS_ANDROID
          ? big
            ? 'android-large'
            : 'android'
          : IS_MAC
            ? 'mac'
            : IS_WIN
              ? 'win'
              : 'linux';
  if (device != PL.device) {
    PL.device = device;
    e.dataset.device = device;
  }
  const layout = pickLayout({ vw: PL.vw, vh: PL.vh, sw: screen.width, sh: screen.height, duo, device });
  PL.layout = layout.mode;
  if (e.dataset.layout != layout.mode) e.dataset.layout = layout.mode;
  PL.orientation = layout.orientation;
  PL.panelMax = layout.panelW;
  const sideW = layout.mode === 'side' && e.classList.contains('side-panel') ? layout.panelW : 0;
  PL.panelW = sideW;
  PL.w = duo ? screen.width : Math.max(1, innerWidth - sideW);
  PL.h = duo ? screen.height : innerHeight;
  if (e.style.getPropertyValue('--panel-w') != layout.panelW + 'px')
    e.style.setProperty('--panel-w', layout.panelW + 'px');
  if (duo)
    for (const k of ['w', 'h', 'vw', 'vh'])
      if (e.style.getPropertyValue('--' + k) != PL[k] + 'px') e.style.setProperty('--' + k, PL[k] + 'px');
}
addEventListener('scroll', () => {
  if (PL.duo && (scrollX || scrollY)) scrollTo(0, 0);
});
// It is measured right away and on every change of the window, not at the first frame: loading takes seconds and only a larger document lets the content under the Safari controls
measureWindow();
addEventListener('resize', measureWindow);
