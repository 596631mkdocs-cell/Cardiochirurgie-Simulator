import type { ReactNode } from 'react';
import { herkomst, type ParamInfo, type UnitProfile } from '@dsim/parameters';
import { ecg12Seed, echoReferences, optionLabel, readEcgParams, WOOD_TO_DYN, type DrugId, type EcgParams, type InterpretableTest, type LabResult } from '@dsim/physio-engine';
import { dossierView, type LogEntry, type ScenarioRunner } from '@dsim/scenario';
import { pumpRows } from './bedcare';
import { Sweep } from '../monitor/Sweep';
import type { MonitorRuntime } from '../monitor/signals';
import { Prov } from '../prov';
import { P } from '../ui';
import { COLORS } from './Monitor';
import { CxrImage, ECG12_NOTE, EcgSheet, stripNote } from './Results';
import { concText, DEVICE_LABEL, doseText, drugLabel, drugUnit, flag, fmt, FLUID_LABEL, gas, hb, pumpText, TEST_LABEL } from './format';

function Section({ title, children, right, className }: { title: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`ipanel ${className ?? ''}`} aria-label={title}>
      <div className="ipanel-head">
        <h2>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PumpsPanel({ runner }: { runner: ScenarioRunner }) {
  const p = runner.patient.p;
  const w = runner.weightKg;
  // IC round 17.1 (L5, S4): each pump with the lumen it runs on; a pump on stand-by stays, with the dose it keeps.
  const rows = pumpRows(runner);
  const running = rows.filter((r) => r.id !== 'onderhoud');
  const maint = rows.find((r) => r.id === 'onderhoud');
  const fluids = runner.patient.fluids;
  return (
    <Section title="Infuuspompen">
      <div className="pumps">
        {running.length === 0 && fluids.length === 0 && <div className="muted">Geen vasoactieve of sedatiepompen.</div>}
        {running.map((row) => {
          const id = row.id as DrugId;
          const conc = p.drugs[id].conc;
          return (
            <div className={`pump${row.state !== 'loopt' ? ' standby' : ''}`} key={id} data-pump-row={id} data-state={row.state}>
              <div className="pump-name">{drugLabel(id)} <span className="muted">{concText(id, conc)}</span><div className="muted small pump-lumen">{row.lumen}</div></div>
              <div className="tab right">{row.state === 'stand-by' ? 'stand-by' : row.state === 'hervat' ? `stand-by, hervat om ${runner.clock(row.resumeAt ?? runner.t)}` : row.state === 'stopt' ? `stand-by, stopt om ${runner.clock(row.stopAt ?? runner.t)}` : pumpText(id, row.dose, w, conc)}</div>
              <div className="tab right strong">
                <Prov ids={[`drug.${id}.dose_low`, `drug.${id}.dose_high`, `drug.${id}.conc`]} label={`dosering ${drugLabel(id)}`}>{doseText(row.dose)} {drugUnit(id)}</Prov>
              </div>
            </div>
          );
        })}
        {fluids.map((f, i) => (
          <div className="pump" key={`f${i}`}>
            <div className="pump-name">{FLUID_LABEL[f.fluid]} <span className="muted">bolus</span></div>
            <div className="tab right">{fmt(f.rateMlS * 3600)} mL/u</div>
            <div className="tab right muted">nog {fmt(f.remainingMl)} mL</div>
          </div>
        ))}
        {maint && (
          <div className="pump" data-pump-row="onderhoud" data-state="loopt">
            <div className="pump-name">Onderhoud kristalloïd<div className="muted small pump-lumen">{maint.lumen}</div></div>
            <div className="tab right">{fmt(runner.patient.maintenanceMlH)} mL/u</div>
            <div className="tab right muted">onderhoud</div>
          </div>
        )}
      </div>
    </Section>
  );
}

const PAW_LINES: number[] = [];
const FLOW_LINES = [0];

export function VentPanel({ runner, runtime }: { runner: ScenarioRunner; runtime: MonitorRuntime }) {
  const v = runner.snap.vent;
  const s = runner.snap;
  const w = runner.weightKg;
  const ino = s.infusions.ino ?? 0;
  if (v.mode === 'spontaneous') {
    return (
      <Section title="Ademhaling · spontaan">
        <div className="vset">
          <div><div className="vlab">Zuurstof</div><div className="vval sm">{DEVICE_LABEL[v.device]}</div></div>
          {v.device === 'neusbril' && <div><div className="vlab">Flow</div><div className="vval">{fmt(v.flowLpm)} <span className="unit">L/min</span></div></div>}
          {(v.device === 'highflow' || v.device === 'cpap') && <div><div className="vlab">FiO2</div><div className="vval">{fmt(v.fio2, 2)}</div></div>}
          {v.device === 'highflow' && <div><div className="vlab">Flow</div><div className="vval">{fmt(v.flowLpm)} <span className="unit">L/min</span></div></div>}
          {v.device === 'cpap' && <div><div className="vlab">PEEP</div><div className="vval">{fmt(v.peep)}</div></div>}
          <div><div className="vlab">AF</div><div className="vval">{fmt(s.rr)}</div></div>
        </div>
        <div className="muted small">Geen beademingscurves: de patiënt ademt zelf. Effectieve FiO2 ≈ {fmt(s.fio2, 2)} <P title="Effectieve FiO2 per zuurstofsysteem is een placeholder (o2dev.*)" /></div>
      </Section>
    );
  }
  const pawHi = Math.max(20, Math.ceil((s.ppeak + 5) / 5) * 5);
  const flowHi = Math.max(10, Math.ceil(((v.vtMl / 1000) / Math.max(0.3, (60 / Math.max(4, v.rr)) * runner.patient.p.vent.tiFraction)) * 60 * 1.2));
  const volHi = Math.max(50, Math.ceil((v.vtMl * 1.25) / 50) * 50);
  return (
    <Section title="Beademing · volumegestuurd" right={ino > 0 ? <span className="tag">iNO {fmt(ino)} ppm</span> : undefined}>
      <div className="vset">
        <div><div className="vlab">FiO2</div><div className="vval">{fmt(v.fio2, 2)}</div></div>
        <div><div className="vlab">PEEP</div><div className="vval">{fmt(v.peep)}</div></div>
        <div><div className="vlab">Freq</div><div className="vval">{fmt(v.rr)}</div></div>
        <div><div className="vlab">Vt mL</div><div className="vval">{fmt(v.vtMl)}</div><div className="vlab">{fmt(v.vtMl / w, 1)} mL/kg</div></div>
        <div><div className="vlab">Ppiek</div><div className="vval">{fmt(s.ppeak)}</div></div>
        <div><div className="vlab">MV L/min</div><div className="vval">{fmt(s.ve / 1000, 1)}</div></div>
      </div>
      <div className="vcurves">
        <div className="vcurve"><span className="vcurve-lab">Paw cmH2O 0–{pawHi}</span><Sweep runtime={runtime} channel="paw" color={COLORS.vent} sweepS={12} lo={0} hi={pawHi} ariaLabel="Drukcurve beademing" refLines={PAW_LINES} lineWidth={1.5} /></div>
        <div className="vcurve"><span className="vcurve-lab">Flow L/min ±{flowHi}</span><Sweep runtime={runtime} channel="flow" color={COLORS.vent} sweepS={12} lo={-flowHi} hi={flowHi} ariaLabel="Flowcurve beademing" refLines={FLOW_LINES} lineWidth={1.5} /></div>
        <div className="vcurve"><span className="vcurve-lab">Volume mL 0–{volHi}</span><Sweep runtime={runtime} channel="vol" color={COLORS.vent} sweepS={12} lo={0} hi={volHi} ariaLabel="Volumecurve beademing" lineWidth={1.5} /></div>
      </div>
    </Section>
  );
}

/** Collection chamber with graduations (drain or urimeter). */
function Chamber({ value, max, step, color, label }: { value: number; max: number; step: number; color: string; label: string }) {
  const h = 74;
  const w = 34;
  const frac = Math.max(0, Math.min(1, value / max));
  const ticks: number[] = [];
  for (let x = 0; x <= max + 1e-9; x += step) ticks.push(x);
  return (
    <svg width={w + 40} height={h + 8} role="img" aria-label={`${label}: ${fmt(value)} mL`} className="chamber">
      <rect x={1} y={3} width={w} height={h} rx={4} fill="#0b0e12" stroke="#39424e" />
      <rect x={2} y={3 + h * (1 - frac)} width={w - 2} height={h * frac} rx={3} fill={color} opacity={0.85} />
      {ticks.map((t) => {
        const y = 3 + h * (1 - t / max);
        return (
          <g key={t}>
            <line x1={w - 8} x2={w} y1={y} y2={y} stroke="#a8b0ba" strokeWidth={1} />
            <text x={w + 4} y={y + 4} fontSize={10} fill="#a8b0ba" className="tab">{fmt(t)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function DrainsPanel({ runner, urineThisHour }: { runner: ScenarioRunner; urineThisHour: number }) {
  const d = runner.display;
  const drainMax = Math.max(200, Math.ceil((d.drainCum * 1.3) / 100) * 100);
  const urineMax = Math.max(50, Math.ceil((Math.max(urineThisHour, runner.mp.alarm.urineTarget * runner.weightKg) * 1.6) / 25) * 25);
  return (
    <Section title="Drains en urimeter">
      <div className="drains">
        <div className="drain-col">
          <Chamber value={d.drainCum} max={drainMax} step={drainMax / 4} color="#7a1f1f" label="Drainverzamelkamer" />
          <div>
            <div className="vlab">Drains</div>
            <div className="vval">{fmt(d.drainMlH)} <span className="unit">mL/u</span></div>
            <div className="muted small">{fmt(d.drainCum)} mL sinds start</div>
          </div>
        </div>
        <div className="drain-col">
          <Chamber value={urineThisHour} max={urineMax} step={urineMax / 5} color="#a8892a" label="Urimeter, dit uur" />
          <div>
            <div className="vlab">Urine dit uur</div>
            <div className="vval">{fmt(urineThisHour)} <span className="unit">mL</span></div>
            <div className="muted small">{fmt(d.urineMlH)} mL/u · {fmt(d.urineMlKgH, 1)} mL/kg/u</div>
          </div>
        </div>
      </div>
    </Section>
  );
}

interface LabRow {
  label: string;
  value: string;
  ref: string;
  flag: string;
  ids?: string[];
}

function labRows(l: LabResult, runner: ScenarioRunner, units: UnitProfile): LabRow[] {
  const r = runner.mp.lab.ref;
  const v = l.values;
  const rows: LabRow[] = [];
  const g = (x: number) => gas(x, units);
  if (l.test === 'abg') {
    rows.push({ label: 'pH', value: fmt(v.ph, 2), ref: `${fmt(r.ph[0], 2)} – ${fmt(r.ph[1], 2)}`, flag: flag(v.ph as number, r.ph[0], r.ph[1]), ids: ['lab.ref_ph_low', 'lab.ref_ph_high', 'lab.noise_ph'] });
    rows.push({ label: `pCO2 ${g(0).unit}`, value: g(v.pco2 as number).text, ref: `${g(r.pco2[0]).text} – ${g(r.pco2[1]).text}`, flag: flag(v.pco2 as number, r.pco2[0], r.pco2[1]), ids: ['lab.ref_pco2_low', 'lab.ref_pco2_high'] });
    rows.push({ label: `pO2 ${g(0).unit}`, value: g(v.po2 as number).text, ref: `${g(r.po2[0]).text} – ${g(r.po2[1]).text}`, flag: flag(v.po2 as number, r.po2[0], r.po2[1]), ids: ['lab.ref_po2_low', 'lab.ref_po2_high'] });
    rows.push({ label: 'Bicarbonaat mmol/L', value: fmt(v.hco3, 0), ref: `${fmt(r.hco3[0])} – ${fmt(r.hco3[1])}`, flag: flag(v.hco3 as number, r.hco3[0], r.hco3[1]), ids: ['lab.ref_hco3_low', 'lab.ref_hco3_high'] });
    rows.push({ label: 'Base excess mmol/L', value: `${(v.be as number) > 0 ? '+' : ''}${fmt(v.be, 0)}`, ref: `${fmt(r.be[0])} – +${fmt(r.be[1])}`, flag: flag(v.be as number, r.be[0], r.be[1]), ids: ['lab.ref_be_low', 'lab.ref_be_high', 'ab.vs_factor'] });
    rows.push({ label: 'Lactaat mmol/L', value: fmt(v.lactate, 1), ref: `< ${fmt(r.lactateHigh, 1)}`, flag: flag(v.lactate as number, null, r.lactateHigh), ids: ['lab.ref_lactate_high', 'lac.ratio_crit'] });
    const h = hb(v.hb as number, units);
    rows.push({ label: `Hb ${h.unit}`, value: h.text, ref: `${hb(r.hb[0], units).text} – ${hb(r.hb[1], units).text}`, flag: flag(v.hb as number, r.hb[0], r.hb[1]), ids: ['lab.ref_hb_low', 'lab.ref_hb_high', 'o2.hb0'] });
    rows.push({ label: 'SaO2 %', value: fmt(v.sao2, 0), ref: `> ${fmt(r.sao2Low)}`, flag: flag(v.sao2 as number, r.sao2Low, null), ids: ['lab.ref_sao2_low'] });
  } else if (l.test === 'vbg') {
    rows.push({ label: 'ScvO2 %', value: fmt(v.svo2, 0), ref: `${fmt(r.svo2[0])} – ${fmt(r.svo2[1])}`, flag: flag(v.svo2 as number, r.svo2[0], r.svo2[1]), ids: ['lab.ref_svo2_low', 'lab.ref_svo2_high'] });
    rows.push({ label: `pvO2 ${gas(0, units).unit}`, value: gas(v.pvo2 as number, units).text, ref: '', flag: '' });
    rows.push({ label: 'Lactaat mmol/L', value: fmt(v.lactate, 1), ref: `< ${fmt(r.lactateHigh, 1)}`, flag: flag(v.lactate as number, null, r.lactateHigh) });
  } else if (l.test === 'co') {
    rows.push({ label: 'CO L/min', value: fmt(v.co, 1), ref: '', flag: '' });
    rows.push({ label: 'CI L/min/m²', value: fmt(v.ci, 1), ref: `> ${fmt(r.ciLow, 1)}`, flag: flag(v.ci as number, r.ciLow, null), ids: ['lab.ref_ci_low', 'hemo.ci0'] });
    rows.push({ label: 'SV mL', value: fmt(v.sv, 0), ref: '', flag: '' });
    rows.push({ label: 'SVR dyn·s·cm⁻⁵', value: fmt((v.svr as number) * WOOD_TO_DYN, 0), ref: '', flag: '' });
    if (v.svri !== undefined) rows.push({ label: 'SVRI dyn·s·cm⁻⁵·m²', value: fmt(v.svri, 0), ref: `${fmt(r.svri[0])} – ${fmt(r.svri[1])}`, flag: flag(v.svri, r.svri[0], r.svri[1]), ids: ['lab.ref_svri_low', 'lab.ref_svri_high', 'lab.noise_co_rel'] });
    if (v.pvr !== undefined) rows.push({ label: 'PVR WU', value: fmt(v.pvr, 1), ref: '', flag: '' });
  } else if (l.test === 'echo') {
    // Measurements with their reference values, no flags: comparing them is part of reading the echo.
    const e = echoReferences(runner.mp);
    const ids = ['echo.lvedd_ref_mm', 'interp.filling_low_rel', 'interp.filling_high_rel'];
    rows.push({ label: 'LV eind-diastolisch mm', value: fmt(v.lvedd, 0), ref: `${fmt(e.lvedd[0])} – ${fmt(e.lvedd[1])}`, flag: '', ids });
    rows.push({ label: 'LV-ejectiefractie %', value: fmt(v.lvef, 0), ref: `≥ ${fmt(e.lvefLow)}`, flag: '', ids: ['echo.lvef_ref', 'interp.function_reduced', 'interp.function_severe'] });
    rows.push({ label: 'TAPSE mm', value: fmt(v.tapse, 0), ref: `≥ ${fmt(e.tapseLow)}`, flag: '', ids: ['echo.tapse_ref_mm', 'interp.function_reduced'] });
    rows.push({ label: 'Vena cava inferior mm', value: fmt(v.vci, 0), ref: `${fmt(e.vci[0])} – ${fmt(e.vci[1])}`, flag: '', ids: ['echo.vci_ref_mm', 'interp.filling_low_rel', 'interp.filling_high_rel'] });
    rows.push({ label: 'VCI-ademvariatie %', value: fmt(v.vciVar, 0), ref: '', flag: '', ids: ['echo.vci_var_ref'] });
    rows.push({ label: 'Pericardvocht mm', value: fmt(v.effusion, 0), ref: `< ${fmt(e.effusion)}`, flag: '', ids: ['echo.effusion_mm_per_ml_kg', 'interp.peri_fluid_ml_kg'] });
  } else if (l.test === 'coag') {
    rows.push({ label: 'Fibrinogeen g/L', value: fmt(v.fib, 1), ref: `> ${fmt(r.fibLow, 1)}`, flag: flag(v.fib as number, r.fibLow, null), ids: ['lab.ref_fib_low', 'coag.fib_crit', 'coag.fib_adequate'] });
    rows.push({ label: 'Trombocyten ×10⁹/L', value: fmt(v.plt, 0), ref: `> ${fmt(r.pltLow)}`, flag: flag(v.plt as number, r.pltLow, null), ids: ['lab.ref_plt_low', 'coag.plt_crit'] });
    rows.push({ label: 'PT-INR', value: fmt(v.inr, 1), ref: `< ${fmt(r.inrHigh, 1)}`, flag: flag(v.inr as number, null, r.inrHigh), ids: ['lab.ref_inr_high'] });
    rows.push({ label: 'APTT s', value: fmt(v.aptt, 0), ref: `< ${fmt(r.apttHigh)}`, flag: flag(v.aptt as number, null, r.apttHigh), ids: ['lab.ref_aptt_high'] });
    rows.push({ label: 'ACT s', value: fmt(v.act, 0), ref: `< ${fmt(r.actHigh)}`, flag: flag(v.act as number, null, r.actHigh), ids: ['lab.ref_act_high'] });
  }
  return rows;
}

const NOTE: Partial<Record<LabResult['test'], string>> = {
  ecg: ECG12_NOTE,
  cxr: 'Schematisch beeld uit de modeltoestand, geen echte röntgenfoto.',
  echo: 'Synthetische metingen uit de modeltoestand, geen echt beeld.',
};

/** The learner's latest interpretation of this result, in words (also one still waiting for the next step). */
export function ownInterpretation(runner: ScenarioRunner, l: LabResult): { t: number; text: string } | null {
  if (l.test === 'exam') return null;
  const all = [...runner.runlog.actions, ...runner.queued().map((action) => ({ t: runner.t, action }))];
  const last = all.reverse().find((x) => x.action.type === 'interpret' && x.action.labId === l.id);
  if (!last || last.action.type !== 'interpret') return null;
  const test = l.test as InterpretableTest;
  return { t: last.t, text: [last.action.answers.map((id) => optionLabel(test, id)).join(', '), last.action.note].filter(Boolean).join(' — ') };
}

/** Round 17.3a: the ECG register values of this patient (case properties included), read once per run. */
const ecgParamCache = new WeakMap<ScenarioRunner, EcgParams>();
export function ecgParams(runner: ScenarioRunner): EcgParams {
  let p = ecgParamCache.get(runner);
  if (!p) ecgParamCache.set(runner, (p = readEcgParams(runner.params.values)));
  return p;
}

export function LabResultCard({ l, runner, units, compact, large, onInterpret }: { l: LabResult; runner: ScenarioRunner; units: UnitProfile; compact?: boolean; large?: boolean; onInterpret?: (l: LabResult) => void }) {
  const rows = labRows(l, runner, units);
  const own = ownInterpretation(runner, l);
  return (
    <div className="labcard" data-lab-id={l.id}>
      <div className="labcard-head">
        <strong>{TEST_LABEL[l.test]}</strong>
        <span className="muted small">afgenomen {runner.clock(l.sampledAt)}{l.availableAt > l.sampledAt ? ` · uitslag ${runner.clock(l.availableAt)}` : ''}{l.method ? ` · ${l.method}` : ''}</span>
      </div>
      {l.ecg && <EcgSheet ecg={l.ecg} params={ecgParams(runner)} seed={ecg12Seed(runner.runlog.seed, l.id)} large={large} />}
      {l.ecg && stripNote(l.ecg) && <p className="muted small">{stripNote(l.ecg)}</p>}
      {l.cxr && <CxrImage scene={l.cxr} uid={`cxr-${l.id}${large ? '-l' : ''}`} large={large} />}
      {rows.length > 0 && (
        <table className="labtable">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className={r.flag ? 'off' : undefined}>
                <th scope="row">{r.label}</th>
                <td className="tab right strong">{r.ids ? <Prov ids={r.ids} label={r.label}>{r.value} {r.flag}</Prov> : <>{r.value} {r.flag}</>}</td>
                {!compact && <td className="tab right muted">{r.ref}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {l.text.length > 0 && (
        <div className="findings">
          {l.text.map((x, i) => <p key={i}>{x}</p>)}
        </div>
      )}
      {NOTE[l.test] && <p className="muted small">{NOTE[l.test]}</p>}
      {(own || onInterpret) && (
        <div className="interp-row">
          {own && <span className="own-interp small">Jouw interpretatie ({runner.clock(own.t)}): {own.text}</span>}
          {onInterpret && <button className="btn small" onClick={() => onInterpret(l)}>{own ? 'Opnieuw interpreteren' : 'Interpretatie vastleggen'}</button>}
        </div>
      )}
    </div>
  );
}

export function LabPanel({ runner, units, onInterpret }: { runner: ScenarioRunner; units: UnitProfile; onInterpret?: (l: LabResult) => void }) {
  // Physical examination findings live at the bed (Bedside), not between the results.
  const labs = runner.labs.filter((l) => l.test !== 'exam').reverse();
  const pending = runner.labsPending.filter((l) => l.test !== 'exam');
  const open = runner.status === 'running' ? onInterpret : undefined;
  return (
    <div className="labs">
      {pending.map((l) => (
        <div key={l.id} className="pending">
          <span>{TEST_LABEL[l.test]} afgenomen {runner.clock(l.sampledAt)}</span>
          <span className="muted">uitslag over {fmt(Math.max(0, (l.availableAt - runner.t) / 60), 0)} min</span>
        </div>
      ))}
      {labs.length === 0 && pending.length === 0 && <p className="muted">Nog geen uitslagen. Vraag onderzoek aan via “Onderzoek”.</p>}
      {labs.map((l) => <LabResultCard key={l.id} l={l} runner={runner} units={units} onInterpret={open} />)}
    </div>
  );
}

const KIND_LABEL: Record<LogEntry['kind'], string> = {
  gebeurtenis: 'gebeurtenis', actie: 'actie', opdracht: 'opdracht', alarm: 'alarm', uitslag: 'uitslag', bevinding: 'bevinding', interpretatie: 'interpretatie', oproep: 'telefoon', besluit: 'besluit', waarschuwing: 'model', systeem: 'systeem', scenario: 'scenario',
};

/** Alarm log lines that name a rhythm (alarm ids), shown as "Ritmealarm" when the monitor does not name rhythms. */
const RHYTHM_ALARM_IDS = new Set(['asystole', 'vf_vt']);

export function Logbook({ runner, limit, namesRhythms = true }: { runner: ScenarioRunner; limit?: number; namesRhythms?: boolean }) {
  // Scripted changes without a message stay hidden during play (they show in the debrief).
  const items = [...runner.log].filter((e) => e.kind !== 'scenario' || runner.status !== 'running').reverse().slice(0, limit ?? 200);
  const text = (e: LogEntry) => {
    if (runner.status !== 'running') return e.detail ?? e.text;
    if (!namesRhythms && e.kind === 'alarm' && e.ref && RHYTHM_ALARM_IDS.has(e.ref)) return e.text.replace(/: .*$/, ': Ritmealarm');
    return e.text;
  };
  return (
    <ol className="logbook" aria-label="Logboek">
      {items.map((e, i) => (
        <li key={`${e.t}-${i}`} className={`log-${e.kind}`}>
          <span className="tab muted">{runner.clock(e.t)}</span>
          <span className={`logkind k-${e.kind}`}>{KIND_LABEL[e.kind]}</span>
          <span>{text(e)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Pacemaker box, open chest, ECMO and IABP status (only what is present). */
export function SupportPanel({ runner }: { runner: ScenarioRunner }) {
  const sp = runner.snap.support;
  const rows: [string, string][] = [];
  if (sp.wires) rows.push(['Pacemaker', sp.pacing.mode === 'uit' ? 'stand-by (draden in situ)' : `${sp.pacing.mode} ${sp.pacing.rate}/min${sp.pacing.maxOutput ? ' · max. output' : ''}`]);
  if (sp.chestOpen) rows.push(['Borstkas', 'open']);
  else if (sp.resternotomyAt !== null) rows.push(['Borstkas', 'resternotomie bezig']);
  if (sp.controlAt !== null) rows.push(['Re-exploratie', sp.openAt !== null ? 'transport en voorbereiding' : 'op de OK']);
  if (sp.ecmoTarget > 0 || sp.ecmoFlow > 0) rows.push(['VA-ECMO', sp.ecmoFlow > 0.05 ? `${fmt(sp.ecmoFlow, 1)} L/min` : 'canulatie loopt']);
  if (sp.iabp) rows.push(['IABP', '1:1']);
  if (!rows.length) return null;
  return (
    <Section title="Ondersteuning">
      <table className="labtable"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="tab right strong">{v}</td></tr>)}</tbody></table>
    </Section>
  );
}

/** Patient file: story, history and the guideline basis of the scenario. */
/** Round 6: what is known of this patient: measured, estimated from the population, or unknown (drawn for this run). */
function PatientKnowledge({ runner }: { runner: ScenarioRunner }) {
  const infos = Object.values(runner.params.info);
  const measured = infos.filter((i) => herkomst(i) === 'gemeten');
  const estimated = infos.filter((i) => herkomst(i) === 'geschat').length;
  const unknown = runner.scenario.variability.sample.map((x) => runner.params.info[x.id]).filter((i): i is ParamInfo => !!i && herkomst(i) === 'onbekend');
  const lc = (x: string) => (/^[A-Z][a-z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
  const ended = runner.status !== 'running';
  return (
    <section className="pt-know" aria-label="Wat weet je van deze patiënt">
      <h3>Wat weet je van deze patiënt?</h3>
      <p className="small">{runner.variant ? `Patiënt nr. ${runner.variant}.` : 'Standaardpatiënt: de casus zoals beschreven.'}</p>
      <dl className="pt-know-list small">
        <dt><span className="herkomst h-gemeten">gemeten</span></dt>
        <dd>{measured.length} startwaarden van deze patiënt die je aan bed of met een onderzoek meet, zoals hartfrequentie, bloeddruk en CVD. Wat nu geldt, zie je op de monitor.</dd>
        <dt><span className="herkomst h-geschat">geschat</span></dt>
        <dd>{estimated} eigenschappen komen uit het profiel van de leeftijdsgroep, of de casus zet ze vast voor dit soort patiënt.</dd>
        <dt><span className="herkomst h-onbekend">onbekend</span></dt>
        <dd>
          {!unknown.length
            ? 'Bij de standaardpatiënt is niets getrokken: alles is zoals de casus beschrijft.'
            : ended
              ? <>Verschilde per patiënt en is voor deze run getrokken: {unknown.map((i) => lc(i.label ?? i.description)).join('; ')}{runner.scenario.variability.course ? `; en ${runner.scenario.variability.course.label}` : ''}. De waarden van deze patiënt staan in de debrief.</>
              : <>{unknown.length} eigenschappen{runner.scenario.variability.course ? ' en de ernst van het beloop' : ''} verschillen per patiënt en zijn voor deze run getrokken. Welke dat zijn en wat deze patiënt had, zie je na afloop in de debrief: de namen zouden nu verklappen waar het om gaat.</>}
        </dd>
      </dl>
      <p className="muted small">De variatie is een eerste opzet (placeholder), nog niet door experts beoordeeld.</p>
    </section>
  );
}

export function PatientPanel({ runner }: { runner: ScenarioRunner }) {
  const s = runner.scenario;
  const p = s.patient;
  // IC round 17.1 (H1, H2, L5): history, operation report and accesses, as the file gives them at the start.
  const d = dossierView(runner);
  return (
    <div className="patient-file">
      <p><strong>{p.diagnosis}</strong></p>
      <p>{p.procedure}</p>
      <p>{p.story}</p>
      <p className="muted small">{p.age_text} · {fmt(p.weight_kg)} kg · {fmt(p.height_cm)} cm · {p.shift}, start {p.clock_start}</p>
      <section data-testid="dossier-history" aria-label="Voorgeschiedenis">
        <h3>Voorgeschiedenis</h3>
        <dl className="small">{d.history.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.text}</dd></div>)}</dl>
      </section>
      <section data-testid="dossier-report" aria-label="OK-verslag">
        <h3>OK-verslag</h3>
        <dl className="small">{d.report.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.text}</dd></div>)}</dl>
      </section>
      <section data-testid="dossier-access" aria-label="Toegangen">
        <h3>Toegangen</h3>
        <ul className="small">{d.access.map((a, i) => <li key={i}>{a.label}: {a.site}{a.lumens.length ? ` (${a.lumens.join(', ')})` : ''}</li>)}</ul>
        <p className="muted small">Een overzicht: dat lumens op kunnen raken en wat er in een lijn achterblijft, rekent het model niet.</p>
      </section>
      <PatientKnowledge runner={runner} />
      {/* Learning objectives and guideline basis name the problem: only after the run (round 2). */}
      {runner.status !== 'running' && (
        <>
          <h3>Leerdoelen</h3>
          <ul>{s.learning_objectives.map((o) => <li key={o}>{o}</li>)}</ul>
          {s.clinical_review.sources.length > 0 && <p className="muted small">Richtlijnbasis: {s.clinical_review.sources.join(', ')} (zie docs/richtlijnen.md).</p>}
        </>
      )}
      <p className="muted small">Fictieve patiënt. Klinische inhoud: placeholder, nog niet door experts beoordeeld.</p>
    </div>
  );
}

export { Section };
