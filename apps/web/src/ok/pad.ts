import type { PadPredictions } from './sim';

/** Dutch number with a decimal comma. */
const nl = (x: number, d: number) => x.toFixed(d).replace('.', ',');

/** Text for a tip angle below the grip angle. */
export const SKID_TEXT = 'glijdt weg';

/**
 * The model's predictions for the comparison with a physical pad, as markdown table lines. The protocol
 * (`docs/kalibratie/R7-oefenkussen.md`) contains exactly these lines for the register values; a test checks that.
 */
export function padTableMarkdown(pr: PadPredictions): string[] {
  const lines = [
    '| Hoek van de punt met het oppervlak | Prikkracht (N) | Indrukking vóór het prikken (mm) | Kracht bij het uitsteken (N) | Optillen vóór het uitsteken (mm) |',
    '| --- | --- | --- | --- | --- |',
  ];
  pr.entry.forEach((e, i) => {
    const x = pr.exit[i];
    lines.push(e.force === null || e.indent === null || !x || x.force === null || x.lift === null
      ? `| ${e.angle}° | ${SKID_TEXT} | – | ${SKID_TEXT} | – |`
      : `| ${e.angle}° | ${nl(e.force, 2)} | ${nl(e.indent, 2)} | ${nl(x.force, 2)} | ${nl(x.lift, 2)} |`);
  });
  lines.push('');
  lines.push(`Afwijking van de naaldboog waarbij een gat scheurt: ${nl(pr.tearOffset, 1)} mm.`);
  lines.push('');
  lines.push(`| Doortrekhoek ten opzichte van het steekkanaal | Belasting van de wondrand bij ${pr.speeds.slow} mm/s (N) | Bij ${pr.speeds.fast} mm/s (N) |`);
  lines.push('| --- | --- | --- |');
  for (const t of pr.thread) lines.push(`| ${t.beta}° | ${nl(t.slow, 2)} | ${nl(t.fast, 2)} |`);
  return lines.filter((l) => l !== '');
}
