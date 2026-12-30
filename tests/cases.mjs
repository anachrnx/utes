// A long test split into independent cases. The runner (scripts/test.mjs) starts them in parts next to each other, by hand anything can be started:
//   node tests/film-frame.mjs                 all cases
//   node tests/film-frame.mjs --case=bar      only those with “bar” in the name (a comma separates several names)
//   node tests/film-frame.mjs --part=2/4      the second part of four; the parts together always give everything
//   node tests/film-frame.mjs --names         only prints the names
// A case: { kind, s, run }. s is roughly how many seconds it takes, the parts are balanced by it; run() may fail with an exception.
import path from 'path';

const option = (k, A = process.argv) => (A.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);

// splits the cases into n parts of similar length: from the longest, always into the part that is the shortest so far. Inside a part the original order stays
export function divide(cases, n) {
  const parts = Array.from({ length: n }, () => ({ s: 0, i: [] }));
  for (const [i, s] of cases.map((p, i) => [i, p.s || 1]).sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
    const d = parts.reduce((a, b) => (b.s < a.s ? b : a));
    d.s += s;
    d.i.push(i);
  }
  return parts.map((d) => d.i.sort((a, b) => a - b).map((i) => cases[i]));
}

// which cases this run should go through. Neither a typo in a name nor an empty part may look like a success
export function chooseCases(cases, A = process.argv) {
  const names = cases.map((p) => p.kind);
  if (new Set(names).size != names.length) throw Error('two cases have the same name');
  if (A.includes('--names')) {
    console.log(names.join('\n'));
    process.exit(0);
  }
  let v = cases;
  const only = option('case', A),
    part = option('part', A);
  if (only) {
    const parts = only.split(','),
      nothing = parts.filter((j) => !names.some((x) => x.includes(j)));
    if (nothing.length) throw Error(`--case=${nothing} does not match any case, there are: ${names.join(' | ')}`);
    v = v.filter((p) => parts.some((j) => p.kind.includes(j)));
  }
  if (part) {
    const [k, n] = part.split('/').map(Number);
    if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n))
      throw Error(`senseless --part=${part}, expecting for example --part=2/4`);
    v = divide(v, n)[k - 1];
  }
  if (!v.length) throw Error(`--part=${part} is empty, there are fewer cases than parts`);
  return v;
}

export const caseCommand = (kind) =>
  `node ${path.relative(process.cwd(), process.argv[1])} --case=${/^[\w/.-]+$/.test(kind) ? kind : `'${kind.replace(/'/g, `'\\''`)}'`}`;

// Runs the chosen cases, at most `atOnce` next to each other, and returns the number of errors. Every case gets its own over(what, ok, details)
// and its output shows at once, so parallel cases do not mix. An error comes with the command that runs only that one.
export async function runCases(cases, { atOnce = 1 } = {}) {
  const queueList = [...chooseCases(cases)];
  let errorCount = 0;
  const one = async (p) => {
    const rows = [],
      startedAt = Date.now();
    let bad = 0;
    const over = (kind, ok, what = '') => {
      rows.push(
        `${ok ? 'ok   ' : 'ERROR'} ${kind}${what === '' ? '' : ': ' + (typeof what == 'string' ? what : JSON.stringify(what))}`,
      );
      if (!ok) bad++;
      return ok;
    };
    try {
      await p.run(over);
      if (!rows.length) over(p.kind, false, 'the case checked nothing');
    } catch (e) {
      over(p.kind, false, String(e.stack || e).slice(0, 600));
    }
    errorCount += bad;
    console.log(
      `— ${p.kind} (${((Date.now() - startedAt) / 1000).toFixed(1)} s)\n${rows.join('\n')}${bad ? '\n  Znovu: ' + caseCommand(p.kind) : ''}`,
    );
  };
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (queueList.length) await one(queueList.shift());
    }),
  );
  return errorCount;
}
