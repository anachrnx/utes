// ---------- sound: everything is computed, nothing is downloaded; silence by default
// voiceTarget is the volume of the reef and effects, musicTarget the volume of music, both as they play right now; the player has set voiceH and musicH.
// soundShow tells the panel that the m key has switched them, soundState tells the film that the browser has allowed or stopped the sound
let AU = null,
  ACTX = null,
  silenceT = 0,
  voiceTarget = 0,
  musicTarget = 0,
  voiceH = 0,
  musicH = 0,
  filmSound = null, // null = no film is running, otherwise 'playing', 'silence' (muted) or 'still'
  soundShow = () => {},
  soundState = () => {};
// the film plays even for a player who has the reef muted, and music leads over the murmur of the reef in it; otherwise it keeps their volumes
const FILM_VOICE = 0.2,
  FILM_MUSIC_GAIN = 0.75,
  OUT_DIR = 0.57;
const soundPlaying = () => (voiceTarget || musicTarget) && !document.hidden && filmSound != 'still',
  soundRunning = () => !!AU && AU.a.state == 'running',
  // the iPhone treats Web Audio as a secondary sound and the silent mode switch mutes it; "playback" makes it a player.
  // Only when there is something to play: a player stops music from other apps
  soundMode = (t) => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = t;
    } catch (e) {}
  },
  soundContext = () => {
    if (!ACTX) {
      ACTX = new AudioContext({ latencyHint: 'playback' });
      ACTX.onstatechange = () => soundState();
    }
    return ACTX;
  },
  // the iPhone does not count a slider drag as a touch that may start sound, so sound is unlocked by the tap that opens the menu
  soundUnlock = () => {
    const a = soundContext();
    if (a.state != 'running')
      a.resume()
        .then(() => soundPlaying() || a.suspend())
        .catch(() => {});
  },
  soundPlay = () => {
    if (!soundPlaying()) return;
    soundMode('playback');
    if (!AU) soundCreate();
    soundOut(OUT_DIR);
    AU.a.resume().catch(() => {}); // even when it is running right now: a suspend might still be finishing
  },
  soundOut = (v) => {
    if (!AU || AU.outTarget == v) return;
    AU.outTarget = v;
    AU.out.gain.setTargetAtTime(v, AU.a.currentTime, 0.07);
  },
  soundCompute = () => {
    const fromFilm = filmSound && !voiceH && !musicH;
    voiceTarget = filmSound == 'silence' ? 0 : fromFilm ? FILM_VOICE : voiceH;
    musicTarget = filmSound == 'silence' ? 0 : fromFilm ? FILM_MUSIC_GAIN : musicH;
    soundPlay();
  },
  soundVolume = (v) => {
    voiceH = v / 100;
    soundCompute();
  },
  musicVolume = (v) => {
    musicH = v / 100;
    soundCompute();
  },
  // Sound of the film: it does not change the player's setting, after the film (null) that one holds again
  soundFilm = (state) => {
    if (filmSound === state) return;
    filmSound = state;
    soundCompute();
    if (state != 'silence' && state != 'still') return;
    soundOut(0); // right away, not after a few seconds as when the slider is pulled down
    if (state == 'still')
      setTimeout(() => {
        if (filmSound != 'still' || !AU) return;
        AU.a.suspend().catch(() => {}); // after a pause the music goes on where it stopped
        soundMode('auto');
      }, 400);
  },
  soundToggle = () => {
    const v = voiceH || musicH ? 0 : 45;
    soundVolume(v);
    musicVolume(v);
    soundShow(v);
  };
function soundCreate(a = soundContext()) {
  const sr = a.sampleRate,
    g = a.createGain(),
    om = a.createDynamicsCompressor(),
    out = a.createGain();
  g.gain.value = 0;
  om.threshold.value = -9;
  om.knee.value = 0;
  om.ratio.value = 12;
  om.attack.value = 0.004;
  om.release.value = 0.3;
  out.gain.value = OUT_DIR;
  g.connect(om).connect(out).connect(a.destination); // a limiter against clipping; it gives back the gain that it adds by itself
  const sum = (s, hn) => {
    const b = a.createBuffer(2, sr * s, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let l = 0;
      const n = d.length,
        p = (sr * 0.5) | 0;
      const x = new Float32Array(n + p);
      for (let i = 0; i < n + p; i++) {
        const w = soundNoise() * 2 - 1;
        l = hn ? (l + 0.02 * w) / 1.02 : w;
        x[i] = hn ? l * 3.4 : w * 0.35;
      }
      for (let i = 0; i < n; i++) d[i] = i < p ? x[i] * Math.sqrt(i / p) + x[n + i] * Math.sqrt(1 - i / p) : x[i];
    }
    const s_ = a.createBufferSource();
    s_.buffer = b;
    s_.loop = true;
    s_.start();
    return s_;
  };
  const f = (t, fr, q = 0.7) => {
      const x = a.createBiquadFilter();
      x.type = t;
      x.frequency.value = fr;
      x.Q.value = q;
      return x;
    },
    gn = (v) => {
      const x = a.createGain();
      x.gain.value = v;
      return x;
    };
  const hl = f('lowpass', 420),
    rumbleG = gn(0.5);
  sum(11, true).connect(hl).connect(rumbleG).connect(g); // the deep
  const vl = f('bandpass', 520, 0.5),
    waveGain = gn(0);
  sum(7, true).connect(vl).connect(waveGain).connect(g); // waves overhead
  const de = f('bandpass', 2600, 0.35),
    deg = gn(0);
  sum(5, false).connect(de).connect(deg).connect(g); // rain on the surface
  const pr = f('bandpass', 3800, 0.9),
    voiceGain = gn(0.0);
  pr.connect(voiceGain).connect(g);
  AU = { a, g, om, out, outTarget: OUT_DIR, hl, rumbleG, vl, waveGain, de, deg, pr, voiceGain, farther: 0 };
  musicCreate();
}
// the browser allows sound only after a touch (with a finger only after lifting it); a hidden page is silent
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, soundPlay, true);
document.addEventListener('visibilitychange', () =>
  document.hidden ? ACTX && ACTX.suspend().catch(() => {}) : soundPlay(),
);
function soundStep(dt) {
  if (!AU) return;
  NARRATOR.follow(DIRECTOR.voice());
  musicStep(dt);
  rareSoundStep(dt);
  // after muting it lets the echo fade and then frees the sound for other apps
  if (soundPlaying()) silenceT = AU.a.currentTime;
  else if (AU.a.currentTime - silenceT > 6 && AU.a.state == 'running') {
    AU.a.suspend().catch(() => {});
    soundMode('auto');
  }
  const { a, g } = AU,
    t = a.currentTime,
    n = (p, v, c = 0.6) => p.setTargetAtTime(v, t, c),
    h = depthRatio();
  n(g.gain, document.hidden ? 0 : voiceTarget * 2.2 * NARRATOR.mute(0.6), 0.8);
  n(AU.hl.frequency, 620 - 470 * h);
  n(AU.rumbleG.gain, 0.42 + 0.3 * h);
  const w = Math.min(1, WEATHER.wind / 45);
  n(AU.waveGain.gain, (1 - h) * (0.16 + 0.5 * w) * (0.62 + 0.38 * Math.sin(T * 0.47) * Math.sin(T * 0.19 + 1)), 0.4);
  n(AU.deg.gain, (1 - h) ** 2 * Math.min(0.2, WEATHER.rain * 0.09));
  AU.farther -= dt;
  // in suspended sound the crackling would pile up and be heard all at once after waking
  if (AU.farther < 0 && voiceTarget && a.state == 'running' && (!EYE || EYE[1] < 74.5)) {
    // a healthy and overgrown reef crackles densely, a young or neglected one is heard more quietly and less often
    const live = clampTo(0, 1, 0.25 + 0.75 * clampTo(0, 1, rockAge() / 0.42)) * clampTo(0.35, 1, ECO_VIEW.k / 0.75);
    AU.farther = (0.03 + soundNoise() * (0.16 + 0.5 * h)) * (1 + 3 * (1 - live));
    const b = a.createBufferSource(),
      B = a.createBuffer(1, (a.sampleRate * 0.012) | 0, a.sampleRate),
      d = B.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (soundNoise() * 2 - 1) * Math.exp((-i / d.length) * 9);
    b.buffer = B;
    const x = a.createGain(),
      p = a.createStereoPanner();
    x.gain.value = (0.02 + soundNoise() ** 5 * 0.22) * (1 - 0.55 * h) * (0.6 + 0.4 * live);
    p.pan.value = soundNoise() * 1.6 - 0.8;
    b.connect(x).connect(p).connect(g);
    b.start();
  }
  aboveSoundStep(dt);
} // crackling of snapping shrimps, the voice of a living reef
