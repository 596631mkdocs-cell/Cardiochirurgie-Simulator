import { useEffect, useState } from 'react';
import { rationaleQuality, rationaleRejectText, type RationaleVerdict } from '@dsim/scenario';
import { FeedbackBlock } from '../feedback/FeedbackView';
import { mdoKey, noteRejected, requestFromCase, resetFeedback, startFeedback } from '../feedback';
import { MDO_CASES, MDO_SOURCES, rationaleCheck, type MdoCase } from '../mdo/cases';
import { navigate } from '../router';
import { startScenario } from '../sim/session';
import { AppHeader, Disclaimer, P, Panel } from '../ui';

const POP: Record<MdoCase['population'], string> = { neonaat: 'Neonaat', zuigeling: 'Zuigeling', kind: 'Kind', volwassene: 'Volwassene' };

/** MDO module: present a case, choose a strategy, justify it, then compare with the panel's considerations. */
export function Mdo({ param }: { param?: string }) {
  const c = MDO_CASES.find((x) => x.id === param);
  if (!c) return <MdoList />;
  return <MdoCaseView key={c.id} c={c} />;
}

function MdoList() {
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="home">
        <p className="home-intro">Voorbespreking in het hartteam. Je krijgt een casus, kiest een beleid en onderbouwt het; daarna zie je wat een (fictief) panel zou afwegen. Er is niet altijd één juist antwoord. De paneloverwegingen zijn een eerste opzet van de bouwer en nog niet door experts beoordeeld <P />.</p>
        <p className="muted">Het MDO als beslismoment tijdens een dienst zit in de complexe IC-casussen (V4, V7 en K6): daar komt het team aan bed bij elkaar en heeft je besluit gevolgen. De vroegere casus M4 is opgegaan in een van die IC-casussen.</p>
        <div className="scen-grid">
          {MDO_CASES.map((c) => (
            <Panel key={c.id} title={`${c.id} · ${POP[c.population]}`} className="scen-card">
              <h3 className="scen-title">{c.title}</h3>
              <p className="muted">{c.summary}</p>
              <p className="muted small">{c.options.length} opties{c.sources.length ? ` · richtlijnbasis: ${c.sources.join(', ')}` : ' · geen specifieke Europese richtlijn; gangbare praktijk'}</p>
              <div className="scen-actions">
                <button className="btn primary big" onClick={() => navigate('mdo', c.id)}>Casus openen</button>
              </div>
            </Panel>
          ))}
        </div>
      </main>
    </div>
  );
}

function MdoCaseView({ c }: { c: MdoCase }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [why, setWhy] = useState('');
  const [revealed, setRevealed] = useState(false);
  // Round 18A: the panel first checks it can follow the rationale; only then does it say anything about the choice.
  const [rejected, setRejected] = useState<RationaleVerdict | null>(null);
  const check = rationaleCheck(c, why);
  const chosen = c.options.find((o) => o.id === choice);
  const agrees = choice !== null && c.tendency.options.includes(choice);
  const key = mdoKey.module(c.id);
  // A fresh visit of the case starts without the rejections and feedback of an earlier visit.
  useEffect(() => resetFeedback(key), [key]);
  const submit = () => {
    if (!choice) return;
    const verdict = rationaleQuality(c.keys, why, c.options.map((o) => o.label));
    if (verdict !== 'te_volgen') {
      setRejected(verdict);
      noteRejected(key, why);
      return;
    }
    setRejected(null);
    setRevealed(true);
    void startFeedback(key, requestFromCase(c, choice, why.trim()));
  };
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="mdo">
        <div className="mdo-head">
          <button className="btn" onClick={() => navigate('mdo')}>Alle casussen</button>
          <h1>{c.id} · {c.title}</h1>
          <span className="muted">{POP[c.population]} · fictieve patiënt</span>
        </div>
        <div className="mdo-grid">
          <Panel title="Casus" className="mdo-case">
            <p>{c.summary}</p>
            {c.sections.map((s) => (
              <div key={s.title} className="mdo-sec">
                <h3>{s.title}</h3>
                <ul>{s.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              </div>
            ))}
            <p className="mdo-q"><strong>Vraag aan het MDO:</strong> {c.question}</p>
            {c.scenario && (
              <p className="muted small">
                Deze patiënt kun je ook op de IC behandelen:{' '}
                <button className="btn" onClick={() => { startScenario(c.scenario as string); navigate('ic', c.scenario as string); }}>Open scenario {c.scenario}</button>
              </p>
            )}
          </Panel>
          <Panel title="Jouw voorstel" className="mdo-you">
            <fieldset className="field">
              <legend>Beleid</legend>
              <div className="mdo-options" role="radiogroup" aria-label="Beleid">
                {c.options.map((o) => (
                  <button key={o.id} role="radio" aria-checked={choice === o.id} className={`mdo-opt${choice === o.id ? ' on' : ''}`} onClick={() => { setChoice(o.id); setRevealed(false); setRejected(null); }} disabled={revealed}>
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="mdo-why">
              <span>Onderbouwing (wat weeg je af, wat zou je het team en de ouders of de patiënt vertellen?)</span>
              <textarea rows={6} value={why} onChange={(e) => { setWhy(e.target.value); setRejected(null); }} disabled={revealed} placeholder="Bijvoorbeeld: welke factoren beslissen hier, welke risico’s neem je, wat is het alternatief?" />
            </label>
            <button className="btn primary big" disabled={!choice || revealed} onClick={submit}>
              Voorleggen aan het panel
            </button>
            {rejected && <p className="warn" role="alert" data-testid="mdo-niet-te-volgen">{rationaleRejectText(rejected, 'panel')}</p>}
            {!choice && <p className="muted small">Kies een beleid en schrijf een onderbouwing. Het panel kijkt eerst of het je onderbouwing kan volgen; pas dan zegt het iets over je keuze.</p>}
          </Panel>
        </div>
        {revealed && chosen && (
          <div className="mdo-grid">
            <Panel title="Wat het panel afweegt" className="mdo-panel">
              <ul>{c.panel.map((l) => <li key={l}>{l}</li>)}</ul>
              <h3>Oordeel over je keuze</h3>
              <p className={agrees ? 'ok' : 'warn'} data-testid="mdo-oordeel-keuze">
                {agrees ? 'Je keuze valt binnen wat het panel verdedigbaar vindt.' : 'Het panel kiest hier anders.'} {c.tendency.text} <P title="Paneloverweging van de bouwer; nog niet door experts beoordeeld" />
              </p>
              <p className="muted small" data-testid="mdo-oordeel-uitleg">Dit oordeel gaat over de keuze, niet over je onderbouwing. Over de onderbouwing gaat het blok "Jouw onderbouwing".</p>
              <h3>Per optie</h3>
              <table className="mdo-table">
                <thead><tr><th scope="col">Optie</th><th scope="col">Voor</th><th scope="col">Tegen</th></tr></thead>
                <tbody>
                  {c.options.map((o) => (
                    <tr key={o.id} className={o.id === choice ? 'chosen' : undefined}>
                      <th scope="row">{o.label}{o.id === choice ? ' (jouw keuze)' : ''}</th>
                      <td><ul>{o.pro.map((x) => <li key={x}>{x}</li>)}</ul></td>
                      <td><ul>{o.contra.map((x) => <li key={x}>{x}</li>)}</ul></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="Jouw onderbouwing" className="mdo-feedback">
              <p className="muted small">Eenvoudige trefwoordcontrole: welke overwegingen noemde je? Dit is geen beoordeling van de inhoud.</p>
              <ul className="mdo-check">
                {check.map((k) => <li key={k.label} className={k.found ? 'ok' : 'miss'}>{k.found ? '✓' : '○'} {k.label}</li>)}
              </ul>
              {choice && <FeedbackBlock stateKey={key} request={requestFromCase(c, choice, why.trim())} who="panel" />}
              {c.sources.length > 0 ? (
                <>
                  <h3>Richtlijnbasis</h3>
                  <ul className="small">{c.sources.map((s) => <li key={s}>{MDO_SOURCES[s] ?? s}</li>)}</ul>
                </>
              ) : (
                <p className="muted small">Voor deze vraag is geen specifieke Europese richtlijn gebruikt; de overwegingen volgen de gangbare praktijk en moeten door experts worden vastgesteld.</p>
              )}
              <button className="btn" onClick={() => { setRevealed(false); setChoice(null); setWhy(''); setRejected(null); resetFeedback(key); }}>Opnieuw</button>
            </Panel>
          </div>
        )}
      </main>
    </div>
  );
}
