import { useState, useSyncExternalStore } from 'react';
import {
  clearLlmKey, clearLlmProxy, feedbackState, feedbackVersion, keywordFeedback, LLM_MODEL, llmEnabled, llmStatus, NO_LLM,
  requestSignature, saveLlmKey, subscribeFeedback, type FeedbackRequest, type FeedbackStatus, type LlmStatus,
} from './index';

/** What the Wissen button says (review R18 B6): success only when the key is really gone. */
export const LLM_CLEARED = 'Sleutel gewist.';
export const LLM_CLEAR_FAILED = 'Wissen is mislukt: de sleutel staat nog in deze browser en wordt nog gebruikt. Wis de sitegegevens in je browser om hem te verwijderen.';
export const LLM_PROXY_CLEARED = 'Proxy verwijderd.';
export const LLM_PROXY_CLEAR_FAILED = 'Verwijderen is mislukt: de proxy staat nog in deze browser en wordt nog gebruikt.';

/** Where the case and the rationale go, and with which key (review R18 B2): the real destination, per mode. */
export function llmDestinationText(st: LlmStatus): string {
  if (st.modus === 'proxy') {
    return `De casus en je onderbouwing gaan naar de proxy ${st.bestemming}, niet rechtstreeks naar Anthropic. ${st.sleutelOpgeslagen ? 'Je opgeslagen sleutel wordt niet naar de proxy gestuurd.' : 'Er is geen sleutel opgeslagen.'} Een sleutel die je hier invult, wordt bewaard maar niet gebruikt zolang de proxy is ingesteld.`;
  }
  if (st.modus === 'direct') return `Sleutel ingesteld: de casus en je onderbouwing gaan naar de API van Anthropic (${st.bestemming}), met je sleutel.`;
  return 'Geen sleutel: je krijgt de trefwoordcontrole en er wordt niets verstuurd.';
}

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
  // The feedback belongs to one request: the same text with another choice is not this one (review R18 B3).
  const same = s?.aanvraag === requestSignature(request);
  const pending = same && s?.feedback === null;
  const f = same && s?.feedback
    ? s.feedback
    : { ...keywordFeedback(request), terugval: llmEnabled() ? 'voor deze onderbouwing is in deze sessie geen feedback gevraagd' : NO_LLM };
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
  const st = llmStatus();
  return (
    <fieldset className="llm-key" data-testid="llm-sleutel">
      <legend>Feedback door een taalmodel (MDO)</legend>
      <p className="muted small">
        Optioneel. Met je eigen Anthropic API-sleutel geeft een taalmodel feedback op je MDO-onderbouwing. De sleutel blijft alleen in deze browser en gaat alleen naar de API van Anthropic. Niet gevalideerd; het besluit en de score hangen er niet van af.
      </p>
      <input type="password" autoComplete="off" spellCheck={false} aria-label="API-sleutel voor het taalmodel" placeholder={st.sleutelOpgeslagen ? 'Sleutel opgeslagen' : 'sk-ant-…'} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="llm-key-actions">
        <button type="button" className="btn" disabled={!draft.trim()} onClick={() => { setNote(saveLlmKey(draft) ? 'Opgeslagen in deze browser.' : 'Opslaan is mislukt: deze browser staat het niet toe.'); setDraft(''); }}>Opslaan</button>
        <button type="button" className="btn" disabled={!st.sleutelOpgeslagen} onClick={() => setNote(clearLlmKey() ? LLM_CLEARED : LLM_CLEAR_FAILED)}>Wissen</button>
        {st.modus === 'proxy' && <button type="button" className="btn" data-testid="llm-proxy-weg" onClick={() => setNote(clearLlmProxy() ? LLM_PROXY_CLEARED : LLM_PROXY_CLEAR_FAILED)}>Proxy verwijderen</button>}
      </div>
      <p className={st.modus === 'proxy' ? 'warn small' : 'muted small'} role="status" data-testid="llm-sleutel-stand">{llmDestinationText(st)} {note}</p>
    </fieldset>
  );
}
