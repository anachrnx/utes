// ---------- savings: what may be taken away from the picture, memory and processor work. Animals, the ecosystem and the saved progress are the same in all modes.
// full: a picture without savings, the default on a computer.
// auto: the default on a phone. From the start it saves only what cannot be seen; visible savings are added step by step only when the phone really drops frames.
// saving: everything at once, chosen in the Menu.
// All values are only here, the other files read them from SAVING. The mode and the step can change at run time (except the texture), no shader depends on them
const FULL = {
    saving: false,
    density: 0, // the most canvas pixels per CSS pixel, 0 = no ceiling
    textures: 1, // size of the baked textures of the coral and fish skins; they are made at the start, so a change holds only after the next load. That is why it must not be in the steps
    halved: false, // the caustics and the fish shadow take turns, each comes every other frame
    lookout: 1, // how many times longer a fish swims before it decides again where the way is free
    everyOther: 1, // jellyfish in the background and contacts with the reef are computed once in this many steps
    farStep: 1, // animals outside the shot live once in this many steps, with the time added up
    farShadow: false, // only an animal whose shadow does not fall into the shot either counts as outside the shot
    window: 150, // from how many frames it is recognised that the machine cannot keep up
    slowCount: 22, // how many of them may be slow
    inRow: 1, // how many bad windows in a row have to come before something is taken away: a single freeze means nothing yet
    target: 0, // the shortest frame in ms asked of the machine; 0 = as many as the display can do
    jump: 1, // how many steps it may go down at once when more than half of the frames are slow
    waiting: 24, // after how many calm windows a sharper picture is tried
    memorize: false, // start next time on the step where it last settled
    calmFps: 0, // ceiling of frames when nobody touches the picture; 0 = no ceiling
    calmAfter: 0, // after how many seconds without a touch
    degrees: [{ scale: 0.8 }, { scale: 0.68 }, { scale: 0.56 }, { scale: 0.45 }], // what is gradually taken away when the machine cannot keep up; the scale is the resolution
  },
  WATCH = { window: 60, slowCount: 9, inRow: 2, target: 1000 / 60, jump: 2, memorize: true },
  VISIBLE = { halved: true, lookout: 2, everyOther: 2, farShadow: false },
  MODES = {
    full: FULL,
    auto: {
      ...FULL,
      ...WATCH,
      farStep: 4,
      farShadow: true,
      waiting: 180,
      // the first step does not change the resolution, so the reef is not prepared again because of it
      degrees: [
        { scale: 0.8 },
        { scale: 0.8, ...VISIBLE },
        { scale: 0.68, ...VISIBLE },
        { scale: 0.56, ...VISIBLE },
        { scale: 0.45, ...VISIBLE },
      ],
    },
    saving: {
      ...FULL,
      ...WATCH,
      ...VISIBLE,
      saving: true,
      density: 1.5,
      textures: 0.625, // the same ratio as the density ceiling on a 3× display: a pixel of the picture gets as much detail as at full quality
      farStep: 4,
      waiting: 60,
      calmFps: 30,
      calmAfter: 20,
    },
  },
  SAVING_URL = new URLSearchParams(location.search).get('saving'); // ?saving=1, 0 or auto goes over the device and the Menu, for testing
for (const [kind, r] of Object.entries(MODES)) {
  r.kind = kind;
  r.S = r.degrees.map((s) => ({ ...r, ...s }));
}
// v: '' automatically by the device, '1' saving, '0' full quality; 'auto' the behaviour of a phone on a computer too
const modeFrom = (v) => {
  const u = ['1', '0', 'auto'].includes(SAVING_URL) ? SAVING_URL : v;
  return u == '1'
    ? MODES.saving
    : u == 'auto' || (!u && (IS_IPHONE || IS_ANDROID || IS_IPAD))
      ? MODES.auto
      : MODES.full;
};
// the choice from the Menu is needed right at the start, before panel.js loads the other settings
const savedSaving = () => {
  try {
    return (JSON.parse(localStorage.getItem('utes-panel')) || {}).saving || '';
  } catch (e) {
    return '';
  }
};
let MODE = modeFrom(savedSaving()),
  SAVING = MODE.S[0]; // values of the mode at the step that holds right now
// resolution of the canvas at step i; the density ceiling shifts all steps by the same ratio
const resolutionLevel = (i) => {
  const m = MODE.S[i].scale,
    m0 = MODE.S[0].scale;
  return MODE.density ? (Math.min(m0, MODE.density / devicePixelRatio) * m) / m0 : m;
};
