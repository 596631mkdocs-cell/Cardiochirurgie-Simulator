/**
 * Ronde 11.2, proef 2: de wondrand vastpakken, optillen en 30°, 60°, 90° naar buiten kantelen. Drie rekenwijzen op
 * dezelfde maas met snede en dezelfde greep (een star vlekje knopen):
 *   lineair          – het kussen van 11.1, de knopen op X + u;
 *   lineair + draai  – dezelfde lineaire oplossing, elke knoop gedraaid met de rotatie van het lineaire veld (warp);
 *   lineair + herbouw – dezelfde lineaire oplossing, de vorm herbouwd uit rotatie en rek per tetraëder (herbouw.ts);
 *   corotationeel    – per tetraëder de rotatie eruit, Newton tot evenwicht (de referentie, niet op tijd gebouwd).
 * Draai: npx vite-node scripts/dev/r11_2/proef2_eversie.ts [stijf] [slap] [los] [dun] [dunlos] [--snel]
 */
import { WondMaas, backwardBand, factorBand, forwardBand, inv3, mul3, rotMat, warpMat } from './maas';
import { Herbouw } from './herbouw';
import { WOND, f3, specT1 } from './opzet';

type V3 = [number, number, number];
const DIM = 3;
const args = process.argv.slice(2);
const want = (n: string) => !args.some((a) => !a.startsWith('--')) || args.includes(n);
const snel = args.includes('--snel');

/** The grasp: nodes of side A at the wound edge under the forceps point (model choice of the measurement). */
function greepKnopen(m: WondMaas, depth: number): number[] {
  const { xs, ys, zs } = m.spec;
  const out: number[] = [];
  for (let i = 0; i <= m.nx; i++) for (let k = 0; k <= m.nz; k++) for (let j = 0; j <= m.ny; j++) {
    if (Math.abs(xs[i] as number) > 0.75 || (zs[k] as number) > 1e-9 || (zs[k] as number) < -1 - 1e-9 || (ys[j] as number) < -depth - 1e-9) continue;
    out.push(m.nodeOn(i, j, k, 'A'));
  }
  return out;
}

function centre(m: WondMaas, nodes: number[]): V3 {
  const c: V3 = [0, 0, 0];
  for (const a of nodes) for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (m.X[DIM * a + i] as number) / nodes.length;
  return c;
}

/** Reaction of the tissue on the grasp: force and moment about the grasp centre in its moved place (N, N·mm). */
function reactie(m: WondMaas, f: Float64Array, nodes: number[], x: Float64Array, c: V3): { F: V3; M: V3 } {
  const F: V3 = [0, 0, 0];
  const M: V3 = [0, 0, 0];
  for (const a of nodes) {
    const fa: V3 = [f[DIM * a] as number, f[DIM * a + 1] as number, f[DIM * a + 2] as number];
    const r: V3 = [(x[DIM * a] as number) - c[0], (x[DIM * a + 1] as number) - c[1], (x[DIM * a + 2] as number) - c[2]];
    for (let i = 0; i < DIM; i++) F[i] = (F[i] as number) + (fa[i] as number);
    M[0] += r[1] * fa[2] - r[2] * fa[1]; M[1] += r[2] * fa[0] - r[0] * fa[2]; M[2] += r[0] * fa[1] - r[1] * fa[0];
  }
  return { F, M };
}

/** Deepest overlap of wall A into wall B on the cut plane (mm; 0 = none). */
function overlap(m: WondMaas, x: Float64Array): number {
  let worst = 0;
  for (let g = 0; g < m.n0; g++) {
    const a = m.copyA[g] as number;
    if (a < 0) continue;
    worst = Math.max(worst, (x[DIM * a + 2] as number) - (x[DIM * g + 2] as number));
  }
  return worst;
}

function eversie(naam: string, mesh0: WondMaas, greepDiepte: number) {
  const nodes = greepKnopen(mesh0, greepDiepte);
  const t0 = performance.now();
  const mesh = new WondMaas(mesh0.spec, nodes);
  const c = centre(mesh, nodes);
  const rs = new Herbouw(mesh);
  const near = (t: number) => { const q = mesh.centre(t); return Math.abs(q[0]) <= 6 && q[2] >= -8 && q[2] <= 0; };
  console.log(`\n## ${naam}\n${mesh.n} knopen, ${mesh.nd} vrijheidsgraden, band ${mesh.bw}; greep ${nodes.length} knopen rond (${c.map((v) => f3(v, 2)).join('; ')}), ontbinden ${f3(performance.now() - t0, 0)} ms`);
  console.log('| kantelen | til (mm) | rekenwijze | kleinste vol. | grootste vol. | volume bij de rand | omgeklapt | kracht (N) | moment (N·mm) | overlap wanden (mm) | verschil met corot. (mm, max / rms) |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  // Corotational state carried from angle to angle.
  const xc = Float64Array.from(mesh.X);
  let prevAngle = 0;
  let prevLift = 0;
  const stats: string[] = [];
  for (const [angle, lift] of [[30, 1], [60, 2], [90, 3]] as const) {
    const pose = (a: number, h: number) => {
      const w: V3 = [-(a * Math.PI) / 180, 0, 0];
      const t: V3 = [0, h, -h / 2];
      return { w, t, R: rotMat(w) };
    };
    const { w, t, R } = pose(angle, lift);
    const exact = new Map<number, V3>();
    for (const a of nodes) {
      const r: V3 = [(mesh.X[DIM * a] as number) - c[0], (mesh.X[DIM * a + 1] as number) - c[1], (mesh.X[DIM * a + 2] as number) - c[2]];
      const Rr = mul3(R, r);
      exact.set(a, [c[0] + t[0] + Rr[0], c[1] + t[1] + Rr[1], c[2] + t[2] + Rr[2]]);
    }
    const cNow: V3 = [c[0] + t[0], c[1] + t[1], c[2] + t[2]];
    // Linear: u = t + w × r on the grasp.
    const lin = (tl: V3) => {
      const pres = new Map<number, V3>();
      for (const a of nodes) {
        const r: V3 = [(mesh.X[DIM * a] as number) - c[0], (mesh.X[DIM * a + 1] as number) - c[1], (mesh.X[DIM * a + 2] as number) - c[2]];
        pres.set(a, [tl[0] + w[1] * r[2] - w[2] * r[1], tl[1] + w[2] * r[0] - w[0] * r[2], tl[2] + w[0] * r[1] - w[1] * r[0]]);
      }
      const uAll = mesh.full(mesh.solvePrescribed(pres), pres);
      return { uAll, f: mesh.linearForce(uAll) };
    };
    const a1 = lin(t);
    const x1 = mesh.positions(a1.uAll);
    // Linear + warp: the grasp target in the linear model is R̃(w)⁻¹ t, so that the warped grasp is where the forceps is.
    const a2 = lin(mul3(inv3(warpMat(w)), t));
    const wAll = mesh.rotationField(a2.uAll);
    // The grasp turns with the forceps exactly.
    for (const a of nodes) { wAll[DIM * a] = w[0]; wAll[DIM * a + 1] = w[1]; wAll[DIM * a + 2] = w[2]; }
    const x2 = mesh.warp(a2.uAll, wAll);
    let volg = 0;
    for (const a of nodes) { const e = exact.get(a) as V3; volg = Math.max(volg, Math.hypot((x2[DIM * a] as number) - e[0], (x2[DIM * a + 1] as number) - e[1], (x2[DIM * a + 2] as number) - e[2])); }
    // Corotational reference: Newton from the last angle in load steps.
    const steps = snel ? 2 : 6;
    let iters = 0;
    let ms = 0;
    const f = new Float64Array(DIM * mesh.n);
    const rot = new Float64Array(9 * mesh.vol.length);
    const Lt = new Float64Array(mesh.nd * (mesh.bw + 1));
    let ok = true;
    for (let s = 1; s <= steps && ok; s++) {
      const p = pose(prevAngle + ((angle - prevAngle) * s) / steps, prevLift + ((lift - prevLift) * s) / steps);
      for (const a of nodes) {
        const r: V3 = [(mesh.X[DIM * a] as number) - c[0], (mesh.X[DIM * a + 1] as number) - c[1], (mesh.X[DIM * a + 2] as number) - c[2]];
        const Rr = mul3(p.R, r);
        for (let i = 0; i < DIM; i++) xc[DIM * a + i] = (c[i] as number) + (p.t[i] as number) + (Rr[i] as number);
      }
      const tn = performance.now();
      let res = Infinity;
      for (let it = 0; it < 40; it++) {
        mesh.corotForce(xc, f, rot);
        let scale = 0;
        for (const a of nodes) for (let i = 0; i < DIM; i++) scale = Math.max(scale, Math.abs(f[DIM * a + i] as number));
        const r = new Float64Array(mesh.nd);
        res = 0;
        for (let d = 0; d < mesh.nd; d++) { r[d] = -(f[DIM * (mesh.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM)] as number); res = Math.max(res, Math.abs(r[d] as number)); }
        if (res < 1e-8 * Math.max(scale, 1e-6)) break;
        Lt.fill(0);
        mesh.assemble(Lt, rot);
        let invD: Float64Array;
        try { invD = factorBand(Lt, mesh.nd, mesh.bw); } catch { ok = false; break; }
        forwardBand(Lt, invD, mesh.nd, mesh.bw, r, r, 0);
        backwardBand(Lt, invD, mesh.nd, mesh.bw, r);
        // Step back while a tetrahedron would turn inside out.
        let step = 1;
        for (let tries = 0; tries < 8; tries++) {
          const trial = Float64Array.from(xc);
          for (let d = 0; d < mesh.nd; d++) { const o = DIM * (mesh.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM); trial[o] = (trial[o] as number) + step * (r[d] as number); }
          if (mesh.volumes(trial).min > 0.02) { xc.set(trial); break; }
          step /= 2;
          if (tries === 7) ok = false;
        }
        iters++;
      }
      ms += performance.now() - tn;
      if (!(res < 1e-5)) ok = ok && res < 1e-5;
    }
    prevAngle = angle;
    prevLift = lift;
    mesh.corotForce(xc, f, rot);
    const row = (label: string, x: Float64Array, force: Float64Array | null, extra: string) => {
      const v = mesh.volumes(x);
      const vn = mesh.volumes(x, near);
      const re = force ? reactie(mesh, force, nodes, x, cNow) : null;
      let dmax = 0; let d2 = 0; let cnt = 0;
      for (let a = 0; a < mesh.n; a++) {
        if (Math.abs(mesh.X[DIM * a] as number) > 6 || (mesh.X[DIM * a + 2] as number) < -8 || (mesh.X[DIM * a + 2] as number) > 8) continue;
        const d = Math.hypot((x[DIM * a] as number) - (xc[DIM * a] as number), (x[DIM * a + 1] as number) - (xc[DIM * a + 1] as number), (x[DIM * a + 2] as number) - (xc[DIM * a + 2] as number));
        dmax = Math.max(dmax, d); d2 += d * d; cnt++;
      }
      console.log(`| ${angle}° | ${lift} | ${label} | ${f3(v.min)} | ${f3(v.max)} | ${f3(vn.total)} | ${v.flipped} | ${re ? f3(Math.hypot(...re.F), 2) : '–'} | ${re ? f3(Math.hypot(...re.M), 2) : '–'} | ${f3(overlap(mesh, x), 2)} | ${extra || `${f3(dmax, 2)} / ${f3(Math.sqrt(d2 / cnt), 2)}`} |`);
    };
    row('lineair', x1, a1.f, '');
    row('lineair + draai', x2, a2.f, '');
    row('lineair + herbouw', rs.vorm(a2.uAll, exact), a2.f, '');
    row(ok ? 'corotationeel' : 'corotationeel (NIET geconvergeerd)', xc, f, '–');
    stats.push(`${angle}°: greep volgt het pincet op ${volg.toExponential(1)} mm (lineair + draai); corotationeel ${iters} Newton-stappen in ${f3(ms / 1000, 1)} s (${f3(ms / Math.max(1, iters), 0)} ms per stap met opnieuw ontbinden)`);

    // The cheap corotational solve: the rest factorisation as the only solver, one degree further from here.
    if (ok) {
      const xm = Float64Array.from(xc);
      const p = pose(angle + 1, lift + 1 / 30);
      for (const a of nodes) {
        const r: V3 = [(mesh.X[DIM * a] as number) - c[0], (mesh.X[DIM * a + 1] as number) - c[1], (mesh.X[DIM * a + 2] as number) - c[2]];
        const Rr = mul3(p.R, r);
        for (let i = 0; i < DIM; i++) xm[DIM * a + i] = (c[i] as number) + (p.t[i] as number) + (Rr[i] as number);
      }
      let n = 0;
      let res0 = 0;
      let res = 0;
      const tm = performance.now();
      for (; n < 300; n++) {
        mesh.corotForce(xm, f, rot);
        const r = new Float64Array(mesh.nd);
        res = 0;
        for (let d = 0; d < mesh.nd; d++) { r[d] = -(f[DIM * (mesh.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM)] as number); res = Math.max(res, Math.abs(r[d] as number)); }
        if (n === 0) res0 = res;
        if (res < 1e-4 * res0 || !(res < 1e3 * res0)) break;
        mesh.solve(r);
        for (let d = 0; d < mesh.nd; d++) { const o = DIM * (mesh.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM); xm[o] = (xm[o] as number) + (r[d] as number); }
      }
      const tt = performance.now() - tm;
      stats.push(`   vaste ontbinding van de ruststand, 1° verder vanaf ${angle}°: ${res < 1e-4 * res0 ? `${n} iteraties tot rest × 1e-4` : n >= 300 ? `na 300 iteraties rest × ${(res / res0).toExponential(1)}` : `divergeert (rest × ${(res / res0).toExponential(1)} na ${n})`}, ${f3(tt / Math.max(1, n), 2)} ms per iteratie`);
    }
  }
  for (const s of stats) console.log(`- ${s}`);
}

const cut = { ...WOND, depth: 4 };
if (want('stijf')) eversie('Snede door en door, bodem overal vast, één stijfheid (het kussen van 11.1 met een snede)', new WondMaas(specT1({ cut })), 2);
if (want('slap')) eversie('Snede door en door, onderste laag (2 mm) twintig keer slapper', new WondMaas(specT1({ cut, layerE: [0.05, 1, 1] })), 2);
if (want('los')) eversie('Snede door en door, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut, freeWidth: 6 })), 2);
if (want('dun')) eversie('Vier lagen (−4, −2, −1, −0,5, 0), onderste laag twintig keer slapper', new WondMaas(specT1({ cut, layerE: [0.05, 1, 1, 1] }, [-4, -2, -1, -0.5, 0])), 2);
if (want('dunlos')) eversie('Wand van 2 mm (−2, −1, −0,5, 0), bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0])), 1);
