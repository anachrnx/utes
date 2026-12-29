// ---------- panel: počítadlo snímků a základní nastavení. Existuje jen při spuštění s panelem, jinak se na obrazovku nic nepíše
const PANEL = H.has('panel');
let pocS = 0,
  pocT = 0,
  pocM = 0,
  pocKresli = () => {},
  panelObnov = () => {};
const pocitej = (d) => {
  if (!PANEL || d > 1000) return;
  pocS++;
  pocT += d;
  pocM = Math.max(pocM, d);
  if (pocT >= 500) {
    pocKresli((1000 * pocS) / pocT, pocM);
    pocS = pocT = pocM = 0;
  }
};
// obťuknutí skla: čtyři rohy po směru hodin od levého horního, do pěti vteřin; teprve pak se panel ukáže. Ťuknutí, které v obtahování pokračuje, už nekrmí
const TUK = { n: 0, t: 0, hotovo: null };
function tukni(x, y) {
  if (!TUK.hotovo) return false;
  const w = PL.vw,
    h = PL.vh,
    rx = Math.min(170, w * 0.27),
    ry = Math.min(170, h * 0.2),
    l = x < rx,
    p = x > w - rx,
    n = y < ry,
    d = y > h - ry,
    roh = l && n ? 0 : p && n ? 1 : p && d ? 2 : l && d ? 3 : -1,
    t = performance.now();
  if (TUK.n && t - TUK.t < 5000 && roh == TUK.n) {
    if (++TUK.n == 4) {
      TUK.n = 0;
      TUK.hotovo();
    }
    return true;
  }
  TUK.n = roh == 0 ? 1 : 0;
  TUK.t = t;
  return false;
}
if (PANEL) {
  try {
    Object.assign(NAS, JSON.parse(localStorage.getItem('utes-panel') || '{}'));
  } catch (e) {}
  const st = document.createElement('style');
  st.textContent = MENU_CSS;
  document.head.append(st);
  const TAJNE = H.get('panel') == 'tajne',
    KOREN = document.documentElement;
  const p = document.createElement('div');
  p.id = 'pn';
  p.dataset.z = 1;
  p.hidden = TAJNE;
  p.innerHTML = MENU_HTML();
  document.body.append(p);
  const $ = (i) => document.getElementById(i),
    tab = $('pt');
  // tah, který začal na útesu a skončil nad menu, musí útes dostat celý
  for (const e of ['pointerdown', 'wheel', 'keydown']) p.addEventListener(e, (x) => x.stopPropagation());
  for (const e of ['pointermove', 'pointerup', 'pointercancel'])
    p.addEventListener(e, (x) => {
      if (!dr) x.stopPropagation();
    });
  // ---- otevření a zavření. V tajném režimu bublina po zavření odplave; jinak zůstává a na počítači pohyb myší probudí kurzor
  let odT = 0,
    prT = 0,
    stah = null,
    nadPb = false;
  const otevreno = () => p.dataset.z == '0',
    zavri = (e) => {
      if (!otevreno()) return;
      const kl = (e && e.key) || p.querySelector(':focus-visible:not(#pt)');
      clearTimeout(prT);
      stah = null;
      tab.classList.remove('tahne');
      p.dataset.z = 1;
      tab.style.transform = '';
      $('pb').setAttribute('aria-expanded', false);
      if (p.contains(document.activeElement)) document.activeElement.blur();
      if (kl) $('pb').focus();
      if (typeof bokMenuStav == 'function') bokMenuStav(false);
      odplav();
    },
    odplav = (ms = TAJNE ? 6000 : 3000) => {
      clearTimeout(odT);
      odT = setTimeout(() => {
        KOREN.classList.remove('menu');
        if (!TAJNE) return;
        p.dataset.pryc = 1;
        odT = setTimeout(() => {
          p.hidden = true;
          delete p.dataset.pryc;
        }, 1500);
      }, ms);
    },
    otevri = (e) => {
      clearTimeout(odT);
      clearTimeout(prT);
      delete p.dataset.pryc;
      p.hidden = false;
      p.offsetWidth;
      p.dataset.z = 0;
      KOREN.classList.add('menu');
      $('pb').setAttribute('aria-expanded', true);
      if (typeof bokMenuStav == 'function') bokMenuStav(true);
      ukaz();
      dal();
      ((e && e.key) || (e && e.detail === 0) ? $('z_' + tab.dataset.s) || $('p_zpet') : tab).focus({
        preventScroll: true,
      });
    };
  if (TAJNE)
    TUK.hotovo = () => {
      if (otevreno()) return;
      zvukOdemkni();
      try {
        navigator.vibrate && navigator.vibrate(18);
      } catch (e) {}
      setTimeout(() => otevri(), 150);
    };
  const prepni = (e) => {
    zvukOdemkni();
    if (otevreno()) zavri(e);
    else otevri(e);
  };
  $('pb').onclick = prepni;
  // Duo: v pravém pruhu vedle Safari dotyk na stránku dojde, ale Safari pod ním prvek nenajde a tlačítko o něm neví. Pozná se tedy podle souřadnic, dřív než ho dostane útes a nakrmí ryby
  let stisk = null;
  const naPb = (e) => {
    const r = $('pb').getBoundingClientRect();
    return Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2) < 30;
  };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(
      t,
      (e) => {
        if (t == 'pointerdown') {
          if (!PL.duo || dr || p.hidden || p.dataset.pryc || e.isPrimary === false || !naPb(e)) return;
          stisk = e.pointerId;
        } else if (e.pointerId !== stisk) return;
        e.stopImmediatePropagation();
        const nad = t != 'pointercancel' && naPb(e),
          konec = t == 'pointerup' || t == 'pointercancel';
        $('pb').toggleAttribute('data-stisk', nad && !konec);
        if (!konec) return;
        stisk = null;
        if (t == 'pointerup' && nad) prepni();
      },
      true,
    );
  $('pb').onpointerenter = () => {
    nadPb = true;
    if (!p.dataset.pryc) clearTimeout(odT);
  };
  $('pb').onpointerleave = () => {
    nadPb = false;
    if (!otevreno() && !p.dataset.pryc) odplav();
  };
  if (!TAJNE)
    addEventListener('pointermove', (e) => {
      if (e.pointerType != 'mouse' || otevreno()) return;
      KOREN.classList.add('menu');
      if (!nadPb) odplav(3000);
    });
  $('p_skr').onclick = zavri;
  for (const k of [p, window])
    k.addEventListener('keydown', (e) => {
      if (e.key == 'Escape' && !e.repeat) otevreno() ? zavri(e) : otevri(e);
    });
  // ---- záložky: tabule stojí na dně a mění jen výšku, takže záložky zůstávají pod palcem
  const OBS = p.querySelector('.ob'),
    dal = () => OBS.classList.toggle('dal', OBS.scrollHeight - OBS.clientHeight - OBS.scrollTop > 4);
  OBS.onscroll = dal;
  const ZAL = [...p.querySelectorAll('[role=tab]')],
    KLIDNE = matchMedia('(prefers-reduced-motion:reduce)');
  let roste = null;
  const zaloz = (k, f) => {
    if (tab.dataset.s == k) return;
    const a = tab.offsetHeight;
    if (roste) roste.cancel(); // jinak by se cílová výška změřila uprostřed minulého přechodu
    tab.dataset.s = k;
    for (const z of ZAL) {
      const j = z.id == 'z_' + k;
      z.setAttribute('aria-selected', j);
      z.tabIndex = j ? 0 : -1;
      if (j && f) z.focus();
    }
    for (const x of OBS.children) x.hidden = x.id != 's_' + k;
    const strana = STRANKY.has(k);
    if (strana) ZAL[0].tabIndex = 0;
    $('p_zpet').hidden = !strana;
    OBS.scrollTop = 0;
    ukaz();
    dal();
    if (!KLIDNE.matches && PL.roz != 'bok')
      roste = tab.animate([{ height: a + 'px' }, { height: tab.offsetHeight + 'px' }], {
        duration: 320,
        easing: 'cubic-bezier(.22,.9,.24,1)',
      });
  };
  // verze, licence a podmínky mají každá svou obrazovku a tlačítko Zpět
  for (const b of p.querySelectorAll('button[data-s]')) b.onclick = () => zaloz(b.dataset.s);
  ZAL.forEach((z, i) => {
    z.onclick = () => zaloz(z.id.slice(2));
    z.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) zaloz(ZAL[(i + d + ZAL.length) % ZAL.length].id.slice(2), true);
    };
  });
  // na telefonu se tabule dá stáhnout dolů za úchyt nebo za záhlaví
  const stahZac = (e) => {
      if (PL.roz != 'spodek' || stah) return;
      stah = { y: e.clientY, t: e.timeStamp, id: e.pointerId };
      tab.classList.add('tahne');
    },
    stahJed = (e) => {
      if (stah && stah.id == e.pointerId) tab.style.transform = `translateY(${Math.max(0, e.clientY - stah.y)}px)`;
    },
    stahKon = (e) => {
      if (!stah || stah.id != e.pointerId) return;
      const y = e.clientY - stah.y,
        v = y / Math.max(1, e.timeStamp - stah.t);
      stah = null;
      tab.classList.remove('tahne');
      if (e.type == 'pointerup' && (y > 110 || (y > 24 && v > 0.5))) zavri();
      else tab.style.transform = '';
    };
  {
    const h = p.querySelector('header');
    h.style.touchAction = 'none';
    h.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      h.setPointerCapture(e.pointerId);
      stahZac(e);
    });
    h.addEventListener('pointermove', stahJed);
    h.addEventListener('pointerup', stahKon);
    h.addEventListener('pointercancel', stahKon);
  }
  // ---- hodnoty
  const R_ = [
    ['paprsky', tx('picture.rays'), 0, 2],
    ['odlesky', tx('picture.glints'), 0, 2],
    ['ostrost', tx('picture.blur'), 0, 1.6],
    ['castice', tx('picture.particles'), 0, 2],
    ['ryby', tx('picture.fish'), 0.1, 1],
  ];
  $('pr').innerHTML = R_.map(([k, n, a, b]) => tahlo('r_' + k, 'o_' + k, n, a, b, 0.1)).join('');
  const vyb = (i) => $(i).querySelector('input:checked').value,
    vybNa = (i, v) => {
      const q = [...$(i).querySelectorAll('input')],
        k = Math.max(
          0,
          q.findIndex((x) => +x.value == +v && (x.value === '') == (v === '')),
        );
      q[k].checked = true;
      $(i).style.setProperty('--i', k);
    },
    vybPri = (i, f) =>
      ($(i).onchange = () => {
        vybNa(i, vyb(i));
        f(vyb(i));
      }),
    na = (i, v) => {
      const e = $(i);
      e.value = v;
      e.style.setProperty('--f', `${((e.value - e.min) / (e.max - e.min)) * 100}%`);
    };
  const hodT = (d) => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'),
    stari = (v) => tx('age.day', { n: v });
  let fpsS = 0,
    fpsM = 0,
    oblS = '',
    posC = false;
  const doba = (t) => {
      const h = t.getHours(),
        d = h < 12,
        a = vyskaS(t);
      return tx(
        'daytime.' +
          (a < -9
            ? 'night'
            : a < 0
              ? d
                ? 'dawn'
                : 'dusk'
              : h < 9
                ? 'earlyMorning'
                : h < 11
                  ? 'morning'
                  : h < 14
                    ? 'noon'
                    : h < 18
                      ? 'afternoon'
                      : 'evening'),
      );
    },
    pocS_ = () =>
      tx(
        'sky.' +
          (POC.dest > 0.5
            ? POC.vitr > 40
              ? 'storm'
              : 'rain'
            : POC.mraky > 0.6
              ? 'overcast'
              : POC.mraky > 0.3
                ? 'partly'
                : 'clear'),
      );
  const obloha = () => {
    const t = TED(),
      k = [hodT(t), t.getDate(), POC.mraky, POC.dest, $('ob').clientWidth, $('ob').clientHeight].join();
    if (k == oblS) return;
    oblS = k;
    tab.style.setProperty('--voda', `rgba(${oblohaKresli($('ob_k'), t.getHours() + t.getMinutes() / 60, t, POC)},.80)`);
  };
  const STRANKY = new Map(O_APLIKACI.stranky.map((s) => [s.k, tx(`page.${s.k}.title`)]));
  const zahlavi = () => {
    const s = tab.dataset.s,
      t = TED();
    const [a, b] =
      s == 'more'
        ? [hodT(t), posC ? pocS_() : tx('header.sky', { daytime: doba(t), weather: pocS_() })]
        : s == 'ryba'
          ? [tx('summon.title'), tx('summon.hint')]
          : s == 'atlas'
            ? [
                tx('atlas.title'),
                tx('atlas.count', { n: ATLAS_VSE.length, here: ATLAS_VSE.filter((a) => a.tu()).length }),
              ]
            : s == 'koral'
              ? [
                  stari($('p_den').value),
                  tx(
                    'reef.' +
                      (EKO.zp > 0.5 ? 'ruined' : EKO.k > 0.7 ? 'healthy' : EKO.k > 0.45 ? 'weakening' : 'struggling'),
                  ),
                ]
              : STRANKY.has(s)
                ? [
                    STRANKY.get(s),
                    tx(O_APLIKACI.commit ? 'page.versionBuild' : 'page.version', {
                      version: O_APLIKACI.verze,
                      commit: O_APLIKACI.commit,
                    }),
                  ]
                : [
                    fpsS ? tx('value.fps', { n: Math.round(fpsS) }) : tx('picture.title'),
                    fpsS
                      ? tx('value.renderInfo', {
                          renderer: gl.jadro || 'WebGL2',
                          ms: fpsM.toFixed(0),
                          width: cv.width,
                          height: cv.height,
                        })
                      : '',
                  ];
    $('na_h').textContent = a;
    $('na_p').textContent = b;
  };
  const atlasUkaz = () => {
    if (tab.dataset.s != 'atlas') return;
    for (const a of ATLAS_VSE) {
      const e = $('a_' + a.k).querySelector('em'),
        [t, je] = atlasStav(a);
      if (e.textContent != t) e.textContent = t;
      e.classList.toggle('je', !!je);
    }
    vzacAtlasUkaz();
  };
  const ukaz = () => {
      for (const [k] of R_) {
        na('r_' + k, NAS[k]);
        $('o_' + k).textContent = tx('value.percent', { n: Math.round(NAS[k] * 100) });
      }
      na('p_zv', NAS.zvuk);
      $('o_zv').textContent = NAS.zvuk ? tx('value.percent', { n: NAS.zvuk }) : tx('sound.off');
      na('p_hu', NAS.hudba);
      $('o_hu').textContent = NAS.hudba ? tx('value.percent', { n: NAS.hudba }) : tx('sound.off');
      vybNa('p_kr', +NAS.krev ? 1 : 0);
      vybNa('pf', NAS.fps);
      vybNa('pm', NAS.mer);
      vybNa('p_us', NAS.uspora);
      const t = TED();
      $('p_cas').value = t.getHours() + t.getMinutes() / 60;
      $('p_cas').setAttribute('aria-valuetext', hodT(t));
      $('p_ted').hidden = !posC;
      na('p_den', DNU);
      $('o_den').textContent = DNU;
      ekUkaz();
      atlasUkaz();
      obloha();
      zahlavi();
    },
    uloz = () => {
      try {
        localStorage.setItem('utes-panel', JSON.stringify(NAS));
      } catch (e) {}
      ukaz();
    };
  const EK = [
    [tx('eco.corals'), (e) => e.k],
    [tx('eco.anemone'), (e) => e.a],
    [tx('eco.fish'), (e) => e.h],
    [tx('eco.fed'), (e) => e.s],
    [tx('eco.plankton'), (e) => e.p],
    [tx('eco.nutrients'), (e) => e.z],
    [tx('eco.algae'), ekoRas],
    [tx('eco.murk'), (e) => e.kal, 1],
    [tx('eco.silt'), (e) => e.hl, 1],
    [tx('eco.neglect'), (e) => e.zp, 1],
  ];
  $('ek').innerHTML = EK.map(
    ([n, , z], i) => `<div${z ? ' class="zle"' : ''}><span>${n}</span><i><b id="e${i}"></b></i></div>`,
  ).join('');
  // početnost druhů: čárka uprostřed proužku by byl běžný stav, plný proužek je přemnožení. Číslo je skutečný počet ryb na útesu
  const hej = (j) => () => (hejnoJ(j) ? hejnoJ(j).F.filter((F) => !F.pryc).length : 0),
    dra = (j) => () =>
      DNU < DRUHY_D[j].od ? 0 : j == 'murena' ? +jeTu(j) : RYBY.filter((F) => F.n == j && !F.odch).length,
    EN = [
      [tx('count.chromis'), 'c', hej('drobna')],
      [tx('count.anthias'), 'a', hej('anthias')],
      [tx('count.deep'), 'h', hej('bleskova')],
      [tx('count.grazers'), 'b', () => RYBY.filter((F) => !F.drav && !F.doma && !F.cist && !F.odch && !F.host).length],
      [tx('count.grouper'), 'kan', dra('kanic'), 1],
      [tx('count.lionfish'), 'per', dra('perutyn'), 1],
      [tx('count.trevally'), 'kra', dra('kranas'), 1],
      [tx('count.moray'), 'mur', dra('murena'), 1],
    ];
  $('en').innerHTML = EN.map(
    ([n, , , d], i) =>
      `<div${d ? ' class="dr"' : ''}><span>${n} <span id="n${i}"></span></span><i><b id="m${i}"></b></i></div>`,
  ).join('');
  const ekUkaz = () => {
    EK.forEach(([, f], i) => ($('e' + i).style.transform = `scaleX(${f(EKO).toFixed(3)})`));
    EN.forEach(([, k, f], i) => {
      const p = f();
      $('n' + i).textContent = p;
      $('m' + i).style.transform = `scaleX(${p ? mez(0, 1, EKO.n[k] / 1.4).toFixed(3) : 0})`;
    });
    if (typeof zasahObnovUI == 'function') zasahObnovUI();
  };
  vybPri('p_ry', (v) => (ekoRych = +v));
  // jazyk se uloží a stránka se načte znovu, texty se skládají jen při stavbě menu
  $('p_jaz').style.setProperty('--i', JAZYK == 'cs' ? 0 : 1);
  $('p_jaz').onchange = () => zmenJazyk(vyb('p_jaz'));
  const tyden = (pece, dn = 7) => {
    for (let i = 0; i < dn; i++) {
      if (pece) {
        ekoPece(0.6);
        for (let k = 0; k < 12; k++) ekoSnez();
      }
      ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: DNU >= 6, rok: rocni() }, 1);
    }
    ukaz();
    ekoT = 0;
    noveSvetlo(1.5);
  };
  $('p_bez').onclick = () => tyden(0);
  $('p_pec').onclick = () => tyden(1);
  $('p_mes0').onclick = () => tyden(0, 30);
  $('p_mes1').onclick = () => tyden(1, 30);
  $('p_zv').oninput = (e) => {
    NAS.zvuk = +e.target.value;
    zvukHlas(NAS.zvuk);
    uloz();
  };
  $('p_hu').oninput = (e) => {
    NAS.hudba = +e.target.value;
    hudbaHlas(NAS.hudba);
    uloz();
  };
  zvukUkaz = (v) => {
    NAS.zvuk = NAS.hudba = v;
    uloz();
  };
  if (NAS.zvuk) zvukHlas(NAS.zvuk);
  if (NAS.hudba) hudbaHlas(NAS.hudba);
  const pouzij = () => {
    FPS = +NAS.fps;
    MERPEV = +NAS.mer;
    const r = REZIM;
    REZIM = rezimZ(NAS.uspora);
    merZacni(r != REZIM);
    if (MERPEV) MERIT = MERPEV;
  };
  NAS.scena = '';
  // čas, měsíc, počasí a stáří se mění jen tady na obrazovce, uložený útes zůstává, jak je
  const ROZ0 = ROZD,
    POC0 = { ...POC },
    DNU0 = DNU;
  let mp = 0;
  const svetlo = () => {
    clearTimeout(mp);
    mp = setTimeout(() => {
      SVIT = mesNoc();
      noveSvetlo(1.4);
      svT = 20;
    }, 140);
  };
  // dokud nikdo nepohne sluncem, platí skutečná hodina i na minutu; změna měsíce mění jen datum
  const cas = (h) => {
      const w = vyb('p_mes'),
        o = new Date(Date.now() + ROZ0),
        d = new Date(+o),
        q = posC ? TED() : o;
      if (h === undefined) d.setHours(q.getHours(), q.getMinutes());
      else d.setHours(h | 0, Math.round((h % 1) * 60), 0, 0);
      if (w !== '') {
        let b = null,
          bs = -9;
        for (let i = -15; i <= 15; i++) {
          const e = new Date(+d + i * 864e5),
            f = mesic(e).faze,
            s = w == '1' ? f : -f;
          if (s > bs) {
            bs = s;
            b = e;
          }
        }
        d.setTime(+b);
      }
      ROZD = +d - Date.now();
      ukaz();
      svetlo();
    },
    casNa = (h) => {
      posC = true;
      cas(h);
    };
  const vek = () => {
    DNU = +$('p_den').value;
    rust();
    KUL = KOUL();
    RYBY.length = HEJNA.length = 0;
    ZRNA.length = 0;
    UVOD = false;
    UKAZ = null;
    osazeni();
    zadej(Ld, 0.5);
    ukaz();
  };
  $('p_cas').oninput = (e) => casNa(+e.target.value);
  vybPri('p_mes', () => cas());
  vybPri('p_poc', (v) => {
    POC =
      v === ''
        ? { ...POC0 }
        : { mraky: [0, 0.9, 1][v], dest: [0, 0, 6][v], vitr: [6, 14, 60][v], mam: true, pevne: true };
    ukaz();
    svetlo();
  });
  $('p_ted').onclick = () => {
    posC = false;
    cas();
  };
  // slunce se chytí kdekoli na obloze a jde za prstem; tah dolů stáhne tabuli
  {
    let t = null;
    const o = $('ob'),
      k = (e) => {
        const r = o.getBoundingClientRect(),
          v = mez(0, 23.75, Math.round(((e.clientX - r.left - 20) / (r.width - 40)) * 96) / 4);
        if (v != t.v) {
          t.v = v;
          $('p_cas').value = v;
          casNa(v);
        }
      };
    o.addEventListener('pointerdown', (e) => {
      if (t) return;
      t = { x: e.clientX, y: e.clientY, j: e.pointerType == 'mouse', id: e.pointerId };
      o.setPointerCapture(e.pointerId);
      if (t.j) k(e);
    });
    o.addEventListener('pointermove', (e) => {
      if (!t || t.id != e.pointerId) return;
      if (t.s) return stahJed(e);
      if (!t.j) {
        const x = Math.abs(e.clientX - t.x),
          y = e.clientY - t.y;
        if (y > 8 && y > x * 1.5 && PL.roz == 'spodek') {
          t.s = true;
          return stahZac(e);
        }
        if (x > 4 && x >= Math.abs(y)) t.j = true;
      }
      if (t.j) k(e);
    });
    const kon = (e) => {
      if (!t || t.id != e.pointerId) return;
      if (t.s) stahKon(e);
      else if (e.type == 'pointerup' && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 9) k(e);
      t = null;
    };
    o.addEventListener('pointerup', kon);
    o.addEventListener('pointercancel', kon);
  }
  $('p_den').oninput = (e) => {
    na('p_den', e.target.value);
    $('o_den').textContent = e.target.value;
    $('na_h').textContent = stari(e.target.value);
  };
  $('p_den').onchange = vek;
  // přivolání: kresba odplave, tabule se zavře a uvolní výhled
  const privolej = (i, f) =>
      ($(i).onclick = (e) => {
        const b = e.currentTarget;
        if (b.classList.contains('plave')) return;
        b.classList.add('plave');
        f();
        clearTimeout(prT);
        prT = setTimeout(() => zavri(), KLIDNE.matches ? 0 : 280);
        setTimeout(() => b.classList.remove('plave'), 800);
      }),
    host = (k) => () => {
      HOST = null;
      hostKdo = k;
      hostKdy = T;
    },
    vec = (t) => () => {
      UVOD = false;
      neporNova(t);
    };
  privolej('p_zel', host('zelva'));
  privolej('p_man', host('manta'));
  privolej('p_cis', () => {
    if (DNU < 18) {
      $('p_den').value = 60;
      vek();
    }
    if (!KLI) {
      kliT = 0;
      kam.cx = 0;
      kam.cy = mez(DOLE, NAHORE, STAN.p[1] + 2);
    }
  });
  for (const k of RYBY_MENU)
    if (k == 'klaun')
      privolej('p_f_klaun', () => {
        // klaun ze sasanky neodplave, proto se k ní obrátí obraz; na mladém útesu ještě žádná s klaunem není
        if (DNU < 6) {
          $('p_den').value = 60;
          vek();
        }
        UVOD = false;
        kam.cx = 0;
        kam.cy = mez(DOLE, NAHORE, SAS.p[1] + 2);
      });
    else privolej('p_f_' + k, () => privolejRybu(k));
  for (const [i, k] of [
    ['kan', 'kanic'],
    ['per', 'perutyn'],
    ['kra', 'kranas'],
    ['mur', 'murena'],
  ])
    privolej('p_d_' + i, () => {
      if (DNU < DRUHY_D[k].od) {
        $('p_den').value = 60;
        vek();
      }
      lovHned(k);
      const D = k == 'murena' ? MUR && MUR.hl : k != 'kranas' && (RYBY.find((F) => F.n == k) || {}).p;
      if (D) {
        kam.cx = 0;
        kam.cy = mez(DOLE, NAHORE, D[1] + 2);
      }
    });
  for (const b of p.querySelectorAll('[data-pri]')) b.onclick = () => $(b.dataset.pri).click();
  $('s_atlas').addEventListener('toggle', dal, true);
  privolej('p_mra', () => (mrakOd = T));
  privolej('p_hv', vec('hvezda'));
  privolej('p_la', vec('lahev'));
  privolej('p_si', vec('sit'));
  privolej('p_hl', () => {
    EKO.kh = 0.75;
    EKO.hl = 0.85;
    EKO.oc = [];
    ekoT = 0;
    EKV = ekoVid();
    noveSvetlo(4);
    zadej(Ld, 3);
  });
  for (const [i, k] of [
    ['oku', 'okus'],
    ['prp', 'proplav'],
    ['drb', 'drbani'],
    ['kry', 'kryt'],
    ['nar', 'naraz'],
  ])
    privolej('p_' + i, () => uskalyHned(k));
  vzacPanelZapoj(privolej, { casNa, vek, vybNa, $ });
  for (const [k] of R_)
    $('r_' + k).oninput = (e) => {
      NAS[k] = +e.target.value;
      uloz();
    };
  $('r_ostrost').onchange = () => zadej(Ld, 0.4);
  vybPri('p_kr', (v) => {
    NAS.krev = +v;
    uloz();
  });
  vybPri('pf', (v) => {
    NAS.fps = v;
    pouzij();
    uloz();
  });
  vybPri('pm', (v) => {
    NAS.mer = v;
    pouzij();
    uloz();
  });
  vybPri('p_us', (v) => {
    NAS.uspora = v;
    pouzij();
    uloz();
  });
  $('pz').onclick = () => {
    merZapomen();
    Object.assign(NAS, NAS0);
    NAS.scena = '';
    zvukHlas(0);
    hudbaHlas(0);
    NEPO = null;
    vzacZastav();
    pouzij();
    for (const F of RYBY) if (F.host) F.host = -1; // hosté odplují
    ROZD = ROZ0;
    posC = false;
    POC = { ...POC0 };
    vybNa('p_mes', '');
    vybNa('p_poc', '');
    EKO = EKO0();
    if (typeof zasahReset == 'function') zasahReset();
    ekoRych = 1;
    vybNa('p_ry', 1);
    ekoT = 0;
    if (DNU != DNU0) {
      $('p_den').value = DNU0;
      vek();
    }
    if (typeof vyzkumNastavRezim == 'function') vyzkumNastavRezim(NAS.rezim, false);
    uloz();
    svetlo();
  };
  let poslRoz = PL.roz;
  addEventListener('resize', () => {
    if (PL.roz != poslRoz) {
      poslRoz = PL.roz;
      if (roste) {
        roste.cancel();
        roste = null;
      }
      stah = null;
      tab.classList.remove('tahne');
      tab.style.transform = '';
      if (typeof bokObnov == 'function') bokObnov();
    }
    if (otevreno()) {
      obloha();
      dal();
    }
  });
  pocKresli = (f, m) => {
    fpsS = f;
    fpsM = m;
    if (!otevreno()) return;
    ekUkaz();
    atlasUkaz();
    obloha();
    zahlavi();
  };
  pouzij();
  if (typeof zasahPripojUI == 'function') zasahPripojUI();
  panelObnov = () => {
    if (otevreno()) ukaz();
  };
}
