import { useState } from 'react';
import { MDO_LABEL, MDO_OPTIONS, rationaleQuality, rationaleRejectText, type MdoOption, type MdoRecord, type RationaleVerdict, type ScenarioRunner } from '@dsim/scenario';
import { llmEnabled, mdoKey, noteRejected, requestFromScenario, startFeedback } from '../feedback';
import { Modal } from './Dialogs';
import { fmt } from './format';

/**
 * Round 5b: the MDO at the bed. The team asks its question; you choose a decision from the same options as in every
 * case and justify it; the team decides with you on what it sees at the bed. The clock stands still meanwhile.
 */
export function MdoDialog({ runner, onDecide, onClose }: { runner: ScenarioRunner; onDecide: (choice: MdoOption, why: string) => void; onClose: () => void }) {
  const open = runner.mdoOpen;
  const [choice, setChoice] = useState<MdoOption | null>(null);
  const [why, setWhy] = useState('');
  const [result, setResult] = useState<MdoRecord | null>(null);
  // Round 18A: the team first checks it can follow the rationale. A rationale it cannot follow does not reach the
  // runner (nothing in the runlog); the meeting stays open and the clock stands still.
  const [rejected, setRejected] = useState<RationaleVerdict | null>(null);
  const shown = result ?? (open ? null : runner.mdos.at(-1) ?? null);
  const roles = (r: MdoRecord) => r.roles.map((x) => runner.team.find((m) => m.id === x)?.label ?? x).join(', ');
  const d = runner.display;
  const ventilated = runner.snap.vent.mode === 'mechanical';
  const submit = () => {
    if (!choice || !open) return;
    const id = open.id;
    const key = mdoKey.bed(runner.scenario.id, open.openedAt);
    const verdict = rationaleQuality(runner.scenario.mdo?.keys ?? [], why, MDO_OPTIONS.map((o) => MDO_LABEL[o]));
    if (verdict !== 'te_volgen') {
      setRejected(verdict);
      noteRejected(key, why);
      return;
    }
    setRejected(null);
    const question = open.question;
    onDecide(choice, why.trim());
    setResult(runner.mdos.find((m) => m.id === id) ?? null);
    // Round 18B: feedback is asked beside the simulation; it shows in the debrief, not here (it could reveal the case).
    void startFeedback(key, requestFromScenario(runner.scenario, question, choice, why.trim()));
  };
  const footer = shown
    ? <button className="btn primary big" onClick={onClose}>Terug naar de patiënt</button>
    : <button className="btn primary big" disabled={!choice} onClick={submit}>Voorleggen aan het team</button>;
  return (
    <Modal title="Overleg met het team (MDO)" onClose={onClose} wide footer={footer}>
      {open && !shown && (
        <>
          <p className="mdo-meet-who"><strong>Aan bed:</strong> {roles(open)}.</p>
          <p className="mdo-q"><strong>Vraag:</strong> {open.question}</p>
          <p className="muted small">
            Op de monitor nu: MAP {fmt(d.map)}, HF {fmt(d.hr)}{d.cvp !== null ? `, CVD ${fmt(d.cvp)}` : ''}{d.spo2 !== null ? `, saturatie ${fmt(d.spo2)} %` : ''}. De klok staat stil zolang het
            overleg loopt. Het team staat aan bed en ziet de patiënt; je onderbouwing staat later in de debrief.
          </p>
          <fieldset className="field">
            <legend>Jouw voorstel</legend>
            <div className="mdo-options" role="radiogroup" aria-label="Voorstel">
              {MDO_OPTIONS.map((o) => {
                const off = o === 'reintubatie' && ventilated;
                return (
                  <button key={o} role="radio" aria-checked={choice === o} disabled={off} className={`mdo-opt${choice === o ? ' on' : ''}`} onClick={() => { setChoice(o); setRejected(null); }}>
                    {MDO_LABEL[o]}{off ? ' (de patiënt is geïntubeerd)' : ''}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="mdo-why">
            <span>Onderbouwing: wat zie je bij de patiënt, wat heb je al gedaan, wat weeg je af?</span>
            <textarea rows={4} value={why} onChange={(e) => { setWhy(e.target.value); setRejected(null); }} placeholder="Bijvoorbeeld: welke waarden en bevindingen, welk effect had je behandeling, welke risico’s neem je?" />
          </label>
          {rejected && <p className="warn" role="alert" data-testid="mdo-niet-te-volgen">{rationaleRejectText(rejected, 'team')} De klok staat stil zolang het overleg loopt.</p>}
          {!choice && <p className="muted small">Kies een voorstel en schrijf een onderbouwing. Het team kijkt eerst of het je onderbouwing kan volgen.</p>}
        </>
      )}
      {shown && (
        <div className="mdo-result" aria-live="polite">
          <p className="mdo-q"><strong>Vraag:</strong> {shown.question}</p>
          {shown.choice && <p><strong>Jouw voorstel:</strong> {MDO_LABEL[shown.choice]}.</p>}
          <p className={shown.adopted ? 'ok' : 'warn'}>{shown.text}</p>
          {shown.executed && <p className="muted">{shown.executed}</p>}
          {shown.decision === null && shown.t !== null && <p className="muted small">Er is nu niets besloten; je kunt het team later opnieuw bijeenroepen.</p>}
          {shown.choice && <p className="muted small" data-testid="mdo-feedback-later">Feedback op je onderbouwing staat in de debrief{llmEnabled() ? ', ook die van het taalmodel' : ''}.</p>}
        </div>
      )}
      {!open && !shown && <p className="muted">Er loopt nu geen overleg.</p>}
    </Modal>
  );
}
