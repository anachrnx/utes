// loads a GLB: positions, normals, uv, indices, images
import fs from 'fs';
export function glb(p) {
  const b = fs.readFileSync(p),
    jl = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + jl)),
    B = b.subarray(28 + jl);
  const acc = (i) => {
    const a = g.accessors[i],
      v = g.bufferViews[a.bufferView],
      o = (v.byteOffset || 0) + (a.byteOffset || 0),
      n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    return new T(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + n * T.BYTES_PER_ELEMENT));
  };
  const m = g.meshes[0].primitives[0];
  return {
    P: acc(m.attributes.POSITION),
    N: acc(m.attributes.NORMAL),
    U: acc(m.attributes.TEXCOORD_0),
    I: acc(m.indices),
    img: g.images.map((i) => {
      const v = g.bufferViews[i.bufferView];
      return B.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    }),
  };
}
