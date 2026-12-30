// ---------- srážky: ryby jsou pevná těla. Každá má kapsičku podle skutečného obrysu i s ploutvemi, útes je popsaný vzdáleností od skutečných sítí.
// Co se dotkne, to se zastaví, odrazí nebo odtlačí; podle síly nárazu se ryba lekne, otřese, nebo z korálu ulomí kousek
// ---- pole vzdáleností: v každém uzlu mřížky vzdálenost od nejbližšího vrcholu sítě, uvnitř záporná. Počítá se jen tenká slupka kolem povrchu
const POLE_D = 30, // kroků na centimetr
  poleZe = (kusy, a, b, h, slup) => {
    const N = a.map((v, i) => Math.ceil((b[i] - v) / h) + 1),
      [nx, ny, nz] = N,
      naj = new Int32Array(nx * ny * nz).fill(-1),
      dal = new Float32Array(nx * ny * nz).fill(1e9),
      n = kusy.reduce((s, u) => s + new DataView(u.buffer, u.byteOffset).getUint32(0, true), 0),
      V = new Float32Array(n * 6);
    let m = 0,
      fr = [];
    const zkus = (x, y, z, q) => {
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return;
      const i = (z * ny + y) * nx + x,
        o = q * 6,
        d = (a[0] + x * h - V[o]) ** 2 + (a[1] + y * h - V[o + 1]) ** 2 + (a[2] + z * h - V[o + 2]) ** 2;
      if (d >= dal[i]) return;
      if (naj[i] < 0 || fr.vlna !== undefined) fr.push(i);
      dal[i] = d;
      naj[i] = q;
    };
    for (const u of kusy) {
      const d = new DataView(u.buffer, u.byteOffset),
        k = d.getUint32(0, true),
        mer = d.getFloat32(8, true) / 32767;
      for (let i = 0; i < k; i++, m++) {
        const o = 20 + i * 20,
          w = m * 6;
        let e = d.getInt8(o + 8) / 127,
          f = d.getInt8(o + 9) / 127;
        const z = 1 - Math.abs(e) - Math.abs(f);
        if (z < 0) [e, f] = [(1 - Math.abs(f)) * (e < 0 ? -1 : 1), (1 - Math.abs(e)) * (f < 0 ? -1 : 1)];
        const l = Math.hypot(e, f, z) || 1;
        V[w] = d.getInt16(o, true) * mer;
        V[w + 1] = d.getInt16(o + 2, true) * mer;
        V[w + 2] = d.getInt16(o + 4, true) * mer;
        V[w + 3] = e / l;
        V[w + 4] = f / l;
        V[w + 5] = z / l;
        const X = Math.floor((V[w] - a[0]) / h),
          Y = Math.floor((V[w + 1] - a[1]) / h),
          Z = Math.floor((V[w + 2] - a[2]) / h);
        for (let c = 0; c < 8; c++) zkus(X + (c & 1), Y + ((c >> 1) & 1), Z + (c >> 2), m);
      }
    }
    // od povrchu se nejbližší vrchol předává sousedům
    for (let s = 0; s < slup; s++) {
      const st = fr;
      fr = [];
      fr.vlna = s;
      for (const i of st) {
        const x = i % nx,
          y = ((i / nx) | 0) % ny,
          z = (i / (nx * ny)) | 0,
          q = naj[i];
        zkus(x + 1, y, z, q);
        zkus(x - 1, y, z, q);
        zkus(x, y + 1, z, q);
        zkus(x, y - 1, z, q);
        zkus(x, y, z + 1, q);
        zkus(x, y, z - 1, q);
      }
    }
    const D = new Int8Array(nx * ny * nz).fill(127);
    for (let i = 0; i < D.length; i++) {
      if (naj[i] < 0) continue;
      const o = naj[i] * 6,
        x = a[0] + (i % nx) * h - V[o],
        y = a[1] + (((i / nx) | 0) % ny) * h - V[o + 1],
        z = a[2] + ((i / (nx * ny)) | 0) * h - V[o + 2],
        s = x * V[o + 3] + y * V[o + 4] + z * V[o + 5],
        l = Math.sqrt(dal[i]);
      D[i] = mez(-126, 126, Math.round((l < h * 0.7 ? s : s < 0 ? -l : l) * POLE_D));
    }
    return { D, a, h, nx, ny, nz };
  };
// vzdálenost a směr ven v bodě pole; bez povrchu nablízku vrací null
const PQ = [0, 0, 0, 0],
  poleV = (P, x, y, z) => {
    x = (x - P.a[0]) / P.h;
    y = (y - P.a[1]) / P.h;
    z = (z - P.a[2]) / P.h;
    if (!(x >= 0 && y >= 0 && z >= 0 && x < P.nx - 1 && y < P.ny - 1 && z < P.nz - 1)) return null;
    const i = x | 0,
      j = y | 0,
      k = z | 0,
      D = P.D,
      o = (k * P.ny + j) * P.nx + i,
      r = P.nx,
      s = P.nx * P.ny;
    x -= i;
    y -= j;
    z -= k;
    const a = D[o],
      b = D[o + 1],
      c = D[o + r],
      d = D[o + r + 1],
      e = D[o + s],
      f = D[o + s + 1],
      g = D[o + s + r],
      h = D[o + s + r + 1];
    if (a == 127 && b == 127 && c == 127 && d == 127 && e == 127 && f == 127 && g == 127 && h == 127) return null;
    const p = a + (b - a) * x,
      q = c + (d - c) * x,
      t = e + (f - e) * x,
      u = g + (h - g) * x,
      v = p + (q - p) * y,
      w = t + (u - t) * y;
    PQ[0] = (v + (w - v) * z) / POLE_D;
    PQ[1] = ((b - a) * (1 - y) + (d - c) * y) * (1 - z) + ((f - e) * (1 - y) + (h - g) * y) * z;
    PQ[2] = (q - p) * (1 - z) + (u - t) * z;
    PQ[3] = w - v;
    return PQ;
  };
let PSKALA = null;
const PKORAL = {},
  poleKoralu = (jm) =>
    PKORAL[jm] ||
    (PKORAL[jm] = (() => {
      const u = jm == 'koral' ? DATA.koral : DATA.tv[jm],
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        mer = d.getFloat32(8, true) / 32767,
        a = [1e9, 1e9, 1e9],
        b = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++) {
          const v = d.getInt16(20 + i * 20 + j * 2, true) * mer;
          a[j] = Math.min(a[j], v);
          b[j] = Math.max(b[j], v);
        }
      const P = poleZe(
        [u],
        a.map((v) => v - 1.6),
        b.map((v) => v + 1.6),
        0.5,
        3,
      );
      P.s = a.map((v, i) => (v + b[i]) / 2);
      P.r = Math.hypot(...a.map((v, i) => (b[i] - v) / 2)) + 1;
      return P;
    })());
// korály s matice a obalem ve světě; po dorůstání se obnoví
let KOLI = null,
  koliM = '';
const koliObnov = () => {
  const k = KOR.length + '/' + DNU + '/' + KORUB;
  if (KOLI && k == koliM) return;
  koliM = k;
  PSKALA = PSKALA || poleZe(DATA.utes, [-46, -176, -46], [50, 56, 40], 1.5, 2);
  KOLI = KOR.filter((c) => c.v && c.jm != 'sasanka').map((c) => {
    const P = poleKoralu(c.jm),
      M = c.M,
      k = Math.hypot(M[0], M[1], M[2]);
    return {
      c,
      P,
      M,
      k,
      s: [0, 1, 2].map((j) => M[j] * P.s[0] + M[4 + j] * P.s[1] + M[8 + j] * P.s[2] + M[12 + j]),
      r: P.r * k,
    };
  });
};
// ---- obrys druhu: plochá silueta se vzdáleností od okraje a tloušťkou, a body, kterými ryba o věci zavadí
const OB_H = 0.4,
  OB_X = -11.2,
  OB_Y = -7,
  OB_N = 50,
  OB_M = 36,
  OBRYSY = {},
  obrysR = (n) =>
    OBRYSY[n] ||
    (OBRYSY[n] = (() => {
      const O = DR[n],
        x0 = O.HOR[0][0],
        x1 = O.HOR.at(-1)[0],
        poly = (T) => [...T.map((r) => [bx(r[1]), by(r[2])]), ...[...T].reverse().map((r) => [bx(r[3]), by(r[4])])],
        PL = [poly(O.HRB), poly(O.RIT), poly(O.OCA)],
        uv = (p, x, y) => {
          let c = false;
          for (let i = 0, j = p.length - 1; i < p.length; j = i++)
            if (p[i][1] > y != p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
              c = !c;
          return c;
        },
        tl = (X, Y) => {
          const x = 600 - X / BM,
            y = 430 - Y / BM;
          if (x >= x0 && x <= x1) {
            const a = hlad(O.HOR, x),
              b = hlad(O.DOL, x),
              t = Math.abs(((a + b) / 2 - y) / ((b - a) / 2));
            if (t < 1) return Math.max(0.12, hlad(O.SIR, x) * Math.pow(1 - t ** 1.85, 0.9) * BM);
          }
          return PL.some((p) => uv(p, X, Y)) ? 0.12 : 0;
        },
        t = new Float32Array(OB_N * OB_M),
        d = new Float32Array(OB_N * OB_M),
        K = [],
        V = [];
      for (let j = 0; j < OB_M; j++)
        for (let i = 0; i < OB_N; i++) t[j * OB_N + i] = tl(OB_X + i * OB_H, OB_Y + j * OB_H);
      for (let j = 1; j < OB_M - 1; j++)
        for (let i = 1; i < OB_N - 1; i++) {
          const o = j * OB_N + i;
          for (const s of [1, OB_N])
            if (t[o] > 0 != t[o + s] > 0) K.push([i + (s == 1 ? 0.5 : 0), j + (s == 1 ? 0 : 0.5)]);
        }
      for (let j = 0; j < OB_M; j++)
        for (let i = 0; i < OB_N; i++) {
          let m = 1e9;
          for (const [a, b] of K) m = Math.min(m, (a - i) ** 2 + (b - j) ** 2);
          const o = j * OB_N + i;
          d[o] = Math.sqrt(m) * OB_H * (t[o] > 0 ? -1 : 1);
          if (t[o] > 0) V.push([OB_X + i * OB_H, OB_Y + j * OB_H, Math.min(t[o], 0.15 - d[o])]);
        }
      // body rozeseté co nejdál od sebe, od čenichu; první z nich leží na obrysu
      const vyb = (m) => {
        const B = [V.reduce((a, b) => (b[0] > a[0] ? b : a))],
          l = V.map(() => 1e9);
        while (B.length < m) {
          const b = B.at(-1);
          let nej = 0;
          V.forEach((v, i) => {
            l[i] = Math.min(l[i], (v[0] - b[0]) ** 2 + (v[1] - b[1]) ** 2);
            if (l[i] > l[nej]) nej = i;
          });
          B.push(V[nej]);
        }
        return B;
      };
      return { t, d, B: vyb(30), B0: vyb(12) };
    })());
const obrysV = (T, x, y) => {
  x = mez(0, OB_N - 1.01, (x - OB_X) / OB_H);
  y = mez(0, OB_M - 1.01, (y - OB_Y) / OB_H);
  const i = x | 0,
    j = y | 0,
    o = j * OB_N + i;
  x -= i;
  y -= j;
  return (T[o] * (1 - x) + T[o + 1] * x) * (1 - y) + (T[o + OB_N] * (1 - x) + T[o + OB_N + 1] * x) * y;
};
// kapsička v tomhle kroku: osy těla a body obrysu vůči středu
function kapsicka(F) {
  const O = obrysR(F.n),
    B = F.maly ? O.B0 : O.B,
    m = F.MF,
    k = F.d.vel * F.k,
    K = F.kap || (F.kap = { B: new Float32Array(B.length * 4), n: B.length });
  K.O = O;
  K.k = k;
  K.l = F.dl * 1.62;
  for (let i = 0; i < K.n; i++) {
    const [x, y, r] = B[i];
    for (let j = 0; j < 3; j++) K.B[i * 4 + j] = m[j] * x + m[4 + j] * y;
    K.B[i * 4 + 3] = r * k;
  }
}
// nejhlubší dotyk dvou ryb: mezera (záporná = průnik), směr od B k A a místo
const DOT = { m: 0, n: [0, 0, 0], p: [0, 0, 0] };
function dotykR(A, B, dal) {
  DOT.m = dal;
  let je = false;
  for (let s = 0; s < 2; s++) {
    const U = s ? B : A,
      V = s ? A : B,
      K = U.kap,
      Q = V.kap,
      m = V.MF,
      k = Q.k,
      kk = 1 / (k * k),
      X = U.p[0] - V.p[0],
      Y = U.p[1] - V.p[1],
      Z = U.p[2] - V.p[2],
      st = X * m[8] + Y * m[9] + Z * m[10] < 0 ? -1 : 1; // z které strany ploché ryby ta druhá je
    for (let i = 0; i < K.n; i++) {
      const a = X + K.B[i * 4],
        b = Y + K.B[i * 4 + 1],
        c = Z + K.B[i * 4 + 2],
        x = (a * m[0] + b * m[1] + c * m[2]) * kk,
        y = (a * m[4] + b * m[5] + c * m[6]) * kk;
      if (x < OB_X || x > 8.8 || y < OB_Y || y > 7.4) continue;
      const z = (a * m[8] + b * m[9] + c * m[10]) * kk * st,
        r = K.B[i * 4 + 3],
        d = obrysV(Q.O.d, x, y) * k,
        h = z * k - obrysV(Q.O.t, x, y) * k;
      let e,
        gx = 0,
        gy = 0,
        gz = 0;
      if (d > 0 || d > h) {
        // vedle siluety, nebo blíž k jejímu okraji než k boku
        const v = 0.3,
          H_ = d > 0 ? Math.max(h, 0, (-z * k - obrysV(Q.O.t, x, y) * k) * 1) : 0;
        e = Math.hypot(Math.max(d, 0), H_) + Math.min(d, 0) - r;
        if (e >= DOT.m) continue;
        gx = obrysV(Q.O.d, x + v, y) - obrysV(Q.O.d, x - v, y);
        gy = obrysV(Q.O.d, x, y + v) - obrysV(Q.O.d, x, y - v);
        const g = Math.hypot(gx, gy) || 1,
          w = H_ / (Math.max(d, 0) + H_ || 1);
        gx *= (1 - w) / g;
        gy *= (1 - w) / g;
        gz = w * (z < 0 ? -st : st);
      } else {
        e = h - r;
        if (e >= DOT.m) continue;
        gz = st;
      }
      const l = (Math.hypot(gx, gy, gz) || 1) * k * (s ? -1 : 1);
      DOT.m = e;
      for (let j = 0; j < 3; j++) {
        DOT.n[j] = (m[j] * gx + m[4 + j] * gy + m[8 + j] * gz) / l;
        DOT.p[j] = U.p[j] + K.B[i * 4 + j];
      }
      je = true;
    }
  }
  return je;
}
// nejhlubší dotyk ryby s útesem
const DOU = { m: 0, n: [0, 0, 0], p: [0, 0, 0], c: null };
function dotykU(F, okr) {
  const K = F.kap,
    sk = MZ(...F.p) < K.l + 3,
    B = K.B,
    okus = !F.zkouska && AKCE && AKCE.F === F && AKCE.tam && AKCE.typ == 'okus'; // čenichem se u okusování dotýká schválně
  let je = false;
  DOU.m = 0;
  const vem = (e, i, x, y, z, c) => {
    if (okus && K.O.B[i][0] > 4) return;
    const l = Math.hypot(x, y, z);
    if (l < 1e-6) return;
    DOU.m = e;
    DOU.n[0] = x / l;
    DOU.n[1] = y / l;
    DOU.n[2] = z / l;
    for (let j = 0; j < 3; j++) DOU.p[j] = F.p[j] + B[i * 4 + j] - DOU.n[j] * B[i * 4 + 3];
    DOU.c = c;
    je = true;
  };
  if (sk)
    for (let i = 0; i < K.n; i++) {
      const q = poleV(PSKALA, F.p[0] + B[i * 4], F.p[1] + B[i * 4 + 1], F.p[2] + B[i * 4 + 2]);
      if (q && q[0] - B[i * 4 + 3] - okr < DOU.m) vem(q[0] - B[i * 4 + 3] - okr, i, q[1], q[2], q[3], null);
    }
  for (const C of KOLI) {
    const x = F.p[0] - C.s[0],
      y = F.p[1] - C.s[1],
      z = F.p[2] - C.s[2],
      l = C.r + K.l;
    if (x * x + y * y + z * z > l * l) continue;
    const M = C.M,
      kk = 1 / (C.k * C.k),
      X = F.p[0] - M[12],
      Y = F.p[1] - M[13],
      Z = F.p[2] - M[14],
      st = C.c.jm != 'vejir' ? 0 : X * M[8] + Y * M[9] + Z * M[10] < 0 ? -1 : 1,
      nu = (X * M[0] + Y * M[1] + Z * M[2]) * kk,
      nv = (X * M[4] + Y * M[5] + Z * M[6]) * kk,
      sv = st && poleV(C.P, nu, nv, 0),
      nad = sv && sv[0] < 0.4;
    for (let i = 0; i < K.n; i++) {
      const a = X + B[i * 4],
        b = Y + B[i * 4 + 1],
        c = Z + B[i * 4 + 2],
        u = (a * M[0] + b * M[1] + c * M[2]) * kk,
        v = (a * M[4] + b * M[5] + c * M[6]) * kk,
        w = (a * M[8] + b * M[9] + c * M[10]) * kk;
      // vějíř je tenká stěna: rozhoduje, na které straně je střed ryby, jinak by ji půlka bodů protáhla skrz
      if (st) {
        const h = w * st * C.k,
          r = B[i * 4 + 3];
        if (h < -2.6 || h > 2) continue;
        const q = poleV(C.P, u, v, 0);
        if (!q || q[0] > 0.3) continue;
        if (nad) {
          const e = h - 0.35 * C.k - r - okr;
          if (e < DOU.m) vem(e, i, M[8] * st, M[9] * st, M[10] * st, C.c);
        } else if (Math.abs(h) < r + 0.35 && DOU.m > -0.4) {
          // střed je vedle vějíře a ryba na něj najela přes okraj: zpátky podél plochy
          const g = nu - u,
            f = nv - v;
          vem(-0.4, i, M[0] * g + M[4] * f, M[1] * g + M[5] * f, M[2] * g + M[6] * f, C.c);
        }
        continue;
      }
      const q = poleV(C.P, u, v, w);
      if (!q) continue;
      const nx = M[0] * q[1] + M[4] * q[2] + M[8] * q[3],
        ny = M[1] * q[1] + M[5] * q[2] + M[9] * q[3],
        nz = M[2] * q[1] + M[6] * q[2] + M[10] * q[3],
        e = q[0] * C.k - B[i * 4 + 3] - okr;
      if (e >= DOU.m || ulomeno(C.c, u, v, w)) continue;
      vem(e, i, nx, ny, nz, C.c);
    }
  }
  return je;
}
// nanečisto: tělo ryby v místě p s jiným natočením, jen pro dotykU()
function teloV(F, p, yaw, pit = 0) {
  const s = F.d.vel * F.k,
    c = Math.cos(yaw),
    z = Math.sin(yaw),
    a = Math.cos(pit),
    b = Math.sin(pit),
    G = { n: F.n, d: F.d, k: F.k, dl: F.dl, maly: F.maly, zkouska: true, p, MF: [-c * a * s, -b * s, -z * a * s, 0, -c * b * s, a * s, -z * b * s] };
  kapsicka(G);
  return G;
}
// jak hluboko by tam zasahovalo do skutečných větví a skály; 0 = vejde se
function teloVadi(F, p, yaw) {
  koliObnov();
  return dotykU(teloV(F, p, yaw), 0.1) ? -DOU.m : 0;
}
// ---- odezva: náraz změní rychlost i natočení, voda to pak rychle utlumí
const PUL = 0.25;
function strc(F, n, j, p) {
  // j = změna rychlosti ve směru n, p = místo dotyku
  if (F.maly) {
    for (let i = 0; i < 3; i++) F.cv[i] += n[i] * j;
    return;
  }
  const w = [0, 1, 2].map((i) => F.f[i] * F.v + F.nar[i] + n[i] * j),
    v = mez(0, F.v, dot(w, F.f));
  for (let i = 0; i < 3; i++) F.nar[i] = w[i] - F.f[i] * v;
  F.v = v;
  if (j < 1.2) return;
  const r = p.map((x, i) => x - F.p[i]),
    t = cross(r, n),
    I = (j * PUL) / (F.dl * F.dl * 0.2),
    s = norm(cross(F.f, [0, 1, 0]));
  F.toc[0] = mez(-3.5, 3.5, F.toc[0] - t[1] * I);
  F.toc[1] = mez(-2, 2, F.toc[1] + dot(t, s) * I);
  F.toc[2] = mez(-5, 5, F.toc[2] + dot(t, F.f) * I * 2.5);
  F.oo = mez(-1.3, 1.3, (F.oo || 0) + dot(n, s) * Math.min(1, j * 0.09)); // tělo se po ráně prohne
}
const rychV = (F, n) =>
  F.maly ? dot(F.cv, n) : F.v * dot(F.f, n) + dot(F.nar, n) + (F.dr ? dot(F.dr, n) : 0) + (F.od ? dot(F.od, n) : 0);
// složka, která tlačí do překážky, prostě zmizí: klouzání podél zůstane
const zastav = (F, n) => {
  for (const q of [F.dr, F.od]) {
    const v = q ? dot(q, n) : 0;
    if (v < 0) for (let i = 0; i < 3; i++) q[i] -= n[i] * v;
  }
};
// hlavní krok: posune ryby po nárazech, najde dotyky, rozestrčí je a rozhodne, kdo si čeho všimne
function rozestup(dtK) {
  koliObnov();
  const V = [];
  for (const F of RYBY) if (!F.mimo && !F.chycen && !F.ceka && F.stat === undefined) V.push(F);
  for (const h of HEJNA)
    if (hejnoZije(h)) for (const F of h.F) if (!F.mimo && !F.chycen && !F.ceka) V.push(F);
  for (const F of V) {
    const dt = F.cas || dtK,
      ut = Math.exp(-dt * 2.3),
      ur = Math.exp(-dt * 3.2);
    F.od = F.od || [0, 0, 0];
    F.nar = F.nar || [0, 0, 0];
    if (F.maly) F.cv = F.cv || [0, 0, 0]; // ryba z hejna, kterou vedl film samotnou, ještě s hejnem neplavala
    F.toc = F.toc || [0, 0, 0];
    F.cl = [0, 0, 0];
    F.brzdi = 0;
    F.kon = Math.max(0, (F.kon || 0) - dt * 0.6);
    const a = proud(F.p, T),
      b = proud(F.p, T - dt),
      w = (F.maly ? 1.7 : 1.15) * (1 + 0.8 * BOUR);
    for (let i = 0; i < 3; i++) F.p[i] += (a[i] - b[i]) * w + F.od[i] * dt;
    if (!F.maly) {
      priprav(F);
      F.yaw = uhel(F.yaw + F.toc[0] * dt);
      F.pit = mez(-0.7, 0.7, F.pit + F.toc[1] * dt);
      F.kot = (F.kot || 0) + F.toc[2] * dt;
      F.toc[2] -= F.kot * 26 * dt;
      for (let i = 0; i < 3; i++) {
        F.p[i] += F.nar[i] * dt;
        F.nar[i] *= ut;
        F.toc[i] *= ur;
      }
    }
    kapsicka(F);
  }
  const Z = HOST && HOST.kdo == 'zelva' ? HOST : null;
  if (HOST && HOST.kdo == 'manta' && HOST.p[0]) {
    for (const F of V) {
      const o = mantaUhni(HOST, F);
      if (!o) continue;
      const h = HOST.novy ? o.cele : Math.min(o.tvr, 40 * dtK);
      for (let i = 0; i < 3; i++) {
        F.p[i] += o.u[i] * h;
        if (!F.maly) F.cl[i] += o.u[i] * Math.min(8, o.mek * 1.5);
      }
    }
    HOST.novy = false;
  }
  for (let a = 0; a < V.length; a++) {
    const A = V[a];
    if (Z) {
      const q = A.p.map((v, i) => v - Z.p[i]),
        d = Math.hypot(...q) || 1,
        m = 16 + A.dl;
      if (d < m + 6) {
        const s = (m + 6 - d) * 1.6;
        for (let i = 0; i < 3; i++) A.cl[i] += (q[i] / d) * s;
        if (d < m) for (let i = 0; i < 3; i++) A.p[i] += (q[i] / d) * Math.min((m - d) * 0.2, 14 * dtK);
      }
    }
    for (let b = a + 1; b < V.length; b++) {
      const B = V[b],
        x = A.p[0] - B.p[0],
        y = A.p[1] - B.p[1],
        z = A.p[2] - B.p[2],
        l = A.kap.l + B.kap.l;
      if (x * x + y * y + z * z > l * l) continue;
      if (tedLovi(A) && tedLovi(B)) continue; // dravec a jeho kořist: o dotyku rozhoduje lov
      if (veFilmuCisti(A, B) || veFilmuCisti(B, A)) continue; // do tlamy klienta by ho odstrkování nepustilo
      const sp = spolu(A, B),
        oba = A.maly && B.maly,
        rez = sp ? 0.1 : oba ? 0.7 : A.maly || B.maly ? 1.6 : 1.1,
        okr = sp ? 0.05 : 0.2;
      if (!dotykR(A, B, rez + okr)) continue;
      const nej = okr - DOT.m, // kladné = kapsičky se překrývají
        n = DOT.n,
        ma = A.dl ** 3,
        mb = B.dl ** 3,
        ka = mb / (ma + mb),
        kb = 1 - ka,
        s = (nej + rez) * (oba ? 3.2 : 4);
      for (let i = 0; i < 3; i++) {
        A.cl[i] += n[i] * s * ka;
        B.cl[i] -= n[i] * s * kb;
      }
      const bl = Math.min(1, (nej + rez) / rez),
        va = dot(A.f, n),
        vb = dot(B.f, n);
      // kdo má druhého v dohledu, přibrzdí; při honičce, po leknutí a při ústupu z překážky na to není čas
      if (va < 0 && !A.hon && !A.zas && !A.ujizd) A.brzdi = Math.max(A.brzdi, -va * bl);
      if (vb > 0 && !B.hon && !B.zas && !B.ujizd) B.brzdi = Math.max(B.brzdi, vb * bl);
      if (nej <= 0) continue;
      if (nej > 0.6 && !sp) {
        // zaklesly se do sebe při otáčení: nejkratší cesta ven se přepíná, směr od středu ke středu ne
        const l = Math.hypot(x, y, z) || 1,
          c = [x / l, y / l, z / l],
          u = norm(n.map((v, i) => v * 0.6 + c[i]));
        for (let i = 0; i < 3; i++) n[i] = u[i];
      }
      const h = Math.min(nej, (oba ? 14 : 24 + 14 * nej) * dtK),
        vn = rychV(A, n) - rychV(B, n);
      for (let i = 0; i < 3; i++) {
        A.p[i] += n[i] * h * ka;
        B.p[i] -= n[i] * h * kb;
      }
      // o druhou rybu se opře, takže se do ní nedotočí
      for (const F of [A, B])
        if (!F.maly) {
          F.om *= 1 - Math.min(0.6, 9 * dtK);
          F.toc[0] *= 1 - Math.min(0.6, 6 * dtK);
        }
      if (vn < 0) {
        const m = [-n[0], -n[1], -n[2]],
          j = -vn * (vn < -1.5 ? 1.3 : 1),
          p = [...DOT.p];
        zastav(A, n);
        zastav(B, m);
        strc(A, n, j * ka, p);
        strc(B, m, j * kb, p);
        if (!sp && vn < -1.8) {
          srazka(A, n, p, -vn * ka * 2, B);
          srazka(B, m, p, -vn * kb * 2, A);
        }
      }
    }
  }
  for (const F of V) {
    const dt = F.cas || dtK,
      m = Math.hypot(...F.cl),
      k = m > 8 ? 8 / m : 1,
      t = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 3; i++) F.od[i] += (F.cl[i] * k - F.od[i]) * t;
    if (F.brzdi > 0.05) {
      const b = 1 - Math.exp(-dt * 3.5 * F.brzdi);
      if (F.maly) for (let i = 0; i < 3; i++) F.cv[i] *= 1 - b * 0.6;
      else F.v *= 1 - b;
    }
    F.hloub = 0;
    // pomalá ryba, která se minule ničeho nedotkla, může jeden krok počkat
    const pocka = REZ.obkrok > 1 && !F.dal && !F.dotkla && F.v < 12 && (F.obk = !F.obk);
    F.dotkla = false;
    // kdo se právě drbe, dotýká se skály schválně
    if (!pocka && !(AKCE && AKCE.F === F && AKCE.tam && AKCE.typ == 'drbani'))
      for (let o = 0, zb = 40 * dt; o < 4 && zb > 0 && dotykU(F, F.maly ? 0.05 : 0.12); o++) {
        F.dotkla = true;
        F.dotekT = T;
        const n = [...DOU.n],
          p = [...DOU.p],
          c = DOU.c,
          h = Math.min(-DOU.m, zb),
          vn = rychV(F, n);
        zb -= h;
        if (o == 3) {
          F.hloub = -DOU.m;
          F.hlC = c && posun(c.p, c.u, c.r * c.v * 0.3);
        }
        for (let i = 0; i < 3; i++) F.p[i] += n[i] * h;
        F.kon += dt * 1.6;
        F.konN = n;
        if (vn < 0) {
          zastav(F, n);
          const w = F.maly ? vn : F.v * dot(F.f, n) + dot(F.nar, n);
          if (w < 0) strc(F, n, -w * (vn < -2.5 ? 1.25 : 1), p);
          if (vn < -2.2) srazka(F, n, p, -vn, null, c);
        }
      }
    // uvázla mezi větvemi a protilehlé strany se o ni přetahují: ven nejkratší cestou od středu korálu nebo od skály
    if (F.hloub > 0.5) {
      const s = F.hlC ? norm(posun(F.p, F.hlC, -1)) : grad(...F.p);
      F.p = posun(F.p, s, 16 * dt);
    }
    for (let i = 0; i < 3; i++) F.MF[12 + i] = F.p[i];
    // dře se o skálu a nemůže dál: pastva se pustí do okusu, ostatní řeší zasekPohyb() v plavání
    if (F.kon > 0.9 && F.konN) {
      F.kon = 0;
      if (F.pase && !F.jite && !F.usk && !F.zas) F.jite = 0.01;
    }
  }
}
// ---- co na to ryba: s = síla (cm/s), kdo = do koho vrazila, c = do kterého korálu
function srazka(F, n, p, s, kdo, c) {
  if (F.maly || tedLovi(F) || (F.zas && F.zas.t < 0.5) || F.spi > 0.5 || s < 2.2) return;
  if (kdo) {
    if (s < 3 && T < (F.zasT || 0)) return;
    F.zas = { t: 0, om: 0, do: 0.5 + Math.min(0.7, s * 0.06), n, s, kdo };
    F.am = Math.min(1.1, 0.5 + s * 0.06);
    if (s > 6) {
      zakal(p, 1, [0, 0.4, 0.4]);
      zvukJev('strk', p);
    }
  } else {
    if (F.pase && s < 5) return;
    const tvrde = s > 6.5;
    if (!tvrde && (s < 3.2 || T < (F.zasT || 0))) return; // o drobné ťuknutí se jen sklouzne
    F.zas = { t: 0, om: tvrde ? 0.7 + Math.min(0.9, (s - 6) * 0.09) : 0, n, s };
    F.zas.do = F.zas.om + (tvrde ? 1.5 : 0.7);
    zvukJev(tvrde ? 'naraz' : 'strk', p);
    drobit(p, Math.round(2 + s), c ? 'polyp' : 'pisek', 0.8, posun([0, 0.5, 0.8], n, 1.2 + s * 0.22));
    if (s > 4) {
      zakal(p, Math.round(Math.min(9, s * 0.6)), posun([0, 0.3, 0.5], n, 1 + s * 0.12));
      if (!c) drobit(p, 8, 'rasy', 1.4, posun([0, 0.6, 0.8], n, 2));
      drobLekni(p);
    }
    if (tvrde) {
      if (AKCE && AKCE.F === F && AKCE.typ == 'naraz') AKCE.hotovo = true;
      // sama od sebe se větev uláme jen občas, na přání z menu pokaždé
      const prani = AKCE && AKCE.F === F && AKCE.prani;
      if (c && s > 8 && (prani || T > lomT)) ulom(c, p, n, s, F);
      // vyplašené hejno se na chvíli rozprskne
      for (const h of HEJNA)
        for (const G of h.F) {
          const d = vzdal(G.p, p);
          if (!G.mimo && G.cv && d < 26 && !(G.spi > 0.5))
            for (let i = 0; i < 3; i++) G.cv[i] += ((G.p[i] - p[i]) / (d || 1)) * (26 - d) * 0.45;
        }
    }
  }
  F.zasT = T + (kdo ? 2.5 : 14);
  F.cil = null;
  F.zr = null;
}
// vede rybu po nárazu: chvíli visí omráčená, oklepe se a teprve pak odplave; vrací true, dokud ji vede
function zijZasah(F, dt) {
  const Q = F.zas;
  if (!Q) return false;
  if (F.usk && !(AKCE && AKCE.F === F && AKCE.hotovo)) {
    F.zas = null;
    return false;
  }
  priprav(F);
  Q.t += dt;
  const od = Math.atan2(Q.n[2], Q.n[0] + 1e-6),
    kl = Math.sqrt(F.d.vel);
  F.chce = 0;
  F.brz = 1;
  if (Q.t < Q.om) {
    // omráčená: nezabírá, zvolna klesá, kolébá se a oči jí krouží
    F.v *= Math.exp(-dt * 4);
    F.am = (F.am || 0) * Math.exp(-dt * 6);
    F.zb = 0;
    F.om *= Math.exp(-dt * 3);
    F.toc[2] += Math.sin(Q.t * 6.5) * 9 * dt;
    F.p[1] -= dt * 0.9;
    F.pc = [Math.cos(Q.t * 13) * 0.13, Math.sin(Q.t * 13) * 0.13];
    F.pt = 0.4;
  } else {
    const t = Q.t - Q.om,
      tr = Q.kdo ? 0 : (1 - ss(0.25, 0.75, t)) * (Q.om ? 1 : 0.45);
    // oklepání: rychlé, malé trhnutí hlavou ze strany na stranu
    F.yaw = uhel(F.yaw + Math.cos(t * 34) * tr * 5.5 * dt);
    const e = uhel(od - F.yaw),
      cil = Q.kdo ? mez(-3.2, 3.2, e * 2.4) : mez(-2.2, 2.2, e * 1.5) * ss(0.2, 0.6, t);
    F.om += (cil - F.om) * (1 - Math.exp(-dt * 7));
    F.yaw = uhel(F.yaw + F.om * dt);
    F.chce = tr > 0.1 ? 0 : mez(-1.4, 1.4, e);
    F.pit += (mez(-0.35, 0.35, Q.n[1] * 0.5) - F.pit) * (1 - Math.exp(-dt * 2.5));
    // do koho narazil dravec ve výpadu (přes 100 cm/s), ten uskočí, ale nepřevezme jeho rychlost
    const v = (Q.kdo ? 4 + Math.min(Q.s, 20) * 0.7 : 1.5 + 4 * ss(0.4, 1.1, t)) * kl * mez(0.15, 1, Math.cos(e) + 0.45);
    F.v += (v - F.v) * (1 - Math.exp(-dt * (Q.kdo ? 5 : 2.5)));
    zabirej(F, Q.kdo || t > 0.6 ? 0.85 : 0.25, dt);
    if (Q.kdo) {
      // ohlédne se po tom, do koho vrazila
      const d = Q.kdo.p.map((x, i) => x - F.p[i]),
        l = Math.hypot(...d) || 1;
      F.pc = [(-dot(d, F.f) / l) * 0.17, (d[1] / l) * 0.12];
      F.pt = 0.3;
    }
  }
  F.vy = F.yaw;
  F.vp = F.pit;
  dokonciPohyb(F, dt);
  if (Q.t > Q.do) {
    F.zas = null;
    F.brz = 0;
    if (F.usk) uskalyKonec();
    if (!F.hon && !F.klient) {
      novyCil(F);
      F.roz = 0;
    }
  }
  pohon(F, dt);
  return true;
}
// ---- ulomený kousek: na korálu zůstane bílá jizva, úlomek se kutálí dolů. Jizva za čas zaroste
const ULOMKY = [],
  KREHKE = { koral: [1.5, 1.9], vetev: [1.4, 1.9], talir: [1.5, 1.1], mozek: [1.7, 0.55], klobouk: [1.6, 0.6] }, // poloměr a hloubka lomu v cm
  LOM0 = new Float32Array(8);
let lomT = 0;
// jizvy korálu c pro shader; pamatuje si je ekosystém (EKO.jz), takže přežijí i zavření stránky a hojí se s ním
const lomy = (c, jz = EKV.jz) => {
  const o = { uLo: LOM0, uLn: LOM0, uLs: [0, 0] },
    J = jz.filter((q) => q[0] == c.i);
  if (J.length) {
    o.uLo = new Float32Array(8);
    o.uLn = new Float32Array(8);
    J.slice(0, 2).forEach((q, i) => {
      o.uLo.set([q[1], q[2], q[3], q[7]], i * 4);
      o.uLn.set([q[4], q[5], q[6], q[8]], i * 4);
      o.uLs[i] = q[9];
    });
  }
  return o;
};
function ulomeno(c, x, y, z) {
  for (const q of EKO.jz)
    if (q[0] == c.i && q[9] > 0.5) {
      const a = x - q[1],
        b = y - q[2],
        d = z - q[3],
        h = a * q[4] + b * q[5] + d * q[6];
      if (h > 0 && h < q[8] + 0.6 && a * a + b * b + d * d - h * h < (q[7] + 0.3) ** 2) return true;
    }
  return false;
}
function ulom(c, p, n, s, F) {
  const K = KREHKE[c.jm];
  if (!K || EKO.jz.filter((l) => l[0] == c.i).length > 1 || EKO.jz.length > 7) return;
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]),
    doM = (q) => [0, 4, 8].map((j) => (q[0] * M[j] + q[1] * M[j + 1] + q[2] * M[j + 2]) / (k * k)),
    q = doM(p.map((v, i) => v - M[12 + i])),
    m = norm(doM(n)),
    vet = c.jm == 'koral' || c.jm == 'vetev',
    u8 = c.jm == 'koral' ? DATA.koral : DATA.tv[c.jm],
    d = new DataView(u8.buffer, u8.byteOffset),
    N = d.getUint32(0, true),
    mer = d.getFloat32(8, true) / 32767,
    V = new Float32Array(N * 3);
  // nejbližší výběžek k místu nárazu: u větví jejich špička, jinde vršek hrbolu
  const os = vet ? norm(m.map((v, i) => v * 0.7 + (i == 1 ? 0.8 : 0) + q[i] * 0.04)) : m;
  let b = -1,
    bs = -1e9;
  for (let i = 0; i < N; i++) {
    let l = 0,
      h = 0;
    for (let j = 0; j < 3; j++) {
      const v = (V[i * 3 + j] = d.getInt16(20 + i * 20 + j * 2, true) * mer),
        e = v - q[j];
      l += e * e;
      h += e * os[j];
    }
    l = Math.sqrt(l) * k;
    if (l < (vet ? 3.4 : 1.6) && h * k - l * 0.75 > bs) {
      bs = h * k - l * 0.75;
      b = i;
    }
  }
  if (b < 0) return;
  const r = K[0] / k,
    hl = (K[1] * mez(0.8, 1.25, s / 13)) / k,
    sp = [0, 1, 2].map((j) => V[b * 3 + j] - os[j] * hl),
    L_ = { c, s: sp, n: os, r, h: hl * 1.6 },
    A = ulomekSit(u8, V, L_, c);
  if (!A) return;
  // rána korál oslabí, uvolněná tkáň trochu přihnojí vodu a přiláká zvědavé ryby
  EKO.jz.push([c.i, ...sp, ...os, r, hl * 1.6, 1]);
  EKO.z = e01(EKO.z + 0.006);
  LAKA = LAKA || { p: posun(posun(p, n, 5), [0, 1, 2], 1), t: T + 75 };
  lomT = T + 300;
  const w = [0, 1, 2].map((j) => M[j] * A.s[0] + M[4 + j] * A.s[1] + M[8 + j] * A.s[2] + M[12 + j]),
    R = [0, 1, 2].map((j) => [M[j] / k, M[4 + j] / k, M[8 + j] / k]);
  ULOMKY.push({
    sit: A.sit,
    k,
    rr: A.r * k,
    p: w,
    v: posun(posun([0, 1.2, 1.6], n, 2.4 + s * 0.16), F.f, -0.5),
    R,
    w: [rn() * 5 - 2.5, rn() * 4 - 2, rn() * 6 - 3],
    t: 0,
    klid: 0,
    c,
  });
  while (ULOMKY.length > 6) uvolni(ULOMKY.shift());
  zakal(w, 7, posun([0, 0.4, 0.8], n, 1));
  drobit(w, 16, 'kost', 1.2, posun([0, 0.8, 1], n, 2.6));
  EKV = ekoVid();
  zadej(Ld, 0.35);
  ekoUloz();
}
// větevnaté korály se tak i množí: živý úlomek, který dopadne na skálu, se někdy přichytí a začne růst nový korál
function prichyt(u, n) {
  if (
    (u.c.jm != 'vetev' && u.c.jm != 'koral') ||
    n[1] < 0.35 ||
    rn() > 0.45 * eS(0.35, 0.8, EKO.k) ||
    KOR.filter((c) => c.novy).length >= 8 ||
    KOR.some((c) => vzdal(c.p, u.p) < c.r * 0.8 + 2.5)
  )
    return;
  const q = {
    jm: 'vetev',
    p: posun(u.p, n, -u.rr * 0.5),
    u: norm(posun(n, [0, 0.5, 0.1], 1)),
    f: rn() * 6,
    b: u.c.b,
    den: denUtesu() + 1,
  };
  pridejKoral(q);
  ekoUdalost('nova_koral', q.jm, '', q.p, 0.7);
  rust();
  if (!NAHLED && !(typeof FILM_BEZI != 'undefined' && FILM_BEZI)) {
    (ST.nove = ST.nove || []).push(q);
    ulozST();
  }
}
const uvolni = (u) => {
  for (const b of u.sit.bu) gl.deleteBuffer(b);
  gl.deleteVertexArray(u.sit.va);
};
// vyřízne ze sítě korálu to, co je za rovinou lomu, a řez zacelí bílou ploškou
function ulomekSit(u8, V, L_, c) {
  const d = new DataView(u8.buffer, u8.byteOffset),
    n = d.getUint32(0, true),
    m = d.getUint32(4, true),
    ib = d.getUint32(12, true),
    o0 = 20 + n * 20,
    ix = (i) => (ib == 2 ? d.getUint16(o0 + i * 2, true) : d.getUint32(o0 + i * 4, true)),
    vys = (i) =>
      (V[i * 3] - L_.s[0]) * L_.n[0] + (V[i * 3 + 1] - L_.s[1]) * L_.n[1] + (V[i * 3 + 2] - L_.s[2]) * L_.n[2],
    uvn = new Uint8Array(n);
  let S = [0, 0, 0],
    q = 0;
  for (let i = 0; i < n; i++) {
    const h = vys(i);
    if (h < -0.6 || h > L_.h) continue;
    const l = (V[i * 3] - L_.s[0]) ** 2 + (V[i * 3 + 1] - L_.s[1]) ** 2 + (V[i * 3 + 2] - L_.s[2]) ** 2 - h * h;
    if (l > L_.r * L_.r) continue;
    uvn[i] = h > 0 ? 2 : 1;
    if (h > 0) {
      for (let j = 0; j < 3; j++) S[j] += V[i * 3 + j];
      q++;
    }
  }
  if (q < 12) return null;
  S = S.map((v) => v / q);
  const P = [],
    I = [],
    nv = new Map(),
    sken = !c.bar,
    b =
      c.bar ||
      [
        [0.3, 0.15, 0.06],
        [0.45, 0.26, 0.12],
        [0.5, 0.42, 0.62],
      ].map((q) => q.map((v, j) => v * odstinSkenu(c)[j])),
    bod = (i) => {
      if (nv.has(i)) return nv.get(i);
      const o = 20 + i * 20,
        h = Math.min(0, vys(i)),
        E = [0, 2, 4].map((j) => d.getUint16(o + 12 + j, true) / 65535);
      let e = d.getInt8(o + 8) / 127,
        f = d.getInt8(o + 9) / 127;
      const z = 1 - Math.abs(e) - Math.abs(f);
      if (z < 0) [e, f] = [(1 - Math.abs(f)) * (e < 0 ? -1 : 1), (1 - Math.abs(e)) * (f < 0 ? -1 : 1)];
      const x = sken ? 0.4 : E[0],
        y = c.jm == 'koral' ? ss(0.12, 0.85, E[2]) : E[2],
        ba = [0, 1, 2].map((j) => lerp1(lerp1(b[0][j], b[1][j], x), b[2][j], y)),
        r = P.length / 10;
      P.push(...[0, 1, 2].map((j) => V[i * 3 + j] - L_.n[j] * h - S[j]), ...norm([e, f, z]), ...ba, 0);
      nv.set(i, r);
      return r;
    },
    kr = new Map();
  for (let i = 0; i < m; i += 3) {
    const T_ = [ix(i), ix(i + 1), ix(i + 2)];
    if (T_.some((v) => !uvn[v]) || !T_.some((v) => uvn[v] == 2)) continue;
    const w = T_.map(bod);
    I.push(...w);
    for (let j = 0; j < 3; j++) {
      const a = w[j],
        e = w[(j + 1) % 3],
        k = Math.min(a, e) + '_' + Math.max(a, e);
      kr.has(k) ? kr.delete(k) : kr.set(k, [a, e]);
    }
  }
  if (I.length < 24 || P.length > 6e5) return null;
  // zacelení řezu: vějíř od středu okraje
  const K = [...kr.values()];
  if (K.length) {
    const s = [0, 0, 0];
    for (const [a] of K) for (let j = 0; j < 3; j++) s[j] += P[a * 10 + j] / K.length;
    const st = P.length / 10,
      g = L_.n.map((v) => -v);
    P.push(...s, ...g, 0.8, 0.77, 0.68, 1);
    for (const [a, e] of K) {
      const r = P.length / 10;
      for (const v of [a, e]) P.push(...P.slice(v * 10, v * 10 + 3), ...g, 0.8, 0.77, 0.68, 1);
      I.push(st, r + 1, r);
    }
  }
  let r = 0;
  for (let i = 0; i < P.length; i += 10) r = Math.max(r, Math.hypot(P[i], P[i + 1], P[i + 2]));
  return { sit: sitD(P, I), s: S, r };
}
function ulomkyKrok(dt) {
  for (let i = ULOMKY.length - 1; i >= 0; i--) {
    const u = ULOMKY[i];
    u.t += dt;
    if (u.klid > 45 || u.t > 120 || u.p[1] < -190) {
      uvolni(u);
      ULOMKY.splice(i, 1);
      continue;
    }
    if (u.klid > 0) {
      u.klid += dt;
      continue;
    }
    // vápenec ve vodě: těžký, ale voda ho brzdí a kolébá
    const br = Math.exp(-dt * 1.5);
    u.v[1] -= 15 * dt;
    for (let k = 0; k < 3; k++) {
      u.v[k] *= br;
      u.p[k] += u.v[k] * dt;
    }
    const l = Math.hypot(...u.w) * dt;
    if (l > 1e-5) {
      const o = norm(u.w),
        C = Math.cos(l),
        S = Math.sin(l),
        X = [0, 1, 2].map((s) => u.R.map((r) => r[s])),
        Y = X.map((x) => {
          const e = cross(o, x),
            g = dot(o, x) * (1 - C);
          return x.map((v, j) => v * C + e[j] * S + o[j] * g);
        });
      u.R = [0, 1, 2].map((j) => Y.map((x) => x[j]));
    }
    let nej = u.rr * 0.55,
      N = null;
    const zk = (e, x, y, z) => {
        if (e < nej) {
          nej = e;
          N = norm([x, y, z]);
        }
      },
      q = poleV(PSKALA, ...u.p);
    if (q) zk(q[0], q[1], q[2], q[3]);
    if (u.t > 0.5)
      for (const C of KOLI) {
        const M = C.M,
          e = u.p.map((v, i) => v - M[12 + i]);
        if (vzdal(u.p, C.s) > C.r + 2) continue;
        const g = poleV(C.P, ...[0, 4, 8].map((j) => (e[0] * M[j] + e[1] * M[j + 1] + e[2] * M[j + 2]) / (C.k * C.k)));
        if (g) zk(g[0] * C.k, ...[0, 1, 2].map((j) => M[j] * g[1] + M[4 + j] * g[2] + M[8 + j] * g[3]));
      }
    if (N) {
      const v = dot(u.v, N);
      u.p = posun(u.p, N, Math.min(u.rr * 0.55 - nej, 20 * dt));
      if (v < 0) {
        const t = posun(u.v, N, -v),
          o = cross(N, t);
        if (v < -1.5) {
          drobit(posun(u.p, N, -u.rr * 0.5), 4, 'pisek', 0.6, posun([0, 0.2, 0.4], N, 1));
          zvukJev('cink', u.p);
        }
        u.v = posun(
          t.map((x) => x * 0.86),
          N,
          -v * 0.32,
        );
        u.w = o.map((x) => (x / Math.max(0.4, u.rr)) * 0.8);
      }
      u.dot = (u.dot || 0) + dt;
      if ((Math.hypot(...u.v) < 0.7 && N[1] > 0.4) || u.dot > 5) {
        u.klid = 0.01;
        if (q && nej == q[0]) prichyt(u, N);
      }
    }
  }
}
const ulomkySeznam = () =>
  ULOMKY.filter((u) => Math.abs(u.p[1] - OKO[1]) < 44).map((u) => {
    const k = u.k * (1 - 0.98 * ss(40, 45, u.klid)); // nakonec se ztratí v písku
    return OBD(8, u.p, u.rr + 0.3, {
      M: new Float32Array([...[0, 1, 2].flatMap((s) => [...u.R.map((r) => r[s] * k), 0]), ...u.p, 1]),
      u,
    });
  });
