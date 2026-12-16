import { useMemo } from 'react';
import type { CxrScene, LabResult } from '@dsim/physio-engine';
import { dddPacesAtLowerRate, ECG_LEADS, ECG_MIN_GAP_S, ecg12, ecgComplexGapS, ecgParamsProblem, ECG12_FS_HZ, ECG12_STRIP_S, type Ecg12, type EcgLead, type EcgParams } from '@dsim/physio-engine';
import type { Rhythm } from '../monitor/signals';

/*
 * Round 3: results as data. Round 17.3a: the ECG result is a 12-lead ECG drawn from what the result stored (rhythm,
 * rate, pacing, compressions, ischaemia) and the register (`ecg.*`, case properties included), by the engine's 12-lead
 * model (ecg12). The rhythm strip is lead II of that same ECG. The chest X-ray is a schematic picture of the stored
 * scene. Neither image carries a caption that names a finding: reading them is the learner's job.
 */

// Paper conventions of a printed ECG (display only).
const MM_PER_S = 25;
const MM_PER_MV = 10;
const CAL_MM = 8;
const STRIP_W = CAL_MM + ECG12_STRIP_S * MM_PER_S;
/** 3×4 layout: four columns of 2.5 s, three rows; each row this high, its baseline this far from the top (mm). */
const SHEET_COLS: EcgLead[][] = [['I', 'II', 'III'], ['aVR', 'aVL', 'aVF'], ['V1', 'V2', 'V3'], ['V4', 'V5', 'V6']];
const COL_S = ECG12_STRIP_S / SHEET_COLS.length;
/** Smallest room above and below a baseline (mm); the sheet grows when a lead needs more (review R17.3a, B2). */
const MIN_UP_MM = 14;
const MIN_DOWN_MM = 10;
/** Margin kept free beyond the largest and smallest sample (mm). */
const MARGIN_MM = 1;
/** Review R17.3a (B3): every sample is drawn (500 points per second); a 3 ms pacing spike is one or two samples. */
const DRAW_STEP = 1;

function gridPath(step: number, w: number, h: number): string {
  const d: string[] = [];
  for (let x = 0; x <= w + 0.01; x += step) d.push(`M${x.toFixed(1)} 0V${h}`);
  for (let y = 0; y <= h + 0.01; y += step) d.push(`M0 ${y.toFixed(1)}H${w}`);
  return d.join('');
}
const calPath = (base: number) => `M0 ${base}H2V${base - MM_PER_MV}H7V${base}H${CAL_MM}`;

// Review R17.3a (B1): the monitor and the printed ECG both draw the atrial rate of the model (the sinus node rate stored
// with the result), also in JET. The earlier drawing convention (0.7 × the junctional rate) made the two disagree with
// the stored result.

/** The 12-lead ECG of a stored result (signals computed when shown, never stored). */
export function ecgSheetData(ecg: NonNullable<LabResult['ecg']>, params: EcgParams, seed: number): Ecg12 & { pInT: boolean; pLocked?: boolean } {
  const e = ecg12(ecg, params, seed);
  return { fs: e.fs, leads: e.leads, pInT: e.schedule.pInT, pLocked: e.schedule.pLocked };
}

/** The rhythm strip: lead II of the 12-lead ECG, 10 s, as samples (mV every dt seconds). */
export function stripSamples(ecg: NonNullable<LabResult['ecg']>, params: EcgParams, seed: number): { dt: number; v: number[] } {
  return { dt: 1 / ECG12_FS_HZ, v: Array.from(ecgSheetData(ecg, params, seed).leads.II) };
}

/** Review R17.3a (B2): no clipping. A drawn point is `base − mV × 10 mm`, the same on every row and on the strip. */
function tracePath(v: Float64Array, i0: number, i1: number, x0: number, base: number): string {
  const pts: string[] = [];
  for (let i = i0; i < i1; i += DRAW_STEP) pts.push(`${(x0 + ((i - i0) / ECG12_FS_HZ) * MM_PER_S).toFixed(2)} ${(base - (v[i] as number) * MM_PER_MV).toFixed(2)}`);
  return `M${pts.join('L')}`;
}

export interface SheetLayout {
  /** Room above and below a baseline (mm), the same for every row and for the strip. */
  up: number;
  down: number;
  rowH: number;
  stripH: number;
  /** y of the strip baseline and the height of the whole sheet (mm). */
  stripBase: number;
  height: number;
}

/** The sheet is as high as the samples need at 10 mm/mV: nothing is cut off or flattened. */
export function sheetLayout(e: Ecg12): SheetLayout {
  let lo = 0;
  let hi = 0;
  for (const lead of ECG_LEADS) for (const x of e.leads[lead]) { if (x < lo) lo = x; if (x > hi) hi = x; }
  const up = Math.max(MIN_UP_MM, Math.ceil(hi * MM_PER_MV) + MARGIN_MM);
  const down = Math.max(MIN_DOWN_MM, Math.ceil(-lo * MM_PER_MV) + MARGIN_MM);
  const rowH = up + down;
  const rows = SHEET_COLS[0]!.length;
  return { up, down, rowH, stripH: rowH, stripBase: rows * rowH + up, height: rows * rowH + rowH };
}

/** What the sheet draws, as paths: per lead of the 3×4 layout (2.5 s each) and the 10 s rhythm strip II. */
export function sheetPaths(e: Ecg12): { leads: { lead: EcgLead; x: number; y: number; d: string }[]; strip: string; layout: SheetLayout } {
  const layout = sheetLayout(e);
  const per = Math.round(COL_S * ECG12_FS_HZ);
  const leads = SHEET_COLS.flatMap((col, c) => col.map((lead, r) => {
    const base = r * layout.rowH + layout.up;
    return { lead, x: CAL_MM + c * COL_S * MM_PER_S, y: base, d: tracePath(e.leads[lead], c * per, (c + 1) * per, CAL_MM + c * COL_S * MM_PER_S, base) };
  }));
  return { leads, strip: tracePath(e.leads.II, 0, e.leads.II.length, CAL_MM, layout.stripBase), layout };
}

/**
 * The printed 12-lead ECG: 3×4 (I–III, aVR–aVF, V1–V3, V4–V6, 2.5 s each) and a 10 s rhythm strip of lead II,
 * 25 mm/s, 10 mm/mV, with a calibration pulse on every row.
 */
export function EcgSheet({ ecg, params, seed, large }: { ecg: NonNullable<LabResult['ecg']>; params: EcgParams; seed: number; large?: boolean }) {
  const { paths: p, pInT, pLocked, problem } = useMemo(() => {
    // Review R17.3a (B4): a combination of register values that cannot be drawn gives a message, not an exception.
    try {
      const e = ecgSheetData(ecg, params, seed);
      return { paths: sheetPaths(e), pInT: e.pInT, pLocked: e.pLocked === true, problem: null as string | null };
    } catch (err) {
      return { paths: null, pInT: false, pLocked: false, problem: ecgParamsProblem(params) ?? `Dit ECG kon niet getekend worden (${err instanceof Error ? err.message : 'onbekende fout'}).` };
    }
  }, [ecg, params, seed]);
  // Tegenlezing 17.3a (T4): pacing switched on without paced beats in the model draws no spikes; say so.
  const pacingSilent = ecg.pacing !== 'uit' && !ecg.paced;
  const gap = ecgComplexGapS(ecg, params);
  const overlap = gap !== null && gap < ECG_MIN_GAP_S;
  const rows = SHEET_COLS[0]!.length;
  const height = p?.layout.height ?? 0;
  const gridMinor = useMemo(() => gridPath(1, STRIP_W, height), [height]);
  const gridMajor = useMemo(() => gridPath(5, STRIP_W, height), [height]);
  if (!p) return <p className="muted small" role="note" data-testid="ecg12-onverenigbaar">{problem}</p>;
  const { up, rowH, stripBase } = p.layout;
  return (
    <>
    <svg className={`ecg-strip ecg12${large ? ' large' : ''}`} data-testid="ecg12" viewBox={`0 0 ${STRIP_W} ${height}`} role="img" aria-label="Twaalfkanaals-ECG: 3 × 4 afleidingen van 2,5 seconden en een ritmestrook afleiding II van 10 seconden, 25 mm per seconde, 10 mm per millivolt">
      <rect width={STRIP_W} height={height} className="paper" />
      {large && <path d={gridMinor} className="grid-minor" />}
      <path d={gridMajor} className="grid-major" />
      {Array.from({ length: rows }, (_, r) => <path key={r} d={calPath(r * rowH + up)} className="trace" />)}
      <path d={calPath(stripBase)} className="trace" />
      {p.leads.map((l) => (
        <g key={l.lead} data-lead={l.lead}>
          <path d={l.d} className="trace" />
          <text x={l.x + 1} y={l.y - up + 4} className="lead">{l.lead}</text>
        </g>
      ))}
      <g data-lead="II-ritme">
        <path d={p.strip} className="trace" />
        <text x={CAL_MM + 1} y={rows * rowH + 4} className="lead">II</text>
      </g>
      <text x={STRIP_W - 2} y={height - 1.5} className="scale" textAnchor="end">25 mm/s · 10 mm/mV</text>
    </svg>
    {pInT && <p className="muted small" data-testid="ecg12-p-in-t">{ECG12_P_IN_T_NOTE}</p>}
    {pLocked && <p className="muted small" data-testid="ecg12-p-locked">{ECG12_LOCKED_NOTE}</p>}
    {overlap && <p className="muted small" data-testid="ecg12-overlap">{ECG12_OVERLAP_NOTE}</p>}
    {pacingSilent && <p className="muted small" data-testid="ecg12-pacing">{ECG12_PACING_NOTE}</p>}
    </>
  );
}

/** Round 17.3a (A14): what the 12-lead ECG does not model, and a coupling the drawing cannot show. */
export const ECG12_NOTE = 'Twaalf afleidingen getekend uit de modeltoestand (één hartvector), geen echte registratie. Niet gemodelleerd: het QT-interval (alleen een tekenconventie), elektrolyten, voltages en lichaamsbouw, en regionale ischemie (ST volgt één ischemiegetal, overal hetzelfde patroon).';
export const ECG12_LOCKED_NOTE = 'Boezems en kamers lopen hier los van elkaar, maar hun frequenties staan nu bijna in een vaste verhouding: op deze strook lijkt de P-top op zijn plek te blijven. Een later ECG of een langere strook laat de dissociatie zien.';
export const ECG12_PACING_NOTE = 'De pacemaker staat aan, maar het model heeft nu geen gepacete slagen: er zijn geen spikes getekend. Of de pacemaker hier geremd wordt of niet vangt, laat dit ECG niet zien.';
/** Review R17.3a (B6): at a fast rate the complexes run into each other; width, spikes and ST can no longer be read. */
export const ECG12_OVERLAP_NOTE = 'Bij deze frequentie lopen complex en T-top in elkaar over: de breedte van het complex, de pacemakerspikes en het ST-segment zijn op dit ECG niet betrouwbaar af te lezen.';
export const ECG12_P_IN_T_NOTE = 'Bij deze frequentie valt de P-top in de T-top: hoe P-top en complex op elkaar volgen, is op dit ECG niet te zien.';

/**
 * Round 6b-A.2 (review B2): what the strip of a DDD block does not show by itself; the learner reads it from the report.
 */
export function stripNote(ecg: NonNullable<LabResult['ecg']>): string | null {
  if (dddPacesAtLowerRate(ecg.pacingBlock, ecg.hr, ecg.atrialRate)) return 'Bij 2:1 met pacing op de ondergrens tekent de strook de P-toppen op de boezemfrequentie en de gepacete complexen op de ondergrens; hoe P-top en complex dan in werkelijkheid op elkaar volgen, is niet gemodelleerd.';
  if (ecg.pacingBlock === '2:1') return 'Bij 2:1 kan de niet-gevolgde P-top in of vlak na de T-top vallen; de boezemfrequentie staat in het verslag.';
  if (ecg.pacingBlock === 'wenckebach') return 'Pacemaker-Wenckebach is als gemiddelde gemodelleerd: de strook tekent geen langer wordende AV-tijd met wegvallende slag; de boezemfrequentie staat in het verslag.';
  return null;
}

const RIBS = [0, 1, 2, 3, 4, 5, 6, 7];
const WIRES = [74, 98, 122, 150, 178, 206];
const KERLEY = [222, 229, 236, 243];

/**
 * Schematic supine AP chest X-ray of the stored scene: the patient's right is on the left of the image. Devices
 * follow what is really in the patient; lung findings follow the model state at the moment of the image.
 */
export function CxrImage({ scene, uid, large }: { scene: CxrScene; uid: string; large?: boolean }) {
  const heartScale = (scene.child ? 1.15 : 1) * (scene.widened ? 1.22 : 1);
  const right = scene.side === 'rechts';
  const blur = `${uid}-blur`;
  const soft = `${uid}-soft`;
  const hilum = `${uid}-hilum`;
  const body = `${uid}-body`;
  return (
    <svg className={`cxr${large ? ' large' : ''}`} viewBox="0 0 300 320" role="img" aria-label="Schematische thoraxfoto, voor-achterwaarts, liggend">
      <defs>
        <filter id={blur} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={soft} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.2" /></filter>
        <radialGradient id={hilum}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={body} cx="0.5" cy="0.45" r="0.7">
          <stop offset="0" stopColor="#4a4a4a" />
          <stop offset="1" stopColor="#262626" />
        </radialGradient>
      </defs>
      <rect width="300" height="320" fill="#070707" />
      {/* Soft tissue, neck and shoulders. */}
      <path d="M120 0H180V34C220 38 262 44 288 62L296 320H4L12 62C38 44 80 38 120 34Z" fill={`url(#${body})`} />
      {/* Lungs (air). */}
      <g filter={`url(#${soft})`}>
        <path d="M96 52C70 56 52 82 48 132C44 186 46 236 52 270Q92 252 136 246L138 150C138 100 128 60 96 52Z" fill="#0b0b0b" />
        <path d="M204 52C230 56 248 82 252 132C256 186 254 240 248 280Q212 262 170 256L162 150C162 100 172 60 204 52Z" fill="#0b0b0b" />
      </g>
      {/* Vascular markings from the hila. */}
      <g stroke="#fff" strokeOpacity="0.14" strokeWidth="1.1" fill="none" strokeLinecap="round">
        <path d="M128 150C110 135 92 120 74 100M128 152C108 160 88 170 66 186M130 156C116 180 104 205 92 228M126 146C114 120 106 98 100 78" />
        <path d="M172 154C190 138 208 122 226 102M172 156C192 164 212 174 234 190M170 160C184 184 196 208 208 232M174 150C186 124 194 102 200 82" />
      </g>
      {/* Ribs and clavicles. */}
      <g stroke="#fff" strokeOpacity="0.13" strokeWidth="3.2" fill="none" strokeLinecap="round">
        {RIBS.map((i) => {
          const y = 66 + i * 24;
          return <path key={i} d={`M140 ${y}C112 ${y - 12} 74 ${y - 6} 50 ${y + 16}M160 ${y}C188 ${y - 12} 226 ${y - 6} 250 ${y + 16}`} />;
        })}
      </g>
      <g stroke="#ddd" strokeOpacity="0.45" strokeWidth="6" fill="none" strokeLinecap="round">
        <path d="M140 56C114 50 84 46 54 52" />
        <path d="M160 56C186 50 216 46 246 52" />
      </g>
      {/* Spine behind the mediastinum. */}
      <g fill="#fff" fillOpacity="0.08">
        {Array.from({ length: 20 }, (_, i) => <rect key={i} x="142" y={30 + i * 14} width="16" height="11" rx="2" />)}
      </g>
      {/* Trachea and main bronchi (air). */}
      <path d="M150 0V118M150 118L132 140M150 118L168 140" stroke="#121212" strokeWidth="7" strokeLinecap="round" fill="none" />
      {/* Gastric bubble under the left hemidiaphragm. */}
      <ellipse cx="216" cy="292" rx="16" ry="9" fill="#0c0c0c" />
      {/* Mediastinum and heart. */}
      {/* One outline: superior vena cava and right atrium (image left); aortic knob, pulmonary trunk and left ventricle (image right). */}
      <g transform={`translate(150 0) scale(${heartScale} 1) translate(-150 0)`} filter={`url(#${soft})`}>
        <path
          d="M137 34C135 66 131 98 129 126C119 150 115 192 121 228C125 246 141 254 162 256C192 258 214 250 216 230C218 200 205 167 186 142C183 134 187 124 185 114C184 106 188 98 183 90C177 78 169 60 164 34Z"
          fill="#a9a9a9"
          fillOpacity="0.8"
        />
      </g>
      {/* Lung findings. */}
      {scene.atelectasis && (
        <g filter={`url(#${blur})`} fill="#fff">
          {right ? <path d="M52 214Q92 238 134 246L122 204Q86 196 52 214Z" fillOpacity="0.5" /> : <path d="M166 190L234 266L174 256Z" fillOpacity="0.42" />}
        </g>
      )}
      {scene.effusion && (
        <g filter={`url(#${soft})`} fill="#fff" fillOpacity="0.5">
          {right ? <path d="M72 264Q54 256 48 232L46 278Z" /> : <path d="M228 274Q246 264 252 238L254 286Z" />}
        </g>
      )}
      {scene.congestion && (
        <>
          <ellipse cx="124" cy="152" rx="48" ry="40" fill={`url(#${hilum})`} />
          <ellipse cx="176" cy="156" rx="48" ry="40" fill={`url(#${hilum})`} />
          <g stroke="#fff" strokeOpacity="0.4" strokeWidth="0.8">
            {KERLEY.map((y) => <path key={y} d={`M50 ${y}H59M241 ${y + 6}H250`} />)}
          </g>
        </>
      )}
      {/* Devices (radiopaque). */}
      <g fill="none" stroke="#f2f2f2" strokeLinecap="round">
        {scene.tube && (
          <>
            <path d="M150 0V100" strokeOpacity="0.22" strokeWidth="5.5" />
            <path d="M150 0V100" strokeWidth="1.3" />
          </>
        )}
        {scene.cvc && !scene.pac && <path d="M126 8C132 40 138 72 140 98L141 124" strokeWidth="1.2" />}
        {scene.pac && !scene.child && <path d="M122 8C130 40 136 80 138 120C136 150 132 176 146 196C166 212 180 190 172 160C168 145 158 138 140 140L128 143" strokeWidth="1.3" />}
        {scene.pac && scene.cvc && !scene.child && <path d="M130 8C135 40 140 72 142 98L143 120" strokeWidth="1.1" />}
        {scene.pac && scene.child && (
          <>
            {scene.cvc && <path d="M126 8C132 40 138 72 140 98L141 124" strokeWidth="1.2" />}
            <path d="M150 312C152 282 158 232 162 182L163 146" strokeWidth="1" />
          </>
        )}
        {scene.la && <path d="M168 312C172 282 176 232 172 178L170 166" strokeWidth="1" />}
        {scene.drains && (
          <>
            <path d="M140 320C142 290 146 252 148 192" strokeOpacity="0.22" strokeWidth="5" />
            <path d="M140 320C142 290 146 252 148 192" strokeWidth="1.1" strokeDasharray="14 3" />
            <path d="M164 320C168 296 180 266 202 250" strokeOpacity="0.22" strokeWidth="5" />
            <path d="M164 320C168 296 180 266 202 250" strokeWidth="1.1" strokeDasharray="14 3" />
          </>
        )}
        {scene.wires && (
          <g strokeWidth="0.6" stroke="#dcdcdc">
            <path d="M126 306C120 280 118 240 124 214" />
            <path d="M176 306C172 290 168 268 160 250" />
            <circle cx="124" cy="212" r="1.4" />
            <circle cx="160" cy="249" r="1.4" />
          </g>
        )}
        {scene.sternotomy && !scene.chestOpen && (
          <g strokeWidth="1.4">
            {WIRES.map((y) => <path key={y} d={`M144 ${y}C147 ${y - 3} 153 ${y - 3} 156 ${y}C153 ${y + 3} 147 ${y + 3} 144 ${y}M150 ${y - 2.5}V${y + 4.5}`} />)}
          </g>
        )}
        {scene.chestOpen && (
          <path d="M138 64L162 74L138 86L162 98L138 110L162 122L138 134L162 146L138 158L162 170L138 182L162 194L138 206L162 218" strokeWidth="1" strokeOpacity="0.9" />
        )}
        {scene.ecmo && (
          <>
            <path d="M138 320L136 214" strokeOpacity="0.4" strokeWidth="8" />
            <path d="M138 320L136 214" strokeWidth="1.4" />
            <path d="M178 320C192 250 190 160 166 106" strokeOpacity="0.4" strokeWidth="7" />
            <path d="M178 320C192 250 190 160 166 106" strokeWidth="1.4" />
          </>
        )}
        {scene.iabp && (
          <>
            <path d="M177 112L172 262" strokeOpacity="0.25" strokeWidth="3.5" />
            <path d="M174.5 106L179.5 106L177 113Z" fill="#f2f2f2" strokeWidth="0.6" />
          </>
        )}
      </g>
      {/* Side marker and projection. */}
      <rect x="14" y="16" width="20" height="22" rx="2" fill="none" stroke="#e6e6e6" strokeWidth="1.2" />
      <text x="24" y="32.5" textAnchor="middle" className="cxr-mark">R</text>
      <text x="286" y="30" textAnchor="end" className="cxr-note">AP liggend</text>
    </svg>
  );
}
