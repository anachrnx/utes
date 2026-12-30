// ---------- shader translator: GLSL ES 3.00 -> WGSL. The shaders of the reef stay in one place and run on both WebGL2 and WebGPU.
// It knows the part of the language the reef uses; on anything else it ends with an error, never with a silent guess.
const glslToWgsl = (() => {
  const T0 = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool' },
    SK = { vec: 'float', ivec: 'int', uvec: 'uint', bvec: 'bool' };
  const fieldT = (t) => {
    const m = /^(.*)\[(\d+)\]$/.exec(t);
    return m && [m[1], +m[2]];
  };
  const age = (t) => {
    const m = /^([iub]?vec)([234])$/.exec(t);
    return m ? { s: SK[m[1]], n: +m[2] } : T0[t] ? { s: t, n: 1 } : null;
  };
  const mat = (t) => {
    const m = /^mat([234])$/.exec(t);
    return m ? +m[1] : 0;
  };
  const vt = (s, n) => (n == 1 ? s : { float: '', int: 'i', uint: 'u', bool: 'b' }[s] + 'vec' + n);
  const wt = (t) => {
    const p = fieldT(t);
    if (p) return `array<${wt(p[0])},${p[1]}>`;
    if (T0[t]) return T0[t];
    const v = age(t);
    if (v) return `vec${v.n}<${T0[v.s]}>`;
    const m = mat(t);
    if (m) return `mat${m}x${m}<f32>`;
    if (t == 'sampler2D') return 'texture_2d<f32>';
    if (t == 'sampler2DShadow') return 'texture_depth_2d';
    throw Error('unknown type ' + t);
  };
  const isType = (t) => !!(age(t) || mat(t) || t == 'void' || t == 'sampler2D' || t == 'sampler2DShadow');
  const QUALIFIERS = new Set([
    'highp',
    'mediump',
    'lowp',
    'const',
    'in',
    'out',
    'inout',
    'uniform',
    'centroid',
    'flat',
    'smooth',
    'layout',
  ]);

  function prepareFish(s) {
    s = s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*/g, '');
    const def = new Set(),
      st = [],
      o = [];
    for (const r of s.split('\n')) {
      const m = /^\s*#\s*(\w+)\s*(\w+)?/.exec(r);
      if (m) {
        const [, k, a] = m;
        if (k == 'define') {
          if (/^\s*#\s*define\s+\w+\s*$/.test(r)) def.add(a);
          else throw Error('macro with a value: ' + r);
        } else if (k == 'ifdef') st.push(def.has(a));
        else if (k == 'ifndef') st.push(!def.has(a));
        else if (k == 'else') st.push(!st.pop());
        else if (k == 'endif') st.pop();
        else if (k != 'version' && k != 'extension') throw Error('directive ' + k);
        continue;
      }
      if (st.every((x) => x)) o.push(r);
    }
    return o.join('\n');
  }
  function wordsList(s) {
    const R =
        /\s+|((?:\d+\.\d*|\.\d+|\d+(?=[eE]))(?:[eE][-+]?\d+)?[fF]?)|(0[xX][0-9a-fA-F]+[uU]?|\d+[uU]?)|([A-Za-z_]\w*)|(<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*\/%&|^]=|[-+*\/%&|^~!<>=?:;,.(){}\[\]])/y,
      o = [];
    let m;
    while (R.lastIndex < s.length) {
      const p = R.lastIndex;
      m = R.exec(s);
      if (!m) throw Error('mark ' + s.slice(p, p + 20));
      if (m[1]) o.push({ k: 'f', v: m[1] });
      else if (m[2]) o.push({ k: 'i', v: m[2] });
      else if (m[3]) o.push({ k: 'n', v: m[3] });
      else if (m[4]) o.push({ k: 'o', v: m[4] });
    }
    o.push({ k: 'k', v: '<end>' });
    return o;
  }

  // ---- parsing to a tree
  const PRECEDENCE = [
      ['||'],
      ['^^'],
      ['&&'],
      ['|'],
      ['^'],
      ['&'],
      ['==', '!='],
      ['<', '>', '<=', '>='],
      ['<<', '>>'],
      ['+', '-'],
      ['*', '/', '%'],
    ],
    ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
  function analysis(src) {
    const S = wordsList(prepareFish(src));
    let i = 0;
    const v = () => S[i].v,
      is = (x) => S[i].k != 'k' && S[i].v === x && (++i, true),
      wanted = (x) => {
        if (!is(x))
          throw Error(
            `expected ${x}, is ${S.slice(Math.max(0, i - 6), i + 4)
              .map((t) => t.v)
              .join(' ')}`,
          );
      },
      kind = () => {
        if (S[i].k != 'n') throw Error('expected a name, found ' + v());
        return S[i++].v;
      };
    const number = () => {
      const e = whole(expression(1));
      return e;
    };
    const whole = (e) => {
      if (e.k == 'i') return parseInt(e.v);
      throw Error('the length of an array must be a number');
    };
    const field = (t) => {
      while (is('[')) {
        t += `[${number()}]`;
        wanted(']');
      }
      return t;
    };
    function basis() {
      const t = S[i];
      if (t.k == 'f') {
        i++;
        return { k: 'f', v: t.v.replace(/f$/i, '') };
      }
      if (t.k == 'i') {
        i++;
        return { k: /u$/i.test(t.v) ? 'u' : 'i', v: t.v.replace(/u$/i, '') };
      }
      if (is('(')) {
        const e = expression(0);
        wanted(')');
        return e;
      }
      if (t.k != 'n') throw Error('an expression starts with ' + t.v);
      i++;
      if (t.v == 'true' || t.v == 'false') return { k: 'b', v: t.v };
      if (isType(t.v) && v() == '[') {
        i++;
        const n = v() == ']' ? 0 : number();
        wanted(']');
        wanted('(');
        const a = arg();
        return { k: 'field', t: `${t.v}[${n || a.length}]`, a };
      }
      if (is('(')) return { k: 'func', v: t.v, a: arg() };
      return { k: 'n', v: t.v };
    }
    const arg = () => {
      const a = [];
      if (is(')')) return a;
      do a.push(expression(1));
      while (is(','));
      wanted(')');
      return a;
    };
    function suffix() {
      let e = basis();
      for (;;) {
        if (is('.')) e = { k: '.', e, v: kind() };
        else if (is('[')) {
          const x = expression(0);
          wanted(']');
          e = { k: '[]', e, x };
        } else if (v() == '++' || v() == '--') e = { k: '++', o: S[i++].v, e };
        else return e;
      }
    }
    function unary() {
      const o = v();
      if (S[i].k == 'o' && ['-', '+', '!', '~'].includes(o)) {
        i++;
        const e = unary();
        return o == '+' ? e : { k: 'un', o, e };
      }
      if (o == '++' || o == '--') {
        i++;
        return { k: '++', o, e: unary() };
      }
      return suffix();
    }
    const bin = (u) => {
      if (u == PRECEDENCE.length) return unary();
      let a = bin(u + 1);
      while (S[i].k == 'o' && PRECEDENCE[u].includes(v())) {
        const o = S[i++].v;
        a = { k: 'bin', o, a, b: bin(u + 1) };
      }
      return a;
    };
    // u=1: without the comma operator
    function expression(u) {
      let a = bin(0);
      if (is('?')) {
        const b = expression(1);
        wanted(':');
        a = { k: '?', c: a, a: b, b: expression(1) };
      } else if (S[i].k == 'o' && ASSIGN_OPS.has(v())) {
        const o = S[i++].v;
        a = { k: '=', o, a, b: expression(1) };
      }
      if (!u && v() == ',') {
        const l = [a];
        while (is(',')) l.push(expression(1));
        return { k: ',', l };
      }
      return a;
    }
    const readQualifiers = () => {
      const q = {};
      while (S[i].k == 'n' && QUALIFIERS.has(v())) {
        const k = kind();
        if (k == 'layout') {
          wanted('(');
          wanted('location');
          wanted('=');
          q.loc = number();
          wanted(')');
        } else q[k] = true;
      }
      return q;
    };
    const declStart = () => S[i].k == 'n' && (QUALIFIERS.has(v()) || (isType(v()) && S[i + 1].k == 'n'));
    function declaration(q, t0) {
      const d = [];
      do {
        const n = kind(),
          t = field(t0);
        d.push({ n, t, x: is('=') ? expression(1) : null });
      } while (is(','));
      wanted(';');
      return { k: 'decl', q, d };
    }
    function command() {
      if (is('{')) {
        const l = [];
        while (!is('}')) l.push(command());
        return { k: 'block', l };
      }
      if (is(';')) return { k: 'block', l: [] };
      if (is('if')) {
        wanted('(');
        const c = expression(0);
        wanted(')');
        const a = command();
        return { k: 'if', c, a, b: is('else') ? command() : null };
      }
      if (is('for')) {
        wanted('(');
        const z = is(';') ? null : command(),
          c = v() == ';' ? null : expression(0);
        wanted(';');
        const u = v() == ')' ? null : expression(0);
        wanted(')');
        return { k: 'for', z, c, u, t: command() };
      }
      if (is('while')) {
        wanted('(');
        const c = expression(0);
        wanted(')');
        return { k: 'for', z: null, c, u: null, t: command() };
      }
      if (is('return')) {
        const e = v() == ';' ? null : expression(0);
        wanted(';');
        return { k: 'ret', e };
      }
      for (const k of ['discard', 'break', 'continue'])
        if (is(k)) {
          wanted(';');
          return { k: 'word', v: k };
        }
      if (declStart()) {
        const q = readQualifiers();
        return declaration(q, field(kind()));
      }
      const e = expression(0);
      wanted(';');
      return { k: 'viewRect', e };
    }
    const G = [],
      F = [];
    while (S[i].k != 'k') {
      if (is('precision')) {
        kind();
        kind();
        wanted(';');
        continue;
      }
      if (is(';')) continue;
      const q = readQualifiers(),
        t = field(kind());
      if (S[i + 1].v == '(') {
        const n = kind(),
          p = [];
        wanted('(');
        if (!is(')')) {
          do {
            if (is('void')) break;
            const q = readQualifiers(),
              t = field(kind()),
              n = kind();
            p.push({ q, n, t: field(t) });
          } while (is(','));
          wanted(')');
        }
        if (is(';')) continue;
        F.push({ n, t, p, b: command() });
      } else for (const d of declaration(q, t).d) G.push({ q, ...d });
    }
    return { G, F };
  }

  // ---- converting one shader; kind 'v' or 'f'
  const COMPARE_OPS = {
    lessThan: '<',
    greaterThan: '>',
    lessThanEqual: '<=',
    greaterThanEqual: '>=',
    equal: '==',
    notEqual: '!=',
  };
  const SAME_FNS = new Set([
    'sin',
    'cos',
    'tan',
    'asin',
    'acos',
    'sinh',
    'cosh',
    'tanh',
    'exp',
    'exp2',
    'log',
    'log2',
    'sqrt',
    'abs',
    'sign',
    'floor',
    'ceil',
    'fract',
    'trunc',
    'normalize',
    'radians',
    'degrees',
  ]);
  const BUILTINS = {
    gl_Position: ['vec4', 'gl_Position'],
    gl_PointSize: ['float', 'gl_PointSize'],
    gl_VertexID: ['int', 'gl_VertexID'],
    gl_InstanceID: ['int', 'gl_InstanceID'],
    gl_FragCoord: ['vec4', 'gl_FragCoord'],
    gl_PointCoord: ['vec2', 'gl_PointCoord'],
    gl_FrontFacing: ['bool', 'gl_FrontFacing'],
    gl_FragDepth: ['float', 'gl_FragDepth'],
  };
  function converted(src, species) {
    const { G, F } = analysis(src),
      glob = new Map(G.map((g) => [g.n, g])),
      useG = new Set(),
      builtins = new Set(),
      help = new Set(),
      func = new Map();
    for (const f of F) {
      if (!func.has(f.n)) func.set(f.n, []);
      func.get(f.n).push(f);
      f.w = f.n + '_' + (func.get(f.n).length > 1 ? func.get(f.n).length + '_' : '');
    }
    const hot = new Map();
    let R = null,
      O = [],
      tmp = 0,
      Z = null; // R scopes of names, O unrolled statements, Z functions
    const explanation = (s) => O.push(s),
      findBy = (n) => {
        for (let j = R.length - 1; j >= 0; j--) if (R[j].has(n)) return R[j].get(n);
        return null;
      };
    const numParam = (v) => {
      const x = Number(v);
      if (!isFinite(x)) throw Error('number ' + v);
      let s = String(x);
      if (!/[.e]/.test(s)) s += '.0';
      return s + 'f';
    };
    const layout = (e, t) => {
      const a = age(e.t),
        b = age(t);
      if (a.n == b.n) return e.c;
      if (a.n != 1) throw Error(`cannot convert ${e.t} to ${t}`);
      return `${wt(t)}(${e.c})`;
    }; // scalar to vector
    const simple = (e) => /^[\w.()*]+$/.test(e.c),
      temporarily = (e) => {
        if (simple(e)) return e;
        const n = 'T' + tmp++;
        explanation(`let ${n}=${e.c};`);
        return { t: e.t, c: n };
      };
    function binary(o, a, b) {
      const A = age(a.t),
        B = age(b.t);
      if (o == '&&' || o == '||') return { t: 'bool', c: `(${a.c}${o}${b.c})` };
      if (o == '^^') return { t: 'bool', c: `(${a.c}!=${b.c})` };
      if (o == '==' || o == '!=') {
        if (!A || a.t != b.t) throw Error(`${a.t}${o}${b.t}`);
        return { t: 'bool', c: A.n == 1 ? `(${a.c}${o}${b.c})` : `${o == '==' ? 'all' : 'any'}(${a.c}${o}${b.c})` };
      }
      if (['<', '>', '<=', '>='].includes(o)) {
        if (a.t != b.t || A.n != 1) throw Error(`${a.t}${o}${b.t}`);
        return { t: 'bool', c: `(${a.c}${o}${b.c})` };
      }
      if (o == '<<' || o == '>>') return { t: a.t, c: `(${a.c}${o}${wt(vt('uint', A.n))}(${b.c}))` };
      if (mat(a.t) || mat(b.t)) {
        if (o == '*') {
          const t = mat(a.t) ? (B ? (B.n == 1 ? a.t : b.t) : a.t) : A.n == 1 ? b.t : a.t;
          return { t, c: `(${a.c}*${b.c})` };
        }
        if (o == '/' && mat(a.t) && b.t == 'float') return { t: a.t, c: `(${a.c}*(1.0f/${b.c}))` };
        if ((o == '+' || o == '-') && a.t == b.t) return { t: a.t, c: `(${a.c}${o}${b.c})` };
        throw Error(`${a.t}${o}${b.t}`);
      }
      if (!A || !B || A.s != B.s || (A.n != B.n && A.n != 1 && B.n != 1)) throw Error(`${a.t}${o}${b.t}`);
      const t = A.n >= B.n ? a.t : b.t;
      if ('&|^'.includes(o)) return { t, c: `(${layout(a, t)}${o}${layout(b, t)})` };
      return { t, c: `(${a.c}${o}${b.c})` };
    }
    // an expression with side statements inside a branch: also returns what has to run beforehand
    const branch = (e) => {
        const z = O;
        O = [];
        const r = V(e),
          p = O;
        O = z;
        return { r, p };
      },
      tracks = (e) =>
        !!e &&
        typeof e == 'object' &&
        ((e.k == 'func' && (func.has(e.v) || /^tex/.test(e.v))) ||
          Object.values(e).some((x) => (Array.isArray(x) ? x.some(tracks) : tracks(x))));
    const samplerExpr = (e) => {
      if (e.k != 'n') throw Error('a texture must be a name');
      const l = findBy(e.v);
      if (l) return { t: l.t, x: l.c + '_t', s: l.c + '_s' };
      const g = glob.get(e.v);
      if (!g) throw Error('unknown texture ' + e.v);
      useG.add(e.v);
      return { t: g.t, x: e.v + '_t', s: e.v + '_s' };
    };
    function constructorOf(t, a) {
      const n = mat(t);
      if (n) {
        if (a.length == 1 && mat(a[0].t)) {
          const m = mat(a[0].t);
          if (m == n) return a[0];
          if (m < n) throw Error('enlarging a matrix');
          const x = temporarily(a[0]);
          return {
            t,
            c: `${wt(t)}(${Array.from({ length: n }, (_, i) => `${x.c}[${i}].${'xyzw'.slice(0, n)}`).join(',')})`,
          };
        }
        if (a.length == 1) throw Error('matrix from a number');
        return {
          t,
          c: `${wt(t)}(${a.map((x) => (age(x.t).s == 'float' ? x.c : `${wt(vt('float', age(x.t).n))}(${x.c})`)).join(',')})`,
        };
      }
      const v = age(t);
      if (a.length == 1) {
        const b = age(a[0].t);
        if (b.n == 1) return { t, c: `${wt(t)}(${v.n > 1 && b.s != v.s ? `${T0[v.s]}(${a[0].c})` : a[0].c})` };
        if (b.n < v.n) throw Error(`${t}(${a[0].t})`);
        const c = b.n > v.n ? `${a[0].c}.${'xyzw'.slice(0, v.n)}` : a[0].c;
        return { t, c: b.s == v.s && b.n >= v.n ? c : `${wt(t)}(${c})` };
      }
      let k = 0;
      const l = a.map((x) => {
        const b = age(x.t);
        k += b.n;
        return b.s == v.s ? x.c : `${wt(vt(v.s, b.n))}(${x.c})`;
      });
      if (k != v.n) throw Error(`${t} z ${k} components`);
      return { t, c: `${wt(t)}(${l.join(',')})` };
    }
    function calling(e) {
      const n = e.v;
      if (isType(n)) return constructorOf(n, e.a.map(V));
      if (func.has(n)) {
        let candidates = func.get(n);
        const at = e.a.map((x) =>
          x.k == 'n' && /^sampler/.test((findBy(x.v) || glob.get(x.v) || {}).t || '') ? { sm: samplerExpr(x) } : V(x),
        );
        if (candidates.length > 1)
          candidates = candidates.filter(
            (f) => f.p.length == at.length && f.p.every((p, i) => p.t == (at[i].sm || at[i]).t),
          );
        const f = candidates[0];
        if (!f || f.p.length != at.length) throw Error('call ' + n);
        prevFn(f);
        const c = at
          .map((x, i) => {
            const p = f.p[i];
            if (x.sm) return `${x.sm.x},${x.sm.s}`;
            if (x.t != p.t) throw Error(`${n}: ${x.t} instead of ${p.t}`);
            if (p.q.out || p.q.inout) {
              if (!/^\w+$/.test(x.c)) throw Error('output parameter ' + x.c);
              return '&' + x.c;
            }
            return x.c;
          })
          .join(',');
        return { t: f.t, c: `${f.w}(${c})` };
      }
      if (/^tex/.test(n)) {
        const s = samplerExpr(e.a[0]),
          a = e.a.slice(1).map(V);
        if (n == 'textureSize') return { t: 'ivec2', c: `vec2<i32>(textureDimensions(${s.x},${a[0].c}))` };
        if (n == 'texelFetch') return { t: 'vec4', c: `textureLoad(${s.x},${a[0].c},${a[1].c})` };
        if (s.t == 'sampler2DShadow') {
          if (n != 'texture') throw Error(n + ' on a shadow');
          const p = temporarily(a[0]);
          return { t: 'float', c: `textureSampleCompareLevel(${s.x},${s.s},${p.c}.xy,${p.c}.z)` };
        }
        if (n == 'texture' && a.length == 1)
          return {
            t: 'vec4',
            c:
              species == 'v'
                ? `textureSampleLevel(${s.x},${s.s},${a[0].c},0.0f)`
                : `textureSample(${s.x},${s.s},${a[0].c})`,
          };
        if (n == 'texture') return { t: 'vec4', c: `textureSampleBias(${s.x},${s.s},${a[0].c},${a[1].c})` };
        if (n == 'textureLod') return { t: 'vec4', c: `textureSampleLevel(${s.x},${s.s},${a[0].c},${a[1].c})` };
        if (n == 'textureGrad')
          return { t: 'vec4', c: `textureSampleGrad(${s.x},${s.s},${a.map((x) => x.c).join(',')})` };
        throw Error(n);
      }
      const a = e.a.map(V),
        t = a[0].t,
        thickness = () => a.reduce((m, x) => (age(x.t).n > age(m).n ? x.t : m), t);
      if (SAME_FNS.has(n)) return { t, c: `${n}(${a[0].c})` };
      if (COMPARE_OPS[n]) return { t: vt('bool', age(t).n), c: `(${a[0].c}${COMPARE_OPS[n]}${a[1].c})` };
      switch (n) {
        case 'inversesqrt':
          return { t, c: `inverseSqrt(${a[0].c})` };
        case 'round':
          return { t, c: `round(${a[0].c})` };
        case 'dFdx':
          return { t, c: `dpdx(${a[0].c})` };
        case 'dFdy':
          return { t, c: `dpdy(${a[0].c})` };
        case 'fwidth':
          return { t, c: `fwidth(${a[0].c})` };
        case 'length':
          return { t: 'float', c: `length(${a[0].c})` };
        case 'distance':
        case 'dot':
          return { t: 'float', c: `${n}(${a[0].c},${a[1].c})` };
        case 'cross':
        case 'reflect':
          return { t, c: `${n}(${a[0].c},${a[1].c})` };
        case 'refract':
          return { t, c: `refract(${a.map((x) => x.c).join(',')})` };
        case 'atan':
          return a.length == 2 ? { t, c: `atan2(${a[0].c},${a[1].c})` } : { t, c: `atan(${a[0].c})` };
        case 'any':
        case 'all':
          return { t: 'bool', c: `${n}(${a[0].c})` };
        case 'not':
          return { t, c: `(!${a[0].c})` };
        case 'transpose':
          return { t, c: `transpose(${a[0].c})` };
        case 'min':
        case 'max':
        case 'pow': {
          const s = thickness();
          return { t: s, c: `${n}(${layout(a[0], s)},${layout(a[1], s)})` };
        }
        case 'clamp': {
          const s = thickness();
          return { t: s, c: `clamp(${a.map((x) => layout(x, s)).join(',')})` };
        }
        case 'step': {
          const s = thickness();
          return { t: s, c: `step(${layout(a[0], s)},${layout(a[1], s)})` };
        }
        case 'mod': {
          const s = thickness();
          help.add('mod' + age(s).n);
          return { t: s, c: `mod${age(s).n}(${a.map((x) => layout(x, s)).join(',')})` };
        }
        case 'smoothstep': {
          const s = thickness();
          help.add('sst' + age(s).n);
          return { t: s, c: `sst${age(s).n}(${a.map((x) => layout(x, s)).join(',')})` };
        }
        case 'mix':
          if (age(a[2].t).s == 'bool') return { t, c: `select(${a.map((x) => x.c).join(',')})` };
          return { t, c: `mix(${a[0].c},${a[1].c},${layout(a[2], t)})` };
      }
      throw Error('unknown function ' + n);
    }
    const name = (n) => {
      const l = findBy(n);
      if (l) return { t: l.t, c: l.c };
      if (BUILTINS[n]) {
        builtins.add(n);
        return { t: BUILTINS[n][0], c: n };
      }
      const g = glob.get(n);
      if (!g) throw Error('unknown name ' + n);
      useG.add(n);
      if (g.q.uniform) return { t: g.t, c: 'U.' + n };
      return { t: g.t, c: n + '_' };
    };
    const components = (v) =>
      [...v]
        .map(
          (c) =>
            'xyzw'['xyzw'.includes(c) ? 'xyzw'.indexOf(c) : 'rgba'.includes(c) ? 'rgba'.indexOf(c) : 'stpq'.indexOf(c)],
        )
        .join('');
    function V(e) {
      switch (e.k) {
        case 'f':
          return { t: 'float', c: numParam(e.v) };
        case 'i':
          return { t: 'int', c: `${parseInt(e.v)}i` };
        case 'u':
          return { t: 'uint', c: `${parseInt(e.v)}u` };
        case 'b':
          return { t: 'bool', c: e.v };
        case 'n':
          return name(e.v);
        case '.': {
          const x = V(e.e),
            b = age(x.t);
          if (!b || b.n == 1) throw Error('component of ' + x.t);
          return { t: vt(b.s, e.v.length), c: `${x.c}.${components(e.v)}` };
        }
        case '[]': {
          const x = V(e.e),
            i = V(e.x),
            p = fieldT(x.t),
            t = p ? p[0] : mat(x.t) ? 'vec' + mat(x.t) : vt(age(x.t).s, 1);
          return { t, c: `${x.c}[${i.c}]` };
        }
        case 'un': {
          const x = V(e.e);
          if (mat(x.t)) throw Error('negative matrix');
          return { t: x.t, c: `(${e.o}${x.c})` };
        }
        case 'bin': {
          const a = V(e.a);
          if (e.o == '&&' || e.o == '||') {
            const { r, p } = branch(e.b);
            if (p.length) {
              const n = 'T' + tmp++;
              explanation(`var ${n}=${a.c};if(${e.o == '&&' ? '' : '!'}${n}){${p.join('')}${n}=${r.c};}`);
              return { t: 'bool', c: n };
            }
            return binary(e.o, a, r);
          }
          return binary(e.o, a, V(e.b));
        }
        case '?': {
          const c = V(e.c),
            a = branch(e.a),
            b = branch(e.b);
          if (a.r.t != b.r.t) throw Error(`?: ${a.r.t}/${b.r.t}`);
          const t = a.r.t; // calls of functions and textures are computed only in the branch that applies
          if (age(t) && !a.p.length && !b.p.length && !tracks(e.a) && !tracks(e.b))
            return { t, c: `select(${b.r.c},${a.r.c},${c.c})` };
          const n = 'T' + tmp++;
          explanation(`var ${n}:${wt(t)};if(${c.c}){${a.p.join('')}${n}=${a.r.c};}else{${b.p.join('')}${n}=${b.r.c};}`);
          return { t, c: n };
        }
        case 'field':
          return { t: e.t, c: `${wt(e.t)}(${e.a.map((x) => V(x).c).join(',')})` };
        case 'func':
          return calling(e);
        case '=': {
          assign(e);
          const a = V(e.a);
          return a;
        }
        case '++':
          throw Error('++ inside an expression');
        case ',':
          throw Error('comma inside an expression');
      }
      throw Error('expression ' + e.k);
    }
    function assign(e) {
      let b = V(e.b);
      if (e.o != '=') b = binary(e.o.slice(0, -1), V(e.a), b);
      if (e.a.k == '.' && e.a.v.length > 1) {
        const L = V(e.a.e),
          s = components(e.a.v),
          n = 'T' + tmp++;
        if (age(b.t).n != s.length) throw Error('assignment to components');
        explanation(`let ${n}=${b.c};`);
        [...s].forEach((c, i) => explanation(`${L.c}.${c}=${n}.${'xyzw'[i]};`));
        return;
      }
      const a = V(e.a);
      if (a.t != b.t) throw Error(`${a.t}=${b.t}`);
      explanation(`${a.c}=${b.c};`);
    }
    function assignTarget(e) {
      if (e.k == ',') return e.l.forEach(assignTarget);
      if (e.k == '=') return assign(e);
      if (e.k == '++') {
        explanation(V(e.e).c + e.o + ';');
        return;
      }
      const x = V(e);
      explanation(e.k == 'func' && x.t == 'void' ? x.c + ';' : `_=${x.c};`);
    }
    const inBlock = (f) => {
      const z = O;
      O = [];
      R.push(new Map());
      f();
      R.pop();
      const r = O;
      O = z;
      return r;
    };
    function P(s) {
      switch (s.k) {
        case 'block': {
          const l = inBlock(() => s.l.forEach(P));
          if (l.length) explanation(`{${l.join('')}}`);
          return;
        }
        case 'viewRect':
          return assignTarget(s.e);
        case 'word':
          explanation(s.v + ';');
          return;
        case 'ret':
          explanation(s.e ? `return ${V(s.e).c};` : 'return;');
          return;
        case 'decl':
          for (const d of s.d) {
            const x = d.x && V(d.x);
            if (x && x.t != d.t) throw Error(`${d.t} ${d.n}=${x.t}`);
            R[R.length - 1].set(d.n, { t: d.t, c: d.n + '_' });
            explanation(`${s.q.const ? 'let' : 'var'} ${d.n}_:${wt(d.t)}${x ? '=' + x.c : ''};`);
          }
          return;
        case 'if': {
          const c = V(s.c),
            a = inBlock(() => P(s.a)),
            b = s.b ? inBlock(() => P(s.b)) : [];
          explanation(`if(${c.c}){${a.join('')}}${b.length ? `else{${b.join('')}}` : ''}`);
          return;
        }
        case 'for': {
          const l = inBlock(() => {
            if (s.z) P(s.z);
            const z = O;
            O = [];
            const c = s.c && V(s.c),
              pc = O;
            O = [];
            if (s.u) assignTarget(s.u);
            const u = O;
            O = [];
            R.push(new Map());
            P(s.t);
            R.pop();
            const t = O;
            O = z;
            if (!pc.length && u.length < 2)
              explanation(`for(;${c ? c.c : ''};${(u[0] || '').replace(/;$/, '')}){${t.join('')}}`);
            else
              explanation(
                `loop{${pc.join('')}${c ? `if(!${c.c}){break;}` : ''}${t.join('')}continuing{${u.join('')}}}`,
              );
          });
          const m = l.length == 2 && /^var \w+:[^;]*;$/.test(l[0]) && l[1].startsWith('for(;');
          explanation(m ? `for(${l[0]}${l[1].slice(5)}` : `{${l.join('')}}`);
          return;
        }
      }
      throw Error('statement ' + s.k);
    }
    const changedFlag = (n, x) =>
        !!x &&
        typeof x == 'object' &&
        ((x.k == '=' && root(x.a) == n) ||
          (x.k == '++' && root(x.e) == n) ||
          (x.k == 'func' &&
            func.has(x.v) &&
            x.a.some(
              (a, i) => root(a) == n && func.get(x.v).some((f) => f.p[i] && (f.p[i].q.out || f.p[i].q.inout)),
            )) ||
          Object.values(x).some((y) => (Array.isArray(y) ? y.some((z) => changedFlag(n, z)) : changedFlag(n, y)))),
      root = (e) => (e.k == 'n' ? e.v : e.k == '.' || e.k == '[]' ? root(e.e) : null);
    function prevFn(f) {
      if (hot.has(f)) return;
      hot.set(f, null);
      const z = [R, O, tmp, Z];
      R = [new Map()];
      O = [];
      tmp = 0;
      Z = f;
      const p = [];
      for (const a of f.p) {
        let c = a.n + '_';
        if (/^sampler/.test(a.t)) {
          p.push(`${c}_t:${wt(a.t)}`, `${c}_s:${a.t == 'sampler2D' ? 'sampler' : 'sampler_comparison'}`);
          R[0].set(a.n, { t: a.t, c });
          continue;
        }
        if (a.q.out || a.q.inout) {
          p.push(`${c}:ptr<function,${wt(a.t)}>`);
          R[0].set(a.n, { t: a.t, c: `(*${c})` });
          continue;
        }
        if (changedFlag(a.n, f.b)) {
          p.push(`P${c}:${wt(a.t)}`);
          O.push(`var ${c}=P${c};`);
        } else p.push(`${c}:${wt(a.t)}`);
        R[0].set(a.n, { t: a.t, c });
      }
      try {
        f.b.l.forEach(P);
      } catch (e) {
        throw Error(`${f.n}: ${e.message}`);
      }
      hot.delete(f);
      hot.set(f, `fn ${f.w}(${p.join(',')})${f.t == 'void' ? '' : '->' + wt(f.t)}{${O.join('\n')}}`);
      [R, O, tmp, Z] = z;
    }
    const hl = func.get('main')[0];
    prevFn(hl);
    // values of global variables
    const gl = new Map();
    for (let zm = true; zm;) {
      zm = false;
      for (const n of [...useG]) {
        const g = glob.get(n);
        if (gl.has(n) || g.q.uniform) continue;
        zm = true;
        R = [new Map()];
        O = [];
        const x = g.x && V(g.x);
        if (O.length) throw Error('complex global value ' + n);
        gl.set(n, g.q.const ? `const ${n}_:${wt(g.t)}=${x.c};` : `var<private> ${n}_:${wt(g.t)}${x ? '=' + x.c : ''};`);
      }
    }
    const chooseLabel = (f) => G.filter((g) => useG.has(g.n) && f(g));
    return {
      empty: !hl.b.l.length,
      functions: [...hot.values()],
      globalSource: G.filter((g) => gl.has(g.n)).map((g) => gl.get(g.n)),
      builtins,
      help,
      uni: chooseLabel((g) => g.q.uniform && !/^sampler/.test(g.t)),
      tex: chooseLabel((g) => g.q.uniform && /^sampler/.test(g.t)),
      entry: G.filter((g) => g.q.in && useG.has(g.n)),
      explanation: G.filter((g) => g.q.out && (species == 'v' || useG.has(g.n))),
      glob,
    };
  }

  const HELPER_FNS = {
    mod: (n) => {
      const t = wt(vt('float', n));
      return `fn mod${n}(x:${t},y:${t})->${t}{return x-y*floor(x/y);}`;
    },
    sst: (n) => {
      const t = wt(vt('float', n));
      return `fn sst${n}(a:${t},b:${t},x:${t})->${t}{let t=clamp((x-a)/(b-a),${t}(0.0f),${t}(1.0f));return t*t*(3.0f-2.0f*t);}`;
    },
  };
  const helper = (s) => [...s].map((k) => HELPER_FNS[k.slice(0, 3)](+k[3])).join('\n');
  const underLimit = (t) => {
    const p = fieldT(t);
    if (p) {
      const v = underLimit(p[0]);
      if (v[1] % 16) throw Error('arrays in uniforms may only be of vec4 and mat4');
      return [16, v[1] * p[1]];
    }
    if (t == 'mat4') return [16, 64];
    const v = age(t);
    if (!v || v.s == 'bool') throw Error('uniform ' + t);
    return [[4, 8, 16, 16][v.n - 1], v.n * 4];
  };
  const VZ = ['', '', '@interpolate(flat) ', '@interpolate(perspective,centroid) '];

  // the whole program: a pair of shaders, layout of uniforms, textures, inputs
  return (vs, fs) => {
    const v = converted(vs, 'v'),
      f = converted(fs, 'f');
    // uniforms: the large ones first so that no gaps appear in the block; the first 32 bytes belong to the viewport
    const kind = new Map();
    for (const u of [...v.uni, ...f.uni]) {
      if (kind.has(u.n) && kind.get(u.n) != u.t) throw Error('uniform ' + u.n);
      kind.set(u.n, u.t);
    }
    const uni = [...kind]
      .map(([n, t]) => ({ n, t, z: underLimit(t) }))
      .sort((a, b) => (b.z[1] >= 16 && a.z[1] < 16 ? 1 : a.z[1] >= 16 && b.z[1] < 16 ? -1 : b.z[0] - a.z[0]));
    let sizeF = 32;
    for (const u of uni) {
      sizeF = Math.ceil(sizeF / u.z[0]) * u.z[0];
      u.o = sizeF;
      sizeF += u.z[1];
    }
    sizeF = Math.ceil(sizeF / 16) * 16;
    const tx = new Map();
    for (const [s, m] of [
      [v, 1],
      [f, 2],
    ])
      for (const x of s.tex) {
        const q = tx.get(x.n) || { n: x.n, shadowAt: x.t == 'sampler2DShadow', visibleNow: 0 };
        q.visibleNow |= m;
        tx.set(x.n, q);
      }
    const tex = [...tx.values()];
    tex.forEach((x, i) => (x.b = i * 2));
    const block = `struct Uni{VIEW_RECT:vec4<f32>,RES:vec4<f32>,${uni.map((u) => `@align(${u.z[0]}) ${u.n}:${wt(u.t)}`).join(',')}}\n@group(0)@binding(0) var<uniform> U:Uni;\n`,
      header = (s) =>
        `diagnostic(off,derivative_uniformity);\n` +
        block +
        s.tex
          .map((x) => {
            const b = tx.get(x.n).b;
            return `@group(1)@binding(${b}) var ${x.n}_t:${wt(x.t)};@group(1)@binding(${b + 1}) var ${x.n}_s:${x.t == 'sampler2D' ? 'sampler' : 'sampler_comparison'};`;
          })
          .join('\n') +
        '\n' +
        helper(s.help) +
        '\n' +
        s.globalSource.join('\n') +
        '\n';
    // what the vertex shader passes on and the fragment shader reads; a matrix goes by columns
    let loc = 0;
    const pr = [];
    for (const g of f.entry) {
      const w = v.explanation.find((x) => x.n == g.n);
      if (!w || w.t != g.t) throw Error('input ' + g.n);
      if (!v.globalSource.some((x) => x.startsWith(`var<private> ${g.n}_:`)))
        v.globalSource.push(`var<private> ${g.n}_:${wt(g.t)};`);
      const m = mat(g.t),
        z = VZ[g.q.flat || (!m && age(g.t).s != 'float') ? 2 : g.q.centroid ? 3 : 0];
      for (let k = 0; k < (m || 1); k++)
        pr.push({
          n: g.n,
          ps: m ? `${g.n}_[${k}]` : g.n + '_',
          j: `V${loc}`,
          d: `@location(${loc++}) ${z}V${loc - 1}:${wt(m ? 'vec' + m : g.t)}`,
        });
    }
    const body = v.builtins.has('gl_PointSize');
    if (body) {
      pr.push({ ps: 'gl_PointCoord', j: 'BOD', d: `@location(${loc++}) BOD:vec2<f32>` });
    }
    const vg = ['gl_Position', 'gl_PointSize', 'gl_VertexID', 'gl_InstanceID']
      .filter((x) => v.builtins.has(x) || x == 'gl_Position')
      .map((x) => `var<private> ${x}:${wt(BUILTINS[x][0])};`)
      .join('');
    const VS =
      header(v) +
      vg +
      (body ? 'var<private> gl_PointCoord:vec2<f32>;' : '') +
      '\n' +
      v.functions.join('\n') +
      `\nstruct Out{@builtin(position) POL:vec4<f32>,${pr.map((x) => x.d).join(',')}}\n@vertex fn vs(@builtin(vertex_index) VI:u32,@builtin(instance_index) II:u32${v.entry.map((a) => `,@location(${a.q.loc}) A${a.q.loc}:${wt(a.t)}`).join('')})->Out{${v.builtins.has('gl_VertexID') ? 'gl_VertexID=i32(VI);' : ''}${v.builtins.has('gl_InstanceID') ? 'gl_InstanceID=i32(II);' : ''}${v.entry.map((a) => `${a.n}_=A${a.q.loc};`).join('')}main_();var p=gl_Position;` +
      // the y axis is flipped so that row 0 of a texture is at the bottom as in OpenGL; depth from -1..1 to 0..1
      (body
        ? `let r=array<vec2<f32>,6>(vec2<f32>(0,0),vec2<f32>(1,0),vec2<f32>(0,1),vec2<f32>(0,1),vec2<f32>(1,0),vec2<f32>(1,1));let k=r[VI];gl_PointCoord=k;p=vec4<f32>(p.xy+vec2<f32>(k.x-.5f,.5f-k.y)*2.0f*gl_PointSize/U.RES.xy*p.w,p.zw);`
        : '') +
      `p=vec4<f32>(p.xy*U.VIEW_RECT.xy+p.w*U.VIEW_RECT.zw,(p.z+p.w)*.5f,p.w);p.y=-p.y;var o:Out;o.POL=p;${pr.map((x) => `o.${x.j}=${x.ps};`).join('')}return o;}`;
    const vy = f.explanation.map((g, i) => ({ n: g.n, t: g.t, l: g.q.loc ?? 0 })),
      hl = f.builtins.has('gl_FragDepth');
    let FS = null;
    if (!f.empty) {
      const fv = pr.filter((x) => x.j != 'BOD' || f.builtins.has('gl_PointCoord')),
        fg = ['gl_FragCoord', 'gl_PointCoord', 'gl_FrontFacing', 'gl_FragDepth']
          .filter((x) => f.builtins.has(x))
          .map((x) => `var<private> ${x}:${wt(BUILTINS[x][0])};`)
          .join('');
      FS =
        header(f) +
        fg +
        '\n' +
        f.functions.join('\n') +
        `\nstruct FsOut{${vy.map((x) => `@location(${x.l}) ${x.n}_:${wt(x.t)}`).join(',')}${hl ? ',@builtin(frag_depth) HL:f32' : ''}}\n@fragment fn fs(@builtin(position) POL:vec4<f32>,@builtin(front_facing) CEL:bool${fv.map((x) => ',' + x.d).join('')})->FsOut{${f.builtins.has('gl_FragCoord') ? 'gl_FragCoord=POL;' : ''}${f.builtins.has('gl_FrontFacing') ? 'gl_FrontFacing=CEL;' : ''}${fv.map((x) => `${x.ps}=${x.j};`).join('')}main_();var o:FsOut;${vy.map((x) => `o.${x.n}_=${x.n}_;`).join('')}${hl ? 'o.HL=gl_FragDepth;' : ''}return o;}`;
    }
    return {
      vs: VS,
      fs: FS,
      uni,
      sizeF,
      tex,
      entry: v.entry.map((a) => ({ n: a.n, l: a.q.loc, t: a.t })),
      explanation: vy.map((x) => x.l),
      body,
    };
  };
})();
