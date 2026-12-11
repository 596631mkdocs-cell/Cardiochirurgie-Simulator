/**
 * Ronde 11.3, meting (geen productcode), proef 3: beeldsnelheid, naspelen en rekentijd.
 * a) Dezelfde zijwaartse beweging (1 mm in 0,1 s, en 1 mm heen en terug) bij 10, 30, 60, 120 en 1000 beelden per
 *    seconde en de onregelmatige reeks van ronde 11: de piek per gat en de uitslag van de drukproef.
 * b) Naspelen: de opgenomen invoer opnieuw door de fysica; piek, gaten en uitslag moeten bit voor bit gelijk zijn.
 * c) Rekentijd van de drukproef per gat, en van het bijhouden per stap.
 * Draai: npx vite-node scripts/dev/r11_3/proef3_beeldsnelheid.ts
 */
import { attemptOf, feed } from '../../../apps/web/src/ok/attempt';
import type { Vec3 } from '../../../apps/web/src/ok/sim';
import { gatUitslag } from './lek';
import { breng, draai, FRAME, gaten, hap, LEK, maak, nl, proef, weefsel, type Opzet } from './opzet';
import { teruggetrokken, uitDeBoog } from './steken';

let failed = false;
const eis = (ok: boolean, text: string) => {
  if (!ok) failed = true;
  console.log(`  ${ok ? 'ok ' : 'FOUT'} ${text}`);
};

type Frames = number | 'reeks';
const IRREGULAR_MS = [4, 31, 12, 50, 8];
function frames(rate: Frames, span: number): number[] {
  if (rate !== 'reeks') return Array.from({ length: Math.round(span * rate) }, () => 1 / rate);
  const out: number[] = [];
  let t = 0;
  for (let i = 0; t < span - 1e-12; i++) {
    const d = Math.min((IRREGULAR_MS[i % IRREGULAR_MS.length] as number) / 1000, span - t);
    out.push(d);
    t += d;
  }
  return out;
}

/** The bite at 60 Hz, then the centre moves along `legs` (each 1 mm in 0,1 s, straight) at `rate`, then the stitch at 60 Hz. */
function zijwaarts(rate: Frames, legs: number[]): Opzet {
  const o = maak();
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + 25;
  draai(o, b.c, b.from, th);
  let x = 0;
  for (const to of legs) {
    let t = 0;
    for (const d of frames(rate, 0.1)) {
      t += d;
      const c: Vec3 = [b.c[0] + x + (to - x) * Math.min(1, t / 0.1), b.c[1], b.c[2]];
      o.sim.update(d, c, th);
    }
    x = to;
  }
  const end: Vec3 = [b.c[0] + x, b.c[1], b.c[2]];
  for (let i = 0; i < 10; i++) o.sim.update(FRAME, end, th);
  draai(o, end, th, b.to);
  o.sim.pullThrough();
  return o;
}

for (const [naam, legs] of [['a1) 1 mm zijwaarts in 0,1 s', [1]], ['a2) 1 mm heen en terug, elk 0,1 s (keerpunt op een beeldgrens bij de vaste snelheden)', [1, 0]]] as [string, number[]][]) {
  console.log(`\n${naam}`);
  console.log('  beelden/s   piek insteek N        rek mm     stroom ml/min   verschil met 1000 Hz');
  const ref = zijwaarts(1000, legs);
  const refPiek = gaten(ref)[0]!.piek * ref.p.tearForce;
  for (const rate of [10, 30, 60, 120, 1000, 'reeks'] as Frames[]) {
    const o = zijwaarts(rate, legs);
    const g = { piek: gaten(o)[0]!.piek * o.p.tearForce };
    const u = proef(o)[0]!.uit;
    const rel = Math.abs(g.piek - refPiek) / refPiek;
    console.log(`  ${String(rate).padStart(8)}   ${g.piek.toFixed(12)}   ${nl(u.rek, 4)}   ${nl(u.stroom, 3).padStart(10)}   ${rel.toExponential(1)}`);
    if (rate !== 'reeks' || legs.length === 1) eis(rel < 1e-9, `${rate}: piek gelijk aan 1000 Hz binnen 1e-9`);
  }
}

/** a3: a smooth sway (half a sine, 1 mm there and back in `span` s) sampled at `rate`; the frames cut the curve into straight pieces. */
function zwaai(rate: Frames, span: number): Opzet {
  const o = maak();
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + 25;
  draai(o, b.c, b.from, th);
  let t = 0;
  for (const d of frames(rate, span)) {
    t += d;
    o.sim.update(d, [b.c[0] + Math.sin((Math.PI * Math.min(t, span)) / span), b.c[1], b.c[2]], th);
  }
  for (let i = 0; i < 10; i++) o.sim.update(FRAME, b.c, th);
  draai(o, b.c, th, b.to);
  o.sim.pullThrough();
  return o;
}
for (const span of [0.2, 0.5]) {
  console.log(`\na3) vloeiende zwaai van 1 mm heen en terug in ${nl(span, 1)} s (de beelden knippen de kromme in rechte stukken: de invoer zelf verschilt)`);
  console.log('  beelden/s   piek insteek N   verschil met 1000 Hz   stroom ml/min');
  const ref = gaten(zwaai(1000, span))[0]!.piek * 3.5;
  for (const rate of [10, 30, 60, 120, 1000, 'reeks'] as Frames[]) {
    const o = zwaai(rate, span);
    const g = { piek: gaten(o)[0]!.piek * o.p.tearForce };
    console.log(`  ${String(rate).padStart(8)}   ${g.piek.toFixed(6)}        ${(((g.piek - ref) / ref) * 100).toFixed(2).padStart(6)} %          ${nl(proef(o)[0]!.uit.stroom, 3)}`);
  }
}

console.log('\nb) naspelen van de opgenomen invoer');
for (const [naam, o] of [['1 mm zijwaarts', uitDeBoog([1, 0, 0], 'blijft')], ['3 mm zijwaarts (scheur)', uitDeBoog([3, 0, 0], 'blijft')], ['teruggetrokken', teruggetrokken()], ['wrikken', uitDeBoog([0, 1, 0], 'terug', 3)]] as [string, Opzet][]) {
  const again = maak();
  feed(attemptOf(again.sim), o.sim.input);
  const a = JSON.stringify({ g: gaten(o), u: proef(o).map((r) => r.uit), h: o.sim.holes });
  const b = JSON.stringify({ g: gaten(again), u: proef(again).map((r) => r.uit), h: again.sim.holes });
  const bits = gaten(o).every((g, i) => Object.is(g.piek, gaten(again)[i]?.piek));
  eis(a === b && bits, `${naam}: ${o.sim.input.length} invoerregels, ${o.sim.holes.length} gaten, piek en uitslag bit voor bit gelijk`);
}

console.log('\nc) rekentijd');
{
  const o = uitDeBoog([1, 0, 0], 'blijft');
  const g = gaten(o);
  const t = weefsel(o.p);
  const n = 200000;
  let sum = 0;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) sum += gatUitslag(g[i % g.length]!, t, LEK).stroom;
  const per = ((performance.now() - t0) / n) * 1e6;
  console.log(`  drukproef: ${nl(per, 0)} ns per gat (${n} keer; controlesom ${nl(sum, 1)}); een taak met 20 gaten: ${nl((per * 20) / 1e6, 4)} ms, één keer na de taak`);
  console.log('  bijhouden per stap: één maximum per gat waar de naald doorheen gaat (hooguit twee), op belastingen die de stap al uitrekent');
}
if (failed) process.exit(1);
