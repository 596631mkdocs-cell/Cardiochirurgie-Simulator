import Anthropic from '@anthropic-ai/sdk';
import { MDO_LABEL, type MdoOption, type Scenario } from '@dsim/scenario';
import type { MdoCase } from '../mdo/cases';
import { keywordFeedback } from './keyword';
import { LLM_TIMEOUT_MS, LlmAnswerError, llmProvider, type LlmConfig } from './llm';
import type { Feedback, FeedbackProvider, FeedbackRequest } from './types';

export type { Feedback, FeedbackProvider, FeedbackRequest, FeedbackStatus } from './types';
export { keywordFeedback, keywordProvider } from './keyword';
export { LLM_MODEL, LLM_TIMEOUT_MS, llmProvider } from './llm';

// ---------------------------------------------------------------------------------------------------------------
// The key: only in localStorage, under its own name (not in the settings, not in any export), never in the build.

/** Its own storage name, outside the `dsim.r1a.` prefix of the settings and the runs. */
export const LLM_STORAGE_KEY = 'dsim.taalmodel';

interface Stored { sleutel?: string; proxy?: string }

function readStored(): Stored {
  try {
    const raw = globalThis.localStorage?.getItem(LLM_STORAGE_KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return v && typeof v === 'object' ? (v as Stored) : {};
  } catch {
    return {};
  }
}

const storedKey = (s: Stored): string | null => (typeof s.sleutel === 'string' && s.sleutel.trim() ? s.sleutel.trim() : null);
const storedProxy = (s: Stored): string | null => (typeof s.proxy === 'string' && s.proxy.trim() ? s.proxy.trim() : null);

/** The direct destination: the provider's own API. */
export const LLM_DIRECT_URL = 'https://api.anthropic.com';

/**
 * The configuration for the language model, or null without a key and without a proxy. Two modes, never mixed
 * (review R18 B2): direct, to the provider with the learner's key; or through a proxy, which gets no key at all (it adds
 * its own), also when a key is stored.
 */
export function llmConfig(): LlmConfig | null {
  const s = readStored();
  const proxy = storedProxy(s);
  if (proxy) return { apiKey: null, baseURL: proxy };
  const key = storedKey(s);
  return key ? { apiKey: key, baseURL: undefined } : null;
}

/** Is feedback by the language model on (a key, or a proxy)? */
export function llmEnabled(): boolean {
  return llmConfig() !== null;
}

/** Is a personal key stored in this browser? (A proxy alone is not a key.) */
export function hasLlmKey(): boolean {
  return storedKey(readStored()) !== null;
}

export interface LlmStatus {
  /** Where requests go: nowhere, straight to the provider, or to a proxy. */
  modus: 'geen' | 'direct' | 'proxy';
  /** The address the case and the rationale are sent to; null when nothing is sent. */
  bestemming: string | null;
  sleutelOpgeslagen: boolean;
}

/** What the settings show: the real destination and whether a key is stored. */
export function llmStatus(): LlmStatus {
  const s = readStored();
  const proxy = storedProxy(s);
  const sleutelOpgeslagen = storedKey(s) !== null;
  if (proxy) return { modus: 'proxy', bestemming: proxy, sleutelOpgeslagen };
  return sleutelOpgeslagen ? { modus: 'direct', bestemming: LLM_DIRECT_URL, sleutelOpgeslagen } : { modus: 'geen', bestemming: null, sleutelOpgeslagen };
}

/** Write the item (or remove it when empty) and read it back: true only when the storage now holds exactly this. */
function writeStored(next: Stored): boolean {
  try {
    const key = storedKey(next);
    const proxy = storedProxy(next);
    if (!key && !proxy) globalThis.localStorage?.removeItem(LLM_STORAGE_KEY);
    else globalThis.localStorage?.setItem(LLM_STORAGE_KEY, JSON.stringify({ ...(key ? { sleutel: key } : {}), ...(proxy ? { proxy } : {}) }));
    const now = readStored();
    return storedKey(now) === key && storedProxy(now) === proxy;
  } catch {
    return false;
  } finally {
    emit();
  }
}

/** Store the key (true when it was stored; false when the browser refuses). An empty key removes it. */
export function saveLlmKey(key: string): boolean {
  return writeStored({ ...readStored(), sleutel: key.trim() || undefined });
}

/** Remove the key. False when the browser did not remove it: the key is then still stored and still in use. */
export function clearLlmKey(): boolean {
  return saveLlmKey('');
}

/** Remove the proxy: back to the direct mode (with the stored key) or to no language model. */
export function clearLlmProxy(): boolean {
  return writeStored({ ...readStored(), proxy: undefined });
}

// ---------------------------------------------------------------------------------------------------------------
// Asking for feedback: the language model when there is a key, otherwise (and on any failure) the keyword check.

/** Raised when the model gives no answer in time. */
export class LlmTimeout extends Error {}

function reasonOf(e: unknown, timeoutMs: number): string {
  if (e instanceof LlmTimeout) return `het taalmodel gaf geen antwoord binnen ${Math.round(timeoutMs / 1000)} s`;
  if (e instanceof LlmAnswerError) return e.message;
  if (e instanceof Anthropic.AuthenticationError) return 'de sleutel werd geweigerd (controleer hem in Instellingen)';
  if (e instanceof Anthropic.RateLimitError) return 'te veel aanvragen; probeer het later opnieuw';
  if (e instanceof Anthropic.APIConnectionError) return 'geen verbinding met het taalmodel';
  if (e instanceof Anthropic.APIError) return `fout bij het taalmodel (${e.status ?? 'onbekend'})`;
  return 'fout bij het taalmodel';
}

/** The fallback reason when no language model is set up. */
export const NO_LLM = 'geen sleutel voor het taalmodel ingesteld (Instellingen)';

export interface AskOptions {
  /** The configuration; default: from localStorage. Null: no language model. */
  config?: LlmConfig | null;
  /** Make the provider (tests pass a fake). */
  provider?: (cfg: LlmConfig) => FeedbackProvider;
  timeoutMs?: number;
}

/**
 * Round 18B: feedback on a rationale. Never throws: without a key, on an error, a refusal, an answer that does not fit
 * the case, or after the time-out, the keyword check comes back with the reason (`terugval`).
 */
export async function askFeedback(req: FeedbackRequest, opts: AskOptions = {}): Promise<Feedback> {
  const cfg = opts.config === undefined ? llmConfig() : opts.config;
  if (!cfg) return { ...keywordFeedback(req), terugval: NO_LLM };
  // The model reads only along the case's considerations; without them there is nothing to read against.
  if (req.afwegingen.length === 0) return { ...keywordFeedback(req), terugval: 'deze casus heeft geen afwegingen van het panel om de onderbouwing tegen te lezen' };
  const timeoutMs = opts.timeoutMs ?? LLM_TIMEOUT_MS;
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const provider = (opts.provider ?? llmProvider)(cfg);
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        abort.abort();
        reject(new LlmTimeout());
      }, timeoutMs);
    });
    return await Promise.race([provider.give(req, abort.signal), late]);
  } catch (e) {
    return { ...keywordFeedback(req), terugval: reasonOf(e, timeoutMs) };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What the screens show: per MDO, the rationales the panel or team could not follow, and the feedback on the last one.
// Kept beside the simulation, never in it: the runner, the runlog, the score and a replay do not see this.

export interface FeedbackState {
  /** Rationales the panel or team sent back (round 18A), in order. */
  afgewezen: string[];
  /** The request the feedback is about (its signature) and its rationale, and the feedback (null while it is asked). */
  aanvraag?: string;
  onderbouwing?: string;
  feedback?: Feedback | null;
  /** The number of the request in flight or answered: only its own answer may fill `feedback` (review R18 B3). */
  nummer?: number;
}

/** Everything the feedback depends on: the same text with another choice or case is another request. */
export function requestSignature(req: FeedbackRequest): string {
  return JSON.stringify(req);
}

const states = new Map<string, FeedbackState>();
const listeners = new Set<() => void>();
let version = 0;
function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export function subscribeFeedback(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export function feedbackVersion(): number {
  return version;
}
export function feedbackState(key: string): FeedbackState | undefined {
  return states.get(key);
}

/** Round 18A: the panel or team sent this rationale back. */
export function noteRejected(key: string, text: string): void {
  const s = states.get(key) ?? { afgewezen: [] };
  states.set(key, { ...s, afgewezen: [...s.afgewezen, text] });
  emit();
}

let requests = 0;

/**
 * Ask feedback on the rationale the panel or team accepted; once per key and request. An answer fills the store only
 * when its own request is still the current one of that key: not after a newer request, and not after a reset (also
 * when the new attempt asks exactly the same).
 */
export function startFeedback(key: string, req: FeedbackRequest, opts: AskOptions = {}): Promise<Feedback> {
  const s = states.get(key) ?? { afgewezen: [] };
  const aanvraag = requestSignature(req);
  if (s.aanvraag === aanvraag && s.feedback) return Promise.resolve(s.feedback);
  requests += 1;
  const nummer = requests;
  states.set(key, { ...s, aanvraag, onderbouwing: req.onderbouwing, feedback: null, nummer });
  emit();
  return askFeedback(req, opts).then((f) => {
    const now = states.get(key);
    if (now?.nummer === nummer) {
      states.set(key, { ...now, feedback: f });
      emit();
    }
    return f;
  });
}

/** Forget everything (tests; a new attempt of the same MDO module case). */
export function resetFeedback(key?: string): void {
  if (key === undefined) states.clear();
  else states.delete(key);
  emit();
}

// ---------------------------------------------------------------------------------------------------------------
// The request, from what the learner saw.

/** MDO module and shift: the case as shown, with its facts. */
export function requestFromCase(c: MdoCase, choice: string, why: string): FeedbackRequest {
  return {
    casus: c.id,
    titel: c.title,
    gegevens: [c.summary, ...c.sections.flatMap((s) => s.lines.map((l) => `${s.title}: ${l}`))],
    vraag: c.question,
    afwegingen: c.panel,
    opties: c.options.map((o) => ({ label: o.label, voor: o.pro, tegen: o.contra })),
    keuze: c.options.find((o) => o.id === choice)?.label ?? choice,
    onderbouwing: why,
    trefwoorden: c.keys,
  };
}

/**
 * An MDO at the bed: the question, the panel's considerations and the options of the case; no diagnosis, title or
 * scenario description (the learner did not see those), so the feedback cannot reveal them.
 */
export function requestFromScenario(s: Scenario, question: string, choice: MdoOption, why: string): FeedbackRequest {
  const m = s.mdo;
  return {
    casus: s.id,
    titel: `IC-casus ${s.id}, MDO aan bed`,
    gegevens: [],
    vraag: question,
    afwegingen: m?.panel ?? [],
    opties: (m?.options ?? []).map((o) => ({ label: MDO_LABEL[o.option], voor: o.pro, tegen: o.contra })),
    keuze: MDO_LABEL[choice],
    onderbouwing: why,
    trefwoorden: m?.keys ?? [],
  };
}

/** The key of an MDO in the feedback store. */
export const mdoKey = {
  module: (caseId: string) => `module|${caseId}`,
  dienst: (attempt: string, caseId: string) => `dienst|${attempt}|${caseId}`,
  bed: (scenarioId: string, openedAt: number) => `bed|${scenarioId}|${openedAt}`,
};
