import { useMemo, useState } from 'react';
import { defaultRegister, formatNumber, POPULATIONS, statusSummary, type RegisterEntry } from '@dsim/parameters';
import { download, load, save } from '../storage';
import { AppHeader, CopyButton, Disclaimer } from '../ui';
import { DemoBar } from '../demo/DemoBar';

type Feedback = Record<string, { comment: string; proposed: string; at: string }>;

const num = (v: number) => formatNumber(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 3);

export function Register() {
  const reg = useMemo(() => defaultRegister(), []);
  const summary = statusSummary(reg);
  const [q, setQ] = useState('');
  const [pop, setPop] = useState<string>('alle profielen');
  const [status, setStatus] = useState<string>('alle');
  const [group, setGroup] = useState<string>('alle');
  const [fb, setFb] = useState<Feedback>(() => load<Feedback>('paramFeedback', {}));
  const [editing, setEditing] = useState<string | null>(null);
  const setFeedback = (key: string, patch: Partial<Feedback[string]>) => {
    const next = { ...fb, [key]: { comment: '', proposed: '', ...fb[key], ...patch, at: new Date().toISOString() } };
    setFb(next);
    save('paramFeedback', next);
  };
  const groupTitle = new Map(reg.groups.map((g) => [g.group, g.title]));
  const rows = reg.entries.filter((e: RegisterEntry) => {
    if (pop !== 'alle profielen' && e.population !== pop) return false;
    if (status !== 'alle' && e.validation_status !== status) return false;
    if (group !== 'alle' && e.group !== group) return false;
    if (q) {
      const s = q.toLowerCase();
      if (!e.id.toLowerCase().includes(s) && !e.description.toLowerCase().includes(s) && !e.source.toLowerCase().includes(s)) return false;
    }
    return true;
  });
  const fbCount = Object.values(fb).filter((x) => x.comment || x.proposed).length;
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <DemoBar />
      <main className="register">
        <div className="toolbar">
          <h1 className="screen-title">Parameterregister</h1>
          <span className="tb-item tab">{reg.entries.length} regels · placeholder {summary.placeholder ?? 0} · beoordeeld {summary.reviewed ?? 0} · gevalideerd {summary.validated ?? 0}</span>
          <label className="tb-item">Zoeken<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="id, omschrijving of bron" /></label>
          <label className="tb-item">Profiel<select value={pop} onChange={(e) => setPop(e.target.value)}><option>alle profielen</option><option value="alle">alle (één waarde)</option>{POPULATIONS.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="tb-item reg-group">Groep<select value={group} title={group === 'alle' ? 'alle' : groupTitle.get(group) ?? group} onChange={(e) => setGroup(e.target.value)}><option value="alle">alle</option>{reg.groups.map((g) => <option key={g.group} value={g.group}>{g.title}</option>)}</select></label>
          <label className="tb-item">Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="alle">alle</option><option value="placeholder">placeholder</option><option value="reviewed">reviewed</option><option value="validated">validated</option></select></label>
          <button className="btn" onClick={() => download(`register-feedback-${Date.now()}.json`, JSON.stringify({ format: 'dsim-register-feedback/1', created: new Date().toISOString(), feedback: fb }, null, 2))} disabled={!fbCount}>Feedback exporteren ({fbCount})</button>
          {fbCount > 0 && <CopyButton label="Kopieer feedback" text={() => JSON.stringify({ format: 'dsim-register-feedback/1', created: new Date().toISOString(), feedback: fb }, null, 2)} />}
        </div>
        <div className="reg-wrap">
          <table className="regtable">
            <thead>
              <tr>
                <th scope="col">Parameter</th><th scope="col">Profiel</th><th scope="col">Waarde</th><th scope="col">Bereik</th><th scope="col">Bron</th><th scope="col">Vertr.</th><th scope="col">Status</th><th scope="col">Feedback</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const key = `${e.id}|${e.population}`;
                const f = fb[key];
                return (
                  <tr key={key}>
                    <th scope="row"><code>{e.id}</code><div className="muted small">{e.description}</div><div className="muted small">{groupTitle.get(e.group) ?? e.group}</div></th>
                    <td>{e.population}</td>
                    <td className="tab right">{num(e.value)} <span className="unit">{e.unit}</span></td>
                    <td className="tab right">{num(e.range_low)} – {num(e.range_high)}</td>
                    <td className="small">{e.source}</td>
                    <td>{e.confidence}</td>
                    <td><span className={`status status-${e.validation_status}`}>{e.validation_status}</span>{e.reviewed_by ? <div className="muted small">{e.reviewed_by}, {e.reviewed_on}</div> : null}</td>
                    <td className="fbcell">
                      {editing === key ? (
                        <div className="fb-edit">
                          <input autoFocus placeholder="Opmerking" value={f?.comment ?? ''} onChange={(ev) => setFeedback(key, { comment: ev.target.value })} aria-label={`Opmerking ${e.id}`} />
                          <input placeholder="Voorgestelde waarde" value={f?.proposed ?? ''} onChange={(ev) => setFeedback(key, { proposed: ev.target.value })} aria-label={`Voorgestelde waarde ${e.id}`} />
                          <button className="btn" onClick={() => setEditing(null)}>Klaar</button>
                        </div>
                      ) : f && (f.comment || f.proposed) ? (
                        <button className="btn ghost fb-btn has-note" onClick={() => setEditing(key)}><span aria-hidden="true">✎ </span>{f.comment.slice(0, 24) || f.proposed}<span className="sr-only">, opmerking bij {e.id}, {e.population}</span></button>
                      ) : (
                        <button className="btn ghost fb-btn" onClick={() => setEditing(key)}>Opmerking<span className="sr-only"> bij {e.id}, {e.population}</span></button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="muted">Geen regels voor dit filter.</p>}
        </div>
      </main>
    </div>
  );
}
