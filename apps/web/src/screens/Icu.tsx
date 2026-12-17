import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UnitProfile } from '@dsim/parameters';
import type { AlarmStatus } from '@dsim/physio-engine';
import { handoverText, handoverView, publicCard, type Dienst, type MdoOption, type RunnerAction, type ScenarioRunner } from '@dsim/scenario';
import { clueButton } from '../icu/bedcare';
import { audio } from '../audio/audio';
import { BedsideMonitor, monitorScales } from '../icu/Monitor';
import { DrainsPanel, LabPanel, Logbook, PatientPanel, PumpsPanel, SupportPanel, VentPanel } from '../icu/Panels';
import { InterpretDialog } from '../icu/Interpret';
import { MedicationPanel, OrderList, PrescribeDialog } from '../icu/Prescribe';
import { TrendsPanel } from '../icu/Trends';
import { TeamPanel } from '../icu/Team';
import { inputsFrom } from '../icu/monitor-inputs';
import { CallDialog, DockContext, Modal, PacingDialog, ProcDialog, RhythmDialog, TestDialog, VentDialog, type DialogId } from '../icu/Dialogs';
import { MdoDialog } from '../icu/MdoMeeting';
import { BedsideView } from '../icu/Bedside';
import { alarmLabel, fmt, gas, hms, PRIORITY_NL } from '../icu/format';
import { MonitorRuntime } from '../monitor/signals';
import { ParamsContext, RevealContext } from '../prov';
import { navigate } from '../router';
import { currentRunner, finalize, hourIndex, icuStartState, lastVariant, levelFor, newVariant, referenceRun, REWIND_EXPLAIN, rewindLabel, rewindOrigin, SCENARIOS, setLast, startScenario } from '../sim/session';
import { useApp } from '../store';
import { klokStilRedenen, tipsGezien, uurStart } from '../sim/dienst';
import { AppHeader, Disclaimer, P, Panel } from '../ui';
import { DemoBar } from '../demo/DemoBar';

const POP_NL: Record<string, string> = { neonaat: 'neonaat', zuigeling: 'zuigeling', kind: 'kind', adolescent: 'adolescent', volwassene: 'volwassen' };

const LEVEL_NL: Record<string, string> = { 'co-assistent': 'co-assistent', aios: 'AIOS/ANIOS', specialist: 'specialist' };

/** Menu cards show the patient, not the problem: the title and learning objectives would give the case away. */
const card = publicCard;

export function IcuList() {
  const { t, settings, setSettings } = useApp();
  const [all, setAll] = useState(false);
  // Round 5b: the difficulty comes from the case: basis, or complex (with an MDO moment).
  const [cx, setCx] = useState<'alle' | 'basis' | 'complex'>('alle');
  const openRef = (id: string) => {
    setLast(referenceRun(id));
    navigate('debrief');
  };
  const level = settings.level;
  const shown = SCENARIOS.filter((s) => (all || (s.levels as string[]).includes(level)) && (cx === 'alle' || s.complexity === cx));
  const groups: [string, typeof shown][] = [
    ['Volwassenen', shown.filter((s) => s.population_profile.population === 'volwassene' || s.population_profile.population === 'adolescent')],
    ['Kinderen', shown.filter((s) => s.population_profile.population !== 'volwassene' && s.population_profile.population !== 'adolescent')],
  ];
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <DemoBar />
      <main className="home">
        <div className="list-head">
          <p className="home-intro">
            IC-dienst op niveau <strong>{t(`level.${level}`)}</strong>: {t(`level.${level}.body`)} Een onbehandelde patiënt verslechtert en kan overlijden.
            De klinische inhoud is een eerste opzet (status placeholder) en wordt door experts herzien.
          </p>
          <div className="list-filters">
            <div className="seg" role="radiogroup" aria-label="Moeilijkheid van de casus">
              {(['alle', 'basis', 'complex'] as const).map((k) => (
                <button key={k} role="radio" aria-checked={cx === k} className={`chip${cx === k ? ' on' : ''}`} onClick={() => setCx(k)}>{k === 'alle' ? 'Alle casussen' : k === 'basis' ? 'Basis' : 'Complex (met MDO-moment)'}</button>
              ))}
            </div>
            <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Alle niveaus tonen</label>
          </div>
          {/* Round 15.1: a shift with this ICU and an MDO on one clock (first version). */}
          <div className="list-filters dienst-ingang">
            <button className="btn" data-testid="naar-dienst" onClick={() => navigate('dienst', 'D1')}>Dienst D1 (proef): een IC-patiënt en een MDO op één klok</button>
            {/* Round 15.2a: the shift with deadlines, consequences and the telephone. */}
            <button className="btn" data-testid="naar-dienst-d2" onClick={() => navigate('dienst', 'D2')}>Dienst D2 (proef): met de telefoon en gevolgen</button>
            <span className="muted small">Zit je in het MDO, dan loopt de patiënt door. In D2 belt de verpleegkundige een alarm door en besluit het MDO zonder jou als je niet komt. Nog zonder score.</span>
          </div>
          {/* Round 6: the same case need not be the same patient. */}
          <div className="list-filters patients-choice">
            <span className="small muted" id="pt-choice">Patiënt bij de start</span>
            <div className="seg" role="radiogroup" aria-labelledby="pt-choice">
              {(['nieuw', 'standaard'] as const).map((k) => (
                <button key={k} role="radio" aria-checked={settings.patients === k} className={`chip${settings.patients === k ? ' on' : ''}`} onClick={() => setSettings({ patients: k })}>{k === 'nieuw' ? 'Elke start een nieuwe patiënt' : 'Standaardpatiënt (zoals beschreven)'}</button>
              ))}
            </div>
            <span className="muted small">{settings.patients === 'nieuw' ? 'Eigenschappen die je aan bed niet meet (zoals de reflexen, de reactie op een middel of hoe snel het beloop gaat), verschillen per patiënt.' : 'Iedere start dezelfde patiënt, zoals in de voorbeeldruns.'} De variatie is een eerste opzet (placeholder).</span>
          </div>
        </div>
        {groups.map(([title, list]) => list.length > 0 && (
          <section key={title} className="scen-group" aria-label={title}>
            <h2 className="start-h">{title}</h2>
            <div className="scen-grid">
              {list.map((s) => {
                const lv = levelFor(s, level);
                const prev = lastVariant(s.id);
                return (
                  <Panel key={s.id} title={card(s).heading} className="scen-card">
                    <span className={`cx-badge ${s.complexity}`}>{s.complexity === 'complex' ? 'Complex · MDO-moment' : 'Basis'}</span>
                    <h3 className="scen-title">{card(s).title}</h3>
                    {card(s).lines.map((l) => <p key={l} className="muted">{l}</p>)}
                    <p className="muted small">
                      Niveaus: {s.levels.map((l) => LEVEL_NL[l]).join(', ')} · max. {fmt(s.end_conditions.time_limit_s / 60)} min · review: {s.clinical_review.validation_status} <P />
                    </p>
                    <div className="scen-actions">
                      <button className="btn primary big" onClick={() => { startScenario(s.id, lv, settings.patients === 'nieuw' ? newVariant() : 0); navigate('ic', s.id); }}>{t('icu.start')} als {LEVEL_NL[lv]}</button>
                      {prev !== null && (
                        <button className="btn" onClick={() => { startScenario(s.id, lv, prev); navigate('ic', s.id); }}>Zelfde patiënt opnieuw ({prev ? `nr. ${prev}` : 'standaard'})</button>
                      )}
                    </div>
                    <details className="ref-runs">
                      <summary className="small">Voor opleiders: voorbeeldruns (verklappen de casus)</summary>
                      <div className="scen-actions">
                        <button className="btn" onClick={() => openRef(`${s.id}-goed`)}>Voorbeeldrun goed</button>
                        <button className="btn" onClick={() => openRef(`${s.id}-schadelijk`)}>Voorbeeldrun schadelijk</button>
                      </div>
                    </details>
                  </Panel>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}

const UNIT: Record<string, string> = { map: 'mmHg', hr: '/min', spo2: '%', cvp: 'mmHg', pap: 'mmHg', rr: '/min', temp: '°C', urine: 'mL/kg/u' };

// Round 15.1: the label lives in icu/format.ts so the shift queue can use it without the screen.
export { alarmLabel };

export function alarmText(a: AlarmStatus, units: UnitProfile, namesRhythms = true): string {
  if (a.value === undefined) return alarmLabel(a, namesRhythms);
  const key = a.id.split('_')[0] as string;
  if (key === 'etco2') {
    const v = gas(a.value, units);
    return `${a.label}: ${v.text} ${v.unit}${a.limit !== undefined ? ` (grens ${gas(a.limit, units).text})` : ''}`;
  }
  const dec = key === 'temp' || key === 'urine' ? 1 : 0;
  return `${a.label}: ${fmt(a.value, dec)} ${UNIT[key] ?? ''}${a.limit !== undefined ? ` (grens ${fmt(a.limit, dec)})` : ''}`;
}

interface Toast {
  id: number;
  kind: string;
  text: string;
}

const SPEEDS = [1, 2, 4, 8];
// Messages shown at once on the monitor: a burst must not cover it (layout, not clinical; from PR #38). All stay in the log.
const MAX_TOASTS = 2;
// A tip is not in the log, so it gives way last (tegenlezing T3): the oldest other message goes first.
function capToasts(ts: Toast[]): Toast[] {
  const out = [...ts];
  while (out.length > MAX_TOASTS) {
    const k = out.findIndex((x) => x.kind !== 'tip');
    out.splice(k < 0 ? 0 : k, 1);
  }
  return out;
}

/**
 * UI round U3 (proposal B, docs/ui/README.md §2): one tool bar on the left. Acting (top) opens the action as a panel
 * beside the monitor; looking (below) opens one view in the same place; the resuscitation call stands apart at the
 * bottom. The monitor stays large and uncovered, also while prescribing. Glyphs are decoration; the names are the labels.
 */
type ViewId = 'bed' | 'overview' | 'med' | 'trend' | 'lab' | 'log' | 'patient';
type ActionId = Exclude<DialogId, 'mdo'>;
const ACTIONS: [ActionId, string, string, string][] = [
  ['rx', 'Voorschrijven', 'Voor\u00adschrijven', '℞'],
  ['vent', 'Beademing en zuurstof', 'Beademing', '≋'],
  ['test', 'Onderzoek', 'Onderzoek', '⚗'],
  ['rhythm', 'Ritme en reanimatie', 'Ritme', '♥'],
  ['pacing', 'Pacing', 'Pacing', '⚡'],
  ['proc', 'Procedures en besluiten', 'Procedures', '✂'],
  ['call', 'Collega bellen', 'Collega', '☎'],
];
const VIEW_GLYPH: Record<ViewId, string> = { bed: '◉', overview: '▤', med: '▥', trend: '∿', lab: '⧉', log: '☰', patient: 'ⓘ' };
const VIEW_NAME: Record<ViewId, string> = { bed: 'Aan bed', overview: 'Overzicht', med: 'Medicatie', trend: 'Trends', lab: 'Uitslagen', log: 'Logboek', patient: 'Patiënt' };
/** Panels that hold rows with dose fields get more width. */
const WIDE: ReadonlySet<string> = new Set(['rx', 'med']);

/**
 * The ICU screen. Alone it runs its own clock; in a shift (round 15.1, `dienst`) the shift's clock drives the runner,
 * every action goes through the shift (so the shift log replays it), and the screen only reports what holds the clock.
 */
export function IcuRun({ id, dienst, naarDienst }: { id: string; dienst?: Dienst; naarDienst?: () => void }) {
  const { settings, demo } = useApp();
  const [runner, setRunner] = useState<ScenarioRunner>(() => {
    if (dienst) return dienst.runner;
    const cur = currentRunner(id);
    return cur && cur.status === 'running' ? cur : startScenario(id);
  });
  const finalized = useRef<ScenarioRunner | null>(null);
  const runtime = useMemo(() => new MonitorRuntime(), []);
  // Round 8c.1: a rewound run starts paused at its moment, with the tips and the urimeter of the original then.
  const [start] = useState(() => (dienst ? { paused: dienst.stilOm.includes('pauze'), handover: false, hintsShown: tipsGezien(dienst), hour: null } : icuStartState(runner)));
  const [paused, setPaused] = useState(start.paused);
  const [speed, setSpeed] = useState(demo.active ? 4 : 1);
  const [, setTick] = useState(0);
  const [dialog, setDialog] = useState<DialogId | null>(null);
  // Round 3: interpreting one result (by lab id).
  const [interpretLab, setInterpretLab] = useState<number | null>(null);
  // Round 2: the shift starts with the nurse's call; the clock runs once the learner goes to the bed.
  const [handover, setHandover] = useState(start.handover);
  // The open view (null: the panel is closed and the monitor takes the room); an open action takes its place.
  const [view, setView] = useState<ViewId | null>('bed');
  const [kept, setKept] = useState<ActionId[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [soundOn, setSoundOn] = useState(audio.enabled);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const shownHints = useRef(start.hintsShown);
  const [explainRewind, setExplainRewind] = useState(false);
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  pausedRef.current = paused;
  speedRef.current = speed;
  // Typing an SBAR takes longer than saying it: the clock stands still while the call dialog is open (the call itself
  // costs the register time until the colleague answers).
  const holdRef = useRef(false);
  // The same holds for studying a result and writing down an interpretation.
  // Round 5b: an MDO lasts as long as it takes to decide; the clock stands still while it runs.
  const holdReasons = klokStilRedenen({ dialog, mdoOpen: runner.mdoOpen !== null, handover, interpretLab: interpretLab !== null }, dienst !== undefined);
  holdRef.current = holdReasons.length > 0;
  // Round 15.1: in a shift the same reasons hold the shift's clock (all tasks); released when the screen closes.
  const holdKey = holdReasons.join(',');
  useEffect(() => {
    if (!dienst) return;
    const rs = holdKey ? holdKey.split(',') : [];
    for (const r of rs) dienst.stil(r, true);
    return () => { for (const r of rs) dienst.stil(r, false); };
  }, [dienst, holdKey]);

  // Highest speed used in this run: time scores at accelerated speed are less comparable (shown in the debrief).
  const maxSpeedRef = useRef(speed);
  maxSpeedRef.current = Math.max(maxSpeedRef.current, speed);
  // In a shift the pause is the shift's own (its bar), for all tasks at once.
  runtime.paused = (dienst ? dienst.stilOm.includes('pauze') : paused) || runner.status !== 'running';
  const scales = useMemo(() => monitorScales(runner), [runner]);
  const hourRef = useRef<{ idx: number; cum: number }>(start.hour ?? { idx: -1, cum: 0 });

  useEffect(() => {
    audio.setVolume(settings.volume);
  }, [settings.volume]);

  // Monitor waveforms and pulse tone (wall clock).
  useEffect(() => {
    runtime.inputs = inputsFrom(runner);
    runtime.gen.onBeat = () => {
      if (runner.channels.includes('pleth')) audio.pulse(runner.display.spo2);
    };
    runtime.gen.onBreath = (b) => {
      if (b.mechanical) audio.breath(Math.min(1.2, b.ti));
    };
    runtime.start();
    return () => runtime.stop();
  }, [runtime, runner]);

  // Simulation loop: fixed 1 s steps, speed-scaled, independent of the waveform drawing.
  useEffect(() => {
    let debt = 0;
    let last = performance.now();
    let lastRender = 0;
    let seen = runner.log.length;
    let toastId = 0;
    let lastStep = runner.stepIndex;
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      let stepped = false;
      if (dienst) stepped = runner.stepIndex !== lastStep;
      else if (!pausedRef.current && !holdRef.current && runner.status === 'running') {
        debt += dt * speedRef.current;
        let n = 0;
        while (debt >= 1 && runner.status === 'running' && n < 40) {
          runner.step();
          debt -= 1;
          n++;
          stepped = true;
        }
      }
      lastStep = runner.stepIndex;
      if (stepped) runtime.inputs = inputsFrom(runner);
      if (runner.log.length > seen) {
        const fresh = runner.log.slice(seen);
        seen = runner.log.length;
        const add: Toast[] = [];
        for (const e of fresh) {
          if (e.kind === 'uitslag') { add.push({ id: ++toastId, kind: e.kind, text: e.text }); audio.beeper(); }
          else if (e.kind === 'oproep') { add.push({ id: ++toastId, kind: e.kind, text: e.text }); audio.phone(); }
          else if (e.kind === 'besluit' || e.kind === 'waarschuwing' || e.kind === 'gebeurtenis') add.push({ id: ++toastId, kind: e.kind, text: e.text });
        }
        if (add.length) {
          setToasts((ts) => capToasts([...ts, ...add]));
          for (const a of add) window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== a.id)), 9000);
        }
      }
      // Hints for the co-assistent level (scenario content, shown once at their time).
      if (runner.level === 'co-assistent') {
        runner.scenario.hints.forEach((h, k) => {
          if (runner.t >= h.t_s && !shownHints.current.has(k)) {
            shownHints.current.add(k);
            const id = ++toastId;
            setToasts((ts) => capToasts([...ts, { id, kind: 'tip', text: `Tip: ${h.text}` }]));
            window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 20000);
          }
        });
      }
      const act = runner.activeAlarms();
      audio.alarm(runner.status === 'running' ? act[0]?.priority ?? null : null, runner.muted());
      if (stepped || now - lastRender > 500) {
        lastRender = now;
        setTick((x) => x + 1);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [runner, runtime, dienst]);

  const act = useCallback((a: RunnerAction) => {
    if (a.type === 'call') audio.phone();
    // Round 15.1: in a shift every action goes through the shift (its log, its replay); the shift gives a clue at once.
    if (dienst) dienst.handel({ taak: 'ic', actie: a });
    // Review R17.1 B5: a clue takes no time; it is given and recorded at once, also while paused.
    else if (a.type === 'clue_request') runner.requestClue();
    else runner.act(a);
    // Apply the queued action at once when paused, so the screen reflects it.
    setTick((x) => x + 1);
  }, [runner, dienst]);
  // Round 5b: when the team meets (planned, or called together), the meeting opens; closed, it waits for you.
  const mdoSeen = useRef<number | null>(null);
  const mdoOpenId = runner.mdoOpen?.id ?? null;
  useEffect(() => {
    if (mdoOpenId !== null && mdoSeen.current !== mdoOpenId && !handover) {
      mdoSeen.current = mdoOpenId;
      setDialog('mdo');
    }
  }, [mdoOpenId, handover]);
  const decideMdo = useCallback((choice: MdoOption, why: string) => {
    runner.act({ type: 'mdo', choice, why });
    // The decision takes one step of the clock; what the team decided starts when the clock runs again.
    if (runner.status === 'running') runner.step();
    setTick((x) => x + 1);
  }, [runner]);

  const ensureFinal = () => {
    if (finalized.current !== runner) {
      finalized.current = runner;
      finalize(runner, 'eigen run', undefined, { maxSpeed: maxSpeedRef.current });
    }
  };
  const goDebrief = () => {
    if (runner.status === 'running') runner.finish('beëindigd');
    ensureFinal();
    navigate('debrief');
  };
  const restart = () => {
    shownHints.current = new Set();
    maxSpeedRef.current = speed;
    setHandover(true);
    setKept([]);
    // The same patient again: a restart is a new attempt, not a new patient.
    const r = startScenario(id, runner.level, runner.variant);
    setRunner(r);
    setPaused(false);
    hourRef.current = { idx: -1, cum: 0 };
  };

  useEffect(() => {
    // In a shift the run is finalised once, when the shift ends (sluitDienst).
    if (!dienst && runner.status !== 'running' && finalized.current !== runner) {
      finalized.current = runner;
      finalize(runner, 'eigen run', undefined, { maxSpeed: maxSpeedRef.current });
    }
  });
  const s = runner.scenario;
  const d = runner.display;
  const alarms = runner.activeAlarms();
  const top = alarms[0];
  const muted = runner.muted();
  const muteLeft = Math.max(0, runner.alarms.mutedUntil - runner.t);
  // Urimeter: volume collected in the current ward-clock hour.
  const hourIdx = hourIndex(s, runner.t);
  if (hourRef.current.idx !== hourIdx) hourRef.current = { idx: hourIdx, cum: runner.snap.urineCum };
  // Round 15.1 (D11): in a shift the hour starts at its first step, also when this screen was not open then.
  const urineThisHour = runner.snap.urineCum - (dienst ? uurStart(dienst).cum : hourRef.current.cum);
  // Tegenlezing T5: an action panel stays mounted (hidden) when the learner switches to another panel, so a half-written
  // SBAR or dose is still there on return; "Sluiten" (or the dialog closing itself) discards it.
  const dockProps = (k: ActionId) => ({ runner, onAct: act, inDienst: dienst !== undefined && dienst !== null, onClose: () => { setKept((ks) => ks.filter((x) => x !== k)); setDialog((d) => (d === k ? null : d)); } });
  const ended = runner.status !== 'running';
  // An action (except the MDO, which stays a meeting over the screen) opens in the panel; closing it returns to the view.
  const action: ActionId | null = dialog !== null && dialog !== 'mdo' && !ended ? dialog : null;
  const panelOpen = action !== null || view !== null;
  const docked: ActionId[] = action && !kept.includes(action) ? [...kept, action] : kept;
  useEffect(() => {
    if (action && !kept.includes(action)) setKept((ks) => (ks.includes(action) ? ks : [...ks, action]));
  }, [action, kept]);
  const openView = (k: ViewId) => {
    setDialog((d) => (d === 'mdo' ? d : null));
    setView(k);
  };
  const rewound = rewindOrigin(runner);
  // Results tab: physical examination findings are at the bed, not counted here.
  const nLabs = runner.labs.filter((l) => l.test !== 'exam').length;
  const nPending = runner.labsPending.filter((l) => l.test !== 'exam').length;
  const arrest = runner.snap.arrestInfo;
  // The resuscitation bar is a tool, not an announcement: it appears once the learner acts on the arrest.
  const RESUS = new Set(['rea_alarm', 'cpr', 'defibrillate', 'rhythm_check']);
  const recognised = arrest.active && runner.runlog.actions.some((x) => x.t >= arrest.since && RESUS.has(x.action.type));
  // Resuscitation call: one action, separate from consulting a colleague.
  const rea = runner.calls.filter((c) => c.who === 'reanimatieteam');
  const reaState = rea.some((c) => !c.delivered) ? 'onderweg' : rea.length ? 'aan bed' : null;
  // Paused or calling, the signal waits in the queue: it must not be given twice (from PR #38).
  const reaQueued = runner.queued().some((a) => a.type === 'rea_alarm');
  // The clock stands still while the call panel is open; the screen says so above the monitor.
  const callHold = dialog === 'call' && !ended;

  return (
    <ParamsContext.Provider value={runner.params}>
    <RevealContext.Provider value={runner.status !== 'running'}>
      <div className={`screen icu${settings.night ? ' night' : ''}`}>
        <header className="icu-head">
          <div className="pt">
            <div className="pt-name">{s.patient.label} · {s.patient.bed}</div>
            <div className="pt-sub">{s.patient.age_text} · {fmt(s.patient.weight_kg)} kg · {s.patient.procedure} · {POP_NL[s.population_profile.population]} profiel · niveau {LEVEL_NL[runner.level]}</div>
          </div>
          <div className={`alarmbar${top ? ` pr-${top.priority}` : ''}`} role="status" aria-live="polite">
            {top ? (
              <>
                <span className="pr-chip">{PRIORITY_NL[top.priority]}</span>
                <span className="alarm-main">{alarmText(top, settings.units, settings.rhythmLabels)}</span>
                {alarms.length > 1 && <span className="alarm-more" title={`Ook actief: ${alarms.slice(1).map((x) => alarmLabel(x, settings.rhythmLabels)).join(' · ')}`}>+{alarms.length - 1}<span className="alarm-more-list"> · {alarms.slice(1, 3).map((x) => alarmLabel(x, settings.rhythmLabels)).join(' · ')}</span></span>}
                <button className="mute" onClick={() => act({ type: 'mute' })} disabled={muted || ended} aria-label={muted ? `Alarmgeluid gepauzeerd, nog ${Math.ceil(muteLeft)} seconden` : 'Alarmgeluid pauzeren'}>
                  {muted ? `Gepauzeerd ${Math.floor(muteLeft / 60)}:${String(Math.floor(muteLeft % 60)).padStart(2, '0')}` : 'Geluid pauzeren'}
                </button>
              </>
            ) : (
              <span className="alarm-none">Geen actieve alarmen</span>
            )}
          </div>
          <div className="clocks">
            <div><div className="clk-lab">{s.patient.shift}</div><div className="clk tab">{runner.clock()}</div></div>
            <div><div className="clk-lab">Scenario</div><div className="clk tab">{hms(runner.t)}</div></div>
            <div><div className="clk-lab">Patiënt</div><div className="clk tab pt-nr">{runner.variant ? `nr. ${runner.variant}` : 'standaard'}</div></div>
            <div className="clk-btns">
              {!dienst && <button className="btn icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Simulatie hervatten' : 'Simulatie pauzeren'} disabled={ended}>
                {paused ? <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M4 2.5v11l9-5.5z" fill="currentColor" /></svg> : <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 3v10M11 3v10" /></svg>}
              </button>}
              {!dienst && <button className="btn speed" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] as number)} aria-label={`Snelheid ${speed} keer, klik om te wijzigen`}>{speed}×</button>}
              <button className={`btn${soundOn ? '' : ' dim'}`} onClick={() => { if (soundOn) { audio.disable(); setSoundOn(false); } else setSoundOn(audio.enable()); }} aria-pressed={soundOn}>{soundOn ? 'Geluid aan' : 'Geluid uit'}</button>
              {!dienst && <button className="btn" onClick={() => setConfirmEnd(true)}>Beëindigen</button>}
            </div>
          </div>
        </header>
        <Disclaimer />
        {rewound && (
          <div className="rewound-bar" data-testid="rewound-label" role="status">
            <strong>{rewindLabel(rewound)}.</strong>{' '}
            <button className="btn small" onClick={() => setExplainRewind((x) => !x)} aria-expanded={explainRewind}>Wat is terugzetten?</button>
            {explainRewind && <p className="small" data-testid="rewind-explain">{REWIND_EXPLAIN}</p>}
          </div>
        )}
        {runner.outOfModel.length > 0 && (
          <div className="out-of-model" role="alert">
            <strong>Buiten het model sinds {runner.clock(runner.outOfModel[0]!.t)}.</strong> {runner.outOfModel[0]!.reason}. Het gevolg is onbekend: wat je nu ziet, is niet betrouwbaar.
          </div>
        )}
        <DemoBar />
        <main className={`icu-main${panelOpen ? ' with-panel' : ' no-panel'}${panelOpen && WIDE.has(action ?? view ?? '') ? ' wide-panel' : ''}`}>
          <div className="werkbalk">
            <div className="werkbalk-scroll">
            <nav aria-label="Acties">
              {ACTIONS.map(([k, name, short, glyph]) => (
                <button key={k} className={`wbtn${action === k ? ' on' : ''}`} aria-label={name} aria-pressed={action === k} onClick={() => setDialog(action === k ? null : k)} disabled={ended}>
                  <span className="wglyph" aria-hidden="true">{glyph}</span><span className="wlab">{short}</span>
                </button>
              ))}
            </nav>
            {/* IC round 17.1 (H7, H8): one clue of the handover per request, only when the setting is on. */}
            {(() => {
              const cb = clueButton(settings, runner);
              return cb && (
                <button className="wbtn clue-btn" data-testid="clue-btn" aria-label={`${cb.label} (nog ${cb.left})`} onClick={() => act({ type: 'clue_request' })} disabled={ended || cb.left === 0}>
                  <span className="wglyph" aria-hidden="true">?</span><span className="wlab">{cb.label}</span>
                </button>
              );
            })()}
            <div role="tablist" aria-label="Kijken" aria-orientation="vertical">
              {(Object.keys(VIEW_NAME) as ViewId[]).map((k) => (
                <button key={k} role="tab" id={`tab-${k}`} aria-selected={!action && view === k} aria-controls={!action && view === k ? 'icu-tabpanel' : undefined} className={`wbtn${!action && view === k ? ' on' : ''}`} onClick={() => openView(k)}>
                  <span className="wglyph" aria-hidden="true">{VIEW_GLYPH[k]}</span>
                  <span className="wlab">{VIEW_NAME[k]}{k === 'lab' && nLabs ? ` (${nLabs})` : ''}{k === 'lab' && nPending ? <span className="sr-only"> · {nPending} onderweg</span> : null}</span>
                </button>
              ))}
            </div>
            </div>
            <button className="wbtn rea-btn" onClick={() => { if (dialog === 'call') setDialog(null); act({ type: 'rea_alarm' }); }} disabled={ended || reaState === 'onderweg' || reaQueued} aria-label="Reanimatiesein geven">
              <span className="wglyph" aria-hidden="true">✚</span>
              <span className="wlab">{reaQueued ? 'Sein gegeven, klok staat stil' : reaState === 'onderweg' ? 'Rea-team onderweg' : reaState === 'aan bed' ? 'Rea-team aan bed' : 'Reanimatie\u00adsein'}</span>
            </button>
          </div>
          {/* One element in the same place whether open or not, so the kept action panels are never remounted. */}
          <div className={panelOpen ? 'icu-panel' : 'icu-panel off'}>
            <DockContext.Provider value={true}>
              {docked.map((k) => (
                <div key={k} className="dock-slot" hidden={k !== action}>
                  {k === 'rx' && <PrescribeDialog {...dockProps(k)} />}
                  {k === 'vent' && <VentDialog {...dockProps(k)} />}
                  {k === 'test' && <TestDialog {...dockProps(k)} />}
                  {k === 'call' && <CallDialog {...dockProps(k)} />}
                  {k === 'rhythm' && <RhythmDialog {...dockProps(k)} />}
                  {k === 'pacing' && <PacingDialog {...dockProps(k)} />}
                  {k === 'proc' && <ProcDialog {...dockProps(k)} />}
                </div>
              ))}
            </DockContext.Provider>
            {!action && view && (
              <section className="ipanel kpanel" role="tabpanel" id="icu-tabpanel" aria-labelledby={`tab-${view}`}>
                <div className="ipanel-head kpanel-head">
                  <h2>{VIEW_NAME[view]}{view === 'bed' ? ` · ${s.patient.bed}` : ''}</h2>
                  <button className="btn ghost small" onClick={() => setView(null)}>Sluiten</button>
                </div>
                <div className="side-body">
                  {view === 'bed' && <BedsideView runner={runner} onAct={act} ended={ended} />}
                  {view === 'overview' && (
                    <>
                      <section className="ipanel" aria-label="Opdrachten">
                        <div className="ipanel-head"><h2>Opdrachten</h2></div>
                        <OrderList runner={runner} limit={3} onAct={ended ? undefined : act} />
                      </section>
                      <TeamPanel runner={runner} />
                      <PumpsPanel runner={runner} />
                      <VentPanel runner={runner} runtime={runtime} />
                      <DrainsPanel runner={runner} urineThisHour={urineThisHour} />
                      <SupportPanel runner={runner} />
                    </>
                  )}
                  {view === 'med' && <MedicationPanel runner={runner} onAct={ended ? undefined : act} onPrescribe={ended ? undefined : () => setDialog('rx')} />}
                  {view === 'trend' && <TrendsPanel runner={runner} units={settings.units} />}
                  {view === 'lab' && <LabPanel runner={runner} units={settings.units} onInterpret={(l) => setInterpretLab(l.id)} />}
                  {view === 'log' && <Logbook runner={runner} namesRhythms={settings.rhythmLabels} />}
                  {view === 'patient' && <PatientPanel runner={runner} />}
                </div>
              </section>
            )}
          </div>
          <div className="monitor-wrap">
            {/* From PR #38: the resuscitation bar and the stopped clock sit above the monitor, in its column. */}
            {arrest.active && recognised && !ended && (
              <div className="resus-bar" role="alert">
                <strong>Circulatiestilstand</strong>
                <span className="tab">{hms(runner.t - arrest.since)}</span>
                <span>compressies {runner.snap.cpr ? 'lopen' : 'gestopt'} · {arrest.shocks} {arrest.shocks === 1 ? 'schok' : 'schokken'}</span>
                <button className="btn" onClick={() => act({ type: 'cpr', on: !runner.snap.cpr })}>{runner.snap.cpr ? 'Compressies stoppen' : 'Compressies starten'}</button>
                <button className="btn" onClick={() => act({ type: 'rhythm_check' })}>Ritmecontrole</button>
                <button className="btn danger" onClick={() => setDialog('rhythm')}>Defibrillator en medicatie</button>
              </div>
            )}
            {callHold && <div className="hold-bar" role="status">De klok staat stil zolang je belt: typen duurt langer dan spreken.</div>}
            <BedsideMonitor runner={runner} runtime={runtime} units={settings.units} alarms={alarms} scales={scales} paused={dienst ? dienst.stilOm.includes('pauze') : paused} />
            {/* Messages sit on the monitor, above its bottom row, never over the panel and its buttons (tegenlezing T4). */}
            <div className="toasts" aria-live="polite">
              {toasts.map((x) => <div key={x.id} className={`toast t-${x.kind}`}>{x.text}</div>)}
            </div>
          </div>
        </main>
        {runner.mdoOpen && dialog !== 'mdo' && !ended && (
          <div className="mdo-bar" role="status">
            <strong>Overleg (MDO)</strong>
            <span>Het team staat aan bed en wacht op je voorstel; de klok staat stil.</span>
            <button className="btn primary" onClick={() => setDialog('mdo')}>Naar het overleg</button>
          </div>
        )}
        {dialog === 'mdo' && <MdoDialog runner={runner} onDecide={decideMdo} onClose={() => setDialog(null)} />}
        {interpretLab !== null && (() => {
          const lab = runner.labs.find((l) => l.id === interpretLab);
          return lab ? <InterpretDialog runner={runner} lab={lab} units={settings.units} onAct={act} onClose={() => setInterpretLab(null)} /> : null;
        })()}
        {handover && !ended && (
          <Modal title="Overdracht" onClose={() => setHandover(false)} footer={<button className="btn primary big" onClick={() => setHandover(false)}>Naar bed</button>}>
            <p className="muted small">{s.patient.shift}, {s.patient.clock_start} · niveau {LEVEL_NL[runner.level]} · {publicCard(s).title} · {fmt(s.patient.weight_kg)} kg</p>
            <p className="muted small">Fictieve patiënt · trainingssimulatie, geen klinisch hulpmiddel. De klok loopt zodra je naar bed gaat.</p>
            {/* IC round 17.1 (R2): the form first (a call, or at the bed), her own words, the history, her question last. */}
            {(() => {
              const h = handoverView(runner);
              return (
                <div data-testid="handover" data-form={h.form}>
                  <p data-testid="handover-opening">{h.opening}</p>
                  <blockquote className="handover">{handoverText(s)}</blockquote>
                  <p className="small">{h.historyLine}</p>
                  <p className="muted small">{h.reportNote}</p>
                  <p data-testid="handover-question"><strong>{h.question}</strong></p>
                </div>
              );
            })()}
          </Modal>
        )}
        {confirmEnd && !ended && (
          <Modal title="Scenario beëindigen?" onClose={() => setConfirmEnd(false)} footer={<><button className="btn big" onClick={() => setConfirmEnd(false)}>Doorgaan met spelen</button><button className="btn primary big" onClick={goDebrief}>Beëindigen en naar debrief</button></>}>
            <p>Het scenario stopt nu en je gaat naar de debrief. De run wordt lokaal bewaard en kan exact worden herhaald (replay).</p>
          </Modal>
        )}
        {/* Round 5b: the end of the case waits until the learner has read the team's decision. */}
        {ended && dialog !== 'mdo' && dienst && (
          <Modal title={runner.status === 'overleden' ? 'De patiënt is overleden' : `Casus op de IC afgelopen: ${runner.status}`} onClose={() => naarDienst?.()} footer={<button className="btn primary big" onClick={() => naarDienst?.()}>Verder met de dienst</button>}>
            <p>De casus op de IC is afgelopen om {runner.clock()}. De dienst loopt door; de debrief van deze patiënt volgt na de dienst.</p>
          </Modal>
        )}
        {ended && dialog !== 'mdo' && !dienst && (
          <Modal title={runner.status === 'overleden' ? 'De patiënt is overleden' : `Scenario afgelopen: ${runner.status}`} onClose={goDebrief} footer={<><button className="btn big" onClick={restart}>Zelfde patiënt opnieuw</button><button className="btn primary big" onClick={goDebrief}>Naar debrief</button></>}>
            <p>{runner.status === 'gestabiliseerd' ? 'De doelwaarden zijn gedurende de ingestelde tijd gehaald.' : runner.status === 'overleden' ? `De patiënt is overleden om ${runner.clock()}${arrest.deathReason ? ` (${arrest.deathReason})` : ''}. In de debrief zie je wat er gebeurde en wat het beloop had kunnen veranderen.` : runner.status === 'verslechterd' ? 'De patiënt verslechterde tot voorbij de drempels.' : runner.status === 'tijd verstreken' ? 'De tijd is verstreken zonder dat de doelwaarden stabiel werden gehaald.' : 'Het scenario is beëindigd.'}</p>
            {runner.outOfModel.length > 0 && <p className="warn">Let op: vanaf {runner.clock(runner.outOfModel[0]!.t)} ging het beloop buiten het model. Deze uitkomst is niet betrouwbaar.</p>}
            <p className="muted">Simulatietijd {hms(runner.t)} · {runner.runlog.actions.length} acties vastgelegd.</p>
          </Modal>
        )}
        <span className="sr-only" aria-live="polite">{d.spo2 === null ? 'SpO2-signaal onbetrouwbaar' : ''}</span>
      </div>
    </RevealContext.Provider>
    </ParamsContext.Provider>
  );
}
