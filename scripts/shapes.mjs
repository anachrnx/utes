// coral shapes: local coordinates in cm, foot at y=0, growing up; each returns a distance field or a mesh directly
import { sum, cells } from './noise.mjs';
const upMask = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const sm = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const BRANCHES = [];
{
  const r = upMask(4711);
  const grow = (p, d, l, w, g) => {
    const q = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l],
      w2 = w * 0.8;
    BRANCHES.push([...p, ...q, w, w2, g]);
    if (g >= 4) {
      return;
    }
    const n = g < 1 ? 5 : r() < 0.5 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n + r() * 0.3) * 6.283,
        s = g < 1 ? 0.95 : 0.62 + r() * 0.3;
      let t = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let u = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]];
      const m = Math.hypot(...u);
      u = u.map((x) => x / m);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      let e = [0, 1, 2].map((k) => d[k] + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * s);
      e[1] += 0.28;
      const h = Math.hypot(...e);
      grow(
        q,
        e.map((x) => x / h),
        l * (0.8 + r() * 0.22),
        w2,
        g + 1,
      );
    }
  };
  grow([0, -1.2, 0], [0, 1, 0], 2.2, 0.85, 0);
}
const droplets = (x, y, z, c) => {
  const ax = c[0],
    ay = c[1],
    az = c[2],
    bx = c[3] - ax,
    by = c[4] - ay,
    bz = c[5] - az,
    px = x - ax,
    py = y - ay,
    pz = z - az,
    t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (c[6] + (c[7] - c[6]) * t);
};
export const SDF = {
  branch: {
    m: [-9.5, 9.5, -1.8, 11, -9.5, 9.5],
    h: 0.23,
    f(x, y, z) {
      let d = 9;
      for (const c of BRANCHES) {
        const e = droplets(x, y, z, c);
        if (e < 2) d = sm(d, e, 0.35);
        else if (e < d) d = e;
      }
      return d - sum(x * 1.4, y * 1.4, z * 1.4) * 0.09;
    },
    e(x, y, z) {
      let s = 0,
        b = 9;
      for (const c of BRANCHES) {
        const e = Math.abs(droplets(x, y, z, c));
        if (e < b) {
          b = e;
          const q = Math.hypot(x - c[3], y - c[4], z - c[5]);
          s = c[8] >= 4 ? Math.max(0, 1 - q / 1.5) : 0;
        }
      }
      return [0.5 + sum(x * 0.4, y * 0.4, z * 0.4) * 0.6, 0, s, Math.min(1, Math.max(0, y / 9))];
    },
  },
  brain: {
    m: [-8.4, 8.4, -2, 7.6, -8.4, 8.4],
    h: 0.19,
    l(x, y, z) {
      const a = x + sum(x * 0.3, y * 0.3, z * 0.3 + 4) * 2.2,
        b = y + sum(x * 0.3 + 9, y * 0.3, z * 0.3) * 2.2,
        c = z + sum(x * 0.3, y * 0.3 + 7, z * 0.3) * 2.2;
      return Math.min(1, Math.abs(sum(a * 0.98, b * 0.98, c * 0.98)) * 3.9);
    },
    f(x, y, z) {
      const k = Math.hypot(x / 7.4, y / 6.2, z / 7.1);
      let d = (k - 1) * 6.3;
      d -= sum(x * 0.16, y * 0.16, z * 0.16) * 0.9;
      return Math.abs(d) < 1.4 ? d - (this.l(x, y, z) - 0.5) * 0.36 : d;
    },
    e(x, y, z) {
      return [this.l(x, y, z), 0, 0, 0.5 + sum(x * 0.2, y * 0.2, z * 0.2) * 0.7];
    },
  },
  plate: {
    m: [-9.8, 9.8, -1.6, 9.6, -9.8, 9.8],
    h: 0.21,
    D: [
      [0, 1.4, 0, 7.6, 0.2],
      [-1.6, 3.7, 0.8, 6.2, 2.1],
      [1.4, 5.6, -0.6, 4.9, 4],
      [-0.4, 7.3, 0.3, 3.4, 5.3],
    ],
    f(x, y, z) {
      let d = Math.hypot(x, z) - 1.1 + Math.max(0, y - 6.5);
      d = Math.max(d, -y - 1.6);
      for (const [cx, cy, cz, R, f] of this.D) {
        const a = x - cx,
          c = z - cz,
          r = Math.hypot(a, c),
          t = Math.atan2(c, a),
          R2 = R * (1 + 0.13 * Math.sin(t * 3 + f) + 0.07 * Math.sin(t * 7 + f * 2)),
          v = cy - 1.2 + r * r * 0.03 + Math.sin(t * 5 + f) * 0.045 * r + sum(a * 0.35, c * 0.35, f) * 0.45;
        const s = Math.abs(y - v) - (0.34 - (0.16 * r) / R);
        d = sm(d, Math.max(s * 0.86, r - R2), 0.4);
      }
      return d - sum(x * 1.9, y * 1.9, z * 1.9) * 0.07;
    },
    e(x, y, z) {
      let b = 9,
        o = 0;
      for (const [cx, cy, cz, R] of this.D) {
        const r = Math.hypot(x - cx, z - cz),
          v = Math.abs(y - (cy - 1.2 + r * r * 0.03));
        if (v < b && r < R * 1.25) {
          b = v;
          o = r / R;
        }
      }
      return [Math.min(1, o), 0, Math.max(0, Math.min(1, (o - 0.82) * 5)), 0.5];
    },
  },
  sponge: {
    m: [-5.6, 5.6, -1.4, 12.6, -5.6, 5.6],
    h: 0.21,
    T: [
      [0, 0, 0.6, 10.8, 0.4, 1.45],
      [-2.1, 0.7, -1.7, 8.2, 1.0, 1.25],
      [2.2, 0.5, 1.9, 9.0, -0.7, 1.3],
      [0.8, -2.1, 1.6, 6.2, -1.5, 1.15],
      [-1.5, 2.2, -2.0, 5.0, 1.7, 1.05],
    ],
    f(x, y, z) {
      let d = 9,
        v = -9;
      for (const [a, c, sx, h, sz, w] of this.T) {
        const e = droplets(x, y, z, [a * 0.35, -1, c * 0.35, a + sx, h, c + sz, w * 0.8, w]);
        d = sm(d, Math.max(e, y - h), 0.7);
        v = Math.max(
          v,
          -Math.max(
            Math.hypot(x - a - sx - (y - h) * (sx / h), z - c - sz - (y - h) * (sz / h)) - w * 0.66,
            h - 3.6 - y,
          ),
        );
      }
      d -= sum(x * 0.9, y * 0.45, z * 0.9) * 0.22 + sum(x * 2.6, y * 2.6, z * 2.6) * 0.05;
      return Math.max(d, v);
    },
    e(x, y, z) {
      let s = 0;
      for (const [a, c, sx, h, sz] of this.T) s = Math.max(s, 1 - Math.hypot(x - a - sx, y - h, z - c - sz) / 2);
      return [0.5 + sum(x * 0.5, y * 0.5, z * 0.5) * 0.6, 0, Math.max(0, s), 0.5];
    },
  },
};
// tubes along a polyline → mesh
function tube(M, B, W, sides, e) {
  const o = M.P.length / 3,
    n = B.length;
  let u = null;
  for (let i = 0; i < n; i++) {
    const a = B[Math.max(0, i - 1)],
      b = B[Math.min(n - 1, i + 1)],
      d = [0, 1, 2].map((k) => b[k] - a[k]),
      l = Math.hypot(...d) || 1;
    d.forEach((_, k) => (d[k] /= l));
    let t = u || (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const q = t[0] * d[0] + t[1] * d[1] + t[2] * d[2];
    t = t.map((x, k) => x - d[k] * q);
    const m = Math.hypot(...t) || 1;
    u = t.map((x) => x / m);
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    for (let j = 0; j < sides; j++) {
      const f = (j / sides) * 6.2832,
        c = Math.cos(f),
        s = Math.sin(f),
        N = [0, 1, 2].map((k) => u[k] * c + v[k] * s);
      M.P.push(...B[i].map((x, k) => x + N[k] * W[i]));
      M.N.push(...(i == n - 1 ? d : N));
      M.E.push(...e(i / (n - 1)));
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = o + i * sides + j,
        b = o + i * sides + ((j + 1) % sides);
      M.I.push(a, b, a + sides, b, b + sides, a + sides);
    }
}
export const SITE = {
  fan() {
    const M = { P: [], N: [], E: [], I: [] },
      r = upMask(33);
    const grow = (p, a, l, w, g) => {
      const B = [p],
        W = [w];
      let q = p,
        b = a;
      for (let i = 1; i <= 3; i++) {
        b += (r() - 0.5) * 0.22;
        q = [q[0] + (Math.sin(b) * l) / 3, q[1] + (Math.cos(b) * l) / 3, q[2] + (r() - 0.5) * 0.22];
        B.push(q);
        W.push(w * (1 - 0.09 * i));
      }
      const h = g / 10;
      tube(M, B, W, g > 4 ? 4 : 6, (t) => [0.4 + r() * 0.2, Math.min(1, q[1] / 22), h, h]);
      if (g >= 10 || Math.hypot(q[0] * 1.05, q[1] - 8.5) > 11.5 + r() * 2) return;
      const s = 0.3 + r() * 0.18;
      grow(q, b * 0.93 - s, l * (0.86 + r() * 0.1), w * 0.82, g + 1);
      grow(q, b * 0.93 + s * (0.8 + r() * 0.4), l * (0.86 + r() * 0.1), w * 0.82, g + 1);
    };
    grow([0, -1, 0], 0, 3.0, 0.3, 0);
    return M;
  },
  mushroom() {
    const M = { P: [], N: [], E: [], I: [] },
      r = upMask(57),
      Rr = (f) => 5.4 * (1 + 0.13 * Math.sin(f * 3 + 1) + 0.09 * Math.sin(f * 5 + 2) + 0.05 * Math.sin(f * 9)),
      H = (x, z) => {
        const q = Math.hypot(x, z),
          f = Math.atan2(z, x),
          u = q / Rr(f);
        return (
          4.4 - 2.6 * u * u + 0.55 * Math.sin(f * 5 + 0.4) * u * u + 0.45 * Math.sin(x * 1.1 + 1) * Math.cos(z * 1.2)
        );
      };
    const na = 26,
      nr = 12;
    for (let i = 0; i <= nr; i++)
      for (let j = 0; j <= na * 2; j++) {
        const f = (j / na) * Math.PI,
          u = i <= 9 ? i / 9 : 1 - (i - 9) * 0.21,
          R = Rr(f) * u,
          x = Math.cos(f) * R,
          z = Math.sin(f) * R,
          y = i <= 9 ? H(x, z) : H(Math.cos(f) * Rr(f), Math.sin(f) * Rr(f)) - (i - 9) * 1.15;
        M.P.push(x, y, z);
        const n = [
            Math.cos(f) * (u ** 3 + (i > 9 ? 0.6 : 0)),
            i > 9 ? -0.5 : 1 - 0.5 * u,
            Math.sin(f) * (u ** 3 + (i > 9 ? 0.6 : 0)),
          ],
          l = Math.hypot(...n);
        M.N.push(...n.map((v) => v / l));
        M.E.push(0.1, 0, 0, 0);
      }
    for (let i = 0; i < nr; i++)
      for (let j = 0; j < na * 2; j++) {
        const a = i * (na * 2 + 1) + j;
        M.I.push(a, a + 1, a + na * 2 + 1, a + 1, a + na * 2 + 2, a + na * 2 + 1);
      }
    const n = 620;
    for (let i = 0; i < n; i++) {
      const f = i * 2.39996 + r() * 0.2,
        q = Math.sqrt((i + 0.5) / n) * 1.01,
        R = Rr(f) * q,
        x = Math.cos(f) * R,
        z = Math.sin(f) * R,
        y = H(x, z),
        e = 0.3,
        d = [
          -(H(x + e, z) - H(x - e, z)) / 0.6 + (r() - 0.5) * 0.7,
          1,
          -(H(x, z + e) - H(x, z - e)) / 0.6 + (r() - 0.5) * 0.7,
        ],
        l = Math.hypot(...d),
        L = 0.62 + r() * 0.5,
        B = [],
        W = [];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        B.push([x + (d[0] / l) * L * t, y - 0.05 + (d[1] / l) * L * t - 0.1 * t * t * q, z + (d[2] / l) * L * t]);
        W.push([0.085, 0.075, 0.075, 0.17, 0.05][j]);
      }
      const c = 0.35 + 0.4 * r();
      tube(M, B, W, 5, (t) => [c + 0.25 * t, t * 0.25, t > 0.6 ? 1 : 0, t]);
    }
    return M;
  },
  anemone() {
    const M = { P: [], N: [], E: [], I: [] },
      r = upMask(91);
    tube(
      M,
      [
        [0, -1, 0],
        [0, 0.4, 0],
        [0, 1.6, 0],
        [0, 2, 0],
      ],
      [2.6, 3, 4.1, 0.2],
      22,
      (t) => [0.2, 0, 0, 0.2],
    );
    for (let i = 0; i < 170; i++) {
      const f = i * 2.39996,
        q = Math.sqrt((i + 0.5) / 170),
        R = q * 3.9,
        x = Math.cos(f) * R,
        z = Math.sin(f) * R,
        L = 2.6 + r() * 1.7 + q * 0.8,
        s = 0.25 + q * 0.95,
        k = (r() - 0.5) * 1.4,
        B = [],
        W = [];
      for (let j = 0; j <= 7; j++) {
        const t = j / 7,
          o = s * (t + 0.35 * t * t);
        B.push([
          x + Math.cos(f) * o * L * 0.62 + Math.sin(f + t * 2) * k * t * 0.8,
          1.7 - q * q * 0.5 + L * (t - 0.34 * q * t * t),
          z + Math.sin(f) * o * L * 0.62 + Math.cos(f + t * 2) * k * t * 0.8,
        ]);
        W.push(0.27 * (1 - 0.35 * t) * (j == 6 ? 1.22 : j == 7 ? 0.5 : 1));
      }
      const n = r();
      tube(M, B, W, 7, (t) => [n, t, t > 0.8 ? 1 : 0, t]);
    }
    return M;
  },
};
