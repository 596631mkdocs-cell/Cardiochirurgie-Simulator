/**
 * Ronde 11.2a, referentie voor criterium P3: de corotationele oplossing van een wondrand die langs de scharnierbaan
 * wordt geëverteerd (scharnier 3 mm achter de greep), bij 30°, 60° en 90°. De greep is dezelfde als in het product, met
 * echte rotaties: het gewogen midden van het vlekje staat waar het pincet het houdt en de best passende starre stand van
 * het vlekje heeft de rotatie van het pincet (zes vergelijkingen, lineair in de knoopplekken). De maas is in evenwicht
 * met corotationele elasticiteit (Newton met opnieuw ontbinden, minuten rekentijd). De uitkomst
 * staat als exacte getallen in apps/web/src/ok/reference/r11-2-corot.json; de test `P3 referentie` vergelijkt de vorm
 * van het product daarmee. Geen productcode; alle waarden zijn placeholders (eigen modelkeuze, geen bron).
 *
 * Draai: npx vite-node scripts/dev/r11_2/referentie.ts [--schrijf]
 * Tussenstanden staan in .werk/r11_2/referentie.log. Zonder --schrijf wordt het referentiebestand niet overschreven.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { WondMaas, backwardBand, factorBand, forwardBand, mul3, rotMat, solveDense } from './maas';
import { maakGreep, type V3 } from './greep';
import { WOND, specT1 } from './opzet';

const DIM = 3;
const HINGE = 3;
const ANGLES = [30, 60, 90];
const STEPS_PER_ANGLE = 6;
const REGION = { x: 6, z: 8 };
const GREEP = { x: 0, side: 'A' as const, sigmaX: 1, bite: 2, depth: 2 };
const LOG = '.werk/r11_2/referentie.log';
mkdirSync('.werk/r11_2', { recursive: true });
const say = (s: string) => { console.log(s); appendFileSync(LOG, `${s}\n`); };

const spec = specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 });
const mesh = new WondMaas(spec);
const g = maakGreep(mesh, GREEP, false);
const c = g.c;
say(`# referentie ${new Date().toISOString()}: ${mesh.n} knopen, ${mesh.nd} vrijheidsgraden, band ${mesh.bw}; greep ${g.nodes.length} knopen, midden (${c.join('; ')})`);

/**
 * The grasp in a model with real rotations: six equations that are linear in the node positions. The weighted mean
 * place of the patch is where the forceps holds it (3), and the best rigid fit of the patch has the rotation R of the
 * forceps: Rᵀ·A is symmetric, with A = Σ w x rᵀ (3). For a small rotation these are the six couplings of the product.
 */
function greepRijen(angle: number): { rows: [number, number, number][][]; d: number[] } {
  const R = rotMat([-(angle * Math.PI) / 180, 0, 0]);
  const r0: V3 = [0, 0, HINGE];
  const Rr = mul3(R, r0);
  const t: V3 = [Rr[0] - r0[0], Rr[1] - r0[1], Rr[2] - r0[2]];
  const rows: [number, number, number][][] = [[], [], [], [], [], []];
  g.nodes.forEach((a, q) => {
    const w = g.wt[q] as number;
    const r: V3 = [(mesh.X[DIM * a] as number) - c[0], (mesh.X[DIM * a + 1] as number) - c[1], (mesh.X[DIM * a + 2] as number) - c[2]];
    for (let i = 0; i < DIM; i++) (rows[i] as [number, number, number][]).push([a, i, w]);
    // M = Rᵀ A: M_ij = Σ w (Σ_k R_ki x_k) r_j; the three equations M_zy − M_yz, M_xz − M_zx, M_yx − M_xy = 0.
    const pairs: [number, number][] = [[2, 1], [0, 2], [1, 0]];
    pairs.forEach(([i, j], e) => {
      for (let k = 0; k < DIM; k++) (rows[DIM + e] as [number, number, number][]).push([a, k, w * ((R[DIM * k + i] as number) * (r[j] as number) - (R[DIM * k + j] as number) * (r[i] as number))]);
    });
  });
  return { rows, d: [c[0] + t[0], c[1] + t[1], c[2] + t[2], 0, 0, 0] };
}
const NC = 6;
/**
 * The wound walls cannot pass through each other, as in the product: for every doubled node within CONTACT mm of the
 * grasp along the wound the gap z_B − z_A stays ≥ 0 (one-sided; a pair that would pull lets go).
 */
const CONTACT = 6;
const pairs: [number, number, number][][] = [];
for (let gi = 0; gi < mesh.n0; gi++) {
  const a = mesh.copyA[gi] as number;
  if (a < 0 || Math.abs((mesh.X[DIM * gi] as number) - GREEP.x) > CONTACT) continue;
  if ((mesh.dof[a] as number) < 0 && (mesh.dof[gi] as number) < 0) continue;
  pairs.push([[gi, 2, 1], [a, 2, -1]]);
}
let active: number[] = [];
const apply = (row: [number, number, number][], x: Float64Array) => row.reduce((s, [a, k, w]) => s + w * (x[DIM * a + k] as number), 0);

const xc = Float64Array.from(mesh.X);
const f = new Float64Array(DIM * mesh.n);
const rot = new Float64Array(9 * mesh.vol.length);
const Lt = new Float64Array(mesh.nd * (mesh.bw + 1));
const shapes: Float64Array[] = [];
const rests: number[] = [];
const forces: number[] = [];
let prev = 0;
let mu = new Array<number>(NC).fill(0);
for (const angle of ANGLES) {
  for (let s = 1; s <= STEPS_PER_ANGLE; s++) {
    const at = prev + ((angle - prev) * s) / STEPS_PER_ANGLE;
    const grasp = greepRijen(at);
    const dense = (row: [number, number, number][]) => { const v = new Float64Array(mesh.nd); for (const [a, k, w] of row) { const d0 = mesh.dof[a] as number; if (d0 >= 0) v[d0 + k] = (v[d0 + k] as number) + w; } return v; };
    let res = Infinity;
    let gap = Infinity;
    let iters = 0;
    let overlap = 0;
    const t0 = performance.now();
    for (let it = 0; it < 200; it++) {
      // The walls: pairs that overlap join, pairs that pull let go (after the multipliers of the last iteration).
      const pulling = active.filter((_, e) => (mu[NC + e] as number) > 0);
      const joining = pairs.map((row, q) => (apply(row, xc) < -1e-10 && !active.includes(q) ? q : -1)).filter((q) => q >= 0);
      const changed = pulling.length > 0 || joining.length > 0;
      if (changed) {
        const keep = active.filter((q) => !pulling.includes(q));
        const muKeep = active.map((q, e) => [q, mu[NC + e] as number] as const).filter(([q]) => !pulling.includes(q)).map(([, v]) => v);
        active = [...keep, ...(pulling.length ? [] : joining)];
        mu = [...mu.slice(0, NC), ...muKeep, ...(pulling.length ? [] : joining.map(() => 0))];
      }
      const rows = [...grasp.rows, ...active.map((q) => pairs[q] as [number, number, number][])];
      const d = [...grasp.d, ...active.map(() => 0)];
      const Ct = rows.map(dense);
      const M = rows.length;
      overlap = Math.max(0, ...pairs.map((row) => -apply(row, xc)));
      mesh.corotForce(xc, f, rot);
      const fint = new Float64Array(mesh.nd);
      for (let q = 0; q < mesh.nd; q++) fint[q] = f[DIM * (mesh.nodeOf[Math.floor(q / DIM)] as number) + (q % DIM)] as number;
      res = 0;
      for (let q = 0; q < mesh.nd; q++) { let v = fint[q] as number; for (let e = 0; e < M; e++) v += (mu[e] as number) * ((Ct[e] as Float64Array)[q] as number); res = Math.max(res, Math.abs(v)); }
      const viol = rows.map((row, e) => (d[e] as number) - apply(row, xc));
      gap = Math.max(...viol.map(Math.abs));
      if (res < 1e-10 && gap < 1e-11 && !changed) break;
      Lt.fill(0);
      mesh.assemble(Lt, rot);
      const invD = factorBand(Lt, mesh.nd, mesh.bw);
      const solve = (v: Float64Array) => { forwardBand(Lt, invD, mesh.nd, mesh.bw, v, v, 0); backwardBand(Lt, invD, mesh.nd, mesh.bw, v); return v; };
      const y0 = solve(Float64Array.from(fint, (v) => -v));
      const Y = Ct.map((col) => solve(Float64Array.from(col)));
      const dot = (p: Float64Array, q: Float64Array) => { let sum = 0; for (let i = 0; i < mesh.nd; i++) sum += (p[i] as number) * (q[i] as number); return sum; };
      const S = Ct.map((p) => Y.map((q) => dot(p, q)));
      mu = solveDense(S, Ct.map((p, e) => dot(p, y0) - (viol[e] as number)));
      const dx = Float64Array.from(y0);
      for (let e = 0; e < M; e++) for (let q = 0; q < mesh.nd; q++) dx[q] = (dx[q] as number) - (mu[e] as number) * ((Y[e] as Float64Array)[q] as number);
      let step = 1;
      for (let tries = 0; tries < 10; tries++) {
        const trial = Float64Array.from(xc);
        for (let q = 0; q < mesh.nd; q++) { const o = DIM * (mesh.nodeOf[Math.floor(q / DIM)] as number) + (q % DIM); trial[o] = (trial[o] as number) + step * (dx[q] as number); }
        if (mesh.volumes(trial).min > 0.02) { xc.set(trial); break; }
        step /= 2;
        if (tries === 9) throw new Error(`geen stap gevonden bij ${at}°`);
      }
      iters++;
    }
    const v = mesh.volumes(xc);
    say(`${at.toFixed(1)}°: ${iters} Newton-stappen, rest ${res.toExponential(2)} N, greep ${gap.toExponential(2)} mm, kracht ${Math.hypot(mu[0] as number, mu[1] as number, mu[2] as number).toFixed(4)} N, kleinste volume ${v.min.toFixed(3)}, grootste ${v.max.toFixed(3)}, ${active.length} paren in contact, overlap ${overlap.toExponential(1)} mm, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    if (!(res < 1e-8) || !(gap < 1e-9) || overlap > 1e-9) throw new Error(`niet geconvergeerd bij ${at}° (rest ${res}, greep ${gap})`);
    if (s === STEPS_PER_ANGLE) { rests.push(res); forces.push(Math.hypot(mu[0] as number, mu[1] as number, mu[2] as number)); }
  }
  shapes.push(Float64Array.from(xc));
  prev = angle;
}

// The nodes near the grasp: rest place, side of the wound (a copy belongs to side A), and the place at each angle.
const rows: number[][] = [];
for (let a = 0; a < mesh.n; a++) {
  const X = [mesh.X[DIM * a] as number, mesh.X[DIM * a + 1] as number, mesh.X[DIM * a + 2] as number];
  if (Math.abs(X[0] as number) > REGION.x || Math.abs(X[2] as number) > REGION.z) continue;
  const row = [...X, (mesh.original[a] as number) >= 0 ? 1 : 0];
  for (const x of shapes) row.push(x[DIM * a] as number, x[DIM * a + 1] as number, x[DIM * a + 2] as number);
  rows.push(row);
}
const data = { angles: ANGLES, hinge: HINGE, grasp: GREEP, contact: CONTACT, centre: c, graspNodes: g.nodes.length, residual: rests, force: forces, nodes: rows };
const body = JSON.stringify(data);
const hash = createHash('sha256').update(body).digest('hex');
say(`klaar: ${rows.length} knopen in het gebied, sha256 ${hash}`);
writeFileSync('.werk/r11_2/r11-2-corot.json', body);
if (process.argv.includes('--schrijf')) {
  writeFileSync('apps/web/src/ok/reference/r11-2-corot.json', body);
  say('geschreven: apps/web/src/ok/reference/r11-2-corot.json');
}
