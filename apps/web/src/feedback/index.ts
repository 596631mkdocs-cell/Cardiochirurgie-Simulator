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

/** The configuration for the language model, or null without a key (and without a proxy). */
export function llmConfig(): LlmConfig | null {
  const s = readStored();
  const key = typeof s.sleutel === 'string' && s.sleutel.trim() ? s.sleutel.trim() : null;
  const proxy = typeof s.proxy === 'string' && s.proxy.trim() ? s.proxy.trim() : undefined;
  if (!key && !proxy) return null;
  return { apiKey: key, baseURL: proxy };
}

export function hasLlmKey(): boolean {
  return llmConfig() !== null;
}

/** Store the key (true when it was stored; false when the browser refuses). An empty key removes it. */
export function saveLlmKey(key: string): boolean {
  try {
    const s = readStored();
    const next: Stored = { ...s, sleutel: key.trim() || undefined };
    if (!next.sleutel && !next.proxy) globalThis.localStorage?.removeItem(LLM_STORAGE_KEY);
    else globalThis.localStorage?.setItem(LLM_STORAGE_KEY, JSON.stringify(next));
    emit();
    return true;
  } catch {
    return false;
  }
}

export function clearLlmKey(): void {
  saveLlmKey('');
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
  if (!cfg) return { ...keywordFeedback(req), terugval: 'geen sleutel voor het taalmodel ingesteld (Instellingen)' };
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
  /** The rationale the feedback is about, and the feedback (null while it is being asked). */
  onderbouwing?: string;
  feedback?: Feedback | null;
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

/** Ask feedback on the rationale the panel or team accepted; once per key and text. */
export function startFeedback(key: string, req: FeedbackRequest, opts: AskOptions = {}): Promise<Feedback> {
  const s = states.get(key) ?? { afgewezen: [] };
  if (s.onderbouwing === req.onderbouwing && s.feedback) return Promise.resolve(s.feedback);
  states.set(key, { ...s, onderbouwing: req.onderbouwing, feedback: null });
  emit();
  return askFeedback(req, opts).then((f) => {
    const now = states.get(key);
    if (now?.onderbouwing === req.onderbouwing) {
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
