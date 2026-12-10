import { useEffect, useRef, useState } from 'react';
import { pumpRateMlH, type BolusDrugId, type DrugId, type FluidId, type InfusionDrugId } from '@dsim/physio-engine';
import { CATEGORIES, CATEGORY_LABEL, FORMULARY, lumenLabel, MAINTENANCE, modelInfo, type FormularyCategory, type FormularyItem, type Order, type RunnerAction, type ScenarioRunner } from '@dsim/scenario';
import { LINE_NOTE, NO_LUMEN_NOTE, pumpRows } from './bedcare';
import { Prov } from '../prov';
import { Modal } from './Dialogs';
import { concText, doseText, fmt, FLUID_LABEL, pumpText } from './format';

/*
 * Round 4: one prescribing panel for medication, fluids and blood, the same formulary in every case. An order goes to
 * the nurse (prepare, check, give); the panel shows when it would start. What the model does not compute is marked,
 * and ordering it asks for a confirmation: the consequence is unknown.
 */
const DURATIONS = [5, 10, 15, 30];

const minutes = (s: number) => `${fmt(Math.max(1, Math.round(s / 60)))} min`;

function matches(f: FormularyItem, q: string): boolean {
  const n = q.trim().toLowerCase();
  return !n || f.label.toLowerCase().includes(n) || f.id.includes(n);
}

export function PrescribeDialog({ runner, onAct, onClose }: { runner: ScenarioRunner; onAct: (a: RunnerAction) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'alle' | FormularyCategory>('alle');
  // UI round U3 (proposal B): what runs now comes first, so changing or stopping it needs no search. The order is fixed
  // when the drawer opens and when the search or category changes, never while the clock runs (a row must not move
  // under the cursor; tegenlezing T6).
  const runningNow = () => new Set(FORMULARY.filter((f) => f.kind === 'infusion' && f.modelled && (runner.snap.infusions[f.id as DrugId] ?? 0) > 0).map((f) => f.id));
  const [first, setFirst] = useState(runningNow);
  const items = FORMULARY.filter((f) => (cat === 'alle' || f.category === cat) && matches(f, query)).sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
  return (
    <Modal
      title="Voorschrijven"
      onClose={onClose}
      wide
      footer={
        // From PR #38: the orders stay in view at the foot of the drawer, however long the list above.
        <section className="rx-orders" aria-label="Opdrachten">
          <h3 className="rx-h">Opdrachten</h3>
          <OrderList runner={runner} onAct={onAct} />
        </section>
      }
    >
      <p className="muted small">
        Een opdracht gaat naar de verpleegkundige: klaarmaken, controleren en toedienen. Het effect begint bij de start, niet bij de opdracht. Doseringen per kg
        lichaamsgewicht ({fmt(runner.weightKg)} kg). Bereiken en tijden zijn placeholders.{' '}
        {/* IC round 17.1 (S8): in the same paragraph, so that the drawer keeps rows in view at 1024×700 (U3.14). */}
        <span className="warn" data-testid="line-note">{LINE_NOTE}.</span>
      </p>
      <div className="rx-filter">
        <input type="search" placeholder="Zoek middel of product" aria-label="Zoek middel of product" value={query} onChange={(e) => { setQuery(e.target.value); setFirst(runningNow()); }} />
        <div className="chips" role="radiogroup" aria-label="Categorie">
          {(['alle', ...CATEGORIES] as const).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={cat === c} className={cat === c ? 'chip on' : 'chip'} onClick={() => { setCat(c); setFirst(runningNow()); }}>
              {c === 'alle' ? 'Alle' : CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>
      <table className="dose-table rx-table">
        <thead>
          <tr><th scope="col">Middel of product</th><th scope="col">Nu</th><th scope="col">Opdracht</th><th scope="col"><span className="sr-only">Actie</span></th></tr>
        </thead>
        <tbody>{items.map((f) => <RxRow key={f.id} item={f} runner={runner} onAct={onAct} />)}</tbody>
      </table>
      {items.length === 0 && <p className="muted">Niets gevonden in deze categorie. Zoek op een andere naam of kies "Alle".</p>}
    </Modal>
  );
}

function RxRow({ item, runner, onAct, standby }: { item: FormularyItem; runner: ScenarioRunner; onAct: (a: RunnerAction) => void; standby?: boolean }) {
  const w = runner.weightKg;
  const info = item.modelled ? modelInfo(item.id, runner) : null;
  const fluid = item.kind === 'fluid';
  const drug = info ? (item.id as DrugId) : null;
  const current = drug && item.kind === 'infusion' ? runner.snap.infusions[drug] ?? 0 : 0;
  // IC round 17.1 (S4): a pump on stand-by keeps its dose; resuming starts from that dose.
  const kept = drug && item.kind === 'infusion' ? runner.standbyDose(drug) : null;
  const paused = kept !== null && current <= 0;
  // From PR #38: a running pump is recognisable in the prescribing list (the medication tab lists only running ones).
  const on = !standby && item.kind === 'infusion' && current > 0;
  const fp = runner.patient.p.fluid;
  const start = fluid ? (w >= 40 ? 500 : Math.round(fp.presetMlKg * w)) : info ? (current > 0 ? current : kept ?? info.usual[0]) : null;
  const [dose, setDose] = useState(start === null ? '' : fluid ? String(start) : doseText(start));
  // Review R17.1 B2: going on stand-by, the field takes the dose the pump keeps (not what was typed or withdrawn before);
  // a dose typed during stand-by stays. Review R17.1 B2 (follow-up): also a dose typed after the stand-by was ordered but
  // before it took effect (the order waits for the nurse, or the clock is paused); the field takes the dose at the click.
  const wasPaused = useRef(paused);
  const typed = useRef(false);
  useEffect(() => {
    if (paused && !wasPaused.current && kept !== null && !typed.current) setDose(doseText(kept));
    wasPaused.current = paused;
  }, [paused, kept]);
  // Review R17.1 B7: a resume that waits keeps the row, with its dose and lumen.
  const resuming = drug && item.kind === 'infusion' ? pumpRows(runner).find((x) => x.id === drug && (x.state === 'hervat' || x.state === 'stopt')) ?? null : null;
  const [min, setMin] = useState(10);
  const [armed, setArmed] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const val = Number(dose.replace(',', '.'));
  const valid = dose.trim() !== '' && Number.isFinite(val) && val >= 0 && (item.kind === 'infusion' || val > 0);
  const action: RunnerAction | null = !valid
    ? null
    : fluid
      ? { type: 'fluid_bolus', fluid: item.id as FluidId, volumeMl: val, durationS: min * 60 }
      : !item.modelled
        ? { type: 'order_unmodelled', item: item.id, dose: val }
        : item.kind === 'infusion'
          ? { type: 'infusion_set', drug: item.id as InfusionDrugId, dose: val }
          : { type: 'drug_bolus', drug: item.id as BolusDrugId, dose: val };
  const plan = action ? runner.planOrder(action) : null;
  const tenfold = !!info && valid && val >= 10 * info.usual[1];
  const outside = (!!info && valid && val > info.modelMax) || (fluid && valid && val / w > fp.modelMaxMlKg);
  const above = !!info && valid && val > info.usual[1];
  const fluidWarn = fluid && valid && val / w > fp.maxWarnMlKg;
  const confirm = outside || tenfold || fluidWarn || !item.modelled;
  const ready = runner.scenario.prefilled.includes(item.id);
  const pending = allOrders(runner).filter((o) => o.startedAt === null && o.cancelledAt === null && orderItem(o) === item.id);
  const conc = drug ? runner.patient.p.drugs[drug].conc : 0;
  const rate = drug && item.kind === 'infusion' && valid && val > 0 ? pumpRateMlH(drug, val, w, conc) : null;
  const lumen = drug && item.kind === 'infusion' && (current > 0 || paused || resuming) ? runner.lumenOf(drug) : null;
  const give = () => {
    if (!action) return;
    if (confirm && !armed) {
      setArmed(true);
      return;
    }
    onAct(action);
    setArmed(false);
    setDone(`Opgedragen: ${plan?.label ?? item.label}`);
  };
  return (
    <tr data-item={item.id} className={[confirm && valid ? 'warnrow' : '', on ? 'running' : ''].filter(Boolean).join(' ') || undefined}>
      <th scope="row">
        <span className="rx-name">{item.label}</span>
        {on && <span className="badge run-badge">loopt</span>}
        {paused && <span className="badge" data-testid="standby-badge">stand-by</span>}
        {ready && <span className="badge ok-badge">ligt klaar</span>}
        {!item.modelled && <span className="badge warn-badge">niet gemodelleerd</span>}
        <div className="muted small">
          {info ? (
            <>
              gebruikelijk <Prov ids={[`drug.${item.id}.dose_low`, `drug.${item.id}.dose_high`]} label={`doseringsbereik ${item.label}`}>{doseText(info.usual[0])} – {doseText(info.usual[1])}</Prov> {info.unit} · gemodelleerd tot{' '}
              <Prov ids={[`drug.${item.id}.dose_warn`]} label={`gemodelleerd bereik ${item.label}`}>{doseText(info.modelMax)}</Prov>
              {item.kind === 'infusion' && drug ? ` · ${concText(drug, conc)}` : ''}
            </>
          ) : fluid ? (
            <>
              {item.id === 'ery' || item.id === 'ffp' || item.id === 'plt' ? 'via de bloedbank' : 'vochtzak'} · gemodelleerd tot{' '}
              <Prov ids={['fluid.model_max_ml_per_kg']} label="gemodelleerd bolusvolume">{fmt(fp.modelMaxMlKg)} mL/kg</Prov> per bolus
            </>
          ) : (
            'het model berekent geen effect: gevolg onbekend'
          )}
          {' · '}{item.route}
        </div>
        {info && (
          <details className="rx-model">
            <summary className="small">Wat het model doet</summary>
            <span className="small">{info.effects.join(', ')}.</span>
            {info.limits.map((l) => <div key={l} className="small warn">Niet in het model: {l}.</div>)}
          </details>
        )}
      </th>
      <td className="tab small">
        {item.kind === 'infusion' && info ? (current > 0 ? `${doseText(current)} ${info.unit}` : paused ? `stand-by (${doseText(kept as number)} ${info.unit})` : resuming ? (resuming.state === 'stopt' ? `stand-by, stopt om ${runner.clock(resuming.stopAt ?? runner.t)}` : `stand-by, hervat op ${doseText(resuming.dose)} ${info.unit}`) : 'uit') : ''}
        {item.kind === 'infusion' && drug && current > 0 && <div className="muted">{pumpText(drug, current, w, conc)}</div>}
        {item.kind === 'infusion' && drug && (current > 0 || paused || resuming) && <div className="muted rx-lumen">{lumen ? lumenLabel(runner.scenario, lumen) : NO_LUMEN_NOTE}</div>}
        {pending.map((o) => <div key={o.id} className="muted">opgedragen, start {runner.clock(o.readyAt)}</div>)}
      </td>
      <td>
        <label className="dose-input">
          <input
            type="text"
            inputMode="decimal"
            value={dose}
            onChange={(e) => { setDose(e.target.value); typed.current = true; setArmed(false); setDone(null); }}
            aria-label={fluid ? `Volume ${item.label} in mL` : `Dosis ${item.label} in ${item.unit}`}
          />
          <span className="unit">{item.unit}</span>
          {rate !== null && <span className="muted small tab">= {fmt(rate, rate < 10 ? 1 : 0)} mL/u</span>}
          {item.kind === 'bolus' && valid && <span className="muted small tab">= {doseText(val * w)} {item.unit.replace('/kg', '')} totaal</span>}
          {fluid && valid && <span className="muted small tab">= {fmt(val / w, 1)} mL/kg</span>}
        </label>
        {fluid && (
          <label className="small rx-dur">
            in
            <select value={min} onChange={(e) => setMin(Number(e.target.value))} aria-label={`Inloopduur ${item.label}`}>
              {DURATIONS.map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        )}
        {plan && <div className="muted small">{plan.kind === 'infuus_stop' ? 'stoppen' : plan.kind === 'infuus_hervat' ? 'hervat' : 'start'} ca. {minutes(plan.readyAt - runner.t)} na de opdracht{plan.prefilled ? ' (ligt klaar)' : ''}</div>}
        {tenfold && <div className="warn small" role="alert">≥ 10× de gebruikelijke maximale dosis: mogelijk een tienvoudige fout.</div>}
        {outside && <div className="warn small" role="alert">Boven het gemodelleerde bereik: gevolg onbekend. Het beloop telt daarna niet mee.</div>}
        {above && !outside && <div className="warn small">Boven de gebruikelijke dosis.</div>}
        {fluidWarn && <div className="warn small" role="alert">Meer dan {fmt(fp.maxWarnMlKg)} mL/kg in één bolus. Controleer volume en gewicht.</div>}
        {!item.modelled && armed && <div className="warn small" role="alert">Dit middel is niet gemodelleerd: het model laat geen effect zien en het beloop is daarna niet betrouwbaar.</div>}
        {done && <div className="ok small" aria-live="polite">{done}</div>}
      </td>
      <td>
        <button className={`btn${armed ? ' danger' : ''}`} onClick={give} disabled={!action || (paused && action?.type === 'infusion_set' && action.dose > 0)}>{armed ? 'Toch opdragen' : 'Opdragen'}</button>
        {paused && (
          <button className="btn" onClick={give} disabled={!action || action.type !== 'infusion_set' || action.dose <= 0}>Hervatten</button>
        )}
        {item.kind === 'infusion' && info && (current > 0 || paused) && (
          <button className="btn ghost" onClick={() => { onAct({ type: 'infusion_set', drug: item.id as InfusionDrugId, dose: 0 }); setDone('Opgedragen: stoppen'); }}>Stop</button>
        )}
        {standby && current > 0 && (
          <button className="btn ghost" onClick={() => { onAct({ type: 'infusion_set', drug: item.id as InfusionDrugId, dose: 0, standby: true }); setDose(doseText(current)); typed.current = false; setDone('Opgedragen: stand-by'); }}>Stand-by</button>
        )}
      </td>
    </tr>
  );
}

/** The formulary id an order is about. */
function orderItem(o: Order): string | null {
  const a = o.action;
  if (a.type === 'infusion_set' || a.type === 'drug_bolus') return a.drug;
  if (a.type === 'fluid_bolus') return a.fluid;
  if (a.type === 'order_unmodelled') return a.item;
  return null;
}

/**
 * All orders, oldest first. An order given while the simulation is paused waits in the queue until the clock runs
 * again; it is shown at once, planned as if given now (which is when it will count).
 */
function allOrders(runner: ScenarioRunner): Order[] {
  const waiting = runner.queued().map((a, i) => {
    const plan = runner.planOrder(a);
    return plan ? { ...plan, id: -1 - i } : null;
  }).filter((o): o is Order => o !== null);
  return [...runner.orders, ...waiting];
}

/**
 * Orders with their state: being prepared until the start, then started (newest first). Round 5: an open order can be
 * withdrawn, and a second nurse can be asked; while paused, both show at once (they count when the clock runs).
 */
export function OrderList({ runner, limit, onAct }: { runner: ScenarioRunner; limit?: number; onAct?: (a: RunnerAction) => void }) {
  const queued = runner.queued();
  const cancelling = new Set(queued.flatMap((a) => (a.type === 'order_cancel' ? [a.orderId] : [])));
  const open = (o: Order) => o.startedAt === null && o.cancelledAt === null && !cancelling.has(o.id);
  const all = allOrders(runner).reverse();
  const shown = limit ? [...all.filter(open), ...all.filter((o) => !open(o)).slice(0, limit)] : all;
  const second = runner.nurses > 1 ? 'aan bed' : runner.calls.some((c) => c.who === 'verpleegkundige' && !c.delivered) || queued.some((a) => a.type === 'extra_nurse') ? 'onderweg' : null;
  return (
    <>
      {shown.length ? (
        <ol className="orders">
          {shown.map((o) => (
            <li key={o.id} className={o.cancelledAt !== null || cancelling.has(o.id) ? 'cancelled' : open(o) ? 'pending-order' : undefined}>
              <span>{o.label}{o.outOfModel && <span className="badge warn-badge">gevolg onbekend</span>}{o.lane === 'rea' && <span className="badge">reanimatieteam</span>}</span>
              <span className="muted small tab">
                opgedragen {runner.clock(o.t)} ·{' '}
                {o.cancelledAt !== null ? `ingetrokken ${runner.clock(o.cancelledAt)}` : cancelling.has(o.id) ? 'wordt ingetrokken' : o.startedAt === null ? `${o.kind === 'infuus_stop' ? 'stopt' : 'start'} ${runner.clock(o.readyAt)}` : `gestart ${runner.clock(o.startedAt)}`}
              </span>
              {onAct && open(o) && o.id > 0 && (
                <button className="btn ghost small" onClick={() => onAct({ type: 'order_cancel', orderId: o.id })} aria-label={`Intrekken: ${o.label}`}>Intrekken</button>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">Nog geen opdrachten.</p>
      )}
      {onAct && (all.some(open) || second) && (
        <div className="order-actions small">
          <span className="muted">{second === 'aan bed' ? 'Twee verpleegkundigen werken de opdrachten af.' : second === 'onderweg' ? 'Een tweede verpleegkundige is onderweg.' : 'Eén verpleegkundige werkt de opdrachten na elkaar af.'}</span>
          {!second && <button className="btn ghost small" onClick={() => onAct({ type: 'extra_nurse' })}>Tweede verpleegkundige vragen</button>}
        </div>
      )}
    </>
  );
}

/**
 * UI round U3 (F10 from the play session of 2 December): the medication that runs now, in its own tab, to change a
 * dose or stop a pump at once. Each row is the same row as in the prescribing panel (same checks and warnings); the
 * order goes to the nurse as before. Stand-by is new behaviour (IC round 17.1): the button has its place, but is off.
 */
export function MedicationPanel({ runner, onAct, onPrescribe }: { runner: ScenarioRunner; onAct?: (a: RunnerAction) => void; onPrescribe?: () => void }) {
  const w = runner.weightKg;
  // IC round 17.1 (S4): a pump on stand-by stays in the tab, with its dose and a button to resume.
  // Review R17.1 B7: the same pumps as the overview (one source), a resume that waits included.
  const rows = pumpRows(runner);
  const running = FORMULARY.filter((f) => f.kind === 'infusion' && f.modelled && rows.some((x) => x.id === f.id));
  const maintLumen = rows.find((x) => x.id === MAINTENANCE)?.lumen;
  const fluids = runner.patient.fluids;
  return (
    <div className="med-panel">
      {running.length > 0 ? (
        <table className="dose-table rx-table">
          <thead>
            <tr><th scope="col">Pomp</th><th scope="col">Nu</th><th scope="col">Nieuwe dosis</th><th scope="col"><span className="sr-only">Actie</span></th></tr>
          </thead>
          <tbody>
            {running.map((f) => (onAct ? <RxRow key={f.id} item={f} runner={runner} onAct={onAct} standby /> : (
              <tr key={f.id} data-item={f.id}>
                <th scope="row"><span className="rx-name">{f.label}</span></th>
                <td className="tab small">{doseText(runner.snap.infusions[f.id as DrugId] ?? 0)} {f.unit}</td>
                <td /><td />
              </tr>
            )))}
          </tbody>
        </table>
      ) : (
        <p className="muted small">Er loopt geen pomp met medicatie.</p>
      )}
      <p className="muted small" id="standby-note">Stand-by: de pomp staat stil en de spuit blijft aangesloten. Hervatten gaat zo snel als een dosiswijziging; na stoppen is opnieuw starten een nieuwe spuit.</p>
      <p className="warn small" data-testid="line-note">{LINE_NOTE}.</p>
      <ul className="med-other">
        {fluids.map((f, i) => (
          <li key={`f${i}`}><span>{FLUID_LABEL[f.fluid]} <span className="muted">bolus</span></span><span className="tab muted small">{fmt(f.rateMlS * 3600)} mL/u · nog {fmt(f.remainingMl)} mL</span></li>
        ))}
        {runner.patient.maintenanceMlH > 0 && (
          <li data-testid="med-maintenance"><span>Onderhoud kristalloïd{maintLumen && <span className="muted small rx-lumen"> · {maintLumen}</span>}</span><span className="tab muted small">{fmt(runner.patient.maintenanceMlH)} mL/u ({fmt(runner.patient.maintenanceMlH / w, 1)} mL/kg/u) · niet aan te passen in de simulator</span></li>
        )}
      </ul>
      <section aria-label="Opdrachten">
        <h3 className="rx-h">Opdrachten</h3>
        <OrderList runner={runner} onAct={onAct} />
      </section>
      {onPrescribe && <button className="btn" onClick={onPrescribe}>Ander middel voorschrijven</button>}
    </div>
  );
}

