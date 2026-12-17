// Ronde 18B, probe: vijf onderbouwingen voor M2 (Fallot) door de echte provider, om te zien of Haiku voldoende is of
// dat Sonnet nodig is. Doet echte API-aanroepen (kosten: enkele centen); nooit in de CI.
// Gebruik: ANTHROPIC_API_KEY=... (of DSIM_ANTHROPIC_KEY=...) npx vite-node scripts/dev/r18_mdo_probe.ts [model ...] [--schrijf]
// Zonder model: claude-haiku-5-5 en claude-sonnet-5-5. Met --schrijf: de uitvoer naar docs/ronde-18-probe.md.
// Zonder ANTHROPIC_API_KEY gaat er een plaatsvervanger mee (een netwerkproxy die de sleutel zelf toevoegt).
import { writeFileSync } from 'node:fs';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { rationaleQuality } from '../../packages/scenario/src';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';
import { requestFromCase } from '../../apps/web/src/feedback';
import { LlmAnswer, makeClient, SYSTEM_PROMPT, toFeedback, userMessage } from '../../apps/web/src/feedback/llm';

const M2 = MDO_CASES.find((c) => c.id === 'M2')!;
const SOORTEN: { naam: string; keuze: string; tekst: string }[] = [
  { naam: 'onzin', keuze: 'correctie', tekst: 'zxcvghjklasdfgh qwertyuiop asdfghjkl mnbvcxz' },
  { naam: 'oppervlakkig', keuze: 'correctie', tekst: 'Ik kies voor correctie omdat de aanvallen gevaarlijk zijn en we het kind niet willen laten wachten.' },
  {
    naam: 'goed', keuze: 'correctie',
    tekst: 'Twee aanvallen ondanks propranolol: afwachten is geen optie meer. De klepring is klein en de longslagaders zijn van matige grootte, dus bij een correctie is een transannulaire patch waarschijnlijk, met pulmonalisinsufficiëntie en later mogelijk een klepvervanging. Met 4,8 kg is primaire correctie in een ervaren centrum verdedigbaar; anders eerst palliatie.',
  },
  {
    naam: 'inhoudelijk fout', keuze: 'correctie',
    tekst: 'Correctie nu, want de longslagaders zijn ernstig hypoplastisch en er loopt een coronair over de uitstroombaan. Een transannulaire patch geeft op lange termijn geen klepproblemen, en met 3 kg is ze groot genoeg.',
  },
  { naam: 'alleen de keuze herhaald', keuze: 'correctie', tekst: 'Primaire correctie nu. Ik kies voor primaire correctie omdat dat de primaire correctie is.' },
];

const args = process.argv.slice(2);
const schrijf = args.includes('--schrijf');
const modellen = args.filter((a) => !a.startsWith('--'));
if (!modellen.length) modellen.push('claude-haiku-5-5', 'claude-sonnet-5-5');

// The cloud runtime strips ANTHROPIC_API_KEY from sessions (it is reserved for the session itself), so a
// second name is accepted: DSIM_ANTHROPIC_KEY.
const apiKey = process.env.ANTHROPIC_API_KEY ?? process.env.DSIM_ANTHROPIC_KEY ?? 'plaatsvervanger-de-proxy-voegt-de-sleutel-toe';
const out: string[] = [`Probe ronde 18B, ${new Date().toISOString().slice(0, 10)}: M2, vijf onderbouwingen, modellen ${modellen.join(', ')}.`, ''];

for (const model of modellen) {
  const client = makeClient({ apiKey });
  out.push(`### ${model}`, '');
  for (const s of SOORTEN) {
    const req = requestFromCase(M2, s.keuze, s.tekst);
    const poort = rationaleQuality(M2.keys, s.tekst);
    const t0 = Date.now();
    out.push(`#### ${s.naam} (poort 18A: ${poort})`, '', `> ${s.tekst}`, '');
    try {
      const res = await client.messages.parse(
        { model, max_tokens: 4000, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: userMessage(req) }], output_config: { effort: 'low', format: zodOutputFormat(LlmAnswer) } },
        { timeout: 30000 },
      );
      const ms = Date.now() - t0;
      out.push(`Tijd ${(ms / 1000).toFixed(1)} s (grens in de app: 8 s) · stop ${res.stop_reason} · tokens in ${res.usage.input_tokens}, uit ${res.usage.output_tokens}`, '');
      if (!res.parsed_output) {
        out.push('Geen geldige uitvoer.', '');
        continue;
      }
      try {
        const f = toFeedback(req, res.parsed_output, res.model);
        for (const a of f.afwegingen) out.push(`- **${a.status}**: ${a.afweging.split(':')[0]}. ${a.toelichting}`);
        if (f.kloptNiet.length) out.push('', 'Wat niet klopt:', ...f.kloptNiet.map((x) => `- ${x}`));
        out.push('', `Vervolgvraag: ${f.vervolgvraag}`, '', `Samenvatting: ${f.samenvatting}`, '');
      } catch (e) {
        out.push(`Uitvoer past niet bij de casus: ${(e as Error).message}`, '', '```json', JSON.stringify(res.parsed_output, null, 1), '```', '');
      }
    } catch (e) {
      out.push(`Fout na ${((Date.now() - t0) / 1000).toFixed(1)} s: ${(e as Error).message.split('\n')[0]}`, '');
    }
  }
}

const text = out.join('\n');
console.log(text);
if (schrijf) writeFileSync(new URL('../../docs/ronde-18-probe.md', import.meta.url), `# Ronde 18B: probe van de taalmodelfeedback (M2)\n\n${text}\n`);
