import { useEffect, useRef, useState } from 'react';
import { orParams } from '../ok/params';
import { SKID_TEXT } from '../ok/pad';
import { needleTangent, OrSim, padPredictions, PHASE_NL, punctureThreshold, surfaceAngle, type TaskId, type Vec3 } from '../ok/sim';
import { OrView } from '../ok/view';
import { download } from '../storage';
import { AppHeader, CopyButton, Disclaimer, P, Panel, Segmented } from '../ui';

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
  const [sim, setSim] = useState(() => new OrSim(orParams(), 'T0'));
  const input = useRef<{ c: Vec3; theta: number }>({ c: [...sim.c] as Vec3, theta: sim.theta });
  /** Where the wheel and keys want the rotation; the needle follows at ROT_SPEED. */
  const thetaTarget = useRef(sim.theta);
  const resetsSeen = useRef(0);
  const drag = useRef<{ from: Vec3; c0: Vec3 } | null>(null);
  const [, setTick] = useState(0);
  const [xr, setXr] = useState<'onbekend' | 'ja' | 'nee'>('onbekend');
  const [loupe, setLoupe] = useState<'overzicht' | 'loep'>('overzicht');
  const [fps, setFps] = useState({ avg: 0, min: 0 });

  const simRef = useRef(sim);
  simRef.current = sim;

  const restart = (t: TaskId = task) => {
    const s = new OrSim(orParams(), t);
    input.current = { c: [...s.c] as Vec3, theta: s.theta };
    thetaTarget.current = s.theta;
    resetsSeen.current = 0;
    setSim(s);
    viewRef.current?.setSim(s);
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
    view.setSim(simRef.current);
    const ro = new ResizeObserver(() => {
      const r = box.getBoundingClientRect();
      view.resize(Math.max(200, r.width), Math.max(200, r.height));
    });
    ro.observe(box);
    let lastUi = 0;
    view.onFrame = (dt) => {
      const s = simRef.current;
      if (dt > 0) {
        const it = input.current;
        const step = ROT_SPEED * dt;
        it.theta += Math.max(-step, Math.min(step, thetaTarget.current - it.theta));
        s.update(dt, it.c, it.theta);
        // The simulation placed a fresh needle (after a stitch, or after a lost or misplaced one): follow it.
        if (s.resets !== resetsSeen.current) {
          resetsSeen.current = s.resets;
          input.current = { c: [...s.c] as Vec3, theta: s.theta };
          thetaTarget.current = s.theta;
        }
      }
      const now = performance.now();
      if (now - lastUi > 250) {
        lastUi = now;
        setFps({ avg: view.fps, min: view.fpsMin });
        setTick((x) => x + 1);
      }
    };
    view.start();
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (m: string) => Promise<boolean> } };
    if (nav.xr) nav.xr.isSessionSupported('immersive-vr').then((ok) => setXr(ok ? 'ja' : 'nee')).catch(() => setXr('nee'));
    else setXr('nee');
    // Test hook for the end-to-end checks: read the attempt and place the needle (harmless in use).
    (window as unknown as { dsimOk?: unknown }).dsimOk = {
      sim: () => simRef.current,
      pose: (c: Vec3, theta: number) => {
        input.current = { c: [...c] as Vec3, theta };
        thetaTarget.current = theta;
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
      if (e.key === 'q' || e.key === 'Q') thetaTarget.current -= ROT_PER_KEY;
      else if (e.key === 'e' || e.key === 'E') thetaTarget.current += ROT_PER_KEY;
      else if (e.key === 'w' || e.key === 'W') it.c = [it.c[0], it.c[1] + HEIGHT_STEP, it.c[2]];
      else if (e.key === 's' || e.key === 'S') it.c = [it.c[0], Math.max(-2, it.c[1] - HEIGHT_STEP), it.c[2]];
      else if (e.key === ' ') {
        simRef.current.pullThrough();
        e.preventDefault();
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Loupe: the camera comes closer to the current stitch (or the current target in T0).
  const focusKey = task === 'T0' ? `T0:${sim.targetIdx}` : `T1:${sim.stitches.length}`;
  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    const s = simRef.current;
    const t0 = s.targets[Math.min(s.targetIdx, s.targets.length - 1)];
    const focus: Vec3 = loupe === 'overzicht' ? [0, -1, 1] : s.task === 'T0' && t0 ? [t0[0], 0, t0[2]] : [s.marker(Math.min(s.stitches.length, s.p.t1Stitches - 1)).entry[0], 0, 0];
    v.setLoupe(loupe === 'overzicht' ? 1 : LOUPE, focus);
  }, [loupe, focusKey, sim]);

  const tip = sim.tip();
  const angle = surfaceAngle(needleTangent(sim.theta));
  const noiseLeft = Math.max(0, sim.noise.until - sim.t);
  const metrics = sim.done ? sim.metrics() : null;
  const limit = sim.phase === 'doorhalen' ? sim.p.cutThroughForce : sim.p.tearForce;
  const poseJson = () => JSON.stringify({ format: 'dsim-or-poses/2', task: sim.task, params: sim.p, noise_floor_mm: sim.noise.value, events: sim.events, stitches: sim.stitches, holes: sim.holes, poses: sim.poses }, null, 1);

  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="ok-screen">
        <aside className="ok-side">
          <Panel title="OK-simulator · naald en weefsel">
            <p className="warn small">Geen haptiek. De krachten zijn modelwaarden uit het register (placeholder), niet gemeten en niet gevalideerd. Desktopbediening is voor ontwikkeling en meekijken; de taken zijn bedoeld voor VR <P />.</p>
            <Segmented value={task} options={[['T0', 'T0 · punten raken'], ['T1', 'T1 · losse hechtingen']]} onChange={(t) => { setTask(t); restart(t); }} label="Taak" />
            {task === 'T0'
              ? <p className="small">Raak met de naaldpunt de gele doelen aan, één voor één. Aanraken deukt het kussen in; wie doordrukt tot de prikgrens, prikt erin.</p>
              : <p className="small">Zet {sim.p.t1Stitches} losse steken over de wond op de blauwe markeringen. Druk de punt zo loodrecht mogelijk in tot hij prikt en <strong>draai</strong> de naald langs zijn boog door het weefsel: schuiven of zijwaarts trekken belast het weefsel en scheurt het. Aan de overkant tilt de punt het oppervlak eerst op. Draai de naald daarna langs de boog eruit en trek de draad door in de richting van het steekkanaal; spatie is de snelkoppeling voor ideaal doortrekken. De knoop legt de simulatie zelf.</p>}
            <dl className="ok-keys small">
              <dt>Slepen</dt><dd>naald bewegen over het kussen (muisknop ingedrukt)</dd>
              <dt>Wiel of Q/E</dt><dd>naald draaien (pronatie en supinatie)</dd>
              <dt>W/S of Shift+wiel</dt><dd>naald omhoog en omlaag</dd>
              <dt>Spatie</dt><dd>ideaal doortrekken na de uitsteek (T1)</dd>
            </dl>
            <Segmented value={loupe} options={[['overzicht', 'Overzicht'], ['loep', `Loep ×${nl(LOUPE, 1)}`]]} onChange={setLoupe} label="Beeld" />
            <button className="btn" onClick={() => restart()}>Opnieuw beginnen</button>
          </Panel>
          <Panel title="Nu">
            {sim.noise.value === null
              ? <p className="ok-noise" role="status">Ruisvloermeting: leg de muis stil ({nl(noiseLeft, 1)} s)</p>
              : (
                <table className="labtable ok-now"><tbody>
                  <tr><th scope="row">Naaldpunt boven het oppervlak</th><td className="tab right strong">{nl(tip[1], 1)} mm</td></tr>
                  <tr><th scope="row">Hoek van de punt met het oppervlak</th><td className="tab right">{nl(angle, 0)}°{angle < sim.p.skidAngle && (sim.phase === 'vrij' || sim.phase === 'indrukken') ? ' · te vlak om te grijpen' : ''}</td></tr>
                  {task === 'T0' && <tr><th scope="row">Doel</th><td className="tab right strong">{Math.min(sim.targetIdx + 1, sim.targets.length)} van {sim.targets.length}</td></tr>}
                  {task === 'T1' && <tr><th scope="row">Steek</th><td className="tab right strong">{Math.min(sim.stitches.length + 1, sim.p.t1Stitches)} van {sim.p.t1Stitches}</td></tr>}
                  {task === 'T1' && <tr><th scope="row">Fase</th><td className="right" data-testid="ok-phase">{PHASE_NL[sim.phase]}</td></tr>}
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
          <PadComparison sim={sim} />
        </aside>
        <div className="ok-stage" ref={wrap}>
          <canvas
            ref={canvas} className="ok-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
            aria-label="Weefselkussen met naald en instrumenten (3D)" tabIndex={0}
          />
          {metrics && (
            <div className="ok-result" role="dialog" aria-label="Resultaat">
              <h2>Resultaat {sim.task}</h2>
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
