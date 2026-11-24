import { useState } from 'react';
import type { UnitProfile } from '@dsim/parameters';
import { INTERPRETATION_OPTIONS, type InterpretableTest, type LabResult } from '@dsim/physio-engine';
import type { RunnerAction, ScenarioRunner } from '@dsim/scenario';
import { Modal } from './Dialogs';
import { LabResultCard } from './Panels';

const GROUP_LABEL: Record<string, string> = { ritme: 'Ritme', lv: 'Linker ventrikel', vulling: 'Vulling', output: 'Output', svr: 'Vaatweerstand', scvo2: 'ScvO2' };

/** The learner's own reading of one result: one choice per group, any number of other findings, an optional note. */
export function InterpretDialog({ runner, lab, units, onAct, onClose }: { runner: ScenarioRunner; lab: LabResult; units: UnitProfile; onAct: (a: RunnerAction) => void; onClose: () => void }) {
  const test = lab.test as InterpretableTest;
  const options = INTERPRETATION_OPTIONS[test];
  const groups = [...new Set(options.filter((o) => o.group).map((o) => o.group as string))];
  const free = options.filter((o) => !o.group);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const answers = [...Object.values(picked).filter(Boolean), ...checked];
  const submit = () => {
    onAct({ type: 'interpret', labId: lab.id, answers, ...(note.trim() ? { note: note.trim() } : {}) });
    onClose();
  };
  return (
    <Modal
      title={`Interpretatie: ${lab.test === 'ecg' ? 'ECG' : lab.test === 'cxr' ? 'thoraxfoto' : lab.test === 'echo' ? 'echo' : 'uitslag'} van ${runner.clock(lab.sampledAt)}`}
      onClose={onClose}
      wide
      footer={
        <>
          <span className="muted small">De klok staat stil zolang dit venster open is.</span>
          <button className="btn" onClick={onClose}>Annuleren</button>
          <button className="btn primary" onClick={submit} disabled={answers.length === 0}>Interpretatie vastleggen</button>
        </>
      }
    >
      {/* A rhythm strip needs the full width to be read at about paper size; other results sit beside the choices. */}
      <div className={`interp-layout${lab.test === 'ecg' ? ' stack' : ''}`}>
        <div className="interp-result">
          <LabResultCard l={lab} runner={runner} units={units} large />
        </div>
        <div className="interp-options">
          <p className="muted small">Kies wat jij in deze uitslag ziet. Je lezing komt in het logboek; na de run vergelijkt de debrief haar met de toestand op het moment van afname.</p>
          {groups.map((g) => (
            <fieldset key={g} className="interp-group">
              <legend>{GROUP_LABEL[g] ?? g} <span className="muted small">(kies één)</span></legend>
              <label className="check">
                <input type="radio" name={`interp-${g}`} checked={!picked[g]} onChange={() => setPicked((p) => ({ ...p, [g]: '' }))} />
                <span className="muted">Niet beoordeeld</span>
              </label>
              {options.filter((o) => o.group === g).map((o) => (
                <label key={o.id} className="check">
                  <input type="radio" name={`interp-${g}`} checked={picked[g] === o.id} onChange={() => setPicked((p) => ({ ...p, [g]: o.id }))} />
                  {o.label}
                </label>
              ))}
            </fieldset>
          ))}
          {free.length > 0 && (
            <fieldset className="interp-group">
              <legend>{groups.length ? 'Verder' : 'Bevindingen'} <span className="muted small">(meer mogelijk)</span></legend>
              {free.map((o) => (
                <label key={o.id} className="check">
                  <input type="checkbox" checked={checked.includes(o.id)} onChange={(e) => setChecked((c) => (e.target.checked ? [...c, o.id] : c.filter((x) => x !== o.id)))} />
                  {o.label}
                </label>
              ))}
            </fieldset>
          )}
          <label className="interp-note">
            Toelichting (optioneel)
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </label>
        </div>
      </div>
    </Modal>
  );
}
