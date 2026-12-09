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

/**
 * Structural: the most real time one call of `verstreken` may cover, as in the ICU screen (`Math.min(1, …)`): a
 * stalled or hidden browser tab does not make the patient run on unseen afterwards.
 */
export const MAX_REAL_S_PER_CALL = 1;
/** Structural: the most steps one call of `verstreken` takes (the ICU screen takes at most 40 per tick). */
export const MAX_STEPS_PER_CALL = 40;
/** Structural: rounding margin when real time is summed in many small floating-point chunks (not a clinical value). */
const EPS = 1e-9;

export const DIENST_TAKEN = ['ic', 'mdo'] as const;
/** Where the learner is: one of the tasks, or the shift overview. */
export type DienstFocus = 'ic' | 'mdo' | 'overzicht';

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
  }),
  /** Length of the shift in seconds; the shift ends then, whatever is still open. */
  duur_s: z.number(),
});
export type DienstPreset = z.infer<typeof DienstPresetSchema>;

/** What the shift needs to know about an MDO case: its options (the case text itself lives in the app). */
export interface DienstMdoCasus {
  id: string;
  titel: string;
  opties: string[];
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

export type WachtrijSoort = 'alarm' | 'uitslag' | 'oproep' | 'ic_einde' | 'mdo_begin';
export interface WachtrijItem {
  id: number;
  taak: 'ic' | 'mdo';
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
}

export type MdoTaakStatus = 'gepland' | 'open' | 'besloten' | 'niet afgerond';
export interface MdoBesluit {
  stap: number;
  keuze: string;
  waarom: string;
}

export type DienstHandeling =
  | { taak: 'ic'; actie: RunnerAction }
  | { taak: 'mdo'; actie: { type: 'voorleggen'; keuze: string; waarom: string } };

export type DienstRegel = { stap: number; soort: 'focus'; focus: DienstFocus } | ({ stap: number; soort: 'handeling' } & DienstHandeling);

export type DienstEindReden = 'alles klaar' | 'tijd verstreken' | 'beëindigd';
export interface DienstLog {
  formaat: 'dsim-dienst-intern/1';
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
  constructor(readonly casus: DienstMdoCasus, beginS: number, dt: number) {
    this.beginStap = stapVan(beginS, dt);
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
    return this.status === 'besloten';
  }
}

const ALARM_PRIO: Record<string, 'high' | 'medium' | 'low'> = { hoog: 'high', middel: 'medium', laag: 'low' };
const QUEUE_KINDS: ReadonlySet<LogEntry['kind']> = new Set(['alarm', 'uitslag', 'oproep']);

export class Dienst {
  readonly preset: DienstPreset;
  readonly dt: number;
  readonly ic: IcTaak;
  readonly mdo: MdoTaak;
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

  constructor(raw: unknown, readonly ctx: DienstContext, extra: DienstTaak[] = []) {
    const fouten = dienstFouten(raw, ctx);
    if (fouten.length) throw new DienstFout(fouten);
    this.preset = DienstPresetSchema.parse(raw);
    const p = this.preset;
    const scenario = ctx.scenario(p.ic.scenario) as Scenario;
    const runner = new ScenarioRunner(scenario, { level: p.ic.niveau as Level | undefined, variant: p.ic.patient });
    this.dt = runner.runlog.dt;
    this.ic = new IcTaak(runner);
    this.mdo = new MdoTaak(ctx.mdoCasus(p.mdo.casus) as DienstMdoCasus, p.mdo.begin_s, this.dt);
    this.taken = [this.ic, this.mdo, ...extra];
    this.log = { formaat: 'dsim-dienst-intern/1', preset: p, dt: this.dt, seed: runner.runlog.seed, regels: [], eind_stap: null, eind_reden: null, eind_t: null };
    this.openMdo();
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
    if (this.status !== 'loopt' || focus === this.focus) return;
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
    if (icLiep && this.ic.klaar) this.voegToe({ taak: 'ic', soort: 'ic_einde', stap: this.stapIndex, tekst: `De casus op de IC is afgelopen: ${this.runner.status}` });
    this.openMdo();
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
    return this.wachtrij.filter((x) => !x.inBeeld && x.gezien === null);
  }

  private openMdo(): void {
    if (this.mdo.openOp(this.stapIndex)) this.voegToe({ taak: 'mdo', soort: 'mdo_begin', stap: this.stapIndex, tekst: `MDO begint: ${this.mdo.casus.titel}` });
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
        this.voegToe({ taak: 'ic', soort: 'alarm', stap, prioriteit: prio, alarm: e.ref, tekst: ep?.label ?? 'alarm' });
      } else if (e.kind === 'uitslag') {
        // Two texts in the runner: a result that comes later ("Uitslag beschikbaar: <name> (afgenomen …)") and one that is
        // ready at once ("Bevinding: <test>"). The queue names the test, without the time it was taken.
        const later = /^Uitslag beschikbaar: (.*?) \(afgenomen/.exec(e.text)?.[1];
        const direct = /^Bevinding: (.*)$/.exec(e.text)?.[1];
        const tekst = later !== undefined ? `Uitslag beschikbaar: ${later}` : `Bevinding beschikbaar: ${TEST_NAME[direct as InterpretableTest] ?? direct ?? 'onderzoek'}`;
        this.voegToe({ taak: 'ic', soort: 'uitslag', stap, tekst });
      } else this.voegToe({ taak: 'ic', soort: 'oproep', stap, tekst: oproepTekst(this.runner, e.ref) });
    }
  }

  private voegToe(x: Omit<WachtrijItem, 'id' | 'inBeeld' | 'gezien' | 'eind'>): void {
    const inBeeld = this.focus === x.taak;
    this.wachtrij.push({ ...x, id: this.wachtrij.length + 1, inBeeld, gezien: inBeeld ? x.stap : null, eind: null });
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
    if (this.focus !== 'ic' && this.focus !== 'mdo') return;
    for (const x of this.wachtrij) if (x.taak === this.focus && x.gezien === null) x.gezien = this.stapIndex;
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
  const d = new Dienst(log.preset, ctx, extra);
  if (d.log.seed !== log.seed) throw new Error(`De dienstlog hoort bij een andere patiënt (seed ${log.seed}, deze preset geeft ${d.log.seed}).`);
  const per = new Map<number, DienstRegel[]>();
  for (const r of log.regels) per.set(r.stap, [...(per.get(r.stap) ?? []), r]);
  const end = log.eind_stap ?? Number.POSITIVE_INFINITY;
  while (d.status === 'loopt' && d.stapIndex <= end) {
    for (const r of per.get(d.stapIndex) ?? []) {
      if (r.soort === 'focus') d.kies(r.focus);
      else d.handel(r.taak === 'ic' ? { taak: 'ic', actie: r.actie } : { taak: 'mdo', actie: r.actie });
    }
    if (d.stapIndex === end) break;
    d.stap();
  }
  if (d.status === 'loopt') d.beeindig(log.eind_reden ?? 'beëindigd', log.eind_t ?? undefined);
  return d;
}
