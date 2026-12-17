// The priority list for expert review (docs/kalibratie/prioriteit.md): register values ordered by their influence on
// the course of the cases, from the sensitivity analysis of round 6b-A.4. Generated from the stored result and the
// register; a test keeps the file equal to what this function makes.
import { defaultRegister, type RegisterEntry } from '@dsim/parameters';
import { KALIBRATIE_R6_3 } from '../kalibratie';
import { SCENARIOS } from '../index';
import { BUITEN_ANALYSE_GROEPEN, ERNST, noemt, soortVan, type Resultaat } from './r6bA4-analyse';

interface Rij {
  id: string;
  /** Cases where the value is among the chosen few, with its rank there (1 = strongest). */
  gekozen: { casus: string; rang: number }[];
  /** Cases where the value decides the course (confirmed over the 13 patients), chosen or not. */
  bepalend: string[];
  /** The largest ranking weight over the cases (a tipping outcome counts as at least 1). */
  gewicht: number;
}

function getal(x: number): string {
  if (!Number.isFinite(x)) return 'n.v.t.';
  return String(Number(x.toPrecision(3))).replace('.', ',');
}

function registerTekst(rows: RegisterEntry[] | undefined): { beschrijving: string; eenheid: string; waarden: string; bron: string; vertrouwen: string; status: string } {
  const r0 = rows?.[0];
  if (!r0 || !rows) return { beschrijving: '–', eenheid: '', waarden: '–', bron: '–', vertrouwen: '–', status: '–' };
  const waarden = rows.map((r) => `${r.population} ${getal(r.value)} (${getal(r.range_low)}–${getal(r.range_high)})`).join('; ');
  return { beschrijving: r0.description, eenheid: r0.unit, waarden, bron: r0.source, vertrouwen: r0.confidence, status: r0.validation_status };
}

/** Every value that decides the course in at least one case, ordered: chosen in more cases first, then by weight. */
export function prioriteiten(doc: Resultaat): Rij[] {
  const rijen = new Map<string, Rij>();
  for (const [casus, c] of Object.entries(doc.casussen)) {
    for (const [id, b] of Object.entries(c.bevestiging)) {
      if (!b.bepalend || id === ERNST) continue;
      const g = c.gekozen.findIndex((x) => x.id === id);
      const r = rijen.get(id) ?? { id, gekozen: [], bepalend: [], gewicht: 0 };
      if (g >= 0) r.gekozen.push({ casus, rang: g + 1 });
      r.bepalend.push(casus);
      r.gewicht = Math.max(r.gewicht, b.gewicht);
      rijen.set(id, r);
    }
  }
  return [...rijen.values()].sort((a, b) => b.gekozen.length - a.gekozen.length || b.bepalend.length - a.bepalend.length || b.gewicht - a.gewicht || a.id.localeCompare(b.id));
}

/** Which questions of the questionnaire in force (R6-3) name this value. */
function vragenVoor(id: string): string[] {
  return KALIBRATIE_R6_3.vragen.filter((q) => q.split === 'kalibratie' && q.informeert.some((e) => noemt(e, id))).map((q) => q.id);
}

export function prioriteitRapport(doc: Resultaat): string {
  const reg = defaultRegister();
  // OK-track values do not change this list, so they stay out of the count (same rule as the model fingerprint).
  const icWaarden = new Set(reg.entries.filter((e) => !BUITEN_ANALYSE_GROEPEN.includes(e.group)).map((e) => e.id)).size;
  const L: string[] = [];
  L.push('# Prioriteit voor de expertbeoordeling van het register', '');
  L.push('Gegenereerd door `npx vite-node scripts/dev/prioriteit.ts` uit de gevoeligheidsanalyse van ronde 6b-A.4 (`docs/kalibratie/R6bA4-gevoeligheid.json`) en het register; niet met de hand bewerken. Draai het script opnieuw als de analyse of het register verandert; een test eist dat dit bestand bij beide past.', '');
  L.push(`Analyse: engine ${doc.model.engine_version}, commit \`${doc.commit.slice(0, 7)}\`. Alle waarden in het register zijn \`placeholder\`.`, '');
  L.push('**Wat dit is.** De waarden die in het model het beloop van een casus bepalen, binnen hun registerbereik, gerangschikt. Een clinicus beoordeelt het best eerst de waarden bovenaan: daar maakt een andere waarde het meeste verschil voor wat een cursist ziet. Het is de gevoeligheid van het model, geen klinische waarheid: een waarde die hier ontbreekt kan klinisch belangrijk zijn maar in de huidige casussen weinig uitmaken.', '');
  L.push('**Rangorde.** Eerst het aantal casussen waarin de waarde bij de gekozen zes hoort, dan het aantal casussen waarin ze bepalend is, dan het grootste gewicht (mediaan effect over 13 patiënten; een kantelende afloop telt als 100 %). Gemeten startwaarden van een casus (MAP, hartfrequentie en dergelijke) staan er niet in: die leest de clinicus uit de casus. De ernst van het beloop is geen registerwaarde en staat alleen per casus.', '');
  L.push('**Wie het beantwoordt.** De soort zegt het: een modelwaarde vraagt een intensivist of cardioloog (richting, grootteorde, tijdsverloop); een proces- of teamtijd vraagt de afdeling; een geldigheidsgrens is een bevinding voor het model, geen kalibratiedoel.', '');
  const rijen = prioriteiten(doc);
  L.push('## Overzicht', '');
  L.push('| # | Waarde | Soort | Gekozen in | Bepalend in | Gewicht | Vraag in R6-3 | Beschrijving | Waarde (bereik) per populatie | Bron | Vertrouwen | Status |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  rijen.forEach((r, i) => {
    const t = registerTekst(reg.byId.get(r.id));
    const gek = r.gekozen.length ? r.gekozen.map((g) => `${g.casus} (${g.rang})`).join(', ') : '–';
    const vr = vragenVoor(r.id);
    L.push(`| ${i + 1} | \`${r.id}\` | ${soortVan(r.id)} | ${gek} | ${r.bepalend.join(', ')} | ${getal(r.gewicht)} | ${vr.length ? vr.join(', ') : '–'} | ${t.beschrijving}${t.eenheid && t.eenheid !== '–' ? ` (${t.eenheid})` : ''} | ${t.waarden} | ${t.bron} | ${t.vertrouwen} | ${t.status} |`);
  });
  L.push('', `${rijen.length} waarden zijn in ten minste één casus bepalend. Het IC-register telt ${icWaarden} waarden (de OK-registers tellen niet mee).`, '');
  L.push('## Per casus', '');
  L.push('Per casus de bepalende waarden, sterkste eerst; de eerste zes (of minder) zijn de gekozen waarden uit het rapport van 6b-A.4.', '');
  for (const s of SCENARIOS) {
    const c = doc.casussen[s.id];
    if (!c) continue;
    const lijst = Object.entries(c.bevestiging)
      .filter(([, b]) => b.bepalend)
      .sort(([a, x], [b, y]) => y.gewicht - x.gewicht || y.kantelingen - x.kantelingen || a.localeCompare(b));
    L.push(`### ${s.id}: ${s.title}`, '');
    if (!c.samenspel.klein_aantal) L.push('De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.', '');
    L.push('| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |', '| --- | --- | --- | --- | --- | --- |');
    lijst.forEach(([id, b], i) => {
      const gekozen = c.gekozen.some((g) => g.id === id);
      L.push(`| ${i + 1} | ${id === ERNST ? 'ernst van het beloop' : `\`${id}\``} | ${soortVan(id)} | ${gekozen ? 'ja' : 'nee'} | ${getal(b.mediaan_effect * 100)} % | ${b.kantelingen} van 13 |`);
    });
    if (!lijst.length) L.push('| – | (geen) | | | | |');
    L.push('');
  }
  return `${L.join('\n').replace(/\n+$/, '')}\n`;
}
