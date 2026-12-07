import { appendFileSync } from 'node:fs';

// Decision of the user (3 December 2026): the freshness checks of the sensitivity analysis of round 6b-A.4
// (docs/kalibratie/R6bA4-gevoeligheid.{json,md}) and of the priority list (docs/kalibratie/prioriteit.md) do not
// block the CI. They warn. The 6b-A chat owns these files and runs them again after every merged pull request that
// changes the register (docs/sporen/ic-6b.md). Tests that check the files against themselves or the code stay hard.

/** What to run when the analysis no longer matches model, register or cases. */
export const OPNIEUW_ANALYSE = 'npx vite-node scripts/dev/r6bA4_gevoeligheid.ts (ongeveer 40 min), daarna npx vite-node scripts/dev/prioriteit.ts';
/** What to run when only the priority list is stale. */
export const OPNIEUW_PRIORITEIT = 'npx vite-node scripts/dev/prioriteit.ts';

/** Every warning given in this process (for tests of this module). */
export const gegeven: string[] = [];

/**
 * Warn, do not fail, when a stored file is no longer fresh. In GitHub Actions the warning also becomes an annotation
 * on the run. Returns whether the check held.
 */
export function versheid(wat: string, klopt: boolean, opdracht: string, detail = ''): boolean {
  if (klopt) return true;
  const tekst = `Niet meer vers: ${wat}${detail ? ` (${detail})` : ''}. Eigenaar: de 6b-A-chat. Draai opnieuw: ${opdracht}`;
  gegeven.push(tekst);
  console.warn(`WAARSCHUWING ${tekst}`);
  if (process.env.GITHUB_ACTIONS) {
    // Tegenlezing #53 (tweede lezing, T2): through console.log the command line got colour codes in front and was no
    // longer recognised as an annotation. Written raw, on a line of its own, and also in the job summary.
    process.stdout.write(`\n::warning title=Versheid r6bA4/prioriteit::${tekst}\n`);
    const samenvatting = process.env.GITHUB_STEP_SUMMARY;
    if (samenvatting) appendFileSync(samenvatting, `- ⚠️ ${tekst}\n`);
  }
  return false;
}

/**
 * Tegenlezing T1 (PR #53): the warning is for a file that is stale because model, register, cases or example runs
 * changed (`vers` false: the fingerprint of the file differs from the current one). When the fingerprint still matches,
 * a difference is no staleness but an error in the code that made or checks the file: then this fails.
 */
export function versOfFout(vers: boolean, wat: string, klopt: boolean, opdracht: string, detail = ''): boolean {
  if (klopt) return true;
  if (vers) throw new Error(`Bestand hoort bij dit model, maar wijkt af: een fout in de code, geen veroudering. ${wat}${detail ? ` (${detail})` : ''}`);
  return versheid(wat, klopt, opdracht, detail);
}
