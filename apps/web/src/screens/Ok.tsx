import { useEffect, useRef, useState } from 'react';
import { alignYaw, driveBite, needleRelation, planBite } from '../ok/annulus';
import { exportAttempt, newAttempt, readExport, replayAttempt, restoreBefore, type Attempt } from '../ok/attempt';
import { ForcepsHand, forcepsTips, type ForcepsPose } from '../ok/forceps';
import { angleOnNeedle } from '../ok/geometry';
import { bestGrasp, driveIdeal, jawLowest, padBite, pronate } from '../ok/holder';
import { DRUKPROEF_NOTE, drukproefRegels } from '../ok/lek';
import { needleSpec, TASK_NEEDLES, type NeedleId } from '../ok/needles';
import { SLEPEN_TEKST, T0_INSTRUCTIE, teHardTelt, verbleekt, voorWeefsel, weefselNote, weefselKeuze, WEEFSELS, WEEFSEL_NL, type WeefselId } from '../ok/weefsel';
import { SKID_TEXT } from '../ok/pad';
import type { DrawSizes } from '../ok/scale';
import { HOUDER_NL, needleFrame, needlePoint, needleTangent, OrSim, padPredictions, PHASE_NL, PINCET_GRENZEN, punctureThreshold, surfaceAngle, WEEFSEL_NOTE, wondNote, type TaskId, type Vec3 } from '../ok/sim';
import { OrView } from '../ok/view';
import { download } from '../storage';
import { AppHeader, CopyButton, Disclaimer, P, Panel, Segmented } from '../ui';
import { MaDebrief, MaIntro, MaKeys, MaLandmarks, MaNowRows, RiskLegend } from './OkMa';
import { OkCompare, OkPractice } from './OkPractice';

/** Dutch decimal comma. */
const nl = (x: number, d: number) => x.toFixed(d).replace('.', ',');

/** Desktop input: height per key or Shift+wheel step (mm), rotation per wheel unit and per key (°). */
const HEIGHT_STEP = 0.25;
const ROT_PER_WHEEL = 0.06;
const ROT_PER_KEY = 2;
/** The needle follows the wheel and keys at most this fast (°/s), so that the tip moves continuously. */
const ROT_SPEED = 120;
/** Loupe magnification (pediatric cardiac surgery is done with loupes; placeholder choice of the builder). */
const LOUPE = 2.5;
/** Reach of the needle centre over the pad (mm). */
const REACH_X = 30;
const REACH_Z = 20;
/** Where the overview looks: the middle of the pad, a little below the surface (mm). */
const OVERVIEW_FOCUS: Vec3 = [0, -1, 1];
const VALVE_FOCUS: Vec3 = [0, -1, -2];
/** Frame step of the end-to-end bite (s). */
const HOOK_DT = 1 / 60;
/** Round 9: how far Z, X or the wheel move the place where the needle holder will grasp (fraction of the arc). */
const GRASP_STEP = 0.02;
const GRASP_PER_WHEEL = 0.0005;
/** Round 10.1: how far the points of the forceps can be lowered below the surface, how steep and how flat it can be held
 * (mm, °): limits of the desktop controls, not clinical values. */
const FORCEPS_MIN_Y = -2;
const FORCEPS_PITCH_MIN = 15;
const FORCEPS_PITCH_MAX = 90;
/** Which hand the mouse and the movement keys go to. */
type Hand = 'naaldvoerder' | 'pincet';
/** Round 10.0: the jaws count as at their limit within this distance of it (mm; display only). */
const JAW_SHOWN_EPS = 1e-6;
/** Load sliders: place (% of the arc from the swage) and angle (°), with their steps. */
const LOAD_MIN = 5;
const LOAD_MAX = 95;
const LOAD_STEP = 5;
const ANGLE_MIN = 45;
const ANGLE_MAX = 135;
const ANGLE_STEP = 5;
/** Task MA: the loupe looks at the annulus where the needle is when the needle centre is this close to the hinge line,
 * and moves on when the needle has moved this far (mm). */
const FOCUS_NEAR = 8;
const FOCUS_STEP = 4;

interface Pose {
  c: Vec3;
  theta: number;
  yaw: number;
  roll: number;
}


/** Bar for a load against its limit, with a mark at the blanching threshold. */
function LoadBar({ value, limit, blanch }: { value: number; limit: number; blanch: number }) {
  const pct = (x: number) => `${Math.min(100, Math.max(0, (100 * x) / limit))}%`;
  const level = value >= limit ? 'over' : value >= blanch ? 'blanch' : 'low';
  return (
    <span className={`ok-bar ok-bar-${level}`} role="img" aria-label={`${nl(value, 2)} N van ${nl(limit, 1)} N`}>
      <span className="ok-bar-fill" style={{ width: pct(value) }} />
      {Number.isFinite(blanch) && <span className="ok-bar-mark" style={{ left: pct(blanch) }} />}
    </span>
  );
}

/** What the model predicts for this needle on this pad (for the comparison with a physical pad). */
function PadComparison({ sim }: { sim: OrSim }) {
  const pr = padPredictions(sim.p);
  return (
    <details className="ok-pad small">
      <summary>Vergelijken met een oefenkussen</summary>
      <p className="muted">Wat het model voorspelt voor deze naald ({sim.opts.needle ? `${sim.opts.needle.label}, ` : ''}straal {nl(sim.p.needleRadius, 1)} mm, boog {sim.p.needleArc}°) op dit {sim.weefselNaam === 'kussen' ? 'kussen' : `weefsel (${WEEFSEL_NL[sim.weefselNaam].naam})`}. Modelwaarden uit het register, allemaal placeholder; het meetprotocol voor een expert staat bij de projectdocumentatie (R7-oefenkussen).</p>
      <table className="labtable">
        <thead><tr><th scope="col">Hoek punt</th><th scope="col">Prikkracht</th><th scope="col">Indrukking</th><th scope="col">Uitsteken</th></tr></thead>
        <tbody>{pr.entry.map((e, i) => {
          const x = pr.exit[i];
          return (
            <tr key={e.angle}>
              <th scope="row">{e.angle}°</th>
              {e.force === null || e.indent === null || !x || x.force === null
                ? <td colSpan={3} className="muted">{SKID_TEXT}</td>
                : <><td className="tab right">{nl(e.force, 2)} N</td><td className="tab right">{nl(e.indent, 2)} mm</td><td className="tab right">{nl(x.force, 2)} N</td></>}
            </tr>
          );
        })}</tbody>
      </table>
      <p>Een gat scheurt bij {nl(pr.tearOffset, 1)} mm afwijking van de naaldboog.</p>
      <table className="labtable">
        <thead><tr><th scope="col">Doortrekhoek</th><th scope="col">Wondrand bij {pr.speeds.slow} mm/s</th><th scope="col">Bij {pr.speeds.fast} mm/s</th></tr></thead>
        <tbody>{pr.thread.map((t) => (
          <tr key={t.beta}><th scope="row">{t.beta}°</th><td className="tab right">{nl(t.slow, 2)} N</td><td className="tab right">{nl(t.fast, 2)} N</td></tr>
        ))}</tbody>
      </table>
    </details>
  );
}

/** Round 9: the place the holder will grasp while the needle is let go, between the exit and the point once the tip is
 * out, otherwise behind the entry; the middle if there is no free place. */
function firstGraspPlace(sim: OrSim): number {
  const h = sim.opts.holder;
  if (!h) return 0.5;
  const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
  const behind = (q: Vec3) => ((((sim.theta - angleOnNeedle(q, sim.c, sim.frame)) % 360) + 360) % 360) / sim.p.needleArc;
  const s = sim.current;
  const angle = sim.gripPref?.angle ?? h.grip.angle;
  const lo = s?.exit ? 1 - behind(s.exit) : 0;
  const hi = s && !s.exit ? 1 - behind(s.entry) : 1;
  return bestGrasp(sim.pose(), g, angle, h, sim.needleLength(), lo, hi) ?? bestGrasp(sim.pose(), g, angle, h, sim.needleLength()) ?? 0.5;
}

/** Round 9: the needle and suture for this task, and how the needle holder holds it. */
function NeedlePanel({ sim, task, needle, onChoose, onLoad, preview, sizes }: {
  sim: OrSim; task: TaskId; needle: NeedleId; onChoose: (id: NeedleId) => void; onLoad: (at: number, angle: number) => void; preview: number | null; sizes: DrawSizes | null;
}) {
  const spec = sim.opts.needle ?? needleSpec(needle);
  const h = sim.opts.holder;
  // Review R10.0: an export from before round 9 has no needle from the set; say so instead of showing the chosen one.
  if (!sim.opts.needle) {
    return (
      <Panel title="Naald en naaldvoerder">
        <p className="small muted" data-testid="ok-needle">Deze poging is gemaakt met de oefennaald van rondes 7 en 8, zonder naald uit de set en zonder naaldvoerder (een export in formaat 4). "Opnieuw beginnen" start een poging met een naald uit de set.</p>
      </Panel>
    );
  }
  const free = !sim.inTissue && !sim.done;
  const load = sim.gripPref ?? h?.grip ?? { at: 0.5, angle: 90 };
  const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
  const jaws = h && sim.grip ? jawLowest(sim.pose(), g, sim.grip, h).y : null;
  // Round 10.0: the jaws stop at their limit; a needle that was let go may have no place left to grasp.
  const atLimit = !!h && jaws !== null && -jaws >= h.contact - JAW_SHOWN_EPS;
  const reach = h && !sim.grip && sim.inTissue ? sim.reach() : null;
  return (
    <Panel title="Naald en naaldvoerder">
      <label className="ok-field small">Naald en draad
        <select value={needle} onChange={(e) => onChoose(e.target.value as NeedleId)} aria-label="Naald en draad">
          {TASK_NEEDLES[task].choices.map((id) => <option key={id} value={id}>{needleSpec(id).label}{id === TASK_NEEDLES[task].standard ? ' (standaard)' : ''}</option>)}
        </select>
      </label>
      <p className="small muted" data-testid="ok-needle">{spec.label}: straal {nl(spec.radius, 1)} mm, naald {nl(spec.wire, 2)} mm dik, draad {nl(spec.suture, 2)} mm (USP {spec.usp}), breekt boven {nl(spec.strength, 1)} N. Maten uit de USP-tabel en de literatuur, alle placeholder; een andere naald begint de poging opnieuw. Naald, naaldvoerder en draad staan op ware maat in beeld.</p>
      {sizes?.note && <p className="small muted" data-testid="ok-thread-note">{sizes.note}</p>}
      {h && (
        <>
          <div className="ok-load-row small">
            <label>Laadplek {nl(100 * load.at, 0)} %
              <input type="range" min={LOAD_MIN} max={LOAD_MAX} step={LOAD_STEP} value={Math.round(100 * load.at)} disabled={!free} aria-label="Laadplek, van de draad naar de punt" onChange={(e) => onLoad(Number(e.target.value) / 100, load.angle)} />
            </label>
            <label>Laadhoek {nl(load.angle, 0)}°
              <input type="range" min={ANGLE_MIN} max={ANGLE_MAX} step={ANGLE_STEP} value={load.angle} disabled={!free} aria-label="Laadhoek tussen naald en bek" onChange={(e) => onLoad(load.at, Number(e.target.value))} />
            </label>
          </div>
          <p className="small" role="status" data-testid="ok-holder">
            {sim.grip
              ? <>Naaldvoerder: vast op {nl(100 * sim.grip.at, 0)} % van de draad naar de punt, {nl(sim.grip.angle, 0)}°{Math.abs(sim.grip.angle - 90) < 0.5 ? ' (loodrecht)' : ''}; kaken {jaws !== null && jaws < 0 ? `${nl(-jaws, 1)} mm in het weefsel` : `${nl(jaws ?? 0, 1)} mm boven het weefsel`}{atLimit ? `: ze stuiten op de grens van ${nl(h.contact, 1)} mm en de naald kan zo niet verder. Laat los (G) en pak over` : ''}.</>
              : reach === 'in_weefsel'
              ? <>Naald losgelaten; hij zit helemaal in het weefsel en is niet meer te pakken. Spatie haalt hem eruit; de hap telt dan niet.</>
              : reach === 'niet_te_pakken'
              ? <>Naald losgelaten; er steekt nog {nl(sim.freeLength(), 1)} mm uit het weefsel, te weinig om met deze bek te pakken. Spatie haalt hem eruit; de hap telt dan niet.</>
              : <>Naald losgelaten. Pak met G op {nl(100 * (preview ?? 0.5), 0)} % van de draad naar de punt; {sim.pincetNaald ? 'kies de plek met Z en X; het wiel draait nu de naald in het pincet.' : 'kies de plek met Z en X of het wiel.'}</>}
          </p>
          <p className="small muted">Laden (plek en hoek) kan als de naald vrij is; in het weefsel laat je los en pak je over. De kaken kunnen niet dieper dan {nl(h.contact, 1)} mm in het weefsel (modelgrens, placeholder): daar blijft de naald staan. Standaard volgens de procedurekaart: midden, loodrecht. Overgepakt {sim.regrasps}×.</p>
        </>
      )}
    </Panel>
  );
}

/** Round 10.1: the forceps: how far it is open, where its points are, and what it does and does not do yet. */
/** Round 10.2: the needle and the forceps: who holds it, what closing would do, the double grip. Model values, placeholder. */
function NaaldInPincet({ sim }: { sim: OrSim }) {
  const spec = sim.opts.forceps;
  if (!spec || sim.task !== 'T1' || !sim.opts.holder) return null;
  const hint = sim.aanwijzing();
  const g = sim.pincetNaald;
  const d = sim.dubbel;
  return (
    <>
      <p className="small" role="status" data-testid="ok-houder">
        Naald in: <strong>{HOUDER_NL[sim.houder]}</strong>
        {g ? `; het pincet houdt hem ${nl(sim.pincetAchterPunt ?? g.achterPunt, 1)} mm achter de punt` : ''}. {sim.opgevangen}× opgevangen, {sim.overgegeven}× overgegeven, {sim.naaldGeglipt}× geglipt, {sim.gevallen}× gevallen.
      </p>
      {hint && (
        <p className={`small ${hint.ok ? 'strong' : 'muted'}`} role="status" data-testid="ok-aanwijzing">
          {hint.ok ? `Sluit je nu (C), dan pakt het pincet de naald, ${nl(hint.achterPunt as number, 1)} mm achter de punt.` : `Sluit je nu, dan pakt het pincet de naald niet: ${hint.reden}.`}
        </p>
      )}
      {d && (
        <p className="small" role="status" data-testid="ok-dubbel">
          Dubbele greep: {nl(d.pincet, 2)} N tussen de instrumenten bij een verschil van {nl(Math.hypot(...d.delta), 2)} mm; de naald schuift {nl(Math.hypot(...d.x), 2)} mm, de gaten dragen {nl(d.weefsel, 2)} N (modelwaarden). Bij {nl(spec.needleHold, 1)} N glipt de naald uit het pincet: een modelgrens zonder bron.
        </p>
      )}
    </>
  );
}

function ForcepsPanel({ sim }: { sim: OrSim }) {
  const f = sim.forceps;
  const spec = sim.opts.forceps;
  if (!f || !spec) return null;
  const low = Math.min(...(f.open > 0 ? forcepsTips(f) : [f.p]).map((t) => t[1]));
  return (
    <Panel title="Pincet">
      <p className="small" role="status" data-testid="ok-forceps">
        Pincet: {f.open <= 0 ? 'dicht' : f.open >= spec.maxOpening ? `open (${nl(f.open, 1)} mm)` : `${nl(f.open, 1)} mm open`}; {sim.greep ? 'houdt een wondrand vast (zie de greep hieronder)' : low >= 0 ? `punten ${nl(low, 1)} mm boven het weefsel` : `drukt het weefsel ${nl(-low, 1)} mm in (${nl(sim.forcepsForce, 2)} N, modelwaarde)`}.
      </p>
      {/* Round 10.3 (L22): how hard it presses, against the limit; in the prosthesis it does not count, T0 and MA have no limit. */}
      {sim.druk && (
        <p className="small" role="status" data-testid="ok-druk-grens">
          Druk van het pincet: {nl(sim.forcepsForce, 2)} N <LoadBar value={sim.forcepsForce} limit={spec.pressLimit} blanch={verbleekt(sim.opts.weefsel) ? sim.p.blanchForce : Infinity} />{' '}
          {teHardTelt(sim.opts.weefsel) ? `Te hard boven ${nl(spec.pressLimit, 1)} N: een modelgrens zonder bron; ${sim.teHard}× te hard.` : `In de prothese telt te hard drukken (hier de balk tot ${nl(spec.pressLimit, 1)} N) niet als fout.`}
        </p>
      )}
      {/* Round 10.2 (L10, L13): who holds the needle, whether closing now would grasp it, and the double grip. */}
      <NaaldInPincet sim={sim} />
      <p className="small muted" data-testid="ok-forceps-limits">{PINCET_GRENZEN} Punt {nl(spec.tipWidth, 1)} × {nl(spec.tipThickness, 1)} mm, grootste opening {nl(spec.maxOpening, 0)} mm: aannames zonder bron, alle placeholder. {sim.forcepsClosures}× gesloten.</p>
      {/* Round 11.2a (P9, P10): the grasp on a wound edge, and what the wound's model does and does not do. */}
      {sim.wond && (
        <p className="small" role="status" data-testid="ok-greep">
          {sim.greep
            ? `Greep: het pincet houdt de ${sim.greep.zijde === 'A' ? 'insteekkant' : 'uitsteekkant'} van de wond vast. Eversiehoek bij het pincet ${nl(sim.greep.hoek, 0)}°, til ${nl(sim.greep.til, 1)} mm, kracht van de greep ${nl(sim.greep.kracht, 2)} N (modelwaarden; bij ${nl(sim.wp.holdForce, 1)} N glipt de rand).`
            : 'Greep: het pincet houdt geen wondrand vast.'} {sim.grepen}× gepakt, {sim.geglipt}× geglipt.
        </p>
      )}
      {sim.wond && <p className="small muted" data-testid="ok-wondmodel">{wondNote(sim.wp)}</p>}
    </Panel>
  );
}

/**
 * Round 11.3: the pressure test after T1. Per hole closed or leaking, with its leak pressure or flow, from the same
 * function as the debrief (Q5), and what the test is and is not (Q6).
 */
function DrukproefPanel({ sim }: { sim: OrSim }) {
  if (sim.task !== 'T1' || !sim.done || !sim.opts.needle) return null;
  const d = sim.drukproef();
  return (
    <Panel title="Drukproef">
      <p className="small" role="status" data-testid="ok-drukproef">{d.melding}</p>
      {d.gaten.length > 0 && <ul className="small" data-testid="ok-drukproef-gaten">{drukproefRegels(d).map((r) => <li key={r}>{r}</li>)}</ul>}
      <p className="small muted" data-testid="ok-drukproef-model">{voorWeefsel(DRUKPROEF_NOTE, sim.weefselBlok())}</p>
    </Panel>
  );
}

/**
 * Round 11.4: the tissue of the block (T0 and T1): the choice before the task, its name and limits, and what the model does
 * not do (W7, W9). The text is the one of the debrief (`weefselNote`); for the pad, the note of the pad model says it.
 */
function WeefselPanel({ sim, onChoose }: { sim: OrSim; onChoose: (w: WeefselId) => void }) {
  const naam = sim.weefselNaam;
  const keuze = sim.opts.weefsel ?? weefselKeuze('kussen');
  return (
    <Panel title="Weefsel">
      <label className="ok-field small">Weefsel
        <select value={naam} onChange={(e) => onChoose(e.target.value as WeefselId)} aria-label="Weefsel van het blok">
          {WEEFSELS.map((w) => <option key={w} value={w}>{WEEFSEL_NL[w].titel}{w === 'kussen' ? ' (standaard)' : ''}</option>)}
        </select>
      </label>
      <p className="small" data-testid="ok-weefsel">{WEEFSEL_NL[naam].titel} · {nl(sim.p.thickness, 1)} mm dik · scheurgrens {nl(sim.p.tearForce, 1)} N · doorsnijgrens {nl(sim.p.cutThroughForce, 1)} N{keuze.verbleekt ? '' : ' · verbleekt niet'}</p>
      <p className="small muted" data-testid="ok-weefsel-label">{naam === 'kussen' ? `Het oefenkussen is een blok van ${nl(sim.p.thickness, 1)} mm: een model van een kunstkussen, geen echte wand. Alle waarden zijn placeholders zonder bron. Een ander weefsel kies je vóór de taak; een andere keuze begint de taak opnieuw.` : weefselNote(keuze, sim.p)}</p>
    </Panel>
  );
}

/** OK-simulator: one stitch with needle–tissue physics (round 7), plus T0. */
export function OkSim() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const viewRef = useRef<OrView | null>(null);
  const [task, setTask] = useState<TaskId>('T0');
  /** Round 9: the needle chosen per task. */
  const [needles, setNeedles] = useState<Record<TaskId, NeedleId>>({ T0: TASK_NEEDLES.T0.standard, T1: TASK_NEEDLES.T1.standard, MA: TASK_NEEDLES.MA.standard });
  const needlesRef = useRef(needles);
  needlesRef.current = needles;
  /** Round 11.4: the tissue of T0 and T1 (MA has its own model); the pad unless the learner chooses another before the task. */
  const [weefsel, setWeefsel] = useState<WeefselId>('kussen');
  const weefselRef = useRef(weefsel);
  weefselRef.current = weefsel;
  const [attempt, setAttempt] = useState<Attempt>(() => newAttempt('T0', { needle: TASK_NEEDLES.T0.standard, forceps: true }));
  const { sim, ma } = attempt;
  /** Round 8b: the attempt before stitches were done again, and from which stitch (for the comparison). */
  const [previous, setPrevious] = useState<{ attempt: Attempt; from: number } | null>(null);
  /** Review R10.0: the attempt on screen was read in from an export (with what must be said about its model), or the
   * reason a file could not be read in. */
  const [imported, setImported] = useState<{ name: string; note: string | null; same: boolean | null; difference: string | null; nietVergeleken: string | null } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const input = useRef<Pose>({ c: [...sim.c] as Vec3, theta: sim.theta, yaw: 0, roll: 0 });
  /** How much the wheel and keys still want to turn the wrist (°); the needle follows at ROT_SPEED. */
  const turn = useRef(0);
  const resetsSeen = useRef(0);
  const movedSeen = useRef(0);
  /** Round 10.0: frames in which the jaws stopped the needle; the hand follows, so that turning back works at once. */
  const stoppedSeen = useRef(0);
  /** Round 9: where the needle holder will grasp while the needle is let go (fraction of the arc from the swage). */
  const graspAt = useRef<number | null>(null);
  const drag = useRef<{ from: Vec3; c0: Vec3; hand: Hand } | null>(null);
  /** Round 10.1: the active hand (the mouse and the movement keys go to it), the hand on the forceps of this attempt, and
   * how much the wheel and keys still want to turn the forceps about its own axis (°). */
  const [hand, setHand] = useState<Hand>('naaldvoerder');
  const handRef = useRef<Hand>('naaldvoerder');
  const forcepsRef = useRef<{ sim: OrSim; hand: ForcepsHand | null } | null>(null);
  const forcepsTurn = useRef(0);
  const [, setTick] = useState(0);
  const [xr, setXr] = useState<'onbekend' | 'ja' | 'nee'>('onbekend');
  const [loupe, setLoupe] = useState<'overzicht' | 'loep'>('overzicht');
  const [fps, setFps] = useState({ avg: 0, min: 0 });
  const [anatomy, setAnatomy] = useState(false);
  /** Round 9: what the view draws (true size, at least a pixel), read with the panel. */
  const [sizes, setSizes] = useState<DrawSizes | null>(null);
  /** Task MA: where the loupe looks; it follows the needle, but not while dragging (the drag picks through the camera). */
  const [maFocus, setMaFocus] = useState<Vec3>(VALVE_FOCUS);

  const simRef = useRef(sim);
  simRef.current = sim;
  const maRef = useRef(ma);
  maRef.current = ma;
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  /** Round 10.1: the hand on the forceps of this attempt (made where the attempt has the forceps), or null without one. */
  const forcepsHand = (s: OrSim): ForcepsHand | null => {
    if (forcepsRef.current?.sim !== s) {
      forcepsRef.current = { sim: s, hand: s.opts.forceps && s.forceps ? new ForcepsHand(s.opts.forceps, s.forceps) : null };
      forcepsTurn.current = 0;
    }
    return forcepsRef.current.hand;
  };
  /** Round 10.1: choose the active hand. Nothing moves: a drag in progress ends, and each hand keeps what it was doing. */
  const chooseHand = (h: Hand) => {
    handRef.current = h;
    drag.current = null;
    viewRef.current?.setActiveHand(h);
    setHand(h);
  };

  /** Show an attempt: the needle where the attempt has it, the view on it. */
  const show = (a: Attempt) => {
    const s = a.sim;
    input.current = { c: [...s.c] as Vec3, theta: s.theta, yaw: s.yaw, roll: s.roll };
    turn.current = 0;
    resetsSeen.current = s.resets;
    movedSeen.current = s.moved;
    stoppedSeen.current = s.stopped;
    graspAt.current = null;
    viewRef.current?.setGraspPreview(null);
    setAttempt(a);
    setMaFocus(VALVE_FOCUS);
    viewRef.current?.setSim(s, a.ma);
    // Round 10.1: the forceps where the attempt has it; an attempt starts with the needle holder as the active hand.
    forcepsHand(s);
    chooseHand('naaldvoerder');
  };
  const restart = (t: TaskId = task, needle: NeedleId = needlesRef.current[t], tissue: WeefselId = weefselRef.current) => {
    setPrevious(null);
    setImported(null);
    setImportError(null);
    show(newAttempt(t, { needle, forceps: true, ...(t !== 'MA' && tissue !== 'kussen' ? { weefsel: tissue } : {}) }));
  };
  /**
   * Review R10.0: read an export in and show the replayed attempt. The message about an older or another model of the
   * OK physics comes with the attempt (`readExport`) and stays on screen as long as that attempt does.
   */
  const importText = (text: string, name: string): boolean => {
    try {
      const r = readExport(text);
      const a = r.attempt;
      setTask(a.task);
      if (a.setup) setNeedles((n) => ({ ...n, [a.task]: (a.setup as { needle: NeedleId }).needle }));
      if (a.task !== 'MA') setWeefsel(a.sim.weefselNaam);
      setPrevious(null);
      setImportError(null);
      setImported({ name, note: r.note, same: r.same, difference: r.difference, nietVergeleken: r.nietVergeleken });
      show(a);
      return true;
    } catch (e) {
      setImportError(`${name}: ${e instanceof Error ? e.message : 'het bestand kon niet worden ingelezen.'}`);
      return false;
    }
  };
  const importRef = useRef(importText);
  importRef.current = importText;
  const importFile = (file: File | undefined) => {
    if (!file) return;
    file.text().then((text) => importText(text, file.name)).catch(() => setImportError(`${file.name}: het bestand kon niet worden gelezen.`));
  };
  /** Round 9: another needle for this task starts the attempt again. */
  const chooseNeedle = (id: NeedleId) => {
    setNeedles((n) => ({ ...n, [task]: id }));
    restart(task, id);
  };
  /** Round 11.4: another tissue starts the attempt again, like another needle (changing it in the middle of a stitch means nothing). */
  const chooseWeefsel = (w: WeefselId) => {
    setWeefsel(w);
    restart(task, needlesRef.current[task], w);
  };
  /** Round 8b: back to just before stitch k of this attempt; the attempt as it was stays for the comparison. */
  const redoFrom = (k: number) => {
    const r = restoreBefore(attempt, k);
    if (!r) return;
    setPrevious({ attempt, from: k });
    show(r);
  };

  /** The simulation placed a fresh needle (after a stitch, or after a lost or misplaced one): follow it. */
  const follow = (s: OrSim) => {
    // A needle that is let go stays where the tissue holds it: the hand follows it, so that grasping does not move it.
    const letGo = !!s.opts.holder && !s.grip;
    if (s.resets === resetsSeen.current && s.moved === movedSeen.current && s.stopped === stoppedSeen.current && !letGo) return;
    const moved = s.resets !== resetsSeen.current || s.moved !== movedSeen.current;
    if (s.resets !== resetsSeen.current && graspAt.current !== null) {
      // A fresh needle comes loaded: the place chosen for grasping the previous one is gone.
      graspAt.current = null;
      viewRef.current?.setGraspPreview(null);
    }
    resetsSeen.current = s.resets;
    movedSeen.current = s.moved;
    stoppedSeen.current = s.stopped;
    input.current = { c: [...s.c] as Vec3, theta: s.theta, yaw: s.yaw, roll: s.roll };
    // Round 10.2: with the needle in the forceps alone the hand follows it every frame; what the wheel still asks stays.
    if (!(letGo && s.pincetNaald && !moved)) turn.current = 0;
  };
  /** Round 9: let go (G) or grasp where chosen (G again). */
  const toggleGrip = () => {
    const s = simRef.current;
    const m = maRef.current;
    if (!s.opts.holder || s.done) return;
    if (s.grip) {
      if (m ? m.release() : s.release()) {
        graspAt.current = firstGraspPlace(s);
        viewRef.current?.setGraspPreview(graspAt.current);
      }
    } else {
      const at = graspAt.current ?? firstGraspPlace(s);
      const angle = s.gripPref?.angle ?? s.opts.holder.grip.angle;
      if (m ? m.grasp(at, angle) : s.grasp(at, angle)) {
        graspAt.current = null;
        viewRef.current?.setGraspPreview(null);
      }
    }
    setTick((x) => x + 1);
  };
  const moveGrasp = (d: number) => {
    if (graspAt.current === null) return;
    graspAt.current = Math.max(0, Math.min(1, graspAt.current + d));
    viewRef.current?.setGraspPreview(graspAt.current);
  };
  /** Round 9: load the needle at a place and angle (only while it is free). */
  const loadNeedle = (at: number, angle: number) => {
    const s = simRef.current;
    const m = maRef.current;
    if (m ? m.grasp(at, angle) : s.grasp(at, angle)) setTick((x) => x + 1);
  };

  useEffect(() => {
    const el = canvas.current;
    const box = wrap.current;
    if (!el || !box) return;
    let view: OrView;
    try {
      view = new OrView(el);
    } catch {
      return;
    }
    viewRef.current = view;
    view.setSim(simRef.current, maRef.current);
    view.setActiveHand(handRef.current);
    const ro = new ResizeObserver(() => {
      const r = box.getBoundingClientRect();
      view.resize(Math.max(200, r.width), Math.max(200, r.height));
    });
    ro.observe(box);
    // The wheel over the scene turns the wrist (or moves the grasp, or the height): it must not scroll the page as well,
    // or the scene slides away under the pointer while the learner works. React's wheel handler is passive, so here.
    const keepPage = (e: WheelEvent) => e.preventDefault();
    el.addEventListener('wheel', keepPage, { passive: false });
    let lastUi = 0;
    view.onFrame = (dt) => {
      const s = simRef.current;
      if (dt > 0) {
        // Follow a fresh needle placed between frames (the spacebar pull-through) before using the input, so that the
        // old pose is not applied to the new needle; and again after the step, for one placed during it.
        follow(s);
        const max = ROT_SPEED * dt;
        const step = Math.max(-max, Math.min(max, turn.current));
        turn.current -= step;
        // The wrist turns the needle about the axis of the needle holder through the needle's centre (round 9); without a
        // holder, about the needle's own centre as in rounds 7 and 8.
        // Round 10.2: with the forceps alone holding it the wheel turns the needle along its arc (the simulation reads the turn).
        if (step !== 0 && !(s.opts.holder && !s.grip && !s.pincetNaald)) {
          const it0 = input.current;
          input.current = s.grip ? { ...pronate(it0, { r: s.p.needleRadius, arc: s.p.needleArc }, s.grip, step), c: it0.c } : { ...it0, theta: it0.theta + step };
        }
        const it = input.current;
        const m = maRef.current;
        // Round 10.1: the forceps of this frame: turned as far as the wheel still asks, opened or closed a little further.
        const fh = forcepsHand(s);
        let f: ForcepsPose | undefined;
        if (fh) {
          const fStep = Math.max(-max, Math.min(max, forcepsTurn.current));
          forcepsTurn.current -= fStep;
          fh.pose.turn += fStep;
          f = fh.step(dt);
        }
        if (m) m.update(dt, it.c, it.theta, it.yaw, it.roll, f);
        else s.update(dt, it.c, it.theta, it.yaw, it.roll, f);
        follow(s);
      }
      const now = performance.now();
      if (now - lastUi > 250) {
        lastUi = now;
        setFps({ avg: view.fps, min: view.fpsMin });
        setSizes(view.sizes());
        setTick((x) => x + 1);
        const m = maRef.current;
        if (m && m.stage === 'steken' && !drag.current) {
          const c = input.current.c;
          const n = m.annulus.nearest([c[0], 0, c[2]]);
          const q = Math.abs(n.r) < FOCUS_NEAR ? m.annulus.point(n.u) : VALVE_FOCUS;
          setMaFocus((f) => (Math.hypot(f[0] - q[0], f[2] - q[2]) > FOCUS_STEP ? q : f));
        }
      }
    };
    view.start();
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (m: string) => Promise<boolean> } };
    if (nav.xr) nav.xr.isSessionSupported('immersive-vr').then((ok) => setXr(ok ? 'ja' : 'nee')).catch(() => setXr('nee'));
    else setXr('nee');
    // Test hook for the end-to-end checks: read the attempt, place the needle, find a point on screen, and (task MA)
    // plan or drive a whole bite at once (harmless in use).
    (window as unknown as { dsimOk?: unknown }).dsimOk = {
      sim: () => simRef.current,
      ma: () => maRef.current,
      attempt: () => attemptRef.current,
      // Round 8b: the attempt replayed from its recorded inputs gives the same stitches, holes, landmarks, hits and metrics.
      replaySame: () => {
        const a = attemptRef.current;
        const key = (x: Attempt) => JSON.stringify([x.sim.stitches, x.sim.holes, x.sim.events, x.ma ? x.ma.metrics() : x.sim.metrics(), x.ma?.answers ?? null, x.ma?.hits ?? null, x.sim.poses, x.sim.forceps, x.sim.forcepsPeak, x.sim.forcepsPath, x.sim.forcepsClosures]);
        return key(replayAttempt(a)) === key(a);
      },
      exportJson: () => JSON.stringify(exportAttempt(attemptRef.current)),
      // Review R10.0: read an export in as the button does (the text of the file and its name).
      importJson: (text: string, name = 'export.json') => importRef.current(text, name),
      /** End the attempt as the learner would (T1 has no button for it: it ends after the last marker). */
      finish: () => (maRef.current ? maRef.current.finish() : simRef.current.finish()),
      pose: (c: Vec3, theta: number, yaw = input.current.yaw, roll = input.current.roll) => {
        input.current = { c: [...c] as Vec3, theta, yaw, roll };
        turn.current = 0;
      },
      // Round 9: the needle holder through the hooks: let go, grasp, the textbook bite on the pad for this needle, an ideal
      // bite with letting go and grasping, and what the view draws.
      release: () => {
        const s = simRef.current;
        const m = maRef.current;
        return m ? m.release() : s.release();
      },
      grasp: (at: number, angle?: number) => {
        const s = simRef.current;
        const m = maRef.current;
        const a = angle ?? s.gripPref?.angle ?? 90;
        return m ? m.grasp(at, a) : s.grasp(at, a);
      },
      planPad: (depth: number, k?: number) => {
        const s = simRef.current;
        return padBite(s.p, s.marker(k ?? s.stitches.length).entry[0], depth);
      },
      bitePad: (depth: number) => {
        const s = simRef.current;
        if (maRef.current) return false;
        const before = s.stitches.length;
        const b = padBite(s.p, s.marker(s.stitches.length).entry[0], depth);
        driveIdeal(s, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + s.p.needleArc + 8, HOOK_DT);
        s.pullThrough();
        follow(s);
        return s.stitches.length > before;
      },
      sizes: () => viewRef.current?.sizes() ?? null,
      // Round 10.1: the active hand, the forceps as the physics has it, and placing the hand on the forceps (its opening
      // stays with the hand: C opens and closes).
      hand: () => handRef.current,
      forceps: () => simRef.current.forceps,
      forcepsTips: () => (simRef.current.forceps ? forcepsTips(simRef.current.forceps) : []),
      /** A point on the needle, as a fraction of its length from the swage to the tip. */
      needleAt: (at: number) => { const s = simRef.current; return needlePoint(s.c, s.p.needleRadius, s.theta - s.p.needleArc * (1 - at), s.frame); },
      forcepsPose: (p: Vec3, yaw?: number, pitch?: number, turn?: number) => {
        const fh = forcepsHand(simRef.current);
        if (!fh) return false;
        fh.pose = { ...fh.pose, p: [...p] as Vec3, yaw: yaw ?? fh.pose.yaw, pitch: pitch ?? fh.pose.pitch, turn: turn ?? fh.pose.turn };
        forcepsTurn.current = 0;
        return true;
      },
      // Round 10.2: a forceps pose round the needle where closing grasps it (searched from the tip back), or null.
      pakPlek: () => {
        const s = simRef.current;
        const spec = s.opts.forceps;
        if (!s.forceps || !spec) return null;
        for (let u = 1; u >= 0; u -= 0.005) {
          const q = needlePoint(s.c, s.p.needleRadius, s.theta - s.p.needleArc * (1 - u), s.frame);
          for (const turn of [90, 45, 0]) for (const yaw of [35, 90, 0, 140]) {
            if (s.pakCheck({ p: q, yaw, pitch: 50, turn, open: spec.maxOpening }, spec.maxOpening).ok) return { p: q, yaw, pitch: 50, turn };
          }
        }
        return null;
      },
      project: (p: Vec3) => viewRef.current?.project(p) ?? null,
      // Round 11.2a: how far the wound is drawn open now (mm between its two edges).
      woundGap: () => viewRef.current?.woundGap ?? 0,
      woundLift: () => viewRef.current?.woundLift ?? null,
      plan: (u: number, r: number, depth: number, tilt = 0, dir: 1 | -1 = 1) => {
        const m = maRef.current;
        return m ? planBite(m.annulus, m.sim.p.needleRadius, u, r, depth, tilt, dir) : null;
      },
      bite: (u: number, r: number, depth: number, tilt = 0, dir: 1 | -1 = 1) => {
        const m = maRef.current;
        if (!m) return false;
        const before = m.stitches.length;
        driveBite(m, planBite(m.annulus, m.sim.p.needleRadius, u, r, depth, tilt, dir), HOOK_DT);
        return m.stitches.length > before;
      },
    };
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', keepPage);
      view.dispose();
      viewRef.current = null;
      delete (window as unknown as { dsimOk?: unknown }).dsimOk;
    };
  }, []);

  // Desktop input: drag with the mouse to move the needle centre over the pad (only while a button is held, so that an
  // idle mouse does not push the needle sideways through the tissue); the wheel (or Q/E) turns the needle, W/S or
  // Shift+wheel lift and lower it, Space is the shortcut for pulling through after the exit.
  const pickAt = (e: React.PointerEvent<HTMLCanvasElement>, height: number): Vec3 | null => {
    const v = viewRef.current;
    if (!v) return null;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    return v.pick(x, y, height);
  };
  /** The point the active hand is dragged by: the needle's centre, or the working point of the forceps. */
  const dragPoint = (h: Hand): Vec3 | null => (h === 'pincet' ? (forcepsHand(simRef.current)?.pose.p ?? null) : input.current.c);
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const m = maRef.current;
    if (m && m.stage === 'landmarks') {
      // Pointing out a landmark: where the click meets the surface.
      const r = e.currentTarget.getBoundingClientRect();
      const at = viewRef.current?.pick(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1), 0);
      if (at) {
        m.markLandmark(at);
        setTick((x) => x + 1);
      }
      return;
    }
    const h = handRef.current;
    const at = dragPoint(h);
    if (!at) return;
    const hit = pickAt(e, at[1]);
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: hit, c0: [...at] as Vec3, hand: h };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const at = dragPoint(d.hand);
    if (!at) return;
    const hit = pickAt(e, at[1]);
    if (!hit) return;
    const to: Vec3 = [
      Math.max(-REACH_X, Math.min(REACH_X, d.c0[0] + hit[0] - d.from[0])), at[1],
      Math.max(-REACH_Z, Math.min(REACH_Z, d.c0[2] + hit[2] - d.from[2])),
    ];
    const fh = forcepsHand(simRef.current);
    if (d.hand === 'pincet' && fh) fh.pose.p = to;
    else if (d.hand === 'naaldvoerder') input.current.c = to;
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    // With Shift held some browsers report the wheel as sideways scrolling.
    const delta = e.deltaY || e.deltaX;
    const fh = forcepsHand(s);
    if (handRef.current === 'pincet' && fh) {
      // Round 10.1: the wheel goes to the forceps: Shift lifts and lowers it, otherwise it turns about its own axis.
      if (e.shiftKey) fh.pose.p = [fh.pose.p[0], Math.max(FORCEPS_MIN_Y, fh.pose.p[1] - Math.sign(delta) * HEIGHT_STEP), fh.pose.p[2]];
      else forcepsTurn.current += delta * ROT_PER_WHEEL;
    } else if (s.opts.holder && !s.grip && !s.pincetNaald) moveGrasp(delta * GRASP_PER_WHEEL);
    else if (e.shiftKey) input.current.c = [input.current.c[0], Math.max(-2, input.current.c[1] - Math.sign(delta) * HEIGHT_STEP), input.current.c[2]];
    else turn.current += delta * ROT_PER_WHEEL;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      const it = input.current;
      const m = maRef.current;
      const k = e.key.toLowerCase();
      const letGo = !!simRef.current.opts.holder && !simRef.current.grip;
      const fh = forcepsHand(simRef.current);
      // Round 10.1: 1 and 2 choose the active hand. G, Z/X and the spacebar always go to the needle holder and C always to
      // the forceps; the movement keys go to the active hand.
      if (k === '1') chooseHand('naaldvoerder');
      else if (k === '2' && fh) chooseHand('pincet');
      else if (k === 'c' && fh) {
        fh.toggle();
        setTick((x) => x + 1);
      } else if (k === 'g') toggleGrip();
      else if (letGo && (k === 'z' || k === 'x')) moveGrasp(k === 'z' ? -GRASP_STEP : GRASP_STEP);
      else if (handRef.current === 'pincet' && fh && 'qewsadrf'.includes(k) && k.length === 1) {
        const f = fh.pose;
        if (k === 'q') forcepsTurn.current -= ROT_PER_KEY;
        else if (k === 'e') forcepsTurn.current += ROT_PER_KEY;
        else if (k === 'w') f.p = [f.p[0], f.p[1] + HEIGHT_STEP, f.p[2]];
        else if (k === 's') f.p = [f.p[0], Math.max(FORCEPS_MIN_Y, f.p[1] - HEIGHT_STEP), f.p[2]];
        else if (k === 'a') f.yaw += ROT_PER_KEY;
        else if (k === 'd') f.yaw -= ROT_PER_KEY;
        else f.pitch = Math.max(FORCEPS_PITCH_MIN, Math.min(FORCEPS_PITCH_MAX, f.pitch + (k === 'r' ? 1 : -1) * ROT_PER_KEY));
      } else if (k === 'q') turn.current -= ROT_PER_KEY;
      else if (k === 'e') turn.current += ROT_PER_KEY;
      else if (k === 'w') it.c = [it.c[0], it.c[1] + HEIGHT_STEP, it.c[2]];
      else if (k === 's') it.c = [it.c[0], Math.max(-2, it.c[1] - HEIGHT_STEP), it.c[2]];
      else if (k === 'a') it.yaw += ROT_PER_KEY;
      else if (k === 'd') it.yaw -= ROT_PER_KEY;
      else if (!m && (k === 'r' || k === 'f')) it.roll += (k === 'f' ? 1 : -1) * ROT_PER_KEY;
      else if (m && (k === 'r' || k === 'f')) {
        // R tilts the bottom of the bite towards the ventricle, F outward, whichever way the needle travels.
        const tiltAt = (roll: number) => {
          const f = needleFrame(it.yaw, roll);
          return needleRelation(m.annulus, it.c, it.c, f).tiltOut;
        };
        const outward = tiltAt(it.roll + 1) >= tiltAt(it.roll) ? 1 : -1;
        it.roll += (k === 'f' ? 1 : -1) * outward * ROT_PER_KEY;
      } else if (m && k === 'l') {
        const a = alignYaw(m.annulus, it.c, it.yaw);
        it.yaw = a.yaw;
        // Turning the needle round keeps the bottom of the bite on the same side.
        if (a.flipped) it.roll = -it.roll;
      } else if (k === ' ') {
        if (m) m.pullThrough();
        else simRef.current.pullThrough();
        e.preventDefault();
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Loupe: the camera comes closer to the current stitch (or the current target in T0; for the annulus where the
  // needle was let go, and the whole valve while the landmarks are pointed out).
  const maStage = ma?.stage ?? null;
  const focusKey = task === 'T0' ? `T0:${sim.targetIdx}` : task === 'T1' ? `T1:${sim.stitches.length}` : `MA:${maStage}:${maFocus.join(',')}`;
  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    const s = simRef.current;
    const m = maRef.current;
    const t0 = s.targets[Math.min(s.targetIdx, s.targets.length - 1)];
    let focus: Vec3;
    if (m) focus = loupe === 'overzicht' || m.stage === 'landmarks' ? VALVE_FOCUS : maFocus;
    else focus = loupe === 'overzicht' ? OVERVIEW_FOCUS : s.task === 'T0' && t0 ? [t0[0], 0, t0[2]] : [s.marker(Math.min(s.stitches.length, s.p.t1Stitches - 1)).entry[0], 0, 0];
    v.setLoupe(loupe === 'overzicht' || m?.stage === 'landmarks' ? 1 : LOUPE, focus);
  }, [loupe, focusKey, sim, maFocus]);

  useEffect(() => {
    viewRef.current?.setAnatomy(anatomy);
  }, [anatomy, sim]);

  const tip = sim.tip();
  const angle = surfaceAngle(needleTangent(sim.theta, sim.frame));
  const noiseLeft = Math.max(0, sim.noise.until - sim.t);
  const metrics = sim.done ? (ma ? ma.metrics() : sim.metrics()) : null;
  const limit = sim.phase === 'doorhalen' ? sim.p.cutThroughForce : sim.p.tearForce;
  const poseJson = () => JSON.stringify(exportAttempt(attempt), null, 1);

  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="ok-screen">
        <aside className="ok-side">
          <Panel title="OK-simulator · naald en weefsel">
            <p className="warn small">Geen haptiek. De krachten zijn modelwaarden uit het register (placeholder), niet gemeten en niet gevalideerd. De bediening is die van de desktop: muis en toetsen, met twee handen via een actieve hand. VR ligt stil <P />.</p>
            <Segmented value={task} options={[['T0', 'T0 · punten raken'], ['T1', 'T1 · losse hechtingen'], ['MA', 'MA · mitralisannulus']]} onChange={(t) => { setTask(t); restart(t); }} label="Taak" />
            {task === 'T0' && <p className="small">{voorWeefsel(T0_INSTRUCTIE, sim.weefselBlok())}</p>}
            {task === 'T1' && <p className="small">Zet {sim.p.t1Stitches} losse steken over de wond op de blauwe markeringen. Druk de punt zo loodrecht mogelijk in tot hij prikt en <strong>draai</strong> de naald langs zijn boog door het weefsel: schuiven of zijwaarts trekken belast het weefsel en scheurt het. Aan de overkant tilt de punt het oppervlak eerst op. Draai de naald daarna langs de boog eruit en trek de draad door in de richting van het steekkanaal; spatie is de snelkoppeling voor ideaal doortrekken. De naaldvoerder houdt de naald waar je hem laadde: komen de kaken op het weefsel, dan kan de naald niet verder; laat dan los (G) en pak over. De knoop legt de simulatie zelf.</p>}
            {ma && <MaIntro ma={ma} />}
            <Segmented value={hand} options={[['naaldvoerder', '1 · Naaldvoerder'], ['pincet', '2 · Pincet']]} onChange={chooseHand} label="Actieve hand" />
            <p className="small" role="status" data-testid="ok-hand">Actieve hand: <strong>{hand}</strong>. De muis en de bewegingstoetsen gaan naar de actieve hand; de andere hand blijft staan en blijft doen wat hij deed.</p>
            <dl className="ok-keys small">
              <dt>1 / 2</dt><dd>actieve hand kiezen: naaldvoerder of pincet</dd>
              <dt>Slepen</dt><dd>{voorWeefsel(SLEPEN_TEKST(!!ma), sim.weefselBlok())}</dd>
              <dt>Wiel of Q/E</dt><dd>naaldvoerder: pols draaien (pronatie en supinatie), om de as van de naaldvoerder · houdt alleen het pincet de naald: de naald langs zijn boog draaien · pincet: om zijn eigen as draaien</dd>
              <dt>W/S of Shift+wiel</dt><dd>de actieve hand omhoog en omlaag</dd>
              {ma ? <MaKeys /> : <><dt>A/D</dt><dd>naaldvoerder: naaldvlak om de verticaal draaien</dd><dt>R/F</dt><dd>naaldvoerder: naaldvlak kantelen</dd></>}
              <dt>A/D, R/F</dt><dd>pincet: de richting naar de hand draaien, en steiler of vlakker houden</dd>
              <dt>C</dt><dd>pincet openen of sluiten (werkt altijd, welke hand ook actief is); sluiten om de naald pakt de naald</dd>
              <dt>G</dt><dd>naaldvoerder: naald loslaten in het weefsel, of opnieuw pakken (werkt altijd); houdt het pincet de naald, dan ook loslaten buiten het weefsel, en pakken uit het pincet is laden</dd>
              <dt>Z/X of wiel</dt><dd>naaldvoerder, na het loslaten: kiezen waar je de naald pakt</dd>
              <dt>Spatie</dt><dd>ideaal doortrekken na de uitsteek ({ma ? 'MA' : 'T1'}; werkt altijd)</dd>
            </dl>
            <Segmented value={loupe} options={[['overzicht', 'Overzicht'], ['loep', `Loep ×${nl(LOUPE, 1)}`]]} onChange={setLoupe} label="Beeld" />
            {ma && (
              <label className="ok-check small">
                <input type="checkbox" checked={anatomy} onChange={(e) => setAnatomy(e.target.checked)} /> Anatomie onder het oppervlak tonen
              </label>
            )}
            {ma && anatomy && <RiskLegend />}
            <div className="scen-actions">
              <button className="btn" onClick={() => restart()}>Opnieuw beginnen</button>
              {ma && ma.stage === 'steken' && <button className="btn" onClick={() => { ma.finish(); setTick((x) => x + 1); }}>Rij afronden</button>}
              <label className="btn ok-import">Export inlezen
                <input type="file" accept=".json,application/json" className="sr-only" data-testid="ok-import-file" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </div>
          </Panel>
          {imported && (
            <p className="ok-redo small" role="status" data-testid="ok-import">
              Deze poging is nagespeeld uit een export ({imported.name}), met de invoer die daarin is vastgelegd.
              {imported.note ? <> <strong className="warn">{imported.note}</strong></> : ' De export is gemaakt met dit model van de OK-fysica.'}
              {imported.difference ? <> <strong className="warn">{imported.difference}</strong></> : imported.same ? ' De uitkomst van het naspelen is gelijk aan die in de export.' : ' De export bevat geen uitkomst om het naspelen mee te vergelijken.'}
              {imported.nietVergeleken && <> <span className="muted" data-testid="ok-import-niet-vergeleken">{imported.nietVergeleken}</span></>}
            </p>
          )}
          {importError && <p className="ok-redo small warn" role="alert" data-testid="ok-import-error">Inlezen is niet gelukt. {importError}</p>}
          {previous && !sim.done && (
            <p className="ok-redo small" role="status">Je doet steek {previous.from + 1} opnieuw. De vorige poging staat na afloop ernaast.</p>
          )}
          {task !== 'MA' && <WeefselPanel sim={sim} onChoose={chooseWeefsel} />}
          <NeedlePanel sim={sim} task={task} needle={needles[task]} onChoose={chooseNeedle} onLoad={loadNeedle} preview={graspAt.current} sizes={sizes} />
          <ForcepsPanel sim={sim} />
          <DrukproefPanel sim={sim} />
          {ma && ma.stage === 'landmarks' && (
            <Panel title="Landmarks">
              <MaLandmarks ma={ma} onSkip={() => { ma.skipLandmarks(); setTick((x) => x + 1); }} />
            </Panel>
          )}
          <Panel title="Nu">
            {ma && ma.stage === 'landmarks'
              ? <p className="muted small">De naald wacht tot de landmarks zijn aangewezen.</p>
              : sim.noise.value === null
              ? <p className="ok-noise" role="status">Ruisvloermeting: leg de muis stil ({nl(noiseLeft, 1)} s)</p>
              : (
                <table className="labtable ok-now"><tbody>
                  <tr><th scope="row">Naaldpunt boven het oppervlak</th><td className="tab right strong">{nl(tip[1], 1)} mm</td></tr>
                  <tr><th scope="row">Hoek van de punt met het oppervlak</th><td className="tab right">{nl(angle, 0)}°{angle < sim.p.skidAngle && (sim.phase === 'vrij' || sim.phase === 'indrukken') ? ' · te vlak om te grijpen' : ''}</td></tr>
                  {task === 'T0' && <tr><th scope="row">Doel</th><td className="tab right strong">{Math.min(sim.targetIdx + 1, sim.targets.length)} van {sim.targets.length}</td></tr>}
                  {task === 'T1' && <tr><th scope="row">Steek</th><td className="tab right strong">{Math.min(sim.stitches.length + 1, sim.p.t1Stitches)} van {sim.p.t1Stitches}</td></tr>}
                  {ma && <MaNowRows ma={ma} />}
                  {task !== 'T0' && <tr><th scope="row">Fase</th><td className="right" data-testid="ok-phase">{PHASE_NL[sim.phase]}</td></tr>}
                  {sim.phase === 'indrukken' && <tr><th scope="row">Prikgrens bij deze hoek</th><td className="tab right">{nl(sim.force.tissue, 2)} van {nl(punctureThreshold(sim.p, angle), 2)} N</td></tr>}
                  <tr>
                    <th scope="row">Belasting van het weefsel nu <span className="muted">(modelwaarde)</span></th>
                    <td className="tab right strong" data-testid="ok-load">{nl(sim.force.tissue, 2)} N <LoadBar value={sim.force.tissue} limit={limit} blanch={verbleekt(sim.opts.weefsel) ? sim.p.blanchForce : Infinity} /></td>
                  </tr>
                  <tr><th scope="row">Grootste belasting binnen dit beeld <span className="muted">(modelwaarde)</span></th><td className="tab right" data-testid="ok-load-peak">{nl(sim.forcePeak.tissue, 2)} N</td></tr>
                  <tr><th scope="row">Weerstand aan de naald <span className="muted">(modelwaarde)</span></th><td className="tab right">{nl(sim.force.needle, 2)} N</td></tr>
                  {sim.forceps && <tr><th scope="row">Druk van het pincet op het weefsel <span className="muted">(modelwaarde)</span></th><td className="tab right" data-testid="ok-forceps-load">{nl(sim.forcepsForce, 2)} N</td></tr>}
                  <tr><th scope="row">Beeldsnelheid</th><td className="tab right">{fps.avg.toFixed(0)} fps (min {fps.min.toFixed(0)})</td></tr>
                  <tr><th scope="row">Ruisvloer</th><td className="tab right">{nl(sim.noise.value, 2)} mm</td></tr>
                  <tr><th scope="row">VR (WebXR)</th><td className="tab right">{xr === 'ja' ? 'beschikbaar (niet getest op een headset)' : xr === 'nee' ? 'niet beschikbaar in deze browser' : '…'}</td></tr>
                </tbody></table>
              )}
            {sim.kussen && <p className="muted small" data-testid="ok-weefselmodel">{voorWeefsel(WEEFSEL_NOTE, sim.weefselBlok())}</p>}
            <p className="muted small">De balk loopt tot de scheurgrens ({nl(sim.p.tearForce, 1)} N), bij het doorhalen tot de doorsnijgrens ({nl(sim.p.cutThroughForce, 1)} N); {verbleekt(sim.opts.weefsel) ? `het streepje is de verbleekgrens (${nl(sim.p.blanchForce, 1)} N).` : 'deze prothese verbleekt niet: er is geen streepje en geen kleursignaal.'}</p>
            <ol className="ok-events small">{sim.events.slice(-5).reverse().map((e, i) => <li key={`${e.t}-${i}`} className={`ev-${e.kind}`}>{nl(e.t, 1)} s · {e.text}</li>)}</ol>
          </Panel>
          {!ma && <PadComparison sim={sim} />}
        </aside>
        <div className="ok-stage" ref={wrap}>
          <canvas
            ref={canvas} className="ok-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
            aria-label={ma ? 'Mitralisklep in het geopende linker atrium, met naald en instrumenten (3D)' : (sim.weefselBlok() ? 'Weefselblok met naald en instrumenten (3D)' : 'Weefselkussen met naald en instrumenten (3D)')} tabIndex={0}
          />
          {metrics && (
            <div className={`ok-result${ma ? ' ok-result-wide' : ''}`} role="dialog" aria-label="Resultaat">
              <h2>Resultaat {sim.task}{ma ? ' · steken in de mitralisannulus' : ''}</h2>
              <table className="labtable">
                <thead><tr><th scope="col">Maat</th><th scope="col">Waarde</th><th scope="col">Doel (placeholder)</th></tr></thead>
                <tbody>{metrics.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.label}{m.note && <span className="muted small ok-note">{m.note}</span>}</th>
                    <td className="tab right strong">{m.value === null ? '–' : `${nl(m.value, m.digits ?? (m.unit === 'n' ? 0 : m.unit === 'N' ? 2 : 1))} ${m.unit}`}</td>
                    <td className="muted small">{m.target}</td>
                  </tr>
                ))}</tbody>
              </table>
              {ma && <MaDebrief ma={ma} />}
              {previous && <OkCompare prev={previous.attempt} now={attempt} from={previous.from} />}
              {task !== 'T0' && <OkPractice key={`${sim.input.length}`} attempt={attempt} onRedo={redoFrom} />}
              <p className="muted small">De kernmaten van §10.5. Ze tellen pas mee in een score als een benchmark met experts en novices laat zien dat ze onderscheiden; dat onderzoek is nog niet gedaan. De krachten zijn modelwaarden.</p>
              <div className="scen-actions">
                <button className="btn primary" onClick={() => restart()}>Nog een poging</button>
                <button className="btn" onClick={() => download(`ok-${sim.task}-poses.json`, poseJson())}>Poses en gebeurtenissen exporteren</button>
                <CopyButton label="Kopiëren" text={poseJson} />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
