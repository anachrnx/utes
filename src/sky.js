// ---------- sky: the real sun, moon and weather → the look of the light under water
let TIME_SHIFT = H.has('time') ? new Date(H.get('time')).getTime() - Date.now() : 0; // with a seed the clock stands still (src/random.js)
const NOW = () => new Date(Date.now() + TIME_SHIFT),
  RD = Math.PI / 180;
let PLACE = [50, 15],
  HAS_PLACE = false,
  WEATHER = {
    clouds: H.has('clouds') ? +H.get('clouds') : 0.15,
    rain: numParam('rain', 0),
    wind: numParam('wind', 8),
    have: H.has('clouds'),
  };
// the film has its own sky (FILM_PLACE in director.js) so that it looks the same to everyone; otherwise the player's position holds
const placeNow = () => (typeof FILM_PLACE != 'undefined' && FILM_PLACE) || PLACE;
const daysSince = (d) => d / 864e5 - 10957.5; // days since 1 January 2000 12:00
function heightOf(ra, dec, d) {
  const lw = -placeNow()[1] * RD,
    f = placeNow()[0] * RD,
    h = RD * (280.16 + 360.9856235 * d) - lw - ra;
  return { alt: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), h };
}
const ecliptic = (l, b) => {
  const e = RD * 23.4397;
  return [
    Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)),
  ];
};
function sun(t) {
  const d = daysSince(t),
    M = RD * (357.5291 + 0.98560028 * d),
    l = M + RD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M)) + RD * 102.9372 + Math.PI,
    [ra, dec] = ecliptic(l, 0),
    v = heightOf(ra, dec, d);
  let h = v.h % (2 * Math.PI);
  if (h > Math.PI) h -= 2 * Math.PI;
  if (h < -Math.PI) h += 2 * Math.PI;
  return { alt: v.alt / RD, h, ra, dec, l };
}
function moon(t) {
  const d = daysSince(t),
    L0 = RD * (218.316 + 13.176396 * d),
    M = RD * (134.963 + 13.064993 * d),
    F = RD * (93.272 + 13.22935 * d),
    l = L0 + RD * 6.289 * Math.sin(M),
    b = RD * 5.128 * Math.sin(F),
    [ra, dec] = ecliptic(l, b),
    s = sun(t);
  const u = Math.acos(
    Math.max(-1, Math.min(1, Math.sin(s.dec) * Math.sin(dec) + Math.cos(s.dec) * Math.cos(dec) * Math.cos(s.ra - ra))),
  );
  return { alt: heightOf(ra, dec, d).alt / RD, phase: (1 - Math.cos(u)) / 2 };
}
const ss = (a, b, x) => {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => {
  const o = {};
  for (const q in a) o[q] = q == 'kind' ? a.kind : lerp(a[q], b[q], k);
  o.S = norm(o.S);
  return o;
};
// beauty before accuracy: in winter, when it gets dark in the afternoon, the sunset stretches into the evening; in summer it stays real
function eveningLike(s) {
  const f = placeNow()[0] * RD,
    c = (Math.sin(-0.8 * RD) - Math.sin(f) * Math.sin(s.dec)) / (Math.cos(f) * Math.cos(s.dec));
  if (c <= -1 || c >= 1) return 0;
  const H0 = Math.acos(c),
    hours = ((s.h - H0) * 12) / Math.PI;
  if (s.h < 0 || hours < 0) return 0;
  const zi = Math.max(0, Math.min(1, (20 - 12 - (H0 * 12) / Math.PI) / 3.6));
  return 1 - ss(0.6, 0.9 + 4.6 * zi, hours);
}
function looksNow() {
  const t = NOW(),
    s = sun(t),
    m = moon(t),
    [POL, OVERCAST, SUNSET, MOON, NEW_MOON] = LIGHT_STATES;
  const day = ss(1, 26, s.alt),
    sunUpP = ss(-9, -0.5, s.alt),
    evening = eveningLike(s),
    sunUp = Math.max(sunUpP, evening),
    moonOf = m.phase * ss(-3, 18, m.alt);
  const store = { ...SUNSET };
  if (s.h < 0) {
    store.S = norm([-0.22, 0.46, 0.8]);
    store.uSl = [12.4, 6.4, 3.0];
    store.uGlow = [2.3, 1.25, 0.7];
  } // morning light comes from the front and is pinker
  const plan = { ...POL, S: norm([-0.44 - 0.22 * Math.sin(s.h), 0.78, 0.5 + 0.12 * Math.cos(s.h)]) };
  let l = mix(mix(NEW_MOON, MOON, moonOf), mix(store, plan, day), sunUp);
  const overcastS = { ...OVERCAST, uExp: lerp(l.uExp, OVERCAST.uExp, 0.7) };
  const c = WEATHER.clouds,
    ob = Math.pow(c, 1.5);
  if (sunUp > 0)
    l = mix(
      l,
      {
        ...overcastS,
        night: l.night,
        S: l.S,
        uSl: OVERCAST.uSl.map((v, i) => v * (0.35 + 0.65 * day) * (i ? 1 : 1 + 0.35 * (1 - day))),
        uUpColor: OVERCAST.uUpColor.map((v) => v * (0.45 + 0.55 * day)),
        uHorizon: OVERCAST.uHorizon.map((v) => v * (0.5 + 0.5 * day)),
        uExp: OVERCAST.uExp * (1 + 0.25 * (1 - day)),
      },
      ob * 0.92 * sunUp,
    );
  else l = mix(l, { ...NEW_MOON, S: l.S }, ob * 0.7);
  if (WEATHER.rain > 0.05) {
    const d = Math.min(1, WEATHER.rain / 3);
    l.uCaustics *= 1 - 0.5 * d;
    l.uSl = l.uSl.map((v) => v * (1 - 0.35 * d));
    l.uSaturation *= 1 - 0.1 * d;
    l.uSig = l.uSig.map((v) => v * (1 + 0.25 * d));
  }
  {
    const e = ECO,
      k = Math.max(e.turbidity, 0.75 * e.neglect),
      p = Math.max(0, e.p - 0.4);
    l.uSig = l.uSig.map((v, i) => v * (1 + 1.5 * k + [1.1, 0.55, 1.5][i] * p));
    l.uZK *= 1 - 0.55 * k;
    l.uCaustics *= 1 - 0.45 * k;
    l.uHorizon = l.uHorizon.map((v, i) => v * (1 + [0.55, 0.28, -0.3][i] * (p * 1.2 + k * 0.35)));
    l.uDown = l.uDown.map((v, i) => v * (1 + [0.8, 0.5, -0.2][i] * (p * 1.2 + k * 0.35)));
  }
  {
    const h = ECO.kh,
      dimTo = (x) => Math.min(0.85, x),
      j = (l.uHorizon[0] + l.uHorizon[1] + l.uHorizon[2]) / 3,
      m = (a, b, x) => a.map((v, i) => v + (b[i] * j - v) * x);
    l.uHorizon = m(l.uHorizon, [2.3, 1.1, 0.42], dimTo(0.9 * h));
    l.uDown = m(l.uDown, [0.62, 0.3, 0.13], dimTo(0.8 * h));
    l.uUpColor = l.uUpColor.map((v, i) => v * (1 - [0.05, 0.25, 0.45][i] * h));
    l.uGlow = l.uGlow.map((v, i) => v * (1 - [0.1, 0.4, 0.6][i] * h));
    l.uSig = l.uSig.map((v, i) => v + [0.05, 0.22, 0.4][i] * h);
    const r = 1 + 0.1 * seasonal();
    l.uSig = l.uSig.map((v) => v * r);
  }
  if (typeof disturbanceLight == 'function') disturbanceLight(l);
  if (typeof FILM_BRIGHTNESS == 'number' && FILM_BRIGHTNESS !== 1 && (l.night || 0) > 0.25) {
    const j = 1 + (FILM_BRIGHTNESS - 1) * ss(0.25, 0.85, l.night);
    l.uSl = l.uSl.map((v) => v * j);
    l.uUpColor = l.uUpColor.map((v) => v * j);
    l.uHorizon = l.uHorizon.map((v) => v * j);
    l.uDown = l.uDown.map((v) => v * j);
    l.uExp *= 1 + (j - 1) * 0.35;
  }
  l.kind = 'now';
  return l;
}
// shared setting of time, moon and weather for the menu and the film director
function setFilmTime(h, moonMode = '', baseTimeShift = 0, holdHour = false) {
  const o = new Date(Date.now() + baseTimeShift),
    d = new Date(+o),
    q = holdHour ? NOW() : o;
  if (h === undefined) d.setHours(q.getHours(), q.getMinutes());
  else d.setHours(h | 0, Math.round((h % 1) * 60), 0, 0);
  if (moonMode !== '' && moonMode !== null && moonMode !== undefined) {
    let b = null,
      bs = -9;
    const isFullMoon = moonMode == '1' || moonMode == 'fullMoon';
    for (let i = -15; i <= 15; i++) {
      const e = new Date(+d + i * 864e5),
        f = moon(e).phase,
        s = isFullMoon ? f : -f;
      if (s > bs) {
        bs = s;
        b = e;
      }
    }
    d.setTime(+b);
  }
  TIME_SHIFT = +d - Date.now();
}
function setWeather(v, initial) {
  if (v === '' || v === null || v === undefined || v == 'real') {
    if (initial) WEATHER = { ...initial };
    return;
  }
  if (typeof v == 'object') {
    WEATHER = { clouds: v.clouds, rain: v.rain, wind: v.wind, have: true, fixed: true };
    return;
  }
  const i = v == 'clearSky' ? 0 : v == 'clouds' ? 1 : v == 'thunderstorm' ? 2 : +v;
  WEATHER = {
    clouds: [0, 0.9, 1][i] ?? 0,
    rain: [0, 0, 6][i] ?? 0,
    wind: [6, 14, 60][i] ?? 6,
    have: true,
    fixed: true,
  };
}
async function fetchWeather() {
  if (!HAS_PLACE || H.has('clouds') || WEATHER.fixed || REEF_SETTINGS.weather === false) return;
  try {
    const o = (
      await (
        await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${PLACE[0].toFixed(1)}&longitude=${PLACE[1].toFixed(1)}&current=cloud_cover,precipitation,wind_speed_10m`,
        )
      ).json()
    ).current;
    WEATHER = { clouds: o.cloud_cover / 100, rain: o.precipitation, wind: o.wind_speed_10m, have: true };
  } catch (e) {}
}
function newLight(dur) {
  const l = looksNow();
  let r = 0;
  for (const q of ['uSl', 'uUpColor', 'uHorizon', 'uGlow', 'uSig'])
    l[q].forEach((v, i) => (r = Math.max(r, Math.abs(v - Ld[q][i]) / (Math.abs(v) + 0.05))));
  r = Math.max(r, Math.hypot(...l.S.map((v, i) => v - Ld.S[i])) * 1.2, Math.abs(l.uCaustics - Ld.uCaustics));
  if (r < 0.02) return;
  Lz = { ...L };
  Ld = l;
  Lt = 0;
  DURATION = dur;
  submitDraw(Ld, dur * 0.97);
}
