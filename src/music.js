// ---------- music and sounds of events: here too everything is computed, no recordings and so no foreign licences either
// The randomness is rng('sound'), not rn(), so that sound being on does not change what happens on the reef.
let HU = null;
const soundNoise = rng('sound');
const hN = (a, b) => a + soundNoise() * (b - a);
function musicCreate() {
  const { a, om } = AU,
    gn = (v) => {
      const x = a.createGain();
      x.gain.value = v;
      return x;
    },
    lp = (f) => {
      const x = a.createBiquadFilter();
      x.type = 'lowpass';
      x.frequency.value = f;
      x.Q.value = 0.5;
      return x;
    };
  // reverb: five seconds of fading noise that gradually darkens
  const n = (a.sampleRate * 5) | 0,
    B = a.createBuffer(2, n, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = B.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      l += (soundNoise() * 2 - 1 - l) * (0.55 * (1 - t) ** 2 + 0.04);
      d[i] = l * Math.exp(-t * 6.5) * Math.min(1, i / 900);
    }
  }
  const reverb = a.createConvolver();
  reverb.buffer = B;
  const hu = gn(0),
    ef = gn(0),
    hf = lp(2600),
    effectsFilter = lp(6000),
    hd = gn(0.8),
    ed = gn(0.35);
  hu.connect(hf);
  hf.connect(om);
  hf.connect(hd).connect(reverb);
  ef.connect(effectsFilter);
  effectsFilter.connect(om);
  effectsFilter.connect(ed).connect(reverb);
  reverb.connect(om);
  const sn = a.sampleRate * 3,
    S = a.createBuffer(1, sn, a.sampleRate),
    d = S.getChannelData(0);
  for (let i = 0; i < sn; i++) d[i] = soundNoise() * 2 - 1;
  HU = {
    hu,
    ef,
    hf,
    effectsFilter,
    S,
    next: 0,
    period: 0,
    beat: 0,
    tones: null,
    motif: null,
    motionDay: -1,
    mood: '',
    thunder: hN(6, 20),
    when: {},
  };
}
// ---- instruments
const mPan = (x, v) => {
  const p = AU.a.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, v));
  x.connect(p);
  return p;
};
// one tone: attack, length; without an attack it is a pluck that fades by itself
function mTone(whereTo, t, f, v, { type = 'sine', nb = 0.006, len = 2, pan = 0, to = 0 } = {}) {
  const a = AU.a,
    o = a.createOscillator(),
    g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + nb);
  if (nb > 0.5) (g.gain.setValueAtTime(v, t + Math.max(nb, len * 0.6)), g.gain.linearRampToValueAtTime(0, t + len));
  else g.gain.setTargetAtTime(0, t + nb, len / 5);
  o.connect(g);
  mPan(g, pan).connect(whereTo);
  o.start(t);
  o.stop(t + len + 0.1);
}
// a piece of noise through a band-pass that moves from f to f2 while it sounds
function mNoise(t, f, f2, q, v, nb, len, pan = 0) {
  const a = AU.a,
    s = a.createBufferSource(),
    b = a.createBiquadFilter(),
    g = a.createGain();
  s.buffer = HU.S;
  s.loop = true;
  b.type = 'bandpass';
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + nb);
  g.gain.setTargetAtTime(0, t + nb, (len - nb) / 4);
  s.connect(b).connect(g);
  mPan(g, pan).connect(HU.ef);
  s.start(t, soundNoise() * 2);
  s.stop(t + len + 0.1);
}
const mGlass = (t, f, v, pan) => {
  mTone(HU.hu, t, f, v, { len: 3.6, pan });
  mTone(HU.hu, t, f * 2.004, v * 0.22, { len: 1.6, pan });
  mTone(HU.hu, t, f * 5.4, v * 0.05, { len: 0.35, pan });
};
// a bubble sounds higher the smaller it is, and its tone slides up as it breaks off
const mBubble = (t, f, v, pan) => mTone(HU.ef, t, f, v, { nb: 0.004, len: hN(0.07, 0.13), pan, to: f * hN(1.25, 1.7) });
// ---- music
const MUSIC_MOODS = {
  day: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.15 },
  night: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 3, 6, 0], z: 130.81, d: 1.55 },
  weak: { s: [0, 2, 3, 5, 7, 8, 10], p: [0, 5, 3, 4], z: 123.47, d: 1.45 },
};
const mMood = () =>
    (typeof FILM_MUSIC == 'object' && FILM_MUSIC && FILM_MUSIC.m) ||
    MUSIC_MOODS[ECO.neglect > 0.45 || ECO.k < 0.45 ? 'weak' : (L.night || 0) > 0.5 ? 'night' : 'day'],
  mFreq = (m, st) => m.z * 2 ** (Math.floor(st / 7) + m.s[((st % 7) + 7) % 7] / 12);
// a motif belongs to the day of the reef: eight beats, on some of them a tone of the chord or the ninth above it
const mMotif = (day) => {
  let s = ((day + 7) * 48271) % 2147483647;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  r();
  const M = [0, 2, 4, 7, 8, 9, 11];
  let i = 2 + ((r() * 3) | 0);
  return Array.from({ length: 8 }, (_, k) => {
    i = Math.max(0, Math.min(6, i + [-2, -1, -1, 1, 1, 2][(r() * 6) | 0]));
    return k == 0 || r() < 0.52 ? M[i] : null;
  });
};
function musicDuration(t) {
  const m = HU.m || (HU.m = mMood()),
    k = HU.period % 8,
    hl = depthRatio(),
    kl = 1 - Math.min(1, STORM),
    zd = Math.max(0, Math.min(1, ECO.k * (1 - ECO.neglect)));
  if (HU.motionDay != DAYS) {
    HU.motionDay = DAYS;
    HU.motif = mMotif(DAYS);
  }
  if (!k) {
    HU.m = mMood();
    const M = HU.m,
      st = M.p[HU.beat % 4];
    HU.tones = st;
    HU.playing = !!filmSound || HU.beat % 16 < 12; // the script decides when there should be silence in the film
    const D = M.d * 8; // after twelve chords four chords of silence, so that the music does not tire
    if (HU.playing) {
      const ak = zd > 0.4 ? [0, 4, 7, 9, ...(HU.beat % 2 ? [13] : [])] : [0, 4, 7];
      ak.forEach((q, i) => {
        const f = mFreq(M, st + q),
          v = 0.05 / (1 + i * 0.18);
        for (const u of [-1, 1])
          mTone(HU.hu, t + i * 0.35, f * (1 + u * 0.0018), v, {
            type: 'triangle',
            nb: D * 0.38,
            len: D * 1.35,
            pan: u * (0.25 + 0.12 * i),
          });
      });
      mTone(HU.hu, t, mFreq(M, st) / 2, 0.055, { nb: D * 0.25, len: D * 1.15 });
    }
  }
  // the motif alternates with an answer: inverted and sparser; in the deep and in a storm only some tones play
  if (HU.playing && HU.beat % 4 != 3) {
    const from = HU.beat % 2,
      q = HU.motif[from ? 7 - k : k],
      chance = (from ? 0.6 : 0.95) * (1 - 0.45 * hl) * (0.25 + 0.75 * kl) * (0.45 + 0.55 * zd);
    if (q !== null && soundNoise() < chance)
      mGlass(
        t + hN(0, 0.05),
        mFreq(HU.m, HU.tones + q) * (hl > 0.6 ? 1 : 2),
        hN(0.09, 0.15) * (k ? 1 : 1.15),
        hN(-0.5, 0.5),
      );
  }
  if (++HU.period % 8 == 0) HU.beat++;
  return HU.m.d * (1 + 0.12 * hl) * hN(0.985, 1.015);
}
// ---- sounds of events; p is the place on the reef, it gives the side and strength
const SOUND_GAPS = { eat: 0.07, grazing: 0.25, bubble: 0.05, nudge: 0.3, clink: 0.12, collision: 0.3 };
function soundEffect(j, p) {
  if (!AU || !HU || AU.a.state != 'running') return;
  const t = AU.a.currentTime + 0.02;
  if (SOUND_GAPS[j] && t < (HU.when[j] || 0)) return;
  HU.when[j] = t + (SOUND_GAPS[j] || 0);
  if (musicTarget && HU.tones !== null && HU.playing && j == 'feed')
    mGlass(t, mFreq(HU.m, HU.tones + [7, 9, 11, 14][(soundNoise() * 4) | 0]) * 2, 0.05, 0); // feeding chimes into the chord being played
  if (!voiceTarget) return;
  let pan = 0,
    v = 1;
  if (p && EYE) {
    const q = toImage(p);
    if (!q) return;
    pan = ((q[0] / innerWidth) * 2 - 1) * 0.8;
    const da = Math.max(0, Math.abs(q[1] / innerHeight - 0.5) - 0.5);
    v = Math.exp(-da * 5);
    if (v < 0.05) return;
  }
  if (j == 'feed') {
    mNoise(t, 900, 300, 0.8, 0.1 * v, 0.01, 0.22, pan);
    for (let i = 0; i < 6; i++)
      mBubble(t + 0.04 + i * hN(0.03, 0.09), hN(500, 1500), hN(0.03, 0.08) * v, pan + hN(-0.2, 0.2));
  } else if (j == 'eat') {
    mTone(HU.ef, t, hN(420, 640), 0.09 * v, { nb: 0.002, len: 0.06, pan, to: 210 });
    mNoise(t, 2200, 1500, 2, 0.05 * v, 0.002, 0.04, pan);
  } else if (j == 'grazing')
    for (let i = 0; i < 4; i++) mNoise(t + i * hN(0.06, 0.1), hN(1800, 3200), 1600, 3, 0.07 * v, 0.003, 0.05, pan);
  else if (j == 'strike') {
    // a predator's lunge: a dull thud of water and a short hiss
    mTone(HU.ef, t, 96, 0.2 * v, { nb: 0.004, len: 0.16, pan, to: 44 });
    mNoise(t, 420, 160, 0.8, 0.22 * v, 0.006, 0.2, pan);
  } else if (j == 'bite') {
    mNoise(t, 1500, 700, 2.2, 0.13 * v, 0.002, 0.05, pan);
    mTone(HU.ef, t, 170, 0.12 * v, { nb: 0.002, len: 0.07, pan, to: 80 });
  } else if (j == 'collision') {
    // a dull blow followed by a crack and the trickle of sand
    mTone(HU.ef, t, 118, 0.2 * v, { nb: 0.003, len: 0.2, pan, to: 52 });
    mNoise(t, 420, 160, 1.1, 0.3 * v, 0.003, 0.16, pan);
    mNoise(t + 0.02, 2600, 1300, 3, 0.1 * v, 0.002, 0.05, pan);
    for (let i = 0; i < 5; i++)
      mNoise(t + 0.09 + i * hN(0.03, 0.08), hN(1500, 3000), 1100, 2, 0.035 * v, 0.004, 0.07, pan);
  } else if (j == 'nudge') mTone(HU.ef, t, hN(130, 170), 0.07 * v, { nb: 0.004, len: 0.09, pan, to: 82 });
  else if (j == 'clink') mTone(HU.ef, t, hN(620, 900), 0.035 * v, { nb: 0.002, len: 0.05, pan, to: 420 });
  else if (j == 'bubble') mBubble(t, hN(380, 1300), hN(0.03, 0.09) * v, pan);
  else if (j == 'calls') {
    mTone(HU.ef, t, 196, 0.06, { nb: 0.12, len: 1.1, pan, to: 294 });
    mTone(HU.ef, t + 0.28, 294, 0.042, { nb: 0.12, len: 1.3, pan, to: 392 });
  } else if (j == 'puff') mNoise(t, 260, 1100, 0.7, 0.3 * v, 0.14, 1.1, pan);
  else if (j == 'bottle') {
    mTone(HU.ef, t, 120, 0.17 * v, { len: 0.35, pan, to: 58 });
    for (const [f, s] of [
      [1240, 0.05],
      [2090, 0.03],
      [3310, 0.015],
    ])
      mTone(HU.ef, t + 0.01, f, s * v, { len: 0.7, pan });
  } else if (j == 'net') {
    mTone(HU.ef, t, 90, 0.15 * v, { nb: 0.03, len: 0.5, pan, to: 50 });
    mNoise(t, 500, 220, 0.7, 0.14 * v, 0.05, 0.9, pan);
  } else if (j == 'manta') {
    mTone(HU.ef, t, 55, 0.1, { nb: 4, len: 12, to: 82.4 });
    mNoise(t, 120, 340, 0.8, 0.15, 3.5, 11);
  } else if (j == 'turtle') {
    mTone(HU.ef, t, 110, 0.08, { nb: 3, len: 9, to: 146.8 });
    mNoise(t, 300, 520, 0.7, 0.14, 3, 9);
  } else if (j == 'thunder') {
    const s = 1 - 0.6 * depthRatio();
    for (let i = 0; i < 4; i++)
      mNoise(t + i * hN(0.2, 0.7), hN(90, 170), 50, 0.6, hN(0.5, 1) * s, hN(0.05, 0.4), hN(2, 4), hN(-0.6, 0.6));
  }
}
// The film changes the mood: the chord of the old one fades on its own branch and the new one starts right away, not with the next chord
function musicMood() {
  if (!AU || !HU) return;
  const oldPose = HU.hu,
    t = AU.a.currentTime;
  HU.hu = AU.a.createGain();
  HU.hu.gain.value = 0;
  HU.hu.connect(HU.hf);
  oldPose.gain.setTargetAtTime(0, t, 0.6);
  setTimeout(() => oldPose.disconnect(), 6000);
  HU.running = false;
  HU.next = 0;
}
function musicStep(dt) {
  if (!HU) return;
  const { a } = AU,
    t = a.currentTime,
    n = (p, v, c = 0.8) => p.setTargetAtTime(v, t, c),
    h = depthRatio();
  const mood = filmSound ? (FILM_MUSIC && FILM_MUSIC.m) || 'silence' : '';
  if (HU.mood != mood) {
    HU.mood = mood;
    musicMood();
  }
  const fPower = typeof FILM_MUSIC == 'object' && FILM_MUSIC ? FILM_MUSIC.power : 1;
  const rec = NARRATOR.mute(0.4); // under the voice of the narrator the music gives way quickly and comes back slowly
  n(HU.hu.gain, musicTarget * 2 * fPower * rec, rec < 1 ? 0.3 : 0.8);
  n(HU.ef.gain, voiceTarget * 5 * NARRATOR.mute(0.6), 0.1);
  n(HU.hf.frequency, (2900 - 1700 * h) * (1 - 0.45 * Math.min(1, STORM)));
  n(HU.effectsFilter.frequency, 6500 - 4200 * h);
  if (a.state != 'running') return;
  if (voiceTarget && STORM > 0.45 && (HU.thunder -= dt) < 0) {
    HU.thunder = hN(14, 45);
    soundEffect('thunder');
  }
  if (!musicTarget) {
    HU.next = 0;
    HU.running = false;
    return;
  }
  if (HU.next < t) {
    HU.next = t + 0.15;
    if (!HU.running) {
      HU.period = HU.beat = 0;
    }
  }
  HU.running = true;
  while (HU.next < t + 0.35) HU.next += musicDuration(HU.next);
}
