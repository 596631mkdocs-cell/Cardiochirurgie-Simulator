import type { UnitProfile } from '@dsim/parameters';
import type { ScenarioRunner } from '@dsim/scenario';
import { LineChart, type Series } from '../charts/LineChart';
import { COLORS } from './Monitor';
import { fmt, gas } from './format';
import { trendSpecs, type TrendId } from './trends';

const COLOR: Record<TrendId, string> = { hr: COLORS.ecg, map: COLORS.abp, cvp: COLORS.cvp, pap: COLORS.pap, etco2: COLORS.co2, temp: COLORS.temp };
const BASELINE = '#a8b0ba';
/** Shortest time axis, so the first minutes do not fill the width with two points. */
const MIN_SPAN_S = 600;

/** UI round U3 (F6): trend curves at the bed, with this patient's value at arrival as the dashed reference line. */
export function TrendsPanel({ runner, units }: { runner: ScenarioRunner; units: UnitProfile }) {
  const specs = trendSpecs(runner.trend, runner.channels, runner.snap.vent.mode === 'mechanical');
  const first = runner.trend[0];
  if (!first) return <p className="muted small">Nog geen trend: de klok moet eerst lopen.</p>;
  const x0 = first.t;
  const x1 = Math.max(x0 + MIN_SPAN_S, runner.t);
  return (
    <div className="trends">
      <p className="muted small">
        Gestippeld: de waarde van deze patiënt bij aankomst ({runner.clock(x0)}), geen normaalwaarde. De lijnen komen uit het model, één punt per 10 s,
        zonder de meetruis van de monitor, afgerond zoals op de monitor. Tijdens een circulatiestilstand geen hartfrequentie.
      </p>
      {specs.map((sp) => {
        const g = sp.id === 'etco2' ? gas(1, units) : null;
        const k = g ? g.factor : 1;
        const dec = g ? g.decimals : sp.decimals;
        const unit = g ? g.unit : sp.unit;
        const base = sp.baseline * k;
        const series: Series[] = [
          { id: sp.id, label: sp.title, color: COLOR[sp.id], points: runner.trend.map((p) => [p.t, sp.get(p) * k] as [number, number]) },
          { id: `${sp.id}-0`, label: `bij aankomst ${fmt(base, dec)}`, color: BASELINE, dashed: true, points: [[x0, base], [x1, base]] },
        ];
        return (
          <div key={sp.id} className="trend-card" data-trend={sp.id} data-baseline={fmt(base, dec)}>
            <LineChart title={sp.title} unit={`${unit} · gestippeld: bij aankomst ${fmt(base, dec)}`} series={series} x0={x0} x1={x1} height={96} decimals={dec}
              yHint={[base - (sp.minSpan * k) / 2, base + (sp.minSpan * k) / 2]}
              formatT={(t) => runner.clock(t)} legend={false} />
          </div>
        );
      })}
    </div>
  );
}
