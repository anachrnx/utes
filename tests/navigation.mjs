// The camera controls are the same everywhere: turning follows the finger equally fast from every distance and with inertia like moving up and down,
// one drag goes through the surface without a stop and zooming waits for nothing. node tests/navigation.mjs
// The whole reef runs in Node without drawing, touches and the wheel go through the real event listeners and time goes by frames, so the numbers come out the same every time.
// tests/free-camera.mjs and tests/camera-angles.mjs check in a browser that the camera does not get ahead of the drawn picture and that there is something to see.
// LIVE_REEF_HTML=<older utes-web.html> runs the same on another build.
import { launchBeside } from './live-reef.mjs';
const HELPERS = `
  CLOCK.turnedOn = true;
  const V = [],
    over = (kind, ok, what = '') => V.push([kind, !!ok, what]),
    frames = (n = 1, every) => {
      for (let i = 0; i < n; i++) {
        CLOCK.step(1000 / 60);
        step(1 / 60);
        every && every(i);
      }
    },
    // where the camera really looks from, from the resulting view matrix
    angle = () => {
      const m = IVP,
        point = (z) => [8, 10].map((i) => (m[i] * z + m[i + 4]) / (m[11] * z + m[15])),
        a = point(-1),
        b = point(0.9);
      return (Math.atan2(a[0] - b[0], a[1] - b[1]) * 180) / Math.PI;
    },
    farWall = () => FREE_DIST || 79,
    height = () => EYE[1],
    finger = (type, x, y, id = 1) => SEND('pointer' + type, { clientX: x, clientY: y, pointerId: id, isPrimary: id == 1 }),
    // a drag through the middle of the display; hold = how many frames the finger stands still at the end (longer than 70 ms = without inertia)
    dragging = (dx, dy, { n = 20, grip = 0, settle = 0, every } = {}) => {
      const x = PL.w / 2 - dx / 2,
        y = PL.h / 2 - dy / 2;
      finger('down', x, y);
      frames(1, every);
      for (let i = 1; i <= n; i++) {
        finger('move', x + (dx * i) / n, y + (dy * i) / n);
        frames(1, every);
      }
      frames(grip, every);
      finger('up', x + dx, y + dy);
      frames(settle, every);
    },
    // closing or spreading two fingers in the middle of the display, distances in points
    press = (from, until, { n = 12, settle = 0, every } = {}) => {
      const x = PL.w / 2,
        y = PL.h / 2;
      finger('down', x, y - from / 2, 1);
      finger('down', x, y + from / 2, 2);
      frames(1, every);
      for (let i = 1; i <= n; i++) {
        const r = from + ((until - from) * i) / n;
        finger('move', x, y - r / 2, 1);
        finger('move', x, y + r / 2, 2);
        frames(1, every);
      }
      finger('up', x, y - until / 2, 1);
      finger('up', x, y + until / 2, 2);
      frames(settle, every);
    },
    // the speed of turning in degrees per width of the display and how evenly the camera follows the finger
    turnBy = (direction) => {
      const U = [];
      dragging(direction * PL.w * 0.4, 0, { n: 40, grip: 40, every: () => U.push(angle()) });
      // for the first few points it is not known where the drag is heading; only its even part counts
      const buildSteps = U.slice(21, 41).map((u, i) => (u - U[20 + i]) * -direction),
        speed = buildSteps.reduce((a, b) => a + b) / (0.01 * 20),
        waiting = Math.min(...buildSteps) / (Math.max(...buildSteps) || 1);
      const end = angle();
      frames(60);
      return { speed, waiting, afterRelease: Math.abs(angle() - end), end };
    },
    closeUp = () => press(110, 330, { settle: 60 }),
    wide = () => { for (let i = 0; i < 2; i++) press(PL.h * 0.8, 60, { settle: 60 }); };
  frames(30);
`;
const scene = (window, kind, code, address = '') =>
  launchBeside('state=0&days=60&without=fish0' + address, `{${HELPERS}${code}\n;window.OUT_DIR=V}`, {
    controls: window,
  }).then((v) => v.map(([a, ...z]) => [`${window.join('×')}, ${kind}: ${a}`, ...z]));
const DUO = [382, 580],
  UNFOLDED = [951, 537],
  tests = [];
for (const window of [DUO, UNFOLDED]) {
  tests.push(
    scene(
      window,
      'turning',
      `
      const M = [];
      const measure = (where) => {
        const d0 = farWall(), y0 = height();
        for (const s of [1, -1]) {
          const o = turnBy(s);
          M.push([where, o]);
          over(where + ' moves ' + (s > 0 ? 'right' : 'left') + ' even and after lifting it stays', o.waiting > 0.75 && o.afterRelease < 0.2,
            'slowest frame ' + (o.waiting * 100).toFixed(0) + ' % of the fastest, after lifting it travels ' + o.afterRelease.toFixed(1) + '°');
        }
        over(where + ' turning changes neither the distance nor the height', Math.abs(farWall() - d0) < 1 && Math.abs(height() - y0) < 1, d0.toFixed(0) + ' → ' + farWall().toFixed(0) + ' cm');
      };
      measure('right after loading');
      press(150, 200, { settle: 60 }); measure('z 50 cm');
      wide(); measure('whole reef');
      const r = M.map(([, o]) => o.speed);
      over('the speed is the same from all distances', Math.max(...r) / Math.min(...r) < 1.05 && Math.min(...r) > 90, M.map(([k, o]) => k + ' ' + o.speed.toFixed(0)).join(', ') + ' °/width');
    `,
    ),
    scene(
      window,
      'above the surface',
      `
      for (const [where, prepareFish] of [['default distance', () => {}], ['whole reef', wide], ['close up', closeUp]]) {
        prepareFish();
        const y0 = height(), Y = [];
        dragging(0, PL.h * 0.95, { n: 50, grip: 30, every: () => Y.push(height()) });
        // from close up the way to the surface is long for one drag, there it is enough that it does not stop anywhere
        for (let i = 0; i < 12 && height() < 80; i++) dragging(0, PL.h * 0.8, { n: 30, grip: 10 });
        const dolly = Y.slice(8, 50), end = dolly.findIndex((y) => y > 80), K = end < 0 ? dolly : dolly.slice(0, end),
          smallest = Math.min(...K.slice(1).map((y, i) => y - K[i]));
        over(where + ', the drag does not stop on the way up', smallest > 0.1, y0.toFixed(0) + ' → ' + Y.at(-1).toFixed(0) + ' cm, smallest step ' + smallest.toFixed(2) + ' cm');
        if (where != 'close up') over(where + ', one drag is enough', Y.at(-1) > 78, Y.at(-1).toFixed(0) + ' cm, surface 74');
        over(where + ', the camera gets above the surface', height() > 78, height().toFixed(0) + ' cm');
        for (let i = 0; i < 3; i++) dragging(0, -PL.h * 0.8, { grip: 10 });
        over(where + ', and back below it again', height() < 70, height().toFixed(0) + ' cm');
      }
    `,
      '&at=0,30',
    ),
  );
}
tests.push(
  scene(
    DUO,
    'wheel and flick',
    `
    const Y = [];
    frames(90, () => { SEND('wheel', { deltaY: -40, clientX: 200, clientY: 300 }); Y.push(height()); });
    frames(60);
    // at the start the pictures for setting off are still being prepared, it is measured from 25 cm up: the edge of the original camera is at 41 cm, the surface at 74
    const K = Y.filter((y) => y > 25 && y < 80), best = Math.min(...K.slice(1).map((y, i) => y - K[i]));
    over('one uninterrupted wheel movement goes above the surface without a stop', height() > 78 && best > 0.1, height().toFixed(0) + ' cm, smallest step ' + best.toFixed(2));
    for (let i = 0; i < 3; i++) dragging(0, -PL.h * 0.5, { grip: 10 });
    const u0 = angle();
    frames(30, () => SEND('wheel', { deltaX: 4, clientX: 200, clientY: 300 }));
    frames(60);
    over('two fingers sideways on the touchpad turn like a drag', Math.abs((angle() - u0) / (120 / PL.w) - 103) < 6, ((angle() - u0) / (120 / PL.w)).toFixed(0) + ' °/width');
  `,
  ),
  scene(
    DUO,
    'flick to the surface',
    `
    dragging(0, PL.h * 0.45, { n: 9, settle: 180 });
    over('inertia goes through the surface and over the limit of the original camera', height() > 60, height().toFixed(0) + ' cm');
  `,
  ),
  scene(
    DUO,
    'easeOutTail',
    `
    // an equally long and fast flick sideways and down has to travel the same piece of the display
    const y0 = height(), n = 10, px = 60;
    dragging(0, -px, { n, settle: 200 });
    const downward = (y0 - height()) / (2 * TGY * 74) * PL.h;
    const u0 = angle();
    dragging(-px, 0, { n, settle: 200 });
    const sideways = ((angle() - u0) / 103.13) * PL.w;
    over('after a flick turning travels as far as moving', sideways > px * 1.2 && Math.abs(sideways / downward - 1) < 0.25, 'to the sides ' + sideways.toFixed(0) + ' points, down ' + downward.toFixed(0) + ', finger ' + px);
  `,
  ),
  ...[DUO, UNFOLDED].map((window) =>
    scene(
      window,
      'zooming in',
      `
      const easeOutTail = (target, outward) => { let n = 0; while (n < 900 && (outward ? farWall() < target : farWall() > target)) { frames(1); n++; } return n; };
      const max = Math.max(79, Math.round(116 / TGY));
      let D = [];
      press(PL.h * 0.7, PL.h * 0.7 / 4, { every: () => D.push(farWall()) });
      const outward = easeOutTail(max * 0.95, true);
      over('zooming out to the whole reef arrives within a quarter of a second after lifting', outward <= 15, outward + ' frames');
      frames(60);
      press(120, 360);
      const inward = easeOutTail(max / 4.5, false);
      over('one spread of the fingers is enough to get from the whole reef to a piece of it', inward <= 15, inward + ' frames, ' + farWall().toFixed(0) + ' cm');
      frames(60);
      press(110, 330, { settle: 60 });
      press(PL.h * 0.9, 50);
      press(PL.h * 0.9, 50);
      const back = easeOutTail(max * 0.95, true);
      over('from a detail back to the whole reef', back <= 15, back + ' frames');
    `,
    ),
  ),
  scene(
    DUO,
    'change of light',
    `
    // night comes slowly: the new light cross-fades for nine seconds and the camera must not wait for it
    press(200, 205, { settle: 60 });
    submitDraw(Ld, 9);
    frames(40);
    press(PL.h * 0.7, PL.h * 0.7 / 4);
    let n = 0;
    while (n < 900 && farWall() < 225) { frames(1); n++; }
    over('zooming out in the middle of a cross-fade of light does not wait', n <= 15, n + ' frames');
  `,
  ),
  scene(
    DUO,
    'one finger stayed on the glass',
    `
    press(200, 260, { settle: 60 });
    const x = PL.w / 2, y = PL.h / 2, u0 = angle(), y0 = height();
    finger('down', x - 60, y, 1); finger('down', x + 60, y, 2); frames(1);
    for (let i = 1; i <= 10; i++) { finger('move', x - 60 - i * 4, y, 1); finger('move', x + 60 + i * 4, y, 2); frames(1); }
    finger('up', x + 100, y, 2);
    for (let i = 1; i <= 5; i++) { finger('move', x - 100 - i * 2, y, 1); frames(1); }
    finger('up', x - 110, y, 1);
    frames(60);
    over('the end of zooming in does not jerk the reef', Math.abs(angle() - u0) < 0.3, 'turn by ' + (angle() - u0).toFixed(1) + '°');
  `,
  ),
  scene(
    DUO,
    'a fish in front of the camera',
    `
    press(200, 205, { settle: 90 });
    const d0 = farWall(), U = [], F = FISH.find((f) => !f.outside);
    const grip = () => { F.p = [EYE[0], EYE[1], EYE[2] - 1]; };
    grip();
    const x0 = PL.w * 0.7;
    finger('down', x0, 300);
    for (let i = 1; i <= 30; i++) { grip(); finger('move', x0 - i * 4, 300); frames(1); U.push(angle()); }
    frames(6); finger('up', x0 - 120, 300);
    const K = U.slice(12).map((u, i) => u - U[11 + i]);
    over('turning does not get stuck on it', Math.min(...K) > 0.75 * Math.max(...K), 'step ' + Math.min(...K).toFixed(2) + ' to ' + Math.max(...K).toFixed(2) + '°');
    F.p = [0, -300, 0]; F.outside = 1;
    frames(150);
    over('and the distance stays as the player set it', Math.abs(farWall() - d0) < 1, d0.toFixed(1) + ' → ' + farWall().toFixed(1) + ' cm');
  `,
  ),
);
let errorCount = 0;
for (const t of tests)
  for (const [kind, ok, what] of await t) {
    console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
    if (!ok) errorCount++;
  }
process.exit(errorCount ? 1 : 0);
