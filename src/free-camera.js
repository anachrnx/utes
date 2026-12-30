// Free camera: prepares pictures in the places the camera is heading to and cross-fades them.
// Until the player touches the new controls, the original camera and schedule from main run unchanged.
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
    minP = copy(POSE),
    baseD = POSE.d,
    ACTIVE = false,
    active = null,
    front = null,
    inWork = null,
    blendT = 1,
    blendDuration = 0.12,
    addFish = null,
    time = performance.now();
  const maxDist = () => Math.max(freeDistMax(Math.tan(angle() / 2)), DEFAULT_Z + 1);
  const clampPose = (p) => {
    p.d = clampTo(FREE_MIN_DIST, maxDist(), p.d);
    if (p.c[1] < FREE_BOTTOM) p.c[1] = FREE_BOTTOM;
    return freeClampHeight(p);
  };
  // direct: a picture with its own centre of the shot that no longer moves with the distance
  // The centre moves to the middle of the reef along the whole way to the largest distance, so nothing leaves the picture while zooming in.
  const range = () => maxDist() - baseD,
    look = (p) => (p.primo ? p : freeLook(p, baseD, FREE_HEIGHT_CEILING, range()));
  // vertical shift: above the surface it stops with the horizon in the shot, it does not change the tilt of the view
  // When zoomed out, the centre of the shot stays in the middle of the reef anyway, so the shift weakens with it; otherwise it would
  // add up unseen and the camera would jump elsewhere after zooming in. Only a drag that started just below the surface may leave the water.
  const FREE_BELOW_SURFACE = 62,
    centerRatio = (d) => freeRatio(d, baseD, range()),
    uLevels = () => target.c[1] > FREE_BELOW_SURFACE - 6;
  const vertical = (dy, out = true) => {
    dy *= 1 - centerRatio(target.d);
    const ceiling = out ? FREE_HEIGHT_CEILING - target.d * Math.sin(target.e) : FREE_BELOW_SURFACE;
    target.c[1] = dy > 0 ? Math.max(target.c[1], Math.min(ceiling, target.c[1] + dy)) : target.c[1] + dy;
  };

  // does the shot from pose q fit into the picture drawn from pose o? (in the plane of the reef, the picture has an overscan around the window)
  const covers = (o, q) => {
    const vo = look(o),
      vq = look(q),
      ty = Math.tan(angle() / 2),
      tx = (ty * cv.width) / cv.height;
    return (
      Math.abs(vq.c[0] - vo.c[0]) + q.d * tx <= ((o.d * tx) / OVERLAP[0]) * 0.98 &&
      Math.abs(vq.c[1] - vo.c[1]) + q.d * ty <= ((o.d * ty) / OVERLAP[1]) * 0.98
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
  const aimAt = (x, y) => ({ d: target.d, c: [...target.c], v: look(target).c, w: placeUnder(x, y) }),
    farWall = (z, d) => {
      target.d = clampTo(FREE_MIN_DIST, maxDist(), d);
      target.c = freeZoomTo(z, target.d, baseD, range());
      target = clampPose(target);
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
    addFish = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0.12), scar: ECO_VIEW.scar };
  };
  const beginImage = (pose) => {
      const m = PICTURES.find((o) => o !== active && o !== front);
      if (!m) return null;
      m.hot = false;
      const light = addFish;
      return {
        l: light ? light.l : NOW_LIGHT,
        scar: light ? light.scar : SCARS,
        light,
        m,
        pose: { ...copy(pose), primo: pose.primo },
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
      front = active;
      active = p.m;
      active.pose = p.pose;
      blendT = front ? 0 : 1;
      blendDuration = p.light ? p.light.dur : 0.12;
      if (p.light) {
        NOW_LIGHT = p.l;
        SCARS = p.scar;
        if (addFish === p.light) addFish = null;
      }
    };
  const sinceStartV = () => {
    active = front = inWork = null;
    blendT = 1;
    addFish = null;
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
  const doWorkV = () => {
    const n = performance.now(),
      dt = Math.min(0.1, (n - time) / 1000);
    time = n;
    blendT = Math.min(1, blendT + dt / blendDuration);
    if (CROSSFADE) return true;
    if (blendT < 1) return true;
    // a close-up picture in progress is useless when zooming out, it starts right from a larger distance
    if (inWork && !inWork.light && !inWork.out && target.d > POSE.d * 1.15 && inWork.pose.d < Math.min(target.d, POSE.d * 1.5)) inWork = null;
    if (!inWork && !addFish && active && !distinct(active.pose || POSE, POSE)) return true;
    if (!inWork) {
      const q = copy(POSE),
        out = target.d > POSE.d * 1.02;
      if (!addFish) {
        const k = 0.18 / Math.max(dt, 0.008);
        q.a += clampTo(-0.12, 0.12, (POSE.a - minP.a) * k);
        q.e += clampTo(-0.08, 0.08, (POSE.e - minP.e) * k);
        q.d *= Math.pow(clampTo(0.985, 1.015, POSE.d / minP.d), k);
        q.c = q.c.map((v, i) => v + clampTo(-6, 6, (POSE.c[i] - minP.c[i]) * k));
      }
      // when zooming out, a picture from a larger distance is drawn right away so that the camera has room to back off
      if (out) {
        q.d = Math.min(target.d * 1.02, POSE.d * 2.2);
        q.c = copy(target).c;
        q.a = target.a;
        q.e = target.e;
        // From afar the centre of the shot moves to the middle of the reef. A picture that would not cover even today's shot would not let the camera
        // further and would be drawn over and over; so its centre moves only as far as it still covers today's shot.
        if (!covers(q, POSE)) {
          const v = look(POSE).c,
            ty = Math.tan(angle() / 2),
            t = [(ty * cv.width) / cv.height, ty],
            w = look(q).c;
          for (const i of [0, 1]) {
            const r = Math.max(0, ((q.d * t[i]) / OVERLAP[i]) * 0.96 - POSE.d * t[i]);
            q.c[i] = clampTo(v[i] - r, v[i] + r, w[i]);
          }
          q.primo = true;
        }
      }
      inWork = beginImage(q);
      if (inWork) inWork.out = out;
    }
    if (inWork) {
      if (!inWork.st) {
        inWork.st = shadowsStep(inWork.l);
        return true;
      }
      if (chunk(inWork)) {
        finished(inWork);
        inWork = null;
      }
    }
    return true;
  };
  const layersV = () =>
    front && blendT < 1
      ? [{ a: front, b: active, q: smooth(blendT), al: 1 }]
      : active
        ? [{ a: active, b: active, q: 0, al: 1 }]
        : [];

  const activate = () => {
    if (ACTIVE) return;
    ACTIVE = true;
    // the original camera may have moved elsewhere meanwhile (wheel, creature card), the free one starts exactly where it is
    POSE = freeDefault(whereTo.x, whereTo.y);
    target = copy(POSE);
    SHARP_RANGE = 77;
    FREE_DIST = 0;
    front = null;
    inWork = null;
    addFish = null;
    blendT = 1;
    if (!active) {
      let m = null;
      try {
        const ls = layers0();
        if (ls && ls.length) m = ls[ls.length - 1].a;
      } catch (e) {}
      if (!m) m = PICTURES.find((o) => o.hot) || null;
      if (m) {
        active = m;
        m.pose = copy(POSE);
      }
    }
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
    target = initial();
  };
  overlay.querySelector('button').addEventListener('click', centerOn);
  const fingers = new Map(),
    aboveOverlay = (e) =>
      e.target instanceof Node &&
      e.target !== cv &&
      e.target !== document.body &&
      e.target !== document.documentElement;
  // As long as the original camera is enough, one finger belongs entirely to it: drag, tap and hold (src/life.js).
  // The free camera takes over only when a drag continues past the edge of the original one, or when a second finger is added.
  const takeOver = () => {
    if (dr) clearTimeout(dr.c);
    dr = null;
    settleRefs = [0, 0];
    activate();
  };
  const beyondEdge = (dx, dy, out) =>
    (out && dy > 0 && Math.abs(dy) >= Math.abs(dx) && whereTo.cy >= TOP && whereTo.y > TOP - 1) ||
    (Math.abs(dx) > Math.abs(dy) && whereTo.cx * -dx > 0 && Math.abs(whereTo.cx) >= 1 && Math.abs(whereTo.x) > 0.96);
  let wheelT = 0, // a wheel drag ends with a short pause
    wheelOut = false,
    wheelLocked = null, // where zooming with the wheel aims
    pressLocked = null; // and where the fingers do
  let holdSince = 0, // when the touch started and what was under it
    holdTarget = null;
  let holdPress = 0
  const gesture = (type, e) => {
    if (aboveOverlay(e) || isFilm() || isDrag()) return;
    if (type == 'pointerdown') {
      const p = [e.clientX, e.clientY, e.clientX, e.clientY, false, ACTIVE ? uLevels() : whereTo.y > TOP - 1, ''];
      fingers.set(e.pointerId, p);
      pressLocked = null;
      clearTimeout(holdPress);
      holdSince = e.timeStamp;
      holdTarget = null;
      if (fingers.size == 1) {
        if (!ACTIVE) return;
        const x = (holdTarget = findUnderFinger(p[0], p[1]));
        holdPress = setTimeout(() => {
          if (!x || fingers.size != 1 || fingers.get(e.pointerId)?.[4] !== false) return;
          fingers.get(e.pointerId)[4] = 'card';
          pressHeld(x);
        }, HOLD_MS);
      } else takeOver();
      e.stopImmediatePropagation();
      return;
    }
    const p = fingers.get(e.pointerId);
    if (!p) return;
    if (type != 'pointermove') {
      fingers.delete(e.pointerId);
      pressLocked = null;
      clearTimeout(holdPress);
      if (!ACTIVE) return;
      if (type == 'pointerup' && !p[4] && !fingers.size) {
        // holding on open water does nothing; on a creature it gets here only when the release came before the timer
        if (e.timeStamp - holdSince >= HOLD_MS) pressHeld(holdTarget);
        else tapCorner(p[2], p[3]) || feed(p[2], p[3]);
      }
      e.stopImmediatePropagation();
      return;
    }
    if (isFilm() || isDrag()) return;
    const preceding = [...fingers.values()];
    let old = 0,
      fresh = 0;
    if (fingers.size == 2) {
      const i = preceding.indexOf(p),
        q = preceding[1 - i];
      old = Math.max(20, Math.hypot(p[0] - q[0], p[1] - q[1]));
      fresh = Math.max(20, Math.hypot(e.clientX - q[0], e.clientY - q[1]));
    }
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    const pull = p[4] || Math.hypot(e.clientX - p[2], e.clientY - p[3]) > 12;
    // one drag does one thing: it either turns or moves
    const timeline = p[6] || (pull ? (Math.abs(e.clientX - p[2]) > Math.abs(e.clientY - p[3]) ? 'x' : 'y') : '');
    fingers.set(e.pointerId, [e.clientX, e.clientY, p[2], p[3], pull || fingers.size > 1, p[5], timeline]);
    if (!ACTIVE) {
      if (!dr || dr.calls || !pull || !beyondEdge(e.clientX - p[2], e.clientY - p[3], p[5])) return;
      takeOver();
    }
    if (fingers.size == 2) {
      if (old !== fresh) {
        activate();
        if (!pressLocked) {
          const [q0, q1] = preceding;
          pressLocked = aimAt((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2);
        }
        farWall(pressLocked, target.d * clampTo(0.7, 1.4, old / fresh));
      }
    } else if (fingers.size == 1 && pull && pull != 'card' && (dx || dy)) {
      activate();
      if (timeline == 'x') target.a = clampTo(-Math.PI / 4, Math.PI / 4, target.a - (dx / Math.max(1, PL.w)) * 1.8);
      else vertical((dy / Math.max(1, PL.h)) * 2 * TGY * target.d, p[5]);
      target = clampPose(target);
    }
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(type, (e) => gesture(type, e), true);
  addEventListener(
    'wheel',
    (e) => {
      if (aboveOverlay(e) || isFilm() || isDrag()) return;
      // the wheel moves up and down, at the ceiling of the original camera it goes on smoothly above the surface;
      // a pinch on the touchpad zooms (the browser reports it as ctrl)
      if (!e.ctrlKey && !ACTIVE && !(e.deltaY < 0 && whereTo.cy >= TOP && whereTo.y > TOP - 0.5)) return;
      activate();
      const nowState = performance.now();
      const isNew = nowState - wheelT > 280;
      if (isNew) wheelOut = uLevels();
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
        farWall(wheelLocked, target.d * Math.exp(e.deltaY * 0.01));
        wheelLocked.after = copy(target);
      } else {
        vertical(-e.deltaY * 0.045 * (e.deltaMode ? 18 : 1) * Math.max(1, target.d / 79), wheelOut);
        target = clampPose(target);
      }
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
        aboveOverlay(e) ||
        isFilm() ||
        isDrag() ||
        (c && c.closest && c.closest('#pn,input,textarea,select,[contenteditable="true"]'))
      )
        return;
      const stepK = e.shiftKey ? 0.1 : 0.035;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(e.key)) activate();
      let wasUsed = true;
      if (e.key == 'ArrowLeft') target.a = clampTo(-Math.PI / 4, Math.PI / 4, target.a - stepK);
      else if (e.key == 'ArrowRight') target.a = clampTo(-Math.PI / 4, Math.PI / 4, target.a + stepK);
      else if (e.key == 'ArrowUp') target.e = clampTo(-0.35, 0.45, target.e + stepK);
      else if (e.key == 'ArrowDown') target.e = clampTo(-0.35, 0.45, target.e - stepK);
      else if (ACTIVE && (e.key == 'PageUp' || e.key == 'PageDown')) vertical(e.key == 'PageUp' ? 40 : -40);
      else if (e.key == '+' || e.key == '=') target.d *= 0.9;
      else if (e.key == '-') target.d *= 1.1;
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
    target = clampPose(target);
    return true;
  };

  FREE_POSE = (p) => {
    if (p === null) ACTIVE = false; // playing a recording goes back to the original camera
    if (p) {
      activate();
      POSE = copy(p);
      target = copy(p);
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
  doWork = () => (ACTIVE && !isFilm() ? doWorkV() : doWork0());
  layers = () => (ACTIVE && !isFilm() ? layersV() : layers0());
  step = (dt) => {
    const film = isFilm();
    // the button makes sense only when there is somewhere to go back to
    const hideLabel = film || !ACTIVE || (!distinct(target, initial()) && !distinct(POSE, initial()));
    if (overlay.hidden !== hideLabel) overlay.hidden = hideLabel;
    if (film || !ACTIVE) {
      SHARP_RANGE = 77;
      FREE_DIST = 0;
      step0(dt);
      return;
    }
    if (target.d > maxDist()) target.d = maxDist();
    minP = copy(POSE);
    const d = Math.min(0.05, dt),
      k = 1 - Math.exp(-d * 12);
    let q = matchMedia('(prefers-reduced-motion: reduce)').matches ? copy(target) : between(POSE, target, k),
      blocked = false;
    for (let i = 0; i < 24; i++) {
      const e = eye(look(q)),
        ee = e[0],
        ey = e[1],
        ez = e[2];
      if (obstacle(ee, ey, ez) >= 9 && animalDist(ee, ey, ez) >= 4) break;
      // the place was not found even at the end of the allowed distance: the camera stays where it was
      if (q.d >= maxDist()) {
        q = copy(POSE);
        target = copy(POSE);
        blocked = false;
        break;
      }
      q.d = Math.min(maxDist(), q.d * 1.06);
      blocked = true;
    }
    if (blocked && q.d > target.d) {
      target = copy(target);
      target.d = q.d;
    }
    if (!distinct(q, target)) q = copy(target);
    // it may back off only as far as the finished picture reaches; otherwise undrawn places would gape around it
    // during a cross-fade the previous picture is visible too, so that one decides
    const ready = front && blendT < 1 && front.pose ? front : active;
    if (q.d > POSE.d && ready && ready.pose && !covers(ready.pose, q)) {
      let a = 0,
        b = 1;
      for (let i = 0; i < 7; i++) {
        const t = (a + b) / 2;
        if (covers(ready.pose, between(POSE, q, t))) a = t;
        else b = t;
      }
      q = between(POSE, q, a);
    }
    motionActive = distinct(q, POSE);
    POSE = q;
    // The original camera cannot be seen now and would never reach its target, the pictures of the free camera do not count for it.
    // The game would keep waiting for them and draw at least three parts of the reef in every frame even when the device cannot keep up. So it is at its target right away.
    settleRefs = [0, 0];
    whereTo.x = whereTo.cx = COLUMNS.reduce((a, b) => (Math.abs(b - whereTo.cx) < Math.abs(a - whereTo.cx) ? b : a));
    whereTo.y = whereTo.cy;
    standing = false;
    step0(dt);
    motionActive = distinct(POSE, target) || Boolean(inWork) || blendT < 1;
  };
}
