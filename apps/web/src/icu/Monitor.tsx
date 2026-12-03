import type { ReactNode } from 'react';
import { ALARMS, type AlarmStatus, type Channel } from '@dsim/physio-engine';
import type { ScenarioRunner } from '@dsim/scenario';
import type { UnitProfile } from '@dsim/parameters';
import { Sweep } from '../monitor/Sweep';
import type { MonitorRuntime, WaveChannel } from '../monitor/signals';
import { Prov } from '../prov';
import { P } from '../ui';
import { fmt, gas } from './format';

/**
 * Register values behind the spontaneous respiratory rate (review R6b-A.3 B5): the CO2 drive and its damping, and
 * below the PaO2 threshold the hypoxic drive with its shift to rapid and shallow breathing (the tidal-volume floor is
 * a multiple of the anatomical dead space).
 */
const RR_PROV_IDS = [
  'spont.rr0', 'spont.rr_exponent', 'spont.co2_gain', 'spont.resp_depression',
  'spont.hypoxic_threshold', 'spont.hypoxic_gain', 'spont.hypoxic_pattern_scale', 'spont.hypoxic_vt_floor', 'co2.vd_anat_per_kg',
];

export const COLORS = {
  ecg: '#3ddc84',
  abp: '#ff6b6b',
  cvp: '#6fb3ff',
  pap: '#f2c744',
  spo2: '#4de3e3',
  co2: '#f1f3f5',
  temp: '#f0a35e',
  neutral: '#e8ecf1',
  vent: '#d5dbe3',
};

type Row = 'ecg' | 'abp' | 'pap' | 'cvp' | 'pleth' | 'co2' | 'resp';

/** Map every alarm to the tile where its value is shown. */
const ALARM_TILE: Record<string, Row | 'temp' | 'urine'> = Object.fromEntries(
  ALARMS.map((a) => [a.id, a.id.startsWith('rr_') ? 'resp' : a.id === 'urine_low' ? 'urine' : ((a.channel as Channel | undefined) ?? 'ecg') as Row | 'temp']),
);

function tileAlarm(alarms: AlarmStatus[], tile: string, hasCo2: boolean): AlarmStatus | undefined {
  return alarms.find((a) => {
    const t = ALARM_TILE[a.id];
    if (t === 'resp' && hasCo2) return tile === 'co2';
    return t === tile;
  });
}

function Tile({ label, limits, color, alarm, children, wide }: { label: ReactNode; limits?: ReactNode; color: string; alarm?: AlarmStatus; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`ntile${alarm ? ` alarm-${alarm.priority}` : ''}${wide ? ' wide' : ''}`} style={{ color }}>
      <div className="ntile-head">
        <span>{label}</span>
        {limits !== undefined && <span className="ntile-lim">{limits}</span>}
      </div>
      <div className="ntile-body">{children}</div>
    </div>
  );
}

export interface MonitorScales {
  abpHi: number;
  papHi: number;
  cvpHi: number;
}

export function monitorScales(r: ScenarioRunner): MonitorScales {
  const s = r.snap;
  const abpHi = Math.max(75, Math.ceil((s.sbp * 1.3) / 25) * 25);
  const papHi = Math.max(40, Math.ceil(Math.max(s.spap * 2.2, s.sbp) / 10) * 10);
  const cvpHi = s.cvp > 10 ? 30 : 20;
  return { abpHi, papHi, cvpHi };
}

const ECG_RANGE: [number, number] = [-0.45, 1.25];
const PLETH_RANGE: [number, number] = [-0.05, 1.75];
const RESP_RANGE: [number, number] = [-0.1, 1.15];
const CO2_HI_MMHG = 60;
const SWEEP = 6;
const SWEEP_SLOW = 24;

export function BedsideMonitor({ runner, runtime, units, alarms, scales, paused }: { runner: ScenarioRunner; runtime: MonitorRuntime; units: UnitProfile; alarms: AlarmStatus[]; scales: MonitorScales; paused: boolean }) {
  const d = runner.display;
  const a = runner.mp.alarm;
  const ch = runner.channels;
  const has = (c: Channel) => ch.includes(c);
  const mech = runner.snap.vent.mode === 'mechanical';
  const hasCo2 = has('co2') && mech;
  const co2Scale = gas(CO2_HI_MMHG, units, 0);
  const et = gas(d.etco2, units);
  const etLo = gas(a.etco2Low, units);
  const etHi = gas(a.etco2High, units);
  const lastLactate = (() => {
    for (let i = runner.labs.length - 1; i >= 0; i--) {
      const l = runner.labs[i];
      if (l && l.values.lactate !== undefined) return { v: l.values.lactate, at: runner.clock(l.sampledAt) };
    }
    return null;
  })();

  const row = (key: Row, wave: WaveChannel, color: string, label: string, scaleText: string, lo: number, hi: number, aria: string, tile: ReactNode, sweepS = SWEEP, big = false) => (
    <div className={`mrow${big ? ' big' : ''}`} key={key}>
      <div className="trace">
        <div className="trace-label" style={{ color }}>{label}<span className="trace-scale">{scaleText}</span></div>
        <Sweep runtime={runtime} channel={wave} color={color} sweepS={sweepS} lo={lo} hi={hi} ariaLabel={aria} />
      </div>
      {tile}
    </div>
  );

  const hrAlarm = tileAlarm(alarms, 'ecg', hasCo2);
  const abpAlarm = tileAlarm(alarms, 'abp', hasCo2);
  const papAlarm = tileAlarm(alarms, 'pap', hasCo2);
  const cvpAlarm = tileAlarm(alarms, 'cvp', hasCo2);
  const spAlarm = tileAlarm(alarms, 'pleth', hasCo2);
  const co2Alarm = tileAlarm(alarms, hasCo2 ? 'co2' : 'resp', hasCo2);
  const tempAlarm = tileAlarm(alarms, 'temp', hasCo2);
  const urineAlarm = tileAlarm(alarms, 'urine', hasCo2);
  const spontaneous = !mech;

  return (
    <section className={`bedside${paused ? ' paused' : ''}`} aria-label="Bedside monitor">
      {row('ecg', 'ecg', COLORS.ecg, 'ECG II', ' · 25 mm/s', ECG_RANGE[0], ECG_RANGE[1], `ECG-curve, hartfrequentie ${fmt(d.hr)} per minuut`,
        <Tile label="HF /min" limits={<Prov ids={['alarm.hr_low', 'alarm.hr_high']} label="alarmgrenzen HF">{fmt(a.hrLow)} – {fmt(a.hrHigh)}</Prov>} color={COLORS.ecg} alarm={hrAlarm}>
          <Prov ids={['hemo.hr0', 'baro.a_hr', 'mon.noise_hr']} label="hartfrequentie"><span className="nval xl">{fmt(d.hr)}</span></Prov>
          <span className="nsub">{d.paced ? `Gepacet ${runner.snap.support.pacing.mode}` : d.cpr ? 'Compressies' : ''}</span>
        </Tile>, SWEEP, true)}
      {has('abp') && row('abp', 'abp', COLORS.abp, 'ABP', ` · schaal 0 – ${scales.abpHi} mmHg`, 0, scales.abpHi, `Arteriële drukcurve, ${fmt(d.sbp)} over ${fmt(d.dbp)}, gemiddeld ${fmt(d.map)} mmHg`,
        <Tile label="ABP mmHg" limits={<Prov ids={['alarm.map_low', 'alarm.map_low_crit']} label="alarmgrens MAP">MAP &gt; {fmt(a.mapLow)}</Prov>} color={COLORS.abp} alarm={abpAlarm}>
          <Prov ids={['hemo.sbp0', 'hemo.map0', 'mon.noise_bp']} label="arteriële druk">
            <span className="nval lg sd">{fmt(d.sbp)}/{fmt(d.dbp)}</span>
          </Prov>
          <span className="nline">
            <span className="nval md">({fmt(d.map)})</span>
            {mech && <span className="nsub inl">PPV <Prov ids={['mon.ppv_max']} label="PPV">{fmt(d.ppv)} %</Prov></span>}
          </span>
        </Tile>, SWEEP, true)}
      {has('pap') && row('pap', 'pap', COLORS.pap, 'PAP', ` · schaal 0 – ${scales.papHi} mmHg`, 0, scales.papHi, `Pulmonalisdrukcurve, gemiddeld ${fmt(d.pap)} mmHg`,
        <Tile label="PAP mmHg" limits={<Prov ids={['alarm.pap_mean_high', 'alarm.pap_map_ratio_crit']} label="alarmgrens PAP">gem. &lt; {fmt(a.papHigh)}</Prov>} color={COLORS.pap} alarm={papAlarm}>
          <Prov ids={['hemo.mpap0', 'hemo.spap0', 'mon.noise_pap']} label="pulmonalisdruk"><span className="nval md2">{fmt(d.spap)}/{fmt(d.dpap)}</span></Prov>
          <span className="nval sm">({fmt(d.pap)})</span>
        </Tile>)}
      {has('cvp') && row('cvp', 'cvp', COLORS.cvp, 'CVD', ` · schaal 0 – ${scales.cvpHi} mmHg`, 0, scales.cvpHi, `Centraal veneuze drukcurve, ${fmt(d.cvp)} mmHg`,
        <Tile label="CVD mmHg" limits={<Prov ids={['alarm.cvp_low', 'alarm.cvp_high']} label="alarmgrenzen CVD">{fmt(a.cvpLow)} – {fmt(a.cvpHigh)}</Prov>} color={COLORS.cvp} alarm={cvpAlarm}>
          <Prov ids={['hemo.cvp0', 'mon.noise_cvp']} label="CVD"><span className="nval lg">{fmt(d.cvp)}</span></Prov>
        </Tile>)}
      {has('pleth') && row('pleth', 'pleth', COLORS.spo2, 'Pleth', '', PLETH_RANGE[0], PLETH_RANGE[1], `Plethysmogram${d.spo2 === null ? ', signaal onbetrouwbaar' : ''}`,
        <Tile label="SpO2 %" limits={<Prov ids={['alarm.spo2_low', 'alarm.spo2_low_crit']} label="alarmgrens SpO2">&gt; {fmt(a.spo2Low)}</Prov>} color={COLORS.spo2} alarm={spAlarm}>
          <Prov ids={['mon.spo2_tau', 'mon.noise_spo2', 'mon.lowperf_threshold']} label="SpO2" note="Vertraagd ten opzichte van de arteriële saturatie; valt uit bij lage perfusie.">
            <span className="nval lg">{d.spo2 === null ? '?' : fmt(d.spo2)}</span>
          </Prov>
          <span className="nsub">{d.spo2Quality === 'zwak' ? 'Signaal zwak' : <span className="perf" aria-label={`Perfusie-index relatief ${fmt(d.perfusionIndex, 1)}`}><i style={{ width: `${Math.min(100, d.perfusionIndex * 60)}%` }} /></span>}</span>
        </Tile>)}
      {hasCo2
        ? row('co2', 'co2', COLORS.co2, 'CO2', ` · 6,25 mm/s · schaal 0 – ${co2Scale.text} ${co2Scale.unit}`, 0, CO2_HI_MMHG, `Capnogram, etCO2 ${et.text} ${et.unit}, ademfrequentie ${fmt(d.rr)}`,
          <Tile label={`etCO2 ${et.unit}`} limits={<Prov ids={['alarm.etco2_low', 'alarm.etco2_high']} label="alarmgrenzen etCO2">{etLo.text} – {etHi.text}</Prov>} color={COLORS.co2} alarm={co2Alarm}>
            <Prov ids={['co2.k', 'mon.noise_etco2']} label="etCO2"><span className="nval lg">{et.text}</span></Prov>
            <span className="nsub">AF <span className="nval sm inline">{fmt(d.rr)}</span></span>
          </Tile>, SWEEP_SLOW)
        : row('resp', 'resp', COLORS.co2, 'Resp', ` · impedantie · ${spontaneous ? 'spontane ademhaling' : 'beademd'}`, RESP_RANGE[0], RESP_RANGE[1], `Ademhalingscurve, frequentie ${fmt(d.rr)} per minuut`,
          <Tile label="AF /min" limits={spontaneous ? <Prov ids={['alarm.rr_low', 'alarm.rr_high']} label="alarmgrenzen AF">{fmt(a.rrLow)} – {fmt(a.rrHigh)}</Prov> : undefined} color={COLORS.co2} alarm={co2Alarm}>
            <Prov ids={RR_PROV_IDS} label="ademfrequentie"><span className="nval lg">{fmt(d.rr)}</span></Prov>
          </Tile>, SWEEP_SLOW)}
      <div className="mbottom">
        {has('temp') && (
          <Tile label="Temp °C" color={COLORS.temp} alarm={tempAlarm}>
            <Prov ids={['anthro.temp0', 'mon.noise_temp']} label="temperatuur"><span className="nval md">{fmt(d.temp, 1)}</span></Prov>
          </Tile>
        )}
        <Tile label={<>Urine mL/kg/u <P title="Urineproductie: vereenvoudigde functie van de MAP tot L4 (§8.6)" /></>} limits={<Prov ids={['renal.target']} label="streefwaarde urine">&gt; {fmt(a.urineTarget, 1)}</Prov>} color={COLORS.neutral} alarm={urineAlarm}>
          <Prov ids={['renal.u_max', 'renal.map50', 'renal.tau', 'renal.target']} label="urineproductie"><span className="nval md">{fmt(d.urineMlKgH, 1)}</span></Prov>
        </Tile>
        <Tile label="Drains mL/u" color={COLORS.neutral}>
          <span className="nval md">{fmt(d.drainMlH)}</span>
          <span className="nsub">{fmt(d.drainCum)} mL tot.</span>
        </Tile>
        <Tile label="Vochtbalans mL" color={COLORS.neutral}>
          <span className="nval md">{d.fluidBalance > 0 ? '+' : ''}{fmt(d.fluidBalance)}</span>
          <span className="nsub">sinds start</span>
        </Tile>
        <Tile label="Lactaat mmol/L" color={COLORS.neutral}>
          <span className="nval md">{lastLactate ? fmt(lastLactate.v, 1) : '–'}</span>
          <span className="nsub">{lastLactate ? `afgenomen ${lastLactate.at}` : 'nog niet bepaald'}</span>
        </Tile>
      </div>
      {paused && <div className="paused-tag" aria-live="polite">Gepauzeerd</div>}
    </section>
  );
}
