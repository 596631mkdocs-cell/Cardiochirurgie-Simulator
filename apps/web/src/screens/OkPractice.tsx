/**
 * OK round 8b: free practice in the result of an attempt. Do a stitch again from just before it, see what one stitch
 * would have done with one change, and compare the earlier attempt with the new one. The logic is in `ok/attempt.ts`.
 */
import { useState } from 'react';
import { RISK_NL, RISK_ORDER, type MvStitch, type RiskId } from '../ok/annulus';
import { CHANGE_NL, compareAttempts, STITCH_CHANGES, stitchSummary, stitchVerdict, whatIfStitch, type Attempt, type StitchChange, type WhatIf } from '../ok/attempt';

const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const ABBR: Record<RiskId, string> = { lcx: 'Cx', cs: 'CS', his: 'His', aorta: 'Ao' };

const distances = (c: Record<RiskId, number> | null) => (c ? RISK_ORDER.map((id) => `${ABBR[id]} ${c[id] < 0 ? 'erdoor' : nl(c[id])}`).join(' · ') : '–');

/** One row of the what-if table: the stitch as set, or as it would have been. */
function WhatIfRow({ label, s, clearance, verdict }: { label: string; s: MvStitch | null; clearance: Record<RiskId, number> | null; verdict: string }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td className="tab">{s ? `${nl(s.rEntry)} / ${nl(s.rExit)} mm` : '–'}</td>
      <td className="tab">{s ? `${nl(s.depth)} mm` : '–'}</td>
      <td>{s ? (Math.abs(s.inward) < 0.1 ? 'recht onder de insteek' : s.inward > 0 ? `${nl(s.inward)} mm naar de ventrikel` : `${nl(-s.inward)} mm naar buiten`) : '–'}</td>
      <td className="tab">{distances(clearance)}</td>
      <td>{verdict}</td>
    </tr>
  );
}

function WhatIfResult({ w }: { w: WhatIf }) {
  const verdict = w.stitch ? stitchVerdict(w.stitch) : `geen steek${w.hits.length ? `; toch geraakt: ${w.hits.map((id) => RISK_NL[id]).join(', ')}` : ''}`;
  return (
    <div className="ok-whatif" role="status" data-testid="ok-whatif">
      <div className="ok-table-wrap">
        <table className="labtable ok-debrief">
          <thead><tr><th scope="col">Steek {w.k + 1}</th><th scope="col">In / uit (mm van de aanhechting)</th><th scope="col">Diepte</th><th scope="col">Bodem van de hap</th><th scope="col">Afstand tot de risicostructuren (mm)</th><th scope="col">Oordeel</th></tr></thead>
          <tbody>
            <WhatIfRow label="Zoals je hem zette" s={w.original} clearance={w.original.clearance} verdict={stitchVerdict(w.original)} />
            <WhatIfRow label={`Wat als: ${w.label}`} s={w.stitch} clearance={w.clearance} verdict={verdict} />
          </tbody>
        </table>
      </div>
      <p className="small">{w.text}</p>
    </div>
  );
}

/** Choose a stitch; do it again from just before it, or (task MA) compute a what-if. */
export function OkPractice({ attempt, onRedo }: { attempt: Attempt; onRedo: (k: number) => void }) {
  const n = attempt.sim.stitches.length;
  const [k, setK] = useState(Math.max(0, n - 1));
  const [change, setChange] = useState<StitchChange>('naar_buiten');
  const [result, setResult] = useState<WhatIf | null>(null);
  const kk = Math.min(k, Math.max(0, n - 1));
  return (
    <section className="ok-practice" aria-label="Vrij oefenen">
      <h3>Vrij oefenen</h3>
      {n === 0 ? (
        <p className="muted small">Nog geen steek gezet: er is niets om over te doen.</p>
      ) : (
        <>
          <label className="ok-field small">
            Steek
            <select value={kk} onChange={(e) => { setK(Number(e.target.value)); setResult(null); }} aria-label="Kies een steek">
              {Array.from({ length: n }, (_, i) => <option key={i} value={i}>Steek {i + 1}: {stitchSummary(attempt, i)}</option>)}
            </select>
          </label>
          <div className="btnrow">
            <button className="btn" onClick={() => onRedo(kk)}>Opnieuw vanaf steek {kk + 1}</button>
          </div>
          <p className="muted small">
            Alles tot vlak na steek {kk} blijft zoals het was: de gaten, de draden{attempt.ma ? ', de landmarks' : ''} en de tijd.
            Steek {kk + 1} en alles erna vervallen; je krijgt een nieuwe naald. Na afloop staat de vorige poging ernaast.
          </p>
          {attempt.ma ? (
            <>
              <div className="ok-field-row">
                <label className="ok-field small">
                  Wat als steek {kk + 1}
                  <select value={change} onChange={(e) => { setChange(e.target.value as StitchChange); setResult(null); }} aria-label="Kies een verandering">
                    {STITCH_CHANGES.map((c) => <option key={c} value={c}>{CHANGE_NL[c]}</option>)}
                  </select>
                </label>
                <button className="btn" onClick={() => setResult(whatIfStitch(attempt, kk, change))}>Berekenen</button>
              </div>
              <p className="muted small">
                Wat als speelt je eigen beweging van die steek opnieuw, verschoven of gekanteld, met alles ervoor gelijk. Het
                is een berekening van het model met placeholderwaarden, geen voorspelling voor een patiënt.
              </p>
              {result && result.k === kk && <WhatIfResult w={result} />}
            </>
          ) : (
            <p className="muted small">Wat als bij één steek is er voorlopig alleen voor de mitralisannulus (taak MA).</p>
          )}
        </>
      )}
    </section>
  );
}

const value = (v: number | null, unit: string) => (v === null ? '–' : `${nl(v, unit === 'n' ? 0 : unit === 'N' ? 2 : 1)} ${unit}`);

/** The earlier attempt next to the new one, after doing stitches again from stitch `from`. */
export function OkCompare({ prev, now, from }: { prev: Attempt; now: Attempt; from: number }) {
  const c = compareAttempts(prev, now, from);
  return (
    <section className="ok-compare" aria-label="Vergelijking met de vorige poging" data-testid="ok-compare">
      <h3>Vorige poging en nu (opnieuw vanaf steek {from + 1})</h3>
      <div className="ok-table-wrap">
        <table className="labtable ok-debrief">
          <thead><tr><th scope="col">Steek</th><th scope="col">Vorige poging</th><th scope="col">Nu</th></tr></thead>
          <tbody>{c.stitches.map((s) => (
            <tr key={s.k}><th scope="row">{s.k + 1}</th><td>{s.before ?? '–'}</td><td>{s.after ?? '–'}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="ok-table-wrap">
        <table className="labtable ok-debrief">
          <thead><tr><th scope="col">Maat</th><th scope="col">Vorige poging</th><th scope="col">Nu</th></tr></thead>
          <tbody>{c.metrics.map((m) => (
            <tr key={m.id} className={m.before !== m.after ? 'ok-changed' : undefined}><th scope="row">{m.label}</th><td className="tab">{value(m.before, m.unit)}</td><td className="tab">{value(m.after, m.unit)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="muted small">
        {from > 0 ? `De steken vóór steek ${from + 1} zijn in beide pogingen dezelfde. ` : ''}De taaktijd telt na het terugzetten
        verder vanaf {from > 0 ? `vlak na steek ${from}` : 'het eind van de ruisvloermeting'}, niet vanaf nul.
      </p>
    </section>
  );
}
