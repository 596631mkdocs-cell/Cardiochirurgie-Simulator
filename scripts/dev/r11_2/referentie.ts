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
 * The wound walls cannot pass through each other (review R11.2, B1): every node of the grasped wall (A) within CONTACT
 * mm of the grasp along the wound stays on its side of the other wall, read straight across along z on that wall's
 * triangles as they are drawn (each quad split into (a, c, a + 1) and (a + 1, c, c + 1), rows from the surface down).
 * The gap z_B − z_A ≥ 0 is one-sided (a coupling that would pull lets go); its row is the gradient of the gap, slope of
 * the triangle included, so that Newton sees the walls slide. One direction only: two piecewise flat walls with their
 * own nodes cannot also hold every node of B on A's triangles exactly (the product couples both directions with a
 * little give and a tolerance); how far B's nodes reach into A stays in the log. Before review R11.2 the reference
 * coupled the pairs of nodes that lay opposite at rest, which do not stay opposite when the walls slide (B1).
 */
const CONTACT = 6;
/** Structural: a point this close outside a triangle (in its barycentric weights) still lies on it (rounding). */
const BARY_EPS = 1e-12;
/**
 * Structural: a coupling in contact keeps its triangle of the other wall (its plane, extended) until the point lies this
 * far outside it (in barycentric weights). Without it, Newton steps back and forth between two triangles at their edge.
 */
const STICK = 0.05;
/** Structural: the overlap (mm) the converged shape may keep where a coupling read the extended plane of its triangle. */
const OVERLAP_TOL = 1e-6;
/** Structural: how often a converged shape gives nodes on a fold of the wall a second coupling before it stops. */
const MAX_RESETS = 5;
const cutCols: number[] = [];
const cutRows = new Set<number>();
for (let i = 0; i <= mesh.nx; i++) for (let j = 0; j <= mesh.ny; j++) if ((mesh.copyA[mesh.node(i, j, mesh.kc)] as number) >= 0) {
  if (!cutCols.includes(i)) cutCols.push(i);
  cutRows.add(j);
}
cutCols.sort((p, q) => p - q);
// The walls reach one column beyond the doubled nodes, where the two sides meet, and one row below them if the cut
// does not go through the whole layer (here it does: its rows are 0 to ny; before review R11.2 a row −1 was read,
// which lies in the next layer of the mesh).
const wallCols = [(cutCols[0] as number) - 1, ...cutCols, (cutCols[cutCols.length - 1] as number) + 1];
const rowsCut = [...cutRows].sort((p, q) => p - q);
const wallRows = (rowsCut[0] as number) > 0 ? [(rowsCut[0] as number) - 1, ...rowsCut] : rowsCut;
/** The triangles of the wall of `side` as the view draws them. */
function wallTris(side: 'A' | 'B'): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let r = wallRows.length - 1; r > 0; r--) for (let ci = 0; ci + 1 < wallCols.length; ci++) {
    const jj = wallRows[r] as number; const jd = wallRows[r - 1] as number;
    const a = mesh.nodeOn(wallCols[ci] as number, jj, mesh.kc, side);
    const a1 = mesh.nodeOn(wallCols[ci + 1] as number, jj, mesh.kc, side);
    const c = mesh.nodeOn(wallCols[ci] as number, jd, mesh.kc, side);
    const c1 = mesh.nodeOn(wallCols[ci + 1] as number, jd, mesh.kc, side);
    out.push([a, c, a1], [a1, c, c1]);
  }
  return out;
}
interface Koppel { key: string; row: [number, number, number][]; gap: number; tri: [number, number, number] }
/**
 * The couplings of the walls in the shape x: every doubled node in reach, on both sides, against the other wall; a
 * coupling in `stick` against its own triangle while it lies near it.
 */
function koppels(x: Float64Array, stick: Map<string, [number, number, number]> = new Map(), sides: ('A' | 'B')[] = ['A']): Koppel[] {
  const out: Koppel[] = [];
  for (const side of sides) {
    const other = side === 'A' ? 'B' : 'A';
    for (const i of cutCols) for (const j of cutRows) {
      const g0 = mesh.node(i, j, mesh.kc);
      if ((mesh.copyA[g0] as number) < 0 || Math.abs((mesh.X[DIM * g0] as number) - GREEP.x) > CONTACT) continue;
      const p = mesh.nodeOn(i, j, mesh.kc, side);
      if ((mesh.dof[p] as number) < 0) continue;
      const px = x[DIM * p] as number; const py = x[DIM * p + 1] as number; const pz = x[DIM * p + 2] as number;
      let best: { n: number[]; l: number[]; z: number; sx: number; sy: number } | null = null;
      const own = stick.get(`${side}${p}`);
      // A coupling in contact first against its own triangle; one whose point left it looks again among all, and one
      // that slid off the wall (past its top or end) keeps the plane of its last triangle until it pulls.
      const tries: { tris: [number, number, number][]; lim: number }[] = own ? [{ tris: [own], lim: STICK }, { tris: wallTris(other), lim: BARY_EPS }, { tris: [own], lim: Infinity }] : [{ tris: wallTris(other), lim: BARY_EPS }];
      for (const { tris, lim } of tries) {
        if (best) break;
        for (const [n0, n1, n2] of tris) {
          const ax = x[DIM * n0] as number; const ay = x[DIM * n0 + 1] as number; const az = x[DIM * n0 + 2] as number;
          const bx = x[DIM * n1] as number; const by = x[DIM * n1 + 1] as number; const bz = x[DIM * n1 + 2] as number;
          const cx = x[DIM * n2] as number; const cy = x[DIM * n2 + 1] as number; const cz = x[DIM * n2 + 2] as number;
          const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
          if (d === 0) continue;
          const l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
          const l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
          const l2 = 1 - l0 - l1;
          if (l0 < -lim || l1 < -lim || l2 < -lim) continue;
          const z = l0 * az + l1 * bz + l2 * cz;
          if (best && Math.abs(z - pz) >= Math.abs(best.z - pz)) continue;
          best = { n: [n0, n1, n2], l: [l0, l1, l2], z, sx: (az * (by - cy) + bz * (cy - ay) + cz * (ay - by)) / d, sy: (az * (cx - bx) + bz * (ax - cx) + cz * (bx - ax)) / d };
        }
      }
      const hit = best as { n: number[]; l: number[]; z: number; sx: number; sy: number } | null;
      if (!hit) continue;
      // gap = z_B − z_A: the other wall minus the node on side A, the node minus the other wall on side B.
      const sg = side === 'A' ? 1 : -1;
      const row: [number, number, number][] = [];
      const put = (node: number, w: number) => { row.push([node, 2, w], [node, 0, -hit.sx * w], [node, 1, -hit.sy * w]); };
      hit.n.forEach((node, q) => put(node, sg * (hit.l[q] as number)));
      put(p, -sg);
      out.push({ key: `${side}${p}`, row, gap: sg * (hit.z - pz), tri: hit.n as [number, number, number] });
    }
  }
  return out;
}
/**
 * A second coupling of a node of A in contact, against a triangle of B other than the one it holds (`key` is the
 * coupling's own, `node#triangle`): where B's wall folds, a node on the fold must stay on the right side of both
 * triangles. Read on the extended plane of that triangle.
 */
function koppelTegen(x: Float64Array, key: string, tri: [number, number, number]): Koppel {
  const p = Number(key.slice(1, key.indexOf('#')));
  const [n0, n1, n2] = tri;
  const px = x[DIM * p] as number; const py = x[DIM * p + 1] as number; const pz = x[DIM * p + 2] as number;
  const ax = x[DIM * n0] as number; const ay = x[DIM * n0 + 1] as number; const az = x[DIM * n0 + 2] as number;
  const bx = x[DIM * n1] as number; const by = x[DIM * n1 + 1] as number; const bz = x[DIM * n1 + 2] as number;
  const cx = x[DIM * n2] as number; const cy = x[DIM * n2 + 1] as number; const cz = x[DIM * n2 + 2] as number;
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
  const l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
  const l = [l0, l1, 1 - l0 - l1];
  const z = l0 * az + l1 * bz + (1 - l0 - l1) * cz;
  const sx = (az * (by - cy) + bz * (cy - ay) + cz * (ay - by)) / d;
  const sy = (az * (cx - bx) + bz * (ax - cx) + cz * (bx - ax)) / d;
  const row: [number, number, number][] = [];
  const put = (node: number, w: number) => { row.push([node, 2, w], [node, 0, -sx * w], [node, 1, -sy * w]); };
  tri.forEach((node, q) => put(node, l[q] as number));
  put(p, -1);
  return { key, row, gap: z - pz, tri };
}
let active: string[] = [];
let extra = new Map<string, [number, number, number]>();
let stick = new Map<string, [number, number, number]>();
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
    let resets = 0;
    const t0 = performance.now();
    for (let it = 0; it < 200; it++) {
      // The walls, found anew in this shape: couplings that overlap join, couplings that pull let go (after the
      // multipliers of the last iteration); one that no longer finds the other wall leaves.
      const found = [...koppels(xc, stick), ...[...extra].map(([key, tri]) => koppelTegen(xc, key, tri))];
      const byKey = new Map(found.map((k) => [k.key, k]));
      // A second coupling whose node has come to hold that same triangle itself is no longer needed (and would make the
      // system singular).
      const same = (key: string) => { const own = byKey.get(key.slice(0, key.indexOf('#'))); return !!own && own.tri.join('-') === key.slice(key.indexOf('#') + 1); };
      const pulling = active.filter((key, e) => (mu[NC + e] as number) > 0 || !byKey.has(key) || (key.includes('#') && same(key)));
      const joining = found.filter((k) => k.gap < -1e-10 && !active.includes(k.key)).map((k) => k.key);
      const changed = pulling.length > 0 || joining.length > 0;
      if (changed) {
        const keep = active.filter((key) => !pulling.includes(key));
        const muKeep = active.map((key, e) => [key, mu[NC + e] as number] as const).filter(([key]) => !pulling.includes(key)).map(([, v]) => v);
        active = [...keep, ...(pulling.length ? [] : joining)];
        mu = [...mu.slice(0, NC), ...muKeep, ...(pulling.length ? [] : joining.map(() => 0))];
        extra = new Map([...extra].filter(([key]) => active.includes(key)));
      }
      const walls = active.map((key) => byKey.get(key) as Koppel);
      stick = new Map(walls.map((k) => [k.key, k.tri]));
      const rows = [...grasp.rows, ...walls.map((k) => k.row)];
      // A wall's row is the gradient of its gap at this shape: its target is where the gap is zero.
      const d = [...grasp.d, ...walls.map((k) => apply(k.row, xc) - k.gap)];
      const Ct = rows.map(dense);
      const M = rows.length;
      overlap = Math.max(0, ...koppels(xc).map((k) => -k.gap));
      mesh.corotForce(xc, f, rot);
      const fint = new Float64Array(mesh.nd);
      for (let q = 0; q < mesh.nd; q++) fint[q] = f[DIM * (mesh.nodeOf[Math.floor(q / DIM)] as number) + (q % DIM)] as number;
      res = 0;
      for (let q = 0; q < mesh.nd; q++) { let v = fint[q] as number; for (let e = 0; e < M; e++) v += (mu[e] as number) * ((Ct[e] as Float64Array)[q] as number); res = Math.max(res, Math.abs(v)); }
      const viol = rows.map((row, e) => (d[e] as number) - apply(row, xc));
      gap = Math.max(...viol.map(Math.abs));
      if (res < 1e-10 && gap < 1e-11 && !changed) {
        // Converged, but a node in contact may lie on a fold of B's wall, held by one triangle and through the other:
        // it gets a second coupling against that one, and the iteration goes on (a few times at most).
        const through = koppels(xc).filter((k) => k.gap < -OVERLAP_TOL && active.includes(k.key));
        if (!through.length || resets >= MAX_RESETS) break;
        for (const k of through) {
          const key = `${k.key}#${k.tri.join('-')}`;
          if (extra.has(key)) continue;
          extra.set(key, k.tri);
          active.push(key);
          mu.push(0);
        }
        resets++;
        continue;
      }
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
    const back = Math.max(0, ...koppels(xc, new Map(), ['B']).map((k) => -k.gap));
    say(`${at.toFixed(1)}°: ${iters} Newton-stappen, rest ${res.toExponential(2)} N, greep ${gap.toExponential(2)} mm, kracht ${Math.hypot(mu[0] as number, mu[1] as number, mu[2] as number).toFixed(4)} N, kleinste volume ${v.min.toFixed(3)}, grootste ${v.max.toFixed(3)}, ${active.length} knopen in contact, overlap ${overlap.toExponential(1)} mm (B in A ${back.toExponential(1)} mm), ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    if (!(res < 1e-8) || !(gap < 1e-9) || overlap > OVERLAP_TOL) throw new Error(`niet geconvergeerd bij ${at}° (rest ${res}, greep ${gap})`);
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
