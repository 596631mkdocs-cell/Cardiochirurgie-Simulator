// Ronde 11, meting: the pad in the browser (Three.js), to measure frames per second and where the time goes.
// Built and driven by browser.mjs. Not part of the app.
import * as THREE from 'three';
import { Pad, type PadConfig } from './model';
import { QsPad, QsNeedle, QsDriver, grid, type NeedlePrm, type Pose } from './qs';
import { REGISTER } from './register';
import { PAD, QS } from './kussen.mjs';

interface RunOptions {
  /** First model (XPBD): its configuration. Proposal (quasi-static): the mesh name and the pad material. */
  cfg?: PadConfig;
  qs?: { mesh: string; young: number; poisson: number; tearMode: 'glij' | 'sprong' };
  /** Fixed physics step (s) and the cap on steps per frame. */
  h: number;
  maxSteps: number;
  /** Seconds to measure with requestAnimationFrame, and frames to measure without waiting for the display. */
  seconds: number;
  workFrames: number;
}

const FRAME_S = 1 / 60;
const BALL = { r: 1.5, sweepMm: 8, periodS: 2, depthMm: 1.2 };
/** Proposal: the needle pricks in 0,1 s and is then dragged to and fro over 7,2 mm, 0,2 s each way (B8, repeated). */
const DRAG = { prickS: 0.1, legS: 0.2, mm: 7.2, fromY: 1, toY: -1 };
const TEAR_RELEASE = 0.8;

interface Surface { n: number; nx: number; ny: number; nz: number; x: Float64Array; node(i: number, j: number, k: number): number }

function buildMesh(pad: Surface) {
  // Top surface and the four sides, as triangles over the grid nodes; positions are refreshed every frame.
  const { nx, ny, nz } = pad;
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) quad(pad.node(i, ny, k), pad.node(i, ny, k + 1), pad.node(i + 1, ny, k + 1), pad.node(i + 1, ny, k));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    quad(pad.node(i, j, nz), pad.node(i + 1, j, nz), pad.node(i + 1, j + 1, nz), pad.node(i, j + 1, nz));
    quad(pad.node(i, j, 0), pad.node(i, j + 1, 0), pad.node(i + 1, j + 1, 0), pad.node(i + 1, j, 0));
  }
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    quad(pad.node(nx, j, k), pad.node(nx, j + 1, k), pad.node(nx, j + 1, k + 1), pad.node(nx, j, k + 1));
    quad(pad.node(0, j, k), pad.node(0, j, k + 1), pad.node(0, j + 1, k + 1), pad.node(0, j + 1, k));
  }
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(3 * pad.n), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setIndex(idx);
  return { geo, pos, triangles: idx.length / 3 };
}

async function run(o: RunOptions) {
  // A fresh canvas per run, so that every run gets its own WebGL context.
  document.querySelector('canvas')?.remove();
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'onbekend';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10202a);
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 500);
  camera.position.set(0, 38, 46);
  camera.lookAt(0, -2, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(20, 40, 10);
  scene.add(sun);

  let pad: Surface, tets = 0, physics: (steps: number) => void, health: () => unknown;
  let frameQs: ((dt: number) => void) | null = null;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 24, 16), new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 0.8, roughness: 0.3 }));
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 0.8, roughness: 0.3 }));
  let simT = 0;
  if (o.qs) {
    const q = new QsPad({ ...grid(o.qs.mesh, REGISTER.thickness), young: o.qs.young, poisson: o.qs.poisson, linear: true });
    const prm: NeedlePrm = { punctureN: REGISTER.punctureN, tearN: REGISTER.tearN, k1: REGISTER.indentK1, k2: REGISTER.indentK2, lateralK: REGISTER.lateralK, sigma: REGISTER.sigma, holdDepth: REGISTER.thickness / 2, tearMode: o.qs.tearMode, tearRelease: TEAR_RELEASE, iterations: 1 };
    const nd = new QsNeedle(q, prm);
    const pose = (t: number): Pose => {
      if (t <= DRAG.prickS) return [0, DRAG.fromY + ((DRAG.toY - DRAG.fromY) * t) / DRAG.prickS, 0];
      const u = ((t - DRAG.prickS) / DRAG.legS) % 2;
      return [DRAG.mm * (u < 1 ? u : 2 - u), DRAG.toY, 0];
    };
    const dr = new QsDriver(nd, o.h, o.maxSteps, pose(0));
    frameQs = (dt) => { simT += dt; const p = pose(simT); dr.frame(simT, p); q.positions(); needle.position.set(p[0], p[1] + 6, p[2]); };
    physics = (steps) => frameQs!(steps * o.h);
    health = () => ({ inverted: q.inverted(), tears: nd.tears.length, compressedFrames: dr.compressed, steps: dr.steps });
    pad = q; tets = q.nt;
    scene.add(needle);
  } else {
    const x = new Pad(o.cfg!);
    x.ball.active = true; x.ball.mode = 'eenzijdig'; x.ball.r = BALL.r;
    physics = (steps) => {
      for (let s = 0; s < steps; s++) {
        simT += o.h;
        const ph = (2 * Math.PI * simT) / BALL.periodS;
        x.ball.cx = BALL.sweepMm * Math.sin(ph);
        x.ball.cz = 0.5 * BALL.sweepMm * Math.sin(2 * ph);
        x.ball.cy = BALL.r - BALL.depthMm * (0.5 - 0.5 * Math.cos(ph * 2));
        x.substep(o.h);
      }
      ball.position.set(x.ball.cx, x.ball.cy, x.ball.cz);
    };
    health = () => x.health();
    pad = x; tets = x.nt;
    scene.add(ball);
  }
  const { geo, pos, triangles } = buildMesh(pad);
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9a08c, roughness: 0.6 })));
  const update = () => {
    (pos.array as Float32Array).set(pad.x);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  const px = new Uint8Array(4);
  const draw = () => {
    renderer.render(scene, camera);
    // Force the frame to be finished before the clock is read; without this the cost shows up one frame later.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };

  const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
  const p95 = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * 0.95)] ?? 0; };

  // A. With the display: real time, fixed step, capped number of steps per frame.
  const tPhys: number[] = [], tUpd: number[] = [], tDraw: number[] = [], dts: number[] = [];
  let capped = 0, acc = 0, stepsDone = 0;
  await new Promise<void>((done) => {
    let last = 0, t0 = 0;
    const frame = (now: number) => {
      if (!t0) { t0 = now; last = now; requestAnimationFrame(frame); return; }
      const dt = (now - last) / 1000; last = now; dts.push(dt * 1000);
      let steps = 0;
      if (!frameQs) {
        acc += dt;
        steps = Math.floor(acc / o.h);
        if (steps > o.maxSteps) { steps = o.maxSteps; acc = 0; capped++; } else acc -= steps * o.h;
      }
      const a = performance.now();
      if (frameQs) { frameQs(dt); steps = dt / o.h; if (dt / o.h > o.maxSteps + 0.5) capped++; } else physics(steps);
      stepsDone += steps;
      const b = performance.now(); update();
      const c = performance.now(); draw();
      const d = performance.now();
      tPhys.push(b - a); tUpd.push(c - b); tDraw.push(d - c);
      if (now - t0 < o.seconds * 1000) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });
  const total = dts.reduce((s, x) => s + x, 0);
  const withDisplay = {
    fps: (dts.length * 1000) / total, frameMsMedian: med(dts), frameMsP95: p95(dts),
    physicsMs: med(tPhys), updateMs: med(tUpd), drawMs: med(tDraw), cappedFrames: capped, frames: dts.length,
    simSpeed: (stepsDone * o.h) / (total / 1000),
  };

  // B. Without waiting for the display: the work of one 60 Hz frame, to see the ceiling.
  const stepsPerFrame = Math.max(1, Math.round(FRAME_S / o.h));
  const wPhys: number[] = [], wUpd: number[] = [], wDraw: number[] = [];
  for (let f = 0; f < o.workFrames; f++) {
    const a = performance.now(); physics(stepsPerFrame);
    const b = performance.now(); update();
    const c = performance.now(); draw();
    const d = performance.now();
    wPhys.push(b - a); wUpd.push(c - b); wDraw.push(d - c);
    if (f % 8 === 7) await new Promise((r) => setTimeout(r, 0));
  }
  const work = { stepsPerFrame, physicsMs: med(wPhys), physicsMsP95: p95(wPhys), physicsMsPerStep: med(wPhys) / stepsPerFrame, updateMs: med(wUpd), drawMs: med(wDraw) };
  renderer.dispose();
  return { gpu, nodes: pad.n, tets, triangles, viewport: [window.innerWidth, window.innerHeight], withDisplay, work, health: health() };
}

(window as unknown as { r11: { run: typeof run } }).r11 = { run };

// Opened by a person (not by browser.mjs): measure by itself and show the numbers, so that the frame rate can be read
// on a laptop with a real GPU. Headless Chromium draws in software and cannot tell.
const SELF_MESHES = ['g1.33', 'g1', 'g0.67', 'g0.5'];
async function selfRun() {
  const box = document.body.appendChild(document.createElement('pre'));
  box.style.cssText = 'position:fixed;left:0;top:0;margin:0;padding:10px 14px;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#e8f0f4;background:rgba(8,16,22,.82);max-width:100vw;white-space:pre-wrap;z-index:2';
  const lines = ['Trainingssimulatie, geen klinisch hulpmiddel. Meting ronde 11: vervormbaar kussen (geen onderdeel van de app).', 'De naald prikt en wordt heen en weer getrokken. Laat dit venster op de voorgrond staan; duurt ongeveer een halve minuut.', ''];
  const show = (extra = '') => { box.textContent = [...lines, extra].join('\n'); };
  for (const mesh of SELF_MESHES) {
    show(`bezig met maas ${mesh} …`);
    const r = await run({ qs: { mesh, young: PAD.young, poisson: PAD.poisson, tearMode: 'glij' }, h: QS.hMs / 1000, maxSteps: QS.maxSteps, seconds: 5, workFrames: 40 });
    if (lines.length === 3) lines.push(`Tekenaar: ${r.gpu}`, `Venster: ${r.viewport[0]}×${r.viewport[1]}, schermpixelverhouding ${window.devicePixelRatio}`, '');
    const w = r.withDisplay, k = r.work;
    lines.push(`maas ${mesh.padEnd(6)} ${String(r.nodes).padStart(5)} knopen | ${w.fps.toFixed(1).padStart(5)} beelden/s (p95 ${w.frameMsP95.toFixed(1)} ms) | fysica per beeld ${k.physicsMs.toFixed(1)} ms (p95 ${k.physicsMsP95.toFixed(1)}) | maas bijwerken ${k.updateMs.toFixed(1)} ms | tekenen ${k.drawMs.toFixed(1)} ms`);
  }
  lines.push('', 'Klaar. Kopieer deze regels naar de bouwsessie. De beeldsnelheid is begrensd door het scherm (meestal 60 of 120 per seconde).');
  show();
}
if (!navigator.webdriver) void selfRun();
