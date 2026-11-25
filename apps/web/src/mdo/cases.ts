import { MDO_SOURCE_TEXT, rationaleCheck as checkKeys } from '@dsim/scenario';

/**
 * MDO cases (multidisciplinary meeting). Fictional patients; the panel considerations are the builder's
 * summary of common practice and of the guidelines listed per case (see docs/richtlijnen.md). They are
 * placeholders until clinical experts have reviewed them; no text is copied from a guideline.
 */
export interface MdoOption {
  id: string;
  label: string;
  pro: string[];
  contra: string[];
}

export interface MdoCase {
  id: string;
  title: string;
  population: 'neonaat' | 'zuigeling' | 'kind' | 'volwassene';
  summary: string;
  sections: { title: string; lines: string[] }[];
  question: string;
  options: MdoOption[];
  /** What a panel would usually weigh; not a single right answer. */
  panel: string[];
  /** Panel tendency (placeholder): which option(s) the fictional panel leans towards, and why. */
  tendency: { options: string[]; text: string };
  /** Considerations the learner is expected to name in the rationale (simple keyword check). */
  keys: { label: string; words: string[] }[];
  sources: string[];
  /** Related ICU scenario, if any. */
  scenario?: string;
}

export const MDO_CASES: MdoCase[] = [
  {
    id: 'M1',
    title: 'Neonaat met transpositie van de grote arteriën',
    population: 'neonaat',
    summary: 'Zes dagen oud, 3,4 kg. Na de geboorte cyanose; ballonatrioseptostomie op dag 1, sindsdien stabiel met prostaglandine.',
    sections: [
      { title: 'Beloop', lines: ['Saturatie na de septostomie 80–85 %, goede diurese, lactaat normaal.', 'Geen andere afwijkingen bekend; genetisch onderzoek loopt.'] },
      { title: 'Echo', lines: ['Transpositie met intact ventrikelseptum, ruim gecreëerd foramen ovale.', 'Linker ventrikel nog bolvormig, septum middenpositie.', 'Coronairpatroon: waarschijnlijk gebruikelijk, beide ostia goed te zien.', 'Geen obstructie van de linker uitstroombaan.'] },
    ],
    question: 'Welk beleid en welk moment stel je voor?',
    options: [
      { id: 'aso_nu', label: 'Arteriële switch in de komende dagen', pro: ['De linker ventrikel is nog gewend aan systemische druk.', 'Anatomische correctie: de linker ventrikel blijft de systeemkamer.'], contra: ['Neonatale bypass met de risico’s van een coronairtransfer.'] },
      { id: 'aso_later', label: 'Wachten tot de leeftijd van 2–3 maanden, dan switch', pro: ['Groter kind, eenvoudiger anesthesie.'], contra: ['De linker ventrikel deconditioneert als de longvaatweerstand daalt; later is voorbereiding (banding) of mechanische ondersteuning nodig.', 'Langer afhankelijk van een septostomie en hypoxemie.'] },
      { id: 'senning', label: 'Atriale switch (Senning of Mustard)', pro: ['Geen coronairtransfer.'], contra: ['De rechter ventrikel wordt de systeemkamer, met op lange termijn ritmestoornissen en falen; alleen bij bijzondere anatomie te overwegen.'] },
    ],
    panel: [
      'Leeftijd en conditie van de linker ventrikel: bij intact septum deconditioneert de linker kamer binnen enkele weken.',
      'Coronairanatomie: bepaalt het risico van de transfer; een ongebruikelijk patroon verandert het risico, niet meteen de keuze.',
      'Stabiliteit voor de ingreep: saturatie, septostomie, prostaglandine, eindorgaanfunctie.',
      'Logistiek: ervaren team, perfusie, postoperatieve IC met mogelijkheid tot mechanische ondersteuning.',
    ],
    tendency: { options: ['aso_nu'], text: 'Het fictieve panel kiest voor een vroege arteriële switch, omdat de linker ventrikel nu nog voorbereid is. Wachten vraagt later een extra ingreep of ondersteuning.' },
    keys: [
      { label: 'Conditie van de linker ventrikel', words: ['linker ventrikel', 'lv', 'decondition', 'voorbereid', 'training', 'septum'] },
      { label: 'Coronairanatomie', words: ['coronair'] },
      { label: 'Longvaatweerstand', words: ['pvr', 'longvaatweerstand', 'weerstand'] },
      { label: 'Timing', words: ['weken', 'dagen', 'timing', 'vroeg', 'neonataal'] },
    ],
    sources: [],
  },
  {
    id: 'M2',
    title: 'Zuigeling met tetralogie van Fallot en hypoxemische aanvallen',
    population: 'zuigeling',
    summary: 'Drie maanden, 4,8 kg. Twee keer een cyanotische aanval thuis, de laatste met een saturatie rond 60 %. Nu propranolol.',
    sections: [
      { title: 'Beloop', lines: ['Saturatie in rust 78–82 %, groeit matig.', 'Geen syndromale kenmerken bekend.'] },
      { title: 'Echo', lines: ['Klassieke Fallot met ernstige infundibulaire stenose.', 'Kleine pulmonalisklepring; confluente longslagaders van matige grootte.', 'Geen afwijkend coronairverloop over de uitstroombaan gezien.'] },
    ],
    question: 'Primaire correctie, eerst palliatie, of afwachten?',
    options: [
      { id: 'correctie', label: 'Primaire correctie nu', pro: ['Eén ingreep; de hypoxemie en de aanvallen zijn in één keer weg.', 'Vroege correctie beperkt de gevolgen van chronische hypoxemie en drukbelasting.'], contra: ['Bij een kleine klepring vaak een transannulaire patch, met pulmonalisinsufficiëntie op termijn.', 'Jonge, kleine zuigeling: langere IC-opname.'] },
      { id: 'palliatie', label: 'Eerst palliatie (katheterinterventie op de uitstroombaan of een shunt), later correctie', pro: ['Snel minder hypoxemie; de longslagaders kunnen groeien.', 'Correctie later bij een groter kind.'], contra: ['Twee ingrepen; risico’s van de palliatie zelf (shunt- of stenttrombose, overcirculatie).'] },
      { id: 'afwachten', label: 'Afwachten met bètablokker tot 6 maanden', pro: ['Geen ingreep nu.'], contra: ['Twee aanvallen ondanks behandeling: het risico op een ernstige aanval met hersenschade of overlijden blijft.'] },
    ],
    panel: [
      'Symptomen ondanks medicatie: aanvallen zijn een reden om niet af te wachten.',
      'Anatomie: grootte van klepring en longslagaders, coronairverloop, bijkomende afwijkingen.',
      'Gewicht en leeftijd in relatie tot de ervaring van het centrum.',
      'Lange termijn: pulmonalisinsufficiëntie na een transannulaire patch, en de kans op een latere klepvervanging.',
    ],
    tendency: { options: ['correctie', 'palliatie'], text: 'Het fictieve panel ziet afwachten niet als optie na twee aanvallen. Primaire correctie en gefaseerde behandeling worden beide verdedigd; de keuze hangt af van de anatomie en de ervaring van het centrum.' },
    keys: [
      { label: 'Aanvallen ondanks medicatie', words: ['aanval', 'spell', 'propranolol', 'bètablokker', 'betablokker'] },
      { label: 'Anatomie (klepring, longslagaders)', words: ['klepring', 'annulus', 'longslagader', 'pulmonalis', 'z-score'] },
      { label: 'Lange termijn (insufficiëntie, reïnterventie)', words: ['insufficiëntie', 'transannulair', 'reïnterventie', 'reinterventie', 'lange termijn'] },
      { label: 'Gewicht en leeftijd', words: ['gewicht', 'kg', 'maanden', 'leeftijd'] },
    ],
    sources: [],
  },
  {
    id: 'M3',
    title: 'Ernstige aortaklepstenose bij een 77-jarige',
    population: 'volwassene',
    summary: '77 jaar, inspanningsdyspneu en één keer bijna-syncope. Matige COPD, verder zelfstandig en actief.',
    sections: [
      { title: 'Onderzoek', lines: ['Tricuspide, sterk verkalkte klep; ernstige stenose bij normale LV-functie.', 'Coronairangiografie: geen significante stenosen.', 'CT: goede femorale toegang, annulus en coronairhoogte geschikt voor een transkatheterklep.'] },
      { title: 'Wensen', lines: ['Wil graag blijven fietsen en voor haar partner zorgen; ziet op tegen een sternotomie.'] },
    ],
    question: 'Welke behandeling stel je voor?',
    options: [
      { id: 'tavi', label: 'Transkatheter-aortaklepimplantatie (TAVI), femoraal', pro: ['Minder invasief, sneller herstel; bij deze anatomie technisch geschikt.'], contra: ['Duurzaamheid op lange termijn minder lang gevolgd; kans op een pacemaker of paravalvulaire lekkage.'] },
      { id: 'savr', label: 'Chirurgische klepvervanging (SAVR)', pro: ['Lange ervaring met duurzaamheid; geschikt bij bijkomende chirurgische problemen.'], contra: ['Sternotomie en langer herstel; COPD verhoogt het longrisico.'] },
      { id: 'conservatief', label: 'Conservatief beleid', pro: ['Geen ingreep.'], contra: ['Symptomatische ernstige stenose heeft zonder behandeling een slechte prognose.'] },
    ],
    panel: [
      'Het besluit ligt bij het Heart Team, samen met de patiënt (ESC/EACTS 2025).',
      'Leeftijd, operatierisico, anatomie (toegang, annulus, coronairhoogte), levensverwachting en wensen wegen mee.',
      'Bijkomende afwijkingen die chirurgie zouden vragen (coronairlijden, aorta, andere kleppen) ontbreken hier.',
    ],
    tendency: { options: ['tavi'], text: 'Het fictieve panel neigt naar TAVI vanwege leeftijd, COPD, geschikte anatomie en de wens van de patiënt; SAVR blijft een verdedigbaar alternatief. Conservatief beleid past niet bij een symptomatische ernstige stenose.' },
    keys: [
      { label: 'Heart Team en wens van de patiënt', words: ['heart team', 'hartteam', 'wens', 'voorkeur', 'patiënt', 'samen'] },
      { label: 'Leeftijd en operatierisico', words: ['leeftijd', 'risico', 'copd', 'long'] },
      { label: 'Anatomie voor TAVI', words: ['femoraal', 'toegang', 'annulus', 'coronairhoogte', 'ct'] },
      { label: 'Duurzaamheid', words: ['duurzaam', 'lange termijn', 'degeneratie'] },
    ],
    sources: ['ESC/EACTS-VHD 2025'],
  },
];

/** Full citations for the abbreviations above: one list for the MDO cases and the MDO moments in the ICU cases. */
export const MDO_SOURCES = MDO_SOURCE_TEXT;

/** Simple, transparent keyword check of the learner's rationale (not a judgement of content). */
export function rationaleCheck(c: MdoCase, text: string): { label: string; found: boolean }[] {
  return checkKeys(c.keys, text);
}
