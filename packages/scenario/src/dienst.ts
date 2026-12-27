/**
 * Round 15.1: the shift ("dienst"). One clock drives every task of the shift: an ICU patient (a ScenarioRunner) and a
 * planned MDO meeting (one of the separate MDO cases). The shift steps every task once per step; a task may take its
 * own sub-steps within a step (the OR computes in fixed steps of 1/120 s; round 15.2). What happens on the ICU while
 * the learner is elsewhere enters a queue with the moment it arose and the moment the learner saw it.
 *
 * No DOM and no clinical numbers: the shift only orders time. Everything it records is a step index; times of day come
 * from the ICU runner's own clock, so the screen, the queue and the debrief read the same bookkeeping.
 */
import { z } from 'zod';
import { DEFAULT_RUNNER_DT, ScenarioRunner, TEST_NAME, type LogEntry, type RunnerAction } from './runner';
import type { InterpretableTest } from '@dsim/physio-engine';
import type { Level, Scenario } from './schema';
import { findBlindTerms } from './public';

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
/**
 * Where the learner is: one of the tasks, the phone (only by picking up a call) or the shift overview. An extra task
 * (the OR call, round 15.2b) is a focus under its own id.
 */
export type DienstFocus = 'ic' | 'mdo' | 'telefoon' | 'overzicht' | (string & Record<never, never>);

/** Round 15.2: how urgent an item or a task is. */
export const Urgentie = z.enum(['hoog', 'middel', 'laag']);
export type Urgentie = z.infer<typeof Urgentie>;

/** Round 15.2: a call from outside the ICU (emergency department, ward, lab), as content of the preset. */
export const TelefoonPresetSchema = z.object({
  id: z.string().min(1),
  beller: z.string().min(1),
  /** When the phone starts ringing, in seconds after the start of the shift. */
  begin_s: z.number(),
  urgentie: Urgentie,
  /** How long it rings (s) before the caller gives up and the consequence follows. */
  deadline_s: z.number(),
  /** How long the conversation takes (s) before an answer can be given; the learner is on the phone meanwhile. */
  duur_s: z.number(),
  vraag: z.string().min(1),
  keuzes: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })),
  /** What happens when nobody picks up (a message; never a change in a patient). */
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
    /**
     * Round 15.2: seconds after the start within which the learner must decide; then the panel decides without them
     * (decision 1a). Without it the meeting has no deadline (D1).
     */
    deadline_s: z.number().optional(),
    urgentie: Urgentie.default('middel'),
  }),
  /** Round 15.2: calls from outside the ICU. */
  telefoons: z.array(TelefoonPresetSchema).default([]),
  /** Length of the shift in seconds; the shift ends then, whatever is still open. */
  duur_s: z.number(),
});
export type DienstPreset = z.infer<typeof DienstPresetSchema>;
/** A preset as written (defaults not filled in yet). */
export type DienstPresetInvoer = z.input<typeof DienstPresetSchema>;

/** What the shift needs to know about an MDO case: its options (the case text itself lives in the app). */
export interface DienstMdoCasus {
  id: string;
  titel: string;
  opties: string[];
  /** Round 15.2: the option the panel leans towards; what it decides without the learner (needed with a deadline). */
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
  const casus = ctx.mdoCasus(p.mdo.casus);
  if (!casus) out.push({ veld: 'mdo.casus', tekst: `onbekende MDO-casus ${p.mdo.casus}` });
  if (p.mdo.deadline_s !== undefined) {
    if (!(p.mdo.deadline_s > 0) || !Number.isFinite(p.mdo.deadline_s)) out.push({ veld: 'mdo.deadline_s', tekst: `de deadline van het MDO moet een positief aantal seconden zijn (${p.mdo.deadline_s})` });
    else if (casus && (casus.neiging === undefined || !casus.opties.includes(casus.neiging))) out.push({ veld: 'mdo.deadline_s', tekst: `${casus.id} heeft geen neiging van het panel; zonder die kan het panel niet zonder jou besluiten` });
  }
  const ids = new Set<string>();
  p.telefoons.forEach((t, i) => {
    const v = (k: string) => `telefoons.${i}.${k}`;
    if (ids.has(t.id) || t.id.startsWith(ESCALATIE)) out.push({ veld: v('id'), tekst: `het id ${t.id} is al in gebruik` });
    ids.add(t.id);
    const binnen = p.duur_s > 0 && Number.isFinite(p.duur_s);
    if (!Number.isFinite(t.begin_s) || t.begin_s < 0 || (binnen && stapVan(t.begin_s, DEFAULT_RUNNER_DT) >= stapVan(p.duur_s, DEFAULT_RUNNER_DT))) {
      out.push({ veld: v('begin_s'), tekst: `het telefoontje moet binnen de dienst overgaan (0 tot ${p.duur_s} s; nu ${t.begin_s})` });
    }
    if (!(t.deadline_s > 0) || !Number.isFinite(t.deadline_s)) out.push({ veld: v('deadline_s'), tekst: `de deadline moet een positief aantal seconden zijn (${t.deadline_s})` });
    if (!(t.duur_s > 0) || !Number.isFinite(t.duur_s)) out.push({ veld: v('duur_s'), tekst: `de duur van het gesprek moet een positief aantal seconden zijn (${t.duur_s})` });
    // In steps: the answer comes after the call's duration, and the shift ends on its last step (aanvulling A3).
    else if (binnen && stapVan(t.begin_s, DEFAULT_RUNNER_DT) + stapVan(t.duur_s, DEFAULT_RUNNER_DT) >= stapVan(p.duur_s, DEFAULT_RUNNER_DT)) out.push({ veld: v('duur_s'), tekst: `het gesprek past niet in de dienst (begin ${t.begin_s} s, duur ${t.duur_s} s, dienst ${p.duur_s} s)` });
    if (t.keuzes.length === 0) out.push({ veld: v('keuzes'), tekst: 'een telefoontje heeft ten minste één antwoord' });
    else if (new Set(t.keuzes.map((k) => k.id)).size !== t.keuzes.length) out.push({ veld: v('keuzes'), tekst: 'twee antwoorden met hetzelfde id' });
  });
  if (!Number.isFinite(p.mdo.begin_s) || p.mdo.begin_s < 0 || (p.duur_s > 0 && p.mdo.begin_s >= p.duur_s)) {
    out.push({ veld: 'mdo.begin_s', tekst: `het MDO moet binnen de dienst beginnen (0 tot ${p.duur_s} s; nu ${p.mdo.begin_s})` });
  } else if (p.duur_s > 0 && Number.isFinite(p.duur_s) && stapVan(p.mdo.begin_s, DEFAULT_RUNNER_DT) >= stapVan(p.duur_s, DEFAULT_RUNNER_DT)) {
    // Review R15.1 B6: the meeting opens at the first whole step at or after begin_s; that step must be in the shift.
    out.push({ veld: 'mdo.begin_s', tekst: `het MDO begint pas na de laatste stap van de dienst (begin ${p.mdo.begin_s} s, duur ${p.duur_s} s)` });
  }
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

export type WachtrijSoort = 'alarm' | 'uitslag' | 'oproep' | 'ic_einde' | 'mdo_begin' | 'telefoon' | 'gevolg' | 'melding';
export interface WachtrijItem {
  id: number;
  /** The task it belongs to: opening that task picks it up (a call: picking up the phone). */
  taak: 'ic' | 'mdo' | 'telefoon' | (string & Record<never, never>);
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
  /** Time index at which the learner opened the task; null while unseen. */
  gezien: number | null;
  /** Round 15.2: how urgent it is. */
  urgentie: Urgentie;
  /** Round 15.2: time index by which it must be picked up (the MDO: decided); null where this model has none. */
  deadline: number | null;
  /**
   * Time index at which the learner picked it up: an alarm by opening the ICU, a call by picking up the phone, the MDO
   * by entering it, an item of another task by opening that task. "Opgepakt" says nothing about what was done.
   */
  opgepakt: number | null;
  /** Steps after the deadline at which it was picked up (0: in time); null without a deadline or while not picked up. */
  teLaat: number | null;
  /** Id of the item that is the consequence of passing the deadline (a call, the backup, a decision); null if none. */
  gevolg: number | null;
  /** For a consequence (or the nurse's call about an alarm): the id of the item it follows from. */
  bron: number | null;
  /** For a call: the id of the call (`Dienst.telefoon.gesprek(id)`), and who calls. */
  telefoon?: string;
  beller?: string;
  /** For an item of an extra task: the consequence it announces when its deadline passes. */
  gevolgTekst?: string;
}

/** Id prefix of the nurse's call about an alarm (the rest is the alarm item's id). */
export const ESCALATIE = 'esc-';

export type GesprekStatus =
  | 'gepland' | 'gaat over' | 'aan de lijn' | 'beantwoord' | 'afgerond' | 'afgebroken' | 'niet opgenomen' | 'aan bed'
  | 'niet beantwoord' | 'niet begonnen' | 'vervallen';
/** One call on the shift's single line. */
export interface Gesprek {
  id: string;
  beller: string;
  vraag: string;
  keuzes: { id: string; label: string }[];
  urgentie: Urgentie;
  beginStap: number;
  deadlineStap: number;
  duurStappen: number;
  gevolgTekst: string;
  /** For the nurse's call: the alarm item it is about. */
  alarmItem: number | null;
  status: GesprekStatus;
  /** Queue item of the call (null while it has not rung yet). */
  item: number | null;
  opgenomen: number | null;
  antwoord: { stap: number; keuze: string } | null;
  opgehangen: number | null;
}
const GESPREK_KLAAR: ReadonlySet<GesprekStatus> = new Set(['beantwoord', 'afgerond', 'afgebroken', 'niet opgenomen', 'aan bed', 'niet beantwoord', 'niet begonnen', 'vervallen']);

/** "al 1 minuut", "al 3 minuten", "al 45 s": how long an alarm has sounded when the nurse calls. */
export function duurTekst(s: number): string {
  const SECONDS_PER_MINUTE = 60; // structural: unit conversion
  if (s % SECONDS_PER_MINUTE !== 0) return `${s} s`;
  const m = s / SECONDS_PER_MINUTE;
  return `${m} ${m === 1 ? 'minuut' : 'minuten'}`;
}
/** The nurse's call about an alarm nobody saw (the web app passes the label the monitor gives). */
export function escalatieTekst(beller: string, label: string, s: number): string {
  return `${beller} belt: ${label}, al ${duurTekst(s)}`;
}

export type MdoTaakStatus = 'gepland' | 'open' | 'besloten' | 'besloten zonder jou' | 'niet afgerond';
export interface MdoBesluit {
  stap: number;
  keuze: string;
  waarom: string;
}

export type TelefoonActie = { type: 'opnemen'; id: string } | { type: 'ophangen'; id: string } | { type: 'antwoord'; id: string; keuze: string };
export type DienstHandeling =
  | { taak: 'ic'; actie: RunnerAction }
  | { taak: 'mdo'; actie: { type: 'voorleggen'; keuze: string; waarom: string } }
  | { taak: 'telefoon'; actie: TelefoonActie };

/**
 * A line of the shift log. Focus and actions are input (a replay applies them); a consequence ("gevolg") is a record of
 * what the shift did when a deadline passed (a replay produces it again and does not apply it).
 */
export type DienstRegel =
  | { stap: number; soort: 'focus'; focus: DienstFocus }
  | ({ stap: number; soort: 'handeling' } & DienstHandeling)
  | { stap: number; soort: 'gevolg'; item: number; bron: number };

/** Round 15.2: the internal log format (no export before 15.4). */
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
  /** Round 15.2: the panel decided without the learner at its deadline (decision 1a), with its own leaning. */
  zonderJou: { stap: number; keuze: string; aanwezig: boolean } | null = null;
  private wacht: { keuze: string; waarom: string } | null = null;
  /** First time index at or after the start time. */
  readonly beginStap: number;
  /** Round 15.2: time index by which a proposal must be recorded; null without a deadline. */
  readonly deadlineStap: number | null;
  constructor(readonly casus: DienstMdoCasus, beginS: number, dt: number, deadlineS?: number) {
    this.beginStap = stapVan(beginS, dt);
    this.deadlineStap = deadlineS === undefined ? null : this.beginStap + stapVan(deadlineS, dt);
  }
  /** Why a proposal cannot be put (for the button), or null. */
  get waaromNiet(): string | null {
    if (this.status === 'besloten zonder jou') return this.zonderJou?.aanwezig ? 'Het panel heeft zonder jouw voorstel besloten; voorleggen kan niet meer.' : 'Het panel heeft zonder jou besloten; voorleggen kan niet meer.';
    if (this.status === 'gepland') return 'Het MDO is nog niet begonnen.';
    if (this.status === 'niet afgerond') return 'De dienst is afgelopen.';
    return null;
  }
  /** At the deadline without a recorded proposal: the panel decides with its leaning. */
  besluitZonderJou(k: number, aanwezig: boolean): boolean {
    if (this.status !== 'open' || this.casus.neiging === undefined) return false;
    this.wacht = null;
    // Tegenlezing T5: the learner may have been in the meeting without proposing; the record says so.
    this.zonderJou = { stap: k, keuze: this.casus.neiging, aanwezig };
    this.status = 'besloten zonder jou';
    return true;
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
  einde(): void {
    this.wacht = null;
    if (this.status === 'gepland' || this.status === 'open') this.status = 'niet afgerond';
  }
  get klaar(): boolean {
    return this.status === 'besloten' || this.status === 'besloten zonder jou';
  }
}

/**
 * Round 15.2: the phone as a task. One line; calls come from the preset or from the nurse about an alarm. The shift
 * rings, picks up and ends calls; this task holds them and says when nothing is ringing, on the line or still to come.
 */
export class TelefoonTaak implements DienstTaak {
  readonly id = 'telefoon';
  gesprekken: Gesprek[] = [];
  gesprek(id: string): Gesprek | undefined {
    return this.gesprekken.find((g) => g.id === id);
  }
  get lijn(): Gesprek | null {
    return this.gesprekken.find((g) => g.status === 'aan de lijn') ?? null;
  }
  stap(): void {}
  einde(): void {
    for (const g of this.gesprekken) {
      if (g.status === 'gaat over' || g.status === 'aan de lijn') g.status = 'niet beantwoord';
      else if (g.status === 'gepland') g.status = 'niet begonnen';
    }
  }
  get klaar(): boolean {
    return this.gesprekken.every((g) => GESPREK_KLAAR.has(g.status));
  }
}

/** What an extra task announces in the queue (round 15.2b, the OR call): urgency, a deadline and its consequence. */
export interface TaakMelding {
  tekst: string;
  urgentie: Urgentie;
  /** Seconds after now by which the learner must open the task; without it no deadline. */
  deadline_s?: number;
  /** What the shift shows when the deadline passes without the task being opened. */
  gevolg?: string;
}

const ALARM_PRIO: Record<string, 'high' | 'medium' | 'low'> = { hoog: 'high', middel: 'medium', laag: 'low' };
const PRIO_URGENTIE: Record<'high' | 'medium' | 'low', Urgentie> = { high: 'hoog', medium: 'middel', low: 'laag' };
/** Register ids of the shift (packages/parameters/data/dienst.json). */
const REG = {
  hoog: 'dienst.alarm_escalatie_hoog_s',
  middel: 'dienst.alarm_escalatie_middel_s',
  achterwacht: 'dienst.achterwacht_s',
  gesprek: 'dienst.gesprek_verpleegkundige_s',
} as const;
type NieuwItem = Omit<WachtrijItem, 'id' | 'inBeeld' | 'gezien' | 'eind' | 'opgepakt' | 'teLaat' | 'gevolg' | 'bron' | 'deadline'> & { deadline?: number | null; bron?: number | null };
const QUEUE_KINDS: ReadonlySet<LogEntry['kind']> = new Set(['alarm', 'uitslag', 'oproep']);

export class Dienst {
  readonly preset: DienstPreset;
  readonly dt: number;
  readonly ic: IcTaak;
  readonly mdo: MdoTaak;
  readonly telefoon: TelefoonTaak;
  /** Round 15.2: escalation times in steps, from the register (placeholder). */
  readonly escalatie: { hoog: number; middel: number; achterwacht: number; gesprek: number };
  /** Tasks in the order the shift steps them; extra tasks (tests, round 15.2) come after the ICU and the MDO. */
  readonly taken: DienstTaak[];
  /** Time index: the number of shift steps taken. The shift time is stapIndex · dt. */
  stapIndex = 0;
  status: 'loopt' | 'afgelopen' = 'loopt';
  focus: DienstFocus = 'ic';
  wachtrij: WachtrijItem[] = [];
  /**
   * Tegenlezing T1: how many items arose that the learner did not have in view (every consequence among them). The
   * screen sounds the pager when it rises; counting unseen items instead missed a consequence that arose in the step
   * a call stopped ringing.
   */
  signalen = 0;
  readonly log: DienstLog;
  /** Reasons the clock stands still (pause, handover, typing a call); real time then does not advance the shift. */
  private stilRedenen = new Set<string>();
  /** Called after every step (the app keeps derived screen state, such as the urimeter's hour, per step). */
  readonly naStap: ((d: Dienst) => void)[] = [];
  private schuld = 0;
  private icLogGezien = 0;

  /**
   * `opties.stil`: reasons that hold the clock from the start (the handover). A call due on step 0 then rings when the
   * clock is released, not during the handover (review R15.2a B4).
   */
  constructor(raw: unknown, readonly ctx: DienstContext, extra: DienstTaak[] = [], opties: { stil?: string[] } = {}) {
    const fouten = dienstFouten(raw, ctx);
    if (fouten.length) throw new DienstFout(fouten);
    this.preset = DienstPresetSchema.parse(raw);
    const p = this.preset;
    const scenario = ctx.scenario(p.ic.scenario) as Scenario;
    const runner = new ScenarioRunner(scenario, { level: p.ic.niveau as Level | undefined, variant: p.ic.patient });
    this.dt = runner.runlog.dt;
    this.ic = new IcTaak(runner);
    this.mdo = new MdoTaak(ctx.mdoCasus(p.mdo.casus) as DienstMdoCasus, p.mdo.begin_s, this.dt, p.mdo.deadline_s);
    this.telefoon = new TelefoonTaak();
    const v = runner.params.values;
    const reg = (id: string): number => {
      const x = v[id];
      if (x === undefined) throw new Error(`Register: ${id} ontbreekt`);
      return stapVan(x, this.dt);
    };
    this.escalatie = { hoog: reg(REG.hoog), middel: reg(REG.middel), achterwacht: reg(REG.achterwacht), gesprek: reg(REG.gesprek) };
    for (const t of p.telefoons) {
      const beginStap = stapVan(t.begin_s, this.dt);
      this.telefoon.gesprekken.push({
        id: t.id, beller: t.beller, vraag: t.vraag, keuzes: t.keuzes, urgentie: t.urgentie, beginStap,
        deadlineStap: beginStap + stapVan(t.deadline_s, this.dt), duurStappen: stapVan(t.duur_s, this.dt), gevolgTekst: t.gevolg,
        alarmItem: null, status: 'gepland', item: null, opgenomen: null, antwoord: null, opgehangen: null,
      });
    }
    this.taken = [this.ic, this.mdo, this.telefoon, ...extra];
    this.log = { formaat: DIENST_LOG_FORMAAT, preset: p, dt: this.dt, seed: runner.runlog.seed, regels: [], eind_stap: null, eind_reden: null, eind_t: null };
    for (const r of opties.stil ?? []) this.stilRedenen.add(r);
    this.openMdo();
    if (!this.staatStil) this.belOp();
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
    // Review R15.2a B4: what was due while the clock was held from the start rings now, on the same step with the same
    // deadline. After any other hold nothing is due: a call rings in the step that reaches its time.
    if (!this.staatStil && this.status === 'loopt') this.belOp();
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
    if (this.status !== 'loopt' || focus === this.focus) return;
    // The phone is reached only by picking up a call; an unknown task is no place to go.
    if (focus === 'telefoon' || !(focus === 'overzicht' || this.taken.some((t) => t.id === focus))) return;
    // Leaving the phone during a call hangs up (decision 2a: one line).
    this.hangOp();
    this.focus = focus;
    this.log.regels.push({ stap: this.stapIndex, soort: 'focus', focus });
    this.markeerGezien();
  }

  /** An action for a task, taken at the current time index (it takes effect in the next step). */
  handel(h: DienstHandeling): boolean {
    if (this.status !== 'loopt') return false;
    if (h.taak === 'ic') {
      if (this.runner.status !== 'running') return false;
      // Decision 1a: no MDO at the bed in a shift (it would hold its own clock and step the runner outside the shift).
      if (h.actie.type === 'mdo_request' || h.actie.type === 'mdo') return false;
      // Review R17.1 B5: a clue takes no time; the runner gives and records it at once (also with the clock held).
      if (h.actie.type === 'clue_request') this.runner.requestClue();
      else this.runner.act(h.actie);
    } else if (h.taak === 'telefoon') {
      if (!this.telefoneer(h.actie)) return false;
    } else if (!this.mdo.voorleggen(h.actie.keuze, h.actie.waarom)) return false;
    this.log.regels.push({ stap: this.stapIndex, soort: 'handeling', ...h } as DienstRegel);
    return true;
  }

  /** One shift step: every task once, in a fixed order; then the queue; then the end conditions. */
  stap(): void {
    if (this.status !== 'loopt') return;
    const k = this.stapIndex;
    // A step taken while the clock is still held from the start (tests, the check hook): a call due on this step rings on it.
    this.belOp();
    const icLiep = !this.ic.klaar;
    for (const taak of this.taken) if (!taak.klaar) taak.stap(k, this.dt);
    // Round 15.2: deadlines of this time index pass after the input of the index and the tasks' own step (a proposal or a
    // pick-up in the same step comes first, T10), before the clock moves on.
    this.verloop(k);
    this.stapIndex = k + 1;
    this.leesIc();
    this.sluitAlarmen();
    this.vervalAlarm();
    // The case on the ICU ended by itself in this step: say so in the queue (its own end modal is only on the ICU screen).
    if (icLiep && this.ic.klaar) this.voegToe({ taak: 'ic', soort: 'ic_einde', stap: this.stapIndex, urgentie: 'laag', tekst: `De casus op de IC is afgelopen: ${this.runner.status}` });
    this.openMdo();
    this.belOp();
    this.gesprekAf();
    for (const f of this.naStap) f(this);
    // Every task, not only the ICU and the MDO: an extra task still running keeps the shift open (R15.1 B5).
    // Tegenlezing aanvulling T1: a call hung up without an answer still has its consequence to come (A1); not done yet.
    if (this.taken.every((t) => t.klaar) && !this.gevolgOnderweg()) this.beeindig('alles klaar');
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
    // Ended before the clock was ever released: a call due on step 0 is recorded as a replay of the log records it.
    this.belOp();
    for (const taak of this.taken) taak.einde(this.stapIndex);
    // Les 32: what the last step produced still counts.
    this.leesIc();
    this.status = 'afgelopen';
    this.log.eind_stap = this.stapIndex;
    this.log.eind_reden = reden;
    this.log.eind_t = tau;
  }

  /** Queue items the learner has not seen yet (a call only while it rings). */
  nieuw(): WachtrijItem[] {
    return this.wachtrij.filter((x) => !x.inBeeld && x.gezien === null && (x.soort !== 'telefoon' || this.telefoon.gesprek(x.telefoon ?? '')?.status === 'gaat over'));
  }

  /** The call on the line, or null. */
  get lijn(): Gesprek | null {
    return this.telefoon.lijn;
  }

  /**
   * Round 15.2b: an extra task announces something in the queue (the OR call), with urgency, a deadline and the
   * consequence when the deadline passes without the learner opening the task. Returns the item's id.
   */
  meld(taak: string, m: TaakMelding): number {
    if (m.deadline_s !== undefined && !(m.deadline_s > 0 && Number.isFinite(m.deadline_s))) throw new Error(`De deadline van een melding moet een positief aantal seconden zijn (${m.deadline_s}).`);
    const deadline = m.deadline_s === undefined ? null : this.stapIndex + stapVan(m.deadline_s, this.dt);
    return this.voegToe({ taak, soort: 'melding', stap: this.stapIndex, urgentie: m.urgentie, deadline, tekst: m.tekst, ...(m.gevolg === undefined ? {} : { gevolgTekst: m.gevolg }) }).id;
  }

  private openMdo(): void {
    if (this.mdo.openOp(this.stapIndex)) {
      this.voegToe({ taak: 'mdo', soort: 'mdo_begin', stap: this.stapIndex, urgentie: this.preset.mdo.urgentie, deadline: this.mdo.deadlineStap, tekst: `MDO begint: ${this.mdo.casus.titel}` });
    }
  }

  /** Calls of the preset whose time has come start ringing. */
  private belOp(): void {
    for (const g of this.telefoon.gesprekken) {
      if (g.status !== 'gepland' || g.beginStap > this.stapIndex) continue;
      g.status = 'gaat over';
      g.item = this.voegToe({ taak: 'telefoon', soort: 'telefoon', stap: this.stapIndex, urgentie: g.urgentie, deadline: g.deadlineStap, tekst: `${g.beller} belt`, telefoon: g.id, beller: g.beller }).id;
    }
  }

  /** A call without a question (the nurse's) ends by itself when its time is over. */
  private gesprekAf(): void {
    const g = this.telefoon.lijn;
    if (g && g.keuzes.length === 0 && g.opgenomen !== null && this.stapIndex >= g.opgenomen + g.duurStappen) g.status = 'afgerond';
  }

  /** Hang up the call on the line (leaving the phone, or the button). */
  private hangOp(): boolean {
    const g = this.telefoon.lijn;
    if (!g) return false;
    g.status = 'afgebroken';
    g.opgehangen = this.stapIndex;
    // Aanvulling A1: hung up without an answer after the deadline has passed: the consequence follows at once (before
    // the deadline it follows on the deadline, in verloop).
    const x = g.item === null ? undefined : this.wachtrij[g.item - 1];
    if (x && g.alarmItem === null && g.antwoord === null && x.gevolg === null && x.deadline !== null && this.stapIndex > x.deadline) {
      this.gevolg(x, { taak: 'telefoon', soort: 'gevolg', stap: this.stapIndex, urgentie: x.urgentie, tekst: afgebrokenTekst(g) });
    }
    return true;
  }

  /** An outside call hung up without an answer whose consequence (on its deadline) has not come yet. */
  private gevolgOnderweg(): boolean {
    return this.telefoon.gesprekken.some((g) => g.status === 'afgebroken' && g.alarmItem === null && g.antwoord === null && g.item !== null && this.wachtrij[g.item - 1]?.gevolg === null);
  }

  /**
   * Aanvulling A2: the nurse phones about a sounding alarm of a running case. Once the alarm stopped or the case ended,
   * her ringing call lapses: no backup is called for it (as an alarm that stops before its deadline does not escalate).
   */
  private vervalAlarm(): void {
    for (const g of this.telefoon.gesprekken) {
      if (g.alarmItem === null || g.status !== 'gaat over') continue;
      const a = this.wachtrij[g.alarmItem - 1];
      if ((a && a.eind !== null) || this.runner.status !== 'running') g.status = 'vervallen';
    }
  }

  private telefoneer(a: TelefoonActie): boolean {
    const g = this.telefoon.gesprek(a.id);
    if (!g) return false;
    const k = this.stapIndex;
    if (a.type === 'opnemen') {
      // One line (decision 2a): hang up first to take another call.
      if (g.status !== 'gaat over' || this.telefoon.lijn) return false;
      g.status = 'aan de lijn';
      g.opgenomen = k;
      const x = this.wachtrij.find((y) => y.id === g.item);
      if (x) {
        x.gezien = k;
        this.pak(x, k);
      }
      this.focus = 'telefoon';
      return true;
    }
    if (g !== this.telefoon.lijn) return false;
    if (a.type === 'ophangen') return this.hangOp();
    // An answer once the conversation has taken its time, one of the call's options.
    if (g.opgenomen === null || k < g.opgenomen + g.duurStappen || !g.keuzes.some((c) => c.id === a.keuze)) return false;
    g.antwoord = { stap: k, keuze: a.keuze };
    g.status = 'beantwoord';
    return true;
  }

  /** Record that an item was picked up at k, and how late (in steps after its deadline). */
  private pak(x: WachtrijItem, k: number): void {
    if (x.opgepakt !== null) return;
    x.opgepakt = k;
    x.teLaat = x.deadline === null ? null : Math.max(0, k - x.deadline);
  }

  /**
   * Deadlines that fall on time index k and were not met: the consequence follows, as a queue item and a log line.
   * An alarm still sounding and unseen is phoned through by the nurse; a call nobody took gives its consequence (the
   * nurse's: the backup); the MDO without a proposal decides without the learner; an extra task's item gives its own.
   */
  private verloop(k: number): void {
    // Tegenlezing aanvulling T2: a case that ended (or an alarm that stopped) in this step's task step lets the nurse's
    // ringing call lapse before her deadline passes, not after.
    this.vervalAlarm();
    const n = this.wachtrij.length;
    for (let i = 0; i < n; i++) {
      const x = this.wachtrij[i] as WachtrijItem;
      if (x.gevolg !== null || (x.deadline !== k && !this.opgehangenNaDeadline(x, k))) continue;
      if (x.soort === 'alarm') {
        // Tegenlezing T6: once the case on the ICU has ended, nobody phones about its alarms.
        if (x.opgepakt !== null || x.eind !== null || this.runner.status !== 'running') continue;
        this.escaleer(x, k);
      } else if (x.soort === 'telefoon') {
        const g = this.telefoon.gesprek(x.telefoon ?? '');
        // Tegenlezing T3: hanging up on the nurse is not going to the bed. Unless the learner opened the ICU by now (her
        // alarm picked up), the backup is called on her deadline all the same.
        const alarm = g?.alarmItem == null ? null : this.wachtrij[g.alarmItem - 1];
        // Aanvulling A2: only while her alarm still sounds and the case runs (otherwise her call lapsed, see vervalAlarm).
        const opgehangen = g?.status === 'afgebroken' && alarm !== null && alarm !== undefined && alarm.opgepakt === null && alarm.eind === null && this.runner.status === 'running';
        // Aanvulling A1: an outside call hung up without an answer has the consequence of not picking up.
        const zonderAntwoord = g?.status === 'afgebroken' && g.alarmItem === null && g.antwoord === null;
        if (!g || (g.status !== 'gaat over' && !opgehangen && !zonderAntwoord)) continue;
        if (g.status === 'gaat over') g.status = 'niet opgenomen';
        const bed = this.runner.scenario.patient.bed;
        // Review R15.2a B2: the text says what the call records: picked up and hung up, or never picked up.
        const achterwacht = `Achterwacht ingeschakeld voor ${bed}: ${opgehangen ? 'je nam op, maar hing op voordat het gesprek klaar was en kwam niet aan bed' : 'niemand nam op toen de verpleegkundige belde'}`;
        const tekst = g.alarmItem !== null ? achterwacht : zonderAntwoord ? afgebrokenTekst(g) : g.gevolgTekst;
        // A consequence of a call belongs to the phone: the overview shows it (the ICU's own items are its log's, D4).
        this.gevolg(x, { taak: 'telefoon', soort: 'gevolg', stap: k, urgentie: x.urgentie, tekst });
      } else if (x.soort === 'mdo_begin') {
        const aanwezig = this.focus === 'mdo';
        if (!this.mdo.besluitZonderJou(k, aanwezig)) continue;
        this.gevolg(x, { taak: 'mdo', soort: 'gevolg', stap: k, urgentie: x.urgentie, tekst: aanwezig ? 'Het MDO besloot zonder jouw voorstel, met de neiging van het panel' : 'Het MDO besloot zonder jou, met de neiging van het panel' });
      } else if (x.gevolgTekst !== undefined && x.opgepakt === null) {
        this.gevolg(x, { taak: x.taak, soort: 'gevolg', stap: k, urgentie: x.urgentie, tekst: x.gevolgTekst });
      }
    }
  }

  /**
   * Review R15.2a B2: the nurse's call was still on the line at its deadline and hung up later. The consequence is
   * decided at the end of the step of hanging up, so going to the bed in that step still comes first (A509).
   */
  private opgehangenNaDeadline(x: WachtrijItem, k: number): boolean {
    if (x.soort !== 'telefoon' || x.deadline === null || k <= x.deadline) return false;
    const g = this.telefoon.gesprek(x.telefoon ?? '');
    return g !== undefined && g.alarmItem !== null && g.status === 'afgebroken' && g.opgehangen === k;
  }

  /** The nurse of the bed phones about an alarm nobody saw; it rings until the backup deadline. */
  private escaleer(a: WachtrijItem, k: number): void {
    const beller = `Verpleegkundige ${this.runner.scenario.patient.bed}`;
    const id = `${ESCALATIE}${a.id}`;
    // The queue never names a blind term of the case (D12); the app shows the monitor's label as its setting allows.
    const label = findBlindTerms(a.tekst, this.runner.scenario.blind_terms).length > 0 ? 'een alarm' : a.tekst;
    const tekst = escalatieTekst(beller, label, (k - a.stap) * this.dt);
    const g: Gesprek = {
      id, beller, vraag: tekst, keuzes: [], urgentie: a.urgentie, beginStap: k, deadlineStap: k + this.escalatie.achterwacht,
      duurStappen: this.escalatie.gesprek, gevolgTekst: '', alarmItem: a.id, status: 'gaat over', item: null, opgenomen: null, antwoord: null, opgehangen: null,
    };
    this.telefoon.gesprekken.push(g);
    const x = this.gevolg(a, { taak: 'telefoon', soort: 'telefoon', stap: k, urgentie: a.urgentie, deadline: g.deadlineStap, tekst, telefoon: id, beller, ...(a.alarm === undefined ? {} : { alarm: a.alarm }) });
    g.item = x.id;
  }

  /** A consequence of item x: a queue item that names x as its source, and a line in the shift log. */
  private gevolg(x: WachtrijItem, y: NieuwItem): WachtrijItem {
    const z = this.voegToe({ ...y, bron: x.id });
    x.gevolg = z.id;
    this.log.regels.push({ stap: y.stap, soort: 'gevolg', item: z.id, bron: x.id });
    return z;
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
        const s = prio === 'high' ? this.escalatie.hoog : prio === 'medium' ? this.escalatie.middel : null;
        this.voegToe({ taak: 'ic', soort: 'alarm', stap, prioriteit: prio, urgentie: PRIO_URGENTIE[prio], deadline: s === null ? null : stap + s, ...(e.ref === undefined ? {} : { alarm: e.ref }), tekst: ep?.label ?? 'alarm' });
      } else if (e.kind === 'uitslag') {
        // Two texts in the runner: a result that comes later ("Uitslag beschikbaar: <name> (afgenomen …)") and one that is
        // ready at once ("Bevinding: <test>"). The queue names the test, without the time it was taken.
        const later = /^Uitslag beschikbaar: (.*?) \(afgenomen/.exec(e.text)?.[1];
        const direct = /^Bevinding: (.*)$/.exec(e.text)?.[1];
        const tekst = later !== undefined ? `Uitslag beschikbaar: ${later}` : `Bevinding beschikbaar: ${TEST_NAME[direct as InterpretableTest] ?? direct ?? 'onderzoek'}`;
        this.voegToe({ taak: 'ic', soort: 'uitslag', stap, urgentie: 'laag', tekst });
      } else this.voegToe({ taak: 'ic', soort: 'oproep', stap, urgentie: 'laag', tekst: oproepTekst(this.runner, e.ref) });
    }
  }

  private voegToe(x: NieuwItem): WachtrijItem {
    // A call is never "in view": the phone rings until someone picks it up. A consequence is never "in view" either: it
    // always gives a signal (tegenlezing T1). Seen at once is a consequence only where the screen shows it: the ICU or
    // the MDO for their own, the overview for one of the phone (tegenlezing T2); never the phone screen.
    const inBeeld = this.focus === x.taak && x.soort !== 'telefoon' && x.soort !== 'gevolg';
    const metEen = inBeeld || (x.soort === 'gevolg' && (x.taak === 'telefoon' ? this.focus === 'overzicht' : this.focus === x.taak));
    const deadline = x.deadline ?? null;
    const item: WachtrijItem = {
      ...x, id: this.wachtrij.length + 1, inBeeld, gezien: metEen ? x.stap : null, eind: null, deadline,
      opgepakt: metEen ? x.stap : null, teLaat: metEen && deadline !== null ? 0 : null, gevolg: null, bron: x.bron ?? null,
    };
    this.wachtrij.push(item);
    if (!inBeeld) this.signalen++;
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

  private markeerGezien(): void {
    const k = this.stapIndex;
    if (this.focus === 'overzicht') {
      // A consequence of a call belongs to no task screen: the overview shows it.
      for (const x of this.wachtrij) if (x.taak === 'telefoon' && x.soort === 'gevolg' && x.gezien === null) { x.gezien = k; this.pak(x, k); }
      return;
    }
    for (const x of this.wachtrij) {
      if (x.taak !== this.focus || x.gezien !== null || x.soort === 'telefoon') continue;
      x.gezien = k;
      this.pak(x, k);
    }
    // At the bed the nurse no longer needs to phone: her ringing call is picked up there, and the bed is where the
    // learner hears that the backup was called (a consequence about bed 1, kept under the phone for D4).
    if (this.focus === 'ic') {
      for (const x of this.wachtrij) {
        if (x.soort !== 'gevolg' || x.gezien !== null || x.bron === null) continue;
        const b = this.wachtrij[x.bron - 1];
        if (b?.soort === 'telefoon' && this.telefoon.gesprek(b.telefoon ?? '')?.alarmItem != null) {
          x.gezien = k;
          this.pak(x, k);
        }
      }
      for (const g of this.telefoon.gesprekken) {
        if (g.alarmItem === null || g.status !== 'gaat over') continue;
        g.status = 'aan bed';
        const x = this.wachtrij.find((y) => y.id === g.item);
        if (x) {
          x.gezien = k;
          this.pak(x, k);
        }
      }
    }
  }
}

/** Aanvulling A1: the consequence of a call hung up without an answer; the preset's text says what the caller then does. */
function afgebrokenTekst(g: Gesprek): string {
  return `Opgehangen zonder antwoord (${g.beller}); het gevolg is als bij niet opnemen: ${g.gevolgTekst}`;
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
  if (log.formaat !== DIENST_LOG_FORMAAT) throw new Error(`De dienstlog heeft formaat ${String(log.formaat)}; deze versie speelt alleen ${DIENST_LOG_FORMAAT} na.`);
  const d = new Dienst(log.preset, ctx, extra);
  if (d.log.seed !== log.seed) throw new Error(`De dienstlog hoort bij een andere patiënt (seed ${log.seed}, deze preset geeft ${d.log.seed}).`);
  const per = new Map<number, DienstRegel[]>();
  for (const r of log.regels) per.set(r.stap, [...(per.get(r.stap) ?? []), r]);
  const end = log.eind_stap ?? Number.POSITIVE_INFINITY;
  while (d.status === 'loopt' && d.stapIndex <= end) {
    for (const r of per.get(d.stapIndex) ?? []) {
      if (r.soort === 'focus') d.kies(r.focus);
      else if (r.soort === 'handeling') {
        const { stap: _s, soort: _k, ...h } = r;
        d.handel(h as DienstHandeling);
      }
      // A consequence is not input: the replay produces it again at its deadline.
    }
    if (d.stapIndex === end) break;
    d.stap();
  }
  if (d.status === 'loopt') d.beeindig(log.eind_reden ?? 'beëindigd', log.eind_t ?? undefined);
  return d;
}
