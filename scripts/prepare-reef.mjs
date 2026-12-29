// připraví korál a útes: sítě, zapečené stínění, uloží data/*.bin
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import fs from 'fs';
import os from 'os';
import { glb } from './glb.mjs';
import { sum, bunky, utes } from './noise.mjs';
import { bvh, zasah } from './bvh.mjs';
import { SITES_FILE, meshPath } from './assets.mjs';
import { SDF, SITE } from './shapes.mjs';
const JADER = Math.max(2, os.cpus().length - 2),
  SDILE = (x) => {
    const s = new SharedArrayBuffer(x.byteLength),
      y = new x.constructor(s);
    y.set(x);
    return y;
  };
const vlakna = (d) =>
  Promise.all(
    [...Array(JADER)].map(
      (_, i) =>
        new Promise((ok, no) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { ...d, i, n: JADER } });
          w.on('message', ok);
          w.on('error', no);
        }),
    ),
  );
if (!isMainThread) {
  const W = workerData;
  if (W.typ == 'tvar') {
    const { x0, y0, z0, h, nx, ny, nz, F, lv, i, n } = W,
      q = SDF[lv];
    for (let k = i; k < nz; k += n)
      for (let j = 0; j < ny; j++)
        for (let a = 0; a < nx; a++) F[(k * ny + j) * nx + a] = q.f(x0 + a * h, y0 + j * h, z0 + k * h);
    parentPort.postMessage(1);
  }
  if (W.typ == 'pole') {
    const { x0, y0, z0, h, nx, ny, nz, F, lv, i, n } = W;
    for (let k = i; k < nz; k += n)
      for (let j = 0; j < ny; j++)
        for (let a = 0; a < nx; a++) {
          const x = x0 + a * h,
            y = y0 + j * h,
            z = z0 + k * h;
          let zq = z;
          // střední stěna za pravým okrajem blízkého útesu (x > 56) plynule uhýbá dozadu do oparu
          if (lv == 3 && x > 56) {
            const dx = x - 56,
              t = dx / 60,
              s = Math.min(1, dx / 18),
              sm = s * s * (3 - 2 * s),
              wave =
                (sum(y * 0.012 + 7, x * 0.011 + 3, 2.3) * 20 + sum(y * 0.028 + 11, x * 0.025, 4.7) * 8) * sm;
            zq = z + dx * 3.4 + t * t * 80 - wave;
          }
          F[(k * ny + j) * nx + a] =
            utes(x, y, zq, lv) +
            (lv == 3
              ? 2.2 * Math.min(1, Math.max(0, (z + 84) / 16))
              : lv == 2
                ? 9 * Math.min(1, Math.max(0, (z + 360) / 40))
                : 0);
        }
    parentPort.postMessage(1);
  }
  if (W.typ == 'ao') {
    const { P, N, B, O, i, n, pap, R, eps } = W;
    let s = i * 7919 + 1;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const c = N.length / 3;
    for (let v = i; v < c; v += n) {
      const nx = N[v * 3],
        ny = N[v * 3 + 1],
        nz = N[v * 3 + 2];
      const sg = nz >= 0 ? 1 : -1,
        a = -1 / (sg + nz),
        b = nx * ny * a,
        t = [1 + sg * nx * nx * a, sg * b, -sg * nx],
        u = [b, sg + ny * ny * a, -ny];
      let o = 0,
        bx = 0,
        by = 0,
        bz = 0;
      const j0 = r(),
        j1 = r();
      for (let k = 0; k < pap; k++) {
        const e = (k + 0.5) / pap,
          f = 6.2831853 * ((k * 0.61803399 + j0) % 1),
          q = Math.sqrt((e + j1 / pap) % 1),
          z = Math.sqrt(1 - q * q),
          x = q * Math.cos(f),
          y = q * Math.sin(f);
        const dx = t[0] * x + u[0] * y + nx * z,
          dy = t[1] * x + u[1] * y + ny * z,
          dz = t[2] * x + u[2] * y + nz * z;
        const d = zasah(B, P[v * 3] + nx * eps, P[v * 3 + 1] + ny * eps, P[v * 3 + 2] + nz * eps, dx, dy, dz, R);
        const vis = d >= R ? 1 : Math.pow(d / R, 1.5) * 0.55;
        o += vis;
        bx += dx * vis;
        by += dy * vis;
        bz += dz * vis;
      }
      const l = Math.hypot(bx, by, bz) || 1;
      O[v * 4] = o / pap;
      O[v * 4 + 1] = bx / l;
      O[v * 4 + 2] = by / l;
      O[v * 4 + 3] = bz / l;
    }
    parentPort.postMessage(1);
  }
} else {
  const t0 = Date.now(),
    cas = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', s);
  fs.mkdirSync('data', { recursive: true });
  // ---- síť z pole vzdáleností (surface nets)
  async function sit(x0, x1, y0, y1, z0, z1, h, lv, klip) {
    const nx = Math.ceil((x1 - x0) / h) + 1,
      ny = Math.ceil((y1 - y0) / h) + 1,
      nz = Math.ceil((z1 - z0) / h) + 1;
    const F = new Float32Array(new SharedArrayBuffer(nx * ny * nz * 4));
    await vlakna({ typ: typeof lv == 'string' ? 'tvar' : 'pole', x0, y0, z0, h, nx, ny, nz, F, lv });
    const id = new Int32Array(nx * ny * nz).fill(-1),
      P = [],
      I = [],
      at = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let m = 0,
            sx = 0,
            sy = 0,
            sz = 0,
            c = 0;
          const f = [];
          for (let q = 0; q < 8; q++) {
            f[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
            if (f[q] < 0) m |= 1 << q;
          }
          if (!m || m == 255) continue;
          for (let a = 0; a < 8; a++)
            for (const b of [1, 2, 4])
              if (!(a & b) && ((m >> a) & 1) != ((m >> (a | b)) & 1)) {
                const t = f[a] / (f[a] - f[a | b]);
                sx += (a & 1) + (b == 1 ? t : 0);
                sy += ((a >> 1) & 1) + (b == 2 ? t : 0);
                sz += (a >> 2) + (b == 4 ? t : 0);
                c++;
              }
          id[at(i, j, k)] = P.length / 3;
          P.push(x0 + (i + sx / c) * h, y0 + (j + sy / c) * h, z0 + (k + sz / c) * h);
        }
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const s = F[at(i, j, k)] < 0;
          const q = (a, b, c, d, f) => {
            if (a < 0 || b < 0 || c < 0 || d < 0) return;
            f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
          };
          if (s != F[at(i + 1, j, k)] < 0)
            q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
          if (s != F[at(i, j + 1, k)] < 0)
            q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
          if (s != F[at(i, j, k + 1)] < 0)
            q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
        }
    return cisti(new Float32Array(P), new Uint32Array(I), klip);
  }
  function cisti(P, I, klip) {
    {
      const n = P.length / 3,
        o = new Int32Array(n).map((_, i) => i),
        f = (x) => {
          while (o[x] != x) {
            o[x] = o[o[x]];
            x = o[x];
          }
          return x;
        };
      for (let t = 0; t < I.length; t += 3) {
        const a = f(I[t]),
          b = f(I[t + 1]),
          c = f(I[t + 2]);
        o[b] = a;
        o[f(c)] = a;
      }
      const c = new Int32Array(n);
      for (let i = 0; i < n; i++) c[f(i)]++;
      let m = 0;
      for (let i = 0; i < n; i++) if (c[i] > c[m]) m = i;
      const Q = [];
      for (let t = 0; t < I.length; t += 3) if (f(I[t]) == m) Q.push(I[t], I[t + 1], I[t + 2]);
      I = Q;
    }
    const J = [];
    for (let t = 0; t < I.length; t += 3) {
      const g = [0, 1, 2].map((k) => (P[I[t] * 3 + k] + P[I[t + 1] * 3 + k] + P[I[t + 2] * 3 + k]) / 3);
      if (!klip || klip(...g)) J.push(I[t], I[t + 1], I[t + 2]);
    }
    const m = new Int32Array(P.length / 3).fill(-1),
      Q = [];
    let n = 0;
    for (let i = 0; i < J.length; i++) {
      const v = J[i];
      if (m[v] < 0) {
        m[v] = n++;
        Q.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      }
      J[i] = m[v];
    }
    return { P: SDILE(new Float32Array(Q)), I: new Uint32Array(J) };
  }
  function normaly(P, I) {
    const N = new Float32Array(P.length);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3,
        b = I[t + 1] * 3,
        c = I[t + 2] * 3,
        u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]],
        v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]],
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k];
    }
    for (let i = 0; i < N.length; i += 3) {
      const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
      N[i] /= l;
      N[i + 1] /= l;
      N[i + 2] /= l;
    }
    return SDILE(N);
  }
  async function ao(M, B, pap, R, eps) {
    const O = new Float32Array(new SharedArrayBuffer((M.P.length / 3) * 16));
    await vlakna({ typ: 'ao', P: M.P, N: M.N, B, O, pap, R, eps });
    M.O = O;
  }
  // ---- korál ze skenu: pryč s podstavcem, převést na cm, otočit čistou stranou k divákovi
  const g = glb('scans/acropora_secale_usnm268.glb');
  const REZ = -0.0425,
    uh = 2.75 + Math.PI * 0,
    ca = Math.cos(uh),
    sa = Math.sin(uh);
  const K = {};
  {
    const n = g.P.length / 3,
      Q = new Float32Array(n * 3),
      NN = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = (g.P[i * 3] + 0.012) * 100,
        y = (g.P[i * 3 + 1] - REZ) * 100 - 2.2,
        z = (g.P[i * 3 + 2] + 0.01) * 100;
      Q[i * 3] = x * ca + z * sa;
      Q[i * 3 + 1] = y;
      Q[i * 3 + 2] = -x * sa + z * ca;
      const a = g.N[i * 3],
        c = g.N[i * 3 + 2];
      NN[i * 3] = a * ca + c * sa;
      NN[i * 3 + 1] = g.N[i * 3 + 1];
      NN[i * 3 + 2] = -a * sa + c * ca;
    }
    const J = [];
    for (let t = 0; t < g.I.length; t += 3)
      if (Math.max(Q[g.I[t] * 3 + 1], Q[g.I[t + 1] * 3 + 1], Q[g.I[t + 2] * 3 + 1]) > -2.1)
        J.push(g.I[t], g.I[t + 1], g.I[t + 2]);
    const m = new Int32Array(n).fill(-1),
      p = [],
      nn = [],
      uv = [];
    let c = 0;
    for (let i = 0; i < J.length; i++) {
      const v = J[i];
      if (m[v] < 0) {
        m[v] = c++;
        p.push(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]);
        nn.push(NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]);
        uv.push(g.U[v * 2], g.U[v * 2 + 1]);
      }
      J[i] = m[v];
    }
    K.P = SDILE(new Float32Array(p));
    K.N = SDILE(new Float32Array(nn));
    K.U = new Float32Array(uv);
    K.I = new Uint32Array(J);
  }
  {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < K.P.length; i++) {
      b[i % 3] = Math.min(b[i % 3], K.P[i]);
      b[(i % 3) + 3] = Math.max(b[(i % 3) + 3], K.P[i]);
    }
    cas('korál ' + K.I.length / 3 + ' trojúhelníků, ' + K.P.length / 3 + ' bodů, rozměr ' + b.map((x) => x.toFixed(1)));
  }
  // jak blízko špičky větve: kolik okolí leží dál od středu
  {
    const n = K.P.length / 3,
      h = 1.1,
      H = new Map(),
      key = (a, b, c) => (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    for (let i = 0; i < n; i++) {
      const k = key(Math.floor(K.P[i * 3] / h), Math.floor(K.P[i * 3 + 1] / h), Math.floor(K.P[i * 3 + 2] / h));
      (H.get(k) || H.set(k, []).get(k)).push(i);
    }
    K.S = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = K.P[i * 3],
        y = K.P[i * 3 + 1],
        z = K.P[i * 3 + 2];
      let d = [x, y + 3.5, z];
      const l = Math.hypot(...d);
      d = d.map((q) => q / l);
      let a = 0,
        b = 0;
      const X = Math.floor(x / h),
        Y = Math.floor(y / h),
        Z = Math.floor(z / h);
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++)
          for (let w = -1; w < 2; w++)
            for (const j of H.get(key(X + u, Y + v, Z + w)) || []) {
              const e = K.P[j * 3] - x,
                f = K.P[j * 3 + 1] - y,
                q = K.P[j * 3 + 2] - z,
                r = e * e + f * f + q * q;
              if (r > h * h) continue;
              b++;
              const s = e * d[0] + f * d[1] + q * d[2];
              if (s > 0) a += 1;
            }
      K.S[i] = b > 4 ? Math.max(0, 1 - (2.1 * a) / b) : 0;
    }
  }
  {
    const n = K.S.length;
    let A0 = K.S;
    for (let it = 0; it < 7; it++) {
      const s = new Float32Array(n),
        c = new Float32Array(n);
      for (let t = 0; t < K.I.length; t += 3) {
        const a = K.I[t],
          b = K.I[t + 1],
          d = K.I[t + 2],
          m = A0[a] + A0[b] + A0[d];
        for (const q of [a, b, d]) {
          s[q] += m;
          c[q] += 3;
        }
      }
      A0 = A0.map((v, i) => (c[i] ? v * 0.35 + (0.65 * s[i]) / c[i] : v));
    }
    K.S = A0;
  }
  cas('špičky větví');
  const A = await sit(-72, 66, -176, 56, -70, 38, 0.7, 9);
  A.N = normaly(A.P, A.I);
  cas('blízký útes ' + A.I.length / 3 + ' trojúhelníků, ' + A.P.length / 3 + ' bodů');
  const D = await sit(-150, 180, -260, 190, -330, 80, 3.6, 3, (x, y, z) => z < -50 || z > 28 || x > 54);
  D.N = normaly(D.P, D.I);
  cas('střední stěna ' + D.I.length / 3);
  const E = await sit(-420, 420, -640, 480, -1700, -255, 15, 2, (x, y, z) => z < -280);
  E.N = normaly(E.P, E.I);
  cas('daleká stěna ' + E.I.length / 3);
  const slouc = (...M) => {
    const P = [],
      I = [];
    let o = 0;
    const np = M.reduce((s, m) => s + m.P.length, 0),
      ni = M.reduce((s, m) => s + m.I.length, 0),
      p = new Float32Array(np),
      q = new Uint32Array(ni);
    let a = 0,
      b = 0;
    for (const m of M) {
      p.set(m.P, a);
      for (let i = 0; i < m.I.length; i++) q[b + i] = m.I[i] + a / 3;
      a += m.P.length;
      b += m.I.length;
    }
    return [p, q];
  };
  const sd = (B) => ({ N: SDILE(B.N), D: SDILE(B.D), V: SDILE(B.V) });
  const B1 = sd(bvh(...slouc(K, A)));
  cas('strom');
  await ao(K, B1, 160, 22, 0.03);
  cas('stínění korálu');
  await ao(A, B1, 72, 26, 0.08);
  cas('stínění útesu');
  const B2 = sd(bvh(...slouc(A, D, E)));
  await ao(D, B2, 48, 90, 0.5);
  await ao(E, B2, 32, 320, 2);
  cas('stínění dálky');
  // ---- uložení
  // trojúhelníky, které může kamera vidět, napřed; zbytek slouží jen stínům
  function viditNapred(M) {
    const a = [],
      b = [];
    for (let t = 0; t < M.I.length; t += 3) {
      let v = false;
      for (let k = 0; k < 3 && !v; k++) {
        const i = M.I[t + k] * 3;
        for (let e = 0; e < 27; e++) {
          const ex = [-4, -21, 13][e % 3],
            ey = 18 - Math.floor(e / 3) * 17;
          const x = M.P[i] - ex,
            y = M.P[i + 1] - ey,
            z = 79 - M.P[i + 2],
            q = Math.abs(x + (ex + 5.5) * 0 + (z * (ex + 5.5)) / 79) / z,
            w = Math.abs(y + z * 0.032) / z;
          if (
            z > 6 &&
            ((q < 0.66 && w < 0.32) || (q < 0.37 && w < 0.62)) &&
            (-x * M.N[i] - y * M.N[i + 1] + z * M.N[i + 2]) / Math.hypot(x, y, z) > -0.35
          ) {
            v = true;
            break;
          }
        }
      }
      (v ? a : b).push(M.I[t], M.I[t + 1], M.I[t + 2]);
    }
    M.vid = a.length;
    const I = new Uint32Array(M.I.length);
    I.set(a);
    I.set(b, a.length);
    M.I = I;
    console.log('viditelných', ((a.length / M.I.length) * 100).toFixed(0) + ' %');
  }
  const I16 = (v, m) => Math.max(-32767, Math.min(32767, Math.round((v / m) * 32767))),
    oct = (x, y, z) => {
      const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
      x /= s;
      y /= s;
      z /= s;
      if (z < 0) {
        const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1),
          b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1);
        x = a;
        y = b;
      }
      return [Math.round(x * 127), Math.round(y * 127)];
    };
  function uloz(jm, M, mer, extra) {
    const n = M.P.length / 3,
      vb = Buffer.alloc(n * 20);
    for (let i = 0; i < n; i++) {
      const o = i * 20;
      for (let k = 0; k < 3; k++) vb.writeInt16LE(I16(M.P[i * 3 + k], mer), o + k * 2);
      vb.writeUInt16LE(Math.round(Math.min(1, M.O[i * 4]) * 65535), o + 6);
      const a = oct(M.N[i * 3], M.N[i * 3 + 1], M.N[i * 3 + 2]),
        b = oct(M.O[i * 4 + 1], M.O[i * 4 + 2], M.O[i * 4 + 3]);
      vb.writeInt8(a[0], o + 8);
      vb.writeInt8(a[1], o + 9);
      vb.writeInt8(b[0], o + 10);
      vb.writeInt8(b[1], o + 11);
      const e = extra(i);
      for (let k = 0; k < 4; k++) vb.writeUInt16LE(Math.round(Math.max(0, Math.min(1, e[k])) * 65535), o + 12 + k * 2);
    }
    const ib = n < 65536 ? Buffer.from(new Uint16Array(M.I).buffer) : Buffer.from(M.I.buffer, 0, M.I.length * 4);
    const h = Buffer.alloc(20);
    h.writeUInt32LE(M.vid || M.I.length, 16);
    h.writeUInt32LE(n, 0);
    h.writeUInt32LE(M.I.length, 4);
    h.writeFloatLE(mer, 8);
    h.writeUInt32LE(n < 65536 ? 2 : 4, 12);
    fs.writeFileSync(meshPath(jm), Buffer.concat([h, vb, ib]));
    console.log(jm, ((20 + vb.length + ib.length) / 1e6).toFixed(2) + ' MB');
  }
  viditNapred(A);
  viditNapred(D);
  uloz('koral', K, 40, (i) => [K.U[i * 2], K.U[i * 2 + 1], K.S[i], 0]);
  const pokryv = (M) => (i) => {
    const x = M.P[i * 3],
      y = M.P[i * 3 + 1],
      z = M.P[i * 3 + 2];
    return [
      0.5 + sum(x * 0.07, y * 0.07, z * 0.07 + 3) * 0.9,
      0.5 + sum(x * 0.16 + 9, y * 0.16, z * 0.16) * 0.9,
      0.5 + sum(x * 0.05, y * 0.05 + 21, z * 0.05) * 0.9,
      Math.min(1, Math.max(0, 1 - bunky(x * 0.21 + 3, y * 0.21, z * 0.21)[0] * 1.9)),
    ];
  };
  const cast = (M, I) => {
    const m = new Map(),
      p = [],
      n = [],
      o = [],
      J = new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) {
      const v = I[i];
      let k = m.get(v);
      if (k === undefined) {
        k = m.size;
        m.set(v, k);
        p.push(M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]);
        n.push(M.N[v * 3], M.N[v * 3 + 1], M.N[v * 3 + 2]);
        o.push(M.O[v * 4], M.O[v * 4 + 1], M.O[v * 4 + 2], M.O[v * 4 + 3]);
      }
      J[i] = k;
    }
    return { P: new Float32Array(p), N: new Float32Array(n), O: new Float32Array(o), I: J };
  };
  for (let d = 0; d < 6; d++) {
    const a = [],
      b = [];
    for (let t = 0; t < A.I.length; t += 3) {
      const y = (A.P[A.I[t] * 3 + 1] + A.P[A.I[t + 1] * 3 + 1] + A.P[A.I[t + 2] * 3 + 1]) / 3,
        k = Math.max(0, Math.min(5, Math.floor((56 - y) / 38.7)));
      if (k == d) (t < A.vid ? a : b).push(A.I[t], A.I[t + 1], A.I[t + 2]);
    }
    const M = cast(A, a.concat(b));
    M.vid = a.length;
    uloz('utes' + d, M, 180, pokryv(M));
  }
  {
    const x0 = -72,
      y0 = -176,
      z0 = -72,
      h = 4,
      nx = 36,
      ny = 59,
      nz = 30,
      F = Buffer.alloc(nx * ny * nz);
    let q = 0;
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++)
          F.writeInt8(Math.max(-127, Math.min(127, Math.round(utes(x0 + i * h, y0 + j * h, z0 + k * h, 2) * 4))), q++);
    fs.writeFileSync(meshPath('mriz'), F);
  }
  const TV = {};
  for (const jm in SDF) {
    const q = SDF[jm],
      M = await sit(...q.m, q.h, jm);
    M.N = normaly(M.P, M.I);
    const pd = M.P.length / 3;
    await ao(M, sd(bvh(M.P, M.I)), 64, 9, 0.05);
    M.vid = M.I.length;
    uloz(jm, M, 16, (i) => q.e(M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]));
    console.log(jm, pd, 'bodů', M.I.length / 3, 'troj.');
  }
  for (const jm in SITE) {
    const s = SITE[jm](),
      M = { P: SDILE(new Float32Array(s.P)), N: SDILE(new Float32Array(s.N)), I: new Uint32Array(s.I) };
    await ao(M, sd(bvh(M.P, M.I)), 48, 6, 0.06);
    M.vid = M.I.length;
    uloz(jm, M, 32, (i) => s.E.slice(i * 4, i * 4 + 4));
    console.log(jm, M.P.length / 3, 'bodů', M.I.length / 3, 'troj.');
  }
  cas('tvary korálů');
  // místa, kde časem vyroste korál: paprsek od diváka na stěnu
  {
    let s = 2027;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
      BA = sd(bvh(A.P, A.I)),
      M = [],
      zas = (x, y) => {
        const o = [-4, y + 4, 79],
          d = [x * 1 - -4, -4 + 0, -79],
          l = Math.hypot(...d),
          t = zasah(BA, ...o, d[0] / l, d[1] / l, d[2] / l, 220);
        if (t >= 220) return null;
        const p = o.map((v, k) => v + (d[k] / l) * t),
          f = (a, b, c) => utes(a, b, c, 2),
          e = 1.6;
        let n = [
          f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
          f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
          f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e),
        ];
        const m = Math.hypot(...n) || 1;
        return { p, n: n.map((v) => v / m) };
      };
    const R = { koral: 10, vetev: 8, mozek: 7, talir: 8.5, houba: 5, klobouk: 6.5, vejir: 9, sasanka: 6.5 };
    const zkus = (jm, x, y, k) => {
      const z = zas(x, y);
      if (!z || z.p[2] < -46) return false;
      const [p, n] = [z.p, z.n];
      const rad = R[jm] * k;
      if (jm == 'sasanka')
        for (const [a, b] of [
          [-5, 3],
          [0, 4],
          [5, 3],
          [0, 9],
          [-4, 8],
          [4, 8],
        ])
          for (const h of [-6, 4, 12]) {
            const o = [-4, p[1] + h, 79],
              d = [p[0] + a - o[0], p[1] + b - o[1], p[2] + 3 - o[2]],
              l = Math.hypot(...d);
            if (zasah(BA, ...o, d[0] / l, d[1] / l, d[2] / l, 220) < l - 1.5) return false;
          }
      else {
        const q = M[0].p,
          o = [-4, q[1] + 3, 79],
          t = Math.min(1, (79 - p[2]) / (79 - q[2])),
          b = o.map((v, i) => v + (q[i] + (i == 1 ? 4 : 0) - v) * t);
        if (Math.hypot(p[0] - b[0], p[1] + 3 - b[1]) < rad * 0.9 + 7) return false;
      }
      if (Math.hypot(p[0], p[1] - 3, p[2]) < 11 + rad) return false;
      if (n[2] < -0.1 || n[1] < (jm == 'vejir' ? -0.6 : jm == 'houba' ? -0.35 : jm == 'sasanka' ? 0.45 : -0.05))
        return false;
      if (p[2] > (jm == 'sasanka' ? 6 : 13)) return false;
      for (const m of M) if (Math.hypot(p[0] - m.p[0], p[1] - m.p[1], p[2] - m.p[2]) < (rad + m.r) * 0.8) return false;
      const v = jm == 'vejir' ? 1.15 : jm == 'mozek' ? 0.9 : 0.55;
      let u = [n[0] * v, n[1] * v + 0.62, n[2] * v + 0.12];
      const l = Math.hypot(...u);
      u = u.map((a) => a / l);
      M.push({ jm, p, u, r: rad, k, f: r() * 6.283, b: r() });
      return true;
    };
    for (let i = 0; i < 4000 && !zkus('sasanka', -14 + r() * 30, -18 - r() * 42, 1.15); i++);
    const plan = [...Array(30)]
      .flatMap((_, i) =>
        [
          ['vetev', 20, -55],
          ['mozek', 25, -120],
          ['talir', 0, -95],
          ['koral', 32, -50],
          ['klobouk', 10, -80],
          ['houba', -60, -140],
          ['vejir', -58, -142],
        ][i % 7]
          ? [
              [
                ['vetev', 20, -55],
                ['mozek', 25, -120],
                ['talir', 0, -95],
                ['koral', 32, -50],
                ['klobouk', 10, -80],
                ['houba', -60, -140],
                ['vejir', -58, -142],
              ][i % 7],
            ]
          : [],
      )
      .concat([
        ['mozek', 30, -60],
        ['vetev', 28, -40],
        ['vejir', -70, -142],
        ['talir', -20, -110],
        ['mozek', -60, -140],
        ['houba', -70, -140],
        ['klobouk', -50, -120],
        ['vejir', -60, -140],
      ]);
    for (const [jm, h, d] of plan) {
      for (let i = 0; i < 500; i++)
        if (zkus(jm, -34 + r() * 66, d + r() * (h - d), (0.55 + r() * 0.5) * (jm == 'koral' ? 0.85 : 1))) break;
    }
    {
      const dr = [
        ['vetev', 24, -60],
        ['klobouk', 14, -120],
        ['mozek', 20, -138],
        ['talir', 5, -125],
        ['koral', 26, -60],
        ['vejir', -50, -142],
        ['houba', -50, -140],
      ];
      for (let q = 0; q < 26; q++) {
        const [jm, h, d] = dr[q % 7];
        for (let i = 0; i < 1500; i++) if (zkus(jm, -34 + r() * 66, d + r() * (h - d), 0.3 + r() * 0.24)) break;
      }
    } // druhá vlna: malí koráli do mezer
    fs.writeFileSync(
      'data/' + SITES_FILE,
      JSON.stringify(
        M.map((m) => [
          m.jm,
          ...m.p.map((v) => +v.toFixed(2)),
          ...m.u.map((v) => +v.toFixed(3)),
          +m.k.toFixed(3),
          +m.f.toFixed(3),
          +m.b.toFixed(3),
          +m.r.toFixed(2),
        ]),
      ),
    );
    const c = {};
    M.forEach((m) => (c[m.jm] = (c[m.jm] || 0) + 1));
    console.log('míst', M.length, c);
  }
  uloz('stena', D, 400, pokryv(D));
  uloz('dalka', E, 2000, pokryv(E));
  {
    let s = 77;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pk = pokryv(A),
      n = A.I.length / 3,
      pl = new Float32Array(n);
    let c = 0;
    for (let t = 0; t < n; t++) {
      const a = A.I[t * 3] * 3,
        b = A.I[t * 3 + 1] * 3,
        d = A.I[t * 3 + 2] * 3,
        u = [0, 1, 2].map((k) => A.P[b + k] - A.P[a + k]),
        v = [0, 1, 2].map((k) => A.P[d + k] - A.P[a + k]);
      c += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      pl[t] = c;
    }
    const T = [];
    let po = 0;
    while (T.length < 22000 * 12 && po++ < 700000) {
      const q = r() * c;
      let lo = 0,
        hi = n - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        pl[m] < q ? (lo = m + 1) : (hi = m);
      }
      const i = A.I[lo * 3],
        x = A.P[i * 3],
        y = A.P[i * 3 + 1],
        z = A.P[i * 3 + 2];
      if (
        z > 34 ||
        y < -120 ||
        y > 46 ||
        x < -40 ||
        r() > Math.exp(Math.min(0, y + 20) / 45) ||
        A.N[i * 3 + 2] * (79 - z) + A.N[i * 3] * (-4 - x) < -25
      )
        continue;
      const e = pk(i),
        sh = sum(x * 0.22 + 50, y * 0.22, z * 0.22);
      const hust =
        Math.max(0, Math.min(1, (e[1] - 0.42) * 3)) *
        (A.N[i * 3 + 1] > -0.25 ? 1 : 0.15) *
        Math.min(1, A.O[i * 4] * 1.8) *
        (sh > -0.12 ? 1 : 0.12);
      if (r() > hust) continue;
      const d = Math.hypot(x, z);
      if (d < 4 && y > -6) continue;
      T.push(
        x,
        y,
        z,
        A.O[i * 4],
        A.N[i * 3],
        A.N[i * 3 + 1],
        A.N[i * 3 + 2],
        0.55 + r() * r() * 1.5,
        r() * 6.283,
        r(),
        e[0],
        e[2],
      );
    }
    fs.writeFileSync(meshPath('trsy'), Buffer.from(new Float32Array(T).buffer));
    console.log('trsů', T.length / 12);
  }
  fs.writeFileSync('data/coral-color.jpg', g.img[0]);
  fs.writeFileSync('data/coral-normals.jpg', g.img[2]);
  cas('hotovo');
}
