// The whole film "One day on the reef" without drawing: node tests/film-full.mjs
// 1) Ten runs on the outer and inner display of the iPhone Duo: it finishes, takes 6–9 minutes, the key moments are in the shot,
//    the saved progress is the same after the film and the last picture of the film is the first picture of the game.
// 2) Leaving in the middle of every scene and skipping the film: the player always returns to their reef, the camera where they left it.
import fs from 'fs';
import { launchBeside } from './live-reef.mjs';
import { chooseCases } from './cases.mjs';

const FILM = JSON.parse(fs.readFileSync(new URL('../data/film-scripts.json', import.meta.url), 'utf8')).scripts.find(
  (s) => s.id == 'one-day',
);
const LENGTH = FILM.scenes.flatMap((s) => s.shots).reduce((a, z) => a + z.seconds, 0);
let errorCount = 0; // --part=2/5, --case=outer and --names see tests/cases.mjs
const over = (kind, ok, what = '') => {
  console.log(
    `${ok ? 'ok   ' : 'ERROR'} ${kind}${what === '' ? '' : ': ' + (typeof what == 'string' ? what : JSON.stringify(what))}`,
  );
  if (!ok) errorCount++;
};
const PLAYER = `
  const dt = 1 / 60;
  const step = () => {
    const m = FILM_RUNNING ? filmStep(dt) : 1;
    if (m > 0) {
      T += dt * m;
      TK += dt * m;
      camera();
      lifeStep(dt * m);
    }
  };
  const storageDir = {
    utes: JSON.stringify({ days: 42, day: '2026-12-20', first: false }),
    'utes-panel': JSON.stringify({ sound: 35, music: 20 }),
  };
  localStorage.getItem = (k) => (k in storageDir ? storageDir[k] : null);
  let writes = 0;
  localStorage.setItem = (k, v) => { writes++; storageDir[k] = String(v); };
  DAYS = ST.days = 42;
  ST.first = false;
  ECO.k = 0.61;
  ECO.neglect = 0.14;
  whereTo.x = whereTo.cx = 0.4;
  whereTo.y = whereTo.cy = -24;
  const saveBefore = JSON.stringify(storageDir), FISH_POSE = FISH[0], fishBefore = FISH.length;
  camera();
  const eyeBefore = [...EYE];
  // what has to be the same after the film however it ended
  const restored = () => {
    camera();
    return {
      progress: DAYS === 42 && ST.days === 42 && Math.abs(ECO.k - 0.61) < 1e-6 && Math.abs(ECO.neglect - 0.14) < 1e-6,
      savedState: writes === 0 && JSON.stringify(storageDir) === saveBefore,
      fishes: FISH.length === fishBefore && FISH[0] === FISH_POSE,
      camera: dist(EYE, eyeBefore) < 1e-6,
      hosts: (!HOST || !HOST.track) && (!CALM || !CALM.film) && (!MORAY || !MORAY.filmHidden),
      onCue: FISH.concat(...SCHOOLS.map((h) => h.F)).filter((F) => F.filmTarget || F.filmGone || F.filmGrazes || F.filmShelter).length,
    };
  };
`;
const good = (v) => v.progress && v.savedState && v.fishes && v.camera && v.hosts && !v.onCue;
const WINDOWS = {
  outer: [[382, 580]],
  inner: [
    [669, 819],
    [951, 537],
  ],
};
const window = ([w, h]) => ({ innerWidth: w, innerHeight: h });

const runs = Object.entries(WINDOWS).flatMap(([kind, o]) =>
  Array.from({ length: +(process.env.RUNS || 10) }, (_, i) => ({
    kind: `${kind}, run ${i + 1}`,
    s: 10,
    run: () =>
      launchBeside(
        'state=0&days=60&panel=1',
        `{${PLAYER}
      DIRECTOR.launch('one-day');
      const visibleNow = {}, title = [];
      let stepCount = 0, eyeEnd = null, cleaner = 1e9, last = '', alive = true;
      while (FILM_RUNNING && stepCount++ < 60 * 600) {
        step();
        const s = DIRECTOR.state();
        if (!FILM_RUNNING) break;
        eyeEnd = [...EYE];
        if (s.sceneId != 'your-reef') alive = alive && s.heroAlive;
        for (const r of Object.keys(s.wasInShot)) (visibleNow[s.sceneId] ??= {})[r] = 1;
        if (s.subtitle && s.subtitle != last) title.push((last = s.subtitle));
        // the cleaner really in the mouth: its head behind the client's snout
        if (s.shotId == 'z16' && CALM && CALM.arrived) {
          const G = CALM.F, C = CLEANER(), d = C.p.map((v, j) => v - G.p[j]);
          cleaner = Math.min(cleaner, dot(d, G.f) - C.len / 2 - snout(G));
        }
      }
      const st = DIRECTOR.state();
      window.OUT_DIR = {
        completed: st.completed, seconds: stepCount / 60, visibleNow, title: title.length, end: title[title.length - 1] || '', cleaner,
        hunt: st.huntStrikeInShot, alive, continues: dist(eyeEnd, eyeBefore), restored: restored(),
        swap: st.events.filter((u) => u.type == 'reef_swapped').length,
        order: st.events.filter((u) => u.type == 'scene').map((u) => u.id),
      };}`,
        { seed: i + 1, window: window(o[i % o.length]) },
      ).then((v) => ({ ...v, kind })),
  })),
);
const departures = [0.2, 0.7].flatMap((cast) =>
  FILM.scenes.map((s) => ({
    kind: `leaving the scene ${s.id} v ${cast * 100} %`,
    s: 1,
    run: () =>
      launchBeside(
        'state=0&days=60&panel=1',
        `{${PLAYER}
      DIRECTOR.launch('one-day');
      while (DIRECTOR.state().sceneId != '${s.id}') DIRECTOR.skipScene();
      for (let i = 0; i < ${Math.round(
        Math.min(
          20,
          s.shots.reduce((a, z) => a + z.seconds, 0),
        ) *
          cast *
          60,
      )} && FILM_RUNNING; i++) step();
      const bezel = FILM_RUNNING;
      DIRECTOR.stop();
      const v = restored();
      for (let i = 0; i < 120; i++) step();
      window.OUT_DIR = { bezel, v };}`,
        { seed: 3 },
      ).then((v) => ({ ...v, where: `${s.id} ${cast}` })),
  })),
);
const day0 = {
  kind: 'a player without a reef',
  s: 1,
  run: () =>
    launchBeside(
      'state=0&days=0&panel=1',
      `{${PLAYER}
  DAYS = ST.days = 0;
  DIRECTOR.launch('one-day');
  while (DIRECTOR.state().sceneId != 'your-reef') DIRECTOR.skipScene();
  let t = '';
  for (let i = 0; i < 60 * 30 && FILM_RUNNING; i++) { step(); t = DIRECTOR.state().subtitle || t; }
  window.OUT_DIR = { t, end: DIRECTOR.state().completed };}`,
      { seed: 1 },
    ),
};

const MINE = new Set(chooseCases([...runs, ...departures, day0])),
  // from the chosen cases; what belongs to another part is not judged here
  release = (P) => Promise.all(P.filter((p) => MINE.has(p)).map((p) => p.run())),
  [V, O, D] = await Promise.all([release(runs), release(departures), release([day0])]);
for (const kind of Object.keys(WINDOWS)) {
  if (!V.some((v) => v.kind == kind)) continue;
  const B = V.filter((v) => v.kind == kind),
    howMany = (f) => B.filter(f).length,
    ofAll = (what, f, detail = () => '') =>
      over(
        `${kind}: ${what}`,
        howMany(f) == B.length,
        `${howMany(f)}/${B.length} ${detail(B.find((b) => !f(b)) || B[0])}`,
      );
  ofAll('the film finishes and goes through all scenes', (v) => v.completed && v.order.length == FILM.scenes.length);
  ofAll(
    'takes 6–9 minutes',
    (v) => v.seconds > 360 && v.seconds < 540,
    (v) => `${(v.seconds / 60).toFixed(2)} min`,
  );
  ofAll(
    'is not delayed by waiting',
    (v) => Math.abs(v.seconds - LENGTH) < 12,
    (v) => `${(v.seconds - LENGTH).toFixed(1)} s extra`,
  );
  ofAll('the heroine survives and the strike of the moray is visible', (v) => v.hunt && v.alive);
  ofAll(
    'the grouper and the manta are in the shot',
    (v) => v.visibleNow['cleaners-station']?.grouper && v.visibleNow.visitor?.manta,
  );
  ofAll(
    "the cleaner swims into the client's mouth",
    (v) => v.cleaner < -0.5,
    (v) => `head ${(-v.cleaner).toFixed(2)} behind the snout`,
  );
  ofAll(
    'the ending talks about the real age of the reef',
    (v) => /42/.test(v.end),
    (v) => v.end.replace(/\n/g, ' '),
  );
  ofAll('the reef is exchanged exactly once', (v) => v.swap == 1);
  ofAll(
    'the last picture of the film is the first picture of the game',
    (v) => v.continues < 0.05,
    (v) => v.continues.toFixed(3),
  );
  ofAll(
    'the saved progress is the same before and after the film',
    (v) => good(v.restored),
    (v) => JSON.stringify(v.restored),
  );
}
if (O.length) {
  const wrong = O.filter((o) => !o.bezel || !good(o.v));
  over(
    `leaving in the middle of any scene returns the player's reef (${O.length} attempts)`,
    !wrong.length,
    wrong.slice(0, 3),
  );
}
for (const d of D)
  over(
    'a player without a reef hears another ending',
    d.end && !/\d/.test(d.t) && d.t.length > 10,
    d.t.replace(/\n/g, ' '),
  );
process.exit(errorCount ? 1 : 0);
