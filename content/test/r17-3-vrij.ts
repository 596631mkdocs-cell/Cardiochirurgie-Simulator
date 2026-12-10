// Round 17.3 (N1, lesson 17): which runs of the reference may change, fixed before the first code, by case and play.
// 17.3a: K6 gets its own escape rate (decision 5a, 10 December: proposal in force), which changes every K6 run.
// 17.3b will add play 'V2-goed' (echo values), 17.3c play 'V4-goed' (VBG values); each in its own pull request.
import type { BaselineRun } from './r6bA1-runs';

export const R17_3_VRIJGESTELD = (b: Pick<BaselineRun, 'scenario' | 'play'>): boolean => b.scenario === 'K6';
