import type { Scenario, ScenarioRunner } from '@dsim/scenario';
import type { ScoreReport } from './score';

export interface DebriefEvent {
  t: number;
  kind: 'verwacht' | 'schadelijk' | 'gebeurtenis';
  title: string;
  text: string;
}

export interface Debrief {
  title: string;
  outcomeText: string;
  summary: string;
  learningPoints: string[];
  events: DebriefEvent[];
  limitations: string[];
  references: Scenario['references'];
  review: Scenario['clinical_review'];
}

const OUTCOME_TEXT: Record<string, string> = {
  gestabiliseerd: 'De patiënt is gestabiliseerd: de doelwaarden werden gedurende de ingestelde tijd gehaald.',
  verslechterd: 'De patiënt verslechterde tot voorbij de drempels.',
  overleden: 'De patiënt is overleden. In de tijdlijn zie je wanneer de circulatie stilviel en wat er daarna gebeurde.',
  'tijd verstreken': 'De tijd is verstreken zonder dat de doelwaarden stabiel werden gehaald.',
  beëindigd: 'Het scenario is handmatig beëindigd.',
  running: 'Het scenario loopt nog.',
};

/** Debrief generator (§7, §9.1): one timeline with values, actions and expected actions, plus limitations. */
export function buildDebrief(scenario: Scenario, runner: ScenarioRunner, score: ScoreReport): Debrief {
  const events: DebriefEvent[] = [];
  const explain = (ref: string) => scenario.debrief.events.find((e) => e.ref === ref)?.text;
  // Only scenario events that actually happened (conditional escalations may not fire), at their real time.
  for (const entry of runner.log) {
    const ev = entry.ref ? scenario.timeline.find((x) => x.id === entry.ref) : undefined;
    if (ev && (entry.kind === 'gebeurtenis' || entry.kind === 'scenario')) events.push({ t: entry.t, kind: 'gebeurtenis', title: ev.label, text: explain(ev.id) ?? '' });
  }
  for (const e of score.expected) {
    events.push({
      t: e.at ?? e.window.end_s,
      kind: 'verwacht',
      title: `${e.label} — ${e.status}`,
      text: [explain(e.id), e.rationale].filter(Boolean).join(' '),
    });
  }
  for (const h of score.harmful) {
    events.push({ t: h.at, kind: 'schadelijk', title: h.label, text: [h.consequence, explain(h.id)].filter(Boolean).join(' ') });
  }
  events.sort((a, b) => a.t - b.t);
  return {
    title: `${scenario.id} · ${scenario.title}`,
    outcomeText: OUTCOME_TEXT[score.outcome] ?? '',
    summary: scenario.debrief.summary,
    learningPoints: scenario.debrief.learning_points,
    events,
    limitations: scenario.known_limitations,
    references: scenario.references,
    review: scenario.clinical_review,
  };
}
