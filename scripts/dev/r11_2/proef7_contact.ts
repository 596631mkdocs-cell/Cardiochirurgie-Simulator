/**
 * Ronde 11.2, proef 7: de twee wondwanden gaan niet door elkaar. Elk knopenpaar op de snede bij de greep krijgt een
 * eenzijdige koppeling (de spleet u_B,z − u_A,z ≥ 0), met de volledige oplossing K⁻¹c vooraf: per stap alleen kleine
 * stelsels. Gemeten: de overlap zonder en met contact, het aantal actieve paren, de rekentijd.
 * Draai: npx vite-node scripts/dev/r11_2/proef7_contact.ts
 */
import { WondMaas, mul3, rotMat, solveDense, type Row } from './maas';
import { greepDoel, maakGreep, type V3 } from './greep';
import { Herbouw } from './herbouw';
import { WOND, f3, specT1 } from './opzet';

const DIM = 3;

function overlapVan(m: WondMaas, x: Float64Array): number {
  let worst = 0;
  for (let g = 0; g < m.n0; g++) { const a = m.copyA[g] as number; if (a >= 0) worst = Math.max(worst, (x[DIM * a + 2] as number) - (x[DIM * g + 2] as number)); }
  return worst;
}

function proef(naam: string, m: WondMaas) {
  const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  const rs = new Herbouw(m);
  const kern = rs.kern(g.nodes, g.wt);
  // Contact pairs: the doubled nodes within 6 mm of the grasp along the wound that can move.
  const t0 = performance.now();
  const pairs: { a: number; b: number; row: Row }[] = [];
  for (let gi = 0; gi < m.n0; gi++) {
    const a = m.copyA[gi] as number;
    if (a < 0 || Math.abs(m.X[DIM * gi] as number) > 6) continue;
    if ((m.dof[a] as number) < 0 && (m.dof[gi] as number) < 0) continue;
    pairs.push({ a, b: gi, row: m.rowOf([[gi, 2, 1], [a, 2, -1]], true) });
  }
  const nc = pairs.length;
  const gapOf = (v: Float64Array, p: { a: number; b: number }) => ((m.dof[p.b] as number) >= 0 ? (v[(m.dof[p.b] as number) + 2] as number) : 0) - ((m.dof[p.a] as number) >= 0 ? (v[(m.dof[p.a] as number) + 2] as number) : 0);
  const Scc = pairs.map((p) => pairs.map((q) => gapOf(q.row.v as Float64Array, p)));
  const SGc = g.rows.map((r) => pairs.map((p) => gapOf(r.v as Float64Array, p)));
  const tStart = performance.now() - t0;
  console.log(`\n## ${naam}\n${nc} paren binnen 6 mm van de greep; vooraf ${f3(tStart, 0)} ms (${f3(tStart / nc, 1)} ms per paar), geheugen ${f3((nc * m.nd * 8) / 1e6, 1)} MB`);
  console.log('| stand | overlap zonder contact (mm) | met contact (mm) | actieve paren | rondes | pincetkracht zonder → met (N) | oplossen per stap (ms) |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  const uAll = new Float64Array(DIM * m.n);
  const field = (lamG: number[], lamC: number[]) => {
    uAll.fill(0);
    const add = (v: Float64Array, l: number) => { if (l === 0) return; for (let d = 0; d < m.nd; d++) { const o = DIM * (m.nodeOf[(d / DIM) | 0] as number) + (d % DIM); uAll[o] = (uAll[o] as number) + l * (v[d] as number); } };
    g.rows.forEach((r, q) => add(r.v as Float64Array, lamG[q] as number));
    pairs.forEach((p, q) => add(p.row.v as Float64Array, lamC[q] as number));
  };
  const cases: [string, V3, number][] = [];
  for (const angle of [15, 30, 45]) {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    const r: V3 = [0, 0, 3];
    const Rr = mul3(rotMat(w), r);
    cases.push([`scharnier 3 mm, ${angle}°`, [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]], angle]);
  }
  cases.push(['rand 1,5 mm over de wond geduwd, 0,5 mm getild', [0, 0.5, 1.5], 0]);
  cases.push(['op de plaats 45° gekanteld, niet getild', [0, 0, 0], 45]);
  for (const [label, t, angle] of cases) {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    const target = greepDoel(t, w);
    const at: V3 = [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]];
    const lam0 = solveDense(g.S, target);
    field(lam0, new Array(nc).fill(0));
    const before = overlapVan(m, rs.vorm(uAll, undefined, { kern, at }));
    const tt = performance.now();
    let active: number[] = [];
    let lamG = lam0;
    let lamC = new Array<number>(nc).fill(0);
    let rounds = 0;
    const REPS = 50;
    for (let rep = 0; rep < REPS; rep++) {
      active = [];
      lamG = lam0;
      lamC = new Array<number>(nc).fill(0);
      for (rounds = 0; rounds < 30; rounds++) {
        // Gaps with the present multipliers.
        const gaps = pairs.map((_, c) => lamG.reduce((s, l, q) => s + l * ((SGc[q] as number[])[c] as number), 0) + active.reduce((s, a) => s + (lamC[a] as number) * ((Scc[c] as number[])[a] as number), 0));
        const add = gaps.map((v, c) => (v < -1e-9 && !active.includes(c) ? c : -1)).filter((c) => c >= 0);
        const drop = active.filter((a) => (lamC[a] as number) < 0);
        if (!add.length && !drop.length) break;
        active = active.filter((a) => !drop.includes(a)).concat(drop.length ? [] : add);
        const n = 6 + active.length;
        const A: number[][] = [];
        for (let i = 0; i < n; i++) {
          const rowI: number[] = [];
          for (let j = 0; j < n; j++) {
            if (i < 6 && j < 6) rowI.push((g.S[i] as number[])[j] as number);
            else if (i < 6) rowI.push((SGc[i] as number[])[active[j - 6] as number] as number);
            else if (j < 6) rowI.push((SGc[j] as number[])[active[i - 6] as number] as number);
            else rowI.push((Scc[active[i - 6] as number] as number[])[active[j - 6] as number] as number);
          }
          A.push(rowI);
        }
        const sol = solveDense(A, [...target, ...active.map(() => 0)]);
        lamG = sol.slice(0, 6);
        lamC = new Array<number>(nc).fill(0);
        active.forEach((a, k) => { lamC[a] = sol[6 + k] as number; });
      }
    }
    const ms = (performance.now() - tt) / REPS;
    field(lamG, lamC);
    const after = overlapVan(m, rs.vorm(uAll, undefined, { kern, at }));
    const F = (l: number[]) => Math.hypot(l[0] as number, l[1] as number, l[2] as number);
    console.log(`| ${label} | ${f3(before, 2)} | ${f3(after, 2)} | ${active.length} | ${rounds} | ${f3(F(lam0), 2)} → ${f3(F(lamG), 2)} | ${f3(ms, 2)} |`);
  }
}

proef('Kussen 4 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 })));
proef('Wand van 2 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0])));
