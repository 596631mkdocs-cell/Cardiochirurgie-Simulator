import { useEffect, useMemo, useState } from 'react';
import { formatNumber, type ParamInfo } from '@dsim/parameters';
import type { RunLog } from '@dsim/scenario';
import { mmss, type Marker } from '../charts/LineChart';
import { ExpectedLane, markersFor, TrendStack, trendDefs, type TrendDef } from '../debrief/timeline';
import { DemoBar } from '../demo/DemoBar';
import { fmt } from '../icu/format';
import { ParamTable } from '../prov';
import { navigate } from '../router';
import { earlierReviews, lastRun, referenceRun, registerReview, reviewKey, reviewSource, runFromLog, RUN_SCRIPTS, type FinishedRun } from '../sim/session';
import { download, load, remove, save } from '../storage';
import { useApp } from '../store';
import { AppHeader, CopyButton, Disclaimer, P, Panel } from '../ui';

const ITEMS = [
  { id: 'herkenbaarheid', label: 'Herkenbaarheid', hint: 'Herken je het klinische beeld?' },
  { id: 'beloop', label: 'Plausibiliteit van het beloop', hint: 'Verloopt het in tijd en grootte zoals je zou verwachten?' },
  { id: 'interventies', label: 'Reactie op interventies', hint: 'Reageert de patiënt geloofwaardig op de acties?' },
  { id: 'ontbrekend', label: 'Ontbrekende elementen', hint: '5 = niets wezenlijks ontbreekt' },
] as const;

interface Mark {
  t: number;
  variable: string;
  value: string;
  comment: string;
}

export interface ReviewData {
  format: 'dsim-review/1';
  reviewer: string;
  scenario_id: string;
  scenario_version: string;
  engine_version: string;
  run_label: string;
  run_source: string;
  outcome_hash: string | null;
  seed: number;
  /** Round 6: the patient of the run (0: standard). */
  variant?: number;
  scores: Record<string, { score: number | null; text: string }>;
  general: string;
  marks: Mark[];
  parameters: Record<string, { comment: string; proposed: string }>;
  revealed: boolean;
  created: string;
  updated: string;
}

/** What identifies the run in a review: taken from this run, also when another review's content is taken over. */
function emptyReviewIds(run: FinishedRun): Pick<ReviewData, 'scenario_id' | 'scenario_version' | 'engine_version' | 'run_label' | 'run_source' | 'outcome_hash' | 'seed' | 'variant'> {
  const e = emptyReview(run);
  return { scenario_id: e.scenario_id, scenario_version: e.scenario_version, engine_version: e.engine_version, run_label: e.run_label, run_source: e.run_source, outcome_hash: e.outcome_hash, seed: e.seed, variant: e.variant };
}

const KEY_PARAMS = [
  'hemo.hr0', 'hemo.map0', 'hemo.cvp0', 'hemo.ci0', 'hemo.mpap0', 'baro.gain', 'baro.a_hr', 'baro.a_svr', 'baro.a_v',
  'o2.hb0', 'o2.vo2_per_kg', 'o2.p50', 'lac.ratio_crit', 'lac.k_clear', 'renal.target', 'alarm.map_low', 'alarm.spo2_low',
];

function emptyReview(run: FinishedRun): ReviewData {
  const now = new Date().toISOString();
  // Review R8c B1, B2: the attempt's own label, and the versions and hash of the record it rests on (an imported file's own).
  const src = reviewSource(run);
  return {
    format: 'dsim-review/1', reviewer: '', scenario_id: run.scenario.id, scenario_version: run.scenario.version, engine_version: src.engine_version,
    run_label: src.label, run_source: run.source, outcome_hash: src.outcome_hash, seed: run.runner.runlog.seed, variant: run.runner.variant,
    scores: Object.fromEntries(ITEMS.map((i) => [i.id, { score: null, text: '' }])), general: '', marks: [], parameters: {}, revealed: false, created: now, updated: now,
  };
}

export function reviewMarkdown(run: FinishedRun, rv: ReviewData, infos: Record<string, ParamInfo>): string {
  const L: string[] = [];
  L.push(`# Expertreview ${run.scenario.id} · ${run.scenario.title}`, '');
  L.push('> Trainingssimulatie, niet voor klinisch gebruik. Beoordeling van een prototype met placeholderwaarden.', '');
  L.push(`- Beoordelaar: ${rv.reviewer || '(niet ingevuld)'}`);
  L.push(`- Run: ${rv.run_label} (${rv.run_source}); uitkomst ${run.score.outcome}; hash ${rv.outcome_hash ?? '–'}; seed ${rv.seed}; patiënt ${run.runner.variant ? `nr. ${run.runner.variant}` : 'standaard'}`);
  L.push(`- Deze patiënt: ${run.debrief.patient.text}`);
  L.push(`- Versies: engine ${rv.engine_version}, scenario ${rv.scenario_version}`);
  L.push(`- ${reviewSource(run).check.text}`);
  L.push(`- Datum: ${rv.updated}`, '', '## Scorekaart (1–5)', '');
  for (const i of ITEMS) {
    const s = rv.scores[i.id];
    L.push(`- ${i.label}: ${s?.score ?? '–'}${s?.text ? ` — ${s.text}` : ''}`);
  }
  if (rv.general) L.push('', '## Algemene opmerking', '', rv.general);
  L.push('', '## Gemarkeerde tijdstippen', '');
  if (!rv.marks.length) L.push('- Geen.');
  for (const m of rv.marks) L.push(`- ${mmss(m.t)} ${m.variable} = ${m.value}: ${m.comment || '(geen opmerking)'}`);
  L.push('', '## Opmerkingen bij parameters', '');
  const ps = Object.entries(rv.parameters).filter(([, v]) => v.comment || v.proposed);
  if (!ps.length) L.push('- Geen.');
  for (const [id, v] of ps) {
    const i = infos[id];
    L.push(`- \`${id}\` (nu ${i ? `${formatNumber(i.value, 2)} ${i.unit}, ${i.validation_status}` : '?'}): ${v.comment}${v.proposed ? ` · voorgestelde waarde: ${v.proposed}` : ''}`);
  }
  return L.join('\n');
}

export function Review({ param }: { param?: string }) {
  const [imported, setImported] = useState<FinishedRun | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = useMemo<FinishedRun | null>(() => {
    if (param === 'import') return imported;
    if (!param || param === 'laatste') return lastRun();
    try {
      return referenceRun(param);
    } catch {
      return null;
    }
  }, [param, imported]);
  const onFile = (f: File | undefined) => {
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const log = JSON.parse(String(rd.result)) as RunLog;
        if (log.format !== 'dsim-runlog/1') throw new Error('Geen runlog (format dsim-runlog/1)');
        setImported(runFromLog(log, `geïmporteerd: ${f.name}`));
        setErr(null);
        navigate('review', 'import');
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    };
    rd.readAsText(f);
  };
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <DemoBar />
      <main className="review">
        <div className="toolbar">
          <h1 className="screen-title">Reviewmodus</h1>
          <label className="tb-item">
            Run
            <select value={param ?? 'laatste'} onChange={(e) => navigate('review', e.target.value)}>
              <option value="laatste">Laatste eigen run{lastRun() ? ` (${lastRun()?.scenario.id})` : ' (nog geen)'}</option>
              {RUN_SCRIPTS.map((s) => <option key={s.id} value={s.id}>Voorbeeldrun {s.id}</option>)}
              {imported && <option value="import">Geïmporteerd runlog</option>}
            </select>
          </label>
          <label className="btn file-btn">Runlog importeren…<input type="file" className="sr-only" accept="application/json,.json" onChange={(e) => onFile(e.target.files?.[0])} /></label>
          {err && <span className="warn small" role="alert">{err}</span>}
        </div>
        {run ? <ReviewRun key={reviewKey(run)} run={run} /> : <p className="muted">Nog geen run beschikbaar. Kies een voorbeeldrun of speel eerst een scenario.</p>}
      </main>
    </div>
  );
}

function ReviewRun({ run }: { run: FinishedRun }) {
  const { settings, setSettings } = useApp();
  const key = reviewKey(run);
  const [rv, setRv] = useState<ReviewData>(() => load<ReviewData | null>(key, null) ?? emptyReview(run));
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  useEffect(() => {
    save(key, rv);
    registerReview(run);
  }, [key, rv, run]);
  // Tegenlezing R8c T1: a review of the same outcome under another attempt or the old key is offered, not taken over.
  const earlier = useMemo(() => earlierReviews(run), [run]);
  const upd = (patch: Partial<ReviewData>) => setRv((x) => ({ ...x, ...patch, updated: new Date().toISOString() }));
  const defs = useMemo(() => trendDefs(run.scenario, settings.units), [run.scenario, settings.units]);
  const base = useMemo(() => markersFor(run.runner, run.score, { harmful: rv.revealed }), [run, rv.revealed]);
  const markers: Marker[] = [...base, ...rv.marks.map((m) => ({ t: m.t, label: `Opmerking: ${m.comment || m.variable}`, kind: 'note' as const }))];
  const onClickT = (t: number, d: TrendDef, v: number) => upd({ marks: [...rv.marks, { t, variable: `${d.title} (${d.unit})`, value: fmt(v, d.decimals), comment: '' }] });
  const ids = useMemo(() => {
    const s = run.scenario;
    // Round 6: the case's variation list too, so that a reviewer sees what was drawn for this patient.
    const set = new Set<string>([...Object.keys(s.population_profile.parameter_overrides), ...Object.keys(s.patient.baseline), ...s.variability.sample.map((x) => x.id), ...KEY_PARAMS]);
    return [...set].filter((id) => run.runner.params.info[id]);
  }, [run]);
  const infos = run.runner.params.info;
  const complete = ITEMS.every((i) => rv.scores[i.id]?.score !== null);
  const exportJson = () => download(`review-${run.scenario.id}-${Date.now()}.json`, JSON.stringify({ ...rv, parameter_context: ids.map((id) => infos[id]) }, null, 2));
  const exportMd = () => download(`review-${run.scenario.id}.md`, reviewMarkdown(run, rv, infos), 'text/markdown');
  return (
    <div className="review-grid">
      <Panel title={rv.revealed ? 'Tijdreeks met verwachte handelingen' : 'Tijdreeks (blind: zonder verwachte handelingen)'} className="dpanel">
        <p className="muted small">
          {run.scenario.id} · {run.scenario.patient.age_text}, {fmt(run.scenario.patient.weight_kg)} kg · {run.scenario.patient.procedure}. Verticale lijnen: acties van de speler en gebeurtenissen. Klik in een grafiek om een tijdstip te markeren. Alle curven rusten op placeholderwaarden <P />.
        </p>
        <p className="muted small pt-review">{run.debrief.patient.text}</p>
        {(() => {
          const c = reviewSource(run).check;
          return <p className={`small ${c.ok ? 'muted' : 'warn'}`} data-testid="review-check">{c.text}</p>;
        })()}
        {rv.revealed && <ExpectedLane runner={run.runner} score={run.score} />}
        <TrendStack runner={run.runner} defs={defs} markers={markers} onClickT={onClickT} height={86} />
        {rv.revealed && (
          <p className="small">Uitkomst <strong>{run.score.outcome}</strong> · indicatieve score {fmt(run.score.total)} (handelingen {fmt(run.score.subscores.handelingen)} %, veiligheid {fmt(run.score.subscores.veiligheid)} %, beloop {run.score.subscores.beloop === null ? 'telt niet mee, buiten het model' : `${fmt(run.score.subscores.beloop)} %`}){run.score.harmful.length ? ` · schadelijk: ${run.score.harmful.map((h) => h.label).join(', ')}` : ''}.</p>
        )}
      </Panel>
      <div className="dside">
        <Panel title="Scorekaart" className="dpanel">
          {earlier.length > 0 && (
            <div className="small" data-testid="review-earlier">
              <p className="muted">Er is een eerdere beoordeling bij dezelfde uitkomst (een andere poging of een eerder ingelezen bestand). Deze poging begint leeg; neem er een over als het om dezelfde run gaat.</p>
              {earlier.map((x) => (
                <button key={x.key} className="btn small" onClick={() => {
                  const old = load<ReviewData | null>(x.key, null);
                  if (old) setRv({ ...old, ...emptyReviewIds(run), updated: new Date().toISOString() });
                }}>Overnemen: {x.label}</button>
              ))}
            </div>
          )}
          <label className="field-line">Beoordelaar (pseudoniem)<input value={rv.reviewer} onChange={(e) => upd({ reviewer: e.target.value })} placeholder="bijv. expert-03" /></label>
          {ITEMS.map((i) => {
            const s = rv.scores[i.id] ?? { score: null, text: '' };
            return (
              <fieldset key={i.id} className="score-item" disabled={rv.revealed}>
                <legend>{i.label} <span className="muted small">{i.hint}</span></legend>
                <div className="chips" role="radiogroup" aria-label={i.label}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={s.score === n} className={s.score === n ? 'chip on' : 'chip'} onClick={() => upd({ scores: { ...rv.scores, [i.id]: { ...s, score: n } } })}>{n}</button>
                  ))}
                </div>
                <textarea rows={2} value={s.text} placeholder="Toelichting" aria-label={`Toelichting ${i.label}`} onChange={(e) => upd({ scores: { ...rv.scores, [i.id]: { ...s, text: e.target.value } } })} />
              </fieldset>
            );
          })}
          <label className="field-line">Algemene opmerking<textarea rows={2} value={rv.general} onChange={(e) => upd({ general: e.target.value })} /></label>
          {!rv.revealed ? (
            <button className="btn primary" disabled={!complete} onClick={() => upd({ revealed: true })}>{complete ? 'Scorekaart vastleggen en verwachte handelingen tonen' : 'Vul eerst alle vier de scores in'}</button>
          ) : (
            <button className="btn" onClick={() => upd({ revealed: false })}>Scorekaart weer bewerken (verbergt de verwachte handelingen)</button>
          )}
        </Panel>
        <Panel title={`Gemarkeerde tijdstippen (${rv.marks.length})`} className="dpanel">
          {rv.marks.length === 0 && <p className="muted small">Klik in een grafiek om een waarde of tijdstip te markeren, bijvoorbeeld “de MAP daalt hier te snel”.</p>}
          <ul className="marks">
            {rv.marks.map((m, k) => (
              <li key={k}>
                <span className="tab muted">{mmss(m.t)}</span>
                <span>{m.variable} = <strong>{m.value}</strong></span>
                <input value={m.comment} placeholder="Opmerking" aria-label={`Opmerking bij ${mmss(m.t)}`} autoFocus={k === rv.marks.length - 1 && !m.comment} onChange={(e) => upd({ marks: rv.marks.map((x, j) => (j === k ? { ...x, comment: e.target.value } : x)) })} />
                <button className="btn ghost" onClick={() => upd({ marks: rv.marks.filter((_, j) => j !== k) })} aria-label={`Markering ${mmss(m.t)} verwijderen`}>×</button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Parameters in dit scenario" className="dpanel" actions={<label className="check small"><input type="checkbox" checked={settings.provenance} onChange={(e) => setSettings({ provenance: e.target.checked })} /> Herkomst op het IC-scherm</label>}>
          <p className="muted small">Scenario-instellingen en kernwaarden met bron en status. Een opmerking of voorgestelde waarde gaat mee in de export; het volledige register staat onder “Parameterregister”.</p>
          <ParamTable infos={ids.map((id) => infos[id] as ParamInfo)} />
          <details className="param-fb">
            <summary>Opmerking of voorgestelde waarde geven</summary>
            {ids.map((id) => {
              const v = rv.parameters[id] ?? { comment: '', proposed: '' };
              return (
                <div key={id} className="fb-row">
                  <code>{id}</code>
                  <input placeholder="Opmerking" value={v.comment} aria-label={`Opmerking ${id}`} onChange={(e) => upd({ parameters: { ...rv.parameters, [id]: { ...v, comment: e.target.value } } })} />
                  <input placeholder="Voorstel" value={v.proposed} aria-label={`Voorgestelde waarde ${id}`} onChange={(e) => upd({ parameters: { ...rv.parameters, [id]: { ...v, proposed: e.target.value } } })} />
                </div>
              );
            })}
          </details>
        </Panel>
        <Panel title="Exporteren" className="dpanel">
          <p className="muted small">Wordt alleen lokaal in deze browser bewaard. Exporteer om de feedback te delen; een volgende run kan de JSON verwerken (§19).</p>
          <div className="btnrow">
            <button className="btn primary" onClick={exportJson}>Exporteer JSON</button>
            <button className="btn" onClick={exportMd}>Exporteer verslag</button>
            <button className="btn danger" onClick={() => { remove(key); setRv(emptyReview(run)); setSavedMsg('Lokale beoordeling verwijderd.'); }}>Verwijderen</button>
          </div>
          <div className="btnrow">
            <CopyButton label="Kopieer JSON" text={() => JSON.stringify({ ...rv, parameter_context: ids.map((id) => infos[id]) }, null, 2)} />
            <CopyButton label="Kopieer verslag" text={() => reviewMarkdown(run, rv, infos)} />
          </div>
          {savedMsg && <p className="ok small" role="status">{savedMsg}</p>}
        </Panel>
      </div>
    </div>
  );
}
