/**
 * Review R11.2 (B5): the normals of a row of the pad that is there twice (one copy per edge of the wound, with no
 * triangles between them). Where the two copies are drawn at the same place, they get the normal that one vertex would
 * get in a mesh without the doubled row (round 11.1): the face normals of all triangles at either copy, summed in the
 * order of the index in single precision and then normalised, exactly as Three.js computes vertex normals. Averaging the
 * two normals that Three.js gives each copy differed by up to half a degree.
 */
import * as THREE from 'three';

/** For each joined pair (a, b): both copies get the normal of the vertex they stand for. */
export function joinNormals(geo: THREE.BufferGeometry, pairs: [number, number][]): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const index = geo.index;
  if (!index || !pairs.length) return;
  const slot = new Map<number, number>();
  pairs.forEach(([a, b], k) => {
    slot.set(a, k);
    slot.set(b, k);
  });
  // Single precision, as the normal attribute in which Three.js sums.
  const acc = new Float32Array(3 * pairs.length);
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const v = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!v.some((q) => slot.has(q))) continue;
    pA.fromBufferAttribute(pos, v[0] as number);
    pB.fromBufferAttribute(pos, v[1] as number);
    pC.fromBufferAttribute(pos, v[2] as number);
    cb.subVectors(pC, pB);
    ab.subVectors(pA, pB);
    cb.cross(ab);
    for (const q of v) {
      const k = slot.get(q);
      if (k === undefined) continue;
      acc[3 * k] = (acc[3 * k] as number) + cb.x;
      acc[3 * k + 1] = (acc[3 * k + 1] as number) + cb.y;
      acc[3 * k + 2] = (acc[3 * k + 2] as number) + cb.z;
    }
  }
  const n = new THREE.Vector3();
  pairs.forEach(([a, b], k) => {
    n.set(acc[3 * k] as number, acc[3 * k + 1] as number, acc[3 * k + 2] as number).normalize();
    nor.setXYZ(a, n.x, n.y, n.z);
    nor.setXYZ(b, n.x, n.y, n.z);
  });
  nor.needsUpdate = true;
}
