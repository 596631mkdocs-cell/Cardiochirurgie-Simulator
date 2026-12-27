import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { POPULATIONS, formatNumber, formatQuantity, type Population } from '@dsim/parameters';
import { applyAction, guytonCurves, snapshot, staticRelations, step, WOOD_TO_DYN, type EngineAction, type GuytonCurves, type Layer, type PatientState, type PerturbTarget, type Snapshot } from '@dsim/physio-engine';
import { LineChart, type Series } from '../charts/LineChart';
import { GuytonPlot } from '../charts/GuytonPlot';
import { extend } from '../i18n';
import { labPatient, POPULATION_LABELS } from '../sim/patients';
import { useApp } from '../store';
import { AppHeader, Disclaimer, P, Panel, Segmented } from '../ui';
import { DemoBar } from '../demo/DemoBar';
import { MoreMenu, Slider, useLowScreen } from './labPhone';

type SliderId = 'volume' | 'svr' | 'contractility' | 'hr' | 'pvr' | 'rv' | 'fio2' | 'rr' | 'peep' | 'shunt' | 'hb' | 'vo2';
type Group = 'L1' | 'L2' | 'L3';
/** On a phone one of these stands next to the sliders (UI round U8a). */
type View = 'guyton' | 'values' | 'charts';

interface SliderDef {
  id: SliderId;
  group: Group;
  unit: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

// UI ranges for the lab controls (multipliers and settings; not clinical reference values).
const SLIDERS: SliderDef[] = [
  { id: 'volume', group: 'L1', unit: 'mL/kg', min: -25, max: 25, step: 1, decimals: 0 },
  { id: 'svr', group: 'L1', unit: '×', min: 0.5, max: 2, step: 0.05, decimals: 2 },
  { id: 'contractility', group: 'L1', unit: '×', min: 0.4, max: 1.6, step: 0.05, decimals: 2 },
  { id: 'hr', group: 'L1', unit: '×', min: 0.6, max: 1.6, step: 0.05, decimals: 2 },
  { id: 'pvr', group: 'L2', unit: '×', min: 0.5, max: 4, step: 0.1, decimals: 1 },
  { id: 'rv', group: 'L2', unit: '×', min: 0.4, max: 1.4, step: 0.05, decimals: 2 },
  { id: 'fio2', group: 'L3', unit: '', min: 0.21, max: 1, step: 0.01, decimals: 2 },
  { id: 'rr', group: 'L3', unit: '×', min: 0.5, max: 2, step: 0.05, decimals: 2 },
  { id: 'peep', group: 'L3', unit: 'cmH2O', min: 0, max: 15, step: 1, decimals: 0 },
  { id: 'shunt', group: 'L3', unit: 'Qs/Qt', min: 0, max: 0.4, step: 0.01, decimals: 2 },
  { id: 'hb', group: 'L3', unit: '×', min: 0.4, max: 1.4, step: 0.05, decimals: 2 },
  { id: 'vo2', group: 'L3', unit: '×', min: 0.6, max: 1.6, step: 0.05, decimals: 2 },
];

const PERTURB: Partial<Record<SliderId, PerturbTarget>> = {
  svr: 'svr_mult', contractility: 'contractility_mult', hr: 'hr_mult', pvr: 'pvr_mult', rv: 'contractility_rv_mult',
  shunt: 'shunt_atel', hb: 'hb_mult', vo2: 'vo2_mult',
};

extend('nl', {
  'lab.view': 'Weergave',
  'lab.view.guyton': 'Guyton',
  'lab.view.values': 'Waarden',
  'lab.view.charts': 'Verloop',
  'lab.more': 'Meer',
  'lab.s.volume': 'Vulling (stressed volume)',
  'lab.s.volume.help': 'Meer stressed volume verhoogt de mean systemic filling pressure (MSFP). De veneuze-terugstroomlijn schuift naar rechts: CVD en CO stijgen, tot de hartfunctiecurve afvlakt (plateau).',
  'lab.s.svr': 'SVR (systemische vaatweerstand)',
  'lab.s.svr.help': 'MAP = CO × SVR + CVD. Met de reflex uit stijgt de MAP en daalt de CO licht (afterload). Met de reflex aan daalt de hartfrequentie en blijft de MAP-stijging kleiner.',
  'lab.s.contractility': 'Contractiliteit',
  'lab.s.contractility.help': 'Een sterkere contractie maakt de hartfunctiecurve steiler: de CO stijgt en de CVD daalt. Het effect wordt begrensd door de veneuze terugstroom.',
  'lab.s.hr': 'Hartfrequentie',
  'lab.s.hr.help': 'CO = HR × SV. Bij een hogere frequentie korter de diastole en vult het hart minder. Bij neonaten is de preloadreserve klein en volgt de CO de frequentie sterker.',
  'lab.s.pvr': 'PVR (longvaatweerstand)',
  'lab.s.pvr.help': 'PAP = CO × PVR + LAP. Een hogere PVR belast de RV: de CVD stijgt, het linker atrium vult minder (LAP daalt) en de CO daalt.',
  'lab.s.rv': 'RV-contractiliteit',
  'lab.s.rv.help': 'Bij RV-falen stijgt de CVD terwijl de LAP en de CO dalen: het beeld van rechtsfalen.',
  'lab.s.fio2': 'FiO2',
  'lab.s.fio2.help': 'De alveolaire PO2 volgt uit de alveolaire gasvergelijking. Bij een grote shunt helpt extra zuurstof maar beperkt. Lage alveolaire PO2 verhoogt de PVR (hypoxische vasoconstrictie).',
  'lab.s.rr': 'Beademingsfrequentie',
  'lab.s.rr.help': 'Meer alveolaire ventilatie verlaagt de PaCO2 (met vertraging door de CO2-voorraad) en verhoogt de pH. Het base excess blijft gelijk: een respiratoire verandering.',
  'lab.s.peep': 'PEEP',
  'lab.s.peep.help': 'PEEP rekruteert atelectatische long (minder shunt), maar verhoogt de intrathoracale druk: de veneuze terugstroom en de CO dalen.',
  'lab.s.shunt': 'Atelectase (extra shunt)',
  'lab.s.shunt.help': 'Bloed dat langs niet-geventileerde long stroomt, mengt zuurstofarm bloed bij: PaO2 en SaO2 dalen. Rekrutering met PEEP heft een deel op.',
  'lab.s.hb': 'Hemoglobine',
  'lab.s.hb.help': 'DO2 = CO × CaO2 × 10. Minder Hb geeft minder aanbod; de extractie stijgt en de SvO2 daalt. Onder een kritieke DO2:VO2 stijgt het lactaat.',
  'lab.s.vo2': 'Zuurstofverbruik',
  'lab.s.vo2.help': 'Meer verbruik bij gelijk aanbod verhoogt de extractie: de SvO2 daalt en bij tekort stijgt het lactaat.',
  'lab.l0.hr': 'Hartfrequentie',
  'lab.l0.sv': 'Slagvolume',
  'lab.l0.svr': 'SVR',
  'lab.l0.cvp': 'CVD',
});
extend('en', {
  'lab.view': 'View',
  'lab.view.guyton': 'Guyton',
  'lab.view.values': 'Values',
  'lab.view.charts': 'Course',
  'lab.more': 'More',
  'lab.s.volume': 'Filling (stressed volume)',
  'lab.s.volume.help': 'More stressed volume raises the mean systemic filling pressure. The venous return line shifts right: CVP and CO rise until the cardiac function curve flattens.',
  'lab.s.svr': 'SVR (systemic vascular resistance)',
  'lab.s.svr.help': 'MAP = CO × SVR + CVP. Reflex off: MAP rises and CO falls slightly (afterload). Reflex on: heart rate falls and the MAP rise is smaller.',
  'lab.s.contractility': 'Contractility',
  'lab.s.contractility.help': 'Stronger contraction steepens the cardiac function curve: CO rises and CVP falls, limited by venous return.',
  'lab.s.hr': 'Heart rate',
  'lab.s.hr.help': 'CO = HR × SV. At higher rates diastole shortens and filling falls. Neonates have little preload reserve, so CO follows heart rate more closely.',
  'lab.s.pvr': 'PVR (pulmonary vascular resistance)',
  'lab.s.pvr.help': 'PAP = CO × PVR + LAP. Higher PVR loads the RV: CVP rises, the left atrium fills less (LAP falls) and CO falls.',
  'lab.s.rv': 'RV contractility',
  'lab.s.rv.help': 'RV failure: CVP rises while LAP and CO fall.',
  'lab.s.fio2': 'FiO2',
  'lab.s.fio2.help': 'Alveolar PO2 follows the alveolar gas equation. With a large shunt extra oxygen helps only a little. Low alveolar PO2 raises PVR.',
  'lab.s.rr': 'Ventilator rate',
  'lab.s.rr.help': 'More alveolar ventilation lowers PaCO2 (with a delay) and raises pH; base excess stays the same.',
  'lab.s.peep': 'PEEP',
  'lab.s.peep.help': 'PEEP recruits collapsed lung (less shunt) but raises intrathoracic pressure, lowering venous return and CO.',
  'lab.s.shunt': 'Atelectasis (extra shunt)',
  'lab.s.shunt.help': 'Blood passing unventilated lung adds desaturated blood: PaO2 and SaO2 fall.',
  'lab.s.hb': 'Haemoglobin',
  'lab.s.hb.help': 'DO2 = CO × CaO2 × 10. Less Hb lowers delivery; extraction rises and SvO2 falls. Below a critical DO2:VO2 lactate rises.',
  'lab.s.vo2': 'Oxygen consumption',
  'lab.s.vo2.help': 'Higher consumption at the same delivery raises extraction; SvO2 falls and lactate rises when supply is short.',
  'lab.l0.hr': 'Heart rate',
  'lab.l0.sv': 'Stroke volume',
  'lab.l0.svr': 'SVR',
  'lab.l0.cvp': 'CVP',
});

type HistKey = 'map' | 'co' | 'hr' | 'cvp' | 'pap' | 'lap' | 'sao2' | 'pao2' | 'paco2' | 'ph' | 'lactate' | 'svo2';
const HIST_KEYS: HistKey[] = ['map', 'co', 'hr', 'cvp', 'pap', 'lap', 'sao2', 'pao2', 'paco2', 'ph', 'lactate', 'svo2'];
const WINDOW_S = 300;

interface Engines {
  on: PatientState;
  off: PatientState;
  baseline: GuytonCurves;
  baselineSnap: Snapshot;
  hist: Record<'on' | 'off', Record<HistKey, [number, number][]>>;
  acc: number;
}

const emptyHist = () => Object.fromEntries(HIST_KEYS.map((k) => [k, [] as [number, number][]])) as Record<HistKey, [number, number][]>;

function neutralValues(s: PatientState): Record<SliderId, number> {
  const v = s.vent;
  return {
    volume: 0, svr: 1, contractility: 1, hr: 1, pvr: 1, rv: 1, shunt: 0, hb: 1, vo2: 1, rr: 1,
    fio2: v.mode === 'mechanical' ? v.fio2 : 0.21,
    peep: v.mode === 'mechanical' ? v.peep : 0,
  };
}

function actionFor(id: SliderId, value: number, s: PatientState, rampS: number): EngineAction {
  const target = PERTURB[id];
  if (target) return { type: 'perturb', target, value, rampS };
  if (id === 'volume') return { type: 'perturb', target: 'vu_shift_ml', value: -value * s.weightKg, rampS };
  if (id === 'fio2') return { type: 'vent_set', fio2: value };
  if (id === 'peep') return { type: 'vent_set', peep: value };
  // Lab patients use the default mechanical ventilation from the register.
  return { type: 'vent_set', rr: s.p.vent.rr0 * value };
}

const COLOR: Record<HistKey, string> = {
  map: '#ff6b6b', co: '#c49bff', hr: '#3ddc84', cvp: '#6fb3ff', pap: '#f2c744', lap: '#ff9fd2',
  sao2: '#4de3e3', pao2: '#4de3e3', paco2: '#f1f3f5', ph: '#d5dbe3', lactate: '#f0a35e', svo2: '#6fb3ff',
};

export function Lab() {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const [population, setPopulation] = useState<Population>('volwassene');
  const [layer, setLayer] = useState<Layer>('L1');
  const [compare, setCompare] = useState(true);
  const [speed, setSpeed] = useState(10);
  const [running, setRunning] = useState(true);
  const [chartGroup, setChartGroup] = useState<'hemo' | 'gas'>('hemo');
  const [focus, setFocus] = useState<SliderId>('svr');
  const low = useLowScreen();
  const [view, setView] = useState<View>('guyton');
  const list = useRef<HTMLDivElement>(null);
  /** Where the slider just used stood, so that the explanation moving under it does not move the slider itself. */
  const held = useRef<{ id: SliderId; top: number } | null>(null);
  const [, setTick] = useState(0);
  const eng = useRef<Engines | null>(null);
  const [values, setValues] = useState<Record<SliderId, number> | null>(null);

  const engineLayer: Exclude<Layer, 'L0'> = layer === 'L0' ? 'L1' : layer;

  // (Re)create both engines when profile or layer changes.
  useEffect(() => {
    const on = labPatient(population, engineLayer, true);
    const off = labPatient(population, engineLayer, false);
    const xMax = Math.ceil((on.out.msfp * 1.8) / 5) * 5;
    eng.current = { on, off, baseline: guytonCurves(on, xMax), baselineSnap: snapshot(on), hist: { on: emptyHist(), off: emptyHist() }, acc: 0 };
    setValues(neutralValues(on));
  }, [population, engineLayer]);

  // Simulation loop: fixed 1 s engine steps, accelerated by `speed`.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastRender = 0;
    const loop = (now: number) => {
      const e = eng.current;
      const dtReal = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (e && running && layer !== 'L0') {
        e.acc += dtReal * speed;
        let n = 0;
        while (e.acc >= 1 && n < 120) {
          e.on = step(e.on, 1);
          e.off = step(e.off, 1);
          e.acc -= 1;
          n++;
          if (e.on.step % 2 === 0) {
            for (const side of ['on', 'off'] as const) {
              const st = side === 'on' ? e.on : e.off;
              const o = st.out;
              const tt = st.t;
              const h = e.hist[side];
              for (const k of HIST_KEYS) {
                const v = k === 'sao2' || k === 'svo2' ? o[k] * 100 : o[k];
                h[k].push([tt, v]);
                while (h[k].length && (h[k][0] as [number, number])[0] < tt - WINDOW_S) h[k].shift();
              }
            }
          }
        }
      }
      if (now - lastRender > 120) {
        lastRender = now;
        setTick((x) => x + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, speed, layer]);

  useLayoutEffect(() => {
    const h = held.current;
    held.current = null;
    const row = h && document.getElementById(`sl-${h.id}`);
    if (h && row && list.current) list.current.scrollTop += row.getBoundingClientRect().top - h.top;
  }, [focus]);

  const e = eng.current;
  if (!e || !values) return null;

  const use = (id: SliderId) => {
    const row = low && id !== focus ? document.getElementById(`sl-${id}`) : null;
    if (row) held.current = { id, top: row.getBoundingClientRect().top };
    setFocus(id);
  };
  const change = (id: SliderId, v: number) => {
    setValues({ ...values, [id]: v });
    const a = actionFor(id, v, e.on, e.on.p.rampS);
    applyAction(e.on, a);
    applyAction(e.off, a);
  };
  const resetAll = () => {
    const on = labPatient(population, engineLayer, true);
    const off = labPatient(population, engineLayer, false);
    e.on = on;
    e.off = off;
    e.hist = { on: emptyHist(), off: emptyHist() };
    setValues(neutralValues(on));
  };

  const son = snapshot(e.on);
  const soff = snapshot(e.off);
  const groups: Group[] = layer === 'L1' ? ['L1'] : layer === 'L2' ? ['L1', 'L2'] : layer === 'L3' ? ['L1', 'L2', 'L3'] : [];
  const tNow = e.on.t;
  const x0 = Math.max(0, tNow - WINDOW_S);
  const x1 = Math.max(WINDOW_S, tNow);
  const units = settings.units;
  const gasFactor = units === 'nl' ? 0.133322 : 1;
  const gasUnit = units === 'nl' ? 'kPa' : 'mmHg';

  const chartDefs: { key: HistKey; title: string; unit: string; dec: number; scale?: number }[] =
    chartGroup === 'hemo' || layer !== 'L3'
      ? [
          { key: 'map', title: 'MAP', unit: 'mmHg', dec: 0 },
          { key: 'co', title: 'CO', unit: 'L/min', dec: 2 },
          { key: 'hr', title: 'HF', unit: '/min', dec: 0 },
          { key: 'cvp', title: 'CVD', unit: 'mmHg', dec: 1 },
          ...(layer === 'L2' || layer === 'L3'
            ? [{ key: 'pap' as HistKey, title: 'PAP gem.', unit: 'mmHg', dec: 1 }, { key: 'lap' as HistKey, title: 'LAP', unit: 'mmHg', dec: 1 }]
            : []),
        ]
      : [
          { key: 'sao2', title: 'SaO2', unit: '%', dec: 1 },
          { key: 'pao2', title: 'PaO2', unit: gasUnit, dec: units === 'nl' ? 1 : 0, scale: gasFactor },
          { key: 'paco2', title: 'PaCO2', unit: gasUnit, dec: 1, scale: gasFactor },
          { key: 'ph', title: 'pH', unit: '', dec: 2 },
          { key: 'lactate', title: 'Lactaat', unit: 'mmol/L', dec: 1 },
          { key: 'svo2', title: 'SvO2', unit: '%', dec: 0 },
        ];

  const seriesFor = (key: HistKey, scale = 1): Series[] => {
    const sc = (pts: [number, number][]) => (scale === 1 ? pts : pts.map(([a, b]) => [a, b * scale] as [number, number]));
    const s: Series[] = [{ id: 'on', label: t('lab.series.on'), color: COLOR[key], points: sc(e.hist.on[key]) }];
    if (compare) s.push({ id: 'off', label: t('lab.series.off'), color: '#8a94a0', dashed: true, points: sc(e.hist.off[key]) });
    return s;
  };

  const xMax = Math.ceil((e.baseline.msfp * 1.8) / 5) * 5;
  const yMax = Math.max(1, Math.ceil(Math.max(e.baselineSnap.co, son.co, compare ? soff.co : 0) * 1.7 * 2) / 2);

  const fmt = (v: number, d: number) => formatNumber(v, d, lang);
  const rows: [string, string, (s: Snapshot) => string, string][] = [
    ['HF', '/min', (s) => fmt(s.hr, 0), 'hemo.hr0'],
    ['ABP', 'mmHg', (s) => `${fmt(s.sbp, 0)}/${fmt(s.dbp, 0)} (${fmt(s.map, 0)})`, 'hemo.map0'],
    ['CVD', 'mmHg', (s) => fmt(s.cvp, 1), 'hemo.cvp0'],
    ['CO', 'L/min', (s) => fmt(s.co, 2), 'hemo.ci0'],
    ['CI', 'L/min/m²', (s) => fmt(s.ci, 2), 'hemo.ci0'],
    ['SV', 'mL', (s) => fmt(s.sv, 1), 'hemo.k_rv'],
    ['SVR', 'dyn·s·cm⁻⁵', (s) => fmt(s.svr * WOOD_TO_DYN, 0), 'hemo.map0'],
    ['MSFP', 'mmHg', (s) => fmt(s.msfp, 1), 'hemo.msfp0'],
    ...((layer === 'L2' || layer === 'L3'
      ? [
          ['PAP', 'mmHg', (s: Snapshot) => `${fmt(s.spap, 0)}/${fmt(s.dpap, 0)} (${fmt(s.pap, 0)})`, 'hemo.mpap0'],
          ['LAP', 'mmHg', (s: Snapshot) => fmt(s.lap, 1), 'hemo.lap0'],
          ['PVR', 'WU', (s: Snapshot) => fmt(s.pvr, 2), 'hemo.mpap0'],
        ]
      : []) as [string, string, (s: Snapshot) => string, string][]),
    ...((layer === 'L3'
      ? [
          ['SaO2', '%', (s: Snapshot) => fmt(s.sao2 * 100, 1), 'o2.p50'],
          ['PaO2', gasUnit, (s: Snapshot) => formatQuantity(s.pao2, 'gas', units, lang), 'o2.shunt_base'],
          ['PaCO2', gasUnit, (s: Snapshot) => formatQuantity(s.paco2, 'gas', units, lang), 'co2.vd_anat_per_kg'],
          ['pH', '', (s: Snapshot) => fmt(s.ph, 2), 'ab.pk'],
          ['BE', 'mmol/L', (s: Snapshot) => fmt(s.sbe, 1), 'ab.vs_beta'],
          ['Lactaat', 'mmol/L', (s: Snapshot) => fmt(s.lactate, 1), 'lac.k_clear'],
          ['Hb', units === 'nl' ? 'mmol/L' : 'g/dL', (s: Snapshot) => formatQuantity(s.hb, 'hb', units, lang), 'o2.hb0'],
          ['DO2', 'mL/min', (s: Snapshot) => fmt(s.do2, 0), 'o2.vo2_per_kg'],
          ['VO2', 'mL/min', (s: Snapshot) => fmt(s.vo2, 0), 'o2.vo2_per_kg'],
          ['SvO2', '%', (s: Snapshot) => fmt(s.svo2 * 100, 0), 'o2.er_max'],
          ['Shunt', 'Qs/Qt', (s: Snapshot) => fmt(s.shunt, 2), 'o2.shunt_base'],
        ]
      : []) as [string, string, (s: Snapshot) => string, string][]),
  ];

  const focusDef = SLIDERS.find((s) => s.id === focus);

  const explain = (
    <div id="lab-explain" className="explain" aria-live="polite">
      <strong>{focusDef ? t(`lab.s.${focusDef.id}`) : ''}</strong>
      <p>{focusDef ? t(`lab.s.${focusDef.id}.help`) : ''}</p>
    </div>
  );
  const sliders = (
    <div className="lab-sliders" ref={list}>
      {groups.map((g) => (
        <fieldset key={g} className="slider-group">
          <legend>{t(`lab.group.${g}`)}</legend>
          {SLIDERS.filter((s) => s.group === g).map((s) => (
            <Fragment key={s.id}>
              <div className={`slider-row ${focus === s.id ? 'focus' : ''}`}>
                <label htmlFor={`sl-${s.id}`}>
                  <span>{t(`lab.s.${s.id}`)}</span>
                  <span className="tab slider-val">
                    {s.id === 'volume' && values[s.id] > 0 ? '+' : ''}
                    {formatNumber(values[s.id], s.decimals, lang)} {s.unit}
                  </span>
                </label>
                <Slider id={`sl-${s.id}`} min={s.min} max={s.max} step={s.step} value={values[s.id]} guardTouch={low}
                  onValue={(v) => change(s.id, v)} onUsed={() => use(s.id)} describedBy="lab-explain" />
              </div>
              {low && focus === s.id && explain}
            </Fragment>
          ))}
        </fieldset>
      ))}
      {low && <p className="hint">{t('lab.oneAtATime')}</p>}
    </div>
  );
  const guyton = (
    <GuytonPlot
      current={guytonCurves(e.on, xMax)}
      baseline={e.baseline}
      open={compare ? guytonCurves(e.off, xMax) : null}
      xMax={xMax}
      yMax={yMax}
      height={248}
      fill={low}
      labels={{ title: t('lab.guyton.title'), vr: t('lab.guyton.vr'), cf: t('lab.guyton.cf'), base: t('lab.guyton.base'), x: t('lab.guyton.x'), y: t('lab.guyton.y'), open: t('lab.series.off') }}
    />
  );
  const valuesTable = (
    <table className="values">
      <thead>
        <tr><th scope="col" /><th scope="col">{t('lab.series.on')}</th>{compare && <th scope="col">{t('lab.values.open')}</th>}<th scope="col" /></tr>
      </thead>
      <tbody>
        {rows.map(([label, unit, f, pid]) => (
          <tr key={label}>
            <th scope="row">{label} {settings.provenance && <P title={`rust op o.a. ${pid}`} />}</th>
            <td className="tab">{f(son)}</td>
            {compare && <td className="tab muted">{f(soff)}</td>}
            <td className="unit">{unit}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const chartChoice = layer === 'L3' ? (
    <Segmented label="Grafieken" value={chartGroup} onChange={setChartGroup} options={[['hemo', t('lab.charts.hemo')], ['gas', t('lab.charts.gas')]]} />
  ) : undefined;
  const chartLegend = (
    <div className="shared-legend" aria-hidden="true">
      <span><i className="lg-solid" /> {t('lab.series.on')}</span>
      {compare && <span><i className="lg-dash" /> {t('lab.series.off')}</span>}
    </div>
  );
  const charts = chartDefs.map((c) => (
    <LineChart key={c.key} title={c.title} unit={c.unit} decimals={c.dec} series={seriesFor(c.key, c.scale)} x0={x0} x1={x1} legend={false} height={chartDefs.length > 4 ? 84 : 124} />
  ));

  const compareBox = (
    <label className="tb-item check">
      <input type="checkbox" checked={compare} onChange={(ev) => setCompare(ev.target.checked)} />
      {t('lab.compare')}
    </label>
  );
  const speedChoice = <Segmented label={t('common.speed')} value={String(speed)} onChange={(v) => setSpeed(Number(v))} options={[['1', '1×'], ['5', '5×'], ['10', '10×'], ['30', '30×']]} />;
  const pauseButton = <button className="btn" onClick={() => setRunning((r) => !r)}>{running ? t('common.pause') : t('common.resume')}</button>;
  const resetButton = <button className="btn" onClick={resetAll}>{t('common.reset')}</button>;
  const clock = <span className="tb-time tab">{mmssLong(tNow)}</span>;

  return (
    <div className={`screen ${low ? 'lab-low' : ''} ${settings.night ? 'night' : ''}`}>
      <AppHeader />
      <Disclaimer />
      <DemoBar />
      <div className="toolbar" role="toolbar" aria-label={t('lab.title')}>
        <h1 className="screen-title">{t('lab.title')}</h1>
        <label className="tb-item">
          <span className="tb-label">{t('lab.profile')}</span>
          <select value={population} onChange={(ev) => setPopulation(ev.target.value as Population)}>
            {POPULATIONS.map((p) => <option key={p} value={p}>{POPULATION_LABELS[p][lang]}</option>)}
          </select>
        </label>
        <Segmented label={t('lab.layer')} value={layer} onChange={(l) => setLayer(l)} options={(['L0', 'L1', 'L2', 'L3'] as Layer[]).map((l) => [l, t(`lab.layer.${l}`)])} short={low ? (l) => l : undefined} />
        {layer !== 'L0' && !low && <>{compareBox}{speedChoice}{pauseButton}{resetButton}{clock}</>}
        {layer !== 'L0' && low && (
          <>
            <Segmented label={t('lab.view')} value={view} onChange={setView} options={(['guyton', 'values', 'charts'] as View[]).map((v) => [v, t(`lab.view.${v}`)])} />
            {pauseButton}
            <MoreMenu label={t('lab.more')}>{compareBox}{speedChoice}{resetButton}{clock}</MoreMenu>
          </>
        )}
      </div>

      {layer === 'L0' ? (
        <L0View base={e.baselineSnap} low={low} />
      ) : (
        <main className="lab-grid">
          <Panel className="lab-controls">
            {!low && <p className="hint">{t('lab.oneAtATime')}</p>}
            {sliders}
            {!low && explain}
          </Panel>

          {low ? (
            // One view at a time; what does not fit scrolls inside it and can be reached by keyboard.
            <section className="panel lab-view" aria-label={t(`lab.view.${view}`)}>
              {view === 'guyton' && <div className="guyton-panel">{guyton}</div>}
              {view === 'values' && <div className="lab-scroll" role="region" tabIndex={0} aria-label={t('lab.values')}>{valuesTable}</div>}
              {view === 'charts' && (
                <>
                  <div className="lab-charts-head">{chartLegend}{chartChoice}</div>
                  <div className="charts-stack" role="region" tabIndex={0} aria-label={t('lab.window')}>{charts}</div>
                </>
              )}
            </section>
          ) : (
            <>
              <div className="lab-center">
                <Panel className="guyton-panel">{guyton}</Panel>
                <Panel title={t('lab.values')} className="values-panel">{valuesTable}</Panel>
              </div>
              <Panel className="lab-charts" title={t('lab.window')} actions={chartChoice}>
                {chartLegend}
                <div className="charts-stack">{charts}</div>
              </Panel>
            </>
          )}
        </main>
      )}
    </div>
  );
}

function mmssLong(t: number) {
  const s = Math.round(t);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** L0: pure static relations, one term per slider (§8.2). */
function L0View({ base, low }: { base: Snapshot; low: boolean }) {
  const { t, settings } = useApp();
  const lang = settings.lang;
  const [hr, setHr] = useState(Math.round(base.hr));
  const [sv, setSv] = useState(Number(base.sv.toFixed(1)));
  const [svr, setSvr] = useState(Number(base.svr.toFixed(1)));
  const [cvp, setCvp] = useState(Number(base.cvp.toFixed(0)));
  useEffect(() => {
    setHr(Math.round(base.hr));
    setSv(Number(base.sv.toFixed(1)));
    setSvr(Number(base.svr.toFixed(1)));
    setCvp(Number(base.cvp.toFixed(0)));
  }, [base]);
  const r = useMemo(() => staticRelations({ hr, svMl: sv, svrWu: svr, cvp }), [hr, sv, svr, cvp]);
  const fmt = (v: number, d: number) => formatNumber(v, d, lang);
  const row = (key: string, value: number, set: (v: number) => void, min: number, max: number, stepV: number, unit: string, d: number) => (
    <div className="slider-row">
      <label htmlFor={`l0-${key}`}><span>{t(`lab.l0.${key}`)}</span><span className="tab slider-val">{fmt(value, d)} {unit}</span></label>
      <Slider id={`l0-${key}`} min={min} max={max} step={stepV} value={value} onValue={set} guardTouch={low} />
    </div>
  );
  return (
    <main className="l0-grid">
      <Panel title={t('lab.l0.title')} className="lab-controls">
        <p className="muted">{t('lab.l0.body')}</p>
        {row('hr', hr, setHr, Math.round(base.hr * 0.4), Math.round(base.hr * 1.8), 1, '/min', 0)}
        {row('sv', sv, setSv, Number((base.sv * 0.3).toFixed(1)), Number((base.sv * 1.6).toFixed(1)), Number((base.sv / 100).toFixed(2)) || 0.1, 'mL', 1)}
        {row('svr', svr, setSvr, Number((base.svr * 0.3).toFixed(1)), Number((base.svr * 2.5).toFixed(1)), Number((base.svr / 100).toFixed(2)) || 0.1, 'WU', 1)}
        {row('cvp', cvp, setCvp, 0, 20, 1, 'mmHg', 0)}
      </Panel>
      <Panel className="l0-result">
        <div className="l0-formula" aria-live="polite">
          <div><span className="muted">CO = HF × SV</span><div className="num big">{fmt(r.co, 2)} <span className="unit">L/min</span></div></div>
          <div><span className="muted">MAP = CO × SVR + CVD</span><div className="num big" style={{ color: '#ff6b6b' }}>{fmt(r.map, 0)} <span className="unit">mmHg</span></div></div>
          <p className="tab muted">{fmt(r.co, 2)} × {fmt(svr, 1)} + {fmt(cvp, 0)} = {fmt(r.map, 1)} mmHg · SVR {fmt(svr * WOOD_TO_DYN, 0)} dyn·s·cm⁻⁵</p>
        </div>
      </Panel>
    </main>
  );
}
