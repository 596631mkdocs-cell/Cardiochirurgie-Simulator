/**
 * Round 15.1 and 15.2a: the shift ("dienst"). One clock drives every task of the shift: an ICU patient (a ScenarioRunner) and a
 * planned MDO meeting (one of the separate MDO cases). The shift steps every task once per step; a task may take its
 * own sub-steps within a step (the OR computes in fixed steps of 1/120 s; round 15.2). What happens on the ICU while
 * the learner is elsewhere enters a queue with the moment it arose and the moment the learner saw it.
 *
 * Round 15.2a: every queue item carries an urgency, a deadline (a step) and the consequence of missing it. An alarm nobody
 * looks at is phoned through by the nurse, and then passed to the back-up; the MDO decides without the learner after
 * its deadline; the telephone is a task of its own (one line). A consequence is a message, a decision without the
 * learner or an escalation: it never changes the patient (decision 3a). The escalation times come from the register.
 *
 * No DOM and no clinical numbers: the shift only orders time. Everything it records is a step index; times of day come
 * from the ICU runner's own clock, so the screen, the queue and the debrief read the same bookkeeping.
 */
import { z } from 'zod';
import { DEFAULT_RUNNER_DT, ScenarioRunner, TEST_NAME, type LogEntry, type RunnerAction } from './runner';
import type { InterpretableTest } from '@dsim/physio-engine';
import type { Level, Scenario } from './schema';

/**
 * Structural: the most real time one call of `verstreken` may cover, as in the ICU screen (`Math.min(1, …)`): a
 * stalled or hidden browser tab does not make the patient run on unseen afterwards.
 */
export const MAX_REAL_S_PER_CALL = 1;
/** Structural: the most steps one call of `verstreken` takes (the ICU screen takes at most 40 per tick). */
export const MAX_STEPS_PER_CALL = 40;
/** Structural: rounding margin when real time is summed in many small floating-point chunks (not a clinical value). */
const EPS = 1e-9;

export const DIENST_TAKEN = ['ic', 'mdo', 'telefoon'] as const;
/** Where the learner is: one of the tasks, or the shift overview. 'telefoon' only by answering a call. */
export type DienstFocus = 'ic' | 'mdo' | 'overzicht' | 'telefoon';

export const URGENTIES = ['hoog', 'middel', 'laag'] as const;
export type Urgentie = (typeof URGENTIES)[number];
const UrgentieSchema = z.enum(URGENTIES);

/** Structural: ids of the nurse's escalation calls start with this; a preset call may not use it. */
export const VERPLEEG_PREFIX = 'verpl-';

/** A telephone call in a preset (round 15.2a). Times in seconds; the deadline counts from the call's begin. */
export const TelefoonPresetSchema = z.object({
  id: z.string().min(1),
  beller: z.string().min(1),
  /** What the caller says when the learner answers. */
  tekst: z.string(),
  urgentie: UrgentieSchema,
  begin_s: z.number(),
  /** How long the phone rings before the caller gives up (seconds after begin_s). */
  deadline_s: z.number(),
  /** How long the conversation lasts before the learner can give an answer. */
  duur_s: z.number(),
  keuzes: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })),
  /** What happens when nobody answers before the deadline (shown as a queue item). */
  gevolg: z.string().min(1),
});
export type TelefoonPreset = z.infer<typeof TelefoonPresetSchema>;

export const DienstPresetSchema = z.object({
  id: z.string().min(1),
  titel: z.string().min(1),
  beschrijving: z.string(),
  ic: z.object({
    scenario: z.string().min(1),
    niveau: z.enum(['co-assistent', 'aios', 'specialist']).optional(),
    patient: z.number().int().min(0).default(0),
  }),
  mdo: z.object({
    casus: z.string().min(1),
    /** Start of the meeting in seconds after the start of the shift. */
    begin_s: z.number(),
    /** Round 15.2a: seconds after the start after which the panel decides without the learner (none: it waits). */
    deadline_s: z.number().optional(),
    urgentie: UrgentieSchema.default('middel'),
  }),
  /** Length of the shift in seconds; the shift ends then, whatever is still open. */
  duur_s: z.number(),
  /** Round 15.2a: calls from outside the ICU. */
  telefoon: z.array(TelefoonPresetSchema).default([]),
});
export type DienstPreset = z.infer<typeof DienstPresetSchema>;
/** A preset as written (defaults not yet filled in). */
export type DienstPresetInvoer = z.input<typeof DienstPresetSchema>;

/** What the shift needs to know about an MDO case: its options (the case text itself lives in the app). */
export interface DienstMdoCasus {
  id: string;
  titel: string;
  opties: string[];
  /** The option the panel leans to: its decision when it decides without the learner (round 15.2a). */
  neiging?: string;
}

export interface DienstContext {
  scenario: (id: string) => Scenario | undefined;
  mdoCasus: (id: string) => DienstMdoCasus | undefined;
}

export class DienstFout extends Error {
  constructor(readonly fouten: { veld: string; tekst: string }[]) {
    super(`De dienst kan niet starten: ${fouten.map((f) => `${f.veld}: ${f.tekst}`).join('; ')}`);
    this.name = 'DienstFout';
  }
}

/** First whole time index at or after t seconds (the MDO's start step; the number of steps in a shift). */
function stapVan(t: number, dt: number): number {
  return Math.ceil(t / dt - EPS);
}

/** Les 11: what cannot work is refused at the start, with the field it is about. */
export function dienstFouten(raw: unknown, ctx: DienstContext): { veld: string; tekst: string }[] {
  const parsed = DienstPresetSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => ({ veld: i.path.join('.') || '(dienst)', tekst: i.message }));
  const p = parsed.data;
  const out: { veld: string; tekst: string }[] = [];
  if (!(p.duur_s > 0) || !Number.isFinite(p.duur_s)) out.push({ veld: 'duur_s', tekst: `de duur moet een positief aantal seconden zijn (${p.duur_s})` });
  const s = ctx.scenario(p.ic.scenario);
  if (!s) out.push({ veld: 'ic.scenario', tekst: `onbekende casus ${p.ic.scenario}` });
  else {
    if (s.mdo?.moment !== undefined) out.push({ veld: 'ic.scenario', tekst: `${s.id} heeft een MDO aan bed; zo'n casus kan in 15.1 niet in een dienst` });
    if (p.ic.niveau && !(s.levels as string[]).includes(p.ic.niveau)) out.push({ veld: 'ic.niveau', tekst: `${s.id} kent het niveau ${p.ic.niveau} niet` });
  }
  if (!ctx.mdoCasus(p.mdo.casus)) out.push({ veld: 'mdo.casus', tekst: `onbekende MDO-casus ${p.mdo.casus}` });
  if (!Number.isFinite(p.mdo.begin_s) || p.mdo.begin_s < 0 || (p.duur_s > 0 && p.mdo.begin_s >= p.duur_s)) {
    out.push({ veld: 'mdo.begin_s', tekst: `het MDO moet binnen de dienst beginnen (0 tot ${p.duur_s} s; nu ${p.mdo.begin_s})` });
  } else if (p.duur_s > 0 && Number.isFinite(p.duur_s) && stapVan(p.mdo.begin_s, DEFAULT_RUNNER_DT) >= stapVan(p.duur_s, DEFAULT_RUNNER_DT)) {
    // Review R15.1 B6: the meeting opens at the first whole step at or after begin_s; that step must be in the shift.
    out.push({ veld: 'mdo.begin_s', tekst: `het MDO begint pas na de laatste stap van de dienst (begin ${p.mdo.begin_s} s, duur ${p.duur_s} s)` });
  }
  const mc = ctx.mdoCasus(p.mdo.casus);
  if (p.mdo.deadline_s !== undefined) {
    if (!Number.isFinite(p.mdo.deadline_s) || !(p.mdo.deadline_s > 0)) out.push({ veld: 'mdo.deadline_s', tekst: `de deadline van het MDO moet een positief aantal seconden zijn (${p.mdo.deadline_s})` });
    else if (mc && (mc.neiging === undefined || !mc.opties.includes(mc.neiging))) out.push({ veld: 'mdo.deadline_s', tekst: `${mc.id} heeft geen neiging van het panel; zonder die kan het MDO niet zonder jou besluiten` });
  }
  const ids = new Set<string>();
  p.telefoon.forEach((c, i) => {
    const v = (x: string) => `telefoon.${i}.${x}`;
    if (ids.has(c.id)) out.push({ veld: v('id'), tekst: `het telefoontje ${c.id} staat er twee keer in` });
    else if (c.id.startsWith(VERPLEEG_PREFIX)) out.push({ veld: v('id'), tekst: `een id die begint met ${VERPLEEG_PREFIX} is van de verpleegkundige` });
    ids.add(c.id);
    const binnen = Number.isFinite(c.begin_s) && c.begin_s >= 0 && Number.isFinite(p.duur_s) && stapVan(c.begin_s, DEFAULT_RUNNER_DT) < stapVan(p.duur_s, DEFAULT_RUNNER_DT);
    if (!binnen) out.push({ veld: v('begin_s'), tekst: `het telefoontje moet binnen de dienst overgaan (0 tot ${p.duur_s} s; nu ${c.begin_s})` });
    if (!Number.isFinite(c.deadline_s) || !(c.deadline_s > 0)) out.push({ veld: v('deadline_s'), tekst: `de deadline moet een positief aantal seconden zijn (${c.deadline_s})` });
    if (!Number.isFinite(c.duur_s) || !(c.duur_s > 0)) out.push({ veld: v('duur_s'), tekst: `de duur van het gesprek moet een positief aantal seconden zijn (${c.duur_s})` });
    // An answer can be given from the step at which the conversation is over; that step must lie inside the shift.
    else if (binnen && stapVan(c.begin_s, DEFAULT_RUNNER_DT) + stapVan(c.duur_s, DEFAULT_RUNNER_DT) >= stapVan(p.duur_s, DEFAULT_RUNNER_DT)) out.push({ veld: v('duur_s'), tekst: `het gesprek is pas klaar als de dienst eindigt; er kan dan niet meer geantwoord worden (begin ${c.begin_s} s + ${c.duur_s} s, dienst ${p.duur_s} s)` });
    if (c.keuzes.length === 0) out.push({ veld: v('keuzes'), tekst: 'een telefoontje met een vraag heeft ten minste één antwoord' });
    else if (new Set(c.keuzes.map((k) => k.id)).size !== c.keuzes.length) out.push({ veld: v('keuzes'), tekst: 'twee antwoorden met dezelfde id' });
  });
  return out;
}

/**
 * The task contract. A task advances one shift step at a time: `stap(k)` takes it from time k·dt to (k+1)·dt. Input
 * for a task carries a time stamp on the shift clock (`nu()` when it was given); a task with sub-steps applies each
 * input in the sub-step that contains its stamp (see `DeelstapInvoer`). Whatever the frame rate, the same stamps give
 * the same course. The shift steps its tasks in a fixed order; tasks do not read each other's state within a step.
 */
export interface DienstTaak {
  readonly id: string;
  /** One step: from time k·dt to (k+1)·dt. After `tot`, it computes only what is left up to (k+1)·dt. */
  stap(k: number, dt: number): void;
  /**
   * Optional: compute ahead towards the continuous shift time τ (`Dienst.nu()`, always before the next step boundary),
   * so a task can be drawn up to date in every frame (the OR, round 15.2). Only sub-steps that lie wholly before τ;
   * the task itself decides how far its input lets it go (input that is a state, such as a hand position, may need a
   * sample at or after a sub-step's end), and may stop short of τ. The outcome must equal the outcome without `tot`:
   * `stap(k)` on the boundary finishes whatever is left. Called after every real-time advance while the clock runs.
   */
  tot?(tau: number, dt: number): void;
  /** The shift ends at time index k: the task closes what is open. */
  einde(k: number): void;
  /** The task has ended by itself and needs no more steps. */
  readonly klaar: boolean;
}

/**
 * Input with a time stamp on the shift clock, for a task that computes in `n` sub-steps per shift step. An input
 * stamped τ belongs to the sub-step [k·dt + j·h, k·dt + (j+1)·h) that contains τ, with h = dt/n; a stamp exactly on a
 * boundary belongs to the sub-step that starts there.
 */
export class DeelstapInvoer<T> {
  private items: { tau: number; v: T; seq: number }[] = [];
  private seq = 0;
  /** Highest global sub-step already computed (−1: none), and the step length it was computed with. */
  private gerekend = -1;
  private dt: number | null = null;
  constructor(readonly n: number) {
    if (!(n > 0) || !Number.isInteger(n)) throw new Error(`Het aantal deelstappen per stap moet een positief geheel getal zijn (${n}).`);
  }
  /**
   * Add an input stamped τ (s, shift clock). Refused (false) when τ is no time on the clock (not finite, negative) or
   * when its sub-step has already been computed: it would otherwise act later than its stamp, differently per frame
   * rate. A stamp taken from `Dienst.nu()` when the input is given is never late.
   */
  voegToe(tau: number, v: T): boolean {
    if (!Number.isFinite(tau) || tau < 0) return false;
    if (this.dt !== null && this.index(tau, this.dt) <= this.gerekend) return false;
    this.items.push({ tau, v, seq: this.seq++ });
    return true;
  }
  /** Global sub-step index of a stamp. */
  index(tau: number, dt: number): number {
    return Math.floor((tau * this.n) / dt + EPS);
  }
  /** The inputs of global sub-step g, in the order they were given, removed from the buffer. */
  neem(g: number, dt: number): T[] {
    this.dt = dt;
    if (g > this.gerekend) this.gerekend = g;
    const due = this.items.filter((x) => this.index(x.tau, dt) <= g).sort((a, b) => a.seq - b.seq);
    this.items = this.items.filter((x) => this.index(x.tau, dt) > g);
    return due.map((x) => x.v);
  }
}

export type WachtrijSoort = 'alarm' | 'uitslag' | 'oproep' | 'ic_einde' | 'mdo_begin' | 'telefoon' | 'gevolg';
export type WachtrijTaak = 'ic' | 'mdo' | 'telefoon';
export interface WachtrijItem {
  id: number;
  taak: WachtrijTaak;
  soort: WachtrijSoort;
  /** Time index (step count from 0) at which it arose: the time is stap · dt. */
  stap: number;
  /** Alarm priority, for an alarm. */
  prioriteit?: 'high' | 'medium' | 'low';
  /** Alarm id (for the label the monitor gives), for an alarm. */
  alarm?: string;
  /** For an alarm: the time index at which that alarm ended (null while it sounds, and for other kinds). */
  eind: number | null;
  /** Short text without the colleague's answer or the result itself (those are read in the task). */
  tekst: string;
  /** The learner had that task on screen when it arose: seen at once, not a queue item. */
  inBeeld: boolean;
  /** Time index at which the learner opened the task (a call: answered it); null while unseen. */
  gezien: number | null;
  /** Round 15.2a. */
  urgentie: Urgentie;
  /** Time index by which it must be picked up; null when this kind has no deadline in the model. */
  deadline: number | null;
  /**
   * Time index at which it was picked up (lesson 5: not "dealt with"): an alarm, result, call-back or the end of the
   * case when the learner opened the ICU; the MDO item when the learner entered the meeting; a call when answered.
   */
  opgepakt: number | null;
  /** Steps after the deadline at which it was picked up (0: in time); null without deadline or while not picked up. */
  teLaat: number | null;
  /** Id of the item that is the consequence of missing the deadline (an escalation call, the back-up, a decision). */
  gevolg: number | null;
  /** For a call: the call's id. */
  gesprek?: string;
  /** For an escalation or a consequence: the id of the item it came from. */
  bron?: number;
}

export type MdoTaakStatus = 'gepland' | 'open' | 'besloten' | 'besloten zonder jou' | 'niet afgerond';
export interface MdoBesluit {
  stap: number;
  keuze: string;
  waarom: string;
  /** Round 15.2a: the panel decided without the learner, with its own leaning (decision 1a). */
  zonderJou?: true;
}

export type TelefoonActie = { type: 'opnemen'; gesprek: string } | { type: 'ophangen' } | { type: 'antwoord'; keuze: string };
export type GesprekStatus = 'gepland' | 'gaat over' | 'aan de lijn' | 'beantwoord' | 'afgebroken' | 'niet opgenomen' | 'vervallen' | 'niet beantwoord';
/** A call during the shift: from a preset, or the nurse phoning an alarm through. Times are time indices. */
export interface Gesprek {
  id: string;
  beller: string;
  tekst: string;
  urgentie: Urgentie;
  begin: number;
  deadline: number;
  /** Steps the conversation lasts before an answer can be given (a call without choices ends then). */
  duur: number;
  keuzes: { id: string; label: string }[];
  gevolg: string;
  /** For the nurse's call: the alarm and its queue item. */
  alarm?: string;
  bron?: number;
  status: GesprekStatus;
  /** Queue item of this call (null while planned). */
  item: number | null;
  opgenomen: number | null;
  /** Time index at which the call ended (answered, hung up, given up, lapsed, end of the shift). */
  einde: number | null;
  antwoord: { stap: number; keuze: string } | null;
}
const OPEN_GESPREK: ReadonlySet<GesprekStatus> = new Set(['gepland', 'gaat over', 'aan de lijn']);

export type DienstHandeling =
  | { taak: 'ic'; actie: RunnerAction }
  | { taak: 'mdo'; actie: { type: 'voorleggen'; keuze: string; waarom: string } }
  | { taak: 'telefoon'; actie: TelefoonActie };

/**
 * A line of the shift log. Focus lines and actions are input; a 'gevolg' line records a consequence the shift itself
 * produced (lesson 1: the overview reads it from the log). A replay produces it again and checks nothing from it.
 */
export type DienstRegel =
  | { stap: number; soort: 'focus'; focus: DienstFocus }
  | ({ stap: number; soort: 'handeling' } & DienstHandeling)
  | { stap: number; soort: 'gevolg'; item: number; tekst: string };

export const DIENST_LOG_FORMAAT = 'dsim-dienst-intern/2';

export type DienstEindReden = 'alles klaar' | 'tijd verstreken' | 'beëindigd';
export interface DienstLog {
  formaat: typeof DIENST_LOG_FORMAAT;
  preset: DienstPreset;
  dt: number;
  /** Seed of the ICU patient (follows from case and patient number; recorded so a replay can check it). */
  seed: number;
  regels: DienstRegel[];
  eind_stap: number | null;
  eind_reden: DienstEindReden | null;
  /**
   * Clock time (s) at the end, with the part of the end step already computed (R15.1 B4): the learner can end the
   * shift between two steps, after a task computed sub-steps up to that moment. eind_stap × dt for an end by the clock
   * or by "alles klaar".
   */
  eind_t: number | null;
}

/** The ICU patient as a task: the runner, one step per shift step. */
export class IcTaak implements DienstTaak {
  readonly id = 'ic';
  constructor(readonly runner: ScenarioRunner) {}
  stap(): void {
    this.runner.step();
  }
  einde(): void {
    if (this.runner.status === 'running') this.runner.finish('beëindigd');
  }
  get klaar(): boolean {
    return this.runner.status !== 'running';
  }
}

/** The planned MDO meeting as a task: it opens at its time; the learner's proposal is recorded once. */
export class MdoTaak implements DienstTaak {
  readonly id = 'mdo';
  status: MdoTaakStatus = 'gepland';
  /** Time index at which it opened. */
  geopend: number | null = null;
  besluit: MdoBesluit | null = null;
  private wacht: { keuze: string; waarom: string } | null = null;
  /** First time index at or after the start time. */
  readonly beginStap: number;
  /** Time index at which the panel decides without the learner (round 15.2a); null: it waits until the end. */
  readonly deadlineStap: number | null;
  constructor(readonly casus: DienstMdoCasus, beginS: number, dt: number, deadlineS?: number) {
    this.beginStap = stapVan(beginS, dt);
    this.deadlineStap = deadlineS === undefined ? null : stapVan(beginS + deadlineS, dt);
  }
  /** Can a proposal be put now (the meeting is open and nothing was decided)? */
  get kanVoorleggen(): boolean {
    return this.status === 'open' && this.wacht === null;
  }
  /** Queue the proposal; it is recorded in the next step. Refused (false) when the meeting is not open. */
  voorleggen(keuze: string, waarom: string): boolean {
    if (!this.kanVoorleggen || !this.casus.opties.includes(keuze)) return false;
    this.wacht = { keuze, waarom };
    return true;
  }
  /** Open the meeting at time index k when its time has come (called by the shift before the step and at the end). */
  openOp(k: number): boolean {
    if (this.status !== 'gepland' || k < this.beginStap) return false;
    this.status = 'open';
    this.geopend = k;
    return true;
  }
  stap(k: number): void {
    if (this.wacht && this.status === 'open') {
      this.besluit = { stap: k, ...this.wacht };
      this.status = 'besloten';
      this.wacht = null;
    }
  }
  /** Decision 1a: at its deadline without a decision, the panel decides with its own leaning. */
  zonderJou(k: number): boolean {
    if (this.status !== 'open' || this.besluit || this.deadlineStap === null || k < this.deadlineStap) return false;
    this.besluit = { stap: k, keuze: this.casus.neiging as string, waarom: '', zonderJou: true };
    this.status = 'besloten zonder jou';
    this.wacht = null;
    return true;
  }
  einde(): void {
    this.wacht = null;
    if (this.status === 'gepland' || this.status === 'open') this.status = 'niet afgerond';
  }
  get klaar(): boolean {
    return this.status === 'besloten' || this.status === 'besloten zonder jou';
  }
}

/**
 * The telephone as a task (round 15.2a): the calls of the shift and the one line. The shift opens, answers and ends
 * calls (they depend on the queue and the focus); this task holds them and closes what is open at the end.
 */
export class TelefoonTaak implements DienstTaak {
  readonly id = 'telefoon';
  readonly gesprekken: Gesprek[] = [];
  gesprek(id: string): Gesprek | undefined {
    return this.gesprekken.find((g) => g.id === id);
  }
  /** The call the learner is on (one line), or null. */
  get lijn(): Gesprek | null {
    return this.gesprekken.find((g) => g.status === 'aan de lijn') ?? null;
  }
  stap(): void {}
  einde(k: number): void {
    // T12: what was not answered by the end of the shift is "niet beantwoord", also a call on the line.
    for (const g of this.gesprekken) if (OPEN_GESPREK.has(g.status)) {
      g.status = 'niet beantwoord';
      g.einde = k;
    }
  }
  /** A planned or ringing call, or one on the line, keeps the shift open (lesson 39). */
  get klaar(): boolean {
    return this.gesprekken.every((g) => !OPEN_GESPREK.has(g.status));
  }
}

const ALARM_PRIO: Record<string, 'high' | 'medium' | 'low'> = { hoog: 'high', middel: 'medium', laag: 'low' };
const PRIO_URGENTIE: Record<'high' | 'medium' | 'low', Urgentie> = { high: 'hoog', medium: 'middel', low: 'laag' };
/** Register ids of the escalation times per alarm priority; an alarm of low priority does not escalate (A507). */
const ESCALATIE_ID: Record<'high' | 'medium', { alarm: string; achterwacht: string }> = {
  high: { alarm: 'dienst.alarm_escalatie_hoog_s', achterwacht: 'dienst.achterwacht_hoog_s' },
  medium: { alarm: 'dienst.alarm_escalatie_middel_s', achterwacht: 'dienst.achterwacht_middel_s' },
};
const GESPREK_VERPLEEGKUNDIGE_ID = 'dienst.verpleegkundige_gesprek_s';
/**
 * Lesson 11: the shift's times must be in the register and positive; a missing one would make a call lapse at once or
 * an alarm never escalate, silently. Throws with the register id.
 */
export function controleerDienstRegister(values: Record<string, number>): void {
  const ids = [...Object.values(ESCALATIE_ID).flatMap((x) => [x.alarm, x.achterwacht]), GESPREK_VERPLEEGKUNDIGE_ID];
  const fouten = ids.filter((id) => !(Number.isFinite(values[id]) && (values[id] as number) > 0)).map((id) => ({ veld: `register.${id}`, tekst: `${id} ontbreekt of is niet positief (${values[id]})` }));
  if (fouten.length) throw new DienstFout(fouten);
}
type NieuwItem = Omit<WachtrijItem, 'id' | 'inBeeld' | 'gezien' | 'eind' | 'opgepakt' | 'teLaat' | 'gevolg' | 'deadline'> & { deadline?: number | null };
const QUEUE_KINDS: ReadonlySet<LogEntry['kind']> = new Set(['alarm', 'uitslag', 'oproep']);

export class Dienst {
  readonly preset: DienstPreset;
  readonly dt: number;
  readonly ic: IcTaak;
  readonly mdo: MdoTaak;
  readonly telefoon: TelefoonTaak;
  /** Tasks in the order the shift steps them; extra tasks (tests, round 15.2) come after the ICU and the MDO. */
  readonly taken: DienstTaak[];
  /** Time index: the number of shift steps taken. The shift time is stapIndex · dt. */
  stapIndex = 0;
  status: 'loopt' | 'afgelopen' = 'loopt';
  focus: DienstFocus = 'ic';
  wachtrij: WachtrijItem[] = [];
  readonly log: DienstLog;
  /** Reasons the clock stands still (pause, handover, typing a call); real time then does not advance the shift. */
  private stilRedenen = new Set<string>();
  /** Called after every step (the app keeps derived screen state, such as the urimeter's hour, per step). */
  readonly naStap: ((d: Dienst) => void)[] = [];
  private schuld = 0;
  private icLogGezien = 0;
  /** Where the learner was before answering the phone: the focus returns there when the call ends. */
  private voorTelefoon: DienstFocus = 'ic';

  constructor(raw: unknown, readonly ctx: DienstContext, extra: DienstTaak[] = []) {
    const fouten = dienstFouten(raw, ctx);
    if (fouten.length) throw new DienstFout(fouten);
    this.preset = DienstPresetSchema.parse(raw);
    const p = this.preset;
    const scenario = ctx.scenario(p.ic.scenario) as Scenario;
    const runner = new ScenarioRunner(scenario, { level: p.ic.niveau as Level | undefined, variant: p.ic.patient });
    this.dt = runner.runlog.dt;
    controleerDienstRegister(runner.params.values);
    this.ic = new IcTaak(runner);
    this.mdo = new MdoTaak(ctx.mdoCasus(p.mdo.casus) as DienstMdoCasus, p.mdo.begin_s, this.dt, p.mdo.deadline_s);
    this.telefoon = new TelefoonTaak();
    for (const c of p.telefoon) {
      const begin = stapVan(c.begin_s, this.dt);
      this.telefoon.gesprekken.push({
        id: c.id, beller: c.beller, tekst: c.tekst, urgentie: c.urgentie, begin, deadline: stapVan(c.begin_s + c.deadline_s, this.dt),
        duur: stapVan(c.duur_s, this.dt), keuzes: c.keuzes, gevolg: c.gevolg, status: 'gepland', item: null, opgenomen: null, einde: null, antwoord: null,
      });
    }
    this.taken = [this.ic, this.mdo, this.telefoon, ...extra];
    this.log = { formaat: DIENST_LOG_FORMAAT, preset: p, dt: this.dt, seed: runner.runlog.seed, regels: [], eind_stap: null, eind_reden: null, eind_t: null };
    this.openMdo();
    this.openTelefoon();
  }

  get runner(): ScenarioRunner {
    return this.ic.runner;
  }
  /** Shift time in seconds (whole steps). */
  get t(): number {
    return this.stapIndex * this.dt;
  }
  /** Continuous shift time: the whole steps plus the real time already counted towards the next one. */
  nu(): number {
    // After the end the clock reads the recorded end time (the same live and in a replay, R15.1 B4).
    if (this.status !== 'loopt' && this.log.eind_t !== null) return this.log.eind_t;
    return this.t + Math.min(this.schuld, this.dt - EPS);
  }
  /** Time of day of time index k, from the ICU runner's own clock (one clock for the whole shift). */
  klok(k = this.stapIndex): string {
    return this.runner.clock(k * this.dt);
  }
  get duurStappen(): number {
    return stapVan(this.preset.duur_s, this.dt);
  }

  /** Hold or release the clock for a reason; the shift advances only when no reason holds it. */
  /**
   * Called just before a hold reason changes, so a real-time clock can count the time up to that moment under the
   * old hold state (R15.1 B2). Not part of the log: it only moves when real time is handed to verstreken().
   */
  voorStil: (() => void) | null = null;

  stil(reden: string, aan: boolean): void {
    if (aan === this.stilRedenen.has(reden)) return;
    this.voorStil?.();
    if (aan) this.stilRedenen.add(reden);
    else this.stilRedenen.delete(reden);
  }
  get staatStil(): boolean {
    return this.stilRedenen.size > 0;
  }
  get stilOm(): string[] {
    return [...this.stilRedenen].sort();
  }

  /**
   * Real time passed (s). Adds it to the clock (at most MAX_REAL_S_PER_CALL per call, as in the ICU screen) and takes
   * the whole steps that are due, at most MAX_STEPS_PER_CALL. While the clock stands still nothing is counted.
   * Returns the number of steps taken.
   */
  verstreken(echteS: number): number {
    if (this.status !== 'loopt' || this.staatStil || !(echteS > 0)) return 0;
    this.schuld += Math.min(MAX_REAL_S_PER_CALL, echteS);
    let n = 0;
    while (this.schuld >= this.dt - EPS && n < MAX_STEPS_PER_CALL && this.status === 'loopt') {
      this.schuld -= this.dt;
      if (this.schuld < 0) this.schuld = 0;
      this.stap();
      n++;
    }
    if (this.status === 'loopt') {
      const tau = this.nu();
      for (const taak of this.taken) if (!taak.klaar) taak.tot?.(tau, this.dt);
    }
    return n;
  }

  /** Go to a task (or the overview); recorded at the current time index. Opening the ICU marks its queue as seen. */
  kies(focus: DienstFocus): void {
    // On the phone the learner cannot switch (hang up first); the phone itself is reached by answering a call.
    if (this.status !== 'loopt' || focus === this.focus || focus === 'telefoon' || this.telefoon.lijn) return;
    this.focus = focus;
    this.log.regels.push({ stap: this.stapIndex, soort: 'focus', focus });
    this.markeerGezien();
  }

  /** An action for a task, taken at the current time index (it takes effect in the next step). */
  handel(h: DienstHandeling): boolean {
    if (this.status !== 'loopt') return false;
    if (h.taak === 'telefoon') {
      if (!this.telefoonActie(h.actie)) return false;
    } else if (this.telefoon.lijn) {
      // Decision 2a: while on the phone the learner is not on the ICU nor in the meeting.
      return false;
    } else if (h.taak === 'ic') {
      if (this.runner.status !== 'running') return false;
      // Decision 1a: no MDO at the bed in a shift (it would hold its own clock and step the runner outside the shift).
      if (h.actie.type === 'mdo_request' || h.actie.type === 'mdo') return false;
      // Review R17.1 B5: a clue takes no time; the runner gives and records it at once (also with the clock held).
      if (h.actie.type === 'clue_request') this.runner.requestClue();
      else this.runner.act(h.actie);
    } else if (!this.mdo.voorleggen(h.actie.keuze, h.actie.waarom)) return false;
    this.log.regels.push({ stap: this.stapIndex, soort: 'handeling', ...h } as DienstRegel);
    return true;
  }

  /** One shift step: every task once, in a fixed order; then the queue; then the end conditions. */
  stap(): void {
    if (this.status !== 'loopt') return;
    const k = this.stapIndex;
    const icLiep = !this.ic.klaar;
    for (const taak of this.taken) if (!taak.klaar) taak.stap(k, this.dt);
    this.stapIndex = k + 1;
    this.leesIc();
    this.sluitAlarmen();
    // The case on the ICU ended by itself in this step: say so in the queue (its own end modal is only on the ICU screen).
    if (icLiep && this.ic.klaar) this.voegToe({ taak: 'ic', soort: 'ic_einde', stap: this.stapIndex, urgentie: 'laag', tekst: `De casus op de IC is afgelopen: ${this.runner.status}` });
    // Round 15.2a: deadlines of step k pass now, after the input of step k (picking up goes first, T10).
    this.deadlines(k);
    this.openMdo();
    this.openTelefoon();
    this.eindGesprekZonderVraag();
    for (const f of this.naStap) f(this);
    // Every task, not only the ICU and the MDO: an extra task still running keeps the shift open (R15.1 B5).
    if (this.taken.every((t) => t.klaar)) this.beeindig('alles klaar');
    else if (this.stapIndex >= this.duurStappen) this.beeindig('tijd verstreken');
  }

  /**
   * End the shift (by the learner, the clock or because everything is done); open tasks close. The learner can end
   * between two steps: the part of the step up to now counts (tasks compute their sub-steps up to it). A replay passes
   * the recorded end time instead of now.
   */
  beeindig(reden: DienstEindReden = 'beëindigd', eindT?: number): void {
    if (this.status !== 'loopt') return;
    const t0 = this.stapIndex * this.dt;
    const tau = reden !== 'beëindigd' ? t0 : eindT === undefined ? this.nu() : Math.min(Math.max(eindT, t0), t0 + this.dt - EPS);
    if (tau > t0) for (const taak of this.taken) if (!taak.klaar) taak.tot?.(tau, this.dt);
    for (const taak of this.taken) taak.einde(this.stapIndex);
    // Les 32: what the last step produced still counts.
    this.leesIc();
    this.status = 'afgelopen';
    this.log.eind_stap = this.stapIndex;
    this.log.eind_reden = reden;
    this.log.eind_t = tau;
  }

  /** Queue items the learner has not seen yet. */
  nieuw(): WachtrijItem[] {
    // A call is new while it rings; one that ended (lapsed, given up) is no longer something to pick up.
    return this.wachtrij.filter((x) => !x.inBeeld && x.gezien === null && (x.soort !== 'telefoon' || this.telefoon.gesprek(x.gesprek ?? '')?.status === 'gaat over'));
  }

  private openMdo(): void {
    if (this.mdo.openOp(this.stapIndex)) this.voegToe({ taak: 'mdo', soort: 'mdo_begin', stap: this.stapIndex, urgentie: this.preset.mdo.urgentie, deadline: this.mdo.deadlineStap, tekst: `MDO begint: ${this.mdo.casus.titel}` });
  }

  /** Planned calls start ringing at their begin step. */
  private openTelefoon(): void {
    for (const g of this.telefoon.gesprekken) {
      if (g.status !== 'gepland' || this.stapIndex < g.begin) continue;
      g.status = 'gaat over';
      g.item = this.voegToe({ taak: 'telefoon', soort: 'telefoon', stap: g.begin, urgentie: g.urgentie, deadline: g.deadline, gesprek: g.id, tekst: `${g.beller} belt` }).id;
    }
  }

  private telefoonActie(a: TelefoonActie): boolean {
    const k = this.stapIndex;
    const lijn = this.telefoon.lijn;
    if (a.type === 'opnemen') {
      const g = this.telefoon.gesprek(a.gesprek);
      if (lijn || !g || g.status !== 'gaat over') return false;
      g.status = 'aan de lijn';
      g.opgenomen = k;
      const x = this.wachtrij.find((y) => y.id === g.item) as WachtrijItem;
      x.gezien = k;
      this.pak(x, k);
      this.voorTelefoon = this.focus;
      this.focus = 'telefoon';
      return true;
    }
    if (!lijn || lijn.opgenomen === null) return false;
    if (a.type === 'antwoord') {
      if (k < lijn.opgenomen + lijn.duur || !lijn.keuzes.some((c) => c.id === a.keuze)) return false;
      lijn.antwoord = { stap: k, keuze: a.keuze };
      this.sluitGesprek(lijn, 'beantwoord', k);
      return true;
    }
    // Hanging up before an answer: the conversation was broken off (lesson 5), the answer can no longer be given.
    this.sluitGesprek(lijn, 'afgebroken', k);
    // Tegenlezing T1: breaking off does not escape the consequence. A caller with a question still has no answer; the
    // nurse's call is handled at its own deadline (see deadlines()).
    if (lijn.keuzes.length > 0) {
      const x = this.wachtrij.find((y) => y.id === lijn.item) as WachtrijItem;
      x.gevolg = this.gevolg('telefoon', k, lijn.urgentie, `Gesprek afgebroken zonder antwoord. ${lijn.gevolg}`, x.id);
    }
    return true;
  }

  private sluitGesprek(g: Gesprek, status: GesprekStatus, k: number): void {
    g.status = status;
    g.einde = k;
    this.focus = this.voorTelefoon;
    this.markeerGezien();
  }

  /** A call without a question (the nurse) ends by itself when its conversation is over. */
  private eindGesprekZonderVraag(): void {
    const g = this.telefoon.lijn;
    if (g && g.keuzes.length === 0 && g.opgenomen !== null && this.stapIndex >= g.opgenomen + g.duur) this.sluitGesprek(g, 'beantwoord', this.stapIndex);
  }

  /** Deadlines that fall on step k, after the tasks took that step. */
  private deadlines(k: number): void {
    this.vervalVerpleegkundige(this.stapIndex);
    const v = this.runner.params.values;
    const stappen = (id: string) => stapVan(v[id] ?? Number.NaN, this.dt);
    // An alarm nobody saw and that still sounds is phoned through by the nurse (not after the case ended).
    for (const a of this.wachtrij) {
      if (a.soort !== 'alarm' || a.deadline === null || a.deadline > k || a.opgepakt !== null || a.gevolg !== null) continue;
      if ((a.eind !== null && a.eind <= a.deadline) || this.runner.status !== 'running') continue;
      const prio = a.prioriteit === 'high' ? 'high' : 'medium';
      const bed = this.runner.scenario.patient.bed;
      const beller = `Verpleegkundige ${bed}`;
      const id = `${VERPLEEG_PREFIX}${a.id}`;
      const g: Gesprek = {
        id, beller, tekst: `${beller} belt over een alarm dat niemand heeft gezien.`, urgentie: a.urgentie, begin: k, deadline: k + stappen(ESCALATIE_ID[prio].achterwacht),
        duur: stappen(GESPREK_VERPLEEGKUNDIGE_ID), keuzes: [], gevolg: `Achterwacht ingeschakeld: niemand nam op toen de verpleegkundige van ${bed} belde.`,
        alarm: a.alarm, bron: a.id, status: 'gaat over', item: null, opgenomen: null, einde: null, antwoord: null,
      };
      this.telefoon.gesprekken.push(g);
      // The text names no alarm label (it may name a rhythm); the app shows the label as the monitor setting allows.
      const x = this.voegToe({ taak: 'telefoon', soort: 'telefoon', stap: k, urgentie: g.urgentie, deadline: g.deadline, gesprek: id, bron: a.id, alarm: a.alarm, tekst: `${beller} belt: een alarm (${a.urgentie}), al ${(k - a.stap) * this.dt} s` });
      g.item = x.id;
      a.gevolg = x.id;
    }
    // The nurse's call that was broken off before she could finish: if the alarm is still unseen and sounding at the
    // call's deadline, she calls the back-up (tegenlezing T1).
    for (const g of this.telefoon.gesprekken) {
      if (g.status !== 'afgebroken' || g.bron === undefined || g.deadline > k || this.runner.status !== 'running') continue;
      const x = this.wachtrij.find((y) => y.id === g.item) as WachtrijItem;
      const a = this.wachtrij.find((y) => y.id === g.bron) as WachtrijItem;
      if (x.gevolg !== null || a.opgepakt !== null || a.eind !== null) continue;
      x.gevolg = this.gevolg('ic', k, g.urgentie, `Achterwacht ingeschakeld: het gesprek met ${g.beller.toLowerCase()} werd afgebroken en het alarm is nog niet gezien.`, x.id);
    }
    // A ringing call that passes its deadline: the caller gives up, with the call's consequence.
    for (const g of this.telefoon.gesprekken) {
      if (g.status !== 'gaat over' || g.deadline > k) continue;
      g.status = 'niet opgenomen';
      g.einde = k;
      const x = this.wachtrij.find((y) => y.id === g.item) as WachtrijItem;
      x.gevolg = this.gevolg(g.alarm !== undefined ? 'ic' : 'telefoon', k, g.urgentie, g.gevolg, x.id);
    }
    // Decision 1a: the MDO decides without the learner.
    if (this.mdo.zonderJou(k)) {
      const x = this.wachtrij.find((y) => y.soort === 'mdo_begin') as WachtrijItem;
      x.gevolg = this.gevolg('mdo', k, x.urgentie, `Het MDO heeft besloten zonder jou: ${this.mdo.casus.titel}`, x.id);
    }
  }

  /** A consequence: a queue item (the pager rings for it) and a line in the shift log. */
  private gevolg(taak: WachtrijTaak, k: number, urgentie: Urgentie, tekst: string, bron: number): number {
    const x = this.voegToe({ taak, soort: 'gevolg', stap: k, urgentie, tekst, bron });
    this.log.regels.push({ stap: k, soort: 'gevolg', item: x.id, tekst });
    return x.id;
  }

  /**
   * The nurse stops ringing once the learner saw the alarm, the alarm ended, or the case on the ICU ended (tegenlezing
   * T5: after the end the alarm episode gets no end of its own).
   */
  private vervalVerpleegkundige(k: number): void {
    for (const g of this.telefoon.gesprekken) {
      if (g.status !== 'gaat over' || g.bron === undefined) continue;
      const a = this.wachtrij.find((y) => y.id === g.bron) as WachtrijItem;
      if (a.opgepakt !== null || a.eind !== null || this.runner.status !== 'running') {
        g.status = 'vervallen';
        g.einde = k;
      }
    }
  }

  private pak(x: WachtrijItem, k: number): void {
    if (x.opgepakt !== null) return;
    x.opgepakt = k;
    x.teLaat = x.deadline === null ? null : Math.max(0, k - x.deadline);
  }

  /** New ICU log entries of the kinds the queue carries become items (seen at once if the ICU is on screen). */
  private leesIc(): void {
    const log = this.runner.log;
    for (; this.icLogGezien < log.length; this.icLogGezien++) {
      const e = log[this.icLogGezien] as LogEntry;
      // The death is logged as an alarm entry without an alarm episode; the end of the case gives its own item.
      if (!QUEUE_KINDS.has(e.kind) || (e.kind === 'alarm' && e.ref === 'overleden')) continue;
      const stap = Math.round(e.t / this.dt);
      if (e.kind === 'alarm') {
        const m = /^Alarm \((hoog|middel|laag)\)/.exec(e.text);
        const prio = ALARM_PRIO[m?.[1] ?? ''] ?? 'low';
        const ep = [...this.runner.alarmEpisodes].reverse().find((x) => x.id === e.ref);
        const esc = prio === 'low' ? null : this.runner.params.values[ESCALATIE_ID[prio].alarm];
        const deadline = esc === null || esc === undefined ? null : stap + stapVan(esc, this.dt);
        this.voegToe({ taak: 'ic', soort: 'alarm', stap, prioriteit: prio, urgentie: PRIO_URGENTIE[prio], deadline, alarm: e.ref, tekst: ep?.label ?? 'alarm' });
      } else if (e.kind === 'uitslag') {
        // Two texts in the runner: a result that comes later ("Uitslag beschikbaar: <name> (afgenomen …)") and one that is
        // ready at once ("Bevinding: <test>"). The queue names the test, without the time it was taken.
        const later = /^Uitslag beschikbaar: (.*?) \(afgenomen/.exec(e.text)?.[1];
        const direct = /^Bevinding: (.*)$/.exec(e.text)?.[1];
        const tekst = later !== undefined ? `Uitslag beschikbaar: ${later}` : `Bevinding beschikbaar: ${TEST_NAME[direct as InterpretableTest] ?? direct ?? 'onderzoek'}`;
        this.voegToe({ taak: 'ic', soort: 'uitslag', stap, urgentie: 'laag', tekst });
      } else this.voegToe({ taak: 'ic', soort: 'oproep', stap, urgentie: 'middel', tekst: oproepTekst(this.runner, e.ref) });
    }
  }

  private voegToe(x: NieuwItem): WachtrijItem {
    // A call is never "in view": it is picked up by answering it. Nor is what follows from a call: on the line the focus
    // is the phone, but the learner is busy with another caller (tegenlezing T3).
    const inBeeld = this.focus === x.taak && x.taak !== 'telefoon';
    const item: WachtrijItem = { ...x, deadline: x.deadline ?? null, id: this.wachtrij.length + 1, inBeeld, gezien: inBeeld ? x.stap : null, eind: null, opgepakt: null, teLaat: null, gevolg: null };
    if (inBeeld) this.pak(item, x.stap);
    this.wachtrij.push(item);
    return item;
  }

  /** Les 15: an alarm item records when its alarm episode ended (the episode that started at the item's step). */
  private sluitAlarmen(): void {
    for (const x of this.wachtrij) {
      if (x.soort !== 'alarm' || x.eind !== null) continue;
      const ep = this.runner.alarmEpisodes.find((e) => e.id === x.alarm && Math.round(e.start / this.dt) === x.stap);
      if (ep && ep.end !== null) x.eind = Math.round(ep.end / this.dt);
    }
  }

  /**
   * Opening a task marks its items as seen and picked up. A call is picked up only by answering it; what a missed call
   * led to has no task screen of its own and is seen in the overview. (ICU items stay unseen in the overview, 15.1 D5.)
   */
  private markeerGezien(): void {
    const f = this.focus;
    if (f === 'telefoon') return;
    for (const x of this.wachtrij) {
      if (x.gezien !== null || x.soort === 'telefoon') continue;
      if (x.taak === f || (f === 'overzicht' && x.taak === 'telefoon')) {
        x.gezien = this.stapIndex;
        this.pak(x, this.stapIndex);
      }
    }
    this.vervalVerpleegkundige(this.stapIndex);
  }
}

/** The queue names who and what, never the colleague's answer (that is read at the bed, as before). */
function oproepTekst(r: ScenarioRunner, ref: string | undefined): string {
  const [phase, who] = (ref ?? '').split(':');
  const label = r.team.find((m) => m.id === who)?.label ?? r.calls.find((c) => c.who === who)?.label ?? 'Een collega';
  if (phase === 'telefoon') return `${label} belt terug`;
  if (phase === 'aankomst') return `${label} is aan bed`;
  if (phase === 'start') return 'Een opgeroepen collega is er; de procedure begint';
  if (phase === 'wacht') return `${label} wordt opgeroepen`;
  if (ref === 'rea_cyclus') return 'Reanimatieteam: tijd voor een ritmecontrole';
  return 'Bericht over een oproep';
}

/**
 * Replay a shift log: the same preset and the same lines at the same time indices give the same shift. Focus lines and
 * actions of a time index are applied in the order they were recorded, before that step is taken.
 */
export function speelDienstNa(log: DienstLog, ctx: DienstContext, extra: DienstTaak[] = []): Dienst {
  if (log.formaat !== DIENST_LOG_FORMAAT) throw new Error(`Deze dienstlog heeft formaat ${String(log.formaat)}; alleen ${DIENST_LOG_FORMAAT} speelt na.`);
  const d = new Dienst(log.preset, ctx, extra);
  if (d.log.seed !== log.seed) throw new Error(`De dienstlog hoort bij een andere patiënt (seed ${log.seed}, deze preset geeft ${d.log.seed}).`);
  const per = new Map<number, DienstRegel[]>();
  for (const r of log.regels) per.set(r.stap, [...(per.get(r.stap) ?? []), r]);
  const end = log.eind_stap ?? Number.POSITIVE_INFINITY;
  while (d.status === 'loopt' && d.stapIndex <= end) {
    for (const r of per.get(d.stapIndex) ?? []) {
      if (r.soort === 'focus') d.kies(r.focus);
      // A consequence is the shift's own doing: the replay produces it again.
      else if (r.soort === 'handeling') d.handel({ taak: r.taak, actie: r.actie } as DienstHandeling);
    }
    if (d.stapIndex === end) break;
    d.stap();
  }
  if (d.status === 'loopt') d.beeindig(log.eind_reden ?? 'beëindigd', log.eind_t ?? undefined);
  return d;
}
