// Review R18 (issue #122), B2–B4 en B6: de sleutel en de proxy, late antwoorden, lege antwoorden en mislukt wissen.
// Geen echte API-aanroep: het taalmodel is een nep-client of een nep-fetch.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MDO_CASES } from '../mdo/cases';
import {
  askFeedback, clearLlmKey, clearLlmProxy, feedbackState, hasLlmKey, LLM_MODEL, LLM_STORAGE_KEY, llmConfig, llmEnabled,
  llmStatus, mdoKey, requestFromCase, requestSignature, resetFeedback, saveLlmKey, startFeedback,
  type Feedback, type FeedbackProvider, type FeedbackRequest,
} from './index';
import { FeedbackBlock, LLM_CLEAR_FAILED, LLM_CLEARED, LlmKeyControl } from './FeedbackView';
import { LlmAnswerError, llmProvider, makeClient, toFeedback, type LlmAnswer, type LlmClient } from './llm';

const M2 = MDO_CASES.find((c) => c.id === 'M2')!;
const WHY = 'Twee aanvallen ondanks propranolol zijn een reden om niet af te wachten. De klepring is klein, dus een transannulaire patch is waarschijnlijk.';
const req = (keuze = 'correctie'): FeedbackRequest => requestFromCase(M2, keuze, WHY);
const OTHER = M2.options.find((o) => o.id !== 'correctie')!.id;

const answer = (over: Partial<LlmAnswer> = {}): LlmAnswer => ({
  afwegingen: M2.panel.map((_, i) => ({ id: `A${i + 1}`, status: 'inhoudelijk_juist' as const, toelichting: `t${i + 1}` })),
  klopt_niet: [],
  vervolgvraag: 'Hoe zwaar weegt de ervaring van het centrum?',
  samenvatting: 'Goed begin.',
  ...over,
});
const CFG = { apiKey: 'test-sleutel' };

let store: Map<string, string>;
let fail: { set?: boolean; remove?: boolean };
beforeEach(() => {
  store = new Map();
  fail = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { if (fail.set) throw new Error('geweigerd'); store.set(k, v); },
    removeItem: (k: string) => { if (fail.remove) throw new Error('geweigerd'); store.delete(k); },
  });
  resetFeedback();
});
afterEach(() => vi.unstubAllGlobals());

/** A fetch that records where each request goes and with which credentials, and answers 401. */
function recordingFetch() {
  const seen: { url: string; auth: string | null; apiKey: string | null; body: string }[] = [];
  const fetch = (async (url: string | URL, init?: RequestInit) => {
    const h = new Headers(init?.headers);
    seen.push({ url: String(url), auth: h.get('authorization'), apiKey: h.get('x-api-key'), body: String(init?.body ?? '') });
    return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'nee' } }), { status: 401, headers: { 'content-type': 'application/json' } });
  }) as typeof globalThis.fetch;
  return { seen, fetch };
}

describe('review R18 B2: een proxy krijgt de persoonlijke sleutel niet', () => {
  it('de proef van de reviewer: opgeslagen proxy, daarna een sleutel: één verzoek naar de proxy, zonder sleutel', async () => {
    store.set(LLM_STORAGE_KEY, JSON.stringify({ proxy: 'https://proxy.invalid' }));
    expect(saveLlmKey('dummy18')).toBe(true);
    const { seen, fetch } = recordingFetch();
    const f = await askFeedback(req(), { config: { ...llmConfig()!, fetch } });
    expect(f.bron).toBe('trefwoorden');
    expect(seen).toHaveLength(1);
    expect(seen[0]!.url).toBe('https://proxy.invalid/v1/messages');
    expect(seen[0]!.auth).toBeNull();
    expect(seen[0]!.apiKey).toBeNull();
    expect(JSON.stringify(seen)).not.toContain('dummy18');
  });
  it('de andere volgorde: eerst een sleutel, daarna een proxy in de opslag: ook zonder sleutel naar de proxy', async () => {
    expect(saveLlmKey('dummy18')).toBe(true);
    store.set(LLM_STORAGE_KEY, JSON.stringify({ ...(JSON.parse(store.get(LLM_STORAGE_KEY)!) as object), proxy: 'https://proxy.invalid' }));
    expect(llmConfig()).toEqual({ apiKey: null, baseURL: 'https://proxy.invalid' });
    const { seen, fetch } = recordingFetch();
    await askFeedback(req(), { config: { ...llmConfig()!, fetch } });
    expect(seen.map((s) => [s.url, s.auth, s.apiKey])).toEqual([['https://proxy.invalid/v1/messages', null, null]]);
  });
  it('ook een met de hand samengestelde configuratie met sleutel én proxy stuurt de sleutel niet mee', async () => {
    const { seen, fetch } = recordingFetch();
    const cfg = { apiKey: 'dummy18', baseURL: 'https://proxy.invalid', fetch };
    await llmProvider(cfg, makeClient(cfg)).give(req()).catch(() => undefined);
    expect(seen).toHaveLength(1);
    expect(JSON.stringify(seen)).not.toContain('dummy18');
  });
  it('zonder proxy gaat de sleutel naar de API van Anthropic, en alleen daarheen', async () => {
    saveLlmKey('dummy18');
    const { seen, fetch } = recordingFetch();
    await askFeedback(req(), { config: { ...llmConfig()!, fetch } });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.url).toBe('https://api.anthropic.com/v1/messages');
    expect(seen[0]!.apiKey ?? seen[0]!.auth).toMatch(/dummy18$/);
  });
  it('de stand noemt de werkelijke bestemming en of er een sleutel is opgeslagen', () => {
    expect(llmStatus()).toEqual({ modus: 'geen', bestemming: null, sleutelOpgeslagen: false });
    saveLlmKey('dummy18');
    expect(llmStatus()).toEqual({ modus: 'direct', bestemming: 'https://api.anthropic.com', sleutelOpgeslagen: true });
    store.set(LLM_STORAGE_KEY, JSON.stringify({ sleutel: 'dummy18', proxy: 'https://proxy.invalid' }));
    expect(llmStatus()).toEqual({ modus: 'proxy', bestemming: 'https://proxy.invalid', sleutelOpgeslagen: true });
    // After clearing the key the proxy still stands: feedback is on, but no key is "set".
    expect(clearLlmKey()).toBe(true);
    expect(llmStatus()).toEqual({ modus: 'proxy', bestemming: 'https://proxy.invalid', sleutelOpgeslagen: false });
    expect(hasLlmKey()).toBe(false);
    expect(llmEnabled()).toBe(true);
    expect(clearLlmProxy()).toBe(true);
    expect(llmStatus().modus).toBe('geen');
    expect(store.size).toBe(0);
  });
  it('Instellingen toont de bestemming: Anthropic bij een sleutel, de proxy (zonder sleutel) bij een proxy', () => {
    const html = () => renderToStaticMarkup(createElement(LlmKeyControl));
    expect(html()).toMatch(/Geen sleutel: je krijgt de trefwoordcontrole/);
    saveLlmKey('dummy18');
    expect(html()).toMatch(/gaan naar de API van Anthropic \(https:\/\/api\.anthropic\.com\), met je sleutel/);
    expect(html()).not.toContain('dummy18');
    store.set(LLM_STORAGE_KEY, JSON.stringify({ sleutel: 'dummy18', proxy: 'https://proxy.invalid' }));
    expect(html()).toMatch(/gaan naar de proxy https:\/\/proxy\.invalid, niet rechtstreeks naar Anthropic/);
    expect(html()).toMatch(/Je opgeslagen sleutel wordt niet naar de proxy gestuurd/);
    expect(html()).toContain('Proxy verwijderen');
    clearLlmKey();
    expect(html()).not.toMatch(/Sleutel ingesteld/);
    expect(html()).toMatch(/Er is geen sleutel opgeslagen/);
  });
});

/** A provider whose answers the test releases by hand, in any order. */
function deferredProvider() {
  const pending: { req: FeedbackRequest; resolve: (f: Feedback) => void }[] = [];
  const provider = (): FeedbackProvider => ({
    id: 'taalmodel',
    give: (r) => new Promise<Feedback>((resolve) => pending.push({ req: r, resolve })),
  });
  const model = (r: FeedbackRequest, tag: string): Feedback => ({ ...toFeedback(r, answer({ samenvatting: tag }), LLM_MODEL) });
  return { pending, provider, model };
}

describe('review R18 B3: een antwoord hoort bij zijn eigen aanvraag en poging', () => {
  const key = mdoKey.module('M2');
  it('de proef van de reviewer: een oud modelantwoord overschrijft de terugval van een nieuwe poging niet', async () => {
    const d = deferredProvider();
    const first = startFeedback(key, req(), { config: CFG, provider: d.provider });
    resetFeedback(key);
    const second = await startFeedback(key, req(OTHER), { config: null });
    expect(second.bron).toBe('trefwoorden');
    expect(feedbackState(key)?.feedback?.bron).toBe('trefwoorden');
    d.pending[0]!.resolve(d.model(req(), 'oud'));
    await first;
    expect(feedbackState(key)?.feedback?.bron).toBe('trefwoorden');
    expect(feedbackState(key)?.aanvraag).toBe(requestSignature(req(OTHER)));
  });
  it('zonder reset: dezelfde tekst met een andere keuze is een nieuwe aanvraag, geen hergebruik', async () => {
    const d = deferredProvider();
    const opts = { config: CFG, provider: d.provider };
    const a = startFeedback(key, req(), opts);
    d.pending[0]!.resolve(d.model(req(), 'eerste keuze'));
    const fa = await a;
    const b = startFeedback(key, req(OTHER), opts);
    expect(d.pending).toHaveLength(2);
    expect(d.pending[1]!.req.keuze).not.toBe(d.pending[0]!.req.keuze);
    d.pending[1]!.resolve(d.model(req(OTHER), 'tweede keuze'));
    const fb = await b;
    expect(fb).not.toBe(fa);
    expect(feedbackState(key)?.feedback?.samenvatting).toBe('tweede keuze');
    // Exactly the same request again is asked once.
    await startFeedback(key, req(OTHER), opts);
    expect(d.pending).toHaveLength(2);
  });
  it('beide antwoordvolgordes: het antwoord van de laatste aanvraag blijft staan', async () => {
    for (const order of [[0, 1], [1, 0]]) {
      resetFeedback(key);
      const d = deferredProvider();
      const opts = { config: CFG, provider: d.provider };
      const a = startFeedback(key, req(), opts);
      const b = startFeedback(key, req(OTHER), opts);
      const answers = [d.model(req(), 'eerste'), d.model(req(OTHER), 'tweede')];
      for (const i of order) d.pending[i]!.resolve(answers[i]!);
      await Promise.all([a, b]);
      expect(feedbackState(key)?.feedback?.samenvatting, order.join()).toBe('tweede');
    }
  });
  it('dezelfde aanvraag opnieuw na een reset: het antwoord van de oude poging telt niet voor de nieuwe', async () => {
    const d = deferredProvider();
    const opts = { config: CFG, provider: d.provider };
    const a = startFeedback(key, req(), opts);
    resetFeedback(key);
    const b = startFeedback(key, req(), opts);
    expect(d.pending).toHaveLength(2);
    d.pending[0]!.resolve(d.model(req(), 'oude poging'));
    await a;
    expect(feedbackState(key)?.feedback).toBeNull();
    d.pending[1]!.resolve(d.model(req(), 'nieuwe poging'));
    await b;
    expect(feedbackState(key)?.feedback?.samenvatting).toBe('nieuwe poging');
  });
  it('een oud antwoord na een reset zonder nieuwe aanvraag verandert niets', async () => {
    const d = deferredProvider();
    const a = startFeedback(key, req(), { config: CFG, provider: d.provider });
    resetFeedback(key);
    d.pending[0]!.resolve(d.model(req(), 'oud'));
    await a;
    expect(feedbackState(key)).toBeUndefined();
  });
  it('het scherm toont feedback alleen bij dezelfde aanvraag: een andere keuze met dezelfde tekst krijgt de terugval', async () => {
    const d = deferredProvider();
    const a = startFeedback(key, req(), { config: CFG, provider: d.provider });
    d.pending[0]!.resolve(d.model(req(), 'eerste keuze'));
    await a;
    const html = (r: FeedbackRequest) => renderToStaticMarkup(createElement(FeedbackBlock, { stateKey: key, request: r, who: 'panel' }));
    expect(html(req())).toContain('data-testid="llm-label"');
    expect(html(req(OTHER))).toContain('data-testid="llm-terugval"');
    expect(html(req(OTHER))).not.toContain('eerste keuze');
  });
});

describe('review R18 B4: een antwoord zonder tekst is onbruikbaar', () => {
  const client = (a: LlmAnswer) => ({ messages: { parse: () => Promise.resolve({ stop_reason: 'end_turn', parsed_output: a, model: LLM_MODEL, content: [] }) } }) as unknown as LlmClient;
  const ask = (a: LlmAnswer) => askFeedback(req(), { config: CFG, provider: (cfg) => llmProvider(cfg, client(a)) });
  it('de proef van de reviewer: vier keer "inhoudelijk juist" met lege teksten geeft de trefwoordcontrole met de reden', async () => {
    const f = await ask({ afwegingen: M2.panel.map((_, i) => ({ id: `A${i + 1}`, status: 'inhoudelijk_juist', toelichting: ' ' })), klopt_niet: [], vervolgvraag: '', samenvatting: '' });
    expect(f.bron).toBe('trefwoorden');
    expect(f.terugval).toMatch(/zonder toelichting, vervolgvraag of samenvatting/);
    expect(f.afwegingen.some((a) => a.status === 'inhoudelijk_juist')).toBe(false);
    const html = renderToStaticMarkup(createElement(FeedbackBlock, { stateKey: 'geen', request: req(), who: 'panel' }));
    expect(html).not.toContain('genoemd en inhoudelijk juist');
  });
  it('elke verplichte tekst apart: één lege toelichting, vervolgvraag, samenvatting of regel onder "klopt niet"', async () => {
    const blanks: Partial<LlmAnswer>[] = [
      { afwegingen: answer().afwegingen.map((a, i) => (i === 2 ? { ...a, toelichting: '\n\t ' } : a)) },
      { vervolgvraag: '   ' },
      { samenvatting: '' },
      { klopt_niet: ['De klepring is niet klein.', ' '] },
    ];
    for (const over of blanks) {
      expect(() => toFeedback(req(), answer(over), LLM_MODEL), JSON.stringify(over)).toThrow(LlmAnswerError);
      expect((await ask(answer(over))).bron).toBe('trefwoorden');
    }
  });
  it('een volledig antwoord blijft feedback van het taalmodel, met de teksten zonder spaties eromheen', async () => {
    const f = await ask(answer({ samenvatting: '  Goed begin.  ' }));
    expect(f.bron).toBe('taalmodel');
    expect(f.samenvatting).toBe('Goed begin.');
  });
});

describe('review R18 B6: wissen meldt alleen succes als de sleutel weg is', () => {
  it('de proef van de reviewer: verwijderen mislukt: de sleutel staat er nog en wissen zegt dat', () => {
    store.set(LLM_STORAGE_KEY, JSON.stringify({ sleutel: 'dummy18' }));
    fail.remove = true;
    expect(clearLlmKey()).toBe(false);
    expect(hasLlmKey()).toBe(true);
    expect(llmConfig()?.apiKey).toBe('dummy18');
  });
  it('met een proxy erbij mislukt het schrijven: de sleutel staat er nog', () => {
    store.set(LLM_STORAGE_KEY, JSON.stringify({ sleutel: 'dummy18', proxy: 'https://proxy.invalid' }));
    fail.set = true;
    expect(clearLlmKey()).toBe(false);
    expect(hasLlmKey()).toBe(true);
  });
  it('een opslag die zwijgend niets doet, telt ook als mislukt', () => {
    store.set(LLM_STORAGE_KEY, JSON.stringify({ sleutel: 'dummy18' }));
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: () => undefined, removeItem: () => undefined });
    expect(clearLlmKey()).toBe(false);
    expect(saveLlmKey('andere')).toBe(false);
  });
  it('wissen dat lukt: de sleutel is weg', () => {
    saveLlmKey('dummy18');
    expect(clearLlmKey()).toBe(true);
    expect(hasLlmKey()).toBe(false);
    expect(store.size).toBe(0);
  });
  it('de knop heeft voor beide uitkomsten een eigen melding', () => {
    expect(LLM_CLEARED).toMatch(/gewist/);
    expect(LLM_CLEAR_FAILED).toMatch(/mislukt/);
    expect(LLM_CLEAR_FAILED).toMatch(/staat nog in deze browser/);
  });
});
