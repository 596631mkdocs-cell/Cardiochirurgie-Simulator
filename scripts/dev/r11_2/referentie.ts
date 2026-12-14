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
 * The wound walls cannot pass through each other, as in the product (review R11.2, B1): the cut faces of the two walls
 * within CONTACT mm of the grasp along the wound (and one column more) are drawn as triangles; each node of a wall, the
 * middle of each triangle and of each edge stays on its side of the other wall's face, measured along z (one-sided; a
 * contact that would pull lets go). Before B1 only the doubled nodes were held apart, and the walls could slide into
 * each other between them.
 */
const CONTACT = 6;
type Row = [number, number, number][];
const { xs, ys } = spec;
const cols: number[] = [];
for (let i = 0; i <= mesh.nx; i++) if (Math.abs((xs[i] as number) - GREEP.x) <= CONTACT) cols.push(i);
if ((cols[0] as number) > 0) cols.unshift((cols[0] as number) - 1);
if ((cols[cols.length - 1] as number) < mesh.nx) cols.push((cols[cols.length - 1] as number) + 1);
// Rows from the surface down to one row below the cut.
const cutRows: number[] = [];
for (let j = mesh.ny; j >= 0; j--) {
  cutRows.push(j);
  if (!cols.some((i) => (mesh.copyA[mesh.node(i, j, mesh.kc)] as number) >= 0)) break;
}
const wall = (side: 'A' | 'B') => cutRows.map((j) => cols.map((i) => mesh.nodeOn(i, j, mesh.kc, side)));
const walls = { A: wall('A'), B: wall('B') };
const tris = (side: 'A' | 'B') => {
  const out: [number, number, number][] = [];
  const w = walls[side];
  for (let r = 0; r + 1 < w.length; r++) {
    const row = w[r] as number[];
    const next = w[r + 1] as number[];
    for (let i = 0; i + 1 < row.length; i++) out.push([row[i] as number, next[i] as number, row[i + 1] as number], [row[i + 1] as number, next[i] as number, next[i + 1] as number]);
  }
  return out;
};
const faces = { A: tris('A'), B: tris('B') };
const shared = (n: number) => n < mesh.n0 && (mesh.copyA[n] as number) < 0;
const points: { side: 'A' | 'B'; pt: [number, number][] }[] = [];
for (const side of ['A', 'B'] as const) {
  for (const row of walls[side]) for (const n of row) if (!shared(n)) points.push({ side, pt: [[n, 1]] });
  const edges = new Set<string>();
  for (const t of faces[side]) {
    if (!t.every(shared)) points.push({ side, pt: t.map((n) => [n, 1 / 3] as [number, number]) });
    for (const [p, q] of [[t[0], t[1]], [t[1], t[2]], [t[0], t[2]]] as [number, number][]) {
      const key = `${Math.min(p, q)}.${Math.max(p, q)}`;
      if (edges.has(key) || (shared(p) && shared(q))) continue;
      edges.add(key);
      points.push({ side, pt: [[p, 1 / 2], [q, 1 / 2]] });
    }
  }
}
/**
 * The gap of a point along z against the other wall's face it meets (side B the larger z), as a row per face: first the
 * face it meets (the nearest in z); then each face next to it (sharing a node) that the point lies within RIDGE of. Near a
 * ridge between two triangles the gap has a kink; holding the point to both planes there lets Newton end on the ridge
 * instead of jumping across it. The face it meets is always one of them, so no row is looser than the wall itself.
 */
function contactRows(k: number, x: Float64Array): { face: number; row: Row }[] {
  const { side, pt } = points[k] as (typeof points)[number];
  let px = 0;
  let py = 0;
  let pz = 0;
  for (const [n, w] of pt) {
    px += w * (x[DIM * n] as number);
    py += w * (x[DIM * n + 1] as number);
    pz += w * (x[DIM * n + 2] as number);
  }
  const list = faces[side === 'A' ? 'B' : 'A'];
  const own: Row = pt.map(([n, w]) => [n, 2, w]);
  const neg = (r: Row): Row => r.map(([n, kk, w]) => [n, kk, -w]);
  const rowOf = (f: number, tol: number): { z: number; row: Row } | null => {
    const [a, b, c] = list[f] as [number, number, number];
    if (pt.some(([n]) => n === a || n === b || n === c)) return null;
    const ax = x[DIM * a] as number; const ay = x[DIM * a + 1] as number;
    const bx = x[DIM * b] as number; const by = x[DIM * b + 1] as number;
    const cx = x[DIM * c] as number; const cy = x[DIM * c + 1] as number;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (!(Math.abs(d) > 1e-12)) return null;
    const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
    const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
    const l3 = 1 - l1 - l2;
    if (l1 < -tol || l2 < -tol || l3 < -tol) return null;
    const face: Row = [[a, 2, l1], [b, 2, l2], [c, 2, l3]];
    const z = l1 * (x[DIM * a + 2] as number) + l2 * (x[DIM * b + 2] as number) + l3 * (x[DIM * c + 2] as number);
    return { z, row: side === 'A' ? [...face, ...neg(own)] : [...own, ...neg(face)] };
  };
  let best = -1;
  let bestD = Infinity;
  let bestRow: Row | null = null;
  // The face it meets; past the edge of the wall (its top, or the end of the part near the grasp) by less than RIDGE, the
  // nearest face there, so that a point sliding over the corner of the other wall does not lose its contact at the edge.
  for (const tol of [1e-9, RIDGE]) {
    list.forEach((_, f) => {
      const r = rowOf(f, tol);
      if (r && Math.abs(r.z - pz) < bestD) {
        bestD = Math.abs(r.z - pz);
        best = f;
        bestRow = r.row;
      }
    });
    if (best >= 0) break;
  }
  if (best < 0 || !bestRow) return [];
  const out = [{ face: best, row: bestRow as Row }];
  const near = list[best] as [number, number, number];
  list.forEach((t, f) => {
    if (f === best || !t.some((n) => near.includes(n))) return;
    const r = rowOf(f, RIDGE);
    if (r) out.push({ face: f, row: r.row });
  });
  return out;
}
/** Near a ridge (barycentric, a fraction of a triangle) a point is held to the planes of both triangles. A solver setting. */
const RIDGE = 0.01;
/** Candidates for a contact in a Newton step: points within this of the other wall (mm). A solver setting, no tissue. */
const CAND = 0.02;
/** As in the product (review R11.2, B1): each contact's own coefficient raised by this fraction, for two that are almost the same condition. */
const COMPLIANCE = 1e-9;
/** Newton steps before the step is halved (a solver setting). */
const DAMP_AFTER = 20;
/** The pushes of the contacts (by point and face), from the last Newton step. */
let lam = new Map<string, number>();
const apply = (row: [number, number, number][], x: Float64Array) => row.reduce((s, [a, k, w]) => s + w * (x[DIM * a + k] as number), 0);
const gaps = (x: Float64Array) => points.map((_, k) => { const r = contactRows(k, x)[0]; return r ? apply(r.row, x) : Infinity; });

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
      // The walls: every point within CAND of the other wall is a candidate, with its row read in the shape as it is now;
      // per Newton step the pushes of the candidates solve a complementarity problem (a push only where the gap closes,
      // never a pull), as in the product but on the corotational stiffness of this shape.
      const now = gaps(xc);
      overlap = Math.max(0, ...now.map((v) => -v));
      const cons: { key: string; gap: number; row: Row }[] = [];
      now.forEach((v, q) => {
        if (!Number.isFinite(v) || !(v < CAND || [...lam.keys()].some((key) => key.startsWith(`${q}:`)))) return;
        for (const { face, row } of contactRows(q, xc)) cons.push({ key: `${q}:${face}`, gap: apply(row, xc), row });
      });
      const cand = cons.map((c) => c.key);
      const crow = cons.map((c) => c.row);
      const Cg = grasp.rows.map(dense);
      const Cc = crow.map(dense);
      mesh.corotForce(xc, f, rot);
      const fint = new Float64Array(mesh.nd);
      for (let q = 0; q < mesh.nd; q++) fint[q] = f[DIM * (mesh.nodeOf[Math.floor(q / DIM)] as number) + (q % DIM)] as number;
      // The residual with the grasp's multipliers and the pushes of the last step (a push acts against its row).
      res = 0;
      for (let q = 0; q < mesh.nd; q++) {
        let v = fint[q] as number;
        for (let e = 0; e < NC; e++) v += (mu[e] as number) * ((Cg[e] as Float64Array)[q] as number);
        cand.forEach((k, e) => { v -= (lam.get(k) ?? 0) * ((Cc[e] as Float64Array)[q] as number); });
        res = Math.max(res, Math.abs(v));
      }
      const viol = grasp.rows.map((row, e) => (grasp.d[e] as number) - apply(row, xc));
      gap = Math.max(...viol.map(Math.abs));
      // The walls within rounding of the faces (the check below asks 1e-9 mm).
      if (res < 1e-10 && gap < 1e-11 && overlap <= 5e-10) break;
      Lt.fill(0);
      mesh.assemble(Lt, rot);
      const invD = factorBand(Lt, mesh.nd, mesh.bw);
      const solve = (v: Float64Array) => { forwardBand(Lt, invD, mesh.nd, mesh.bw, v, v, 0); backwardBand(Lt, invD, mesh.nd, mesh.bw, v); return v; };
      const dot = (p: Float64Array, q: Float64Array) => { let sum = 0; for (let i = 0; i < mesh.nd; i++) sum += (p[i] as number) * (q[i] as number); return sum; };
      const y0 = solve(Float64Array.from(fint, (v) => -v));
      const Yg = Cg.map((col) => solve(Float64Array.from(col)));
      const Yc = Cc.map((col) => solve(Float64Array.from(col)));
      const Sgg = Cg.map((p) => Yg.map((q) => dot(p, q)));
      const Sgc = Cg.map((p) => Yc.map((q) => dot(p, q)));
      const Scc = Cc.map((p) => Yc.map((q) => dot(p, q)));
      // mu_g = Sgg⁻¹ (b + Sgc·λ), and the gap after the step w = q + M·λ ≥ 0 with λ ≥ 0, λ·w = 0.
      const b = Cg.map((p, e) => dot(p, y0) - (viol[e] as number));
      const muB = solveDense(Sgg, b);
      const G = cand.map((_, j) => solveDense(Sgg, Sgc.map((r) => r[j] as number)));
      const nc = cand.length;
      const qv = cand.map((_, i) => {
        let v = (cons[i] as (typeof cons)[number]).gap + dot(Cc[i] as Float64Array, y0);
        for (let e = 0; e < NC; e++) v -= ((Sgc[e] as number[])[i] as number) * (muB[e] as number);
        return v;
      });
      const Mm = cand.map((_, i) => cand.map((__, j) => {
        let v = (Scc[i] as number[])[j] as number;
        for (let e = 0; e < NC; e++) v -= ((Sgc[e] as number[])[i] as number) * ((G[j] as number[])[e] as number);
        return i === j ? v * (1 + COMPLIANCE) : v;
      }));
      // Murty's least-index rule, from the contacts that pushed in the last step.
      const inSet = cand.map((k) => (lam.get(k) ?? 0) > 0);
      let sol = new Array<number>(nc).fill(0);
      for (let round = 0; round < 50 * (nc + 1); round++) {
        const idx = inSet.map((v, k) => (v ? k : -1)).filter((k) => k >= 0);
        const part = idx.length ? solveDense(idx.map((i) => idx.map((j) => (Mm[i] as number[])[j] as number)), idx.map((i) => -(qv[i] as number))) : [];
        sol = new Array<number>(nc).fill(0);
        idx.forEach((i, k) => { sol[i] = part[k] as number; });
        let flip = -1;
        for (let i = 0; i < nc && flip < 0; i++) {
          if (inSet[i]) { if ((sol[i] as number) < 0) flip = i; } else {
            let w = qv[i] as number;
            for (const j of idx) w += ((Mm[i] as number[])[j] as number) * (sol[j] as number);
            if (w < -1e-13) flip = i;
          }
        }
        if (flip < 0) break;
        inSet[flip] = !inSet[flip];
        if (round === 50 * (nc + 1) - 1) throw new Error(`het contact kwam niet tot rust bij ${at}°`);
      }
      lam = new Map(cand.map((k, i) => [k, sol[i] as number] as const).filter(([, v]) => v > 0));
      const muG = muB.map((v, e) => v + cand.reduce((sum, _, j) => sum + ((G[j] as number[])[e] as number) * (sol[j] as number), 0));
      mu = muG;
      const dx = Float64Array.from(y0);
      for (let e = 0; e < NC; e++) for (let q = 0; q < mesh.nd; q++) dx[q] = (dx[q] as number) - (muG[e] as number) * ((Yg[e] as Float64Array)[q] as number);
      for (let j = 0; j < nc; j++) {
        const l = sol[j] as number;
        if (l > 0) for (let q = 0; q < mesh.nd; q++) dx[q] = (dx[q] as number) + l * ((Yc[j] as Float64Array)[q] as number);
      }
      // Where a point of one wall meets the other at a ridge between two of its triangles, its gap has a kink, and a full
      // Newton step can jump to and fro across it; after DAMP_AFTER steps the step is halved, which ends on the kink.
      let step = it >= DAMP_AFTER ? 1 / 2 : 1;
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
    say(`${at.toFixed(1)}°: ${iters} Newton-stappen, rest ${res.toExponential(2)} N, greep ${gap.toExponential(2)} mm, kracht ${Math.hypot(mu[0] as number, mu[1] as number, mu[2] as number).toFixed(4)} N, kleinste volume ${v.min.toFixed(3)}, grootste ${v.max.toFixed(3)}, ${lam.size} contacten, overlap ${overlap.toExponential(1)} mm, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    if (!(res < 1e-8) || !(gap < 1e-9) || overlap > 1e-9) throw new Error(`niet geconvergeerd bij ${at}° (rest ${res}, greep ${gap}, overlap ${overlap})`);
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
