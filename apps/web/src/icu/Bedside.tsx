import { appearance, EXAM_LABEL, EXAM_PARTS, examDuration, type ExamPart } from '@dsim/physio-engine';
import type { RunnerAction, ScenarioRunner } from '@dsim/scenario';
import { fmt } from './format';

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

export function PatientFigure({ runner }: { runner: ScenarioRunner }) {
  const s = runner.snap;
  const look = appearance(s, runner.patient, runner.mp);
  const sp = s.support;
  const child = runner.patient.population !== 'volwassene' && runner.patient.population !== 'adolescent';
  const v = s.vent;
  const device = v.mode === 'spontaneous' ? v.device : 'tube';
  const pumps = Object.entries(s.infusions).filter(([drug, dose]) => drug !== 'ino' && (dose ?? 0) > 0).length;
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
    sp.chestOpen ? 'Borstkas open, steriel afgedekt.' : '',
    s.ecmoFlow > 0 ? 'ECMO-canules in de lies.' : '',
    sp.iabp ? 'Ballonpomp aangesloten.' : '',
  ].filter(Boolean).join(' ');
  const scale = child ? 0.66 : 1;
  return (
    <svg className="pt-figure" viewBox="0 0 420 230" role="img" aria-labelledby="ptfig-t ptfig-d"
      data-skin={look.skin} data-breathing={look.breathing} data-agitated={look.agitated ? 'ja' : 'nee'}>
      <title id="ptfig-t">Schematische weergave van de patiënt aan bed</title>
      <desc id="ptfig-d">{desc}</desc>
      <defs>
        <pattern id="mottle" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="2" fill="#8f7f86" opacity="0.45" />
          <circle cx="6" cy="6" r="1.6" fill="#8f7f86" opacity="0.35" />
        </pattern>
      </defs>
      {/* floor, bed frame and mattress */}
      <line x1="0" y1="222" x2="420" y2="222" stroke="#2a313b" strokeWidth="2" />
      <rect x="22" y="148" width="330" height="12" rx="4" fill="#3a4350" />
      <rect x="30" y="160" width="6" height="58" fill="#3a4350" />
      <rect x="338" y="160" width="6" height="58" fill="#3a4350" />
      <rect x="22" y="130" width="330" height="20" rx="6" fill="#56606e" />
      {/* infusion pumps on a pole */}
      <rect x="392" y="14" width="4" height="208" fill="#3a4350" />
      {Array.from({ length: Math.min(pumps, 8) }, (_, k) => (
        <g key={k}>
          <rect x="372" y={18 + k * 15} width="24" height="12" rx="2" fill="#26303b" stroke="#4a5462" />
          <circle cx="391" cy={24 + k * 15} r="2" fill="#3ddc84" />
        </g>
      ))}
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
          {sp.chestOpen && <rect x="112" y="98" width="56" height="12" rx="3" fill="#e9f2f7" stroke="#8ab0c8" />}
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
          {device === 'tube' && <path d="M58 111 C 40 110, 30 90, 34 60 L 34 30" stroke="#8fb7d6" strokeWidth="5" fill="none" />}
          {device === 'neusbril' && <path d="M58 106 C 48 108, 44 96, 52 88 C 60 82, 82 86, 90 96" stroke="#9ad0ef" strokeWidth="2" fill="none" />}
          {device === 'highflow' && <path d="M58 106 C 44 110, 36 92, 40 70 L 40 40" stroke="#9ad0ef" strokeWidth="4" fill="none" />}
          {(device === 'masker' || device === 'cpap') && <path d="M54 102 l10 -2 l2 14 l-12 2 z" fill="#bfe1f5" opacity="0.8" stroke="#7fb3d1" />}
          {device === 'cpap' && <path d="M58 116 C 44 124, 30 100, 34 70 L 34 40" stroke="#9ad0ef" strokeWidth="5" fill="none" />}
          {/* central line in the neck */}
          <path d="M88 102 C 140 40, 300 20, 372 30" stroke="#d9c27a" strokeWidth="1.5" fill="none" opacity={pumps ? 1 : 0.35} />
          {/* pacing wires and box */}
          {sp.wires && (
            <g>
              <path d="M160 110 C 180 96, 200 92, 226 90" stroke="#c0c6ce" strokeWidth="1" fill="none" />
              <rect x="226" y="82" width="22" height="14" rx="2" fill="#26303b" stroke="#6b7684" />
              <circle cx="242" cy="89" r="2" fill={sp.pacing.mode !== 'uit' ? '#f2c744' : '#4a5462'} className={sp.pacing.mode !== 'uit' ? 'blink' : undefined} />
            </g>
          )}
          {/* ECMO cannulas from the groin */}
          {s.ecmoFlow > 0 && <path d="M200 124 C 220 170, 250 170, 262 180" stroke="#8b1d1d" strokeWidth="4" fill="none" />}
        </g>
      </g>
      {/* chest drains down to the drain container under the bed */}
      <path d={child ? 'M160 131 C 170 160, 190 170, 200 178' : 'M170 128 C 175 160, 190 170, 200 178'} stroke={look.drainRed ? '#b3261e' : '#d38b7d'} strokeWidth="3" fill="none" strokeDasharray={look.drainClotted ? '6 3' : undefined} />
      <rect x="186" y="176" width="44" height="42" rx="4" fill="#1d2630" stroke="#6b7684" />
      <rect x="188" y={178 + 38 * (1 - drainFill)} width="40" height={38 * drainFill} fill={look.drainRed ? '#b3261e' : '#d38b7d'} />
      {/* urine bag hanging from the bed frame */}
      <path d="M300 150 L 300 166" stroke="#6b7684" strokeWidth="1.5" />
      <path d="M288 166 h24 v34 q-12 10 -24 0 z" fill="#1d2630" stroke="#6b7684" />
      <rect x="290" y={168 + 30 * (1 - urineFill)} width="20" height={30 * urineFill} fill={look.lowUrine ? '#c98a2c' : '#e8d36a'} />
      {s.ecmoFlow > 0 && <rect x="252" y="176" width="30" height="42" rx="4" fill="#26303b" stroke="#8b1d1d" />}
      {sp.iabp && <rect x="318" y="176" width="30" height="42" rx="4" fill="#26303b" stroke="#6fb3ff" />}
      {/* ventilator */}
      {v.mode === 'mechanical' && <rect x="18" y="6" width="34" height="26" rx="3" fill="#26303b" stroke="#6b7684" />}
      <g className="fig-label" fontSize="9" fill="#8a94a2">
        {v.mode === 'mechanical' && <text x="56" y="22">beademing</text>}
        {pumps > 0 && <text x="368" y={30 + Math.min(pumps, 8) * 15} textAnchor="end">pompen</text>}
        <text x="208" y="227" textAnchor="middle">drains</text>
        <text x="300" y="214" textAnchor="middle">urine</text>
        {sp.wires && <text x="237" y="78" textAnchor="middle">pacemaker</text>}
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
  const p = runner.scenario.patient;
  const findings = runner.labs.filter((l) => l.test === 'exam' && l.part).slice().reverse();
  const timelineIds = new Set(runner.scenario.timeline.map((t) => t.id));
  const lastMsg = [...runner.log].reverse().find((l) => l.kind === 'gebeurtenis' && l.ref !== undefined && timelineIds.has(l.ref));
  return (
    <section className="bedview" aria-label="Aan bed">
      <div className="bed-head">
        <strong>Aan bed · {p.bed}</strong>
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
