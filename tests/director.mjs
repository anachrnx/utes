// Checks the film director (src/director.js) without drawing in Node: node tests/director.mjs
// 1) The script validator (scripts/validate-script.mjs) on correct and wrong scripts.
// 2) 20 independent runs of the pilot scene: the key action always in the shot, the hero never eaten, the cast outside the shot.
// 3) A custom script from plain data, waiting with a limit and a fallback shot, pause / skip / end,
//    setting the player's reef aside and bringing it back unchanged even after closing the page halfway, the camera adapter (#63).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkScript, checkScripts } from '../scripts/validate-script.mjs';
import { launchBeside } from './live-reef.mjs';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data/film-scripts.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};

// ---------- 1. Script validator during the build
{
  let ok = false;
  try {
    ok = checkScripts(SCRIPTS) === true;
  } catch (e) {
    ok = false;
  }
  over('valid scripts in data/film-scripts.json pass', ok, `${SCRIPTS.scripts.length} scripts`);

  const basis = () => clone(SCRIPTS.scripts[0]);
  const errors = [
    ['missing id', (s) => delete s.id],
    ['zero length of a shot', (s) => (s.scenes[0].shots[0].seconds = 0)],
    ['unknown species in the cast', (s) => (s.scenes[0].cast[0].species = 'shark')],
    ['invalid time of day', (s) => (s.scenes[0].period = 25)],
    ['invalid weather', (s) => (s.scenes[0].weather = 'snow')],
    ['invalid camera distance', (s) => (s.scenes[0].shots[0].camera.from.distance = -5)],
    [
      'successful hunt of the hero',
      (s) =>
        s.scenes[0].shots[0].action.push({
          v: 1,
          type: 'hunt',
          predator: 'moray',
          prey: 'hero',
          success: true,
        }),
    ],
    [
      'waiting without a fallback shot',
      (s) => {
        s.scenes[0].shots[0].wait = { what: 'in_shot', role: 'hero', limit: 2 };
      },
    ],
    [
      'waiting without a limit',
      (s) => {
        s.scenes[0].shots[0].wait = {
          what: 'in_shot',
          role: 'hero',
          backup: clone(s.scenes[0].shots[0]),
        };
      },
    ],
    ['grazing without places', (s) => s.scenes[0].shots[0].action.push({ v: 0, type: 'grazing_event', role: 'hero', body: [] })],
    ['a direction that is not a direction', (s) => s.scenes[0].shots[0].action.push({ v: 0, type: 'position', role: 'hero', point: [0, 0, 20], direction: 'right' })],
    ['a position off the globe', (s) => (s.scenes[0].position = [120, 0])],
    [
      'a continuing shot that starts elsewhere',
      (s) => {
        const [a, b] = s.scenes[0].shots;
        b.camera.continues = true;
        b.camera.from = { ...a.camera.to, azimuth: a.camera.to.azimuth + 0.2 };
      },
    ],
    ['the forbidden key place', (s) => (s.scenes[0].shots[0].place = [0, 0, 0])],
    ['unknown musical mood', (s) => (s.scenes[0].shots[0].music = 'techno')],
    [
      'short manta path',
      (s) =>
        s.scenes[0].shots[0].action.push({
          v: 0,
          type: 'host',
          who: 'manta',
          track: [
            [0, 0, 0],
            [1, 1, 1],
          ],
        }),
    ],
  ];
  const failedTests = [];
  for (const [description, breakIt] of errors) {
    const s = basis();
    breakIt(s);
    let threw = false;
    try {
      checkScript(s);
    } catch (e) {
      threw = true;
    }
    if (!threw) failedTests.push(description);
  }
  over(
    'the validator catches errors in a script during the build',
    failedTests.length === 0,
    failedTests.length ? 'passed: ' + failedTests.join(', ') : `${errors.length}/${errors.length} caught`,
  );
}

// A helper run without drawing in Node (the same simulation step as in life.js)
const SHARED = `
  const dt = 1 / 60;
  const sim = (s, fn) => {
    const n = Math.round(s * 60);
    for (let i = 0; i < n; i++) {
      const m = FILM_RUNNING ? filmStep(dt) : 1;
      if (m > 0) {
        const scaledDt = dt * m;
        T += scaledDt;
        TK += scaledDt;
        camera();
        lifeStep(scaledDt);
      }
      if (fn && fn(i) === false) return i / 60;
    }
    return s;
  };
`;
const launch = (code, seed = 1, address = 'state=0&days=60', window = {}) =>
  launchBeside(address, `{${SHARED}${code}}`, { seed, window });

// ---------- 2. 20 runs of the pilot scene + the other tests in parallel
const pilotRuns = Promise.all(
  Array.from({ length: 20 }, (_, i) =>
    launch(
      `
      DIRECTOR.launch('pilot');
      let runs = 0, outsideOk = true;
      sim(70, () => {
        runs++;
        if (!FILM_RUNNING) return false;
      });
      const st = DIRECTOR.state();
      window.OUT_DIR = {
        seed: ${i + 1},
        completed: st.completed,
        running: st.running,
        huntStrikeInShot: st.huntStrikeInShot,
        heroAlive: st.heroAlive,
        heroEscaped: st.heroEscaped,
        backupUsed: st.backupUsed,
        lionfishInShot: !!st.wasInShot.lionfish,
        heroInShot: !!st.wasInShot.hero,
        outside: st.outsideShotAtStart,
        totalT: st.totalT,
      };
    `,
      i + 1,
    ),
  ),
);

const testHeroImmortal = launch(`
  DIRECTOR.launch('pilot');
  const h = DIRECTOR.hero();
  const morays = MORAY;
  const groupers = FISH.find((F) => F.n == 'grouper');
  // A direct attack of the moray and the grouper on the hero with a forced success: true
  if (morays && h) {
    h.p = addScaled(morays.hl, HOLES[morays.i].g, 6);
    h.filmTarget = [...h.p];
    huntStart('moray', { D: morays, K: h, h: h.school, success: true, place: h.p, film: true });
    sim(6);
  }
  if (groupers && h) {
    groupers.p = addScaled(h.p, [-1, 0, 0], 5);
    huntStart('grouper', { D: groupers, K: h, h: h.school, success: true, place: h.p, film: true });
    sim(6);
  }
  const anth = schoolKind('anthias');
  window.OUT_DIR = {
    alive: !!h && !h.eaten && !h.caught,
    inSchool: !!anth && anth.F.includes(h),
    species: h ? h.n : null,
  };
  DIRECTOR.stop();
`);

const testBackupAndData = launch(`
  const custom = {
    id: 'custom-test',
    title: { cs: 'Vlastní scéna', en: 'Custom scene' },
    age: 60,
    scenes: [
      {
        id: 'waitingShot',
        title: { cs: 'Čekání', en: 'Waiting' },
        period: 11,
        weather: 'clearSky',
        moon: 'fullMoon',
        cast: [{ role: 'lionfish', species: 'lionfish', outsideShot: 'left', point: [-20, -10, 20] }],
        shots: [
          {
            id: 'c1',
            seconds: 8,
            camera: {
              from: { target: [-10, -5, 20], azimuth: 0, height: 0, distance: 40 },
              to: { target: [-10, -5, 20], azimuth: 0, height: 0, distance: 40 },
            },
            wait: {
              what: 'close',
              role: 'lionfish',
              point: [500, 500, 500],
              distance: 1,
              limit: 2,
              backup: {
                seconds: 3,
                camera: {
                  from: { target: [-8, -4, 20], azimuth: 0.1, height: 0, distance: 36 },
                  to: { target: [-8, -4, 20], azimuth: 0.1, height: 0, distance: 36 },
                },
                subtitle: { cs: 'Záložní záběr', en: 'Backup shot' },
                music: 'calm',
              },
            },
            subtitle: { cs: 'Čekám', en: 'Waiting' },
          },
        ],
      },
    ],
  };
  DIRECTOR.launch(custom);
  sim(8, () => (FILM_RUNNING ? true : false));
  const st = DIRECTOR.state();
  window.OUT_DIR = {
    completed: st.completed,
    backupUsed: st.backupUsed,
    eventBackup: st.events.find((u) => u.type == 'backup') || null,
    totalT: st.totalT,
  };
`);

const testPauseSkipEnd = launch(`
  const three = {
    id: 'three-scenes',
    title: { cs: 'Tři scény', en: 'Three scenes' },
    scenes: [0, 1, 2].map((i) => ({
      id: 's' + i,
      title: { cs: 'Scéna ' + i, en: 'Scene ' + i },
      period: 10 + i * 4,
      weather: 'clearSky',
      moon: 'fullMoon',
      shots: [
        {
          id: 'z' + i,
          seconds: 10,
          camera: {
            from: { target: [-6, 0, 10], azimuth: 0, height: 0, distance: 50 },
            to: { target: [-6, 0, 10], azimuth: 0, height: 0, distance: 50 },
          },
        },
      ],
    })),
  };
  DIRECTOR.launch(three);
  sim(1);
  const tBeforePause = DIRECTOR.state().shotT;
  const TPause0 = T;
  DIRECTOR.pauseIt();
  const pauseOn = DIRECTOR.state().pause;
  sim(2);
  const tAfterPause = DIRECTOR.state().shotT;
  const TPause1 = T;
  DIRECTOR.resume();
  sim(1);
  const tAfterResume = DIRECTOR.state().shotT;
  DIRECTOR.skipScene();
  const after1 = DIRECTOR.state().sceneIndex;
  DIRECTOR.skipScene();
  const after2 = DIRECTOR.state().sceneIndex;
  DIRECTOR.stop();
  const afterEnd = DIRECTOR.state().running;
  // Skipping from the last scene has to finish the film cleanly
  DIRECTOR.launch(three);
  DIRECTOR.skipScene();
  DIRECTOR.skipScene();
  DIRECTOR.skipScene();
  const afterLastSkip = DIRECTOR.state();
  window.OUT_DIR = {
    pauseOn,
    pauseHeld: Math.abs(tAfterPause - tBeforePause) < 1e-6 && Math.abs(TPause1 - TPause0) < 1e-6,
    resumed: tAfterResume > tAfterPause + 0.8,
    after1,
    after2,
    afterEnd,
    finishedBySkip: !afterLastSkip.running && afterLastSkip.completed,
  };
`);

const testPutAsideReef = launch(
  `
  const storageDir = {
    utes: JSON.stringify({ days: 42, day: '2026-12-20', first: false }),
    'utes-panel': JSON.stringify({ sound: 35, music: 20 }),
  };
  let writes = 0;
  localStorage.getItem = (k) => (k in storageDir ? storageDir[k] : null);
  localStorage.setItem = (k, v) => {
    writes++;
    storageDir[k] = String(v);
  };
  // Set a particular state of the player's reef before the film
  DAYS = 42;
  ST.days = 42;
  ST.first = false;
  ECO.k = 0.61;
  ECO.neglect = 0.14;
  whereTo.x = 0.5;
  whereTo.cx = 0.5;
  whereTo.y = -24;
  whereTo.cy = -24;
  WEATHER = { clouds: 0.42, rain: 0.5, wind: 19, have: true, fixed: true };
  const fishBefore = FISH.length;
  const firstFish = FISH[0];
  const firstPos = [...firstFish.p];
  const schoolsBefore = SCHOOLS.map((h) => h.F.length);
  const shiftBefore = TIME_SHIFT;
  const saveBefore = JSON.stringify(storageDir);

  DIRECTOR.launch('pilot');
  sim(45); // goes past the lionfish and the strike of the moray at night
  // Simulation of closing the page in the middle of the film (pagehide / visibilitychange)
  ecoSave();
  saveState();
  const writesDuring = writes;
  const saveDuring = JSON.stringify(storageDir);

  DIRECTOR.stop();
  window.OUT_DIR = {
    writesDuring,
    savedSame: saveDuring === saveBefore && JSON.stringify(storageDir) === saveBefore,
    daysSame: DAYS === 42 && ST.days === 42,
    ecoSame: Math.abs(ECO.k - 0.61) < 1e-6 && Math.abs(ECO.neglect - 0.14) < 1e-6,
    cameraSame: whereTo.x === 0.5 && whereTo.y === -24,
    weatherSame: WEATHER.clouds === 0.42 && WEATHER.wind === 19,
    shiftSame: TIME_SHIFT === shiftBefore,
    fishSame: FISH.length === fishBefore && FISH[0] === firstFish && dist(FISH[0].p, firstPos) < 1e-6,
    schoolsSame: JSON.stringify(SCHOOLS.map((h) => h.F.length)) === JSON.stringify(schoolsBefore),
  };
`,
  7,
  'panel=1',
);

const testWholeFilmAndCameraAdapter = launch(`
  // Check of the camera adapter #63: first the fallback, then a connected pure function
  const sourceBackup = DIRECTOR.cameraAdapter.source();
  let adapterCalled = 0;
  window.FILM_CAMERA = {
    evaluate(stroke, u, context) {
      adapterCalled++;
      const from = stroke.camera.from, to = stroke.camera.to;
      const t = u * u * (3 - 2 * u);
      const target = from.target.map((v, i) => v + (to.target[i] - v) * t);
      const pose = {
        target,
        azimuth: from.azimuth + (to.azimuth - from.azimuth) * t,
        height: from.height + (to.height - from.height) * t,
        distance: from.distance + (to.distance - from.distance) * t,
      };
      return { pose, eye: [target[0], target[1], target[2] + pose.distance], sharpness: pose.distance, time: stroke.camera.time || 1, curtain: 0, fadeColor: 'black' };
    },
  };
  const sourceConnected = DIRECTOR.cameraAdapter.source();
  DIRECTOR.launch('one-day');
  // Skip to the Visitor scene (manta above the reef) and check the manta in the shot
  while (FILM_RUNNING && DIRECTOR.state().sceneId != 'visitor') DIRECTOR.skipScene();
  sim(16);
  const mantaV = !!DIRECTOR.state().wasInShot.manta;
  const mantaZ = HOST ? HOST.p[2] : null;
  // Skip the other scenes and let the last one arrive in the game
  while (FILM_RUNNING && DIRECTOR.state().sceneId != 'your-reef') DIRECTOR.skipScene();
  sim(28, () => FILM_RUNNING);
  const end = DIRECTOR.state();
  delete window.FILM_CAMERA;
  window.OUT_DIR = {
    sourceBackup,
    sourceConnected,
    adapterCalled,
    mantaV,
    mantaAboveReef: mantaZ !== null && mantaZ > 0,
    completed: end.completed && !end.running,
  };
`);

// A fallback shot on the player's reef may also stand in the pose "game"
const testBackupGame = launch(`
  const from = { target: [-6, 0, 10], azimuth: 0, height: 0, distance: 50 },
    stroke = (id, pose, extra) => ({ id, seconds: 2, camera: { from: pose, to: pose }, ...extra });
  whereTo.x = whereTo.cx = 0.4;
  whereTo.y = whereTo.cy = -24;
  camera();
  const eye = [...EYE];
  DIRECTOR.launch({
    id: 'backup-game',
    title: { cs: 'x', en: 'x' },
    scenes: [
      { id: 'a', title: { cs: 'a', en: 'a' }, period: 12, weather: 'clearSky', moon: 'new', shots: [stroke('a1', from)] },
      {
        id: 'b', title: { cs: 'b', en: 'b' }, period: 'real', weather: 'real', moon: 'real', yourReef: true,
        shots: [stroke('b1', from, { wait: { what: 'in_shot', role: 'turtle', limit: 1, backup: stroke('b1z', 'game') } })],
      },
    ],
  });
  let l = null;
  sim(12, () => {
    if (!FILM_RUNNING) return false;
    if (DIRECTOR.state().backupUsed) l = dist(EYE, eye);
  });
  window.OUT_DIR = { l };
`);

// Start of the film: a move from the air under the surface without stopping, light independent of the player's place, fish where they should be
const testIntro = (place) =>
  launch(`
  if (${JSON.stringify(place)}) PLACE = ${JSON.stringify(place)};
  const placeBefore = JSON.stringify(PLACE);
  const film = structuredClone(FILM_SCRIPTS.scripts.find((s) => s.id == 'one-day'));
  film.scenes = film.scenes.slice(0, 3);
  DIRECTOR.launch(film);
  const sun = {}, dolly = [], outside = {}, backs = [0, 0];
  let farther = 0;
  sim(200, () => {
    if (!FILM_RUNNING) return false;
    const s = DIRECTOR.state(), z = s.shotId;
    if (!sun[z]) sun[z] = [...L.S, L.uExp].map((v) => v.toFixed(3)).join();
    if (s.sceneId == 'above-surface') dolly.push([s.totalT, ...DIRECTOR.poseEye(s.pose)]);
    const who = { z08: 'hero', z11: 'tang', z12: 'butterflyfish', z13: 'hero' }[z];
    if (who && s.shotT > 1.5) {
      const F = DIRECTOR.role(who), m = (outside[z] = outside[z] || [0, 0]);
      m[1]++;
      if (!inImage(F.p, 1)) m[0]++;
      if (z == 'z08') { backs[1]++; if (F.f[0] < 0.5) backs[0]++; }
    }
  });
  if (FILM_RUNNING) DIRECTOR.stopIt();
  window.OUT_DIR = { sun, dolly, outside, backs, placeAfter: JSON.stringify(PLACE) == placeBefore && !FILM_PLACE };
`);

const [intro, introElsewhere, pilots, immortal, backup, controls, putAside, entire, backupGame] = await Promise.all([
  testIntro(null),
  testIntro([-33.9, 151.2]),
  pilotRuns,
  testHeroImmortal,
  testBackupAndData,
  testPauseSkipEnd,
  testPutAsideReef,
  testWholeFilmAndCameraAdapter,
  testBackupGame,
]);

{
  const { dolly, outside, backs } = intro,
    v = dolly.slice(1).map((b, i) => Math.hypot(b[1] - dolly[i][1], b[2] - dolly[i][2], b[3] - dolly[i][3]) / Math.max(1e-3, b[0] - dolly[i][0])),
    center = v.slice(120, -120),
    jump = Math.max(...center.slice(1).map((x, i) => Math.abs(x - center[i])));
  over('the opening move neither stops nor jerks at the joints', Math.min(...center) > 1 && jump < 1, `slowest ${Math.min(...center).toFixed(1)}/s, largest change ${jump.toFixed(2)}`);
  over('the light of the film does not depend on the player\'s place and after the film their place comes back', JSON.stringify(intro.sun) == JSON.stringify(introElsewhere.sun) && intro.placeAfter && introElsewhere.placeAfter, [Object.values(intro.sun)[0], Object.values(introElsewhere.sun)[0]]);
  for (const [i, u] of [intro, introElsewhere].entries())
    over(`followed fish stay in the shot (${i + 1})`, Object.keys(u.outside).length == 4 && Object.values(u.outside).every(([a, b]) => a / b < 0.15), JSON.stringify(u.outside));
  over('the heroine is seen from the side in the close-up', backs[1] > 300 && backs[0] / backs[1] < 0.1, backs);
}

// Evaluation of 20 runs of the pilot scene
const doneCount = pilots.filter((p) => p.completed && !p.running).length;
const strikeOk = pilots.filter((p) => p.huntStrikeInShot).length;
const heroOk = pilots.filter((p) => p.heroAlive && p.heroEscaped).length;
const withoutBackup = pilots.filter((p) => !p.backupUsed).length;
const outsideOk = pilots.filter((p) => p.outside.lionfish === true && p.outside.hero === true && p.outside.victim === true).length;

over('20 runs of the pilot scene finish', doneCount === 20, `${doneCount}/20`);
over('the key action (strike of the moray) is in the shot 20 of 20', strikeOk === 20, `${strikeOk}/20`);
over('the hero in the pilot always escapes and is not eaten', heroOk === 20, `${heroOk}/20`);
over('the cast entering a shot starts outside the shot', outsideOk === 20, `${outsideOk}/20`);
over('the pilot does not need an emergency fallback shot', withoutBackup === 20, `${withoutBackup}/20 without a fallback`);
over(
  'the hero is not eaten even in a direct forced hunt',
  immortal.alive && immortal.inSchool && immortal.species === 'anthiasHero',
  `species=${immortal.species}, alive=${immortal.alive}`,
);
over(
  'a new script from plain data and a fallback shot after the waiting limit',
  backup.completed && backup.backupUsed && !!backup.eventBackup && backup.eventBackup.time >= 1.9,
  `fallback in ${backup.eventBackup ? backup.eventBackup.time.toFixed(2) : '?'} s`,
);
over(
  'pause, resume, skipping a scene and ending work at any time',
  controls.pauseOn &&
    controls.pauseHeld &&
    controls.resumed &&
    controls.after1 === 1 &&
    controls.after2 === 2 &&
    controls.afterEnd === false &&
    controls.finishedBySkip,
  JSON.stringify(controls),
);
over(
  'the film never touches the saved progress, not even when the page is closed halfway',
  putAside.writesDuring === 0 && putAside.savedSame,
  `writes=${putAside.writesDuring}`,
);
over(
  'the player\'s reef comes back unchanged after the film',
  putAside.daysSame &&
    putAside.ecoSame &&
    putAside.cameraSame &&
    putAside.weatherSame &&
    putAside.shiftSame &&
    putAside.fishSame &&
    putAside.schoolsSame,
  JSON.stringify(putAside),
);
over(
  'camera adapter (#63) and the manta above the reef in the whole film',
  entire.sourceBackup === 'film-camera' &&
    entire.sourceConnected === 'film-camera' &&
    entire.adapterCalled > 50 &&
    entire.mantaV &&
    entire.mantaAboveReef &&
    entire.completed,
  `calls=${entire.adapterCalled}, mantaV=${entire.mantaV}, aboveReef=${entire.mantaAboveReef}`,
);

over('a fallback shot on the player\'s reef points where the player left it', backupGame.l !== null && backupGame.l < 0.05, `distance ${backupGame.l}`);

process.exit(errorCount ? 1 : 0);
