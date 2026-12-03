// IC 17.1, the two small points left open after the counter-reading (docs/verslag-ronde-17.md): a resumed pump is
// "hervat" in the lists of rewinding and what-if too, not "naar <dose>".
import { describe, expect, it } from 'vitest';
import { scenarioById } from '@dsim/content';
import { prepareWhatIf, ScenarioRunner, whatIf, type RunnerAction, type Scenario } from '@dsim/scenario';
import { trendDefs } from '../debrief/timeline';
import { whatIfSeries } from './whatifChart';
import { describeChange, finalize, rewindChoices, whatIfChangeText, whatIfChoices } from './session';

const NORA_STANDBY: RunnerAction = { type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true };
const nora = (dose: number): RunnerAction => ({ type: 'infusion_set', drug: 'noradrenaline', dose });

function run() {
  const r = new ScenarioRunner(scenarioById('V1') as Scenario);
  r.act(NORA_STANDBY);
  r.runFor(120);
  r.act(nora(0.06)); // resume
  r.runFor(120);
  r.act(nora(0.1)); // an ordinary change
  r.runFor(120);
  r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 }); // a new syringe
  r.runFor(60);
  r.finish();
  return finalize(r);
}

describe('IC 17.1 · hervatten in de lijsten van terugzetten en wat-als', () => {
  const fr = run();
  it('wat-als: stand-by, hervat, wijziging en nieuwe spuit heten elk wat ze waren', () => {
    const texts = whatIfChoices(fr).map((c) => c.text);
    expect(texts).toEqual(['noradrenaline op stand-by', 'noradrenaline hervat (0,06)', 'noradrenaline naar 0,10', 'dobutamine naar 5,0']);
  });
  it('terugzetten en de beschrijving van een wijziging zeggen ook "hervat"', () => {
    expect(rewindChoices(fr).map((c) => c.text)).toContain('noradrenaline hervat (0,06)');
    expect(describeChange(fr, { kind: 'weglaten', index: 1 })).toMatch(/^Weglaten: noradrenaline hervat \(0,06\)/);
  });
  it('een ingetrokken hervatting heet in de lijst nog steeds wat ze was toen ze werd opgedragen', () => {
    const r = new ScenarioRunner(scenarioById('V1') as Scenario);
    r.act(NORA_STANDBY);
    r.runFor(120);
    r.act(nora(0.06));
    r.step();
    r.act({ type: 'order_cancel', orderId: r.orders[1]!.id });
    r.runFor(60);
    expect(whatIfChoices(finalize(r)).map((c) => c.text).slice(0, 2)).toEqual(['noradrenaline op stand-by', 'noradrenaline hervat (0,06)']);
  });
  it('herstel, lezer A, T4: de markering in de grafiek van wat-als zegt ook "hervat"', () => {
    const base = prepareWhatIf(fr.scenario, fr.runner.runlog);
    if (!base.ok) throw new Error(base.reason);
    const res = whatIf(base.base, { kind: 'weglaten', index: 1 });
    if (!res.ok) throw new Error(res.reason);
    const labels = whatIfSeries(res, trendDefs(fr.scenario, 'nl')).markers.map((m) => m.label);
    expect(labels.some((l) => /^Je run: noradrenaline hervat \(0,06\)/.test(l))).toBe(true);
  });
  it('herstel, lezer B, T2/T4/T8: een geweigerde stand-by heet zo; hervat met één decimaal; describeChange op elke index; één punt', () => {
    const r = new ScenarioRunner(scenarioById('V1') as Scenario);
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true }); // refused
    r.runFor(60);
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    r.runFor(240);
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 0, standby: true });
    r.runFor(60);
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 }); // resume
    r.runFor(120);
    r.finish();
    const f = finalize(r);
    const texts = whatIfChoices(f).map((c) => c.text);
    expect(texts).toEqual(['milrinon op stand-by (niet uitgevoerd)', 'dobutamine naar 5,0', 'dobutamine op stand-by', 'dobutamine hervat (5,0)']);
    expect(rewindChoices(f).map((c) => c.text)[0]).toBe('milrinon op stand-by (niet uitgevoerd)');
    expect(describeChange(f, { kind: 'weglaten', index: 3 })).toMatch(/^Weglaten: dobutamine hervat \(5,0\)/);
    expect(describeChange(f, { kind: 'weglaten', index: 0 })).toMatch(/^Weglaten: milrinon op stand-by \(niet uitgevoerd\)/);
    const base = prepareWhatIf(f.scenario, r.runlog);
    if (!base.ok) throw new Error(base.reason);
    const moved = whatIf(base.base, { kind: 'verplaatsen', index: 0, step: r.runlog.actions[0]!.step + 5 });
    if (!moved.ok) throw new Error(moved.reason);
    const txt = whatIfChangeText(moved) ?? '';
    expect(txt).toMatch(/Stand-by niet uitgevoerd: Milrinon loopt niet/);
    expect(txt).not.toMatch(/\.\./);
  });
});
