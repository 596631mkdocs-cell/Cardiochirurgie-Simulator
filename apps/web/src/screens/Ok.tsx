import { useEffect, useRef, useState } from 'react';
import { defaultRegister } from '@dsim/parameters';
import { OrSim, START_THETA, type OrParams, type TaskId, type Vec3 } from '../ok/sim';
import { OrView } from '../ok/view';
import { download } from '../storage';
import { AppHeader, CopyButton, Disclaimer, P, Panel, Segmented } from '../ui';

/** OR parameters from the register (all placeholders). */
function orParams(): OrParams {
  const reg = defaultRegister();
  const v = (id: string) => {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    return e.value;
  };
  return {
    needleRadius: v('or.needle_radius_mm'), needleArc: v('or.needle_arc_deg'), thickness: v('or.tissue_thickness_mm'), biteTarget: v('or.bite_target_mm'),
    spacingTarget: v('or.spacing_target_mm'), tolerance: v('or.target_tolerance_mm'), entryAngleIdeal: v('or.entry_angle_ideal_deg'),
    strainPerMm: v('or.strain_per_mm'), tearStrain: v('or.tear_strain'), blanchStrain: v('or.blanch_strain'), noiseFloorS: v('or.noise_floor_s'),
    submoveSpeed: v('or.submove_speed_mm_s'), t0Targets: v('or.t0_targets'), t1Stitches: v('or.t1_stitches'),
    minBite: v('or.min_bite_mm'), minDepth: v('or.min_depth_mm'), sameHole: v('or.same_hole_mm'), shaftContact: v('or.shaft_contact_mm'),
  };
}

/** Dutch decimal comma. */
const nl = (x: number, d: number) => x.toFixed(d).replace('.', ',');

const HEIGHT_STEP = 0.25;
const ROT_PER_WHEEL = 0.12;
const ROT_PER_KEY = 2;

/** OK-simulator, first version: technical proof (scene, instruments, input, fps, noise floor) plus T0 and T1. */
export function OkSim() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const viewRef = useRef<OrView | null>(null);
  const [task, setTask] = useState<TaskId>('T0');
  const [sim, setSim] = useState(() => new OrSim(orParams(), 'T0'));
  const input = useRef<{ c: Vec3; theta: number }>({ c: [...sim.c] as Vec3, theta: sim.theta });
  const [, setTick] = useState(0);
  const [xr, setXr] = useState<'onbekend' | 'ja' | 'nee'>('onbekend');
  const [fps, setFps] = useState({ avg: 0, min: 0 });

  const restart = (t: TaskId = task) => {
    const s = new OrSim(orParams(), t);
    input.current = { c: [...s.c] as Vec3, theta: s.theta };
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
    view.setSim(sim);
    const ro = new ResizeObserver(() => {
      const r = box.getBoundingClientRect();
      view.resize(Math.max(200, r.width), Math.max(200, r.height));
    });
    ro.observe(box);
    let lastUi = 0;
    view.onFrame = (dt) => {
      const s = viewRef.current ? simRef.current : null;
      if (s && dt > 0) {
        const it = input.current;
        s.update(dt, it.c, it.theta);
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
    return () => {
      ro.disconnect();
      view.dispose();
      viewRef.current = null;
    };
    // The view lives for the lifetime of the screen; the attempt (sim) is swapped via setSim.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const simRef = useRef(sim);
  simRef.current = sim;

  // Desktop input: the mouse moves the needle centre over the pad, the wheel (or Q/E) turns the needle,
  // W/S lift and lower it, Space pulls the needle through after the exit.
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const v = viewRef.current;
    if (!v) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const hit = v.pick(x, y, input.current.c[1]);
    if (hit) input.current.c = [Math.max(-30, Math.min(30, hit[0])), input.current.c[1], Math.max(-20, Math.min(20, hit[2]))];
  };
  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.shiftKey) input.current.c = [input.current.c[0], Math.max(-2, input.current.c[1] - Math.sign(e.deltaY) * HEIGHT_STEP), input.current.c[2]];
    else input.current.theta += e.deltaY * ROT_PER_WHEEL;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      const it = input.current;
      if (e.key === 'q' || e.key === 'Q') it.theta -= ROT_PER_KEY;
      else if (e.key === 'e' || e.key === 'E') it.theta += ROT_PER_KEY;
      else if (e.key === 'w' || e.key === 'W') it.c = [it.c[0], it.c[1] + HEIGHT_STEP, it.c[2]];
      else if (e.key === 's' || e.key === 'S') it.c = [it.c[0], Math.max(-2, it.c[1] - HEIGHT_STEP), it.c[2]];
      else if (e.key === ' ') {
        if (simRef.current.pullThrough()) {
          input.current = { c: [...simRef.current.c] as Vec3, theta: START_THETA };
        }
        e.preventDefault();
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tip = sim.tip();
  const noiseLeft = Math.max(0, sim.noise.until - sim.t);
  const metrics = sim.done ? sim.metrics() : null;
  const poseJson = () => JSON.stringify({ format: 'dsim-or-poses/1', task: sim.task, params: sim.p, noise_floor_mm: sim.noise.value, events: sim.events, poses: sim.poses }, null, 1);

  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="ok-screen">
        <aside className="ok-side">
          <Panel title="OK-simulator · eerste versie">
            <p className="warn small">Geen haptiek, vereenvoudigde weefselfysica, niet gevalideerd. Desktopbediening is voor ontwikkeling en meekijken; de taken zijn bedoeld voor VR <P />.</p>
            <Segmented value={task} options={[['T0', 'T0 · punten raken'], ['T1', 'T1 · losse hechtingen']]} onChange={(t) => { setTask(t); restart(t); }} label="Taak" />
            {task === 'T0'
              ? <p className="small">Raak met de naaldpunt de gele doelen aan, één voor één, zonder in het weefsel te prikken.</p>
              : <p className="small">Zet {sim.p.t1Stitches} losse steken over de wond op de blauwe markeringen. Steek loodrecht in en <strong>draai</strong> de naald door het weefsel: schuiven rekt en scheurt het weefsel. Na de uitsteek: spatie om door te trekken; de knoop legt de simulatie zelf.</p>}
            <dl className="ok-keys small">
              <dt>Muis</dt><dd>naald bewegen over het kussen</dd>
              <dt>Wiel of Q/E</dt><dd>naald draaien (pronatie en supinatie)</dd>
              <dt>W/S of Shift+wiel</dt><dd>naald omhoog en omlaag</dd>
              <dt>Spatie</dt><dd>naald doortrekken (T1)</dd>
            </dl>
            <button className="btn" onClick={() => restart()}>Opnieuw beginnen</button>
          </Panel>
          <Panel title="Nu">
            {sim.noise.value === null
              ? <p className="ok-noise" role="status">Ruisvloermeting: leg de muis stil ({nl(noiseLeft, 1)} s)</p>
              : (
                <table className="labtable"><tbody>
                  <tr><th scope="row">Naaldpunt boven het oppervlak</th><td className="tab right strong">{nl(tip[1], 1)} mm</td></tr>
                  {task === 'T0' && <tr><th scope="row">Doel</th><td className="tab right strong">{Math.min(sim.targetIdx + 1, sim.targets.length)} van {sim.targets.length}</td></tr>}
                  {task === 'T1' && <tr><th scope="row">Steek</th><td className="tab right strong">{Math.min(sim.stitches.length + 1, sim.p.t1Stitches)} van {sim.p.t1Stitches}{sim.inTissue ? ' · in weefsel' : ''}{sim.exited ? ' · uitgestoken' : ''}</td></tr>}
                  {task === 'T1' && <tr><th scope="row">Rek van het weefsel</th><td className={`tab right strong${sim.strain > sim.p.blanchStrain ? ' warn' : ''}`}>{(sim.strain * 100).toFixed(0)} %</td></tr>}
                  <tr><th scope="row">Beeldsnelheid</th><td className="tab right">{fps.avg.toFixed(0)} fps (min {fps.min.toFixed(0)})</td></tr>
                  <tr><th scope="row">Ruisvloer</th><td className="tab right">{nl(sim.noise.value, 2)} mm</td></tr>
                  <tr><th scope="row">VR (WebXR)</th><td className="tab right">{xr === 'ja' ? 'beschikbaar (niet getest op een headset)' : xr === 'nee' ? 'niet beschikbaar in deze browser' : '…'}</td></tr>
                </tbody></table>
              )}
            <ol className="ok-events small">{sim.events.slice(-5).reverse().map((e, i) => <li key={`${e.t}-${i}`} className={`ev-${e.kind}`}>{nl(e.t, 1)} s · {e.text}</li>)}</ol>
          </Panel>
        </aside>
        <div className="ok-stage" ref={wrap}>
          <canvas ref={canvas} className="ok-canvas" onPointerMove={onMove} onWheel={onWheel} aria-label="Weefselkussen met naald en instrumenten (3D)" tabIndex={0} />
          {metrics && (
            <div className="ok-result" role="dialog" aria-label="Resultaat">
              <h2>Resultaat {sim.task}</h2>
              <table className="labtable">
                <thead><tr><th scope="col">Maat</th><th scope="col">Waarde</th><th scope="col">Doel (placeholder)</th></tr></thead>
                <tbody>{metrics.map((m) => (
                  <tr key={m.id}><th scope="row">{m.label}</th><td className="tab right strong">{m.value === null ? '–' : `${nl(m.value, m.unit === 'n' ? 0 : 1)} ${m.unit}`}</td><td className="muted small">{m.target}</td></tr>
                ))}</tbody>
              </table>
              <p className="muted small">De kernmaten van §10.5. Ze tellen pas mee in een score als een benchmark met experts en novices laat zien dat ze onderscheiden; dat onderzoek is nog niet gedaan.</p>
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
