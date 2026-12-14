/**
 * The drawn surface of the pad (round 11.2a): a grid with the row on the wound twice, one copy for each wound edge, and
 * how the two copies are lit where the wound is closed. Apart from the view, so that it can be checked without WebGL.
 */
import * as THREE from 'three';

export const PAD_W = 60;
export const PAD_D = 40;
/** Pad mesh resolution: 0,5 mm between vertices, finer than the tented area. */
export const PAD_SEG_W = 120;
export const PAD_SEG_D = 80;
/** Round 11.2a: the row of the pad's vertices on the wound (z = 0); it is there twice, once for each wound edge. */
export const PAD_ROW_WOUND = PAD_SEG_D / 2;
/** Vertices per row of the pad. */
export const PAD_COLS = PAD_SEG_W + 1;

/**
 * The surface of the pad as a grid in the plane y = 0: x from −PAD_W/2 to +PAD_W/2 in each row, rows from z = −PAD_D/2
 * to +PAD_D/2. Round 11.2a: the row on the wound (z = 0) is there twice, the first copy belonging to edge A (z < 0) and
 * the second to edge B (z > 0), with no triangles between the two: where the wound opens the edges part; elsewhere the
 * two copies are drawn at the same place.
 */
export function padGeometry(): THREE.BufferGeometry {
  const rows = PAD_SEG_D + 2;
  const pos = new Float32Array(rows * PAD_COLS * 3);
  for (let r = 0; r < rows; r++) {
    const k = r <= PAD_ROW_WOUND ? r : r - 1;
    for (let i = 0; i < PAD_COLS; i++) pos.set([-PAD_W / 2 + (PAD_W * i) / PAD_SEG_W, 0, -PAD_D / 2 + (PAD_D * k) / PAD_SEG_D], (r * PAD_COLS + i) * 3);
  }
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    if (r === PAD_ROW_WOUND) continue;
    for (let i = 0; i < PAD_SEG_W; i++) {
      const a = r * PAD_COLS + i;
      const c = a + PAD_COLS;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
/** The wound edge a vertex of the pad belongs to (by its row; it matters on the wound itself). */
export const padSide = (i: number): 'A' | 'B' => (i < (PAD_ROW_WOUND + 1) * PAD_COLS ? 'A' : 'B');

/** The triangles of the pad that touch the row on the wound, per copy of that row (cached per geometry). */
const touching = new WeakMap<THREE.BufferGeometry, Map<number, number[]>>();

/**
 * Review R11.2 (B5): where the two copies of the wound row lie together (closer than `closed`, mm), both get the normal
 * of the whole surface there: the sum of the area-weighted normals of the triangles on both sides, as for one vertex of
 * a pad without a cut (round 11.1), and not the mean of the two one-sided normals (up to 0,5° off). Returns the widest gap
 * between the copies and the highest point of each edge's row.
 */
export function joinWoundNormals(geo: THREE.BufferGeometry, closed: number): { gap: number; lift: { A: number; B: number } } {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const index = geo.index as THREE.BufferAttribute;
  let near = touching.get(geo);
  if (!near) {
    near = new Map();
    const first = PAD_ROW_WOUND * PAD_COLS;
    const last = first + 2 * PAD_COLS;
    for (let t = 0; t < index.count; t += 3) {
      for (let k = 0; k < 3; k++) {
        const v = index.getX(t + k);
        if (v >= first && v < last) near.set(v, [...(near.get(v) ?? []), t]);
      }
    }
    touching.set(geo, near);
  }
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const sum = (v: number, out: THREE.Vector3) => {
    for (const t of near.get(v) ?? []) {
      a.fromBufferAttribute(pos, index.getX(t));
      b.fromBufferAttribute(pos, index.getX(t + 1));
      c.fromBufferAttribute(pos, index.getX(t + 2));
      cb.subVectors(c, b);
      ab.subVectors(a, b);
      out.add(cb.cross(ab));
    }
  };
  let gap = 0;
  const lift = { A: -Infinity, B: -Infinity };
  for (let i = 0; i < PAD_COLS; i++) {
    const va = PAD_ROW_WOUND * PAD_COLS + i;
    const vb = va + PAD_COLS;
    lift.A = Math.max(lift.A, pos.getY(va));
    lift.B = Math.max(lift.B, pos.getY(vb));
    const d = Math.hypot(pos.getX(va) - pos.getX(vb), pos.getY(va) - pos.getY(vb), pos.getZ(va) - pos.getZ(vb));
    gap = Math.max(gap, d);
    if (d > closed) continue;
    const n = new THREE.Vector3();
    sum(va, n);
    sum(vb, n);
    n.normalize();
    nor.setXYZ(va, n.x, n.y, n.z);
    nor.setXYZ(vb, n.x, n.y, n.z);
  }
  nor.needsUpdate = true;
  return { gap, lift };
}
