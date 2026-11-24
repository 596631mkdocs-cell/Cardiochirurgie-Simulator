import { useEffect, useRef, useState, type ReactNode } from 'react';
import { pumpRateMlH, type BolusDrugId, type FluidId, type InfusionDrugId, type LabTest, type O2Device } from '@dsim/physio-engine';
import { sbarQuality, type RunnerAction, type ScenarioRunner } from '@dsim/scenario';
import { Prov } from '../prov';
import { concText, DEVICE_LABEL, doseText, drugLabel, drugUnit, fmt, FLUID_LABEL, NOT_MODELLED_TESTS, TEST_LABEL } from './format';

export type DialogId = 'fluid' | 'med' | 'vent' | 'test' | 'call' | 'decision' | 'rhythm' | 'pacing' | 'proc';

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // The parent re-renders several times per second (running simulation); keep the latest onClose in a
  // ref so focus is set once on open and never pulled away while the user types.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.modal-x)');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, []);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn modal-x" onClick={onClose} aria-label="Sluiten">Sluiten</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

function Chips<T extends string | number>({ value, options, onChange, label, format }: { value: T; options: T[]; onChange: (v: T) => void; label: string; format?: (v: T) => string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o)} type="button" role="radio" aria-checked={value === o} className={value === o ? 'chip on' : 'chip'} onClick={() => onChange(o)}>
          {format ? format(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

interface DlgProps {
  runner: ScenarioRunner;
  onAct: (a: RunnerAction) => void;
  onClose: () => void;
}

export function FluidDialog({ runner, onAct, onClose }: DlgProps) {
  const s = runner.scenario;
  const w = runner.weightKg;
  const fp = runner.patient.p.fluid;
  const adult = w >= 40;
  const presets = adult ? [250, 500, 1000] : [fp.presetMlKg / 2, fp.presetMlKg, fp.presetMlKg * 2].map((x) => Math.round(x * w));
  const [fluid, setFluid] = useState<FluidId>(s.available_actions.fluids[0] ?? 'kristalloid');
  const [ml, setMl] = useState<number>(presets[1] as number);
  const [min, setMin] = useState(10);
  const perKg = ml / w;
  const tooMuch = perKg > fp.maxWarnMlKg;
  const [confirm, setConfirm] = useState(false);
  const give = () => {
    if (tooMuch && !confirm) { setConfirm(true); return; }
    onAct({ type: 'fluid_bolus', fluid, volumeMl: ml, durationS: min * 60 });
    onClose();
  };
  return (
    <Modal title="Vocht en bloed" onClose={onClose} footer={<button className="btn primary big" onClick={give} disabled={!(ml > 0)}>{confirm ? 'Toch toedienen' : 'Toedienen'}</button>}>
      <fieldset className="field">
        <legend>Product</legend>
        <Chips value={fluid} options={s.available_actions.fluids} onChange={setFluid} label="Product" format={(f) => FLUID_LABEL[f]} />
      </fieldset>
      <fieldset className="field">
        <legend>Volume</legend>
        <Chips value={ml} options={presets} onChange={(v) => { setMl(v); setConfirm(false); }} label="Volume" format={(v) => (adult ? `${v} mL` : `${fmt(v / w, 0)} mL/kg (${v} mL)`)} />
        <label className="inline-input">
          Ander volume
          <input type="number" min={1} step={adult ? 50 : 5} value={ml} onChange={(e) => { setMl(Number(e.target.value)); setConfirm(false); }} aria-label="Volume in mL" />
          mL = <strong className="tab">{fmt(perKg, 1)} mL/kg</strong>
        </label>
      </fieldset>
      <fieldset className="field">
        <legend>Inloopduur</legend>
        <Chips value={min} options={[5, 10, 15, 30]} onChange={setMin} label="Inloopduur" format={(m) => `${m} min`} />
      </fieldset>
      <p className="muted small">Een bolus verhoogt het stressed volume; een deel verdwijnt naar het interstitium <Prov ids={[`fluid.${fluid}.f_loss`, `fluid.${fluid}.tau`]} label="verdeling vochtbolus"><span /></Prov>. Gewicht {fmt(w)} kg.</p>
      {tooMuch && <p className="warn" role="alert">Meer dan {fmt(fp.maxWarnMlKg)} mL/kg in één bolus <Prov ids={['fluid.max_warn_ml_per_kg']} label="waarschuwingsgrens bolus"><span /></Prov>. Controleer volume en gewicht.</p>}
    </Modal>
  );
}

function DoseRow({ runner, drug, kind, onAct }: { runner: ScenarioRunner; drug: InfusionDrugId | BolusDrugId; kind: 'infusion' | 'bolus'; onAct: (a: RunnerAction) => void }) {
  const p = runner.patient.p.drugs[drug];
  const current = kind === 'infusion' ? runner.snap.infusions[drug] ?? 0 : 0;
  const [dose, setDose] = useState<string>(kind === 'infusion' ? doseText(current) : doseText(p.doseLow));
  const [armed, setArmed] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const val = Number(String(dose).replace(',', '.'));
  const valid = Number.isFinite(val) && val >= 0 && (kind === 'infusion' || val > 0);
  const warn = valid && val > p.doseWarn;
  const tenfold = valid && val >= 10 * p.doseHigh;
  const rate = kind === 'infusion' && valid ? pumpRateMlH(drug, val, runner.weightKg, p.conc) : null;
  const apply = () => {
    if (!valid) return;
    if (warn && !armed) { setArmed(true); return; }
    onAct(kind === 'infusion' ? { type: 'infusion_set', drug: drug as InfusionDrugId, dose: val } : { type: 'drug_bolus', drug: drug as BolusDrugId, dose: val });
    setArmed(false);
    setDone(kind === 'infusion' ? (val > 0 ? `ingesteld op ${doseText(val)}` : 'gestopt') : 'gegeven');
  };
  return (
    <tr className={warn ? 'warnrow' : undefined}>
      <th scope="row">
        {drugLabel(drug)}
        <div className="muted small">{kind === 'infusion' ? `${concText(drug, p.conc)} · ` : ''}gebruikelijk <Prov ids={[`drug.${drug}.dose_low`, `drug.${drug}.dose_high`, `drug.${drug}.dose_warn`]} label={`doseringsbereik ${drugLabel(drug)}`}>{doseText(p.doseLow)} – {doseText(p.doseHigh)}</Prov> {drugUnit(drug)}</div>
      </th>
      <td className="tab">{kind === 'infusion' ? (current > 0 ? `${doseText(current)}` : 'uit') : ''}</td>
      <td>
        <label className="dose-input">
          <input type="text" inputMode="decimal" value={dose} onChange={(e) => { setDose(e.target.value); setArmed(false); setDone(null); }} aria-label={`Nieuwe dosis ${drugLabel(drug)} in ${drugUnit(drug)}`} />
          <span className="unit">{drugUnit(drug)}</span>
          {rate !== null && <span className="muted small tab">= {fmt(rate, rate < 10 ? 1 : 0)} mL/u</span>}
          {kind === 'bolus' && valid && <span className="muted small tab">= {doseText(val * runner.weightKg)} {drugUnit(drug).replace('/kg', '')} totaal</span>}
        </label>
        {tenfold && <div className="warn small" role="alert">≥ 10× de gebruikelijke maximale dosis: mogelijk een tienvoudige fout.</div>}
        {warn && !tenfold && <div className="warn small" role="alert">Boven de waarschuwingsgrens ({doseText(p.doseWarn)}).</div>}
        {done && <div className="ok small" aria-live="polite">{done}</div>}
      </td>
      <td>
        <button className={`btn${armed ? ' danger' : ''}`} onClick={apply} disabled={!valid}>{armed ? 'Toch geven' : kind === 'infusion' ? 'Instellen' : 'Geven'}</button>
        {kind === 'infusion' && current > 0 && <button className="btn ghost" onClick={() => { onAct({ type: 'infusion_set', drug: drug as InfusionDrugId, dose: 0 }); setDone('gestopt'); }}>Stop</button>}
      </td>
    </tr>
  );
}

export function MedDialog({ runner, onAct, onClose }: DlgProps) {
  const a = runner.scenario.available_actions;
  const inf = a.infusions.filter((d) => d !== 'ino');
  return (
    <Modal title="Medicatie" onClose={onClose} wide footer={<button className="btn big" onClick={onClose}>Klaar</button>}>
      <p className="muted small">Doseringen per kg lichaamsgewicht ({fmt(runner.weightKg)} kg). Pompsnelheid volgt uit de concentratie. Alle bereiken zijn placeholders.</p>
      <table className="dose-table">
        <thead><tr><th scope="col">Continu</th><th scope="col">Nu</th><th scope="col">Nieuwe dosis</th><th scope="col"><span className="sr-only">Actie</span></th></tr></thead>
        <tbody>{inf.map((d) => <DoseRow key={d} runner={runner} drug={d} kind="infusion" onAct={onAct} />)}</tbody>
      </table>
      {a.boluses.length > 0 && (
        <table className="dose-table">
          <thead><tr><th scope="col">Bolus</th><th scope="col" /><th scope="col">Dosis</th><th scope="col"><span className="sr-only">Actie</span></th></tr></thead>
          <tbody>{a.boluses.map((d) => <DoseRow key={d} runner={runner} drug={d} kind="bolus" onAct={onAct} />)}</tbody>
        </table>
      )}
      <p className="muted small">Defibrillatie, cardioversie en pacing vind je onder “Ritme en reanimatie”. Kalium en magnesium zijn niet gemodelleerd.</p>
    </Modal>
  );
}

const FIO2 = [0.21, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0];
const NO_PPM = [0, 5, 10, 20, 40];

export function VentDialog({ runner, onAct, onClose }: DlgProps) {
  const v = runner.snap.vent;
  const a = runner.scenario.available_actions;
  const w = runner.weightKg;
  const ino = runner.snap.infusions.ino ?? 0;
  const inoAllowed = a.infusions.includes('ino');
  const [fio2, setFio2] = useState(v.fio2);
  const [peep, setPeep] = useState(v.peep);
  const [rr, setRr] = useState(v.mode === 'mechanical' ? v.rr : 0);
  const [vt, setVt] = useState(v.mode === 'mechanical' ? v.vtMl : 0);
  const [no, setNo] = useState(ino);
  const [device, setDevice] = useState<O2Device>(v.mode === 'spontaneous' ? v.device : 'geen');
  const [flow, setFlow] = useState(v.mode === 'spontaneous' ? (v.flowLpm || (v.device === 'highflow' ? 40 : 2)) : 2);
  const [msg, setMsg] = useState<string | null>(null);
  const applyMech = () => {
    if (v.mode !== 'mechanical') return;
    const act: { type: 'vent_set'; fio2?: number; peep?: number; rr?: number; vtMl?: number } = { type: 'vent_set' };
    if (Math.abs(fio2 - v.fio2) > 1e-9) act.fio2 = fio2;
    if (peep !== v.peep) act.peep = peep;
    if (rr !== v.rr) act.rr = rr;
    if (vt !== v.vtMl) act.vtMl = vt;
    if (Object.keys(act).length > 1) onAct(act);
    if (inoAllowed && no !== ino) onAct({ type: 'infusion_set', drug: 'ino', dose: no });
    onClose();
  };
  const applySpont = () => {
    const act: { type: 'o2_device'; device: O2Device; flowLpm?: number; fio2?: number; peep?: number } = { type: 'o2_device', device };
    if (device === 'neusbril') act.flowLpm = flow;
    if (device === 'highflow') { act.flowLpm = flow; act.fio2 = fio2; }
    if (device === 'cpap') { act.fio2 = fio2; act.peep = peep; }
    onAct(act);
    onClose();
  };
  const proc = (
    <div className="proc">
      {a.procedures.includes('suction') && <button className="btn" onClick={() => { onAct({ type: 'suction' }); setMsg('Tube uitgezogen.'); }}>Tube uitzuigen</button>}
      {a.procedures.includes('physio') && <button className="btn" onClick={() => { onAct({ type: 'physio' }); setMsg('Fysiotherapie en mobilisatie gestart.'); }}>Fysiotherapie en mobilisatie</button>}
      {a.procedures.includes('intubate') && v.mode === 'spontaneous' && <button className="btn danger" onClick={() => { onAct({ type: 'reintubate' }); onClose(); }}>Reïntuberen</button>}
      {msg && <span className="ok small" aria-live="polite">{msg}</span>}
    </div>
  );
  if (v.mode === 'spontaneous') {
    return (
      <Modal title="Ademhaling en zuurstof" onClose={onClose} footer={<button className="btn primary big" onClick={applySpont}>Toepassen</button>}>
        <fieldset className="field">
          <legend>Zuurstofsysteem</legend>
          <Chips value={device} options={['geen', ...a.o2_devices] as O2Device[]} onChange={setDevice} label="Zuurstofsysteem" format={(d) => DEVICE_LABEL[d]} />
        </fieldset>
        {(device === 'neusbril' || device === 'highflow') && (
          <fieldset className="field"><legend>Flow</legend>
            <Chips value={flow} options={device === 'neusbril' ? [1, 2, 3, 4, 6] : [20, 30, 40, 50, 60]} onChange={setFlow} label="Flow" format={(f) => `${f} L/min`} />
          </fieldset>
        )}
        {(device === 'highflow' || device === 'cpap') && (
          <fieldset className="field"><legend>FiO2</legend><Chips value={fio2} options={FIO2} onChange={setFio2} label="FiO2" format={(f) => fmt(f, 2)} /></fieldset>
        )}
        {device === 'cpap' && (
          <fieldset className="field"><legend>CPAP-druk (cmH2O)</legend><Chips value={peep} options={[5, 6, 8, 10, 12]} onChange={setPeep} label="CPAP-druk" /></fieldset>
        )}
        {device === 'masker' && <p className="muted small">Masker met vaste FiO2 <Prov ids={['o2dev.mask_fio2']} label="FiO2 masker"><span /></Prov>.</p>}
        {proc}
      </Modal>
    );
  }
  return (
    <Modal title="Beademing" onClose={onClose} footer={<button className="btn primary big" onClick={applyMech}>Instellingen toepassen</button>}>
      <fieldset className="field"><legend>FiO2 (nu {fmt(v.fio2, 2)})</legend><Chips value={fio2} options={FIO2} onChange={setFio2} label="FiO2" format={(f) => fmt(f, 2)} /></fieldset>
      <div className="field-grid">
        <label>PEEP cmH2O<input type="number" min={0} max={20} value={peep} onChange={(e) => setPeep(Number(e.target.value))} /></label>
        <label>Frequentie /min<input type="number" min={4} max={80} value={rr} onChange={(e) => setRr(Number(e.target.value))} /></label>
        <label>Teugvolume mL<input type="number" min={10} max={1200} step={w >= 40 ? 10 : 2} value={vt} onChange={(e) => setVt(Number(e.target.value))} /><span className="muted small tab">{fmt(vt / w, 1)} mL/kg</span></label>
      </div>
      {inoAllowed && (
        <fieldset className="field"><legend>Stikstofmonoxide (iNO), nu {fmt(ino)} ppm</legend>
          <Chips value={no} options={NO_PPM} onChange={setNo} label="iNO ppm" format={(x) => `${x} ppm`} />
          {ino > 0 && no === 0 && <p className="warn small" role="alert">Abrupt stoppen kan een rebound van de PVR geven <Prov ids={['drug.ino.rebound_gain', 'drug.ino.tau_adapt']} label="iNO-rebound"><span /></Prov>.</p>}
        </fieldset>
      )}
      {proc}
    </Modal>
  );
}

export function TestDialog({ runner, onAct, onClose }: DlgProps) {
  const tests = runner.scenario.available_actions.tests;
  const [sel, setSel] = useState<LabTest[]>([]);
  const delay = runner.mp.lab.delay;
  const toggle = (t: LabTest) => setSel((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
  return (
    <Modal title="Onderzoek aanvragen" onClose={onClose} footer={<button className="btn primary big" disabled={!sel.length} onClick={() => { sel.forEach((t) => onAct({ type: 'lab_request', test: t })); onClose(); }}>Aanvragen ({sel.length})</button>}>
      <ul className="checklist">
        {tests.map((t) => (
          <li key={t}>
            <label className="check">
              <input type="checkbox" checked={sel.includes(t)} onChange={() => toggle(t)} />
              <span>{TEST_LABEL[t]}</span>
              <span className="muted small">{delay[t] > 0 ? <>uitslag na ca. <Prov ids={[`lab.delay_${t}`]} label={`vertraging ${TEST_LABEL[t]}`}>{fmt(delay[t] / 60)} min</Prov></> : 'direct'}{t === 'co' ? (runner.patient.population === 'volwassene' ? ' · thermodilutie' : ' · schatting') : ''}</span>
            </label>
          </li>
        ))}
        {NOT_MODELLED_TESTS.map((t) => (
          <li key={t} className="disabled">
            <label className="check"><input type="checkbox" disabled /><span>{t}</span><span className="muted small">niet gemodelleerd in deze versie</span></label>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export function CallDialog({ runner, onAct, onClose }: DlgProps) {
  const calls = runner.scenario.available_actions.calls;
  const [who, setWho] = useState(calls[0]?.id ?? '');
  const [sbar, setSbar] = useState({ s: '', b: '', a: '', r: '' });
  const [come, setCome] = useState(false);
  const q = sbarQuality(sbar);
  const F: [keyof typeof sbar, string, string][] = [
    ['s', 'Situatie', 'Wat is er nu aan de hand?'],
    ['b', 'Achtergrond', 'Patiënt, ingreep, beloop'],
    ['a', 'Beoordeling', 'Wat denk je dat er speelt?'],
    ['r', 'Verzoek', 'Wat vraag je van de ander?'],
  ];
  return (
    <Modal title="Collega bellen (SBAR)" onClose={onClose} wide footer={<button className="btn primary big" disabled={!who} onClick={() => { onAct({ type: 'call', who, sbar, come }); onClose(); }}>Bellen{q.complete ? '' : ' (SBAR onvolledig)'}</button>}>
      <fieldset className="field"><legend>Wie bel je?</legend>
        <Chips value={who} options={calls.map((c) => c.id)} onChange={setWho} label="Collega" format={(id) => calls.find((c) => c.id === id)?.label ?? id} />
      </fieldset>
      <div className="sbar">
        {F.map(([k, l, ph]) => (
          <label key={k}>
            <span><strong>{l[0]}</strong>{l.slice(1)}</span>
            <textarea rows={2} placeholder={ph} value={sbar[k]} onChange={(e) => setSbar({ ...sbar, [k]: e.target.value })} />
          </label>
        ))}
      </div>
      <label className="check"><input type="checkbox" checked={come} onChange={(e) => setCome(e.target.checked)} /><span>Vraag om aan bed te komen</span></label>
      <p className="muted small">
        Je collega neemt na <Prov ids={['team.phone_answer_s']} label="tijd tot antwoord">{fmt(runner.params.values['team.phone_answer_s'] ?? 0)} s</Prov> op en antwoordt op wat jij vertelt en wat er nu te zien is.
        Bij een onvolledige SBAR ({q.complete ? 'nu volledig' : `nog leeg of te summier: ${q.missing.join(', ')}`}) volgt een wedervraag in plaats van advies.
        Bij een circulatiestilstand: gebruik het reanimatiesein bovenin. De klok staat stil zolang dit venster open is: typen duurt langer dan spreken.
      </p>
    </Modal>
  );
}

export function DecisionDialog({ runner, onAct, onClose }: DlgProps) {
  const ds = runner.scenario.available_actions.decisions;
  const [armed, setArmed] = useState<string | null>(null);
  return (
    <Modal title="Heroperatie of mechanische ondersteuning" onClose={onClose} footer={<button className="btn big" onClick={onClose}>Annuleren</button>}>
      <p className="muted small">Een besluit kost tijd: team, OK en perfusie moeten beschikbaar zijn. In R1a is dit een keuze met een gescripte reactie, geen gesimuleerde ingreep.</p>
      <ul className="decisions">
        {ds.map((d) => (
          <li key={d.id}>
            <span>{d.label}</span>
            <button className={`btn${armed === d.id ? ' danger' : ''}`} onClick={() => { if (armed !== d.id) { setArmed(d.id); return; } onAct({ type: 'decision', what: d.id }); onClose(); }}>{armed === d.id ? 'Bevestigen' : 'Kiezen'}</button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}


// ---------------------------------------------------------------------------------------------
// Run 2: rhythm and resuscitation, pacing, procedures and mechanical support.

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Defibrillator, chest compressions, rhythm check and stopping a resuscitation. */
export function RhythmDialog({ runner, onAct, onClose }: DlgProps) {
  const adv = runner.patient.p.adv;
  const w = runner.weightKg;
  const adult = runner.patient.population === 'volwassene' || runner.patient.population === 'adolescent';
  const energies = adult
    ? [adv.rhythm.shockMinJAdult, adv.devices.defibAdultJDefault, adv.devices.defibAdultJMax]
    : [0.5, 1, 2].map((f) => Math.max(1, Math.round(f * adv.rhythm.shockJPerKg * w)));
  const [joules, setJoules] = useState<number>(energies[adult ? 1 : 1] as number);
  const [sync, setSync] = useState(false);
  const [armed, setArmed] = useState(false);
  const [stopArmed, setStopArmed] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const ar = runner.snap.arrestInfo;
  const cpr = runner.snap.cpr;
  const ad = runner.patient.p.drugs.adrenaline_bolus;
  const am = runner.patient.p.drugs.amiodaron;
  const shock = () => {
    if (!armed) { setArmed(true); return; }
    onAct({ type: 'defibrillate', joules, sync });
    setArmed(false);
    setMsg(`${sync ? 'Gesynchroniseerde schok' : 'Schok'} van ${joules} J gegeven. Beoordeel ritme en output.`);
  };
  return (
    <Modal title="Ritme en reanimatie" onClose={onClose} wide footer={<button className="btn big" onClick={onClose}>Klaar</button>}>
      {ar.active && (
        <p className="resus-state" role="status">
          Circulatiestilstand sinds {mmss(runner.t - ar.since)} · compressies {cpr ? 'lopen' : 'niet gestart'} · {ar.shocks} {ar.shocks === 1 ? 'schok' : 'schokken'}
        </p>
      )}
      <fieldset className="field">
        <legend>Defibrillator</legend>
        <Chips value={joules} options={energies} onChange={(v) => { setJoules(v); setArmed(false); }} label="Energie" format={(j) => (adult ? `${j} J` : `${j} J (${fmt(j / w, 1)} J/kg)`)} />
        <label className="check sync">
          <input type="checkbox" checked={sync} onChange={(e) => { setSync(e.target.checked); setArmed(false); }} />
          <span><strong>SYNC</strong> · gesynchroniseerd op de R-top (cardioversie van een georganiseerd ritme)</span>
        </label>
        <p className="muted small">
          <Prov ids={adult ? ['rhythm.shock_min_j_adult', 'defib.adult_j_default', 'defib.adult_j_max'] : ['rhythm.shock_j_per_kg']} label="schokenergie">Energie volgens ERC 2025</Prov>; het slagingspercentage van een schok is een <Prov ids={['rhythm.vf_shock_p0', 'rhythm.vf_shock_decay_min', 'rhythm.af_cv_success']} label="kans op succes van een schok">modelaanname</Prov>.
        </p>
        <button className={`btn big ${armed ? 'danger' : 'primary'}`} onClick={shock}>{armed ? 'Iedereen los? Schok geven' : sync ? 'Laden voor cardioversie' : 'Laden voor defibrillatie'}</button>
        {armed && <button className="btn ghost" onClick={() => setArmed(false)}>Ontladen</button>}
      </fieldset>
      <fieldset className="field">
        <legend>Borstcompressies en controle</legend>
        <div className="proc">
          {cpr
            ? <button className="btn danger" onClick={() => { onAct({ type: 'cpr', on: false }); setMsg('Compressies gestopt.'); }}>Compressies stoppen</button>
            : <button className="btn primary" onClick={() => { onAct({ type: 'cpr', on: true }); setMsg('Compressies gestart (30:2 of continu bij beademde patiënt).'); }}>Compressies starten</button>}
          <button className="btn" onClick={() => { onAct({ type: 'rhythm_check' }); setMsg('Ritme- en pulscontrole: kijk naar het ECG en de arteriële curve.'); }}>Ritme- en pulscontrole</button>
          {ar.active && (
            <button className={`btn${stopArmed ? ' danger' : ''}`} onClick={() => { if (!stopArmed) { setStopArmed(true); return; } onAct({ type: 'stop_resus' }); onClose(); }}>
              {stopArmed ? 'Bevestig: reanimatie staken' : 'Reanimatie staken'}
            </button>
          )}
        </div>
        <p className="muted small">Na hartchirurgie bij gemonitord VF eerst tot drie schokken, daarna compressies; bij een open borstkas interne massage (ERC-SC 2025).</p>
      </fieldset>
      <fieldset className="field">
        <legend>Medicatie bij reanimatie</legend>
        <div className="proc">
          <button className="btn" onClick={() => { onAct({ type: 'drug_bolus', drug: 'adrenaline_bolus', dose: ad.doseLow }); setMsg(`Adrenaline ${doseText(ad.doseLow * w)} µg gegeven.`); }}>Adrenaline lage dosis ({doseText(ad.doseLow)} µg/kg = {doseText(ad.doseLow * w)} µg)</button>
          <button className="btn" onClick={() => { onAct({ type: 'drug_bolus', drug: 'adrenaline_bolus', dose: ad.doseHigh }); setMsg(`Adrenaline ${doseText(ad.doseHigh * w)} µg gegeven.`); }}>Adrenaline standaard ({doseText(ad.doseHigh)} µg/kg = {doseText(ad.doseHigh * w)} µg)</button>
          <button className="btn" onClick={() => { onAct({ type: 'drug_bolus', drug: 'amiodaron', dose: am.doseHigh }); setMsg(`Amiodaron ${doseText(am.doseHigh * w)} mg gegeven.`); }}>Amiodaron {doseText(am.doseHigh)} mg/kg = {doseText(am.doseHigh * w)} mg</button>
        </div>
        <p className="muted small">Doseringen uit het <Prov ids={['drug.adrenaline_bolus.dose_low', 'drug.adrenaline_bolus.dose_high', 'drug.amiodaron.dose_high']} label="reanimatiemedicatie">register</Prov>; andere doses via Medicatie.</p>
      </fieldset>
      {msg && <p className="ok small" aria-live="polite">{msg}</p>}
    </Modal>
  );
}

/** Temporary epicardial pacing via the wires placed at surgery. */
export function PacingDialog({ runner, onAct, onClose }: DlgProps) {
  const sp = runner.snap.support;
  const hr0 = runner.patient.p.hemo.hr0;
  const base = Math.round(hr0 / 10) * 10;
  const rates = [base - 20, base, base + 20, base + 40].filter((r) => r > 30);
  const [mode, setMode] = useState(sp.pacing.mode);
  const [rate, setRate] = useState(sp.pacing.rate > 0 ? sp.pacing.rate : base);
  const [maxOut, setMaxOut] = useState(sp.pacing.maxOutput);
  if (!sp.wires) {
    return (
      <Modal title="Pacing" onClose={onClose}>
        <p>Deze patiënt heeft geen epicardiale pacedraden. Transcutaan pacen is in deze versie niet gemodelleerd.</p>
      </Modal>
    );
  }
  return (
    <Modal title="Tijdelijke pacemaker (epicardiale draden)" onClose={onClose} footer={<button className="btn primary big" onClick={() => { onAct({ type: 'pacing_set', mode, rate, maxOutput: maxOut }); onClose(); }}>Instellen</button>}>
      <p className="muted small">Nu: {sp.pacing.mode === 'uit' ? 'uit (stand-by)' : `${sp.pacing.mode} ${sp.pacing.rate}/min${sp.pacing.maxOutput ? ', maximale output' : ''}`}.</p>
      <fieldset className="field">
        <legend>Modus</legend>
        <Chips value={mode} options={['uit', 'AAI', 'VVI', 'DDD'] as const as unknown as ('uit' | 'AAI' | 'VVI' | 'DDD')[]} onChange={setMode} label="Pacingmodus" format={(m) => (m === 'uit' ? 'Uit' : m)} />
        <p className="muted small">AAI: alleen boezem · VVI: alleen kamer · DDD: boezem en kamer, AV-synchroon.</p>
      </fieldset>
      <fieldset className="field">
        <legend>Frequentie</legend>
        <Chips value={rate} options={rates} onChange={setRate} label="Frequentie" format={(r) => `${r}/min`} />
        <label className="inline-input">Andere frequentie <input type="number" min={30} max={250} value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Pacingfrequentie" /> /min</label>
      </fieldset>
      <label className="check"><input type="checkbox" checked={maxOut} onChange={(e) => setMaxOut(e.target.checked)} /> Maximale output (bij asystolie of extreme bradycardie)</label>
      <p className="muted small">Drempels, sensing en verlies van capture zijn niet gemodelleerd: de pacemaker vangt altijd.</p>
    </Modal>
  );
}

/** Surgical procedures and mechanical support. */
export function ProcDialog({ runner, onAct, onClose }: DlgProps) {
  const a = runner.scenario.available_actions.procedures;
  const sp = runner.snap.support;
  const adv = runner.patient.p.adv;
  const w = runner.weightKg;
  const adult = runner.patient.population === 'volwassene' || runner.patient.population === 'adolescent';
  const flow0 = Math.round(((adv.devices.ecmoFlowMlKgMin * w) / 1000) * 10) / 10;
  const [flow, setFlow] = useState(sp.ecmoTarget > 0 ? sp.ecmoTarget : flow0);
  const [armed, setArmed] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [temp, setTemp] = useState(37);
  const confirm = (id: string, fn: () => void, text: string) => {
    if (armed !== id) { setArmed(id); return; }
    fn();
    setArmed(null);
    setMsg(text);
  };
  return (
    <Modal title="Procedures en ondersteuning" onClose={onClose} wide footer={<button className="btn big" onClick={onClose}>Klaar</button>}>
      {(a.includes('drain_strip') || a.includes('reexploration') || a.includes('resternotomy')) && (
        <fieldset className="field">
          <legend>Drains en heropening</legend>
          <div className="proc">
            {a.includes('drain_strip') && <button className="btn" onClick={() => { onAct({ type: 'drain_strip' }); setMsg('Drains gecontroleerd en vrijgemaakt.'); }}>Drains controleren en vrijmaken</button>}
            {a.includes('reexploration') && (
              <button className={`btn${armed === 'reexpl' ? ' danger' : ''}`} disabled={sp.controlAt !== null} onClick={() => confirm('reexpl', () => onAct({ type: 'reexploration' }), 'Re-exploratie aangevraagd: de OK wordt klaargezet.')}>
                {sp.controlAt !== null ? 'Re-exploratie loopt' : armed === 'reexpl' ? 'Bevestig re-exploratie op de OK' : 'Re-exploratie op de OK'}
              </button>
            )}
            {a.includes('resternotomy') && sp.sternotomy && (
              <button className={`btn${armed === 'restern' ? ' danger' : ''}`} disabled={sp.chestOpen || sp.resternotomyAt !== null} onClick={() => confirm('restern', () => onAct({ type: 'resternotomy' }), 'Resternotomie op de IC: set open, chirurg opent de borstkas.')}>
                {sp.chestOpen ? 'Borstkas is open' : sp.resternotomyAt !== null ? 'Resternotomie bezig' : armed === 'restern' ? 'Bevestig resternotomie op de IC' : 'Resternotomie op de IC'}
              </button>
            )}
          </div>
          <p className="muted small">
            Re-exploratie: na <Prov ids={['reexpl.open_s']} label="tijd tot geopende borstkas">transport en openen</Prov> is het pericard ontlast; de bloeding is na <Prov ids={['reexpl.duration_s']} label="duur re-exploratie">de ingreep</Prov> gestopt. Resternotomie op de IC alleen bij een (dreigende) circulatiestilstand; binnen 5 minuten (ERC-SC 2025) <Prov ids={['resternotomy.duration_s']} label="duur resternotomie"><span /></Prov>.
          </p>
        </fieldset>
      )}
      {(a.includes('ecmo') || a.includes('iabp')) && (
        <fieldset className="field">
          <legend>Mechanische ondersteuning</legend>
          {a.includes('ecmo') && (
            <div className="proc">
              <span>VA-ECMO</span>
              <Chips value={flow} options={[0.5, 0.75, 1].map((f) => Math.round(flow0 * f * 10) / 10)} onChange={setFlow} label="ECMO-flow" format={(f) => `${fmt(f, 1)} L/min`} />
              {sp.ecmoTarget > 0
                ? <button className="btn" onClick={() => { onAct({ type: 'ecmo', flowLpm: 0 }); setMsg('ECMO-flow afgebouwd.'); }}>ECMO afbouwen</button>
                : <button className={`btn${armed === 'ecmo' ? ' danger' : ''}`} onClick={() => confirm('ecmo', () => onAct({ type: 'ecmo', flowLpm: flow }), 'ECMO-team opgeroepen; canulatie volgt.')}>{armed === 'ecmo' ? 'Bevestig: ECMO-team oproepen' : 'ECMO starten'}</button>}
              {sp.ecmoTarget > 0 && <button className="btn" onClick={() => { onAct({ type: 'ecmo', flowLpm: flow }); setMsg(`ECMO-flow naar ${fmt(flow, 1)} L/min.`); }}>Flow aanpassen</button>}
            </div>
          )}
          {a.includes('ecmo') && <p className="muted small">Opzet duurt <Prov ids={['ecmo.setup_s', 'ecmo.ecpr_setup_s']} label="tijd tot ECMO-flow">tientallen minuten</Prov> (tijdens een reanimatie korter); flow {sp.ecmoFlow > 0 ? `nu ${fmt(sp.ecmoFlow, 1)} L/min` : 'nog niet'}.</p>}
          {a.includes('iabp') && adult && (
            <div className="proc">
              <span>Intra-aortale ballonpomp</span>
              <button className="btn" onClick={() => { onAct({ type: 'iabp', on: !sp.iabp }); setMsg(sp.iabp ? 'IABP gestopt.' : 'IABP 1:1 gestart.'); }}>{sp.iabp ? 'IABP stoppen' : 'IABP starten'}</button>
            </div>
          )}
        </fieldset>
      )}
      {a.includes('cooling') && (
        <fieldset className="field">
          <legend>Temperatuur</legend>
          <Chips value={temp} options={[34, 35, 36, 37]} onChange={setTemp} label="Doeltemperatuur" format={(t) => `${t} °C`} />
          <button className="btn" onClick={() => { onAct({ type: 'cooling', targetC: temp }); setMsg(`Doeltemperatuur ${temp} °C ingesteld.`); }}>Instellen</button>
        </fieldset>
      )}
      {a.length === 0 && <p className="muted">In dit scenario zijn geen procedures beschikbaar.</p>}
      {msg && <p className="ok small" aria-live="polite">{msg}</p>}
    </Modal>
  );
}
