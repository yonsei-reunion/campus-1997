// Only walk_stairs in the game's split GLBs. The player tests both sides, and only
// reads positions. Opposite sides of a quad may be triangulated on different diagonals.
import { createRequire } from 'node:module';

const requireWeb = createRequire(new URL('../web/package.json', import.meta.url));
let modules;
export function walkCodec() {
  const draco = requireWeb('draco3dgltf');
  return modules ??= Promise.all([draco.createDecoderModule(), draco.createEncoderModule()]);
}

// Compare positions exactly, also on decoding the candidate. A triangle with two
// identical points cannot be hit. Keep one copy of every other unordered triple.
function read(D, bytes, points = new Map()) {
  const decoder = new D.Decoder(), buf = new D.DecoderBuffer(), mesh = new D.Mesh();
  const xyz = new D.DracoFloat32Array(), tri = new D.DracoInt32Array();
  try {
    buf.Init(bytes, bytes.length);
    if (!decoder.DecodeBufferToMesh(buf, mesh).ok()) throw Error('walk_stairs decode failed');
    const a = decoder.GetAttribute(mesh, decoder.GetAttributeId(mesh, D.POSITION));
    if (!decoder.GetAttributeFloatForAllPoints(mesh, a, xyz)) throw Error('walk_stairs positions missing');
    const count = mesh.num_points(), ids = new Uint32Array(count), pos = [], faces = [], keys = new Set();
    for (let i = 0; i < count; i++) {
      const x = xyz.GetValue(3 * i), y = xyz.GetValue(3 * i + 1), z = xyz.GetValue(3 * i + 2);
      const k = x + ',' + y + ',' + z;
      if (!points.has(k)) { points.set(k, points.size); pos.push(x, y, z); }
      ids[i] = points.get(k);
    }
    for (let i = 0; i < mesh.num_faces(); i++) {
      decoder.GetFaceFromMesh(mesh, i, tri);
      const x = ids[tri.GetValue(0)], y = ids[tri.GetValue(1)], z = ids[tri.GetValue(2)];
      if (x === y || y === z || x === z) continue;
      const k = [x, y, z].sort((a, b) => a - b).join(',');
      if (keys.has(k)) continue;
      keys.add(k);
      faces.push(x, y, z);
    }
    return { points, pos, faces, keys, count, indices: mesh.num_faces() * 3 };
  } finally {
    for (const o of [tri, xyz, mesh, buf, decoder]) D.destroy(o);
  }
}

export function compactWalk([D, E], bytes) {
  const src = read(D, bytes);
  const mesh = new E.Mesh(), builder = new E.MeshBuilder(), encoder = new E.Encoder(), out = new E.DracoInt8Array();
  try {
    builder.AddFloatAttributeToMesh(mesh, E.POSITION, src.pos.length / 3, 3, Float32Array.from(src.pos));
    builder.AddFacesToMesh(mesh, src.faces.length / 3, Uint32Array.from(src.faces));
    encoder.SetSpeedOptions(4, 4);
    encoder.SetAttributeQuantization(E.POSITION, 16);
    const n = encoder.EncodeMeshToDracoBuffer(mesh, out);
    if (n <= 0) throw Error('walk_stairs encode failed');
    const data = Buffer.alloc(n);
    for (let i = 0; i < n; i++) data[i] = out.GetValue(i);
    // Requantizing a different extent might move a vertex. Keep the original in that case.
    const check = read(D, data, src.points);
    if (check.keys.size !== src.keys.size || [...check.keys].some((key) => !src.keys.has(key))) {
      console.warn('walk_stairs: coordinates changed, keeping original');
      return null;
    }
    return { data, count: check.count, indices: check.indices };
  } finally {
    for (const o of [out, encoder, builder, mesh]) E.destroy(o);
  }
}
