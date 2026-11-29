// Ronde 11, meting: the pad in the browser (Three.js), to measure frames per second and where the time goes.
// Built and driven by browser.mjs. Not part of the app.
import * as THREE from 'three';
import { Pad, type PadConfig } from './model';

interface RunOptions {
  cfg: PadConfig;
  /** Fixed physics step (s) and the cap on steps per frame. */
  h: number;
  maxSteps: number;
  /** Seconds to measure with requestAnimationFrame, and frames to measure without waiting for the display. */
  seconds: number;
  workFrames: number;
}

const FRAME_S = 1 / 60;
const BALL = { r: 1.5, sweepMm: 8, periodS: 2, depthMm: 1.2 };

function buildMesh(pad: Pad) {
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
  const canvas = document.querySelector('canvas') as HTMLCanvasElement;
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

  const pad = new Pad(o.cfg);
  const { geo, pos, triangles } = buildMesh(pad);
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9a08c, roughness: 0.6 })));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 24, 16), new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 0.8, roughness: 0.3 }));
  scene.add(ball);

  pad.ball.active = true; pad.ball.mode = 'eenzijdig'; pad.ball.r = BALL.r;
  let simT = 0;
  const physics = (steps: number) => {
    for (let s = 0; s < steps; s++) {
      simT += o.h;
      const ph = (2 * Math.PI * simT) / BALL.periodS;
      pad.ball.cx = BALL.sweepMm * Math.sin(ph);
      pad.ball.cz = 0.5 * BALL.sweepMm * Math.sin(2 * ph);
      pad.ball.cy = BALL.r - BALL.depthMm * (0.5 - 0.5 * Math.cos(ph * 2));
      pad.substep(o.h);
    }
  };
  const update = () => {
    (pos.array as Float32Array).set(pad.x);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    ball.position.set(pad.ball.cx, pad.ball.cy, pad.ball.cz);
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
      acc += dt;
      let steps = Math.floor(acc / o.h);
      if (steps > o.maxSteps) { steps = o.maxSteps; acc = 0; capped++; } else acc -= steps * o.h;
      const a = performance.now(); physics(steps); stepsDone += steps;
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
  const work = { stepsPerFrame, physicsMs: med(wPhys), physicsMsPerStep: med(wPhys) / stepsPerFrame, updateMs: med(wUpd), drawMs: med(wDraw) };
  renderer.dispose();
  return { gpu, nodes: pad.n, tets: pad.nt, triangles, viewport: [window.innerWidth, window.innerHeight], withDisplay, work, health: pad.health() };
}

(window as unknown as { r11: { run: typeof run } }).r11 = { run };
