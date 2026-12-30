// ---------- life of the reef: behaviour of fish, gestures, feeding, growth and rare moments
const MZ = (() => {
  const u = b64(DATA.grid),
    a = new Int8Array(u.buffer),
    nx = 36,
    ny = 59,
    nz = 30;
  return (x, y, z) => {
    x = Math.max(0, Math.min(nx - 1.01, (x + 72) / 4));
    y = Math.max(0, Math.min(ny - 1.01, (y + 176) / 4));
    z = Math.max(0, Math.min(nz - 1.01, (z + 72) / 4));
    const i = x | 0,
      j = y | 0,
      k = z | 0;
    x -= i;
    y -= j;
    z -= k;
    const g = (p, q, r) => a[((k + r) * ny + j + q) * nx + i + p] / 4;
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(g(0, 0, 0), g(1, 0, 0), x), l(g(0, 1, 0), g(1, 1, 0), x), y),
      l(l(g(0, 0, 1), g(1, 0, 1), x), l(g(0, 1, 1), g(1, 1, 1), x), y),
      z,
    );
  };
})();
// clearance from rock and corals
const GET_COLLISION_FIELD = () =>
  CORALS.filter((c) => c.v && c.kind != 'anemone').map((c) =>
    c.hl
      ? [0, 4.5, 0, 9.5]
      : [
          ...c.p.map((v, i) => v + c.u[i] * c.k * c.v * (c.kind == 'fan' ? 9 : 4)),
          c.r * c.v * (c.kind == 'plate' || c.kind == 'mushroom' ? 1 : 0.9),
        ],
  );
let COLLISION_FIELD = GET_COLLISION_FIELD();
let FOREIGN = false; // the anemone is an obstacle for everyone except the clownfish that live in it
const clearance = (x, y, z) => {
  let d = MZ(x, y, z);
  if (FOREIGN && ANEMONE.v) {
    const e =
      Math.hypot(
        x - ANEMONE.p[0] - ANEMONE.u[0] * 4,
        y - ANEMONE.p[1] - ANEMONE.u[1] * 4,
        z - ANEMONE.p[2] - ANEMONE.u[2] * 4,
      ) -
      ANEMONE.r * ANEMONE.v * 1.25;
    if (e < d) d = e;
  }
  for (const k of COLLISION_FIELD) {
    // without a square root it recognises balls that cannot be nearer than d
    const m = d + k[3];
    if (Math.abs(x - k[0]) > m || Math.abs(y - k[1]) > m || Math.abs(z - k[2]) > m) continue;
    const e = Math.hypot(x - k[0], (y - k[1]) * 1.15, z - k[2]) - k[3];
    if (e < d) d = e;
  }
  return d;
};
const grad = (x, y, z) => {
  const e = 1.5;
  return norm([
    clearance(x + e, y, z) - clearance(x - e, y, z),
    clearance(x, y + e, z) - clearance(x, y - e, z),
    clearance(x, y, z + e) - clearance(x, y, z - e),
  ]);
};
let sR = SEED0; // src/random.js
const rn = () => (sR = (sR * 16807) % 2147483647) / 2147483647,
  clampTo = (a, b, x) => Math.max(a, Math.min(b, x));
// ---- saved state
const PREVIEW = H.has('days') || H.has('t') || H.has('measurement');
const HOME_SERVICE = location.protocol == 'http:';
let ST = { days: 0, day: '', first: true };
if (!PREVIEW) {
  const readSaved = (s) => {
      try {
        const o = JSON.parse(s || '{}');
        return o && typeof o == 'object' ? o : {};
      } catch (e) {
        return {};
      }
    },
    a = readSaved(localStorage.getItem('utes')),
    b = window.UTES_STATE || {};
  ST = { ...ST, ...((a.days || 0) > (b.days || 0) ? a : { ...a, ...b }) };
} // the one that is further along counts
const today = () => {
    const d = NOW();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  },
  sendState = () =>
    fetch('/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ST),
      keepalive: true,
    }).catch(() => {}),
  saveState = () => {
    if (
      PREVIEW ||
      (typeof timelineBrowsing == 'function' && timelineBrowsing()) ||
      (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)
    )
      return;
    localStorage.setItem('utes', JSON.stringify(ST));
    if (HOME_SERVICE) sendState();
  };
ecoLoad();
if (HOME_SERVICE) {
  if (!PREVIEW && ST.days > ((window.UTES_STATE || {}).days || 0)) sendState();
  setInterval(() => fetch('/alive').catch(() => {}), 20000);
}
if (!H.has('days')) {
  DAYS = ST.days - (ST.day == today() ? 1 : 0);
  DAYS = Math.max(0, DAYS);
  ecoCoralGrowth();
} // what was added today is seen only the next time the reef is opened
// the real age of the saved reef; the Age slider and the sped-up time change DAYS only on the screen and must not get into the saved data
const reefDay = () => (PREVIEW ? DAYS : Math.min(DAYS, ST.days));
// Moves the age of the reef on the screen forward (sped-up time, the Move buttons). Corals grow, new inhabitants swim in.
let ageRemainder = 0;
function reefGrowsOlder(days) {
  ageRemainder += days;
  const d = Math.floor(ageRemainder + 1e-9);
  if (d < 1) return;
  ageRemainder -= d;
  const before = DAYS;
  DAYS = Math.min(TIMELINE_MAX_DAY, DAYS + d);
  if (DAYS != before) timelineGrew(before, DAYS);
}
const INTRO0 = H.has('intro') || (!PREVIEW && ST.first);
let INTRO = INTRO0;
// ---- fish
const READY = {},
  speciesReady = (n) => READY[n] || (READY[n] = species(DR[n])),
  ANEMONE = CORALS.find((c) => c.kind == 'anemone');
let fishNumber = 0; // the order in which fish were created: with the same seed the same fish always has the same one (#follow=)
// Species that are not on the reef yet (rare guests, a reef from the first days, the film): on WebGPU their skin pipelines are compiled
// already during loading. Otherwise they would compile only when the fish arrives and it would not be visible until then.
{
  const noTask = () => {};
  noTask.recording = () => {
    const missing = Object.keys(DR).filter((n) => !READY[n]);
    if (!missing.length) return;
    const prof = tex(1, 1, gl.RGBA32F),
      targets = [gl.RGBA8, gl.SRGB8_ALPHA8].map((f) => tex(1, 1, f)),
      framesOf = targets.map((t) => fbo(t));
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, 1, 1);
    for (const n of missing) {
      identityOf(skinPrg(DR[n]));
      framesOf.forEach((f, c) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        un({ uCo: c, uPr: prof });
        patchArea();
      });
    }
    framesOf.forEach((f) => gl.deleteFramebuffer(f));
    [prof, ...targets].forEach((t) => gl.deleteTexture(t));
  };
  SKINS_LATER.push(noTask);
}
const addFish = (n, o) => {
  const d = speciesReady(n),
    F = {
      number: ++fishNumber,
      n,
      d,
      k: 1,
      p: [0, 0, 0],
      f: [1, 0, 0],
      v: 3,
      fl: rn() * 6,
      cf: rn() * 20,
      tail: rn() * 6,
      ot: 0,
      MF: new Float32Array(16),
      SWIM: [0, 0, 0, 1],
      OH: [0, 0, 0.3, 0],
      target: null,
      wait: 0,
      rate: 4.6,
      bandRange: [-40, 26],
      needState: needsNew(),
      ...o,
    };
  F.len = 6.6 * d.sizeF * F.k;
  return F;
};
const FISH = [],
  SCHOOLS = [];
// a new fish in the school: it gets its place around the leading point, far enough from the others
const schoolAdd = (h, j) => {
  const o = h,
    F = addFish(j, { outside: false, small: true, school: h, k: 0.85 + rn() * 0.3, rate: h.rate });
  const a = rn() * 6.283,
    q = Math.cbrt(rn()),
    y = rn() * 2 - 1,
    s = Math.sqrt(1 - y * y);
  F.of = [Math.cos(a) * s * q * o.R[0], y * q * o.R[1], Math.sin(a) * s * q * o.R[2]];
  for (
    let u = 0;
    u < 30 && h.F.some((G) => Math.hypot(...G.of.map((v, k) => (v - F.of[k]) * (k == 1 ? 1.4 : 1))) < 4.2);
    u++
  ) {
    const a = rn() * 6.283,
      q = Math.cbrt(rn()),
      y = rn() * 2 - 1,
      s = Math.sqrt(1 - y * y);
    F.of = [Math.cos(a) * s * q * o.R[0], y * q * o.R[1], Math.sin(a) * s * q * o.R[2]];
  }
  F.fz = rn() * 6.283;
  F.p = h.c.map((v, k) => v + F.of[k]);
  for (let u = 0; u < 20 && MZ(...F.p) < 3; u++) F.p = F.p.map((v, k) => v + (h.c[k] - v) * 0.2);
  return F;
};
const freeSpace = (c, m) => {
  let b = c,
    bo = -99;
  for (let i = 0; i < 120; i++) {
    const p = i ? [c[0] + (rn() - 0.5) * 50, c[1] + (rn() - 0.5) * 24, c[2] + (rn() - 0.5) * 30] : c,
      o = Math.min(m, clearance(...p)) - dist(p, c) * 0.05;
    if (o > bo) {
      bo = o;
      b = p;
    }
  }
  return b;
};
function settling() {
  // the reef fills up for the whole 800 days (the range of the Age slider): fish increase faster at first, then more and more slowly
  const n = DAYS,
    pieceCount = (from, a, b) => Math.round(a + (b - a) * Math.sqrt(clampTo(0, 1, (n - from) / (800 - from))));
  const pr = (j, o) => FISH.push(addFish(j, o));
  pr('yellowTang', { bandRange: [-46, 26], p: [-26, 6, 12] });
  if (n >= 3) pr('blueTang', { bandRange: [-78, 18], rate: 6.2, p: [-34, -20, 6] });
  if (n >= 6) {
    pr('clownfish', { atHome: 1, rate: 4.4 });
    pr('clownfish', { atHome: 1, k: 0.8, rate: 4.8 });
  }
  if (n >= 10) pr('butterflyfish', { bandRange: [-100, -8], rate: 3.2, p: [-20, -60, 12] });
  if (n >= 120) pr('yellowTang', { bandRange: [-70, 10], k: 0.86, p: [-30, -34, 10] });
  if (n >= 200) pr('butterflyfish', { bandRange: [-110, -30], rate: 3.1, k: 0.92, p: [-16, -70, 12] });
  if (n >= 300) pr('blueTang', { bandRange: [-90, 6], k: 0.85, rate: 6.4, p: [-36, -50, 6] });
  if (n >= 160) pr('clownfish', { atHome: 1, k: 0.42 + 0.3 * ss(160, 260, n), rate: 5 });
  if (n >= 420) pr('clownfish', { atHome: 1, k: 0.4 + 0.3 * ss(420, 520, n), rate: 5.2 }); // the young slowly grow up
  if (n >= 18 && STATIONS)
    pr('cleaner', { cleaned: 1, rate: 5, bandRange: [-40, 10], p: STATIONS.p.map((v, i) => v + STATIONS.n[i] * 6) });
  for (const F of FISH)
    if (F.atHome) {
      F.p = [ANEMONE.p[0] + rn() * 4 - 2, ANEMONE.p[1] + 9 + rn() * 3, ANEMONE.p[2] + 4];
    }
  const he = (j, m, o) => {
    o.c = freeSpace(o.c, o.R[1] + 3);
    const h = { j, M: m, c: [...o.c], w: null, t: 0, ...o, F: [] };
    for (let i = 0; i < Math.round(m * 1.35); i++) h.F.push(schoolAdd(h, j == 'anthias' && !i ? 'anthiasM' : j));
    for (const F of h.F) F.rank = (F.fz * 7.31) % 1;
    SCHOOLS.push(h);
  };
  if (n >= 2)
    he('chromis', pieceCount(2, 8, 22), {
      c: [-30, 14, -14],
      R: [15, 7, 9],
      rate: 6.5,
      bandRange: [-14, 26],
    });
  if (n >= 8)
    he('anthias', pieceCount(8, 4, 11), {
      c: [-14, -6, 4],
      R: [11, 6, 7],
      rate: 6,
      bandRange: [-46, 8],
      from: 60,
    });
  if (n >= 14)
    he('flashlight', pieceCount(14, 6, 16), {
      c: [-10, -104, -6],
      R: [17, 8, 10],
      rate: 6,
      bandRange: [-128, -92],
      deepColor: true,
    });
  if (predatorsReady) populatePredators();
}
const FOOD_GRAINS = [];
let CALLER = null,
  TOUCH = null; // grains of food, calling
const onSurface = (sx, sy, z) => {
  const a = (X, Y, Z) => {
      const m = IVP,
        w = m[3] * X + m[7] * Y + m[11] * Z + m[15];
      return [0, 1, 2].map((i) => (m[i] * X + m[4 + i] * Y + m[8 + i] * Z + m[12 + i]) / w);
    },
    q = a((sx / PL.w) * 2 - 1, 1 - (sy / PL.h) * 2, 0.9),
    d = norm(q.map((v, i) => v - EYE[i])),
    t = (z - EYE[2]) / d[2];
  return EYE.map((v, i) => v + d[i] * t);
};
const beforeWall = (sx, sy) => {
  for (let z = 14; z > -44; z -= 2) {
    const p = onSurface(sx, sy, z);
    if (clearance(...p) < 5.5) {
      return onSurface(sx, sy, Math.min(22, z + 4));
    }
    if (z < -6) return onSurface(sx, sy, 4);
  }
  return onSurface(sx, sy, 4);
};
function feed(sx, sy) {
  if (troubleTap(sx, sy)) return;
  const c = beforeWall(sx, sy);
  smallLifeStartle(c);
  soundEffect('feed', c);
  ecoEvent('feeding', 'human', '', c, 0.35);
  for (let i = 0; i < 9; i++)
    FOOD_GRAINS.push({
      p: [c[0] + (rn() - 0.5) * 13, c[1] + (rn() - 0.5) * 6, c[2] + (rn() - 0.5) * 7],
      t: 0,
      f: rn() * 6.28,
      r: 0.13 + rn() * 0.09,
      v: 2.0 + rn() * 1.3,
    });
  while (FOOD_GRAINS.length > 70) {
    if (!FOOD_GRAINS[0].gone) ecoRest();
    FOOD_GRAINS.shift();
  }
  ecoCare(0.3);
  INTRO = false;
  if (ST.first) {
    ST.first = false;
    saveState();
  }
  if (ST.day != today()) {
    ST.rd = (ST.rd || 0) + (ST.days < 4 ? 1 : 0.25 + 0.75 * eS(0.4, 0.68, ECO.k));
    if (ST.rd >= 1 - 1e-6) {
      ST.days++;
      ST.rd -= 1;
    }
    ST.day = today();
    saveState();
  }
}
let STORM = 0; // 0 calm, 1 storm: fish go lower, to the rock, and keep together
function matrix(F) {
  const f = F.f,
    s0 = norm(cross(f, [0, 1, 0])),
    kl = clampTo(-0.4, 0.4, -F.ot * 0.8) + (F.lean || 0) + (F.disc || 0),
    u0 = cross(s0, f),
    up = [0, 1, 2].map((k) => u0[k] * Math.cos(kl) + s0[k] * Math.sin(kl)),
    sd = cross(f, up),
    k = F.d.sizeF * F.k;
  F.MF.set([...f.map((v) => v * k), 0, ...up.map((v) => v * k), 0, ...sd.map((v) => v * k), 0, ...F.p, 1]);
  swimming(F);
}
// ---- points: food, snow in the water, bioluminescence, coral spawning
const NB = 4200,
  BD = new Float32Array(NB * 8);
let nb = 0;
const BLOOD_VA = gl.createVertexArray(),
  BLOOD_VB = gl.createBuffer();
gl.bindVertexArray(BLOOD_VA);
gl.bindBuffer(gl.ARRAY_BUFFER, BLOOD_VB);
gl.bufferData(gl.ARRAY_BUFFER, BD.byteLength, gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
gl.bindVertexArray(null);
const pPoint = prog(
  HL +
    `layout(location=0)in vec4 a;
layout(location=1)in vec4 b;
uniform mat4 uVP,uVPc;
uniform vec2 uRes;
uniform sampler2D uDepth;
out vec3 P;
flat out vec4 K;
void main(){
  vec4 p=uVP*vec4(a.xyz,1.);
  gl_Position=p;
  float r=abs(a.w)*uRes.y/p.w*3.917;
  gl_PointSize=clamp(r,1.6,160.);
  P=a.xyz;
  K=b;
  K.w=a.w<0.?-b.w:b.w;
  K*=1.;
  if(r<1.6)K.w*=r*r/2.56;
  vec4 c=uVPc*vec4(a.xyz,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(c.z>textureLod(uDepth,c.xy,0.).r+2e-5)gl_Position=vec4(2.,2.,2.,1.);
}`,
  HL +
    WATER +
    FILM +
    `in vec3 P;
flat in vec4 K;
out vec4 o;
uniform vec2 uRes;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=length(q);
  if(r>1.)discard;
  vec2 s=gl_FragCoord.xy/uRes;
  if(K.w<0.){
    float g=exp(-r*r*7.)*.55+exp(-r*r*70.);
    o=vec4(K.rgb*g*-K.w*(1.-r),0.);
    return;
  }
  if(K.w>1.5){ // a soft cloud without a sharp edge
    vec2 w=q+.35*sin(q.yx*3.1+P.xy*5.);
    float c=.5+.5*sin(w.x*4.3+P.z*7.+2.*sin(w.y*3.7+P.x*3.)); // streaks
    float g=(exp(-r*r*2.6)-.074)*1.08*(K.w-2.)*(.35+.75*c*c);
    o=vec4(film(fog(K.rgb*(uSl*.35+surroundings(vec3(0.,1.,0.)))*ut(P.y),P),s)*g,g);
    return;
  }
  float z=sqrt(1.-r*r);
  vec3 n=vec3(q.x,-q.y,z);
  vec3 c=K.rgb*(uSl*max(dot(n,uS)*.7+.3,0.)*.55+surroundings(n));
  float a=smoothstep(1.,.72,r)*K.w;
  o=vec4(film(fog(c*ut(P.y),P),s)*a,a);
}`,
  'body',
);
const addPoint = (p, r, c, a) => {
  if (nb >= NB || (p[1] > 73.5 && EYE[1] > 60)) return;
  BD.set([p[0], p[1], p[2], r, c[0], c[1], c[2], a], nb * 8);
  nb++;
};
const SNOW = Array.from({ length: 460 }, () => [rn(), rn(), rn(), rn()]);
let SPAWNING = 0;
// coral spawning: a single night of the year, the one with the fullest moon around the turn of May and June
const spawningNight = (r) => {
  let b = 0,
    bo = -1;
  for (let i = 0; i < 30; i++) {
    const t = new Date(r, 4, 18 + i, 23, 30),
      f = moon(t).phase;
    if (f > bo) {
      bo = f;
      b = t;
    }
  }
  return b;
};
const isSpawning = () => {
  if (H.has('spawning')) return true;
  const t = NOW();
  if (DAYS < 10 || t.getMonth() < 4 || t.getMonth() > 5) return false;
  const n = spawningNight(t.getFullYear()),
    h = (t - n) / 36e5;
  return h > -2 && h < 4.5;
}; // 21:30 to 4:00
var SHOWCASE;
let showT = 0,
  nothingThere = 0;
function showPrepare() {
  if (PREVIEW && !H.has('show')) return;
  if (ST.seen === undefined) ST.seen = 0;
  const n = CORALS.filter((c) => !c.hl && c.v && c.day <= DAYS && c.day > (H.has('show') ? DAYS - 1.5 : ST.seen));
  if (n.length) SHOWCASE = n.at(-1);
  else if (!PREVIEW && DAYS > ST.seen) {
    ST.seen = DAYS;
    saveState();
  }
}
function showDone() {
  SHOWCASE = null;
  if (!PREVIEW) {
    ST.seen = DAYS;
    saveState();
  }
}
const seeEachOther = (F) => {
  const m = VP,
    c = F.p,
    w = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
  return (
    w > 10 &&
    Math.abs((m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / w) < 0.85 &&
    Math.abs((m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / w) < 0.9
  );
};
function viewReach(dt) {
  if (FISH.some(seeEachOther)) {
    nothingThere = 0;
    return;
  }
  if ((nothingThere += dt) < 1.2) return;
  nothingThere = -4;
  let b = null,
    bd = 1e9;
  for (const F of FISH) {
    if (
      F.atHome ||
      F.cleaned ||
      F.predatory ||
      F.client ||
      F.rockAction ||
      F.shelterSpot ||
      F.leaving ||
      EYE[1] < F.bandRange[0] - 14 ||
      EYE[1] > F.bandRange[1] + 14
    )
      continue;
    const d = Math.abs(F.p[1] - EYE[1]) + Math.abs(F.p[0] + 8);
    if (d < bd) {
      bd = d;
      b = F;
    }
  }
  if (b) {
    b.framing = true;
    b.still = false;
    newTarget(b);
  }
}
// ---- animals outside the shot: on a phone they live only once in SAVING.farStep steps, but with the time added up, so they manage everything the same.
// Only the position of the animal and the camera decides. Whoever does something with another fish, food or the finger always lives fully
const farAway = (a, b, m) => Math.abs(a[0] - b[0]) >= m || Math.abs(a[1] - b[1]) >= m || Math.abs(a[2] - b[2]) >= m, // certainly further than m: cheaper than computing the distance
  offScreen = (p, r) => {
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15],
      o = r + 4;
    return (
      w > NEAR &&
      (Math.abs(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) > w + o / TGX ||
        Math.abs(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) > w + o / TGY)
    );
  },
  // the shadow of a fish falls from the light down and back onto the wall; it is walked in steps so that it does not jump into the shot
  outsideShot = (p, r) => {
    if (!offScreen(p, r)) return false;
    if (SAVING.farShadow && L.S)
      for (let t = 10; t <= 100; t += 10)
        if (!offScreen([p[0] - L.S[0] * t, p[1] - L.S[1] * t, p[2] - L.S[2] * t], r + 6)) return false;
    return true;
  },
  busyFish = (F) =>
    CALLER ||
    F.flee ||
    isAfraid(F) ||
    F.knock ||
    F.chase ||
    F.client ||
    F.rockAction ||
    F.zr ||
    F.coralSpot ||
    F.host ||
    F.n == 'jack' ||
    F.stationIndex !== undefined ||
    T < F.invited ||
    huntsNow(F) ||
    (F.cleaned && CALM) ||
    (F.school && F.school.fear) ||
    (F === FISH[0] && (INTRO || SHOWCASE));
let stepN = 0;
// how much time the animal should live through in this step; 0 = it waits and the time is added next time
function animalTime(F, i, dt) {
  F.farther = SAVING.farStep > 1 && !busyFish(F) && outsideShot(F.p, F.len);
  const t = (F.shadowDebt || 0) + dt;
  F.waits = F.farther && (stepN + i) % SAVING.farStep != 0;
  F.shadowDebt = F.waits ? t : 0;
  return (F.time = F.waits ? 0 : t);
}
// the moray in its hole outside the shot only breathes
let morayDebt = 0;
function morayTime(dt) {
  morayDebt += dt;
  if (
    SAVING.farStep > 1 &&
    MORAY &&
    MORAY.state == 'hole' &&
    !HUNT &&
    stepN % SAVING.farStep &&
    outsideShot(MORAY.hl, 25)
  )
    return 0;
  const t = morayDebt;
  morayDebt = 0;
  return t;
}
// a school far from the camera stands still. Both the leader and every fish decide: a straggler near the camera would otherwise freeze in place
const schoolAlive = (h) =>
  Math.abs(h.c[1] - EYE[1]) < 75 ||
  !!CALLER ||
  (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) ||
  h.F.some((F) => !F.outside && Math.abs(F.p[1] - EYE[1]) < 60);
function lifeStep(dt) {
  stepN++;
  needsStep(dt);
  behavior(dt);
  huntStep(dt);
  morayStep(morayTime(dt));
  FISH.forEach((F, i) => {
    const t = animalTime(F, i, dt);
    if (t) liveFish(F, t);
  });
  hostsLeave();
  for (const h of SCHOOLS) if (schoolAlive(h)) liveSchool(h, dt);
  spacing(dt);
  crumbsStep(dt);
  fragmentsStep(dt);
  for (let i = FOOD_GRAINS.length - 1; i >= 0; i--) {
    const z = FOOD_GRAINS[i];
    z.t += dt;
    if (z.gone || z.t > 60) {
      z.gone ? (ecoEat(), soundEffect('eat', z.p)) : ecoRest();
      FOOD_GRAINS.splice(i, 1);
      continue;
    }
    if (MZ(...z.p) > 0.5) {
      z.p[1] -= z.v * dt * Math.min(1, z.t * 1.5 + 0.3);
      const a = currentAt(z.p, T),
        b = currentAt(z.p, T - dt);
      z.p[0] += (a[0] - b[0]) * 1.8 + Math.sin(T * 1.3 + z.f) * 0.2 * dt;
      z.p[2] += (a[2] - b[2]) * 1.8 + Math.cos(T * 1.1 + z.f) * 0.2 * dt;
    }
  }
  window.REEF_CURRENT = STORM;
  planktonStep(dt);
  jellyStep(dt);
  troubleStep(dt);
  ecoTick(dt);
  hostStep(dt);
  STORM +=
    (Math.max(
      ss(0.12, 1, Math.max(0, WEATHER.wind - 14) / 45 + WEATHER.rain / 6),
      typeof disturbanceStorm == 'function' ? disturbanceStorm() : 0,
    ) -
      STORM) *
    (1 - Math.exp(-dt * 0.4));
  if (!(typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) viewReach(dt);
  rareStep(dt);
}
// the first drawing of every rare thing takes longer, so it is drawn once invisibly small after the start
let REHEARSAL = null,
  rehearsalT = 0;
function rehearse(s) {
  if (!REHEARSAL) REHEARSAL = [4, 5, 6, 7, 1, 2, 3, 'manta', 'turtle'];
  if (!REHEARSAL.length || ++rehearsalT < 8 || rehearsalT % 3) return;
  const t = REHEARSAL.shift(),
    p = [EYE[0], EYE[1], 10],
    M = matD(p, [0, 1, 0], 0, 1e-4);
  if (typeof t == 'string') {
    if (t == 'turtle' && HOST) return;
    const F = { manta: true, who: t, p, rr: 0.6, fl: 0, MF: M, t: 0 };
    if (t == 'turtle') turtleSwim(F, 0.01, 0);
    fishLayer(s, [F]);
  } else
    fishLayer(s, [
      OBSTACLE_BODY(t, p, 0.6, {
        M,
        f: 0,
        ...(t == 7
          ? { l: { e: 1, b: CRINOID_COLORS[0] } }
          : t > 3
            ? { N: { type: { 4: 'starfish', 5: 'bottle', 6: 'net' }[t], p, image: 0 } }
            : {}),
      }),
    ]);
}
function lifeDraw(s) {
  if (X('fish0')) return;
  rehearse(s);
  const MANTA_F = HOST && HOST.who == 'manta' && HOST.track ? HOST : null; // in the film it swims among fish too, in the game always far behind them
  if (HOST && HOST.who == 'manta' && !MANTA_F) fishLayer(s, [HOST]);
  const TURTLE = HOST && HOST.who == 'turtle' ? HOST : null,
    distToEye = (F) => dist(F.p, EYE);
  let turtle = TURTLE;
  // a fish in the moray's mouth is drawn with it into one canvas, otherwise the jaws and throat would never cover it
  const morsel = HUNT && HUNT.D.eel && HUNT.K.caught && !HUNT.K.eaten ? HUNT.K : null;
  const schoolLines = [];
  for (const h of SCHOOLS) {
    const v = h.F.slice(0, Math.round(h.F.length * SETTINGS.fishes)).filter(
      (F) => !F.outside && F !== morsel && Math.abs(F.p[1] - EYE[1]) < 34,
    );
    v.sort((a, b) => a.p[0] - b.p[0]);
    for (let i = 0; i < v.length; i += 7) schoolLines.push(v.slice(i, i + 7));
  }
  const G = [
      ...(MANTA_F ? [[MANTA_F]] : []),
      ...schoolLines,
      ...smallLifeList().map((F) => [F]),
      ...morayList().map((F) => (morsel && F.eel ? [F, morsel] : [F])),
      ...(() => {
        const sf = anemonePrepare(),
          D = [],
          V = [];
        for (const F of FISH.filter((F, i) => F.host || i < shownCount()))
          if (!F.outside && F !== morsel) (sf && dist(F.p, sf.p) < sf.rr + F.len ? D : V).push(F);
        return [...V.map((F) => [F]), ...(sf ? [[sf, ...D]] : [])];
      })(),
    ]
      .map(fishBounds)
      .filter(Boolean),
    pl = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  for (let z = true; z;) {
    z = false;
    for (let i = 0; i < G.length && !z; i++)
      for (let j = i + 1; j < G.length; j++) {
        const a = G[i].b,
          c = G[j].b,
          u = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])];
        // what overlaps both in the picture and in depth has to share a canvas, otherwise the more distant animal would come out in front of the nearer one. The others only when it saves something
        if (
          (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3] && G[i].z < G[j].y + 5 && G[j].z < G[i].y + 5) ||
          (u[2] - u[0] <= R.rw && u[3] - u[1] <= R.rh && pl(u) < 1.02 * (pl(a) + pl(c)))
        ) {
          G[i] = { sk: [...G[i].sk, ...G[j].sk], b: u, z: Math.min(G[i].z, G[j].z), y: Math.max(G[i].y, G[j].y) };
          G.splice(j, 1);
          z = true;
          break;
        }
      }
  } // overlapping fish share a canvas
  const jelly = jellyLayers(s);
  for (const g of G.sort((a, b) => b.z - a.z)) {
    if (turtle && g.z < distToEye(turtle)) {
      jelly(distToEye(turtle));
      fishLayer(s, [turtle]);
      turtle = null;
    }
    jelly((g.z + g.y) / 2);
    fishLayer(s, g.sk);
  }
  if (turtle) {
    jelly(distToEye(turtle));
    fishLayer(s, [turtle]);
  }
  jelly(0);
  nb = 0;
  const CURRENT = currentAt(EYE, T, 1.2),
    bh = surfaceDamp(EYE[1]);
  for (
    let iq = 0,
      nq = Math.round(
        SNOW.length * Math.min(1, (SETTINGS.particles / 2) * (0.45 + 1.35 * ECO.p + 0.9 * ECO.turbidity)),
      );
    iq < nq;
    iq++
  ) {
    const q = SNOW[iq];
    const w = 90,
      h = 66,
      g = 75,
      m = (a, b) => ((a % b) + b) % b,
      x = EYE[0] - w / 2 + m(q[0] * w + T * 0.35 * (q[3] - 0.3) + CURRENT[0] * 2.1 * (0.75 + 0.5 * q[1]) - EYE[0], w),
      y = EYE[1] - h / 2 + m(q[1] * h - T * (0.25 + 0.4 * q[3]) - EYE[1], h),
      z = -30 + q[2] * g;
    addPoint([x, y, z], 0.028 + 0.05 * q[3] * q[3], [0.75, 0.8, 0.75], 0.3 + 0.3 * q[3]);
  }
  for (const z of FOOD_GRAINS) addPoint(z.p, z.r, [0.62, 0.3, 0.1], Math.min(1, z.t * 4) * Math.min(1, (60 - z.t) / 4));
  rarePoints();
  planktonBody();
  medBody();
  troublePoints();
  rockPoints();
  if (nb) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    gl.bindBuffer(gl.ARRAY_BUFFER, BLOOD_VB);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, BD.subarray(0, nb * 8));
    identityOf(pPoint);
    un({ ...s, uRes: [W, Hh] });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(BLOOD_VA);
    gl.drawArrays(gl.POINTS, 0, nb);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  spawningDraw(s);
}
let GLOW = 0;
const moonNight = () => {
  const m = moon(NOW());
  return m.phase * ss(-3, 18, m.alt) * (1 - 0.6 * WEATHER.clouds);
}; // how much moonlight really falls
const surfaceDamp = (y) => Math.exp(1.12 * Math.min(y + 12, 0) * 0.0143);
// ---- gestures: drag, tap, hold
const HOLD_MS = 480; // after how many ms a touch becomes a hold
const pressHeld = (x) => {
  if (!x) return; // open water
  creatureCardInit();
  creatureOpen(x);
};
let dr = null,
  settleRefs = [0, 0],
  lastInputT = performance.now();
const inputOf = () => {
  lastInputT = performance.now();
  if (H.has('screensaver') && performance.now() > 1500) window.close();
};
addEventListener('pointerdown', (e) => {
  if (e.isPrimary === false || (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) return;
  inputOf();
  settleRefs = [0, 0];
  whereTo.cx = whereTo.x;
  whereTo.cy = whereTo.y;
  dr = {
    x: e.clientX,
    y: e.clientY,
    b: whereTo.cy,
    m: 0,
    py: e.clientY,
    t: performance.now(),
    from: e.timeStamp,
    lt: performance.now(),
    vy: 0,
    target: findUnderFinger(e.clientX, e.clientY),
  };
  dr.c = setTimeout(() => {
    if (dr && dr.m <= 12) {
      dr.calls = true;
      pressHeld(dr.target);
    }
  }, HOLD_MS);
});
addEventListener('pointermove', (e) => {
  if (H.has('screensaver') && Math.hypot(e.movementX, e.movementY) > 3) inputOf();
  if (!dr || e.isPrimary === false) return;
  const n = performance.now(),
    x = e.clientX - dr.x,
    y = e.clientY - dr.y,
    d = Math.max(4, n - dr.lt);
  dr.vy = dr.vy * 0.6 + (0.4 * (e.clientY - dr.py)) / d;
  dr.py = e.clientY;
  dr.lt = n;
  dr.m = Math.max(dr.m, Math.hypot(x, y));
  if (dr.calls) return;
  if (dr.m > 12) {
    // the free camera turns sideways (src/free-camera.js), this one only moves up and down
    whereTo.cy = clampTo(BOTTOM, TOP, dr.b + (y / PL.h) * 2 * TGY * 74);
  }
});
const release = (e) => {
  if (!dr) return;
  clearTimeout(dr.c);
  if (dr.calls) {
    // The card stays open; a movement after opening must not turn it into a camera drag.
  } else if (dr.m <= 12 && e.type == 'pointerup') {
    // with a stuck frame the release comes before the timer, so the real length of the touch decides about a hold
    if (e.timeStamp - dr.from >= HOLD_MS) pressHeld(dr.target);
    else tapCorner(dr.x, dr.y) || feed(dr.x, dr.y);
  } else if (performance.now() - dr.lt < 70)
    settleRefs = [0, clampTo(-150, 150, ((dr.vy * 1000) / PL.h) * 2 * TGY * 74)];
  dr = null;
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
addEventListener(
  'wheel',
  (e) => {
    if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) return;
    inputOf();
    settleRefs = [0, 0];
    whereTo.cy = clampTo(BOTTOM, TOP, whereTo.cy - e.deltaY * 0.045 * (e.deltaMode ? 18 : 1));
  },
  { passive: true },
);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) return;
  inputOf();
  if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts (Ctrl+F, Alt+←) belong to the browser
  if (e.key == 'f')
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.key == 'm') soundToggle();
  const k = { ArrowDown: -14, ArrowUp: 14, PageDown: -40, PageUp: 40 }[e.key];
  if (k) whereTo.cy = clampTo(BOTTOM, TOP, whereTo.cy + k);
  if (e.key == 'ArrowLeft') whereTo.cx = clampTo(-1, 1, whereTo.cx - 0.5);
  if (e.key == 'ArrowRight') whereTo.cx = clampTo(-1, 1, whereTo.cx + 0.5);
});
// ---- settings from the utes command: a file next to the page is read every two seconds
let REEF_SETTINGS = {},
  FPS = numParam('fps', 0),
  VOLUME = 0,
  MUSIC_LEVEL = 0;
const loadSettings = () => {
  if (WEB || H.has('t') || H.has('state') || H.has('measurement')) return;
  const s = document.createElement('script');
  s.src = 'settings.js?' + Date.now();
  s.onload = s.onerror = () => {
    s.remove();
    const n = window.UTES;
    if (!n) return;
    REEF_SETTINGS = n;
    if (n.place && (!HAS_PLACE || n.place[0] != PLACE[0] || n.place[1] != PLACE[1])) {
      PLACE = n.place;
      HAS_PLACE = true;
      fetchWeather().then(() => newLight(4));
    }
    FPS = PANEL && +SETTINGS.fps ? +SETTINGS.fps : n.fps || 0;
    if ((n.sound || 0) !== VOLUME) {
      VOLUME = n.sound || 0;
      soundVolume(VOLUME);
    }
    if ((n.music || 0) !== MUSIC_LEVEL) {
      MUSIC_LEVEL = n.music || 0;
      musicVolume(MUSIC_LEVEL);
    }
  };
  document.head.append(s);
};
// ---- smoothness: when the machine cannot keep up, the resolution of the water and background goes down, never the smoothness
let measuredIdx = 0,
  measuredKey = '',
  wrong = 0, // how many bad windows came in a row
  stable = 0, // for how many windows in a row the step has not changed
  windowEl = [],
  calmness = 0,
  hz = 16.7,
  hzRing = [],
  good = 0,
  pendingWait = MODE.waiting,
  probe = false; // after half a minute of calm it tries a picture one step sharper
// The refresh rate comes from the average, not from the shortest frames: Safari reports 14 and 25 ms in turns at 60 Hz and it would come out as 71 Hz.
// A dropped frame only makes the average longer, so the fastest stretch and at least 60 Hz counts
const SEGMENT = 24,
  SLOW = 1.6, // how many times longer than a display refresh a dropped frame is; 25 ms at 60 Hz is still jitter
  average = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// For every mode and display (the Duo has two of different sizes) it remembers the step on which it last settled
const measureDisplay = () => MODE.kind + (PL.vw >= 600 ? '-large' : '-small'),
  measureMemory = () => {
    try {
      return JSON.parse(localStorage.getItem('utes-sharpness')) || {};
    } catch (e) {
      return {};
    }
  },
  measureSave = () => {
    const p = measureMemory();
    if (!MODE.memorize || (p[measuredKey] | 0) === measuredIdx) return;
    try {
      localStorage.setItem('utes-sharpness', JSON.stringify({ ...p, [measuredKey]: measuredIdx }));
    } catch (e) {}
  },
  measureForget = () => {
    try {
      localStorage.removeItem('utes-sharpness');
    } catch (e) {}
  },
  measureTo = (i) => {
    measuredIdx = i;
    SAVING = MODE.S[i];
    RES_SCALE = resolutionLevel(i);
  },
  measureStart = (isNew = true) => {
    measuredKey = measureDisplay();
    measureTo(MODE.memorize ? clampTo(0, MODE.S.length - 1, measureMemory()[measuredKey] | 0) : 0);
    if (!isNew) return;
    windowEl = [];
    calmness = good = wrong = stable = 0;
    pendingWait = MODE.waiting;
    probe = false;
  };
if (!H.has('scale')) measureStart();
// nobody is touching the picture and nothing is being prepared: the saving mode slows down the frames so that the phone does not heat up. A measurement (?perf) would be distorted by it
const MEASURING = new URLSearchParams(location.search).has('perf'),
  inactive = (n) =>
    SAVING.calmFps &&
    !MEASURING &&
    !dr &&
    !motionActive &&
    !workNow &&
    !wanted &&
    n - lastInputT > SAVING.calmAfter * 1000;
let idle = false;
const watchIt = (d) => {
  calculate(d);
  if (document.hidden) return;
  // a faster screen (120/144 Hz) is recognised within a few tenths of a second, even while moving or at a fixed scale
  hzRing.push(d);
  if (hzRing.length >= SEGMENT) {
    const p = average(hzRing);
    if (p < hz - 1.5) hz = Math.max(4, p);
    hzRing = [];
  }
  if (H.has('scale') || RESOLUTION_FIXED) return;
  if (MODE.memorize && measuredKey != measureDisplay()) return measureStart();
  // preparing pictures delays frames, but that is no reason to lower the resolution
  if (motionActive || dr || workNow || (MODE.memorize && SKINS_LATER.length)) {
    windowEl = [];
    return;
  }
  windowEl.push(d);
  if (windowEl.length < SAVING.window) return;
  const s = windowEl,
    segments = [];
  windowEl = [];
  for (let i = 0; i + SEGMENT <= s.length; i += SEGMENT) segments.push(average(s.slice(i, i + SEGMENT)));
  hz = Math.min(hz < 8 ? hz : 16.7, Math.max(4, Math.min(...segments)));
  const frameTarget = idle ? 1000 / SAVING.calmFps : FPS ? 1000 / FPS : Math.max(hz, SAVING.target, 1000 / 144),
    slowed = s.filter((x) => x > frameTarget * SLOW).length;
  if (calmness > 0) {
    calmness--;
    return;
  }
  wrong = slowed > SAVING.slowCount ? wrong + 1 : 0;
  if (wrong) stable = 0;
  if (wrong >= SAVING.inRow && measuredIdx < MODE.S.length - 1) {
    const o = !probe && slowed > s.length / 2 ? SAVING.jump : 1; // when only an attempt at a sharper picture failed, going back is enough
    if (probe) pendingWait = Math.min(1200, pendingWait * 3);
    probe = false;
    // a new resolution means preparing the reef again, so with a large delay it goes two steps at once
    measureTo(Math.min(MODE.S.length - 1, measuredIdx + o));
    calmness = SAVING.inRow > 1 ? 1 : 2;
    good = wrong = stable = 0;
  } else {
    if (idle) return; // slowed-down frames do not tell whether the machine would keep up with a sharper picture
    good = slowed < 4 ? good + 1 : 0;
    if (!wrong && ++stable == 6) measureSave();
    if (probe && good > 12) {
      probe = false;
      pendingWait = MODE.waiting;
    }
    if (measuredIdx && good >= pendingWait && !motionActive && !dr) {
      measureTo(measuredIdx - 1);
      calmness = 2;
      good = stable = 0;
      probe = true;
    }
  }
};
// ---- main loop
let worldT = 0,
  needT = 0,
  atT = 0,
  posK = 0;
function mainLoop(n) {
  requestAnimationFrame(mainLoop);
  const ne = !!inactive(n),
    ceiling = ne ? Math.min(FPS || 1e3, SAVING.calmFps) : FPS;
  if (ceiling && n - posK < 1000 / ceiling - 2.2) return;
  if (ne != idle) {
    idle = ne;
    windowEl = [];
  }
  watchIt(n - posK);
  posK = n;
  const dt = Math.min(0.05, (n - latest) / 1000 || 0);
  latest = n;
  step(dt);
}
function step(dt) {
  const film = typeof FILM_RUNNING != 'undefined' && FILM_RUNNING;
  const timeScale = film && typeof filmStep == 'function' ? filmStep(dt) : 1;
  if (film && timeScale === 0) {
    renderFrame(0);
    soundStep(0);
    return;
  }
  const scaledDt = dt * timeScale;
  if (!FIXED_TIME) {
    T += scaledDt;
    TK += scaledDt * (0.75 + Math.min(1.1, WEATHER.wind / 38));
  }
  Lt = Math.min(1, Lt + scaledDt / DURATION);
  // under a tenth of a pixel per frame the inertia ends: the position would not change visibly any more, only the edges would shimmer
  if (!film && !dr && (Math.abs(settleRefs[0]) > 0.002 || Math.abs(settleRefs[1]) > 0.8)) {
    whereTo.cx = clampTo(-1, 1, whereTo.cx + settleRefs[0] * dt);
    whereTo.cy = clampTo(BOTTOM, TOP, whereTo.cy + settleRefs[1] * dt);
    const u = Math.exp(-dt * 2.6);
    settleRefs = [settleRefs[0] * u, settleRefs[1] * u];
  }
  // sideways the camera settles on the nearest column after release: there a single vertical row holds the picture and it does not have to be put together while moving up and down
  if (!film && !dr && Math.abs(settleRefs[0]) <= 0.002)
    whereTo.cx = COLUMNS.reduce((a, b) => (Math.abs(b - whereTo.cx) < Math.abs(a - whereTo.cx) ? b : a));
  if (Math.abs(whereTo.cx - whereTo.x) < 0.0008 && EYE) whereTo.x = whereTo.cx;
  const k = 1 - Math.exp(-dt * (dr ? 18 : 9)),
    dx = whereTo.cx - whereTo.x,
    dy = whereTo.cy - whereTo.y;
  motionActive = !film && Math.abs(dx) + Math.abs(dy) * 0.05 > 0.0008;
  if (motionActive) {
    standing = false;
    const kx = brake(COLUMNS, whereTo.x, dx * k, (x) => allowedAt(x, whereTo.y)),
      ky = brake(ROWS, whereTo.y, dy * k, (y) => allowedAt(whereTo.x + kx, y));
    whereTo.x += kx;
    whereTo.y += ky;
    whereTo.vx = kx / Math.max(dt, 0.001);
    whereTo.vy = ky / Math.max(dt, 0.001);
  } else whereTo.vx = whereTo.vy = 0;
  if (EYE) {
    let r = scaledDt;
    while (r > 1e-4) {
      const d = Math.min(r, 1 / 60);
      lifeStep(d);
      r -= d;
    }
  }
  if (!film && !H.has('state') && SETTINGS.scene === '') {
    worldT -= dt;
    if (worldT < 0) {
      worldT = 20;
      newLight(9);
      GLOW = moonNight();
      hostSchedule();
      troubleSchedule();
      rareSchedule();
    }
    needT -= dt;
    if (needT < 0) {
      needT = 1200;
      fetchWeather().then(() => newLight(12));
    }
  }
  atT -= dt;
  if (atT < 0) {
    atT = 2;
    loadSettings();
  }
  if (!film && hostWhen > 1e8 && !HOST && H.has('state') && (H.has('turtle') || H.has('manta'))) hostSchedule();
  if (H.has('state') && (H.has('rare') || H.has('spawning'))) rareSchedule();
  timelineStep(dt);
  renderFrame(scaledDt);
  lensStep(dt);
  if (typeof researchStep == 'function') researchStep(dt);
  soundStep(scaledDt);
}
if (!H.has('state')) {
  Ld = looksNow();
  L = { ...Ld };
  Lz = L;
  GLOW = moonNight();
}
