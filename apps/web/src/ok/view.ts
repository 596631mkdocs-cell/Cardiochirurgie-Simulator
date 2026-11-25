/**
 * Three.js view of the OK-simulator. Draws what OrSim computes; no physics here. Units: millimetres. The scene is lit
 * and coloured after the art direction (§17): dark drapes, neutral instruments. Round 7: the pad deforms (tenting
 * under the tip, lifting on the far side, holes dragged by the needle, dents from the shaft, the exit hole pulled by
 * the thread), blanches where it is loaded, keeps its holes and slits, and the thread runs through the track.
 */
import * as THREE from 'three';
import { indentForce, needlePoint, type OrSim, type Vec3 } from './sim';

const TISSUE = new THREE.Color('#b8524f');
const PALE = new THREE.Color('#f2d9d2');
const HOLE = new THREE.Color('#4a0d12');
const TORN = new THREE.Color('#2a0508');
const PAD_W = 60;
const PAD_D = 40;
/** Pad mesh resolution: 0,5 mm between vertices, finer than the tented area. */
const PAD_SEG_W = 120;
const PAD_SEG_D = 80;
/** Visual caps: how far a dragged hole or the thread visibly pulls the surface (mm). */
const DRAG_MAX = 3;
const BRIDGE_MAX = 1.5;
/** Radius of a hole and half-width of a slit as drawn (mm). */
const HOLE_R = 0.3;
const SLIT_R = 0.22;
/** Blanching starts at half the blanching threshold and is full at one and a half times it. */
const BLANCH_FROM = 0.5;
/** Most of the colour a loaded spot can take on (it never turns white). */
const BLANCH_MAX = 0.85;
/** The blanched spot is wider than the tent itself. */
const BLANCH_WIDTH = 1.6;
/** Degrees of the needle drawn as the tapered point. */
const TIP_DEG = 12;
/** Points in the thread buffer (track plus tail plus loose strand). */
const THREAD_PTS = 200;
/** Lift of a thread lying on the surface, so that it does not flicker into the pad (mm). */
const THREAD_LIFT = 0.12;
/** Camera relative to what it looks at in the overview: close, from the near side and slightly to the left (mm). */
const CAMERA_OFFSET: Vec3 = [-30, 53, -49];

export interface ViewInput {
  c: Vec3;
  theta: number;
}

/** Planar distance from (x, z) to a polyline on the surface. */
function polyDistance(poly: Vec3[], x: number, z: number): number {
  if (poly.length === 1) {
    const p = poly[0] as Vec3;
    return Math.hypot(x - p[0], z - p[2]);
  }
  let best = Infinity;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Vec3;
    const b = poly[i] as Vec3;
    const abx = b[0] - a[0];
    const abz = b[2] - a[2];
    const l2 = abx * abx + abz * abz;
    const f = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * abx + (z - a[2]) * abz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (a[0] + abx * f), z - (a[2] + abz * f)));
  }
  return best;
}

export class OrView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private pad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private basePos: Float32Array;
  private needle = new THREE.Group();
  private holder = new THREE.Group();
  private forceps = new THREE.Group();
  private suture: THREE.Line;
  private sutureBuf = new Float32Array(THREAD_PTS * 3);
  private marks = new THREE.Group();
  private done = new THREE.Group();
  private sim: OrSim | null = null;
  private frames: number[] = [];
  private wasDeformed = false;
  fps = 0;
  fpsMin = 0;
  onFrame?: (dt: number) => void;
  private last = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.xr.enabled = true;
    this.scene.background = new THREE.Color('#10302c');
    // Surgeon's view: close, from the near side and slightly to the left, so the needle curve is seen at an angle
    // rather than edge-on.
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
    this.setLoupe(1, [0, -1, 1]);
    this.scene.add(new THREE.HemisphereLight('#dfe8f0', '#20302c', 1.1));
    const key = new THREE.DirectionalLight('#ffffff', 1.6);
    key.position.set(-30, 120, -60);
    this.scene.add(key);
    // Drapes and the pad.
    const drape = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), new THREE.MeshStandardMaterial({ color: '#1d5a52', roughness: 0.95 }));
    drape.rotation.x = -Math.PI / 2;
    drape.position.y = -8;
    this.scene.add(drape);
    const base = new THREE.Mesh(new THREE.BoxGeometry(PAD_W + 4, 6, PAD_D + 4), new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.8 }));
    base.position.y = -7;
    this.scene.add(base);
    const geo = new THREE.PlaneGeometry(PAD_W, PAD_D, PAD_SEG_W, PAD_SEG_D);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    this.basePos = new Float32Array(pos.array as Float32Array);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) colors.set([TISSUE.r, TISSUE.g, TISSUE.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.pad = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
    this.scene.add(this.pad);
    // The pad's sides; the top face stays open so that a dent in the surface does not show the box through it.
    const sideMat = new THREE.MeshStandardMaterial({ color: '#8f3f3d', roughness: 0.7 });
    const open = new THREE.MeshBasicMaterial({ visible: false });
    const side = new THREE.Mesh(new THREE.BoxGeometry(PAD_W, 4, PAD_D), [sideMat, sideMat, open, sideMat, sideMat, sideMat]);
    side.position.y = -2.02;
    this.scene.add(side);
    const wound = new THREE.Mesh(new THREE.BoxGeometry(PAD_W * 0.7, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: '#3b0d10', roughness: 0.4 }));
    wound.position.set(0, -0.15, 0);
    this.scene.add(wound);
    // Instruments: a curved 3/8 needle, a needle holder whose shaft lies along the rotation axis
    // (wrist rotation drives the needle), and forceps for counter traction.
    const steel = new THREE.MeshStandardMaterial({ color: '#c9d1d9', metalness: 0.9, roughness: 0.25 });
    this.needleSteel = steel;
    this.scene.add(this.needle);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 70, 16), steel);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 36;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), new THREE.MeshStandardMaterial({ color: '#8b949e', metalness: 0.8, roughness: 0.35 }));
    this.holder.add(shaft, jaw);
    this.scene.add(this.holder);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 60, 12), steel);
    arm.rotation.z = Math.PI / 2 - 0.25;
    arm.position.set(-30, 8, 0);
    this.forceps.add(arm);
    this.forceps.position.set(-6, 0.6, -3);
    this.scene.add(this.forceps);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sutureBuf, 3));
    sg.setDrawRange(0, 0);
    this.suture = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: '#4a78d4' }));
    this.suture.frustumCulled = false;
    this.scene.add(this.suture, this.marks, this.done);
  }

  private needleSteel: THREE.Material;

  /** Viewing distance as through loupes: magnification 1 is the overview, larger brings the camera closer to `focus`. */
  setLoupe(magnification: number, focus: Vec3) {
    const k = 1 / Math.max(1, magnification);
    this.camera.position.set(focus[0] + CAMERA_OFFSET[0] * k, focus[1] + CAMERA_OFFSET[1] * k, focus[2] + CAMERA_OFFSET[2] * k);
    this.camera.lookAt(focus[0], focus[1], focus[2]);
  }

  setSim(sim: OrSim) {
    this.sim = sim;
    this.padKey = '';
    for (const m of this.needle.children) (m as THREE.Mesh).geometry.dispose();
    this.needle.clear();
    const r = sim.p.needleRadius;
    const pts: THREE.Vector3[] = [];
    // Body from the swage (−arc) to the start of the point; local angle 0 is the tip.
    for (let i = 0; i <= 40; i++) {
      const phi = -sim.p.needleArc + ((sim.p.needleArc - TIP_DEG) * i) / 40;
      const a = (phi * Math.PI) / 180;
      pts.push(new THREE.Vector3(0, r * Math.sin(a), r * Math.cos(a)));
    }
    const wire = 0.22;
    this.needle.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, wire, 8, false), this.needleSteel));
    // The point: a cone from the end of the body to the tip, along the chord.
    const t0 = (-TIP_DEG * Math.PI) / 180;
    const from = new THREE.Vector3(0, r * Math.sin(t0), r * Math.cos(t0));
    const to = new THREE.Vector3(0, 0, r);
    const dir = to.clone().sub(from);
    const h = dir.length();
    const cone = new THREE.ConeGeometry(wire, h, 10);
    cone.translate(0, -h / 2, 0);
    const point = new THREE.Mesh(cone, this.needleSteel);
    point.position.copy(to);
    point.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.needle.add(point);
    this.marksKey = '';
    this.rebuildMarks();
    this.done.clear();
  }

  private marksKey = '';

  private rebuildMarks() {
    const sim = this.sim;
    if (!sim) return;
    const key = `${sim.task}:${sim.targetIdx}:${sim.stitches.length}`;
    if (key === this.marksKey) return;
    this.marksKey = key;
    for (const m of this.marks.children) (m as THREE.Mesh).geometry.dispose();
    this.marks.clear();
    const ring = (p: Vec3, color: string, rr: number) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color }));
      m.rotation.x = Math.PI / 2;
      m.position.set(p[0], 0.08, p[2]);
      this.marks.add(m);
    };
    if (sim.task === 'T0') {
      sim.targets.forEach((t, i) => { if (i >= sim.targetIdx) ring(t, i === sim.targetIdx ? '#ffd24a' : '#6e7781', sim.p.tolerance); });
    } else {
      for (let k = sim.stitches.length; k < sim.p.t1Stitches; k++) {
        const m = sim.marker(k);
        const col = k === sim.stitches.length ? '#5cc8ff' : '#6e7781';
        ring(m.entry, col, 0.6);
        ring(m.exit, col, 0.6);
      }
    }
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Project a screen point onto the horizontal plane at height y (for mouse control). */
  pick(ndcX: number, ndcY: number, y: number): Vec3 | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? [hit.x, y, hit.z] : null;
  }

  private padKey = '';

  /** Deform and colour the pad from the simulation's deformation, loads, holes and slits. */
  private drawPad() {
    const sim = this.sim;
    if (!sim) return;
    const d = sim.deform;
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const key = JSON.stringify([
      d.tent && [d.tent.p.map(r2), r2(d.tent.depth)], d.drags.map((g) => [g.p.map(r2), g.d.map(r2)]), d.shaft.map((s) => r2(s.depth)),
      d.bridge && [r2(d.bridge.f), d.bridge.d.map(r2)], sim.holes.map((h) => h.length), sim.cutMarks.length, r2(sim.force.tissue),
    ]);
    if (key === this.padKey) return;
    this.padKey = key;
    const p = sim.p;
    const pos = this.pad.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.pad.geometry.attributes.color as THREE.BufferAttribute;
    const base = this.basePos;
    const s2 = 2 * p.tentSigma * p.tentSigma;
    const b2 = s2 * BLANCH_WIDTH * BLANCH_WIDTH;
    const shaft2 = s2 / 4;
    // Loaded spots (for blanching): the tent, dragged holes, shaft dents, the exit hole under the thread.
    const loads: { x: number; z: number; f: number }[] = [];
    if (d.tent) loads.push({ x: d.tent.p[0], z: d.tent.p[2], f: indentForce(p, Math.abs(d.tent.depth)) });
    for (const g of d.drags) loads.push({ x: g.p[0], z: g.p[2], f: g.f });
    for (const s of d.shaft) loads.push({ x: s.p[0], z: s.p[2], f: indentForce(p, s.depth) });
    if (d.bridge) loads.push({ x: d.bridge.p[0], z: d.bridge.p[2], f: d.bridge.f });
    const deformed = !!d.tent || d.drags.length > 0 || d.shaft.length > 0 || !!d.bridge;
    const bridgeShift = d.bridge ? Math.min(BRIDGE_MAX, d.bridge.f / p.lateralK) : 0;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] as number;
      const z = base[i * 3 + 2] as number;
      let dx = 0;
      let dy = 0;
      let dz = 0;
      if (deformed) {
        if (d.tent) dy -= d.tent.depth * Math.exp(-((x - d.tent.p[0]) ** 2 + (z - d.tent.p[2]) ** 2) / s2);
        for (const g of d.drags) {
          const n = Math.hypot(g.d[0], g.d[1], g.d[2]);
          const k = (n > DRAG_MAX ? DRAG_MAX / n : 1) * Math.exp(-((x - g.p[0]) ** 2 + (z - g.p[2]) ** 2) / s2);
          dx += g.d[0] * k;
          dy += g.d[1] * k;
          dz += g.d[2] * k;
        }
        let dent = 0;
        for (const s of d.shaft) dent = Math.min(dent, -s.depth * Math.exp(-((x - s.p[0]) ** 2 + (z - s.p[2]) ** 2) / shaft2));
        dy += dent;
        if (d.bridge) {
          const k = bridgeShift * Math.exp(-((x - d.bridge.p[0]) ** 2 + (z - d.bridge.p[2]) ** 2) / s2);
          dx += d.bridge.d[0] * k;
          dy += d.bridge.d[1] * k;
          dz += d.bridge.d[2] * k;
        }
      }
      pos.setXYZ(i, x + dx, dy, z + dz);
      c.copy(TISSUE);
      for (const l of loads) {
        const w = Math.exp(-((x - l.x) ** 2 + (z - l.z) ** 2) / b2) * Math.max(0, Math.min(1, (l.f - BLANCH_FROM * p.blanchForce) / p.blanchForce));
        if (w > 0) c.lerp(PALE, Math.min(BLANCH_MAX, w));
      }
      for (const h of sim.holes) {
        const dd = polyDistance(h, x, z);
        if (h.length > 1 ? dd < SLIT_R : dd < HOLE_R) c.lerp(h.length > 1 ? TORN : HOLE, 0.85);
      }
      for (const m of sim.cutMarks) if (polyDistance([m.from, m.to], x, z) < SLIT_R) c.lerp(TORN, 0.9);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    if (deformed || this.wasDeformed) this.pad.geometry.computeVertexNormals();
    this.wasDeformed = deformed;
  }

  /** The thread: through the tissue when the stitch has it, otherwise a loose strand from the swage. */
  private drawThread() {
    const sim = this.sim;
    if (!sim) return;
    const path = sim.threadPath();
    const buf = this.sutureBuf;
    let n = 0;
    const put = (v: Vec3) => {
      if (n >= THREAD_PTS) return;
      buf.set([v[0], v[1] >= 0 ? v[1] + THREAD_LIFT : v[1], v[2]], n * 3);
      n++;
    };
    if (path.length > 1) for (const v of path) put(v);
    else {
      const sw = sim.swage();
      // A loose strand trailing from the swage towards the assistant, sagging onto the drapes.
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        put([sw[0] - 30 * f, Math.max(0.3, sw[1] - 10 * Math.sin(Math.PI * f * 0.8) - 6 * f), sw[2] - 25 * f]);
      }
    }
    const g = this.suture.geometry;
    (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    g.setDrawRange(0, n);
  }

  private drawDone() {
    const sim = this.sim;
    if (!sim || this.done.children.length === sim.stitches.length * 2) return;
    this.done.clear();
    const mat = new THREE.MeshStandardMaterial({ color: '#4a78d4', roughness: 0.5 });
    for (const s of sim.stitches) {
      if (!s.exit) continue;
      const a = new THREE.Vector3(s.entry[0], 0, s.entry[2]);
      const b = new THREE.Vector3(s.exit[0], 0, s.exit[2]);
      const mid = a.clone().add(b).multiplyScalar(0.5).setY(1.2);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      this.done.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.15, 6, false), mat));
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.18, 8, 16), mat);
      knot.position.copy(mid);
      knot.rotation.x = Math.PI / 2;
      this.done.add(knot);
    }
  }

  /** Draw the current state; returns the frame time. */
  draw(now: number) {
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    if (dt > 0) {
      this.frames.push(dt);
      if (this.frames.length > 120) this.frames.shift();
      const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
      this.fps = 1 / avg;
      this.fpsMin = 1 / Math.max(...this.frames);
    }
    // Simulation time follows the wall clock (also at a low frame rate); long pauses are capped.
    this.onFrame?.(Math.min(0.25, dt));
    const sim = this.sim;
    if (sim) {
      this.needle.position.set(sim.c[0], sim.c[1], sim.c[2]);
      this.needle.rotation.x = (-sim.theta * Math.PI) / 180;
      const grasp = needlePoint(sim.c, sim.p.needleRadius, sim.theta - sim.p.needleArc * 0.72);
      this.holder.position.set(grasp[0], grasp[1], grasp[2]);
      this.holder.rotation.x = (-sim.theta * Math.PI) / 180;
      this.drawThread();
      this.drawPad();
      this.rebuildMarks();
      this.drawDone();
    }
    this.renderer.render(this.scene, this.camera);
  }

  start() {
    this.renderer.setAnimationLoop((t) => this.draw(t));
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
  }
}
