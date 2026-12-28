/**
 * Three.js view of the OK-simulator. Draws what OrSim computes; no physics here. Units: millimetres. The scene is lit
 * and coloured after the art direction (§17): dark drapes, neutral instruments. Round 7: the pad deforms (tenting
 * under the tip, lifting on the far side, holes dragged by the needle, dents from the shaft, the exit hole pulled by
 * the thread), blanches where it is loaded, keeps its holes and slits, and the thread runs through the track.
 * Round 8 (task MA): the same surface as the floor of the opened left atrium, with the mitral leaflets inside the
 * hinge line, walls and a retractor blade on the far side, the risk structures below the surface on request, and the
 * two ends of every annulus stitch laid out of the field in alternating colours. The needle turns and tilts with its
 * frame. Round 9: needle, needle holder and suture at their true size (scale.ts); the holder holds the needle where it
 * was loaded and hovers at the chosen place while the needle is let go; the suture is a tube of its own thickness.
 * Round 10.1: the forceps as a second instrument, two legs at their true size that open as far as the model says; its
 * points dent the pad; the instrument of the active hand is lit a little.
 */
import * as THREE from 'three';
import { RISK_ORDER, type AnnulusTask, type RiskId } from './annulus';
import { forcepsAxis, forcepsTips } from './forceps';
import { cross, dot, scale, sub, unit } from './geometry';
import { holderAxis, type Grip } from './holder';
import { joinWoundNormals, PAD_D, PAD_W, padGeometry, padSide } from './padvlak';
import { drawSizes, type DrawSizes } from './scale';
import { indentForce, needlePoint, type OrSim, type Vec3 } from './sim';
import { verbleekt, WEEFSEL_KLEUR } from './weefsel';

const TISSUE = new THREE.Color('#b8524f');
const PALE = new THREE.Color('#f2d9d2');
/** Round 11.4: the side of the block is the colour of the tissue, darker (the pad's side stays the colour it had). */
const SIDE_SHADE = 0.78;
/** The height of the box of the pad's side as it is built (mm); another thickness scales it. */
const SIDE_H = 4;
const HOLE = new THREE.Color('#4a0d12');
const TORN = new THREE.Color('#2a0508');
/** Round 11.2a: the cut face of a wound edge (the tissue under the surface). */
const CUT_FACE = new THREE.Color('#7a2f2f');
/** Visual caps: how far a dragged hole or the thread visibly pulls the surface (mm). */
const DRAG_MAX = 3;
const BRIDGE_MAX = 1.5;
/** Radius of a hole and half-width of a slit as drawn (mm). */
const HOLE_R = 0.3;
const SLIT_R = 0.22;
/** Round 11.2a, structural: the two edges of the wound closer together than this are drawn as one surface (mm; rounding). */
const WOUND_CLOSED = 1e-4;
/** Round 10.3 (drawing only): the dark line of the wound, in this many pieces along the wound, and its height (mm). */
const WOUND_SEG = 42;
const WOUND_Y = -0.15;
/** Blanching starts at half the blanching threshold and is full at one and a half times it. */
const BLANCH_FROM = 0.5;
/** Most of the colour a loaded spot can take on (it never turns white). */
const BLANCH_MAX = 0.85;
/** The blanched spot is wider than the tent itself. */
const BLANCH_WIDTH = 1.6;
/** Degrees of the needle drawn as the tapered point. */
const TIP_DEG = 12;
/** Points of the thread tube at most (track plus tail plus loose strand). */
const THREAD_PTS = 200;
/** Round 9: how much of the needle holder's shaft is drawn behind the jaws (mm), and how it widens towards the hand. */
const SHAFT_DRAWN = 60;
const SHAFT_FLARE = 1.3;
/** Opacity of the needle holder while it hovers where it will grasp (the needle let go). */
const HOVER_OPACITY = 0.45;
/** Suture colours: polypropylene blue, braided polyester green (as commonly dyed; no brand). */
const SUTURE_PP = '#2d5bd6';
const SUTURE_PE = '#2f8f5b';
/** Lift of a thread lying on the surface, so that it does not flicker into the pad (mm). */
const THREAD_LIFT = 0.12;
/** Drawing only (mm): markers lie this far above the surface, and the knot of a laid stitch this far above its ends. */
const MARK_LIFT = 0.08;
const KNOT_RISE = 1.2;
/** Round 10.1: the instrument of the active hand glows a little in this colour. */
const ACTIVE_GLOW = '#1f4f7a';
const ACTIVE_GLOW_STRENGTH = 0.55;
/** Round 10.1: the colour of the forceps; round 10.2: its colour when closing now would grasp the needle (drawing only). */
const FORCEPS_COLOUR = '#b9c3cd';
const GRASP_COLOUR = '#6fcf8f';
/** Round 10.1: the legs of the forceps widen from the points to the hand by this factor (drawing only). */
const FORCEPS_FLARE = 2.2;
/** Camera relative to what it looks at in the overview: close, from the near side and slightly to the left (mm). */
const CAMERA_OFFSET: Vec3 = [-30, 53, -49];

/** Task MA: leaflets (anterior, posterior), the line where they meet, the atrial walls of the well. */
const LEAFLET_ANT = new THREE.Color('#e3bf9f');
const LEAFLET_POST = new THREE.Color('#d8ae8e');
const COAPT = new THREE.Color('#5a2224');
/** Half-width of the line where the leaflets meet, and the width over which colours blend at an edge (mm). */
const COAPT_HALF = 0.3;
const EDGE_BLEND = 0.5;
const WALL = '#8f3f3d';
/** Height of the well walls and where the near side stops (mm); the near side stays open for the camera. */
const WELL_H = 24;
const WELL_NEAR_Z = -6;
/** Stitch ends: alternately white and coloured, so the pairs stay recognisable (procedure card §2). */
const THREAD_WHITE = '#ececec';
const THREAD_COLOURED = '#2f8f5b';
/** Where the two ends of a stitch go: outward and up to the edge of the field (mm). */
const ARM_OUT = 22;
const ARM_UP = 14;
const ARM_BEND_OUT = 4;
const ARM_BEND_UP = 10;
/** Height of the drapes below the pad, and for the annulus deeper, below the deepest risk structure (mm). */
const DRAPE_Y = -8;
const DRAPE_Y_DEEP = -30;
/** Opacity of the surface when the anatomy below it is shown. */
const SEE_THROUGH = 0.45;
/** Colour of each risk structure, also used for the legend next to its name. */
export const RISK_COLOUR: Record<RiskId, string> = { lcx: '#e0453a', cs: '#4566d8', his: '#f2c94c', aorta: '#f4efe2' };
const X_AXIS = new THREE.Vector3(1, 0, 0);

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
  private pad: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  /** Round 11.2a: the cut faces of the two wound edges, drawn while a grasp holds the wound open. */
  private walls: Record<'A' | 'B', THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>;
  /** Round 11.2a: the widest the wound is drawn open now (mm between its two edges; 0 when closed). */
  woundGap = 0;
  /** Round 11.2a: the highest drawn point of each side's copy of the wound row (mm), for the checks. */
  woundLift = { A: 0, B: 0 };
  private basePos: Float32Array;
  private needle = new THREE.Group();
  private holder = new THREE.Group();
  private forceps = new THREE.Group();
  /** Round 10.1: the two legs of the forceps, their material, and which hand is active. */
  private legs: THREE.Mesh[] = [];
  private forcepsMat = new THREE.MeshStandardMaterial({ color: FORCEPS_COLOUR, metalness: 0.55, roughness: 0.3 });
  private activeHand: 'naaldvoerder' | 'pincet' = 'naaldvoerder';
  private suture: THREE.Mesh;
  private sutureKey = '';
  /** Round 9: where the holder will grasp while the needle is let go (fraction from the swage), set by the screen. */
  private graspPreview: number | null = null;
  private holderMat: THREE.MeshStandardMaterial[] = [];
  private focus: Vec3 = [0, -1, 1];
  private marks = new THREE.Group();
  private done = new THREE.Group();
  /** Round 9: the holes as discs of their true width (the pad's vertices are 0,5 mm apart, wider than a needle hole). */
  private holeMarks = new THREE.Group();
  private holeKey = '';
  private wound: THREE.Mesh;
  /** The pad's base and sides, and the drapes: hidden or lowered for the annulus, so the anatomy below stays visible. */
  private padBox: THREE.Object3D[] = [];
  private drape: THREE.Mesh;
  private well = new THREE.Group();
  private risks = new THREE.Group();
  private baseCol: Float32Array;
  private side: THREE.Mesh;
  private sideMat: THREE.MeshStandardMaterial;
  private ma: AnnulusTask | null = null;
  private anatomy = false;
  private basis = new THREE.Matrix4();
  private qFrame = new THREE.Quaternion();
  private qTheta = new THREE.Quaternion();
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
    drape.position.y = DRAPE_Y;
    this.drape = drape;
    this.scene.add(drape);
    const base = new THREE.Mesh(new THREE.BoxGeometry(PAD_W + 4, 6, PAD_D + 4), new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.8 }));
    base.position.y = -7;
    this.scene.add(base);
    this.padBox.push(base);
    const geo = padGeometry();
    const pos = geo.attributes.position as THREE.BufferAttribute;
    this.basePos = new Float32Array(pos.array as Float32Array);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) colors.set([TISSUE.r, TISSUE.g, TISSUE.b], i * 3);
    this.baseCol = new Float32Array(colors);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.pad = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
    this.scene.add(this.pad);
    // The pad's sides; the top face stays open so that a dent in the surface does not show the box through it.
    const sideMat = new THREE.MeshStandardMaterial({ color: '#8f3f3d', roughness: 0.7 });
    const open = new THREE.MeshBasicMaterial({ visible: false });
    const side = new THREE.Mesh(new THREE.BoxGeometry(PAD_W, 4, PAD_D), [sideMat, sideMat, open, sideMat, sideMat, sideMat]);
    side.position.y = -2.02;
    this.side = side;
    this.sideMat = sideMat;
    this.scene.add(side);
    this.padBox.push(side);
    const wallMat = () => new THREE.MeshStandardMaterial({ color: CUT_FACE, roughness: 0.6, side: THREE.DoubleSide });
    this.walls = { A: new THREE.Mesh(new THREE.BufferGeometry(), wallMat()), B: new THREE.Mesh(new THREE.BufferGeometry(), wallMat()) };
    for (const w of Object.values(this.walls)) {
      w.visible = false;
      this.scene.add(w);
    }
    this.wound = new THREE.Mesh(new THREE.BoxGeometry(PAD_W * 0.7, 0.4, 0.5, WOUND_SEG, 1, 1), new THREE.MeshStandardMaterial({ color: '#3b0d10', roughness: 0.4 }));
    this.wound.position.set(0, WOUND_Y, 0);
    this.woundRest = Float32Array.from((this.wound.geometry.attributes.position as THREE.BufferAttribute).array);
    this.scene.add(this.wound, this.well, this.risks);
    // Instruments: a curved 3/8 needle, a needle holder whose shaft lies along the rotation axis
    // (wrist rotation drives the needle), and forceps for counter traction.
    // Round 9: lighter steel, so that a thin needle reads as steel without an environment map.
    const steel = new THREE.MeshStandardMaterial({ color: '#d3dae1', metalness: 0.55, roughness: 0.28 });
    this.needleSteel = steel;
    this.scene.add(this.needle);
    this.scene.add(this.holder);
    // Round 10.1: the forceps is a second instrument (its legs are built for the attempt in `buildForceps`); the still prop
    // of the earlier rounds is gone.
    this.scene.add(this.forceps);
    this.forceps.visible = false;
    this.suture = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#4a78d4', roughness: 0.5 }));
    this.suture.frustumCulled = false;
    this.scene.add(this.suture, this.marks, this.done, this.holeMarks);
  }

  private needleSteel: THREE.Material;

  /** Viewing distance as through loupes: magnification 1 is the overview, larger brings the camera closer to `focus`. */
  setLoupe(magnification: number, focus: Vec3) {
    this.focus = [...focus] as Vec3;
    const k = 1 / Math.max(1, magnification);
    this.camera.position.set(focus[0] + CAMERA_OFFSET[0] * k, focus[1] + CAMERA_OFFSET[1] * k, focus[2] + CAMERA_OFFSET[2] * k);
    this.camera.lookAt(focus[0], focus[1], focus[2]);
  }

  /** Show or hide the risk structures below the surface (task MA); the surface becomes see-through. */
  setAnatomy(show: boolean) {
    this.anatomy = show;
    const on = show && !!this.ma;
    this.risks.visible = on;
    const m = this.pad.material;
    m.transparent = on;
    m.opacity = on ? SEE_THROUGH : 1;
    m.depthWrite = !on;
    m.needsUpdate = true;
  }

  /** Millimetres per screen pixel at the point the camera looks at. */
  worldPerPx(): number {
    const d = this.camera.position.distanceTo(new THREE.Vector3(this.focus[0], this.focus[1], this.focus[2]));
    const h = Math.max(1, this.renderer.domElement.clientHeight || this.renderer.domElement.height);
    return (2 * d * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
  }

  /** Round 9: the sizes the view draws now (true size, at least a pixel), for the screen and the end-to-end checks. */
  sizes(): DrawSizes | null {
    return this.sim ? drawSizes(this.sim, this.worldPerPx()) : null;
  }

  /** Round 9: where the needle holder hovers while the needle is let go (fraction of the arc from the swage), or null. */
  setGraspPreview(at: number | null) {
    this.graspPreview = at;
  }

  /** Screen position (CSS pixels in the canvas) of a point, for the end-to-end checks. */
  project(p: Vec3): { x: number; y: number } {
    const v = new THREE.Vector3(p[0], p[1], p[2]).project(this.camera);
    const el = this.renderer.domElement;
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight };
  }

  /** Base colour of the surface: the practice pad, or for task MA the leaflets inside the hinge and the atrial floor. */
  private paint(ma: AnnulusTask | null) {
    const base = this.basePos;
    const n = base.length / 3;
    const an = ma?.annulus;
    const c = new THREE.Color();
    // Round 11.4: the colour of the tissue of this attempt (the pad's colour for the pad and for task MA).
    const tissue = ma ? TISSUE : new THREE.Color(WEEFSEL_KLEUR[this.sim?.weefselNaam ?? 'kussen']);
    const leaf = new THREE.Color();
    // Blend weight from 1 (well inside) to 0 (outside) across an edge at distance d (positive outside).
    const inside = (d: number) => Math.max(0, Math.min(1, 0.5 - d / EDGE_BLEND));
    for (let i = 0; i < n; i++) {
      c.copy(tissue);
      if (an) {
        const x = base[i * 3] as number;
        const z = base[i * 3 + 2] as number;
        const r = an.nearest([x, 0, z]).r;
        if (r < EDGE_BLEND) {
          // The leaflets meet along a curve from commissure to commissure that dips to zCoapt in the middle.
          const zc = an.zCoapt * (1 - Math.min(1, (x / an.a) ** 2));
          leaf.copy(z > zc ? LEAFLET_ANT : LEAFLET_POST).lerp(COAPT, inside(Math.abs(z - zc) - COAPT_HALF));
          c.lerp(leaf, inside(r));
        }
      }
      this.baseCol.set([c.r, c.g, c.b], i * 3);
    }
  }

  /** The well of the opened atrium (task MA): walls on the far side and the sides, a retractor blade on top. */
  private buildWell() {
    const mat = new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.8, side: THREE.DoubleSide });
    const depth = PAD_D / 2 - WELL_NEAR_Z;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(PAD_W, WELL_H), mat);
    far.position.set(0, WELL_H / 2, PAD_D / 2);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(depth, WELL_H), mat);
    left.rotation.y = Math.PI / 2;
    left.position.set(PAD_W / 2, WELL_H / 2, (PAD_D / 2 + WELL_NEAR_Z) / 2);
    const right = left.clone();
    right.position.x = -PAD_W / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(PAD_W * 0.55, 0.8, 16), new THREE.MeshStandardMaterial({ color: '#aeb7c0', metalness: 0.85, roughness: 0.3 }));
    blade.position.set(0, WELL_H + 1, PAD_D / 2 - 4);
    blade.rotation.x = -0.55;
    this.well.add(far, left, right, blade);
  }

  /** The risk structures as tubes along their centre lines, below the surface. */
  private buildRisks(ma: AnnulusTask) {
    for (const id of RISK_ORDER) {
      const r = ma.annulus.risks.find((x) => x.id === id);
      if (!r || r.line.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(r.line.map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      const mat = new THREE.MeshStandardMaterial({ color: RISK_COLOUR[id], roughness: 0.5, transparent: true, opacity: 0.9 });
      this.risks.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, r.line.length * 2), r.radius, 12, false), mat));
    }
  }

  private clearGroup(g: THREE.Group) {
    g.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
    g.clear();
  }

  setSim(sim: OrSim, ma: AnnulusTask | null = null) {
    this.sim = sim;
    this.ma = ma;
    this.padKey = '';
    this.paint(ma);
    // Round 11.4: the block is as thick as its tissue and has its colour at the side (the pad: as it was).
    const dikte = sim.p.thickness;
    this.side.scale.y = dikte / SIDE_H;
    this.side.position.y = -dikte / 2 - 0.02;
    if (sim.weefselNaam === 'kussen') this.sideMat.color.set('#8f3f3d');
    else this.sideMat.color.set(WEEFSEL_KLEUR[sim.weefselNaam]).multiplyScalar(SIDE_SHADE);
    this.wound.visible = !ma;
    for (const o of this.padBox) o.visible = !ma;
    this.drape.position.y = ma ? DRAPE_Y_DEEP : DRAPE_Y;
    this.clearGroup(this.well);
    this.clearGroup(this.risks);
    if (ma) {
      this.buildWell();
      this.buildRisks(ma);
    }
    this.setAnatomy(this.anatomy);
    this.buildForceps(sim);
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
    const wire = drawSizes(sim, this.worldPerPx()).wireR;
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
    this.buildHolder(sim);
    this.holeKey = '';
    this.clearGroup(this.holeMarks);
    const n = sim.opts.needle;
    (this.suture.material as THREE.MeshStandardMaterial).color.set(n ? (n.material === 'polyester' ? SUTURE_PE : SUTURE_PP) : '#4a78d4');
    this.sutureKey = '';
    this.marksKey = '';
    this.rebuildMarks();
    this.doneKey = '';
    this.clearGroup(this.done);
  }

  /**
   * The needle holder. Round 9 (with a holder in the simulation): jaws and shaft at their true size, in the holder's own
   * frame: x towards the hand, y along the needle where it is held, z towards the needle's centre. Without a holder (the
   * practice needle of rounds 7 and 8): the drawing of those rounds.
   */
  private buildHolder(sim: OrSim) {
    this.clearGroup(this.holder);
    const h = sim.opts.holder;
    // Round 9: lighter steel than before, so that the instrument reads as steel without an environment map.
    const jawMat = new THREE.MeshStandardMaterial({ color: h ? '#a7b1bb' : '#8b949e', metalness: h ? 0.55 : 0.8, roughness: 0.35, transparent: true });
    const shaftMat = new THREE.MeshStandardMaterial({ color: h ? '#c3ccd5' : '#c9d1d9', metalness: h ? 0.55 : 0.9, roughness: 0.3, transparent: true });
    this.holderMat = [jawMat, shaftMat];
    if (!h) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 70, 16), shaftMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = 36;
      this.holder.add(shaft, new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), jawMat));
      return;
    }
    const jaws = new THREE.Mesh(new THREE.BoxGeometry(h.jawLength, h.jawWidth, h.jawThickness), jawMat);
    jaws.position.x = h.jawLength / 2;
    // The shaft widens from the jaws towards the box lock and the hand.
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(h.shaft / 2, (h.shaft / 2) * SHAFT_FLARE, SHAFT_DRAWN, 16), shaftMat);
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.x = h.jawLength + SHAFT_DRAWN / 2;
    this.holder.add(jaws, shaft);
  }

  /**
   * Round 10.1: the two legs of the forceps at their true size, each in its own frame: x from the point towards the hand,
   * y in the direction the legs open, z across. The legs are placed every frame from the pose (`placeForceps`).
   */
  private buildForceps(sim: OrSim) {
    this.clearGroup(this.forceps);
    this.legs = [];
    const spec = sim.opts.forceps;
    this.forceps.visible = !!spec;
    if (!spec) return;
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.BoxGeometry(1, spec.tipThickness, spec.tipWidth);
      geo.translate(0.5, 0, 0);
      // Wider towards the hand, as a forceps is; the point keeps its true size.
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) if (pos.getX(v) > 0.5) pos.setZ(v, pos.getZ(v) * FORCEPS_FLARE);
      const leg = new THREE.Mesh(geo, this.forcepsMat);
      this.legs.push(leg);
      this.forceps.add(leg);
    }
  }

  /** Round 10.1: which instrument the mouse and the movement keys go to; it glows a little. */
  setActiveHand(hand: 'naaldvoerder' | 'pincet') {
    this.activeHand = hand;
  }

  /** Round 10.1: the legs from the two points to where they meet at the hand, the opening as the model has it. */
  private placeForceps(sim: OrSim) {
    const spec = sim.opts.forceps;
    const f = sim.forceps;
    if (!spec || !f || this.legs.length < 2) return;
    const { a, o } = forcepsAxis(f);
    const heel: Vec3 = [f.p[0] + a[0] * spec.length, f.p[1] + a[1] * spec.length, f.p[2] + a[2] * spec.length];
    const tips = forcepsTips(f);
    tips.forEach((tip, i) => {
      // The points lie against each other when closed: each leg is drawn half its thickness to its own side.
      const s = i === 0 ? -1 : 1;
      const from: Vec3 = [tip[0] + (o[0] * s * spec.tipThickness) / 2, tip[1] + (o[1] * s * spec.tipThickness) / 2, tip[2] + (o[2] * s * spec.tipThickness) / 2];
      const along = sub(heel, from);
      const len = Math.hypot(along[0], along[1], along[2]) || 1;
      const x = unit(along);
      const z = unit(cross(x, o));
      const y = cross(z, x);
      const leg = this.legs[i] as THREE.Mesh;
      this.basis.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));
      leg.quaternion.setFromRotationMatrix(this.basis);
      leg.position.set(from[0], from[1], from[2]);
      leg.scale.set(len, 1, 1);
    });
    const glow = (m: THREE.MeshStandardMaterial, on: boolean) => {
      m.emissive.set(on ? ACTIVE_GLOW : '#000000');
      m.emissiveIntensity = on ? ACTIVE_GLOW_STRENGTH : 0;
    };
    glow(this.forcepsMat, this.activeHand === 'pincet');
    // Round 10.2 (kleine keuze 20): one camera shows no depth, so the forceps shows whether closing now would grasp the needle.
    const hint = sim.aanwijzing();
    this.forcepsMat.color.set(hint?.ok ? GRASP_COLOUR : FORCEPS_COLOUR);
    for (const m of this.holderMat) glow(m, this.activeHand === 'naaldvoerder');
  }

  /** Round 9: every hole as a dark disc of the width the needle made (at least a pixel). */
  private drawHoles(sim: OrSim) {
    if (!sim.opts.needle) return;
    const sizes = drawSizes(sim, this.worldPerPx());
    // Round 11.2b: on a held edge the holes move with it.
    const held = sim.wond?.vast ? sim.holes.map((h) => (h[0] ? sim.wereldpunt(h[0]).map((v) => v.toFixed(2)).join(',') : '')).join(';') : '';
    const key = `${sim.holes.map((h) => h.length).join(',')}|${sizes.holeR(0).toFixed(3)}|${held}`;
    if (key === this.holeKey) return;
    this.holeKey = key;
    this.clearGroup(this.holeMarks);
    const mat = new THREE.MeshBasicMaterial({ color: HOLE });
    sim.holes.forEach((h, k) => {
      const q = h[0];
      if (!q || h.length > 1) return;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(sizes.holeR(k), 16), mat);
      disc.rotation.x = -Math.PI / 2;
      if (sim.wond?.vast) {
        // On the held edge: at its place on the turned surface, lying in that surface.
        const w = sim.wereldpunt(q);
        const n = sim.wereldpunt([q[0], 1, q[2]]);
        const up = new THREE.Vector3(n[0] - w[0], n[1] - w[1], n[2] - w[2]).normalize();
        disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
        disc.position.set(w[0] + up.x * THREAD_LIFT / 4, w[1] + up.y * THREAD_LIFT / 4, w[2] + up.z * THREAD_LIFT / 4);
      } else disc.position.set(q[0], THREAD_LIFT / 4, q[2]);
      this.holeMarks.add(disc);
    });
  }

  /** Place the needle holder: at the grip, or hovering where it will grasp while the needle is let go. */
  private placeHolder(sim: OrSim) {
    if (!sim.opts.holder) {
      const f = sim.frame;
      const grasp = needlePoint(sim.c, sim.p.needleRadius, sim.theta - sim.p.needleArc * 0.72, f);
      this.holder.position.set(grasp[0], grasp[1], grasp[2]);
      this.holder.quaternion.copy(this.needle.quaternion);
      this.holder.visible = true;
      return;
    }
    const hover = sim.grip === null;
    const grip: Grip | null = sim.grip ?? (this.graspPreview === null ? null : { at: this.graspPreview, angle: sim.gripPref?.angle ?? 90 });
    this.holder.visible = !!grip;
    if (!grip) return;
    for (const m of this.holderMat) {
      m.opacity = hover ? HOVER_OPACITY : 1;
      m.depthWrite = !hover;
    }
    const ax = holderAxis(sim.pose(), { r: sim.p.needleRadius, arc: sim.p.needleArc }, grip);
    const along = unit(sub(ax.w, scale(ax.a, dot(ax.w, ax.a))));
    const toward = unit(sub(ax.rho, scale(ax.a, dot(ax.rho, ax.a))));
    this.basis.makeBasis(new THREE.Vector3(...ax.a), new THREE.Vector3(...along), new THREE.Vector3(...toward));
    this.holder.quaternion.setFromRotationMatrix(this.basis);
    this.holder.position.set(ax.P[0], ax.P[1], ax.P[2]);
  }

  private marksKey = '';

  private rebuildMarks() {
    const sim = this.sim;
    if (!sim) return;
    const ma = this.ma;
    // Round 11.2b (tweede tegenlezing T6): on a held edge the markers lie on the turned surface, where the tissue is.
    const t1 = !ma && sim.task !== 'T0';
    const held = t1 && sim.wond?.vast ? Array.from({ length: Math.max(0, sim.p.t1Stitches - sim.stitches.length) }, (_, i) => {
      const m = sim.marker(sim.stitches.length + i);
      return [...sim.wereldpunt(m.entry), ...sim.wereldpunt(m.exit)].map((v) => v.toFixed(2)).join(',');
    }).join(';') : '';
    const key = `${sim.task}:${sim.targetIdx}:${sim.stitches.length}:${ma ? ma.answers.length : 0}|${held}`;
    if (key === this.marksKey) return;
    this.marksKey = key;
    this.clearGroup(this.marks);
    const ring = (p: Vec3, color: string, rr: number, tube = 0.18) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(rr, tube, 8, 32), new THREE.MeshBasicMaterial({ color }));
      if (t1 && sim.wond?.vast) {
        const w = sim.wereldpunt(p);
        const n = sim.wereldpunt([p[0], 1, p[2]]);
        const up = new THREE.Vector3(n[0] - w[0], n[1] - w[1], n[2] - w[2]).normalize();
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
        m.position.set(w[0] + up.x * MARK_LIFT, w[1] + up.y * MARK_LIFT, w[2] + up.z * MARK_LIFT);
      } else {
        m.rotation.x = Math.PI / 2;
        m.position.set(p[0], MARK_LIFT, p[2]);
      }
      this.marks.add(m);
    };
    if (ma) {
      // Landmarks after they were pointed out: the real place (white ring) and where the learner pointed (green or red).
      for (const a of ma.answers) {
        if (!a.at) continue;
        ring(ma.annulus.landmarks[a.id], '#f4f4f4', 0.7, 0.12);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: a.ok ? '#4fbf7a' : '#e5534b' }));
        dot.position.set(a.at[0], 0.2, a.at[2]);
        this.marks.add(dot);
      }
    } else if (sim.task === 'T0') {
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
  private woundRest = new Float32Array(0);
  private woundBent = false;

  /** Deform and colour the pad from the simulation's deformation, loads, holes and slits. */
  private drawPad() {
    const sim = this.sim;
    if (!sim) return;
    const d = sim.deform;
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const r3 = (x: number) => Math.round(x * 1000) / 1000;
    const key = JSON.stringify([
      d.tent && [d.tent.p.map(r2), r2(d.tent.depth)], d.drags.map((g) => [g.p.map(r2), g.d.map(r2)]), d.shaft.map((s) => r2(s.depth)),
      d.bridge && [r2(d.bridge.f), d.bridge.d.map(r2)], sim.holes.map((h) => h.length), sim.cutMarks.length, r2(sim.force.tissue),
      d.jaws && [d.jaws.p.map(r2), r2(d.jaws.depth)],
      d.forceps.map((q) => [q.p.map(r2), r2(q.depth)]),
      // Round 11.2a: a held wound edge follows the forceps.
      sim.greep && sim.forceps && [sim.greep.zijde, sim.forceps.p.map(r3), r3(sim.forceps.yaw), r3(sim.forceps.pitch), r3(sim.forceps.turn)],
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
    if (d.jaws) loads.push({ x: d.jaws.p[0], z: d.jaws.p[2], f: indentForce(p, d.jaws.depth) });
    for (const q of d.forceps) loads.push({ x: q.p[0], z: q.p[2], f: indentForce(p, q.depth) });
    const held = !!sim.greep;
    const deformed = held || !!d.tent || d.drags.length > 0 || d.shaft.length > 0 || !!d.bridge || !!d.jaws || d.forceps.length > 0;
    const holeR = sim.opts.needle ? drawSizes(sim, this.worldPerPx()).holeR : () => HOLE_R;
    const bridgeShift = d.bridge ? Math.min(BRIDGE_MAX, d.bridge.f / p.lateralK) : 0;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] as number;
      const z = base[i * 3 + 2] as number;
      let dx = 0;
      let dy = 0;
      let dz = 0;
      if (deformed && sim.kussen) {
        // Round 11.1: the surface of the pad's mesh, as the simulation solved it in its last step. Round 11.2a: on the side
        // of the wound the vertex belongs to; with a grasp the wound carries the surface there.
        const u = sim.tekenpunt(x, z, padSide(i));
        dx = u[0];
        dy = u[1];
        dz = u[2];
      } else if (deformed) {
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
        if (d.jaws) dent = Math.min(dent, -d.jaws.depth * Math.exp(-((x - d.jaws.p[0]) ** 2 + (z - d.jaws.p[2]) ** 2) / shaft2));
        // Round 10.1: a dent under each point of the forceps, as deep as the point is (the points never show below the surface).
        for (const q of d.forceps) dent = Math.min(dent, -q.depth * Math.exp(-((x - q.p[0]) ** 2 + (z - q.p[2]) ** 2) / shaft2));
        dy += dent;
      }
      if (deformed) {
        // The thread's pull on the exit hole stays a drawn addition (round 7); the pad's mesh does not carry the thread yet.
        if (d.bridge) {
          const k = bridgeShift * Math.exp(-((x - d.bridge.p[0]) ** 2 + (z - d.bridge.p[2]) ** 2) / s2);
          dx += d.bridge.d[0] * k;
          dy += d.bridge.d[1] * k;
          dz += d.bridge.d[2] * k;
        }
      }
      pos.setXYZ(i, x + dx, dy, z + dz);
      c.setRGB(this.baseCol[i * 3] as number, this.baseCol[i * 3 + 1] as number, this.baseCol[i * 3 + 2] as number);
      // Round 11.4: a prosthesis does not blanch (the panel says so); the other tissues do.
      for (const l of verbleekt(sim.opts.weefsel) ? loads : []) {
        const w = Math.exp(-((x - l.x) ** 2 + (z - l.z) ** 2) / b2) * Math.max(0, Math.min(1, (l.f - BLANCH_FROM * p.blanchForce) / p.blanchForce));
        if (w > 0) c.lerp(PALE, Math.min(BLANCH_MAX, w));
      }
      sim.holes.forEach((h, k) => {
        const dd = polyDistance(h, x, z);
        if (h.length > 1 ? dd < SLIT_R : dd < holeR(k)) c.lerp(h.length > 1 ? TORN : HOLE, 0.85);
      });
      for (const m of sim.cutMarks) if (polyDistance([m.from, m.to], x, z) < SLIT_R) c.lerp(TORN, 0.9);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    if (deformed || this.wasDeformed) {
      this.pad.geometry.computeVertexNormals();
      this.joinWoundNormals();
    }
    this.wasDeformed = deformed;
    this.drawWalls();
    this.drawWoundLine();
  }

  /**
   * Round 11.2a: the two copies of the pad's row on the wound share their normal wherever they are drawn at the same
   * place (the wound is closed there), so that the closed wound shows no crease in the light. Also measures how far the
   * wound is drawn open (`woundGap`).
   */
  private joinWoundNormals() {
    const { gap, lift } = joinWoundNormals(this.pad.geometry, WOUND_CLOSED);
    this.woundGap = gap;
    this.woundLift = lift;
  }

  /** Round 10.3: the dark line of the wound lies on its edges, each side on its own, while the forceps presses; otherwise it is straight. */
  private drawWoundLine() {
    const sim = this.sim;
    const on = !!sim?.druk?.drukt && !sim.greep;
    if (!sim || (!on && !this.woundBent)) return;
    const pos = this.wound.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = this.woundRest[i * 3] as number;
      const y = this.woundRest[i * 3 + 1] as number;
      const z = this.woundRest[i * 3 + 2] as number;
      const u = on ? sim.tekenpunt(x, z, z > 0 ? 'B' : 'A') : [0, 0, 0];
      pos.setXYZ(i, x + (u[0] as number), y + (u[1] as number), z + (u[2] as number));
    }
    pos.needsUpdate = true;
    this.wound.geometry.computeVertexNormals();
    this.woundBent = on;
  }

  /** Round 11.2a: the cut faces of the wound while a grasp holds it open (rows from the surface down, along the wound). */
  private drawWalls() {
    const sim = this.sim;
    for (const side of ['A', 'B'] as const) {
      const mesh = this.walls[side];
      const rows = sim?.wondwand(side) ?? null;
      const cols = rows?.[0]?.length ?? 0;
      if (!rows || rows.length < 2 || cols < 2) {
        mesh.visible = false;
        continue;
      }
      const count = rows.length * cols;
      let pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos || pos.count !== count) {
        // The grid of the wall is that of the wound's mesh: made once per mesh.
        mesh.geometry.dispose();
        mesh.geometry = new THREE.BufferGeometry();
        pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
        mesh.geometry.setAttribute('position', pos);
        const index: number[] = [];
        for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < cols - 1; i++) {
          const a = r * cols + i;
          const c = a + cols;
          index.push(a, c, a + 1, a + 1, c, c + 1);
        }
        mesh.geometry.setIndex(index);
      }
      rows.forEach((row, r) => row.forEach((q, i) => (pos as THREE.BufferAttribute).setXYZ(r * cols + i, q[0], q[1], q[2])));
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
      mesh.visible = true;
    }
  }

  /** The thread: through the tissue when the stitch has it, otherwise a loose strand from the swage; a tube of its own
   * thickness (round 9), at least a pixel wide. */
  private drawThread() {
    const sim = this.sim;
    if (!sim) return;
    const path = sim.threadPath();
    const pts: THREE.Vector3[] = [];
    const put = (v: Vec3) => {
      if (pts.length >= THREAD_PTS) return;
      const q = new THREE.Vector3(v[0], v[1] >= 0 ? v[1] + THREAD_LIFT : v[1], v[2]);
      const last = pts[pts.length - 1];
      if (!last || last.distanceTo(q) > 1e-3) pts.push(q);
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
    const r = drawSizes(sim, this.worldPerPx()).threadR;
    const key = `${r.toFixed(4)}|${pts.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)},${q.z.toFixed(2)}`).join(';')}`;
    if (key === this.sutureKey) return;
    this.sutureKey = key;
    this.suture.geometry.dispose();
    this.suture.geometry = pts.length > 1 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), Math.min(400, pts.length * 3), r, 6, false) : new THREE.BufferGeometry();
  }

  private doneKey = '';

  private drawDone() {
    const sim = this.sim;
    if (!sim) return;
    // Round 11.2b (tweede tegenlezing T6): a stitch laid in a held edge is drawn where that edge is now.
    const held = sim.wond?.vast ? sim.stitches.map((s) => (s.exit ? [...sim.wereldpunt(s.entry), ...sim.wereldpunt(s.exit)].map((v) => v.toFixed(2)).join(',') : '')).join(';') : '';
    const key = `${sim.task}:${sim.stitches.length}|${held}`;
    if (key === this.doneKey) return;
    this.doneKey = key;
    this.clearGroup(this.done);
    const ma = this.ma;
    const tr = drawSizes(sim, this.worldPerPx()).threadR;
    if (ma) {
      // Both ends of each annulus stitch go out of the field, fanned out in order (procedure card §2).
      sim.stitches.forEach((s, i) => {
        if (!s.exit) return;
        const mat = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? THREAD_WHITE : THREAD_COLOURED, roughness: 0.6 });
        for (const end of [s.entry, s.exit]) {
          const n = ma.annulus.normal(ma.annulus.nearest(end).u);
          const a = new THREE.Vector3(end[0], THREAD_LIFT, end[2]);
          const ctrl = new THREE.Vector3(end[0] + n[0] * ARM_BEND_OUT, ARM_BEND_UP, end[2] + n[2] * ARM_BEND_OUT);
          const b = new THREE.Vector3(end[0] + n[0] * ARM_OUT, ARM_UP, end[2] + n[2] * ARM_OUT);
          this.done.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, ctrl, b), 16, sim.opts.needle ? tr : 0.15, 6, false), mat));
        }
      });
      return;
    }
    const n = sim.opts.needle;
    const mat = new THREE.MeshStandardMaterial({ color: n ? (n.material === 'polyester' ? SUTURE_PE : SUTURE_PP) : '#4a78d4', roughness: 0.5 });
    const r = n ? tr : 0.15;
    for (const s of sim.stitches) {
      if (!s.exit) continue;
      const ea = sim.wereldpunt([s.entry[0], 0, s.entry[2]]);
      const eb = sim.wereldpunt([s.exit[0], 0, s.exit[2]]);
      const a = new THREE.Vector3(ea[0], ea[1], ea[2]);
      const b = new THREE.Vector3(eb[0], eb[1], eb[2]);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.setY(mid.y + KNOT_RISE);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      this.done.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 6, false), mat));
      const knot = new THREE.Mesh(new THREE.TorusGeometry(n ? Math.max(0.2, 4 * r) : 0.5, n ? 1.2 * r : 0.18, 8, 16), mat);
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
      // Needle frame: local x along e2 × e1 (the axis it turns about), y along e2, z along e1; then the turn θ.
      const f = sim.frame;
      this.basis.makeBasis(
        new THREE.Vector3(f.e2[1] * f.e1[2] - f.e2[2] * f.e1[1], f.e2[2] * f.e1[0] - f.e2[0] * f.e1[2], f.e2[0] * f.e1[1] - f.e2[1] * f.e1[0]),
        new THREE.Vector3(f.e2[0], f.e2[1], f.e2[2]),
        new THREE.Vector3(f.e1[0], f.e1[1], f.e1[2]),
      );
      this.qFrame.setFromRotationMatrix(this.basis);
      this.qTheta.setFromAxisAngle(X_AXIS, (-sim.theta * Math.PI) / 180);
      this.needle.position.set(sim.c[0], sim.c[1], sim.c[2]);
      this.needle.quaternion.copy(this.qFrame).multiply(this.qTheta);
      this.placeHolder(sim);
      this.placeForceps(sim);
      this.drawHoles(sim);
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
