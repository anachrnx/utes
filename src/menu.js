// ---------- look of the menu: drawings, style and structure. The behaviour is in panel.js
// The drawings are coloured silhouettes in a 64×40 field (guests) and 32×32 (events), the tab icons are strokes in a 24×24 field
const DRAWINGS = {
  turtle: `<svg viewBox="0 0 64 40"><path d="M17 26c-4 1-9 4-10 8 5 1 10-1 14-5z" fill="#8a7a45"/><path d="M12 22c-3-1-6-1-8 1 2 2 5 3 9 2z" fill="#a8955a"/><path d="M46 17c2-4 6-6 10-5 4 1 5 5 3 7-3 3-8 3-12 2z" fill="#c3ae6c"/><path d="M11 23C14 13 24 7 34 8c8 1 14 6 15 12-7 6-15 8-23 8-6 0-11-2-15-5z" fill="#7d6535"/><path d="M11 23c9 3 24 3 38-3-7 6-15 8-23 8-6 0-11-2-15-5z" fill="#e0cf97"/><path d="M19 14l7 2 2 7M26 16l7-7M26 16l12 1 5-6M38 17l-2 6" fill="none" stroke="#d3b970" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 22c3 5 2 12-4 17-5-3-7-9-6-15z" fill="#a8955a"/><path d="M42 22c3 5 2 12-4 17 1-6 0-11-3-16z" fill="#c3ae6c"/><circle cx="55.500" cy="15.200" r="1.300" fill="#1b2320"/></svg>`,
  manta: `<svg viewBox="0 0 64 40"><path d="M31 29c-1 4-4 7-9 9" fill="none" stroke="#6f97ad" stroke-width="1.400" stroke-linecap="round"/><path d="M32 8c5 0 8 2 11 4 6 1 13-1 19-7-1 11-9 19-20 21-4 1-7 4-10 5-3-1-6-4-10-5C11 24 3 16 2 5c6 6 13 8 19 7 3-2 6-4 11-4z" fill="#6f97ad"/><path d="M32 8c5 0 8 2 11 4 6 1 13-1 19-7-5 9-12 12-20 12-3 0-6 1-10 1s-7-1-10-1C14 17 7 14 2 5c6 6 13 8 19 7 3-2 6-4 11-4z" fill="#a3c4d3"/><path d="M26 9c-2-2-2-5 0-7 2 1 3 4 3 6zM38 9c2-2 2-5 0-7-2 1-3 4-3 6z" fill="#6f97ad"/><path d="M21 15c3 0 6 1 8 4-4 1-8 0-11-2zM43 15c-3 0-6 1-8 4 4 1 8 0 11-2z" fill="#dcebf0"/></svg>`,
  cleaner: `<svg viewBox="0 0 64 40"><path d="M14 20 4 12c2 5 2 11 0 16z" fill="#2f7fd6"/><path d="M20 15c8-5 20-6 28-1l-3 3H22zM26 25c6 4 13 4 18 1l-3-3z" fill="#5fb0ee"/><path d="M11 20c9-7 24-9 36-7 7 1 11 4 14 7-3 3-8 6-14 7-12 2-27 0-36-7z" fill="#bfe6f7"/><path d="M11 20c9 7 24 9 36 7 7-1 11-4 14-7-8 3-34 4-50 0z" fill="#eefafd"/><path d="M4 14c2 4 2 8 0 12 4-2 9-3 14-3 14 0 28-1 42-3-14-4-28-4-42-3-5 0-10-1-14-3z" fill="#13202e"/><circle cx="52" cy="18.700" r="2.100" fill="#eefafd"/><circle cx="52.400" cy="18.700" r="1.200" fill="#13202e"/></svg>`,
  grouper: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 11c3 1 4 3 5 5-1 2-2 4-5 5 1-3 1-7 0-10z" fill="#b8391a"/><path d="M12 10c3-5 9-6 14-3l-2 4zM13 21c1 4 5 5 7 3l-2-4z" fill="#b8391a"/><path d="M7 16c4-6 10-8 15-6 4 1 7 4 8 7l-3 1 2 2c-3 3-7 4-11 4-5 0-8-3-11-8z" fill="#ea5a26"/><g fill="#6cc3ff"><circle cx="12" cy="15" r=".9"/><circle cx="15.500" cy="12.500" r=".9"/><circle cx="16" cy="17" r=".9"/><circle cx="19" cy="20.500" r=".9"/><circle cx="20" cy="14.500" r=".9"/><circle cx="13.500" cy="19" r=".9"/></g><circle cx="24.500" cy="14" r="1.500" fill="#fff"/><circle cx="24.800" cy="14" r=".9" fill="#13202e"/></svg>`,
  lionfish: `<svg viewBox="0 0 32 32" fill="none"><path d="M10 13 9 3M13 12l0-10M16 11l2-9M19 11l4-7M13 20l-4 9M16 21l-1 9M19 21l3 8" stroke="#d9654a" stroke-width="1.500" stroke-linecap="round"/><path d="M2 12c3 1 5 2 6 4-1 2-3 3-6 4 1-3 1-5 0-8z" fill="#f3e3d3"/><path d="M7 16c4-5 9-6 14-5 4 1 7 3 9 6-2 3-5 5-9 5-6 1-10-1-14-6z" fill="#f3e3d3"/><path d="M11 13v7M14.500 11.500v10M18 11v11M21.500 11.500c1 3 1 6 0 10" stroke="#a5301f" stroke-width="1.800" fill="none"/><circle cx="25.300" cy="15" r="1.200" fill="#13202e"/></svg>`,
  jack: `<svg viewBox="0 0 32 32" fill="none"><path d="M1 5c2 5 4 8 7 11-3 2-5 5-6 10 4-3 7-6 9-9l-1-3C8 11 5 8 1 5z" fill="#2f7fd6"/><path d="M14 11 17 4l3 6zM14 21l4 6 1-6z" fill="#2f7fd6"/><path d="M8 16c4-5 9-7 14-6 4 1 7 3 9 7-3 3-6 4-10 4-5 0-9-2-13-5z" fill="#c8dde3"/><path d="M8 16c4-5 9-7 14-6 4 1 7 3 9 7-8-3-15-3-23-1z" fill="#6f9fae"/><circle cx="25.500" cy="14.800" r="1.500" fill="#f4e27a"/><circle cx="25.600" cy="14.800" r=".8" fill="#13202e"/></svg>`,
  moray: `<svg viewBox="0 0 32 32" fill="none"><path d="M2 29c1-8 6-8 9-6 5 3 9 1 9-4-1-5-6-6-6-11 0-4 5-7 10-6 4 1 6 3 7 5l-7 1 6 3c-2 2-5 2-7 2 0 3 4 5 4 9 0 7-8 11-15 8-4-2-6-1-6 2z" fill="#7a4a26"/><path d="m24 8 7-1-1 1.500-4 .5 4 1.500-1 1z" fill="#fff6ea"/><g fill="#f0e2c0"><circle cx="17" cy="7" r=".9"/><circle cx="18.500" cy="11" r=".9"/><circle cx="22" cy="14.500" r=".9"/><circle cx="24" cy="19" r="1"/><circle cx="21" cy="23.500" r="1"/><circle cx="15.500" cy="25.500" r="1"/><circle cx="10" cy="24.500" r=".9"/><circle cx="5.500" cy="25.500" r=".9"/><circle cx="20" cy="4.500" r=".8"/></g><circle cx="24.500" cy="5" r="1" fill="#13202e"/></svg>`,
  cloud: `<svg viewBox="0 0 32 32"><path d="M9 24a6 6 0 0 1-.6-12A8 8 0 0 1 23.500 11 6.500 6.500 0 0 1 24 24z" fill="#e9f3f6"/><path d="M3.500 20A6 6 0 0 0 9 24h15a6.500 6.500 0 0 0 6.200-4.600C27 22 20 21 16 20s-9 2-12.500 0z" fill="#a9c3cf"/></svg>`,
  starfish: `<svg viewBox="0 0 32 32"><path d="m16 2 2.300 7.200L23.500 4l-.7 7.200L29.500 9l-4.300 5.500 6 1.500-6 2.500 4.300 5-6.700-1.500.7 6.500-5.200-4.800L16 30l-2.300-6.300L8.500 28.500l.7-6.500-6.700 1.500 4.300-5L.8 16l6-1.500L2.500 9l6.700 2.200L8.500 4l5.200 5.200z" fill="#8d4a78"/><circle cx="16" cy="16" r="7" fill="#c26b86"/><g fill="#f4b28d"><circle cx="16" cy="16" r="1.600"/><circle cx="12.300" cy="13.800" r="1"/><circle cx="19.700" cy="13.800" r="1"/><circle cx="13.300" cy="19.700" r="1"/><circle cx="18.700" cy="19.700" r="1"/><circle cx="16" cy="11.600" r="1"/></g></svg>`,
  bottle: `<svg viewBox="0 0 32 32"><g transform="rotate(38 16 16)"><path d="M13.500 2h5v7c0 2.500 3.500 3.500 3.500 7v11a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3V16c0-3.500 3.500-4.500 3.500-7z" fill="#5fae8b"/><path d="M18.500 2v7c0 2.500 3.500 3.500 3.500 7v11a3 3 0 0 1-3 3h-2.500c1.500-9 1-20 0-28z" fill="#3b8069"/><path d="M12.500 17v8" stroke="#d6f3e4" stroke-width="1.500" stroke-linecap="round"/><path d="M13 1.500h6v3h-6z" fill="#d9b27a"/></g></svg>`,
  net: `<svg viewBox="0 0 32 32"><path d="M3 7c8 4 18 4 26 0-1 11-5 19-13 22C8 26 4 18 3 7z" fill="#2d6f72" opacity=".55"/><path d="M3.500 12 16 29M7 8.700 24.500 23M13 10l14 7M28.500 12 16 29M25 8.700 7.500 23M19 10 5 17" fill="none" stroke="#a5dccb" stroke-width="1.100"/><path d="M3 7c8 4 18 4 26 0" fill="none" stroke="#e9f3f6" stroke-width="1.600" stroke-linecap="round"/><g fill="#f08a4b"><circle cx="3.500" cy="7" r="2.200"/><circle cx="11.500" cy="9.700" r="2.200"/><circle cx="20.500" cy="9.700" r="2.200"/><circle cx="28.500" cy="7" r="2.200"/></g></svg>`,
  silt: `<svg viewBox="0 0 32 32"><path d="M1 5h11c4 0 5 3 8 4 5 1 8 4 7 8 3 2 3 7-1 8-1 4-7 5-10 2-4 2-8-1-8-5-4-1-5-5-3-8-3-2-4-6-4-9z" fill="#b98556" opacity=".55"/><path d="M1 5h8c3 0 4 3 7 4 4 1 6 4 5 7 2 2 1 5-2 6-2 2-6 1-7-1-3 0-5-3-4-6-4-2-7-6-7-10z" fill="#8f6040"/><g fill="#d9ab78"><circle cx="24" cy="29.500" r="1"/><circle cx="29" cy="12" r="1.200"/><circle cx="8" cy="27" r="1.200"/><circle cx="12" cy="13" r="1.100"/><circle cx="17" cy="17.500" r="1.300"/></g><path d="M1 5c2.500 0 2.500-1.800 5-1.800S8.500 5 11 5s2.500-1.800 5-1.800S18.500 5 21 5s2.500-1.800 5-1.800S28.500 5 31 5" fill="none" stroke="#d5eef4" stroke-width="1.600" stroke-linecap="round"/></svg>`,
};
const MARKERS = Object.fromEntries(
  Object.entries({
    more: '<circle cx="12" cy="7" r="3.250"/><path d="M2.500 15c1.600 0 1.600 1.250 3.170 1.250S7.250 15 8.830 15s1.590 1.250 3.170 1.250S13.580 15 15.170 15s1.580 1.250 3.160 1.250S19.920 15 21.500 15M5.670 20c1.580 0 1.580 1 3.160 1S10.420 20 12 20s1.580 1 3.170 1 1.580-1 3.160-1"/>',
    reef: '<path d="M12 21.500V13M12 17c-3.500 0-5.250-1.500-5.250-5V8.500M6.750 12C4.500 12 3.500 11 3.500 9M12 15c3.500 0 5.250-1.500 5.250-5V6M17.250 11c2.250 0 3.250-1 3.250-3M12 13c-1.500-1.500-1.750-3-1.750-5V4M10.250 8c2 0 3-1 3-3M7.500 21.500h9"/>',
    coral: '<path d="M2.750 12.500h4l2.750-7 4.500 13.500 2.750-6.500h4.500"/>',
    atlas:
      '<path d="M2.750 8.250c1.500 2.500 1.500 5 0 7.500 3 0 4.250-1.250 5.500-2.500 2 2.750 4.500 4 7.250 4 2.750 0 4.750-2.250 6-5.250-1.250-3-3.250-5.250-6-5.250-2.750 0-5.250 1.250-7.250 4-1.250-1.250-2.500-2.500-5.500-2.500z"/><path d="M17 10.750v.010"/>',
    settings:
      '<path d="M3 7.500h9.500M18 7.500h3M3 16.500h3M11.500 16.500H21"/><circle cx="15.250" cy="7.500" r="2.750"/><circle cx="8.750" cy="16.500" r="2.750"/>',
    menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
    lab: '<path d="M9.500 3h5M10.500 3v6.250L5 18.500A1.700 1.700 0 0 0 6.500 21h11a1.700 1.700 0 0 0 1.500-2.500L13.500 9.250V3M7.750 14.500h8.500"/>',
    research: '<path d="M4 4v14.500A1.500 1.500 0 0 0 5.500 20H20M7.500 15.500l3.500-4.500 3 2.500 5-6.500"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
    back: '<path d="m14.500 6-6 6 6 6"/>',
    downward: '<path d="m6 9.500 6 6 6-6"/>',
  }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`]),
);
// ---- building blocks: a card is a lighter board, a row has the name on the left and the control on the right
// a choice of several options: a light background floats under the chosen one
const pick = (id, n, m, v) =>
    `<div class="picker" id="${id}" role="radiogroup" aria-label="${n}" style="--n:${m.length}">${m.map(([h, t]) => `<label><input type="radio" name="${id}" value="${h}"${h === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`,
  row = (n, x, sl) => `<div class="row${sl ? ' stacked' : ''}"><span>${n}</span>${x}</div>`,
  dragSlider = (id, o, n, a, b, s) =>
    `<label class="row slider"><span>${n}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${s}"><output id="${o}" for="${id}"></output></label>`,
  switchRow = (id, n, is) =>
    `<label class="row switch"><span>${n}</span><input type="checkbox" role="switch" id="${id}"${is ? ' checked' : ''}><i></i></label>`,
  link = (s, n) => `<button type="button" class="row link" data-s="${s}"><span>${n}</span>${MARKERS.back}</button>`,
  tile = (id, k, n, p) =>
    `<button type="button" class="tile" id="${id}" aria-label="${p}">${drawingAtlas(k).replace('<svg ', '<svg aria-hidden="true" ')}<span>${n}</span></button>`;
// species in the Health tab: the drawing, the name and which abundance of the ecosystem belongs to them
const WHO_IS_HERE = [
  ['chromis', 'chromis'],
  ['anthias', 'anthias'],
  ['flashlight', 'deep'],
  ['blueTang', 'grazers'],
  ['grouper', 'grouper'],
  ['lionfish', 'lionfish'],
  ['jack', 'trevally'],
  ['moray', 'moray'],
];
const TABS = ['more', 'atlas', 'coral', 'settings', ...(DEV ? ['lab'] : [])];
const SEA_HTML = () => `<div id="p_mode_bar"></div>
<div class="card">${row(
  tx('weather.label'),
  pick(
    'p_weather',
    tx('weather.label'),
    [
      ['', tx('weather.today')],
      ['0', tx('weather.clear')],
      ['1', tx('weather.clouds')],
      ['2', tx('weather.storm')],
    ],
    '',
  ),
)}${row(
  tx('moon.label'),
  pick(
    'p_moon',
    tx('moon.label'),
    [
      ['', tx('moon.today')],
      ['1', tx('moon.full')],
      ['0', tx('moon.new')],
    ],
    '',
  ),
)}</div>
<h3>${tx('summon.events')}</h3><div class="grid four">${tile('p_cloud', 'cloud', tx('event.cloud'), tx('event.cloud.aria'))}${tile('p_bottle', 'bottle', tx('event.bottle'), tx('event.bottle.aria'))}${tile('p_net', 'net', tx('event.net'), tx('event.net.aria'))}${tile('p_silt', 'silt', tx('event.silt'), tx('event.silt.aria'))}</div>`;
const STATE_HTML = () => {
  const gauge = (i, n) =>
    `<div class="gauge"><span>${n}</span><output id="oe${i}"></output><i><b id="e${i}"></b></i></div>`;
  return `<h3>${tx('eco.group.life')}</h3><div class="card gauges two">${gauge(0, tx('eco.corals'))}${gauge(1, tx('eco.anemone'))}${gauge(2, tx('eco.fish'))}${gauge(3, tx('eco.fed'))}</div>
<h3>${tx('eco.group.water')}</h3><div class="card gauges">${gauge(4, tx('eco.plankton'))}${gauge(5, tx('eco.nutrients'))}${gauge(6, tx('eco.algae'))}</div>
<h3>${tx('eco.group.harm')}</h3><div class="card gauges harmful">${gauge(7, tx('eco.murk'))}${gauge(8, tx('eco.silt'))}${gauge(9, tx('eco.neglect'))}</div>
<h3>${tx('reef.who')}</h3><div class="grid four who">${WHO_IS_HERE.map(
    ([k, n], i) =>
      `<div class="tile">${drawingAtlas(k).replace('<svg ', '<svg aria-hidden="true" ')}<span>${tx('count.' + n)}</span><strong id="n${i}"></strong><i><b id="m${i}"></b></i></div>`,
  ).join('')}</div>
<button type="button" class="button" id="p_charts">${MARKERS.research}${tx('reef.charts')}</button>
<h3>${tx('time.title')}</h3><div class="card">${dragSlider('p_day', 'o_day', tx('age.label'), 0, 800, 1)}${row(
    tx('time.label'),
    pick(
      'p_rate',
      tx('time.aria'),
      [
        ['1', tx('time.real')],
        ['3600', tx('time.hour')],
        ['43200', tx('time.halfDay')],
      ],
      '1',
    ),
    1,
  )}</div>
<h3>${tx('forward.title')}</h3><div class="card"><div class="row care"><span>${tx('forward.care')}</span><div class="pair"><button type="button" class="button" id="p_care" aria-label="${tx('forward.weekCare')}">${tx('forward.week')}</button><button type="button" class="button" id="p_moon1" aria-label="${tx('forward.monthCare')}">${tx('forward.month')}</button></div></div><div class="row care"><span>${tx('forward.noCare')}</span><div class="pair"><button type="button" class="button" id="p_neglect" aria-label="${tx('forward.weekNoCare')}">${tx('forward.week')}</button><button type="button" class="button" id="p_moon0" aria-label="${tx('forward.monthNoCare')}">${tx('forward.month')}</button></div></div></div>`;
};
const SETTINGS_HTML =
  () => `<h3>${tx('settings.sound')}</h3><div class="card">${dragSlider('p_sound', 'o_sound', tx('sound.effects'), 0, 100, 5)}${dragSlider('p_music', 'o_music', tx('sound.music'), 0, 100, 5)}${switchRow('p_voice', tx('sound.narrator'), true)}</div>
<h3>${tx('settings.picture')}</h3><div class="card">${row(
    tx('quality.label'),
    pick(
      'p_saving',
      tx('quality.label'),
      [
        ['', tx('quality.auto')],
        ['1', tx('quality.saving')],
        ['0', tx('quality.full')],
      ],
      '',
    ),
    1,
  )}${switchRow('p_blood', tx('picture.blood'))}${link('picture', tx('picture.details'))}</div>
<h3>${tx('language.label')}</h3><div class="card narrow">${pick(
    'p_lang',
    tx('language.label'),
    [
      ['cs', '<span lang="cs">Čeština</span>'],
      ['en', '<span lang="en">English</span>'],
    ],
    LANG,
  )}</div>
<h3>${tx('settings.about')}</h3><div class="card">${ABOUT_APP.pages.map((s) => link(s.k, tx(`page.${s.k}.title`))).join('')}</div>
<div class="foot"><button type="button" class="button" id="p_reset">${tx('picture.reset')}</button><small>${tx('picture.credit')}</small></div>`;
// details of the picture have their own screen, because Picture quality is usually enough
const PICTURE_HTML = () =>
  `<div class="card">${row(
    tx('picture.resolution'),
    pick(
      'pm',
      tx('picture.resolution'),
      [
        ['0', tx('picture.auto')],
        ['1', tx('picture.full')],
        ['.8', tx('picture.high')],
        ['.56', tx('picture.medium')],
        ['.4', tx('picture.low')],
      ],
      '0',
    ),
    1,
  )}${row(
    tx('picture.fpsCap'),
    pick(
      'pf',
      tx('picture.fpsCap'),
      [
        ['0', tx('picture.fpsNone')],
        ['120', '120'],
        ['60', '60'],
        ['30', '30'],
      ],
      '0',
    ),
    1,
  )}</div><h3>${tx('picture.effects')}</h3><div class="card thickness" id="pr"></div>`;
const MENU_HTML =
  () => `<button type="button" id="pb" aria-label="${tx('menu.open')}" aria-expanded="false" aria-controls="pt">${MARKERS.menu}<span>${tx('menu.button')}</span></button>
<section id="pt" role="dialog" tabindex="-1" aria-label="${tx('menu.dialog')}" data-s="more">
<div id="p_sky"><svg id="p_skyDrawing" aria-hidden="true"></svg><input type="range" id="p_time" min="0" max="23.75" step=".25" aria-label="${tx('menu.timeOfDay')}"></div>
<header><div id="earTabs"></div><button type="button" class="round" id="p_back" data-s="settings" aria-label="${tx('menu.back')}" hidden>${MARKERS.back}</button><div class="heading"><b id="p_title"></b><span id="p_subtitle"></span></div><button type="button" id="p_now" hidden>${tx('menu.now')}</button><button type="button" class="round" id="p_hide" aria-label="${tx('menu.close')}">${MARKERS.downward}</button></header>
${pick(
  'p_group',
  tx('atlas.groups'),
  ATLAS_GROUPS.map(([k]) => [k, tx('atlas.tab.' + k)]),
  ATLAS_GROUPS[0][0],
)}
<div class="content">
<div id="s_more" role="tabpanel" aria-labelledby="z_more">${SEA_HTML()}</div>
<div id="s_atlas" role="tabpanel" aria-labelledby="z_atlas" hidden>${ATLAS_HTML()}</div>
<div id="s_coral" role="tabpanel" aria-labelledby="z_coral" hidden>${STATE_HTML()}</div>
<div id="s_settings" role="tabpanel" aria-labelledby="z_settings" hidden>${SETTINGS_HTML()}</div>
${ABOUT_APP.pages.map((s) => `<div id="s_${s.k}" class="page" role="region" aria-label="${tx(`page.${s.k}.title`)}" hidden>${(LANG == 'en' && s.en) || s.html}</div>`).join('')}
<div id="s_picture" role="region" aria-label="${tx('picture.title')}" hidden>${PICTURE_HTML()}</div>
${DEV ? `<div id="s_lab" role="tabpanel" aria-labelledby="z_lab" hidden>${DEV_HTML()}</div>` : ''}
</div>
<nav role="tablist" aria-label="${tx('menu.sections')}" style="--n:${TABS.length}">${TABS.map(
    (k, i) =>
      `<button type="button" role="tab" id="z_${k}" aria-controls="s_${k}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"><i>${MARKERS[k]}</i><span>${tx('tab.' + k)}</span></button>`,
  ).join('')}</nav></section>`;
const MENU_CSS = `#pn{--foam:#eef8fa;--mutedText:rgba(226,243,247,.76);--yellow:#ffd23f;--ink:#07344a;--plate:rgba(214,240,247,.13);--card:rgba(214,240,247,.075);--line:rgba(214,240,247,.1);--good:#8fe0d2;--bad:#ff9a62;--calm:cubic-bezier(.22,.9,.24,1);position:fixed;inset:0;z-index:9;pointer-events:none;color:var(--foam);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
#pn[hidden],#pn [hidden]{display:none!important}#pn *{box-sizing:border-box}
#pn button,#pn input,#pn select{font:inherit;color:inherit;margin:0;touch-action:manipulation}#pn button{border:0;background:none;padding:0;cursor:pointer}#pn svg{display:block}
#pn :is(nav,.round,.button,.link) svg,#p_mode svg{width:24px;height:24px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
#pn :focus-visible,#pn .picker input:focus-visible+span,#pn .switch input:focus-visible+i,#pn .chip input:focus-visible+span{outline:2px solid var(--yellow);outline-offset:2px}
#pn #pt:focus{outline:none}
/* menu button: always visible, its place and look follow the device (data-device from viewport.js) */
#pn #pb{position:absolute;left:max(20px,env(safe-area-inset-left));bottom:max(20px,env(safe-area-inset-bottom));display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px 0 11px;border-radius:999px;pointer-events:auto;color:rgba(244,251,255,.96);font-size:13.5px;line-height:1;font-weight:500;letter-spacing:-.005em;transition:transform .35s var(--calm),opacity .25s,visibility .35s,background-color .18s,box-shadow .18s,border-color .18s}
#pn #pb svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#pn[data-z="1"]:not([data-gone]) #pb{transition:transform .35s var(--calm),opacity .25s,background-color .18s,box-shadow .18s,border-color .18s}
#pn[data-z="0"] #pb{opacity:0;visibility:hidden;transform:scale(.72)}
#pn[data-gone] #pb{opacity:0;transform:translateY(-96px) scale(.7);transition:transform 1.5s cubic-bezier(.4,0,.7,.6),opacity 1.5s ease-in}
/* Apple Liquid Glass: macOS, iPad, inner and outer display of the Duo, iPhone */
:is([data-device=mac],[data-device=ipad],[data-device=iphone],[data-device=duo]) #pn #pb{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,.06) 52%,rgba(255,255,255,.11)),rgba(8,36,52,.44);-webkit-backdrop-filter:blur(22px) saturate(1.85);backdrop-filter:blur(22px) saturate(1.85);box-shadow:inset 0 1px .5px rgba(255,255,255,.55),inset 0 -.5px .5px rgba(255,255,255,.16),inset 0 0 0 .5px rgba(255,255,255,.28),0 6px 20px rgba(0,12,24,.3),0 1px 3px rgba(0,12,24,.2)}
:is([data-device=mac],[data-device=ipad],[data-device=iphone],[data-device=duo]) #pn #pb svg{stroke-width:1.9;stroke-linecap:round}
:is([data-device=mac],[data-device=ipad],[data-device=iphone],[data-device=duo]) #pn #pb:active{transform:scale(.93)}
[data-device=mac] #pn #pb{font-size:13px}
[data-device=ipad] #pn #pb{height:44px;padding:0 17px 0 14px;gap:8px;font-size:15px}
[data-device=ipad] #pn #pb svg{width:19px;height:19px}
[data-device=iphone] #pn #pb{left:auto;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));width:44px;height:44px;padding:0;border-radius:50%}
[data-device=iphone] #pn #pb span,[data-device=duo] #pn #pb span,[data-device=android] #pn #pb span{display:none}
[data-device=iphone] #pn #pb svg{width:20px;height:20px}
/* outer display of the iPhone Duo: the button is in the right strip between the controls of Safari, 12 points above the group of plus and panels. It is not derived from the upper buttons, those move down when “forward” is added. src/panel.js handles taps there by coordinates. The colours of the glass are measured on the buttons of Safari on various backgrounds and like them follow the light and dark mode of the system, not the picture */
[data-device=duo] #pn #pb{left:calc(var(--w) - 72px);top:calc(var(--h) - 196px);bottom:auto;width:48px;height:48px;padding:0;border-radius:50%;color:#000;background:rgba(248,248,248,.53);-webkit-backdrop-filter:blur(10px) saturate(1.85);backdrop-filter:blur(10px) saturate(1.85);box-shadow:inset 0 1px 1px rgba(255,255,255,.3),inset 0 -1px 1px rgba(255,255,255,.3),0 0 0 .5px rgba(0,18,32,.5),0 2px 10px rgba(0,0,0,.08)}
[data-device=duo] #pn #pb svg{width:26px;height:26px;stroke-width:1.75}
/* the board does not cover it, so it stays visible with the menu open and a second tap closes it */
[data-device=duo] #pn[data-z="0"] #pb{opacity:1;visibility:visible;transform:none}
[data-device=duo] #pn[data-z] #pb[data-press]{transform:scale(1.12)}
@media(prefers-color-scheme:dark){[data-device=duo] #pn #pb{color:#fff;background:rgba(78,78,78,.41);-webkit-backdrop-filter:blur(10px) brightness(1.38) saturate(1.4);backdrop-filter:blur(10px) brightness(1.38) saturate(1.4);box-shadow:inset 0 1px 1px rgba(255,255,255,.14),inset 0 -1px 1px rgba(255,255,255,.14),0 0 0 .5px rgba(0,18,32,.5),0 2px 10px rgba(0,0,0,.08)}}
/* Android Material 3: phone = FAB at the bottom right, tablet / unfolded foldable = extended FAB at the bottom left */
:is([data-device=android],[data-device=android-large]) #pn #pb{font-family:Roboto,"Google Sans",system-ui,sans-serif;background:rgba(16,68,92,.86);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);color:#d8f4fc;border-radius:16px;box-shadow:inset 0 0 0 1px rgba(176,232,246,.2),0 4px 8px 3px rgba(0,10,18,.24),0 1px 3px rgba(0,10,18,.38)}
:is([data-device=android],[data-device=android-large]) #pn #pb svg{stroke-width:2.1;stroke-linecap:butt}
:is([data-device=android],[data-device=android-large]) #pn #pb:active{transform:scale(.95);background:rgba(24,86,114,.92)}
[data-device=android] #pn #pb{left:auto;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));width:56px;height:56px;padding:0}
[data-device=android] #pn #pb svg{width:24px;height:24px}
[data-device=android-large] #pn #pb{height:48px;padding:0 20px 0 16px;gap:10px;font-size:14px;letter-spacing:.01em}
[data-device=android-large] #pn #pb svg{width:20px;height:20px}
/* Windows 11 Fluent 2 */
[data-device=win] #pn #pb{font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif;border-radius:6px;font-size:14px;font-weight:400;background:rgba(14,40,54,.74);-webkit-backdrop-filter:blur(24px) saturate(1.25);backdrop-filter:blur(24px) saturate(1.25);border:1px solid rgba(255,255,255,.14);border-top-color:rgba(255,255,255,.26);box-shadow:0 2px 6px rgba(0,0,0,.28)}
[data-device=win] #pn #pb svg{width:16px;height:16px;stroke-width:1.5;stroke-linecap:butt}
[data-device=win] #pn #pb:active{transform:scale(.98);background:rgba(12,34,46,.82);color:rgba(244,251,255,.78)}
/* Linux / Adwaita */
[data-device=linux] #pn #pb{font-family:Cantarell,"Noto Sans",Ubuntu,system-ui,sans-serif;border-radius:10px;font-size:14px;background:rgba(12,44,60,.78);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(220,242,248,.22);box-shadow:0 2px 8px rgba(0,10,18,.3)}
[data-device=linux] #pn #pb svg{width:16px;height:16px;stroke-width:1.85;stroke-linecap:round}
[data-device=linux] #pn #pb:active{transform:scale(.97);background:rgba(18,56,76,.88)}
/* board */
#pt{position:absolute;left:max(24px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));width:384px;max-height:calc(100% - 48px);display:flex;flex-direction:column;overflow:hidden;border-radius:30px;pointer-events:auto;background:var(--water,rgba(9,56,76,.86));-webkit-backdrop-filter:blur(26px) saturate(1.4);backdrop-filter:blur(26px) saturate(1.4);box-shadow:0 18px 50px rgba(1,16,28,.38);transform-origin:28px calc(100% - 28px);transition:transform .42s var(--calm),opacity .22s,background-color .8s,visibility .42s}
#pt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:inset 0 0 0 1px rgba(214,242,248,.14),inset 0 1px 0 rgba(240,252,255,.26)}
/* the bars of the lab and of measuring otherwise lie above everything, they must not cover an open menu */
:root:has(#pn[data-z="0"]) :is(#lab-c,#lab-m,#perf-m,#pipelines-m){z-index:8}
#pn[data-z="1"] #pt{opacity:0;visibility:hidden;transform:translateY(28px) scale(.94)}
#pn[data-z="0"] #pt{transition:transform .42s var(--calm),opacity .22s,background-color .8s}#pn #pt.pulls{transition:none}
/* header: on Sea it lies over the picture of the sky, elsewhere it stands alone */
#pn header{position:relative;flex:none;display:flex;align-items:flex-start;gap:4px;height:72px;padding:16px 10px 0 20px}#pn header>:not(#earTabs){position:relative}
#pn .heading{display:grid;align-content:start;flex:1;min-width:0}#p_title{font-size:22px;line-height:28px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.012em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#p_subtitle{font-size:13px;line-height:18px;color:var(--mutedText);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pn .round{flex:none;display:grid;place-items:center;width:44px;height:44px;margin-top:-4px;border-radius:50%}#pn .round::before{content:"";position:absolute;inset:5px;border-radius:50%;background:var(--plate);transition:background .15s}#pn .round svg{position:relative;width:20px;height:20px;stroke-width:2.1}#pn .round:active::before{background:rgba(214,240,247,.28)}#p_back{margin-left:-12px!important}#p_back+.heading{padding-left:4px}
#earTabs{display:none}#pn #p_now{flex:none;height:34px;margin:1px 2px 0 0;padding:0 14px;border-radius:17px;font-size:13px;font-weight:650;background:var(--yellow);color:var(--ink)}#p_now::after{content:"";position:absolute;inset:-5px 0}
#p_sky{position:absolute;inset:0 0 auto;height:184px;cursor:grab;touch-action:none;overflow:hidden;border-radius:30px 30px 0 0}#p_sky:active{cursor:grabbing}#p_skyDrawing{position:absolute;inset:0;width:100%;height:100%;-webkit-mask:linear-gradient(#000 80%,transparent);mask:linear-gradient(#000 80%,transparent)}#p_time{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}#p_sky:has(:focus-visible)::after{content:"";position:absolute;inset:4px;border-radius:26px 26px 8px 8px;border:2px solid var(--yellow);pointer-events:none}
#pt[data-s=more] header{height:184px;pointer-events:none}#pt[data-s=more] header>:is(button,#earTabs){pointer-events:auto}#pt:not([data-s=more]) :is(#p_now,#p_sky){display:none}#pt[data-s=more] #p_title{font-size:36px;line-height:40px;letter-spacing:-.02em}#pt[data-s=more] #p_subtitle{font-size:14px;color:var(--foam)}#pt[data-s=more] .round::before{background:rgba(6,40,58,.34)}
#pn .content{flex:0 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-y;padding:4px 16px 20px;-webkit-mask:linear-gradient(#000 calc(100% - var(--k,16px)),transparent);mask:linear-gradient(#000 calc(100% - var(--k,16px)),transparent)}#pn .content.farther{--k:48px}#pn .content::-webkit-scrollbar{display:none}
#pn h3{margin:20px 4px 8px;font-size:13px;line-height:18px;font-weight:600;color:var(--mutedText)}#pn .content>div>h3:first-child,#pn .group>h3:first-child{margin-top:4px}
/* card and its rows */
#pn .card{padding:0 14px;border-radius:22px;background:var(--card)}#pn .card+.card{margin-top:10px}#pn .card.narrow{padding:4px}#pn .card.narrow .picker{background:none}
#pn .row{position:relative;display:grid;grid-template-columns:68px minmax(0,1fr);column-gap:12px;align-items:center;min-height:56px;width:100%;text-align:left}#pn .card>.row+.row::before{content:"";position:absolute;inset:0 0 auto;height:1px;background:var(--line)}
#pn .slider{grid-template-columns:68px minmax(0,1fr) 44px}#pn .thickness .slider{grid-template-columns:112px minmax(0,1fr) 50px;min-height:50px}#pn output{text-align:right;font-variant-numeric:tabular-nums;color:var(--mutedText);white-space:nowrap}
#pn .row.stacked{grid-template-columns:minmax(0,1fr);row-gap:8px;padding:12px 0 14px}#pn .row.care{grid-template-columns:72px minmax(0,1fr)}
#pn .picker{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));height:42px;padding:3px;border-radius:21px;background:var(--plate)}#pn .picker::before{content:"";position:absolute;left:3px;top:3px;bottom:3px;width:calc((100% - 6px)/var(--n));border-radius:18px;background:var(--foam);box-shadow:0 1px 4px rgba(1,18,30,.25);transform:translateX(calc(var(--i,0)*100%));transition:transform .32s var(--calm)}
#pn .picker label{position:relative;display:block;cursor:pointer}#pn .picker input{position:absolute;opacity:0;inset:0;width:100%;height:100%;cursor:pointer}#pn .picker label>span{display:grid;place-items:center;height:36px;border-radius:18px;font-size:13px;white-space:nowrap;transition:color .2s}#pn .picker input:checked+span{color:var(--ink);font-weight:650}
/* the groups have lists of different length; a board of the same height keeps the switch under the finger */
#pt[data-s=atlas]{height:100%}#pn #pt[data-s=atlas] .content{flex:1 1 auto}#pn #p_group{flex:none;margin:0 16px 10px}#pt:not([data-s=atlas]) #p_group{display:none}
/* switch */
#pn .switch{grid-template-columns:minmax(0,1fr) 50px;cursor:pointer}#pn .switch input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}#pn .switch i{position:relative;width:50px;height:30px;border-radius:15px;background:rgba(214,240,247,.2);transition:background .2s}#pn .switch i::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(1,18,30,.35);transition:transform .28s var(--calm)}#pn .switch input:checked+i{background:var(--yellow)}#pn .switch input:checked+i::after{transform:translateX(20px)}#pn .switch:has(:disabled),#pn .choice:has(:disabled){opacity:.45}
/* link to another screen and buttons */
#pn .link{display:grid;grid-template-columns:minmax(0,1fr) 18px;cursor:pointer}#pn .link svg{width:18px;height:18px;stroke-width:2.1;opacity:.55;transform:scaleX(-1);transition:transform .2s var(--calm)}#pn .link:active span{opacity:.6}
#pn .button{position:relative;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:42px;padding:6px 14px;border-radius:21px;font-size:14px;font-weight:600;background:var(--plate);transition:background .15s,transform .2s var(--calm)}#pn .button svg{width:20px;height:20px}#pn .button:active{transform:scale(.97)}#pn .button.primary{margin:2px 0 14px;background:var(--yellow);color:var(--ink)}#pn .button.bad{color:#ffc2a1}#p_charts{margin-top:10px!important}
#pn .pair{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}#pn .card>.pair{padding:2px 0 14px}
#pn .foot{margin-top:20px}#pn small{display:block;margin:14px 8px 0;font-size:12px;line-height:16px;color:var(--mutedText);text-align:center;text-wrap:balance}
/* sliders: the water surface with a bubble */
#pn .slider input{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:none;cursor:pointer;touch-action:pan-y;border-radius:22px}#pn .slider input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--yellow) var(--f,0%),rgba(214,240,247,.22) var(--f,0%))}#pn .slider input::-moz-range-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--yellow) var(--f,0%),rgba(214,240,247,.22) var(--f,0%))}
#pn .slider input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#d9eff4 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.4);transition:transform .2s var(--calm)}#pn .slider input::-moz-range-thumb{width:24px;height:24px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#d9eff4 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.4)}#pn .slider input:active::-webkit-slider-thumb{transform:scale(1.2)}
/* mode: three tiles, the chosen one is light */
#p_mode{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:4px 0 10px}#p_mode label{position:relative;display:block;cursor:pointer}#p_mode input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}#p_mode label>span{display:grid;justify-items:center;align-content:start;gap:1px;height:100%;min-height:98px;padding:12px 6px 10px;border-radius:22px;background:var(--card);text-align:center;transition:background .25s,color .25s,transform .2s var(--calm)}#p_mode svg{margin-bottom:5px}#p_mode b{font-size:15px;line-height:20px;font-weight:650}#p_mode i{font-style:normal;font-size:12px;line-height:15px;color:var(--mutedText);text-wrap:balance}#p_mode input:checked+span{background:var(--foam);color:var(--ink)}#p_mode input:checked+span i{color:rgba(7,52,74,.74)}#p_mode label:active>span{transform:scale(.97)}#p_mode input:focus-visible+span{outline:2px solid var(--yellow);outline-offset:2px}
/* tile with a drawing: events and who lives here */
#pn .grid{display:grid;gap:8px}#pn .four{grid-template-columns:repeat(4,minmax(0,1fr))}#pn .tile{position:relative;display:grid;justify-items:center;align-content:center;gap:6px;min-height:88px;padding:8px 2px;border-radius:20px;background:linear-gradient(rgba(160,224,238,.2),rgba(160,224,238,.07));font-size:13px;line-height:16px;text-align:center;overflow:hidden}#pn .tile svg{width:40px;height:40px;transition:transform .5s var(--calm)}#pn .tile.swim svg{transform:translateY(-8px) scale(1.14)}#pn button.tile:active svg{transform:scale(.92)}
#pn .who .tile{gap:2px;min-height:98px;padding:8px 6px 14px;font-size:12px;line-height:15px}#pn .who svg{width:52px;height:36px}#pn .who span{color:var(--mutedText);white-space:nowrap}#pn .who strong{font-size:16px;line-height:18px;font-weight:700;font-variant-numeric:tabular-nums}#pn .who .missing{opacity:.5}
#pn .who .tile>i,#pn .gauge i{display:block;height:4px;border-radius:2px;background:rgba(214,240,247,.18);overflow:hidden}#pn .who .tile>i{position:absolute;left:12px;right:12px;bottom:8px;height:3px}#pn .who b,#pn .gauge b{display:block;height:100%;border-radius:2px;background:var(--good);transform-origin:0 50%;transition:transform .5s var(--calm)}#pn .who .tile:nth-child(n+5) b{background:var(--bad)}
/* gauges of the ecosystem */
#pn .gauges{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 18px;padding:13px 14px 15px}#pn .gauges.two{grid-template-columns:repeat(2,minmax(0,1fr))}#pn .gauge{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 4px;font-size:13px;line-height:18px}#pn .gauge span{white-space:nowrap}#pn .gauge output{font-size:12px}#pn .gauge i{grid-column:1/-1}#pn .harmful b{background:var(--bad)}
/* creatures: a row with a drawing, the state and a button, a description after a tap */
#pn .creature{position:relative;border-radius:22px;transition:background .2s}#pn .creature:has([open]){margin:4px 0;background:var(--card)}#pn summary{display:grid;grid-template-columns:72px minmax(0,1fr);column-gap:12px;align-items:center;min-height:68px;padding:6px 8px 6px 6px;border-radius:22px;list-style:none;cursor:pointer;touch-action:manipulation}#pn .creature:has(.summon) summary{padding-right:104px}#pn summary::-webkit-details-marker{display:none}
#pn .frame{display:grid;place-items:center;width:72px;height:56px;border-radius:17px;background:linear-gradient(rgba(160,224,238,.24),rgba(160,224,238,.08));overflow:hidden}#pn .frame svg{width:60px;height:40px;transition:transform .5s var(--calm)}#pn .swim .frame svg{transform:translateX(90px);transition:transform .38s cubic-bezier(.5,0,.9,.5)}
#pn summary>span:last-child{display:grid;gap:1px;min-width:0}#pn summary b{font-weight:650;line-height:19px}#pn summary em{position:relative;padding-left:13px;font-style:normal;font-size:13px;line-height:17px;color:var(--mutedText)}#pn summary em::before{content:"";position:absolute;left:1px;top:5px;width:7px;height:7px;border-radius:50%;box-shadow:inset 0 0 0 1.5px rgba(226,243,247,.5)}#pn summary em.here{color:var(--good)}#pn summary em.here::before{background:var(--good);box-shadow:none}
#pn .summon{position:absolute;right:10px;top:16px;height:36px;min-width:84px;padding:0 13px;border-radius:18px;background:var(--plate);color:var(--yellow);font-size:13px;font-weight:650;transition:background .15s,transform .2s var(--calm),color .2s}#pn .summon::after{content:"";position:absolute;inset:-6px 0}#pn .summon:active{transform:scale(.95)}#pn .swim .summon{background:var(--yellow);color:var(--ink)}
#pn details>div{padding:2px 16px 16px}#pn details p{margin:6px 0 12px;font-size:14px;line-height:20px;user-select:text;-webkit-user-select:text}#pn .latin{display:block;font-size:13px;line-height:18px;font-style:italic;color:var(--mutedText)}#pn dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;margin:0;font-size:13px;line-height:18px}#pn dt{color:var(--mutedText)}#pn dd{margin:0}
/* labels */
#pn .chips{display:flex;flex-wrap:wrap;gap:8px}#pn .chip{position:relative;display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border-radius:19px;background:var(--plate);font-size:13px;font-weight:500;cursor:pointer;transition:background .15s,transform .2s var(--calm)}#pn .chip:active{transform:scale(.96)}#pn .chip input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}#pn .chip:has(:checked){background:var(--foam);color:var(--ink);font-weight:650}#pn .chip span{border-radius:8px}
/* Lab */
#pn .choice{grid-template-columns:72px minmax(0,1fr)}#pn select{-webkit-appearance:none;appearance:none;width:100%;height:42px;padding:0 36px 0 14px;border:0;border-radius:21px;background:linear-gradient(45deg,#0000 calc(50% - .9px),currentColor calc(50% - .9px) calc(50% + .9px),#0000 calc(50% + .9px)) right 21px center/6px 6px no-repeat,linear-gradient(-45deg,#0000 calc(50% - .9px),currentColor calc(50% - .9px) calc(50% + .9px),#0000 calc(50% + .9px)) right 15px center/6px 6px no-repeat,var(--plate);font-size:16px;text-overflow:ellipsis;cursor:pointer}#pn select option{color:#07344a;background:#eef8fa}
#pn .machine{padding:14px}#pn .machine dl{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px;margin-bottom:14px}#pn .machine dl div{min-width:0}#pn .machine dt{font-size:12px;line-height:15px}#pn .machine dd{font-size:14px;line-height:19px;font-weight:650;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
/* news, licence and terms */
#pn .page{padding:0 4px;font-size:14px;line-height:21px;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}#pn .page h4{margin:20px 0 4px;font-size:16px;line-height:21px}#pn .page h4:first-child{margin-top:0}#pn .page p,#pn .page ul{margin:6px 0}#pn .page ul{padding-left:18px}
/* outer display of the Duo: the canvas is larger than the window of the page, the menu stays in the window */
.duo #pn{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
/* the tabs stay at the bottom under the thumb, the board grows upwards */
#pn nav{position:relative;flex:none;margin-top:auto;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));padding:4px 10px 8px}#pn nav::before{content:"";position:absolute;inset:0 0 auto;height:1px;background:var(--line)}#pn nav button{position:relative;display:grid;justify-items:center;align-content:center;gap:2px;height:56px;border-radius:18px;font-size:12px;line-height:15px;font-weight:500;color:var(--mutedText);transition:color .2s}#pn nav i{display:grid;place-items:center;width:54px;height:30px;border-radius:15px;transition:background .25s,transform .3s var(--calm)}#pn nav button[aria-selected=true]{color:var(--foam);font-weight:650}#pn nav button[aria-selected=true] i{background:var(--yellow);color:var(--ink)}#pn nav button:active i{transform:scale(.92)}
@media(hover:hover){#pn .button:hover,#pn .chip:hover,#pn .summon:hover{background:rgba(214,240,247,.21)}#pn .button.primary:hover{background:#ffe06e}#pn .chip:has(:checked):hover{background:#fff}#pn .round:hover::before{background:rgba(214,240,247,.22)}#p_mode label:hover input:not(:checked)+span{background:rgba(214,240,247,.13)}#pn button.tile:hover svg{transform:translateY(-3px) scale(1.05)}#pn summary:hover .frame svg{transform:translateX(3px) scale(1.06)}#pn .swim:hover .frame svg{transform:translateX(90px)}#pn .link:hover svg{transform:scaleX(-1) translateX(-3px);opacity:.9}#pn nav button:hover{color:var(--foam)}#pn nav button:not([aria-selected=true]):hover i{background:var(--plate)}:is([data-device=mac],[data-device=ipad],[data-device=iphone]) #pn #pb:hover{background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.1) 52%,rgba(255,255,255,.15)),rgba(12,48,68,.52)}:is([data-device=android],[data-device=android-large]) #pn #pb:hover{background:rgba(24,84,110,.92)}[data-device=win] #pn #pb:hover{background:rgba(24,56,74,.82);border-top-color:rgba(255,255,255,.32)}[data-device=linux] #pn #pb:hover{background:rgba(20,60,80,.86);border-color:rgba(220,242,248,.32)}}
@media(pointer:coarse){:is([data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{height:42px;padding:0 16px 0 13px}}
/* side panel in landscape (unfolded Duo, tablet, a large enough computer) and a board from the bottom (portrait, phone, small window); viewport.js decides through data-layout */
[data-layout=side] #pt{left:auto;right:0;top:0;bottom:0;width:var(--panel-w,384px);max-width:50vw;max-height:none;border-radius:0;transform-origin:100% 50%;padding-right:env(safe-area-inset-right)}
[data-layout=side] #pt::after{box-shadow:inset 1px 0 0 rgba(214,242,248,.18)}
[data-layout=side] #pn[data-z="1"] #pt{transform:translateX(100%);opacity:0;visibility:hidden}
[data-layout=side] #p_sky{height:calc(184px + env(safe-area-inset-top));border-radius:0}
[data-layout=side] #pn header{height:calc(72px + env(safe-area-inset-top));padding-top:calc(16px + env(safe-area-inset-top))}
[data-layout=side] #pt[data-s=more] header{height:calc(184px + env(safe-area-inset-top))}
[data-layout=side] #pn .content{flex:1 1 auto}
[data-layout=side] #pn nav{padding-bottom:max(8px,env(safe-area-inset-bottom))}
[data-layout=side] #p_hide svg{transform:rotate(-90deg)}
[data-layout=bottom] #pt{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));width:auto;max-width:480px;margin:0 auto;bottom:max(8px,env(safe-area-inset-bottom));max-height:calc(100% - 64px)}
[data-layout=bottom] #pn[data-z="1"] #pt{transform:translateY(calc(100% + 24px));opacity:1}
[data-layout=bottom]:is([data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{left:12px;bottom:12px}
[data-layout=bottom] #earTabs{display:block;position:absolute;z-index:1;top:0;left:25%;right:25%;height:44px;touch-action:none;cursor:grab}
[data-layout=bottom] #earTabs::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:rgba(238,248,250,.5)}
[data-layout=bottom] #pn header{padding-top:22px}
[data-layout=bottom] #pt:not([data-s=more]) header{height:80px}
@media(max-width:359px){#pn .content{padding-left:12px;padding-right:12px}#pn #p_group{margin:0 12px 8px}#pn header{padding-left:16px}#pn .card{padding-left:12px;padding-right:12px}#pn .card.narrow{padding:4px}#pn .row:not(.slider,.switch,.link,.choice,.care){grid-template-columns:minmax(0,1fr);row-gap:6px;padding:10px 0 12px}#pn .picker label>span{font-size:11.5px}#p_title{font-size:18px}#pn .gauges{grid-template-columns:repeat(2,minmax(0,1fr))}#p_mode i{font-size:11px}#pn .gauges{column-gap:12px}#pn .gauge{font-size:12px}#pn .who .tile{font-size:11px;padding-left:2px;padding-right:2px}#pn summary{grid-template-columns:60px minmax(0,1fr);column-gap:10px}#pn .frame{width:60px}#pn .frame svg{width:52px}#pn nav button{font-size:11px}#pn nav i{width:46px}#pn .thickness .slider{grid-template-columns:92px minmax(0,1fr) 50px;column-gap:8px}}
@media(max-height:480px){[data-layout=bottom] #pt{bottom:max(8px,env(safe-area-inset-bottom));max-height:calc(100% - 16px)}:is([data-device=ipad],[data-device=android-large],[data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{bottom:max(12px,env(safe-area-inset-bottom))}#p_sky,#pt[data-s=more] header{height:136px}#pn nav button{height:52px}#pn nav{padding-bottom:4px}}
@media(prefers-reduced-motion:reduce){#pn *,#pn *::before,#pn *::after,#pt{transition-duration:.01s!important}#pn[data-gone] #pb{transform:none}}
@media(prefers-reduced-transparency:reduce){#pt{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none}#pn #pb{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.45)}[data-device=duo] #pn #pb{background:#e4e6e0;-webkit-backdrop-filter:none;backdrop-filter:none}}@media(prefers-reduced-transparency:reduce) and (prefers-color-scheme:dark){[data-device=duo] #pn #pb{background:#26343c}}`;
// ---- sky above the surface: the curve is the real height of the sun on that day including the prolonged winter evening, below the surface is night
const SKY_ART = {
  day: [
    ['#135d83', '#7cc4d4'],
    ['#1a7391', '#0b445c'],
    [9, 56, 76],
  ],
  store: [
    ['#38507f', '#e98a62'],
    ['#6d4a60', '#1c3049'],
    [43, 42, 66],
  ],
  night: [
    ['#0a1a33', '#1d4263'],
    ['#0d2c45', '#071a2b'],
    [7, 27, 45],
  ],
  cloudArt: [
    ['#48606d', '#93a8ae'],
    ['#3b6470', '#18394a'],
    [24, 54, 68],
  ],
};
const heightS = (d) => {
  const s = sun(d);
  return s.alt + Math.max(0, -0.8 - s.alt) * eveningLike(s);
}; // an evening prolonged by sky.js, the sun glides along the horizon
const mixColor = (a, b, k) => {
    const f = (h) => (typeof h == 'string' ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h);
    a = f(a);
    b = f(b);
    return a.map((v, i) => Math.round(v + (b[i] - v) * k));
  },
  rgb = (c) => `rgb(${c})`;
function skyDraw(svg, clock, t0, o) {
  const W = svg.clientWidth,
    V = svg.clientHeight,
    nm = (a) => (1.46 * a) / (Math.abs(a) + 30);
  const hl = Math.round(V * 0.69),
    na = Math.min(82, hl - 30),
    below = V - hl - 22,
    vy = (h) => {
      const d = new Date(+t0);
      d.setHours(0, Math.round(h * 60), 0, 0);
      return heightS(d);
    },
    X = (h) => 20 + (h / 24) * (W - 40),
    Y = (a) => hl - nm(a) * (a > 0 ? hl - na : below);
  const a = vy(clock),
    day = ss(1, 14, a),
    sv = ss(-9, 1, a),
    m = Math.min(1, o.clouds) ** 2 * 0.85 * (0.35 + 0.65 * sv),
    blend = (i, j) =>
      mixColor(
        mixColor(mixColor(SKY_ART.night[i][j], SKY_ART.store[i][j], sv), SKY_ART.day[i][j], day),
        SKY_ART.cloudArt[i][j],
        m * (0.3 + 0.7 * sv),
      ),
    c = [blend(0, 0), blend(0, 1), blend(1, 0), blend(1, 1)];
  const tone = mixColor(
    mixColor(mixColor(SKY_ART.night[2], SKY_ART.store[2], sv), SKY_ART.day[2], day),
    SKY_ART.cloudArt[2],
    m * 0.7,
  );
  if (!W) return tone; // on another tab the colour of the water is enough
  let k = '';
  for (let i = 0; i <= 48; i++) k += (i ? 'L' : 'M') + X(i / 2).toFixed(1) + ' ' + Y(vy(i / 2)).toFixed(1);
  const mf = moon(t0).phase,
    ro = moon(new Date(+t0 + 864e5)).phase > mf ? 1 : -1,
    x = X(clock),
    y = Y(a),
    above = a > -1,
    vl = (y0, s, f) => {
      let d = `M0 ${y0}`;
      for (let i = 0; i <= W; i += 6) d += `L${i} ${(y0 + Math.sin(i / s + f) * 1.6).toFixed(1)}`;
      return d + `L${W} ${y0}`;
    },
    v1 = vl(hl, 17, 0);
  const hv = [
      [0.08, 0.44],
      [0.21, 0.16],
      [0.33, 0.42],
      [0.44, 0.11],
      [0.57, 0.27],
      [0.66, 0.09],
      [0.74, 0.4],
      [0.93, 0.46],
    ].map(([p, q]) => [p, q + 0.02]),
    mr = (cx, cy, r, q) =>
      `<g transform="translate(${cx * W} ${cy * V}) scale(${r})" fill="#e6eff1" opacity="${q}"><path d="M-22 8a8 8 0 0 1 1-16A13 13 0 0 1 4-13 10 10 0 0 1 20-6 7.500 7.500 0 0 1 20 8z"/></g>`;
  svg.innerHTML = `<defs><linearGradient id="g_o" x2="0" y2="1"><stop offset=".42" stop-color="${rgb(c[0])}"/><stop offset="1" stop-color="${rgb(c[1])}"/></linearGradient><linearGradient id="g_v" x2="0" y2="1"><stop stop-color="${rgb(c[2])}"/><stop offset="1" stop-color="${rgb(c[3])}"/></linearGradient><radialGradient id="g_z"><stop stop-color="${above ? '#fff1b8' : '#cfe9f2'}" stop-opacity=".75"/><stop offset="1" stop-color="${above ? '#ffd23f' : '#cfe9f2'}" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${hl + 2}" fill="url(#g_o)"/>${hv.map(([p, q], i) => `<circle cx="${p * W}" cy="${q * V}" r="${i % 3 ? 0.9 : 1.3}" fill="#fff" opacity="${(0.8 * (1 - sv) * (1 - o.clouds)).toFixed(2)}"/>`).join('')}
${above ? `<circle cx="${x}" cy="${y}" r="38" fill="url(#g_z)" opacity="${1 - 0.7 * m}"/>` : ''}${o.clouds > 0.5 ? mr(0.2, 0.49, 0.9, 0.7 * (0.4 + 0.6 * sv)) + mr(0.63, 0.44, 0.7, 0.6 * (0.4 + 0.6 * sv)) + mr(0.86, 0.52, 1, 0.85 * (0.4 + 0.6 * sv)) : ''}${o.rain > 0.5 ? [0.13, 0.2, 0.27, 0.57, 0.65, 0.8, 0.9].map((p, i) => `<path d="M${p * W} ${V * (0.53 + (i % 3) * 0.03)}l-4 14" stroke="#dff0f4" stroke-width="1.500" stroke-linecap="round" opacity=".7"/>`).join('') : ''}
<path d="${v1}V${V}H0z" fill="url(#g_v)"/>${!above ? '' : [9, 16, 12, 22, 15].map((q, i) => `<path d="M${(x - q / 2 + [0, 3, -4, 1, -2][i]).toFixed(1)} ${hl + 8 + i * 8}h${q}" stroke="#ffe9a0" stroke-width="2" stroke-linecap="round" opacity="${(0.75 * (1 - m) * (1 - i * 0.17)).toFixed(2)}"/>`).join('')}<path d="${v1}" fill="none" stroke="#f1fbfc" stroke-opacity="${0.35 + 0.35 * sv}" stroke-width="1.500"/>
<path d="${k}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.500" stroke-dasharray="1 5" stroke-linecap="round"/>
<path d="M${x - 24} ${y - 5}l-5 5 5 5M${x + 24} ${y - 5}l5 5-5 5" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
${above ? `<circle cx="${x}" cy="${y}" r="13" fill="${rgb(mixColor('#ffd23f', '#d9d3b4', m))}"/><circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#fff3c4" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="26" fill="url(#g_z)" opacity=".6"/><g transform="translate(${x} ${y}) scale(${ro} 1)"><circle r="12" fill="#2b4a60" stroke="#a9c6d3" stroke-width="1"/><path d="M0-12A12 12 0 0 1 0 12A${(Math.abs(1 - 2 * mf) * 12).toFixed(1)} 12 0 0 ${mf > 0.5 ? 1 : 0} 0-12z" fill="#eaf5f7"/></g>`}`;
  return tone;
}
