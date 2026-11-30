import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formatNumber, herkomst, type Herkomst, type ParamInfo, type ResolvedParameters } from '@dsim/parameters';
import { useApp } from './store';

/** Resolved register values of the patient on screen, for provenance popovers (§9.5, §17.5). */
export const ParamsContext = createContext<ResolvedParameters | null>(null);
/**
 * Round 6: whether drawn values of properties nobody can measure may be shown. During play they stay hidden: a
 * clinician does not know them either. After the run the debrief and the review show them.
 */
export const RevealContext = createContext(true);

export const HERKOMST_NL: Record<Herkomst, string> = { gemeten: 'gemeten', geschat: 'geschat', onbekend: 'onbekend' };
export const HERKOMST_UITLEG: Record<Herkomst, string> = {
  gemeten: 'startwaarde van deze patiënt, aan bed gemeten',
  geschat: 'waarde voor deze leeftijdsgroep, of door de casus vastgezet',
  onbekend: 'verschilt per patiënt; voor deze run getrokken',
};

const STATUS_NL: Record<string, string> = { placeholder: 'placeholder', reviewed: 'beoordeeld', validated: 'gevalideerd' };
const METHOD_NL: Record<string, string> = {
  direct: 'profielwaarde', alle: 'geldt voor alle profielen', interpolatie: 'geïnterpoleerd', allometrisch: 'allometrisch geschaald',
  dichtstbijzijnd: 'dichtstbijzijnde profiel', scenario: 'scenario-instelling', gesampled: 'gesampled binnen bereik',
};

const num = (x: number) => formatNumber(x, Math.abs(x) < 10 ? 2 : 0);

export function ParamTable({ infos }: { infos: ParamInfo[] }) {
  const reveal = useContext(RevealContext);
  return (
    <table className="prov-table">
      <thead>
        <tr><th scope="col">Parameter</th><th scope="col">Waarde</th><th scope="col">Bereik</th><th scope="col">Herkomst</th><th scope="col">Status</th></tr>
      </thead>
      <tbody>
        {infos.map((i) => {
          const h = herkomst(i);
          const hidden = h === 'onbekend' && !reveal;
          return (
            <tr key={i.id}>
              <th scope="row">
                <code>{i.id}</code>
                <div className="muted">{i.description}</div>
                <div className="muted small">Bron: {i.source} · {METHOD_NL[i.method] ?? i.method}{i.basis ? ` (${i.basis})` : ''}{i.out_of_range ? ' · buiten bereik' : ''}</div>
              </th>
              <td className="tab">
                {hidden ? <span className="muted">verborgen tot na de run</span> : <>{num(i.value)} {i.unit}</>}
                {h === 'onbekend' && i.typical !== undefined && !hidden && <div className="muted small">typisch {num(i.typical)}</div>}
              </td>
              <td className="tab">
                {num(i.range_low)} – {num(i.range_high)}
                {h === 'onbekend' && i.sample_low !== undefined && i.sample_high !== undefined && <div className="muted small">bij deze casus {num(i.sample_low)} – {num(i.sample_high)}</div>}
              </td>
              <td><span className={`herkomst h-${h}`} title={HERKOMST_UITLEG[h]}>{HERKOMST_NL[h]}</span></td>
              <td><span className={`status status-${i.validation_status}`}>{STATUS_NL[i.validation_status] ?? i.validation_status}</span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Wraps a displayed value. With "Herkomst tonen" on, shows a P marker when any underlying
 * register value is a placeholder, and opens the provenance on click (keyboard accessible).
 */
export function Prov({ ids, children, label, note }: { ids: string[]; children: ReactNode; label: string; note?: string }) {
  const { settings } = useApp();
  const params = useContext(ParamsContext);
  const [open, setOpen] = useState<{ left: number; top: number; maxH: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  if (!settings.provenance || !params) return <>{children}</>;
  const infos = ids.map((id) => params.info[id]).filter((x): x is ParamInfo => !!x);
  const placeholder = infos.some((i) => i.validation_status === 'placeholder');
  return (
    <span className="prov" ref={ref}>
      {children}
      <button
        type="button"
        className={placeholder ? 'pmark pbtn' : 'pmark pbtn ok'}
        aria-expanded={!!open}
        aria-label={`Herkomst van ${label}`}
        onClick={(e) => {
          if (open) { setOpen(null); return; }
          // Fixed position on the page so the popover is never clipped by a monitor tile.
          const r = e.currentTarget.getBoundingClientRect();
          const width = Math.min(460, window.innerWidth - 16);
          const below = window.innerHeight - r.bottom - 12;
          const above = r.top - 12;
          // Never above the bottom of the training banner (UI round U1), which stays on top of everything.
          const floor = (document.querySelector('.training-banner')?.getBoundingClientRect().bottom ?? 0) + 8;
          const top = below >= 220 || below >= above ? r.bottom + 4 : Math.max(floor, r.top - 4 - Math.min(above, 420));
          setOpen({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), top, maxH: Math.max(160, Math.min(420, below >= 220 || below >= above ? below : above)) });
        }}
      >
        {placeholder ? 'P' : 'i'}
      </button>
      {open && createPortal(
        <span ref={pop} className="prov-pop" role="dialog" aria-label={`Herkomst van ${label}`} style={{ left: open.left, top: open.top, maxHeight: open.maxH }}>
          <strong>{label}</strong>
          {note && <span className="muted small">{note}</span>}
          {infos.length ? <ParamTable infos={infos} /> : <span className="muted">Geen registerwaarde: afgeleid door het model.</span>}
        </span>,
        document.body,
      )}
    </span>
  );
}
