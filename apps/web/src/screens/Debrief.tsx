import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { replay } from '@dsim/scenario';
import { mmss } from '../charts/LineChart';
import { debriefMarkdown } from '../debrief/report';
import { RewindPanel, RewoundNote } from '../debrief/Rewind';
import { WhatIfPanel } from '../debrief/WhatIf';
import { ExpectedLane, markersFor, TrendStack, trendDefs } from '../debrief/timeline';
import { DemoBar } from '../demo/DemoBar';
import { FeedbackBlock } from '../feedback/FeedbackView';
import { mdoKey, requestFromScenario } from '../feedback';
import { fmt } from '../icu/format';
import { navigate } from '../router';
import { lastRun, newVariant, startScenario, type FinishedRun } from '../sim/session';
import { dienstNoot } from '../sim/dienst';
import { download } from '../storage';
import { useApp } from '../store';
import { AppHeader, CopyButton, Disclaimer, P, Panel } from '../ui';

const num = (x: number) => fmt(x, Math.abs(x) < 10 ? 2 : 0);
/** Lower-case the first letter, except in an abbreviation (MAP, CVD, iNO). */
const lcWord = (x: string) => (/^[A-Z][a-z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
/** A unit after a number, left out for dimensionless values. */
const unit = (u: string) => (u && u !== '–' ? ` ${u}` : '');

/** A section of the debrief may sit this close under the top of the column and still count as the current one. */
const TOC_SLACK_PX = 48;

interface TocEntry { id: string; label: string; group: string | null }

/**
 * UI round U4 (docs/rondes/ronde-U4.md): the table of contents of the debrief. It lists the sections that are on the
 * page (Terugzetten and Wat als only exist for an own run), in page order, and marks the one at the top of the column.
 */
function DebriefToc({ el }: { el: HTMLElement | null }) {
  const [entries, setEntries] = useState<TocEntry[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!el) return undefined;
    const read = () => {
      const next = [...el.querySelectorAll<HTMLElement>(':scope > section.dsec')]
        .filter((x) => x.childElementCount > 0)
        .map((x) => ({ id: x.id, label: x.dataset.toc ?? x.id, group: x.dataset.group ?? null }));
      setEntries((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [el]);
  // The section chosen in the table of contents; at the foot of the column it stays marked while it is in view.
  const picked = useRef<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!el) return undefined;
    const spy = () => {
      const box = el.getBoundingClientRect();
      const secs = [...el.querySelectorAll<HTMLElement>(':scope > section.dsec')].filter((x) => x.childElementCount > 0);
      let at: string | null = null;
      for (const x of secs) if (x.getBoundingClientRect().top <= box.top + TOC_SLACK_PX) at = x.id;
      // Tegenlezing U4 T6: the last sections cannot reach the top; at the foot of the column the chosen one (if in
      // view) or else the last one is the current place.
      const atFoot = el.scrollTop > 0 && el.scrollTop >= el.scrollHeight - el.clientHeight - 1;
      if (atFoot) {
        const chosen = picked.current ? secs.find((x) => x.id === picked.current) : undefined;
        const t = chosen?.getBoundingClientRect().top;
        at = chosen && t !== undefined && t >= box.top - 1 && t < box.bottom ? chosen.id : (secs.at(-1)?.id ?? at);
      } else {
        picked.current = null;
      }
      setCurrent(at ?? secs[0]?.id ?? null);
    };
    spy();
    el.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', spy);
    return () => { el.removeEventListener('scroll', spy); window.removeEventListener('resize', spy); };
  }, [el, entries]);
  // Tegenlezing U4 T3: on a low screen the table of contents scrolls itself; the marked link stays in view.
  useEffect(() => {
    const n = nav.current;
    const link = n?.querySelector<HTMLElement>('[aria-current]');
    if (!n || !link) return;
    const a = link.getBoundingClientRect();
    const b = n.getBoundingClientRect();
    if (a.top < b.top) n.scrollTop -= b.top - a.top;
    else if (a.bottom > b.bottom) n.scrollTop += a.bottom - b.bottom;
  }, [current]);
  const go = (id: string) => {
    const target = el?.querySelector<HTMLElement>(`#${id}`);
    if (!target || !el) return;
    picked.current = id;
    el.scrollTop += target.getBoundingClientRect().top - el.getBoundingClientRect().top;
    // Tegenlezing U4 T2: the focus moves along, so Tab and a screen reader go on from the chosen section.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    setCurrent(id);
  };
  return (
    <nav className="debrief-toc" aria-label="Inhoud van de debrief" ref={nav}>
      <span className="toc-group">Terugkijken</span>
      {entries.map((e) => (
        <span key={e.id} className="toc-item">
          {e.group && <span className="toc-group">{e.group}</span>}
          <button type="button" className="toc-link" data-target={e.id} aria-current={current === e.id ? 'location' : undefined} onClick={() => go(e.id)}>{e.label}</button>
        </span>
      ))}
    </nav>
  );
}

const KIND: Record<string, string> = { verwacht: 'verwacht', schadelijk: 'schadelijk', gebeurtenis: 'gebeurtenis', interpretatie: 'interpretatie' };

export function Debrief() {
  const run = lastRun();
  if (!run) {
    return (
      <div className="screen">
        <AppHeader />
        <Disclaimer />
        <main className="home"><p>Nog geen afgeronde run in deze sessie. Speel eerst een scenario of open een voorbeeldrun via “IC-scenario’s”.</p></main>
      </div>
    );
  }
  return <DebriefView run={run} />;
}

function DebriefView({ run }: { run: FinishedRun }) {
  const { settings } = useApp();
  const { scenario: s, runner: r, score, debrief: d } = run;
  const defs = useMemo(() => trendDefs(s, settings.units), [s, settings.units]);
  const markers = useMemo(() => markersFor(r, score, { harmful: true }), [r, score]);
  // A state, not a ref: the table of contents is rendered before the column and reads it once it exists.
  const [col, setCol] = useState<HTMLElement | null>(null);
  const [rep, setRep] = useState<{ identical: boolean | null; hash: string; ms: number } | null>(null);
  const checkReplay = () => {
    const t0 = performance.now();
    const res = replay(s, JSON.parse(JSON.stringify(r.runlog)));
    setRep({ identical: res.identical, hash: res.hash, ms: performance.now() - t0 });
  };
  const sub = score.subscores;
  return (
    <div className={`screen${settings.night ? ' night' : ''}`}>
      <AppHeader />
      <Disclaimer />
      <DemoBar />
      <div className="debrief-wrap">
        <DebriefToc el={col} />
        <main className="debrief" ref={setCol}>
          <section id="d-kort" className="dsec dkort" data-toc="In het kort" aria-label="In het kort">
            <div className="debrief-title">
              <h1 className="screen-title">Debrief · {d.title}</h1>
              <p className="muted">{run.source === 'voorbeeldrun' ? 'Voorbeeldrun (gescript), geen eigen poging. ' : ''}{run.label}</p>
            </div>
            <div className="kort-grid">
              <div className={`outcome o-${score.outcome.replace(' ', '-')}`}>
                <span className="outcome-lab">Uitkomst</span>
                <strong>{score.outcome}</strong>
                <span className="muted small">na {mmss(score.endT)} simulatietijd</span>
              </div>
              <div className="scorebox" aria-label="Score met subscores">
                <div className="score-total"><span className="outcome-lab">Indicatieve score <P title="Placeholder-weging, nog niet door experts vastgesteld" /></span><strong className="num">{fmt(score.total)}</strong></div>
                <div className="subscores">
                  <div><span>Handelingen</span><strong className="tab">{fmt(sub.handelingen)} %</strong></div>
                  <div title="Schadelijke handelingen en gemiste of te late kritieke stappen"><span>Veiligheid</span><strong className="tab">{fmt(sub.veiligheid)} %</strong></div>
                  <div title={sub.beloop === null ? 'Het beloop ging buiten het model; het telt niet mee.' : undefined}><span>Beloop</span><strong className="tab">{sub.beloop === null ? 'n.v.t.' : `${fmt(sub.beloop)} %`}</strong></div>
                </div>
                <div className="muted small">{score.weightsNote}</div>
                <RewoundNote run={run} />
                {dienstNoot(run) && <div className="muted small" data-testid="dienst-noot">{dienstNoot(run)}</div>}
                {(run.maxSpeed ?? 1) > 1 && <div className="muted small">Deze run liep (deels) op {run.maxSpeed}× snelheid. Tijdsscores zijn dan minder goed vergelijkbaar; oefen tijdkritische stappen op 1×.</div>}
                {score.criticalMissed.length > 0 && <div className="warn small">Kritieke stap gemist of te laat: {score.criticalMissed.map((e) => `${e.label} (${e.status})`).join('; ')}.</div>}
              </div>
            </div>
            <Panel title="Jouw beloop: wat ging goed, wat niet" className="dpanel">
              <ul className="bullets personal">{d.personalPoints.map((x) => <li key={x} className={x.startsWith('Schadelijk') ? 'pp-harm' : x.startsWith('Goed') || x.startsWith('Op tijd') ? 'pp-good' : x.startsWith('Buiten het model') ? 'pp-harm' : x.startsWith('Interpretaties') || x.startsWith('Niet geïnterpreteerd') || x.startsWith('Herbeoordeling') ? 'pp-info' : x.startsWith('Overleg') ? 'pp-miss' : x.startsWith('MDO') ? (/ niet over|geen voorstel|niet afgerond/.test(x) ? 'pp-miss' : 'pp-good') : 'pp-miss'}>{x}</li>)}</ul>
            </Panel>
          </section>
          {d.decisionMoments.length > 0 && (
            <section id="d-momenten" className="dsec" data-toc={`Beslismomenten (${d.decisionMoments.length})`}>
              <Panel title="Beslismomenten in jouw beloop" className="dpanel">
                <p className="muted small">Vragen om op terug te kijken (alleen voor momenten die in jouw beloop voorkwamen), met de toestand op dat moment en wat jij in de minuten erna deed.</p>
                <ol className="moments">
                  {d.decisionMoments.map((m) => (
                    <li key={`${m.anchor}-${m.t}`}>
                      <div><span className="tab muted">{mmss(m.t)}</span> · <strong>{m.anchorLabel.charAt(0).toUpperCase() + m.anchorLabel.slice(1)}</strong></div>
                      <div className="muted small tab">{m.state}</div>
                      <div className="small">{m.actions.length ? <>Jij deed: {m.actions.map((a) => `${mmss(a.t)} ${a.text}`).join(' · ')}</> : 'Jij deed in de minuten erna niets.'}</div>
                      <div className="moment-q">{m.question}</div>
                    </li>
                  ))}
                </ol>
              </Panel>
            </section>
          )}
          <section id="d-werkwijze" className="dsec" data-toc="Werkwijze">
            <Panel title="Werkwijze: herkennen, opdragen, uitvoeren, herbeoordelen" className="dpanel">
              <dl className="werkwijze small">
                <dt>Herkennen</dt>
                <dd>{score.werkwijze.herkennen.totaal ? `${score.werkwijze.herkennen.juist} van ${score.werkwijze.herkennen.totaal} interpretaties juist` : 'geen uitslag geïnterpreteerd'}{score.werkwijze.herkennen.nietGeinterpreteerd ? `; ${score.werkwijze.herkennen.nietGeinterpreteerd} niet geïnterpreteerd` : ''}</dd>
                <dt>Opdragen</dt>
                <dd>{score.werkwijze.opdragen.opTijd} van {score.werkwijze.opdragen.totaal} verwachte handelingen op tijd (op het moment van opdragen)</dd>
                <dt>Uitvoeren</dt>
                <dd>{score.werkwijze.uitvoeren.totaal ? `${score.werkwijze.uitvoeren.gestart} van ${score.werkwijze.uitvoeren.totaal} opdrachten gestart${score.werkwijze.uitvoeren.mediaanWachtS !== null ? `; mediane tijd tot de start ${mmss(score.werkwijze.uitvoeren.mediaanWachtS)}` : ''}` : 'geen opdrachten'}</dd>
                <dt>Herbeoordelen</dt>
                <dd>{score.werkwijze.herbeoordelen.totaal ? `na ${score.werkwijze.herbeoordelen.ja} van ${score.werkwijze.herbeoordelen.totaal} gestarte opdrachten opnieuw beoordeeld` : 'niets te beoordelen'}</dd>
              </dl>
              <p className="muted small">Deze vier tellen (nog) niet apart mee in de score; de weging is aan experts.</p>
            </Panel>
          </section>
          <section id="d-tijdlijn" className="dsec" data-toc="Tijdlijn">
            <Panel title="Tijdlijn: waarden, acties en verwachte handelingen" className="dpanel">
              <div className="legend-row small muted">
                <span><i className="lg-line act" /> jouw actie</span>
                <span><i className="lg-line harm" /> schadelijke actie</span>
                <span><i className="lg-line ev" /> gebeurtenis in het scenario</span>
                <span>tijd = simulatietijd (mm:ss)</span>
              </div>
              <ExpectedLane runner={r} score={score} />
              <TrendStack runner={r} defs={defs} markers={markers} height={88} />
            </Panel>
          </section>
          <section id="d-gebeurd" className="dsec" data-toc="Wat gebeurde er">
            <Panel title="Wat gebeurde er" className="dpanel">
              <p>{d.outcomeText}</p>
              <p className="muted">{d.summary}</p>
              <ol className="events">
                {d.events.map((e, i) => (
                  <li key={i} className={`ev-${e.kind}`}>
                    <span className="tab muted">{mmss(e.t)}</span>
                    <span className={`logkind k-${e.kind}`}>{KIND[e.kind]}</span>
                    <span><strong>{e.title}</strong>{e.text ? ` — ${e.text}` : ''}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </section>
          <section id="d-opdrachten" className="dsec" data-toc={`Opdrachten (${d.orders.length})`}>
            <Panel title="Opdrachten: opgedragen en gestart" className="dpanel">
              <p className="muted small">Een opdracht telt op het moment van opdragen; het effect begint bij de start. Herbeoordeling: onderzoek, een uitslagaanvraag of een interpretatie binnen {mmss(r.mp.order.reassess)} na de start.</p>
              {d.orders.length ? (
                <ol className="orders">
                  {d.orders.map((o) => (
                    <li key={`${o.ordered}-${o.label}`}>
                      <span>{o.label}{o.outOfModel && <span className="badge warn-badge">gevolg onbekend</span>}</span>
                      <span className="muted small tab">opgedragen {mmss(o.ordered)} · {o.started !== null ? `gestart ${mmss(o.started)}` : 'niet gestart'} ({o.wait}){o.reassessed ? ` · ${o.reassessed}` : ''}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="small">Geen opdrachten in deze run.</p>
              )}
            </Panel>
          </section>
          <section id="d-interpretaties" className="dsec" data-toc={`Jouw interpretaties (${d.interpretations.length})`}>
            <Panel title="Jouw interpretaties" className="dpanel">
              <p className="muted small">Jouw lezing van elke uitslag naast de toestand van de patiënt op het moment van afname (niet op het moment dat je de uitslag zag).</p>
              {d.interpretations.length ? (
                <ol className="interps">
                  {d.interpretations.map((i) => (
                    <li key={`${i.t}-${i.result}`}>
                      <div><span className="tab muted">{mmss(i.t)}</span> · <strong>{i.result}</strong> · <span className={`verdict v-${i.verdict.replace(' ', '-')}`}>{i.verdict === 'juist' ? '✓' : i.verdict === 'onjuist' ? '✗' : '±'} {i.verdict}</span></div>
                      <div className="small">Jij: {i.yours}{i.note ? ` — „${i.note}”` : ''}</div>
                      <div className="small">Op dat moment: {i.truth}</div>
                      {i.feedback && <div className="small">{i.feedback}</div>}
                      <div className="muted small">{i.basis}</div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="small">Je hebt in deze run geen uitslag geïnterpreteerd. Bij elke uitslag staat de knop <em>Interpretatie vastleggen</em>.</p>
              )}
              {d.uninterpreted.length > 0 && <p className="muted small">Niet geïnterpreteerd: {d.uninterpreted.join('; ')}.</p>}
            </Panel>
          </section>
          <section id="d-overleg" className="dsec" data-toc={`Overleg (${d.consults.length})`}>
            <Panel title="Overleg: wat je collega hoorde" className="dpanel">
              <p className="muted small">Een collega aan de telefoon kent alleen wat jij vertelt. Per gesprek: de waarden die je noemde (een verkeerde naast wat de monitor toen gaf), je vraag en wat het opleverde.</p>
              {d.consults.length ? (
                <ol className="consults">
                  {d.consults.map((c) => (
                    <li key={`${c.t}-${c.who}`}>
                      <div><span className="tab muted">{mmss(c.t)}</span> · <strong>{c.who}</strong> · {c.outcome}</div>
                      <div className="small">Gehoord: {c.heard}. Vraag: {c.request}.</div>
                      {c.wrong.length > 0 && <div className="small wrong">Verkeerd genoemd: {c.wrong.join('; ')}.</div>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="small">Niemand gebeld in deze run.</p>
              )}
            </Panel>
          </section>
          <section id="d-mdo" className="dsec" data-toc={`MDO (${d.mdos.length})`}>
            <Panel title="MDO: besluit met het team" className="dpanel">
              <p className="muted small">Elk overleg aan bed: de toestand toen, jouw voorstel en onderbouwing, wat het team besloot en waarom, en de afwegingen per optie. Er is niet altijd één juist antwoord; de regels van het team zijn een eerste opzet van de bouwer <P title="Regels en afwegingen van de bouwer; nog niet door experts beoordeeld" />.</p>
              {d.mdos.length ? (
                <ol className="mdos">
                  {d.mdos.map((m) => (
                    <li key={`${m.openedAt}-${m.kind}`}>
                      <div><span className="tab muted">{mmss(m.t ?? m.openedAt)}</span> · <strong>{m.kind === 'gepland' ? 'Gepland MDO' : 'MDO op jouw verzoek'}</strong> · {m.roles}</div>
                      <div className="small">Vraag: {m.question}</div>
                      <div className="small">Toestand toen: {m.state}.</div>
                      {m.choice ? <div className="small">Jouw voorstel: <strong>{m.choice}</strong>{m.why ? ` — „${m.why}”` : ''}</div> : <div className="small">{m.t === null ? 'Het overleg werd niet afgerond.' : 'Geen voorstel.'}</div>}
                      {m.t !== null && <div className={`small ${m.adopted ? 'ok' : 'warn'}`}>{m.text}{m.executed ? ` ${m.executed}` : ''}</div>}
                      {m.checks.length > 0 && (
                        <div className="small">Overwegingen in je onderbouwing (trefwoorden, geen oordeel over de inhoud): {m.checks.map((c) => `${c.found ? '✓' : '○'} ${c.label}`).join(' · ')}</div>
                      )}
                      {(() => {
                        // Round 18B: the language model's feedback beside the keyword check (fallback without a key).
                        const rec = run.runner.mdos.find((r) => r.openedAt === m.openedAt && r.kind === m.kind);
                        return rec?.choice && rec.t !== null
                          ? <FeedbackBlock stateKey={mdoKey.bed(run.scenario.id, rec.openedAt)} request={requestFromScenario(run.scenario, rec.question, rec.choice, rec.why)} who="team" />
                          : null;
                      })()}
                      {m.options.length > 0 && (
                        <table className="mdo-table small">
                          <thead><tr><th scope="col">Optie</th><th scope="col">Voor</th><th scope="col">Tegen</th></tr></thead>
                          <tbody>
                            {m.options.map((o) => (
                              <tr key={o.label} className={o.chosen ? 'chosen' : undefined}>
                                <th scope="row">{o.label}{o.chosen ? ' (jouw voorstel)' : ''}{o.decided ? ' (besluit)' : ''}</th>
                                <td><ul>{o.pro.map((x) => <li key={x}>{x}</li>)}</ul></td>
                                <td><ul>{o.contra.map((x) => <li key={x}>{x}</li>)}</ul></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {m.panel.length > 0 && <div className="small">Wat het team weegt: <ul>{m.panel.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                      {m.sources.length > 0 && <div className="muted small">Richtlijnbasis: {m.sources.join('; ')}</div>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="small">Geen MDO in deze run.</p>
              )}
            </Panel>
          </section>
          <section id="d-patient" className="dsec" data-toc="Deze patiënt" data-group="Opnieuw">
            <Panel title="Deze patiënt" className="dpanel pt-variant">
              <p>{d.patient.text}</p>
              {d.patient.properties.length > 0 && (
                <table className="pt-props">
                  <thead><tr><th scope="col">Eigenschap (onbekend aan bed)</th><th scope="col">Deze patiënt</th><th scope="col">Typisch</th><th scope="col">Bij deze casus</th></tr></thead>
                  <tbody>
                    {d.patient.properties.map((p) => (
                      <tr key={p.id}>
                        <th scope="row">{p.label}{p.meaning && <div className="small">{p.meaning}</div>}<div className="muted small"><code>{p.id}</code></div></th>
                        <td className={`tab dir-${p.direction}`}>{num(p.value)}{unit(p.unit)} <span className="muted small">({p.direction})</span></td>
                        <td className="tab">{num(p.typical)}</td>
                        <td className="tab">{num(p.low)} – {num(p.high)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {r.variant > 0 && d.patient.severitySpread !== null && (
                <p className="small">Ernst van het beloop ({d.patient.severityLabel}): factor <strong className="tab">{fmt(d.patient.severity, 2)}</strong> (bij deze casus {fmt(1 - d.patient.severitySpread, 2)} – {fmt(1 + d.patient.severitySpread, 2)}).</p>
              )}
              {d.patient.starting.length > 0 && <p className="muted small">Gemeten bij de start: {d.patient.starting.map((p) => `${lcWord(p.label)} ${num(p.value)}${unit(p.unit)}`).join(', ')}.</p>}
              <p className="muted small">De variatie tussen patiënten is een eerste opzet (placeholder). Voor tamponade en nabloeding wordt ze bijgesteld met het verwachte beloop van clinici.</p>
              <div className="btnrow">
                <button className="btn primary" onClick={() => { startScenario(s.id, r.level, r.variant); navigate('ic', s.id); }}>Zelfde patiënt opnieuw</button>
                <button className="btn" onClick={() => { startScenario(s.id, r.level, newVariant()); navigate('ic', s.id); }}>Nieuwe patiënt</button>
                {r.variant > 0 && <button className="btn" onClick={() => { startScenario(s.id, r.level, 0); navigate('ic', s.id); }}>Standaardpatiënt</button>}
              </div>
            </Panel>
          </section>
          <section id="d-terugzetten" className="dsec" data-toc="Terugzetten">
            <RewindPanel run={run} />
          </section>
          <section id="d-watals" className="dsec" data-toc="Wat als">
            <WhatIfPanel run={run} />
          </section>
          {/* IC round 17.1 (H6, H9): which sentences of the handover were a clue and why; and when the learner asked for one.
              As before U4, right before the general learning points; restored after the merge of U4 lost it. */}
          <section id="d-aanwijzingen" className="dsec" data-toc="Aanwijzingen in de overdracht" data-group="Naslag">
            <Panel title="Aanwijzingen in de overdracht" className="dpanel">
              <ul className="bullets" data-testid="debrief-clues">{d.clues.map((c) => <li key={c.text}><strong>{c.text}</strong> {c.why}</li>)}</ul>
              {d.clueRequests.length > 0 && <ul className="bullets" data-testid="debrief-clue-requests">{d.clueRequests.map((c) => <li key={c.t}>{c.text}</li>)}</ul>}
              <p className="muted small">De aanwijzingen zijn een eerste opzet (placeholder), nog niet door een clinicus beoordeeld. Vragen om een aanwijzing telt niet mee in de score.</p>
            </Panel>
          </section>
          <section id="d-leerpunten" className="dsec" data-toc="Algemene leerpunten">
            <Panel title="Algemene leerpunten van dit scenario" className="dpanel">
              <ul className="bullets">{d.learningPoints.map((x) => <li key={x}>{x}</li>)}</ul>
            </Panel>
          </section>
          <section id="d-beperkingen" className="dsec" data-toc="Beperkingen van het model">
            <Panel title="Beperkingen van het model" className="dpanel limits">
              <ul className="bullets">{d.limitations.map((x) => <li key={x}>{x}</li>)}</ul>
              <p className="muted small">Klinische review van dit scenario: <strong>{d.review.validation_status}</strong> · auteur {d.review.author} · reviewer {d.review.reviewer ?? '–'}.</p>
            </Panel>
          </section>
          <section id="d-achtergrond" className="dsec" data-toc="Achtergrond">
            <Panel title="Achtergrond" className="dpanel">
              {d.references.length ? (
                <ul className="bullets">{d.references.map((x) => <li key={x.link}><a href={x.link} target="_blank" rel="noreferrer">{x.title}</a> — {x.authors}, {x.source}</li>)}</ul>
              ) : (
                <p className="muted">Nog geen achtergrondmateriaal. Alleen door de gebruiker aangeleverde of door de bouwer zelf gecontroleerde links worden hier getoond (§18); er zijn geen titels of links verzonnen.</p>
              )}
            </Panel>
          </section>
          <section id="d-replay" className="dsec" data-toc="Replay en export">
            <Panel title="Replay en export" className="dpanel">
              <p className="muted small">Een replay speelt hetzelfde runlog (engine {r.runlog.engine_version}, scenario {s.version}, patiënt {r.variant ? `nr. ${r.variant}` : 'standaard'}, seed {r.runlog.seed}, {r.runlog.actions.length} acties) opnieuw af.</p>
              <div className="btnrow">
                <button className="btn" onClick={checkReplay}>Replay controleren</button>
                <button className="btn" onClick={() => download(`runlog-${s.id}-${Date.now()}.json`, JSON.stringify(r.runlog, null, 2))}>Runlog exporteren</button>
                <button className="btn" onClick={() => download(`debrief-${s.id}.md`, debriefMarkdown(run), 'text/markdown')}>Verslag exporteren</button>
              </div>
              <div className="btnrow">
                <CopyButton label="Kopieer runlog" text={() => JSON.stringify(r.runlog, null, 2)} />
                <CopyButton label="Kopieer verslag" text={() => debriefMarkdown(run)} />
              </div>
              {rep && (
                <p className={rep.identical ? 'ok' : 'warn'} role="status">
                  {rep.identical ? 'Replay identiek' : rep.identical === null ? 'Geen opgeslagen uitkomsthash om mee te vergelijken' : 'Replay wijkt af'}: hash {rep.hash} {rep.identical !== null ? `(${rep.identical ? '=' : '≠'} ${r.runlog.outcome_hash})` : ''} · {fmt(rep.ms)} ms
                </p>
              )}
              <div className="btnrow">
                <button className="btn" onClick={() => navigate('review', 'laatste')}>Naar reviewmodus</button>
                <button className="btn" onClick={() => navigate('ic')}>Andere scenario’s</button>
              </div>
            </Panel>
          </section>
        </main>
      </div>
    </div>
  );
}
