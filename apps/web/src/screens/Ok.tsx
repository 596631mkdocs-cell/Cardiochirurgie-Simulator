import { useEffect, useRef, useState } from 'react';
import { alignYaw, driveBite, needleRelation, planBite } from '../ok/annulus';
import { exportAttempt, newAttempt, replayAttempt, restoreBefore, type Attempt } from '../ok/attempt';
import { SKID_TEXT } from '../ok/pad';
import { needleFrame, needleTangent, OrSim, padPredictions, PHASE_NL, punctureThreshold, surfaceAngle, type TaskId, type Vec3 } from '../ok/sim';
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
      <span className="ok-bar-mark" style={{ left: pct(blanch) }} />
    </span>
  );
}

/** What the model predicts for this needle on this pad (for the comparison with a physical pad). */
function PadComparison({ sim }: { sim: OrSim }) {
  const pr = padPredictions(sim.p);
  return (
    <details className="ok-pad small">
      <summary>Vergelijken met een oefenkussen</summary>
      <p className="muted">Wat het model voorspelt voor deze naald (straal {nl(sim.p.needleRadius, 1)} mm, boog {sim.p.needleArc}°) op dit kussen. Modelwaarden uit het register, allemaal placeholder; het meetprotocol voor een expert staat bij de projectdocumentatie (R7-oefenkussen).</p>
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

/** OK-simulator: one stitch with needle–tissue physics (round 7), plus T0. */
export function OkSim() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const viewRef = useRef<OrView | null>(null);
  const [task, setTask] = useState<TaskId>('T0');
  const [attempt, setAttempt] = useState<Attempt>(() => newAttempt('T0'));
  const { sim, ma } = attempt;
  /** Round 8b: the attempt before stitches were done again, and from which stitch (for the comparison). */
  const [previous, setPrevious] = useState<{ attempt: Attempt; from: number } | null>(null);
  const input = useRef<Pose>({ c: [...sim.c] as Vec3, theta: sim.theta, yaw: 0, roll: 0 });
  /** Where the wheel and keys want the rotation; the needle follows at ROT_SPEED. */
  const thetaTarget = useRef(sim.theta);
  const resetsSeen = useRef(0);
  const drag = useRef<{ from: Vec3; c0: Vec3 } | null>(null);
  const [, setTick] = useState(0);
  const [xr, setXr] = useState<'onbekend' | 'ja' | 'nee'>('onbekend');
  const [loupe, setLoupe] = useState<'overzicht' | 'loep'>('overzicht');
  const [fps, setFps] = useState({ avg: 0, min: 0 });
  const [anatomy, setAnatomy] = useState(false);
  /** Task MA: where the loupe looks; it follows the needle, but not while dragging (the drag picks through the camera). */
  const [maFocus, setMaFocus] = useState<Vec3>(VALVE_FOCUS);

  const simRef = useRef(sim);
  simRef.current = sim;
  const maRef = useRef(ma);
  maRef.current = ma;
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  /** Show an attempt: the needle where the attempt has it, the view on it. */
  const show = (a: Attempt) => {
    const s = a.sim;
    input.current = { c: [...s.c] as Vec3, theta: s.theta, yaw: s.yaw, roll: s.roll };
    thetaTarget.current = s.theta;
    resetsSeen.current = s.resets;
    setAttempt(a);
    setMaFocus(VALVE_FOCUS);
    viewRef.current?.setSim(s, a.ma);
  };
  const restart = (t: TaskId = task) => {
    setPrevious(null);
    show(newAttempt(t));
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
    if (s.resets === resetsSeen.current) return;
    resetsSeen.current = s.resets;
    input.current = { c: [...s.c] as Vec3, theta: s.theta, yaw: s.yaw, roll: s.roll };
    thetaTarget.current = s.theta;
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
    const ro = new ResizeObserver(() => {
      const r = box.getBoundingClientRect();
      view.resize(Math.max(200, r.width), Math.max(200, r.height));
    });
    ro.observe(box);
    let lastUi = 0;
    view.onFrame = (dt) => {
      const s = simRef.current;
      if (dt > 0) {
        // Follow a fresh needle placed between frames (the spacebar pull-through) before using the input, so that the
        // old pose is not applied to the new needle; and again after the step, for one placed during it.
        follow(s);
        const it = input.current;
        const step = ROT_SPEED * dt;
        it.theta += Math.max(-step, Math.min(step, thetaTarget.current - it.theta));
        const m = maRef.current;
        if (m) m.update(dt, it.c, it.theta, it.yaw, it.roll);
        else s.update(dt, it.c, it.theta);
        follow(s);
      }
      const now = performance.now();
      if (now - lastUi > 250) {
        lastUi = now;
        setFps({ avg: view.fps, min: view.fpsMin });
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
        const key = (x: Attempt) => JSON.stringify([x.sim.stitches, x.sim.holes, x.sim.events, x.ma ? x.ma.metrics() : x.sim.metrics(), x.ma?.answers ?? null, x.ma?.hits ?? null]);
        return key(replayAttempt(a)) === key(a);
      },
      exportJson: () => JSON.stringify(exportAttempt(attemptRef.current)),
      /** End the attempt as the learner would (T1 has no button for it: it ends after the last marker). */
      finish: () => (maRef.current ? maRef.current.finish() : simRef.current.finish()),
      pose: (c: Vec3, theta: number, yaw = input.current.yaw, roll = input.current.roll) => {
        input.current = { c: [...c] as Vec3, theta, yaw, roll };
        thetaTarget.current = theta;
      },
      project: (p: Vec3) => viewRef.current?.project(p) ?? null,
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
      view.dispose();
      viewRef.current = null;
      delete (window as unknown as { dsimOk?: unknown }).dsimOk;
    };
  }, []);

  // Desktop input: drag with the mouse to move the needle centre over the pad (only while a button is held, so that an
  // idle mouse does not push the needle sideways through the tissue); the wheel (or Q/E) turns the needle, W/S or
  // Shift+wheel lift and lower it, Space is the shortcut for pulling through after the exit.
  const pickAt = (e: React.PointerEvent<HTMLCanvasElement>): Vec3 | null => {
    const v = viewRef.current;
    if (!v) return null;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    return v.pick(x, y, input.current.c[1]);
  };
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
    const hit = pickAt(e);
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: hit, c0: [...input.current.c] as Vec3 };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const hit = pickAt(e);
    if (!hit) return;
    const c = input.current.c;
    input.current.c = [
      Math.max(-REACH_X, Math.min(REACH_X, d.c0[0] + hit[0] - d.from[0])), c[1],
      Math.max(-REACH_Z, Math.min(REACH_Z, d.c0[2] + hit[2] - d.from[2])),
    ];
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.shiftKey) input.current.c = [input.current.c[0], Math.max(-2, input.current.c[1] - Math.sign(e.deltaY) * HEIGHT_STEP), input.current.c[2]];
    else thetaTarget.current += e.deltaY * ROT_PER_WHEEL;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      const it = input.current;
      const m = maRef.current;
      const k = e.key.toLowerCase();
      if (k === 'q') thetaTarget.current -= ROT_PER_KEY;
      else if (k === 'e') thetaTarget.current += ROT_PER_KEY;
      else if (k === 'w') it.c = [it.c[0], it.c[1] + HEIGHT_STEP, it.c[2]];
      else if (k === 's') it.c = [it.c[0], Math.max(-2, it.c[1] - HEIGHT_STEP), it.c[2]];
      else if (m && k === 'a') it.yaw += ROT_PER_KEY;
      else if (m && k === 'd') it.yaw -= ROT_PER_KEY;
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
            <p className="warn small">Geen haptiek. De krachten zijn modelwaarden uit het register (placeholder), niet gemeten en niet gevalideerd. Desktopbediening is voor ontwikkeling en meekijken; de taken zijn bedoeld voor VR <P />.</p>
            <Segmented value={task} options={[['T0', 'T0 · punten raken'], ['T1', 'T1 · losse hechtingen'], ['MA', 'MA · mitralisannulus']]} onChange={(t) => { setTask(t); restart(t); }} label="Taak" />
            {task === 'T0' && <p className="small">Raak met de naaldpunt de gele doelen aan, één voor één. Aanraken deukt het kussen in; wie doordrukt tot de prikgrens, prikt erin.</p>}
            {task === 'T1' && <p className="small">Zet {sim.p.t1Stitches} losse steken over de wond op de blauwe markeringen. Druk de punt zo loodrecht mogelijk in tot hij prikt en <strong>draai</strong> de naald langs zijn boog door het weefsel: schuiven of zijwaarts trekken belast het weefsel en scheurt het. Aan de overkant tilt de punt het oppervlak eerst op. Draai de naald daarna langs de boog eruit en trek de draad door in de richting van het steekkanaal; spatie is de snelkoppeling voor ideaal doortrekken. De knoop legt de simulatie zelf.</p>}
            {ma && <MaIntro ma={ma} />}
            <dl className="ok-keys small">
              <dt>Slepen</dt><dd>naald bewegen over {ma ? 'de klep' : 'het kussen'} (muisknop ingedrukt){ma ? '; bij de landmarks: klikken' : ''}</dd>
              <dt>Wiel of Q/E</dt><dd>naald draaien (pronatie en supinatie)</dd>
              <dt>W/S of Shift+wiel</dt><dd>naald omhoog en omlaag</dd>
              {ma && <MaKeys />}
              <dt>Spatie</dt><dd>ideaal doortrekken na de uitsteek ({ma ? 'MA' : 'T1'})</dd>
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
            </div>
          </Panel>
          {previous && !sim.done && (
            <p className="ok-redo small" role="status">Je doet steek {previous.from + 1} opnieuw. De vorige poging staat na afloop ernaast.</p>
          )}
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
                    <th scope="row">Belasting van het weefsel <span className="muted">(modelwaarde)</span></th>
                    <td className="tab right strong" data-testid="ok-load">{nl(sim.force.tissue, 2)} N <LoadBar value={sim.force.tissue} limit={limit} blanch={sim.p.blanchForce} /></td>
                  </tr>
                  <tr><th scope="row">Weerstand aan de naald <span className="muted">(modelwaarde)</span></th><td className="tab right">{nl(sim.force.needle, 2)} N</td></tr>
                  <tr><th scope="row">Beeldsnelheid</th><td className="tab right">{fps.avg.toFixed(0)} fps (min {fps.min.toFixed(0)})</td></tr>
                  <tr><th scope="row">Ruisvloer</th><td className="tab right">{nl(sim.noise.value, 2)} mm</td></tr>
                  <tr><th scope="row">VR (WebXR)</th><td className="tab right">{xr === 'ja' ? 'beschikbaar (niet getest op een headset)' : xr === 'nee' ? 'niet beschikbaar in deze browser' : '…'}</td></tr>
                </tbody></table>
              )}
            <p className="muted small">De balk loopt tot de scheurgrens ({nl(sim.p.tearForce, 1)} N), bij het doorhalen tot de doorsnijgrens ({nl(sim.p.cutThroughForce, 1)} N); het streepje is de verbleekgrens ({nl(sim.p.blanchForce, 1)} N).</p>
            <ol className="ok-events small">{sim.events.slice(-5).reverse().map((e, i) => <li key={`${e.t}-${i}`} className={`ev-${e.kind}`}>{nl(e.t, 1)} s · {e.text}</li>)}</ol>
          </Panel>
          {!ma && <PadComparison sim={sim} />}
        </aside>
        <div className="ok-stage" ref={wrap}>
          <canvas
            ref={canvas} className="ok-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
            aria-label={ma ? 'Mitralisklep in het geopende linker atrium, met naald en instrumenten (3D)' : 'Weefselkussen met naald en instrumenten (3D)'} tabIndex={0}
          />
          {metrics && (
            <div className={`ok-result${ma ? ' ok-result-wide' : ''}`} role="dialog" aria-label="Resultaat">
              <h2>Resultaat {sim.task}{ma ? ' · steken in de mitralisannulus' : ''}</h2>
              <table className="labtable">
                <thead><tr><th scope="col">Maat</th><th scope="col">Waarde</th><th scope="col">Doel (placeholder)</th></tr></thead>
                <tbody>{metrics.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.label}{m.note && <span className="muted small ok-note">{m.note}</span>}</th>
                    <td className="tab right strong">{m.value === null ? '–' : `${nl(m.value, m.unit === 'n' ? 0 : m.unit === 'N' ? 2 : 1)} ${m.unit}`}</td>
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
