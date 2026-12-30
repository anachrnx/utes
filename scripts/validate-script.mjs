// Checks the film scripts during the build: an error in a script stops the build, not the film while it plays.
const SPECIES_LIST = new Set([
  'yellowTang',
  'blueTang',
  'clownfish',
  'butterflyfish',
  'coralButterfly',
  'powderTang',
  'parrotfish',
  'cleaner',
  'chromis',
  'anthias',
  'anthiasM',
  'anthiasHero',
  'flashlight',
  'grouper',
  'lionfish',
  'jack',
  'moray',
  'manta',
  'turtle',
]);
const PREDATORS = new Set(['grouper', 'lionfish', 'jack', 'moray']);
const SCHOOL_SPECIES = new Set(['chromis', 'anthias', 'flashlight']);
const GUESTS = new Set(['manta', 'turtle']);
const WEATHERS = new Set(['clearSky', 'clouds', 'thunderstorm', 'real']);
const MOONS = new Set(['fullMoon', 'new', 'real']);
const SIDES = new Set(['left', 'right', 'top', 'below', 'behind']);
const EASING = new Set(['smooth', 'linear', 'easeInHead', 'easeOutTail']);
const SIZES = new Set(['wide', 'mediumWide', 'detail', 'following']);
const TRANSITIONS = new Set(['cut', 'crossfade', 'black', 'white']);
const ACTION_TYPES = new Set([
  'school',
  'lead',
  'hunt',
  'cleaning',
  'host',
  'scatter',
  'shelter',
  'cloud',
  'position',
  'grazing_event',
  'hideIn',
]);
const WAIT_TYPES = new Set(['in_shot', 'hunt_strike', 'hunt_done', 'host_in_shot', 'cleaning', 'close']);
const MUSIC_NAMES = new Set([
  'silence',
  'calm',
  'morning',
  'day',
  'playful',
  'waltz',
  'awe',
  'dusk',
  'tension',
  'tension_pulse',
  'tension_ostinato',
  'peak',
  'night',
  'hero',
  'dawn',
  'return',
]);

const number = (x) => typeof x == 'number' && Number.isFinite(x);
const isPoint3 = (p) => Array.isArray(p) && p.length == 3 && p.every(number);

function error(filePath, message) {
  throw Error(`Error in the script (${filePath}): ${message}`);
}

function withoutForbiddenKeys(x, filePath) {
  if (!x || typeof x != 'object') return;
  if (Array.isArray(x)) {
    x.forEach((v, i) => withoutForbiddenKeys(v, `${filePath}[${i}]`));
    return;
  }
  for (const [k, v] of Object.entries(x)) {
    if (k == 'place') error(filePath, 'the key "place" is reserved for the personal location (use "point" or "position")');
    withoutForbiddenKeys(v, `${filePath}.${k}`);
  }
}

function overText(t, filePath, nonEmpty = false) {
  if (typeof t == 'string') {
    if (nonEmpty && !t.trim()) error(filePath, 'the text must not be empty');
    return;
  }
  if (!t || typeof t != 'object' || Array.isArray(t)) error(filePath, 'expected a text or an object { cs, en }');
  if (typeof t.cs != 'string') error(`${filePath}.cs`, 'missing Czech text');
  if (nonEmpty && !t.cs.trim()) error(`${filePath}.cs`, 'the Czech text must not be empty');
  if (t.en !== undefined && typeof t.en != 'string') error(`${filePath}.en`, 'the English text must be a string');
}

function checkLight(o, filePath, mandatory) {
  if (o.period !== undefined) {
    if (o.period != 'real' && (!number(o.period) || o.period < 0 || o.period >= 24))
      error(`${filePath}.period`, 'must be a number 0..24 or "real"');
  } else if (mandatory) {
    error(`${filePath}.period`, 'missing time of day');
  }
  if (o.weather !== undefined) {
    if (typeof o.weather == 'string') {
      if (!WEATHERS.has(o.weather)) error(`${filePath}.weather`, `unknown weather "${o.weather}"`);
    } else if (o.weather && typeof o.weather == 'object' && !Array.isArray(o.weather)) {
      const { clouds, rain, wind } = o.weather;
      if (!number(clouds) || clouds < 0 || clouds > 1) error(`${filePath}.weather.clouds`, 'must be 0..1');
      if (!number(rain) || rain < 0) error(`${filePath}.weather.rain`, 'must be >= 0');
      if (!number(wind) || wind < 0) error(`${filePath}.weather.wind`, 'must be >= 0');
    } else {
      error(`${filePath}.weather`, 'invalid weather format');
    }
  } else if (mandatory) {
    error(`${filePath}.weather`, 'missing weather');
  }
  if (o.moon !== undefined) {
    if (!MOONS.has(o.moon)) error(`${filePath}.moon`, `unknown moon "${o.moon}"`);
  } else if (mandatory) {
    error(`${filePath}.moon`, 'missing moon phase');
  }
  if (o.position !== undefined && !(Array.isArray(o.position) && o.position.length == 2 && o.position.every(number) && Math.abs(o.position[0]) <= 66))
    error(`${filePath}.position`, 'must be [latitude up to 66°, longitude]');
  if (o.nightBrightness !== undefined && (!number(o.nightBrightness) || o.nightBrightness < 0.5 || o.nightBrightness > 2.5))
    error(`${filePath}.nightBrightness`, 'must be a number 0.5..2.5');
  if (o.transition !== undefined && (!number(o.transition) || o.transition < 0 || o.transition > 30))
    error(`${filePath}.transition`, 'must be a number 0..30');
}

// The pose "game" = the view in which the player left the reef. Allowed only in a scene that plays on the player's reef (yourReef).
let onYourReef = false;
function checkPose(p, filePath) {
  if (p === 'game') {
    if (!onYourReef) error(filePath, 'the pose "game" belongs only to a scene with yourReef');
    return;
  }
  if (!p || typeof p != 'object' || Array.isArray(p)) error(filePath, 'the camera pose must be an object');
  if (!isPoint3(p.target)) error(`${filePath}.target`, 'must be three numbers [x, y, z]');
  if (!number(p.azimuth)) error(`${filePath}.azimuth`, 'must be a finite number');
  if (!number(p.height)) error(`${filePath}.height`, 'must be a finite number');
  if (!number(p.distance) || p.distance <= 0 || p.distance > 1200)
    error(`${filePath}.distance`, 'must be a number > 0 and <= 1200');
}

function checkCamera(k, filePath) {
  if (!k || typeof k != 'object' || Array.isArray(k)) error(filePath, 'the camera must be an object');
  if (k.aboveSurface) {
    if (k.from !== null && k.from !== undefined) checkPose(k.from, `${filePath}.from`);
    if (k.to !== null && k.to !== undefined) checkPose(k.to, `${filePath}.to`);
  } else {
    checkPose(k.from, `${filePath}.from`);
    checkPose(k.to, `${filePath}.to`);
  }
  if (k.easing !== undefined && !EASING.has(k.easing)) error(`${filePath}.easing`, `unknown easing "${k.easing}"`);
  if (k.size !== undefined && !SIZES.has(k.size))
    error(`${filePath}.size`, `unknown shot size "${k.size}"`);
  if (k.transition !== undefined) {
    // either a name, or { type, in, out } with the length of the ease-in and ease-out in seconds
    const p = k.transition && typeof k.transition == 'object' ? k.transition : { type: k.transition };
    if (!TRANSITIONS.has(p.type)) error(`${filePath}.transition`, `unknown transition "${p.type}"`);
    for (const q of ['input', 'output'])
      if (p[q] !== undefined && (!number(p[q]) || p[q] < 0 || p[q] > 5))
        error(`${filePath}.transition.${q}`, 'must be a number 0..5');
  }
  if (k.subject !== undefined && (typeof k.subject != 'string' || !k.subject.trim()))
    error(`${filePath}.subject`, 'the subject must be a non-empty string');
  if (k.focusOn !== undefined && typeof k.focusOn != 'string' && !isPoint3(k.focusOn))
    error(`${filePath}.focusOn`, 'must be the name of a role or three numbers [x, y, z]');
  if (k.time !== undefined && (!number(k.time) || k.time <= 0 || k.time > 4))
    error(`${filePath}.time`, 'the time scale must be > 0 and <= 4');
  if (k.shakiness !== undefined && (!number(k.shakiness) || k.shakiness < 0 || k.shakiness > 1))
    error(`${filePath}.shakiness`, 'the shake must be 0..1');
}

function checkAction(a, filePath, duration, heroRoles) {
  if (!a || typeof a != 'object' || Array.isArray(a)) error(filePath, 'the action must be an object');
  if (!number(a.v) || a.v < 0 || a.v > duration) error(`${filePath}.v`, `the time of the action must be 0..${duration}`);
  if (!ACTION_TYPES.has(a.type)) error(`${filePath}.type`, `unknown action type "${a.type}"`);
  if (a.direction !== undefined && !isPoint3(a.direction)) error(`${filePath}.direction`, 'the direction must be [x, y, z]');
  if (a.type == 'hunt') {
    if (!PREDATORS.has(a.predator)) error(`${filePath}.predator`, `unknown predator "${a.predator}"`);
    if (typeof a.success != 'boolean') error(`${filePath}.success`, 'the result of a hunt (success) must be true/false');
    if (a.prey !== undefined && (typeof a.prey != 'string' || !a.prey.trim()))
      error(`${filePath}.prey`, 'the prey must be a non-empty string');
    if (a.success && a.prey && heroRoles.has(a.prey))
      error(`${filePath}.prey`, `the hero "${a.prey}" must not be meant to be eaten in a script`);
    if (a.escapes !== undefined && (typeof a.escapes != 'string' || !a.escapes.trim()))
      error(`${filePath}.escapes`, 'escapes must be a non-empty string');
    if (a.point !== undefined && !isPoint3(a.point)) error(`${filePath}.point`, 'the hunt point must be [x, y, z]');
  } else if (a.type == 'host') {
    if (!GUESTS.has(a.who)) error(`${filePath}.who`, `unknown guest "${a.who}"`);
    if (a.track !== undefined) {
      if (!Array.isArray(a.track) || a.track.length < 4 || !a.track.every(isPoint3))
        error(`${filePath}.track`, 'the path of a guest must be an array of at least 4 points [x, y, z]');
    }
    if (a.period !== undefined && (!number(a.period) || a.period <= 0 || a.period > 120))
      error(`${filePath}.period`, 'the duration of the swim-through must be > 0 and <= 120');
  } else if (a.type == 'lead' || a.type == 'shelter' || a.type == 'position') {
    if (typeof a.role != 'string' || !a.role.trim()) error(`${filePath}.role`, 'missing role');
    const c = a.target ?? a.point;
    if (!isPoint3(c)) error(`${filePath}.target`, 'missing valid target [x, y, z]');
    if (a.smoothly !== undefined && typeof a.smoothly != 'boolean') error(`${filePath}.smoothly`, 'must be true or false');
    if (a.speed !== undefined && (!number(a.speed) || a.speed <= 0 || a.speed > 40))
      error(`${filePath}.speed`, 'the speed must be > 0 and <= 40');
    if (a.shakiness !== undefined && (!number(a.shakiness) || a.shakiness < 0 || a.shakiness > 1))
      error(`${filePath}.shakiness`, 'the shake must be 0..1');
  } else if (a.type == 'hideIn') {
    if (a.role != 'moray') error(`${filePath}.role`, 'only a moray can crawl into a hole');
  } else if (a.type == 'grazing_event') {
    if (typeof a.role != 'string' || !a.role.trim()) error(`${filePath}.role`, 'missing role');
    if (!Array.isArray(a.body) || !a.body.length || !a.body.every(isPoint3))
      error(`${filePath}.body`, 'grazing needs at least one point [x, y, z]');
  } else if (a.type == 'school') {
    if (!SCHOOL_SPECIES.has(a.species)) error(`${filePath}.species`, `unknown school "${a.species}"`);
    if (a.target !== undefined && !isPoint3(a.target)) error(`${filePath}.target`, 'the target of a school must be [x, y, z]');
    if (a.spread !== undefined && (!number(a.spread) || a.spread <= 0 || a.spread > 3))
      error(`${filePath}.spread`, 'the spread must be > 0 and <= 3');
  } else if (a.type == 'scatter') {
    if (!SCHOOL_SPECIES.has(a.species)) error(`${filePath}.species`, `unknown school "${a.species}"`);
    if (!isPoint3(a.from)) error(`${filePath}.from`, 'the fright point must be [x, y, z]');
  } else if (a.type == 'cleaning') {
    if (a.client !== undefined && (typeof a.client != 'string' || !a.client.trim()))
      error(`${filePath}.client`, 'the client must be a non-empty string');
    if (a.period !== undefined && (!number(a.period) || a.period <= 0 || a.period > 60))
      error(`${filePath}.period`, 'the duration of cleaning must be > 0 and <= 60');
    if (a.where !== undefined && !['dance', 'side', 'mouth'].includes(a.where))
      error(`${filePath}.where`, `unknown cleaning place "${a.where}"`);
    if (a.yaw !== undefined && !number(a.yaw)) error(`${filePath}.yaw`, 'must be a number in radians');
  }
}

function checkCast(list, filePath, heroRoles) {
  if (!Array.isArray(list)) error(filePath, 'the cast must be an array');
  const role = new Set();
  list.forEach((o, i) => {
    const c = `${filePath}[${i}]`;
    if (!o || typeof o != 'object' || Array.isArray(o)) error(c, 'a cast entry must be an object');
    if (typeof o.role != 'string' || !o.role.trim()) error(`${c}.role`, 'missing role name');
    if (role.has(o.role)) error(`${c}.role`, `duplicate role "${o.role}"`);
    role.add(o.role);
    if (!SPECIES_LIST.has(o.species)) error(`${c}.species`, `unknown species "${o.species}"`);
    if (o.hero) heroRoles.add(o.role);
    if (o.size !== undefined && (!number(o.size) || o.size < 0.3 || o.size > 2))
      error(`${c}.size`, 'the size must be 0.3..2');
    if (o.direction !== undefined && !isPoint3(o.direction)) error(`${c}.direction`, 'the direction must be [x, y, z]');
    if (o.outsideShot !== undefined && !SIDES.has(o.outsideShot))
      error(`${c}.outsideShot`, `unknown side off screen "${o.outsideShot}"`);
    if (o.point !== undefined && !isPoint3(o.point)) error(`${c}.point`, 'the point must be [x, y, z]');
    if (o.hole !== undefined && (!Number.isInteger(o.hole) || o.hole < 0 || o.hole > 4))
      error(`${c}.hole`, 'the hole number must be an integer 0..4');
  });
}

function checkShot(z, filePath, shotId, heroRoles, isBackup = false) {
  if (!z || typeof z != 'object' || Array.isArray(z)) error(filePath, 'the shot must be an object');
  if (!isBackup) {
    if (typeof z.id != 'string' || !z.id.trim()) error(`${filePath}.id`, 'missing shot id');
    if (shotId.has(z.id)) error(`${filePath}.id`, `duplicate shot id "${z.id}"`);
    shotId.add(z.id);
  }
  if (z.free !== undefined && typeof z.free != 'boolean') error(`${filePath}.free`, 'must be true or false');
  if (!number(z.seconds) || z.seconds <= 0 || z.seconds > 120)
    error(`${filePath}.seconds`, 'the length of a shot must be > 0 and <= 120 s');
  if (z.light !== undefined) checkLight(z.light, `${filePath}.light`, false);
  checkCamera(z.camera, `${filePath}.camera`);
  if (z.cast !== undefined) checkCast(z.cast, `${filePath}.cast`, heroRoles);
  if (z.action !== undefined) {
    if (!Array.isArray(z.action)) error(`${filePath}.action`, 'the actions must be an array');
    z.action.forEach((a, i) => checkAction(a, `${filePath}.action[${i}]`, z.seconds, heroRoles));
  }
  if (z.subtitle !== undefined) overText(z.subtitle, `${filePath}.subtitle`, false);
  if (z.subtitleNoReef !== undefined) overText(z.subtitleNoReef, `${filePath}.subtitleNoReef`, false);
  if (z.filmTitle !== undefined && typeof z.filmTitle != 'boolean') error(`${filePath}.filmTitle`, 'must be true or false');
  for (const q of ['subtitleFrom', 'subtitleTo'])
    if (z[q] !== undefined && (!number(z[q]) || z[q] < 0 || z[q] > z.seconds)) error(`${filePath}.${q}`, `must be a number 0..${z.seconds}`);
  if (z.music !== undefined && !MUSIC_NAMES.has(z.music)) error(`${filePath}.music`, `unknown musical mood "${z.music}"`);
  if (z.wait !== undefined) {
    if (isBackup) error(`${filePath}.wait`, 'a fallback shot must not have its own waiting');
    const q = z.wait;
    if (!q || typeof q != 'object' || Array.isArray(q)) error(`${filePath}.wait`, 'the waiting must be an object');
    if (!WAIT_TYPES.has(q.what)) error(`${filePath}.wait.what`, `unknown waiting condition "${q.what}"`);
    if (!number(q.limit) || q.limit <= 0 || q.limit > z.seconds)
      error(`${filePath}.wait.limit`, `the waiting limit must be > 0 and <= ${z.seconds}`);
    if ((q.what == 'in_shot' || q.what == 'host_in_shot' || q.what == 'close') && (typeof q.role != 'string' || !q.role.trim()))
      error(`${filePath}.wait.role`, 'this waiting needs a role');
    if (q.what == 'close') {
      if (!isPoint3(q.point)) error(`${filePath}.wait.point`, 'missing target point [x, y, z]');
      if (!number(q.distance) || q.distance <= 0) error(`${filePath}.wait.distance`, 'the distance must be > 0');
    }
    if (!q.backup) error(`${filePath}.wait.backup`, 'the waiting must have a fallback shot');
    checkShot(q.backup, `${filePath}.wait.backup`, shotId, heroRoles, true);
  }
}

export function checkScript(script, filePath = 'script') {
  if (!script || typeof script != 'object' || Array.isArray(script)) error(filePath, 'the script must be an object');
  withoutForbiddenKeys(script, filePath);
  if (typeof script.id != 'string' || !script.id.trim()) error(`${filePath}.id`, 'missing script id');
  overText(script.title, `${filePath}.title`, true);
  if (script.age !== undefined && (!number(script.age) || script.age < 0 || script.age > 800))
    error(`${filePath}.age`, 'the age of the reef must be 0..800');
  if (script.hero !== undefined) {
    const h = script.hero;
    if (!h || typeof h != 'object' || Array.isArray(h)) error(`${filePath}.hero`, 'the hero must be an object');
    if (!SPECIES_LIST.has(h.species)) error(`${filePath}.hero.species`, `unknown species of the hero "${h.species}"`);
    if (h.size !== undefined && (!number(h.size) || h.size < 0.3 || h.size > 1.5))
      error(`${filePath}.hero.size`, 'the size of the hero must be 0.3..1.5');
  }
  if (!Array.isArray(script.scenes) || !script.scenes.length)
    error(`${filePath}.scenes`, 'the script must have at least one scene');
  const sceneId = new Set(),
    shotId = new Set();
  script.scenes.forEach((s, i) => {
    const cs = `${filePath}.scenes[${i}]`;
    if (!s || typeof s != 'object' || Array.isArray(s)) error(cs, 'the scene must be an object');
    if (typeof s.id != 'string' || !s.id.trim()) error(`${cs}.id`, 'missing scene id');
    if (sceneId.has(s.id)) error(`${cs}.id`, `duplicate scene id "${s.id}"`);
    sceneId.add(s.id);
    overText(s.title, `${cs}.title`, true);
    checkLight(s, cs, true);
    if (s.yourReef !== undefined && (s.yourReef !== true || i != script.scenes.length - 1))
      error(`${cs}.yourReef`, 'only the last scene may take place on the player\'s reef');
    onYourReef = !!s.yourReef;
    const heroRoles = new Set(['hero']);
    if (s.cast !== undefined) checkCast(s.cast, `${cs}.cast`, heroRoles);
    if (!Array.isArray(s.shots) || !s.shots.length)
      error(`${cs}.shots`, 'the scene must have at least one shot');
    s.shots.forEach((z, j) => {
      checkShot(z, `${cs}.shots[${j}]`, shotId, heroRoles);
      if (z.camera.continues === undefined) return;
      const front = j && s.shots[j - 1].camera;
      if (z.camera.continues !== true || !front || !front.to || !z.camera.from || JSON.stringify(front.to) != JSON.stringify(z.camera.from))
        error(`${cs}.shots[${j}].camera.continues`, 'the move must start exactly where the previous shot of the scene ended');
    });
  });
  return true;
}

export function checkScripts(file) {
  if (!file || typeof file != 'object' || !Array.isArray(file.scripts) || !file.scripts.length)
    error('scripts', 'the field scripts is missing or empty');
  const id = new Set();
  file.scripts.forEach((s, i) => {
    checkScript(s, `scripts[${i}]`);
    if (id.has(s.id)) error(`scripts[${i}].id`, `duplicate script id "${s.id}"`);
    id.add(s.id);
  });
  return true;
}
