// A car model as one mesh: every part merged, its material's colour written on its corners, so that a car seen from
// some way off is one draw call. 성산로's cars are drawn so (town.js Street keeps the plates separate), and
// 백양로's past an arm's length (life.js Traffic: the full model, thirty meshes and a driver, only near the view).
// The glass is opaque dark grey, the wheels do not turn. Street lights the rear lenses when braking.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hasPicture, pcss, globalPatch } from './materials.js';

// The cars' bodies in plan, [length, width] in metres (blender/cars.py SPECS L and W, blender/town.py's bus): what a
// walker cannot walk into. A model's own box is some 25 cm wider, by its two door mirrors, which are no wall.
export const CAR_BODY = { sedan: [4.58, 1.77], sedan2: [4.66, 1.72], hatch: [3.43, 1.605], tico: [3.20, 1.40], van: [4.56, 1.69],
  taxi: [4.58, 1.77], bus: [10.6, 2.46] };

const GLASS = new THREE.Color(0.035, 0.045, 0.055);
const LAMP = { light_red: new THREE.Color(0.45, 0.02, 0.02), light_white: new THREE.Color(0.85, 0.85, 0.8), light_amber: new THREE.Color(0.85, 0.4, 0.04) };

// paint: 1 where the corner is body paint. keep(o): false for a mesh to leave out (the scooter's stand)
export function oneMesh(src, keep = null) {
  src.updateMatrixWorld(true);
  const geos = [], rear = [];
  let offset = 0;
  src.traverse((o) => {
    if (!o.isMesh || (keep && !keep(o))) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, m = o.material, name = m.name || '';
    if (name === 'light_red') rear.push([offset, n]);
    offset += n;
    const c = name.startsWith('glass') ? GLASS : LAMP[name] ?? (hasPicture(m) ? new THREE.Color(0.75, 0.75, 0.72) : m.color);
    const col = new Float32Array(n * 3), paint = new Float32Array(n).fill(name === 'car_paint' ? 1 : 0);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('paint', new THREE.BufferAttribute(paint, 1));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    geos.push(g);
  });
  const g = mergeGeometries(geos, false);
  g.userData.rear = rear;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// that mesh in a colour of its own: the shared corners, its own colours
export function painted(base, color) {
  const g = new THREE.BufferGeometry();
  g.setIndex(base.index);
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  const col = base.attributes.color.array.slice(), p = base.attributes.paint.array;
  for (let i = 0; i < p.length; i++) if (p[i]) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.boundingBox = base.boundingBox; g.boundingSphere = base.boundingSphere;
  g.userData.rear = base.userData.rear;
  return g;
}

// Only the lens colours change. Keep the car a single draw with the same material as its neighbours.
const BRAKE = new THREE.Color(5, 0.075, 0.025);
export function setBrakeLights(g, on) {
  if (!!g.userData.braking === on) return;
  g.userData.braking = on;
  const col = g.attributes.color, c = on ? BRAKE : LAMP.light_red;
  col.clearUpdateRanges();
  for (const [start, count] of g.userData.rear) {
    for (let i = start; i < start + count; i++) col.setXYZ(i, c.r, c.g, c.b);
    col.addUpdateRange(start * 3, count * 3);
  }
  col.needsUpdate = true;
}

// the one material all such cars share (dressed as the library's materials are: the soft shadows and the air)
let shared = null;
export function carMaterial() {
  if (shared) return shared;
  shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 });
  pcss(shared);
  shared.name = 'street_car';
  globalPatch(shared);
  return shared;
}
