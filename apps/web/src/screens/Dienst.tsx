import { useEffect, useRef, useState } from 'react';
import { handoverText, handoverView, rationaleQuality, rationaleRejectText, type Dienst, type DienstFocus, type RationaleVerdict } from '@dsim/scenario';
import { FeedbackBlock } from '../feedback/FeedbackView';
import { mdoKey, noteRejected, requestFromCase, startFeedback } from '../feedback';
import { audio } from '../audio/audio';
import { Modal } from '../icu/Dialogs';
import { MDO_CASES, MDO_SOURCES, rationaleCheck } from '../mdo/cases';
import { navigate } from '../router';
import { DIENST_NIET_GEMODELLEERD, DIENSTEN, dienstOverzicht, huidigeDienst, mdoConcept, openDienstDebrief, sluitDienst, startDienst, startKlok, stopKlok, wachtrijRegel } from '../sim/dienst';
import { useApp } from '../store';
import { AppHeader, P, Panel } from '../ui';
import { IcuRun } from './Icu';

/** Round 18: one feedback key per shift attempt (a new shift starts without the rejections of the last one). */
const attempts = new WeakMap<Dienst, string>();
let attemptCount = 0;
function attemptOf(d: Dienst): string {
  let a = attempts.get(d);
  if (!a) {
    attemptCount += 1;
    a = `${d.preset.id}-${attemptCount}`;
    attempts.set(d, a);
  }
  return a;
}

const MDO_STATUS_NL: Record<string, string> = { gepland: 'gepland', open: 'loopt', besloten: 'voorgelegd', 'niet afgerond': 'niet afgerond' };

/**
 * Round 15.1: the shift screen. The shift bar (clock and queue) stays on top; below it the ICU or the MDO. The clock
 * runs outside the task screens: leaving the ICU for the MDO does not stop the patient.
 */
/** Hold reason while the learner is on another screen of the app. */
const BUITEN = 'buiten het dienstscherm';

export function DienstScherm({ param }: { param?: string }) {
  const preset = DIENSTEN.find((d) => d.id === param) ?? DIENSTEN[0];
  const [dienst, setDienst] = useState<Dienst | null>(() => {
    const d = huidigeDienst();
    return d && d.preset.id === preset?.id ? d : null;
  });
  if (!preset) return null;
  if (!dienst) return <DienstStart titel={preset.titel} tekst={preset.beschrijving} onStart={() => setDienst(startDienst(preset.id))} />;
  return <DienstLoopt key={dienst.preset.id + dienst.runner.runlog.created} dienst={dienst} onNieuw={() => setDienst(startDienst(preset.id))} />;
}

function DienstStart({ titel, tekst, onStart }: { titel: string; tekst: string; onStart: () => void }) {
  return (
    <div className="screen">
      <AppHeader />
      <main className="home dienst-start">
        <h1>{titel}</h1>
        <p className="home-intro">{tekst}</p>
        <p className="muted small">{DIENST_NIET_GEMODELLEERD}</p>
        <p className="muted small">Fictieve patiënten · de klinische inhoud is placeholder <P />.</p>
        <button className="btn primary big" data-testid="dienst-start" onClick={onStart}>Dienst beginnen</button>
      </main>
    </div>
  );
}

function DienstLoopt({ dienst: d, onNieuw }: { dienst: Dienst; onNieuw: () => void }) {
  const { settings } = useApp();
  const [, setTick] = useState(0);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // After the end the shift is read only: looking back at the MDO or the overview is screen state, not a switch in the
  // shift log, and leaves the "gezien" times as they were (R15.1 B3, B7).
  const [terug, setTerug] = useState<'mdo' | 'overzicht'>('overzicht');
  const nieuwRef = useRef(d.nieuw().length);
  // The clock runs while this screen is open, whichever task is shown; it stops when the learner leaves the shift.
  useEffect(() => {
    // Away from the shift screen the clock stands still, with that as its reason (never a silent hold).
    d.stil(BUITEN, false);
    startKlok(() => {
      const n = d.nieuw().length;
      // A pager for what arises elsewhere; the monitor's own alarm sound plays only with the ICU on screen.
      if (n > nieuwRef.current) audio.beeper();
      nieuwRef.current = n;
      setTick((x) => x + 1);
    });
    return () => {
      stopKlok();
      d.stil(BUITEN, true);
    };
  }, [d]);
  const rerender = () => setTick((x) => x + 1);
  const kies = (f: DienstFocus) => {
    d.kies(f);
    nieuwRef.current = d.nieuw().length;
    rerender();
  };
  const ended = d.status !== 'loopt';
  useEffect(() => {
    if (ended) sluitDienst(d);
  }, [ended, d]);
  const overdracht = d.stilOm.includes('overdracht') && !ended;
  const paused = d.stilOm.includes('pauze');
  const nieuw = d.nieuw();
  const focus: DienstFocus = ended ? terug : d.focus;
  const casus = MDO_CASES.find((c) => c.id === d.mdo.casus.id);
  const s = d.runner.scenario;

  return (
    <div className="screen dienst">
      <header className="dienst-balk" data-testid="dienst-balk">
        <div className="dienst-titel">
          <strong>Dienst {d.preset.id}</strong>
          <span className="muted small">{d.preset.titel}</span>
        </div>
        <div className="dienst-klok">
          <span className="clk-lab">Klok</span>
          <span className="clk tab" data-testid="dienst-klok">{d.klok()}</span>
          {!ended && (
            <button className="btn icon" onClick={() => { d.stil('pauze', !paused); rerender(); }} aria-label={paused ? 'Dienst hervatten' : 'Dienst pauzeren'} data-testid="dienst-pauze">
              {paused ? '▶' : '❚❚'}
            </button>
          )}
          {d.staatStil && !overdracht && !ended && <span className="muted small" role="status">De klok staat stil ({d.stilOm.join(', ')}).</span>}
        </div>
        <nav className="dienst-taken" aria-label="Taken">
          <button className={`btn${focus === 'ic' ? ' primary' : ''}`} aria-pressed={focus === 'ic'} disabled={ended} data-testid="taak-ic" onClick={() => kies('ic')}>
            IC · {s.patient.bed}{d.runner.status !== 'running' ? ` (${d.runner.status})` : ''}
          </button>
          <button className={`btn${focus === 'mdo' ? ' primary' : ''}`} aria-pressed={focus === 'mdo'} disabled={ended && !d.mdo.besluit} data-testid="taak-mdo" onClick={() => (ended ? setTerug('mdo') : kies('mdo'))}>
            MDO {d.klok(d.mdo.beginStap)} · {MDO_STATUS_NL[d.mdo.status]}
          </button>
          <button className={`btn${focus === 'overzicht' ? ' primary' : ''}`} aria-pressed={focus === 'overzicht'} data-testid="taak-overzicht" onClick={() => (ended ? setTerug('overzicht') : kies('overzicht'))}>
            Overzicht
          </button>
          {!ended && <button className="btn" data-testid="dienst-einde" onClick={() => setConfirmEnd(true)}>Dienst beëindigen</button>}
        </nav>
        <section className="wachtrij" aria-label="Wachtrij" aria-live="polite" data-testid="wachtrij">
          <span className="clk-lab">Wachtrij{nieuw.length ? ` (${nieuw.length} ${ended ? 'niet gezien' : 'nieuw'})` : ''}</span>
          {nieuw.length === 0 && <span className="muted small">Niets nieuw.</span>}
          {d.mdo.status === 'gepland' && <span className="muted small" data-testid="mdo-gepland">MDO gepland om {d.klok(d.mdo.beginStap)}.</span>}
          <ul>
            {nieuw.slice(-4).map((x) => (
              <li key={x.id} className={`wq wq-${x.soort}${x.prioriteit ? ` pr-${x.prioriteit}` : ''}`} data-testid="wachtrij-item" data-soort={x.soort}>
                <span>{wachtrijRegel(d, x, settings.rhythmLabels)}</span>
                {!ended && <button className="btn small" onClick={() => kies(x.taak)}>{x.taak === 'ic' ? 'Naar de IC' : 'Naar het MDO'}</button>}
              </li>
            ))}
          </ul>
          {nieuw.length > 4 && <span className="muted small">en {nieuw.length - 4} eerder</span>}
        </section>
        <p className="muted small dienst-label">{DIENST_NIET_GEMODELLEERD}</p>
      </header>
      {focus === 'ic' && <IcuRun key={`ic-${d.runner.runlog.created}`} id={s.id} dienst={d} naarDienst={() => kies('overzicht')} />}
      {focus === 'mdo' && casus && <MdoTaak d={d} onChange={rerender} />}
      {focus === 'overzicht' && <Overzicht d={d} onNieuw={onNieuw} />}
      {overdracht && (
        <Modal title="Overdracht van de dienst" onClose={() => { d.stil('overdracht', false); rerender(); }} footer={<button className="btn primary big" data-testid="dienst-aan-het-werk" onClick={() => { d.stil('overdracht', false); rerender(); }}>Aan het werk</button>}>
          <p className="muted small">{s.patient.shift}, {d.klok(0)} · fictieve patiënten · trainingssimulatie, geen klinisch hulpmiddel. De klok loopt zodra je aan het werk gaat.</p>
          <h3>IC, {s.patient.bed}</h3>
          {(() => {
            const h = handoverView(d.runner);
            return (
              <div data-testid="handover" data-form={h.form}>
                <p>{h.opening}</p>
                <blockquote className="handover">{handoverText(s)}</blockquote>
                <p className="small">{h.historyLine}</p>
                <p className="muted small" data-testid="dienst-verslag-noot">{h.reportNote}</p>
                <p><strong>{h.question}</strong></p>
              </div>
            );
          })()}
          <h3>Agenda</h3>
          <p data-testid="dienst-agenda">Om {d.klok(d.mdo.beginStap)} MDO-bespreking: {d.mdo.casus.titel}.</p>
          <p className="muted small">Beide lopen op dezelfde klok. Wat er op de IC gebeurt terwijl je in het MDO zit, komt in de wachtrij bovenaan. {DIENST_NIET_GEMODELLEERD}</p>
        </Modal>
      )}
      {confirmEnd && !ended && (
        <Modal title="Dienst beëindigen?" onClose={() => setConfirmEnd(false)} footer={<><button className="btn big" onClick={() => setConfirmEnd(false)}>Doorgaan</button><button className="btn primary big" data-testid="dienst-einde-ja" onClick={() => { d.beeindig(); setConfirmEnd(false); rerender(); }}>Beëindigen</button></>}>
          <p>De dienst stopt nu voor alle taken. Wat nog open staat, wordt als niet afgerond vastgelegd.</p>
        </Modal>
      )}
    </div>
  );
}

function MdoTaak({ d, onChange }: { d: Dienst; onChange: () => void }) {
  const c = MDO_CASES.find((x) => x.id === d.mdo.casus.id)!;
  const concept = mdoConcept(d);
  const b = d.mdo.besluit;
  const wacht = !b && d.mdo.status === 'open' && !d.mdo.kanVoorleggen;
  const kan = d.mdo.kanVoorleggen && concept.keuze !== null;
  // Round 18A: the panel first checks it can follow the rationale. A rationale it cannot follow is not put forward
  // (nothing in the shift log); the shift clock runs on, as always in a shift.
  const [rejected, setRejected] = useState<RationaleVerdict | null>(null);
  const key = mdoKey.dienst(attemptOf(d), c.id);
  const voorleggen = () => {
    if (!concept.keuze) return;
    const verdict = rationaleQuality(c.keys, concept.waarom, c.options.map((o) => o.label));
    if (verdict !== 'te_volgen') {
      setRejected(verdict);
      noteRejected(key, concept.waarom);
      onChange();
      return;
    }
    setRejected(null);
    const keuze = concept.keuze;
    const waarom = concept.waarom.trim();
    if (d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze, waarom } })) void startFeedback(key, requestFromCase(c, keuze, waarom));
    onChange();
  };
  const chosen = b ? c.options.find((o) => o.id === b.keuze) : null;
  const check = b ? rationaleCheck(c, b.waarom) : [];
  return (
    <main className="mdo dienst-mdo" data-testid="dienst-mdo">
      <div className="mdo-head">
        <h1>MDO · {c.title}</h1>
        <span className="muted" data-testid="mdo-status">
          {d.mdo.status === 'gepland' ? `Begint om ${d.klok(d.mdo.beginStap)}. Je kunt de casus al lezen; voorleggen kan als het MDO begint.` : d.mdo.status === 'open' ? `Begonnen om ${d.klok(d.mdo.geopend ?? d.mdo.beginStap)}. De IC loopt door terwijl je hier bent.` : d.mdo.status === 'besloten' && b ? `Voorgelegd om ${d.klok(b.stap)}.` : 'Niet afgerond.'}
        </span>
      </div>
      <div className="mdo-grid">
        <Panel title="Casus" className="mdo-case">
          <p>{c.summary}</p>
          {c.sections.map((sec) => (
            <div key={sec.title} className="mdo-sec">
              <h3>{sec.title}</h3>
              <ul>{sec.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
          ))}
          <p className="mdo-q"><strong>Vraag aan het MDO:</strong> {c.question}</p>
        </Panel>
        <Panel title="Jouw voorstel" className="mdo-you">
          <fieldset className="field" disabled={!!b || wacht}>
            <legend>Beleid</legend>
            <div className="mdo-options" role="radiogroup" aria-label="Beleid">
              {c.options.map((o) => (
                <button key={o.id} role="radio" aria-checked={(b?.keuze ?? concept.keuze) === o.id} className={`mdo-opt${(b?.keuze ?? concept.keuze) === o.id ? ' on' : ''}`} onClick={() => { concept.keuze = o.id; setRejected(null); onChange(); }}>
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="mdo-why">
            <span>Onderbouwing (wat weeg je af, wat zou je het team en de ouders vertellen?)</span>
            <textarea rows={5} value={b?.waarom ?? concept.waarom} disabled={!!b || wacht} data-testid="mdo-waarom" onChange={(e) => { concept.waarom = e.target.value; setRejected(null); onChange(); }} />
          </label>
          <button className="btn primary big" disabled={!kan} data-testid="mdo-voorleggen" onClick={voorleggen}>
            Voorleggen aan het panel
          </button>
          {wacht && <p className="muted small" role="status">Je voorstel wordt vastgelegd in de volgende seconde van de klok.</p>}
          {rejected && !b && <p className="warn" role="alert" data-testid="mdo-niet-te-volgen">{rationaleRejectText(rejected, 'panel')} De dienstklok loopt door.</p>}
          {!b && !wacht && d.mdo.status === 'open' && !kan && <p className="muted small">Kies een beleid en schrijf een onderbouwing. Het panel kijkt eerst of het je onderbouwing kan volgen. Je tekst blijft staan als je even naar de IC gaat.</p>}
        </Panel>
      </div>
      {b && chosen && (
        <div className="mdo-grid">
          <Panel title="Wat het panel afweegt" className="mdo-panel">
            <ul>{c.panel.map((l) => <li key={l}>{l}</li>)}</ul>
            <h3>Oordeel over je keuze</h3>
            <p className={c.tendency.options.includes(b.keuze) ? 'ok' : 'warn'} data-testid="mdo-oordeel-keuze">
              {c.tendency.options.includes(b.keuze) ? 'Je keuze valt binnen wat het panel verdedigbaar vindt.' : 'Het panel kiest hier anders.'} {c.tendency.text} <P title="Paneloverweging van de bouwer; nog niet door experts beoordeeld" />
            </p>
            <p className="muted small" data-testid="mdo-oordeel-uitleg">Dit oordeel gaat over de keuze, niet over je onderbouwing. Over de onderbouwing gaat het blok "Jouw onderbouwing".</p>
          </Panel>
          <Panel title="Jouw onderbouwing" className="mdo-feedback">
            <p className="muted small">Eenvoudige trefwoordcontrole: welke overwegingen noemde je? Dit is geen beoordeling van de inhoud.</p>
            <ul className="mdo-check">{check.map((k) => <li key={k.label} className={k.found ? 'ok' : 'miss'}>{k.found ? '✓' : '○'} {k.label}</li>)}</ul>
            <FeedbackBlock stateKey={key} request={requestFromCase(c, b.keuze, b.waarom)} who="panel" />
            {c.sources.length > 0 && <ul className="small">{c.sources.map((x) => <li key={x}>{MDO_SOURCES[x] ?? x}</li>)}</ul>}
          </Panel>
        </div>
      )}
    </main>
  );
}

function Overzicht({ d, onNieuw }: { d: Dienst; onNieuw: () => void }) {
  const { settings } = useApp();
  const rows = dienstOverzicht(d, settings.rhythmLabels);
  const ended = d.status !== 'loopt';
  return (
    <main className="home dienst-overzicht" data-testid="dienst-overzicht">
      <h1>{ended ? 'Dienstoverzicht' : 'Overzicht van de dienst tot nu'}</h1>
      <p className="muted small">Beide taken op één klok. "Gezien" is het moment waarop je die taak opende; dat zegt niet dat je er iets mee deed.</p>
      <table className="mdo-table" data-testid="dienst-tijdlijn">
        <thead><tr><th scope="col">Tijd</th><th scope="col">Taak</th><th scope="col">Wat</th><th scope="col">Gezien</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} data-stap={r.stap} data-bron={r.bron}>
              <td className="tab">{r.klok}</td>
              <td>{r.taak === 'ic' ? 'IC' : r.taak === 'mdo' ? 'MDO' : 'Dienst'}</td>
              <td>{r.tekst}</td>
              <td className="tab">{r.bron === 'wachtrij' ? (r.inBeeld ? 'in beeld bij ontstaan' : r.gezienKlok === null ? 'niet gezien' : `${r.gezienKlok} (na ${r.gezienNaS} s)`) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {ended && (
        <div className="scen-actions">
          <button className="btn primary big" data-testid="dienst-debrief" onClick={() => { openDienstDebrief(d); navigate('debrief'); }}>Debrief van de IC-patiënt</button>
          <button className="btn big" onClick={onNieuw}>Nieuwe dienst</button>
        </div>
      )}
      <p className="muted small">{DIENST_NIET_GEMODELLEERD}</p>
    </main>
  );
}
