// Free camera: prepares pictures in the places the camera is heading to and cross-fades them.
// As long as the player only moves up and down, the original camera and the schedule from scheduler.js run. Turning, zooming and the way above the surface
// belong to the free camera; it takes over in the middle of a drag, without stopping and with the same inertia.
{
  const isFilm = () => typeof FILM_RUNNING != 'undefined' && FILM_RUNNING;
  const isDrag = () => typeof TIMELINE != 'undefined' && TIMELINE && TIMELINE.pulls;
  // the original functions of the shared schedule and camera; without the player's action they are called unchanged
  const camera0 = camera,
    seesAt0 = seesAt,
    withView0 = withView,
    submitDraw0 = submitDraw,
    sinceStart0 = sinceStart,
    preparing0 = preparing,
    doWork0 = doWork,
    layers0 = layers,
    step0 = step;
  const baseKx = whereTo.x,
    baseKy = whereTo.y;
  const angle = () => {
      const a = cv.width / cv.height;
      return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    },
    initial = () => freeDefault(baseKx, baseKy),
    copy = freeCopy,
    between = freeBetween,
    eye = freeEye,
    distinct = freeDiffers,
    smooth = (t) => t * t * (3 - 2 * t);
  let POSE = initial(),
    target = copy(POSE),
    baseD = POSE.d,
    ACTIVE = false,
    active = null,
    front = null,
    underlay = null, // layers of the original camera until the first picture of its own is finished
    wholeView = null, // { m, l, scar, ok }: the whole reef from the largest distance, visible where the sharp picture does not reach
    inWork = null,
    blendT = 1,
    blendDuration = 0.12,
    nextLight = null,
    prevTarget = copy(POSE), // the target in the last frame and how fast it moves, to estimate where to draw the picture
    rate = [0, 0, 0],
    inertia = { a: 0, y: 0 }, // inertia after lifting the finger: rad/s and cm/s
    pushBack = 0, // how much the camera is backing off from a creature right now
    zoomT = -1e9,
    moves = false,
    waits = false, // zooming out waits for the picture
    dtTotal = 0;
  const maxDist = () => Math.max(freeDistMax(Math.tan(angle() / 2)), DEFAULT_Z + 1);
  const clampPose = (p) => {
    p.d = clampTo(FREE_MIN_DIST, maxDist(), p.d);
    p.c[1] = clampTo(FREE_BOTTOM, freeCeiling(p.d, p.e), p.c[1]);
    return freeClampHeight(p);
  };
  // The centre moves to the middle of the reef along the whole way to the largest distance, so nothing leaves the picture while zooming in.
  const range = () => maxDist() - baseD,
    look = (p) => freeLook(p, baseD, FREE_HEIGHT_CEILING, range()),
    centerRatio = (d) => freeRatio(d, baseD, range());
  // Vertical shift by dy cm on the picture, the same from every distance and without a stop up to above the surface
  const vertical = (dy) => {
    const k = centerRatio(target.d),
      top = freeCeiling(target.d, target.e),
      v = freeCenterY(target.c[1], k, top),
      n = clampTo(freeCenterY(FREE_BOTTOM, k, top), Math.max(v, top), v + dy);
    target.c[1] = freeAimY(n, k, top, target.c[1]);
    target = clampPose(target);
    return n != v;
  };

  // Does the shot from the pose q fit into pictures drawn from the poses O? (in the plane of the reef, a picture has an overlap around the window)
  // The pictures of the original camera stand above each other and overlap, so they are counted together.
  const covers = (O, q) => {
    const vq = look(q),
      ty = Math.tan(angle() / 2),
      tx = (ty * cv.width) / cv.height,
      V = O.map((o) => [look(o).c, o.d]);
    return (
      V.every(([c, d]) => Math.abs(vq.c[0] - c[0]) + q.d * tx <= ((d * tx) / OVERLAP[0]) * 0.98) &&
      vq.c[1] + q.d * ty <= Math.max(...V.map(([c, d]) => c[1] + ((d * ty) / OVERLAP[1]) * 0.98)) &&
      vq.c[1] - q.d * ty >= Math.min(...V.map(([c, d]) => c[1] - ((d * ty) / OVERLAP[1]) * 0.98))
    );
  };

  // A place on the reef under a point of the screen, moved along the direction of view to the plane in which the centre of the shot lies:
  // when the centre of the shot gets there, the chosen place is exactly in the middle of the picture.
  const placeUnder = (x, y) => {
    const nx = (x / Math.max(1, PL.w)) * 2 - 1,
      ny = 1 - (y / Math.max(1, PL.h)) * 2,
      m = IVP,
      point = (z) => {
        const w = m[3] * nx + m[7] * ny + m[11] * z + m[15];
        return [0, 1, 2].map((i) => (m[i] * nx + m[4 + i] * ny + m[8 + i] * z + m[12 + i]) / w);
      },
      u = norm(point(0.9).map((v, i) => v - EYE[i]));
    let q = EYE,
      t = NEAR;
    for (let i = 0; i < 200; i++) {
      q = addScaled(EYE, u, t);
      const o = obstacle(...q);
      if (o < 0.5 || q[2] < -60) break;
      t += Math.max(0.5, o * 0.8);
    }
    const s = (target.c[2] - q[2]) / Math.cos(target.a);
    return [
      clampTo(...FREE_EDGE_X, q[0] + s * Math.sin(target.a)),
      clampTo(FREE_BOTTOM, Math.max(TOP + 3, target.c[1]), q[1] + s * Math.tan(target.e)),
      target.c[2],
    ];
  };
  // A pinch and the wheel with ctrl aim at the place chosen at the start; if it were searched again on every move, it would run out of the picture,
  // because the shot moves under the fingers meanwhile.
  const aimAt = (x, y) => ({ d: target.d, e: target.e, c: [...target.c], v: look(target).c, w: placeUnder(x, y) }),
    // factor: the change of the distance against the current one. It comes to the rock only within reach, otherwise zooming out would begin without any effect
    farWall = (z, factor) => {
      inertia = { a: 0, y: 0 };
      zoomT = performance.now();
      target.d = clampTo(FREE_MIN_DIST, maxDist(), free(target) * factor);
      target.c = freeZoomTo(z, target.d, baseD, range());
      target = clampPose(target);
      if (factor < 1) target.d = free(target);
    };

  // distance from the surface of the nearest creature (without allocation)
  const animalFrom = (x, y, z, p, r) => {
    const dx = x - p[0],
      dy = y - p[1],
      dz = z - p[2],
      rr = r + 4;
    if (dx > rr || dx < -rr || dy > rr || dy < -rr || dz > rr || dz < -rr) return Infinity;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
  const animalDist = (x, y, z) => {
    let d = Infinity;
    if (typeof FISH != 'undefined')
      for (let i = 0; i < FISH.length; i++) {
        const F = FISH[i];
        if (F.outside) continue;
        const e = animalFrom(x, y, z, F.p, Math.max(1.2, (F.len || 2) * 0.6));
        if (e < d) d = e;
      }
    if (typeof SCHOOLS != 'undefined')
      for (let h = 0; h < SCHOOLS.length; h++) {
        const F = SCHOOLS[h].F;
        if (!F) continue;
        for (let i = 0; i < F.length; i++) {
          const f = F[i];
          if (f.outside) continue;
          const e = animalFrom(x, y, z, f.p, Math.max(1, (f.len || 2) * 0.6));
          if (e < d) d = e;
        }
      }
    if (typeof MORAY != 'undefined' && MORAY && !MORAY.isHidden && MORAY.st) {
      const e = animalFrom(x, y, z, MORAY.st, MORAY.rr || 3);
      if (e < d) d = e;
    }
    if (typeof HOST != 'undefined' && HOST && HOST.p) {
      const e = animalFrom(x, y, z, HOST.p, HOST.rr || 4);
      if (e < d) d = e;
    }
    if (typeof TROUBLE != 'undefined' && TROUBLE && TROUBLE.p && TROUBLE.st != 'gone') {
      const e = animalFrom(x, y, z, TROUBLE.p, TROUBLE.rr || 3);
      if (e < d) d = e;
    }
    if (typeof JELLY_GROUPS != 'undefined')
      for (let h = 0; h < JELLY_GROUPS.length; h++) {
        const M = JELLY_GROUPS[h].M;
        if (!M) continue;
        for (let i = 0; i < M.length; i++) {
          const m = M[i];
          if (m.al <= 0.02) continue;
          const e = animalFrom(x, y, z, m.p, (m.k || 1) * 1.3);
          if (e < d) d = e;
        }
      }
    return d;
  };
  const obstacle = (x, y, z) => {
    // the distance grid ends 44 cm in front of the wall and further on returns the value of its edge; there is only open water there
    let d = Math.max(clearance(x, y, z), z - 44);
    if (typeof ANEMONE != 'undefined' && ANEMONE && ANEMONE.v) {
      const rr = ANEMONE.r * ANEMONE.v * 1.25,
        dx = x - ANEMONE.p[0] - ANEMONE.u[0] * 4,
        dy = y - ANEMONE.p[1] - ANEMONE.u[1] * 4,
        dz = z - ANEMONE.p[2] - ANEMONE.u[2] * 4;
      if (Math.abs(dx) < d + rr && Math.abs(dy) < d + rr && Math.abs(dz) < d + rr) {
        const e = Math.hypot(dx, dy, dz) - rr;
        if (e < d) d = e;
      }
    }
    return d;
  };

  // the smallest distance from p.d up from which the eye is not in the rock or in a coral; it is not limited further, so nothing stops the turning
  const free = (p) => {
    const going = (d) => obstacle(...eye(look({ ...p, d }))) >= 9,
      max = maxDist();
    if (going(p.d)) return p.d;
    let a = p.d,
      b = a;
    while (!going((b = Math.min(max, b * 1.04)))) {
      if (b >= max) return max;
      a = b;
    }
    for (let i = 0; i < 8; i++) {
      const m = (a + b) / 2;
      if (going(m)) b = m;
      else a = m;
    }
    return b;
  };

  const cameraV = (p) => {
    const v = look(p),
      a = cv.width / cv.height,
      f = angle();
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    EYE = eye(v);
    const dir = viewDir(EYE, v.c),
      m = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      m[c] *= OVERSCAN[0];
      m[c + 1] *= OVERSCAN[1];
    }
    VP = mul(m, dir);
    IVP = inv(VP);
    FREE_DIST = p.d;
    if (!distinct(p, initial())) SHARP_RANGE = 77;
    else {
      let d = v.d;
      if (EYE[2] <= 85) {
        const dx = v.c[0] - EYE[0],
          dy = v.c[1] - EYE[1],
          dz = v.c[2] - EYE[2],
          l = Math.hypot(dx, dy, dz) || 1,
          sx = dx / l,
          sy = dy / l,
          sz = dz / l;
        for (let t = 10; t < v.d * 1.6; t += 2)
          if (clearance(EYE[0] + sx * t, EYE[1] + sy * t, EYE[2] + sz * t) < 3) {
            d = Math.max(t, v.d * 0.6);
            break;
          }
      }
      SHARP_RANGE = d;
    }
  };
  const withViewV = (p, f) => {
    const original = [VP, IVP, EYE, OVERSCAN, SHARP_RANGE, FREE_DIST];
    if (!p.view) {
      OVERSCAN = OVERLAP;
      cameraV(p.pose);
      p.view = [VP, IVP, EYE];
      p.sharp = SHARP_RANGE;
      p.vz = FREE_DIST;
    }
    OVERSCAN = OVERLAP;
    [VP, IVP, EYE] = p.view;
    SHARP_RANGE = p.sharp;
    FREE_DIST = p.vz;
    f();
    [VP, IVP, EYE, OVERSCAN, SHARP_RANGE, FREE_DIST] = original;
  };
  const submitDrawV = (l, dur) => {
    nextLight = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0.12), scar: ECO_VIEW.scar };
  };
  // the place the picture is drawn from; pictures of the original camera recognise it by the eye
  const pictureView = (m) =>
      m.EYE && m.EYE[2] == DEFAULT_Z ? freeDefault((m.EYE[0] + 4) / 17, m.EYE[1] - 5.5) : m.pose || copy(POSE),
    picturesIn = (V) => (V ? V.flatMap((v) => [v.a, v.b]) : []);
  // a backup in noticeably different light would glow around the picture, such a one is not valid
  const similar = (l, n) =>
    ['uSl', 'uUpColor', 'uHorizon', 'uGlow', 'uSig'].every((q) =>
      l[q].every((v, i) => Math.abs(v - n[q][i]) < 0.2 * (Math.abs(v) + 0.05)),
    ) && Math.hypot(...l.S.map((v, i) => v - n.S[i])) < 0.2;
  const backup = () => (wholeView && wholeView.ok ? wholeView.m : null),
    isFresh = () => wholeView && wholeView.l === NOW_LIGHT && wholeView.scar === SCARS;
  const beginImage = (pose, isWhole = false) => {
      const holds = [active, front, wholeView && !isWhole && wholeView.m, ...picturesIn(underlay)],
        m = PICTURES.find((o) => !holds.includes(o));
      if (!m) return null;
      if (isWhole && wholeView && wholeView.m === m) wholeView = null;
      m.hot = false;
      const light = isWhole ? null : nextLight;
      return {
        l: light ? light.l : NOW_LIGHT,
        scar: light ? light.scar : SCARS,
        light,
        m,
        whole: isWhole,
        pose: copy(pose),
        view: null,
        K: TILE_ROWS(2),
        k: 0,
      };
    },
    chunk = (p) => {
      withViewV(p, () => p.K[p.k](p));
      return ++p.k >= p.K.length;
    },
    finished = (p) => {
      p.m.pose = p.pose;
      if (p.whole) {
        wholeView = { m: p.m, l: p.l, scar: p.scar, ok: similar(p.l, NOW_LIGHT) };
        if (!underlay) return;
        // of the pictures of the original camera the nearer one stays, the backup fills the rest of the window
        const v = underlay.at(-1);
        active = v.q < 0.5 ? v.a : v.b;
        active.pose = pictureView(active);
        underlay = null;
        return;
      }
      front = active;
      active = p.m;
      blendT = front || underlay ? 0 : 1;
      blendDuration = p.light ? p.light.dur : 0.12;
      if (p.light) {
        NOW_LIGHT = p.l;
        SCARS = p.scar;
        if (nextLight === p.light) nextLight = null;
        if (wholeView) wholeView.ok = similar(wholeView.l, NOW_LIGHT);
      }
    };
  const discard = () => {
    active = front = inWork = underlay = wholeView = null;
    blendT = 1;
    nextLight = null;
  };
  const sinceStartV = () => {
    discard();
    for (const m of PICTURES) m.hot = false;
    NOW_LIGHT = { ...Ld, S: [...Ld.S] };
    SCARS = ECO_VIEW.scar;
  };
  const preparingV = () => {
    if (!shadowsStep(NOW_LIGHT)) return true;
    if (!active) {
      if (!inWork) inWork = beginImage(POSE);
      if (inWork && chunk(inWork)) {
        finished(inWork);
        inWork = null;
        return false;
      }
      return true;
    }
    return false;
  };
  // Cross-fade of two pictures. A slow fade into new light must not hold up the movement: the next picture would wait up to nine seconds.
  const crossfade = (dt) => {
    if (blendT >= 1) return;
    if (blendDuration > 0.12 && (waits || (active && distinct(active.pose, POSE)))) blendDuration = 0.12;
    blendT = Math.min(1, blendT + dt / blendDuration);
    if (blendT >= 1) front = underlay = null;
  };
  // where the camera will be when the picture is finished
  const estimate = () => {
    const q = copy(target);
    q.d = free(q) + pushBack;
    q.a = clampTo(-FREE_ANGLE, FREE_ANGLE, q.a + clampTo(-0.3, 0.3, rate[0] * 0.15));
    q.e += clampTo(-0.08, 0.08, rate[1] * 0.15);
    q.c[1] += clampTo(-8, 8, rate[2] * 0.15) * (1 - centerRatio(q.d));
    return clampPose(q);
  };
  // one piece of work; false = nothing to do
  const doWorkV = () => {
    const out = target.d > POSE.d * 1.02;
    // When zooming out the whole reef is needed first: until it is there, the camera has nowhere to back off. An unfinished close-up picture is of no use.
    if (
      inWork &&
      !inWork.light &&
      !inWork.whole &&
      out &&
      (!backup() || inWork.pose.d < Math.min(target.d, POSE.d * 1.5))
    )
      inWork = null;
    if (!inWork) {
      if (out && !nextLight && !backup())
        inWork = beginImage({ c: [FREE_CENTER_X, WHOLE_CENTER_Y, 0], a: 0, e: FREE_TILT, d: maxDist() }, true);
      else if (nextLight || !active || distinct(active.pose, POSE))
        inWork = beginImage(nextLight && !moves ? POSE : estimate());
      else if (!isFresh())
        inWork = beginImage({ c: [FREE_CENTER_X, WHOLE_CENTER_Y, 0], a: 0, e: FREE_TILT, d: maxDist() }, true);
      if (!inWork) return false;
    }
    if (!inWork.st) {
      inWork.st = shadowsStep(inWork.l);
      return true;
    }
    // a finished picture waits until the two previous ones have cross-faded
    if (inWork.k < inWork.K.length && !chunk(inWork)) return true;
    if (!inWork.whole && blendT < 1) return false;
    finished(inWork);
    inWork = null;
    return true;
  };
  const layersV = () => {
    const z = backup(),
      single = (m, al = 1) => ({ a: m, b: z || m, q: 0, al, za: z ? 1 : 0 });
    if (!active) return underlay || [];
    if (blendT < 1 && underlay) return [...underlay, single(active, smooth(blendT))];
    if (blendT < 1 && front)
      return z && !(covers([front.pose], POSE) && covers([active.pose], POSE))
        ? [single(front), single(active, smooth(blendT))]
        : [{ a: front, b: active, q: smooth(blendT), al: 1 }];
    return [single(active)];
  };

  const activate = () => {
    if (ACTIVE) return;
    let V = [];
    try {
      V = layers0();
    } catch (e) {}
    ACTIVE = true;
    // the original camera may have moved elsewhere meanwhile (wheel, creature card), the free one starts exactly where it is
    POSE = freeDefault(whereTo.x, whereTo.y);
    target = copy(POSE);
    prevTarget = copy(POSE);
    inertia = { a: 0, y: 0 };
    pushBack = 0;
    SHARP_RANGE = 77;
    FREE_DIST = 0;
    discard();
    // light that the original schedule was cross-fading or only preparing is finished by the free camera
    if (CROSSFADE) {
      ISSUE = CROSSFADE.b;
      NOW_LIGHT = CROSSFADE.l;
      CROSSFADE = null;
    }
    const s = wanted || (workNow && workNow.keys ? workNow : null);
    if (s) nextLight = { l: s.l, dur: Math.max(0.12, s.dur || 0), scar: ECO_VIEW.scar };
    wanted = workNow = null;
    if (V.length) {
      underlay = V;
      for (const m of picturesIn(V)) m.pose = pictureView(m);
      // four pictures between two columns would leave nowhere to draw
      if (new Set(picturesIn(V)).size > 2) underlay = [{ ...V.at(-1), al: 1 }];
    } else if ((active = PICTURES.find((o) => o.hot) || null)) active.pose = pictureView(active);
  };

  const overlay = document.createElement('div');
  overlay.id = 'free-camera';
  overlay.hidden = true;
  overlay.innerHTML = `<button type="button" aria-label="${tx('free.defaultAria')}">${tx('free.default')}</button>`;
  const style = document.createElement('style');
  style.textContent =
    '#free-camera{position:fixed;z-index:8;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));pointer-events:none}#free-camera[hidden]{display:none}#free-camera button{pointer-events:auto;min-height:44px;padding:0 16px;border:1px solid rgba(238,248,250,.35);border-radius:24px;background:rgba(9,56,76,.82);color:#eef8fa;font:500 14px/1 system-ui,-apple-system,sans-serif;touch-action:manipulation}#free-camera button:focus-visible{outline:2px solid #ffd23f;outline-offset:3px}';
  document.head.append(style);
  document.body.append(overlay);
  const centerOn = () => {
    if (isFilm() || isDrag()) return;
    if (!ACTIVE && !distinct(POSE, initial())) return;
    activate();
    inertia = { a: 0, y: 0 };
    target = initial();
  };
  overlay.querySelector('button').addEventListener('click', centerOn);
  const fingers = new Map(),
    aboveOverlay = (e) =>
      e.target instanceof Node &&
      e.target !== cv &&
      e.target !== document.body &&
      e.target !== document.documentElement;
  // As long as the original camera is enough, one finger belongs entirely to it: a drag up and down, a tap and a hold (src/life.js).
  // The free camera takes over as soon as the drag starts turning, reaches the upper edge of the original camera, or a second finger is added.
  const takeOver = () => {
    if (dr) clearTimeout(dr.c);
    dr = null;
    settleRefs = [0, 0];
    activate();
  };
  const fingerShift = (dy) => (dy / Math.max(1, PL.h)) * 2 * TGY * target.d,
    // the original camera would want to go higher than it may: the free one goes on from the same place and nothing of the drag is lost
    continueUp = (y) => {
      const from = whereTo.y;
      takeOver();
      vertical(y - from);
    };
  let wheelT = 0, // a wheel drag ends with a short pause
    wheelLocked = null, // where zooming with the wheel aims
    pressLocked = null; // and where the fingers do
  let holdSince = 0, // when the touch started and what was under it
    holdTarget = null;
  let holdPress = 0;
  const gesture = (type, e) => {
    if (aboveOverlay(e) || isFilm() || isDrag()) return;
    if (type == 'pointerdown') {
      // x0, y0: from where the direction of the drag is recognised; drag: it is no longer a tap; axis: what the drag does, 'x' turns and 'y' moves
      const p = {
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        drag: false,
        axis: '',
        v: 0,
        t: performance.now(),
      };
      fingers.set(e.pointerId, p);
      pressLocked = null;
      clearTimeout(holdPress);
      holdSince = e.timeStamp;
      holdTarget = null;
      if (fingers.size == 1) {
        if (!ACTIVE) return;
        // a touch stops the inertia on the spot
        if (inertia.a) target.a = POSE.a;
        if (inertia.y) target.c[1] = POSE.c[1];
        inertia = { a: 0, y: 0 };
        const x = (holdTarget = findUnderFinger(p.x, p.y));
        holdPress = setTimeout(() => {
          if (!x || fingers.size != 1 || fingers.get(e.pointerId) !== p || p.drag) return;
          p.drag = 'card';
          pressHeld(x);
        }, HOLD_MS);
      } else takeOver();
      e.stopImmediatePropagation();
      return;
    }
    const p = fingers.get(e.pointerId);
    if (!p) return;
    const nowState = performance.now();
    if (type != 'pointermove') {
      fingers.delete(e.pointerId);
      pressLocked = null;
      clearTimeout(holdPress);
      // a finger left on the glass after a pinch starts a new drag: the direction must not be counted from the movement during zooming
      for (const q of fingers.values()) Object.assign(q, { x0: q.x, y0: q.y, drag: true, axis: '', v: 0 });
      if (!ACTIVE) return;
      if (type == 'pointerup' && !fingers.size) {
        // holding on open water does nothing; on a creature it gets here only when the release came before the timer
        if (!p.drag) {
          if (e.timeStamp - holdSince >= HOLD_MS) pressHeld(holdTarget);
          else tapCorner(p.x0, p.y0) || feed(p.x0, p.y0);
        } else if (p.axis && nowState - p.t < 70 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          if (p.axis == 'x') inertia.a = clampTo(-2, 2, ((-p.v * 1000) / Math.max(1, PL.w)) * FREE_TURN);
          else inertia.y = clampTo(-150, 150, fingerShift(p.v * 1000) * (79 / target.d)) * (target.d / 79);
        }
      }
      e.stopImmediatePropagation();
      return;
    }
    let dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    const second = fingers.size == 2 ? [...fingers.values()].find((q) => q !== p) : null,
      spread = () => Math.max(20, Math.hypot(p.x - second.x, p.y - second.y)),
      old = second ? spread() : 0;
    let began = false;
    p.x = e.clientX;
    p.y = e.clientY;
    if (fingers.size > 1) p.drag = true;
    else if (p.drag != 'card' && !p.axis && Math.hypot(p.x - p.x0, p.y - p.y0) > 12) {
      // one drag does one thing: it either turns or moves
      p.drag = true;
      p.axis = Math.abs(p.x - p.x0) > Math.abs(p.y - p.y0) ? 'x' : 'y';
      began = true;
    }
    if (p.axis) p.v = p.v * 0.6 + (0.4 * (p.axis == 'x' ? dx : dy)) / Math.max(4, nowState - p.t);
    // a piece of the drag had passed before the direction was recognised; the reef catches up so that it stays under the finger
    if (began) [dx, dy] = [p.x - p.x0, p.y - p.y0];
    p.t = nowState;
    if (!ACTIVE) {
      if (!dr || dr.calls || !p.axis) return;
      if (p.axis == 'x') takeOver();
      else {
        const y = dr.b + ((p.y - dr.y) / PL.h) * 2 * TGY * 74;
        if (y <= TOP) return;
        continueUp(y);
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
    }
    if (second) {
      const fresh = spread();
      if (old !== fresh) {
        pressLocked ||= aimAt((p.x + second.x) / 2, (p.y + second.y) / 2);
        farWall(pressLocked, Math.pow(clampTo(0.7, 1.4, old / fresh), FREE_ZOOM));
      }
    } else if (p.axis == 'x') target.a = freeTurn(target.a, dx, PL.w);
    else if (p.axis == 'y') vertical(fingerShift(dy));
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(type, (e) => gesture(type, e), true);
  addEventListener(
    'wheel',
    (e) => {
      if (aboveOverlay(e) || isFilm() || isDrag()) return;
      // The wheel moves up and down, at the ceiling of the original camera it goes on smoothly above the surface; two fingers sideways on the touchpad
      // turn just like a drag on the display. A pinch on the touchpad zooms (the browser reports it as ctrl).
      const point = e.deltaMode ? 18 : 1,
        sideways = !e.ctrlKey && Math.abs(e.deltaX || 0) > Math.abs(e.deltaY),
        stepY = -e.deltaY * 0.045 * point;
      if (!e.ctrlKey && !sideways && !ACTIVE) {
        if (whereTo.cy + stepY <= TOP || stepY <= 0) return;
        continueUp(whereTo.cy + stepY);
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      activate();
      inertia = { a: 0, y: 0 };
      const nowState = performance.now(),
        isNew = nowState - wheelT > 280;
      wheelT = nowState;
      if (e.ctrlKey) {
        const z = wheelLocked,
          out = e.deltaY > 0;
        // As long as the mouse stands still and only zooms, the same place holds even after a pause. A new one is searched after a mouse move, after zooming out
        // and when something else has moved the camera meanwhile.
        if (
          !z ||
          Math.hypot(e.clientX - z.x, e.clientY - z.y) > 10 ||
          distinct({ ...target, d: 0 }, { ...z.after, d: 0 }) ||
          (isNew && (out || z.out))
        )
          wheelLocked = { ...aimAt(e.clientX, e.clientY), x: e.clientX, y: e.clientY, out: false };
        wheelLocked.out ||= out;
        farWall(wheelLocked, Math.exp(clampTo(-1.2, 1.2, e.deltaY * point * 0.01 * FREE_ZOOM)));
        wheelLocked.after = copy(target);
      } else if (sideways) target.a = freeTurn(target.a, -e.deltaX * point, PL.w);
      else vertical(stepY * Math.max(1, target.d / 79));
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    { capture: true, passive: false },
  );
  addEventListener(
    'keydown',
    (e) => {
      const c = e.target;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        aboveOverlay(e) ||
        isFilm() ||
        isDrag() ||
        (c && c.closest && c.closest('#pn,input,textarea,select,[contenteditable="true"]'))
      )
        return;
      const stepK = e.shiftKey ? 0.1 : 0.035;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(e.key)) activate();
      let wasUsed = true;
      inertia = { a: 0, y: 0 };
      if (e.key == 'ArrowLeft') target.a = clampTo(-FREE_ANGLE, FREE_ANGLE, target.a - stepK);
      else if (e.key == 'ArrowRight') target.a = clampTo(-FREE_ANGLE, FREE_ANGLE, target.a + stepK);
      else if (e.key == 'ArrowUp') target.e = clampTo(-0.35, 0.45, target.e + stepK);
      else if (e.key == 'ArrowDown') target.e = clampTo(-0.35, 0.45, target.e - stepK);
      else if (!ACTIVE && e.key == 'PageUp' && whereTo.cy + 40 > TOP) continueUp(whereTo.cy + 40);
      else if (ACTIVE && (e.key == 'PageUp' || e.key == 'PageDown')) vertical(e.key == 'PageUp' ? 40 : -40);
      else if (e.key == '+' || e.key == '=') target.d = free(target) * 0.9;
      else if (e.key == '-') target.d = free(target) * 1.1;
      else wasUsed = false;
      if (!wasUsed) return;
      target = clampPose(target);
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  // the creature card holds the creature above itself with the camera
  FREE_PAN = (dy) => {
    if (!ACTIVE) return false;
    target.c[1] = POSE.c[1];
    vertical(dy);
    return true;
  };

  FREE_POSE = (p) => {
    if (p === null) ACTIVE = false; // playing a recording goes back to the original camera
    if (p) {
      activate();
      POSE = copy(p);
      target = copy(p);
      prevTarget = copy(p);
      inertia = { a: 0, y: 0 };
    }
    return ACTIVE && !isFilm() ? copy(POSE) : null;
  };

  // ---- link to shared functions: without activation and during the film they go the original way
  camera = function (...args) {
    if (!ACTIVE || isFilm()) {
      SHARP_RANGE = 77;
      FREE_DIST = 0;
      return camera0(...args);
    }
    return cameraV(args.length ? args[0] : POSE);
  };
  seesAt = (...args) => (ACTIVE && !isFilm() ? seesFromView(...args) : seesAt0(...args));
  withView = (p, f) => (ACTIVE && !isFilm() ? withViewV(p, f) : withView0(p, f));
  submitDraw = (l, dur) => (ACTIVE && !isFilm() ? submitDrawV(l, dur) : submitDraw0(l, dur));
  sinceStart = () => (ACTIVE && !isFilm() ? sinceStartV() : sinceStart0());
  preparing = () => (ACTIVE && !isFilm() ? preparingV() : preparing0());
  // In motion the pictures are prepared just like when moving the original camera: as many pieces per frame as the device can manage.
  let inSchedule = false;
  doWork = () => {
    if (!ACTIVE || isFilm()) return doWork0();
    if (inSchedule || !moves) return doWorkV();
    inSchedule = motionActive = true;
    workInMotion(dtTotal);
    inSchedule = false;
    return true;
  };
  layers = () => (ACTIVE && !isFilm() ? layersV() : layers0());
  step = (dt) => {
    const film = isFilm();
    // the button makes sense only when there is somewhere to go back to
    const hideLabel = film || !ACTIVE || (!distinct(target, initial()) && !distinct(POSE, initial()));
    if (overlay.hidden !== hideLabel) overlay.hidden = hideLabel;
    // the inertia of the original camera does not end at its upper edge, the free one goes on in it
    if (!film && !ACTIVE && !dr && settleRefs[1] > 0.8 && whereTo.cy >= TOP) {
      const v = settleRefs[1];
      continueUp(whereTo.cy);
      inertia.y = v;
    }
    if (film || !ACTIVE) {
      SHARP_RANGE = 77;
      FREE_DIST = 0;
      step0(dt);
      return;
    }
    const d = (dtTotal = Math.min(0.05, dt)),
      immediately = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (target.d > maxDist()) target.d = maxDist();
    // the same inertia as the original camera has (src/life.js)
    if (inertia.a) {
      const a = clampTo(-FREE_ANGLE, FREE_ANGLE, target.a + inertia.a * d);
      inertia.a = Math.abs(inertia.a) < 0.01 || a == target.a ? 0 : inertia.a * Math.exp(-d * 2.6);
      target.a = a;
    }
    if (inertia.y)
      inertia.y = vertical(inertia.y * d) && Math.abs(inertia.y) > 0.8 ? inertia.y * Math.exp(-d * 2.6) : 0;
    if (d > 0.001)
      rate = [target.a - prevTarget.a, target.e - prevTarget.e, target.c[1] - prevTarget.c[1]].map((v, i) =>
        v || Math.abs(rate[i]) > 0.02 ? rate[i] * 0.5 + (0.5 * v) / d : 0,
      );
    prevTarget = copy(target);
    // The rock and a creature only push the camera away, the player's distance does not change: as soon as there is room, the camera comes back. It does not affect turning.
    const k = 1 - Math.exp(-d * (fingers.size || performance.now() - zoomT < 400 ? 18 : 9)),
      t = copy(target),
      o = eye(look(POSE)),
      zv = animalDist(...o);
    pushBack += (Math.max(0, pushBack + clampTo(-6, 6, 4 - zv)) - pushBack) * (1 - Math.exp(-d * 5));
    if (pushBack < 0.05) pushBack = 0;
    t.d = Math.min(maxDist(), free(target) + pushBack);
    let q = immediately ? copy(t) : between(POSE, t, k);
    // From far away a large piece of the aimed height matches a small piece of the picture and the other way round, so what is seen has to move evenly
    if (!immediately && centerRatio(t.d) && Math.abs(t.d - POSE.d) < 0.5) {
      const y = look(POSE).c[1],
        dayFraction = centerRatio(q.d),
        top = freeCeiling(q.d, q.e);
      q.c[1] = freeAimY(y + (look(t).c[1] - y) * k, dayFraction, top, t.c[1]);
    }
    q.d = free(q);
    if (!distinct(q, t) || !distinct(look(q), look(t))) q = t;
    // it may back off only as far as the finished picture reaches; otherwise undrawn places would gape around it
    waits = false;
    if (q.d > POSE.d && !backup()) {
      const O = underlay ? picturesIn(underlay) : [front || active].filter(Boolean),
        P = O.map((m) => m.pose),
        whole = q.d;
      if (P.length && !covers(P, q)) {
        let a = 0,
          b = 1;
        const na = (x) => (q.d = POSE.d * Math.pow(whole / POSE.d, x));
        for (let i = 0; i < 7; i++) {
          na((a + b) / 2);
          if (covers(P, q)) a = (a + b) / 2;
          else b = (a + b) / 2;
        }
        na(a);
        waits = true;
      }
    }
    moves = distinct(q, POSE) || waits;
    POSE = q;
    crossfade(d);
    // The original camera cannot be seen now and would never reach its target, the pictures of the free camera do not count for it.
    // The game would keep waiting for them and draw at least three parts of the reef in every frame even when the device cannot keep up. So it is at its target right away.
    settleRefs = [0, 0];
    whereTo.x = whereTo.cx = COLUMNS.reduce((a, b) => (Math.abs(b - whereTo.cx) < Math.abs(a - whereTo.cx) ? b : a));
    whereTo.y = whereTo.cy;
    // When the picture is too far from the camera, it lacks the sides of corals that the camera newly sees. Then, as with the original camera,
    // it is better to skip a frame and draw the picture sooner.
    const O = active ? [active.pose] : underlay ? picturesIn(underlay).map((m) => m.pose) : [];
    standing = waits || (moves && O.length > 0 && (Math.abs(O[0].a - POSE.a) > 0.08 || !covers(O, POSE)));
    step0(dt);
    standing = false;
    motionActive = moves || distinct(POSE, t) || Boolean(inWork) || blendT < 1;
  };
}
