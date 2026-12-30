// Checks that fish do not get stuck at corals and rock: node tests/stuck-fish.mjs
// Lets a real reef (tests/live-reef.mjs) run for ten minutes on an old and a young reef with several seeds.
// A fish wants to swim (it does not sleep, rest, hide or eat and is not at the cleaner or at home in the anemone), but near
// rock or a coral it moves in 2.5 s by less than 20% of what its speed should give.
// Every continuous run of such samples is an episode. The number, length and species are watched, the grouper separately.
// For every longer case it prints an address that opens it in the browser (npm run dev).
import { launchBeside } from './live-reef.mjs';
import { PROBE_CODE } from './stuck-probe.mjs';
import { repro } from './repro.mjs';

const SEC = 600,
  // an old reef has the most corals and fish and getting stuck for long shows only with some seeds, so eight of them run
  SEEDS = { 800: [1, 2, 3, 4, 5, 6, 7, 8], 60: [1, 2] },
  tasksList = [];
for (const days of [800, 60]) for (const seed of SEEDS[days]) tasksList.push({ days, seed, address: `state=0&days=${days}` });
const results = await Promise.all(tasksList.map((u) => launchBeside(u.address, PROBE_CODE(SEC), { seed: u.seed })));

let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const description = (v) => `${v.n} episodes, total ${v.time.toFixed(1)} s (continuously ${v.span.toFixed(1)} s), longest ${v.max.toFixed(1)} s (continuously ${v.maxSpan.toFixed(1)} s)`;
let total = 0,
  totalSpan = 0,
  best = 0,
  bestSpan = 0,
  minFrom = 99,
  fishCount = 0,
  grouper = { n: 0, time: 0, span: 0, max: 0, maxSpan: 0, by: {}, top: [] };
let episodesTotal = 0;
for (let i = 0; i < tasksList.length; i++) {
  const u = tasksList[i],
    v = results[i],
    s = v.all;
  console.log(
    `  ${u.address} seed ${u.seed}: ${description(s)}` +
      (s.top.length ? ` | ${s.top.map((e) => `${e.sp}/${e.state} ${e.dur} s (${e.span} s, ${Math.round((e.minNet / e.rate / 2.5) * 100)} %)`).join(', ')}` : ''),
  );
  for (const e of s.top)
    if (e.span > 2)
      console.log(`  Repro: ${repro({ address: u.address, seed: u.seed, jump: Math.max(0, e.from - 5), follow: e.number })}`);
  total += s.time;
  totalSpan += s.span;
  best = Math.max(best, s.max);
  bestSpan = Math.max(bestSpan, s.maxSpan);
  episodesTotal += s.n;
  minFrom = Math.min(minFrom, v.minFrom);
  fishCount = Math.max(fishCount, v.fishCount);
  grouper.time += v.grouper.time;
  grouper.span += v.grouper.span;
  grouper.max = Math.max(grouper.max, v.grouper.max);
  grouper.maxSpan = Math.max(grouper.maxSpan, v.grouper.maxSpan);
  grouper.n += v.grouper.n;
  for (const [k, q] of Object.entries(v.grouper.by)) {
    if (!grouper.by[k]) grouper.by[k] = { n: 0, time: 0, max: 0 };
    grouper.by[k].n += q.n;
    grouper.by[k].time += q.time;
    grouper.by[k].max = Math.max(grouper.by[k].max, q.max);
  }
}
console.log(
  `total: ${episodesTotal} episodes, ${total.toFixed(1)} s (continuously ${totalSpan.toFixed(1)} s), longest ${best.toFixed(1)} s (continuously ${bestSpan.toFixed(1)} s)`,
);
console.log(
  `grouper separately: ${grouper.n} episodes, ${grouper.time.toFixed(1)} s (continuously ${grouper.span.toFixed(1)} s), longest ${grouper.max.toFixed(1)} s (continuously ${grouper.maxSpan.toFixed(1)} s)` +
    (Object.keys(grouper.by).length ? ` [${Object.entries(grouper.by).map(([k, q]) => `${k} ${q.n}× ${q.time.toFixed(1)} s`).join(', ')}]` : ''),
);
console.log(`deepest clearance from an obstacle: ${minFrom.toFixed(2)}, most fish on a reef: ${fishCount}`);

// The same test on the original code (before #91) measured 135 episodes in four reefs, 745.8 s in total, the longest 49.8 s,
// and for the grouper 3 episodes, 23.5 s, the longest 13.1 s. The limits hold per reef so that more seeds do not change them. The total time is judged by the whole 2.5 s window,
// a continuous run is the time for which the stuck flag was reported without a break.
// The limits allow for chance: 21 seeds (300 s, days=800) gave 12.5 s per reef with a standard deviation of 6.9 s,
// so a stricter limit would pass only with chosen seeds. Here the limit is about two deviations of the whole sum above the average.
const OLD_TOTAL = +((745.8 / 4) * tasksList.length).toFixed(1),
  OLD_GROUPER = +((23.5 / 4) * tasksList.length).toFixed(1);
over('no fish is stuck for more than 2 s in one go', bestSpan <= 2, `longest continuous run ${bestSpan.toFixed(1)} s (2.5 s window)`);
over(
  'getting stuck dropped by more than 85% against the original code',
  total <= OLD_TOTAL * 0.15,
  `${total.toFixed(1)} s of the original ${OLD_TOTAL} s (${(100 - (total / OLD_TOTAL) * 100).toFixed(1)} % down)`,
);
over(
  'the grouper does not get stuck (against the original 3 episodes)',
  grouper.time <= OLD_GROUPER * 0.25,
  `${grouper.time.toFixed(1)} s of the original ${OLD_GROUPER} s`,
);
over(
  'no fish sinks deep into the rock (the same as before the fix)',
  minFrom >= -32,
  `deepest clearance ${minFrom.toFixed(2)} (before -31.75)`,
);
if (errorCount) {
  // when no case is long enough by itself, at least the worst one is shown
  const [u, e] = tasksList.flatMap((u, i) => results[i].all.top.map((e) => [u, e])).sort((a, b) => b[1].span - a[1].span)[0] || [];
  if (e) console.log(`Worst case: ${repro({ address: u.address, seed: u.seed, jump: Math.max(0, e.from - 5), follow: e.number })}`);
}
process.exit(errorCount ? 1 : 0);
