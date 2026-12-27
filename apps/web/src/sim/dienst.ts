/**
 * Round 15.1: the shift in the app. The shift's clock runs here, outside every screen, so the ICU patient goes on while
 * the learner is in the MDO (docs/rondes/ronde-15.md). The screens only read the shift and report what holds the clock.
 */
import { Dienst, DienstPresetSchema, escalatieTekst, type DienstContext, type DienstPreset, type DienstPresetInvoer, type WachtrijItem } from '@dsim/scenario';
import { DIENSTEN, scenarioById } from '@dsim/content';
import { MDO_CASES } from '../mdo/cases';
import { alarmLabel } from '../icu/format';
import { appLevelNu, finalize, hourIndex, levelFor, setLast, type FinishedRun } from './session';

export const DIENST_CONTEXT: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    // Round 15.2: what the panel decides without the learner is its leaning from the case (the first option it defends).
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id), ...(c.tendency.options[0] === undefined ? {} : { neiging: c.tendency.options[0] }) } : undefined;
  },
};

export { DIENSTEN };

/**
 * What the screen says about what is not modelled (honest labelling, round 15.2 T9): a consequence is a message, a
 * decision without the learner or a call; never a change in the patient.
 */
export function dienstLabel(d: Dienst | DienstPreset): string {
  const zonder = d instanceof Dienst ? d.mdo.deadlineStap === null : d.mdo.deadline_s === undefined;
  const mdo = zonder ? ' In deze dienst heeft het MDO geen deadline: te laat komen heeft daar geen gevolg.' : '';
  return `Een gevolg van te laat komen is een bericht, een telefoontje of een besluit zonder jou; de patiënt verandert niet. De verpleegkundige handelt niet zelf en de achterwacht komt niet aan bed.${mdo} Een score op je volgorde komt later (15.3).`;
}

interface DienstState {
  dienst: Dienst;
  /** The urimeter's start of the current clock hour, taken at the first step of the hour (D11). */
  uur: { idx: number; cum: number };
  /** Draft text in the MDO: screen state, not an action (kept when the learner leaves the meeting). */
  concept: { keuze: string | null; waarom: string };
  run: FinishedRun | null;
  timer: number | null;
  /** Hands the real time since the last tick to the shift; set while the clock runs (R15.1 B2). */
  bij: (() => void) | null;
  /** Tips already shown on the ICU in this shift (kept across visits, as the ICU alone keeps them per run). */
  tips: Set<number>;
}

let current: DienstState | null = null;
const states = new WeakMap<Dienst, DienstState>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeDienst(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * Start a shift from a preset (optionally with parts replaced, for tests). The clock stands still for the handover
 * until the learner goes to work.
 */
export function startDienst(id: string, over: Partial<Pick<DienstPresetInvoer, 'ic' | 'mdo' | 'duur_s' | 'telefoons'>> = {}): Dienst {
  stopKlok();
  const base = DIENSTEN.find((d) => d.id === id);
  if (!base) throw new Error(`Onbekende dienst ${id}`);
  const parsed = DienstPresetSchema.parse({ ...base, ...over });
  // The level chosen in the start menu holds in the shift as on the ICU alone, unless the preset fixes one.
  const sc = scenarioById(parsed.ic.scenario);
  const preset = parsed.ic.niveau || !sc ? parsed : { ...parsed, ic: { ...parsed.ic, niveau: levelFor(sc, appLevelNu()) } };
  // Held for the handover from the first moment: nothing rings before the learner goes to work (review R15.2a B4).
  const d = new Dienst(preset, DIENST_CONTEXT, [], { stil: ['overdracht'] });
  const s = d.runner.scenario;
  const st: DienstState = { dienst: d, uur: { idx: hourIndex(s, d.runner.t), cum: d.runner.snap.urineCum }, concept: { keuze: null, waarom: '' }, run: null, timer: null, bij: null, tips: new Set<number>() };
  d.naStap.push((x) => {
    const idx = hourIndex(s, x.runner.t);
    if (idx !== st.uur.idx) st.uur = { idx, cum: x.runner.snap.urineCum };
  });
  states.set(d, st);
  current = st;
  emit();
  return d;
}

export function huidigeDienst(): Dienst | null {
  return current?.dienst ?? null;
}

export function uurStart(d: Dienst): { idx: number; cum: number } {
  return (states.get(d) as DienstState).uur;
}

export function tipsGezien(d: Dienst): Set<number> {
  return (states.get(d) as DienstState).tips;
}

export function mdoConcept(d: Dienst): DienstState['concept'] {
  return (states.get(d) as DienstState).concept;
}

/** Real-time clock of the shift: a fixed tick, independent of which screen is open (as the ICU screen's own loop). */
const TICK_MS = 100;
export function startKlok(onTick: () => void): void {
  const st = current;
  if (!st || st.timer !== null || typeof window === 'undefined') return;
  let last = performance.now();
  // Hand the real time up to now to the shift, under the hold state that held until now.
  const bij = () => {
    const now = performance.now();
    if (st.dienst.status === 'loopt') st.dienst.verstreken((now - last) / 1000);
    last = now;
  };
  st.bij = bij;
  st.dienst.voorStil = bij;
  st.timer = window.setInterval(() => {
    bij();
    if (st.dienst.status !== 'loopt') stopKlok();
    onTick();
  }, TICK_MS);
}

export function stopKlok(): void {
  if (current?.timer != null && typeof window !== 'undefined') {
    current.bij?.();
    window.clearInterval(current.timer);
  }
  if (current) {
    current.timer = null;
    current.bij = null;
    current.dienst.voorStil = null;
  }
}

/** What holds the clock, from the ICU screen's state; in a shift the handover belongs to the shift, not the ICU. */
export function klokStilRedenen(s: { dialog: string | null; mdoOpen: boolean; handover: boolean; interpretLab: boolean }, inDienst: boolean): string[] {
  const out: string[] = [];
  if (s.dialog === 'call') out.push('bellen');
  if (!inDienst && (s.dialog === 'mdo' || s.mdoOpen)) out.push('mdo');
  if (!inDienst && s.handover) out.push('overdracht');
  if (s.interpretLab) out.push('interpretatie');
  return out;
}

const PRIO_NL: Record<string, string> = { high: 'hoog', medium: 'middel', low: 'laag' };

const TAAK_NL: Record<string, string> = { ic: 'IC', mdo: 'MDO', telefoon: 'Telefoon' };

/** What an item says, without time and task (an alarm with the label the monitor gives). */
function itemTekst(d: Dienst, x: WachtrijItem, namesRhythms: boolean): string {
  if (x.soort === 'alarm') return `Alarm (${PRIO_NL[x.prioriteit ?? 'low']}): ${alarmLabel({ id: x.alarm ?? '', label: x.tekst }, namesRhythms)}${x.eind !== null ? ` (voorbij om ${d.klok(x.eind)})` : ''}`;
  // The nurse's call names the alarm as the monitor does (the core text avoids blind terms whatever the setting).
  if (x.soort === 'telefoon' && x.alarm !== undefined && x.bron !== null) {
    const a = d.wachtrij.find((y) => y.id === x.bron);
    // Tegenlezing aanvulling T3: a lapsed call says so in the queue too, not only in the overview.
    const vervallen = d.telefoon.gesprek(x.telefoon ?? '')?.status === 'vervallen' ? ' (vervallen)' : '';
    if (a) return escalatieTekst(x.beller ?? '', alarmLabel({ id: a.alarm ?? '', label: a.tekst }, namesRhythms), (x.stap - a.stap) * d.dt) + vervallen;
  }
  return x.tekst;
}

/** One queue line: time of day, task (or "Gevolg") and what happened. */
export function wachtrijRegel(d: Dienst, x: WachtrijItem, namesRhythms: boolean): string {
  const taak = x.soort === 'gevolg' ? 'Gevolg' : TAAK_NL[x.taak] ?? x.taak;
  return `${d.klok(x.stap)} · ${taak} · ${itemTekst(d, x, namesRhythms)}`;
}

/** Where the button of a queue item goes, and what it says (les 22: the button does what the item says). */
export function wachtrijKnop(d: Dienst, x: WachtrijItem): { label: string; doe: () => boolean } | null {
  if (x.soort === 'telefoon') {
    const g = d.telefoon.gesprek(x.telefoon ?? '');
    if (g?.status !== 'gaat over') return null;
    return { label: d.lijn ? 'Ophangen en opnemen' : 'Opnemen', doe: () => {
      const lijn = d.lijn;
      if (lijn) d.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: lijn.id } });
      return d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: g.id } });
    } };
  }
  if (x.taak === 'telefoon') return { label: 'Naar het overzicht', doe: () => { d.kies('overzicht'); return true; } };
  return { label: x.taak === 'ic' ? 'Naar de IC' : x.taak === 'mdo' ? 'Naar het MDO' : `Naar ${x.taak}`, doe: () => { d.kies(x.taak); return true; } };
}

/** Structural: how many of the newest queue items the shift bar shows (layout, not a clinical value). */
export const WACHTRIJ_REGELS = 4;
/**
 * The queue lines the shift bar shows: the newest ones, and every call that still rings, however old (review R15.2a B1):
 * its line holds the only button to pick it up. In the order they arose.
 */
export function wachtrijZichtbaar(d: Dienst): WachtrijItem[] {
  const nieuw = d.nieuw();
  const vanaf = nieuw.length - WACHTRIJ_REGELS;
  // `nieuw` holds a call only while it rings.
  return nieuw.filter((x, i) => i >= vanaf || x.soort === 'telefoon');
}

export interface OverzichtRegel {
  /** Queue item id (for a queue row). */
  item: number | null;
  stap: number;
  klok: string;
  bron: 'wachtrij' | 'wissel' | 'besluit' | 'telefoon' | 'einde';
  taak: string;
  tekst: string;
  gezien: number | null;
  gezienKlok: string | null;
  /** Seconds from arising to seen (the clock shows minutes only). */
  gezienNaS: number | null;
  /** The item arose with its task on screen: seen as it arose, not after a switch (D4). */
  inBeeld: boolean;
  /** Round 15.2 (T14): from the shift's own bookkeeping, converted with the ICU runner's clock. */
  urgentie: string | null;
  deadline: number | null;
  deadlineKlok: string | null;
  /** "geen deadline in dit model" where the model has none (T9), else the time of day. */
  deadlineTekst: string;
  opgepakt: number | null;
  opgepaktKlok: string | null;
  /** (picked up − deadline) × dt; null without a deadline or while not picked up. */
  teLaatS: number | null;
  /** "op tijd" only for an item with a deadline that was picked up in time; never for an item without one (T9). */
  teLaatTekst: string;
  /** Text of the consequence item, if the deadline passed with a consequence. */
  gevolg: string | null;
}

const LEEG = { item: null, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false, urgentie: null, deadline: null, deadlineKlok: null, deadlineTekst: '', opgepakt: null, opgepaktKlok: null, teLaatS: null, teLaatTekst: '', gevolg: null } as const;

function teLaatTekst(x: WachtrijItem, dt: number, d?: Dienst): string {
  if (x.deadline === null) return '';
  // Tegenlezing T3: picking up and hanging up is not an answer; say so rather than "op tijd".
  const g = x.telefoon === undefined || !d ? undefined : d.telefoon.gesprek(x.telefoon);
  if (g?.status === 'afgebroken' && x.teLaat !== null) return `opgehangen zonder antwoord${x.teLaat > 0 ? ` (${x.teLaat * dt} s te laat opgenomen)` : ''}`;
  // Aanvulling A2: the nurse's call lapsed because her alarm stopped or the case ended; not "op tijd", not "niet opgepakt".
  if (g?.status === 'vervallen') return 'vervallen: het alarm waarover zij belde stopte of de casus eindigde; geen achterwacht. Dat zegt niets over hoe het met de patiënt gaat';
  if (x.teLaat === null) return 'niet opgepakt';
  return x.teLaat === 0 ? 'op tijd' : `${x.teLaat * dt} s te laat`;
}

const FOCUS_NL: Record<string, string> = { ic: 'Naar de IC', mdo: 'Naar het MDO', overzicht: 'Naar het overzicht' };

function optieLabel(d: Dienst, keuze: string): string {
  return MDO_CASES.find((c) => c.id === d.mdo.casus.id)?.options.find((o) => o.id === keuze)?.label ?? keuze;
}

/** A phone action as an overview row: who, and the answer as its label. */
function telefoonRegel(d: Dienst, a: { type: string; id: string; keuze?: string }): string {
  const g = d.telefoon.gesprek(a.id);
  const wie = g?.beller ?? a.id;
  if (a.type === 'opnemen') return `Opgenomen: ${wie}`;
  if (a.type === 'ophangen') return `Opgehangen: ${wie}`;
  return `Antwoord aan ${wie}: ${g?.keuzes.find((c) => c.id === a.keuze)?.label ?? a.keuze ?? ''}`;
}

/** The shift on one time line, from the shift's own bookkeeping (lesson 1): nothing is computed again. */
export function dienstOverzicht(d: Dienst, namesRhythms = true): OverzichtRegel[] {
  const klok = (k: number) => d.klok(k);
  const rows: OverzichtRegel[] = [];
  for (const x of d.wachtrij) {
    const g = x.gevolg === null ? null : d.wachtrij.find((y) => y.id === x.gevolg) ?? null;
    rows.push({
      ...LEEG, item: x.id, stap: x.stap, klok: klok(x.stap), bron: 'wachtrij', taak: x.taak, tekst: itemTekst(d, x, namesRhythms),
      gezien: x.gezien, gezienKlok: x.gezien === null ? null : klok(x.gezien), gezienNaS: x.gezien === null ? null : (x.gezien - x.stap) * d.dt, inBeeld: x.inBeeld,
      urgentie: x.urgentie, deadline: x.deadline, deadlineKlok: x.deadline === null ? null : klok(x.deadline),
      deadlineTekst: x.deadline === null ? 'geen deadline in dit model' : klok(x.deadline),
      opgepakt: x.opgepakt, opgepaktKlok: x.opgepakt === null ? null : klok(x.opgepakt),
      teLaatS: x.teLaat === null ? null : x.teLaat * d.dt, teLaatTekst: teLaatTekst(x, d.dt, d), gevolg: g ? itemTekst(d, g, namesRhythms) : null,
    });
  }
  // Switches and the decision in the order of the shift log, also within one step (R15.1 B8). The decision is the
  // MDO line of its step (a proposal that the end of the shift cut off has no decision and no row).
  const b = d.mdo.besluit;
  for (const r of d.log.regels) {
    if (r.soort === 'focus') rows.push({ ...LEEG, stap: r.stap, klok: klok(r.stap), bron: 'wissel', taak: 'dienst', tekst: FOCUS_NL[r.focus] ?? r.focus });
    else if (r.soort === 'handeling' && r.taak === 'mdo' && b && r.stap === b.stap) rows.push({ ...LEEG, stap: b.stap, klok: klok(b.stap), bron: 'besluit', taak: 'mdo', tekst: `Voorstel aan het MDO: ${optieLabel(d, b.keuze)}` });
    else if (r.soort === 'handeling' && r.taak === 'telefoon') rows.push({ ...LEEG, stap: r.stap, klok: klok(r.stap), bron: 'telefoon', taak: 'telefoon', tekst: telefoonRegel(d, r.actie) });
  }
  const z = d.mdo.zonderJou;
  if (z) rows.push({ ...LEEG, stap: z.stap, klok: klok(z.stap), bron: 'besluit', taak: 'mdo', tekst: `Het MDO besloot zonder jou${z.aanwezig ? 'w voorstel' : ''}: ${optieLabel(d, z.keuze)} (de neiging van het panel)` });
  if (d.log.eind_stap !== null) {
    const k = d.log.eind_stap;
    const mdo = d.mdo.status === 'niet afgerond' ? ' Het MDO is niet afgerond.' : '';
    const open = d.telefoon.gesprekken.filter((g) => g.status === 'niet beantwoord').map((g) => g.beller);
    const af = d.telefoon.gesprekken.filter((g) => g.status === 'afgebroken' && g.keuzes.length > 0).map((g) => g.beller);
    const tel = `${open.length ? ` Niet beantwoord: ${open.join(', ')}.` : ''}${af.length ? ` Opgehangen zonder antwoord: ${af.join(', ')}.` : ''}`;
    rows.push({ ...LEEG, stap: k, klok: klok(k), bron: 'einde', taak: 'dienst', tekst: `Einde van de dienst (${d.log.eind_reden}).${mdo}${tel}` });
  }
  // Stable: rows of the same step keep the order above (queue, then the log lines as recorded, then the end).
  return rows.map((x, i) => ({ x, i })).sort((a, b) => a.x.stap - b.x.stap || a.i - b.i).map((y) => y.x);
}

/** End of the shift: the ICU run goes to the debrief as an own run, labelled as played in this shift (lesson 33). */
export function sluitDienst(d: Dienst): FinishedRun {
  const st = states.get(d) as DienstState;
  if (st.run) return st.run;
  if (d.status === 'loopt') d.beeindig();
  stopKlok();
  const label = `${d.runner.scenario.id} · eigen run in dienst ${d.preset.id} · ${new Date().toLocaleString('nl-NL')}`;
  st.run = finalize(d.runner, 'eigen run', label, { maxSpeed: 1, dienst: { id: d.preset.id, titel: d.preset.titel } });
  emit();
  return st.run;
}

/** The debrief button of a shift: opens the shift's own ICU run, whatever run was viewed in between (R15.1 B1). */
export function openDienstDebrief(d: Dienst): FinishedRun {
  const run = sluitDienst(d);
  setLast(run);
  return run;
}

export function dienstNoot(run: FinishedRun): string | null {
  return run.dienst ? `Gespeeld in de dienst ${run.dienst.id} (${run.dienst.titel}), naast een MDO-bespreking op dezelfde klok.` : null;
}

/** Test hook for the end-to-end checks: read the shift and step it without waiting. */
if (typeof window !== 'undefined') {
  const w = window as unknown as { dsim?: Record<string, unknown> };
  const hook = {
    state: () => {
      const d = huidigeDienst();
      if (!d) return null;
      return {
        stap: d.stapIndex, klok: d.klok(), status: d.status, focus: d.focus, stil: d.stilOm, icT: d.runner.t, icStatus: d.runner.status,
        mdo: { status: d.mdo.status, geopend: d.mdo.geopend, besluit: d.mdo.besluit, zonderJou: d.mdo.zonderJou, deadline: d.mdo.deadlineStap }, wachtrij: d.wachtrij, log: d.log,
        telefoon: d.telefoon.gesprekken, lijn: d.lijn?.id ?? null, nieuw: d.nieuw().map((x) => x.id),
        overzicht: dienstOverzicht(d),
        urineCum: d.runner.snap.urineCum, uur: uurStart(d),
      };
    },
    /** Start a shift with parts of the preset replaced (a check that needs its own calls); open its screen after this. */
    start: (id: string, over: Parameters<typeof startDienst>[1]) => startDienst(id, over).stapIndex,
    /** Take n steps now (the clock may be paused: a check must not race the clock, lesson 19). */
    stappen: (n: number) => {
      const d = huidigeDienst();
      for (let i = 0; i < n && d && d.status === 'loopt'; i++) d.stap();
      emit();
      return d?.stapIndex ?? null;
    },
    activeAlarms: () => huidigeDienst()?.runner.activeAlarms().map((a) => a.id) ?? [],
  };
  // session.ts (imported above) has set window.dsim already; add to it without replacing its hooks.
  w.dsim = { ...(w.dsim ?? {}), dienst: hook };
}
