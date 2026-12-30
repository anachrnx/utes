// Measures transitions and camera movement in the pilot film without drawing: node tests/film-transitions.mjs
// It samples the pilot at 60 steps a second and measures speed, acceleration and jerk of the camera around cuts,
// jumps of focus and light, jumps of animals in the shot, smoothness of subtitles and music.
// It also checks 20/20 finished pilot runs with the strike of the moray in the shot and that the film does not touch the saved progress.
import { launchReef, launchBeside } from './live-reef.mjs';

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
        Lt = Math.min(1, Lt + scaledDt / DURATION);
        if (Lt < 1) {
          const k = Lt * Lt * (3 - 2 * Lt);
          for (const q in Ld) if (q != 'kind') L[q] = lerp(Lz[q], Ld[q], k);
          L.S = norm(L.S);
        }
        camera();
        lifeStep(scaledDt);
      }
      if (fn && fn(i) === false) return i / 60;
    }
    return s;
  };
`;

// One detailed pass through the pilot: records the real camera, focus, light, subtitles, music and animals.
const detailCode = `
  const dt = 1 / 60;
  // Listening to subtitles in a mock DOM: the director creates its own #film-tit and controls its opacity.
  const titEl = { textContent: '', style: {}, dataset: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener() {} };
  const qmap = new Map();
  const origCreate = document.createElement;
  document.createElement = function (tag) {
    const el = origCreate(tag);
    if (tag === 'div') {
      el.querySelector = (sel) => {
        if (sel === '#film-title') return titEl;
        if (!qmap.has(sel)) qmap.set(sel, { style: {}, dataset: {}, textContent: '', innerHTML: '', setAttribute() {}, addEventListener() {} });
        return qmap.get(sel);
      };
    }
    return el;
  };
  let writes = 0;
  const origSet = localStorage.setItem;
  localStorage.setItem = function (...a) { writes++; return origSet.apply(this, a); };
  const origRem = localStorage.removeItem;
  localStorage.removeItem = function (...a) { writes++; return origRem.apply(this, a); };

  let lastSharp = null;
  const origEval = DIRECTOR.cameraAdapter.evaluate;
  DIRECTOR.cameraAdapter.evaluate = function (stroke, u, context) {
    const r = origEval.call(this, stroke, u, context);
    if (r) lastSharp = r.sharpness;
    return r;
  };

  const ids = new WeakMap();
  let nextId = 1;
  const idOf = (F) => {
    if (!ids.has(F)) ids.set(F, nextId++);
    return ids.get(F);
  };
  const windowF = (F) => {
    if (!F) return false;
    if (F.eel) return inImage(F.hl, 0.95);
    return !F.outside && seeEachOther(F);
  };
  const pozF = (F) => (F.eel ? F.hl : F.p);

  DIRECTOR.launch('pilot');
  const frames = [];
  const grab = [];
  const fadeNow = () => Number((qmap.get('#film-curtain') || { style: {} }).style.opacity || 0);
  let fadeBefore = 1;
  const animals = [];
  let prevZv = new Map();
  let prevShot = null;
  for (let i = 0; i < 70 * 60 && FILM_RUNNING; i++) {
    const m = filmStep(dt);
    if (m > 0) {
      const scaledDt = dt * m;
      T += scaledDt;
      TK += scaledDt;
      Lt = Math.min(1, Lt + scaledDt / DURATION);
      if (Lt < 1) {
        const k = Lt * Lt * (3 - 2 * Lt);
        for (const q in Ld) if (q != 'kind') L[q] = lerp(Lz[q], Ld[q], k);
        L.S = norm(L.S);
      }
      camera();
      lifeStep(scaledDt);
    }
    if (!FILM_RUNNING) break;
    const st = DIRECTOR.state();
    const p = st.pose;
    const eye = [
      p.target[0] + p.distance * Math.sin(p.azimuth) * Math.cos(p.height),
      p.target[1] + p.distance * Math.sin(p.height),
      p.target[2] + p.distance * Math.cos(p.azimuth) * Math.cos(p.height),
    ];
    const opStr = titEl.style.opacity;
    const titleOpacity = opStr !== undefined && opStr !== '' ? Number(opStr) : titEl.textContent ? 1 : 0;
    const focus = st.focusing !== undefined ? st.focusing : lastSharp;
    // prey in the jaws: position of the centre of the fish in the frame of the moray's head (s = behind the snout, x = to the side, y against the axis of opening)
    if (HUNT && HUNT.D === MORAY && HUNT.K.caught && !HUNT.K.eaten && HUNT.K.grip.t > 0.15 && !HUNT.K.grip.gulp) {
      const h = morayHead(MORAY),
        u = [...MORAY.N.slice(0, 3)],
        r = HUNT.K.p.map((v, i) => v - h.p[i]),
        s = -dot(r, h.f),
        dr = MORAY_JAW[0] - s;
      grab.push({
        s,
        x: Math.abs(dot(r, cross(h.f, u))),
        y: dot(r, u),
        above: MORAY_JAW[1] + dr * Math.tan(0.28 * MORAY.mu),
        under: MORAY_JAW[1] - dr * Math.tan(MORAY.mu),
        direction: -dot(HUNT.K.f, h.f),
      });
    }
    const curtain = fadeNow(),
      dark = curtain > 0.98 && fadeBefore > 0.98;
    fadeBefore = curtain;
    frames.push({
      dark,
      backdrop: layers().length > 0,
      t: st.totalT,
      sc: st.sceneId,
      zb: st.shotId,
      zt: st.shotT,
      eye,
      target: [...p.target],
      d: p.distance,
      focus,
      sharpHighlight: typeof SHARP_RANGE == 'number' ? SHARP_RANGE : null,
      Lexp: L.uExp,
      Lsl: [...L.uSl],
      Lhor: [...L.uHorizon],
      Lsig: [...L.uSig],
      title: titEl.textContent,
      titleOpacity,
      music: FILM_MUSIC && typeof FILM_MUSIC == 'object' ? FILM_MUSIC.power : null,
      picture: st.imageReady,
    });
    // All visible animals: roles, moray, guest and schools.
    const nowState = new Map();
    const add = (F) => {
      if (!F) return;
      const id = idOf(F);
      nowState.set(id, { id, p: [...pozF(F)], insideness: windowF(F), prey: !!(HUNT && HUNT.K === F && (HUNT.phase == 'press' || HUNT.phase == 'swallows')) });
    };
    if (MORAY) add(MORAY);
    if (HOST) add(HOST);
    for (const F of FISH) add(F);
    for (const h of SCHOOLS) for (const F of h.F) add(F);
    if (prevZv.size) {
      for (const [id, b] of nowState) {
        const a = prevZv.get(id);
        if (!a) continue;
        const d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
        if (b.insideness && !b.prey && !dark) {
          animals.push({
            t: st.totalT,
            zb: st.shotId,
            cut: st.shotId !== prevShot,
            same: st.shotId === prevShot,
            d,
            visPrev: a.insideness,
            insideness: b.insideness,
            zt: st.shotT,
          });
        }
      }
    }
    prevZv = nowState;
    prevShot = st.shotId;
  }
  window.OUT_DIR = { frames, animals, grab, writes, completed: DIRECTOR.state().completed };
`;

const detail = await launchReef('state=0&days=60', `{${detailCode}}`, { seed: 1 });

// ---------- computing the metrics from 60 Hz samples
const F = detail.frames;
const cutIdx = [];
for (let i = 1; i < F.length; i++) if (F[i].zb !== F[i - 1].zb) cutIdx.push(i);
const isCut = new Set(cutIdx);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

let maxSpeed = 0,
  maxAccel = 0,
  maxJerk = 0,
  maxNearSpeed = 0,
  maxNearAccel = 0,
  maxNearJerk = 0,
  maxSpeedJumpCut = 0,
  maxZoomJumpCut = 0,
  maxTargetJumpCut = 0,
  maxFocusJump = 0,
  maxFocusSpeed = 0,
  maxFocusSpeedJumpCut = 0,
  maxLexpJump = 0,
  maxLslJump = 0,
  maxLhorJump = 0,
  maxLsigJump = 0,
  maxLightJumpCut = 0,
  maxLexpJumpCut = 0,
  maxTitOpStep = 0,
  hardTitCuts = 0,
  maxMusicStep = 0,
  hardMusicCuts = 0,
  maxCutDistance = 0;

// limits of shots and a flag for being near a cut (first/last 0.6 s of a shot)
const shotBounds = [];
let shotStartT = F[0].t;
for (let i = 1; i < F.length; i++) {
  if (F[i].zb !== F[i - 1].zb) {
    shotBounds.push({ zb: F[i - 1].zb, start: shotStartT, end: F[i - 1].t });
    shotStartT = F[i].t;
  }
}
shotBounds.push({ zb: F[F.length - 1].zb, start: shotStartT, end: F[F.length - 1].t });
const nearCut = new Array(F.length).fill(false);
{
  let k = 0;
  for (let i = 0; i < F.length; i++) {
    while (k + 1 < shotBounds.length && F[i].t > shotBounds[k].end + 1e-9) k++;
    const s = shotBounds[k];
    nearCut[i] = F[i].t - s.start <= 0.6 || s.end - F[i].t <= 0.6;
  }
}

// per-shot velocity/accel state for camera
let prevV = null,
  prevA = null,
  prevFocusV = null,
  prevSame = false,
  lastShotSpeed = 0,
  lastShotZoomV = 0,
  lastShotTargetV = 0,
  lastShotFocusV = 0;

for (let i = 1; i < F.length; i++) {
  const a = F[i - 1],
    b = F[i],
    h = Math.max(1e-6, b.t - a.t);
  const cut = isCut.has(i);
  const distEye = dist3(a.eye, b.eye);
  if (cut) maxCutDistance = Math.max(maxCutDistance, distEye);
  // light, subtitles and music: measured across the edge of a cut
  // (behind a fully closed fade the light may switch at once, it cannot be seen)
  const dLexp = b.dark ? 0 : Math.abs(b.Lexp - a.Lexp);
  const dLsl = b.dark ? 0 : dist3(a.Lsl, b.Lsl);
  const dLhor = b.dark ? 0 : dist3(a.Lhor, b.Lhor);
  const dLsig = b.dark ? 0 : dist3(a.Lsig, b.Lsig);
  maxLexpJump = Math.max(maxLexpJump, dLexp);
  maxLslJump = Math.max(maxLslJump, dLsl);
  maxLhorJump = Math.max(maxLhorJump, dLhor);
  maxLsigJump = Math.max(maxLsigJump, dLsig);
  if (cut) {
    maxLexpJumpCut = Math.max(maxLexpJumpCut, dLexp);
    maxLightJumpCut = Math.max(maxLightJumpCut, dLsl);
  }
  if (a.title !== b.title && a.titleOpacity > 0.05) hardTitCuts++;
  maxTitOpStep = Math.max(maxTitOpStep, Math.abs(b.titleOpacity - a.titleOpacity));
  const ha = a.music === null ? 1 : a.music,
    hb = b.music === null ? 1 : b.music;
  if (Math.abs(hb - ha) > 0.08) hardMusicCuts++;
  maxMusicStep = Math.max(maxMusicStep, Math.abs(hb - ha));

  const focusJump = b.focus != null && a.focus != null ? Math.abs(b.focus - a.focus) : 0;
  maxFocusJump = Math.max(maxFocusJump, focusJump);

  if (cut) {
    prevSame = false;
    prevV = prevA = prevFocusV = null;
    // speed just before a cut (last two frames of the previous shot) against right after it
    const pa = F[i - 2],
      pb = F[i - 1];
    if (pa && pb && pa.zb === pb.zb) {
      const hp = Math.max(1e-6, pb.t - pa.t);
      const vp = [(pb.eye[0] - pa.eye[0]) / hp, (pb.eye[1] - pa.eye[1]) / hp, (pb.eye[2] - pa.eye[2]) / hp];
      lastShotSpeed = Math.hypot(...vp);
      lastShotZoomV = (pb.d - pa.d) / hp;
      lastShotTargetV = Math.hypot((pb.target[0] - pa.target[0]) / hp, (pb.target[1] - pa.target[1]) / hp, (pb.target[2] - pa.target[2]) / hp);
      lastShotFocusV = pb.focus != null && pa.focus != null ? (pb.focus - pa.focus) / hp : 0;
    }
    // speed of the first frame of the new shot (between i and i+1)
    if (i + 1 < F.length && F[i + 1].zb === b.zb) {
      const hq = Math.max(1e-6, F[i + 1].t - b.t);
      const vn = [(F[i + 1].eye[0] - b.eye[0]) / hq, (F[i + 1].eye[1] - b.eye[1]) / hq, (F[i + 1].eye[2] - b.eye[2]) / hq];
      const sn = Math.hypot(...vn);
      maxSpeedJumpCut = Math.max(maxSpeedJumpCut, Math.abs(sn - lastShotSpeed));
      const zn = (F[i + 1].d - b.d) / hq;
      maxZoomJumpCut = Math.max(maxZoomJumpCut, Math.abs(zn - lastShotZoomV));
      const tn = Math.hypot((F[i + 1].target[0] - b.target[0]) / hq, (F[i + 1].target[1] - b.target[1]) / hq, (F[i + 1].target[2] - b.target[2]) / hq);
      maxTargetJumpCut = Math.max(maxTargetJumpCut, Math.abs(tn - lastShotTargetV));
      const fn = F[i + 1].focus != null && b.focus != null ? (F[i + 1].focus - b.focus) / hq : 0;
      maxFocusSpeedJumpCut = Math.max(maxFocusSpeedJumpCut, Math.abs(fn - lastShotFocusV));
    }
    continue;
  }
  if (a.zb !== b.zb) continue;
  const v = [(b.eye[0] - a.eye[0]) / h, (b.eye[1] - a.eye[1]) / h, (b.eye[2] - a.eye[2]) / h];
  const speed = Math.hypot(...v);
  maxSpeed = Math.max(maxSpeed, speed);
  const near = nearCut[i];
  if (near) maxNearSpeed = Math.max(maxNearSpeed, speed);
  const focusV = b.focus != null && a.focus != null ? (b.focus - a.focus) / h : 0;
  maxFocusSpeed = Math.max(maxFocusSpeed, Math.abs(focusV));
  if (prevV && prevSame) {
    const acc = [(v[0] - prevV[0]) / h, (v[1] - prevV[1]) / h, (v[2] - prevV[2]) / h];
    const am = Math.hypot(...acc);
    maxAccel = Math.max(maxAccel, am);
    if (near) maxNearAccel = Math.max(maxNearAccel, am);
    if (prevA) {
      const jrk = [(acc[0] - prevA[0]) / h, (acc[1] - prevA[1]) / h, (acc[2] - prevA[2]) / h];
      const kind = Math.hypot(...jrk);
      maxJerk = Math.max(maxJerk, kind);
      if (near) maxNearJerk = Math.max(maxNearJerk, kind);
    }
    prevA = acc;
  } else prevA = null;
  prevV = v;
  prevFocusV = focusV;
  prevSame = true;
}

// animals: jumps of visible animals
let maxAnimalJump = 0,
  maxAnimalJumpWithin = 0,
  maxAnimalJumpCut = 0,
  animalTeleports = 0,
  animalPops = 0,
  animalTeleportsCut = 0;
for (const z of detail.animals) {
  if (z.d > maxAnimalJump) maxAnimalJump = z.d;
  if (z.same) {
    if (z.d > maxAnimalJumpWithin) maxAnimalJumpWithin = z.d;
    if (z.d > 1.5) {
      animalTeleports++;
      if (!z.visPrev && z.insideness) animalPops++;
    }
  } else if (z.cut) {
    if (z.d > maxAnimalJumpCut) maxAnimalJumpCut = z.d;
    if (z.d > 1.5) animalTeleportsCut++;
  }
}
const metrics = {
  frames: F.length,
  cuts: cutIdx.length,
  maxSpeed,
  maxAccel,
  maxJerk,
  maxNearSpeed,
  maxNearAccel,
  maxNearJerk,
  maxSpeedJumpCut,
  maxZoomJumpCut,
  maxTargetJumpCut,
  maxCutDistance,
  maxFocusJump,
  maxFocusSpeed,
  maxFocusSpeedJumpCut,
  maxLexpJump,
  maxLslJump,
  maxLhorJump,
  maxLsigJump,
  maxLexpJumpCut,
  maxLightJumpCut,
  maxTitOpStep,
  hardTitCuts,
  maxMusicStep,
  hardMusicCuts,
  maxAnimalJump,
  maxAnimalJumpWithin,
  maxAnimalJumpCut,
  animalTeleports,
  animalPops,
  animalTeleportsCut,
  writes: detail.writes,
  completed: detail.completed,
};

// ---------- 20 runs of the pilot with the strike in the shot (same as tests/director.mjs)
const pilotRuns = Promise.all(
  Array.from({ length: 20 }, (_, i) =>
    launchBeside(
      'state=0&days=60',
      `{${SHARED}
      DIRECTOR.launch('pilot');
      sim(70, () => {
        if (!FILM_RUNNING) return false;
      });
      const st = DIRECTOR.state();
      window.OUT_DIR = {
        seed: ${i + 1},
        completed: st.completed && !st.running,
        huntStrikeInShot: st.huntStrikeInShot,
      };
    }`,
      { seed: i + 1 },
    ),
  ),
);
const pilots = await pilotRuns;
const doneCount = pilots.filter((p) => p.completed).length;
const strike = pilots.filter((p) => p.huntStrikeInShot).length;

let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const n = (v, d = 3) => (typeof v === 'number' ? v.toFixed(d) : String(v));

console.log(
  `METRICS pilot 60 Hz (${metrics.frames} frames, ${metrics.cuts} cuts):\n` +
    `  camera: max speed ${n(maxSpeed, 2)} u/s, acceleration ${n(maxAccel, 2)} u/s², jerk ${n(maxJerk, 1)} u/s³\n` +
    `          at cuts (±0.6 s): jump of speed ${n(maxSpeedJumpCut, 2)} u/s (zoom ${n(maxZoomJumpCut, 2)}, target ${n(maxTargetJumpCut, 2)}), max speed ${n(maxNearSpeed, 2)}, acceleration ${n(maxNearAccel, 2)}, jerk ${n(maxNearJerk, 1)}\n` +
    `          jump of position at a cut ${n(maxCutDistance, 2)} u (a cut changes the view)\n` +
    `  focus: max jump ${n(maxFocusJump, 3)} u/frame, max speed ${n(maxFocusSpeed, 2)} u/s, jump of speed at a cut ${n(maxFocusSpeedJumpCut, 2)} u/s\n` +
    `  light: max jump of exposure ${n(maxLexpJump, 4)}, of light ${n(maxLslJump, 3)}, of the horizon ${n(maxLhorJump, 3)}, of signal ${n(maxLsigJump, 3)}; at a cut exp ${n(maxLexpJumpCut, 4)}, light ${n(maxLightJumpCut, 3)}\n` +
    `  subtitles: hard cuts ${hardTitCuts}, max step of opacity ${n(maxTitOpStep, 3)}\n` +
    `  music: hard jumps ${hardMusicCuts}, max step of volume ${n(maxMusicStep, 3)}\n` +
    `  animals in the shot: max jump ${n(maxAnimalJump, 2)} u (inside a shot ${n(maxAnimalJumpWithin, 2)}, across a cut ${n(maxAnimalJumpCut, 2)}), teleports inside ${animalTeleports}, pop-ups ${animalPops}, across a cut ${animalTeleportsCut}\n` +
    `  saved progress: writes ${metrics.writes}, finished ${metrics.completed}`,
);

over('the pilot finishes', metrics.completed === true);
over('20 runs of the pilot finish', doneCount === 20, `${doneCount}/20`);
over('the strike of the moray is in the shot 20 of 20', strike === 20, `${strike}/20`);
over('the film does not touch the saved progress', metrics.writes === 0, `writes=${metrics.writes}`);
over(
  'the camera has a soft start and end (no jump of speed at a cut)',
  maxSpeedJumpCut < 0.5 && maxZoomJumpCut < 0.5 && maxTargetJumpCut < 0.5 && maxNearSpeed < 4 && maxNearAccel < 12 && maxNearJerk < 120,
  `jump=${n(maxSpeedJumpCut, 2)}, zoom=${n(maxZoomJumpCut, 2)}, target=${n(maxTargetJumpCut, 2)}, at a cut=${n(maxNearSpeed, 2)}, acceleration=${n(maxNearAccel, 2)}, jerk=${n(maxNearJerk, 1)}`,
);
over(
  'the camera movement has no jerks (acceleration and jerk within reasonable limits)',
  maxAccel < 12 && maxJerk < 100,
  `max acceleration ${n(maxAccel, 2)}, max jerk ${n(maxJerk, 1)}`,
);
over(
  'focus is smooth across a cut too',
  maxFocusJump < 1.0 && maxFocusSpeedJumpCut < 8,
  `jump=${n(maxFocusJump, 3)}, jump of speed=${n(maxFocusSpeedJumpCut, 2)}`,
);
over(
  'light and exposure go on smoothly across a cut',
  maxLexpJump < 0.03 && maxLslJump < 0.5 && maxLhorJump < 0.3 && maxLsigJump < 0.3,
  `exp=${n(maxLexpJump, 4)}, light=${n(maxLslJump, 3)}, horizon=${n(maxLhorJump, 3)}, signal=${n(maxLsigJump, 3)}`,
);
over(
  'subtitles cross-fade, they do not cut hard',
  hardTitCuts === 0 && maxTitOpStep < 0.08,
  `hard=${hardTitCuts}, step=${n(maxTitOpStep, 3)}`,
);
over(
  'music cross-fades, it does not cut hard',
  hardMusicCuts === 0 && maxMusicStep < 0.08,
  `hard=${hardMusicCuts}, step=${n(maxMusicStep, 3)}`,
);
over(
  'no teleporting or popping up of animals in the shot',
  animalTeleports === 0 && animalPops === 0 && maxAnimalJumpWithin < 1.5 && maxAnimalJumpCut < 1.5,
  `inside=${animalTeleports}, pop-ups=${animalPops}, max inside ${n(maxAnimalJumpWithin, 2)}, across a cut ${n(maxAnimalJumpCut, 2)}`,
);
const cutFrames = F.filter((f, i) => i === 0 || isCut.has(i));
over(
  'no unfinished picture stays after a cut',
  cutFrames.every((f) => f.picture === true),
  `ready at a cut ${cutFrames.filter((f) => f.picture === true).length}/${cutFrames.length}`,
);
const withoutBackground = F.filter((f) => !f.backdrop);
over(
  'the background of the reef is finished in every frame even when the camera moves',
  withoutBackground.length === 0,
  withoutBackground.length ? `${withoutBackground.length} frames without a background, first ${withoutBackground[0].zb}+${n(withoutBackground[0].zt, 2)}` : '',
);
const U = detail.grab,
  awayFromMouth = U.filter((u) => u.s < 0.8 || u.s > 5 || u.x > 0.4 || u.y > u.above || u.y < u.under || u.direction < 0.6);
over(
  'the moray holds the prey between its jaws, head into the throat',
  U.length > 20 && awayFromMouth.length === 0,
  `${U.length - awayFromMouth.length}/${U.length} frames`,
);

process.exit(errorCount ? 1 : 0);
