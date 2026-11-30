// Ronde 11, meting: time per step and stability of the deformable pad, per mesh fineness, in Node.
// Usage: npx vite-node scripts/dev/r11_kussen/proeven.ts [tijd] [energie] [rust] [tunnel] [b8] [stap]   (no argument: all)
// Prints markdown tables; docs/rondes/ronde-11.md quotes them. Nothing here is product code.
import { Pad, NeedleOnPad, Driver, b8Pose, B8, MN_PER_N, type PadConfig, type Pose } from './model';
import { REGISTER } from './register';
import { PAD, CELLS } from './kussen.mjs';

const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const on = (name: string) => want.length === 0 || want.includes(name);
const base = PAD as PadConfig;
if (base.ly !== REGISTER.thickness) throw new Error('kussen.mjs: de dikte wijkt af van or.tissue_thickness_mm');
const needle = { punctureN: REGISTER.punctureN, tearN: REGISTER.tearN, sigma: REGISTER.sigma, holdDepth: REGISTER.thickness / 2 };

const nl = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : String(x));
const table = (head: string[], rows: (string | number)[][]) => {
  console.log(`| ${head.join(' | ')} |`);
  console.log(`| ${head.map(() => '---').join(' | ')} |`);
  for (const r of rows) console.log(`| ${r.join(' | ')} |`);
  console.log('');
};
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const FRAME_MS = 1000 / 60;
const BUDGET_MS = 8; // physics share of a 60 Hz frame used for "how many steps fit"
const IRREGULAR_MS = [4, 31, 12, 50, 8]; // the irregular frame sequence of review R10.0 (K7)

// --- 1. Time per substep ------------------------------------------------------------------------------------------
if (on('tijd')) {
  console.log('## Rekentijd per substap (Node, één draad)\n');
  const rows: (string | number)[][] = [];
  // Warm up the JIT on a small pad first, or the first rows of the table measure the compiler.
  for (const model of ['neo', 'veren'] as const) { const warm = new Pad({ ...base, cell: 2, model }); for (let i = 0; i < 1500; i++) warm.substep(1e-3); }
  for (const model of ['neo', 'veren'] as const) for (const cell of CELLS as number[]) {
    const pad = new Pad({ ...base, cell, model });
    const batch = Math.max(3, Math.min(300, Math.round(1.5e6 / pad.nt)));
    for (let i = 0; i < batch; i++) pad.substep(1e-3);
    const ms: number[] = [];
    for (let b = 0; b < 5; b++) { const t0 = performance.now(); for (let i = 0; i < batch; i++) pad.substep(1e-3); ms.push((performance.now() - t0) / batch); }
    const m = median(ms);
    rows.push([model, nl(cell), pad.n, pad.nt, nl(m, 3), nl((m * 1e6) / pad.nt, 0), Math.floor(BUDGET_MS / m), nl(FRAME_MS / Math.max(1, Math.floor(BUDGET_MS / m)), 2)]);
  }
  table(['Model', 'Cel (mm)', 'Knopen', 'Tets', 'ms per substap', 'ns per tet', `Substappen in ${BUDGET_MS} ms`, 'Kleinste stap bij 60 beelden/s (ms)'], rows);
}

// --- 2. Energy without drive ----------------------------------------------------------------------------------------
if (on('energie')) {
  console.log('## Energie zonder aandrijving (deuk van 1 mm losgelaten, demping 0, 1 s)\n');
  const rows: (string | number)[][] = [];
  // Only 'neo': the hard volume constraint of 'veren' stores no energy, so its books do not close.
  const model = 'neo';
  for (const massScale of [1, 1000]) for (const hMs of [16.667, 4.167, 1, 0.25]) {
    const pad = new Pad({ ...base, model, massScale, damping: 0 });
    const s = 3, A = 1;
    for (let i = 0; i < pad.n; i++) {
      if (pad.w[i] === 0) continue;
      const X = pad.rest[3 * i]!, Y = pad.rest[3 * i + 1]!, Z = pad.rest[3 * i + 2]!;
      pad.x[3 * i + 1] = Y - A * Math.exp(-(X * X + Z * Z) / (2 * s * s)) * ((Y + base.ly) / base.ly);
    }
    const e0 = pad.elasticEnergy();
    let eMax = e0, e = e0;
    const h = hMs / 1000, steps = Math.round(1 / h);
    for (let k = 0; k < steps; k++) { pad.substep(h); e = pad.elasticEnergy() + pad.kineticEnergy(); if (e > eMax || !Number.isFinite(e)) eMax = e; }
    const hl = pad.health();
    rows.push([model, massScale, nl(hMs, 2), nl(e0, 1), nl(eMax / e0, 2), nl(e / e0, 3), hl.inverted, eMax > 1.001 * e0 || !hl.finite ? '**neemt toe**' : 'neemt af']);
  }
  table(['Model', 'Massa ×', 'Stap (ms)', 'Begin (mN·mm)', 'Hoogste / begin', 'Eind / begin', 'Omgeklapte tets', 'Oordeel'], rows);
}

// --- 3. Rest and a held tip: does it tremble? ------------------------------------------------------------------------
if (on('rust')) {
  console.log('## Trillen: ruststand en een vastgehouden tip (0,4 mm ingedrukt, 0,5 s)\n');
  const rows: (string | number)[][] = [];
  for (const massScale of [1, 1000]) for (const hMs of [16.667, 4.167, 2, 1, 0.5, 0.25]) {
    const h = hMs / 1000;
    const rest = new Pad({ ...base, massScale });
    for (let k = 0; k < Math.round(0.5 / h); k++) rest.substep(h);
    let drift = 0;
    for (let i = 0; i < 3 * rest.n; i++) drift = Math.max(drift, Math.abs(rest.x[i]! - rest.rest[i]!));
    const pad = new Pad({ ...base, massScale });
    pad.tip.k = pad.kernel(0, 0, needle.sigma); pad.tip.active = true;
    const fs: number[] = [];
    const T1 = 0.25, T2 = 0.75;
    for (let t = h; t < T2 + 1e-9; t += h) { pad.tip.y = t < T1 ? 0.1 - (0.5 * t) / T1 : -0.4; pad.substep(h); if (t > 0.5) fs.push(pad.tip.force / MN_PER_N); }
    const m = fs.reduce((a, b) => a + b, 0) / fs.length, sd = Math.sqrt(fs.reduce((a, b) => a + (b - m) ** 2, 0) / fs.length);
    rows.push([massScale, nl(hMs, 2), rest.rmsSpeed().toExponential(1), drift.toExponential(1), rest.health().inverted, nl(m, 3), nl(m / 0.4, 2), sd.toExponential(1), pad.health().inverted]);
  }
  table(['Massa ×', 'Stap (ms)', 'Rust: rms-snelheid (mm/s)', 'Rust: grootste verplaatsing (mm)', 'Rust: omgeklapt', 'Tip: kracht (N)', 'Tip: stijfheid (N/mm)', 'Tip: spreiding kracht (N)', 'Tip: omgeklapt'], rows);
  console.log(`Ter vergelijking, register (ronde 7): F = k1·δ + k2·δ² geeft bij 0,4 mm ${nl(REGISTER.indentK1 * 0.4 + REGISTER.indentK2 * 0.16, 3)} N.\n`);
}

// --- 4. Tunnelling: a blunt ball pushed into the pad, and a thin object between the nodes ------------------------------
if (on('tunnel')) {
  console.log('## Erdoorheen prikken: een bol die recht boven een knoop in het kussen wordt geduwd (cel 1 mm)\n');
  const rows: (string | number)[][] = [];
  for (const [R, depth] of [[1.5, 2], [0.5, 1]] as const) for (const speed of [20, 100, 500]) for (const mode of ['radiaal', 'eenzijdig'] as const) for (const step of ['beeld 60 Hz, 8 substappen', 'vast 1 ms'] as const) {
    const fromY = R + 0.5, toY = R - depth;
    const pad = new Pad({ ...base, cell: 1 });
    pad.ball.active = true; pad.ball.mode = mode; pad.ball.r = R; pad.ball.cy = fromY;
    const T = (fromY - toY) / speed, total = T + 0.2;
    const yAt = (t: number) => (t >= T ? toY : fromY + ((toY - fromY) * t) / T);
    let peak = 0;
    if (step === 'vast 1 ms') {
      const h = 1e-3;
      for (let k = 1; k <= Math.round(total / h); k++) { pad.ball.cy = yAt(k * h); pad.substep(h); peak = Math.max(peak, pad.ball.force); }
    } else {
      const sub = 8, dt = 1 / 60;
      for (let f = 1; f <= Math.ceil(total / dt); f++) { pad.ball.cy = yAt(f * dt); for (let s = 0; s < sub; s++) { pad.substep(dt / sub); peak = Math.max(peak, pad.ball.force); } }
    }
    // Through: the surface node that started right under the ball ended up above the ball's centre.
    const c = 3 * pad.node(pad.nx / 2, pad.ny, pad.nz / 2);
    const through = pad.x[c + 1]! > toY;
    const hl = pad.health();
    rows.push([nl(R, 1), nl(depth, 0), speed, mode, step, nl(speed * (step === 'vast 1 ms' ? 1e-3 : 1 / 480), 2), nl(pad.x[c + 1]!, 2), hl.inverted, nl(peak / MN_PER_N, 1), through ? '**erdoorheen**' : hl.inverted > 0 ? 'tets omgeklapt' : 'houdt']);
  }
  table(['Straal (mm)', 'Diepte (mm)', 'Snelheid (mm/s)', 'Contact', 'Stappen', 'Weg per stap (mm)', 'Hoogte van de knoop onder de bol (mm)', 'Omgeklapte tets', 'Piekkracht (N)', 'Oordeel'], rows);

  console.log('### Een dun voorwerp tussen de knopen (alleen meetkunde)\n');
  console.log('Aandeel van 2000 plekken waar een bol van 0,15 mm, 0,1 mm onder het oppervlak, geen enkele oppervlakteknoop raakt (contact per knoop):\n');
  const r = 0.15, depth = 0.1, reach = Math.sqrt(r * r - (r - depth) * (r - depth));
  const rows2: (string | number)[][] = [];
  let seed = 4242;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (const cell of CELLS as number[]) {
    let miss = 0;
    const N = 2000;
    for (let q = 0; q < N; q++) { const dx = (rnd() - 0.5) * cell, dz = (rnd() - 0.5) * cell; if (Math.hypot(dx, dz) > reach) miss++; }
    rows2.push([nl(cell), `${nl((100 * miss) / N, 1)} %`]);
  }
  table(['Cel (mm)', 'Geen contact'], rows2);
}

// --- 5. B8 of review R10.0: the same motion at different frame rates -------------------------------------------------
function b8(cfg: PadConfig, mode: 'vast' | 'beeld', hMs: number, sub: number, frames: number | number[]) {
  const pad = new Pad(cfg);
  const nd = new NeedleOnPad(pad, needle);
  const dr = new Driver(nd, mode, hMs / 1000, sub, b8Pose(0));
  const T = B8.prickS + B8.sideS + B8.holdS;
  let t = 0, i = 0;
  while (t < T - 1e-9) { t = typeof frames === 'number' ? ++i / frames : t + frames[i++ % frames.length]! / 1000; dr.frame(t, b8Pose(t) as Pose); }
  const hl = pad.health();
  const first = nd.tears[0];
  return {
    cells: [
      nd.puncture ? `${nl(nd.puncture.indentMm, 3)} mm, ${nl(nd.puncture.forceN, 3)} N` : 'geen prik',
      nl(nd.peakTipN, 3), nd.tears.length,
      first ? `${nl(first.x, 3)} mm, ${nl(first.forceN, 2)} N` : '–',
      nd.tears.slice(1, 4).map((e) => nl(e.x, 3)).join('; ') + (nd.tears.length > 4 ? '; …' : '') || '–',
      nl(nd.peakLateralN, 2), hl.inverted,
    ],
    puncture: nd.puncture, tears: nd.tears,
  };
}
const B8_HEAD = ['Prik (indrukking, kracht)', 'Piek tip (N)', 'Scheuren', 'Eerste scheur (plaats, kracht)', 'Volgende scheuren (mm)', 'Piek zijwaarts (N)', 'Omgeklapt'];

if (on('b8')) {
  console.log('## B8: dezelfde beweging bij verschillende beeldsnelheden\n');
  console.log(`Loodrecht prikken van +${B8.fromY} naar ${B8.toY} mm in ${nl(B8.prickS, 1)} s, dan ${nl(B8.sideMm, 1)} mm zijwaarts in ${nl(B8.sideS, 1)} s. Prikgrens ${nl(needle.punctureN, 1)} N, scheurgrens ${nl(needle.tearN, 1)} N (register).\n`);
  const rates: (number | number[])[] = [10, 30, 60, 120, 1000, IRREGULAR_MS];
  const name = (r: number | number[]) => (typeof r === 'number' ? `${r} Hz` : `reeks ${r.join('/')} ms`);
  for (const [title, mode, hMs, sub] of [['Per beeld, 1 substap', 'beeld', 0, 1], ['Per beeld, 8 substappen', 'beeld', 0, 8], ['Vaste stap 1 ms, pose geïnterpoleerd', 'vast', 1, 1]] as const) {
    console.log(`### ${title}\n`);
    const out = rates.map((r) => ({ r, ...b8(base, mode, hMs, sub, r) }));
    table(['Beelden', ...B8_HEAD], out.map((o) => [name(o.r), ...o.cells]));
    // Compared with the 1000 Hz run: same events, and how far place and force are apart.
    const ref = out.find((o) => o.r === 1000)!;
    table(['Beelden', 'Zelfde prik en zelfde aantal scheuren als 1000 Hz', 'Grootste verschil in plaats (mm)', 'Grootste verschil in kracht (N)'], out.filter((o) => o !== ref).map((o) => {
      const same = (o.puncture === null) === (ref.puncture === null) && o.tears.length === ref.tears.length;
      let dx = 0, df = 0;
      if (o.puncture && ref.puncture) { dx = Math.abs(o.puncture.indentMm - ref.puncture.indentMm); df = Math.abs(o.puncture.forceN - ref.puncture.forceN); }
      for (let i = 0; i < Math.min(o.tears.length, ref.tears.length); i++) { dx = Math.max(dx, Math.abs(o.tears[i]!.x - ref.tears[i]!.x)); df = Math.max(df, Math.abs(o.tears[i]!.forceN - ref.tears[i]!.forceN)); }
      return [name(o.r), same ? 'ja' : '**nee**', dx.toExponential(1), df.toExponential(1)];
    }));
  }
}

// --- 6. Fixed step: what do the step size and the mesh do to the outcome? ---------------------------------------------
if (on('stap')) {
  console.log('## B8 bij 60 Hz met een vaste stap: invloed van de stapgrootte en van de maas\n');
  table(['Stap (ms)', 'Cel (mm)', ...B8_HEAD], [
    ...[4.167, 2.083, 1, 0.5, 0.25].map((h) => [nl(h, 2), nl(base.cell), ...b8(base, 'vast', h, 1, 60).cells]),
    ...[4, 1.33, 1].map((cell) => ['1,00', nl(cell), ...b8({ ...base, cell }, 'vast', 1, 1, 60).cells]),
  ]);
}
