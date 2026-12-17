/**
 * Round 15.1: the shift in the app. The shift's clock runs here, outside every screen, so the ICU patient goes on while
 * the learner is in the MDO (docs/rondes/ronde-15.md). The screens only read the shift and report what holds the clock.
 */
import { Dienst, DienstPresetSchema, type DienstContext, type DienstPresetInvoer, type WachtrijItem } from '@dsim/scenario';
import { DIENSTEN, scenarioById } from '@dsim/content';
import { MDO_CASES } from '../mdo/cases';
import { alarmLabel } from '../icu/format';
import { appLevelNu, finalize, hourIndex, levelFor, setLast, type FinishedRun } from './session';

export const DIENST_CONTEXT: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id), neiging: c.tendency.options[0] } : undefined;
  },
};

export { DIENSTEN };

/** What the screen says about what is not modelled (honest labelling, round 15.2a T9). */
export const DIENST_NIET_GEMODELLEERD =
  'Een alarm dat niemand ziet, belt de verpleegkundige door. De verpleegkundige handelt niet zelf en de achterwacht komt niet aan bed: een gevolg is een bericht of een besluit zonder jou, de patiënt verandert er niet door. Een score op je volgorde komt later (15.3).';

/** The sentence for one shift: a shift whose MDO has no deadline says so (D1). */
export function dienstNietGemodelleerd(d: Dienst): string {
  return d.mdo.deadlineStap === null ? `${DIENST_NIET_GEMODELLEERD} Het MDO in deze dienst wacht op je tot het einde.` : DIENST_NIET_GEMODELLEERD;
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
  /** How often the pager sounded (for the end-to-end check that a consequence reaches the learner, lesson 25). */
  piepers: number;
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
export function startDienst(id: string, over: Partial<Pick<DienstPresetInvoer, 'ic' | 'mdo' | 'duur_s' | 'telefoon'>> = {}): Dienst {
  stopKlok();
  const base = DIENSTEN.find((d) => d.id === id);
  if (!base) throw new Error(`Onbekende dienst ${id}`);
  const parsed = DienstPresetSchema.parse({ ...base, ...over });
  // The level chosen in the start menu holds in the shift as on the ICU alone, unless the preset fixes one.
  const sc = scenarioById(parsed.ic.scenario);
  const preset = parsed.ic.niveau || !sc ? parsed : { ...parsed, ic: { ...parsed.ic, niveau: levelFor(sc, appLevelNu()) } };
  const d = new Dienst(preset, DIENST_CONTEXT);
  const s = d.runner.scenario;
  const st: DienstState = { dienst: d, uur: { idx: hourIndex(s, d.runner.t), cum: d.runner.snap.urineCum }, concept: { keuze: null, waarom: '' }, run: null, timer: null, bij: null, tips: new Set<number>(), piepers: 0 };
  d.naStap.push((x) => {
    const idx = hourIndex(s, x.runner.t);
    if (idx !== st.uur.idx) st.uur = { idx, cum: x.runner.snap.urineCum };
  });
  d.stil('overdracht', true);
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

/**
 * Does the pager sound? Yes when the queue holds an item that was not new before (tegenlezing T2: by id, not by count,
 * so a missed call that gives way to its consequence in the same step still sounds). Adds the new ids to `bekend`.
 */
export function pieperNodig(d: Dienst, bekend: Set<number>): boolean {
  let nieuw = false;
  for (const x of d.nieuw()) {
    if (!bekend.has(x.id)) nieuw = true;
    bekend.add(x.id);
  }
  return nieuw;
}

/** The pager sounded for something new in the queue. */
export function telPieper(d: Dienst): void {
  const st = states.get(d);
  if (st) st.piepers++;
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
const TAAK_NL: Record<string, string> = { ic: 'IC', mdo: 'MDO', telefoon: 'Telefoon', dienst: 'Dienst' };
export const taakNl = (t: string): string => TAAK_NL[t] ?? t;

/** What a queue item says, with an alarm's label as the monitor gives it (the core text names no label). */
function itemTekst(d: Dienst, x: WachtrijItem, namesRhythms: boolean): string {
  if (x.soort === 'alarm') return `Alarm (${PRIO_NL[x.prioriteit ?? 'low']}): ${alarmLabel({ id: x.alarm ?? '', label: x.tekst }, namesRhythms)}${x.eind !== null ? ` (voorbij om ${d.klok(x.eind)})` : ''}`;
  if (x.soort === 'telefoon' && x.alarm !== undefined && x.bron !== undefined) {
    const a = d.wachtrij.find((y) => y.id === x.bron) as WachtrijItem;
    const g = d.telefoon.gesprek(x.gesprek ?? '');
    return `${g?.beller ?? 'Verpleegkundige'} belt: ${alarmLabel({ id: a.alarm ?? '', label: a.tekst }, namesRhythms)}, al ${(x.stap - a.stap) * d.dt} s`;
  }
  return x.tekst;
}

/** What the caller on the line says, with the alarm and how long already for the nurse (tegenlezing T8). */
export function gesprekTekst(d: Dienst, namesRhythms: boolean): string | null {
  const g = d.telefoon.lijn;
  if (!g) return null;
  const x = d.wachtrij.find((y) => y.id === g.item);
  return g.alarm !== undefined && x ? `${itemTekst(d, x, namesRhythms)}. Niemand heeft het alarm gezien.` : g.tekst;
}

/** One queue line: time of day, task and what happened (an alarm with the label the monitor gives). */
export function wachtrijRegel(d: Dienst, x: WachtrijItem, namesRhythms: boolean): string {
  return `${d.klok(x.stap)} · ${taakNl(x.taak)} · ${itemTekst(d, x, namesRhythms)}`;
}

export interface OverzichtRegel {
  stap: number;
  klok: string;
  bron: 'wachtrij' | 'wissel' | 'besluit' | 'antwoord' | 'einde';
  taak: 'ic' | 'mdo' | 'telefoon' | 'dienst';
  /** Queue item id (queue rows only). */
  item: number | null;
  urgentie: string | null;
  /** Round 15.2a, from the item itself (lesson 1, 28): deadline, picked up, steps late × dt, and the consequence. */
  deadline: number | null;
  deadlineKlok: string | null;
  /** Says "geen deadline in dit model" for a queue item without a deadline; never "op tijd" (T9). */
  deadlineTekst: string | null;
  opgepakt: number | null;
  opgepaktKlok: string | null;
  teLaatS: number | null;
  gevolg: string | null;
  tekst: string;
  gezien: number | null;
  gezienKlok: string | null;
  /** Seconds from arising to seen (the clock shows minutes only). */
  gezienNaS: number | null;
  /** The item arose with its task on screen: seen as it arose, not after a switch (D4). */
  inBeeld: boolean;
}

/** How a call ended, in the words of the overview (tegenlezing T4: never an empty or "op tijd" row). */
const GESPREK_NL: Record<string, string> = {
  gepland: 'nog niet overgegaan', 'gaat over': 'gaat over', 'aan de lijn': 'aan de lijn', beantwoord: 'beantwoord', afgebroken: 'afgebroken',
  'niet opgenomen': 'niet opgenomen', vervallen: 'vervallen: het alarm werd gezien of stopte, of de casus eindigde', 'niet beantwoord': 'niet beantwoord bij het einde van de dienst',
};

const FOCUS_NL: Record<string, string> = { ic: 'Naar de IC', mdo: 'Naar het MDO', overzicht: 'Naar het overzicht' };

/** The shift on one time line, from the shift's own bookkeeping (lesson 1): nothing is computed again. */
export function dienstOverzicht(d: Dienst, namesRhythms = true): OverzichtRegel[] {
  const klok = (k: number) => d.klok(k);
  const rows: OverzichtRegel[] = [];
  const leeg = { item: null, urgentie: null, deadline: null, deadlineKlok: null, deadlineTekst: null, opgepakt: null, opgepaktKlok: null, teLaatS: null, gevolg: null };
  for (const x of d.wachtrij) {
    rows.push({
      stap: x.stap, klok: klok(x.stap), bron: 'wachtrij', taak: x.taak, tekst: x.soort === 'telefoon' ? `${itemTekst(d, x, namesRhythms)} (${GESPREK_NL[d.telefoon.gesprek(x.gesprek ?? '')?.status ?? ''] ?? '?'})` : itemTekst(d, x, namesRhythms), gezien: x.gezien, gezienKlok: x.gezien === null ? null : klok(x.gezien), gezienNaS: x.gezien === null ? null : (x.gezien - x.stap) * d.dt, inBeeld: x.inBeeld,
      item: x.id, urgentie: x.urgentie, deadline: x.deadline, deadlineKlok: x.deadline === null ? null : klok(x.deadline),
      deadlineTekst: x.deadline === null ? 'geen deadline in dit model' : klok(x.deadline),
      opgepakt: x.opgepakt, opgepaktKlok: x.opgepakt === null ? null : klok(x.opgepakt),
      teLaatS: x.teLaat === null ? null : x.teLaat * d.dt,
      gevolg: x.gevolg === null ? null : itemTekst(d, d.wachtrij.find((y) => y.id === x.gevolg) as WachtrijItem, namesRhythms),
    });
  }
  // Switches and the decision in the order of the shift log, also within one step (R15.1 B8). The decision is the
  // MDO line of its step (a proposal that the end of the shift cut off has no decision and no row).
  const b = d.mdo.besluit;
  for (const r of d.log.regels) {
    if (r.soort === 'focus') rows.push({ ...leeg, stap: r.stap, klok: klok(r.stap), bron: 'wissel', taak: 'dienst', tekst: FOCUS_NL[r.focus] ?? r.focus, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
    else if (r.soort === 'handeling' && r.taak === 'mdo' && b && !b.zonderJou && r.stap === b.stap) rows.push({ ...leeg, stap: b.stap, klok: klok(b.stap), bron: 'besluit', taak: 'mdo', tekst: `Voorstel aan het MDO: ${mdoOptie(d, b.keuze)}`, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
    else if (r.soort === 'handeling' && r.taak === 'telefoon' && r.actie.type === 'antwoord') {
      const keuze = r.actie.keuze;
      const g = d.telefoon.gesprekken.find((x) => x.antwoord?.stap === r.stap && x.antwoord.keuze === keuze);
      if (g) rows.push({ ...leeg, stap: r.stap, klok: klok(r.stap), bron: 'antwoord', taak: 'telefoon', tekst: `Antwoord aan ${g.beller}: ${g.keuzes.find((c) => c.id === keuze)?.label ?? keuze}`, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
    }
  }
  // Time on the phone (tegenlezing T8): answering and the end of the conversation, from the calls themselves.
  for (const g of d.telefoon.gesprekken) {
    if (g.opgenomen === null) continue;
    rows.push({ ...leeg, stap: g.opgenomen, klok: klok(g.opgenomen), bron: 'wissel', taak: 'dienst', tekst: `Telefoon opgenomen: ${g.beller}`, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
    if (g.einde !== null) rows.push({ ...leeg, stap: g.einde, klok: klok(g.einde), bron: 'wissel', taak: 'dienst', tekst: `Gesprek met ${g.beller} ${GESPREK_NL[g.status] ?? g.status}`, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
  }
  if (d.log.eind_stap !== null) {
    const k = d.log.eind_stap;
    const mdo = d.mdo.status === 'niet afgerond' ? ' Het MDO is niet afgerond.' : b?.zonderJou ? ` Het MDO is besloten zonder jou (${mdoOptie(d, b.keuze)}).` : '';
    rows.push({ ...leeg, stap: k, klok: klok(k), bron: 'einde', taak: 'dienst', tekst: `Einde van de dienst (${d.log.eind_reden}).${mdo}`, gezien: null, gezienKlok: null, gezienNaS: null, inBeeld: false });
  }
  // Stable: rows of the same step keep the order above (queue, then the log lines as recorded, then the end).
  return rows.map((x, i) => ({ x, i })).sort((a, b) => a.x.stap - b.x.stap || a.i - b.i).map((y) => y.x);
}

export function mdoOptie(d: Dienst, keuze: string): string {
  return MDO_CASES.find((c) => c.id === d.mdo.casus.id)?.options.find((o) => o.id === keuze)?.label ?? keuze;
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
        mdo: { status: d.mdo.status, geopend: d.mdo.geopend, besluit: d.mdo.besluit }, wachtrij: d.wachtrij, log: d.log,
        telefoon: d.telefoon.gesprekken, nieuw: d.nieuw().map((x) => x.id),
        overzicht: dienstOverzicht(d),
        urineCum: d.runner.snap.urineCum, uur: uurStart(d), piepers: states.get(d)?.piepers ?? 0,
      };
    },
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
