import { useEffect, useRef, useState } from 'react';
import type { UnitProfile } from '@dsim/parameters';
import type { Scenario, ScenarioRunner, TrendPoint } from '@dsim/scenario';
import type { ExpectedResult, ScoreReport } from '@dsim/scoring';
import { LineChart, mmss, type Marker, type Series } from '../charts/LineChart';
import { COLORS } from '../icu/Monitor';
import { displayUnit } from '@dsim/parameters';

export interface TrendDef {
  id: string;
  title: string;
  unit: string;
  color: string;
  decimals: number;
  get: (p: TrendPoint) => number;
  yHint?: [number, number];
}

export function trendDefs(s: Scenario, units: UnitProfile): TrendDef[] {
  const g = displayUnit('gas', units);
  const usesVent = [...s.expected_actions, ...s.harmful_actions].some((e) => e.match.some((m) => m.type === 'vent_set' || m.type === 'o2_device'));
  const defs: TrendDef[] = [
    { id: 'map', title: 'MAP', unit: 'mmHg', color: COLORS.abp, decimals: 0, get: (p) => p.map },
    { id: 'hr', title: 'Hartfrequentie', unit: '/min', color: COLORS.ecg, decimals: 0, get: (p) => p.hr },
    { id: 'cvp', title: 'CVD', unit: 'mmHg', color: COLORS.cvp, decimals: 0, get: (p) => p.cvp },
  ];
  if (s.monitor.channels.includes('pap')) defs.push({ id: 'pap', title: 'PAP gemiddeld', unit: 'mmHg', color: COLORS.pap, decimals: 0, get: (p) => p.pap });
  defs.push({ id: 'sao2', title: 'SaO2', unit: '%', color: COLORS.spo2, decimals: 0, get: (p) => p.sao2 });
  if (usesVent) defs.push({ id: 'paco2', title: 'PaCO2', unit: g.unit, color: COLORS.co2, decimals: g.decimals, get: (p) => p.paco2 * g.factor });
  defs.push({ id: 'ci', title: 'Cardiac index', unit: 'L/min/m²', color: COLORS.neutral, decimals: 1, get: (p) => p.ci });
  defs.push({ id: 'lactate', title: 'Lactaat', unit: 'mmol/L', color: COLORS.neutral, decimals: 1, get: (p) => p.lactate });
  return defs;
}

export function markersFor(runner: ScenarioRunner, score: ScoreReport | null, opts: { harmful: boolean }): Marker[] {
  const m: Marker[] = [];
  // Scenario events at the time they actually happened (conditional escalations may never fire).
  for (const ev of runner.scenario.timeline) {
    const fired = runner.log.find((l) => l.ref === ev.id);
    if (fired) m.push({ t: fired.t, label: ev.label, kind: 'event' });
  }
  for (const a of runner.runlog.actions) {
    if (a.action.type === 'mute') continue;
    const e = runner.log.find((l) => l.t === a.t && l.kind === 'actie');
    m.push({ t: a.t, label: e?.text ?? a.action.type, kind: 'action' });
  }
  if (opts.harmful && score) for (const h of score.harmful) m.push({ t: h.at, label: `Schadelijk: ${h.label}`, kind: 'harm' });
  return m;
}

export function TrendStack({ runner, defs, markers, onClickT, height = 92 }: { runner: ScenarioRunner; defs: TrendDef[]; markers: Marker[]; onClickT?: (t: number, def: TrendDef, v: number) => void; height?: number }) {
  const [cursor, setCursor] = useState<number | null>(null);
  const x1 = Math.max(60, runner.t);
  return (
    <div className="trend-stack">
      {defs.map((d) => {
        const series: Series[] = [{ id: d.id, label: d.title, color: d.color, points: runner.trend.map((p) => [p.t, d.get(p)] as [number, number]) }];
        return (
          <LineChart
            key={d.id}
            title={d.title}
            unit={d.unit}
            series={series}
            x0={0}
            x1={x1}
            height={height}
            decimals={d.decimals}
            markers={markers}
            cursorT={cursor}
            onHoverT={setCursor}
            onClickT={onClickT ? (t) => {
              const near = runner.trend.reduce((b, p) => (Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), runner.trend[0] as TrendPoint);
              onClickT(near.t, d, d.get(near));
            } : undefined}
          />
        );
      })}
    </div>
  );
}

const PAD_L = 40;
const PAD_R = 58;

/** Expected-action lane aligned with the charts above: window (on time, then late) and when it was done. */
const STATUS_COLOR: Record<ExpectedResult['status'], string> = {
  'op tijd': '#8fe3b0', 'te laat': '#f2c744', 'later uitgevoerd': '#f2c744', 'te vroeg': '#ffb4a8', 'niet gedaan': '#ffb4a8', 'n.v.t.': '#a8b0ba',
};
const STATUS_MARK: Record<ExpectedResult['status'], string> = { 'op tijd': '✓', 'te laat': '!', 'later uitgevoerd': '!', 'te vroeg': '✗', 'niet gedaan': '✗', 'n.v.t.': '–' };

export function ExpectedLane({ runner, score }: { runner: ScenarioRunner; score: ScoreReport }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setW(Math.max(200, e[0]?.contentRect.width ?? 600)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const x1 = Math.max(60, runner.t);
  const iw = w - PAD_L - PAD_R;
  const sx = (t: number) => PAD_L + (Math.min(Math.max(t, 0), x1) / x1) * iw;
  const rowH = 30;
  const rows = [...score.expected];
  const h = 22 + rows.length * rowH + (score.harmful.length ? rowH : 0);
  return (
    <div ref={ref} className="lane">
      <svg width={w} height={h} role="img" aria-label="Verwachte handelingen met tijdvenster en uitvoering">
        <text x={PAD_L} y={13} fill="#e8ecf1" fontSize={12} fontWeight={600}>Verwachte handelingen<tspan fill="#a8b0ba" fontWeight={400}>  venster vanaf het signaal · donker: op tijd · licht: te laat · stip: uitgevoerd · open stip: te vroeg</tspan></text>
        {rows.map((e, i) => {
          const y = 22 + i * rowH;
          const late = e.window.late_end_s ?? e.window.end_s;
          const done = e.at !== null;
          const na = e.status === 'n.v.t.';
          const col = STATUS_COLOR[e.status];
          return (
            <g key={e.id} opacity={na ? 0.55 : 1}>
              <title>{na ? `${e.label}: niet beoordeeld, ${e.anchorLabel} kwam in dit beloop niet voor.` : `${e.label}: ${e.status}${e.at !== null ? ` op ${mmss(e.at)}` : e.earlyAt !== null ? `, alleen om ${mmss(e.earlyAt)} (vóór ${e.anchorLabel})` : ''}. Venster vanaf ${e.anchorLabel}: ${mmss(e.window.start_s)}–${mmss(e.window.end_s)}, te laat tot ${mmss(late)}.`}</title>
              <text x={PAD_L} y={y + 10} fontSize={11} fill="#d5dbe3">{e.label}{e.critical ? ' (kritiek)' : ''}<tspan fill={col}>{`  ${e.status}${e.at !== null ? ` (${mmss(e.at)})` : ''}`}</tspan></text>
              {!na && <rect x={sx(e.window.start_s)} y={y + 15} width={Math.max(2, sx(e.window.end_s) - sx(e.window.start_s))} height={8} rx={3} fill="#4a5462" />}
              {!na && <rect x={sx(e.window.end_s)} y={y + 15} width={Math.max(0, sx(late) - sx(e.window.end_s))} height={8} rx={3} fill="#2a313b" />}
              {done && <circle cx={sx(e.at as number)} cy={y + 19} r={5} fill={e.status === 'op tijd' ? '#e8ecf1' : '#f2c744'} stroke="#11151b" strokeWidth={2} />}
              {e.earlyAt !== null && !done && <circle cx={sx(e.earlyAt)} cy={y + 19} r={4.5} fill="none" stroke="#ffb4a8" strokeWidth={1.5} />}
              <text x={PAD_L - 8} y={y + 23} fontSize={12} fill={col} textAnchor="end">{STATUS_MARK[e.status]}</text>
            </g>
          );
        })}
        {score.harmful.length > 0 && (
          <g>
            {score.harmful.map((hh, k) => (
              <g key={hh.id}>
                <title>{`Schadelijk: ${hh.label} op ${mmss(hh.at)}`}</title>
                <rect x={sx(hh.at) - 1} y={22 + rows.length * rowH + 12} width={3} height={14} fill="#ff4d4d" />
                {k === 0 && <text x={PAD_L} y={22 + rows.length * rowH + 9} fontSize={11} fill="#ff8a8a">Schadelijk: {score.harmful.map((x) => `${x.label} (${mmss(x.at)})`).join(' · ')}</text>}
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
