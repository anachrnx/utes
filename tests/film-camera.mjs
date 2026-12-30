// Checks the film camera without a browser: node tests/film-camera.mjs
// Runs the real src/film-camera.js including all 38 shots from docs/film/shots.json
// and the real distance field of the reef (data/distance-grid.bin).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'src/film-camera.js'), 'utf8');
const script = JSON.parse(fs.readFileSync(path.join(root, 'docs/film/shots.json'), 'utf8'));

// The same reader of the distance field as in src/life.js
const gridBuf = fs.readFileSync(path.join(root, 'data/distance-grid.bin'));
const gridArr = new Int8Array(gridBuf.buffer, gridBuf.byteOffset, gridBuf.byteLength);
const gridClearance = (x, y, z) => {
  const nx = 36,
    ny = 59,
    nz = 30;
  x = Math.max(0, Math.min(nx - 1.01, (x + 72) / 4));
  y = Math.max(0, Math.min(ny - 1.01, (y + 176) / 4));
  z = Math.max(0, Math.min(nz - 1.01, (z + 72) / 4));
  const i = x | 0,
    j = y | 0,
    k = z | 0;
  x -= i;
  y -= j;
  z -= k;
  const g = (p, q, r) => gridArr[((k + r) * ny + j + q) * nx + i + p] / 4;
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(g(0, 0, 0), g(1, 0, 0), x), l(g(0, 1, 0), g(1, 1, 0), x), y),
    l(l(g(0, 0, 1), g(1, 0, 1), x), l(g(0, 1, 1), g(1, 1, 1), x), y),
    z,
  );
};

const api = new Function(`
  ${src}
  return {
    FILMCAM_TEXTS, FILM_CONST, FILM_SIZES, FILM_CURVES,
    filmAngle, filmEye, filmNormPose, filmNewOutput, filmNewState,
    filmFollowStep, filmDistanceForSize, filmFrameRect,
    filmCameraClearance, filmAvoidObstacles, filmFocus,
    filmTimeSpeed, filmTransition, filmFilmTime, filmShot,
    filmPrewarm, filmFromScript,
  };
`)();

const {
  FILMCAM_TEXTS,
  FILM_CONST,
  filmAngle,
  filmEye,
  filmNewOutput,
  filmNewState,
  filmFollowStep,
  filmDistanceForSize,
  filmFocus,
  filmTimeSpeed,
  filmFilmTime,
  filmShot,
  filmPrewarm,
  filmFromScript,
} = api;

let errorCount = 0;
const over = (kind, ok, what) => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const close = (a, b, eps = 1e-4) => Math.abs(a - b) <= eps;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const projectPoint = (point, resultVec, aspect) => {
  const f = resultVec.direction;
  const r = norm(cross(f, Math.abs(f[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]));
  const u = cross(r, f);
  const rel = [point[0] - resultVec.eye[0], point[1] - resultVec.eye[1], point[2] - resultVec.eye[2]];
  const z = dot(rel, f);
  const tgy = Math.tan(resultVec.angle * 0.5);
  const tgx = tgy * aspect;
  return [dot(rel, r) / (z * tgx), dot(rel, u) / (z * tgy), z];
};

// 1. Basic geometry the same as in free-camera.js
{
  const p = { target: [-5.5, 3, 0], azimuth: 0.2, height: 0.08, distance: 50 };
  const eye = filmEye(p);
  const v = filmShot({ from: p, to: p, duration: 10 }, 5, { aspect: 16 / 9 });
  const directionExpected = norm([p.target[0] - eye[0], p.target[1] - eye[1], p.target[2] - eye[2]]);
  const okEye = v.eye.every((x, i) => close(x, eye[i], 1e-4));
  const okDir = v.direction.every((x, i) => close(x, directionExpected[i], 1e-4));
  const okPose = close(v.pose.a, p.azimuth) && close(v.pose.e, p.height) && close(v.pose.d, p.distance);
  const angleS = 2 * Math.atan((Math.tan(0.25) * 1.25) / 0.5);
  const okAngle = close(filmAngle(16 / 9), 0.5) && close(filmAngle(0.5), angleS);
  over('camera geometry the same as in free-camera.js', okEye && okDir && okPose && okAngle, `angle 0.5=${filmAngle(0.5).toFixed(3)}`);
}

// 2. Data format of a shot: names of the fields, soft start and end
{
  const z = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 40 },
    to: { target: [20, 0, 0], azimuth: 0.2, height: 0.1, distance: 60 },
    length: 10,
    easing: 'easeInOut',
    focus: { from: 15, to: 60 },
    timeSpeed: 0.5,
  };
  const a = filmShot(z, 0, { aspect: 16 / 9 });
  const b = filmShot(z, 0.1, { aspect: 16 / 9 });
  const m = filmShot(z, 5, { aspect: 16 / 9 });
  const c = filmShot(z, 9.9, { aspect: 16 / 9 });
  const d = filmShot(z, 10, { aspect: 16 / 9 });
  const vStart = Math.abs(b.target[0] - a.target[0]) / 0.1;
  const vMid = Math.abs(filmShot(z, 5.1).target[0] - m.target[0]) / 0.1;
  const vEnd = Math.abs(d.target[0] - c.target[0]) / 0.1;
  over(
    'field names and a soft start/stop (easeInOut)',
    vStart < 0.05 && vEnd < 0.05 && vMid > 2.5 && close(m.speedOfTime, 0.5),
    `v0=${vStart.toFixed(4)}, v5=${vMid.toFixed(2)}, v10=${vEnd.toFixed(4)}`,
  );
  // Logarithmic interpolation of the distance gives the geometric mean halfway
  over(
    'logarithmic interpolation of the distance halfway',
    close(m.distance, Math.sqrt(40 * 60), 0.05),
    `d=${m.distance.toFixed(2)} (expected ${Math.sqrt(40 * 60).toFixed(2)})`,
  );
}

// 3. Thirds and space in the swimming direction (checked by a real projection)
{
  const z = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 40 },
    size: 'tracking',
    subject: { id: 'fish', radius: 2 },
    duration: 10,
  };
  const vRight = filmShot(z, 2, { aspect: 16 / 9, subject: { pos: [0, 0, 0], direction: [1, 0, 0], radius: 2 } });
  const vLeft = filmShot(z, 2, { aspect: 16 / 9, subject: { pos: [0, 0, 0], direction: [-1, 0, 0], radius: 2 } });
  const pR = projectPoint([0, 0, 0], vRight, 16 / 9);
  const pL = projectPoint([0, 0, 0], vLeft, 16 / 9);
  over(
    'subject swims right → left third, free space ahead',
    pR[0] < -0.25 && pR[0] > -0.42 && close(pR[0], vRight.thirdsShift[0], 0.01),
    `ndcX=${pR[0].toFixed(3)}, ndcY=${pR[1].toFixed(3)}`,
  );
  over(
    'subject swims left → right third, free space ahead',
    pL[0] > 0.25 && pL[0] < 0.42 && close(pL[0], vLeft.thirdsShift[0], 0.01),
    `ndcX=${pL[0].toFixed(3)}, ndcY=${pL[1].toFixed(3)}`,
  );
}

// 4. Separate framing for portrait (Duo) and landscape without black bars
{
  const z = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 30 },
    size: 'medium',
    subject: { id: 'hero', radius: 2 },
    duration: 10,
    portrait: { from: { target: [0, 2, 0], azimuth: 0.1, height: 0, distance: 38 } },
    landscape: { from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 30 } },
  };
  const explanation = filmShot(z, 2, { aspect: 0.5, subject: { pos: [0, 0, 0], direction: [1, 0, 0], radius: 2 } });
  const thickness = filmShot(z, 2, { aspect: 16 / 9, subject: { pos: [0, 0, 0], direction: [1, 0, 0], radius: 2 } });
  const okOrientation = explanation.angle > thickness.angle && Math.abs(explanation.thirdsShift[0]) < Math.abs(thickness.thirdsShift[0]) && explanation.thirdsShift[1] > thickness.thirdsShift[1];
  const okDist =
    filmDistanceForSize(2, 'wide', 16 / 9) > filmDistanceForSize(2, 'medium', 16 / 9) &&
    filmDistanceForSize(2, 'medium', 16 / 9) > filmDistanceForSize(2, 'detail', 16 / 9) &&
    filmDistanceForSize(2, 'detail', 16 / 9) > filmDistanceForSize(2, 'large-detail', 16 / 9);
  const okWithoutP = explanation.distance > thickness.distance && close(explanation.azimuth, 0.1, 0.01);
  over(
    'separate framing for portrait and landscape',
    okOrientation && okDist && okWithoutP,
    `portrait angle=${explanation.angle.toFixed(2)} sx=${explanation.thirdsShift[0].toFixed(2)} sy=${explanation.thirdsShift[1].toFixed(2)}, landscape sx=${thickness.thirdsShift[0].toFixed(2)} sy=${thickness.thirdsShift[1].toFixed(2)}`,
  );
}

// 5. Smooth following of an animal on a sharp 180° turn (without a jerk, always in the picture)
{
  const trajectory = (t) => {
    // A fish swims right at 4 u/s and at t=3 s turns by 180° at once and swims left
    if (t < 3) return { pos: [t * 4, 0, 0], direction: [1, 0, 0] };
    return { pos: [12 - (t - 3) * 4, 0, 0], direction: [-1, 0, 0] };
  };
  const shot = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0.04, distance: 34 },
    size: 'tracking',
    subject: { id: 'tang', radius: 2 },
    duration: 8,
  };
  const testFps = (fps) => {
    const dt = 1 / fps;
    let state = filmNewState();
    const out = filmNewOutput();
    let maxJumpEye = 0,
      maxJumpNdc = 0,
      maxAbsX = 0,
      maxAbsY = 0;
    let minX = 9,
      maxX = -9;
    let prevEye = null,
      prevNdc = null;
    for (let i = 0; i <= 8 * fps; i++) {
      const t = i * dt;
      const p = trajectory(t);
      state = filmFollowStep(state, p.pos, p.direction, i === 0 ? 0 : dt, null, state);
      filmShot(shot, t, { aspect: 16 / 9, followState: state }, out);
      const pr = projectPoint(p.pos, out, 16 / 9);
      maxAbsX = Math.max(maxAbsX, Math.abs(pr[0]));
      maxAbsY = Math.max(maxAbsY, Math.abs(pr[1]));
      if (t < 2.9) minX = Math.min(minX, pr[0]);
      if (t > 6.5) maxX = Math.max(maxX, pr[0]);
      if (prevEye) {
        const dO = Math.hypot(out.eye[0] - prevEye[0], out.eye[1] - prevEye[1], out.eye[2] - prevEye[2]) / dt;
        const dN = Math.hypot(pr[0] - prevNdc[0], pr[1] - prevNdc[1]) / dt;
        maxJumpEye = Math.max(maxJumpEye, dO);
        maxJumpNdc = Math.max(maxJumpNdc, dN);
      }
      prevEye = [...out.eye];
      prevNdc = [pr[0], pr[1]];
    }
    return { maxJumpEye, maxJumpNdc, maxAbsX, maxAbsY, minX, maxX, endEye: prevEye };
  };
  const r30 = testFps(30);
  const r60 = testFps(60);
  const r120 = testFps(120);
  const matchingFps =
    Math.abs(r30.endEye[0] - r60.endEye[0]) < 0.35 && Math.abs(r60.endEye[0] - r120.endEye[0]) < 0.2;
  over(
    'sharp 180° turn: the animal stays in the picture without a jerk',
    r60.maxAbsX < 0.85 && r60.maxAbsY < 0.6 && r60.maxJumpEye < 12 && r60.maxJumpNdc < 2.5 && r60.minX < -0.18 && r60.maxX > 0.18 && matchingFps,
    `maxNdc=[${r60.maxAbsX.toFixed(2)}, ${r60.maxAbsY.toFixed(2)}], maxSpeedEye=${r60.maxJumpEye.toFixed(1)} u/s, maxSpeedNdc=${r60.maxJumpNdc.toFixed(2)}/s, Δ30-60=${Math.abs(r30.endEye[0] - r60.endEye[0]).toFixed(3)}`,
  );

  // Pure trajectory mode (a function instead of a state)
  const resultFn = filmShot(shot, 5.5, { aspect: 16 / 9, subject: trajectory });
  over('pure following from a trajectory function is deterministic', resultFn.eye.every(isFinite) && resultFn.thirdsShift[0] > 0.1, `sx=${resultFn.thirdsShift[0].toFixed(3)}`);
}

// 6. Avoiding rock, corals and animals (artificial obstacles)
{
  const rock = (x, y, z) => Math.hypot(x - 0, y - 0, z - 25) - 10;
  const animals = [{ p: [0, 0, 42], r: 3 }];
  const shot = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 25 },
    to: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 45 },
    clearance: 6,
    animalClearance: 8, // larger than the clearance from the rock on purpose (checks the right sign of shiftZ)
    duration: 10,
  };
  let minRock = Infinity,
    minAnimal = Infinity;
  for (let i = 0; i <= 50; i++) {
    const v = filmShot(shot, (i / 50) * 10, { clearance: rock, animals });
    const dS = rock(...v.eye);
    const dZ = Math.hypot(v.eye[0] - 0, v.eye[1] - 0, v.eye[2] - 42) - 3;
    minRock = Math.min(minRock, dS);
    minAnimal = Math.min(minAnimal, dZ);
  }
  over(
    'the camera keeps its clearance from the rock and the animal (including animalClearance > clearance)',
    minRock >= 5.95 && minAnimal >= 7.95,
    `minRock=${minRock.toFixed(2)} (≥6), minAnimal=${minAnimal.toFixed(2)} (≥8)`,
  );

  // Passing around a rock: the soft reserve moves the camera aside smoothly without a sudden jump
  const nearTight = {
    from: { target: [0, 0, 0], azimuth: -0.6, height: 0, distance: 38 },
    to: { target: [0, 0, 0], azimuth: 0.6, height: 0, distance: 38 },
    clearance: 6,
    duration: 10,
  };
  let minTight = Infinity,
    maxStepLen = 0,
    prevT = null;
  for (let i = 0; i <= 100; i++) {
    const v = filmShot(nearTight, (i / 100) * 10, { clearance: rock });
    minTight = Math.min(minTight, rock(...v.eye));
    if (prevT) maxStepLen = Math.max(maxStepLen, Math.hypot(v.eye[0] - prevT[0], v.eye[1] - prevT[1], v.eye[2] - prevT[2]));
    prevT = v.eye;
  }
  over(
    'a smooth dodge when passing close around a rock',
    minTight >= 5.95 && maxStepLen < 2.0,
    `minClearance=${minTight.toFixed(2)}, maxStepLen=${maxStepLen.toFixed(2)}`,
  );
}

// 7. Refocus (optically even through the inverse distance)
{
  const o0 = filmFocus({ from: 15, to: 60, curve: 'linear' }, 0, 10, 40, 40, {});
  const oMid = filmFocus({ from: 15, to: 60, curve: 'linear' }, 5, 10, 40, 40, {});
  const o1 = filmFocus({ from: 15, to: 60, curve: 'linear' }, 10, 10, 40, 40, {});
  const harmonic = 1 / ((1 / 15 + 1 / 60) * 0.5);
  over(
    'the refocus uses the inverse distance (optical course)',
    close(o0, 15) && close(oMid, harmonic, 0.01) && close(o1, 60),
    `15 → ${oMid.toFixed(2)} (harmonic ${harmonic.toFixed(2)}) → 60`,
  );

  const zRack = {
    from: { target: [0, 0, 0], azimuth: 0, height: 0, distance: 50 },
    focusing: { from: 'foreground', to: 'subject', startTime: 0.2, toTime: 0.8 },
    duration: 10,
  };
  const rA = filmShot(zRack, 1, { foreground: 14, subject: { pos: [0, 0, -5], direction: [1, 0, 0] } });
  const rB = filmShot(zRack, 9, { foreground: 14, subject: { pos: [0, 0, -5], direction: [1, 0, 0] } });
  over('refocus from the foreground to a distant subject', close(rA.focusing, 14, 0.1) && rB.focusing > 50, `${rA.focusing.toFixed(1)} → ${rB.focusing.toFixed(1)}`);
}

// 8. Speed of time (slow motion, time-lapse, stopping, integration)
{
  const curveList = [
    { t: 0, speed: 1 },
    { t: 0.25, speed: 0.25 },
    { t: 0.75, speed: 0.25 },
    { t: 1, speed: 1 },
  ];
  const slowed = filmTimeSpeed(curveList, 4, 8);
  const time = filmFilmTime({ duration: 8, speedOfTime: curveList }, 8, 64);
  const stop = filmTimeSpeed(0, 2, 10);
  const gather = filmTimeSpeed(12, 2, 10);
  over(
    'slowing down a strike, time-lapse and stopping time',
    close(slowed, 0.25) && time > 2 && time < 4.5 && stop === 0 && gather === 12,
    `strike=${slowed.toFixed(2)}×, filmTime=${time.toFixed(2)} s of 8 s, stop=${stop}, gather=${gather}`,
  );
}

// 9. Cross-fade, hard cut, white and the calm mode (prefers-reduced-motion)
{
  const fromDolly = {
    from: { target: [0, 0, 0], azimuth: -0.2, height: 0, distance: 40 },
    to: { target: [20, 0, 0], azimuth: 0.2, height: 0.1, distance: 70 },
    duration: 10,
    transition: { type: 'cut' },
    shakiness: { power: 0.5, frequencyHz: 12 },
  };
  const n0 = filmShot(fromDolly, 0, { reducedMotion: false });
  const nM = filmShot(fromDolly, 5, { reducedMotion: false });
  const k0 = filmShot(fromDolly, 0.5, { reducedMotion: true });
  const k1 = filmShot(fromDolly, 3.0, { reducedMotion: true });
  const kM = filmShot(fromDolly, 5.0, { reducedMotion: true });
  const k2 = filmShot(fromDolly, 7.0, { reducedMotion: true });
  const k3 = filmShot(fromDolly, 9.0, { reducedMotion: true });
  over('a hard cut without reduced motion keeps crossfade=1', n0.crossfade === 1 && nM.crossfade === 1 && n0.cut === 'cut');
  over(
    'the calm mode changes a move into two static pictures and a cross-fade',
    k0.calmPhase === 'from' &&
      k1.calmPhase === 'from' &&
      k2.calmPhase === 'to' &&
      k3.calmPhase === 'to' &&
      close(k0.eye[0], k1.eye[0], 1e-4) &&
      close(k2.eye[0], k3.eye[0], 1e-4) &&
      kM.crossfade < 0.01 &&
      k1.shakiness === 0 &&
      k1.cut === 'crossfade',
    `cross-fade in the middle=${kM.crossfade.toFixed(3)}, shake=${k1.shakiness}`,
  );
}

// 10. All 38 shots from docs/film/shots.json against the REAL reef (data/distance-grid.bin)
{
  const shots = script.shots.map(filmFromScript);
  let outside = 0,
    modified = [],
    smallest = Infinity,
    allOk = true;
  for (const z of shots) {
    let touchedAt = false;
    for (let i = 0; i <= 20; i++) {
      const v = filmShot(z, (i / 20) * z.duration, { aspect: 16 / 9, clearance: gridClearance });
      if (v.outOfWater) {
        if (i === 0) outside++;
        continue;
      }
      if (!v.eye.every(isFinite) || !v.direction.every(isFinite) || !close(Math.hypot(...v.direction), 1, 1e-3)) allOk = false;
      if (!(v.focusing >= FILM_CONST.near && v.focusing <= FILM_CONST.far)) allOk = false;
      if (!(v.crossfade >= 0 && v.crossfade <= 1)) allOk = false;
      if (v.cameraClearance < smallest) smallest = v.cameraClearance;
      const rawPose = i === 0 ? z.from : i === 20 ? z.to : null;
      if (rawPose && gridClearance(...filmEye(rawPose)) < FILM_CONST.minClearance) touchedAt = true;
    }
    if (touchedAt) modified.push(z.number);
  }
  const z9 = filmShot(shots[8], shots[8].duration, { aspect: 16 / 9 });
  const z16 = filmShot(shots[15], shots[15].duration, { aspect: 16 / 9 });
  const z26 = filmShot(shots[25], shots[25].duration * 0.4, { aspect: 16 / 9 });
  const z36 = filmShot(shots[35], shots[35].duration, { aspect: 16 / 9 });
  over(
    'all 38 shots from shots.json run over the real reef',
    allOk && outside === 2 && smallest >= FILM_CONST.minClearance - 0.05 && z9.distance > 280 && z16.distance < 17 && z26.speedOfTime < 0.3 && z36.cut === 'white' && z36.crossfade < 0.01,
    `above the surface=${outside}, minClearance=${smallest.toFixed(2)}, adjusted against the rock: [${modified.join(', ')}], z9.d=${z9.distance.toFixed(1)}, z16.d=${z16.distance.toFixed(1)}`,
  );

  // Preparing before a cut
  const causesSoon = filmPrewarm(shots, 30, 2);
  const causesNow = filmPrewarm(shots, 39, 2);
  over(
    'filmPrewarm reports the next shot ahead of time',
    causesSoon === null && causesNow !== null && causesNow.index === 3 && !causesNow.outOfWater,
    causesNow ? `target=${causesNow.index + 1}, left=${causesNow.remaining.toFixed(1)} s` : 'null',
  );
}

// 11. Output matches the preallocated object (the path without allocation) + texts cs/en
{
  const z = filmFromScript(script.shots[22]);
  const a = filmShot(z, 6, { aspect: 16 / 9 });
  const buf = filmNewOutput();
  const b = filmShot(z, 6, { aspect: 16 / 9 }, buf);
  const matching =
    b === buf &&
    a.eye.every((x, i) => x === b.eye[i]) &&
    a.direction.every((x, i) => x === b.direction[i]) &&
    a.focusing === b.focusing &&
    a.crossfade === b.crossfade;
  over('the preallocated output gives an identical result', matching);
  over('bilingual labels FILMCAM_TEXTS (cs/en)', Boolean(FILMCAM_TEXTS.cs.sizesOf.wide && FILMCAM_TEXTS.en.sizesOf.wide));
}

process.exit(errorCount ? 1 : 0);
