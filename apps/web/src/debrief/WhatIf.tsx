import { useState } from 'react';
import { stepAt, type WhatIfChange } from '@dsim/scenario';
import { mmss } from '../charts/LineChart';
import { clearWhatIf, currentWhatIf, describeChange, WHATIF_EXPLAIN, WHATIF_LABEL, whatIfChoices, whatIfChangeText, whatIfFlagText, whatIfRun, whatIfSummary, type FinishedRun, type WhatIfSide } from '../sim/session';
import { Panel } from '../ui';

/** Parse m:ss or mm:ss (or plain seconds) into seconds; null when it is not a time. */
function parseTime(x: string): number | null {
  const m = /^\s*(\d+)\s*(?::\s*(\d{1,2}))?\s*$/.exec(x);
  if (!m) return null;
  if (m[2] === undefined) return Number(m[1]);
  const sec = Number(m[2]);
  return sec < 60 ? Number(m[1]) * 60 + sec : null;
}

const fmt0 = (x: number | null) => (x === null || !Number.isFinite(x) ? '–' : String(Math.round(x)));
const fmt1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '–');

type Kind = WhatIfChange['kind'];

function SideRow({ side, label, v }: { side: 'run' | 'variant'; label: string; v: WhatIfSide }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td data-testid={`whatif-${side}-status`}>{v.status}</td>
      <td className="tab" data-testid={`whatif-${side}-hr`}>{fmt0(v.hr)}</td>
      <td className="tab" data-testid={`whatif-${side}-map`}>{fmt0(v.map)}</td>
      <td className="tab" data-testid={`whatif-${side}-spo2`}>{fmt0(v.spo2)}</td>
      <td className="tab" data-testid={`whatif-${side}-lactate`}>{fmt1(v.lactate)}</td>
    </tr>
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
              <thead><tr><th /><th>Afloop</th><th>HF</th><th>MAP</th><th>SpO2</th><th>Lactaat</th></tr></thead>
              <tbody>
                <SideRow side="run" label="Je run" v={sum.run} />
                <SideRow side="variant" label="Variant" v={sum.variant} />
              </tbody>
            </table>
            <p className="muted small">Waarden aan het eind van het venster (monitor; lactaat uit het model).</p>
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
          </div>
        )}
      </div>
    </Panel>
  );
}
