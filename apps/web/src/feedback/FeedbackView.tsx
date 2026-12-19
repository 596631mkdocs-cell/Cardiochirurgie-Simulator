import { useState, useSyncExternalStore } from 'react';
import {
  clearLlmKey, feedbackState, feedbackVersion, hasLlmKey, keywordFeedback, LLM_MODEL, saveLlmKey, subscribeFeedback,
  type FeedbackRequest, type FeedbackStatus,
} from './index';

const STATUS: Record<FeedbackStatus, string> = {
  inhoudelijk_juist: '✓ genoemd en inhoudelijk juist',
  genoemd: '◐ genoemd, niet uitgewerkt of niet juist',
  ontbreekt: '○ ontbreekt',
};

function useFeedbackStore() {
  useSyncExternalStore(subscribeFeedback, feedbackVersion, feedbackVersion);
}

/**
 * Round 18B: the feedback on one MDO rationale, beside the keyword check. `request` is what the feedback was (or would
 * be) asked on: when nothing was asked in this session (no key, or a run from earlier), the keyword fallback is shown.
 */
export function FeedbackBlock({ stateKey, request, who }: { stateKey: string; request: FeedbackRequest; who: 'panel' | 'team' }) {
  useFeedbackStore();
  const s = feedbackState(stateKey);
  const rejected = s?.afgewezen.length ?? 0;
  const pending = s?.onderbouwing === request.onderbouwing && s.feedback === null;
  const f = s?.onderbouwing === request.onderbouwing && s.feedback
    ? s.feedback
    : { ...keywordFeedback(request), terugval: hasLlmKey() ? 'voor deze onderbouwing is in deze sessie geen feedback gevraagd' : 'geen sleutel voor het taalmodel ingesteld (Instellingen)' };
  return (
    <div className="mdo-llm" data-testid="mdo-llm">
      <h3>Feedback op je onderbouwing</h3>
      {rejected > 0 && (
        <p className="muted small" data-testid="mdo-afgewezen">
          {who === 'panel' ? 'Het panel' : 'Het team'} kon eerder {rejected === 1 ? 'een onderbouwing' : `${rejected} onderbouwingen`} niet volgen en vroeg om een nieuwe.
        </p>
      )}
      {pending ? (
        <p className="muted small" role="status" data-testid="llm-bezig">Het taalmodel leest je onderbouwing (hooguit enkele seconden)…</p>
      ) : (
        <>
          {f.bron === 'taalmodel' ? (
            <p className="llm-label" data-testid="llm-label">
              Feedback door een taalmodel ({f.model ?? LLM_MODEL}), niet gevalideerd. Het leest alleen langs de afwegingen van deze casus; het besluit, de gevolgen en de score hangen er niet van af.
            </p>
          ) : (
            <p className="muted small" data-testid="llm-terugval">Geen feedback door een taalmodel: {f.terugval}. Je ziet de trefwoordcontrole; die zegt niet of iets klopt.</p>
          )}
          {f.bron === 'taalmodel' && (
            <ul className="mdo-llm-items">
              {f.afwegingen.map((a) => (
                <li key={a.afweging} className={a.status === 'inhoudelijk_juist' ? 'ok' : 'miss'}>
                  <span className="llm-status">{STATUS[a.status]}</span>: {a.afweging} <span className="muted">{a.toelichting}</span>
                </li>
              ))}
            </ul>
          )}
          {f.kloptNiet.length > 0 && (
            <>
              <h4>Wat niet klopt</h4>
              <ul data-testid="llm-klopt-niet">{f.kloptNiet.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          )}
          <p data-testid="llm-vraag"><strong>{who === 'panel' ? 'Het panel' : 'Het team'} vraagt nog:</strong> {f.vervolgvraag}</p>
          <p className="small" data-testid="llm-samenvatting">{f.samenvatting}</p>
        </>
      )}
    </div>
  );
}

/** Round 18B: the key field in the settings. The key stays in this browser only. */
export function LlmKeyControl() {
  useFeedbackStore();
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const has = hasLlmKey();
  return (
    <fieldset className="llm-key" data-testid="llm-sleutel">
      <legend>Feedback door een taalmodel (MDO)</legend>
      <p className="muted small">
        Optioneel. Met je eigen Anthropic API-sleutel geeft een taalmodel feedback op je MDO-onderbouwing. De sleutel blijft alleen in deze browser. De casus en je onderbouwing gaan naar de API van Anthropic. Niet gevalideerd; het besluit en de score hangen er niet van af.
      </p>
      <input type="password" autoComplete="off" spellCheck={false} aria-label="API-sleutel voor het taalmodel" placeholder={has ? 'Sleutel ingesteld' : 'sk-ant-…'} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="llm-key-actions">
        <button type="button" className="btn" disabled={!draft.trim()} onClick={() => { setNote(saveLlmKey(draft) ? 'Opgeslagen in deze browser.' : 'Deze browser staat opslaan niet toe.'); setDraft(''); }}>Opslaan</button>
        <button type="button" className="btn" disabled={!has} onClick={() => { clearLlmKey(); setNote('Sleutel gewist.'); }}>Wissen</button>
      </div>
      <p className="muted small" role="status" data-testid="llm-sleutel-stand">{has ? 'Sleutel ingesteld: feedback door een taalmodel staat aan.' : 'Geen sleutel: je krijgt de trefwoordcontrole.'} {note}</p>
    </fieldset>
  );
}
