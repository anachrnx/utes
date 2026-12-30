// ---------- záložka Lab: nástroje pro vývoj přímo v menu. Je jen na vývojovém serveru, v náhledu PR a na stagingu, hráči ji nikdy neuvidí.
// Sama nic nepočítá, jen skládá adresy pro src/lab.js, měření (?vykon, ?roury) a ukázky ze scripts/presets.mjs a otevře je.
const PROSTREDI_Z = (host) =>
    /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)
      ? 'dev'
      : host == 'utes-staging.mtesar.com' || /^staging\.[\w-]+\.pages\.dev$/.test(host)
        ? 'staging'
        : /^pr-\d+\.[\w-]+\.pages\.dev$/.test(host) // samotné <projekt>.pages.dev je ostrý web
          ? 'preview'
          : 'web',
  PROSTREDI = PROSTREDI_Z(location.hostname),
  DEV = PROSTREDI != 'web';
// ukázky podle klíče ve scripts/presets.mjs. Druhá řada nemá v adrese panel, takže se otevře bez menu
const DEV_MISTA = ['hra', 'vyzkum', 'noc', 'hloubka', 'hladina', 'zpustly', 'lov', 'cistic', 'vztahy', 'osa'],
  DEV_MISTA_BEZ = ['prvni', 'cely', 'nad', 'nadboure', 'zapad', 'boure'],
  DEV_CHOVANI = ['plave', 'lov', 'utek', 'postoj', 'volno'],
  DEV_LADENI = ['sdf', 'vektory', 'stopa', 'hitbox'],
  DEV_CHYBY = [];
if (DEV) {
  addEventListener('popstate', () => location.reload()); // Zpět po devJdi mění jen adresu, stránku by nechalo být
  const zapis = (t) => DEV_CHYBY.length < 12 && DEV_CHYBY.push(String(t).slice(0, 200));
  addEventListener('error', (e) => zapis(`${e.message} :${e.lineno || 0}`));
  addEventListener('unhandledrejection', (e) => zapis((e.reason && e.reason.message) || e.reason));
}
const DEV_HTML = () => {
  const zvirata = [...Object.keys(DR).filter((k) => TEXTY.cs['species.' + k]), 'zelva', 'manta', 'murena'],
    volba = (id, n, m) =>
      `<label class="ra vb"><span>${n}</span><select id="${id}">${m.map(([h, t]) => `<option value="${h}">${t}</option>`).join('')}</select></label>`,
    mista = (S) =>
      `<div class="cipy">${S.map((k) => `<button type="button" class="cip" data-misto="${k}">${tx('dev.place.' + k)}</button>`).join('')}</div>`;
  return `<div class="karta stroj"><dl id="d_stroj"></dl><button type="button" class="tl" id="d_kop">${tx('dev.copy')}</button></div>
<h3>${tx('dev.places')}</h3>${mista(DEV_MISTA)}
<h3>${tx('dev.placesBare')}</h3>${mista(DEV_MISTA_BEZ)}
<h3>${tx('dev.scene')}</h3><div class="karta">${volba('d_kdo', tx('dev.who'), [['', tx('dev.wholeReef')], ...zvirata.map((k) => [k, tx('species.' + k)])])}${volba(
    'd_co',
    tx('dev.does'),
    DEV_CHOVANI.map((k) => [k, tx('dev.does.' + k)]),
  )}${prepinac('d_kor', tx('dev.coral'), true)}<div class="ra sl"><span>${tx('dev.show')}</span><div class="cipy">${DEV_LADENI.map((k) => `<label class="cip"><input type="checkbox" name="d_lad" value="${k}"><span>${tx('dev.show.' + k)}</span></label>`).join('')}</div></div>
<button type="button" class="tl hl" id="d_scena">${tx('dev.open')}</button></div>
<h3>${tx('dev.film')}</h3><div class="karta">${volba(
    'd_zab',
    tx('dev.shot'),
    LAB_ZABERY.map((n) => [n, n]),
  )}<div class="dv"><button type="button" class="tl" id="d_film">${tx('dev.shotOpen')}</button><button type="button" class="tl" id="d_zaz">${tx('dev.replay')}</button></div></div>
<h3>${tx('dev.measure')}</h3><div class="karta">${prepinac('d_vyk', tx('dev.perf'))}${prepinac('d_rou', tx('dev.pipelines'))}${prepinac('d_gl', tx('dev.webgl'))}</div>
<div class="patka"><button type="button" class="tl zle" id="d_smaz">${tx('dev.wipe')}</button></div>`;
};
// jdi: otevře adresu; stejná kotva by stránku sama neobnovila, proto vždy celé načtení
const devJdi = (kotva_, dotaz = new URLSearchParams(location.search)) => {
  const q = dotaz.toString().replace(/=(?=&|$)/g, '');
  history.pushState(null, '', location.pathname + (q ? '?' + q : '') + '#' + kotva_);
  location.reload();
};
const devMisto = (k) => (WEB ? k : PRESETY[k]);
// co které zvíře v laboratoři umí: loví jen dravci, želva a manta plavou vždycky stejně, muréna z díry jen loví
const devUmi = (kdo) =>
  !kdo || kdo == 'zelva' || kdo == 'manta'
    ? []
    : kdo == 'murena'
      ? ['volno', 'lov']
      : DEV_CHOVANI.filter((k) => k != 'lov' || UTOK[kdo]);
// prázdná voda s jedním zvířetem (na lov dostane kořist), nebo celý útes se stejným semenem a dnem jako teď
const devScena = ({ kdo, co, koral, ladit, den, semeno }) => {
  const q = [];
  if (!kdo) q.push(`semeno=${semeno}`, `dni=${den}`);
  else {
    const umi = devUmi(kdo);
    q.push(
      `lab=${['zelva', 'manta', 'murena'].includes(kdo) ? '' : 'ryba:'}${kdo}${umi.includes(co) && co == 'lov' ? '+ryba:klipka' : ''}`,
    );
    if (kdo == 'murena') q.push('skala=1', 'start=-1,-2,3');
    else {
      if (koral) q.push('koral=vetev@0,0,0+vetev@1.4,0,0');
      q.push('start=-3,0,0', 'cil=3,0,0');
    }
    if (umi.includes(co)) q.push(`stav=${co}`);
    q.push(`semeno=${semeno}`);
  }
  if (ladit.length) q.push('debug=' + ladit.join());
  return q.join('&') + '&panel=1';
};
function devZapoj($, stroj) {
  const Q = new URLSearchParams(location.search),
    radky = () => {
      const s = stroj();
      return [
        [tx('dev.fps'), s.fps ? `${Math.round(s.fps)} · ${s.ms.toFixed(0)} ms` : '…'],
        [tx('dev.renderer'), gl.jadro || 'WebGL2'],
        [tx('dev.canvas'), `${cv.width}×${cv.height}`],
        [tx('dev.window'), `${PL.vw}×${PL.vh} @${+devicePixelRatio.toFixed(2)}`],
        [tx('dev.layout'), `${PL.zar}, ${PL.roz}`],
        [tx('dev.day'), String(DNU)],
      ];
    };
  $('d_kop').onclick = async () => {
    const text = [
      `Útes ${O_APLIKACI.verze}${O_APLIKACI.commit ? ` (${O_APLIKACI.commit})` : ''}, ${PROSTREDI}`,
      location.href,
      ...radky().map(([a, b]) => `${a}: ${b}`),
      navigator.userAgent,
      `${tx('dev.errors')}: ${DEV_CHYBY.length ? '\n  ' + DEV_CHYBY.join('\n  ') : '0'}`,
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
    $('d_kop').textContent = tx(ok ? 'dev.copied' : 'dev.copyFailed');
    setTimeout(() => ($('d_kop').textContent = tx('dev.copy')), 2000);
  };
  for (const b of $('s_lab').querySelectorAll('[data-misto]')) b.onclick = () => devJdi(devMisto(b.dataset.misto));
  const cely = () => {
    const kdo = $('d_kdo').value,
      umi = devUmi(kdo);
    for (const o of $('d_co').options) o.hidden = o.disabled = umi.length > 0 && !umi.includes(o.value);
    if (umi.length && !umi.includes($('d_co').value)) $('d_co').value = umi[0];
    $('d_co').disabled = !umi.length;
    $('d_kor').disabled = !kdo || kdo == 'murena';
  };
  $('d_kdo').onchange = cely;
  cely();
  $('d_scena').onclick = () =>
    devJdi(
      devScena({
        kdo: $('d_kdo').value,
        co: $('d_co').value,
        koral: $('d_kor').checked,
        ladit: [...$('s_lab').querySelectorAll('[name=d_lad]:checked')].map((x) => x.value),
        den: DNU,
        semeno: SEMENO ?? 42,
      }),
    );
  $('d_film').onclick = () => devJdi(`lab=reziser&zaber=${$('d_zab').value}&panel=1`);
  $('d_zaz').onclick = () => devJdi('lab=zaznam&panel=1');
  for (const [i, k] of [
    ['d_vyk', 'vykon'],
    ['d_rou', 'roury'],
    ['d_gl', 'webgl'],
  ]) {
    $(i).checked = Q.has(k);
    $(i).onchange = () => {
      $(i).checked ? Q.set(k, '') : Q.delete(k);
      if (k == 'webgl') sessionStorage.removeItem('utes-webgl'); // po pádu WebGPU by si stránka WebGL2 nechala
      devJdi(location.hash.slice(1), Q);
    };
  }
  // smazání má pojistku: první klepnutí se zeptá, druhé smaže
  let jiste = 0;
  $('d_smaz').onclick = () => {
    if (!jiste) {
      $('d_smaz').textContent = tx('dev.wipeSure');
      jiste = setTimeout(() => {
        jiste = 0;
        $('d_smaz').textContent = tx('dev.wipe');
      }, 4000);
      return;
    }
    for (const k of Object.keys(localStorage)) if (k.startsWith('utes')) localStorage.removeItem(k);
    Storage.prototype.setItem = () => {}; // odcházející stránka by jinak útes ještě jednou uložila
    devJdi(devMisto('hra'));
  };
  return () => {
    const h = radky()
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
      .join('');
    if ($('d_stroj').innerHTML != h) $('d_stroj').innerHTML = h;
  };
}
