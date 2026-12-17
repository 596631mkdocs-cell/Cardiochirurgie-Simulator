// UI round U4: the text of the debrief per section, for every example run (goed and schadelijk of each scenario).
// Usage: node e2e/u4-debrieftekst.mjs [out.json]   (needs dist/dienstsimulator.html)
// Written once on the base (main e5ffe7a) to e2e/ref/u4-debrieftekst.json; e2e/run.mjs compares the build against it,
// so a new layout keeps every word. Text comes from textContent (not innerText, which follows CSS such as
// text-transform) with whitespace collapsed; charts (svg) are left out because their ticks follow the width.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;

/** Section label → text, plus the outcome and the score box. Runs in the page. */
export const collect = () => {
  // Round 18B adds the feedback block on an MDO rationale (checked in its own e2e block); every other word stays as on main.
  const norm = (n) => { const c = n.cloneNode(true); c.querySelectorAll('svg, [data-testid="mdo-llm"]').forEach((x) => x.remove()); return (c.textContent ?? '').replace(/\s+/g, ' ').trim(); };
  const main = document.querySelector('main.debrief');
  // Tegenlezing U4 T5: the title and the line under it ("Voorbeeldrun (gescript), geen eigen poging.") count too.
  const out = { title: norm(main.querySelector('h1')), label: norm(main.querySelector('h1 + p')), outcome: norm(main.querySelector('.outcome')), scorebox: norm(main.querySelector('.scorebox')) };
  for (const s of main.querySelectorAll('section.panel[aria-label]')) out[s.getAttribute('aria-label')] = norm(s);
  return out;
};

/** Open every example run in turn and collect its debrief. */
export async function debriefTexts(p) {
  await p.goto(file + '#/ic');
  const n = await p.locator('details.ref-runs').count();
  const res = {};
  for (let i = 0; i < n; i++) {
    for (const kind of ['goed', 'schadelijk']) {
      await p.goto(file + '#/ic');
      const card = p.locator('details.ref-runs').nth(i);
      await card.locator('summary').click();
      await card.getByRole('button', { name: `Voorbeeldrun ${kind}` }).click();
      await p.waitForSelector('main.debrief .outcome');
      const title = await p.locator('main.debrief h1').first().innerText();
      res[`${title} · ${kind}`] = await p.evaluate(collect);
    }
  }
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const res = await debriefTexts(p);
  const out = process.argv[2] ?? new URL('./ref/u4-debrieftekst.json', import.meta.url).pathname;
  writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
  console.log(`${Object.keys(res).length} debriefs, ${Object.values(res).reduce((a, x) => a + Object.keys(x).length, 0)} onderdelen → ${out}`);
  await b.close();
}
