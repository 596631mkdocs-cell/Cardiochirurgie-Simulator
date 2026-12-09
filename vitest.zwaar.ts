// Test files that run for more than about a minute on one CPU (analysis, calibration and replay suites). They run in
// their own step (`pnpm test:zwaar`, own CI step with its own time limit) so a slow runner cannot starve the whole
// test run. A file belongs here when its duration in the CI log exceeds ~60 s; the default run excludes these files.
export const ZWARE_TESTEN = [
  'content/test/ronde8c2.test.ts',
  'content/test/r6bA4.test.ts',
  'content/test/ronde8c3.test.ts',
  'content/test/r6bA3.test.ts',
  'content/test/r6bA1.test.ts',
  'content/test/ronde6.test.ts',
  'packages/physio-engine/test/r6bA3.test.ts',
  'content/test/ronde8c.test.ts',
  'content/test/r6bA2.test.ts',
  'packages/physio-engine/test/r6bA3-review.test.ts',
  'content/test/r6bA4-vragenlijst.test.ts',
  'apps/web/src/ok/ronde11-2b.test.ts',
];
