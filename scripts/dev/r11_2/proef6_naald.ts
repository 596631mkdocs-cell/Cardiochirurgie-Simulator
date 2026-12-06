/**
 * Ronde 11.2, proef 6: wat de naald van de greep merkt, en wat een stap kost.
 *  a) verstijving: de stijfheid onder de naaldpunt en op een gat, alleen en met de rand vastgehouden door het pincet;
 *  b) plaatselijk stelsel: plek, hoogte en kanteling van het oppervlak op de plek van de insteek, en de weg terug van
 *     een punt in de ruimte naar het rustkussen;
 *  d) rekentijd per stap van het pincetdeel (veld in de wondstrook, vorm, bewaking) en per beeld (tekenen);
 *  e) dezelfde pincetbeweging bij 10, 60 en 1000 Hz: dezelfde vorm en hetzelfde moment van loslaten.
 * Draai: npx vite-node scripts/dev/r11_2/proef6_naald.ts [a] [b] [d] [e]
 */
import { WondMaas, dotFrom, inv3, mul3, rotMat, solveDense, warpMat } from './maas';
import { greepDoel, greepLambda, maakGreep, type Greep, type V3 } from './greep';
import { Herbouw } from './herbouw';
import { KP, OR, WOND, f3, specT1, verplaatsing, type Koppeling } from './opzet';

const DIM = 3;
const args = process.argv.slice(2);
const want = (n: string) => !args.length || args.includes(n);

const VARIANTEN: [string, () => WondMaas][] = [
  ['kussen 4 mm, bodem vast (11.1 met snede)', () => new WondMaas(specT1({ cut: { ...WOND, depth: 4 } }))],
  ['kussen 4 mm, onderlaag 20× slapper', () => new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, layerE: [0.05, 1, 1] }))],
  ['kussen 4 mm, bodem los over 6 mm', () => new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 }))],
  ['wand 2 mm, bodem los over 6 mm', () => new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0]))],
];

if (want('a')) {
  const heel = new WondMaas(specT1());
  const ref = (deep: boolean, comp: number) => { const p = heel.patch(0.25, 0.25, OR.tentSigma, deep, KP.holdDepth); const r = heel.row(p.nodes, p.wt, comp); return 1 / dotFrom(r.w, r.w, r.first, heel.nd); };
  const kTip = ref(false, 1);
  const kLat = ref(true, 2);
  console.log(`\n## a) Verstijving door vasthouden\nReferentie (heel kussen, midden): punt ${f3(kTip)} N/mm, gat dwars ${f3(kLat)} N/mm. Naald op 2 mm van de rand (z = −2), pincet houdt de rand vast op x = 0.`);
  console.log('| weefsel | last | alleen (N/mm) | pincet op 1,5 mm | op 3 mm | op 5 mm | op 8 mm | (stijfheid met pincet / alleen) |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [naam, maak] of VARIANTEN) {
    const m = maak();
    const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
    for (const [label, deep, comp] of [['punt (y)', false, 1], ['gat dwars (z)', true, 2]] as const) {
      const cells: string[] = [];
      let alone = 0;
      for (const d of [1.5, 3, 5, 8]) {
        const p = m.patch(d, -2, OR.tentSigma, deep, KP.holdDepth);
        const r = m.row(p.nodes, p.wt, comp);
        const snn = dotFrom(r.w, r.w, r.first, m.nd);
        // S_NG through the full solutions of the grasp rows: a sparse dot each.
        const sng = g.rows.map((q) => { let s = 0; r.dofs.forEach((dd, k) => { s += (r.wt[k] as number) * ((q.v as Float64Array)[dd] as number); }); return s; });
        const y = solveDense(g.S, sng);
        const held = snn - sng.reduce((s, v, k) => s + v * (y[k] as number), 0);
        alone = 1 / snn;
        cells.push(`${f3(1 / held)} (× ${f3(snn / held, 2)})`);
      }
      console.log(`| ${naam} | ${label} | ${f3(alone)} | ${cells.join(' | ')} | |`);
    }
  }
}

/** The forceps-only field on every node from the six full solutions (no substitution). */
function pincetVeld(m: WondMaas, g: Greep, lam: number[], out: Float64Array) {
  out.fill(0);
  for (let q = 0; q < g.rows.length; q++) {
    const v = (g.rows[q] as { v?: Float64Array }).v as Float64Array;
    const l = lam[q] as number;
    for (let d = 0; d < m.nd; d++) { const o = DIM * (m.nodeOf[(d / DIM) | 0] as number) + (d % DIM); out[o] = (out[o] as number) + l * (v[d] as number); }
  }
}

if (want('b')) {
  const m = (VARIANTEN[3] as [string, () => WondMaas])[1]();
  const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  const rs = new Herbouw(m);
  const kern = rs.kern(g.nodes, g.wt);
  console.log('\n## b) Het plaatselijke stelsel bij de insteek (wand 2 mm, los; scharnier 3 mm; insteek op 2 mm van de rand)');
  console.log('| kantelen pincet | langs de wond (mm) | plek van het punt (x; y; z) | kanteling oppervlak | naald recht omlaag: hoek met het oppervlak | terugweg: fout (mm) na 4 en na 10 rondes |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  const uAll = new Float64Array(DIM * m.n);
  for (const angle of [30, 60, 90]) {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    const r: V3 = [0, 0, 3];
    const Rr = mul3(rotMat(w), r);
    const t: V3 = [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]];
    pincetVeld(m, g, greepLambda(g, greepDoel(t, w)), uAll);
    const x = rs.vorm(uAll, undefined, { kern, at: [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]] });
    // Surface frame at a material point: position, and the rotation from the two surface tangents (finite differences on the nodes).
    const { xs, zs } = m.spec;
    const cellOf = (arr: number[], v: number) => { let lo = 0; let hi = arr.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if ((arr[mid] as number) <= v) lo = mid; else hi = mid; } return lo; };
    const stelsel = (X: number, Z: number) => {
      const i = cellOf(xs, X);
      let k = cellOf(zs, Z);
      if ((zs[k] as number) >= 0) k--;
      const fx = (X - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number));
      const fz = (Z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number));
      const P = (a: number, b: number): V3 => { const nIdx = m.nodeOn(a, m.ny, b, 'A'); return [x[DIM * nIdx] as number, x[DIM * nIdx + 1] as number, x[DIM * nIdx + 2] as number]; };
      const p00 = P(i, k); const p10 = P(i + 1, k); const p01 = P(i, k + 1); const p11 = P(i + 1, k + 1);
      const mix = (c: number) => (1 - fx) * (1 - fz) * (p00[c] as number) + fx * (1 - fz) * (p10[c] as number) + (1 - fx) * fz * (p01[c] as number) + fx * fz * (p11[c] as number);
      const pos: V3 = [mix(0), mix(1), mix(2)];
      const dX: V3 = [0, 0, 0]; const dZ: V3 = [0, 0, 0];
      for (let c = 0; c < DIM; c++) {
        dX[c] = ((1 - fz) * ((p10[c] as number) - (p00[c] as number)) + fz * ((p11[c] as number) - (p01[c] as number))) / ((xs[i + 1] as number) - (xs[i] as number));
        dZ[c] = ((1 - fx) * ((p01[c] as number) - (p00[c] as number)) + fx * ((p11[c] as number) - (p10[c] as number))) / ((zs[k + 1] as number) - (zs[k] as number));
      }
      // Orthonormal frame: e_x along the wound, n = e_z × e_x (the outward normal), e_z completed.
      const ex = unit(dX);
      const n = unit(cross(dZ, ex));
      const ez = cross(ex, n);
      return { pos, ex, n, ez };
    };
    let ROUNDS = 4;
    const naarRust = (q: V3): { X: V3; rounds: number } => {
      let X = q[0]; let Z = Math.min(-1e-6, q[2]); let Y = 0;
      let rounds = 0;
      for (; rounds < ROUNDS; rounds++) {
        const s = stelsel(X, Z);
        const d: V3 = [q[0] - s.pos[0], q[1] - s.pos[1], q[2] - s.pos[2]];
        X += dot(d, s.ex); Z = Math.min(-1e-6, Z + dot(d, s.ez)); Y = dot(d, s.n);
      }
      return { X: [X, Y, Z], rounds };
    };
    for (const along of [1.5, 3, 5]) {
      const s = stelsel(along, -2);
      const tilt = (Math.acos(Math.max(-1, Math.min(1, s.n[1]))) * 180) / Math.PI;
      const hoek = (Math.asin(Math.abs(dot([0, -1, 0], s.n))) * 180) / Math.PI;
      // A point 0.4 mm above the surface and 0.3 mm aside, there and back.
      const X0: V3 = [along + 0.3, 0.4, -2.2];
      const s0 = stelsel(X0[0], X0[2]);
      const q: V3 = [s0.pos[0] + X0[1] * s0.n[0], s0.pos[1] + X0[1] * s0.n[1], s0.pos[2] + X0[1] * s0.n[2]];
      ROUNDS = 4;
      const back = naarRust(q).X;
      ROUNDS = 10;
      const back10 = naarRust(q).X;
      console.log(`| ${angle}° | ${f3(along, 1)} | ${s.pos.map((v) => f3(v, 2)).join('; ')} | ${f3(tilt, 0)}° | ${f3(hoek, 0)}° | ${Math.hypot(back[0] - X0[0], back[1] - X0[1], back[2] - X0[2]).toExponential(1)} / ${Math.hypot(back10[0] - X0[0], back10[1] - X0[1], back10[2] - X0[2]).toExponential(1)} |`);
    }
  }
}

function unit(a: V3): V3 { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }
function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a: V3, b: V3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

if (want('d')) {
  console.log('\n## d) Rekentijd (Node, deze machine; 400 standen langs de scharnierbaan)');
  console.log('| weefsel | sluiten: zes rijen (ms) | veld uit zes oplossingen (ms) | draai per knoop + volumes (ms) | herbouw hele maas (ms) | herbouw wondstrook (ms) | terugsubstitutie voor het tekenen (ms) | een nieuwe roosterkern voor de naald (ms) |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [naam, maak] of [VARIANTEN[2], VARIANTEN[3]] as [string, () => WondMaas][]) {
    const m = maak();
    let t0 = performance.now();
    const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
    const tGreep = performance.now() - t0;
    const rsAll = new Herbouw(m);
    const strook = (c: [number, number, number]) => Math.abs(c[0]) <= 10.5 && Math.abs(c[2]) <= 7;
    const rsStrook = new Herbouw(m, strook);
    const kernAll = rsAll.kern(g.nodes, g.wt);
    const kernStrook = rsStrook.kern(g.nodes, g.wt);
    const uAll = new Float64Array(DIM * m.n);
    const N = 400;
    let tVeld = 0; let tWarp = 0; let tAll = 0; let tStrook = 0; let tBack = 0; let dmax = 0;
    for (let s = 0; s < N; s++) {
      const angle = (90 * (s + 1)) / N;
      const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
      const r: V3 = [0, 0, 3];
      const Rr = mul3(rotMat(w), r);
      const t: V3 = [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]];
      const lam = greepLambda(g, greepDoel(t, w));
      t0 = performance.now();
      pincetVeld(m, g, lam, uAll);
      tVeld += performance.now() - t0;
      t0 = performance.now();
      const xw = m.warp(uAll);
      m.volumes(xw);
      tWarp += performance.now() - t0;
      const at: V3 = [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]];
      t0 = performance.now();
      const xa = rsAll.vorm(uAll, undefined, { kern: kernAll, at });
      tAll += performance.now() - t0;
      t0 = performance.now();
      const xs2 = rsStrook.vorm(uAll, undefined, { kern: kernStrook, at });
      tStrook += performance.now() - t0;
      if (s === N - 1 || s === N / 2) for (let a = 0; a < m.n; a++) dmax = Math.max(dmax, Math.hypot((xa[DIM * a] as number) - (xs2[DIM * a] as number), (xa[DIM * a + 1] as number) - (xs2[DIM * a + 1] as number), (xa[DIM * a + 2] as number) - (xs2[DIM * a + 2] as number)));
      const list: Koppeling[] = g.rows.map((row, q) => ({ row, target: 0, lam: lam[q] as number, active: true }));
      t0 = performance.now();
      verplaatsing(m, list);
      tBack += performance.now() - t0;
    }
    t0 = performance.now();
    for (let q = 0; q < 20; q++) { const p = m.patch(1 + q * 0.5, -2, OR.tentSigma, false, KP.holdDepth); m.row(p.nodes, p.wt, 1); }
    const tKern = (performance.now() - t0) / 20;
    console.log(`| ${naam} | ${f3(tGreep, 0)} | ${f3(tVeld / N, 2)} | ${f3(tWarp / N, 2)} | ${f3(tAll / N, 2)} | ${f3(tStrook / N, 2)} (${rsStrook.ns} knopen, ${rsStrook.tetCount} tetraëders; verschil met hele maas ${f3(dmax, 3)} mm) | ${f3(tBack / N, 2)} | ${f3(tKern, 2)} |`);
  }
}

if (want('e')) {
  console.log('\n## e) Dezelfde pincetbeweging bij elke beeldsnelheid (wand 2 mm, los)');
  const m = (VARIANTEN[3] as [string, () => WondMaas])[1]();
  const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  const Si = g.S.map((_, q) => solveDense(g.S, g.S.map((__, k) => (k === q ? 1 : 0))));
  const uAll = new Float64Array(DIM * m.n);
  // Demonstration limit of the measurement (not a register value): the tissue slips from the forceps above this pull.
  const HOLD = 0.3;
  // The hand: in 1.2 s to 60° while the grasp moves in a straight line (2.6 mm up, 1.5 mm back), then straight up at
  // 6 mm/s. Straight pieces, so that every frame rate samples the same motion (a curved path sampled at 10 Hz is another
  // motion: docs/rondes/ronde-11.md, "Een gebogen baan").
  const pose = (time: number): { t: V3; w: V3 } => {
    const s = Math.min(time / 1.2, 1);
    return { t: [0, 2.6 * s + Math.max(0, time - 1.2) * 6, -1.5 * s], w: [-(60 * s * Math.PI) / 180, 0, 0] };
  };
  const STEP = 1 / KP.stepsPerS;
  const run = (frames: number[] | number) => {
    let time = 0; let acc = 0; let prev = pose(0); let fPrev = 0; let released: number | null = null; let at60: Float64Array | null = null; let steps = 0; let i = 0;
    let energyGrowth = 0;
    while (time < 3 && released === null) {
      const dt = typeof frames === 'number' ? 1 / frames : ((frames[i++ % frames.length] as number) / 1000);
      const next = pose(time + dt);
      acc += dt;
      let n = Math.floor(acc / STEP + 1e-9);
      acc -= n * STEP;
      if (n > KP.maxSteps) { n = KP.maxSteps; acc = 0; }
      for (let s = 1; s <= n && released === null; s++) {
        // The pose at the moment of this step, between the two frames.
        const f = 1 - ((n - s) * STEP + acc) / dt;
        const t: V3 = [prev.t[0] + (next.t[0] - prev.t[0]) * f, prev.t[1] + (next.t[1] - prev.t[1]) * f, prev.t[2] + (next.t[2] - prev.t[2]) * f];
        const w: V3 = [prev.w[0] + (next.w[0] - prev.w[0]) * f, 0, 0];
        const target = greepDoel(t, w);
        const lam = Si.map((row) => row.reduce((sum, v, k) => sum + v * (target[k] as number), 0));
        const force = Math.hypot(lam[0] as number, lam[1] as number, lam[2] as number);
        const tNow = time + dt * f;
        steps++;
        if (force >= HOLD) { released = tNow - STEP * (1 - (HOLD - fPrev) / (force - fPrev)); break; }
        fPrev = force;
        if (at60 === null && Math.round(tNow / STEP) === Math.round(1.2 / STEP)) { pincetVeld(m, g, lam, uAll); at60 = m.warp(uAll); const again = m.warp(uAll); for (let q = 0; q < again.length; q++) energyGrowth = Math.max(energyGrowth, Math.abs((again[q] as number) - (at60[q] as number))); }
      }
      prev = next;
      time += dt;
    }
    return { released, at60, steps, energyGrowth };
  };
  const base = run(1000);
  console.log('| beeldreeks | stappen | loslaten op (s) | verschil met 1000 Hz (ms) | vorm bij 60° op 1,2 s: grootste verschil met 1000 Hz (mm) |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const [label, fr] of [['10 Hz', 10], ['30 Hz', 30], ['60 Hz', 60], ['120 Hz', 120], ['1000 Hz', 1000], ['4/31/12/50/8 ms', [4, 31, 12, 50, 8]]] as [string, number | number[]][]) {
    const r = run(fr);
    let d = 0;
    if (r.at60 && base.at60) for (let q = 0; q < r.at60.length; q++) d = Math.max(d, Math.abs((r.at60[q] as number) - (base.at60[q] as number)));
    console.log(`| ${label} | ${r.steps} | ${r.released === null ? '–' : f3(r.released, 5)} | ${r.released === null || base.released === null ? '–' : f3((r.released - base.released) * 1000, 3)} | ${r.at60 ? d.toExponential(1) : 'stap op 1,2 s niet geraakt'} |`);
  }
  console.log(`- stilstaan: dezelfde stand twee keer gerekend verschilt ${base.energyGrowth} mm (toestandsfunctie: geen geheugen, geen iteratie); loslaten zet λ = 0 en daarmee u = 0 in dezelfde stap.`);
}
