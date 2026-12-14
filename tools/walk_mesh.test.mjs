import test from 'node:test';
import assert from 'node:assert/strict';
import { compactWalk, walkCodec } from './walk_mesh.mjs';

test('걷는 면은 뒤집은 삼각형만 합치고 대각선이 다른 양면을 보존', async () => {
  const codec = await walkCodec(), [, E] = codec;
  const mesh = new E.Mesh(), builder = new E.MeshBuilder(), encoder = new E.Encoder(), out = new E.DracoInt8Array();
  try {
    const xyz = [0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1];
    builder.AddFloatAttributeToMesh(mesh, E.POSITION, 8, 3, Float32Array.from([...xyz, ...xyz]));
    // Same four corners in two sets of vertices. Only the last face repeats.
    const faces = [0, 1, 2, 0, 2, 3, 7, 6, 5, 7, 5, 4, 6, 5, 4];
    builder.AddFacesToMesh(mesh, faces.length / 3, Uint32Array.from(faces));
    const n = encoder.EncodeMeshToDracoBuffer(mesh, out);
    assert.ok(n > 0);
    const bytes = Buffer.from(Array.from({ length: n }, (_, i) => out.GetValue(i)));
    const walk = compactWalk(codec, bytes);
    assert.equal(walk.indices, 4 * 3);
    assert.equal(compactWalk(codec, walk.data).indices, walk.indices);
  } finally {
    for (const o of [out, encoder, builder, mesh]) E.destroy(o);
  }
});
