/**
 * Task MA (round 8): the side-panel parts and the debrief for stitches in the mitral annulus. The task logic lives in
 * `ok/annulus.ts`; this file only shows it.
 */
import {
  clockHour, LANDMARK_NL, LANDMARK_ORDER, MV_FAULT_NL, needleRelation, REGION_NL, RISK_CONSEQUENCE, RISK_NL, RISK_ORDER,
  type AnnulusTask, type RiskId,
} from '../ok/annulus';
import { RISK_COLOUR } from '../ok/view';

const nl = (x: number, d: number) => x.toFixed(d).replace('.', ',');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Short names for the table, and abbreviations for the distances (explained under the table). */
const RISK_SHORT: Record<RiskId, string> = { lcx: 'circumflexa', cs: 'sinus coronarius', his: 'geleidingsweefsel', aorta: 'aortaklep' };
const RISK_ABBR: Record<RiskId, string> = { lcx: 'Cx', cs: 'CS', his: 'His', aorta: 'Ao' };

/** The order of the procedure card, as the learner reads it. */
const NEXT_STEP = ['een steek bij het rechter trigonum', 'een steek bij het linker trigonum'];

export function MaIntro({ ma }: { ma: AnnulusTask }) {
  const mv = ma.mv;
  return (
    <>
      <p className="small">
        Steken in de mitralisannulus voor een ringannuloplastiek, gezien vanuit het geopende linker atrium (anterieur boven,
        de anterolaterale commissuur links). Wijs eerst zes landmarks aan. Zet dan een steek bij het rechter trigonum, een
        bij het linker trigonum en daarna {mv.posteriorStitches} langs de posterieure annulus, tegen de klok in vanaf de
        anterolaterale kant. Steek in op de overgang van atrium naar klep: {nl(mv.bandTrigone, 0)} mm van de aanhechting bij
        de trigona en anterieur, {nl(mv.bandPosterior, 0)} mm posterieur (± {nl(mv.bandTolerance, 0)} mm). De hap loopt langs
        de annulus; bij de trigona kantelt u de boog naar de ventrikel. Wie diep gaat of naar buiten kantelt, komt bij de
        circumflexa, de sinus coronarius of het geleidingsweefsel.
      </p>
      <p className="muted small">
        Volwassen oefenannulus: de maten komen uit een volwassen tutorial en literatuur (placeholder, procedurekaart
        mitralisannulus); kindermaten volgen na de beoordeling door een expert. Het atriumweefsel gedraagt zich als het
        oefenkussen van ronde 7. Niet in deze ronde: tegentractie met het pincet, de ring, het knopen, de waterproef en
        het gevolg in de IC.
      </p>
    </>
  );
}

export function MaKeys() {
  return (
    <>
      <dt>A/D</dt><dd>naaldvlak draaien om de verticale as</dd>
      <dt>R/F</dt><dd>boog kantelen naar de ventrikel / naar buiten</dd>
      <dt>L</dt><dd>naaldvlak langs de annulus leggen (nog eens: andere richting)</dd>
    </>
  );
}

/** Stage 1: point out the six landmarks by clicking on the valve. */
export function MaLandmarks({ ma, onSkip }: { ma: AnnulusTask; onSkip: () => void }) {
  const id = ma.currentLandmark;
  return (
    <div className="ok-ma-stage">
      {id && (
        <p className="ok-ma-ask" role="status">
          Landmark {ma.landmarkIdx + 1} van {LANDMARK_ORDER.length}: klik op <strong>{LANDMARK_NL[id]}</strong>.
        </p>
      )}
      <p className="muted small">De echte plek verschijnt daarna als witte ring; uw klik als groene (goed, binnen {nl(ma.mv.landmarkTolerance, 0)} mm) of rode stip.</p>
      {ma.answers.length > 0 && (
        <ol className="ok-ma-answers small">
          {ma.answers.map((a) => (
            <li key={a.id} className={a.ok ? 'ok-good' : 'ok-bad'}>
              {a.ok ? '✓' : '✗'} {cap(LANDMARK_NL[a.id])}: {a.error === null ? 'overgeslagen' : `${nl(a.error, 1)} mm ernaast`}
            </li>
          ))}
        </ol>
      )}
      <button className="btn" onClick={onSkip}>Landmarks overslaan, naar de steken</button>
    </div>
  );
}

/** Rows for the "Now" table while placing stitches. */
export function MaNowRows({ ma }: { ma: AnnulusTask }) {
  const sim = ma.sim;
  const rel = needleRelation(ma.annulus, sim.c, sim.tip(), sim.frame);
  const k = ma.stitches.length;
  const total = 2 + ma.mv.posteriorStitches;
  const where = rel.r >= 0 ? `${nl(rel.r, 1)} mm van de aanhechting (atriumzijde)` : `${nl(-rel.r, 1)} mm in het blad`;
  const tilt = Math.abs(rel.tiltOut) < 1 ? 'recht' : rel.tiltOut > 0 ? `${nl(rel.tiltOut, 0)}° naar buiten` : `${nl(-rel.tiltOut, 0)}° naar de ventrikel`;
  return (
    <>
      <tr><th scope="row">{ma.stage === 'klaar' ? 'Steken gezet' : 'Steek'}</th><td className="tab right strong">{ma.stage === 'klaar' ? k : Math.min(k + 1, total)} van {total}</td></tr>
      <tr className="ok-now-wide"><td colSpan={2} className="small"><span className="ok-now-label">Volgens de kaart nu</span>{k < 2 ? NEXT_STEP[k] : 'posterieur, verder tegen de klok in'}</td></tr>
      <tr className="ok-now-wide">
        <td colSpan={2} className="small" data-testid="ok-ma-where">
          <span className="ok-now-label">Naaldpunt boven <span className="muted">(hulp op de desktop)</span></span>
          {REGION_NL[rel.region]}, {clockHour(ma.annulus, rel.u)} uur; {where}; band daar {nl(rel.band, 0)} mm
        </td>
      </tr>
      <tr className="ok-now-wide">
        <td colSpan={2} className="small" data-testid="ok-ma-plane">
          <span className="ok-now-label">Naaldvlak</span>
          {rel.misalign < 5 ? 'langs de annulus' : `${nl(rel.misalign, 0)}° gedraaid ten opzichte van de annulus`}, punt gaat {rel.clockwise ? 'met de klok mee' : 'tegen de klok in'}; kanteling {tilt}
        </td>
      </tr>
    </>
  );
}

/** Colour swatches with the names of the risk structures (identity is never colour alone). */
export function RiskLegend() {
  return (
    <ul className="ok-legend small" aria-label="Risicostructuren">
      {RISK_ORDER.map((id) => (
        <li key={id}><span className="ok-swatch" style={{ background: RISK_COLOUR[id] }} aria-hidden="true" />{RISK_NL[id]}</li>
      ))}
    </ul>
  );
}

/** The debrief per stitch and per landmark. */
export function MaDebrief({ ma }: { ma: AnnulusTask }) {
  const flags = ma.orderFlags();
  const tol = ma.mv.bandTolerance;
  return (
    <>
      <h3>Per steek</h3>
      <div className="ok-table-wrap">
        <table className="labtable ok-debrief" data-testid="ok-ma-debrief">
          <thead><tr>
            <th scope="col">#</th><th scope="col">Plek</th><th scope="col">In / uit (mm van de aanhechting)</th><th scope="col">Diepte</th>
            <th scope="col">Bodem van de hap</th><th scope="col">Hap langs de annulus</th><th scope="col">Afstand tot de risicostructuren (mm)</th><th scope="col">Oordeel</th>
          </tr></thead>
          <tbody>{ma.stitches.map((s, i) => {
            const nearest = [...RISK_ORDER].sort((a, b) => s.clearance[a] - s.clearance[b])[0] as (typeof RISK_ORDER)[number];
            const notes: string[] = [];
            for (const id of s.hits) notes.push(`geraakt: ${RISK_SHORT[id]}, ${RISK_CONSEQUENCE[id]}`);
            for (const id of s.tight) notes.push(`krap langs de ${RISK_SHORT[id]}`);
            if (flags[i]) notes.push(`volgorde: ${flags[i]}`);
            return (
              <tr key={s.k} className={s.hits.length ? 'ok-bad' : notes.length ? 'ok-warn' : undefined}>
                <th scope="row">{s.k + 1}</th>
                <td>{REGION_NL[s.region]}, {clockHour(ma.annulus, s.u)} uur</td>
                <td className="tab">{nl(s.rEntry, 1)} / {nl(s.rExit, 1)} <span className="muted">(band {nl(s.band, 0)} ± {nl(tol, 0)})</span></td>
                <td className="tab">{nl(s.depth, 1)} mm</td>
                <td>{Math.abs(s.inward) < 0.1 ? 'recht onder de insteek' : s.inward > 0 ? `${nl(s.inward, 1)} mm naar de ventrikel` : `${nl(-s.inward, 1)} mm naar buiten`}</td>
                <td className="tab">{nl(s.bite, 1)} mm</td>
                <td className="tab">{RISK_ORDER.map((id, j) => {
                  const text = `${RISK_ABBR[id]} ${s.clearance[id] < 0 ? 'erdoor' : nl(s.clearance[id], 1)}`;
                  return <span key={id}>{j > 0 ? ' · ' : ''}{id === nearest ? <strong>{text}</strong> : text}</span>;
                })}</td>
                <td>{notes.length ? notes.join('; ') : 'goed'}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <p className="muted small">
        Afstand: de kleinste afstand van het naaldlijf tot de wand van de structuur (Cx circumflexa, CS sinus coronarius,
        His geleidingsweefsel, Ao aortaklep); de dichtstbijzijnde vet. Bron: de band, de afstanden en de gevolgen komen
        uit de procedurekaart mitralisannulus en de literatuur, als placeholder in het parameterregister (groep mv).
      </p>
      {ma.hits.some((h) => !h.counted) && (
        <p className="small">Ook geraakt in een hap die niet telde: {ma.hits.filter((h) => !h.counted).map((h) => `${RISK_NL[h.risk]} (${RISK_CONSEQUENCE[h.risk]})`).join(', ')}. Een teruggetrokken naald maakt dat niet ongedaan.</p>
      )}
      {Object.keys(ma.sim.faults).length > 0 && (
        <p className="small">Happen buiten de band: {Object.entries(ma.sim.faults).map(([k, v]) => `${MV_FAULT_NL[k] ?? k} ${v}×`).join(', ')}.</p>
      )}
      <h3>Landmarks</h3>
      <ul className="ok-ma-answers small">
        {ma.answers.map((a) => (
          <li key={a.id} className={a.ok ? 'ok-good' : 'ok-bad'}>{a.ok ? '✓' : '✗'} {cap(LANDMARK_NL[a.id])}: {a.error === null ? 'overgeslagen' : `${nl(a.error, 1)} mm ernaast`}</li>
        ))}
      </ul>
      <p className="muted small">De klokstand is die in het beeld van de simulator (anterieur 12 uur, anterolaterale commissuur 9 uur). Een geraakte risicostructuur heeft in deze ronde alleen een gevolg in de debrief; de koppeling met de IC volgt later.</p>
    </>
  );
}
