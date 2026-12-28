/**
 * Ronde 10.3a, referentie voor criterium L18: het oppervlak onder een drukkend pincet, onafhankelijk van de productcode
 * gerekend. De maas is die van de meting van 11.2 (`scripts/dev/r11_2/maas.ts`, een eigen opbouw van stijfheid en snede),
 * de oplossing is een andere: geprojecteerde Gauss-Seidel over alle contacten (tafel, wondwanden) en de punten van het
 * pincet, tot niets meer verandert; het product zoekt de contacten met blokpivotering en rekent met bewaarde eenheidsreacties.
 * De wondwanden schuiven langs elkaar; de referentie zoekt na elke oplossing opnieuw welk vlak een knoop tegenover zich heeft, tot het
 * oppervlak minder dan 1e-4 mm verandert of na 60 keer (dan wisselt één knoop van vlak; het laatste verschil staat in de uitvoer,
 * hooguit 0,007 mm).
 * De evenwichten worden daarna met de hele maas nagerekend (stijfheid × verplaatsing tegen de lasten).
 *
 * Wat gedeeld is, is de vraag zelf: het vlekje van 11.1 per wondkant, de diepte recht onder de punt, een punt die over de
 * wond steekt en de andere rand met het deel van zijn breedte meeneemt. Geen productcode; alle waarden zijn placeholders.
 *
 * Draai: npx vite-node scripts/dev/r10_3/referentie.ts [--schrijf]   (ongeveer negen minuten)
 */
import { writeFileSync } from 'node:fs';
import { defaultRegister } from '../../../packages/parameters/src/index';
import { WondMaas, type WondSpec } from '../r11_2/maas';

const reg = (id: string) => {
  const e = defaultRegister().byId.get(id)?.[0];
  if (!e) throw new Error(`geen registerwaarde ${id}`);
  return e.value;
};
const D = 3;
/** Het rooster van het product in T1 (fijn tussen ±10,5 en ±9 mm), als getallen: de referentie leest de productmaas niet. */
const as = (fine: number, n: number, grof: number[]) => [...grof.map((v) => -v), ...Array.from({ length: n + 1 }, (_, i) => -fine + i), ...[...grof].reverse()];
const XS = as(10.5, 21, [30, 18.02, 12.79]);
const ZS = as(9, 18, [20, 14.08, 10.81]);
const SIGMA = reg('or.tent_sigma_mm');
const HALF = reg('pincet.punt_breedte_mm') / 2;
const OPLOOP = reg('pincet.onderkant_oploop');
const WOND = reg('or.wond_lengte_mm');
const VRIJ = reg('or.wond_los_mm');

export interface Punt { x: number; z: number; depth: number }
export const STANDEN: { naam: string; tips: Punt[] }[] = [
  { naam: 'dicht 1 mm, 5 mm van de wond', tips: [{ x: 0, z: 5, depth: 1 }] },
  { naam: 'dicht 0,5 mm, kant A', tips: [{ x: 1.3, z: -3.7, depth: 0.5 }] },
  { naam: 'dicht 1 mm, 1,2 mm van de wond', tips: [{ x: -2.4, z: 1.2, depth: 1 }] },
  { naam: 'dicht 0,8 mm, op de wond', tips: [{ x: 0.6, z: 0.3, depth: 0.8 }] },
  { naam: 'open 3 mm, ongelijk diep', tips: [{ x: 0, z: 2, depth: 0.8 }, { x: 0.4, z: 5, depth: 0.5 }] },
  { naam: 'open 3 mm over de wond', tips: [{ x: 0, z: -1.5, depth: 1 }, { x: 0, z: 1.5, depth: 0.6 }] },
];
/** Twintig plekken op het oppervlak: x, z (op de wond: de kant erbij). */
export const PLEKKEN: [number, number, 'A' | 'B'][] = [
  [0, 0, 'A'], [0, 0, 'B'], [2.5, 0, 'A'], [2.5, 0, 'B'], [-3.5, 0, 'A'], [-3.5, 0, 'B'],
  [0.5, 1, 'B'], [-0.5, 2, 'B'], [0.5, 3, 'B'], [0.5, 4, 'B'], [0.5, 5, 'B'], [0.5, 6, 'B'], [0.5, 8, 'B'], [3.5, 4, 'B'],
  [0.5, -1, 'A'], [-0.5, -2, 'A'], [0.5, -3, 'A'], [1.5, -4, 'A'], [0.5, -6, 'A'], [-4.5, -3, 'A'],
];
const WEEFSELS: Record<string, { dikte: number; e: number }> = {
  kussen: { dikte: reg('or.tissue_thickness_mm'), e: reg('or.kussen_e_n_mm2') },
  ...Object.fromEntries(['atrium', 'aorta', 'prothese'].map((n) => [n, { dikte: reg(`or.weefsel_${n}_dikte_mm`), e: reg(`or.weefsel_${n}_e_n_mm2`) }])),
};

function los(m: WondMaas, tips: Punt[]) {
  const { xs, zs } = m.spec;
  const top = m.ny;
  const dik = -(m.spec.ys[0] as number);
  // Rijen: (knoop, richting, gewicht); de last en de lezing van een punt verschillen, bij de contacten zijn ze gelijk.
  type Rij = [number, number, number][];
  const last: Rij[] = [];
  const lees: Rij[] = [];
  const doel: number[] = [];
  const vlek = (x: number, z: number, side: 'A' | 'B'): Rij => {
    const r: Rij = [];
    let som = 0;
    const vloer = Math.exp(-4.5);
    xs.forEach((xi, i) => zs.forEach((zk, k) => {
      const binnen = Math.abs(xi) < WOND / 2;
      if (binnen && (side === 'A' ? zk > 0 : zk < 0)) return;
      const g = Math.exp(-((xi - x) ** 2 + (zk - z) ** 2) / (2 * SIGMA ** 2)) - vloer;
      if (g <= 0) return;
      const bx = ((xs[i + 1] ?? xi) - (xs[i - 1] ?? xi)) / 2;
      const zl = binnen && side === 'B' && zk === 0 ? zk : (zs[k - 1] ?? zk);
      const zr = binnen && side === 'A' && zk === 0 ? zk : (zs[k + 1] ?? zk);
      const w = g * bx * ((zr - zl) / 2);
      r.push([m.nodeOn(i, top, k, side), 1, -w]);
      som += w;
    }));
    return r.map(([a, c, w]) => [a, c, w / som]);
  };
  const plek = (x: number, z: number, side: 'A' | 'B', c = 1, s = 1): Rij => {
    const i = xs.findIndex((v, q) => v <= x && x < (xs[q + 1] ?? Infinity));
    let k = zs.findIndex((v, q) => v <= z && z < (zs[q + 1] ?? Infinity));
    if (side === 'A' && zs[k] === 0) k--;
    const fx = (x - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number));
    const fz = (z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number));
    return [[m.nodeOn(i, top, k, side), c, s * (1 - fx) * (1 - fz)], [m.nodeOn(i + 1, top, k, side), c, s * fx * (1 - fz)], [m.nodeOn(i, top, k + 1, side), c, s * (1 - fx) * fz], [m.nodeOn(i + 1, top, k + 1, side), c, s * fx * fz]];
  };
  for (const t of tips) {
    const side = t.z > 0 ? 'B' : 'A';
    last.push(vlek(t.x, t.z, side)); lees.push(plek(t.x, t.z, side, 1, -1)); doel.push(t.depth);
    // De onderkant van een punt loopt op van het midden naar de zijkant (A359).
    const deel = 1 - (OPLOOP * Math.abs(t.z)) / HALF;
    if (Math.abs(t.z) < HALF) { const o = side === 'A' ? 'B' : 'A'; last.push(vlek(t.x, 0, o)); lees.push(plek(t.x, 0, o, 1, -1)); doel.push(t.depth * deel); }
  }
  const nt = doel.length;
  // De losse bodem mag niet onder de tafel.
  for (let a = 0; a < m.n; a++) if ((m.dof[a] as number) >= 0 && Math.abs((m.X[D * a + 1] as number) + dik) < 1e-9) { last.push([[a, 1, 1]]); lees.push([[a, 1, 1]]); doel.push(0); }
  // De wanden: elke knoop van een wand tegen het vlak van de andere wand waar hij nu tegenover ligt, met de duw verdeeld over de
  // hoeken van dat vlak. De wanden schuiven langs elkaar, dus de vlakken worden na elke oplossing opnieuw gezocht. (Het product
  // houdt de paren van de rust vast en verschuift hun speling.)
  const vast = doel.length;
  const kc = m.kc;
  const wandRijen = (u: Float64Array | null): Rij[] => {
    const at = (a: number, c: number) => (m.X[D * a + c] as number) + (u && (m.dof[a] as number) >= 0 ? (u[(m.dof[a] as number) + c] as number) : 0);
    const uitr: Rij[] = [];
    for (const [eigen, ander, sgn] of [['B', 'A', 1], ['A', 'B', -1]] as const) for (let i = 0; i < xs.length; i++) for (let j = 0; j <= m.ny; j++) {
      const n = m.nodeOn(i, j, kc, eigen);
      if (n === m.nodeOn(i, j, kc, ander) || (m.dof[n] as number) < 0) continue;
      let beste: { g: number; r: Rij } | null = null;
      for (let q = Math.max(0, i - 2); q < Math.min(xs.length - 1, i + 2); q++) for (let h = 0; h < m.ny; h++) {
        const [a, b, c, e] = [m.nodeOn(q, h + 1, kc, ander), m.nodeOn(q, h, kc, ander), m.nodeOn(q + 1, h + 1, kc, ander), m.nodeOn(q + 1, h, kc, ander)];
        for (const t of [[a, b, c], [c, b, e]] as [number, number, number][]) {
          const [x1, y1, x2, y2, x3, y3] = [at(t[0], 0), at(t[0], 1), at(t[1], 0), at(t[1], 1), at(t[2], 0), at(t[2], 1)];
          const det = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
          const w2 = ((at(n, 0) - x1) * (y3 - y1) - (x3 - x1) * (at(n, 1) - y1)) / det;
          const w3 = ((x2 - x1) * (at(n, 1) - y1) - (at(n, 0) - x1) * (y2 - y1)) / det;
          if (w2 < -1e-9 || w3 < -1e-9 || w2 + w3 > 1 + 1e-9) continue;
          const g = at(n, 2) - (1 - w2 - w3) * at(t[0], 2) - w2 * at(t[1], 2) - w3 * at(t[2], 2);
          if (!beste || Math.abs(g) < Math.abs(beste.g)) beste = { g, r: [[n, 2, sgn], [t[0], 2, -sgn * (1 - w2 - w3)], [t[1], 2, -sgn * w2], [t[2], 2, -sgn * w3]] };
        }
      }
      if (beste) uitr.push(beste.r);
    }
    return uitr;
  };
  // Reacties via de halve ontbinding: C = (L⁻¹ lees)ᵀ (L⁻¹ last).
  const W0 = last.map((r) => m.rowOf(r));
  const V0 = lees.map((r, i) => (i < nt ? m.rowOf(r) : (W0[i] as (typeof W0)[number])));
  const dot = (v: { w: Float64Array; first: number }, w: { w: Float64Array; first: number }) => { let s = 0; for (let q = Math.max(v.first, w.first); q < m.nd; q++) s += (v.w[q] as number) * (w.w[q] as number); return s; };
  const C0 = V0.map((v) => W0.map((w) => dot(v, w)));
  let u: Float64Array = new Float64Array(m.nd);
  let lam: Float64Array = new Float64Array(0);
  let sweeps = 0;
  let rondes = 0;
  let schuif = 1;
  for (; schuif > 1e-4 && rondes < 60; rondes++) {
    last.length = vast; lees.length = vast; doel.length = vast;
    for (const r of wandRijen(rondes ? u : null)) { last.push(r); lees.push(r); doel.push(0); }
    const n = doel.length;
    const W = [...W0, ...last.slice(vast).map((r) => m.rowOf(r))];
    const V = [...V0, ...W.slice(vast)];
    const C = V.map((v, i) => Float64Array.from(W, (w, j) => (i < vast && j < vast ? ((C0[i] as number[])[j] as number) : dot(v, w))));
    lam = new Float64Array(n);
    for (let delta = 1, k = 0; delta > 1e-9 && k < 20000; k++, sweeps++) {
      delta = 0;
      for (let i = 0; i < n; i++) {
        const row = C[i] as Float64Array;
        let y = -(doel[i] as number);
        for (let j = 0; j < n; j++) y += (row[j] as number) * (lam[j] as number);
        const nieuw = Math.max(0, (lam[i] as number) - y / (row[i] as number));
        delta = Math.max(delta, Math.abs(nieuw - (lam[i] as number)) * (row[i] as number));
        lam[i] = nieuw;
      }
    }
    const nu = new Float64Array(m.nd);
    W.forEach((w, j) => { const l = lam[j] as number; if (l) for (let q = w.first; q < m.nd; q++) nu[q] = (nu[q] as number) + l * (w.w[q] as number); });
    m.backward(nu);
    schuif = nu.reduce((s, v, q) => Math.max(s, Math.abs(v - (u[q] as number))), 0);
    u = nu;
  }
  const waarde = (r: Rij) => r.reduce((s, [a, c, w]) => ((m.dof[a] as number) < 0 ? s : s + w * (u[(m.dof[a] as number) + c] as number)), 0);
  // Naspelen op de hele maas: K·u tegen de lasten (tetraëder voor tetraëder, zonder de ontbinding).
  const f = new Float64Array(m.nd);
  const G = new Float64Array(12);
  let grootst = 0;
  last.forEach((r, j) => r.forEach(([a, c, w]) => { const d = m.dof[a] as number; if (d >= 0) { f[d + c] = (f[d + c] as number) - w * (lam[j] as number); grootst = Math.max(grootst, Math.abs(w * (lam[j] as number))); } }));
  for (let t = 0; t < m.vol.length; t++) {
    m.gradients(t, G);
    const H = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const kn = [0, 1, 2, 3].map((q) => m.tets[4 * t + q] as number);
    kn.forEach((a, q) => { const d = m.dof[a] as number; if (d >= 0) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) H[3 * i + k] = (H[3 * i + k] as number) + (u[d + i] as number) * (G[3 * q + k] as number); });
    const tr = (H[0] as number) + (H[4] as number) + (H[8] as number);
    kn.forEach((a, q) => { const d = m.dof[a] as number; if (d >= 0) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) f[d + i] = (f[d + i] as number) + (m.vol[t] as number) * ((m.tetMu[t] as number) * ((H[3 * i + k] as number) + (H[3 * k + i] as number)) + (i === k ? (m.tetLambda[t] as number) * tr : 0)) * (G[3 * q + k] as number); });
  }
  const rest = f.reduce((s, v) => Math.max(s, Math.abs(v)), 0) / grootst;
  return { y: PLEKKEN.map(([x, z, s]) => waarde(plek(x, z, s))), sweeps, rondes, schuif, rest, contacten: [...lam].slice(nt).filter((v) => v > 0).length };
}

const uit: Record<string, { naam: string; tips: Punt[]; y: number[] }[]> = {};
for (const [naam, w] of Object.entries(WEEFSELS)) {
  const spec: WondSpec = { xs: XS, zs: ZS, ys: [-w.dikte, -w.dikte / 2, -reg('or.kussen_toplaag_mm'), 0], young: w.e, poisson: reg('or.kussen_nu'), cut: { x0: -WOND / 2, x1: WOND / 2, depth: w.dikte }, freeWidth: VRIJ };
  const m = new WondMaas(spec);
  uit[naam] = STANDEN.map((s) => {
    const r = los(m, s.tips);
    console.log(`${naam.padEnd(9)} ${s.naam.padEnd(34)} ${r.contacten} contacten, ${r.sweeps} rondes, wanden ${r.rondes}× gezocht (laatste stap ${r.schuif.toExponential(1)} mm), evenwicht ${r.rest.toExponential(1)}; rand A ${(r.y[0] as number).toFixed(3)} B ${(r.y[1] as number).toFixed(3)}`);
    if (r.rest > 1e-6) { console.error('Geen evenwicht.'); process.exit(1); }
    return { ...s, y: r.y };
  });
}
if (process.argv.includes('--schrijf')) {
  writeFileSync(new URL('../../../apps/web/src/ok/reference/r10-3-druk.json', import.meta.url), `${JSON.stringify({ over: 'Hoogte (mm) van twintig plekken op het oppervlak onder een drukkend pincet; gemaakt met scripts/dev/r10_3/referentie.ts', plekken: PLEKKEN, weefsels: uit }, null, 1)}\n`);
  console.log('geschreven');
}
