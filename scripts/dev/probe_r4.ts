// Ronde 4, eerst zelf kijken: wat gebeurt er nu bij een tienvoudige dosis, en hoe snel werkt een opdracht?
import { playScript } from '../../packages/scenario/src';
import { scoreRun, buildDebrief } from '../../packages/scoring/src';
import { scenarioById } from '../../content/index';
const sc = (id: string) => scenarioById(id)!;
for (const [id, drug, dose] of [['V3', 'noradrenaline', 3], ['V4', 'dobutamine', 50], ['K7', 'adrenaline', 1]] as const) {
  const r = playScript(sc(id), [{ t: 150, action: { type: 'infusion_set', drug, dose } as never }]);
  const s = scoreRun(sc(id), r);
  const p = r.trend.find((x) => x.t >= 600);
  console.log(`${id} ${drug} ${dose}: ${r.status} na ${r.t} s; t=600 MAP ${p?.map.toFixed(0)} HF ${p?.hr.toFixed(0)} lactaat ${p?.lactate.toFixed(1)}; schadelijk: ${s.harmful.map((h) => h.label).join('; ') || 'geen'}; veiligheid ${s.subscores.veiligheid.toFixed(0)}; waarschuwingen: ${r.log.filter((l) => l.kind === 'waarschuwing').map((l) => l.text).join(' | ')}`);
  const d = buildDebrief(sc(id), r, s);
  console.log('   debrief noemt "onbekend"/"model":', d.personalPoints.some((x) => /onbekend|buiten het model/i.test(x)));
}
// Effect timing: noradrenaline at 150 in V3, MAP at 150..300 every 30 s.
const r = playScript(sc('V3'), [{ t: 150, action: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.15 } as never }]);
console.log('V3 MAP na noradrenaline 0,15 op t=150:', r.trend.filter((x) => x.t >= 140 && x.t <= 330).filter((_, i) => i % 3 === 0).map((x) => `${x.t}:${x.map.toFixed(0)}`).join(' '));
