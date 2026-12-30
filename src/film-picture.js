// ---------- pictures of the reef in the film: drawn right from where the film camera stands, not from the game grid (scheduler.js).
// The grid is made for a view from 79 cm straight at the reef; a close-up from it would be blurred and a view from the side or
// from afar would have undrawn places around the corals. During a move another picture is made in parts and cross-fades with the previous one.
const FILM_FRAME = (() => {
  const film = () => FILM_RUNNING,
    CROSSFADE_S = 0.15, // seconds between two pictures in a move
    LEAD = 0.4; // the picture is drawn for the place where the camera will be when it is finished and faded in
  let active = null, // the finished picture that is visible
    front = null, // the previous one that is being faded from
    blendT = 1,
    blendDuration = CROSSFADE_S,
    inWork = null, // the picture in progress
    light = null, // new light waiting for its picture
    previous = null, // the pose in the last frame, to estimate the speed
    quick = null,
    previousTime = 0;

  // above the surface and in a wide view the whole reef is sharp; otherwise focus is where the camera is
  const sharpness = (p, o) => (p.distance > 60 || DIRECTOR.poseEye(p)[1] > ABOVE_SURFACE_Y - 12 ? 77 : o);
  const copy = (p) => ({ target: [...p.target], azimuth: p.azimuth, height: p.height, distance: p.distance });
  const components = (p) => [...p.target, p.azimuth, p.height, p.distance];
  // can the difference of two poses be seen in the picture? The shift of the eye relative to the distance, the direction of view and the zoom decide
  const differs = (a, b) => {
    const o = DIRECTOR.poseEye(a.pose),
      q = DIRECTOR.poseEye(b.pose),
      d = Math.min(a.pose.distance, b.pose.distance);
    return (
      dist(o, q) > 0.008 * d ||
      Math.abs(a.pose.azimuth - b.pose.azimuth) > 0.012 ||
      Math.abs(a.pose.height - b.pose.height) > 0.012 ||
      Math.abs(a.sharp / b.sharp - 1) > 0.12
    );
  };
  const nowState = () => {
    const p = DIRECTOR.pose();
    return p && { pose: copy(p), sharp: sharpness(p, DIRECTOR.focusing()) };
  };
  const beginIt = (place) => {
    const m = PICTURES.find((o) => o !== active && o !== front);
    if (!m || !place) return null;
    m.hot = false;
    m.key = -1; // the picture does not belong to the game grid
    const s = light;
    return {
      l: s ? s.l : NOW_LIGHT,
      scar: s ? s.scar : SCARS,
      light: s,
      place,
      m,
      K: TILE_ROWS(2),
      k: 0,
      view: null,
      st: false,
    };
  };
  // one part; true = the picture is finished. When the graphics skipped a part (a shader is still compiling), it starts again
  const chunk = (p) => {
    const v0 = gl.omitted || 0;
    withView(p, () => p.K[p.k](p));
    if ((gl.omitted || 0) != v0) {
      p.k = 0;
      p.m.hot = false;
      return false;
    }
    return ++p.k >= p.K.length;
  };
  const finished = (p, cut) => {
    front = cut ? null : active;
    active = p.m;
    active.place = p.place;
    blendT = front ? 0 : 1;
    blendDuration = p.light ? p.light.dur : CROSSFADE_S;
    if (!p.light) return;
    NOW_LIGHT = p.l;
    SCARS = p.scar;
    if (light === p.light) light = null;
  };
  const afresh = () => {
    workNow = CROSSFADE = wanted = null;
    active = front = inWork = light = previous = quick = null;
    blendT = 1;
    for (const m of PICTURES) m.hot = false;
    NOW_LIGHT = { ...Ld, S: [...Ld.S] };
    SCARS = ECO_VIEW.scar;
  };
  // Finishes the picture for the current place of the camera at once. false = the graphics do not have everything ready yet
  const finishDrawing = (cut) => {
    const v0 = gl.omitted || 0;
    inWork = null;
    const p = beginIt(nowState());
    if (!p) return false;
    for (let i = 0; i < 512 && !shadowsStep(p.l); i++) if ((gl.omitted || 0) != v0) return false;
    while (!chunk(p)) if ((gl.omitted || 0) != v0) return false;
    finished(p, cut);
    return true;
  };
  // Hard cut: the first frame of the new shot has to be complete. Light that is just changing goes on smoothly.
  function cut() {
    previous = quick = null;
    if (!PICTURES.length) return true;
    if (Lt < 1) {
      NOW_LIGHT = { ...L, S: [...L.S] };
      light = null;
    } else if (light) {
      NOW_LIGHT = light.l;
      SCARS = light.scar;
      light = null;
    }
    const remaining = Lt < 1 ? Math.max(0.05, (1 - Lt) * DURATION) : 0,
      ok = finishDrawing(true);
    if (remaining) submitDraw(Ld, remaining);
    return ok;
  }

  const basis = { withView, submitDraw, sinceStart, preparing, doWork, layers, visible: seesAt };
  withView = (p, f) => {
    if (!film() || !p.place) return basis.withView(p, f);
    const original = [VP, IVP, EYE, TGX, TGY, OVERSCAN, SHARP_RANGE];
    OVERSCAN = OVERLAP;
    if (!p.view) {
      DIRECTOR.placeCamera(p.place.pose);
      p.view = [VP, IVP, EYE];
    }
    [VP, IVP, EYE] = p.view;
    SHARP_RANGE = p.place.sharp;
    f();
    [VP, IVP, EYE, TGX, TGY, OVERSCAN, SHARP_RANGE] = original;
  };
  seesAt = (...a) => (film() ? seesFromView(...a) : basis.visible(...a));
  submitDraw = (l, dur) => {
    if (!film()) return basis.submitDraw(l, dur);
    light = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0), scar: ECO_VIEW.scar };
  };
  sinceStart = () => (film() ? afresh() : basis.sinceStart());
  preparing = () => {
    if (!film()) return basis.preparing();
    if (!active) finishDrawing(true);
    return false;
  };
  doWork = () => {
    if (!film()) return basis.doWork();
    const n = performance.now(),
      dt = Math.min(0.1, Math.max(0, (n - previousTime) / 1000)),
      place = nowState();
    previousTime = n;
    if (!place) return false;
    const s = components(place.pose);
    // speed of the camera, slightly smoothed
    if (previous && dt > 0.004) quick = s.map((v, i) => lerp(quick ? quick[i] : 0, (v - previous[i]) / dt, 0.4));
    previous = s;
    if (!active) return finishDrawing(true);
    if (blendT < 1) {
      // a slow cross-fade to new light must not delay the move: the camera would leave the place the picture covers
      if (blendDuration > CROSSFADE_S && differs(active.place, place)) blendDuration = CROSSFADE_S;
      blendT = Math.min(1, blendT + dt / blendDuration);
      if (blendT < 1) return true;
      front = null;
    }
    if (!inWork) {
      if (!light && !differs(active.place, place)) return false;
      if (quick) {
        const q = s.map((v, i) => v + quick[i] * LEAD);
        place.pose = { target: q.slice(0, 3), azimuth: q[3], height: q[4], distance: Math.max(8, q[5]) };
      }
      inWork = beginIt(place);
      if (!inWork) return false;
    }
    if (!inWork.st) {
      inWork.st = shadowsStep(inWork.l);
      return true;
    }
    if (chunk(inWork)) {
      finished(inWork, false);
      inWork = null;
    }
    return true;
  };
  layers = () => {
    if (!film()) return basis.layers();
    if (!active) return [];
    return front
      ? [{ a: front, b: active, q: blendT * blendT * (3 - 2 * blendT), al: 1 }]
      : [{ a: active, b: active, q: 0, al: 1 }];
  };
  return { cut, ready: () => !!active };
})();
