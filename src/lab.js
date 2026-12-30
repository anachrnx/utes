// ---------- lab: test tools switched on only by the address. Without the options lab, seed, jump, follow and debug nothing here runs.
//   #lab=fish:grouper&coral=branch@0,0,0+branch@1.4,0,0&start=-3,0,0&target=3,0,0&seed=42   empty water, only the listed animals and corals
//   #seed=3&days=800&jump=412&follow=7&debug=vectors,trail                             exactly the reef found by a test in Node
//   #lab=director&shot=9                                                                 jumps to a shot of the film
//   #lab=recording                                                                       plays the last 5 s copied from ?perf
// Distances in the address are in decimetres (1 = 10 cm), zero is the centre of the shot; with rock=1 the real reef stays and zero is its origin.
// Time runs in fixed steps of 1/60 s, so the same address always gives the same thing. tests/lab.mjs and scripts/find-repro.mjs use it too.
let LAB = null;
if (LAB_ADDRESS) {
  const DM = 10,
    STEP = 1 / 60,
    point = (s, d) => {
      const v = String(s || '').split(',').map(Number);
      return v.length == 3 && v.every(isFinite) ? v.map((x) => x * DM) : d;
    },
    list = (s) => String(s || '').split(/[ +]+/).filter(Boolean), // URLSearchParams reads "+" in an address as a space
    SPEED_BY_SPECIES = { yellowTang: 4.6, blueTang: 6.2, butterflyfish: 3.2, coralButterfly: 4.4, powderTang: 6, parrotfish: 5, grouper: 5, lionfish: 3.4, jack: 14 };
  // ---- what should be built; H or another address in the same form
  const readSaved = (q) => {
    const unknown = [],
      lab = q.get('lab') || '',
      animals = [];
    for (const z of list(lab.replace(/,(?=[a-z])/g, ' '))) {
      const [a, b] = z.includes(':') ? z.split(':') : ['', z];
      if (['empty', '1', 'director', 'recording'].includes(b)) continue;
      if (['turtle', 'manta', 'moray'].includes(b)) animals.push({ what: b });
      else if (DR[b]) animals.push({ what: a == 'school' ? 'school' : 'fish', n: b });
      else unknown.push(z);
    }
    const corals = [];
    for (const k of list(q.get('coral'))) {
      const [kind, c = '0,0,0'] = k.split('@'),
        v = c.split(',').map(Number);
      if (!(kind == 'coral' || TV[kind]) || kind == 'anemone' || v.length < 3 || !v.every(isFinite)) unknown.push(k);
      else corals.push({ kind, p: v.slice(0, 3).map((x) => x * DM), k: v[3] || 0.8, f: v[4] || 0 });
    }
    return {
      animals,
      corals,
      unknown,
      rock: +q.get('rock') === 1 || lab == 'recording',
      start: point(q.get('start'), null),
      target: point(q.get('target'), null),
      behavior: q.get('behavior') || (isNaN(+q.get('state')) ? q.get('state') : '') || 'swim',
      speed: +q.get('speed') || 0,
      size: +q.get('size') || 1,
      yaw: +q.get('yaw') || 0,
    };
  };

  // ---- empty water: the rock disappears from the distance field and the picture, the corals from the list; everything can be put back
  const grid = new Int8Array(DATA.grid.buffer),
    grid0 = grid.slice(),
    SITE = [...REEF_PARTS_MESH, WALL, FAR_WALL],
    site0 = SITE.map((s) => [s.m, s.visibleNow]),
    CORALS0 = CORALS.map((c) => ({ c, day: c.day, d0: c.d0 })),
    EMPTY_FIELD = { D: new Int8Array(8).fill(127), a: [0, 0, 0], h: 1, nx: 2, ny: 2, nz: 2 },
    smallLifeList0 = smallLifeList,
    liveFish0 = liveFish,
    life0 = lifeStep;
  let scene = null,
    rock = null,
    center = [0, 0, 0],
    stepCount = 0; // how many steps the scene has lived
  const emptyScene = (gone) => {
    if (ROCK_FIELD && ROCK_FIELD != EMPTY_FIELD) rock = ROCK_FIELD;
    ROCK_FIELD = gone ? EMPTY_FIELD : rock;
    gone ? grid.fill(127) : grid.set(grid0);
    SITE.forEach((s, i) => ([s.m, s.visibleNow] = gone ? [0, 0] : site0[i]));
    for (const k of ['reef', 'wall', 'algae']) {
      const i = WITHOUT.indexOf(k);
      if (gone && i < 0) WITHOUT.push(k);
      if (!gone && i >= 0) WITHOUT.splice(i, 1);
    }
    smallLifeList = gone ? () => [] : smallLifeList0;
    CORALS.length = CORALS0.length;
    for (const { c, day, d0 } of CORALS0) {
      c.day = gone ? 1e9 : day;
      c.d0 = gone ? 1e9 : d0;
    }
    // the main coral is not renewed by d0, an unborn day is enough for it
  };
  const buildCoral = ({ kind, p, k, f }) => {
    const c = { kind, p: [...p], u: [0, 1, 0], k, f, b: 0.35, b0: 0.35, r: k * 8, day: -200, d0: -200, isNew: true, i: CORALS.length };
    CORALS.push(c);
    growth();
    // the point from the address is the centre of the coral, not its foot
    const s = coralField(kind).s;
    c.p = p.map((v, i) => 2 * v - (c.M[i] * s[0] + c.M[4 + i] * s[1] + c.M[8 + i] * s[2] + c.M[12 + i]));
  };
  const build = (q) => {
    if (typeof q == 'string') q = new URLSearchParams(q);
    const S = readSaved(q);
    if (q.has('seed')) sR = seedFrom(seedTime(seedNumber(q.get('seed'))));
    if (HUNT) huntEnd(0);
    HUNT = MORAY = HOST = CALM = CHASE = ACTION = CALLER = TOUCH = TROUBLE = LURE = null;
    INTRO = false;
    PLAYBACK = null;
    SHOWCASE = null;
    huntWanted = null;
    huntT = huntT0;
    hostWhen = 1e9;
    T = TK = STORM = stepCount = fishNumber = 0;
    for (const a of [FISH, SCHOOLS, FOOD_GRAINS, CRUMBS]) a.length = 0;
    emptyScene(!S.rock);
    center = S.rock ? [0, 0, 0] : [-5.5, -2.5, 0];
    for (const k of S.corals) buildCoral({ ...k, p: addScaled(k.p, center, 1) });
    growth();
    COLLISION_FIELD = GET_COLLISION_FIELD();
    COLLIDERS = null;
    if (!VP) camera();
    scene = S;
    S.centers = [];
    S.coral = q.get('coral') || '';
    const start = addScaled(S.start || [-30, 0, 0], center, 1),
      target = S.target && addScaled(S.target, center, 1);
    S.animals.forEach((z, i) => {
      const p = addScaled(start, [0, 1, 0.4], i * 9); // several animals are not placed inside each other
      if (z.what == 'moray') MORAY = HOLES.length && S.rock ? morayNew(0) : null;
      else if (z.what == 'turtle' || z.what == 'manta') hostStart(z.what, S.start && target ? { track: [start, target], period: 20 } : null), (HOST.f = [1, 0, 0]);
      else if (z.what == 'school') {
        const h = { j: z.n, M: 12, c: [...p], w: null, t: 0, R: [13, 7, 9], rate: 6, bandRange: [-100, 30], F: [] };
        for (let j = 0; j < 14; j++) h.F.push(schoolAdd(h, z.n));
        for (const F of h.F) F.rank = 0;
        SCHOOLS.push(h);
      } else {
        const predatory = !!ATTACK[z.n],
          rate = S.speed || SPEED_BY_SPECIES[z.n] || 5,
          F = addFish(z.n, { p, rate, bandRange: [-120, 40], k: S.size, ...(predatory ? { predatory: 1 } : {}) });
        prepareFish(F);
        const d = target ? target.map((v, j) => v - p[j]) : [1, 0, 0];
        F.yaw = F.vy = S.yaw ? S.yaw * RD : Math.atan2(d[2], d[0]);
        F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
        F.v = rate;
        F.labFrom = [...p];
        F.labTarget = target && addScaled(target, [0, 1, 0.4], i * 9);
        F.labSpeed = S.behavior == 'hunt' ? rate * 2.2 : rate;
        if (S.behavior == 'flee') F.flee = { t: 0, v: norm(d) };
        matrix(F);
        FISH.push(F);
      }
    });
    // a predator and prey: a real hunt with everything, not just swimming to a target
    const D = FISH.find((F) => F.predatory),
      K = FISH.find((F) => F !== D);
    if (S.behavior == 'hunt' && D && K) huntStart(D.n, { D, K });
    else if (S.behavior == 'hunt' && MORAY && FISH[0]) huntStart('moray', { D: MORAY, K: FISH[0] });
    MEASURED = new WeakMap();
    REWIND.length = 0;
    return S;
  };
  const huntT0 = 1e9; // no hunt starts by itself

  const labFish = (F, dt) => {
    const S = scene,
      inHunt = HUNT && (HUNT.D === F || HUNT.K === F);
    if (S.behavior == 'stand') {
      prepareFish(F);
      F.p = [...F.labFrom];
      F.v = F.rate;
      F.om = 0;
      F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
      return drive(F, dt);
    }
    if (F.caught || inHunt || F.flee || !F.labTarget || S.behavior == 'free') return liveFish0(F, dt);
    FOREIGN = !F.atHome;
    const l = swimTo(F, F.labTarget, dt, F.labSpeed, { toTask: 1, invitedFish: 1 });
    drive(F, dt);
    if (l < F.len * 0.6 + 1.2) {
      F.labArrived = (F.labArrived || 0) + 1;
      [F.labFrom, F.labTarget] = [F.labTarget, F.labFrom]; // and back again
    }
  };
  // only what concerns the listed animals: nothing is born, arrives or cleans, worms, urchins and slugs stand still
  const labLife = (dt) => {
    stepN++;
    needsStep(dt);
    if (HUNT) huntStep(dt);
    if (MORAY) morayStep(morayTime(dt));
    FISH.forEach((F, i) => {
      const c = animalTime(F, i, dt);
      if (c) labFish(F, c);
    });
    for (const h of SCHOOLS) liveSchool(h, dt);
    spacing(dt);
    fragmentsStep(dt);
    if (HOST) hostStep(dt);
  };

  // ---- playing a recording from ?perf: animals go through the recorded places, nothing is computed
  let PLAYBACK = null;
  const numbers = (a, n) => Array.isArray(a) && (!n || a.length == n) && a.every(Number.isFinite),
    all = (a, f) => Array.isArray(a) && a.every(f),
    WIDTH = { turtle: 6, manta: 6, moray: 8 }, // how many numbers one sample has, a fish five
    valid = (D) =>
      !!D &&
      D.v === 1 &&
      (D.lab === undefined || typeof D.lab == 'string') &&
      numbers(D.samples) &&
      D.samples.length > 0 &&
      all(D.frameShots, (x) => numbers(x, 2)) &&
      all(D.inputs, (x) => Array.isArray(x) && Number.isFinite(x[0]) && typeof x[1] == 'string') &&
      all(D.camera, (x) => Array.isArray(x) && Number.isFinite(x[0]) && !!x[1] && (numbers(x[1], 2) || (numbers(x[1].c, 3) && numbers([x[1].a, x[1].e, x[1].d])))) &&
      D.camera.length > 0 &&
      all(D.animals, (z) => Array.isArray(z) && typeof z[0] == 'string' && numbers(z.slice(1, 4), 3) && numbers(z[4]) && z[4].length > 0 && z[4].length % (WIDTH[z[0]] || 5) == 0);
  const uploadTo = (text) => {
    const r = String(text).split('\n').find((x) => x.startsWith('UTES1:'));
    if (!r) return false;
    let D;
    try {
      D = JSON.parse(r.slice(6));
    } catch (e) {
      return false;
    }
    if (!valid(D)) return false; // the scene changes only with a whole recording
    build(D.lab ? 'lab=empty&' + D.lab : 'lab=recording');
    const schools = {};
    PLAYBACK = { ...D, duration: Math.max(0.2, D.samples.at(-1) / 1000), Z: [] };
    for (const [n, k, small, from, d] of D.animals) {
      const V = [],
        N = WIDTH[n] || 5;
      for (let i = 0; i < d.length; i += N) V.push(d.slice(i, i + N).map((x, j) => x + (i ? V[i / N - 1][j] : 0)));
      if (n == 'moray' ? HOLES[small] : WIDTH[n]) {
        const F = n == 'moray' ? morayNew(small) : { manta: true, who: n, t: 0, y: 0, fl: 0, MF: new Float32Array(16), rr: n == 'turtle' ? 29 : 62, p: [0, 0, 0], f: [1, 0, 0], r: 0, track: small ? [] : null };
        PLAYBACK.Z.push({ F, from, V, host: n });
        continue;
      }
      if (!DR[n]) continue;
      const h = small && (schools[n] = schools[n] || { j: n, M: 0, c: [0, 0, 0], w: null, t: 0, R: [13, 7, 9], rate: 6, bandRange: [-100, 30], F: [] }),
        F = addFish(n, { k, ...(small ? { small: true, school: h, of: [0, 0, 0], fz: 0, rank: 0 } : {}) });
      prepareFish(F);
      (small ? h.F : FISH).push(F);
      PLAYBACK.Z.push({ F, from, V });
    }
    SCHOOLS.push(...Object.values(schools));
    playIt(STEP);
    submitDraw(Ld, 0.3); // the corals and rock differ from those before pasting, the background has to be drawn again
    return true;
  };
  const playGuest = (m, tilt, dt) => {
    HOST = m;
    m.r = tilt;
    if (m.who == 'turtle') {
      turtleSwim(m, dt, 0);
      turtleMatrix(m);
    } else {
      m.fl += dt * 1.6;
      mantaMatrix(m);
    }
  };
  // the head is recorded; a body in a hole is computed, a swimming one follows the head along its trail
  const playMoray = (m, a, b, q, dt) => {
    MORAY = m;
    const jump = dist(m.hl, m.p) > 6;
    m.hl = m.p;
    m.p = [...m.p];
    m.knock = lerp(a[5], b[5], q) / 10;
    m.mu = lerp(a[7], b[7], q) / 100;
    m.state = a[6] ? 'swim' : 'hole';
    m.vl = a[6];
    m.moonPhase += dt * 7.2;
    if (!a[6]) m.ST = morayArc(m, HOLES[m.i]);
    else {
      if (jump || !m.ST.length) m.ST = Array.from({ length: 60 }, (_, i) => addScaled(m.hl, m.f, -0.7 * (i + 1)));
      morayTrail(m);
    }
    morayBody(m, a[6] ? [m.hl, ...m.ST] : m.ST, a[6] ? 0 : m.knock);
  };
  const recordingTime = () => (stepCount / 60) % PLAYBACK.duration;
  const playIt = (dt) => {
    const ms = recordingTime() * 1000,
      C = PLAYBACK.samples;
    let i = 0;
    while (i < C.length - 2 && C[i + 1] <= ms) i++;
    const q = C.length > 1 ? clampTo(0, 1, (ms - C[i]) / (C[i + 1] - C[i] || 1)) : 0;
    HOST = MORAY = null;
    for (const { F, from, V, host } of PLAYBACK.Z) {
      const a = V[i - from],
        b = V[i - from + 1] || a;
      if (!a && host) continue;
      F.outside = !a;
      if (!a) {
        F.p = [0, -1e4, 0]; // whoever was not in the shot at that moment waits deep under the reef
        matrix(F);
        continue;
      }
      const angle = (j) => a[j] / 100 + (((((b[j] - a[j]) / 100 + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * q,
        yaw = angle(3),
        p = angle(4),
        l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 10;
      F.p = [0, 1, 2].map((j) => lerp(a[j], b[j], q) / 10);
      if (host) {
        F.f = [Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)];
        host == 'moray' ? playMoray(F, a, b, q, dt) : playGuest(F, lerp(a[5], b[5], q) / 100, dt);
        continue;
      }
      F.yaw = F.vy = yaw;
      F.f = [Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)];
      F.v = l / ((C[i + 1] - C[i]) / 1000 || 1);
      drive(F, dt);
      matrix(F);
    }
  };

  // ---- measurement: the trail of the last five seconds and how long a fish has not moved although it should
  const TRAIL = 50, // samples every tenth of a second
    WINDOW_LEN = 25;
  let MEASURED = new WeakMap();
  const allValue = () => [...FISH, ...SCHOOLS.flatMap((h) => h.F)].filter((F) => !F.outside && !F.caught),
    measurement = (F) => {
      let m = MEASURED.get(F);
      if (!m) MEASURED.set(F, (m = { trail: [], stuck: 0, worstStuck: 0, depth: 0, bestV: 0, yMax: -1e9 }));
      return m;
    };
  const measureFish = (F) => {
    const m = measurement(F),
      b = m.trail.length >= WINDOW_LEN && m.trail[m.trail.length - WINDOW_LEN],
      // without a target only a predator that sneaks or lunges; aiming and swallowing are calm on purpose
      hunting = HUNT && HUNT.D === F && !F.eel && (HUNT.phase == 'stalks' || HUNT.phase == 'strike'),
      ma = !!((F.labTarget || hunting) && !F.flee && !F.caught && scene && scene.behavior != 'stand');
    m.stuck = ma && b && dist(b.p, F.p) < 0.2 * F.rate * (WINDOW_LEN / 10) ? m.stuck + 0.1 : 0;
    m.worstStuck = Math.max(m.worstStuck, m.stuck);
    m.bestV = Math.max(m.bestV, F.v);
    m.yMax = Math.max(m.yMax, F.p[1]);
    m.depth = Math.max(m.depth, F.droplets && COLLIDERS && touchU(F, 0) ? -REEF_CONTACT.m : 0);
    m.trail.push({ p: [...F.p], v: F.v, stuck: m.stuck });
    if (m.trail.length > TRAIL) m.trail.shift();
  };

  // ---- a step back: the last five seconds of state. Only life is copied, meshes, corals and models stay shared
  const REWIND = [],
    REWIND_MAX = 300;
  const clone = (o, m) => {
    if (o === null || typeof o != 'object') return o;
    if (m.has(o)) return m.get(o);
    if (ArrayBuffer.isView(o)) {
      const c = o.slice();
      m.set(o, c);
      return c;
    }
    const field = Array.isArray(o);
    if (!field && Object.getPrototypeOf(o) !== Object.prototype) return o;
    const c = field ? new Array(o.length) : {};
    m.set(o, c);
    for (const k in o) {
      // a computed property (position of the prey) has to stay computed, a copied value would not move any more
      const g = !field && k == 'p' && Object.getOwnPropertyDescriptor(o, k).get;
      if (g) Object.defineProperty(c, k, { get: g, enumerable: true, configurable: true });
      else c[k] = k == 'd' ? o[k] : clone(o[k], m);
    }
    return c;
  };
  const common = () => new Map([...CORALS, ...HOLES, ...PERMANENT, ...CRUSTACEANS, ANEMONE, STATIONS, scene].filter(Boolean).map((o) => [o, o]));
  // Small creatures, plankton and jellyfish draw from the same stream as fish, so they are put back too. Fish keep references to them (what they are hunting),
  // so the objects stay and only their content is put back.
  const PERMANENT = [URCHINS, SNAILS, SWARMS, JELLY_GROUPS, JELLY_GROUPS.flatMap((h) => h.M), CRINOIDS].flat(),
    WORM_LIST = WORMS.flatMap((g) => g.w),
    CRUSTACEANS = SWARMS.flatMap((r) => r.K), // there are over five hundred of them, so only numbers
    SHORT_LIVED = [SPARKS, VORTICES, DUST],
    crumbsState = (m) => {
      const n = new Float64Array(WORM_LIST.length * 2 + CRUSTACEANS.length * 8);
      let i = 0;
      for (const w of WORM_LIST) ((n[i++] = w.s), (n[i++] = w.e));
      for (const { o, v, c, s } of CRUSTACEANS) for (const x of [o[0], o[1], o[2], v[0], v[1], v[2], c, s]) n[i++] = x;
      return {
        n,
        x: clone([wormDay, scares, jellyDebt, TROUBLE, RARE, TOUCH, CALLER], m),
        fixed: PERMANENT.map((o) => {
          const c = { ...o };
          for (const k in c) if (k != 'K' && (Array.isArray(c[k]) || ArrayBuffer.isView(c[k]))) c[k] = clone(c[k], m);
          return c;
        }),
        short: clone(SHORT_LIVED, m),
      };
    },
    smallLifeReturn = ({ n, x, fixed, short }) => {
      let i = 0;
      for (const w of WORM_LIST) ((w.s = n[i++]), (w.e = n[i++]));
      for (const k of CRUSTACEANS) {
        k.o = [n[i++], n[i++], n[i++]];
        k.v = [n[i++], n[i++], n[i++]];
        k.c = n[i++];
        k.s = n[i++];
      }
      [wormDay, scares, jellyDebt, TROUBLE, RARE, TOUCH, CALLER] = x;
      fixed.forEach((o, i) => {
        for (const k in PERMANENT[i]) if (!(k in o)) delete PERMANENT[i][k]; // what did not exist until that moment
        Object.assign(PERMANENT[i], o);
      });
      short.forEach((S, i) => SHORT_LIVED[i].splice(0, SHORT_LIVED[i].length, ...S));
    };
  const save = () => {
    const m = common(),
      F = allValue();
    REWIND.push({
      s: clone(
        { FISH, SCHOOLS, FOOD_GRAINS, CRUMBS, HUNT, MORAY, HOST, CALM, CHASE, ACTION, LURE, ECO, x: [huntT, huntWanted, calmT, chaseT, actionT, coverT, morayDebt, stepN, STORM, T, TK, sR, stepCount, fishNumber] },
        m,
      ),
      d: crumbsState(m),
      m: F.map((f) => [m.get(f), { ...measurement(f), trail: [...measurement(f).trail] }]),
    });
    if (REWIND.length > REWIND_MAX) REWIND.shift();
  };
  const back = () => {
    const u = REWIND.pop();
    if (!u) return false;
    const { s } = u;
    for (const [a, b] of [[FISH, s.FISH], [SCHOOLS, s.SCHOOLS], [FOOD_GRAINS, s.FOOD_GRAINS], [CRUMBS, s.CRUMBS]]) a.splice(0, a.length, ...b);
    ({ HUNT, MORAY, HOST, CALM, CHASE, ACTION, LURE, ECO } = s);
    [huntT, huntWanted, calmT, chaseT, actionT, coverT, morayDebt, stepN, STORM, T, TK, sR, stepCount, fishNumber] = s.x;
    smallLifeReturn(u.d);
    for (const [f, m] of u.m) MEASURED.set(f, m);
    return true;
  };

  // ---- one fixed step of life; tests/live-reef.mjs computes time the same way
  const lifeOf = (dt) => (PLAYBACK ? playIt(dt) : scene ? labLife(dt) : life0(dt));
  const stepLab = (memorize = true) => {
    if (memorize) save();
    T += STEP;
    TK += STEP;
    lifeOf(STEP);
    if (++stepCount % 6 == 0) for (const F of allValue()) measureFish(F);
  };
  const LAB_WINDOW = [461, 480]; // the canvas as it comes out in tests/live-reef.mjs; fish decide also by what is in the shot
  // rewinding is computed in a window of the same size and at full quality as in Node, otherwise the fish would decide differently
  let remainingJump = Math.round(numParam('jump', 0) * 60);
  const byJump = (atMost = Infinity) => {
    const ending = performance.now() + atMost,
      [w, h, cutView] = [cv.width, cv.height, SAVING];
    [cv.width, cv.height] = LAB_WINDOW;
    SAVING = MODES.full.S[0];
    camera();
    while (remainingJump > 0) {
      stepLab(--remainingJump < REWIND_MAX);
      if (performance.now() > ending) break;
    }
    SAVING = cutView;
    cv.width = w;
    cv.height = h;
    camera();
  };

  const findBy = (id) =>
    id == null || id === ''
      ? null
      : allValue().find((F) => (isNaN(+id) ? F.n == id : F.number == +id)) || (id == 'moray' && MORAY ? { p: MORAY.hl, f: MORAY.f, v: 0, len: 12, n: 'moray' } : null);
  LAB = {
    build,
    step: stepLab,
    back,
    jumpTo: (s) => {
      remainingJump = Math.round(s * 60);
      byJump();
    },
    all: allValue,
    measurement,
    findBy,
    uploadTo,
    // whether the reef on the screen is complete (it is put together in parts)
    get wasDrawn() {
      return !!layers().length && !workNow;
    },
    // aims and zooms the picture at an animal so that cm takes up the share of the width (scripts/lab-sheet.mjs)
    magnifier: (id, cm, ratio = 0.7) => {
      const F = findBy(id) || HOST,
        c = F && F.MF ? [...F.MF.slice(12, 15)] : F ? F.p : [-5.5, -2.5, 0];
      H.delete('magnifier');
      camera();
      const w = VP[3] * c[0] + VP[7] * c[1] + VP[11] * c[2] + VP[15],
        [x, y] = [0, 1].map((i) => (VP[i] * c[0] + VP[4 + i] * c[1] + VP[8 + i] * c[2] + VP[12 + i]) / w);
      H.set('magnifier', [x, y, clampTo(0.5, 12, (ratio * 2 * TGX * w) / cm)].map((v) => v.toFixed(4)).join());
      camera();
    },
    // [time of the recording in ms, recording] when one is playing
    get recording() {
      return PLAYBACK && [recordingTime() * 1000, PLAYBACK];
    },
    // corals and rock of the built scene for the flight recorder, so that the playback shows what the fish got stuck on; whole reef = null
    get environment() {
      return scene && !PLAYBACK ? new URLSearchParams({ rock: +scene.rock, coral: scene.coral }).toString() : null;
    },
    get scene() {
      return scene;
    },
    get stepCount() {
      return stepCount;
    },
  };
  window.REEF_LAB = LAB; // for scripts that control the lab from outside
  INTRO = false;
  const isDirector = H.get('lab') == 'director';
  if (H.has('lab') && !isDirector) build(H);
  labControls(isDirector, { byJump, remaining: () => remainingJump, save, back, stepLab, all: allValue, measurement, findBy, scene: () => scene, center: () => center, STEP });
}

// ---------- lab controls: bar, keys, drawing of aids over the picture and shots of the film
function labControls(isDirector, N) {
  const { STEP } = N,
    DEBUG = new Set((H.get('debug') || '').split(',').filter(Boolean)),
    follow = H.get('follow');
  let pause = H.has('pause'),
    speed = clampTo(0.1, 10, numParam('tempo', 1)),
    waits = 0; // accumulated time that has not made a whole step yet

  // ---- bar
  const st = document.createElement('style');
  st.textContent =
    '#lab-c{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60}' +
    '#lab-m{position:fixed;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:98;max-width:min(560px,calc(100vw - 16px));box-sizing:border-box;padding:8px 10px;border-radius:12px;background:rgba(3,18,28,.86);color:#d7eef4;font:12px/1.35 ui-monospace,Menlo,monospace;touch-action:manipulation}' +
    '#lab-m .r{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#lab-m output{min-width:4.5ch}#lab-m pre{margin:6px 0 0;white-space:pre-wrap;font:inherit}' +
    '#lab-m button{font:600 14px/1 system-ui;min-width:44px;min-height:40px;padding:6px 10px;border:0;border-radius:8px;background:rgba(215,238,244,.16);color:inherit;cursor:pointer}' +
    '#lab-m button[aria-current=true]{background:#78d2e2;color:#03121c}#lab-m button:disabled{opacity:.35}#lab-m .z{flex-wrap:nowrap;overflow-x:auto;margin-top:6px;padding-bottom:4px}#lab-m .z>*{flex:none}#lab-m textarea[hidden]{display:none}#lab-m textarea{box-sizing:border-box;width:100%;height:64px;margin-top:6px;font:16px/1.3 ui-monospace,Menlo,monospace}#lab-m input{width:120px}';
  document.head.append(st);
  const box = document.createElement('div');
  box.id = 'lab-m';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', tx('lab.title'));
  box.innerHTML =
    `<div class="r"><button id="lab-z" aria-label="${tx('lab.back')}">⏴</button><button id="lab-p"></button><button id="lab-v" aria-label="${tx('lab.forward')}">⏵</button>` +
    `<input id="lab-r" type="range" min="-1" max="1" step="0.05" aria-label="${tx('lab.speed')}"><output id="lab-o"></output>` +
    `<button id="lab-k">${tx('lab.copy')}</button>${isDirector ? '<button id="lab-j">CZ/EN</button>' : ''}</div><div id="lab-s" class="r z" hidden></div>${H.get('lab') == 'recording' ? `<textarea id="lab-x" placeholder="${tx('lab.paste')}" aria-label="${tx('lab.paste')}"></textarea>` : ''}<pre id="lab-t"></pre>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) box.addEventListener(e, (x) => x.stopPropagation());
  const $ = (i) => document.getElementById(i),
    bar = () => {
      $('lab-p').textContent = pause ? '▶' : '⏸';
      $('lab-p').setAttribute('aria-label', tx(pause ? 'lab.play' : 'lab.pause'));
      $('lab-r').value = Math.log10(speed);
      $('lab-o').textContent = (speed < 1 ? speed.toFixed(1) : +speed.toFixed(1)) + '×';
    };
  const toggle = () => {
      pause = !pause;
      waits = 0;
      if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) pause ? DIRECTOR.pauseIt() : DIRECTOR.resume();
      bar();
    },
    forward = () => {
      if (!pause) toggle();
      if (isDirector) return jumpToShot(beside(1));
      N.stepLab();
    },
    backward = () => {
      if (!pause) toggle();
      if (isDirector) return jumpToShot(beside(-1));
      N.back();
    };
  $('lab-p').onclick = toggle;
  $('lab-v').onclick = forward;
  $('lab-z').onclick = backward;
  $('lab-r').oninput = (e) => {
    speed = 10 ** +e.target.value;
    bar();
  };
  // the address of this moment: the same seed and a rewind to here
  const addressNow = () => {
    const q = new URLSearchParams(anchor);
    q.set('seed', SEED);
    if (isDirector) q.set('shot', shotNow);
    else q.set('jump', (LAB.stepCount / 60).toFixed(2));
    return location.href.split('#')[0] + '#' + decodeURIComponent(q.toString());
  };
  $('lab-k').onclick = async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(addressNow());
    } catch (e) {
      const x = document.createElement('textarea');
      x.value = addressNow();
      x.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text';
      document.body.append(x);
      x.select();
      ok = document.execCommand('copy');
      x.remove();
    }
    $('lab-k').textContent = tx(ok ? 'lab.copied' : 'lab.copyFailed');
    setTimeout(() => ($('lab-k').textContent = tx('lab.copy')), 2000);
  };
  addEventListener(
    'keydown',
    (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.key != ' ') return;
      const f = { ' ': toggle, '.': forward, ',': backward }[e.key];
      if (!f) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      f();
    },
    true,
  );
  if (!WEB) addEventListener('hashchange', () => location.reload()); // on the web core.js does this

  if ($('lab-x'))
    $('lab-x').oninput = (e) => {
      if (!e.target.value) return;
      e.target.hidden = LAB.uploadTo(e.target.value);
      e.target.value = '';
      e.target.placeholder = tx('lab.noRecording');
      e.target.blur();
    };

  // ---- shots of the film: a copy of the script starting with the chosen shot is launched; neither the script nor the director changes
  const FILM = isDirector && FILM_SCRIPTS.scripts.find((s) => s.id == (H.get('film') || 'one-day')),
    SHOTS_LIST = FILM ? FILM.scenes.flatMap((s, i) => s.shots.map((z, j) => ({ i, j, s, z, n: z.number ?? +String(z.id).replace(/\D/g, '') }))) : [];
  let shotNow = 0,
    wantsShot = 0;
  const beside = (o) => SHOTS_LIST[clampTo(0, SHOTS_LIST.length - 1, SHOTS_LIST.findIndex((q) => q.n == shotNow) + o)].n;
  function jumpToShot(n) {
    const q = SHOTS_LIST.find((x) => x.n == n);
    if (!q) return false;
    // the first shot has nothing to continue from, so the camera starts from its own place
    const first = { ...q.z, ...(q.z.camera && { camera: { ...q.z.camera, continues: false } }) };
    DIRECTOR.launch({ ...FILM, scenes: [{ ...q.s, shots: [first, ...q.s.shots.slice(q.j + 1)] }, ...FILM.scenes.slice(q.i + 1)] });
    shotNow = n;
    pause = false;
    const u = new URLSearchParams(anchor);
    u.set('shot', n);
    history.replaceState(null, '', '#' + decodeURIComponent(u.toString()));
    bar();
    return true;
  }
  LAB.shot = jumpToShot;
  LAB.shots = SHOTS_LIST.map((q) => ({ number: q.n, id: q.z.id, seconds: q.z.seconds, scene: q.s.id }));
  // film without drawing, for the storyboard (scripts/film-storyboard.mjs)
  LAB.film = (s) => {
    for (let i = Math.round(s * 30); i > 0; i--) {
      const m = filmStep(1 / 30);
      T += m / 30;
      TK += m / 30;
      for (let r = m / 30; r > 1e-4; r -= STEP) lifeStep(Math.min(r, STEP));
    }
  };
  if (isDirector) {
    const s = $('lab-s');
    s.hidden = false;
    let scene = null;
    for (const n of [...new Set([...LAB_SHOTS, ...SHOTS_LIST.map((q) => q.n)])].sort((a, b) => a - b)) {
      const q = SHOTS_LIST.find((x) => x.n == n),
        b = document.createElement('button');
      if (q && q.s !== scene) {
        scene = q.s;
        const h = document.createElement('span');
        h.textContent = scene.title ? scene.title[LANG] || scene.title.cs : scene.id;
        h.style.cssText = 'opacity:.75;padding-left:6px';
        s.append(h);
      }
      b.textContent = n;
      b.dataset.n = n;
      b.setAttribute('aria-label', tx(q ? 'lab.shot' : 'lab.noShot', { n }));
      b.disabled = !q;
      b.onclick = () => jumpToShot(n);
      s.append(b);
    }
    $('lab-j').onclick = () => {
      try {
        localStorage.setItem('utes-language', LANG == 'cs' ? 'en' : 'cs');
      } catch (e) {}
      location.reload();
    };
    wantsShot = +H.get('shot') || (SHOTS_LIST[0] || {}).n;
  }

  // ---- aids over the picture
  const pl = document.createElement('canvas');
  pl.id = 'lab-c';
  document.body.append(pl);
  const c = pl.getContext('2d');
  const toScreen = (p) => {
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return w < NEAR
      ? null
      : [
          ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w / 2 + 0.5) * PL.w,
          (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w / 2) * PL.h,
          PL.h / (2 * TGY * w), // pixels per centimetre
        ];
  };
  const line = (a, b, color, arrow = true) => {
      const p = toScreen(a),
        q = toScreen(b);
      if (!p || !q) return;
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (arrow && l > 6) {
        const x = (q[0] - p[0]) / l,
          y = (q[1] - p[1]) / l;
        c.moveTo(q[0] - x * 6 - y * 4, q[1] - y * 6 + x * 4);
        c.lineTo(q[0], q[1]);
        c.lineTo(q[0] - x * 6 + y * 4, q[1] - y * 6 - x * 4);
      }
      c.stroke();
    },
    circle = (p, r, color, solid = false) => {
      const q = toScreen(p);
      if (!q) return;
      c.beginPath();
      c.arc(q[0], q[1], Math.max(1, r * q[2]), 0, 6.2832);
      if (solid) {
        c.fillStyle = color;
        c.fill();
      } else {
        c.strokeStyle = color;
        c.stroke();
      }
    };
  // real bodies of the coral branches, sparsely; they show how much the ball the fish swim around differs from them
  const BRANCH_BODIES = new WeakMap(),
    branches = (k) => {
      let b = BRANCH_BODIES.get(k);
      if (b && b.v == k.v) return b.B;
      const u = k.kind == 'coral' ? DATA.coral : DATA.tv[k.kind],
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        scale = d.getFloat32(8, true) / 32767,
        M = k.M;
      b = { v: k.v, B: [] };
      for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 500))) {
        const [x, y, z] = [0, 2, 4].map((o) => d.getInt16(20 + i * 20 + o, true) * scale);
        b.B.push([0, 1, 2].map((j) => M[j] * x + M[4 + j] * y + M[8 + j] * z + M[12 + j]));
      }
      BRANCH_BODIES.set(k, b);
      return b.B;
    };
  function drawAids(S, V) {
    const w = Math.round(PL.w * devicePixelRatio),
      h = Math.round(PL.h * devicePixelRatio);
    if (pl.width != w || pl.height != h) {
      pl.width = w;
      pl.height = h;
      pl.style.width = PL.w + 'px';
      pl.style.height = PL.h + 'px';
    }
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    c.clearRect(0, 0, PL.w, PL.h);
    if (!VP) return;
    c.lineWidth = 1.5;
    if (DEBUG.has('sdf')) {
      // a cut of distances to an obstacle at the depth of the followed fish: red inside, yellow up to 5 cm, blue free
      const F = S || V[0],
        o = F ? F.p : N.center();
      FOREIGN = true;
      for (let y = -30; y <= 30; y += 2.5)
        for (let x = -45; x <= 45; x += 2.5) {
          const p = [o[0] + x, o[1] + y, o[2]],
            d = clearance(...p);
          if (d > 14) continue;
          circle(p, 0.35, d < 0 ? 'rgba(255,70,60,.9)' : d < 5 ? 'rgba(255,205,60,.8)' : 'rgba(90,170,255,.45)', true);
        }
    }
    if (DEBUG.has('hitbox')) {
      for (const k of CORALS)
        if (k.v && k.kind != 'anemone' && (!S || dist(k.p, S.p) < 45)) for (const b of branches(k)) circle(b, 0.12, 'rgba(120,255,160,.7)', true);
      for (const k of COLLISION_FIELD) if (!S || dist(k, S.p) < 45) circle(k, k[3], 'rgba(255,255,255,.55)');
      for (const F of S ? [S] : V)
        if (F.droplets) for (let i = 0; i < F.droplets.n; i++) circle([0, 1, 2].map((j) => F.p[j] + F.droplets.B[i * 4 + j]), Math.max(0.15, F.droplets.B[i * 4 + 3]), 'rgba(255,150,220,.8)');
    }
    if (DEBUG.has('trail'))
      for (const F of S && S.number ? [S] : V) {
        const B = N.measurement(F).trail;
        for (let i = 1; i < B.length; i++) {
          const k = Math.min(1, B[i].v / Math.max(1, F.rate)); // red stands, green swims as it should
          c.globalAlpha = 0.25 + (0.75 * i) / B.length;
          line(B[i - 1].p, B[i].p, B[i].stuck ? '#ff3b30' : `hsl(${Math.round(120 * k)} 90% 60%)`, false);
        }
        c.globalAlpha = 1;
      }
    if (DEBUG.has('vectors'))
      for (const F of S && S.number ? [S] : V) {
        if (F.small && !S) continue;
        const target = F.labTarget || F.target;
        if (target) line(F.p, target, 'rgba(120,210,226,.6)');
        line(F.p, addScaled(F.p, F.f, Math.max(2, F.v)), '#7dff9b'); // speed
        if (F.vy !== undefined) line(F.p, addScaled(F.p, [Math.cos(F.vy) * Math.cos(F.vp || 0), Math.sin(F.vp || 0), Math.sin(F.vy) * Math.cos(F.vp || 0)], F.len), '#ffd23c'); // where it decided to turn
        if (F.from && Math.hypot(...F.from) > 0.3) line(F.p, addScaled(F.p, F.from, 2), '#ff7ad1'); // what pushes it away
        if (F.dr && Math.hypot(...F.dr) > 0.3) line(F.p, addScaled(F.p, F.dr, 2), '#ff9d3c'); // avoiding
        if (F.slip) line(F.p, addScaled(F.p, F.slip.s, F.len * 1.5), '#ff3b30'); // backing off from being stuck
      }
    if (S && S.number) circle(S.p, S.len * 0.9, '#fff');
    // touches from the recording: a ring at the place of the finger, fades within 0.4 s
    if (LAB.recording) {
      const [ms, D] = LAB.recording;
      let keyList = '';
      for (const [when, type, x, y] of D.inputs) {
        const s = (ms - when) / 400;
        if (s < 0 || s > 1) continue;
        if (type == 'key') {
          keyList += ' ' + x;
          continue;
        }
        c.globalAlpha = 1 - s;
        c.strokeStyle = type == 'move' ? '#78d2e2' : '#ffd23c';
        c.beginPath();
        c.arc(x * PL.w, y * PL.h, type == 'move' ? 8 : 20, 0, 6.2832);
        c.stroke();
      }
      c.globalAlpha = 1;
      if (keyList) {
        c.fillStyle = '#ffd23c';
        c.font = '600 20px system-ui';
        c.fillText(keyList, 20, PL.h - 24);
      }
    }
  }

  let drawn = 0;
  const description = (S) => {
    if (performance.now() - drawn < 150) return;
    drawn = performance.now();
    const R = [tx('lab.state', { t: T.toFixed(2), seed: LAB.recording ? LAB.recording[1].seed : SEED, fps: FPS || Math.round(1000 / hz) })];
    if (LAB.recording) {
      const [ms, D] = LAB.recording,
        s = D.frameShots.filter((x) => Math.abs(x[0] - ms) < 500);
      R.push(tx('lab.recording', { t: (ms / 1000).toFixed(1), z: D.duration.toFixed(1), fps: s.length ? Math.round(1000 / (s.reduce((a, x) => a + x[1], 0) / s.length)) : '-' }));
    }
    if (N.remaining() > 0) R.push(tx('lab.skipping', { s: ((LAB.stepCount + N.remaining()) / 60).toFixed(0) }));
    if (N.scene() && N.scene().unknown.length) R.push(tx('lab.unknown', { what: N.scene().unknown.join(' ') }));
    if (S && S.number) {
      const m = N.measurement(S);
      R.push(`#${S.number} ${S.n}/${S.needState.state} · ${S.v.toFixed(1)} cm/s · [${S.p.map((v) => v.toFixed(1))}]${m.stuck ? ' · ' + tx('lab.stuck', { s: m.stuck.toFixed(1) }) : ''}`);
    }
    if (isDirector) {
      const s = DIRECTOR.state();
      if (s.shotId) {
        R.push(`${s.sceneId} / ${s.shotId} · ${s.shotT.toFixed(1)} s`);
        shotNow = (SHOTS_LIST.find((q) => q.z.id == s.shotId) || {}).n || shotNow;
      }
      for (const b of $('lab-s').querySelectorAll('button')) {
        const nowState = +b.dataset.n == shotNow;
        if (nowState && b.getAttribute('aria-current') != 'true') b.scrollIntoView({ block: 'nearest', inline: 'center' });
        b.setAttribute('aria-current', nowState);
      }
    }
    $('lab-t').textContent = R.join('\n');
  };

  // ---- main loop: life goes in fixed steps, the original step() only moves the camera and draws
  const step0 = step,
    frozen = () => {};
  step = (dt) => {
    if (N.remaining() > 0) {
      N.byJump(120);
      windowEl = []; // long frames during rewinding must not lower the quality
      hzRing = [];
      return description(null);
    }
    if (wantsShot) {
      const n = wantsShot;
      wantsShot = 0;
      jumpToShot(n);
    }
    if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) {
      step0(Math.min(0.05, dt * speed));
      return description(null);
    }
    if (!pause) {
      waits = Math.min(waits + dt * speed, 0.5);
      const ending = performance.now() + 40;
      for (; waits >= STEP - 1e-9; waits -= STEP) {
        N.stepLab();
        if (performance.now() > ending) waits = 0;
      }
    }
    const S = N.findBy(follow);
    if (S) {
      whereTo.cy = clampTo(BOTTOM, TOP, S.p[1] + 2.5);
      whereTo.cx = clampTo(-1, 1, (S.p[0] + 5) / 25);
    }
    if (LAB.recording) {
      const [ms, D] = LAB.recording,
        k = D.camera.findLast((x) => x[0] <= ms) || D.camera[0];
      if (k && Array.isArray(k[1])) {
        if (FREE_POSE()) FREE_POSE(null);
        [whereTo.x, whereTo.y] = [whereTo.cx, whereTo.cy] = k[1];
      }
      else if (k) FREE_POSE(k[1]);
    }
    // drawing must not change the time or randomness of life
    const z = [T, TK, sR],
      lifeOf = lifeStep;
    lifeStep = frozen;
    step0(dt);
    lifeStep = lifeOf;
    [T, TK, sR] = z;
    drawAids(S, N.all());
    description(S || N.all()[0]);
  };
  bar();
}
