// ---------- the Lab tab: development tools right in the menu. It is only on the development server, in a PR preview and on staging, players never see it.
// It computes nothing itself, it only puts together addresses for src/lab.js, measuring (?perf, ?pipelines) and demos from scripts/presets.mjs and opens them.
const ENVIRONMENT_OF = (host) =>
    /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)
      ? 'dev'
      : host == 'utes-staging.mtesar.com' || /^staging\.[\w-]+\.pages\.dev$/.test(host)
        ? 'staging'
        : /^pr-\d+\.[\w-]+\.pages\.dev$/.test(host) // <project>.pages.dev alone is the production web
          ? 'preview'
          : 'web',
  ENVIRONMENT = ENVIRONMENT_OF(location.hostname),
  DEV = ENVIRONMENT != 'web';
// demos by the key in scripts/presets.mjs. The second row has no panel in the address, so it opens without the menu
const DEV_PLACES = [
    'game',
    'research',
    'night',
    'depth',
    'surface',
    'neglected',
    'hunt',
    'cleaner',
    'relations',
    'timeline',
  ],
  DEV_PLACES_BARE = ['first', 'entire', 'above', 'aboveStorm', 'sunset', 'storm'],
  DEV_BEHAVIOR = ['swim', 'hunt', 'flee', 'stand', 'free'],
  DEV_DEBUG = ['sdf', 'vectors', 'trail', 'hitbox'],
  DEV_ERRORS = [];
if (DEV) {
  addEventListener('popstate', () => location.reload()); // Back after devGo only changes the address and would leave the page as it is
  const write = (t) => DEV_ERRORS.length < 12 && DEV_ERRORS.push(String(t).slice(0, 200));
  addEventListener('error', (e) => write(`${e.message} :${e.lineno || 0}`));
  addEventListener('unhandledrejection', (e) => write((e.reason && e.reason.message) || e.reason));
}
const DEV_HTML = () => {
  const animals = [...Object.keys(DR).filter((k) => TEXTS.cs['species.' + k]), 'turtle', 'manta', 'moray'],
    choice = (id, n, m) =>
      `<label class="row choice"><span>${n}</span><select id="${id}">${m.map(([h, t]) => `<option value="${h}">${t}</option>`).join('')}</select></label>`,
    places = (S) =>
      `<div class="chips">${S.map((k) => `<button type="button" class="chip" data-place="${k}">${tx('dev.place.' + k)}</button>`).join('')}</div>`;
  return `<div class="card machine"><dl id="d_machine"></dl><button type="button" class="button" id="d_copy">${tx('dev.copy')}</button></div>
<h3>${tx('dev.places')}</h3>${places(DEV_PLACES)}
<h3>${tx('dev.placesBare')}</h3>${places(DEV_PLACES_BARE)}
<h3>${tx('dev.scene')}</h3><div class="card">${choice('d_who', tx('dev.who'), [['', tx('dev.wholeReef')], ...animals.map((k) => [k, tx('species.' + k)])])}${choice(
    'd_action',
    tx('dev.does'),
    DEV_BEHAVIOR.map((k) => [k, tx('dev.does.' + k)]),
  )}${switchRow('d_coral', tx('dev.coral'), true)}<div class="row stacked"><span>${tx('dev.show')}</span><div class="chips">${DEV_DEBUG.map((k) => `<label class="chip"><input type="checkbox" name="d_debug" value="${k}"><span>${tx('dev.show.' + k)}</span></label>`).join('')}</div></div>
<button type="button" class="button primary" id="d_scene">${tx('dev.open')}</button></div>
<h3>${tx('dev.film')}</h3><div class="card">${choice(
    'd_shot',
    tx('dev.shot'),
    LAB_SHOTS.map((n) => [n, n]),
  )}<div class="pair"><button type="button" class="button" id="d_film">${tx('dev.shotOpen')}</button><button type="button" class="button" id="d_recording">${tx('dev.replay')}</button></div></div>
<h3>${tx('dev.measure')}</h3><div class="card">${switchRow('d_perf', tx('dev.perf'))}${switchRow('d_pipelines', tx('dev.pipelines'))}${switchRow('d_gl', tx('dev.webgl'))}</div>
<div class="foot"><button type="button" class="button bad" id="d_wipe">${tx('dev.wipe')}</button></div>`;
};
// go: opens the address; the same anchor would not reload the page by itself, so always a full load
const devGo = (anchorText, query = new URLSearchParams(location.search)) => {
  const q = query.toString().replace(/=(?=&|$)/g, '');
  history.pushState(null, '', location.pathname + (q ? '?' + q : '') + '#' + anchorText);
  location.reload();
};
const devPlace = (k) => (WEB ? k : PRESETS[k]);
// what each animal can do in the lab: only predators hunt, the turtle and the manta always swim the same way, the moray only hunts from its hole
const devCan = (who) =>
  !who || who == 'turtle' || who == 'manta'
    ? []
    : who == 'moray'
      ? ['free', 'hunt']
      : DEV_BEHAVIOR.filter((k) => k != 'hunt' || ATTACK[who]);
// empty water with one animal (it gets prey for a hunt), or the whole reef with the same seed and day as now
const devScene = ({ who, what, coral, debug, day, seed }) => {
  const q = [];
  if (!who) q.push(`seed=${seed}`, `days=${day}`);
  else {
    const supported = devCan(who);
    q.push(
      `lab=${['turtle', 'manta', 'moray'].includes(who) ? '' : 'fish:'}${who}${supported.includes(what) && what == 'hunt' ? '+fish:butterflyfish' : ''}`,
    );
    if (who == 'moray') q.push('rock=1', 'start=-1,-2,3');
    else {
      if (coral) q.push('coral=branch@0,0,0+branch@1.4,0,0');
      q.push('start=-3,0,0', 'target=3,0,0');
    }
    if (supported.includes(what)) q.push(`state=${what}`);
    q.push(`seed=${seed}`);
  }
  if (debug.length) q.push('debug=' + debug.join());
  return q.join('&') + '&panel=1';
};
function devConnect($, machine) {
  const Q = new URLSearchParams(location.search),
    rows = () => {
      const s = machine();
      return [
        [tx('dev.fps'), s.fps ? `${Math.round(s.fps)} · ${s.ms.toFixed(0)} ms` : '…'],
        [tx('dev.renderer'), gl.engine || 'WebGL2'],
        [tx('dev.canvas'), `${cv.width}×${cv.height}`],
        [tx('dev.window'), `${PL.vw}×${PL.vh} @${+devicePixelRatio.toFixed(2)}`],
        [tx('dev.layout'), `${PL.device}, ${PL.layout}`],
        [tx('dev.day'), String(DAYS)],
      ];
    };
  $('d_copy').onclick = async () => {
    const text = [
      `Útes ${ABOUT_APP.version}${ABOUT_APP.commit ? ` (${ABOUT_APP.commit})` : ''}, ${ENVIRONMENT}`,
      location.href,
      ...rows().map(([a, b]) => `${a}: ${b}`),
      navigator.userAgent,
      `${tx('dev.errors')}: ${DEV_ERRORS.length ? '\n  ' + DEV_ERRORS.join('\n  ') : '0'}`,
    ].join('\n');
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text';
      document.body.append(t);
      t.select();
      ok = document.execCommand('copy');
      t.remove();
    }
    $('d_copy').textContent = tx(ok ? 'dev.copied' : 'dev.copyFailed');
    setTimeout(() => ($('d_copy').textContent = tx('dev.copy')), 2000);
  };
  for (const b of $('s_lab').querySelectorAll('[data-place]')) b.onclick = () => devGo(devPlace(b.dataset.place));
  const entire = () => {
    const who = $('d_who').value,
      supported = devCan(who);
    for (const o of $('d_action').options) o.hidden = o.disabled = supported.length > 0 && !supported.includes(o.value);
    if (supported.length && !supported.includes($('d_action').value)) $('d_action').value = supported[0];
    $('d_action').disabled = !supported.length;
    $('d_coral').disabled = !who || who == 'moray';
  };
  $('d_who').onchange = entire;
  entire();
  $('d_scene').onclick = () =>
    devGo(
      devScene({
        who: $('d_who').value,
        what: $('d_action').value,
        coral: $('d_coral').checked,
        debug: [...$('s_lab').querySelectorAll('[name=d_debug]:checked')].map((x) => x.value),
        day: DAYS,
        seed: SEED ?? 42,
      }),
    );
  $('d_film').onclick = () => devGo(`lab=director&shot=${$('d_shot').value}&panel=1`);
  $('d_recording').onclick = () => devGo('lab=recording&panel=1');
  for (const [i, k] of [
    ['d_perf', 'perf'],
    ['d_pipelines', 'pipelines'],
    ['d_gl', 'webgl'],
  ]) {
    $(i).checked = Q.has(k);
    $(i).onchange = () => {
      $(i).checked ? Q.set(k, '') : Q.delete(k);
      if (k == 'webgl') sessionStorage.removeItem('utes-webgl'); // after a crash of WebGPU the page would keep WebGL2
      devGo(location.hash.slice(1), Q);
    };
  }
  // deleting has a safety catch: the first tap asks, the second deletes
  let confirmTimer = 0;
  $('d_wipe').onclick = () => {
    if (!confirmTimer) {
      $('d_wipe').textContent = tx('dev.wipeSure');
      confirmTimer = setTimeout(() => {
        confirmTimer = 0;
        $('d_wipe').textContent = tx('dev.wipe');
      }, 4000);
      return;
    }
    for (const k of Object.keys(localStorage)) if (k.startsWith('utes')) localStorage.removeItem(k);
    Storage.prototype.setItem = () => {}; // the leaving page would otherwise save the reef once more
    devGo(devPlace('game'));
  };
  return () => {
    const h = rows()
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
      .join('');
    if ($('d_machine').innerHTML != h) $('d_machine').innerHTML = h;
  };
}
