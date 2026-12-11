/**
 * Ronde 11.4, meting (geen productcode), proef 0: dezelfde steken in vier kandidaat-weefsels, alleen door bestaande
 * registerwaarden te verschuiven (optie A: elk weefsel is een blok van dat materiaal, met een eigen dikte van minstens
 * 2 mm). De drukproef is het prototype van 11.3 (`scripts/dev/r11_3/lek.ts`), met een terugveer per weefsel. De waarden hieronder zijn modelkeuzes van de meting (placeholder, geen bron gecontroleerd).
 * Draai: pnpm exec vite-node scripts/dev/r11_4/proef0_weefsels.ts
 */
import { defaultRegister } from '../../../packages/parameters/src/register';
import { KUSSEN_IDS, kussenParams, OR_PARAM_IDS } from '../../../apps/web/src/ok/params';
import type { OrParams } from '../../../apps/web/src/ok/sim';
import { gatUitslag } from '../r11_3/lek';
import { breng, draai, gaten, hap, LEK, maak, nl, type Opzet } from '../r11_3/opzet';
import { draadTrekken, goed, uitDeBoog } from '../r11_3/steken';

/** The textbook stitch `depth` mm deep. */
function diep(depth: number): Opzet {
  const o = maak('pp5_h13_rond');
  const b = hap(o, depth);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}

interface Profiel { naam: string; or: Partial<OrParams>; young: number; terugveer: number }
const k0 = kussenParams();
const PROFIELEN: Profiel[] = [
  { naam: 'kussen', or: {}, young: k0.young, terugveer: 0.3 },
  { naam: 'atrium (zacht, zwak, dun)', or: { thickness: 2.5, punctureForce: 0.4, lateralK: 0.8, tearForce: 2, cutThroughForce: 2 }, young: 0.025, terugveer: 0.35 },
  { naam: 'aorta (stijf, broos)', or: { thickness: 3, punctureForce: 0.8, lateralK: 2.5, tearForce: 1.6, cutThroughForce: 1.4 }, young: 0.12, terugveer: 0.3 },
  { naam: 'prothese (stijf, sterk, veert niet terug)', or: { thickness: 2, punctureForce: 1.2, lateralK: 4, tearForce: 6, cutThroughForce: 4.5 }, young: 0.5, terugveer: 0.9 },
];

const DUN = [4, 3, 2.5, 2];

for (const pr of PROFIELEN) {
  console.log(`\n== ${pr.naam}`);
  // The register is cached: set this profile's values there for the run (and back afterwards).
  const reg = defaultRegister();
  const keep = new Map<string, number>();
  const zet = (id: string, v: number) => { const e = reg.byId.get(id)![0]!; keep.set(id, keep.get(id) ?? e.value); e.value = v; };
  for (const [k, v] of Object.entries(pr.or)) zet(OR_PARAM_IDS[k as keyof OrParams], v as number);
  zet(KUSSEN_IDS.young, pr.young);
  const opts = {};
  const run = (naam: string, f: () => Opzet) => {
    const t0 = performance.now();
    let o: Opzet;
    try { o = f(); } catch (e) { console.log(`  ${naam.padEnd(22)} startfout: ${(e as Error).message}`); return; }
    const ev = o.sim.events.map((e) => e.kind).filter((k) => ['scheur', 'terug', 'fout', 'doorgesneden', 'steek_klaar'].includes(k));
    const t = { young: pr.young, nu: k0.poisson, lateralK: o.p.lateralK, tearForce: o.p.tearForce, kanaal: o.p.thickness };
    const w = { ...LEK, terugveer: pr.terugveer };
    const uit = gaten(o).map((g) => gatUitslag(g, t, w));
    const s = uit.map((u) => (u.klasse === 'dicht' ? `dicht ${nl(u.lekdruk, 0)}` : `${u.klasse} ${nl(u.stroom, 2)}`)).join(' | ');
    const piek = Math.max(0, ...o.mee.piek) * o.p.tearForce;
    console.log(`  ${naam.padEnd(22)} ${ev.join(',').padEnd(40)} piek ${nl(piek, 2)} N  ${s}  (${nl(performance.now() - t0, 0)} ms)`);
  };
  // Reach the OrParams overrides through withNeedle: maak() builds p itself, so patch via opts is not possible; use a wrapper.
  run('goed 5-0', () => goed('pp5_h13_rond', opts));
  run('zijwaarts 1 mm', () => uitDeBoog([1, 0, 0], 'blijft', 1, 'pp5_h13_rond', opts));
  run('wrikken 3x 1 mm', () => uitDeBoog([0, 1, 0], 'terug', 3, 'pp5_h13_rond', opts));
  run('draad dwars 150 mm/s', () => draadTrekken([1, 0.3, 0], 150));
  run('hap 2,6 mm diep', () => diep(2.6));
  for (const [id, v] of keep) reg.byId.get(id)![0]!.value = v;
}

// Thickness: the same textbook bite of 2 mm deep, and a shallower one, in a thinner pad (kussen values otherwise).
{
  const reg = defaultRegister();
  const e = reg.byId.get(OR_PARAM_IDS.thickness)![0]!;
  const was = e.value;
  console.log('\n== dikte (kussen, verder gelijk)');
  for (const d of DUN.concat([1.5, 1])) {
    e.value = d;
    {
      try {
        const o = goed('pp5_h13_rond', {});
        const ev = o.sim.events.filter((x) => ['fout', 'steek_klaar', 'scheur'].includes(x.kind)).map((x) => `${x.kind}${x.kind === 'fout' ? ': ' + (x as unknown as { text: string }).text.slice(0, 70) : ''}`);
        console.log(`  dikte ${d} mm, hap 2 mm diep: ${ev.join(' | ')}`);
      } catch (err) {
        console.log(`  dikte ${d} mm: startfout: ${(err as Error).message}`);
      }
    }
  }
  e.value = was;
}
