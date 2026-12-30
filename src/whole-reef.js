// ---------- zoomed-out view of the whole reef (#53)
// The test parameter ?zoomOut=1 (or the address #entire) moves the camera back so that the whole height of the reef fits.
// ?zoomOut=<cm> sets the camera distance by hand. With the default view everything stays the same to the last digit.
const DEFAULT_Z = 79;
const WHOLE_Y = -46;
const WHOLE_CENTER_Y = WHOLE_Y - 2.5;
const WHOLE_HALF = 116;
const ZOOM_OUT_PARAM = H.has('zoomOut') ? +H.get('zoomOut') : 0;
// Distance of the free camera for sharpness, haze and the reach of animals (#52).
// 0 means the default camera and the original EYE[2], so the default view does not change.
let FREE_DIST = 0;
// Vertical shift of the free camera (set by src/free-camera.js); returns false when the original camera is drawing right now
let FREE_PAN = null,
  FREE_POSE = null; // () returns the pose of the free camera or null, (p) puts it there, (null) turns it off; for a recording and its playback
const distWhole = (z) =>
  z !== undefined ? z : FREE_DIST > 0 ? FREE_DIST : EYE ? EYE[2] : DEFAULT_Z;

// The distance at which the whole height of the reef fits the vertical field of view
function wholeDistance(tgy) {
  return Math.max(DEFAULT_Z, Math.round(WHOLE_HALF / Math.max(0.15, tgy)));
}

// When zooming out it moves the centre of the shot to the middle of the reef; on the way back it returns to the original point
function wholeY(targetY, z) {
  if (z <= DEFAULT_Z) return targetY;
  const k = Math.min(1, (z - DEFAULT_Z) / 60);
  return lerp(targetY, WHOLE_CENTER_Y, k);
}

function zoomOutZ(tgy) {
  if (!ZOOM_OUT_PARAM) return DEFAULT_Z;
  if (ZOOM_OUT_PARAM > 1) return Math.max(DEFAULT_Z, ZOOM_OUT_PARAM);
  return wholeDistance(tgy);
}

function zoomOutY(py, z) {
  if (z <= DEFAULT_Z) return 5.5 + py;
  const k = Math.min(1, (z - DEFAULT_Z) / 60);
  return lerp(5.5 + py, WHOLE_Y, k);
}

// 0 at the default distance, 1 when fully zoomed out
const zoomOutFactor = (z = distWhole()) =>
  z <= DEFAULT_Z + 6 ? 0 : Math.min(1, (z - DEFAULT_Z - 6) / 75);

// When zoomed out the plane of focus moves to the middle of the reef and the depth-of-field blur weakens,
// so that corals, schools and predators on the whole reef stay sharp.
function sharpnessWhole(z = distWhole()) {
  const f = zoomOutFactor(z);
  if (!f) return { uOs: 77, uBlink: 1 };
  return { uOs: z - 2, uBlink: 1 - f };
}

// When zoomed out the reef would get lost in the blue haze computed from the real distance.
// The damping of the water gets proportionally smaller: the main wall stays readable and the distant edges still disappear in the haze.
function fogWhole(sig, z = distWhole()) {
  if (z <= DEFAULT_Z + 6) return sig;
  const k = Math.max(0.22, Math.pow(DEFAULT_Z / z, 0.78));
  return [sig[0] * k, sig[1] * k, sig[2] * k];
}

// Vertical reach for showing and simulating animals around the centre of the shot:
// with the default camera exactly pad, when zoomed out it covers the whole visible height of the reef.
function stripVisible(pad = 24) {
  const z = distWhole();
  if (z <= DEFAULT_Z + 6) return pad;
  return Math.max(pad, TGY * z + pad);
}
