// ---------- film camera: pure functions for shots without drawing (#63)
//
// Interface for the free camera (#52) and the film director (#62):
//
//   Units of position (the same as in the free camera and docs/film/shots.json):
//     pose = { target: [x, y, z], azimuth: rad, height: rad, distance: u }
//     (the short form of the free camera works too: { c, a, e, d })
//     eye  = target + d * [sin(a)*cos(e), sin(e), cos(a)*cos(e)]
//
//   Description of a shot:
//     shot = {
//       from, to:                    pose | null   (null in both = above the surface, outOfWater: true)
//       subject:                     string | { id, radius, duration, weight }
//       size:                        'wide' | 'medium' | 'detail' or 'close-up' |
//                                    'large-detail' or 'extreme-close-up' | 'tracking'
//       duration / length / seconds: seconds (default 10)
//       curve / easing:              'smoother' or 'easeInOut' | 'smooth' | 'linear' | 'runUp' or 'easeIn' |
//                                    'easeOutTail' or 'easeOut' | 'sinus' or 'sine' | 'static' or 'hold'
//       focusing / focus:            number | 'target' | 'subject' | 'foreground' | 'backdrop' |
//                                    { from, to, startTime, toTime, curve, units: 's' (default: share of the shot) }
//       speedOfTime / timeSpeed:     number | { from, to, startTime, toTime, curve } | [{ t, speed }]
//       transition:                  { type: 'crossfade' | 'cut' | 'white' | 'black', input, output, color }
//       thirds:                      false | 'auto' | { x, y, power }
//       portrait, landscape:         optional framing for a tall display (aspect < 1) and a wide one (aspect >= 1)
//       clearance:                   smallest distance of the camera from rock and corals (default 9)
//       animalClearance:             smallest distance of the camera from the surface of an animal (default 4)
//       shakiness / shake:           { power, frequencyHz, damping } (always 0 in the reduced motion mode)
//       fitAspect:                   true → on a narrow display it moves farther away so that the subject fits
//     }
//
//   Context of a frame (everything is optional):
//     context = {
//       aspect:               width / height of the display (default 16 / 9)
//       reducedMotion:        prefers-reduced-motion (true → moves turn into calm cross-fades)
//       clearance:            (x, y, z) => distance from rock and corals (the same as clearance in life.js)
//       animals:              [{ p: [x, y, z], r }] animals in the way
//       subject:              { pos: [x, y, z], direction: [x, y, z], radius } |
//                             (t) => ({ pos, direction, radius })
//       followState:          state from filmFollowStep() for O(1) smooth following without allocation
//       foreground, backdrop: number (distance) or [x, y, z] for a refocus
//       safeZone:             { above, below, left, right } as a share of half the width/height (for Safari and subtitles)
//       checkOutlook:         true → also watches the gap between the eye and the target
//       reserve:              zone of soft avoiding of obstacles before the hard limit (default 4)
//     }
//
//   Main call:
//     const state = filmShot(shot, time, context, optionalOutput);
//     -> {
//          eye: [x, y, z],          // position of the camera in the world
//          target: [x, y, z],       // point the camera aims at (already moved to the thirds)
//          direction: [x, y, z],    // unit direction of view
//          pose: { c, a, e, d },    // ready for the free camera (#52)
//          azimuth, height, distance,
//          angle,                   // vertical field of view in radians by the aspect ratio
//          focusing,                // focus distance for uOs in tiles.js
//          speedOfTime,             // multiplier of the time step (slow motion / time-lapse)
//          crossfade,               // 0..1 visibility of the current picture
//          cut,                     // 'crossfade' | 'cut' | 'white' | 'black'
//          fadeThroughColor,        // [r, g, b] or null (an ordinary cross-fade of two pictures)
//          calmPhase,               // 'from' | 'to' | null (for moves in the reduced motion mode)
//          reducedMotion,           // true when reduced motion is on
//          outOfWater,              // true for shots with from: null, to: null (#66)
//          shakiness,               // applied size of the shake (0 in the reduced motion mode)
//          safe,                    // true when the camera kept its clearance from obstacles
//          cameraClearance,         // measured clearance (Infinity without the clearance function)
//          thirdsShift: [sx, sy],   // real shift of the subject in the picture (-1..1)
//          time, duration, t, u,
//        }
//
//   Other public functions:
//     filmNewOutput()                                      // preallocated object for 60 frames/s without GC
//     filmNewState()                                       // preallocated state for following an animal
//     filmFollowStep(state, pos, direction, dt, choices, targetState) // smooth following even on a sharp turn
//     filmAngle(aspect)                                    // vertical field of view (the same as in free-camera.js)
//     filmEye(pose, target)                                // position of the eye from spherical coordinates
//     filmDistanceForSize(radius, size, aspect, choices)   // distance by the size of the shot
//     filmFrameRect(targetSubject, eye, angle, aspect, swimDirection, choices, output) // moves the target to the thirds with space ahead
//     filmCameraClearance(eye, clearanceFn, animals, minAnimalGap) // combined clearance from rock, corals and animals
//     filmAvoidObstacles(eye, target, clearanceFn, animals, minClearance, choices, output)
//     filmFocus(spec, time, duration, distTarget, distSubject, context) // focus distance and refocus
//     filmTimeSpeed(spec, time, duration)                  // slow motion, time-lapse, key points
//     filmTransition(spec, time, duration, reducedMotion, isShift, output) // cross-fade, hard cut, white, reduced motion
//     filmFilmTime(shot, time, stepCount)                  // converts real time to film time
//     filmPrewarm(shots, totalTime, lead, context)         // target for preparing tiles before a cut
//     filmFromScript(raw)                                  // converts an item of docs/film/shots.json
//
//   This file draws nothing, changes no global state and does not connect the live camera.

const FILMCAM_TEXTS = {
  cs: {
    sizesOf: {
      wide: 'Celek',
      medium: 'Střední záběr',
      detail: 'Detail',
      'large-detail': 'Velký detail',
      tracking: 'Sledovací záběr',
    },
    transitions: {
      crossfade: 'Prolnutí',
      cut: 'Střih',
      white: 'Prolnutí do bílé',
      black: 'Zatmění',
    },
  },
  en: {
    sizesOf: {
      wide: 'Wide shot',
      medium: 'Medium shot',
      detail: 'Close-up',
      'large-detail': 'Extreme close-up',
      tracking: 'Tracking shot',
    },
    transitions: {
      crossfade: 'Cross-fade',
      cut: 'Hard cut',
      white: 'Fade to white',
      black: 'Fade to black',
    },
  },
};

const FILM_CONST = {
  near: 8,
  far: 2200,
  minClearance: 9,
  minAnimalClearance: 4,
  reserve: 4,
  defaultLength: 10,
  defaultInput: 0.8,
  defaultOutput: 0.8,
  calmFade: 0.7,
  calmCut: 0.45,
  lead: 2.0,
  minDist: 4,
  maxDist: 600,
  maxHeight: 1.48,
  maxTimeSpeed: 60,
  stiffnessPos: 3.8,
  stiffnessDir: 1.6,
  defaultAspect: 16 / 9,
};

// Share of the height and width of the shot that the subject should take (diameter / body)
const FILM_SIZES = {
  wide: { key: 'wide', ratioH: 0.18, ratioW: 0.22, leadRoom: 0.24, minClearance: 14 },
  medium: { key: 'medium', ratioH: 0.34, ratioW: 0.38, leadRoom: 0.32, minClearance: 9 },
  detail: { key: 'detail', ratioH: 0.56, ratioW: 0.54, leadRoom: 0.28, minClearance: 6 },
  'large-detail': { key: 'large-detail', ratioH: 0.72, ratioW: 0.68, leadRoom: 0.2, minClearance: 4.5 },
  tracking: { key: 'tracking', ratioH: 0.3, ratioW: 0.34, leadRoom: 0.36, minClearance: 8 },
};
const FILM_SIZES_ALIAS = {
  wide: 'wide',
  medium: 'medium',
  'close-up': 'detail',
  closeup: 'detail',
  'extreme-close-up': 'large-detail',
  tracking: 'tracking',
};

const FILM_CURVES = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  smoother: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  runUp: (t) => t * t * t,
  easeOutTail: (t) => {
    const q = 1 - t;
    return 1 - q * q * q;
  },
  sinus: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  static: () => 0,
};
// The ends of a shot must have zero speed and acceleration. Curves that do not meet this themselves
// (linear, run-up, ease-out) are therefore softened; their shape stays in the middle.
const filmSmooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
const filmCameraCurve = (curve, t) => {
  if (curve === FILM_CURVES.linear || curve === FILM_CURVES.runUp) return filmSmooth(t);
  if (curve === FILM_CURVES.easeOutTail) return curve(t) * filmSmooth(t);
  return curve(t);
};
const FILM_CURVES_ALIAS = {
  linear: 'linear',
  smooth: 'smooth',
  easeInOut: 'smoother',
  easeIn: 'runUp',
  easeOut: 'easeOutTail',
  sine: 'sinus',
  hold: 'static',
};

const FILM_TRANSITIONS_ALIAS = {
  crossfade: 'crossfade',
  fade: 'crossfade',
  cut: 'cut',
  hard: 'cut',
  white: 'white',
  black: 'black',
};

// Internal helpers without allocations on the hot path
const filmClamp = (a, b, x) => (x < a ? a : x > b ? b : x);
const filmSize = (name) => {
  if (!name) return FILM_SIZES.medium;
  const k = FILM_SIZES_ALIAS[name] || name;
  return FILM_SIZES[k] || FILM_SIZES.medium;
};
const filmCurve = (name) => {
  if (typeof name === 'function') return name;
  const k = FILM_CURVES_ALIAS[name] || name;
  return FILM_CURVES[k] || FILM_CURVES.smoother;
};
const filmTransitionType = (name) => {
  if (!name) return 'crossfade';
  return FILM_TRANSITIONS_ALIAS[name] || (name === 'cut' || name === 'white' || name === 'black' ? name : 'crossfade');
};
const filmNorm3 = (x, y, z, out) => {
  const l = Math.hypot(x, y, z);
  if (l > 1e-8) {
    out[0] = x / l;
    out[1] = y / l;
    out[2] = z / l;
  } else {
    out[0] = 0;
    out[1] = 0;
    out[2] = -1;
  }
  return out;
};
const filmCross3 = (ax, ay, az, bx, by, bz, out) => {
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
};
const filmAngleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// A critically damped spring for one component (an analytic step, no overshoot, independent of dt)
const filmSpring1 = (x, v, target, w, dt, out) => {
  const e = Math.exp(-w * dt);
  const dx = x - target;
  const tmp = (v + w * dx) * dt;
  out[0] = target + (dx + tmp) * e;
  out[1] = (v - w * tmp) * e;
};

// Working registers for pure internal computations without allocations
const FILM_TMP_POSE_A = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_POSE_B = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_POSE_M = { c: [0, 0, 0], a: 0, e: 0, d: 79 };
const FILM_TMP_EYE = [0, 0, 0];
const FILM_TMP_TARGET = [0, 0, 0];
const FILM_TMP_DIR = [0, 0, -1];
const FILM_TMP_RIGHT = [1, 0, 0];
const FILM_TMP_UP = [0, 1, 0];
const FILM_TMP_GRAD = [0, 0, 0];
const FILM_TMP_ESCAPE = [0, 0, 1];
const FILM_TMP_BACK = [0, 0, 1];
const FILM_TMP_P2 = [0, 0];
const FILM_TMP_STATE = { pos: [0, 0, 0], viewPos: [0, 0, 0], direction: [1, 0, 0], viewVec: [0, 0, 0], hasState: false };
const FILM_TMP_FRAMING = { target: [0, 0, 0], shift: [0, 0] };
const FILM_TMP_TRANSITION = { crossfade: 1, cut: 'crossfade', color: null, calmPhase: null, input: 0.8, output: 0.8 };
const FILM_TMP_AVOID = { eye: [0, 0, 0], safe: true, clearance: Infinity, shifted: false };
const FILM_TMP_SUBJECT = { pos: [0, 0, 0], direction: [1, 0, 0], radius: 2 };
const FILM_TMP_FRAMING_OPTS = { thirds: 'auto', size: 'medium', safeZone: null };
const FILM_TMP_AVOID_OPTS = { animalClearance: FILM_CONST.minAnimalClearance, reserve: FILM_CONST.reserve, checkOutlook: false };
const FILM_TMP_FOCUS_CTX = { foreground: undefined, backdrop: undefined, eye: null };
const FILM_ZONE_PORTRAIT = { above: 0.18, below: 0.34, left: 0.08, right: 0.08 };
const FILM_ZONE_LANDSCAPE = { above: 0.12, below: 0.24, left: 0.06, right: 0.06 };
const FILM_TMP_ZONE = { above: 0.12, below: 0.24, left: 0.06, right: 0.06 };
const FILM_TMP_COLOR_WHITE = [1, 1, 1];
const FILM_TMP_COLOR_BLACK = [0, 0, 0];

// ---------- basic camera geometry (the same as in free-camera.js)
function filmAngle(aspect) {
  const a = aspect > 0 ? aspect : FILM_CONST.defaultAspect;
  return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
}

function filmEye(pose, target) {
  const out = target || [0, 0, 0];
  const c = pose.c || pose.target;
  const a = pose.a !== undefined ? pose.a : pose.azimuth || 0;
  const e = pose.e !== undefined ? pose.e : pose.height || 0;
  const d = pose.d !== undefined ? pose.d : pose.distance !== undefined ? pose.distance : 79;
  const ce = Math.cos(e);
  out[0] = c[0] + d * Math.sin(a) * ce;
  out[1] = c[1] + d * Math.sin(e);
  out[2] = c[2] + d * Math.cos(a) * ce;
  return out;
}

function filmNormPose(p, target) {
  if (!p) return null;
  const out = target || { c: [0, 0, 0], a: 0, e: 0, d: 79 };
  const c = p.c || p.target || [0, 0, 0];
  out.c[0] = c[0];
  out.c[1] = c[1];
  out.c[2] = c[2];
  out.a = p.a !== undefined ? p.a : p.azimuth || 0;
  out.e = filmClamp(-FILM_CONST.maxHeight, FILM_CONST.maxHeight, p.e !== undefined ? p.e : p.height || 0);
  out.d = filmClamp(
    FILM_CONST.minDist,
    FILM_CONST.maxDist,
    p.d !== undefined ? p.d : p.distance !== undefined ? p.distance : 79,
  );
  return out;
}

function filmMixPose(a, b, u, target) {
  const out = target || { c: [0, 0, 0], a: 0, e: 0, d: 79 };
  out.c[0] = a.c[0] + (b.c[0] - a.c[0]) * u;
  out.c[1] = a.c[1] + (b.c[1] - a.c[1]) * u;
  out.c[2] = a.c[2] + (b.c[2] - a.c[2]) * u;
  out.a = a.a + filmAngleDiff(a.a, b.a) * u;
  out.e = a.e + (b.e - a.e) * u;
  // Logarithmic interpolation of the distance keeps the apparent speed of approach even
  out.d = a.d * Math.pow(Math.max(1e-3, b.d) / Math.max(1e-3, a.d), u);
  return out;
}

function filmPoseDiff(a, b) {
  if (!a || !b) return 0;
  const dc = Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2]);
  const da = Math.abs(filmAngleDiff(a.a, b.a));
  const de = Math.abs(a.e - b.e);
  const dd = Math.abs(Math.log(Math.max(1e-3, a.d) / Math.max(1e-3, b.d)));
  return Math.max(dc / 2, da / 0.04, de / 0.04, dd / 0.06);
}

// ---------- preallocated structures (no new objects in every frame)
function filmNewOutput() {
  return {
    eye: [0, 0, 0],
    target: [0, 0, 0],
    direction: [0, 0, -1],
    pose: { c: [0, 0, 0], a: 0, e: 0, d: 79 },
    azimuth: 0,
    height: 0,
    distance: 79,
    angle: 0.5,
    focusing: 79,
    speedOfTime: 1,
    crossfade: 1,
    cut: 'crossfade',
    fadeThroughColor: null,
    calmPhase: null,
    reducedMotion: false,
    outOfWater: false,
    shakiness: 0,
    safe: true,
    cameraClearance: Infinity,
    thirdsShift: [0, 0],
    time: 0,
    duration: FILM_CONST.defaultLength,
    t: 0,
    u: 0,
  };
}

function filmNewState() {
  return {
    pos: [0, 0, 0],
    viewPos: [0, 0, 0],
    direction: [1, 0, 0],
    viewVec: [0, 0, 0],
    hasState: false,
  };
}

// ---------- smooth following of an animal that turns sharply
function filmFollowStep(state, pos, direction, dt, choices, targetState) {
  const out = targetState || filmNewState();
  const wPos = (choices && choices.stiffnessPos) || FILM_CONST.stiffnessPos;
  const windDir = (choices && choices.stiffnessDir) || FILM_CONST.stiffnessDir;

  const sm = direction && Math.hypot(direction[0], direction[1], direction[2]) > 1e-6 ? direction : null;
  if (!state || !state.hasState || dt <= 0) {
    out.pos[0] = pos[0];
    out.pos[1] = pos[1];
    out.pos[2] = pos[2];
    out.viewPos[0] = 0;
    out.viewPos[1] = 0;
    out.viewPos[2] = 0;
    if (sm) {
      const l = Math.hypot(sm[0], sm[1], sm[2]);
      out.direction[0] = sm[0] / l;
      out.direction[1] = sm[1] / l;
      out.direction[2] = sm[2] / l;
    } else if (state && state.hasState) {
      out.direction[0] = state.direction[0];
      out.direction[1] = state.direction[1];
      out.direction[2] = state.direction[2];
    } else {
      out.direction[0] = 1;
      out.direction[1] = 0;
      out.direction[2] = 0;
    }
    out.viewVec[0] = 0;
    out.viewVec[1] = 0;
    out.viewVec[2] = 0;
    out.hasState = true;
    return out;
  }

  const d = Math.min(0.25, dt);
  for (let i = 0; i < 3; i++) {
    filmSpring1(state.pos[i], state.viewPos[i], pos[i], wPos, d, FILM_TMP_P2);
    out.pos[i] = FILM_TMP_P2[0];
    out.viewPos[i] = FILM_TMP_P2[1];
  }
  if (sm) {
    const l = Math.hypot(sm[0], sm[1], sm[2]);
    // The direction is damped together with its length: on a 180° turn the lead room passes calmly through the middle without a jerk
    for (let i = 0; i < 3; i++) {
      filmSpring1(state.direction[i], state.viewVec[i], sm[i] / l, windDir, d, FILM_TMP_P2);
      out.direction[i] = FILM_TMP_P2[0];
      out.viewVec[i] = FILM_TMP_P2[1];
    }
  } else {
    for (let i = 0; i < 3; i++) {
      out.direction[i] = state.direction[i];
      out.viewVec[i] = state.viewVec[i];
    }
  }
  out.hasState = true;
  return out;
}

// A pure deterministic estimate of the smoothed following at any time t from a trajectory (t) => { pos, direction }
function filmFollowPath(fn, t, choices, out) {
  const res = out || filmNewState();
  const window = (choices && choices.trackingWindow) || 5.0;
  const step = 1 / 30;
  const start = Math.max(0, t - window);
  const p0 = fn(start);
  filmFollowStep(null, p0.pos, p0.direction, 0, choices, res);
  if (t <= start) return res;
  let ct = start;
  while (ct < t - 1e-6) {
    const dt = Math.min(step, t - ct);
    ct += dt;
    const p = fn(ct);
    filmFollowStep(res, p.pos, p.direction, dt, choices, res);
  }
  return res;
}

// ---------- shot size and framing to thirds (portrait and landscape without black bars)
function filmDistanceForSize(radius, size, aspect, choices) {
  const v = filmSize(size);
  const a = aspect > 0 ? aspect : FILM_CONST.defaultAspect;
  const angle = filmAngle(a);
  const tgy = Math.tan(angle * 0.5);
  const tgx = tgy * a;
  const r = Math.max(0.5, radius || 2);
  const ratioH = (choices && choices.ratioH) || v.ratioH;
  const ratioW = (choices && choices.ratioW) || v.ratioW;
  const dH = r / (ratioH * tgy);
  const dW = r / (ratioW * tgx);
  return filmClamp(FILM_CONST.minDist, FILM_CONST.maxDist, Math.max(dH, dW));
}

function filmSafeZone(aspect, custom) {
  // Default margins for the Safari bars and subtitles (without black bars)
  const z = aspect < 1 ? FILM_ZONE_PORTRAIT : FILM_ZONE_LANDSCAPE;
  if (!custom) return z;
  FILM_TMP_ZONE.above = custom.above !== undefined ? custom.above : z.above;
  FILM_TMP_ZONE.below = custom.below !== undefined ? custom.below : z.below;
  FILM_TMP_ZONE.left = custom.left !== undefined ? custom.left : z.left;
  FILM_TMP_ZONE.right = custom.right !== undefined ? custom.right : z.right;
  return FILM_TMP_ZONE;
}

function filmFrameRect(targetSubject, eye, angle, aspect, swimDirection, choices, output) {
  const out = output || { target: [0, 0, 0], shift: [0, 0] };
  const a = aspect > 0 ? aspect : FILM_CONST.defaultAspect;
  const portrait = a < 1;
  const opts = choices || {};
  const thirds = opts.thirds;

  const dx = targetSubject[0] - eye[0];
  const dy = targetSubject[1] - eye[1];
  const dz = targetSubject[2] - eye[2];
  const d = Math.hypot(dx, dy, dz) || 1;

  if (thirds === false) {
    out.target[0] = targetSubject[0];
    out.target[1] = targetSubject[1];
    out.target[2] = targetSubject[2];
    out.shift[0] = 0;
    out.shift[1] = 0;
    return out;
  }

  filmNorm3(dx, dy, dz, FILM_TMP_DIR);
  const upRef = Math.abs(FILM_TMP_DIR[1]) > 0.98;
  filmCross3(
    FILM_TMP_DIR[0],
    FILM_TMP_DIR[1],
    FILM_TMP_DIR[2],
    0,
    upRef ? 0 : 1,
    upRef ? 1 : 0,
    FILM_TMP_RIGHT,
  );
  filmNorm3(FILM_TMP_RIGHT[0], FILM_TMP_RIGHT[1], FILM_TMP_RIGHT[2], FILM_TMP_RIGHT);
  filmCross3(
    FILM_TMP_RIGHT[0],
    FILM_TMP_RIGHT[1],
    FILM_TMP_RIGHT[2],
    FILM_TMP_DIR[0],
    FILM_TMP_DIR[1],
    FILM_TMP_DIR[2],
    FILM_TMP_UP,
  );

  const z = filmSafeZone(a, opts.safeZone);
  const v = filmSize(opts.size);
  let sx = 0;
  let sy = (z.below - z.above) * 0.5;

  if (thirds && typeof thirds === 'object' && (thirds.x !== undefined || thirds.y !== undefined)) {
    if (thirds.x !== undefined) sx = thirds.x;
    if (thirds.y !== undefined) sy = thirds.y;
  } else if (swimDirection) {
    // Projection of the swimming direction to the screen axes: the subject goes to the opposite third to have free space ahead
    const vx =
      swimDirection[0] * FILM_TMP_RIGHT[0] + swimDirection[1] * FILM_TMP_RIGHT[1] + swimDirection[2] * FILM_TMP_RIGHT[2];
    const vy =
      swimDirection[0] * FILM_TMP_UP[0] + swimDirection[1] * FILM_TMP_UP[1] + swimDirection[2] * FILM_TMP_UP[2];
    const power =
      (thirds && typeof thirds === 'object' && thirds.power !== undefined ? thirds.power : 1) *
      (v.leadRoom / 0.32);
    // A full third (1/3) in landscape; a gentler one in portrait, so that the body does not disappear over the narrower edge
    const maxX = portrait ? Math.min(0.26, 0.08 + 0.25 * a) : 1 / 3;
    const maxY = portrait ? 0.22 : 0.16;
    sx = filmClamp(-maxX, maxX, -vx * maxX * power);
    sy = sy + filmClamp(-maxY, maxY, -vy * maxY * power);
  }

  // Keep the subject inside the safe zone outside the Safari controls and subtitles
  const marginReserve = 0.18;
  sx = filmClamp(-1 + z.left + marginReserve, 1 - z.right - marginReserve, sx);
  sy = filmClamp(-1 + z.below + marginReserve, 1 - z.above - marginReserve, sy);

  const tgy = Math.tan(angle * 0.5);
  const tgx = tgy * a;
  const W = d * tgx;
  const H = d * tgy;

  // Moving the target the opposite way puts the subject exactly at the screen coordinates (sx, sy)
  out.target[0] = targetSubject[0] - FILM_TMP_RIGHT[0] * (sx * W) - FILM_TMP_UP[0] * (sy * H);
  out.target[1] = targetSubject[1] - FILM_TMP_RIGHT[1] * (sx * W) - FILM_TMP_UP[1] * (sy * H);
  out.target[2] = targetSubject[2] - FILM_TMP_RIGHT[2] * (sx * W) - FILM_TMP_UP[2] * (sy * H);
  out.shift[0] = sx;
  out.shift[1] = sy;
  return out;
}

// ---------- avoiding rock, corals and animals
function filmCameraClearance(eye, clearanceFn, animals, minAnimalGap) {
  let d = clearanceFn ? clearanceFn(eye[0], eye[1], eye[2]) : Infinity;
  if (animals && animals.length) {
    const shiftZ = minAnimalGap || 0;
    for (let i = 0; i < animals.length; i++) {
      const z = animals[i];
      const p = z.p || z;
      const px = p[0] !== undefined ? p[0] : z.x || 0;
      const py = p[1] !== undefined ? p[1] : z.y || 0;
      const pz = p[2] !== undefined ? p[2] : z.z || 0;
      const r = (z.r !== undefined ? z.r : z.len ? z.len * 0.6 : 1.5) + shiftZ;
      const dz = Math.hypot(eye[0] - px, eye[1] - py, eye[2] - pz) - r;
      if (dz < d) d = dz;
    }
  }
  return d;
}

function filmCameraGrad(eye, clearanceFn, animals, shiftZ, out) {
  const e = 1.5;
  const x = eye[0],
    y = eye[1],
    z = eye[2];
  const dpx = filmCameraClearance([x + e, y, z], clearanceFn, animals, shiftZ);
  const dmx = filmCameraClearance([x - e, y, z], clearanceFn, animals, shiftZ);
  const dpy = filmCameraClearance([x, y + e, z], clearanceFn, animals, shiftZ);
  const dmy = filmCameraClearance([x, y - e, z], clearanceFn, animals, shiftZ);
  const dpz = filmCameraClearance([x, y, z + e], clearanceFn, animals, shiftZ);
  const dmz = filmCameraClearance([x, y, z - e], clearanceFn, animals, shiftZ);
  const gx = dpx - dmx,
    gy = dpy - dmy,
    gz = dpz - dmz;
  const l = Math.hypot(gx, gy, gz);
  if (l > 1e-6) {
    out[0] = gx / l;
    out[1] = gy / l;
    out[2] = gz / l;
    return true;
  }
  return false;
}

function filmAvoidObstacles(eye, target, clearanceFn, animals, minClearance, choices, output) {
  const out = output || { eye: [0, 0, 0], safe: true, clearance: Infinity, shifted: false };
  out.eye[0] = eye[0];
  out.eye[1] = eye[1];
  out.eye[2] = eye[2];
  out.shifted = false;

  if (!clearanceFn && (!animals || !animals.length)) {
    out.safe = true;
    out.clearance = Infinity;
    return out;
  }

  const mClearance = minClearance !== undefined ? minClearance : FILM_CONST.minClearance;
  const mAnimal = choices && choices.animalClearance !== undefined ? choices.animalClearance : FILM_CONST.minAnimalClearance;
  const reserve = choices && choices.reserve !== undefined ? choices.reserve : FILM_CONST.reserve;
  // Converting the animal threshold to a common clearance: surfDist - shiftZ >= mClearance <=> surfDist >= mAnimal
  const shiftZ = mAnimal - mClearance;

  let cur = filmCameraClearance(out.eye, clearanceFn, animals, shiftZ);
  if (cur >= mClearance + reserve && !(choices && choices.checkOutlook)) {
    out.safe = true;
    out.clearance = cur;
    return out;
  }

  filmNorm3(out.eye[0] - target[0], out.eye[1] - target[1], out.eye[2] - target[2], FILM_TMP_BACK);

  // A soft early dodge in the reserve band prevents jumps when passing closely around the rock
  if (cur >= mClearance && cur < mClearance + reserve && reserve > 0) {
    const q = 1 - (cur - mClearance) / reserve;
    const power = q * q * reserve * 0.45;
    if (filmCameraGrad(out.eye, clearanceFn, animals, shiftZ, FILM_TMP_GRAD)) {
      filmNorm3(
        FILM_TMP_GRAD[0] * 0.75 + FILM_TMP_BACK[0] * 0.45,
        FILM_TMP_GRAD[1] * 0.75 + FILM_TMP_BACK[1] * 0.45,
        FILM_TMP_GRAD[2] * 0.75 + FILM_TMP_BACK[2] * 0.45,
        FILM_TMP_ESCAPE,
      );
      const px = out.eye[0] + FILM_TMP_ESCAPE[0] * power;
      const py = out.eye[1] + FILM_TMP_ESCAPE[1] * power;
      const pz = out.eye[2] + FILM_TMP_ESCAPE[2] * power;
      const isNew = filmCameraClearance([px, py, pz], clearanceFn, animals, shiftZ);
      if (isNew > cur) {
        out.eye[0] = px;
        out.eye[1] = py;
        out.eye[2] = pz;
        cur = isNew;
        out.shifted = true;
      }
    }
  }

  // A hard push out of the obstacle, so that the camera never passes through rock, coral or an animal
  for (let i = 0; i < 36 && cur < mClearance; i++) {
    const hasGrad = filmCameraGrad(out.eye, clearanceFn, animals, shiftZ, FILM_TMP_GRAD);
    if (hasGrad) {
      filmNorm3(
        FILM_TMP_GRAD[0] * 0.8 + FILM_TMP_BACK[0] * 0.4,
        FILM_TMP_GRAD[1] * 0.8 + FILM_TMP_BACK[1] * 0.4,
        FILM_TMP_GRAD[2] * 0.8 + FILM_TMP_BACK[2] * 0.4,
        FILM_TMP_ESCAPE,
      );
    } else {
      FILM_TMP_ESCAPE[0] = FILM_TMP_BACK[0];
      FILM_TMP_ESCAPE[1] = FILM_TMP_BACK[1];
      FILM_TMP_ESCAPE[2] = FILM_TMP_BACK[2];
    }
    const step = Math.max(0.6, (mClearance - cur) * 1.15);
    out.eye[0] += FILM_TMP_ESCAPE[0] * step;
    out.eye[1] += FILM_TMP_ESCAPE[1] * step;
    out.eye[2] += FILM_TMP_ESCAPE[2] * step;
    out.shifted = true;
    const isNew = filmCameraClearance(out.eye, clearanceFn, animals, shiftZ);
    if (isNew <= cur + 0.05) {
      // A saddle or narrow gap between two obstacles: find the best free direction to the side or up
      const rStep = Math.max(2.5, (mClearance - cur) * 1.25);
      const bx = out.eye[0] - FILM_TMP_ESCAPE[0] * step;
      const by = out.eye[1] - FILM_TMP_ESCAPE[1] * step;
      const bz = out.eye[2] - FILM_TMP_ESCAPE[2] * step;
      let bestD = cur;
      let bestX = bx,
        bestY = by,
        bestZ = bz;
      for (let k = 0; k < 6; k++) {
        const sx = k === 1 ? 1 : k === 2 ? -1 : 0;
        const sy = k === 0 ? 1 : k === 4 ? -1 : 0;
        const sz = k === 3 ? 1 : k === 5 ? -1 : 0;
        const tx = bx + sx * rStep;
        const ty = by + sy * rStep;
        const tz = bz + sz * rStep;
        const td = filmCameraClearance([tx, ty, tz], clearanceFn, animals, shiftZ);
        if (td > bestD) {
          bestD = td;
          bestX = tx;
          bestY = ty;
          bestZ = tz;
        }
      }
      if (bestD > cur + 0.01) {
        out.eye[0] = bestX;
        out.eye[1] = bestY;
        out.eye[2] = bestZ;
        cur = bestD;
      } else {
        out.eye[0] = bx;
        out.eye[1] = by;
        out.eye[2] = bz + rStep;
        cur = filmCameraClearance(out.eye, clearanceFn, animals, shiftZ);
      }
    } else {
      cur = isNew;
    }
  }

  // An optional check of the direct view: when rock stands between the eye and the target, try to pull closer to the target
  if (choices && choices.checkOutlook && clearanceFn) {
    const vx = target[0] - out.eye[0],
      vy = target[1] - out.eye[1],
      vz = target[2] - out.eye[2];
    const dist = Math.hypot(vx, vy, vz);
    let block = -1;
    for (let s = 2; s < dist - 4; s += 2) {
      const f = s / dist;
      const d = clearanceFn(out.eye[0] + vx * f, out.eye[1] + vy * f, out.eye[2] + vz * f);
      if (d < 1.5) block = f;
    }
    if (block > 0 && block < 0.85) {
      const f = Math.min(0.85, block + 3 / Math.max(1, dist));
      const nx = out.eye[0] + vx * f;
      const ny = out.eye[1] + vy * f;
      const nz = out.eye[2] + vz * f;
      const nd = filmCameraClearance([nx, ny, nz], clearanceFn, animals, shiftZ);
      if (nd >= mClearance * 0.7) {
        out.eye[0] = nx;
        out.eye[1] = ny;
        out.eye[2] = nz;
        cur = nd;
        out.shifted = true;
      }
    }
  }

  out.clearance = cur;
  out.safe = cur >= mClearance - 0.05;
  return out;
}

// ---------- focusing and refocusing (optically even through the inverse distance)
function filmFocusValue(value, distTarget, distSubject, context) {
  if (typeof value === 'number' && isFinite(value)) {
    return filmClamp(FILM_CONST.near, FILM_CONST.far, value);
  }
  if (value === 'subject') {
    return filmClamp(FILM_CONST.near, FILM_CONST.far, distSubject !== undefined ? distSubject : distTarget);
  }
  if (value === 'foreground') {
    const p = context && context.foreground;
    if (typeof p === 'number' && isFinite(p)) return filmClamp(FILM_CONST.near, FILM_CONST.far, p);
    if (p && p.length === 3 && context.eye) {
      return filmClamp(FILM_CONST.near, FILM_CONST.far, Math.hypot(p[0] - context.eye[0], p[1] - context.eye[1], p[2] - context.eye[2]));
    }
    return filmClamp(FILM_CONST.near, FILM_CONST.far, distTarget * 0.45);
  }
  if (value === 'backdrop' || value === 'background') {
    const p = context && context.backdrop;
    if (typeof p === 'number' && isFinite(p)) return filmClamp(FILM_CONST.near, FILM_CONST.far, p);
    if (p && p.length === 3 && context.eye) {
      return filmClamp(FILM_CONST.near, FILM_CONST.far, Math.hypot(p[0] - context.eye[0], p[1] - context.eye[1], p[2] - context.eye[2]));
    }
    return filmClamp(FILM_CONST.near, FILM_CONST.far, distTarget * 1.6);
  }
  return filmClamp(FILM_CONST.near, FILM_CONST.far, distTarget);
}

function filmFocus(spec, time, duration, distTarget, distSubject, context) {
  if (spec === undefined || spec === null || spec === 'target') {
    return filmClamp(FILM_CONST.near, FILM_CONST.far, distTarget);
  }
  if (typeof spec !== 'object') {
    return filmFocusValue(spec, distTarget, distSubject, context);
  }
  const from = spec.from !== undefined ? spec.from : 'target';
  const whereTo = spec.to !== undefined ? spec.to : 'subject';
  const vSec = spec.units === 's';
  const fromTime = spec.startTime !== undefined ? spec.startTime : spec.start !== undefined ? spec.start : 0;
  const endTime = spec.toTime !== undefined ? spec.toTime : spec.end !== undefined ? spec.end : vSec ? duration : 1;
  const t = vSec ? time : duration > 0 ? time / duration : 0;
  const q = endTime > fromTime ? filmClamp(0, 1, (t - fromTime) / (endTime - fromTime)) : t >= fromTime ? 1 : 0;
  const u = filmCameraCurve(filmCurve(spec.curve || spec.easing || 'smoother'), q);
  const d0 = filmFocusValue(from, distTarget, distSubject, context);
  const d1 = filmFocusValue(whereTo, distTarget, distSubject, context);
  // The inverse distance (dioptre) gives a smooth optical refocus like on a lens
  const invD = (1 / d0) + (1 / d1 - 1 / d0) * u;
  return filmClamp(FILM_CONST.near, FILM_CONST.far, invD > 1e-6 ? 1 / invD : d1);
}

// ---------- speed of time (slowing down an attack, time-lapse of a sunset)
function filmTimeSpeed(spec, time, duration) {
  if (spec === undefined || spec === null) return 1;
  if (typeof spec === 'number' && isFinite(spec)) {
    return filmClamp(0, FILM_CONST.maxTimeSpeed, spec);
  }
  if (Array.isArray(spec) && spec.length > 0) {
    const t = duration > 0 ? filmClamp(0, 1, time / duration) : 0;
    const value = (k) => (k.speed !== undefined ? k.speed : 1);
    const pos = (k) => (k.t !== undefined ? k.t : k.time !== undefined ? k.time / Math.max(1e-3, duration) : 0);
    if (t <= pos(spec[0])) return filmClamp(0, FILM_CONST.maxTimeSpeed, value(spec[0]));
    for (let i = 0; i < spec.length - 1; i++) {
      const a = spec[i],
        b = spec[i + 1];
      const ta = pos(a),
        tb = pos(b);
      if (t <= tb) {
        const q = tb > ta ? (t - ta) / (tb - ta) : 1;
        const u = filmCurve(b.curve || b.easing || 'smooth')(q);
        return filmClamp(0, FILM_CONST.maxTimeSpeed, value(a) + (value(b) - value(a)) * u);
      }
    }
    return filmClamp(0, FILM_CONST.maxTimeSpeed, value(spec[spec.length - 1]));
  }
  if (typeof spec === 'object') {
    const from = spec.from !== undefined ? spec.from : 1;
    const whereTo = spec.to !== undefined ? spec.to : from;
    const t = duration > 0 ? filmClamp(0, 1, time / duration) : 0;
    const fromTime = spec.startTime !== undefined ? spec.startTime : spec.start !== undefined ? spec.start : 0;
    const endTime = spec.toTime !== undefined ? spec.toTime : spec.end !== undefined ? spec.end : 1;
    const q = endTime > fromTime ? filmClamp(0, 1, (t - fromTime) / (endTime - fromTime)) : t >= fromTime ? 1 : 0;
    const u = filmCurve(spec.curve || spec.easing || 'smooth')(q);
    return filmClamp(0, FILM_CONST.maxTimeSpeed, from + (whereTo - from) * u);
  }
  return 1;
}

// Numerical integration of simulated time inside a shot (e.g. for strikes in slow motion)
function filmFilmTime(shot, time, stepCount) {
  const duration = shot.duration || shot.length || shot.seconds || FILM_CONST.defaultLength;
  const spec = shot.speedOfTime !== undefined ? shot.speedOfTime : shot.timeSpeed;
  const end = filmClamp(0, duration, time);
  if (typeof spec !== 'object' && typeof spec !== 'number') return end;
  if (typeof spec === 'number') return end * filmClamp(0, FILM_CONST.maxTimeSpeed, spec);
  const n = Math.max(4, stepCount || 32);
  const dt = end / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += filmTimeSpeed(spec, (i + 0.5) * dt, duration) * dt;
  return sum;
}

// ---------- transition and cross-fade (including the reduced motion mode)
function filmTransition(spec, time, duration, reducedMotion, isShift, output) {
  const out = output || { crossfade: 1, cut: 'crossfade', color: null, calmPhase: null, input: 0.8, output: 0.8 };
  const s = spec || {};
  const type = filmTransitionType(s.type);
  const halfTime = Math.max(0.01, duration * 0.45);
  let input = s.input !== undefined ? s.input : s.in !== undefined ? s.in : type === 'cut' ? 0 : FILM_CONST.defaultInput;
  let outputVal = s.output !== undefined ? s.output : s.out !== undefined ? s.out : type === 'cut' ? 0 : FILM_CONST.defaultOutput;
  let color = s.color || (type === 'white' ? FILM_TMP_COLOR_WHITE : type === 'black' ? FILM_TMP_COLOR_BLACK : null);
  let calmPhase = null;

  if (reducedMotion && type === 'cut') {
    input = Math.min(halfTime, Math.max(input, FILM_CONST.calmCut));
    outputVal = Math.min(halfTime, Math.max(outputVal, FILM_CONST.calmCut));
  }
  input = Math.min(halfTime, Math.max(0, input));
  outputVal = Math.min(halfTime, Math.max(0, outputVal));

  let p = 1;
  if (input > 0 && time < input) p = Math.min(p, FILM_CURVES.smooth(filmClamp(0, 1, time / input)));
  if (outputVal > 0 && time > duration - outputVal) p = Math.min(p, FILM_CURVES.smooth(filmClamp(0, 1, (duration - time) / outputVal)));

  // In the reduced motion mode a move is replaced by two static pictures and a soft cross-fade in the middle
  if (reducedMotion && isShift) {
    const f = Math.min(halfTime * 0.7, FILM_CONST.calmFade);
    const center = duration * 0.5;
    if (time < center) {
      calmPhase = 'from';
      if (time > center - f) {
        p = Math.min(p, FILM_CURVES.smooth(filmClamp(0, 1, (center - time) / f)));
      }
    } else {
      calmPhase = 'to';
      if (time < center + f) {
        p = Math.min(p, FILM_CURVES.smooth(filmClamp(0, 1, (time - center) / f)));
      }
    }
  }

  out.crossfade = filmClamp(0, 1, p);
  out.cut = reducedMotion && type === 'cut' ? 'crossfade' : type;
  out.color = color;
  out.calmPhase = calmPhase;
  out.input = input;
  out.output = outputVal;
  return out;
}

// ---------- main evaluation of a shot
function filmShot(shot, time, context, target) {
  const out = target || filmNewOutput();
  const z = shot || {};
  const ctx = context || {};
  const aspect = ctx.aspect > 0 ? ctx.aspect : FILM_CONST.defaultAspect;
  const portrait = aspect < 1;
  const reducedMotion = Boolean(ctx.reducedMotion);
  const duration = Math.max(0.1, z.duration !== undefined ? z.duration : z.length !== undefined ? z.length : z.seconds || FILM_CONST.defaultLength);
  const c = filmClamp(0, duration, time || 0);
  const t = c / duration;

  // Overrides for the display orientation (Duo in portrait and landscape)
  const orient = portrait ? z.portrait : z.landscape;
  const fromRaw = (orient && orient.from) || z.from || null;
  const toRaw = (orient && orient.to) || z.to || fromRaw;
  const curve = filmCurve((orient && (orient.curve || orient.easing)) || z.curve || z.easing || 'smoother');
  const sizeKey = (orient && orient.size) || z.size || null;
  const sizeF = filmSize(sizeKey);
  const u = filmCameraCurve(curve, t);

  const transitionSpec = z.transition;
  const speedSpec = z.speedOfTime !== undefined ? z.speedOfTime : z.timeSpeed;
  const angle = filmAngle(aspect);

  out.time = c;
  out.duration = duration;
  out.t = t;
  out.u = u;
  out.angle = angle;
  out.reducedMotion = reducedMotion;
  out.speedOfTime = filmTimeSpeed(speedSpec, c, duration);

  // A shot above the surface (from: null, to: null, e.g. shots 1 and 2 in the script)
  if (!fromRaw && !toRaw) {
    filmTransition(transitionSpec, c, duration, reducedMotion, false, FILM_TMP_TRANSITION);
    out.outOfWater = true;
    out.crossfade = FILM_TMP_TRANSITION.crossfade;
    out.cut = FILM_TMP_TRANSITION.cut;
    out.fadeThroughColor = FILM_TMP_TRANSITION.color;
    out.calmPhase = null;
    out.shakiness = 0;
    out.safe = true;
    out.cameraClearance = Infinity;
    out.focusing = FILM_CONST.far * 0.5;
    out.thirdsShift[0] = 0;
    out.thirdsShift[1] = 0;
    return out;
  }
  out.outOfWater = false;

  const pA = filmNormPose(fromRaw || toRaw, FILM_TMP_POSE_A);
  const pB = filmNormPose(toRaw || fromRaw, FILM_TMP_POSE_B);
  const isShift = filmPoseDiff(pA, pB) > 0.5;

  filmTransition(transitionSpec, c, duration, reducedMotion, isShift, FILM_TMP_TRANSITION);
  out.crossfade = FILM_TMP_TRANSITION.crossfade;
  out.cut = FILM_TMP_TRANSITION.cut;
  out.fadeThroughColor = FILM_TMP_TRANSITION.color;
  out.calmPhase = FILM_TMP_TRANSITION.calmPhase;

  // In the reduced motion mode it holds the static picture from or to (switches during the cross-fade in the middle)
  const uMotion = reducedMotion && isShift ? (FILM_TMP_TRANSITION.calmPhase === 'to' ? 1 : 0) : u;
  filmMixPose(pA, pB, uMotion, FILM_TMP_POSE_M);

  // Following the subject (a state smoothed in advance or a pure evaluation of the trajectory)
  let hasSubject = false;
  let distSubject = FILM_TMP_POSE_M.d;
  let swimDirection = null;
  const subjSpec = z.subject;
  const subjCtx = ctx.subject || null;
  let subjectState = null;

  if (ctx.followState && ctx.followState.hasState) {
    subjectState = ctx.followState;
    hasSubject = true;
  } else if (typeof subjCtx === 'function') {
    const followT = reducedMotion && isShift ? (FILM_TMP_TRANSITION.calmPhase === 'to' ? duration : 0) : c;
    subjectState = filmFollowPath(subjCtx, followT, z.following || ctx.following, FILM_TMP_STATE);
    hasSubject = true;
  } else if (subjCtx && subjCtx.pos) {
    FILM_TMP_SUBJECT.pos[0] = subjCtx.pos[0];
    FILM_TMP_SUBJECT.pos[1] = subjCtx.pos[1];
    FILM_TMP_SUBJECT.pos[2] = subjCtx.pos[2];
    if (subjCtx.direction) {
      FILM_TMP_SUBJECT.direction[0] = subjCtx.direction[0];
      FILM_TMP_SUBJECT.direction[1] = subjCtx.direction[1];
      FILM_TMP_SUBJECT.direction[2] = subjCtx.direction[2];
      swimDirection = FILM_TMP_SUBJECT.direction;
    }
    FILM_TMP_SUBJECT.radius = subjCtx.radius || 2;
    hasSubject = true;
  }

  if (subjectState) {
    FILM_TMP_SUBJECT.pos[0] = subjectState.pos[0];
    FILM_TMP_SUBJECT.pos[1] = subjectState.pos[1];
    FILM_TMP_SUBJECT.pos[2] = subjectState.pos[2];
    swimDirection = subjectState.direction;
    FILM_TMP_SUBJECT.radius = (subjSpec && typeof subjSpec === 'object' && subjSpec.radius) || (subjCtx && subjCtx.radius) || 2;
  }

  // If the shot follows a subject, it moves the target to the followed animal (and recomputes the distance when a size is given)
  if (hasSubject) {
    const weight = subjSpec && typeof subjSpec === 'object' && subjSpec.weight !== undefined ? subjSpec.weight : 1;
    FILM_TMP_POSE_M.c[0] += (FILM_TMP_SUBJECT.pos[0] - FILM_TMP_POSE_M.c[0]) * weight;
    FILM_TMP_POSE_M.c[1] += (FILM_TMP_SUBJECT.pos[1] - FILM_TMP_POSE_M.c[1]) * weight;
    FILM_TMP_POSE_M.c[2] += (FILM_TMP_SUBJECT.pos[2] - FILM_TMP_POSE_M.c[2]) * weight;
    const radius =
      (subjSpec && typeof subjSpec === 'object' && (subjSpec.radius || (subjSpec.duration ? subjSpec.duration * 0.5 : 0))) ||
      FILM_TMP_SUBJECT.radius;
    const hasExplicitD =
      (fromRaw && (fromRaw.distance !== undefined || fromRaw.d !== undefined)) ||
      (toRaw && (toRaw.distance !== undefined || toRaw.d !== undefined));
    if (sizeKey && !hasExplicitD) {
      FILM_TMP_POSE_M.d = filmDistanceForSize(radius, sizeKey, aspect, z);
    } else if (z.fitAspect && portrait) {
      // In portrait it zooms out slightly if the subject would not fit the width of the narrower display
      const dFit = filmDistanceForSize(radius, sizeKey || 'medium', aspect, z);
      if (dFit > FILM_TMP_POSE_M.d) FILM_TMP_POSE_M.d = Math.min(FILM_CONST.maxDist, FILM_TMP_POSE_M.d + (dFit - FILM_TMP_POSE_M.d) * 0.6);
    }
  }

  // Default position of the eye before the adjustment to thirds
  filmEye(FILM_TMP_POSE_M, FILM_TMP_EYE);

  // Framing to thirds: automatically for a followed subject or when the shot asks for it
  const thirdsSpec = orient && orient.thirds !== undefined ? orient.thirds : z.thirds;
  const useThirds = thirdsSpec !== undefined ? thirdsSpec : hasSubject ? 'auto' : false;
  if (useThirds !== false) {
    FILM_TMP_FRAMING_OPTS.thirds = useThirds;
    FILM_TMP_FRAMING_OPTS.size = sizeKey || 'medium';
    FILM_TMP_FRAMING_OPTS.safeZone = ctx.safeZone;
    filmFrameRect(FILM_TMP_POSE_M.c, FILM_TMP_EYE, angle, aspect, swimDirection, FILM_TMP_FRAMING_OPTS, FILM_TMP_FRAMING);
    const dx = FILM_TMP_FRAMING.target[0] - FILM_TMP_POSE_M.c[0];
    const dy = FILM_TMP_FRAMING.target[1] - FILM_TMP_POSE_M.c[1];
    const dz = FILM_TMP_FRAMING.target[2] - FILM_TMP_POSE_M.c[2];
    FILM_TMP_EYE[0] += dx;
    FILM_TMP_EYE[1] += dy;
    FILM_TMP_EYE[2] += dz;
    FILM_TMP_TARGET[0] = FILM_TMP_FRAMING.target[0];
    FILM_TMP_TARGET[1] = FILM_TMP_FRAMING.target[1];
    FILM_TMP_TARGET[2] = FILM_TMP_FRAMING.target[2];
    out.thirdsShift[0] = FILM_TMP_FRAMING.shift[0];
    out.thirdsShift[1] = FILM_TMP_FRAMING.shift[1];
  } else {
    FILM_TMP_TARGET[0] = FILM_TMP_POSE_M.c[0];
    FILM_TMP_TARGET[1] = FILM_TMP_POSE_M.c[1];
    FILM_TMP_TARGET[2] = FILM_TMP_POSE_M.c[2];
    out.thirdsShift[0] = 0;
    out.thirdsShift[1] = 0;
  }

  // A slight shake (e.g. shot 28, the frightened hero); completely off in the reduced motion mode.
  // An edge envelope keeps zero offset and speed at the start and end of a shot.
  let shakeSize = 0;
  const shake = z.shakiness || z.shake;
  if (!reducedMotion && shake && shake.power > 0) {
    const fr = shake.frequencyHz || 4.5;
    const damping = shake.damping !== undefined ? Math.exp(-shake.damping * t) : 1;
    const margin = Math.min(1, Math.min(t, 1 - t) / 0.12);
    shakeSize = shake.power * damping * margin * margin * (3 - 2 * margin);
    FILM_TMP_EYE[0] += Math.sin(c * fr * 1.13) * shakeSize;
    FILM_TMP_EYE[1] += Math.sin(c * fr * 1.71 + 1.3) * shakeSize * 0.7;
  }
  out.shakiness = shakeSize;

  // Avoiding rock, corals and animals
  const minClearance = z.clearance !== undefined ? z.clearance : Math.min(FILM_CONST.minClearance, sizeF.minClearance);
  FILM_TMP_AVOID_OPTS.animalClearance = z.animalClearance;
  FILM_TMP_AVOID_OPTS.reserve = ctx.reserve;
  FILM_TMP_AVOID_OPTS.checkOutlook = Boolean(z.checkOutlook || ctx.checkOutlook);
  filmAvoidObstacles(FILM_TMP_EYE, FILM_TMP_TARGET, ctx.clearance, ctx.animals, minClearance, FILM_TMP_AVOID_OPTS, FILM_TMP_AVOID);

  // Writing the result and computing the spherical coordinates for the free camera (#52)
  out.eye[0] = FILM_TMP_AVOID.eye[0];
  out.eye[1] = FILM_TMP_AVOID.eye[1];
  out.eye[2] = FILM_TMP_AVOID.eye[2];
  out.target[0] = FILM_TMP_TARGET[0];
  out.target[1] = FILM_TMP_TARGET[1];
  out.target[2] = FILM_TMP_TARGET[2];
  out.safe = FILM_TMP_AVOID.safe;
  out.cameraClearance = FILM_TMP_AVOID.clearance;

  const rx = out.eye[0] - out.target[0];
  const ry = out.eye[1] - out.target[1];
  const rz = out.eye[2] - out.target[2];
  const d = Math.hypot(rx, ry, rz) || 1;
  out.distance = d;
  out.azimuth = Math.atan2(rx, rz);
  out.height = Math.asin(filmClamp(-1, 1, ry / d));
  out.direction[0] = -rx / d;
  out.direction[1] = -ry / d;
  out.direction[2] = -rz / d;

  out.pose.c[0] = out.target[0];
  out.pose.c[1] = out.target[1];
  out.pose.c[2] = out.target[2];
  out.pose.a = out.azimuth;
  out.pose.e = out.height;
  out.pose.d = out.distance;

  if (hasSubject) {
    distSubject = Math.hypot(
      FILM_TMP_SUBJECT.pos[0] - out.eye[0],
      FILM_TMP_SUBJECT.pos[1] - out.eye[1],
      FILM_TMP_SUBJECT.pos[2] - out.eye[2],
    );
  } else {
    distSubject = d;
  }

  const focusSpec = z.focusing !== undefined ? z.focusing : z.focus;
  FILM_TMP_FOCUS_CTX.foreground = ctx.foreground;
  FILM_TMP_FOCUS_CTX.backdrop = ctx.backdrop;
  FILM_TMP_FOCUS_CTX.eye = out.eye;
  out.focusing = filmFocus(focusSpec, c, duration, d, distSubject, FILM_TMP_FOCUS_CTX);
  return out;
}

// ---------- preparing tiles for a cut (returns the target position of the next shot)
function filmPrewarm(shots, totalTime, lead, context) {
  if (!shots || !shots.length) return null;
  const pr = lead !== undefined ? lead : FILM_CONST.lead;
  let sum = 0;
  for (let i = 0; i < shots.length; i++) {
    const z = shots[i];
    const duration = z.duration !== undefined ? z.duration : z.length !== undefined ? z.length : z.seconds || FILM_CONST.defaultLength;
    const end = sum + duration;
    if (totalTime < end) {
      const remaining = end - totalTime;
      if (remaining <= pr && i + 1 < shots.length) {
        const next = shots[i + 1];
        const v = filmShot(next, 0, context);
        return {
          index: i + 1,
          remaining,
          outOfWater: v.outOfWater,
          pose: v.pose,
          eye: v.eye,
          target: v.target,
        };
      }
      return null;
    }
    sum = end;
  }
  return null;
}

// ---------- converting an entry of docs/film/shots.json to a data shot
function filmFromScript(raw) {
  const k = raw.camera || {};
  const z = {
    number: raw.number,
    duration: raw.seconds || FILM_CONST.defaultLength,
    from: k.from || null,
    to: k.to || null,
    scene: raw.scene || '',
    light: raw.light || '',
    subtitle: raw.subtitle || '',
    motion: k.motion || '',
    curve: 'smoother',
    transition: { type: 'crossfade', input: FILM_CONST.defaultInput, output: FILM_CONST.defaultOutput },
  };
  const p = (k.motion || '').toLowerCase();
  if (p.includes('fade to white')) {
    z.transition = { type: 'white', input: 0.8, output: 1.8, color: [1, 1, 1] };
  }
  if (p.includes('shake')) {
    z.shakiness = { power: 0.25, frequencyHz: 12, damping: 1.6 };
  }
  if (p.includes('fast pull-back')) {
    z.curve = 'easeOutTail';
  }
  if (p.includes('slow-motion') || (raw.action || '').toLowerCase().includes('slow motion')) {
    z.speedOfTime = [
      { t: 0, speed: 1 },
      { t: 0.25, speed: 0.25 },
      { t: 0.55, speed: 0.25 },
      { t: 0.8, speed: 1 },
      { t: 1, speed: 1 },
    ];
  }
  if (p.includes('refocus')) {
    z.focusing = { from: 'foreground', to: 'subject', startTime: 0.25, toTime: 0.75, curve: 'smoother' };
  }
  return z;
}
