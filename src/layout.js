// ---------- rozložení: místo pro boční panel (#vyzkum-panel) vedle útesu a přepínač jeho skrytí
// Obsah výzkumného panelu (grafy, zásahy, kartu tvora) sem zapisují jiné soubory; tady se jen připraví prázdný prvek a jeho pozice.
const ROZ_TEXTY = {
  cs: {
    panel: 'Panel výzkumu',
    skryt: 'Skrýt panel',
    zobrazit: 'Zobrazit panel',
  },
  en: {
    panel: 'Research panel',
    skryt: 'Hide panel',
    zobrazit: 'Show panel',
  },
};
const ROZ_CSS = `
[data-roz=bok].bok-panel #c{width:calc(100vw - var(--panel-w,384px))}
#vyzkum-panel{position:fixed;z-index:8;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;color:#eef8fa;background:rgba(9,56,76,.82);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;pointer-events:auto;touch-action:pan-y;transition:transform .35s cubic-bezier(.22,.9,.24,1),opacity .22s,visibility .35s}
#vyzkum-panel[hidden]{display:none!important}
#vyzkum-panel:focus-visible,#bok-skr:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
[data-roz=bok] #vyzkum-panel{top:0;right:0;bottom:0;left:auto;width:var(--panel-w,384px);max-width:50vw;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) 16px;border-radius:0;box-shadow:inset 1px 0 0 rgba(214,242,248,.18)}
[data-roz=spodek] #vyzkum-panel{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));top:auto;width:auto;max-width:480px;max-height:min(62vh,calc(100% - 64px));margin:0 auto;padding:16px 16px max(16px,env(safe-area-inset-bottom));border-radius:28px;box-shadow:0 18px 50px rgba(1,16,28,.38),inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28)}
.duo #vyzkum-panel{position:absolute;max-width:calc(var(--vw) - 16px);right:auto;left:8px;width:calc(var(--vw) - 16px);bottom:max(8px,env(safe-area-inset-bottom));max-height:calc(var(--vh) - 64px)}
html.bok-skryto #vyzkum-panel{opacity:0;visibility:hidden;pointer-events:none}
[data-roz=bok].bok-skryto #vyzkum-panel{transform:translateX(100%)}
[data-roz=spodek].bok-skryto #vyzkum-panel{transform:translateY(calc(100% + 24px))}
#bok-skr{position:fixed;z-index:8;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;padding:0;margin:0;border:0;border-radius:999px;pointer-events:auto;cursor:pointer;touch-action:manipulation;color:rgba(244,251,255,.96);background:rgba(8,36,52,.64);-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);box-shadow:inset 0 0 0 1px rgba(214,242,248,.22),0 6px 20px rgba(0,12,24,.32);transition:transform .35s cubic-bezier(.22,.9,.24,1),right .35s cubic-bezier(.22,.9,.24,1),opacity .22s}
#bok-skr[hidden]{display:none!important}
#bok-skr svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;transition:transform .25s cubic-bezier(.22,.9,.24,1)}
[data-roz=bok] #bok-skr{top:max(16px,env(safe-area-inset-top));right:calc(var(--panel-w,384px) + 12px)}
[data-roz=bok].bok-skryto #bok-skr{right:max(16px,env(safe-area-inset-right))}
[data-roz=bok] #bok-skr svg{transform:rotate(-90deg)}
[data-roz=bok].bok-skryto #bok-skr svg{transform:rotate(90deg)}
[data-roz=spodek] #bok-skr{right:max(16px,env(safe-area-inset-right));bottom:min(calc(62vh + 16px),calc(100% - 56px))}
[data-roz=spodek].bok-skryto #bok-skr{right:auto;left:50%;transform:translateX(-50%);bottom:max(16px,env(safe-area-inset-bottom))}
[data-roz=spodek].bok-skryto #bok-skr svg{transform:rotate(180deg)}
.duo #bok-skr{position:absolute;right:auto;left:calc(var(--vw) - 56px);bottom:min(calc(62vh + 16px),calc(var(--vh) - 56px))}
.duo.bok-skryto #bok-skr{left:calc(var(--vw) / 2);transform:translateX(-50%)}
@media(prefers-reduced-motion:reduce){#vyzkum-panel,#bok-skr,#bok-skr svg{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){#vyzkum-panel,#bok-skr{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.45)}}
`;

let bokMenuOtevreno = false,
  bokSkryto = false,
  BOK_EL = null,
  BOK_SKR = null;

function bokTexty() {
  if (typeof tx == 'function')
    return { panel: tx('layout.panel'), skryt: tx('layout.hide'), zobrazit: tx('layout.show') };
  return ROZ_TEXTY.cs;
}
function bokVyzkumViditelny() {
  return Boolean(BOK_EL && !BOK_EL.hidden && (BOK_EL.childNodes.length || BOK_EL.textContent.trim()));
}
function bokObnov() {
  const e = document.documentElement,
    vyz = bokVyzkumViditelny(),
    vyzOtevren = vyz && !bokSkryto,
    bokAktivni = PL.roz === 'bok' && (bokMenuOtevreno || vyzOtevren);
  e.classList.toggle('bok-panel', bokAktivni);
  e.classList.toggle('bok-skryto', vyz && bokSkryto);
  if (BOK_SKR) {
    const t = bokTexty();
    BOK_SKR.hidden = !vyz;
    BOK_SKR.setAttribute('aria-expanded', String(vyzOtevren));
    BOK_SKR.setAttribute('aria-label', vyzOtevren ? t.skryt : t.zobrazit);
  }
  zmerOkno();
}
function bokMenuStav(otevreno) {
  bokMenuOtevreno = Boolean(otevreno);
  bokObnov();
}
function bokSkryj(skryt) {
  bokSkryto = Boolean(skryt);
  bokObnov();
}
{
  const st = document.createElement('style');
  st.textContent = ROZ_CSS;
  document.head.append(st);

  const t = bokTexty();
  BOK_EL = document.getElementById('vyzkum-panel');
  if (!BOK_EL) {
    BOK_EL = document.createElement('aside');
    BOK_EL.id = 'vyzkum-panel';
    BOK_EL.setAttribute('aria-label', t.panel);
    BOK_EL.hidden = true;
    document.body.append(BOK_EL);
  }
  BOK_SKR = document.createElement('button');
  BOK_SKR.type = 'button';
  BOK_SKR.id = 'bok-skr';
  BOK_SKR.hidden = true;
  BOK_SKR.setAttribute('aria-controls', 'vyzkum-panel');
  BOK_SKR.setAttribute('aria-expanded', 'false');
  BOK_SKR.setAttribute('aria-label', t.skryt);
  BOK_SKR.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg>';
  document.body.append(BOK_SKR);

  BOK_SKR.onclick = () => {
    bokSkryj(!bokSkryto);
    if (bokSkryto) BOK_SKR.focus();
  };
  for (const el of [BOK_EL, BOK_SKR]) {
    for (const ev of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(ev, (x) => x.stopPropagation());
    for (const ev of ['pointermove', 'pointerup', 'pointercancel'])
      el.addEventListener(ev, (x) => {
        if (typeof dr == 'undefined' || !dr) x.stopPropagation();
      });
  }
  BOK_EL.addEventListener('keydown', (e) => {
    if (e.key == 'Escape' && !e.repeat && !bokSkryto) {
      e.preventDefault();
      bokSkryj(true);
      BOK_SKR.focus();
    }
  });
  if (typeof MutationObserver != 'undefined') {
    new MutationObserver(() => bokObnov()).observe(BOK_EL, {
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style'],
      childList: true,
    });
  }
  addEventListener('resize', bokObnov);
  addEventListener('orientationchange', bokObnov);
  window.utesBokObnov = bokObnov;
  bokObnov();
}
