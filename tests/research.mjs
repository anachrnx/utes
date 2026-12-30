// Checks the logic of the Research mode in Node without a browser: node tests/research.mjs
// It checks the #research preset, remembering the mode and an old save, the hidden Film mode,
// the history adapter (without #55 and with #55), explanations for all indicators (cs/en),
// choosing at most three marks of animals and hiding behind a coral.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PRESETS } from '../scripts/presets.mjs';
import { launchReef } from './live-reef.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};

// 1. The #research preset and README
{
  const p = PRESETS.addresses.research || '';
  over('the #research preset turns on the panel and the Research mode', p.includes('panel=1') && p.includes('mode=research'), p);
  const readme = fs.readFileSync(path.join(HERE, '../README.md'), 'utf8');
  over('README mentions #research', readme.includes('#research'));
}

// 2. The default Reef mode starts nothing and an old save loads unchanged
{
  const o = await launchReef(
    'state=0&days=60',
    `window.OUT_DIR = { mode: researchModeOn(), dom: !!researchDom };`,
  );
  over('without the panel and #research the mode is Reef and no DOM is created', o.mode === 'reef' && !o.dom, JSON.stringify(o));
}

// 3. An old localStorage (utes-panel without the key mode) and remembering the mode between visits
{
  const storageDir = { 'utes-panel': JSON.stringify({ sunRays: 1.2, sound: 40 }) };
  const ls = {
    getItem: (k) => (k in storageDir ? storageDir[k] : null),
    setItem: (k, v) => (storageDir[k] = String(v)),
    removeItem: (k) => delete storageDir[k],
  };
  const a = await launchReef(
    'panel=1&days=60',
    `const old = researchModeOn();
     const sunRays = SETTINGS.sunRays;
     researchSetMode('research', true);
     window.OUT_DIR = { old, sunRays, isNew: researchModeOn() };`,
    { window: { localStorage: ls } },
  );
  over('an old utes-panel save loads in the Reef mode', a.old === 'reef' && a.sunRays === 1.2, JSON.stringify(a));
  over('switching to Research saves the mode to utes-panel', JSON.parse(storageDir['utes-panel']).mode === 'research');

  // A new visit to the same page: the Research mode stays remembered
  const b = await launchReef(
    'panel=1&days=60',
    `window.OUT_DIR = { mode: researchModeOn(), film: researchGuardMode('film') };`,
    { window: { localStorage: ls } },
  );
  over('the Research mode is remembered between visits', b.mode === 'research', JSON.stringify(b));
  over('Film is not remembered as a mode', b.film === 'reef', b.film);

  // A saved film mode (a damaged save) falls back to Reef and the film does not start by itself
  storageDir['utes-panel'] = JSON.stringify({ mode: 'film' });
  const c = await launchReef(
    'panel=1&days=60',
    `window.OUT_DIR = { mode: researchModeOn(), running: FILM_RUNNING };`,
    { window: { localStorage: ls } },
  );
  over('a saved Film falls back to Reef', c.mode === 'reef' && !c.running, JSON.stringify(c));
}

// 4. Explanations and trends for all 10 indicators, texts cs/en, reaction to the state of the reef
{
  const o = await launchReef(
    'panel=1&mode=research&days=60',
    `const keys = RESEARCH_INDICATORS.map((u) => u.k);
     const results = Object.fromEntries(keys.map((k) => [k, researchExplanation(k)]));
     // Simulation of a neglected reef with strong algae and a storm
     ECO.r = Array(12).fill(0.85);
     ECO.neglect = 0.7;
     ECO.k = 0.85;
     STORM = 0.9;
     ECO.turbidity = 0.1;
     const kBad = researchExplanation('k');
     const turbidityStorm = researchExplanation('turbidity');
     // Check of the cs and en keys
     const csKeys = Object.keys(RESEARCH_TEXTS.cs.indicators).sort().join(',');
     const enKeys = Object.keys(RESEARCH_TEXTS.en.indicators).sort().join(',');
     const csPot = Object.keys(RESEARCH_TEXTS.cs.needs).sort().join(',');
     const enPot = Object.keys(RESEARCH_TEXTS.en.needs).sort().join(',');
     window.OUT_DIR = { keys, results, kBad, turbidityStorm, languagesMatch: csKeys === enKeys && csPot === enPot };`,
  );
  const allOk = o.keys.every((k) => {
    const v = o.results[k];
    return (
      v &&
      isFinite(v.value) &&
      ['upward', 'downward', 'steady'].includes(v.trend) &&
      v.recap.length > 5 &&
      Array.isArray(v.reasons) &&
      v.reasons.length >= 1
    );
  });
  over('each of the 10 indicators has a computed trend and an explanation', allOk, `${o.keys.length} indicators`);
  over(
    'the explanation of corals reacts to algae and neglect with a falling trend',
    o.kBad.trend === 'downward' && o.kBad.reasons.some(([, t]) => t.toLowerCase().includes('řas')),
    `${o.kBad.trend}: ${o.kBad.reasons.map((d) => d[1]).join(' | ')}`,
  );
  over(
    'the explanation of turbidity reacts to a storm with a rising trend',
    o.turbidityStorm.trend === 'upward' && o.turbidityStorm.reasons.some(([, t]) => t.toLowerCase().includes('vítr')),
    `${o.turbidityStorm.trend}: ${o.turbidityStorm.reasons.map((d) => d[1]).join(' | ')}`,
  );
  over('texts cs and en have the same sets of keys', o.languagesMatch);
}

// 5. The history adapter without #55 (live fallback) and with #55 (ecoHistory)
{
  const o = await launchReef(
    'panel=1&mode=research&days=60',
    `T = 0; researchRecord(0, true);
     T = 2; ECO.k = 0.72; researchRecord(2, false);
     T = 4; ECO.k = 0.65; researchRecord(4, false);
     const without55 = researchHistory('k', 20);
     // Connecting a simulated history from #55 (17 columns)
     const originalHistory = ecoHistory;
     ecoHistory = () => ({
       samples: [
         [10, 0.4, 0.35, 0.88, 0.9, 0.95, 0, 0, 0.3, 1, 1, 1, 1, 1, 1, 1, 1],
         [11, 0.45, 0.42, 0.81, 0.88, 0.9, 0.1, 0.05, 0.42, 1, 1, 1, 1, 1, 1, 1, 1],
         [12, 0.5, 0.5, 0.74, 0.85, 0.85, 0.2, 0.1, 0.55, 1, 1, 1, 1, 1, 1, 1, 1],
       ],
       events: [[11.5, 'thunderstorm', '', '', null, 0.7]],
     });
     const s55 = researchHistory('k', 20);
     const s55Algae = researchHistory('r', 20);
     const s55Satiety = researchHistory('s', 20); // s is not in the 17-column record of #55 -> a safe fallback
     ecoHistory = originalHistory;
     window.OUT_DIR = { without55, s55, s55Algae, s55Satiety };`,
  );
  over(
    'the history adapter works without #55 (a live ring record)',
    o.without55.source === 'live' && o.without55.body.length >= 3 && Math.abs(o.without55.body.at(-1)[1] - 0.65) < 1e-4,
    `${o.without55.body.length} samples`,
  );
  over(
    'the history adapter reads ecoHistory (#55) and events',
    o.s55.source === 'history' &&
      o.s55.body.length === 3 &&
      o.s55.body[2][1] === 0.74 &&
      o.s55.events.length === 1 &&
      o.s55Algae.body[2][1] === 0.55 &&
      o.s55Satiety.source === 'live',
    `k=${o.s55.body.map((b) => b[1]).join('→')}, ud=${o.s55.events.length}`,
  );
}

// 6. Marks on animals: at most 3, priority by urgency/nearness, at most 1 from a school and hiding behind a coral
{
  const o = await launchReef(
    'panel=1&mode=research&days=60',
    `{ camera();
     // Place 5 fish right in front of the camera at various places in the picture
     const fish5 = FISH.filter((F) => !F.outside && !F.leaving).slice(0, 5);
     const pos = [[-16, 4, 10], [-6, 8, 12], [6, 3, 14], [14, 10, 10], [-2, -6, 8]];
     fish5.forEach((F, i) => {
       F.p = [...pos[i]];
       F.needState.hunger = 0.4 + i * 0.05;
       F.needState.fear = 0;
       F.needState.tiredness = 0;
       F.needState.parasites = 0;
       F.needState.wants = 'hunger';
     });
     // Frighten the fifth fish strongly: it has to be picked even though there are 5 of them
     fish5[4].needState.fear = 0.95;
     fish5[4].needState.wants = 'fear';
     researchPickAnimals();
     const active = researchSlots.filter((s) => s.F);
     const hasFrightened = active.some((s) => s.F === fish5[4] && s.pot === 'fear');

     // Hiding behind a coral: put a coral ball exactly between the point [0, 5, 0] and the camera EYE
     const point = [0, 5, 0];
     const withoutCorals = researchCovered(...point);
     COLLISION_FIELD.push([EYE[0] * 0.4, 5 + (EYE[1] - 5) * 0.4, EYE[2] * 0.4, 6]);
     const behindCoral = researchCovered(...point);
     COLLISION_FIELD.pop();
     window.OUT_DIR = { count: active.length, hasFrightened, withoutCorals, behindCoral }; }`,
  );
  over('marks show on at most three animals', o.count > 0 && o.count <= 3, `picked ${o.count}`);
  over('an urgently frightened fish gets priority', o.hasFrightened);
  over('hiding behind a coral recognises a free view and a coral in front of the animal', !o.withoutCorals && o.behindCoral, `${o.withoutCorals} → ${o.behindCoral}`);
}

// 7. The chosen day of the timeline: graphs and cards read its history and the UI says which day is shown
{
  const o = await launchReef(
    'panel=1&mode=research&days=60',
    `{
      const h60 = researchHistory('k', 60);
      reefToDay(30, { withoutRedraw: true });
      const h = researchHistory('k', 60);
      const hS = researchHistory('s', 60);
      const hHl = researchHistory('hl', 60);
      const v = researchExplanation('k');
      const dayText = researchDayText();
      const dayTextEn = RESEARCH_TEXTS.en.browsedDay(30);
      const timelineText = RESEARCH_TEXTS.cs.historyDay(30, 0, 30);
      window.OUT_DIR = {
        h60, h, hS, hHl, v, dayText, dayTextEn, timelineText,
        ecoK: ECO.k, timelineDay: TIMELINE.day, browsing: TIMELINE.browsing,
        dayCs: RESEARCH_TEXTS.cs.browsedDay(30),
        dayEn: RESEARCH_TEXTS.en.browsedDay(30),
      };
    }`,
  );
  const b = o.h.body;
  over(
    'the chosen day of the timeline has its own history from the beginning to that day, not the live record',
    o.h.source === 'day' &&
      o.h.day === 30 &&
      b.length >= 20 &&
      b[0][0] === 0 &&
      b[b.length - 1][0] === 30 &&
      Math.abs(b[b.length - 1][1] - o.ecoK) < 1e-6,
    `source ${o.h.source}, ${b.length} samples, last ${b.at(-1)[0]} / ${b.at(-1)[1].toFixed(4)}, ECO ${o.ecoK.toFixed(4)}`,
  );
  over(
    'satiety and silt have a history for the chosen day of the timeline too',
    o.hS.source === 'day' && o.hS.body.length >= 20 && o.hHl.source === 'day' && o.hHl.body.length >= 20,
    `${o.hS.source}/${o.hS.body.length}, ${o.hHl.source}/${o.hHl.body.length}`,
  );
  over(
    'the value and trend cards show the chosen day',
    Math.abs(o.v.value - o.ecoK) < 1e-6 && o.v.trend === 'steady' && o.v.target < 1,
    `value ${o.v.value.toFixed(4)}, trend ${o.v.trend}, target ${o.v.target.toFixed(4)}`,
  );
  over(
    'the UI says clearly which day is shown (in Czech and English)',
    o.dayText.includes('30') &&
      o.dayTextEn.includes('30') &&
      o.dayText.includes('den') &&
      o.dayTextEn.toLowerCase().includes('day') &&
      o.dayCs.includes('30') &&
      o.dayEn.includes('30') &&
      o.timelineText.includes('30'),
    `${o.dayText} | ${o.dayTextEn}`,
  );
}

// 8. The explanation, target and trend respect an active disturbance (the same model as the simulation)
{
  const o = await launchReef(
    'panel=1&mode=research&days=60',
    `{
      const front = researchExplanation('k');
      disturbanceLaunch('warming', 1);
      for (let i = 0; i < 7; i++) ecoStep(ECO, ecoInput(), 1);
      const v = researchExplanation('k');
      const vr = researchExplanation('r');
      const k0 = ECO.k;
      ecoStep(ECO, ecoInput(), 0.05);
      const kPo = ECO.k;
      window.OUT_DIR = { front, v, vr, k0, kPo, bleach: ECO.bleach };
    }`,
  );
  const warmth = o.v.reasons.find(([, t]) => /oteplení/i.test(t));
  const warmthR = o.vr.reasons.find(([, t]) => /oteplení/i.test(t));
  over(
    'corals drop in warming: the trend, target and reason match the simulation',
    o.k0 < 0.7 &&
      o.v.trend === 'downward' &&
      o.v.change < 0 &&
      o.v.target < 0.5 &&
      Math.sign(o.kPo - o.k0) === Math.sign(o.v.target - o.k0) &&
      !!warmth &&
      warmth[0] === '-',
    `k ${o.k0.toFixed(2)} → ${o.kPo.toFixed(2)}, target ${o.v.target.toFixed(2)}, trend ${o.v.trend}, reasons ${o.v.reasons.map((d) => d[0] + d[1]).join(' | ')}`,
  );
  over(
    'the explanation of algae in warming names the warming as a positive cause',
    !!warmthR && warmthR[0] === '+',
    o.vr.reasons.map((d) => d[0] + d[1]).join(' | '),
  );
}

process.exit(errorCount ? 1 : 0);
