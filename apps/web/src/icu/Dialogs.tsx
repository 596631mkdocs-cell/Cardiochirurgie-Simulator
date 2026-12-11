import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { type LabTest, type O2Device } from '@dsim/physio-engine';
import { heardList, heardRequest, heardValues, MODEL_LIMITS, sbarQuality, shockEnergies, type RunnerAction, type ScenarioRunner } from '@dsim/scenario';
import { Prov } from '../prov';
import { dddLimits } from './pacing';
import { DEVICE_LABEL, doseText, fmt, NOT_MODELLED_TESTS, TEST_LABEL } from './format';

export type DialogId = 'rx' | 'vent' | 'test' | 'call' | 'rhythm' | 'pacing' | 'proc' | 'mdo';

/**
 * UI round U3 (proposal B): on the ICU screen an action opens as a panel beside the monitor, not as a modal over it.
 * Inside this context a Modal renders docked: same title, content and buttons, no backdrop, the monitor stays in view.
 */
export const DockContext = createContext(false);

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const docked = useContext(DockContext);
  const ref = useRef<HTMLDivElement>(null);
  // The parent re-renders several times per second (running simulation); keep the latest onClose in a
  // ref so focus is set once on open and never pulled away while the user types.
  const close = useRef(onClose);
  close.current = onClose;
  const dockedRef = useRef(docked);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.modal-x)');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      // A docked panel closes on Escape only when the focus is in it (a modal on top keeps its own Escape).
      if (e.key === 'Escape' && (!dockedRef.current || ref.current?.contains(document.activeElement))) close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, []);
  if (docked) {
    return (
      <div className="modal dock" role="dialog" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn modal-x" onClick={onClose} aria-label="Sluiten">Sluiten</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    );
  }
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
  /** Round 15.1: the ICU is a task in a shift (decision 1a: no MDO at the bed there). */
  inDienst?: boolean;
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
      {a.procedures.includes('suction') && v.mode === 'mechanical' && <button className="btn" onClick={() => { onAct({ type: 'suction' }); setMsg('Tube uitgezogen.'); }}>Tube uitzuigen</button>}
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
        <p className="muted small">De verpleegkundige brengt het aan: ca. <Prov ids={['order.delay_oxygen_s']} label="tijd tot zuurstofsysteem">{fmt(runner.mp.order.oxygen / 60, 0)} min</Prov> na de opdracht.</p>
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
  // Round 5: the same team in every case; who is at the bed or on the way is shown with the choice.
  const team = runner.team;
  const [who, setWho] = useState<string>(team[0]?.id ?? '');
  const [sbar, setSbar] = useState({ s: '', b: '', a: '', r: '' });
  const [come, setCome] = useState(false);
  const q = sbarQuality(sbar);
  const heard = heardValues(sbar);
  const req = heardRequest(sbar.r);
  const asked = [req.come || come ? 'komen' : '', req.advice ? 'advies' : '', ...req.details.map((d) => `${d.stop ? 'stoppen: ' : ''}${d.word}`)].filter(Boolean);
  const where = (id: string) => (runner.present(id) ? ' · aan bed' : runner.calls.some((c) => c.who === id && c.phase === 'aankomst' && !c.delivered) ? ' · onderweg' : '');
  const F: [keyof typeof sbar, string, string][] = [
    ['s', 'Situatie', 'Wat is er nu aan de hand? Noem de waarden die je ziet.'],
    ['b', 'Achtergrond', 'Patiënt, ingreep, beloop'],
    ['a', 'Beoordeling', 'Wat denk je dat er speelt?'],
    ['r', 'Verzoek', 'Wat vraag je van de ander: advies, akkoord voor een behandeling, of komen?'],
  ];
  return (
    <Modal title="Collega bellen (SBAR)" onClose={onClose} wide footer={<button className="btn primary big" disabled={!who} onClick={() => { onAct({ type: 'call', who, sbar, come }); onClose(); }}>Bellen{q.complete ? '' : ' (SBAR onvolledig)'}</button>}>
      <fieldset className="field"><legend>Wie bel je?</legend>
        <Chips value={who} options={team.map((c) => c.id)} onChange={setWho} label="Collega" format={(id) => `${team.find((c) => c.id === id)?.label ?? id}${where(id)}`} />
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
      <p className="heard small" aria-live="polite">
        <strong>Wat je collega hoort:</strong> {heardList(heard)}. <strong>Je vraag:</strong> {asked.length ? asked.join(', ') : 'nog geen herkenbare vraag'}.
      </p>
      <p className="muted small">
        Je collega neemt na <Prov ids={['team.phone_answer_s']} label="tijd tot antwoord">{fmt(runner.params.values['team.phone_answer_s'] ?? 0)} s</Prov> op en kent alleen wat jij vertelt: de waarden die je noemt en je vraag, niet de monitor.
        Ontbreken waarden die je collega nodig heeft, of een vraag, dan volgt een wedervraag in plaats van advies{q.complete ? '' : ` (SBAR nog leeg of te summier: ${q.missing.join(', ')})`}.
        Bij een circulatiestilstand: gebruik het reanimatiesein linksonder in de werkbalk. De klok staat stil zolang dit venster open is: typen duurt langer dan spreken.
      </p>
    </Modal>
  );
}

// ---------------------------------------------------------------------------------------------
// Run 2: rhythm and resuscitation, pacing, procedures and mechanical support.

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Defibrillator, chest compressions, rhythm check and stopping a resuscitation. */
export function RhythmDialog({ runner, onAct, onClose }: DlgProps) {
  const w = runner.weightKg;
  const adult = runner.patient.population === 'volwassene' || runner.patient.population === 'adolescent';
  // Round 8c.2: the same list as what-if accepts (one source).
  const energies = shockEnergies(runner);
  const [joules, setJoules] = useState<number>(energies[adult ? 1 : 1] as number);
  const [sync, setSync] = useState(false);
  const [armed, setArmed] = useState(false);
  const [stopArmed, setStopArmed] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const ar = runner.snap.arrestInfo;
  const cpr = runner.snap.cpr;
  const ad = runner.patient.p.drugs.adrenaline_bolus;
  const am = runner.patient.p.drugs.amiodaron;
  // Since round 4 a drug is an order: it starts after the preparation time (the team's box when the team is there).
  const give = (a: RunnerAction, what: string) => {
    const plan = runner.planOrder(a);
    onAct(a);
    setMsg(`Opgedragen: ${what}${plan ? `; start om ${runner.clock(plan.readyAt)}` : ''}.`);
  };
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
      {ar.active && runner.present('reanimatieteam') && (
        <p className="rea-roles">
          <strong>Reanimatieteam aan bed. Jij leidt.</strong> Compressies: twee teamleden, wisselen elke{' '}
          <Prov ids={['arrest.check_interval_s']} label="cyclus compressies">{fmt(runner.patient.p.adv.arrest.checkS / 60)} minuten</Prov> · Defibrillator: een teamlid · Luchtweg en beademing: de
          anesthesioloog · Medicatie: een verpleegkundige met de reanimatiebox (bolus na ca.{' '}
          <Prov ids={['order.delay_rea_team_s']} label="bolus door het reanimatieteam">{fmt(runner.mp.order.reaTeam)} s</Prov>) · Tijd: een teamlid meldt de ritmecontrole.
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
          <button className="btn" onClick={() => give({ type: 'drug_bolus', drug: 'adrenaline_bolus', dose: ad.doseLow }, `adrenaline ${doseText(ad.doseLow * w)} µg`)}>Adrenaline lage dosis ({doseText(ad.doseLow)} µg/kg = {doseText(ad.doseLow * w)} µg)</button>
          <button className="btn" onClick={() => give({ type: 'drug_bolus', drug: 'adrenaline_bolus', dose: ad.doseHigh }, `adrenaline ${doseText(ad.doseHigh * w)} µg`)}>Adrenaline standaard ({doseText(ad.doseHigh)} µg/kg = {doseText(ad.doseHigh * w)} µg)</button>
          <button className="btn" onClick={() => give({ type: 'drug_bolus', drug: 'amiodaron', dose: am.doseHigh }, `amiodaron ${doseText(am.doseHigh * w)} mg`)}>Amiodaron {doseText(am.doseHigh)} mg/kg = {doseText(am.doseHigh * w)} mg</button>
        </div>
        <p className="muted small">Doseringen uit het <Prov ids={['drug.adrenaline_bolus.dose_low', 'drug.adrenaline_bolus.dose_high', 'drug.amiodaron.dose_high']} label="reanimatiemedicatie">register</Prov>; andere doses via Voorschrijven. Een opdracht hier gaat ook naar de verpleegkundige, of, als het reanimatieteam er is, naar het teamlid voor de medicatie.</p>
        {(MODEL_LIMITS.amiodaron ?? []).map((l) => <p key={l} className="muted small">Amiodaron: {l}.</p>)}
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
        <p className="muted small">
          AAI: alleen boezem, helpt niet bij een AV-blok · VVI: alleen kamer; een sneller eigen ritme remt hem · DDD: boezem en
          kamer, AV-synchroon; volgt een snellere sinus tot{' '}
          <Prov ids={['rhythm.ddd_upper_rate']} label="bovengrens DDD">{fmt(runner.patient.p.adv.rhythm.dddUpper)}/min</Prov>.
        </p>
        <p className="muted small">{dddLimits(runner.patient.p.adv.rhythm.dddUpper, runner.patient.p.adv.rhythm.dddTarpMs)}</p>
      </fieldset>
      <fieldset className="field">
        <legend>Frequentie</legend>
        <Chips value={rate} options={rates} onChange={setRate} label="Frequentie" format={(r) => `${r}/min`} />
        <label className="inline-input">Andere frequentie <input type="number" min={30} max={250} value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Pacingfrequentie" /> /min</label>
      </fieldset>
      <label className="check"><input type="checkbox" checked={maxOut} onChange={(e) => setMaxOut(e.target.checked)} /> Maximale output (bij asystolie of extreme bradycardie)</label>
      <p className="muted small">Drempels en verlies van capture zijn niet gemodelleerd: de pacemaker vangt altijd. Sensing is vereenvoudigd: DDD volgt de boezems, een sneller eigen ritme remt VVI.</p>
    </Modal>
  );
}

/** Surgical procedures and mechanical support. */
export function ProcDialog({ runner, onAct, onClose, inDienst = false }: DlgProps) {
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
    <Modal title="Procedures en besluiten" onClose={onClose} wide footer={<button className="btn big" onClick={onClose}>Klaar</button>}>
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
          <p className="muted small">Actief koelen of opwarmen bereikt het doel <Prov ids={['temp.target_ramp_s']} label="tijd tot de doeltemperatuur">geleidelijk</Prov>.</p>
          <button className="btn" onClick={() => { onAct({ type: 'cooling', targetC: temp }); setMsg(`Doeltemperatuur ${temp} °C ingesteld.`); }}>Instellen</button>
        </fieldset>
      )}
      <fieldset className="field">
        <legend>Besluit met het team (MDO)</legend>
        <p className="muted small">
          Voor een besluit als re-exploratie, mechanische ondersteuning, reïntubatie of een definitieve pacemaker roep je het team bijeen. Het overleg
          begint aan bed als de supervisor en de chirurg er zijn (ca. {runner.clock(runner.mdoGatherAt())}). Je kiest een besluit en onderbouwt het;
          het team beslist mee op wat het bij de patiënt ziet.
        </p>
        {inDienst ? (
          <p className="small" data-testid="mdo-bed-niet-in-dienst">In een dienst kan het team in deze versie niet aan bed bijeenkomen; dat komt later. De geplande MDO-bespreking staat bij de taken bovenaan.</p>
        ) : (
          <button className="btn" disabled={runner.mdoOpen !== null || runner.mdoGathering} onClick={() => { onAct({ type: 'mdo_request' }); setMsg(`Team bijeengeroepen; het overleg begint om ca. ${runner.clock(runner.mdoGatherAt())}.`); }}>
            {runner.mdoGathering ? 'Het team is onderweg' : 'Team bijeenroepen voor een besluit'}
          </button>
        )}
      </fieldset>
      {msg && <p className="ok small" aria-live="polite">{msg}</p>}
    </Modal>
  );
}

