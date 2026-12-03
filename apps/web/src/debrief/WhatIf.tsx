import { useEffect, useState } from 'react';
import { stepAt, type WhatIfChange } from '@dsim/scenario';
import { LineChart, type Band, type Marker } from '../charts/LineChart';
import { useApp } from '../store';
import { P } from '../ui';
import { trendDefs } from './timeline';
import { tijd as mmss, whatIfSeries, type WhatIfChart } from '../sim/whatifChart';
import { clearWhatIf, currentWhatIf, describeChange, WHATIF_EXPLAIN, WHATIF_LABEL, whatIfChoices, whatIfCells, whatIfChangeText, whatIfFlagText, whatIfRun, whatIfSummary, type FinishedRun, type WhatIfSide } from '../sim/session';
import { Panel } from '../ui';
import type { WhatIfResult } from '@dsim/scenario';

/** Parse m:ss or mm:ss (or plain seconds) into seconds; null when it is not a time. */
function parseTime(x: string): number | null {
  // Tegenlezing R8c.3 T5: the panel writes half seconds as 1:09,5; that notation is read back as well.
  const m = /^\s*(\d+)\s*(?::\s*(\d{1,2}(?:[.,]\d+)?))?\s*$/.exec(x);
  if (!m) return null;
  if (m[2] === undefined) return Number(m[1]);
  const sec = Number(m[2].replace(',', '.'));
  return sec < 60 ? Number(m[1]) * 60 + sec : null;
}


type Kind = WhatIfChange['kind'];

function SideRow({ side, label, v }: { side: 'run' | 'variant'; label: string; v: WhatIfSide }) {
  const c = whatIfCells(v);
  return (
    <tr>
      <th scope="row">{label}</th>
      <td data-testid={`whatif-${side}-status`}>{v.status}{v.arrest ? ' (circulatiestilstand: modelwaarden zonder circulatie)' : ''}</td>
      <td className="tab" data-testid={`whatif-${side}-hr`}>{c.hr}</td>
      <td className="tab" data-testid={`whatif-${side}-map`}>{c.map}</td>
      <td className="tab" data-testid={`whatif-${side}-sao2`}>{c.sao2}</td>
      <td className="tab" data-testid={`whatif-${side}-lactate`}>{c.lactate}</td>
    </tr>
  );
}

/** Round 8c.3, N13: what the charts showed last, from the same function (end-to-end comparison). */
let lastChart: WhatIfChart | null = null;
if (typeof window !== 'undefined') {
  const w = window as unknown as { dsim?: Record<string, unknown> };
  if (w.dsim) w.dsim.whatIfTrend = () => (lastChart ? lastChart.lines.map((l) => ({ id: l.id, run: l.run.length, variant: l.variant.length, state: l.state, text: l.text, runPts: l.run, variantPts: l.variant, sameUntil: lastChart?.sameUntil ?? 0, x1: lastChart?.x1 ?? 0 })) : null);
}

const BAND_COLOR: Record<'run' | 'variant' | 'gelijk', string> = { gelijk: '#a8b0ba', run: '#ff8a80', variant: '#ffcc80' };
const fmtD = (x: number | null, d: number) => (x === null || !Number.isFinite(x) ? '–' : x.toFixed(d).replace('.', ','));

/** Round 8c.3 (N4–N9, N11): per series one chart, run solid and variant dashed, with words and a table. */
function WhatIfCharts({ res }: { res: WhatIfResult }) {
  const { settings } = useApp();
  const [cursor, setCursor] = useState<number | null>(null);
  const c = whatIfSeries(res, trendDefs(res.original.scenario, settings.units));
  lastChart = c;
  const defs = trendDefs(res.original.scenario, settings.units);
  const markers: Marker[] = c.markers.map((m) => ({ t: m.t, label: m.label, kind: m.kind }));
  const bands: Band[] = c.bands.map((b) => ({ t0: b.t0, t1: b.t1, label: b.label, color: BAND_COLOR[b.side] }));
  return (
    <div data-testid="whatif-charts" className="whatif-charts">
      <p className="small"><strong>Je run en de variant naast elkaar: modelberekening met placeholderwaarden, geen voorspelling.</strong> <P /></p>
      <p className="muted small" data-testid="whatif-legend">Doorgetrokken lijn = je run, gestippelde lijn = variant. Grijze band: gelijk aan je run tot {mmss(c.sameUntil)}; rode band: circulatiestilstand in je run; oranje band: in de variant. Verticale lijnen: de wijziging, de start van een opdracht, een kanstrekking of ritme dat anders viel, en het einde van de variant.</p>
      <p className="small" data-testid="whatif-end">{c.end}</p>
      {c.arrest && <p className="small" data-testid="whatif-arrest">{c.arrest}</p>}
      {c.lines.map((l) => {
        const d = defs.find((x) => x.id === l.id);
        const color = d?.color ?? '#e8ecf1';
        return (
          <div key={l.id} className="whatif-chart" data-testid={`whatif-chart-${l.id}`}>
            <LineChart
              title={l.title}
              unit={l.unit}
              series={[
                { id: 'run', label: 'Je run', color, points: l.run },
                { id: 'variant', label: 'Variant', color, dashed: true, points: l.variant },
              ]}
              x0={0}
              x1={c.x1 > 0 ? c.x1 : 1}
              formatT={mmss}
              cursor="measured"
              height={110}
              decimals={l.decimals}
              markers={markers}
              bands={bands}
              cursorT={cursor}
              onHoverT={setCursor}
              legend={false}
            />
            <p className="small" data-testid="whatif-chart-text">{l.text}</p>
            <details className="small">
              <summary>Tabel {l.title}</summary>
              <table className="whatif-table small" data-testid="whatif-chart-table">
                <thead><tr><th>Tijd</th><th>Je run</th><th>Variant</th></tr></thead>
                <tbody>{l.rows.map((r) => <tr key={r.t}><td className="tab">{mmss(r.t)}</td><td className="tab">{fmtD(r.run, l.decimals)}</td><td className="tab">{fmtD(r.variant, l.decimals)}</td></tr>)}</tbody>
              </table>
            </details>
          </div>
        );
      })}
    </div>
  );
}

/** Round 8c.2 (docs/rondes/ronde-8c.md, H10, H11): one own action different, computed from the debrief. */
export function WhatIfPanel({ run }: { run: FinishedRun }) {
  const choices = whatIfChoices(run);
  const [index, setIndex] = useState(0);
  const [kind, setKind] = useState<Kind>('weglaten');
  const [time, setTime] = useState('');
  const [dose, setDose] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [explain, setExplain] = useState(false);
  const [, setTick] = useState(0);
  const res = currentWhatIf(run);
  const choice = choices.find((c) => c.index === index) ?? null;
  // Review R8c B5: input that cannot be read is refused as any other change: the previous variant goes.
  const refuse = (reason: string) => {
    clearWhatIf(run);
    setError(reason);
  };
  const go = () => {
    let change: WhatIfChange;
    if (kind === 'verplaatsen') {
      const t = parseTime(time);
      if (t === null) {
        refuse('Geef een tijd als m:ss, bijvoorbeeld 4:30.');
        return;
      }
      change = { kind, index, step: stepAt(t, run.runner.runlog.dt) };
    } else if (kind === 'dosis') {
      const v = Number(dose.replace(',', '.'));
      if (dose.trim() === '' || !Number.isFinite(v)) {
        refuse(choice?.dose?.options ? 'Kies een energie.' : 'Geef de dosis als getal.');
        return;
      }
      change = { kind, index, value: v };
    } else change = { kind, index };
    setBusy(true);
    setError(null);
    // Let the "bezig" text paint before the computation runs (up to a few seconds for a long run): after the next frame.
    window.requestAnimationFrame(() => window.setTimeout(() => {
      const out = whatIfRun(run, change);
      setBusy(false);
      if (!out.ok) setError(out.reason);
      setTick((n) => n + 1);
    }, 0));
  };
  const sum = res ? whatIfSummary(res) : null;
  // N12: no variant, no charts (also for the end-to-end read-out); leaving the debrief clears them as well.
  if (!res) lastChart = null;
  useEffect(() => () => { lastChart = null; }, []);
  return (
    <Panel title="Wat als" className="dpanel">
      <div data-testid="whatif">
        <p className="muted small">{WHATIF_LABEL} Kies één eigen handeling en verander die; al het andere blijft gelijk.</p>
        {choices.length === 0 ? (
          <p className="small">Geen eigen handelingen in deze run; er is niets om te veranderen.</p>
        ) : (
          <div className="whatif-form">
            <label className="small" htmlFor="whatif-action">Handeling</label>
            <select id="whatif-action" data-testid="whatif-action" value={index} disabled={busy} onChange={(e) => { setIndex(Number(e.target.value)); setDose(''); if (kind === 'dosis') setKind('weglaten'); }}>
              {choices.map((c) => <option key={c.index} value={c.index}>{mmss(c.t)} · {c.text}</option>)}
            </select>
            <fieldset className="whatif-kind" disabled={busy}>
              <legend className="small">Wijziging</legend>
              <label><input type="radio" name="whatif-kind" checked={kind === 'weglaten'} onChange={() => setKind('weglaten')} /> Weglaten</label>
              <label><input type="radio" name="whatif-kind" checked={kind === 'verplaatsen'} onChange={() => setKind('verplaatsen')} /> Naar een andere tijd</label>
              <label><input type="radio" name="whatif-kind" checked={kind === 'dosis'} onChange={() => setKind('dosis')} disabled={!choice?.dose} /> Andere dosis</label>
            </fieldset>
            {kind === 'verplaatsen' && (
              <span className="whatif-input">
                <input aria-label="Nieuwe tijd (m:ss)" data-testid="whatif-time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="4:30" inputMode="numeric" />
                <span className="muted small">tot uiterlijk {mmss(Math.max(0, (run.runner.runlog.end_step ?? 1) - 1) * run.runner.runlog.dt)}</span>
              </span>
            )}
            {kind === 'dosis' && choice?.dose?.options && (
              <span className="whatif-input">
                <select aria-label="Nieuwe energie" data-testid="whatif-shock" value={dose} onChange={(e) => setDose(e.target.value)}>
                  <option value="">Kies een energie</option>
                  {choice.dose.options.filter((j) => j !== choice.dose?.value).map((j) => <option key={j} value={String(j)}>{j} J</option>)}
                </select>
                <span className="muted small">de standen van de defibrillator in de IC (was {choice.dose.value} J)</span>
              </span>
            )}
            {kind === 'dosis' && choice?.dose && !choice.dose.options && (
              <span className="whatif-input">
                <input aria-label="Nieuwe dosis" data-testid="whatif-dose" value={dose} onChange={(e) => setDose(e.target.value)} placeholder={String(choice.dose.value).replace('.', ',')} inputMode="decimal" />
                <span className="muted small">{choice.dose.unit} (was {String(choice.dose.value).replace('.', ',')})</span>
              </span>
            )}
            <div className="btnrow">
              <button className="btn small" onClick={go} disabled={busy} data-testid="whatif-go">Doorrekenen</button>
              <button className="btn small ghost" onClick={() => setExplain((x) => !x)} aria-expanded={explain}>Wat is wat als?</button>
            </div>
          </div>
        )}
        {explain && <p className="small" data-testid="whatif-explain">{WHATIF_EXPLAIN}</p>}
        {busy && <p className="muted small" role="status">Bezig met doorrekenen…</p>}
        {error && <p className="warn small" role="alert" data-testid="whatif-error">Doorrekenen kan niet: {error}</p>}
        {res && sum && (
          <div className="whatif-result" data-testid="whatif-result">
            <p className="small" data-testid="whatif-change">{describeChange(run, res.change)}</p>
            {whatIfChangeText(res) && <p className="small" data-testid="whatif-change-result">{whatIfChangeText(res)}</p>}
            <p data-testid="whatif-headline"><strong>{sum.headline}</strong></p>
            <table className="whatif-table small">
              <thead><tr><th /><th>Afloop</th><th>HF</th><th>MAP</th><th>SaO2</th><th>Lactaat</th></tr></thead>
              <tbody>
                <SideRow side="run" label="Je run" v={sum.run} />
                <SideRow side="variant" label="Variant" v={sum.variant} />
              </tbody>
            </table>
            <p className="muted small">Modelwaarden aan het eind van het venster (het laatste punt van de grafieken hieronder).</p>
            {res.rhythmFrom !== null && <p className="small">Ritme of circulatie anders vanaf {mmss(res.rhythmFrom)}.</p>}
            {res.chance.length > 0 && (
              <>
                <p className="small"><strong>Kansuitkomsten die anders vielen</strong> (een kanstrekking, geen gevolg dat vastligt):</p>
                <ul className="bullets small">{res.chance.map((c) => <li key={c.t}>{mmss(c.t)}: in je run {c.original ?? 'niets'}; in de variant {c.variant ?? 'niets'}.</li>)}</ul>
              </>
            )}
            {res.events.length > 0 && (
              <>
                <p className="small"><strong>Gebeurtenissen die anders vielen</strong> (op dat moment, niet door één handeling):</p>
                <ul className="bullets small" data-testid="whatif-events">{res.events.map((c) => <li key={c.t}>{mmss(c.t)}: in je run {c.original ?? 'niets'}; in de variant {c.variant ?? 'niets'}.</li>)}</ul>
              </>
            )}
            {res.runOutOfModel.length > 0 && (
              <ul className="bullets small warn">{res.runOutOfModel.map((x) => <li key={`r${x.t}${x.reason}`}>Je run zelf ging buiten het model vanaf {mmss(x.t)}: {x.reason}. Run en variant zijn vanaf dan allebei niet betrouwbaar.</li>)}</ul>
            )}
            {res.outOfModel.length > 0 && (
              <ul className="bullets small warn">{res.outOfModel.map((x) => <li key={`${x.t}${x.reason}`}>Gevolg onbekend vanaf {mmss(x.t)}: {x.reason}. Het beloop daarna is niet betrouwbaar.</li>)}</ul>
            )}
            <p className="small"><strong>Latere handelingen die anders uitpakten</strong></p>
            {res.flags.length === 0 ? (
              <p className="small muted">Geen: je latere handelingen gaven in de variant hetzelfde als in je run.</p>
            ) : (
              <ul className="bullets small">
                {res.flags.map((f) => (
                  <li key={f.index} data-testid="whatif-flag">
                    {mmss(f.t)} · {f.text}: {whatIfFlagText(res, f)}
                  </li>
                ))}
              </ul>
            )}
            <WhatIfCharts res={res} />
          </div>
        )}
      </div>
    </Panel>
  );
}
