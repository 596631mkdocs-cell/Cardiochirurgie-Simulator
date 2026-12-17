import { useEffect, useRef, useState } from 'react';
import { handoverText, handoverView, type Dienst, type DienstFocus, type WachtrijItem } from '@dsim/scenario';
import { audio } from '../audio/audio';
import { Modal } from '../icu/Dialogs';
import { MDO_CASES, MDO_SOURCES, rationaleCheck } from '../mdo/cases';
import { navigate } from '../router';
import { DIENST_NIET_GEMODELLEERD, DIENSTEN, dienstNietGemodelleerd, dienstOverzicht, huidigeDienst, mdoConcept, mdoOptie, openDienstDebrief, sluitDienst, startDienst, gesprekTekst, pieperNodig, startKlok, stopKlok, taakNl, telPieper, wachtrijRegel } from '../sim/dienst';
import { useApp } from '../store';
import { AppHeader, P, Panel } from '../ui';
import { IcuRun } from './Icu';

/** Minimum length of a rationale, as in the MDO module. */
const MIN_WHY = 20;

const MDO_STATUS_NL: Record<string, string> = { gepland: 'gepland', open: 'loopt', besloten: 'voorgelegd', 'besloten zonder jou': 'besloten zonder jou', 'niet afgerond': 'niet afgerond' };
const URGENTIE_NL: Record<string, string> = { hoog: 'hoog', middel: 'middel', laag: 'laag' };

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
  // The pager sounds for every item that is new to the queue, also when another one left it in the same step
  // (tegenlezing T2: a missed call is replaced by its consequence; the count alone stays the same).
  const nieuwRef = useRef(new Set(d.nieuw().map((x) => x.id)));
  // The clock runs while this screen is open, whichever task is shown; it stops when the learner leaves the shift.
  useEffect(() => {
    // Away from the shift screen the clock stands still, with that as its reason (never a silent hold).
    d.stil(BUITEN, false);
    startKlok(() => {
      // A pager for what arises elsewhere; the monitor's own alarm sound plays only with the ICU on screen.
      if (pieperNodig(d, nieuwRef.current)) {
        audio.beeper();
        telPieper(d);
      }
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
  const lijn = ended ? null : d.telefoon.lijn;
  const niet = dienstNietGemodelleerd(d);
  const opnemen = (gesprek: string) => {
    d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek } });
    rerender();
  };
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
          <button className={`btn${focus === 'ic' ? ' primary' : ''}`} aria-pressed={focus === 'ic'} disabled={ended || !!lijn} data-testid="taak-ic" onClick={() => kies('ic')}>
            IC · {s.patient.bed}{d.runner.status !== 'running' ? ` (${d.runner.status})` : ''}
          </button>
          <button className={`btn${focus === 'mdo' ? ' primary' : ''}`} aria-pressed={focus === 'mdo'} disabled={(ended && !d.mdo.besluit) || !!lijn} data-testid="taak-mdo" onClick={() => (ended ? setTerug('mdo') : kies('mdo'))}>
            MDO {d.klok(d.mdo.beginStap)} · {MDO_STATUS_NL[d.mdo.status]}
          </button>
          <button className={`btn${focus === 'overzicht' ? ' primary' : ''}`} aria-pressed={focus === 'overzicht'} disabled={!!lijn} data-testid="taak-overzicht" onClick={() => (ended ? setTerug('overzicht') : kies('overzicht'))}>
            Overzicht
          </button>
          {lijn && <button className="btn primary" aria-pressed data-testid="taak-telefoon">Telefoon · {lijn.beller}</button>}
          {!ended && <button className="btn" data-testid="dienst-einde" onClick={() => setConfirmEnd(true)}>Dienst beëindigen</button>}
        </nav>
        <section className="wachtrij" aria-label="Wachtrij" aria-live="polite" data-testid="wachtrij">
          <span className="clk-lab">Wachtrij{nieuw.length ? ` (${nieuw.length} ${ended ? 'niet gezien' : 'nieuw'})` : ''}</span>
          {nieuw.length === 0 && <span className="muted small">Niets nieuw.</span>}
          {d.mdo.status === 'gepland' && <span className="muted small" data-testid="mdo-gepland">MDO gepland om {d.klok(d.mdo.beginStap)}.</span>}
          <ul>
            {nieuw.slice(-4).map((x) => (
              <li key={x.id} className={`wq wq-${x.soort}${x.prioriteit ? ` pr-${x.prioriteit}` : ''} urg-${x.urgentie}`} data-testid="wachtrij-item" data-soort={x.soort} data-urgentie={x.urgentie}>
                <span>{wachtrijRegel(d, x, settings.rhythmLabels)}{x.deadline !== null && <span className="muted small"> · uiterlijk {d.klok(x.deadline)}</span>}</span>
                {!ended && <WachtrijKnop x={x} lijn={!!lijn} kies={kies} opnemen={opnemen} />}
              </li>
            ))}
          </ul>
          {nieuw.length > 4 && <span className="muted small">en {nieuw.length - 4} eerder</span>}
        </section>
        <p className="muted small dienst-label" data-testid="dienst-niet-gemodelleerd">{niet}</p>
      </header>
      {focus === 'ic' && <IcuRun key={`ic-${d.runner.runlog.created}`} id={s.id} dienst={d} naarDienst={() => kies('overzicht')} />}
      {focus === 'mdo' && casus && <MdoTaak d={d} onChange={rerender} />}
      {focus === 'overzicht' && <Overzicht d={d} onNieuw={onNieuw} />}
      {focus === 'telefoon' && <TelefoonScherm d={d} onChange={rerender} />}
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
          {d.mdo.deadlineStap !== null && <p className="small" data-testid="dienst-agenda-deadline">Het MDO wacht tot {d.klok(d.mdo.deadlineStap)} op je; daarna besluit het panel zonder jou.</p>}
          <p className="small" data-testid="dienst-agenda-telefoon">{d.preset.telefoon.length > 0 ? 'De telefoon kan gaan. ' : ''}Een alarm dat niemand ziet, belt de verpleegkundige door. Opnemen kost tijd: zolang je belt, zie je de IC en het MDO niet. Er is één lijn.</p>
          <p className="muted small">Alles loopt op dezelfde klok. Wat er op de IC gebeurt terwijl je elders bent, komt in de wachtrij bovenaan. {niet}</p>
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
  const zonderJou = !!b?.zonderJou;
  const kan = d.mdo.kanVoorleggen && concept.keuze !== null && concept.waarom.trim().length >= MIN_WHY;
  const chosen = b ? c.options.find((o) => o.id === b.keuze) : null;
  const check = b ? rationaleCheck(c, b.waarom) : [];
  return (
    <main className="mdo dienst-mdo" data-testid="dienst-mdo">
      <div className="mdo-head">
        <h1>MDO · {c.title}</h1>
        <span className="muted" data-testid="mdo-status">
          {d.mdo.status === 'gepland' ? `Begint om ${d.klok(d.mdo.beginStap)}. Je kunt de casus al lezen; voorleggen kan als het MDO begint.` : d.mdo.status === 'open' ? `Begonnen om ${d.klok(d.mdo.geopend ?? d.mdo.beginStap)}. De IC loopt door terwijl je hier bent.${d.mdo.deadlineStap !== null ? ` Het panel besluit om ${d.klok(d.mdo.deadlineStap)}, met of zonder jou.` : ''}` : d.mdo.status === 'besloten' && b ? `Voorgelegd om ${d.klok(b.stap)}.` : zonderJou && b ? `Het panel heeft om ${d.klok(b.stap)} besloten zonder jou: ${mdoOptie(d, b.keuze)}. Voorleggen kan niet meer.` : 'Niet afgerond.'}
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
                <button key={o.id} role="radio" aria-checked={((zonderJou ? null : b?.keuze) ?? concept.keuze) === o.id} className={`mdo-opt${((zonderJou ? null : b?.keuze) ?? concept.keuze) === o.id ? ' on' : ''}`} onClick={() => { concept.keuze = o.id; onChange(); }}>
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="mdo-why">
            <span>Onderbouwing (wat weeg je af, wat zou je het team en de ouders vertellen?)</span>
            <textarea rows={5} value={zonderJou ? concept.waarom : (b?.waarom ?? concept.waarom)} disabled={!!b || wacht} data-testid="mdo-waarom" onChange={(e) => { concept.waarom = e.target.value; onChange(); }} />
          </label>
          <button className="btn primary big" disabled={!kan} data-testid="mdo-voorleggen" onClick={() => { if (concept.keuze) d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: concept.keuze, waarom: concept.waarom.trim() } }); onChange(); }}>
            Voorleggen aan het panel
          </button>
          {wacht && <p className="muted small" role="status">Je voorstel wordt vastgelegd in de volgende seconde van de klok.</p>}
          {zonderJou && <p className="warn small" role="status" data-testid="mdo-zonder-jou">Het panel heeft besloten zonder jou; je voorstel kan niet meer worden voorgelegd.</p>}
          {!b && !wacht && d.mdo.status === 'open' && !kan && <p className="muted small">Kies een beleid en schrijf ten minste een korte onderbouwing. Je tekst blijft staan als je even naar de IC gaat.</p>}
        </Panel>
      </div>
      {b && chosen && !zonderJou && (
        <div className="mdo-grid">
          <Panel title="Wat het panel afweegt" className="mdo-panel">
            <ul>{c.panel.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className={c.tendency.options.includes(b.keuze) ? 'ok' : 'warn'}>
              {c.tendency.options.includes(b.keuze) ? 'Je keuze valt binnen wat het panel verdedigbaar vindt.' : 'Het panel kiest hier anders.'} {c.tendency.text} <P title="Paneloverweging van de bouwer; nog niet door experts beoordeeld" />
            </p>
          </Panel>
          <Panel title="Jouw onderbouwing" className="mdo-feedback">
            <p className="muted small">Eenvoudige trefwoordcontrole: welke overwegingen noemde je? Dit is geen beoordeling van de inhoud.</p>
            <ul className="mdo-check">{check.map((k) => <li key={k.label} className={k.found ? 'ok' : 'miss'}>{k.found ? '✓' : '○'} {k.label}</li>)}</ul>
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
      <p className="muted small">Alle taken op één klok. "Gezien" is het moment waarop je die taak opende; "opgepakt" is openen (IC, MDO) of opnemen (telefoon). Geen van beide zegt dat je er iets mee deed.</p>
      <table className="mdo-table" data-testid="dienst-tijdlijn">
        <thead><tr><th scope="col">Tijd</th><th scope="col">Taak</th><th scope="col">Wat</th><th scope="col">Urgentie</th><th scope="col">Deadline</th><th scope="col">Gezien</th><th scope="col">Opgepakt</th><th scope="col">Te laat</th><th scope="col">Gevolg</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} data-stap={r.stap} data-bron={r.bron} data-item={r.item ?? undefined}>
              <td className="tab">{r.klok}</td>
              <td>{taakNl(r.taak)}</td>
              <td>{r.tekst}</td>
              <td>{r.urgentie ? URGENTIE_NL[r.urgentie] : ''}</td>
              <td className="tab" data-testid="ov-deadline">{r.bron === 'wachtrij' ? r.deadlineTekst : ''}</td>
              <td className="tab">{r.bron === 'wachtrij' ? (r.inBeeld ? 'in beeld bij ontstaan' : r.gezienKlok === null ? 'niet gezien' : `${r.gezienKlok} (na ${r.gezienNaS} s)`) : ''}</td>
              <td className="tab">{r.bron === 'wachtrij' ? (r.opgepaktKlok ?? 'niet opgepakt') : ''}</td>
              <td className="tab" data-testid="ov-te-laat">{r.teLaatS === null ? '' : `${r.teLaatS} s`}</td>
              <td data-testid="ov-gevolg">{r.gevolg ?? ''}</td>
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
      <p className="muted small">{dienstNietGemodelleerd(d)}</p>
    </main>
  );
}

/** The button of a queue item: answer a ringing call, or go to the item's task. Nothing while on the line. */
function WachtrijKnop({ x, lijn, kies, opnemen }: { x: WachtrijItem; lijn: boolean; kies: (f: DienstFocus) => void; opnemen: (g: string) => void }) {
  if (x.soort === 'telefoon') return <button className="btn small primary" disabled={lijn} data-testid="opnemen" onClick={() => opnemen(x.gesprek ?? '')}>Opnemen</button>;
  if (x.taak === 'telefoon') return null;
  return <button className="btn small" disabled={lijn} onClick={() => kies(x.taak as DienstFocus)}>{x.taak === 'ic' ? 'Naar de IC' : 'Naar het MDO'}</button>;
}

/** On the line (decision 2a): the caller's question; the answer once the conversation is over; hang up at any time. */
function TelefoonScherm({ d, onChange }: { d: Dienst; onChange: () => void }) {
  const { settings } = useApp();
  const g = d.telefoon.lijn;
  if (!g || g.opgenomen === null) return <main className="home"><p className="muted">Geen gesprek.</p></main>;
  const klaarOm = g.opgenomen + g.duur;
  const nog = Math.max(0, (klaarOm - d.stapIndex) * d.dt);
  return (
    <main className="home dienst-telefoon" data-testid="dienst-telefoon">
      <h1>Telefoon · {g.beller}</h1>
      <p className="muted small">Opgenomen om {d.klok(g.opgenomen)}. Zolang je belt, zie je de IC en het MDO niet; de klok loopt door.</p>
      <p data-testid="telefoon-tekst">{gesprekTekst(d, settings.rhythmLabels)}</p>
      {g.keuzes.length === 0
        ? <p className="muted small" role="status">{nog > 0 ? `Het gesprek duurt nog ${nog} s; daarna hang je vanzelf op.` : 'Het gesprek is bijna klaar.'}</p>
        : nog > 0
          ? <p className="muted small" role="status" data-testid="telefoon-wacht">Je luistert nog {nog} s; daarna kies je je antwoord.</p>
          : (
            <div className="mdo-options" role="group" aria-label="Je antwoord">
              {g.keuzes.map((k) => (
                <button key={k.id} className="mdo-opt" data-testid="telefoon-antwoord" data-keuze={k.id} onClick={() => { d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: k.id } }); onChange(); }}>{k.label}</button>
              ))}
            </div>
          )}
      <p className="muted small">De inhoud van dit telefoontje is fictief en placeholder <P />. Je antwoord wordt vastgelegd; een oordeel erover komt later (15.3).</p>
      <button className="btn big" data-testid="ophangen" onClick={() => { d.handel({ taak: 'telefoon', actie: { type: 'ophangen' } }); onChange(); }}>
        {g.keuzes.length > 0 && nog === 0 ? 'Ophangen zonder antwoord' : 'Ophangen'}
      </button>
    </main>
  );
}
