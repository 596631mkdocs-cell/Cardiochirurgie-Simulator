import { appearance, EXAM_LABEL, EXAM_PARTS, examDuration, type DrugId, type ExamPart } from '@dsim/physio-engine';
import { MAINTENANCE, type RunnerAction, type ScenarioRunner } from '@dsim/scenario';
import { accessPlace, pumpRows, type Place } from './bedcare';
import { drugLabel, fmt } from './format';

/**
 * Round 2: the learner stands at the bed first. A schematic patient shows what anyone at the bed can see (colour,
 * breathing, restlessness, tubes, drains, urine); the physical examination is chosen part by part and costs time.
 * The drawing is generic and original; it follows the model state, it does not add information of its own.
 */
const SKIN: Record<'roze' | 'bleek' | 'grauw' | 'cyanotisch', { face: string; lips: string }> = {
  roze: { face: '#e6b49a', lips: '#c46f6a' },
  bleek: { face: '#eadfd4', lips: '#c9a3a0' },
  grauw: { face: '#b9b2a8', lips: '#8f8580' },
  cyanotisch: { face: '#bdbbd3', lips: '#5f63a3' },
};

/**
 * IC round 17.1 (L5, beslispunt 5a): where an access enters the drawn patient (adult figure coordinates; the child
 * figure is scaled). A pump line ends at the access its lumen belongs to; a drug without a free lumen has no line.
 */
const PLACE_XY: Record<Place, [number, number]> = { hals: [88, 102], borst: [104, 105], thorax: [140, 106], arm: [176, 125], lies: [200, 124], been: [330, 118] };

/** Pumps drawn on the pole; more are summarised as "+n" (a real pole holds about this many). */
const POLE_SLOTS = 6;
const PUMP_STEP = 33;
/** Short name on the pump display: the drug name up to the first space or hyphen, at most this many letters. */
const SHORT_NAME = 11;
const shortName = (label: string) => {
  const w = label.split(/[\s(-]/)[0] ?? label;
  return w.length > SHORT_NAME ? `${w.slice(0, SHORT_NAME - 1)}.` : w;
};

/**
 * One syringe pump: a body with a display, the syringe lying on top and its plunger; the line leaves on the left. The
 * name is 12 units high, so it stays readable when the drawing is scaled into the panel (tegenlezing T2).
 */
function SyringePump({ y, id, name, running }: { y: number; id: string; name: string; running: boolean }) {
  return (
    <g data-pump={id} data-state={running ? "loopt" : "stand-by"}>
      <rect x="354" y={y} width="90" height="30" rx="3" fill="#26303b" stroke="#4a5462" />
      <g className="syringe">
        <rect x="360" y={y + 3} width="52" height="7" rx="1.5" fill="#dfe6ee" stroke="#9aa6b4" strokeWidth="0.6" />
        <rect x="362" y={y + 4} width="32" height="5" fill="#f3d9a0" opacity="0.85" />
        <rect x="412" y={y + 5.5} width="14" height="2" fill="#9aa6b4" />
        <rect x="426" y={y + 3} width="3" height="7" rx="1" fill="#9aa6b4" />
      </g>
      <rect x="358" y={y + 12} width="76" height="16" rx="1.5" fill="#0d1116" />
      <text x="361" y={y + 24.5} fontSize="12" fill="#9fe8b4">{name}</text>
      <circle cx="439" cy={y + 20} r="2.4" fill={running ? '#3ddc84' : '#4a5462'} />
    </g>
  );
}

/** A volumetric pump for the maintenance fluid: the drip chamber and the pump body with its display. */
function VolumePump({ y }: { y: number }) {
  return (
    <g data-pump="onderhoud">
      <rect x="354" y={y} width="90" height="30" rx="3" fill="#26303b" stroke="#4a5462" />
      <rect x="360" y={y + 4} width="6" height="22" rx="2" fill="#9ad0ef" opacity="0.7" />
      <rect x="370" y={y + 7} width="64" height="16" rx="1.5" fill="#0d1116" />
      <text x="373" y={y + 19.5} fontSize="12" fill="#9fd3ef">Onderhoud</text>
      <circle cx="439" cy={y + 15} r="2.4" fill="#3ddc84" />
    </g>
  );
}

export function PatientFigure({ runner }: { runner: ScenarioRunner }) {
  const s = runner.snap;
  const look = appearance(s, runner.patient, runner.mp);
  const sp = s.support;
  const child = runner.patient.population !== 'volwassene' && runner.patient.population !== 'adolescent';
  const v = s.vent;
  const device = v.mode === 'spontaneous' ? v.device : 'tube';
  // Review R17.1 B7: a pump on stand-by, or waiting to be resumed, is still connected: drawn with its line, light off.
  const running = pumpRows(runner).filter((x) => x.id !== MAINTENANCE).map((x): [DrugId, boolean] => [x.id as DrugId, x.state === 'loopt']);
  const pumps = running.filter(([, on]) => on).length;
  const paused = running.length - pumps;
  const maint = runner.patient.maintenanceMlH > 0;
  const bags = runner.patient.fluids.length;
  const capacity = 30 * runner.weightKg;
  const drainFill = Math.min(1, s.drainCum / capacity);
  const urineFill = Math.min(1, s.urineCum / capacity);
  const skin = SKIN[look.skin];
  const breathS = look.breathing === 'geen' ? 0 : 60 / Math.max(4, look.rr);
  const desc = [
    look.breathing === 'beademd' ? 'Beademd via een tube.' : look.breathing === 'geen' ? 'Geen ademhaling te zien.' : `Ademt zelf${device !== 'geen' ? ` met ${device === 'neusbril' ? 'een neusbril' : device === 'masker' ? 'een zuurstofmasker' : device === 'highflow' ? 'high flow' : 'een CPAP-masker'}` : ''}${look.laboured ? ', snel en met moeite' : ''}.`,
    `Huid ${look.skin}${look.mottled ? ', gemarmerd' : ''}${look.clammy ? ', zweet' : ''}.`,
    look.agitated ? 'Onrustig.' : '',
    `Drainpot: ${look.drainRed ? 'helderrood' : 'serosanguinolent'} vocht${look.drainClotted ? ', stolsels in de slangen' : ''}.`,
    `Urinezak: ${look.lowUrine ? 'weinig, donkere urine' : 'heldere urine'}.`,
    pumps ? `${pumps} ${pumps === 1 ? 'pomp loopt' : 'pompen lopen'}.` : '',
    paused ? `${paused} ${paused === 1 ? 'pomp staat' : 'pompen staan'} op stand-by.` : '',
    sp.chestOpen ? 'Borstkas open, steriel afgedekt.' : '',
    s.ecmoFlow > 0 ? 'ECMO-canules in de lies.' : '',
    sp.iabp ? 'Ballonpomp aangesloten.' : '',
  ].filter(Boolean).join(' ');
  const scale = child ? 0.66 : 1;
  // Where the lines enter: the access of each pump's lumen (moves with the smaller child figure).
  const at = (x: number, y: number): [number, number] => (child ? [60 + x * scale, 44 + y * scale] : [x, y]);
  const placeOf = (pump: string): Place | null => {
    const key = runner.lumenOf(pump);
    const a = key ? runner.scenario.access.find((x) => x.id === key.split('/')[0]) : undefined;
    return a ? accessPlace(a.site) : null;
  };
  const point = (place: Place) => at(...PLACE_XY[place]);
  const maintPlace = placeOf(MAINTENANCE);
  // Fluid boluses run in with the maintenance infusion (or, without one, the first access with a lumen).
  const firstLumen = runner.scenario.access.find((a) => a.lumens.length);
  const bagPlace: Place = maintPlace ?? (firstLumen ? accessPlace(firstLumen.site) : 'arm');
  const [nx, ny] = point(bagPlace);
  // Every access with a lumen in use gets a hub where its lines enter.
  const hubs = [...new Set([...running.map(([drug]) => placeOf(drug)), maint ? maintPlace : null].filter((x): x is Place => x !== null))];
  const [dx, dy] = at(168, 128);
  const [ux, uy] = at(200, 126);
  const shown = running.slice(0, POLE_SLOTS);
  const slots = shown.length + (maint ? 1 : 0);
  const yOf = (k: number) => 8 + k * PUMP_STEP;
  return (
    <svg className="pt-figure" viewBox="0 0 460 256" role="img" aria-labelledby="ptfig-t ptfig-d"
      data-skin={look.skin} data-breathing={look.breathing} data-agitated={look.agitated ? 'ja' : 'nee'}>
      <title id="ptfig-t">Schematische weergave van de patiënt aan bed</title>
      <desc id="ptfig-d">{desc}</desc>
      <defs>
        <pattern id="mottle" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="2" fill="#8f7f86" opacity="0.45" />
          <circle cx="6" cy="6" r="1.6" fill="#8f7f86" opacity="0.35" />
        </pattern>
      </defs>
      {/* floor, bed frame with wheels, mattress */}
      <line x1="0" y1="242" x2="460" y2="242" stroke="#2a313b" strokeWidth="2" />
      <rect x="22" y="148" width="330" height="12" rx="4" fill="#3a4350" />
      <rect x="34" y="160" width="6" height="74" fill="#3a4350" />
      <rect x="334" y="160" width="6" height="74" fill="#3a4350" />
      <circle cx="37" cy="237" r="5" fill="#2a313b" /><circle cx="337" cy="237" r="5" fill="#2a313b" />
      <rect x="22" y="130" width="330" height="20" rx="6" fill="#56606e" />
      {/* infusion pole with its base; syringe pumps from the top, the maintenance pump below them */}
      <rect x="447" y="4" width="4" height="232" fill="#3a4350" />
      <path d="M433 240 h26" stroke="#3a4350" strokeWidth="4" />
      {Array.from({ length: Math.min(bags, 3) }, (_, k) => (
        <g key={`bag${k}`} data-bag="vocht">
          <path d={`M${330 - k * 18} 4 h14 v20 q-7 6 -14 0 z`} fill="#bfe1f5" opacity="0.75" stroke="#7fb3d1" />
          <path d={`M${337 - k * 18} 28 C ${330 - k * 18} 60, 170 60, ${nx} ${ny}`} stroke="#9ad0ef" strokeWidth="1" fill="none" opacity="0.8" />
        </g>
      ))}
      {/* the lines: from every pump to the access its lumen belongs to (none without a free lumen) */}
      {shown.map(([drug], k) => {
        const place = placeOf(drug);
        if (!place) return null;
        const [px, py] = point(place);
        return <path key={`l${drug}`} data-line={drug} data-to={place} d={`M354 ${yOf(k) + 20} C 300 ${yOf(k) + 20}, 170 52, ${px} ${py}`} stroke="#d9c27a" strokeWidth="1.2" fill="none" opacity="0.9" />;
      })}
      {maint && maintPlace && (() => {
        const [px, py] = point(maintPlace);
        return <path data-line="onderhoud" data-to={maintPlace} d={`M354 ${yOf(shown.length) + 15} C 300 ${yOf(shown.length) + 15}, 170 60, ${px} ${py}`} stroke="#9ad0ef" strokeWidth="1.2" fill="none" opacity="0.9" />;
      })()}
      {hubs.map((h) => {
        const [hx, hy] = point(h);
        return <rect key={`hub${h}`} data-access-place={h} x={hx - 4} y={hy - 3} width="8" height="6" rx="1.5" fill="#d9c27a" />;
      })}
      {shown.map(([drug, on], k) => <SyringePump key={drug} y={yOf(k)} id={drug} name={shortName(drugLabel(drug))} running={on} />)}
      {maint && <VolumePump y={yOf(shown.length)} />}
      {running.length > POLE_SLOTS && <text x="399" y={yOf(slots) + 12} textAnchor="middle" fontSize="9" fill="#8a94a2">+{running.length - POLE_SLOTS} pompen</text>}
      <g transform={`translate(${child ? 60 : 0} ${child ? 44 : 0}) scale(${scale})`}>
        <g className={look.agitated ? 'restless' : undefined}>
          {/* pillow, legs under the blanket */}
          <ellipse cx="70" cy="122" rx="40" ry="10" fill="#c9ced6" />
          <rect x="196" y="106" width="150" height="26" rx="12" fill="#5d7a99" />
          {/* torso with breathing chest */}
          <rect x="88" y="104" width="118" height="26" rx="12" fill="#cfd6df" />
          <g className="chest" style={{ animationDuration: breathS ? `${breathS}s` : undefined, animationPlayState: breathS ? 'running' : 'paused' }}>
            <ellipse cx="140" cy="106" rx="42" ry="7" fill="#d8dee6" />
          </g>
          {/* the sternotomy wound: a dressing over the chest, or the open chest covered sterile */}
          {sp.chestOpen
            ? <rect x="112" y="98" width="56" height="12" rx="3" fill="#e9f2f7" stroke="#8ab0c8" />
            : <rect x="118" y="100" width="40" height="5" rx="2" fill="#f4f6f8" stroke="#b9c3cf" strokeWidth="0.8" />}
          {/* arm and hand */}
          <rect x="110" y="122" width="92" height="8" rx="4" fill="#cfd6df" />
          <ellipse cx="206" cy="126" rx="8" ry="5" fill={skin.face} />
          {look.mottled && <ellipse cx="206" cy="126" rx="8" ry="5" fill="url(#mottle)" />}
          {/* head */}
          <circle cx="70" cy="102" r="20" fill={skin.face} />
          {look.mottled && <circle cx="70" cy="102" r="20" fill="url(#mottle)" />}
          <path d="M62 100 q4 2 8 0" stroke="#5a4a44" strokeWidth="1.5" fill="none" />
          <path d="M60 112 q3 2 6 0" stroke={skin.lips} strokeWidth="2.5" fill="none" />
          {look.clammy && (
            <g fill="#bfe3ff" opacity="0.9">
              <circle cx="80" cy="92" r="1.6" /><circle cx="86" cy="96" r="1.3" /><circle cx="77" cy="98" r="1.2" />
            </g>
          )}
          {/* airway: tube and ventilator hose, or the oxygen device */}
          {device === 'tube' && <path d="M58 111 C 40 110, 30 90, 34 60 L 34 40" stroke="#8fb7d6" strokeWidth="5" fill="none" />}
          {device === 'neusbril' && <path d="M58 106 C 48 108, 44 96, 52 88 C 60 82, 82 86, 90 96" stroke="#9ad0ef" strokeWidth="2" fill="none" />}
          {device === 'highflow' && <path d="M58 106 C 44 110, 36 92, 40 70 L 40 40" stroke="#9ad0ef" strokeWidth="4" fill="none" />}
          {(device === 'masker' || device === 'cpap') && <path d="M54 102 l10 -2 l2 14 l-12 2 z" fill="#bfe1f5" opacity="0.8" stroke="#7fb3d1" />}
          {device === 'cpap' && <path d="M58 116 C 44 124, 30 100, 34 70 L 34 40" stroke="#9ad0ef" strokeWidth="5" fill="none" />}
          {/* pacing wires from the chest to the box on the blanket */}
          {sp.wires && (
            <g>
              <path d="M150 112 C 176 100, 204 94, 226 92" stroke="#c0c6ce" strokeWidth="1" fill="none" />
              <rect x="226" y="84" width="22" height="14" rx="2" fill="#26303b" stroke="#6b7684" />
              <circle cx="242" cy="91" r="2" fill={sp.pacing.mode !== 'uit' ? '#f2c744' : '#4a5462'} className={sp.pacing.mode !== 'uit' ? 'blink' : undefined} />
            </g>
          )}
          {/* ECMO cannulas from the groin */}
          {s.ecmoFlow > 0 && <path d="M200 124 C 220 170, 250 170, 262 180" stroke="#8b1d1d" strokeWidth="4" fill="none" />}
        </g>
      </g>
      {/* chest drain from below the sternum down to the drain unit on the floor (collection chamber with its level) */}
      <path d={`M${dx} ${dy} C ${dx + 4} 165, 196 172, 200 186`} stroke={look.drainRed ? '#b3261e' : '#d38b7d'} strokeWidth="3" fill="none" strokeDasharray={look.drainClotted ? '6 3' : undefined} />
      <rect x="180" y="186" width="52" height="50" rx="4" fill="#1d2630" stroke="#6b7684" />
      <line x1="206" y1="188" x2="206" y2="234" stroke="#3a4350" />
      <line x1="219" y1="188" x2="219" y2="234" stroke="#3a4350" />
      <rect x="182" y={188 + 46 * (1 - drainFill)} width="23" height={46 * drainFill} fill={look.drainRed ? '#b3261e' : '#d38b7d'} />
      <rect x="221" y="212" width="9" height="22" fill="#4a6a8a" opacity="0.7" />
      {/* urinary catheter from under the blanket to the bag on the bed frame */}
      <path d={`M${ux} ${uy} C ${ux + 30} 150, 290 150, 298 166`} stroke="#c9b25a" strokeWidth="1.5" fill="none" />
      <path d="M286 166 h24 v34 q-12 10 -24 0 z" fill="#1d2630" stroke="#6b7684" />
      <rect x="288" y={168 + 30 * (1 - urineFill)} width="20" height={30 * urineFill} fill={look.lowUrine ? '#c98a2c' : '#e8d36a'} />
      {s.ecmoFlow > 0 && <rect x="250" y="190" width="30" height="46" rx="4" fill="#26303b" stroke="#8b1d1d" />}
      {sp.iabp && <rect x="320" y="190" width="30" height="46" rx="4" fill="#26303b" stroke="#6fb3ff" />}
      {/* ventilator: a box with its screen at the head of the bed */}
      {v.mode === 'mechanical' && (
        <g>
          <rect x="14" y="10" width="44" height="30" rx="3" fill="#26303b" stroke="#6b7684" />
          <rect x="18" y="14" width="36" height="16" rx="1.5" fill="#0d1116" />
          <path d="M20 26 h6 l3 -8 h10 l2 8 h11" stroke="#d5dbe3" strokeWidth="1" fill="none" />
        </g>
      )}
      <g className="fig-label" fontSize="9" fill="#8a94a2">
        {v.mode === 'mechanical' && <text x="62" y="22">beademing</text>}
        {(running.length > 0 || maint) && <text x="399" y={yOf(slots) + (running.length > POLE_SLOTS ? 24 : 10)} textAnchor="middle">pompen</text>}
        <text x="206" y="249" textAnchor="middle">thoraxdrain</text>
        <text x="298" y="214" textAnchor="middle">urine</text>
        {sp.wires && <text x={at(237, 0)[0]} y={at(0, 80)[1]} textAnchor="middle">pacemaker</text>}
      </g>
    </svg>
  );
}

/** One tile of the examination: busy while the examiner is at it. */
function ExamButton({ runner, part, onAct, disabled }: { runner: ScenarioRunner; part: ExamPart; onAct: (a: RunnerAction) => void; disabled: boolean }) {
  const busy = runner.labsPending.some((l) => l.test === 'exam' && l.part === part);
  return (
    <button className={`btn exam-btn${busy ? ' busy' : ''}`} onClick={() => onAct({ type: 'exam', part })} disabled={disabled || busy} aria-busy={busy}>
      <span>{EXAM_LABEL[part]}</span>
      <span className="muted small">{busy ? 'bezig…' : `${fmt(examDuration(part, runner.mp))} s`}</span>
    </button>
  );
}

export function BedsideView({ runner, onAct, ended }: { runner: ScenarioRunner; onAct: (a: RunnerAction) => void; ended: boolean }) {
  const findings = runner.labs.filter((l) => l.test === 'exam' && l.part).slice().reverse();
  const timelineIds = new Set(runner.scenario.timeline.map((t) => t.id));
  const lastMsg = [...runner.log].reverse().find((l) => l.kind === 'gebeurtenis' && l.ref !== undefined && timelineIds.has(l.ref));
  return (
    <section className="bedview" aria-label="Aan bed">
      <div className="bed-head">
        <span className="muted small">Kijk eerst naar de patiënt: wat zie, voel en hoor je?</span>
      </div>
      <PatientFigure runner={runner} />
      {lastMsg && <p className="bed-msg small"><span className="tab muted">{runner.clock(lastMsg.t)}</span> {lastMsg.text}</p>}
      <div className="exam-grid" role="group" aria-label="Lichamelijk onderzoek">
        {EXAM_PARTS.map((part) => <ExamButton key={part} runner={runner} part={part} onAct={onAct} disabled={ended} />)}
      </div>
      <ol className="findings" aria-label="Bevindingen">
        {findings.length === 0 && <li className="muted small">Nog geen onderzoek gedaan.</li>}
        {findings.map((l) => (
          <li key={l.id}>
            <span className="tab muted">{runner.clock(l.sampledAt)}</span> <strong>{EXAM_LABEL[l.part as ExamPart]}</strong>: {l.text.join(' ')}
          </li>
        ))}
      </ol>
    </section>
  );
}
