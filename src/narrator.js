// ---------- narrator: reads a film subtitle aloud and turns the music down meanwhile
// The only sound in the game that is downloaded (recordings from data/narration), and only in a film with the sound on. A subtitle without
// a recording, a network outage or an unknown format mean only silence; the film never waits for the voice and runs the same with and without it.
const NARRATOR = (() => {
  const LEAD = 0.6, // s; the music starts to fade with the subtitle, the voice comes once the subtitle is visible
    TOO_LATE = 2.5, // s; a recording that arrives later would already speak into the next event
    REWIND_S = 0.25; // s; after a pause a bit where the voice ended is repeated
  let turnedOn = true,
    subtitle = '', // the subtitle the voice belongs to right now
    still = false,
    order = 0, // recognises a recording that arrived only after the subtitle had changed
    when = 0, // time of the audio context when the subtitle appeared
    sentence = null, // { sound, pos: how much has been heard, from: when it would have started from the beginning, s: source, g: its volume }
    list = null, // Promise with a map of text → address
    forwards = false,
    output = null;
  const fileList = new Map(), // address → Promise with a packed recording; only the one that is to be said is unpacked
    oneLine = (t) => (t || '').replace(/\s+/g, ' ').trim(),
    nowState = () => AU.a.currentTime;

  async function downloadFile(url, how) {
    const o = await fetch(url);
    if (!o.ok) throw Error(`${url}: ${o.status}`);
    return o[how]();
  }
  const loadList = () =>
      (list ||= downloadFile(NARRATION_LIST, 'json')
        .then(
          (n) =>
            new Map(n.rows.filter((r) => r[LANG] && r.file?.[LANG]).map((r) => [r[LANG], r.file[LANG][0]])),
        )
        .catch((e) => {
          list = null; // the next subtitle tries again
          throw e;
        })),
    loadFile = (url) => {
      if (!fileList.has(url))
        fileList.set(
          url,
          downloadFile(url, 'arrayBuffer').catch((e) => {
            fileList.delete(url);
            throw e;
          }),
        );
      return fileList.get(url);
    };
  // the rest of the film downloads one recording at a time in the background, so that the voice does not wait for the network
  async function preload() {
    if (forwards) return;
    forwards = true;
    try {
      for (const url of (await loadList()).values()) await loadFile(url);
    } catch (e) {
      forwards = false;
    }
  }

  async function sayIt(text) {
    const p = ++order;
    when = nowState();
    try {
      const url = (await loadList()).get(text);
      if (!url) return;
      // the decoder takes the data, hence a copy: the same sentence may be heard again
      const sound = await AU.a.decodeAudioData((await loadFile(url)).slice(0));
      if (p != order || nowState() - when > TOO_LATE) return;
      sentence = { sound, pos: 0, from: 0, s: null, g: null };
      release();
    } catch (e) {}
  }
  function release() {
    if (!sentence || sentence.s || still) return;
    if (!output) {
      output = AU.a.createGain();
      output.gain.value = loudness();
      output.connect(AU.om);
    }
    const s = AU.a.createBufferSource(),
      g = AU.a.createGain(),
      t = Math.max(nowState() + 0.02, when + LEAD);
    s.buffer = sentence.sound;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.04);
    s.connect(g).connect(output);
    s.start(t, sentence.pos);
    s.onended = () => {
      if (sentence && sentence.s == s) sentence = null;
    };
    Object.assign(sentence, { s, g, from: t - sentence.pos });
  }
  function cutOff() {
    if (!sentence || !sentence.s) return;
    const { s, g } = sentence,
      t = nowState();
    sentence.pos = Math.max(0, t - sentence.from - REWIND_S);
    sentence.s = sentence.g = null;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, 0.06);
    s.stop(t + 0.4);
  }
  // the reef and the music have their own sliders, the voice keeps to the louder one
  const loudness = () => Math.min(1.5, Math.max(voiceTarget, musicTarget) * 2.2);

  return {
    // Every frame: what the film is showing, { subtitle, pause }, or null when none is running
    follow(film) {
      const pause = !!(film && film.pause),
        playing = !!(film && turnedOn && NARRATION_LIST && AU && soundPlaying()),
        // during a pause the film puts the sound to sleep too; the sentence still stays half read, it is decided only after it
        text = pause ? subtitle : playing ? oneLine(film.subtitle) : '';
      if (playing) preload();
      if (text != subtitle) {
        subtitle = text;
        order++;
        cutOff();
        sentence = null;
        if (text) sayIt(text);
      }
      if (pause != still) {
        still = pause;
        if (still) cutOff();
        else release();
      }
      if (still && AU) when = nowState(); // a pause does not count to the delay
      if (output) output.gain.setTargetAtTime(loudness(), nowState(), 0.1);
    },
    toggle(v) {
      turnedOn = v;
    },
    // what the volume of the music and the reef should be multiplied by during speech
    mute: (howMany) => (sentence && sentence.s ? howMany : 1),
    speaks: () => !!(sentence && sentence.s && nowState() >= sentence.from + sentence.pos),
  };
})();
