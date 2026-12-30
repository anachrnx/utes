// Checks the timeline of the reef without a browser: node tests/timeline.mjs
// It tests determinism (the same day -> the same reef from anywhere), smooth playback of the first 60 days one animal at a time,
// untouched saved progress in #game (also when closing the page while browsing), the return to the present and the adaptive step.
import { launchReef, launchBeside } from './live-reef.mjs';

let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};

const SHARED = `
  const fingerprint = () => ({
    daysOf: DAYS,
    storminess: +STORM.toFixed(6),
    corals: CORALS.map((c) => [+c.v.toFixed(6), c.day, +c.b.toFixed(6), c.M ? [...c.M].map((x) => +x.toFixed(5)) : null]),
    eco: {
      z: ECO.z, p: ECO.p, k: ECO.k, s: ECO.s, a: ECO.a, h: ECO.h, turbidity: ECO.turbidity, neglect: ECO.neglect,
      r: [...ECO.r], n: { ...ECO.n },
    },
    fishes: FISH.map((F) => [F.timelineId || F.n, F.n, +F.k.toFixed(5), F.p.map((x) => +x.toFixed(4)), F.needState.hunger, F.needState.parasites]),
    schools: SCHOOLS.map((h) => [h.j, h.M, h.c.map((x) => +x.toFixed(4)), h.F.map((F) => [F.n, +F.k.toFixed(5), F.p.map((x) => +x.toFixed(4))])]),
    morays: MORAY ? [MORAY.i, MORAY.p.map((x) => +x.toFixed(4)), MORAY.hl.map((x) => +x.toFixed(4))] : null,
  });
`;

const testCount = [
  // 1. Determinism: a jump to any day always gives exactly the same reef
  (async () => {
    const o = await launchBeside(
      'state=0&days=60',
      `{${SHARED}
        reefToDay(0, { withoutRedraw: true });
        const d0 = fingerprint();
        reefToDay(30, { withoutRedraw: true });
        const a30 = fingerprint();

        // a jump to the end, a camera move, another state of randomness and back to day 30
        reefToDay(750, { withoutRedraw: true });
        whereTo.y = -84; whereTo.cy = -84; camera();
        for (let i = 0; i < 37; i++) rn();
        reefToDay(30, { withoutRedraw: true });
        const b30 = fingerprint();

        reefToDay(45, { withoutRedraw: true });
        const d45 = fingerprint();
        reefToDay(300, { withoutRedraw: true });
        const d300 = fingerprint();

        window.OUT_DIR = {
          same30: JSON.stringify(a30) === JSON.stringify(b30),
          d0Corals: d0.corals.filter((c) => c[0] > 0).length,
          d0Fish: d0.fishes.length,
          d0Schools: d0.schools.length,
          d30Corals: a30.corals.filter((c) => c[0] > 0).length,
          d30Fish: a30.fishes.length,
          d30Schools: a30.schools.length,
          d30Moray: !!a30.morays,
          d45Storm: d45.storminess,
          d45Turbidity: d45.eco.turbidity,
          ecoChanges: Math.abs(d0.eco.k - a30.eco.k) > 0.05 && Math.abs(d0.eco.n.groupers - d300.eco.n.groupers) > 0.2,
          events: timelineEvents().map((u) => u.type),
          samples: TIMELINE_HOOKS.samples(0, 60).length,
        };
      }`,
      { seed: 1 },
    );
    return [
      ['dragging to day 30 always gives the same reef (corals, fish, schools, moray, ecosystem)', o.same30],
      [
        'day 0 has only the first coral and one fish',
        o.d0Corals === 1 && o.d0Fish === 1 && o.d0Schools === 0,
        `corals ${o.d0Corals}, fish ${o.d0Fish}, schools ${o.d0Schools}`,
      ],
      [
        'day 30 has grown corals, schools, predators and a moray',
        o.d30Corals >= 25 && o.d30Fish >= 8 && o.d30Schools === 3 && o.d30Moray,
        `corals ${o.d30Corals}, fish ${o.d30Fish}, schools ${o.d30Schools}, moray ${o.d30Moray}`,
      ],
      [
        'a storm day (45) raises the storm and turbidity',
        o.d45Storm > 0.7 && o.d45Turbidity > 0.15,
        `storm ${o.d45Storm.toFixed(2)}, turbidity ${o.d45Turbidity.toFixed(2)}`,
      ],
      ['the ecosystem develops with the age of the reef', o.ecoChanges],
      [
        'the timeline gives marks of corals, arrivals, storms and hunts and samples for graphs',
        ['coral', 'arrival', 'thunderstorm', 'hunt'].every((t) => o.events.includes(t)) && o.samples >= 10,
        `${o.events.length} marks, ${o.samples} samples`,
      ],
    ];
  })(),

  // 2. Playing the first 60 days in a minute: corals grow and animals arrive one at a time without deleting
  (async () => {
    const o = await launchBeside(
      'state=0&days=60',
      `{
        let animalCount = () => FISH.length + SCHOOLS.reduce((s, h) => s + h.F.length, 0) + (MORAY ? 1 : 0);
        timelinePlay(0);
        const firstYellow = FISH[0],
          kor0 = CORALS.filter((c) => c.v > 0).length,
          v0 = CORALS[0].v;
        let front = animalCount(),
          maxGrowth = 0,
          arrivals = 0,
          redraw = 0,
          lastDrawn = TIMELINE.drawnDay;

        const dt = 1 / 60;
        for (let i = 0; i < 60 * 60; i++) {
          T += dt;
          TK += dt;
          lifeStep(dt);
          timelineStep(dt);
          if (TIMELINE.drawnDay !== lastDrawn) {
            redraw++;
            lastDrawn = TIMELINE.drawnDay;
          }
          const nowState = animalCount();
          if (nowState > front) {
            maxGrowth = Math.max(maxGrowth, nowState - front);
            arrivals++;
          }
          front = nowState;
        }
        window.OUT_DIR = {
          day: TIMELINE.day,
          drawn: TIMELINE.drawnDay,
          kor0,
          kor60: CORALS.filter((c) => c.v > 0).length,
          v0,
          v60: CORALS[0].v,
          sameYellow: FISH.includes(firstYellow),
          maxGrowth,
          arrivals,
          animals60: front,
          kinds: [...new Set([...FISH.map((F) => F.n), ...SCHOOLS.map((h) => h.j), ...(MORAY ? ['moray'] : [])])],
          redraw,
        };
      }`,
      { seed: 2 },
    );
    return [
      [
        'at 1× the first 60 days play in a minute',
        Math.abs(o.day - 60) < 0.25 && o.drawn >= 58,
        `day ${o.day.toFixed(1)}, drawn ${o.drawn}`,
      ],
      [
        'corals visibly grow during playback',
        o.kor0 === 1 && o.kor60 >= 38 && o.v60 > o.v0 + 0.25,
        `corals ${o.kor0} → ${o.kor60}, main ${o.v0.toFixed(2)} → ${o.v60.toFixed(2)}`,
      ],
      [
        'animals arrive one at a time and existing fish do not disappear',
        o.sameYellow && o.maxGrowth === 1 && o.arrivals >= 20,
        `max at once ${o.maxGrowth}, arrivals ${o.arrivals}, total ${o.animals60}`,
      ],
      [
        'on day 60 all main species are present including predators and the moray',
        ['yellowTang', 'blueTang', 'clownfish', 'butterflyfish', 'lionfish', 'grouper', 'jack', 'moray', 'chromis', 'anthias', 'flashlight'].every(
          (d) => o.kinds.includes(d),
        ),
        o.kinds.join(', '),
      ],
      [
        'redrawing tiles is batched (not every frame)',
        o.redraw >= 20 && o.redraw <= 90,
        `${o.redraw} redraws in 3600 frames`,
      ],
    ];
  })(),

  // 3. Protection of the saved progress in #game + closing the page while browsing + a safe return
  (async () => {
    const savedState0 = JSON.stringify({
      days: 42,
      day: '2026-12-28',
      first: false,
      seen: 40,
      host: { day: 20820, n: 2 },
      eco: {
        z: 0.45,
        p: 0.39,
        r: Array(12).fill(0.31),
        k: 0.87,
        s: 0.71,
        a: 0.92,
        h: 0.95,
        turbidity: 0.02,
        sp: [],
        neglect: 0.04,
        care: 0.8,
        kh: 0,
        hl: 0,
        oc: [],
        sn: [],
        st: [],
        n: { c: 0.93, a: 0.97, h: 1.02, b: 0.96, groupers: 0.91, lionfishes: 0.95, morays: 0.98, jacks: 0.94 },
        scar: [],
      },
      ecoT: 1797999000000,
    });
    const storedMemory = new Map([['utes', savedState0]]);
    const writes = [],
      pagehide = [];
    const o = await launchReef(
      'panel=1',
      `{
        const origDays = DAYS,
          origEcoK = ECO.k,
          origEcoNc = ECO.n.c,
          origFirstFish = FISH[0],
          origFishCount = FISH.length,
          eventsDay = [];
        const stBefore = localStorage.getItem('utes');

        // a listener for the change of the day (for graphs and indicators)
        TIMELINE.listeners.push((s) => eventsDay.push(s.day));

        // 1) entering the timeline, playing, a jump to day 400, an attempt to feed and save
        reefToDay(0, { withoutRedraw: true });
        timelinePlay(0);
        for (let i = 0; i < 180; i++) { T += 1/60; lifeStep(1/60); timelineStep(1/60); }
        reefToDay(400, { withoutRedraw: true });
        feed(400, 300);
        ecoSave();
        saveState();
        // simulation of closing the page while browsing (pagehide)
        for (const f of window._pagehide) f();

        const writesWhileBrowsing = window._writes.length,
          stAfterClose = localStorage.getItem('utes'),
          browsingBeforeReturn = timelineBrowsing();

        // 2) one tap returns the reef to the live present
        timelineReturn();
        const afterReturn = {
          browsing: timelineBrowsing(),
          daysOf: DAYS,
          stDays: ST.days,
          ecoK: ECO.k,
          ecoNc: ECO.n.c,
          sameFish: FISH[0] === origFirstFish,
          fishCount: FISH.length,
        };

        // 3) after the return saving works normally again and saves the present, not day 400
        ecoSave();
        const savedAfterReturn = JSON.parse(localStorage.getItem('utes'));

        window.OUT_DIR = {
          preview: PREVIEW,
          stSame: stBefore === stAfterClose,
          writesWhileBrowsing,
          browsingBeforeReturn,
          afterReturn,
          origDays,
          origEcoK,
          origEcoNc,
          origFishCount,
          savedAfterReturnDays: savedAfterReturn.days,
          savedAfterReturnK: savedAfterReturn.eco.k,
          announcement: eventsDay.length,
        };
      }`,
      {
        seed: 3,
        window: {
          _writes: writes,
          _pagehide: pagehide,
          addEventListener(t, f) {
            if (t == 'pagehide') pagehide.push(f);
          },
          localStorage: {
            getItem: (k) => (storedMemory.has(k) ? storedMemory.get(k) : null),
            setItem: (k, v) => {
              if (k == 'utes') writes.push(v);
              storedMemory.set(k, String(v));
            },
            removeItem: (k) => storedMemory.delete(k),
          },
        },
      },
    );
    return [
      [
        'browsing time in #game never writes to localStorage (not even when feeding or closing the page)',
        !o.preview && o.browsingBeforeReturn && o.writesWhileBrowsing === 0 && o.stSame,
        `writes ${o.writesWhileBrowsing}, same state: ${o.stSame}`,
      ],
      [
        'the return to the present restores exactly the original age, ecosystem and fish',
        !o.afterReturn.browsing &&
          o.afterReturn.daysOf === o.origDays &&
          o.afterReturn.stDays === 42 &&
          Math.abs(o.afterReturn.ecoK - o.origEcoK) < 1e-6 &&
          Math.abs(o.afterReturn.ecoNc - o.origEcoNc) < 1e-6 &&
          o.afterReturn.sameFish &&
          o.afterReturn.fishCount === o.origFishCount,
        `days ${o.afterReturn.daysOf} == ${o.origDays}, fishes ${o.afterReturn.fishCount}`,
      ],
      [
        'after the return saving works and saves the present (not day 400)',
        o.savedAfterReturnDays === 42 && Math.abs(o.savedAfterReturnK - o.origEcoK) < 1e-3,
        `saved days=${o.savedAfterReturnDays}, k=${o.savedAfterReturnK}`,
      ],
      ['changes of the day report the state to graphs and indicators', o.announcement >= 3, `${o.announcement} reports`],
    ];
  })(),

  // 4. Adaptive step with slow frames (Duo)
  (async () => {
    const o = await launchBeside(
      'state=0&days=60',
      `{
        let redrawFast = 0, redrawSlow = 0;

        // a smooth run (60 FPS, 20 s at 2× = 40 days)
        timelineSpeed(2);
        timelinePlay(0);
        let p = TIMELINE.drawnDay;
        for (let i = 0; i < 20 * 60; i++) {
          T += 1/60;
          timelineStep(1/60);
          if (TIMELINE.drawnDay !== p) { redrawFast++; p = TIMELINE.drawnDay; }
        }
        const adaptFast = TIMELINE.adapt, dayFast = TIMELINE.day;

        // a slow device (~22 FPS, 20 s at 2× = 40 days)
        TIMELINE.frameMs = 16.7;
        TIMELINE.adapt = 1;
        timelinePlay(0);
        p = TIMELINE.drawnDay;
        for (let i = 0; i < 20 * 22; i++) {
          T += 1/22;
          timelineStep(1/22);
          if (TIMELINE.drawnDay !== p) { redrawSlow++; p = TIMELINE.drawnDay; }
        }
        const adaptSlow = TIMELINE.adapt, daySlow = TIMELINE.day;

        window.OUT_DIR = { adaptFast, adaptSlow, redrawFast, redrawSlow, dayFast, daySlow };
      }`,
      { seed: 4 },
    );
    return [
      [
        'with slow drawing it makes the step larger and redraws less instead of stuttering',
        o.adaptSlow > o.adaptFast * 1.5 && o.redrawSlow < o.redrawFast && Math.abs(o.daySlow - 40) < 0.5,
        `adapt ${o.adaptFast.toFixed(2)} → ${o.adaptSlow.toFixed(2)}, redraws ${o.redrawFast} → ${o.redrawSlow}`,
      ],
    ];
  })(),
  // 5. The button back to the present is enabled after a change of the day (dragging, keyboard, playback)
  (async () => {
    const o = await launchBeside(
      'state=0&days=60',
      `{
        const el = () => ({ dataset: {}, style: { setProperty() {} }, textContent: '', innerHTML: '', value: '0', disabled: false, setAttribute(k, v) { this[k] = v; } });
        TIMELINE.ui = {
          stripe: { addEventListener() {} },
          play: el(), rate: el(), day: el(), happening: el(), now: el(),
          fill: { style: { setProperty() {} } }, pos: el(), markers: el(), events: [],
        };
        timelineRefreshUi(true);
        const front = { disabled: TIMELINE.ui.now.disabled, back: TIMELINE.ui.now.dataset.back, txt: TIMELINE.ui.now.textContent };
        // dragging the slider and the keyboard change the day by the same function reefToDay()
        reefToDay(30, { withoutRedraw: true });
        const afterDrag = { disabled: TIMELINE.ui.now.disabled, back: TIMELINE.ui.now.dataset.back, txt: TIMELINE.ui.now.textContent, aria: TIMELINE.ui.now['aria-label'] };
        // a change of the day by the keyboard (PageDown/Home/End) goes the same way
        reefToDay(45, { withoutRedraw: true });
        const afterKeyboard = { disabled: TIMELINE.ui.now.disabled, back: TIMELINE.ui.now.dataset.back };
        timelineReturn();
        const afterReturn = { disabled: TIMELINE.ui.now.disabled, back: TIMELINE.ui.now.dataset.back, txt: TIMELINE.ui.now.textContent };
        window.OUT_DIR = { front, afterDrag, afterKeyboard, afterReturn, expectedBack: timelineText('back'), expectedLive: timelineText('living') };
      }`,
      { seed: 5 },
    );
    return [
      [
        'after dragging or changing the day by the keyboard the Now button is enabled and after the return disabled again',
        o.front.disabled === true &&
          o.afterDrag.disabled === false &&
          o.afterDrag.back === '1' &&
          o.afterDrag.txt === o.expectedBack &&
          o.afterKeyboard.disabled === false &&
          o.afterReturn.disabled === true &&
          o.afterReturn.back === '0' &&
          o.afterReturn.txt === o.expectedLive,
        JSON.stringify(o),
      ],
    ];
  })(),

  // 6. Disturbances are drawn right on the timeline with their start and length, have a readable description and react to a tap
  (async () => {
    const o = await launchBeside(
      'state=0&days=60',
      `{
        const el = () => ({ dataset: {}, style: { setProperty() {} }, textContent: '', innerHTML: '', value: '0', disabled: false, setAttribute(k, v) { this[k] = v; } });
        TIMELINE.ui = {
          stripe: { addEventListener() {} },
          play: el(), rate: el(), day: el(), happening: el(), now: el(),
          fill: { style: { setProperty() {} } }, pos: el(), markers: el(), events: [],
        };
        ECO_HIST.t = 100;
        disturbanceLaunch('warming', 0.75);
        const ud = timelineEvents().filter((u) => u.type == 'disturbance');
        timelineDrawMarkers();
        const html = TIMELINE.ui.markers.innerHTML;
        const clicked = ud[0] ? timelineDisturbanceDay(ud[0].day) : null;
        window.OUT_DIR = {
          ud,
          html,
          dayAfterClick: TIMELINE.day,
          browsingAfterClick: TIMELINE.browsing,
          clickDay: clicked ? clicked.day : null,
        };
      }`,
      { seed: 6 },
    );
    const u = o.ud[0];
    return [
      [
        'a disturbance is a mark on the timeline with a start, a length and a readable description',
        o.ud.length === 1 &&
          u.day === 100 &&
          Math.abs(u.end - 118) < 0.01 &&
          Math.abs(u.duration - 18) < 0.01 &&
          u.power === 75 &&
          u.description.includes('Oteplení vody') &&
          u.description.includes('100. den') &&
          u.description.includes('18 dní'),
        JSON.stringify(o.ud),
      ],
      [
        'the mark of a disturbance is a button with a length and description, a tap jumps to its day',
        o.html.includes('<button') &&
          o.html.includes('class="timeline-disturbance"') &&
          o.html.includes('data-disturbance="warming"') &&
          o.html.includes('left:12.50%') &&
          o.html.includes('width:2.25%') &&
          o.html.includes('aria-label="Oteplení vody') &&
          o.html.includes('title="Oteplení vody'),
        o.html.slice(0, 180),
      ],
      ['a tap on the mark of a disturbance sets its day and reports browsing', o.dayAfterClick === 100 && o.browsingAfterClick === true, `day ${o.dayAfterClick}`],
    ];
  })(),

];

for (const cast of await Promise.all(testCount)) for (const r of cast) over(...r);
process.exit(errorCount ? 1 : 0);
