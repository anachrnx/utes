// překlad jen odstartuje, na výsledek se čeká až při prvním použití: shadery se tak překládají souběžně
gl.getExtension('KHR_parallel_shader_compile');
const PROGRAMY = [];
const prog = (v, f, jm) => {
  const p = gl.createProgram(),
    S_ = [];
  for (const [t, s] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ]) {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    S_.push(o);
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  const hotovo = () => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      console.error(jm, gl.getProgramInfoLog(p), ...S_.map((o) => gl.getShaderInfoLog(o)));
    const U = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i);
      U[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, s: -1 };
    }
    gl.useProgram(p);
    for (const k in U)
      if ([gl.SAMPLER_2D, gl.SAMPLER_2D_SHADOW].includes(U[k].t)) {
        U[k].s = j;
        gl.uniform1i(U[k].l, j++);
      }
    return { p, U }.U;
  };
  let U_ = null;
  const o = {
    p,
    get U() {
      return U_ || (U_ = hotovo());
    },
  };
  PROGRAMY.push(o);
  return o;
};
// programy pro vzácné věci se dokončí předem, jeden za snímek, až je grafika hotová; první použití pak neškubne
const PKO = gl.getExtension('KHR_parallel_shader_compile'),
  PREDEM = [],
  predem = () => {
    const p = PREDEM[0];
    if (p && (!PKO || gl.getProgramParameter(p.p, PKO.COMPLETION_STATUS_KHR))) {
      PREDEM.shift();
      p.U;
    }
  };
let ted = null;
const jed = (p) => {
    p.U;
    ted = p;
    gl.useProgram(p.p);
  },
  un = (o) => {
    for (const k in o) {
      const u = ted.U[k];
      if (!u) continue;
      const v = o[k];
      if (u.s >= 0) {
        gl.activeTexture(gl.TEXTURE0 + u.s);
        gl.bindTexture(gl.TEXTURE_2D, v);
      } else if (u.t == gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v);
      else if (u.t == gl.FLOAT_VEC4) gl.uniform4fv(u.l, v);
      else if (u.t == gl.FLOAT_VEC3) gl.uniform3fv(u.l, v);
      else if (u.t == gl.FLOAT_VEC2) gl.uniform2fv(u.l, v);
      else if (u.t == gl.INT) gl.uniform1i(u.l, v);
      else gl.uniform1f(u.l, v);
    }
  };
const tex = (w, h, i, f, t, o = {}) => {
  const x = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, x);
  gl.texStorage2D(gl.TEXTURE_2D, o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, i, w, h);
  const m = o.near ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : m);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m);
  const r = o.opak ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
  if (o.stin) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }
  if (o.an && AN) gl.texParameterf(gl.TEXTURE_2D, AN.TEXTURE_MAX_ANISOTROPY_EXT, o.an);
  return x;
};
const fbo = (c, d) => {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0);
  if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
  return f;
};
// společné hodnoty (světlo, voda, stíny) dostane program jednou za snímek, textury při každém přepnutí
let SNIM = 0;
const TX = ['uSB', 'uSR', 'uSD', 'uKT', 'uHl', 'uPa', 'uDet'],
  sada = (p, s, o) => {
    jed(p);
    if (p.sn !== SNIM) {
      p.sn = SNIM;
      un(s);
    } else
      for (const k of TX)
        if (s[k] && p.U[k]) {
          const u = p.U[k];
          gl.activeTexture(gl.TEXTURE0 + u.s);
          gl.bindTexture(gl.TEXTURE_2D, s[k]);
        }
    un(o);
  };
const prazdne = gl.createVertexArray(),
  plocha = () => {
    gl.bindVertexArray(prazdne);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
const VQ = `#version 300 es
out vec2 q;
void main(){
  q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(q*2.-1.,1.,1.);
}`;
const b64 = (u) => u; // data už rozbalila stránka (scripts/pack.mjs)
function sit(u8) {
  const d = new DataView(u8.buffer, u8.byteOffset),
    n = d.getUint32(0, true),
    m = d.getUint32(4, true),
    mer = d.getFloat32(8, true),
    ib = d.getUint32(12, true);
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, u8.subarray(20, 20 + n * 20), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.UNSIGNED_SHORT, true, 20, 6);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.BYTE, true, 20, 8);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_SHORT, true, 20, 12);
  const e = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u8.subarray(20 + n * 20), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
    va,
    m,
    b,
    cpu: { u8, n, m, ib },
    vid: d.getUint32(16, true),
    mer,
    t: ib == 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
  };
}
// zjednodušený tvar: vrcholy v jedné buňce se slijí do toho, který je nejblíž jejich středu. Barvu nese obraz, tvar jen určuje, kam patří
function zjednodus(s, bun) {
  const { u8, n, m, ib } = s.cpu,
    k = u8.slice(20),
    P = new Int16Array(k.buffer, 0, n * 10),
    I = ib == 2 ? new Uint16Array(k.buffer, n * 20, m) : new Uint32Array(k.buffer, n * 20, m),
    q = s.mer / 32767 / bun,
    H = 1 << 20,
    hl = new Int32Array(H).fill(-1),
    dal = [],
    kl = [],
    bu = new Int32Array(n),
    S = [];
  for (let i = 0; i < n; i++) {
    const x = P[i * 10] * q,
      y = P[i * 10 + 1] * q,
      z = P[i * 10 + 2] * q,
      K = (Math.floor(x) + 2048) * 16777216 + (Math.floor(y) + 2048) * 4096 + Math.floor(z) + 2048,
      h =
        (Math.imul(Math.floor(x), 73856093) ^ Math.imul(Math.floor(y), 19349663) ^ Math.imul(Math.floor(z), 83492791)) &
        (H - 1);
    let j = hl[h];
    while (j >= 0 && kl[j] != K) j = dal[j];
    if (j < 0) {
      j = kl.length;
      kl.push(K);
      dal.push(hl[h]);
      hl[h] = j;
      S.push(0, 0, 0, 0);
    }
    bu[i] = j;
    S[j * 4] += x;
    S[j * 4 + 1] += y;
    S[j * 4 + 2] += z;
    S[j * 4 + 3]++;
  }
  const r = new Int32Array(kl.length),
    rd = new Float32Array(kl.length).fill(1e9);
  for (let i = 0; i < n; i++) {
    const j = bu[i],
      c = S[j * 4 + 3],
      d = Math.hypot(
        P[i * 10] * q - S[j * 4] / c,
        P[i * 10 + 1] * q - S[j * 4 + 1] / c,
        P[i * 10 + 2] * q - S[j * 4 + 2] / c,
      );
    if (d < rd[j]) {
      rd[j] = d;
      r[j] = i;
    }
  }
  const V = [],
    I2 = [],
    nv = new Int32Array(kl.length).fill(-1),
    M = s.vid || m,
    c = (j) => {
      if (nv[j] < 0) {
        nv[j] = V.length / 3;
        V.push(P[r[j] * 10], P[r[j] * 10 + 1], P[r[j] * 10 + 2]);
      }
      return nv[j];
    };
  for (let i = 0; i < M; i += 3) {
    const a = bu[I[i]],
      e = bu[I[i + 1]],
      f = bu[I[i + 2]];
    if (a != e && e != f && a != f) I2.push(c(a), c(e), c(f));
  }
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(V), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I2), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  s.cpu = null;
  return (s.jd = { va, m: I2.length, t: gl.UNSIGNED_INT, mer: s.mer });
}
const kresliDil = (s, n, i, z) => {
  const t = Math.floor(n / 3),
    o = Math.floor((t * i) / z) * 3,
    k = Math.floor((t * (i + 1)) / z) * 3;
  gl.bindVertexArray(s.va);
  gl.drawElements(gl.TRIANGLES, k - o, s.t, o * (s.t == gl.UNSIGNED_SHORT ? 2 : 4));
};
const kresli = (s, n) => {
  gl.bindVertexArray(s.va);
  gl.drawElements(gl.TRIANGLES, n || s.m, s.t, 0);
};
const KORAL = sit(b64(DATA.koral)),
  UTES = DATA.utes.map((d, i) => ({ ...sit(b64(d)), y1: i ? 56 - i * 38.7 + 3 : 80, y0: 56 - (i + 1) * 38.7 - 3 })),
  TV = Object.fromEntries(Object.entries(DATA.tv).map(([k, v]) => [k, sit(b64(v))])),
  STENA = sit(b64(DATA.stena)),
  DALKA = sit(b64(DATA.dalka));
const obr = (id, srgb) => {
  const im = document.getElementById(id),
    x = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, x);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (AN) gl.texParameterf(gl.TEXTURE_2D, AN.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return x;
};
