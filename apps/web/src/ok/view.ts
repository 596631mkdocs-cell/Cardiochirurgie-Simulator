/**
 * Three.js view of the OK-simulator (first version). Draws what OrSim computes; no physics here.
 * Units: millimetres. The scene is lit and coloured after the art direction (§17): dark drapes,
 * neutral instruments, tissue that blanches under strain (visual force feedback, no haptics).
 */
import * as THREE from 'three';
import { needlePoint, type OrSim, type Vec3 } from './sim';

const TISSUE = new THREE.Color('#b8524f');
const PALE = new THREE.Color('#f2d9d2');
const TORN = new THREE.Color('#5a0f14');
const PAD_W = 60;
const PAD_D = 40;

export interface ViewInput {
  c: Vec3;
  theta: number;
}

export class OrView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private pad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private needle = new THREE.Group();
  private holder = new THREE.Group();
  private forceps = new THREE.Group();
  private suture: THREE.Line;
  private marks = new THREE.Group();
  private done = new THREE.Group();
  private tears: Vec3[] = [];
  private sim: OrSim | null = null;
  private frames: number[] = [];
  fps = 0;
  fpsMin = 0;
  onFrame?: (dt: number) => void;
  private last = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.xr.enabled = true;
    this.scene.background = new THREE.Color('#10302c');
    // Surgeon's view through loupes: close, from the near side and slightly to the left, so the needle
    // curve is seen at an angle rather than edge-on.
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
    this.camera.position.set(-30, 52, -48);
    this.camera.lookAt(0, -1, 1);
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
    const geo = new THREE.PlaneGeometry(PAD_W, PAD_D, 120, 80);
    geo.rotateX(-Math.PI / 2);
    const colors = new Float32Array(geo.attributes.position!.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.pad = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
    this.scene.add(this.pad);
    const side = new THREE.Mesh(new THREE.BoxGeometry(PAD_W, 4, PAD_D), new THREE.MeshStandardMaterial({ color: '#8f3f3d', roughness: 0.7 }));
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
    this.suture = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#4a78d4' }));
    this.scene.add(this.suture, this.marks, this.done);
  }

  private needleSteel: THREE.Material;

  setSim(sim: OrSim) {
    this.sim = sim;
    this.tears = [];
    this.padKey = '';
    this.needle.clear();
    const r = sim.p.needleRadius;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const phi = (-sim.p.needleArc * i) / 40;
      const a = (phi * Math.PI) / 180;
      pts.push(new THREE.Vector3(0, r * Math.sin(a), r * Math.cos(a)));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.22, 8, false), this.needleSteel);
    this.needle.add(tube);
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

  private colorPad() {
    const sim = this.sim;
    if (!sim) return;
    // Recolour only when the strain picture changes (saves work at low frame rates).
    const key = `${sim.current ? sim.current.entry.join() : '-'}:${sim.current?.exit ? sim.current.exit.join() : '-'}:${sim.strain.toFixed(3)}:${sim.tears}`;
    if (key === this.padKey) return;
    this.padKey = key;
    const pos = this.pad.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.pad.geometry.attributes.color as THREE.BufferAttribute;
    const holes: { p: Vec3; s: number }[] = [];
    if (sim.current) {
      holes.push({ p: sim.current.entry, s: sim.strain });
      if (sim.current.exit) holes.push({ p: sim.current.exit, s: sim.strain });
    }
    while (this.tears.length < sim.tears) this.tears.push(sim.current?.entry ?? sim.tip());
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      c.copy(TISSUE);
      for (const h of holes) {
        const d2 = (x - h.p[0]) ** 2 + (z - h.p[2]) ** 2;
        const w = Math.exp(-d2 / 6) * Math.min(1, h.s / sim.p.blanchStrain);
        c.lerp(PALE, Math.min(0.9, w));
      }
      for (const t of this.tears) {
        const d2 = (x - t[0]) ** 2 + (z - t[2]) ** 2;
        if (d2 < 1.2) c.lerp(TORN, 0.8);
      }
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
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
      const sw = sim.swage();
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        // A loose strand trailing from the swage towards the assistant, sagging onto the drapes.
        pts.push(new THREE.Vector3(sw[0] - 30 * f, Math.max(0.3, sw[1] - 10 * Math.sin(Math.PI * f * 0.8) - 6 * f), sw[2] - 25 * f));
      }
      const attr = this.suture.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (attr && attr.count === pts.length) {
        pts.forEach((v, i) => attr.setXYZ(i, v.x, v.y, v.z));
        attr.needsUpdate = true;
      } else this.suture.geometry.setFromPoints(pts);
      this.colorPad();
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
