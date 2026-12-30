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
    fish: '<path d="M2.750 8.250c1.500 2.500 1.500 5 0 7.500 3 0 4.250-1.250 5.500-2.500 2 2.750 4.500 4 7.250 4 2.750 0 4.750-2.250 6-5.250-1.250-3-3.250-5.250-6-5.250-2.750 0-5.250 1.250-7.250 4-1.250-1.250-2.500-2.500-5.500-2.500z"/><path d="M17 10.750v.010"/>',
    coral:
      '<path d="M12 21.500V13M12 17c-3.500 0-5.250-1.500-5.250-5V8.500M6.750 12C4.500 12 3.500 11 3.500 9M12 15c3.500 0 5.250-1.500 5.250-5V6M17.250 11c2.250 0 3.250-1 3.250-3M12 13c-1.500-1.500-1.750-3-1.750-5V4M10.250 8c2 0 3-1 3-3M7.500 21.500h9"/>',
    atlas:
      '<path d="M12 6.500C10 4.750 7 4.250 3 4.500v13.250c4-.25 7 .25 9 2 2-1.750 5-2.250 9-2V4.500c-4-.25-7 .25-9 2zM12 6.500v13.250"/>',
    picture:
      '<path d="M3 7.500h9.500M18 7.500h3M3 16.500h3M11.500 16.500H21"/><circle cx="15.250" cy="7.500" r="2.750"/><circle cx="8.750" cy="16.500" r="2.750"/>',
    menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
    downward: '<path d="m6 9.500 6 6 6-6"/>',
  }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`]),
);
// a choice of several options: a light background glides under the chosen one
const pick = (id, n, m, v) =>
    `<div class="vy" id="${id}" role="radiogroup" aria-label="${n}" style="--n:${m.length}">${m.map(([h, t]) => `<label><input type="radio" name="${id}" value="${h}"${h === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`,
  row = (n, x) => `<div class="ra"><span>${n}</span>${x}</div>`,
  dragSlider = (id, o, n, a, b, s) =>
    `<label class="ra ta"><span>${n}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${s}"><output id="${o}" for="${id}"></output></label>`,
  thingRow = (id, k, n, p) =>
    `<button type="button" id="${id}" aria-label="${p}">${drawingAtlas(k).replace('<svg ', '<svg aria-hidden="true" ')}<span>${n}</span></button>`;
// fish that can be called; their descriptions are in the atlas
const FISH_MENU = [
  'yellowTang',
  'blueTang',
  'clownfish',
  'butterflyfish',
  'coralButterfly',
  'powderTang',
  'parrotfish',
];
const MENU_HTML =
  () => `<button type="button" id="pb" aria-label="${tx('menu.open')}" aria-expanded="false" aria-controls="pt">${MARKERS.menu}<span>${tx('menu.button')}</span></button>
<section id="pt" role="dialog" tabindex="-1" aria-label="${tx('menu.dialog')}" data-s="more">
<div id="ob"><svg id="ob_k" aria-hidden="true"></svg><input type="range" id="p_time" min="0" max="23.75" step=".25" aria-label="${tx('menu.timeOfDay')}"></div>
<header><div id="earTabs"></div><div class="na"><b id="na_h"></b><span id="na_p"></span></div><button type="button" id="p_now" hidden>${tx('menu.now')}</button><button type="button" id="p_back" data-s="more" hidden>${tx('menu.back')}</button><button type="button" id="p_hide" aria-label="${tx('menu.close')}">${MARKERS.downward}</button></header>
<div id="p_mode_bar"></div>
<div class="ob">
<div id="s_more" role="tabpanel" aria-labelledby="z_more"><div class="ra"><span id="p_version">${tx('page.version', { version: ABOUT_APP.version })}</span><div class="dv">${ABOUT_APP.pages.map((s) => `<button type="button" data-s="${s.k}" aria-label="${tx(`page.${s.k}.title`)}">${tx(`page.${s.k}.button`)}</button>`).join('')}</div></div>${row(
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
  )}${dragSlider('p_sound', 'o_sound', tx('sound.effects'), 0, 100, 5)}${dragSlider('p_music', 'o_music', tx('sound.music'), 0, 100, 5)}${row(
    tx('sound.narrator'),
    pick(
      'p_voice',
      tx('sound.narrator'),
      [
        ['0', tx('sound.narrator.off')],
        ['1', tx('sound.narrator.on')],
      ],
      '1',
    ),
  )}${row(
    tx('language.label'),
    pick(
      'p_lang',
      tx('language.label'),
      [
        ['cs', '<span lang="cs">Čeština</span>'],
        ['en', '<span lang="en">English</span>'],
      ],
      LANG,
    ),
  )}</div>
<div id="s_fish" role="tabpanel" aria-labelledby="z_fish" hidden><div class="ho two">${thingRow('p_turtle', 'turtle', tx('species.turtle.short'), tx('summon.one', { name: tx('species.turtle') }))}${thingRow('p_manta', 'manta', tx('species.manta.short'), tx('summon.one', { name: tx('species.manta') }))}</div><h3>${tx('summon.fish')}</h3><div class="ho fishRow">${FISH_MENU.map((k) => thingRow('p_f_' + k, k, tx('fish.' + k), tx('summon.one', { name: tx('species.' + k) }))).join('')}${thingRow('p_cleaner', 'cleaner', tx('summon.cleaner'), tx('summon.cleaner.aria'))}</div><h3>${tx('summon.hunters')}</h3><div class="pr ct">${thingRow('p_d_groupers', 'grouper', tx('hunt.groupers'), tx('hunt.groupers.aria'))}${thingRow('p_d_lionfishes', 'lionfish', tx('hunt.lionfishes'), tx('hunt.lionfishes.aria'))}${thingRow('p_d_jacks', 'jack', tx('hunt.jacks'), tx('hunt.jacks.aria'))}${thingRow('p_d_morays', 'moray', tx('hunt.morays'), tx('hunt.morays.aria'))}</div><h3>${tx('summon.events')}</h3><div class="pr">${thingRow('p_cloud', 'cloud', tx('event.cloud'), tx('event.cloud.aria'))}${thingRow('p_starfish', 'starfish', tx('event.star'), tx('event.star.aria'))}${thingRow('p_bottle', 'bottle', tx('event.bottle'), tx('event.bottle.aria'))}${thingRow('p_net', 'net', tx('event.net'), tx('event.net.aria'))}${thingRow('p_silt', 'silt', tx('event.silt'), tx('event.silt.aria'))}</div>${rareMenuHtml()}<h3>${tx('summon.behaviour')}</h3><div class="dv two"><button type="button" id="p_nibble">${tx('behaviour.nibble')}</button><button type="button" id="p_swimThrough">${tx('behaviour.swimBehind')}</button><button type="button" id="p_scratch">${tx('behaviour.scratch')}</button><button type="button" id="p_cover">${tx('behaviour.shelter')}</button><button type="button" id="p_collide">${tx('behaviour.bump')}</button></div></div>
<div id="s_atlas" role="tabpanel" aria-labelledby="z_atlas" hidden>${ATLAS_HTML()}</div>
<div id="s_coral" role="tabpanel" aria-labelledby="z_coral" hidden>${dragSlider('p_day', 'o_day', tx('age.label'), 0, 800, 1)}<div id="ek"></div><h3>${tx('reef.who')}</h3><div id="en" class="ekm"></div>${row(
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
  )}
<h3>${tx('forward.title')}</h3><div class="ra"><span>${tx('forward.care')}</span><div class="dv"><button type="button" id="p_care" aria-label="${tx('forward.weekCare')}">${tx('forward.week')}</button><button type="button" id="p_moon1" aria-label="${tx('forward.monthCare')}">${tx('forward.month')}</button></div></div><div class="ra"><span>${tx('forward.noCare')}</span><div class="dv"><button type="button" id="p_without" aria-label="${tx('forward.weekNoCare')}">${tx('forward.week')}</button><button type="button" id="p_moon0" aria-label="${tx('forward.monthNoCare')}">${tx('forward.month')}</button></div></div></div>
${ABOUT_APP.pages.map((s) => `<div id="s_${s.k}" class="reads" role="region" aria-label="${tx(`page.${s.k}.title`)}" hidden>${(LANG == 'en' && s.en) || s.html}</div>`).join('')}<div id="s_picture" role="tabpanel" aria-labelledby="z_picture" hidden><h3>${tx('quality.label')}</h3>${pick(
    'p_saving',
    tx('quality.label'),
    [
      ['', tx('quality.auto')],
      ['1', tx('quality.saving')],
      ['0', tx('quality.full')],
    ],
    '',
  )}<div id="pr"></div>${row(
    tx('picture.blood'),
    pick(
      'p_blood',
      tx('picture.blood.aria'),
      [
        ['0', tx('picture.blood.off')],
        ['1', tx('picture.blood.on')],
      ],
      '0',
    ),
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
  )}${row(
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
  )}
<div class="dv"><button type="button" id="pz">${tx('picture.reset')}</button></div><small>${tx('picture.credit')}</small></div>
</div>
<nav role="tablist" aria-label="${tx('menu.sections')}">${[
    ['more', tx('tab.sea')],
    ['fish', tx('tab.summon')],
    ['atlas', tx('tab.atlas')],
    ['coral', tx('tab.reef')],
    ['picture', tx('tab.picture')],
  ]
    .map(
      ([k, n], i) =>
        `<button type="button" role="tab" id="z_${k}" aria-controls="s_${k}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${MARKERS[k]}<span>${n}</span></button>`,
    )
    .join('')}</nav></section>`;
const MENU_CSS = `#pn{--foam:#eef8fa;--mutedText:rgba(226,243,247,.78);--yellow:#ffd23f;--plate:rgba(214,240,247,.12);--calm:cubic-bezier(.22,.9,.24,1);position:fixed;inset:0;z-index:9;pointer-events:none;color:var(--foam);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
#pn[hidden],#pn [hidden]{display:none!important}#pn *{box-sizing:border-box}
#pn button,#pn input{font:inherit;color:inherit;margin:0;touch-action:manipulation}#pn button{border:0;background:none;padding:0;cursor:pointer}#pn svg{display:block}
#pn nav svg,#p_hide svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
#pn :focus-visible,#pn .vy input:focus-visible+span{outline:2px solid var(--yellow);outline-offset:2px}
#pn #pt:focus{outline:none}
/* menu button: always visible, its position and look depend on the device (data-device from viewport.js) */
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
/* outer display of the iPhone Duo: the button is in the right strip between the Safari controls, 12 points above the group with plus and tabs. It is not derived from the upper buttons, those move down when "forward" is added. src/panel.js handles a tap by coordinates. The glass colours are measured on Safari buttons over different backgrounds, and like them they follow the light and dark mode of the system, not the picture */
[data-device=duo] #pn #pb{left:calc(var(--w) - 72px);top:calc(var(--h) - 196px);bottom:auto;width:48px;height:48px;padding:0;border-radius:50%;color:#000;background:rgba(248,248,248,.53);-webkit-backdrop-filter:blur(10px) saturate(1.85);backdrop-filter:blur(10px) saturate(1.85);box-shadow:inset 0 1px 1px rgba(255,255,255,.3),inset 0 -1px 1px rgba(255,255,255,.3),0 0 0 .5px rgba(0,18,32,.5),0 2px 10px rgba(0,0,0,.08)}
[data-device=duo] #pn #pb svg{width:26px;height:26px;stroke-width:1.75}
/* the sheet does not cover it, so it stays visible with the menu open and a second tap closes it */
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
/* sheet */
#pt{position:absolute;left:max(24px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));width:384px;max-height:calc(100% - 48px);display:flex;flex-direction:column;overflow:hidden;border-radius:28px;pointer-events:auto;background:var(--water,rgba(9,56,76,.78));-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);box-shadow:0 18px 50px rgba(1,16,28,.38);transform-origin:28px calc(100% - 28px);transition:transform .42s var(--calm),opacity .22s,background-color .8s,visibility .42s}
#pt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28)}
#pn[data-z="1"] #pt{opacity:0;visibility:hidden;transform:translateY(28px) scale(.94)}
#pn[data-z="0"] #pt{transition:transform .42s var(--calm),opacity .22s,background-color .8s}#pn #pt.pulls{transition:none}
/* the header lies over the picture of the sky, on the other tabs it stands alone */
#pn .na{align-content:start}#pn header{position:relative;flex:none;display:flex;align-items:flex-start;justify-content:space-between;height:72px;padding:16px 8px 0 20px}#pn .na{display:grid;min-width:0}#na_h{font-size:22px;line-height:28px;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.01em}#na_p{font-size:13px;line-height:18px;color:var(--mutedText);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#p_hide{flex:none;margin-top:-6px!important;width:44px;height:44px;border-radius:50%;display:grid;place-items:center}#p_hide:active{background:var(--plate)!important}#earTabs{display:none}#pn #p_now,#pn #p_back{flex:none;height:36px;margin:-2px 4px 0 auto;padding:0 14px;border-radius:18px;font-size:13px;font-weight:600;background:rgba(6,40,58,.5);position:relative}#p_now::after,#p_back::after{content:"";position:absolute;inset:-4px 0}
#ob{position:absolute;inset:0 0 auto;height:184px;cursor:grab;touch-action:none;overflow:hidden;border-radius:28px 28px 0 0}#ob:active{cursor:grabbing}#ob_k{position:absolute;inset:0;width:100%;height:100%;-webkit-mask:linear-gradient(#000 80%,transparent);mask:linear-gradient(#000 80%,transparent)}#p_time{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}#ob:has(:focus-visible)::after{content:"";position:absolute;inset:4px;border-radius:24px 24px 8px 8px;border:2px solid var(--yellow);pointer-events:none}
#pt[data-s=more] header{height:184px;pointer-events:none}#pt[data-s=more] :is(#p_hide,#p_now,#earTabs){pointer-events:auto}#pt:not([data-s=more]) #p_now{display:none}#pt[data-s=more] #na_h{font-size:34px;line-height:38px;font-weight:600}#pt[data-s=more] #na_p{color:var(--foam)}#pt[data-s=more] .na{grid-auto-flow:column;align-items:baseline;gap:10px}#pt:not([data-s=more]) #ob{display:none}
#pn .ob{flex:0 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-y;padding:12px 20px 16px;-webkit-mask:linear-gradient(#000 calc(100% - var(--k,16px)),transparent);mask:linear-gradient(#000 calc(100% - var(--k,16px)),transparent)}#pn .ob.farther{--k:56px}#pn .ob::-webkit-scrollbar{display:none}#pt:not([data-s=more]) .ob{padding-top:4px}
/* rows */
#pn .ra{display:grid;grid-template-columns:72px minmax(0,1fr);column-gap:12px;align-items:center;min-height:52px}#pn .ta{grid-template-columns:72px minmax(0,1fr) 44px}#pn output{text-align:right;font-variant-numeric:tabular-nums;color:var(--mutedText);white-space:nowrap}
#pn .vy{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));height:44px;padding:4px;border-radius:22px;background:var(--plate)}#pn .vy::before{content:"";position:absolute;left:4px;top:4px;bottom:4px;width:calc((100% - 8px)/var(--n));border-radius:18px;background:var(--foam);transform:translateX(calc(var(--i,0)*100%));transition:transform .32s var(--calm)}
#pn .vy label{position:relative;display:block;cursor:pointer}#pn .vy input{position:absolute;opacity:0;inset:0;width:100%;height:100%;cursor:pointer}#pn .vy span{display:grid;place-items:center;height:36px;border-radius:18px;font-size:13px;white-space:nowrap;transition:color .2s}#pn .vy input:checked+span{color:#07344a;font-weight:600}
#pn .dv{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}#pn .dv button{height:44px;border-radius:22px;background:var(--plate);transition:background .15s,transform .2s var(--calm)}#pn .dv button:active{transform:scale(.97)}
/* sliders: the surface with a bubble */
#pn .ta input{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:none;cursor:pointer;touch-action:pan-y;border-radius:22px}#pn .ta input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--yellow) var(--f,0%),rgba(214,240,247,.24) var(--f,0%))}#pn .ta input::-moz-range-track{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--yellow) var(--f,0%),rgba(214,240,247,.24) var(--f,0%))}
#pn .ta input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#d9eff4 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.4);transition:transform .2s var(--calm)}#pn .ta input::-moz-range-thumb{width:24px;height:24px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#d9eff4 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.4)}#pn .ta input:active::-webkit-slider-thumb{transform:scale(1.2)}
/* version and screens about the reef */
#p_version{font-size:13px;font-weight:600;white-space:nowrap}#s_more .dv button{font-size:13px}#pn .dv.two{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}#pn .dv.two>:last-child:nth-child(odd){grid-column:1/-1}#pn .reads{font-size:14px;line-height:20px;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}#pn .reads h4{margin:16px 0 4px;font-size:15px;line-height:20px}#pn .reads h4:first-child{margin-top:0}#pn .reads p,#pn .reads ul{margin:6px 0}#pn .reads ul{padding-left:18px}
/* outer display of the Duo: the canvas is larger than the page window, the menu stays in the window */
.duo #pn{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
/* guests and events */
#pn .ho{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#pn .ho button,#pn .pr button{display:grid;justify-items:center;align-content:center;font-size:13px;line-height:18px}#pn .ho button{height:112px;gap:8px;border-radius:20px;background:linear-gradient(rgba(160,224,238,.24),rgba(160,224,238,.08));overflow:hidden;font-size:15px;line-height:20px}#pn .ho svg{width:80px;height:50px}#pn .ho svg,#pn .pr svg{transition:transform .5s var(--calm)}
#pn #s_coral h3{margin-bottom:0}#pn h3{margin:16px 0 8px;font-size:13px;line-height:18px;font-weight:400;color:var(--mutedText)}#pn .pr{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 -8px 4px}#pn .pr button{height:76px;gap:6px;border-radius:16px}#pn .pr svg{width:36px;height:36px}
#pn .ho button:active svg,#pn .pr button:active svg{transform:scale(.92)}#pn .ho .swim svg{transform:translateX(120px);transition:transform .38s cubic-bezier(.5,0,.9,.5)}#pn .pr .swim svg{transform:translateY(-10px) scale(1.12);transition:transform .3s var(--calm)}
#pn .ho.two{grid-template-columns:repeat(2,minmax(0,1fr))}#pn .ho.fishRow{grid-template-columns:repeat(4,minmax(0,1fr))}#pn .ho.fishRow button{height:104px;gap:4px;padding:0 4px;align-content:start;padding-top:10px;font-size:13px;line-height:16px;border-radius:16px}#pn .ho.fishRow svg{width:72px;height:45px;max-width:100%}
/* atlas: a row with a drawing, a description after a click */
#pn details{border-radius:16px}#pn summary{display:grid;grid-template-columns:56px minmax(0,1fr) auto;column-gap:12px;align-items:center;min-height:56px;padding:4px 0;border-radius:16px;list-style:none;cursor:pointer;touch-action:manipulation}#pn summary::-webkit-details-marker{display:none}#pn summary svg{width:56px;height:40px}#pn summary span{display:grid;min-width:0}#pn summary b{font-weight:600}#pn summary i{font-size:13px;line-height:18px;color:var(--mutedText)}#pn summary em{max-width:76px;font-style:normal;font-size:12px;line-height:16px;text-align:right;color:var(--mutedText)}#pn summary em.is{color:#8fe0d2}
#pn details[open]{margin:4px -12px;padding:0 12px 12px;background:var(--plate)}#pn details p{margin:4px 0 8px;font-size:14px;line-height:20px}#pn dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0 0 4px;font-size:13px;line-height:18px}#pn dt{color:var(--mutedText)}#pn dd{margin:0}#pn details .dv{margin-top:12px}#pn #s_atlas h3:first-child{margin-top:0}
/* state of the reef */
#pn .ct{grid-template-columns:repeat(4,minmax(0,1fr))}#en b{background:#ffd23f}#en .dr b{background:#ff8a5c}
#ek,#en{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px;padding:8px 0 12px;font-size:13px;line-height:18px}#ek div,#en div{display:grid;gap:4px}#ek i,#en i{display:block;height:4px;border-radius:2px;background:rgba(214,240,247,.18);overflow:hidden}#ek b,#en b{display:block;height:100%;border-radius:2px;background:#8fe0d2;transform-origin:0 50%;transition:transform .5s var(--calm)}#ek .bad b{background:#ff9a62}
#pn small{display:block;margin:12px 0 4px;font-size:12px;line-height:16px;color:var(--mutedText);text-align:center;text-wrap:balance}
#s_picture .ta,#s_picture .ra{min-height:48px}#s_picture .ta{grid-template-columns:116px minmax(0,1fr) 48px}#s_picture .dv{margin-top:8px}
/* the tabs stay at the bottom under the thumb, the sheet grows upwards */
#pn nav{position:relative;flex:none;margin-top:auto;display:grid;grid-template-columns:repeat(5,1fr);padding:0 12px 8px}#pn nav button{position:relative;display:grid;justify-items:center;align-content:center;gap:2px;height:56px;border-radius:18px;font-size:12px;line-height:16px;color:var(--mutedText);transition:color .2s}#pn nav button[aria-selected=true]{color:var(--yellow)}
@media(hover:hover){#pn .dv button:hover,#p_hide:hover{background:rgba(214,240,247,.2)!important}#pn .ho button:hover svg{transform:translateX(4px) scale(1.06)}#pn .pr button:hover,#pn details:not([open]) summary:hover{background:var(--plate)}#pn .pr button:hover svg{transform:translateY(-3px)}#pn nav button:hover{color:var(--foam)}#pn nav button[aria-selected=true]:hover{color:var(--yellow)}:is([data-device=mac],[data-device=ipad],[data-device=iphone]) #pn #pb:hover{background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.1) 52%,rgba(255,255,255,.15)),rgba(12,48,68,.52)}:is([data-device=android],[data-device=android-large]) #pn #pb:hover{background:rgba(24,84,110,.92)}[data-device=win] #pn #pb:hover{background:rgba(24,56,74,.82);border-top-color:rgba(255,255,255,.32)}[data-device=linux] #pn #pb:hover{background:rgba(20,60,80,.86);border-color:rgba(220,242,248,.32)}}
@media(pointer:coarse){:is([data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{height:42px;padding:0 16px 0 13px}}
/* a side panel in landscape (unfolded Duo, tablet, a computer that is large enough) and a sheet from the bottom (portrait, phone, small window); viewport.js decides through data-layout */
[data-layout=side] #pt{left:auto;right:0;top:0;bottom:0;width:var(--panel-w,384px);max-width:50vw;max-height:none;border-radius:0;transform-origin:100% 50%;padding-right:env(safe-area-inset-right)}
[data-layout=side] #pt::after{box-shadow:inset 1px 0 0 rgba(214,242,248,.18)}
[data-layout=side] #pn[data-z="1"] #pt{transform:translateX(100%);opacity:0;visibility:hidden}
[data-layout=side] #ob{height:calc(184px + env(safe-area-inset-top));border-radius:0}
[data-layout=side] #pn header{height:calc(72px + env(safe-area-inset-top));padding-top:calc(16px + env(safe-area-inset-top))}
[data-layout=side] #pt[data-s=more] header{height:calc(184px + env(safe-area-inset-top))}
[data-layout=side] #pn .ob{flex:1 1 auto}
[data-layout=side] #pn nav{padding-bottom:max(8px,env(safe-area-inset-bottom))}
[data-layout=side] #p_hide svg{transform:rotate(-90deg)}
[data-layout=bottom] #pt{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));width:auto;max-width:480px;margin:0 auto;bottom:max(8px,env(safe-area-inset-bottom));max-height:calc(100% - 64px)}
[data-layout=bottom] #pn[data-z="1"] #pt{transform:translateY(calc(100% + 24px));opacity:1}
[data-layout=bottom]:is([data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{left:12px;bottom:12px}
[data-layout=bottom] #earTabs{display:block;position:absolute;z-index:1;top:0;left:25%;right:25%;height:44px;touch-action:none;cursor:grab}
[data-layout=bottom] #earTabs::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:rgba(238,248,250,.5)}
[data-layout=bottom] #pn header{padding-top:20px}
[data-layout=bottom] #pt:not([data-s=more]) header{height:76px}
@media(max-width:359px){#pn .ra:not(.ta){grid-template-columns:minmax(0,1fr);padding:4px 0}#pn .ob{padding-left:12px;padding-right:12px}#pn header{padding-left:12px}#pn .vy span,#pn .pr button{font-size:12px}#pn .ho svg{width:68px;height:42px}#pn .ho.fishRow button{padding-left:0;padding-right:0}}
@media(max-height:480px){[data-layout=bottom] #pt{bottom:max(8px,env(safe-area-inset-bottom));max-height:calc(100% - 16px)}:is([data-device=ipad],[data-device=android-large],[data-device=mac],[data-device=win],[data-device=linux]) #pn #pb{bottom:max(12px,env(safe-area-inset-bottom))}#ob,#pt[data-s=more] header{height:136px}#pn .ra{min-height:48px}#pn nav button{height:52px}#pn nav{padding-bottom:4px}}
@media(prefers-reduced-motion:reduce){#pn *,#pn *::before,#pt{transition-duration:.01s!important}#pn[data-gone] #pb{transform:none}}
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
${above ? `<circle cx="${x}" cy="${y}" r="13" fill="${rgb(mixColor('#ffd23f', '#d9d3b4', m))}"/><circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#fff3c4" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="26" fill="url(#g_z)" opacity=".6"/><g transform="translate(${x} ${y}) scale(${ro} 1)"><circle r="12" fill="#2b4a60" stroke="#a9c6d3" stroke-width="1"/><path d="M0-12A12 12 0 0 1 0 12A${(Math.abs(1 - 2 * mf) * 12).toFixed(1)} 12 0 0 ${mf > 0.5 ? 1 : 0} 0-12z" fill="#eaf5f7"/></g>`}`;
  return tone;
}
