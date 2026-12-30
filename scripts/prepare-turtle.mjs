// converts the turtle model ("Sea Turtle", vinish.dev, CC BY 4.0) to a small binary file and images in data/
// run: node scripts/prepare-turtle.mjs ../downloaded-turtle/sea-turtle.glb
import fs from 'fs';
import { execFileSync } from 'child_process';
const b = fs.readFileSync(process.argv[2]),
  jl = b.readUInt32LE(12),
  g = JSON.parse(b.subarray(20, 20 + jl)),
  B = b.subarray(28 + jl);
const acc = (i) => {
  const a = g.accessors[i],
    v = g.bufferViews[a.bufferView],
    k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
    T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType],
    z = T.BYTES_PER_ELEMENT,
    st = v.byteStride || k * z,
    o = (v.byteOffset || 0) + (a.byteOffset || 0),
    r = new T(a.count * k),
    d = new DataView(B.buffer, B.byteOffset + o);
  const c = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8' }[a.componentType];
  for (let n = 0; n < a.count; n++) for (let j = 0; j < k; j++) r[n * k + j] = d[c](n * st + j * z, true);
  return r;
};
const sk = g.skins[0],
  J = sk.joints,
  parent = J.map((j) => J.findIndex((p) => (g.nodes[p].children || []).includes(j)));
const V = [],
  I = [];
let zc = 0;
for (const m of g.meshes) {
  const p = m.primitives[0],
    a = p.attributes,
    P = acc(a.POSITION),
    N = acc(a.NORMAL),
    U = acc(a.TEXCOORD_0),
    K = acc(a.JOINTS_0),
    W = acc(a.WEIGHTS_0);
  for (let i = 0; i < P.length / 3; i++)
    V.push([
      P[i * 3],
      P[i * 3 + 1],
      P[i * 3 + 2],
      N[i * 3],
      N[i * 3 + 1],
      N[i * 3 + 2],
      U[i * 2],
      U[i * 2 + 1],
      p.material,
      ...K.subarray(i * 4, i * 4 + 4),
      ...W.subarray(i * 4, i * 4 + 4),
    ]);
  for (const q of acc(p.indices)) I.push(q + zc);
  zc = V.length;
}
const KL = ['Swim', 'Glide'],
  FR = 48,
  clipName = [];
for (const n of KL) {
  const a = g.animations.find((x) => x.name == n),
    D = Math.max(...a.samplers.map((s) => acc(s.input).at(-1)));
  const f = new Float32Array(FR * J.length * 7);
  J.forEach((j, ji) => {
    const nd = g.nodes[j];
    for (let k = 0; k < FR; k++) {
      f.set([...(nd.rotation || [0, 0, 0, 1]), ...(nd.translation || [0, 0, 0])], (k * J.length + ji) * 7);
    }
    for (const c of a.channels.filter((c) => c.target.node == j)) {
      const s = a.samplers[c.sampler],
        t = acc(s.input),
        v = acc(s.output),
        z = c.target.path == 'rotation' ? 4 : 3;
      for (let k = 0; k < FR; k++) {
        const x = (k / FR) * D;
        let i = 0;
        while (i < t.length - 2 && t[i + 1] < x) i++;
        const u = Math.max(0, Math.min(1, (x - t[i]) / ((t[i + 1] ?? t[i] + 1) - t[i])));
        let A = [...v.subarray(i * z, i * z + z)],
          C = [...v.subarray(Math.min(i + 1, t.length - 1) * z, Math.min(i + 1, t.length - 1) * z + z)];
        if (z == 4 && A.reduce((q, y, h) => q + y * C[h], 0) < 0) C = C.map((y) => -y);
        const r = A.map((y, h) => y + (C[h] - y) * u),
          l = z == 4 ? Math.hypot(...r) : 1;
        f.set(
          r.map((y) => y / l),
          (k * J.length + ji) * 7 + (z == 4 ? 0 : 4),
        );
      }
    }
  });
  clipName.push({ n, D, f });
}
const hl = JSON.stringify({
  b: V.length,
  i: I.length,
  bones: J.length,
  names: J.map((j) => g.nodes[j].name),
  parent,
  FR,
  D: clipName.map((k) => k.D),
});
const hb = Buffer.from(hl.padEnd(Math.ceil(hl.length / 4) * 4)),
  vb = Buffer.alloc(V.length * 36);
V.forEach((v, i) => {
  const o = i * 36;
  for (let k = 0; k < 3; k++) vb.writeFloatLE(v[k], o + k * 4);
  for (let k = 0; k < 3; k++) vb.writeInt8(Math.round(v[3 + k] * 127), o + 12 + k);
  vb.writeInt8(v[8], o + 15);
  vb.writeFloatLE(v[6], o + 16);
  vb.writeFloatLE(v[7], o + 20);
  for (let k = 0; k < 4; k++) vb.writeUInt8(v[9 + k], o + 24 + k);
  for (let k = 0; k < 4; k++) vb.writeUInt16LE(Math.round(v[13 + k]), o + 28 + k * 2);
});
const l4 = Buffer.alloc(4);
l4.writeUInt32LE(hb.length);
const f32 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
fs.writeFileSync(
  'data/turtle.bin',
  Buffer.concat([
    l4,
    hb,
    vb,
    f32(new Float32Array(acc(sk.inverseBindMatrices))),
    ...clipName.map((k) => f32(k.f)),
    f32(new Uint16Array(I)),
  ]),
);
const im = (n, out, px, q) => {
  const i = g.images.find((x) => x.name == n),
    v = g.bufferViews[i.bufferView];
  execFileSync('magick', ['jpg:-', '-resize', px + 'x' + px, '-quality', q, 'data/' + out + '.jpg'], {
    input: B.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength),
  });
};
im('Body_col', 'turtle-body-color', 2048, '86');
im('Body_nrm', 'turtle-body-normals', 1024, '88');
im('Head_col', 'turtle-head-color', 1024, '88');
im('Head_nrm', 'turtle-head-normals', 1024, '86');
im('Eye_col', 'turtle-eye-color', 128, '90');
console.log(hl, (fs.statSync('data/turtle.bin').size / 1e6).toFixed(2) + ' MB');
