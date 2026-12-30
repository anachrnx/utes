// ---------- panel: frame counter and basic settings. It exists only when started with the panel, otherwise nothing is written on the screen
const PANEL = H.has('panel');
let menuClose = () => {}, // closes the menu from outside, for example when a film starts
  menuAtlas = () => {}; // opens the menu at the description of a creature
let weatherS = 0,
  weatherT = 0,
  weatherM = 0,
  weatherDraw = () => {},
  panelRefresh = () => {};
const calculate = (d) => {
  if (!PANEL || d > 1000) return;
  weatherS++;
  weatherT += d;
  weatherM = Math.max(weatherM, d);
  if (weatherT >= 500) {
    weatherDraw((1000 * weatherS) / weatherT, weatherM);
    weatherS = weatherT = weatherM = 0;
  }
};
// tapping around the glass: four corners clockwise from the top left one, within five seconds; only then does the panel show. A tap that goes on with the round no longer feeds
const CORNER_TAPS = { n: 0, t: 0, finished: null };
function tapCorner(x, y) {
  if (!CORNER_TAPS.finished) return false;
  const w = PL.vw,
    h = PL.vh,
    rx = Math.min(170, w * 0.27),
    ry = Math.min(170, h * 0.2),
    l = x < rx,
    p = x > w - rx,
    n = y < ry,
    d = y > h - ry,
    cornerIdx = l && n ? 0 : p && n ? 1 : p && d ? 2 : l && d ? 3 : -1,
    t = performance.now();
  if (CORNER_TAPS.n && t - CORNER_TAPS.t < 5000 && cornerIdx == CORNER_TAPS.n) {
    if (++CORNER_TAPS.n == 4) {
      CORNER_TAPS.n = 0;
      CORNER_TAPS.finished();
    }
    return true;
  }
  CORNER_TAPS.n = cornerIdx == 0 ? 1 : 0;
  CORNER_TAPS.t = t;
  return false;
}
if (PANEL) {
  try {
    Object.assign(SETTINGS, JSON.parse(localStorage.getItem('utes-panel') || '{}'));
  } catch (e) {}
  const st = document.createElement('style');
  st.textContent = MENU_CSS;
  document.head.append(st);
  const SECRET = H.get('panel') == 'secret',
    ROOT_EL = document.documentElement;
  const p = document.createElement('div');
  p.id = 'pn';
  p.dataset.z = 1;
  p.hidden = SECRET;
  p.innerHTML = MENU_HTML();
  document.body.append(p);
  const $ = (i) => document.getElementById(i),
    tab = $('pt');
  // a drag that started on the reef and ended over the menu has to be given to the reef whole
  for (const e of ['pointerdown', 'wheel', 'keydown']) p.addEventListener(e, (x) => x.stopPropagation());
  for (const e of ['pointermove', 'pointerup', 'pointercancel'])
    p.addEventListener(e, (x) => {
      if (!dr) x.stopPropagation();
    });
  // ---- opening and closing. In the secret mode the bubble floats away after closing; otherwise it stays, and on a computer a mouse move wakes the cursor
  let openT = 0,
    pressT = 0,
    pullState = null,
    abovePb = false;
  const opened = () => p.dataset.z == '0',
    close = (e) => {
      if (!opened()) return;
      const kl = (e && e.key) || p.querySelector(':focus-visible:not(#pt)');
      clearTimeout(pressT);
      pullState = null;
      tab.classList.remove('pulls');
      p.dataset.z = 1;
      tab.style.transform = '';
      $('pb').setAttribute('aria-expanded', false);
      if (p.contains(document.activeElement)) document.activeElement.blur();
      if (kl) $('pb').focus();
      if (typeof sideMenuState == 'function') sideMenuState(false);
      swimAway();
    },
    swimAway = (ms = SECRET ? 6000 : 3000) => {
      clearTimeout(openT);
      openT = setTimeout(() => {
        ROOT_EL.classList.remove('menu');
        if (!SECRET) return;
        p.dataset.gone = 1;
        openT = setTimeout(() => {
          p.hidden = true;
          delete p.dataset.gone;
        }, 1500);
      }, ms);
    },
    open = (e) => {
      clearTimeout(openT);
      clearTimeout(pressT);
      delete p.dataset.gone;
      p.hidden = false;
      p.offsetWidth;
      p.dataset.z = 0;
      ROOT_EL.classList.add('menu');
      $('pb').setAttribute('aria-expanded', true);
      if (typeof sideMenuState == 'function') sideMenuState(true);
      show();
      updateMore();
      ((e && e.key) || (e && e.detail === 0) ? $('z_' + tab.dataset.s) || $('p_back') : tab).focus({
        preventScroll: true,
      });
    };
  menuClose = close;
  if (SECRET)
    CORNER_TAPS.finished = () => {
      if (opened()) return;
      soundUnlock();
      try {
        navigator.vibrate && navigator.vibrate(18);
      } catch (e) {}
      setTimeout(() => open(), 150);
    };
  const toggle = (e) => {
    soundUnlock();
    if (opened()) close(e);
    else open(e);
  };
  $('pb').onclick = toggle;
  // Duo: in the right strip next to Safari a touch reaches the page, but Safari finds no element under it and the button does not know about it. So it is recognised by coordinates, before the reef gets it and feeds the fish
  let press = null;
  const setPb = (e) => {
    const r = $('pb').getBoundingClientRect();
    return Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2) < 30;
  };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(
      t,
      (e) => {
        if (t == 'pointerdown') {
          if (!PL.duo || dr || p.hidden || p.dataset.gone || e.isPrimary === false || !setPb(e)) return;
          press = e.pointerId;
        } else if (e.pointerId !== press) return;
        e.stopImmediatePropagation();
        const above = t != 'pointercancel' && setPb(e),
          end = t == 'pointerup' || t == 'pointercancel';
        $('pb').toggleAttribute('data-press', above && !end);
        if (!end) return;
        press = null;
        if (t == 'pointerup' && above) toggle();
      },
      true,
    );
  $('pb').onpointerenter = () => {
    abovePb = true;
    if (!p.dataset.gone) clearTimeout(openT);
  };
  $('pb').onpointerleave = () => {
    abovePb = false;
    if (!opened() && !p.dataset.gone) swimAway();
  };
  if (!SECRET)
    addEventListener('pointermove', (e) => {
      if (e.pointerType != 'mouse' || opened()) return;
      ROOT_EL.classList.add('menu');
      if (!abovePb) swimAway(3000);
    });
  $('p_hide').onclick = close;
  for (const k of [p, window])
    k.addEventListener('keydown', (e) => {
      if (e.key == 'Escape' && !e.repeat) opened() ? close(e) : open(e);
    });
  // ---- tabs: the sheet stands on the bottom and changes only its height, so the tabs stay under the thumb
  const CONTENT_EL = p.querySelector('.content'),
    updateMore = () =>
      CONTENT_EL.classList.toggle(
        'farther',
        CONTENT_EL.scrollHeight - CONTENT_EL.clientHeight - CONTENT_EL.scrollTop > 4,
      );
  CONTENT_EL.onscroll = updateMore;
  const TABS = [...p.querySelectorAll('[role=tab]')],
    REDUCED_MOTION = matchMedia('(prefers-reduced-motion:reduce)');
  let growing = null;
  // screens with text and details of the picture open from Settings and the Back button leads where the player came from
  const PAGES = new Map([
      ...ABOUT_APP.pages.map((s) => [s.k, tx(`page.${s.k}.title`)]),
      ['picture', tx('picture.title')],
    ]),
    SCROLLED = {}; // where each tab was scrolled to
  // f: select the tab too (arrows on the keyboard), kb: it came from the keyboard, so the selection frame is visible
  const openTab = (k, f, kl = false) => {
    const previous = tab.dataset.s;
    if (previous == k) return;
    const a = tab.offsetHeight,
      isPage = PAGES.has(k);
    if (growing) growing.cancel(); // otherwise the target height would be measured in the middle of the last transition
    SCROLLED[previous] = CONTENT_EL.scrollTop;
    tab.dataset.s = k;
    for (const z of TABS) {
      const j = z.id == 'z_' + (isPage ? 'settings' : k);
      z.setAttribute('aria-selected', j);
      z.tabIndex = j ? 0 : -1;
      if (j && f) z.focus();
    }
    for (const x of CONTENT_EL.children) x.hidden = x.id != 's_' + k;
    $('p_back').hidden = !isPage;
    CONTENT_EL.scrollTop = isPage ? 0 : SCROLLED[k] || 0;
    // a hidden button would lose the keyboard: it moves to Back and after the return again to the row it left from
    if (isPage) $('p_back').focus({ preventScroll: true, focusVisible: kl });
    else if (PAGES.has(previous) && !f && document.activeElement != $('z_' + k))
      p.querySelector(`.link[data-s="${previous}"]`).focus({ preventScroll: true, focusVisible: kl });
    show();
    updateMore();
    if (!REDUCED_MOTION.matches && PL.layout != 'side')
      growing = tab.animate([{ height: a + 'px' }, { height: tab.offsetHeight + 'px' }], {
        duration: 320,
        easing: 'cubic-bezier(.22,.9,.24,1)',
      });
  };
  for (const b of p.querySelectorAll('button[data-s]')) b.onclick = (e) => openTab(b.dataset.s, false, !e.detail);
  TABS.forEach((z, i) => {
    z.onclick = () => openTab(z.id.slice(2));
    z.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) openTab(TABS[(i + d + TABS.length) % TABS.length].id.slice(2), true);
    };
  });
  // groups of creatures in the Life tab
  const group = (k) => {
    syncPick('p_group', k);
    for (const [j] of ATLAS_GROUPS) $('group_' + j).hidden = j != k;
    CONTENT_EL.scrollTop = 0;
    updateMore();
  };
  // link from the creature card: opens the menu right at its description
  menuAtlas = (k) => {
    const d = $('a_' + k);
    if (!d) return;
    if (!opened()) open();
    openTab('atlas');
    group(d.closest('.group').id.slice('group_'.length));
    d.open = true;
    d.scrollIntoView({ block: 'center' });
  };
  // on a phone the sheet can be pulled down by the handle or the header
  const pullStart = (e) => {
      if (PL.layout != 'bottom' || pullState) return;
      pullState = { y: e.clientY, t: e.timeStamp, id: e.pointerId };
      tab.classList.add('pulls');
    },
    pullUnit = (e) => {
      if (pullState && pullState.id == e.pointerId)
        tab.style.transform = `translateY(${Math.max(0, e.clientY - pullState.y)}px)`;
    },
    pullEnd = (e) => {
      if (!pullState || pullState.id != e.pointerId) return;
      const y = e.clientY - pullState.y,
        v = y / Math.max(1, e.timeStamp - pullState.t);
      pullState = null;
      tab.classList.remove('pulls');
      if (e.type == 'pointerup' && (y > 110 || (y > 24 && v > 0.5))) close();
      else tab.style.transform = '';
    };
  {
    const h = p.querySelector('header');
    h.style.touchAction = 'none';
    h.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      h.setPointerCapture(e.pointerId);
      pullStart(e);
    });
    h.addEventListener('pointermove', pullUnit);
    h.addEventListener('pointerup', pullEnd);
    h.addEventListener('pointercancel', pullEnd);
  }
  // ---- values
  const R_ = [
    ['sunRays', tx('picture.rays'), 0, 2],
    ['glints', tx('picture.glints'), 0, 2],
    ['sharpness', tx('picture.blur'), 0, 1.6],
    ['particles', tx('picture.particles'), 0, 2],
    ['fishes', tx('picture.fish'), 0.1, 1],
  ];
  $('pr').innerHTML = R_.map(([k, n, a, b]) => dragSlider('r_' + k, 'o_' + k, n, a, b, 0.1)).join('');
  const pickPoints = (i) => $(i).querySelector('input:checked').value,
    syncPick = (i, v) => {
      const q = [...$(i).querySelectorAll('input')],
        k = Math.max(
          0,
          q.findIndex((x) => x.value === String(v) || (x.value !== '' && v !== '' && +x.value == +v)),
        );
      q[k].checked = true;
      $(i).style.setProperty('--i', k);
    },
    pickOn = (i, f) =>
      ($(i).onchange = () => {
        syncPick(i, pickPoints(i));
        f(pickPoints(i));
      }),
    closeUpText = (i, f) => ($(i).onchange = () => f(+$(i).checked)),
    na = (i, v) => {
      const e = $(i);
      e.value = v;
      e.style.setProperty('--f', `${((e.value - e.min) / (e.max - e.min)) * 100}%`);
    };
  const clockText = (d) => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'),
    age = (v) => tx('age.day', { n: v });
  let fpsS = 0,
    fpsM = 0,
    skyS = '',
    posC = false;
  const period = (t) => {
      const h = t.getHours(),
        d = h < 12,
        a = heightS(t);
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
    weatherS = () =>
      tx(
        'sky.' +
          (WEATHER.rain > 0.5
            ? WEATHER.wind > 40
              ? 'storm'
              : 'rain'
            : WEATHER.clouds > 0.6
              ? 'overcast'
              : WEATHER.clouds > 0.3
                ? 'partly'
                : 'clear'),
      );
  const skyDome = () => {
    const t = NOW(),
      k = [clockText(t), t.getDate(), WEATHER.clouds, WEATHER.rain, $('p_sky').clientWidth, $('p_sky').clientHeight].join();
    if (k == skyS) return;
    skyS = k;
    tab.style.setProperty('--water', `rgba(${skyDraw($('p_skyDrawing'), t.getHours() + t.getMinutes() / 60, t, WEATHER)},.86)`);
  };
  const VERSION = tx(ABOUT_APP.commit ? 'page.versionBuild' : 'page.version', {
      version: ABOUT_APP.version,
      commit: ABOUT_APP.commit,
    }),
    // what stands in the header of each tab: the title and the line below it
    HEADER = {
      more: () => [
        clockText(NOW()),
        posC ? weatherS() : tx('header.sky', { daytime: period(NOW()), weather: weatherS() }),
      ],
      atlas: () => [
        tx('atlas.title'),
        tx('atlas.count', { n: ATLAS_ALL.length, here: ATLAS_ALL.filter((a) => a.here()).length }),
      ],
      coral: () => [
        age($('p_day').value),
        tx(
          'reef.' +
            (ECO.neglect > 0.5 ? 'ruined' : ECO.k > 0.7 ? 'healthy' : ECO.k > 0.45 ? 'weakening' : 'struggling'),
        ),
      ],
      settings: () => [tx('settings.title'), VERSION],
      picture: () => [
        PAGES.get('picture'),
        tx('value.renderInfo', {
          fps: fpsS ? Math.round(fpsS) : '…',
          renderer: gl.engine || 'WebGL2',
          width: cv.width,
          height: cv.height,
        }),
      ],
      lab: () => [
        tx('lab.title'),
        `${ENVIRONMENT} · ${ABOUT_APP.version}${ABOUT_APP.commit ? ' · ' + ABOUT_APP.commit : ''}`,
      ],
    };
  const headerPart = () => {
    const [a, b] = (HEADER[tab.dataset.s] || (() => [PAGES.get(tab.dataset.s), VERSION]))();
    $('p_title').textContent = a;
    $('p_subtitle').textContent = b;
  };
  const atlasShow = () => {
    if (tab.dataset.s != 'atlas') return;
    for (const a of ATLAS_ALL) {
      const e = $('a_' + a.k).querySelector('em'),
        [t, is] = atlasState(a);
      if (e.textContent != t) e.textContent = t;
      e.classList.toggle('here', !!is);
    }
    rareAtlasShow();
  };
  const show = () => {
      for (const [k] of R_) {
        na('r_' + k, SETTINGS[k]);
        $('o_' + k).textContent = tx('value.percent', { n: Math.round(SETTINGS[k] * 100) });
      }
      na('p_sound', SETTINGS.sound);
      $('o_sound').textContent = SETTINGS.sound ? tx('value.percent', { n: SETTINGS.sound }) : tx('sound.off');
      na('p_music', SETTINGS.music);
      $('o_music').textContent = SETTINGS.music ? tx('value.percent', { n: SETTINGS.music }) : tx('sound.off');
      $('p_voice').checked = !!+SETTINGS.narratorOn;
      $('p_blood').checked = !!+SETTINGS.blood;
      syncPick('pf', SETTINGS.fps);
      syncPick('pm', SETTINGS.scale);
      syncPick('p_saving', SETTINGS.saving);
      const t = NOW();
      $('p_time').value = t.getHours() + t.getMinutes() / 60;
      $('p_time').setAttribute('aria-valuetext', clockText(t));
      $('p_now').hidden = !posC;
      na('p_day', DAYS);
      $('o_day').textContent = DAYS;
      ecoShow();
      atlasShow();
      skyDome();
      headerPart();
      if (tab.dataset.s == 'lab') labShow();
    },
    save = () => {
      try {
        localStorage.setItem('utes-panel', JSON.stringify(SETTINGS));
      } catch (e) {}
      show();
    };
  const labShow = DEV ? devConnect($, () => ({ fps: fpsS, ms: fpsM })) : () => {};
  // gauges of the ecosystem in the order in which they stand in the Health tab (menu.js)
  const EK = [
    (e) => e.k,
    (e) => e.a,
    (e) => e.h,
    (e) => e.s,
    (e) => e.p,
    (e) => e.z,
    ecoAlgae,
    (e) => e.turbidity,
    (e) => e.hl,
    (e) => e.neglect,
  ];
  // abundance of species: about two thirds of the bar is the usual state, a full bar is overpopulation. WHO_IS_HERE in menu.js keeps the order. The number is the real count of fish on the reef
  const schoolLines = (j) => () => (schoolKind(j) ? schoolKind(j).F.filter((F) => !F.gone).length : 0),
    redrawAfter = (j) => () =>
      DAYS < PREDATOR_KINDS[j].from ? 0 : j == 'moray' ? +isHere(j) : FISH.filter((F) => F.n == j && !F.leaving).length,
    EN = [
      ['c', schoolLines('chromis')],
      ['a', schoolLines('anthias')],
      ['h', schoolLines('flashlight')],
      ['b', () => FISH.filter((F) => !F.predatory && !F.atHome && !F.cleaned && !F.leaving && !F.host).length],
      ['groupers', redrawAfter('grouper')],
      ['lionfishes', redrawAfter('lionfish')],
      ['jacks', redrawAfter('jack')],
      ['morays', redrawAfter('moray')],
    ];
  const ecoShow = () => {
    EK.forEach((f, i) => {
      const v = f(ECO);
      $('e' + i).style.transform = `scaleX(${clampTo(0, 1, v).toFixed(3)})`;
      $('oe' + i).textContent = tx('value.percent', { n: Math.round(v * 100) });
    });
    EN.forEach(([k, f], i) => {
      const n = f(),
        e = $('n' + i);
      e.textContent = n;
      e.parentElement.classList.toggle('missing', !n);
      $('m' + i).style.transform = `scaleX(${n ? clampTo(0, 1, ECO.n[k] / 1.4).toFixed(3) : 0})`;
    });
    if (typeof disturbanceRefreshUi == 'function') disturbanceRefreshUi();
  };
  pickOn('p_rate', (v) => (ecoSpeed = +v));
  $('p_group').onchange = () => group(pickPoints('p_group'));
  $('p_charts').onclick = () => {
    const g = researchOpened || 'k'; // in a narrow window switching the mode hides the chart, but the player has just tapped it
    close();
    researchSetMode('research');
    if (researchOpened != g) researchOpenGraph(g);
  };
  // the language is saved and the page loads again, texts are put together only while the menu is built
  $('p_lang').style.setProperty('--i', LANG == 'cs' ? 0 : 1);
  $('p_lang').onchange = () => changeLang(pickPoints('p_lang'));
  const weekOf = (careLevel, dn = 7) => {
    for (let i = 0; i < dn; i++) {
      if (careLevel) {
        ecoCare(0.6);
        for (let k = 0; k < 12; k++) ecoEat();
      }
      ecoStep(ECO, { sv: 0.8, storminess: 0, clownfish: DAYS >= 6, year: seasonal() }, 1);
      ECO_HIST.t += 1;
      ecoHistorySample(true);
    }
    reefGrowsOlder(dn);
    show();
    ecoT = 0;
    newLight(1.5);
  };
  $('p_neglect').onclick = () => weekOf(0);
  $('p_care').onclick = () => weekOf(1);
  $('p_moon0').onclick = () => weekOf(0, 30);
  $('p_moon1').onclick = () => weekOf(1, 30);
  $('p_sound').oninput = (e) => {
    SETTINGS.sound = +e.target.value;
    soundVolume(SETTINGS.sound);
    save();
  };
  $('p_music').oninput = (e) => {
    SETTINGS.music = +e.target.value;
    musicVolume(SETTINGS.music);
    save();
  };
  closeUpText('p_voice', (v) => {
    SETTINGS.narratorOn = v;
    NARRATOR.toggle(!!SETTINGS.narratorOn);
    save();
  });
  NARRATOR.toggle(!!+SETTINGS.narratorOn);
  soundShow = (v) => {
    SETTINGS.sound = SETTINGS.music = v;
    save();
  };
  if (SETTINGS.sound) soundVolume(SETTINGS.sound);
  if (SETTINGS.music) musicVolume(SETTINGS.music);
  const useIt = () => {
    FPS = +SETTINGS.fps;
    RESOLUTION_FIXED = +SETTINGS.scale;
    const r = MODE;
    MODE = modeFrom(SETTINGS.saving);
    measureStart(r != MODE);
    if (RESOLUTION_FIXED) RES_SCALE = RESOLUTION_FIXED;
  };
  SETTINGS.scene = '';
  // time, moon, weather and age change only here on the screen, the saved reef stays as it is
  const TIME_SHIFT0 = TIME_SHIFT,
    WEATHER0 = { ...WEATHER },
    DAYS0 = DAYS;
  let mp = 0;
  const light = () => {
    clearTimeout(mp);
    mp = setTimeout(() => {
      GLOW = moonNight();
      newLight(1.4);
      worldT = 20;
    }, 140);
  };
  // until somebody moves the sun, the real time holds to the minute; changing the moon changes only the date
  const time = (h) => {
      setFilmTime(h, pickPoints('p_moon'), TIME_SHIFT0, posC);
      show();
      light();
    },
    timeAt = (h) => {
      posC = true;
      time(h);
    };
  const ageOf = () => {
    DAYS = +$('p_day').value;
    growth();
    COLLISION_FIELD = GET_COLLISION_FIELD();
    FISH.length = SCHOOLS.length = 0;
    FOOD_GRAINS.length = 0;
    INTRO = false;
    SHOWCASE = null;
    settling();
    submitDraw(Ld, 0.5);
    show();
  };
  $('p_time').oninput = (e) => timeAt(+e.target.value);
  pickOn('p_moon', () => time());
  pickOn('p_weather', (v) => {
    setWeather(v, WEATHER0);
    show();
    light();
  });
  $('p_now').onclick = () => {
    posC = false;
    time();
  };
  // the sun can be grabbed anywhere in the sky and follows the finger; a drag down closes the sheet
  {
    let t = null;
    const o = $('p_sky'),
      k = (e) => {
        const r = o.getBoundingClientRect(),
          v = clampTo(0, 23.75, Math.round(((e.clientX - r.left - 20) / (r.width - 40)) * 96) / 4);
        if (v != t.v) {
          t.v = v;
          $('p_time').value = v;
          timeAt(v);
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
      if (t.s) return pullUnit(e);
      if (!t.j) {
        const x = Math.abs(e.clientX - t.x),
          y = e.clientY - t.y;
        if (y > 8 && y > x * 1.5 && PL.layout == 'bottom') {
          t.s = true;
          return pullStart(e);
        }
        if (x > 4 && x >= Math.abs(y)) t.j = true;
      }
      if (t.j) k(e);
    });
    const ending = (e) => {
      if (!t || t.id != e.pointerId) return;
      if (t.s) pullEnd(e);
      else if (e.type == 'pointerup' && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 9) k(e);
      t = null;
    };
    o.addEventListener('pointerup', ending);
    o.addEventListener('pointercancel', ending);
  }
  $('p_day').oninput = (e) => {
    na('p_day', e.target.value);
    $('o_day').textContent = e.target.value;
    $('p_title').textContent = age(e.target.value);
  };
  $('p_day').onchange = ageOf;
  // calling: the drawing swims away and the board closes to clear the view. A panel beside the reef covers nothing, so it stays open
  const summon = (i, f) =>
      ($(i).onclick = (e) => {
        const t = e.currentTarget,
          b = t.closest('.creature') || t;
        if (b.classList.contains('swim')) return;
        b.classList.add('swim');
        f();
        clearTimeout(pressT);
        if (PL.layout != 'side') pressT = setTimeout(() => close(), REDUCED_MOTION.matches ? 0 : 280);
        setTimeout(() => b.classList.remove('swim'), 900);
      }),
    host = (k) => () => {
      if (HOST && HOST.who == k) return; // it is already swimming here, a second time it would only jump to the start of its way
      HOST = null;
      hostWho = k;
      hostWhen = T;
    },
    vec = (t) => () => {
      INTRO = false;
      troubleNew(t);
    };
  summon('p_turtle', host('turtle'));
  summon('p_manta', host('manta'));
  summon('p_cleaner', () => {
    if (DAYS < 18) {
      $('p_day').value = 60;
      ageOf();
    }
    if (!CALM) {
      calmT = 0;
      whereTo.cx = 0;
      whereTo.cy = clampTo(BOTTOM, TOP, STATIONS.p[1] + 2);
    }
  });
  for (const k of [
    'yellowTang',
    'blueTang',
    'clownfish',
    'butterflyfish',
    'coralButterfly',
    'powderTang',
    'parrotfish',
  ])
    if (k == 'clownfish')
      summon('p_f_clownfish', () => {
        // the clownfish does not leave the anemone, so the picture turns to it; on a young reef there is no anemone with a clownfish yet
        if (DAYS < 6) {
          $('p_day').value = 60;
          ageOf();
        }
        INTRO = false;
        whereTo.cx = 0;
        whereTo.cy = clampTo(BOTTOM, TOP, ANEMONE.p[1] + 2);
      });
    else summon('p_f_' + k, () => summonFish(k));
  for (const [i, k] of [
    ['groupers', 'grouper'],
    ['lionfishes', 'lionfish'],
    ['jacks', 'jack'],
    ['morays', 'moray'],
  ])
    summon('p_d_' + i, () => {
      if (DAYS < PREDATOR_KINDS[k].from) {
        $('p_day').value = 60;
        ageOf();
      }
      huntNow(k);
      const D = k == 'moray' ? MORAY && MORAY.hl : k != 'jack' && (FISH.find((F) => F.n == k) || {}).p;
      if (D) {
        whereTo.cx = 0;
        whereTo.cy = clampTo(BOTTOM, TOP, D[1] + 2);
      }
    });
  $('s_atlas').addEventListener('toggle', updateMore, true);
  summon('p_cloud', () => (cloudFrom = T));
  summon('p_starfish', vec('starfish'));
  summon('p_bottle', vec('bottle'));
  summon('p_net', vec('net'));
  summon('p_silt', () => {
    ECO.kh = 0.75;
    ECO.hl = 0.85;
    ECO.oc = [];
    ecoT = 0;
    ECO_VIEW = ecoSnapshot();
    newLight(4);
    submitDraw(Ld, 3);
  });
  for (const [i, k] of [
    ['nibble', 'nibble'],
    ['swimThrough', 'swimThrough'],
    ['scratch', 'scratching'],
    ['cover', 'cover'],
    ['collide', 'collision'],
  ])
    summon('p_' + i, () => rockNow(k));
  rarePanelConnect(summon, { timeAt, age: ageOf, syncPick, $ });
  for (const [k] of R_)
    $('r_' + k).oninput = (e) => {
      SETTINGS[k] = +e.target.value;
      save();
    };
  $('r_sharpness').onchange = () => submitDraw(Ld, 0.4);
  closeUpText('p_blood', (v) => {
    SETTINGS.blood = v;
    save();
  });
  pickOn('pf', (v) => {
    SETTINGS.fps = v;
    useIt();
    save();
  });
  pickOn('pm', (v) => {
    SETTINGS.scale = v;
    useIt();
    save();
  });
  pickOn('p_saving', (v) => {
    SETTINGS.saving = v;
    useIt();
    save();
  });
  $('p_reset').onclick = () => {
    measureForget();
    Object.assign(SETTINGS, SETTINGS0);
    SETTINGS.scene = '';
    soundVolume(0);
    musicVolume(0);
    NARRATOR.toggle(true);
    TROUBLE = null;
    rareStop();
    useIt();
    for (const F of FISH) if (F.host) F.host = -1; // the guests leave
    TIME_SHIFT = TIME_SHIFT0;
    posC = false;
    WEATHER = { ...WEATHER0 };
    syncPick('p_moon', '');
    syncPick('p_weather', '');
    // the state of the ecosystem is saved progress on the player's own reef, not a picture setting
    if (PREVIEW) {
      ECO = ECO0();
      if (typeof disturbanceReset == 'function') disturbanceReset();
    }
    ecoSpeed = 1;
    syncPick('p_rate', 1);
    ecoT = 0;
    if (DAYS != DAYS0) {
      $('p_day').value = DAYS0;
      ageOf();
    }
    if (typeof researchSetMode == 'function') researchSetMode(SETTINGS.mode, false);
    save();
    light();
  };
  let lastLayout = PL.layout;
  addEventListener('resize', () => {
    if (PL.layout != lastLayout) {
      lastLayout = PL.layout;
      if (growing) {
        growing.cancel();
        growing = null;
      }
      pullState = null;
      tab.classList.remove('pulls');
      tab.style.transform = '';
      if (typeof sideRefresh == 'function') sideRefresh();
    }
    if (opened()) {
      skyDome();
      updateMore();
    }
  });
  weatherDraw = (f, m) => {
    fpsS = f;
    fpsM = m;
    if (!opened()) return;
    ecoShow();
    atlasShow();
    skyDome();
    headerPart();
    if (tab.dataset.s == 'lab') labShow();
  };
  useIt();
  if (typeof disturbanceAttachUi == 'function') disturbanceAttachUi();
  panelRefresh = () => {
    if (opened()) show();
  };
}
