// Ronde 11, meting: the proposal of the fysica-ontwerper (quasi-static pad, qs.ts) put to the same questions as the
// first model in proeven.ts, plus checks of the builder that do not come from the proposal itself.
// Usage: npx vite-node scripts/dev/r11_kussen/proeven_qs.ts [tijd] [b8] [stap] [stabiel] [evenwicht] [boog] [mutatie]
// Exit code 1 when a check marked "moet" fails. Nothing here is product code.
import { QsPad, QsNeedle, QsDriver, b8Pose, B8, grid, MN_PER_N, type NeedlePrm, type Pose } from './qs';
import { REGISTER } from './register';
import { PAD } from './kussen.mjs';

const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const on = (name: string) => want.length === 0 || want.includes(name);
const H = 1 / 120; // the proposed fixed physics step (s)
const CAP = 12; // the proposed ceiling on steps per frame
const TEAR_RELEASE = 0.8; // assumption A262: a tear is over below this fraction of the tear force
const IRREGULAR_MS = [4, 31, 12, 50, 8];
const PRM: NeedlePrm = {
  punctureN: REGISTER.punctureN, tearN: REGISTER.tearN, k1: REGISTER.indentK1, k2: REGISTER.indentK2, lateralK: REGISTER.lateralK,
  sigma: REGISTER.sigma, holdDepth: REGISTER.thickness / 2, tearMode: 'sprong', tearRelease: TEAR_RELEASE, iterations: 1,
};
// What the register law itself predicts for B8 (no mesh): indentation at puncture and deviation at a tear.
const LAW = {
  prick: (Math.sqrt(PRM.k1 ** 2 + 4 * PRM.k2 * PRM.punctureN) - PRM.k1) / (2 * PRM.k2),
  tear: PRM.tearN / PRM.lateralK,
};

const nl = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : String(x));
const table = (head: string[], rows: (string | number)[][]) => {
  console.log(`| ${head.join(' | ')} |`);
  console.log(`| ${head.map(() => '---').join(' | ')} |`);
  for (const r of rows) console.log(`| ${r.join(' | ')} |`);
  console.log('');
};
let failed = 0;
const must = (name: string, ok: boolean, info = '') => { console.log(`- ${ok ? 'ok' : '**FOUT**'}: ${name}${info ? ` (${info})` : ''}`); if (!ok) failed++; };
const pct = (a: number, b: number) => (100 * Math.abs(a - b)) / Math.abs(b);

const newPad = (mesh: string) => new QsPad({ ...grid(mesh, REGISTER.thickness), young: PAD.young, poisson: PAD.poisson, linear: true });

interface Opt { mesh: string; h?: number; frames: number | number[]; mode?: 'sprong' | 'glij'; cap?: number; pose?: (t: number) => Pose; interpolate?: boolean }
function run(o: Opt) {
  const pad = newPad(o.mesh);
  const nd = new QsNeedle(pad, { ...PRM, tearMode: o.mode ?? 'sprong' });
  const pose = o.pose ?? b8Pose, h = o.h ?? H;
  const dr = new QsDriver(nd, h, o.cap ?? CAP, pose(0));
  const T = B8.prickS + B8.sideS + B8.holdS, f = o.frames;
  let t = 0, i = 0, inverted = 0, minJ = 1, tick = 0;
  while (t < T - 1e-9) {
    t = typeof f === 'number' ? ++i / f : t + f[i++ % f.length]! / 1000;
    if (o.interpolate === false) {
      // Mutation: every step of the frame uses the frame's own pose (no interpolation between frame samples).
      const last = Math.floor(t / h + 1e-9), q = pose(t);
      while (tick < last) { tick++; nd.step(h, q[0], q[1], q[2]); }
    } else dr.frame(t, pose(t));
    inverted += pad.inverted();
    if (pad.minJgeo < minJ) minJ = pad.minJgeo;
  }
  return { pad, nd, dr, inverted, minJ };
}
type Run = ReturnType<typeof run>;
const cells = (r: Run): (string | number)[] => {
  const p = r.nd.puncture, ts = r.nd.tears;
  return [p ? nl(p.indentMm, 4) : 'geen prik', ts.length, ts.map((e) => nl(Math.hypot(e.x, e.z), 3)).join('; ') || '–', ts.map((e) => nl(e.lengthMm, 3)).join('; ') || '–', nl(r.nd.peakLateralN, 3), r.inverted, nl(r.minJ, 2)];
};
const HEAD = ['Prik bij indrukking (mm)', 'Scheuren', 'Plaats van elke scheur (mm van de insteek)', 'Lengte (mm)', 'Piek zijwaarts (N)', 'Omgeklapt', 'Kleinste det F'];
const flat = (r: Run) => [r.nd.puncture?.indentMm ?? -1, ...r.nd.tears.flatMap((e) => [e.x, e.z, e.forceN, e.lengthMm])];
const diff = (a: Run, b: Run) => { const A = flat(a), B = flat(b); return A.length === B.length ? Math.max(...A.map((v, i) => Math.abs(v - B[i]!))) : Infinity; };
const frameName = (r: number | number[]) => (typeof r === 'number' ? `${r} Hz` : `reeks ${r.join('/')} ms`);

console.log(`Voorstel: quasi-statisch lineair kussen, vaste stap ${nl(H * 1000, 2)} ms, plafond ${CAP} stappen per beeld. Registerwet voor B8: prik bij ${nl(LAW.prick, 4)} mm, scheur per ${nl(LAW.tear, 4)} mm afwijking.\n`);

// --- 1. Time ---------------------------------------------------------------------------------------------------------
if (on('tijd')) {
  console.log('## Rekentijd van het voorstel (Node, één draad)\n');
  const rows: (string | number)[][] = [];
  for (const mesh of ['u2', 'g1.33', 'g1', 'g1h', 'g0.67', 'g0.5', 'u1.33', 'u1']) {
    let t0 = performance.now();
    const pad = newPad(mesh);
    const tFactor = performance.now() - t0;
    t0 = performance.now();
    new QsNeedle(pad, PRM);
    const tCal = performance.now() - t0;
    const rhs = new Float64Array(pad.nd).fill(1), out = new Float64Array(pad.nd);
    for (let i = 0; i < 3; i++) pad.solve(rhs, out);
    const N = 15;
    t0 = performance.now(); for (let i = 0; i < N; i++) pad.forward(rhs, out, 0);
    const tFwd = (performance.now() - t0) / N;
    t0 = performance.now(); for (let i = 0; i < N; i++) { out.fill(1); pad.backward(out); }
    const tBack = (performance.now() - t0) / N;
    // B8 with the slip rule (the kernel moves every step: the expensive case), 60 Hz; the second run is timed.
    const quiet: number[] = [], slip: number[] = [];
    for (let rep = 0; rep < 2; rep++) {
      const p2 = newPad(mesh), n2 = new QsNeedle(p2, { ...PRM, tearMode: 'glij' }), dr = new QsDriver(n2, H, CAP, b8Pose(0));
      for (let i = 1; i / 60 < B8.prickS + B8.sideS + B8.holdS + 1e-9; i++) {
        const t = i / 60, a = performance.now();
        dr.frame(t, b8Pose(t)); p2.positions();
        const ms = performance.now() - a;
        if (rep === 1) (n2.tears.length > 0 && t <= B8.prickS + B8.sideS + 1e-9 ? slip : quiet).push(ms);
      }
    }
    const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    rows.push([mesh, pad.n, pad.nt, pad.bw, nl(tFactor, 0), nl(tCal, 0), nl(tFwd, 2), nl(tBack, 2), nl(mean(quiet), 2), nl(mean(slip), 2), nl(Math.max(...quiet, ...slip), 2)]);
  }
  table(['Maas', 'Knopen', 'Tets', 'Bandbreedte', 'Start: ontbinden (ms)', 'Start: ijken (ms)', 'Eén voorwaartse substitutie (ms)', 'Eén terugsubstitutie (ms)', 'Per beeld, kernel staat stil (ms)', 'Per beeld, kernel beweegt (ms)', 'Slechtste beeld (ms)'], rows);
}

// --- 2. B8 at different frame rates ---------------------------------------------------------------------------------------
if (on('b8')) {
  console.log('## B8 met het voorstel: dezelfde beweging bij verschillende beeldsnelheden (maas g1)\n');
  for (const mode of ['sprong', 'glij'] as const) {
    console.log(`### Scheurregel ${mode}\n`);
    const rates: (number | number[])[] = [10, 30, 60, 120, 1000, IRREGULAR_MS];
    const out = rates.map((r) => ({ r, run: run({ mesh: 'g1', frames: r, mode }) }));
    table(['Beelden', ...HEAD], out.map((o) => [frameName(o.r), ...cells(o.run)]));
    const ref = out.find((o) => o.r === 1000)!.run;
    for (const o of out) if (o.run !== ref) {
      const d = diff(o.run, ref);
      must(`${mode}, ${frameName(o.r)}: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen ${typeof o.r === 'number' ? '1e-9' : '0,01'}`, d < (typeof o.r === 'number' ? 1e-9 : 0.01), `grootste verschil ${d.toExponential(1)}`);
    }
    must(`${mode}: prik binnen 2 % van de registerwet`, pct(ref.nd.puncture!.indentMm, LAW.prick) < 2, `${nl(ref.nd.puncture!.indentMm, 4)} tegen ${nl(LAW.prick, 4)} mm`);
    must(`${mode}: eerste scheur binnen 2 % van de registerwet`, pct(ref.nd.tears[0]!.x, LAW.tear) < 2, `${nl(ref.nd.tears[0]!.x, 4)} tegen ${nl(LAW.tear, 4)} mm`);
    console.log('');
  }
}

// --- 3. Step size and mesh -----------------------------------------------------------------------------------------------
if (on('stap')) {
  console.log('## B8 bij 60 Hz met het voorstel: invloed van de stapgrootte en van de maas (scheurregel sprong)\n');
  const hs = [1 / 60, 1 / 120, 1 / 240, 1e-3], meshes = ['u4', 'u2', 'u1.33', 'u1', 'g1.33', 'g1', 'g1h', 'g0.67', 'g0.5', 'g0.67k'];
  const byH = hs.map((h) => ({ h, run: run({ mesh: 'g1', h, frames: h === 1e-3 ? 1000 : 60, cap: 1e9 }) }));
  const byMesh = meshes.map((mesh) => ({ mesh, run: run({ mesh, frames: 60 }) }));
  table(['Stap (ms)', 'Maas', ...HEAD], [...byH.map((o) => [nl(o.h * 1000, 2), 'g1', ...cells(o.run)]), ...byMesh.map((o) => [nl(H * 1000, 2), o.mesh, ...cells(o.run)])]);
  const ref = byH[1]!.run;
  for (const o of byH) if (o.run !== ref) must(`stap ${nl(o.h * 1000, 2)} ms tegen ${nl(H * 1000, 2)} ms: zelfde aantal, prik en scheuren binnen 0,1 %`, o.run.nd.tears.length === ref.nd.tears.length && pct(o.run.nd.puncture!.indentMm, ref.nd.puncture!.indentMm) < 0.1 && o.run.nd.tears.every((e, i) => pct(e.x, ref.nd.tears[i]!.x) < 0.1));
  for (const o of byMesh) if (o.mesh !== 'u4' && o.mesh !== 'g0.67k') must(`maas ${o.mesh}: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet`, o.run.nd.tears.length === ref.nd.tears.length && pct(o.run.nd.puncture!.indentMm, LAW.prick) < 2 && pct(o.run.nd.tears[0]!.x, LAW.tear) < 2, `prik ${nl(pct(o.run.nd.puncture!.indentMm, LAW.prick), 2)} %, scheur ${nl(pct(o.run.nd.tears[0]!.x, LAW.tear), 2)} %, laatste scheur op ${nl(o.run.nd.tears[o.run.nd.tears.length - 1]!.x, 3)} mm`);
  console.log('');
  console.log('### Ruwe stijfheid van de maas zonder ijking (N/mm, midden van het kussen)\n');
  table(['Maas', 'Onder de punt', 'Zijwaarts aan het gat', 'Register: k1 en zijwaartse stijfheid'], meshes.map((mesh) => { const nd = new QsNeedle(newPad(mesh), PRM); return [mesh, nl(nd.kRefTip / MN_PER_N, 3), nl(nd.kRefLat / MN_PER_N, 3), `${nl(PRM.k1, 1)} en ${nl(PRM.lateralK, 1)}`]; }));
}

// --- 4. Stability --------------------------------------------------------------------------------------------------------
if (on('stabiel')) {
  console.log('## Stabiliteit van het voorstel\n');
  for (const mesh of ['u2', 'g1']) {
    const pad = newPad(mesh), nd = new QsNeedle(pad, PRM), dr = new QsDriver(nd, H, CAP, b8Pose(0));
    let ePrev = 0, eRise = 0, vHold = 0, ePeak = 0, inv = 0;
    const tStill = B8.prickS + B8.sideS;
    for (let i = 1; i / 60 < tStill + B8.holdS + 0.2 + 1e-9; i++) {
      const t = i / 60;
      dr.frame(t, b8Pose(t)); pad.positions();
      inv += pad.inverted();
      if (pad.energy > ePeak) ePeak = pad.energy;
      if (t > tStill + 1e-9) { eRise = Math.max(eRise, pad.energy - ePrev); if (t > tStill + 0.05) vHold = Math.max(vHold, pad.lastMove * 60); }
      ePrev = pad.energy;
    }
    must(`${mesh}: geen omgeklapte tets tijdens B8`, inv === 0);
    must(`${mesh}: de energie neemt met stilstaande naald niet toe`, eRise <= 1e-9 * ePeak, `grootste toename ${eRise.toExponential(1)} van ${nl(ePeak, 0)} mN·mm`);
    must(`${mesh}: geen trillen bij stilhouden`, vHold === 0, `grootste knoopsnelheid ${vHold.toExponential(1)} mm/s, kracht ${nl(nd.lateralN, 4)} N`);
    nd.release(); pad.iterate(); pad.positions();
    must(`${mesh}: losgelaten staat het kussen in één stap in rust`, pad.energy === 0 && pad.inverted() === 0, `energie ${pad.energy.toExponential(1)}`);
    const rest = newPad(mesh), n2 = new QsNeedle(rest, PRM);
    let vRest = 0;
    for (let s = 0; s < 240; s++) { n2.step(H, 0, 0.5, 0); rest.positions(); vRest = Math.max(vRest, rest.lastMove / H); }
    must(`${mesh}: ruststand (punt 0,5 mm boven het kussen, 2 s) beweegt niet`, vRest === 0 && rest.energy === 0);
  }
  console.log('\n### Lange beelden en het plafond op stappen (maas g1, sprong)\n');
  const ref = run({ mesh: 'g1', frames: 1000 });
  const long = [...Array(9).fill(1000 / 60), 100, ...Array(21).fill(1000 / 60)] as number[];
  const cases: [string, Opt][] = [
    ['10 Hz, plafond 12 (alle stappen)', { mesh: 'g1', frames: 10, cap: 12 }], ['10 Hz, plafond 6', { mesh: 'g1', frames: 10, cap: 6 }],
    ['10 Hz, plafond 3', { mesh: 'g1', frames: 10, cap: 3 }], ['10 Hz, plafond 1', { mesh: 'g1', frames: 10, cap: 1 }],
    ['60 Hz met één beeld van 100 ms midden in het zijwaarts trekken, plafond 6', { mesh: 'g1', frames: long, cap: 6 }],
  ];
  table(['Geval', ...HEAD, 'Tijdstip prik (ms)', 'Verschil met 1000 Hz (mm of N)'], cases.map(([name, o]) => { const r = run(o); return [name, ...cells(r), r.nd.puncture ? nl(r.nd.puncture.t * 1000, 1) : '–', diff(r, ref).toExponential(1)]; }));
  console.log(`Ter vergelijking, 1000 Hz: prik op ${nl(ref.nd.puncture!.t * 1000, 1)} ms.\n`);
}

// --- 5. Is it really equilibrium? (check of the builder, not from the proposal) -----------------------------------------
if (on('evenwicht')) {
  console.log('## Controle van de bouwer: is elke stap echt een evenwicht?\n');
  for (const mesh of ['u2', 'g1']) {
    const pad = newPad(mesh), nd = new QsNeedle(pad, PRM), dr = new QsDriver(nd, H, CAP, b8Pose(0));
    let worstR = 0, worstC = 0, checked = 0;
    for (let i = 1; i / 60 < B8.prickS + B8.sideS + 0.05; i++) {
      const t = i / 60;
      dr.frame(t, b8Pose(t)); pad.positions();
      const act = pad.cons.filter((c) => c.active && c.lam !== 0);
      if (!act.length) continue;
      // Elastic force K0·u from the drawn positions, against the constraint forces Σ λ c: they must cancel.
      pad.grad();
      const r = Float64Array.from(pad.g);
      let gMax = 0;
      for (let f = 0; f < pad.nd; f++) gMax = Math.max(gMax, Math.abs(r[f]!));
      for (const c of act) for (let a = 0; a < c.dofs.length; a++) r[c.dofs[a]!]! -= c.lam * c.wt[a]!;
      let rMax = 0;
      for (let f = 0; f < pad.nd; f++) rMax = Math.max(rMax, Math.abs(r[f]!));
      worstR = Math.max(worstR, rMax / gMax);
      for (const c of act) worstC = Math.max(worstC, Math.abs(pad.mean(c) - c.target));
      checked++;
    }
    must(`${mesh}: elastische kracht en koppelkracht heffen elkaar op (${checked} beelden)`, checked > 10 && worstR < 1e-8, `grootste restkracht ${worstR.toExponential(1)} van de grootste knoopkracht`);
    must(`${mesh}: het gat volgt de naald`, worstC < 1e-9, `grootste afwijking ${worstC.toExponential(1)} mm`);
  }
  console.log('');
}

// --- 6. A curved path: what a fixed step cannot repair ---------------------------------------------------------------------
if (on('boog')) {
  console.log('## Een gebogen baan: wat de vaste stap niet herstelt (maas g1, sprong)\n');
  console.log(`Na de prik trekt de naald dezelfde ${nl(B8.sideMm, 1)} mm, maar langs een kwartcirkel in het vlak van het kussen in plaats van rechtuit. De fysica krijgt alleen de pose per beeld en verbindt die met rechte stukken.\n`);
  const R = B8.sideMm / (Math.PI / 2);
  const arc = (t: number): Pose => {
    if (t <= B8.prickS) return b8Pose(t);
    const a = (Math.min(1, (t - B8.prickS) / B8.sideS) * Math.PI) / 2;
    return [R * Math.sin(a), B8.toY, R * (1 - Math.cos(a))];
  };
  const ref = run({ mesh: 'g1', frames: 1000, pose: arc });
  const rows: (string | number)[][] = [];
  for (const r of [10, 30, 60, 120, 1000] as const) {
    const o = run({ mesh: 'g1', frames: r, pose: arc });
    const same = o.nd.tears.length === ref.nd.tears.length;
    const dx = same ? Math.max(0, ...o.nd.tears.map((e, i) => Math.hypot(e.x - ref.nd.tears[i]!.x, e.z - ref.nd.tears[i]!.z))) : NaN;
    rows.push([`${r} Hz`, o.nd.tears.length, o.nd.tears.map((e) => `(${nl(e.x, 2)}; ${nl(e.z, 2)})`).join(' ') || '–', same ? nl(dx, 3) : 'ander aantal']);
  }
  table(['Beelden', 'Scheuren', 'Plaats (x; z) in mm', 'Grootste afstand tot 1000 Hz (mm)'], rows);
}

// --- 7. Can the comparison fail? -----------------------------------------------------------------------------------------
if (on('mutatie')) {
  console.log('## Mutatieproef: kan de vergelijking rood worden?\n');
  const ref = run({ mesh: 'g1', frames: 1000 });
  const noInterp = run({ mesh: 'g1', frames: 10, interpolate: false });
  console.log(`Zonder interpolatie van de pose tussen twee beelden (elke stap krijgt de pose van het beeld), 10 Hz: ${noInterp.nd.tears.length} scheuren op ${noInterp.nd.tears.map((e) => nl(e.x, 3)).join('; ')} mm; verschil met 1000 Hz ${diff(noInterp, ref).toExponential(1)}.`);
  must('de vergelijking met 1000 Hz wordt rood zonder pose-interpolatie', !(diff(noInterp, ref) < 1e-9));
  console.log('');
}

if (failed) { console.log(`\n${failed} controle(s) FOUT`); process.exit(1); }
console.log('\nAlle controles met "ok" geslaagd.');
