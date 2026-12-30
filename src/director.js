// ---------- film director: plays a script written as plain data with the live animals of the reef
// Visible texts are kept together in one object for a future move to src/texts.js (#68).
const FILM_TEXTS = {
  cs: {
    controls: 'Ovládání filmu',
    pauseLabel: 'Pozastavit',
    resumeLabel: 'Pokračovat',
    skipLabel: 'Další scéna',
    exitLabel: 'Ukončit film',
    muteLabel: 'Vypnout zvuk',
    unmute: 'Zapnout zvuk',
    pause: 'Pozastaveno',
    scene: 'Scéna',
    day: (n) => (n == 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní'),
  },
  en: {
    controls: 'Film controls',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    skipLabel: 'Next scene',
    exitLabel: 'Exit film',
    muteLabel: 'Turn off sound',
    unmute: 'Turn on sound',
    pause: 'Paused',
    scene: 'Scene',
    day: (n) => (n == 1 ? 'day' : 'days'),
  },
};

// Shared flags visible to hooks in the other files (they change nothing when the film is off).
var FILM_RUNNING = false,
  FILM_BRIGHTNESS = 1,
  FILM_PLACE = null,
  FILM_MUSIC = null;

const DIRECTOR = (() => {
  // The language is driven by the global LANG from src/texts.js ('cs' or 'en')
  const language = () => (typeof LANG == 'string' && FILM_TEXTS[LANG] ? LANG : 'cs');
  const txt = (k) => (FILM_TEXTS[language()] || FILM_TEXTS.cs)[k];
  const translateText = (t) => (typeof t == 'string' ? t : t ? (t[language()] ?? t.cs ?? '') : '');

  // ---- musical moods for src/music.js (through FILM_MUSIC)
  const MOODS = {
    silence: { power: 0, m: null },
    calm: { power: 0.7, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.35 } },
    morning: { power: 0.85, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 164.81, d: 1.15 } },
    day: { power: 1.0, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.08 } },
    playful: { power: 0.95, m: { s: [0, 2, 4, 7, 9, 11, 12], p: [0, 4, 5, 1], z: 164.81, d: 0.95 } },
    waltz: { power: 0.85, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 5, 1, 4], z: 146.83, d: 1.02 } },
    awe: { power: 1.0, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 3, 4, 0], z: 130.81, d: 1.6 } },
    dusk: { power: 0.85, m: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 5, 3, 4], z: 130.81, d: 1.38 } },
    tension: { power: 0.85, m: { s: [0, 1, 3, 5, 7, 8, 10], p: [0, 5, 0, 4], z: 116.54, d: 1.0 } },
    tension_pulse: { power: 0.8, m: { s: [0, 2, 3, 5, 7, 8, 10], p: [0, 0, 5, 4], z: 110.0, d: 1.0 } },
    tension_ostinato: { power: 0.92, m: { s: [0, 1, 3, 5, 6, 8, 10], p: [0, 1, 0, 4], z: 116.54, d: 0.78 } },
    peak: { power: 1.15, m: { s: [0, 1, 3, 6, 7, 8, 11], p: [0, 4, 5, 0], z: 123.47, d: 0.62 } },
    night: { power: 0.65, m: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 3, 6, 0], z: 130.81, d: 1.65 } },
    hero: { power: 0.75, m: { s: [0, 2, 4, 7, 9, 11, 12], p: [0, 5, 3, 0], z: 146.83, d: 1.45 } },
    dawn: { power: 0.9, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 3, 4, 0], z: 146.83, d: 1.2 } },
    return: { power: 0.95, m: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.18 } },
  };

  // ---- pure functions of the fallback camera + a single adapter to the camera from #63 (src/film-camera.js)
  const SOFTENING = {
    linear: (t) => t,
    smooth: (t) => t * t * (3 - 2 * t),
    easeInHead: (t) => t * t,
    easeOutTail: (t) => 1 - (1 - t) * (1 - t),
  };

  function poseEyeOf(p, target) {
    const ca = Math.sin(p.azimuth),
      sa = Math.cos(p.azimuth),
      ce = Math.cos(p.height),
      se = Math.sin(p.height);
    return [target[0] + p.distance * ca * ce, target[1] + p.distance * se, target[2] + p.distance * sa * ce];
  }

  // Fallback pure function that evaluates a shot until src/film-camera.js (#63) is connected
  function backupCameraEvaluate(shot, u, context) {
    const k = shot.camera || {},
      from = k.from || { target: [-5.5, 3, 0], azimuth: 0, height: 0.03, distance: 79 },
      to = k.to || from,
      t = clampTo(0, 1, u),
      f = SOFTENING[k.easing || 'smooth'] || SOFTENING.smooth,
      q = context.reducedMotion ? 0.5 : f(t);
    const target = [
      from.target[0] + (to.target[0] - from.target[0]) * q,
      from.target[1] + (to.target[1] - from.target[1]) * q,
      from.target[2] + (to.target[2] - from.target[2]) * q,
    ];
    if (context.subject && !context.reducedMotion) {
      for (let i = 0; i < 3; i++) target[i] += clampTo(-8, 8, (context.subject[i] - target[i]) * 0.35);
    }
    let azimuth = from.azimuth + (to.azimuth - from.azimuth) * q,
      heightOf = from.height + (to.height - from.height) * q;
    const distance = from.distance * Math.pow(to.distance / from.distance, q);
    const shake = !context.reducedMotion && k.shakiness ? k.shakiness : 0;
    if (shake > 0) {
      const c = context.shotTime || 0;
      azimuth += Math.sin(c * 11.3) * 0.008 * shake;
      heightOf += Math.cos(c * 8.7 + 1.2) * 0.006 * shake;
    }
    const pose = { target, azimuth, height: heightOf, distance },
      eye = poseEyeOf(pose, target),
      sharpness = context.focusOn ? dist(eye, context.focusOn) : distance;
    let curtain = 0,
      fadeColor = 'black';
    const transition = k.transition || 'cut';
    if (transition == 'crossfade' || transition == 'black' || transition == 'white' || context.reducedMotion) {
      const tr = context.reducedMotion ? 0.35 : 0.6;
      const shotTimeZ = context.shotTime || 0,
        segmentLength = shot.seconds || 1;
      if (!context.first && shotTimeZ < tr && transition != 'cut') curtain = Math.max(curtain, 1 - shotTimeZ / tr);
      if (transition == 'white' && segmentLength - shotTimeZ < 1.6) {
        curtain = Math.max(curtain, 1 - (segmentLength - shotTimeZ) / 1.6);
        fadeColor = 'white';
      }
    }
    return {
      pose,
      eye,
      sharpness,
      time: k.time || 1,
      curtain: clampTo(0, 1, curtain),
      fadeColor,
    };
  }

  // The only adapter to the camera from #63 (src/film-camera.js).
  // Prepares the input for filmShot, maps the result back and uses the fallback camera when the result is not a number.
  const filmCameraBuf = typeof filmNewOutput == 'function' ? filmNewOutput() : null;
  const filmCameraInput = {
    from: null,
    to: null,
    duration: 10,
    curve: 'smoother',
    size: undefined,
    transition: null,
    shakiness: null,
    focusing: undefined,
    speedOfTime: undefined,
  };
  const filmCameraTransition = { type: 'crossfade' };
  const filmCameraShake = { power: 0, frequencyHz: 4.5 };
  const filmCameraSubject = { pos: null, radius: 2 };
  const filmCameraContext = { aspect: 16 / 9, reducedMotion: false, clearance: null, subject: null, backdrop: null };
  const filmCameraResult = {
    pose: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 79 },
    eye: [0, 0, 0],
    sharpness: 79,
    time: 1,
    curtain: 0,
    fadeColor: 'black',
  };
  const filmCameraCurves = {
    smooth: 'smooth',
    smoother: 'smoother',
    linear: 'linear',
    easeOutTail: 'easeOutTail',
    easeInHead: 'runUp',
  };

  function filmCameraEvaluate(shot, u, context) {
    if (typeof filmShot != 'function' || !filmCameraBuf) return null;
    const k = shot.camera || {},
      seconds = shot.seconds || 1,
      tAb = Math.max(0, Math.min(1, u)) * seconds,
      time = context.shotTime !== undefined ? context.shotTime : tAb;
    const v = filmCameraInput,
      aboveSurface = !!(k.aboveSurface || (!k.from && !k.to));
    v.from = aboveSurface ? null : k.from || null;
    v.to = aboveSurface ? null : k.to || k.from || null;
    v.duration = seconds;
    v.curve = filmCameraCurves[k.easing] || k.easing || 'smoother';
    v.size = k.size;
    if (typeof k.transition == 'string') {
      filmCameraTransition.type = k.transition;
      v.transition = filmCameraTransition;
    } else v.transition = k.transition || null;
    if (typeof k.shakiness == 'number') {
      filmCameraShake.power = k.shakiness;
      v.shakiness = filmCameraShake;
    } else v.shakiness = k.shakiness || null;
    if (context.focusOn && !context.subject) {
      filmCameraContext.backdrop = context.focusOn;
      v.focusing = 'backdrop';
    } else {
      filmCameraContext.backdrop = null;
      v.focusing = k.focusOn ? (context.subject ? 'subject' : undefined) : undefined;
    }
    v.speedOfTime = k.time !== undefined ? k.time : undefined;

    const ctx = filmCameraContext;
    ctx.aspect = context.aspect > 0 ? context.aspect : 16 / 9;
    ctx.reducedMotion = !!context.reducedMotion;
    ctx.clearance = typeof clearance == 'function' ? clearance : null;
    if (Array.isArray(context.subject)) {
      filmCameraSubject.pos = context.subject;
      ctx.subject = filmCameraSubject;
    } else ctx.subject = null;

    const o = filmShot(v, time, ctx, filmCameraBuf);
    if (o.outOfWater) {
      const q = o.u,
        from = k.from || k.to,
        until = k.to || k.from,
        r = filmCameraResult,
        p = r.pose;
      let cx, cy, cz, az, vy, d;
      if (from && until) {
        cx = from.target[0] + (until.target[0] - from.target[0]) * q;
        cy = from.target[1] + (until.target[1] - from.target[1]) * q;
        cz = from.target[2] + (until.target[2] - from.target[2]) * q;
        az = from.azimuth + (until.azimuth - from.azimuth) * q;
        vy = from.height + (until.height - from.height) * q;
        d = from.distance * Math.pow(Math.max(1e-3, until.distance) / Math.max(1e-3, from.distance), q);
      } else {
        cx = -5.5 + 1 * q;
        cy = 73.5 - 1 * q;
        cz = -18 * q;
        az = 0.02 * q;
        vy = 0.082 - 0.002 * q;
        d = 79 + q;
      }
      p.target[0] = cx;
      p.target[1] = cy;
      p.target[2] = cz;
      p.azimuth = az;
      p.height = vy;
      p.distance = d;
      const ce = Math.cos(vy),
        se = Math.sin(vy);
      r.eye[0] = cx + d * Math.sin(az) * ce;
      r.eye[1] = cy + d * se;
      r.eye[2] = cz + d * Math.cos(az) * ce;
      if (
        !Number.isFinite(r.eye[0]) ||
        !Number.isFinite(r.eye[1]) ||
        !Number.isFinite(r.eye[2]) ||
        !Number.isFinite(o.speedOfTime) ||
        !Number.isFinite(o.crossfade)
      )
        return null;
      r.sharpness = o.focusing;
      r.time = o.speedOfTime;
      r.curtain = Math.max(0, Math.min(1, 1 - o.crossfade));
      r.fadeColor = o.fadeThroughColor && o.fadeThroughColor[0] > 0.5 ? 'white' : 'black';
      return r;
    }
    const numbers = [
      o.eye[0],
      o.eye[1],
      o.eye[2],
      o.target[0],
      o.target[1],
      o.target[2],
      o.azimuth,
      o.height,
      o.distance,
      o.focusing,
      o.speedOfTime,
      o.crossfade,
    ];
    for (let i = 0; i < numbers.length; i++) if (!Number.isFinite(numbers[i])) return null;

    const r = filmCameraResult,
      p = r.pose;
    p.target[0] = o.target[0];
    p.target[1] = o.target[1];
    p.target[2] = o.target[2];
    p.azimuth = o.azimuth;
    p.height = o.height;
    p.distance = o.distance;
    r.eye[0] = o.eye[0];
    r.eye[1] = o.eye[1];
    r.eye[2] = o.eye[2];
    r.sharpness = o.focusing;
    r.time = o.speedOfTime;
    r.curtain = Math.max(0, Math.min(1, 1 - o.crossfade));
    r.fadeColor = o.fadeThroughColor && o.fadeThroughColor[0] > 0.5 ? 'white' : 'black';
    return r;
  }

  // Continuous move: a shot with camera.continues goes on from the end of the previous one without stopping. The speed at the joint
  // is shared by both shots, at the start and end of the whole move it is zero.
  const poseParts = (p) => [...p.target, p.azimuth, p.height, Math.log(p.distance)];
  const continues = (z) => !!(z && z.camera && z.camera.continues);
  function dollyPose(shots, i, u) {
    const z = shots[i],
      A = poseParts(z.camera.from),
      B = poseParts(z.camera.to),
      joinTo = (a, b) => {
        const P = poseParts(a.camera.from),
          K = poseParts(a.camera.to),
          Q = poseParts(b.camera.to);
        // harmonic mean: the camera never overshoots the joint and turns in it when reversing
        return P.map((v, j) => {
          const x = (K[j] - v) / a.seconds,
            y = (Q[j] - K[j]) / b.seconds;
          return x * y > 0 ? (2 * x * y) / (x + y) : 0;
        });
      },
      va = continues(z) ? joinTo(shots[i - 1], z) : null,
      vb = continues(shots[i + 1]) ? joinTo(z, shots[i + 1]) : null,
      t = clampTo(0, 1, u),
      t2 = t * t,
      t3 = t2 * t,
      q = A.map(
        (a, j) =>
          (2 * t3 - 3 * t2 + 1) * a +
          (t3 - 2 * t2 + t) * z.seconds * (va ? va[j] : 0) +
          (3 * t2 - 2 * t3) * B[j] +
          (t3 - t2) * z.seconds * (vb ? vb[j] : 0),
      );
    return { target: [q[0], q[1], q[2]], azimuth: q[3], height: q[4], distance: Math.exp(q[5]) };
  }
  // A shot that is part of a move gives the camera a finished pose for this moment
  function shotInDolly(u) {
    const sc = script.scenes[sceneI],
      z = shotActive;
    if (z !== shotOriginal || isCalm() || !(continues(z) || continues(sc.shots[shotI + 1]))) return z;
    const pose = dollyPose(sc.shots, shotI, u);
    return { ...z, camera: { ...z.camera, from: pose, to: pose } };
  }

  const cameraAdapter = {
    source() {
      if (typeof filmCameraPose == 'function') return 'film-camera';
      if (window.FILM_CAMERA && typeof window.FILM_CAMERA.evaluate == 'function') return 'film-camera';
      if (typeof filmShot == 'function') return 'film-camera';
      return 'backup';
    },
    evaluate(shot, u, context) {
      if (typeof filmCameraPose == 'function') return filmCameraPose(shot, u, context);
      if (window.FILM_CAMERA && typeof window.FILM_CAMERA.evaluate == 'function')
        return window.FILM_CAMERA.evaluate(shot, u, context);
      const result = filmCameraEvaluate(shot, u, context);
      return result || backupCameraEvaluate(shot, u, context);
    },
  };

  // ---- hero: a smaller female anthias with a white dot at the tail (only in the film)
  function prepareHeroSpecies() {
    if (DR.anthiasHero) return;
    const basePass = ANT(false);
    // Adds a clear white dot at the base of the tail (x ~ 842, y ~ 433 in template points)
    basePass.sizeF = 0.36;
    basePass.color = basePass.color + `\nc=mix(c,vec3(.96,.97,.99),smoothstep(20.,10.,length(p-vec2(842.,433.)))*.95);`;
    DR.anthiasHero = basePass;
    if (typeof TEMPER == 'object') TEMPER.anthiasHero = TEMPER.anthias;
  }
  prepareHeroSpecies(); // right away, so that its skin is compiled on WebGPU during loading like those of the other species

  // ---- setting aside and bringing back the player's reef (never touches localStorage)
  let isPutAside = null,
    swapped = false; // the film already plays on the player's reef (the ending), so the player's life goes on and does not go back in time

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function putAsideReef() {
    if (isPutAside) return;
    isPutAside = {
      ST: clone(ST),
      DAYS,
      ECO: clone(ECO),
      ECO_VIEW: {
        ...ECO_VIEW,
        r: new Float32Array(ECO_VIEW.r),
        k: ECO_VIEW.k,
        sp: new Float32Array(ECO_VIEW.sp),
        n: ECO_VIEW.n,
        hl: ECO_VIEW.hl,
        oc: [...ECO_VIEW.oc],
        sn: [...ECO_VIEW.sn],
        st: [...ECO_VIEW.st],
        scar: ECO_VIEW.scar.map((q) => [...q]),
      },
      ecoSpeed,
      TIME_SHIFT,
      WEATHER: { ...WEATHER },
      STORM,
      GLOW,
      SPAWNING,
      L: { ...L, S: [...L.S] },
      Lz: { ...Lz, S: [...Lz.S] },
      Ld: { ...Ld, S: [...Ld.S] },
      Lt,
      DURATION,
      cloudFrom,
      INTRO,
      SHOWCASE,
      CALLER,
      TOUCH,
      at: { x: whereTo.x, y: whereTo.y, cx: whereTo.cx, cy: whereTo.cy, vx: whereTo.vx || 0, vy: whereTo.vy || 0 },
      settleRefs: [...settleRefs],
      FISH: FISH.slice(),
      SCHOOLS: SCHOOLS.slice(),
      MORAY,
      HUNT,
      huntT,
      huntWanted,
      CALM,
      calmT,
      CHASE,
      chaseT,
      ACTION,
      actionT,
      coverT,
      FOOD_GRAINS: FOOD_GRAINS.slice(),
      CRUMBS: CRUMBS.slice(),
      HOST,
      hostWhen,
      hostWho,
      hostRecord,
      TROUBLE,
      LURE,
      coralLength: CORALS.length,
      SCARS: SCARS.map((q) => [...q]),
      SETTINGS: { ...SETTINGS },
      T,
      TK,
      sR,
      worldT,
      needT,
    };
  }

  // what gets saved: after the film it has to equal the state before it to the last digit
  function restoreProgress(s) {
    for (const k in ST) delete ST[k];
    Object.assign(ST, clone(s.ST));
    DAYS = s.DAYS;
    ECO = clone(s.ECO);
    ECO_VIEW = {
      ...s.ECO_VIEW,
      r: new Float32Array(s.ECO_VIEW.r),
      k: s.ECO_VIEW.k,
      sp: new Float32Array(s.ECO_VIEW.sp),
      n: s.ECO_VIEW.n,
      hl: s.ECO_VIEW.hl,
      oc: [...s.ECO_VIEW.oc],
      sn: [...s.ECO_VIEW.sn],
      st: [...s.ECO_VIEW.st],
      scar: s.ECO_VIEW.scar.map((q) => [...q]),
    };
    ecoSpeed = s.ecoSpeed;
  }

  function restoreReefState(s) {
    restoreProgress(s);
    TIME_SHIFT = s.TIME_SHIFT;
    WEATHER = { ...s.WEATHER };
    STORM = s.STORM;
    GLOW = s.GLOW;
    SPAWNING = s.SPAWNING;
    L = { ...s.L, S: [...s.L.S] };
    Lz = { ...s.Lz, S: [...s.Lz.S] };
    Ld = { ...s.Ld, S: [...s.Ld.S] };
    Lt = s.Lt;
    DURATION = s.DURATION;
    cloudFrom = s.cloudFrom;
    INTRO = s.INTRO;
    SHOWCASE = s.SHOWCASE;
    CALLER = s.CALLER;
    TOUCH = s.TOUCH;
    while (CORALS.length > s.coralLength) CORALS.pop();
    CORAL_LOSS = ECO.loss;
    growth();
    COLLISION_FIELD = GET_COLLISION_FIELD();
    FISH.length = 0;
    FISH.push(...s.FISH);
    SCHOOLS.length = 0;
    SCHOOLS.push(...s.SCHOOLS);
    MORAY = s.MORAY;
    HUNT = s.HUNT;
    huntT = s.huntT;
    huntWanted = s.huntWanted;
    CALM = s.CALM;
    calmT = s.calmT;
    CHASE = s.CHASE;
    chaseT = s.chaseT;
    ACTION = s.ACTION;
    actionT = s.actionT;
    coverT = s.coverT;
    FOOD_GRAINS.length = 0;
    FOOD_GRAINS.push(...s.FOOD_GRAINS);
    CRUMBS.length = 0;
    CRUMBS.push(...s.CRUMBS);
    HOST = s.HOST;
    hostWhen = s.hostWhen;
    hostWho = s.hostWho;
    hostRecord = s.hostRecord;
    TROUBLE = s.TROUBLE;
    LURE = s.LURE;
    SCARS = s.SCARS.map((q) => [...q]);
    Object.assign(SETTINGS, s.SETTINGS);
    worldT = s.worldT;
    needT = s.needT;
    restoreCamera(s);
    T = s.T;
    TK = s.TK;
    sR = s.sR;
  }

  function restoreCamera(s) {
    Object.assign(whereTo, s.at);
    settleRefs = [...s.settleRefs];
  }

  // The ending of the film takes place on the player's reef. It is swapped at a cut hidden by the glitter of the surface.
  function swapReef() {
    if (swapped || !isPutAside) return;
    swapped = true;
    role.clear();
    hero = null;
    restoreReefState(isPutAside);
    events.push({ type: 'reef_swapped', time: totalT });
  }

  // The pose in which the game shows the reef where the player left it before the film: the last shot arrives in it and the game carries on
  function gamePose() {
    const o = [EYE, VP, IVP, TGX, TGY],
      k = isPutAside ? isPutAside.at : whereTo;
    camera(k.x, k.y);
    const eye = EYE,
      target = [-5.5 + k.x * 2.5, eye[1] - 2.5, 0],
      d = dist(eye, target);
    [EYE, VP, IVP, TGX, TGY] = o;
    return {
      target,
      azimuth: Math.atan2(eye[0] - target[0], eye[2] - target[2]),
      height: Math.asin(2.5 / d),
      distance: d,
    };
  }

  function returnReef() {
    if (!isPutAside) return;
    const s = isPutAside;
    isPutAside = null;
    const onlyCamera = swapped;
    swapped = false;
    FILM_BRIGHTNESS = 1;
    FILM_PLACE = null;
    FILM_MUSIC = null;
    activePose = null;
    hasFocus = false;
    titleActive = titleTarget = '';
    titleOpacity = 0;
    titlePhase = 'holds';
    musicActive = musicGoal = null;
    musicVolume = musicBase = 1;
    musicPhase = 'holds';
    if (onlyCamera) {
      restoreProgress(s);
      restoreCamera(s);
    } else restoreReefState(s);
    if (typeof sinceStart == 'function') sinceStart();
    camera();
    // the player's reef has to be complete at first sight
    const v0 = gl.omitted || 0;
    for (let i = 0; i < 512 && preparing(); i++) if ((gl.omitted || 0) != v0) break;
    if (typeof aboveCut == 'function') aboveCut();
  }

  // ---- preparing the film reef and the cast
  let script = null,
    sceneI = -1,
    shotI = -1,
    shotActive = null,
    shotOriginal = null,
    shotT = 0,
    totalT = 0,
    pause = false,
    completed = false,
    activePose = null,
    activeEye = null,
    activeFocus = 77,
    focusTarget = 77, // without damping: the picture of the reef is in focus right from the cut
    focusV = 0,
    hasFocus = false,
    imageReady = true,
    titleActive = '',
    titleTarget = '',
    titleOpacity = 0,
    titlePhase = 'holds',
    musicActive = null,
    musicGoal = null,
    musicVolume = 1,
    musicBase = 1,
    musicPhase = 'holds',
    activeFade = 0,
    activeFadeColor = 'black',
    actionsDone = null,
    waiting = null,
    role = new Map(),
    hero = null,
    events = [],
    wasInShot = {},
    outsideShotAtStart = {},
    huntStrikeInShot = false,
    heroEscaped = false,
    backupUsed = false,
    reducedMotionQuery = null,
    ui = null;

  const isCalm = () => !!(reducedMotionQuery && reducedMotionQuery.matches);

  function createFilmReef(s) {
    DAYS = s.age ?? 60;
    ECO = ECO0();
    ECO_VIEW = ecoSnapshot();
    ecoSpeed = 1;
    STORM = 0;
    INTRO = false;
    SHOWCASE = null;
    CALLER = null;
    TOUCH = null;
    HUNT = null;
    huntWanted = null;
    huntT = 999;
    CALM = null;
    calmT = 999;
    CHASE = null;
    chaseT = 999;
    ACTION = null;
    actionT = 999;
    coverT = 999;
    HOST = null;
    hostWhen = 1e9;
    TROUBLE = null;
    LURE = null;
    FOOD_GRAINS.length = 0;
    CRUMBS.length = 0;
    FISH.length = 0;
    SCHOOLS.length = 0;
    MORAY = null;
    CORAL_LOSS = 0;
    growth();
    COLLISION_FIELD = GET_COLLISION_FIELD();
    settling();
    if (MORAY) {
      MORAY.filmHidden = true;
      MORAY.knock = 40;
    }
    prepareHeroSpecies();
    role.clear();
    hero = null;
    // Make sure there is a school of anthias and mark the hero
    const h = schoolKind('anthias');
    if (h && h.F.length) {
      const female = h.F.find((F) => F.n == 'anthias') || h.F[0];
      setHero(female, s.hero);
    }
  }

  function setHero(F, spec) {
    const sizeF = (spec && spec.size) || 0.78;
    F.hero = true;
    F.n = 'anthiasHero';
    F.d = speciesReady('anthiasHero');
    F.k = sizeF;
    F.kc = null;
    F.len = 6.6 * F.d.sizeF * F.k;
    F.outside = false;
    F.gone = false;
    F.leaving = false;
    hero = F;
    role.set('hero', F);
  }

  // The sky of the film does not depend on the player's place, day or time zone: otherwise the golden morning would be dark in winter and noon in summer.
  // The hours apply to 24 December 2026 in Central Europe (that is how the owner approved the dusk and night). A scene may have another
  // geographical position, for example for a high sun at noon.
  const FILM_POSITION = [50, 15],
    FILM_DAY = Date.UTC(2026, 11, 24);
  let filmPosition = FILM_POSITION;
  function filmTime(h, newMoon) {
    const t0 = FILM_DAY + (h - 1) * 36e5;
    let b = t0,
      bs = -9;
    for (let i = -15; i <= 15; i++) {
      const t = t0 + i * 864e5,
        f = moon(new Date(t)).phase,
        s = newMoon ? -f : f;
      if (s > bs) {
        bs = s;
        b = t;
      }
    }
    TIME_SHIFT = b - Date.now();
  }

  function applyLight(o) {
    if (!o) return;
    if (o.nightBrightness !== undefined) FILM_BRIGHTNESS = o.nightBrightness;
    if (o.period === 'real' && isPutAside) {
      TIME_SHIFT = isPutAside.TIME_SHIFT;
      FILM_PLACE = null;
    } else if (typeof o.period == 'number') {
      if (o.position) filmPosition = o.position;
      FILM_PLACE = filmPosition;
      filmTime(o.period, o.moon == 'new');
    }
    if (o.weather !== undefined) {
      if (o.weather === 'real' && isPutAside) WEATHER = { ...isPutAside.WEATHER };
      else setWeather(o.weather, isPutAside ? isPutAside.WEATHER : WEATHER);
    }
    GLOW = moonNight();
    const dur = o.transition ?? 0.8;
    if (dur <= 0.01) {
      Ld = looksNow();
      L = { ...Ld, S: [...Ld.S] };
      Lz = L;
      Lt = 1;
      if (typeof submitDraw == 'function') submitDraw(Ld, 0.2);
    } else {
      newLight(Math.max(0.35, dur));
    }
  }

  // A smooth change of the musical mood: the old one first fades to zero and only then the new one starts.
  function applyMusic(mood) {
    if (!mood) return;
    const n = MOODS[mood];
    if (!n) return;
    if (musicGoal === mood && musicPhase !== 'out') return;
    if (musicGoal === mood && musicPhase === 'out' && musicActive === mood) {
      musicPhase = 'in';
      return;
    }
    musicGoal = mood;
    if (musicActive === mood) {
      musicPhase = musicVolume < 1 ? 'in' : 'holds';
      if (musicPhase === 'holds') FILM_MUSIC = { power: n.power, m: n.m };
      return;
    }
    if (!FILM_MUSIC || typeof FILM_MUSIC != 'object') FILM_MUSIC = { power: musicBase * musicVolume, m: null };
    if (musicVolume > 0.001) {
      musicPhase = 'out';
    } else {
      musicVolume = 0;
      musicActive = mood;
      musicBase = n.power;
      FILM_MUSIC = { power: 0, m: n.m };
      musicPhase = n.power > 0 ? 'in' : 'holds';
    }
  }

  function musicStepFn(dt) {
    if (!musicGoal || !(dt > 0)) return;
    const n = MOODS[musicGoal] || MOODS.silence;
    const speed = isCalm() ? 2.4 : 1.5;
    if (musicPhase === 'out') {
      musicVolume = Math.max(0, musicVolume - dt * speed);
      if (!FILM_MUSIC || typeof FILM_MUSIC != 'object') FILM_MUSIC = { power: 0, m: null };
      FILM_MUSIC.power = musicBase * musicVolume;
      if (musicVolume <= 0.001) {
        musicVolume = 0;
        musicActive = musicGoal;
        musicBase = n.power;
        FILM_MUSIC = { power: 0, m: n.m };
        if (n.m === null) {
          musicPhase = 'holds';
          if (typeof HU != 'undefined' && HU) HU.playing = false;
        } else musicPhase = 'in';
      }
    } else if (musicPhase === 'in') {
      musicVolume = Math.min(1, musicVolume + dt * speed);
      if (!FILM_MUSIC || typeof FILM_MUSIC != 'object') FILM_MUSIC = { power: 0, m: n.m };
      FILM_MUSIC.power = musicBase * musicVolume;
      if (musicVolume >= 1) {
        musicVolume = 1;
        musicPhase = 'holds';
        FILM_MUSIC.power = musicBase;
      }
    } else {
      if (!FILM_MUSIC || typeof FILM_MUSIC != 'object') FILM_MUSIC = { power: musicBase, m: n.m };
      else {
        FILM_MUSIC.power = musicBase;
        if (FILM_MUSIC.m !== n.m) FILM_MUSIC.m = n.m;
      }
    }
  }

  // Focusing: a damped spring across a cut keeps the sharpness without a jump even when the shot changes.
  const focusBuf = [0, 0];
  function focusStep(target, dt) {
    if (!Number.isFinite(target)) return activeFocus;
    if (!hasFocus || !(dt > 0)) {
      activeFocus = target;
      focusV = 0;
      hasFocus = true;
      return activeFocus;
    }
    const d = Math.min(0.05, dt);
    if (typeof filmSpring1 == 'function') {
      filmSpring1(activeFocus, focusV, target, 3.2, d, focusBuf);
      activeFocus = Math.max(FILM_CONST.near, Math.min(FILM_CONST.far, focusBuf[0]));
      focusV = focusBuf[1];
    } else {
      const k = 1 - Math.exp(-d * 3.2);
      activeFocus += (target - activeFocus) * k;
    }
    return activeFocus;
  }

  // The camera follows an animal with a delay: a tiny twitch of the fish does not move the picture
  let followP = null,
    followV = [0, 0, 0];
  function followStep(p, dt) {
    if (!followP || !(dt > 0)) {
      followP = [...p];
      followV = [0, 0, 0];
    } else
      for (let i = 0; i < 3; i++) {
        filmSpring1(followP[i], followV[i], p[i], 2.2, Math.min(0.05, dt), focusBuf);
        followP[i] = focusBuf[0];
        followV[i] = focusBuf[1];
      }
    return followP;
  }

  // Subtitles: the old text disappears first and then the new one shows up; they never switch abruptly.
  function applySubtitle() {
    if (!ui || !ui.title) return;
    if (ui.title.textContent !== titleActive) {
      ui.title.textContent = titleActive;
      // the title of the film is large in the middle of the picture, the other texts are subtitles at the bottom
      if (titleActive) ui.title.classList.toggle('title', !!(shotActive && shotActive.filmTitle));
    }
    if (ui.title.style) ui.title.style.opacity = titleOpacity.toFixed(3);
  }
  function setSubtitle(text) {
    text = text || '';
    if (text === titleTarget && titlePhase !== 'out') return;
    titleTarget = text;
    if (text === titleActive && titlePhase !== 'out') {
      if (titleOpacity < 1 && text) titlePhase = 'in';
      return;
    }
    if (titleOpacity > 0.001 && titleActive !== '') {
      titlePhase = 'out';
    } else {
      titleActive = text;
      titleOpacity = 0;
      titlePhase = text ? 'in' : 'holds';
    }
    applySubtitle();
  }
  function subtitleStep(dt) {
    if (!(dt > 0)) return;
    const step = dt / (isCalm() ? 0.12 : 0.35);
    if (titlePhase === 'out') {
      titleOpacity = Math.max(0, titleOpacity - step);
      if (titleOpacity <= 0.001) {
        titleOpacity = 0;
        titleActive = titleTarget;
        titlePhase = titleActive ? 'in' : 'holds';
      }
      applySubtitle();
    } else if (titlePhase === 'in') {
      titleOpacity = Math.min(1, titleOpacity + step);
      if (titleOpacity >= 1) {
        titleOpacity = 1;
        titlePhase = 'holds';
      }
      applySubtitle();
    }
  }

  function seesRole(F) {
    if (!F) return false;
    if (F.eel) return typeof inImage == 'function' ? inImage(F.hl, 0.95) : false;
    return !F.outside && typeof seeEachOther == 'function' && seeEachOther(F);
  }

  // Before the next cut it lets the actors swim to where the next shot needs them,
  // so that they do not jump into the visible picture.
  function prepareNextShot() {
    const sc = script && script.scenes[sceneI];
    if (!sc || !shotOriginal || shotActive !== shotOriginal) return;
    const next = sc.shots[shotI + 1];
    if (!next || !next.action) return;
    for (const a of next.action) {
      if (!a || a.v > 0.05) continue;
      if (a.type == 'shelter' || a.type == 'position') {
        const F = findRole(a.role);
        if (!F || F.eel || F.outside) continue;
        const c = findFree(a.target ?? a.point, F.len * 0.4);
        if (dist(F.p, c) > 4) {
          F.filmTarget = c;
          F.filmSpeed = Math.max(F.filmSpeed || F.rate || 5, 7);
          F.filmShelter = false;
          F.filmShake = 0;
        }
      } else if (a.type == 'hunt' && a.point) {
        const K = a.prey ? findRole(a.prey) : null;
        const escapes = a.escapes ? findRole(a.escapes) : null;
        if (K && !K.eel && dist(K.p, a.point) > 8) {
          K.filmTarget = [...a.point];
          K.filmSpeed = (K.rate || 6) * 1.3;
        }
        if (escapes && !escapes.eel) {
          const beside = [a.point[0] - 1.4, a.point[1] + 1.1, a.point[2] + 0.5];
          if (dist(escapes.p, beside) > 8) {
            escapes.filmTarget = beside;
            escapes.filmSpeed = (escapes.rate || 6) * 1.3;
          }
        }
      }
    }
  }

  // Will the current shot see a fish at point p at the start or end of its move?
  function seenInDolly(p, len) {
    const k = shotOriginal.camera,
      nowState = activePose;
    const sees = [k.from, k.to].some((q) => {
      if (!q || q == 'game') return false;
      placeCamera(q);
      const l = dist(EYE, p);
      return l < len * 2 || seeEachOther({ p, len }) || inImage(p, 1 + len / l / TGY);
    });
    placeCamera(nowState);
    return sees;
  }

  // A shot with clear: true wants only its actors in front of the camera: the other large fish swim aside as long as such shots last.
  // It moves at the cut, when it cannot be seen; if it swam away it would first drag across the whole picture.
  function releaseOutlook(free) {
    const actors = new Set(role.values()),
      c = activePose.target;
    let i = 0;
    for (const F of FISH) {
      if (!free) {
        if (F.filmGone) F.filmGone = F.filmTarget = null;
        continue;
      }
      if (actors.has(F) || F.filmGrazes || F.atHome || F.cleaned || F.outside) continue;
      // one moved away by the previous shot stays where it is only if it is not standing in front of the new camera
      if (F.filmGone ? !seenInDolly(F.p, F.len) : F.filmTarget) continue;
      const side = F.p[0] < c[0] + 4 ? -1 : 1,
        place = (s, d) =>
          findFree([c[0] + s * (38 + (i % 4) * 5 + d), c[1] + ((i % 3) - 1) * 12, 26 - (i % 2) * 8], F.len),
        whereTo = [place(side, 0), place(-side, 0), place(side, 40), place(-side, 40)],
        target = whereTo.find((p) => !seenInDolly(p, F.len)) || whereTo[0];
      i++;
      F.filmGone = true;
      F.filmTarget = target;
      F.filmSpeed = Math.max(F.rate || 5, 7);
      F.p = [...target];
    }
  }

  function aimStep() {
    for (const F of role.values()) {
      if (!F || !F.filmUntil || !F.filmTarget) continue;
      const zb = F.filmUntil.map((v, i) => v - F.p[i]),
        l = Math.hypot(...zb),
        farther = F.cv ? F.filmSpeed / 1.6 : F.len * 0.6 + 4, // a schooling fish speeds up with the distance of the target, the others keep the given speed
        k = Math.min(1, farther / (l || 1));
      F.filmTarget = F.p.map((v, i) => v + zb[i] * k);
      if (k == 1) F.filmUntil = null;
    }
  }

  // A place for grazing beyond the point p: how far the fish fits with its body (stand) and the nearest surface of rock in front of it (point)
  function onRock(p, len) {
    const standAt = [...p],
      r = len * 0.7 + 0.6; // a fish does not come closer to the rock on its own while swimming
    for (let i = 0; i < 80 && clearance(...standAt) > r; i++)
      standAt[2] -= Math.max(0.25, (clearance(...standAt) - r) * 0.6);
    const point = [...standAt];
    for (let k = 0; k < 6 && clearance(...point) > 0.3; k++) {
      const o = clearance(...point),
        g = norm([0, 1, 2].map((i) => clearance(...point.map((v, j) => v + (i == j ? 0.4 : 0))) - o));
      for (let i = 0; i < 3; i++) point[i] -= g[i] * o;
    }
    return { standAt, point };
  }
  // A grazing fish swims from one given place to the next. It first lines up with each from the side, so that during a bite it is
  // seen from the side; without guidance it would stay hanging at the first stone or swim off where it wants.
  function grazeStep() {
    for (const F of role.values()) {
      const P = F && F.filmGrazes;
      if (!P || F.flee) continue;
      if (F.filmGrazesI >= 0) {
        const c = P[F.filmGrazesI].point;
        if (F.filmTarget) {
          if (dist(F.filmTarget, F.p) > F.len * 0.6 + 1.6) continue;
          F.filmTarget = null;
          F.target = c;
          F.grazing = true;
          F.retargetT = 0;
          F.deadline = 6;
          continue;
        }
        if (F.grazing && F.target === c) continue;
      }
      F.filmGrazesI = (F.filmGrazesI + 1) % P.length;
      const { standAt, point } = P[F.filmGrazesI],
        beside = [standAt[0] + (F.p[0] < point[0] ? -0.5 : 0.5) * F.len, standAt[1], standAt[2]];
      F.filmTarget = clearance(...beside) > F.len * 0.3 ? beside : standAt;
      F.filmSpeed = F.rate * 0.75;
    }
  }

  // Finds a free point in the water as close to p as possible
  function findFree(p, minClearance = 3.5) {
    if (clearance(...p) >= minClearance) return [...p];
    let b = [...p],
      bo = clearance(...p);
    for (let r = 2; r <= 14; r += 3) {
      for (const d of [
        [0, 0, 1],
        [-1, 0, 0.5],
        [1, 0, 0.5],
        [0, 1, 0.5],
        [0, -1, 0.5],
        [-1, 0.4, 1],
        [1, 0.4, 1],
      ]) {
        const q = [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r],
          o = clearance(...q);
        if (o > bo) {
          bo = o;
          b = q;
          if (bo >= minClearance) return b;
        }
      }
    }
    return b;
  }

  // Sets the camera to a pose (used before placing the cast and also in every frame)
  function applyPoseToCamera(pose) {
    placeCamera(pose);
    if (hasFocus && typeof SHARP_RANGE != 'undefined') SHARP_RANGE = activeFocus;
    // The game's grid of pictures is not used in the film (film-picture.js), it is only kept nearby
    whereTo.x = whereTo.cx = COLUMNS.reduce((a, b) =>
      Math.abs(b - (EYE[0] + 4) / 17) < Math.abs(a - (EYE[0] + 4) / 17) ? b : a,
    );
    whereTo.y = whereTo.cy = ROWS.reduce((a, b) =>
      Math.abs(b - pose.target[1] + 3) < Math.abs(a - pose.target[1] + 3) ? b : a,
    );
  }
  function placeCamera(pose) {
    const a = cv.width / Math.max(1, cv.height),
      f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    EYE = poseEyeOf(pose, pose.target);
    const v = viewDir(EYE, pose.target),
      p = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      p[c] *= OVERSCAN[0];
      p[c + 1] *= OVERSCAN[1];
    }
    VP = mul(p, v);
    IVP = inv(VP);
  }

  // Computes a point outside the shot of the current camera (VP/EYE) on the chosen side
  function pointOutsideShot(target, side, F) {
    const sm = norm(EYE.map((v, i) => target[i] - v)),
      right = norm(cross(sm, [0, 1, 0])),
      upward = cross(right, sm),
      hl = Math.max(
        12,
        dot(
          target.map((v, i) => v - EYE[i]),
          sm,
        ),
      ),
      thickness = TGX * hl,
      explanation = TGY * hl,
      reserve = Math.min(5, (F ? F.len : 5) * 0.55) + 1.5;
    let shiftV = [0, 0, 0];
    if (side == 'left') shiftV = right.map((v) => -v * (thickness + reserve));
    else if (side == 'right') shiftV = right.map((v) => v * (thickness + reserve));
    else if (side == 'top') shiftV = upward.map((v) => v * (explanation + reserve));
    else if (side == 'below') shiftV = upward.map((v) => -v * (explanation + reserve));
    else shiftV = sm.map((v) => v * (reserve * 2));
    let p = findFree([target[0] + shiftV[0], target[1] + shiftV[1], target[2] + shiftV[2]], (F ? F.len : 4) * 0.6);
    // If the free point still peeked into the picture, move it a bit further past the edge
    const test = { p };
    for (let k = 0; k < 5 && seeEachOther(test); k++) {
      p = [p[0] + shiftV[0] * 0.15, p[1] + shiftV[1] * 0.15, p[2] + shiftV[2] * 0.15];
      test.p = p;
    }
    return p;
  }

  function getOrCreate(spec) {
    if (spec.hero || spec.role == 'hero') {
      if (!hero) {
        const h = schoolKind('anthias');
        if (h && h.F.length) setHero(h.F[0], script && script.hero);
        else {
          const F = addFish('anthiasHero', { small: false, rate: 6 });
          setHero(F, script && script.hero);
          FISH.push(F);
        }
      }
      return hero;
    }
    if (role.has(spec.role)) {
      const ex = role.get(spec.role);
      if (ex && !ex.eaten) return ex;
    }
    if (spec.species == 'moray') {
      const d = spec.hole ?? 0;
      if (!MORAY || MORAY.i != d) MORAY = morayNew(Math.min(d, HOLES.length - 1));
      MORAY.state = 'hole';
      MORAY.knock = 0;
      MORAY.calm = 0;
      MORAY.mt = 999;
      MORAY.filmHidden = false;
      role.set(spec.role, MORAY);
      return MORAY;
    }
    if (spec.species == 'anthias' || spec.species == 'chromis' || spec.species == 'flashlight') {
      const h = schoolKind(spec.species);
      if (h) {
        const used = new Set(role.values());
        let F = h.F.find((G) => !G.hero && !G.eaten && !G.gone && !used.has(G) && G.n == spec.species);
        if (!F) {
          F = schoolAdd(h, spec.species);
          h.F.push(F);
        }
        if (spec.size) {
          F.k = spec.size;
          F.len = 6.6 * F.d.sizeF * F.k;
        }
        role.set(spec.role, F);
        return F;
      }
    }
    const used = new Set(role.values());
    let F = FISH.find((G) => G.n == spec.species && !used.has(G));
    if (!F) {
      const predatory = ['grouper', 'lionfish', 'jack'].includes(spec.species) ? 1 : 0;
      F = addFish(spec.species, {
        predatory,
        rate: predatory ? (spec.species == 'lionfish' ? 3.4 : spec.species == 'jack' ? 14 : 5) : 4.8,
        k: spec.size || 1,
      });
      FISH.push(F);
    }
    role.set(spec.role, F);
    return F;
  }

  // Whoever does not act in the new scene stops doing tasks from the previous one, otherwise the tang would keep grazing in front of the camera even in the drama
  function releaseCast(sc) {
    if (HOST && HOST.track) HOST = null; // the manta finished with its scene, it does not belong to the next one
    const playing = new Set([sc, ...sc.shots].flatMap((x) => (x.cast || []).map((o) => o.role)));
    for (const [r, F] of [...role]) {
      if (r == 'hero' || playing.has(r)) continue;
      role.delete(r);
      if (F && !F.eel) {
        F.filmTarget = F.filmUntil = F.filmGrazes = null;
        F.filmShelter = false;
      }
    }
  }

  function placeCast(list) {
    if (!list || !list.length) return;
    for (const o of list) {
      const F = getOrCreate(o);
      if (!F) continue;
      if (F.eel) {
        const D = HOLES[F.i];
        F.state = 'hole';
        F.knock = 0;
        F.calm = 0;
        F.mt = 999;
        F.hl = addScaled(addScaled(D.p, D.n, 6), D.g, 9);
        F.f = [...D.g];
        F.ST = morayArc(F, D);
        morayBody(F, F.ST, 0);
        continue;
      }
      F.outside = false;
      F.leaving = false;
      F.gone = false;
      F.shelterSpot = null;
      F.fellAsleep = false;
      F.sleeps = 0;
      F.flee = null;
      F.caught = false;
      F.filmTarget = F.filmUntil = null;
      F.filmGrazes = null;
      F.filmShelter = false;
      F.filmShake = 0;
      prepareFish(F);
      const target = o.point || (activePose ? activePose.target : [0, 0, 20]);
      if (o.outsideShot) {
        F.p = pointOutsideShot(target, o.outsideShot, F);
        const sm = norm(target.map((v, i) => v - F.p[i]));
        F.f = sm;
        F.yaw = F.vy = Math.atan2(sm[2], sm[0]);
        F.pit = F.vp = Math.asin(clampTo(-0.4, 0.4, sm[1]));
        F.v = F.rate;
        F.dr = [0, 0, 0];
        if (F.cv) F.cv = sm.map((v) => v * F.rate);
        outsideShotAtStart[o.role] = !seeEachOther(F);
      } else if (o.point) {
        F.p = findFree(o.point, F.len * 0.5);
        F.v = F.rate * 0.6;
        F.dr = [0, 0, 0];
        turnTo(F, o.direction);
      }
      matrix(F);
    }
  }

  // Turns the animal at a cut so that it swims in the right direction in the shot straight away
  function turnTo(F, direction) {
    if (!direction) return;
    F.f = norm(direction);
    F.yaw = F.vy = Math.atan2(F.f[2], F.f[0]);
    F.pit = F.vp = Math.asin(clampTo(-0.4, 0.4, F.f[1]));
    F.om = F.pr = 0;
    if (F.cv) F.cv = F.f.map((v) => v * F.rate);
  }

  function findRole(name) {
    if (!name) return null;
    if (name == 'manta' || name == 'turtle') return HOST && HOST.who == name ? HOST : null;
    if (name == 'moray') return MORAY;
    if (role.has(name)) return role.get(name);
    return FISH.find((F) => F.n == name && !F.leaving) || null;
  }

  // ---- starting actions from the script
  function runAction(a, atCut = false) {
    if (a.type == 'school') {
      const h = schoolKind(a.species);
      if (!h) return;
      if (a.target) {
        h.filmTarget = [...a.target];
        h.w = [...a.target];
        h.t = 20;
        if (!h.V || dist(h.V.p, a.target) > (a.immediately && atCut ? 1 : 35)) {
          let visible = false;
          if (!atCut && FILM_RUNNING)
            for (const F of h.F)
              if (seesRole(F)) {
                visible = true;
                break;
              }
          if (!visible) {
            h.c = [...a.target];
            if (h.V) {
              h.V.p = [...a.target];
              turnTo(h.V, a.direction);
            }
            for (const F of h.F)
              if (!F.hero && !role.has('victim') && F !== role.get('victim')) {
                F.p = findFree([a.target[0] + F.of[0], a.target[1] + F.of[1], a.target[2] + F.of[2]], 2.5);
                turnTo(F, a.direction);
                F.outside = false;
              }
          }
        }
      }
      if (a.spread !== undefined) h.filmSpread = a.spread;
      if (a.noSleep !== undefined) h.filmNoSleep = !!a.noSleep;
      h.cover = null;
      return;
    }
    if (a.type == 'lead') {
      const F = findRole(a.role);
      if (!F || F.eel) return;
      F.filmGrazes = null;
      // smoothly: the fish always aims only a bit ahead of itself on the line to the target, so it swims calmly the whole way
      F.filmUntil = a.smoothly ? [...a.target] : null;
      F.filmTarget = a.smoothly ? [...F.p] : [...a.target];
      F.filmSpeed = a.speed || F.rate;
      F.filmShelter = false;
      F.filmShake = 0;
      F.shelterSpot = null;
      F.fellAsleep = false;
      F.outside = false;
      F.leaving = false;
      return;
    }
    if (a.type == 'grazing_event') {
      const F = findRole(a.role);
      if (!F || F.eel) return;
      F.filmTarget = null;
      F.shelterSpot = null;
      F.fellAsleep = false;
      F.filmGrazes = a.body.map((p) => onRock(p, F.len));
      F.filmGrazesI = -1;
      return;
    }
    if (a.type == 'shelter') {
      const F = findRole(a.role);
      if (!F || F.eel) return;
      const c = findFree(a.target, F.len * 0.4);
      if (dist(F.p, c) > (atCut ? 1 : 12) && (atCut || !seesRole(F))) {
        F.p = [...c];
        F.v = 0;
        F.dr = [0, 0, 0];
        if (F.cv) F.cv = [0, 0, 0];
        F.slip = null;
        F.yaw = F.vy = 0.35;
        F.pit = F.vp = F.om = 0;
      }
      F.filmTarget = c;
      F.filmShelter = true;
      F.filmShake = a.shakiness || 0;
      F.flee = null;
      F.outside = false;
      return;
    }
    if (a.type == 'position') {
      const F = findRole(a.role);
      if (!F || F.eel) return;
      const c = findFree(a.point || a.target, F.len * 0.5);
      if (atCut || !seesRole(F)) {
        F.p = c;
        F.outside = false;
        turnTo(F, a.direction);
        matrix(F);
      } else {
        F.filmTarget = c;
        F.filmSpeed = Math.max(F.filmSpeed || F.rate || 5, 6);
        F.filmShelter = false;
        F.outside = false;
      }
      return;
    }
    if (a.type == 'hunt') {
      const D = a.predator == 'moray' ? MORAY : findRole(a.predator) || FISH.find((F) => F.n == a.predator);
      const K = a.prey ? findRole(a.prey) : null;
      const escapes = a.escapes ? findRole(a.escapes) : null;
      if (!D) return;
      if (HUNT) huntEnd(0);
      if (D.eel) {
        D.state = 'hole';
        D.knock = 0;
        D.calm = 0;
        D.mt = 999;
      }
      if (K && a.point) {
        K.filmTarget = [...a.point];
        K.filmSpeed = (K.rate || 6) * 1.3;
        // To keep the moray's lunge reliably in the shot, we bring the prey closer to the hunt point if it was far
        if (dist(K.p, a.point) > 10 && (atCut || !seesRole(K))) K.p = findFree(a.point, 2.5);
      }
      if (escapes && a.point) {
        const beside = [a.point[0] - 1.4, a.point[1] + 1.1, a.point[2] + 0.5];
        if (dist(escapes.p, beside) > 10 && (atCut || !seesRole(escapes))) escapes.p = findFree(beside, 2.5);
        escapes.filmTarget = beside;
      }
      const success = K && K.hero ? false : !!a.success;
      huntStart(a.predator, {
        D,
        K: K || undefined,
        h: K && K.school ? K.school : undefined,
        success,
        place: a.point ? [...a.point] : undefined,
        escapes,
        film: true,
      });
      events.push({ type: 'hunt_start', predator: a.predator, success, time: totalT });
      return;
    }
    if (a.type == 'scatter') {
      const h = schoolKind(a.species);
      if (!h) return;
      h.filmTarget = null;
      h.filmSpread = null;
      for (const F of h.F)
        if (!F.hero) {
          F.filmTarget = null;
          F.filmShelter = false;
        }
      startle(h, a.from, 1);
      events.push({ type: 'scatter', species: a.species, time: totalT });
      return;
    }
    if (a.type == 'cleaning') {
      const F = a.client ? findRole(a.client) : null;
      if (F && a.where) {
        // cleaning by the script; now = the client is already at the station at the cut
        F.filmTarget = F.filmUntil = null;
        if (!CALM || CALM.F !== F) startCleaning(F, 600);
        CALM.yaw = a.yaw ?? CALM.yaw;
        if (a.immediately && atCut) {
          F.p = toStation(F);
          turnTo(F, [Math.cos(CALM.yaw), 0.08, Math.sin(CALM.yaw)]);
          F.dr = [0, 0, 0];
          F.v = 0.3;
          matrix(F);
          CALM.arrived = true;
        }
        cleaningFilm(a.where);
        return;
      }
      if (F && typeof startCleaning == 'function') {
        if (STATIONS && dist(F.p, STATIONS.p) > 45) {
          const c = findFree(addScaled(STATIONS.p, STATIONS.n, 16), F.len * 0.6);
          if (atCut || !seesRole(F)) F.p = c;
          else {
            F.filmTarget = c;
            F.filmSpeed = Math.max(F.filmSpeed || F.rate || 5, 6);
          }
        }
        startCleaning(F, a.period || 20);
      }
      return;
    }
    if (a.type == 'host') {
      if (typeof hostStart == 'function') {
        hostStart(a.who, { track: a.track, period: a.period, quietly: a.quietly });
        events.push({ type: 'host_start', who: a.who, time: totalT });
      }
      return;
    }
    if (a.type == 'hideIn') {
      const F = findRole(a.role);
      if (F && F.eel) F.filmHidden = true;
      return;
    }
    if (a.type == 'cloud') cloudFrom = T;
  }

  // ---- evaluating a waiting condition with a limit
  function waitFulfilled(q) {
    if (q.what == 'in_shot') {
      const F = findRole(q.role);
      return !!(F && !F.outside && seeEachOther(F));
    }
    if (q.what == 'hunt_strike') {
      const f =
        HUNT &&
        (HUNT.strikeWas ||
          HUNT.phase == 'strike' ||
          HUNT.phase == 'press' ||
          HUNT.phase == 'swallows' ||
          HUNT.phase == 'back');
      if (!f) return false;
      const p = HUNT.D.eel ? HUNT.D.hl : HUNT.D.p;
      return inImage(p, 0.95);
    }
    if (q.what == 'hunt_done') {
      return !!(
        HUNT &&
        (HUNT.phase == 'press' || HUNT.phase == 'swallows' || HUNT.phase == 'back' || HUNT.phase == 'outside')
      );
    }
    if (q.what == 'host_in_shot') {
      return !!(HOST && HOST.who == q.role && inImage(HOST.p, 0.95));
    }
    if (q.what == 'cleaning') {
      return !!(CALM && CALM.arrived && inImage(CALM.F.p, 0.95));
    }
    if (q.what == 'close') {
      const F = findRole(q.role);
      return !!(F && !F.outside && dist(F.p, q.point) <= q.distance);
    }
    return true;
  }

  // ---- subtitles (including {N}, the age of the player's reef, and Czech plural forms)
  function assembleSubtitle(z) {
    const playerAge = isPutAside ? isPutAside.DAYS : DAYS;
    let t = playerAge <= 0 && z.subtitleNoReef ? translateText(z.subtitleNoReef) : translateText(z.subtitle);
    if (!t) return '';
    if (t.includes('{N}')) {
      const slope = (FILM_TEXTS[language()] || FILM_TEXTS.cs).day(playerAge);
      t = t.replace(/\{N\}\s*(?:dní|dny|den|days|day)/g, `${playerAge} ${slope}`).replace(/\{N\}/g, String(playerAge));
    }
    return t;
  }

  // A subtitle can come during the shot (subtitleFrom) and end before its end (subtitleTo), in seconds
  function subtitleNow() {
    const z = shotActive;
    if (!z || shotT < (z.subtitleFrom ?? 0) || shotT >= (z.subtitleTo ?? 1e9)) return '';
    return assembleSubtitle(z);
  }

  // ---- control of scenes and shots
  function launchScene(index) {
    if (!script || index >= script.scenes.length) return finishFilm();
    if (HUNT) huntEnd(0);
    sceneI = index;
    if (CALM && CALM.film) {
      CALM.F.client = false;
      CALM = null;
    }
    let sc = script.scenes[sceneI];
    if (sc.yourReef) {
      swapReef();
      const game = gamePose();
      sc = clone(sc);
      for (const { camera: k } of sc.shots.flatMap((z) => (z.wait && z.wait.backup ? [z, z.wait.backup] : [z])))
        for (const q of ['from', 'to']) if (k && k[q] == 'game') k[q] = game;
      script.scenes[sceneI] = sc;
    }
    FILM_BRIGHTNESS = sc.nightBrightness ?? 1;
    filmPosition = FILM_POSITION;
    applyLight(sc);
    events.push({ type: 'scene', id: sc.id, index: sceneI, time: totalT });
    // Before placing the cast of a scene set the camera to the first shot, so that outsideShot holds exactly for it
    const first = sc.shots[0];
    if (first && first.camera && first.camera.from) {
      activePose = first.camera.from;
      applyPoseToCamera(activePose);
    }
    releaseCast(sc);
    placeCast(sc.cast);
    launchShot(0);
  }

  function launchShot(index, substitute = null) {
    const sc = script.scenes[sceneI];
    if (!substitute && index >= sc.shots.length) return launchScene(sceneI + 1);
    if (!substitute) {
      shotI = index;
      shotOriginal = sc.shots[shotI];
      shotActive = shotOriginal;
    } else {
      shotActive = substitute;
    }
    shotT = 0;
    actionsDone = new Set();
    waiting = !substitute && shotActive.wait ? { spec: shotActive.wait, waited: 0, fulfilled: false } : null;
    if (shotActive.light) applyLight(shotActive.light);
    if (shotActive.music) applyMusic(shotActive.music);
    // First evaluation of the camera before the cast of the shot is placed
    const whereResult = cameraAdapter.evaluate(shotInDolly(0), 0, {
      dt: 0,
      shotTime: 0,
      first: sceneI === 0 && shotI === 0 && !substitute,
      subject: null,
      focusOn: null,
      aspect: cv.width / Math.max(1, cv.height),
      reducedMotion: isCalm(),
    });
    activePose = whereResult.pose;
    activeEye = whereResult.eye;
    focusTarget = whereResult.sharpness;
    if (!hasFocus) {
      activeFocus = whereResult.sharpness;
      focusV = 0;
      hasFocus = true;
    }
    activeFade = whereResult.curtain;
    activeFadeColor = whereResult.fadeColor;
    // a smooth continuation of a move is not a cut: the pictures of the reef keep changing with a cross-fade
    const goesOn = continues(shotActive) && shotI > 0 && !isCalm();
    applyPoseToCamera(activePose);
    if (shotActive.cast) placeCast(shotActive.cast);
    releaseOutlook(!!(shotOriginal && shotOriginal.free));
    prepareNextShot();
    // Actions at time 0 start right away
    runActionsUntil(0, true);
    // A shot that follows an animal is set up by where the animal really is after the cut
    const follows = findRole((shotActive.camera || {}).subject);
    followP = null;
    if (follows) {
      const v = cameraAdapter.evaluate(shotInDolly(0), 0, {
        dt: 0,
        shotTime: 0,
        first: sceneI === 0 && shotI === 0 && !substitute,
        subject: followStep(follows.eel ? follows.hl : follows.p, 0),
        focusOn: null,
        aspect: cv.width / Math.max(1, cv.height),
        reducedMotion: isCalm(),
      });
      activePose = v.pose;
      activeEye = v.eye;
      focusTarget = v.sharpness;
      applyPoseToCamera(activePose);
    }
    imageReady = goesOn || FILM_FRAME.cut();
    if (!goesOn && typeof aboveCut == 'function') aboveCut();
    updateUi();
    events.push({
      type: substitute ? 'backup' : 'shot',
      id: shotOriginal ? shotOriginal.id : '',
      time: totalT,
    });
  }

  function runActionsUntil(t, atCut = false) {
    const ak = shotActive && shotActive.action;
    if (!ak) return;
    for (let i = 0; i < ak.length; i++) {
      if (!actionsDone.has(i) && t >= ak[i].v) {
        actionsDone.add(i);
        runAction(ak[i], atCut);
      }
    }
  }

  function watchTelemetry() {
    for (const [name, F] of role.entries()) {
      if (F && !F.outside && (F.eel ? inImage(F.hl, 0.95) : seeEachOther(F))) wasInShot[name] = true;
    }
    if (HOST && inImage(HOST.p, 0.95)) wasInShot[HOST.who] = true;
    if (HUNT && (HUNT.strikeWas || HUNT.phase == 'strike' || HUNT.phase == 'press' || HUNT.phase == 'back')) {
      const p = HUNT.D.eel ? HUNT.D.hl : HUNT.D.p;
      if (inImage(p, 0.95)) huntStrikeInShot = true;
      if (HUNT.escapes && HUNT.escapes.hero && HUNT.escapes.flee) heroEscaped = true;
      if (HUNT.phase == 'press' && shotActive && shotActive.music == 'peak') {
        applyMusic('silence'); // at the strike the music fades out smoothly (no sharp cut-off)
      }
    }
    if (hero && hero.flee) heroEscaped = true;
  }

  // ---- a step of the director from the main loop (returns the time scale for the simulation: 0 = pause)
  function filmStepFn(dt) {
    if (!FILM_RUNNING || !shotActive) return 1;
    if (pause) return 0;
    const realDt = Math.min(0.05, Math.max(0, dt));
    shotT += realDt;
    totalT += realDt;
    if (ui && ui.tip && !ui.tip.hidden && totalT > TIP_S) ui.tip.hidden = true;
    runActionsUntil(shotT, false);
    setSubtitle(subtitleNow());
    subtitleStep(realDt);
    musicStepFn(realDt);

    // Evaluating the camera through the single adapter (#63 or the fallback)
    const kSpec = shotActive.camera || {},
      sub = kSpec.subject ? findRole(kSpec.subject) : null,
      sharpHighlight = Array.isArray(kSpec.focusOn)
        ? kSpec.focusOn
        : typeof kSpec.focusOn == 'string'
          ? findRole(kSpec.focusOn)
          : null,
      u = shotT / Math.max(0.01, shotActive.seconds);
    const whereResult = cameraAdapter.evaluate(shotInDolly(u), u, {
      dt: realDt,
      shotTime: shotT,
      first: sceneI === 0 && shotI === 0 && shotActive === shotOriginal,
      subject: sub ? followStep(sub.eel ? sub.hl : sub.p, realDt) : null,
      focusOn: Array.isArray(sharpHighlight)
        ? sharpHighlight
        : sharpHighlight
          ? sharpHighlight.eel
            ? sharpHighlight.hl
            : sharpHighlight.p
          : null,
      aspect: cv.width / Math.max(1, cv.height),
      reducedMotion: isCalm(),
    });
    activePose = whereResult.pose;
    activeEye = whereResult.eye;
    focusTarget = whereResult.sharpness;
    activeFocus = focusStep(whereResult.sharpness, realDt);
    whereResult.sharpness = activeFocus;
    activeFade = whereResult.curtain;
    activeFadeColor = whereResult.fadeColor;
    applyPoseToCamera(activePose);
    grazeStep();
    aimStep();
    watchTelemetry();

    // Waiting for an action with a time limit -> switching to the fallback shot
    if (waiting && !waiting.fulfilled) {
      if (waitFulfilled(waiting.spec)) {
        waiting.fulfilled = true;
        events.push({ type: 'wait_ok', what: waiting.spec.what, time: totalT });
      } else {
        waiting.waited += realDt;
        if (waiting.waited >= waiting.spec.limit) {
          backupUsed = true;
          const fallback = waiting.spec.backup;
          waiting = null;
          launchShot(shotI, fallback);
          return 1;
        }
      }
    }

    updateFade();
    if (shotT >= shotActive.seconds) {
      launchShot(shotI + 1);
    }
    return whereResult.time || 1;
  }

  // ---- film user interface (accessible, keyboard, safe for iPhone Duo, reduced motion)
  const UI_CSS = `#film-ui{position:fixed;inset:0;z-index:9;pointer-events:none;color:#eef8fa;font:15px/21px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;user-select:none}
html[data-mode=film] body{cursor:default}
html[data-film-cursor="0"] body{cursor:none}
html[data-mode=film] :is(#free-camera,#side-hide,#research-panel,#research-timeline,#creature-card){display:none!important}
.duo #film-ui{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#film-curtain{position:absolute;inset:0;background:#020d15;opacity:0;pointer-events:none;transition:opacity .12s linear}
#film-curtain[data-color="white"]{background:#eef7fb}
/* on the Duo the reef is visible under the Safari controls too, outside the page window: the whole canvas has to fade, otherwise a strip would stay lit there */
.duo :is(#film-curtain,#film-back){position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}
#film-title{position:absolute;left:max(20px,env(safe-area-inset-left));right:max(20px,env(safe-area-inset-right));bottom:max(82px,calc(env(safe-area-inset-bottom) + 74px));text-align:center;font-size:clamp(16px,2.4vw,22px);line-height:1.38;font-weight:500;text-shadow:0 2px 12px rgba(0,8,16,.92),0 1px 3px rgba(0,0,0,.95);white-space:preEl-line;pointer-events:none}
#film-title:empty{display:none}
#film-back{position:fixed;inset:0;z-index:10;background:#cfe6ee;pointer-events:none;animation:film-back .26s ease-in both}
#film-back.gone{opacity:0;animation:none;transition:opacity 1s ease-out}
@keyframes film-back{from{opacity:0}}
#film-ovl{position:absolute;left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:8px;pointer-events:none}
#film-title.title{bottom:auto;top:26%;font-size:clamp(30px,6.4vw,58px);line-height:1.12;font-weight:600;letter-spacing:.01em;text-shadow:0 2px 26px rgba(20,8,0,.5),0 1px 4px rgba(20,8,0,.45)}
#film-stripe{transition:opacity .25s linear,visibility 0s}
#film-ui[data-bar="0"] #film-stripe{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .4s linear,visibility 0s .4s}
[data-device=duo] #film-title,[data-device=duo] #film-ovl{right:84px}
#film-stripe{display:inline-flex;align-items:center;gap:6px;padding:4px 6px;border-radius:999px;pointer-events:auto;background:rgba(6,30,44,.72);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 1px rgba(220,245,252,.22),0 8px 24px rgba(0,10,18,.42)}
#film-stripe button{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:#eef8fa;font:500 14px/1 inherit;cursor:pointer;touch-action:manipulation}
#film-stripe button:hover{background:rgba(214,240,247,.16)}
#film-stripe button:active{transform:scale(.96)}
#film-stripe button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#film-stripe svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#film-scene i{font-style:normal}
#film-tip{position:absolute;left:50%;bottom:0;transform:translateX(-50%);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;border:0;border-radius:999px;pointer-events:auto;cursor:pointer;touch-action:manipulation;white-space:nowrap;color:#eef8fa;font:500 15px/1 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif;background:rgba(6,30,44,.72);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 1px rgba(220,245,252,.22),0 8px 24px rgba(0,10,18,.42)}
#film-tip svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#film-tip[hidden],#film-ui[data-bar="1"] #film-tip{display:none}
#film-scene{padding:0 8px;font-size:12.5px;color:rgba(226,243,247,.78);white-space:nowrap}
@media(max-width:560px){#film-stripe button span,#film-scene i{display:none}#film-stripe button{padding:0 12px}}
@media(prefers-reduced-motion:reduce){#film-ui *,#film-curtain,#film-back{transition-duration:.01s!important;animation-duration:.01s!important}}`;

  const ICON_PATHS = {
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>',
    farther:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l9 6-9 6z" fill="currentColor"/><path d="M17 6v12"/></svg>',
    end: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    sound:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>',
    noiseBump:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  };

  function createUi() {
    if (ui || typeof document == 'undefined' || !document.body) return;
    if (!document.getElementById('film-style')) {
      const st = document.createElement('style');
      st.id = 'film-style';
      st.textContent = UI_CSS;
      document.head.append(st);
    }
    const el = document.createElement('div');
    el.id = 'film-ui';
    el.innerHTML =
      `<div id="film-curtain" aria-hidden="true"></div>` +
      `<div id="film-title" role="status" aria-live="polite"></div>` +
      `<div id="film-ovl" role="toolbar" aria-label="${txt('controls')}">` +
      `<div id="film-bar">` +
      `<button type="button" id="film-pause" aria-label="${txt('pauseLabel')}" aria-pressed="false">${ICON_PATHS.pause}<span>${txt('pauseLabel')}</span></button>` +
      `<button type="button" id="film-next" aria-label="${txt('skipLabel')}">${ICON_PATHS.farther}<span>${txt('skipLabel')}</span></button>` +
      `<span id="film-scene" aria-live="off"></span>` +
      `<button type="button" id="film-sound"></button>` +
      `<button type="button" id="film-exit" aria-label="${txt('exitLabel')}">${ICON_PATHS.end}<span>${txt('exitLabel')}</span></button>` +
      `</div>` +
      `<button type="button" id="film-tip" tabindex="-1" hidden>${ICON_PATHS.noiseBump}${txt('unmute')}</button>` +
      `</div>`;
    document.body.append(el);
    const bP = el.querySelector('#film-pause'),
      bD = el.querySelector('#film-next'),
      bK = el.querySelector('#film-exit');
    if (bP) bP.onclick = () => togglePause();
    if (bD) bD.onclick = () => skipScene();
    if (bK) bK.onclick = () => goAway();
    el.querySelector('#film-sound').onclick = () => toggleSound();
    for (const ev of ['pointerdown', 'pointerup', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    ui = {
      el,
      curtain: el.querySelector('#film-curtain'),
      title: el.querySelector('#film-title'),
      scene: el.querySelector('#film-scene'),
      pause: bP,
      sound: el.querySelector('#film-sound'),
      tip: el.querySelector('#film-tip'),
    };
    const pn = document.getElementById('pn');
    if (pn) {
      ui.panelHidden = pn.hidden;
      pn.hidden = true;
    }
  }

  // ---- control bar: not visible during the film. A tap, the mouse or a key shows it, and it disappears again after a while;
  // during a pause, and when keyboard focus or the mouse cursor is on it, it stays.
  const BAR_MS = 4000;
  let barTime = 0;
  function barHeld() {
    const pr = ui.el.querySelector('#film-bar');
    return pause || !!pr.querySelector(':focus-visible') || pr.matches(':hover');
  }
  function setBar(visible) {
    if (!ui) return;
    ui.el.dataset.bar = visible ? '1' : '0';
    document.documentElement.dataset.filmCursor = visible ? '1' : '0';
    if (!visible && ui.el.contains(document.activeElement)) document.activeElement.blur();
  }
  function showBar() {
    if (!ui) return;
    setBar(true);
    clearTimeout(barTime);
    barTime = setTimeout(hideBar, BAR_MS);
  }
  function hideBar() {
    if (!ui) return;
    if (barHeld()) return showBar();
    setBar(false);
  }
  const barVisible = () => !!ui && ui.el.dataset.bar == '1';
  // A tap outside the buttons shows the bar, another one hides it right away. During a pause it stays
  function tapsCount(e) {
    if (!FILM_RUNNING || !ui) return;
    if (e.target.closest && e.target.closest('#film-bar')) return showBar();
    if (barVisible() && !pause && e.pointerType != 'mouse') {
      clearTimeout(barTime);
      setBar(false);
    } else showBar();
  }
  addEventListener('click', tapsCount, true);
  addEventListener(
    'pointermove',
    (e) => FILM_RUNNING && e.pointerType == 'mouse' && (e.movementX || e.movementY) && showBar(),
    true,
  );
  addEventListener('focusin', (e) => FILM_RUNNING && ui && ui.el.contains(e.target) && showBar());

  function removeUi() {
    if (!ui) return;
    clearTimeout(barTime);
    delete document.documentElement.dataset.filmCursor;
    const pn = document.getElementById('pn');
    if (pn && ui.panelHidden !== undefined) pn.hidden = ui.panelHidden;
    if (ui.el && ui.el.remove) ui.el.remove();
    ui = null;
  }

  function updateFade() {
    if (!ui || !ui.curtain) return;
    ui.curtain.style.opacity = activeFade.toFixed(3);
    ui.curtain.dataset.color = activeFadeColor;
  }

  function updateUi() {
    if (!ui) return;
    setSubtitle(subtitleNow());
    if (ui.scene && script && script.scenes[sceneI]) {
      const sc = script.scenes[sceneI];
      ui.scene.textContent = `${sceneI + 1}/${script.scenes.length}`;
      if (pause) {
        const still = document.createElement('i');
        still.textContent = ' · ' + txt('pause');
        ui.scene.append(still);
      }
      ui.scene.title = translateText(sc.title);
    }
    if (ui.pause) {
      const l = pause ? txt('resumeLabel') : txt('pauseLabel');
      ui.pause.setAttribute('aria-label', l);
      ui.pause.setAttribute('aria-pressed', String(pause));
      ui.pause.innerHTML = `${pause ? ICON_PATHS.play : ICON_PATHS.pause}<span>${l}</span>`;
    }
    updateFade();
  }

  // ---- sound: the film plays even for a player who has the reef muted, and does not change their setting. Muting the film lasts until the page is closed.
  // A film opened directly from an address may make sound only after a touch: until then the bar and the offer at the start say so.
  const TIP_S = 15;
  let muted = false,
    soundSince = 0,
    soundAhead = true; // was sound playing at the moment of the press? The press itself may unlock it and must not turn it off right away
  const soundWaits = () => FILM_RUNNING && !muted && !pause && !soundRunning();
  function setSound() {
    soundSince = performance.now();
    try {
      soundFilm(!FILM_RUNNING ? null : muted ? 'silence' : pause ? 'still' : 'playing');
    } catch (e) {
      console.warn(e); // the film goes on without sound
    }
    updateSound();
    setTimeout(updateSound, 750); // sound takes a while to start, it is not reported as off meanwhile
  }
  function updateSound() {
    if (!ui || !ui.sound) return;
    const waits = soundWaits() && performance.now() - soundSince > 700,
      l = txt(muted || waits ? 'unmute' : 'muteLabel');
    if (ui.sound.title != l) {
      ui.sound.title = l;
      ui.sound.setAttribute('aria-label', l);
      ui.sound.innerHTML = muted || waits ? ICON_PATHS.noiseBump : ICON_PATHS.sound;
    }
    const tip = ui.tip;
    if (waits && totalT < TIP_S) tip.hidden = false;
    else if (!tip.hidden) setTimeout(() => (tip.hidden = !soundWaits() || totalT > TIP_S), 400); // only after the click that started the sound
  }
  function toggleSound() {
    if (soundWaits() || (!muted && !pause && !soundAhead)) soundPlay();
    else muted = !muted;
    soundAhead = true;
    setSound();
  }
  soundState = updateSound;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (soundAhead = !soundWaits()), true);

  // Keyboard during the film: space/p = pause, right arrow/n = next scene, m = sound, Esc/q = end
  addEventListener(
    'keydown',
    (e) => {
      if (!FILM_RUNNING) return;
      // any key shows a hidden bar; Tab also focuses its first button right away
      if (ui && !/^(Escape|q|Shift|Control|Alt|Meta)$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const isHidden = !barVisible();
        showBar();
        if (e.key == 'Tab' && isHidden) {
          e.preventDefault();
          ui.pause.focus({ focusVisible: true });
          return;
        }
        // on a focused button space and Enter press that button, not pause
        if ((e.key == ' ' || e.key == 'Enter') && e.target.closest && e.target.closest('#film-bar button')) {
          e.stopImmediatePropagation();
          if (e.repeat) e.preventDefault();
          return;
        }
      }
      // a held arrow that picked the film in the switch must not skip scenes right away
      if (e.repeat && /^( |k|p|ArrowRight|n|m)$/.test(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.key == ' ' || e.key == 'k' || e.key == 'p') {
        e.preventDefault();
        e.stopImmediatePropagation();
        togglePause();
      } else if (e.key == 'ArrowRight' || e.key == 'n') {
        e.preventDefault();
        e.stopImmediatePropagation();
        skipScene();
      } else if (e.key == 'm' && !e.metaKey && !e.ctrlKey) {
        e.stopImmediatePropagation();
        toggleSound();
      } else if (e.key == 'Escape' || e.key == 'q') {
        e.preventDefault();
        e.stopImmediatePropagation();
        goAway();
      }
    },
    true,
  );

  // ---- the display does not turn off during the film if the browser allows it; during a pause and after the film it may again
  let lock = null,
    lockRequested = false;
  async function watchDisplay() {
    if (!FILM_RUNNING || pause) {
      const z = lock;
      lock = null;
      if (z) await z.release().catch(() => {});
      return;
    }
    if (lockRequested || (lock && !lock.released) || document.hidden || !navigator.wakeLock) return;
    lockRequested = true;
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch (e) {
      lock = null; // the phone's low power mode, or the browser is waiting for the first tap
    }
    lockRequested = false;
    if (!FILM_RUNNING || pause) watchDisplay(); // the film has ended or is paused in the meantime
  }
  for (const e of ['click', 'pointerup', 'keyup']) addEventListener(e, () => FILM_RUNNING && watchDisplay(), true);
  // Leaving the app pauses the film. After returning it waits until the player continues
  document.addEventListener('visibilitychange', () => {
    if (!FILM_RUNNING) return;
    if (document.hidden) pauseIt();
    else watchDisplay();
  });

  // ---- public controls of the director
  function findScript(what) {
    if (what && typeof what == 'object') return what;
    const list = (typeof FILM_SCRIPTS != 'undefined' && FILM_SCRIPTS && FILM_SCRIPTS.scripts) || [];
    return list.find((s) => s.id == (what || 'one-day')) || null;
  }

  function launch(what) {
    const s = findScript(what);
    if (!s) throw Error('Unknown script: ' + what);
    if (FILM_RUNNING) stop();
    reducedMotionQuery = typeof matchMedia == 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : null;
    researchFilmStarted();
    putAsideReef();
    FILM_RUNNING = true;
    script = { ...s, scenes: [...s.scenes] };
    session++;
    sceneI = -1;
    shotI = -1;
    shotActive = null;
    shotOriginal = null;
    shotT = 0;
    totalT = 0;
    pause = false;
    completed = false;
    activeFocus = 77;
    focusV = 0;
    hasFocus = false;
    imageReady = true;
    titleActive = titleTarget = '';
    titleOpacity = 0;
    titlePhase = 'holds';
    musicActive = musicGoal = null;
    musicVolume = 0; // the first mood comes in from silence
    musicBase = 1;
    musicPhase = 'holds';
    FILM_MUSIC = { power: 0, m: null };
    events = [];
    wasInShot = {};
    outsideShotAtStart = {};
    huntStrikeInShot = false;
    heroEscaped = false;
    backupUsed = false;
    createFilmReef(s);
    createUi();
    setBar(false);
    launchScene(0);
    setSound();
    watchDisplay();
    return true;
  }

  function pauseIt() {
    if (!FILM_RUNNING || pause) return;
    pause = true;
    events.push({ type: 'pause', time: totalT });
    updateUi();
    setSound();
    showBar();
    watchDisplay();
  }

  function resume() {
    if (!FILM_RUNNING || !pause) return;
    pause = false;
    events.push({ type: 'resume', time: totalT });
    updateUi();
    setSound();
    showBar();
    watchDisplay();
  }

  function togglePause() {
    pause ? resume() : pauseIt();
  }

  function skipScene() {
    if (!FILM_RUNNING || !script) return;
    events.push({ type: 'skip', fromScene: sceneI, time: totalT });
    const stood = pause;
    pause = false;
    launchScene(sceneI + 1);
    if (stood) setSound();
    watchDisplay();
  }

  function finishFilm() {
    completed = true;
    events.push({ type: 'end', time: totalT });
    removeUi();
    FILM_RUNNING = false;
    returnReef();
    script = null;
    shotActive = null;
    shotOriginal = null;
    pause = false;
    setSound();
    researchFilmEnded();
    watchDisplay();
  }

  function stop() {
    if (!FILM_RUNNING) return;
    events.push({ type: 'ended', time: totalT });
    removeUi();
    FILM_RUNNING = false;
    returnReef();
    script = null;
    shotActive = null;
    shotOriginal = null;
    pause = false;
    setSound();
    researchFilmEnded();
    watchDisplay();
  }

  // The player leaves the film: it goes back the same way as at the end of the film, through the glitter of the surface, only in a moment
  let departs = 0,
    session = 0; // which screening is running: leaving one must not end the next
  function goAway() {
    if (!FILM_RUNNING || departs) return;
    const el = document.createElement('div');
    el.id = 'film-back';
    document.body.append(el);
    const S = isCalm() ? 0 : 280,
      current = session;
    departs = setTimeout(() => {
      departs = 0;
      if (current == session) stop();
      // first the player's reef is drawn and only then the glitter fades away
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          el.classList.add('gone');
          setTimeout(() => el.remove(), 1100);
        }),
      );
    }, S);
  }

  function cameraApply() {
    if (!FILM_RUNNING || !activePose) return false;
    applyPoseToCamera(activePose);
    return true;
  }

  function state() {
    return {
      running: FILM_RUNNING,
      pause,
      completed,
      scriptId: script ? script.id : null,
      sceneIndex: sceneI,
      sceneId: script && script.scenes[sceneI] ? script.scenes[sceneI].id : null,
      shotIndex: shotI,
      shotId: shotOriginal ? shotOriginal.id : null,
      shotT,
      totalT,
      cameraSource: cameraAdapter.source(),
      pose: activePose,
      focusing: activeFocus,
      imageReady,
      subtitle: titleActive,
      subtitleOpacity: titleOpacity,
      musicPower: FILM_MUSIC && typeof FILM_MUSIC == 'object' ? FILM_MUSIC.power : null,
      heroAlive: !hero || (!hero.eaten && !hero.caught),
      heroEscaped,
      huntStrikeInShot,
      backupUsed,
      wasInShot: { ...wasInShot },
      outsideShotAtStart: { ...outsideShotAtStart },
      events: events.slice(),
    };
  }

  return {
    launch,
    pauseIt,
    resume,
    togglePause,
    skipScene,
    stop,
    step: filmStepFn,
    cameraApply,
    placeCamera,
    poseEye: (p) => poseEyeOf(p, p.target),
    pose: () => activePose,
    focusing: () => focusTarget,
    cameraAdapter,
    state,
    hero: () => hero,
    role: (j) => findRole(j),
    // what the narrator (narrator.js) should read; the text is the target subtitle, not the one still disappearing from the picture
    voice: () => (FILM_RUNNING ? { subtitle: titleTarget, pause } : null),
  };
})();

var filmStep = (dt) => DIRECTOR.step(dt),
  filmCameraApply = () => DIRECTOR.cameraApply();
window.DIRECTOR = DIRECTOR;

// Start from an address: #film, #film=pilot or #film=one-day
if (H.has('film')) {
  const which = H.get('film');
  setTimeout(() => {
    try {
      DIRECTOR.launch(which);
    } catch (e) {
      console.error(e);
    }
  }, 0);
}
