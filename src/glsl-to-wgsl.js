// ---------- překladač shaderů: GLSL ES 3.00 -> WGSL. Shadery útesu zůstávají na jednom místě a běží na WebGL2 i na WebGPU.
// Umí tu část jazyka, kterou útes používá; na čemkoli jiném skončí chybou, nikdy ne tichým odhadem.
const glslNaWgsl = (() => {
  const T0 = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool' },
    SK = { vec: 'float', ivec: 'int', uvec: 'uint', bvec: 'bool' };
  const poleT = (t) => {
    const m = /^(.*)\[(\d+)\]$/.exec(t);
    return m && [m[1], +m[2]];
  };
  const vek = (t) => {
    const m = /^([iub]?vec)([234])$/.exec(t);
    return m ? { s: SK[m[1]], n: +m[2] } : T0[t] ? { s: t, n: 1 } : null;
  };
  const mat = (t) => {
    const m = /^mat([234])$/.exec(t);
    return m ? +m[1] : 0;
  };
  const vt = (s, n) => (n == 1 ? s : { float: '', int: 'i', uint: 'u', bool: 'b' }[s] + 'vec' + n);
  const wt = (t) => {
    const p = poleT(t);
    if (p) return `array<${wt(p[0])},${p[1]}>`;
    if (T0[t]) return T0[t];
    const v = vek(t);
    if (v) return `vec${v.n}<${T0[v.s]}>`;
    const m = mat(t);
    if (m) return `mat${m}x${m}<f32>`;
    if (t == 'sampler2D') return 'texture_2d<f32>';
    if (t == 'sampler2DShadow') return 'texture_depth_2d';
    throw Error('neznámý typ ' + t);
  };
  const jeTyp = (t) => !!(vek(t) || mat(t) || t == 'void' || t == 'sampler2D' || t == 'sampler2DShadow');
  const KVAL = new Set([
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

  function priprav(s) {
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
          else throw Error('makro s hodnotou: ' + r);
        } else if (k == 'ifdef') st.push(def.has(a));
        else if (k == 'ifndef') st.push(!def.has(a));
        else if (k == 'else') st.push(!st.pop());
        else if (k == 'endif') st.pop();
        else if (k != 'version' && k != 'extension') throw Error('direktiva ' + k);
        continue;
      }
      if (st.every((x) => x)) o.push(r);
    }
    return o.join('\n');
  }
  function slova(s) {
    const R =
        /\s+|((?:\d+\.\d*|\.\d+|\d+(?=[eE]))(?:[eE][-+]?\d+)?[fF]?)|(0[xX][0-9a-fA-F]+[uU]?|\d+[uU]?)|([A-Za-z_]\w*)|(<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*\/%&|^]=|[-+*\/%&|^~!<>=?:;,.(){}\[\]])/y,
      o = [];
    let m;
    while (R.lastIndex < s.length) {
      const p = R.lastIndex;
      m = R.exec(s);
      if (!m) throw Error('znak ' + s.slice(p, p + 20));
      if (m[1]) o.push({ k: 'f', v: m[1] });
      else if (m[2]) o.push({ k: 'i', v: m[2] });
      else if (m[3]) o.push({ k: 'n', v: m[3] });
      else if (m[4]) o.push({ k: 'o', v: m[4] });
    }
    o.push({ k: 'k', v: '<konec>' });
    return o;
  }

  // ---- rozbor na strom
  const PRED = [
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
    PRIR = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
  function rozbor(src) {
    const S = slova(priprav(src));
    let i = 0;
    const v = () => S[i].v,
      je = (x) => S[i].k != 'k' && S[i].v === x && (++i, true),
      chci = (x) => {
        if (!je(x))
          throw Error(
            `čekám ${x}, je ${S.slice(Math.max(0, i - 6), i + 4)
              .map((t) => t.v)
              .join(' ')}`,
          );
      },
      jm = () => {
        if (S[i].k != 'n') throw Error('čekám jméno, je ' + v());
        return S[i++].v;
      };
    const cislo = () => {
      const e = cele(vyraz(1));
      return e;
    };
    const cele = (e) => {
      if (e.k == 'i') return parseInt(e.v);
      throw Error('délka pole musí být číslo');
    };
    const pole = (t) => {
      while (je('[')) {
        t += `[${cislo()}]`;
        chci(']');
      }
      return t;
    };
    function zaklad() {
      const t = S[i];
      if (t.k == 'f') {
        i++;
        return { k: 'f', v: t.v.replace(/f$/i, '') };
      }
      if (t.k == 'i') {
        i++;
        return { k: /u$/i.test(t.v) ? 'u' : 'i', v: t.v.replace(/u$/i, '') };
      }
      if (je('(')) {
        const e = vyraz(0);
        chci(')');
        return e;
      }
      if (t.k != 'n') throw Error('výraz začíná ' + t.v);
      i++;
      if (t.v == 'true' || t.v == 'false') return { k: 'b', v: t.v };
      if (jeTyp(t.v) && v() == '[') {
        i++;
        const n = v() == ']' ? 0 : cislo();
        chci(']');
        chci('(');
        const a = arg();
        return { k: 'pole', t: `${t.v}[${n || a.length}]`, a };
      }
      if (je('(')) return { k: 'fce', v: t.v, a: arg() };
      return { k: 'n', v: t.v };
    }
    const arg = () => {
      const a = [];
      if (je(')')) return a;
      do a.push(vyraz(1));
      while (je(','));
      chci(')');
      return a;
    };
    function pripona() {
      let e = zaklad();
      for (;;) {
        if (je('.')) e = { k: '.', e, v: jm() };
        else if (je('[')) {
          const x = vyraz(0);
          chci(']');
          e = { k: '[]', e, x };
        } else if (v() == '++' || v() == '--') e = { k: '++', o: S[i++].v, e };
        else return e;
      }
    }
    function unar() {
      const o = v();
      if (S[i].k == 'o' && ['-', '+', '!', '~'].includes(o)) {
        i++;
        const e = unar();
        return o == '+' ? e : { k: 'un', o, e };
      }
      if (o == '++' || o == '--') {
        i++;
        return { k: '++', o, e: unar() };
      }
      return pripona();
    }
    const bin = (u) => {
      if (u == PRED.length) return unar();
      let a = bin(u + 1);
      while (S[i].k == 'o' && PRED[u].includes(v())) {
        const o = S[i++].v;
        a = { k: 'bin', o, a, b: bin(u + 1) };
      }
      return a;
    };
    // u=1: bez operátoru čárka
    function vyraz(u) {
      let a = bin(0);
      if (je('?')) {
        const b = vyraz(1);
        chci(':');
        a = { k: '?', c: a, a: b, b: vyraz(1) };
      } else if (S[i].k == 'o' && PRIR.has(v())) {
        const o = S[i++].v;
        a = { k: '=', o, a, b: vyraz(1) };
      }
      if (!u && v() == ',') {
        const l = [a];
        while (je(',')) l.push(vyraz(1));
        return { k: ',', l };
      }
      return a;
    }
    const kval = () => {
      const q = {};
      while (S[i].k == 'n' && KVAL.has(v())) {
        const k = jm();
        if (k == 'layout') {
          chci('(');
          chci('location');
          chci('=');
          q.loc = cislo();
          chci(')');
        } else q[k] = true;
      }
      return q;
    };
    const zacDek = () => S[i].k == 'n' && (KVAL.has(v()) || (jeTyp(v()) && S[i + 1].k == 'n'));
    function dekl(q, t0) {
      const d = [];
      do {
        const n = jm(),
          t = pole(t0);
        d.push({ n, t, x: je('=') ? vyraz(1) : null });
      } while (je(','));
      chci(';');
      return { k: 'dek', q, d };
    }
    function prikaz() {
      if (je('{')) {
        const l = [];
        while (!je('}')) l.push(prikaz());
        return { k: 'blok', l };
      }
      if (je(';')) return { k: 'blok', l: [] };
      if (je('if')) {
        chci('(');
        const c = vyraz(0);
        chci(')');
        const a = prikaz();
        return { k: 'if', c, a, b: je('else') ? prikaz() : null };
      }
      if (je('for')) {
        chci('(');
        const z = je(';') ? null : prikaz(),
          c = v() == ';' ? null : vyraz(0);
        chci(';');
        const u = v() == ')' ? null : vyraz(0);
        chci(')');
        return { k: 'for', z, c, u, t: prikaz() };
      }
      if (je('while')) {
        chci('(');
        const c = vyraz(0);
        chci(')');
        return { k: 'for', z: null, c, u: null, t: prikaz() };
      }
      if (je('return')) {
        const e = v() == ';' ? null : vyraz(0);
        chci(';');
        return { k: 'ret', e };
      }
      for (const k of ['discard', 'break', 'continue'])
        if (je(k)) {
          chci(';');
          return { k: 'slovo', v: k };
        }
      if (zacDek()) {
        const q = kval();
        return dekl(q, pole(jm()));
      }
      const e = vyraz(0);
      chci(';');
      return { k: 'vyr', e };
    }
    const G = [],
      F = [];
    while (S[i].k != 'k') {
      if (je('precision')) {
        jm();
        jm();
        chci(';');
        continue;
      }
      if (je(';')) continue;
      const q = kval(),
        t = pole(jm());
      if (S[i + 1].v == '(') {
        const n = jm(),
          p = [];
        chci('(');
        if (!je(')')) {
          do {
            if (je('void')) break;
            const q = kval(),
              t = pole(jm()),
              n = jm();
            p.push({ q, n, t: pole(t) });
          } while (je(','));
          chci(')');
        }
        if (je(';')) continue;
        F.push({ n, t, p, b: prikaz() });
      } else for (const d of dekl(q, t).d) G.push({ q, ...d });
    }
    return { G, F };
  }

  // ---- převod jednoho shaderu; druh 'v' nebo 'f'
  const POROV = {
    lessThan: '<',
    greaterThan: '>',
    lessThanEqual: '<=',
    greaterThanEqual: '>=',
    equal: '==',
    notEqual: '!=',
  };
  const STEJNE = new Set([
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
  const VEST = {
    gl_Position: ['vec4', 'gl_Position'],
    gl_PointSize: ['float', 'gl_PointSize'],
    gl_VertexID: ['int', 'gl_VertexID'],
    gl_InstanceID: ['int', 'gl_InstanceID'],
    gl_FragCoord: ['vec4', 'gl_FragCoord'],
    gl_PointCoord: ['vec2', 'gl_PointCoord'],
    gl_FrontFacing: ['bool', 'gl_FrontFacing'],
    gl_FragDepth: ['float', 'gl_FragDepth'],
  };
  function preved(src, druh) {
    const { G, F } = rozbor(src),
      glob = new Map(G.map((g) => [g.n, g])),
      pouzG = new Set(),
      vest = new Set(),
      pomoc = new Set(),
      fce = new Map();
    for (const f of F) {
      if (!fce.has(f.n)) fce.set(f.n, []);
      fce.get(f.n).push(f);
      f.w = f.n + '_' + (fce.get(f.n).length > 1 ? fce.get(f.n).length + '_' : '');
    }
    const hot = new Map();
    let R = null,
      O = [],
      tmp = 0,
      Z = null; // R rozsahy jmen, O rozepsané příkazy, Z funkce
    const vys = (s) => O.push(s),
      najdi = (n) => {
        for (let j = R.length - 1; j >= 0; j--) if (R[j].has(n)) return R[j].get(n);
        return null;
      };
    const cis = (v) => {
      const x = Number(v);
      if (!isFinite(x)) throw Error('číslo ' + v);
      let s = String(x);
      if (!/[.e]/.test(s)) s += '.0';
      return s + 'f';
    };
    const roz = (e, t) => {
      const a = vek(e.t),
        b = vek(t);
      if (a.n == b.n) return e.c;
      if (a.n != 1) throw Error(`nejde ${e.t} na ${t}`);
      return `${wt(t)}(${e.c})`;
    }; // skalár na vektor
    const jednoduchy = (e) => /^[\w.()*]+$/.test(e.c),
      docas = (e) => {
        if (jednoduchy(e)) return e;
        const n = 'T' + tmp++;
        vys(`let ${n}=${e.c};`);
        return { t: e.t, c: n };
      };
    function binar(o, a, b) {
      const A = vek(a.t),
        B = vek(b.t);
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
      if ('&|^'.includes(o)) return { t, c: `(${roz(a, t)}${o}${roz(b, t)})` };
      return { t, c: `(${a.c}${o}${b.c})` };
    }
    // výraz s vedlejšími příkazy uvnitř větve: vrátí i to, co se musí provést předem
    const vetev = (e) => {
        const z = O;
        O = [];
        const r = V(e),
          p = O;
        O = z;
        return { r, p };
      },
      drahy = (e) =>
        !!e &&
        typeof e == 'object' &&
        ((e.k == 'fce' && (fce.has(e.v) || /^tex/.test(e.v))) ||
          Object.values(e).some((x) => (Array.isArray(x) ? x.some(drahy) : drahy(x))));
    const smpl = (e) => {
      if (e.k != 'n') throw Error('textura musí být jméno');
      const l = najdi(e.v);
      if (l) return { t: l.t, x: l.c + '_t', s: l.c + '_s' };
      const g = glob.get(e.v);
      if (!g) throw Error('neznámá textura ' + e.v);
      pouzG.add(e.v);
      return { t: g.t, x: e.v + '_t', s: e.v + '_s' };
    };
    function konstr(t, a) {
      const n = mat(t);
      if (n) {
        if (a.length == 1 && mat(a[0].t)) {
          const m = mat(a[0].t);
          if (m == n) return a[0];
          if (m < n) throw Error('zvětšení matice');
          const x = docas(a[0]);
          return {
            t,
            c: `${wt(t)}(${Array.from({ length: n }, (_, i) => `${x.c}[${i}].${'xyzw'.slice(0, n)}`).join(',')})`,
          };
        }
        if (a.length == 1) throw Error('matice z čísla');
        return {
          t,
          c: `${wt(t)}(${a.map((x) => (vek(x.t).s == 'float' ? x.c : `${wt(vt('float', vek(x.t).n))}(${x.c})`)).join(',')})`,
        };
      }
      const v = vek(t);
      if (a.length == 1) {
        const b = vek(a[0].t);
        if (b.n == 1) return { t, c: `${wt(t)}(${v.n > 1 && b.s != v.s ? `${T0[v.s]}(${a[0].c})` : a[0].c})` };
        if (b.n < v.n) throw Error(`${t}(${a[0].t})`);
        const c = b.n > v.n ? `${a[0].c}.${'xyzw'.slice(0, v.n)}` : a[0].c;
        return { t, c: b.s == v.s && b.n >= v.n ? c : `${wt(t)}(${c})` };
      }
      let k = 0;
      const l = a.map((x) => {
        const b = vek(x.t);
        k += b.n;
        return b.s == v.s ? x.c : `${wt(vt(v.s, b.n))}(${x.c})`;
      });
      if (k != v.n) throw Error(`${t} z ${k} složek`);
      return { t, c: `${wt(t)}(${l.join(',')})` };
    }
    function volani(e) {
      const n = e.v;
      if (jeTyp(n)) return konstr(n, e.a.map(V));
      if (fce.has(n)) {
        let kand = fce.get(n);
        const at = e.a.map((x) =>
          x.k == 'n' && /^sampler/.test((najdi(x.v) || glob.get(x.v) || {}).t || '') ? { sm: smpl(x) } : V(x),
        );
        if (kand.length > 1)
          kand = kand.filter((f) => f.p.length == at.length && f.p.every((p, i) => p.t == (at[i].sm || at[i]).t));
        const f = kand[0];
        if (!f || f.p.length != at.length) throw Error('volání ' + n);
        prevFce(f);
        const c = at
          .map((x, i) => {
            const p = f.p[i];
            if (x.sm) return `${x.sm.x},${x.sm.s}`;
            if (x.t != p.t) throw Error(`${n}: ${x.t} místo ${p.t}`);
            if (p.q.out || p.q.inout) {
              if (!/^\w+$/.test(x.c)) throw Error('výstupní parametr ' + x.c);
              return '&' + x.c;
            }
            return x.c;
          })
          .join(',');
        return { t: f.t, c: `${f.w}(${c})` };
      }
      if (/^tex/.test(n)) {
        const s = smpl(e.a[0]),
          a = e.a.slice(1).map(V);
        if (n == 'textureSize') return { t: 'ivec2', c: `vec2<i32>(textureDimensions(${s.x},${a[0].c}))` };
        if (n == 'texelFetch') return { t: 'vec4', c: `textureLoad(${s.x},${a[0].c},${a[1].c})` };
        if (s.t == 'sampler2DShadow') {
          if (n != 'texture') throw Error(n + ' na stínu');
          const p = docas(a[0]);
          return { t: 'float', c: `textureSampleCompareLevel(${s.x},${s.s},${p.c}.xy,${p.c}.z)` };
        }
        if (n == 'texture' && a.length == 1)
          return {
            t: 'vec4',
            c:
              druh == 'v'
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
        sir = () => a.reduce((m, x) => (vek(x.t).n > vek(m).n ? x.t : m), t);
      if (STEJNE.has(n)) return { t, c: `${n}(${a[0].c})` };
      if (POROV[n]) return { t: vt('bool', vek(t).n), c: `(${a[0].c}${POROV[n]}${a[1].c})` };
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
          const s = sir();
          return { t: s, c: `${n}(${roz(a[0], s)},${roz(a[1], s)})` };
        }
        case 'clamp': {
          const s = sir();
          return { t: s, c: `clamp(${a.map((x) => roz(x, s)).join(',')})` };
        }
        case 'step': {
          const s = sir();
          return { t: s, c: `step(${roz(a[0], s)},${roz(a[1], s)})` };
        }
        case 'mod': {
          const s = sir();
          pomoc.add('mod' + vek(s).n);
          return { t: s, c: `mod${vek(s).n}(${a.map((x) => roz(x, s)).join(',')})` };
        }
        case 'smoothstep': {
          const s = sir();
          pomoc.add('sst' + vek(s).n);
          return { t: s, c: `sst${vek(s).n}(${a.map((x) => roz(x, s)).join(',')})` };
        }
        case 'mix':
          if (vek(a[2].t).s == 'bool') return { t, c: `select(${a.map((x) => x.c).join(',')})` };
          return { t, c: `mix(${a[0].c},${a[1].c},${roz(a[2], t)})` };
      }
      throw Error('neznámá funkce ' + n);
    }
    const jmeno = (n) => {
      const l = najdi(n);
      if (l) return { t: l.t, c: l.c };
      if (VEST[n]) {
        vest.add(n);
        return { t: VEST[n][0], c: n };
      }
      const g = glob.get(n);
      if (!g) throw Error('neznámé jméno ' + n);
      pouzG.add(n);
      if (g.q.uniform) return { t: g.t, c: 'U.' + n };
      return { t: g.t, c: n + '_' };
    };
    const slozky = (v) =>
      [...v]
        .map(
          (c) =>
            'xyzw'['xyzw'.includes(c) ? 'xyzw'.indexOf(c) : 'rgba'.includes(c) ? 'rgba'.indexOf(c) : 'stpq'.indexOf(c)],
        )
        .join('');
    function V(e) {
      switch (e.k) {
        case 'f':
          return { t: 'float', c: cis(e.v) };
        case 'i':
          return { t: 'int', c: `${parseInt(e.v)}i` };
        case 'u':
          return { t: 'uint', c: `${parseInt(e.v)}u` };
        case 'b':
          return { t: 'bool', c: e.v };
        case 'n':
          return jmeno(e.v);
        case '.': {
          const x = V(e.e),
            b = vek(x.t);
          if (!b || b.n == 1) throw Error('složka z ' + x.t);
          return { t: vt(b.s, e.v.length), c: `${x.c}.${slozky(e.v)}` };
        }
        case '[]': {
          const x = V(e.e),
            i = V(e.x),
            p = poleT(x.t),
            t = p ? p[0] : mat(x.t) ? 'vec' + mat(x.t) : vt(vek(x.t).s, 1);
          return { t, c: `${x.c}[${i.c}]` };
        }
        case 'un': {
          const x = V(e.e);
          if (mat(x.t)) throw Error('záporná matice');
          return { t: x.t, c: `(${e.o}${x.c})` };
        }
        case 'bin': {
          const a = V(e.a);
          if (e.o == '&&' || e.o == '||') {
            const { r, p } = vetev(e.b);
            if (p.length) {
              const n = 'T' + tmp++;
              vys(`var ${n}=${a.c};if(${e.o == '&&' ? '' : '!'}${n}){${p.join('')}${n}=${r.c};}`);
              return { t: 'bool', c: n };
            }
            return binar(e.o, a, r);
          }
          return binar(e.o, a, V(e.b));
        }
        case '?': {
          const c = V(e.c),
            a = vetev(e.a),
            b = vetev(e.b);
          if (a.r.t != b.r.t) throw Error(`?: ${a.r.t}/${b.r.t}`);
          const t = a.r.t; // volání funkcí a textur se počítá jen ve větvi, která platí
          if (vek(t) && !a.p.length && !b.p.length && !drahy(e.a) && !drahy(e.b))
            return { t, c: `select(${b.r.c},${a.r.c},${c.c})` };
          const n = 'T' + tmp++;
          vys(`var ${n}:${wt(t)};if(${c.c}){${a.p.join('')}${n}=${a.r.c};}else{${b.p.join('')}${n}=${b.r.c};}`);
          return { t, c: n };
        }
        case 'pole':
          return { t: e.t, c: `${wt(e.t)}(${e.a.map((x) => V(x).c).join(',')})` };
        case 'fce':
          return volani(e);
        case '=': {
          prirad(e);
          const a = V(e.a);
          return a;
        }
        case '++':
          throw Error('++ uvnitř výrazu');
        case ',':
          throw Error('čárka uvnitř výrazu');
      }
      throw Error('výraz ' + e.k);
    }
    function prirad(e) {
      let b = V(e.b);
      if (e.o != '=') b = binar(e.o.slice(0, -1), V(e.a), b);
      if (e.a.k == '.' && e.a.v.length > 1) {
        const L = V(e.a.e),
          s = slozky(e.a.v),
          n = 'T' + tmp++;
        if (vek(b.t).n != s.length) throw Error('přiřazení složek');
        vys(`let ${n}=${b.c};`);
        [...s].forEach((c, i) => vys(`${L.c}.${c}=${n}.${'xyzw'[i]};`));
        return;
      }
      const a = V(e.a);
      if (a.t != b.t) throw Error(`${a.t}=${b.t}`);
      vys(`${a.c}=${b.c};`);
    }
    function samo(e) {
      if (e.k == ',') return e.l.forEach(samo);
      if (e.k == '=') return prirad(e);
      if (e.k == '++') {
        vys(V(e.e).c + e.o + ';');
        return;
      }
      const x = V(e);
      vys(e.k == 'fce' && x.t == 'void' ? x.c + ';' : `_=${x.c};`);
    }
    const vBloku = (f) => {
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
        case 'blok': {
          const l = vBloku(() => s.l.forEach(P));
          if (l.length) vys(`{${l.join('')}}`);
          return;
        }
        case 'vyr':
          return samo(s.e);
        case 'slovo':
          vys(s.v + ';');
          return;
        case 'ret':
          vys(s.e ? `return ${V(s.e).c};` : 'return;');
          return;
        case 'dek':
          for (const d of s.d) {
            const x = d.x && V(d.x);
            if (x && x.t != d.t) throw Error(`${d.t} ${d.n}=${x.t}`);
            R[R.length - 1].set(d.n, { t: d.t, c: d.n + '_' });
            vys(`${s.q.const ? 'let' : 'var'} ${d.n}_:${wt(d.t)}${x ? '=' + x.c : ''};`);
          }
          return;
        case 'if': {
          const c = V(s.c),
            a = vBloku(() => P(s.a)),
            b = s.b ? vBloku(() => P(s.b)) : [];
          vys(`if(${c.c}){${a.join('')}}${b.length ? `else{${b.join('')}}` : ''}`);
          return;
        }
        case 'for': {
          const l = vBloku(() => {
            if (s.z) P(s.z);
            const z = O;
            O = [];
            const c = s.c && V(s.c),
              pc = O;
            O = [];
            if (s.u) samo(s.u);
            const u = O;
            O = [];
            R.push(new Map());
            P(s.t);
            R.pop();
            const t = O;
            O = z;
            if (!pc.length && u.length < 2)
              vys(`for(;${c ? c.c : ''};${(u[0] || '').replace(/;$/, '')}){${t.join('')}}`);
            else vys(`loop{${pc.join('')}${c ? `if(!${c.c}){break;}` : ''}${t.join('')}continuing{${u.join('')}}}`);
          });
          const m = l.length == 2 && /^var \w+:[^;]*;$/.test(l[0]) && l[1].startsWith('for(;');
          vys(m ? `for(${l[0]}${l[1].slice(5)}` : `{${l.join('')}}`);
          return;
        }
      }
      throw Error('příkaz ' + s.k);
    }
    const zmenen = (n, x) =>
        !!x &&
        typeof x == 'object' &&
        ((x.k == '=' && koren(x.a) == n) ||
          (x.k == '++' && koren(x.e) == n) ||
          (x.k == 'fce' &&
            fce.has(x.v) &&
            x.a.some(
              (a, i) => koren(a) == n && fce.get(x.v).some((f) => f.p[i] && (f.p[i].q.out || f.p[i].q.inout)),
            )) ||
          Object.values(x).some((y) => (Array.isArray(y) ? y.some((z) => zmenen(n, z)) : zmenen(n, y)))),
      koren = (e) => (e.k == 'n' ? e.v : e.k == '.' || e.k == '[]' ? koren(e.e) : null);
    function prevFce(f) {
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
        if (zmenen(a.n, f.b)) {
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
    const hl = fce.get('main')[0];
    prevFce(hl);
    // hodnoty globálních proměnných
    const gl = new Map();
    for (let zm = true; zm;) {
      zm = false;
      for (const n of [...pouzG]) {
        const g = glob.get(n);
        if (gl.has(n) || g.q.uniform) continue;
        zm = true;
        R = [new Map()];
        O = [];
        const x = g.x && V(g.x);
        if (O.length) throw Error('složitá globální hodnota ' + n);
        gl.set(n, g.q.const ? `const ${n}_:${wt(g.t)}=${x.c};` : `var<private> ${n}_:${wt(g.t)}${x ? '=' + x.c : ''};`);
      }
    }
    const vybrat = (f) => G.filter((g) => pouzG.has(g.n) && f(g));
    return {
      prazdny: !hl.b.l.length,
      funkce: [...hot.values()],
      globalni: G.filter((g) => gl.has(g.n)).map((g) => gl.get(g.n)),
      vest,
      pomoc,
      uni: vybrat((g) => g.q.uniform && !/^sampler/.test(g.t)),
      tex: vybrat((g) => g.q.uniform && /^sampler/.test(g.t)),
      vst: G.filter((g) => g.q.in && pouzG.has(g.n)),
      vys: G.filter((g) => g.q.out && (druh == 'v' || pouzG.has(g.n))),
      glob,
    };
  }

  const POM = {
    mod: (n) => {
      const t = wt(vt('float', n));
      return `fn mod${n}(x:${t},y:${t})->${t}{return x-y*floor(x/y);}`;
    },
    sst: (n) => {
      const t = wt(vt('float', n));
      return `fn sst${n}(a:${t},b:${t},x:${t})->${t}{let t=clamp((x-a)/(b-a),${t}(0.0f),${t}(1.0f));return t*t*(3.0f-2.0f*t);}`;
    },
  };
  const pomocne = (s) => [...s].map((k) => POM[k.slice(0, 3)](+k[3])).join('\n');
  const zarov = (t) => {
    const p = poleT(t);
    if (p) {
      const v = zarov(p[0]);
      if (v[1] % 16) throw Error('pole v uniformech smí být jen z vec4 a mat4');
      return [16, v[1] * p[1]];
    }
    if (t == 'mat4') return [16, 64];
    const v = vek(t);
    if (!v || v.s == 'bool') throw Error('uniform ' + t);
    return [[4, 8, 16, 16][v.n - 1], v.n * 4];
  };
  const VZ = ['', '', '@interpolate(flat) ', '@interpolate(perspective,centroid) '];

  // celý program: dvojice shaderů, rozložení uniformů, textury, vstupy
  return (vs, fs) => {
    const v = preved(vs, 'v'),
      f = preved(fs, 'f');
    // uniformy: nejdřív velké, aby v bloku nevznikaly díry; prvních 32 bajtů patří výřezu
    const jm = new Map();
    for (const u of [...v.uni, ...f.uni]) {
      if (jm.has(u.n) && jm.get(u.n) != u.t) throw Error('uniform ' + u.n);
      jm.set(u.n, u.t);
    }
    const uni = [...jm]
      .map(([n, t]) => ({ n, t, z: zarov(t) }))
      .sort((a, b) => (b.z[1] >= 16 && a.z[1] < 16 ? 1 : a.z[1] >= 16 && b.z[1] < 16 ? -1 : b.z[0] - a.z[0]));
    let vel = 32;
    for (const u of uni) {
      vel = Math.ceil(vel / u.z[0]) * u.z[0];
      u.o = vel;
      vel += u.z[1];
    }
    vel = Math.ceil(vel / 16) * 16;
    const tx = new Map();
    for (const [s, m] of [
      [v, 1],
      [f, 2],
    ])
      for (const x of s.tex) {
        const q = tx.get(x.n) || { n: x.n, stin: x.t == 'sampler2DShadow', vid: 0 };
        q.vid |= m;
        tx.set(x.n, q);
      }
    const tex = [...tx.values()];
    tex.forEach((x, i) => (x.b = i * 2));
    const blok = `struct Uni{VYR:vec4<f32>,ROZ:vec4<f32>,${uni.map((u) => `@align(${u.z[0]}) ${u.n}:${wt(u.t)}`).join(',')}}\n@group(0)@binding(0) var<uniform> U:Uni;\n`,
      hlav = (s) =>
        `diagnostic(off,derivative_uniformity);\n` +
        blok +
        s.tex
          .map((x) => {
            const b = tx.get(x.n).b;
            return `@group(1)@binding(${b}) var ${x.n}_t:${wt(x.t)};@group(1)@binding(${b + 1}) var ${x.n}_s:${x.t == 'sampler2D' ? 'sampler' : 'sampler_comparison'};`;
          })
          .join('\n') +
        '\n' +
        pomocne(s.pomoc) +
        '\n' +
        s.globalni.join('\n') +
        '\n';
    // co vertex shader posílá dál a fragment shader čte; matice jde po sloupcích
    let loc = 0;
    const pr = [];
    for (const g of f.vst) {
      const w = v.vys.find((x) => x.n == g.n);
      if (!w || w.t != g.t) throw Error('vstup ' + g.n);
      if (!v.globalni.some((x) => x.startsWith(`var<private> ${g.n}_:`)))
        v.globalni.push(`var<private> ${g.n}_:${wt(g.t)};`);
      const m = mat(g.t),
        z = VZ[g.q.flat || (!m && vek(g.t).s != 'float') ? 2 : g.q.centroid ? 3 : 0];
      for (let k = 0; k < (m || 1); k++)
        pr.push({
          n: g.n,
          ps: m ? `${g.n}_[${k}]` : g.n + '_',
          j: `V${loc}`,
          d: `@location(${loc++}) ${z}V${loc - 1}:${wt(m ? 'vec' + m : g.t)}`,
        });
    }
    const body = v.vest.has('gl_PointSize');
    if (body) {
      pr.push({ ps: 'gl_PointCoord', j: 'BOD', d: `@location(${loc++}) BOD:vec2<f32>` });
    }
    const vg = ['gl_Position', 'gl_PointSize', 'gl_VertexID', 'gl_InstanceID']
      .filter((x) => v.vest.has(x) || x == 'gl_Position')
      .map((x) => `var<private> ${x}:${wt(VEST[x][0])};`)
      .join('');
    const VS =
      hlav(v) +
      vg +
      (body ? 'var<private> gl_PointCoord:vec2<f32>;' : '') +
      '\n' +
      v.funkce.join('\n') +
      `\nstruct Vys{@builtin(position) POL:vec4<f32>,${pr.map((x) => x.d).join(',')}}\n@vertex fn vs(@builtin(vertex_index) VI:u32,@builtin(instance_index) II:u32${v.vst.map((a) => `,@location(${a.q.loc}) A${a.q.loc}:${wt(a.t)}`).join('')})->Vys{${v.vest.has('gl_VertexID') ? 'gl_VertexID=i32(VI);' : ''}${v.vest.has('gl_InstanceID') ? 'gl_InstanceID=i32(II);' : ''}${v.vst.map((a) => `${a.n}_=A${a.q.loc};`).join('')}main_();var p=gl_Position;` +
      // osa y se otáčí, aby řádek 0 textury byl dole jako v OpenGL; hloubka z -1..1 na 0..1
      (body
        ? `let r=array<vec2<f32>,6>(vec2<f32>(0,0),vec2<f32>(1,0),vec2<f32>(0,1),vec2<f32>(0,1),vec2<f32>(1,0),vec2<f32>(1,1));let k=r[VI];gl_PointCoord=k;p=vec4<f32>(p.xy+vec2<f32>(k.x-.5f,.5f-k.y)*2.0f*gl_PointSize/U.ROZ.xy*p.w,p.zw);`
        : '') +
      `p=vec4<f32>(p.xy*U.VYR.xy+p.w*U.VYR.zw,(p.z+p.w)*.5f,p.w);p.y=-p.y;var o:Vys;o.POL=p;${pr.map((x) => `o.${x.j}=${x.ps};`).join('')}return o;}`;
    const vy = f.vys.map((g, i) => ({ n: g.n, t: g.t, l: g.q.loc ?? 0 })),
      hl = f.vest.has('gl_FragDepth');
    let FS = null;
    if (!f.prazdny) {
      const fv = pr.filter((x) => x.j != 'BOD' || f.vest.has('gl_PointCoord')),
        fg = ['gl_FragCoord', 'gl_PointCoord', 'gl_FrontFacing', 'gl_FragDepth']
          .filter((x) => f.vest.has(x))
          .map((x) => `var<private> ${x}:${wt(VEST[x][0])};`)
          .join('');
      FS =
        hlav(f) +
        fg +
        '\n' +
        f.funkce.join('\n') +
        `\nstruct Barvy{${vy.map((x) => `@location(${x.l}) ${x.n}_:${wt(x.t)}`).join(',')}${hl ? ',@builtin(frag_depth) HL:f32' : ''}}\n@fragment fn fs(@builtin(position) POL:vec4<f32>,@builtin(front_facing) CEL:bool${fv.map((x) => ',' + x.d).join('')})->Barvy{${f.vest.has('gl_FragCoord') ? 'gl_FragCoord=POL;' : ''}${f.vest.has('gl_FrontFacing') ? 'gl_FrontFacing=CEL;' : ''}${fv.map((x) => `${x.ps}=${x.j};`).join('')}main_();var o:Barvy;${vy.map((x) => `o.${x.n}_=${x.n}_;`).join('')}${hl ? 'o.HL=gl_FragDepth;' : ''}return o;}`;
    }
    return {
      vs: VS,
      fs: FS,
      uni,
      vel,
      tex,
      vst: v.vst.map((a) => ({ n: a.n, l: a.q.loc, t: a.t })),
      vys: vy.map((x) => x.l),
      body,
    };
  };
})();
