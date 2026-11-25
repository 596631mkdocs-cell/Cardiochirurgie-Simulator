// Ronde 6: het beloop per patiëntvariant. Per casus en variant: zonder behandeling, de goede en de schadelijke
// voorbeeldrun (uitkomst, eindtijd, score), de ernst van het beloop en de getrokken eigenschappen.
// Gebruik: npx vite-node scripts/dev/varianten.ts [casus ...] [--n 12] [--detail]
import { playScript, type RunnerAction } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { RUN_SCRIPTS, SCENARIOS } from '../../content/index';

const args = process.argv.slice(2);
const n = Number(args[args.indexOf('--n') + 1] ?? 12) || 12;
const ids = args.filter((a) => /^[VK]\d+$/.test(a));
const detail = args.includes('--detail');
export const VARIANTS = Array.from({ length: n }, (_, i) => 1 + i * 97);
for (const sc of SCENARIOS.filter((s) => !ids.length || ids.includes(s.id))) {
  const runs: [string, { t: number; action: RunnerAction }[]][] = [['geen', []], ...RUN_SCRIPTS.filter((x) => x.scenario === sc.id).map((x) => [x.kind, x.actions] as [string, { t: number; action: RunnerAction }[]])];
  console.log(`\n== ${sc.id} ${sc.title}`);
  for (const v of [0, ...VARIANTS]) {
    const cells: string[] = [];
    let sev = 1;
    let sampled = '';
    for (const [kind, script] of runs) {
      const r = playScript(sc, script, { variant: v });
      sev = r.severity;
      const s = scoreRun(sc, r);
      const arrest = r.trend.find((p) => p.arrest)?.t;
      cells.push(`${kind.padEnd(10)} ${String(r.status).padEnd(15)} t=${String(r.t).padStart(5)} sc=${String(s.total).padStart(3)}${arrest !== undefined ? ` stil@${arrest}` : ''}`);
      if (detail && kind === 'geen') sampled = Object.values(r.params.info).filter((i) => i.method === 'gesampled').map((i) => `${i.id}=${i.value.toPrecision(3)}(${i.typical?.toPrecision(3)})`).join(' ');
    }
    console.log(`v${String(v).padStart(4)} ernst ${sev.toFixed(2)} | ${cells.join(' | ')}${detail ? `\n        ${sampled}` : ''}`);
  }
}
