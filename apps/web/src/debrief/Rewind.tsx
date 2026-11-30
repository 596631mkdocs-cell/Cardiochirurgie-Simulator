import { useState } from 'react';
import { stepAt } from '@dsim/scenario';
import { mmss } from '../charts/LineChart';
import { navigate } from '../router';
import { lastRewindStep, rewindChoices, rewindRun, rewoundNote, type FinishedRun } from '../sim/session';
import { Panel } from '../ui';

/** Round 8c.1, beslispunt 3: the note on the score of a rewound run (nothing for a run from the start). */
export function RewoundNote({ run }: { run: FinishedRun }) {
  const note = rewoundNote(run);
  return note ? <div className="warn small" data-testid="rewound-note">{note}</div> : null;
}

/** Parse m:ss or mm:ss (or plain seconds) into seconds; null when it is not a time. */
function parseTime(x: string): number | null {
  const m = /^\s*(\d+)\s*(?::\s*(\d{1,2}))?\s*$/.exec(x);
  if (!m) return null;
  if (m[2] === undefined) return Number(m[1]);
  const sec = Number(m[2]);
  return sec < 60 ? Number(m[1]) * 60 + sec : null;
}

/** Round 8c.1 (docs/rondes/ronde-8c.md, W7): set this run back to a moment and play on in the IC. */
export function RewindPanel({ run }: { run: FinishedRun }) {
  const choices = rewindChoices(run);
  const lastStep = lastRewindStep(run);
  const [time, setTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = (step: number) => {
    setBusy(true);
    setError(null);
    // Let the "bezig" text paint before the replay runs (up to about a second for a long run).
    window.setTimeout(() => {
      const res = rewindRun(run, step);
      setBusy(false);
      if (res.ok) navigate('ic', run.scenario.id);
      else setError(res.reason);
    }, 0);
  };
  const goTime = () => {
    const t = parseTime(time);
    if (t === null) {
      setError('Geef een tijd als m:ss, bijvoorbeeld 4:30.');
      return;
    }
    go(stepAt(t, run.runner.runlog.dt));
  };
  return (
    <Panel title="Terugzetten" className="dpanel">
      <div data-testid="rewind">
        <p className="muted small">Zet deze run terug naar een moment en speel vanaf daar zelf verder. Tot dat moment is alles exact hetzelfde: dezelfde patiënt, meetruis en toeval. Wat je op en na dat moment deed, vervalt.</p>
        {lastStep === null ? (
          <p className="small">Deze run eindigde op 0:00; er is geen moment om naar terug te gaan.</p>
        ) : choices.length > 0 ? (
          <ol className="rewind-list">
            {choices.map((c) => (
              <li key={c.step}>
                <button className="btn small" onClick={() => go(c.step)} disabled={busy} data-testid="rewind-choice" data-step={c.step}>Vlak vóór {mmss(c.t)}</button>
                <span className="small">{c.text}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="small">Geen eigen handelingen in deze run; kies hieronder een tijd.</p>
        )}
        {lastStep !== null && <div className="rewind-time">
          <label className="small" htmlFor="rewind-time">Of naar een tijd (m:ss)</label>
          <input id="rewind-time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="4:30" inputMode="numeric" disabled={busy} />
          <button className="btn small" onClick={goTime} disabled={busy} data-testid="rewind-time-go">Terugzetten</button>
          <span className="muted small">tot uiterlijk {mmss(lastStep * run.runner.runlog.dt)}</span>
        </div>}
        {busy && <p className="muted small" role="status">Bezig met terugzetten…</p>}
        {error && <p className="warn small" role="alert" data-testid="rewind-error">Terugzetten kan niet: {error}</p>}
      </div>
    </Panel>
  );
}
