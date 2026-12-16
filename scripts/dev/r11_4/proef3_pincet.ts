/**
 * Ronde 11.4 (W6), meting (geen productcode): het pincet pakt de insteekkant van de wond en everteert hem tot 20°, 40°, 60°
 * en 80° in elk weefsel; per hoek: nog vast of geglipt, en bij glippen de melding. Draai:
 * pnpm exec vite-node scripts/dev/r11_4/proef3_pincet.ts
 */
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, type OrParams, type Vec3 } from '../../../apps/web/src/ok/sim';
import { WEEFSELS, weefselKeuze, weefselParams } from '../../../apps/web/src/ok/weefsel';
import type { ForcepsPose } from '../../../apps/web/src/ok/forceps';

const FRAME = 1 / 60;
const park: Vec3 = [0, 12, -4];
for (const w of WEEFSELS) {
  const out: string[] = [];
  for (const hoek of [20, 40, 60, 80]) {
    const spec = needleSpec('pp5_h13_rond');
    const k = w === 'kussen' ? undefined : weefselKeuze(w);
    const base0: OrParams = { ...withNeedle(k ? weefselParams(orParams(), k) : orParams(), spec), noiseFloorS: 1 };
    const sim = new OrSim(base0, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T1'), ...(k ? { weefsel: k } : {}) });
    const base: ForcepsPose = { ...forcepsSpec('T1').start };
    for (let i = 0; i < 80; i++) sim.update(FRAME, park, 200, 0, 0, base);
    const up = (p: Vec3, open: number, pitch = 90): ForcepsPose => ({ p, yaw: 90, pitch, turn: 0, open });
    let at = base;
    const go = (to: ForcepsPose, n: number) => {
      const from = at;
      for (let i = 1; i <= n; i++) {
        const f = i / n;
        const m = (a: number, b: number) => a + (b - a) * f;
        sim.update(FRAME, park, 200, 0, 0, { p: [m(from.p[0], to.p[0]), m(from.p[1], to.p[1]), m(from.p[2], to.p[2])], yaw: m(from.yaw, to.yaw), pitch: m(from.pitch, to.pitch), turn: m(from.turn, to.turn), open: m(from.open, to.open) });
      }
      at = to;
    };
    go(up([0, 2, -1], 4), 12);
    go(up([0, 0, -1], 4), 6);
    go(up([0, 0, -1], 0), 6);
    go(up([0, 1, -1], 0, 90 - hoek), 24);
    const g = sim.greep;
    const last = sim.events.filter((e) => e.kind === 'pincet').slice(-1)[0]?.text ?? '';
    out.push(`${hoek}°: ${g ? 'vast' : 'geglipt'}${g ? '' : ` (${last.replace(/^De wondrand glipt uit het pincet: /, '').slice(0, 60)})`}`);
  }
  console.log(w.padEnd(9), out.join(' | '));
}
