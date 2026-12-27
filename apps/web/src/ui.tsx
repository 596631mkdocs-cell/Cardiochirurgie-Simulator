import { useEffect, useState, type ReactNode } from 'react';
import { LlmKeyControl } from './feedback/FeedbackView';
import { navigate, useRoute } from './router';
import { useApp } from './store';
import { copyText } from './storage';
import { InstallControl } from './screens/installApp';

/**
 * "Trainingssimulatie, niet voor klinisch gebruik" (§1, §17.5): one fixed banner above every screen and every
 * dialog, rendered once by App (UI round U1, docs/ui/basis.md). It cannot be closed.
 */
export function TrainingBanner() {
  const { t } = useApp();
  const [more, setMore] = useState(false);
  // The browser tab carries the app's own title (UI round U5c), so there is one source for name and version.
  useEffect(() => {
    document.title = `${t('app.title')} · ${t('disclaimer.short')}`;
  }, [t]);
  return (
    <aside className={more ? 'training-banner more' : 'training-banner'} aria-label={t('disclaimer.label')}>
      <strong>{t('disclaimer.main')}</strong>
      {/* On a phone the explanation sits behind this button (U5c); on wider screens it is always shown. */}
      <button type="button" className="banner-more" aria-expanded={more} aria-controls="banner-extra" onClick={() => setMore((m) => !m)}>
        {t('disclaimer.more')}
      </button>
      <span className="banner-extra" id="banner-extra">
        {t('disclaimer.waves')} <PlaceholderText />
      </span>
    </aside>
  );
}

/**
 * Former per-screen disclaimer line. The text now lives in TrainingBanner, which is always on screen, so the
 * screens that still place this component render nothing here (no second copy of the warning).
 */
export function Disclaimer(_props: { extra?: boolean }) {
  return null;
}

function PlaceholderText() {
  const { t } = useApp();
  const parts = t('disclaimer.placeholder', { p: '§P§' }).split('§P§');
  return (
    <>
      {parts[0]}
      <P />
      {parts[1]}
    </>
  );
}

/** Placeholder marker (§17.5): the value rests on a register value with validation_status placeholder. */
export function P({ title }: { title?: string }) {
  return (
    <span className="pmark" title={title ?? 'placeholder: nog niet door een expert beoordeeld'} aria-label="placeholder">
      P
    </span>
  );
}

const NAV: [string, string][] = [
  ['home', 'nav.home'],
  ['ic', 'nav.icu'],
  ['ok', 'nav.ok'],
  ['mdo', 'nav.mdo'],
  ['lab', 'nav.lab'],
  ['review', 'nav.review'],
  ['register', 'nav.register'],
];

export function AppHeader({ right }: { right?: ReactNode }) {
  const { t, settings, setSettings } = useApp();
  const route = useRoute();
  const [open, setOpen] = useState(false);
  // On a phone the destinations sit behind "Menu" (UI round U5c); on wider screens the menu button is hidden.
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);
  return (
    <header className="appbar">
      <div className="brand">
        <span className="brand-title" title={t('app.title')}>
          <span className="brand-long">{t('app.title')}</span>
          <span className="brand-short">{t('app.titleShort')}</span>
        </span>
        <span className="brand-sub">{t('app.release')}</span>
      </div>
      <button type="button" className="navbtn menu-btn" aria-expanded={menu} aria-controls="hoofdmenu" onClick={() => setMenu((m) => !m)}>
        {t('nav.menu')}
      </button>
      <nav aria-label="Hoofdmenu" className={menu ? 'nav open' : 'nav'} id="hoofdmenu">
        {NAV.map(([name, key]) => (
          <button key={name} className={route.name === name ? 'navbtn active' : 'navbtn'} onClick={() => { setMenu(false); navigate(name); }} aria-current={route.name === name ? 'page' : undefined}>
            {t(key)}
          </button>
        ))}
      </nav>
      <div className="appbar-right">
        {right}
        {route.name !== 'home' && <button className="level-chip" onClick={() => navigate('home')} title={t(`level.${settings.level}.body`)}>
          {t('level.label')}: <strong>{t(`level.${settings.level}`)}</strong>
        </button>}
        <button className="navbtn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{t('nav.settings')}</button>
        {open && (
          <div className="settings-pop" role="dialog" aria-label={t('nav.settings')}>
            <label>
              {t('settings.units')}
              <select value={settings.units} onChange={(e) => setSettings({ units: e.target.value as 'nl' | 'internationaal' })}>
                <option value="nl">{t('settings.units.nl')}</option>
                <option value="internationaal">{t('settings.units.int')}</option>
              </select>
            </label>
            <label>
              {t('settings.lang')}
              <select value={settings.lang} onChange={(e) => setSettings({ lang: e.target.value as 'nl' | 'en' })}>
                <option value="nl">Nederlands</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={settings.night} onChange={(e) => setSettings({ night: e.target.checked })} />
              {t('settings.night')}
            </label>
            <label className="check">
              <input type="checkbox" checked={settings.provenance} onChange={(e) => setSettings({ provenance: e.target.checked })} />
              {t('settings.provenance')}
            </label>
            <label className="check">
              <input type="checkbox" checked={settings.rhythmLabels} onChange={(e) => setSettings({ rhythmLabels: e.target.checked })} />
              {t('settings.rhythmLabels')}
            </label>
            <InstallControl />
            <label className="check">
              <input type="checkbox" checked={settings.cluesOnRequest} onChange={(e) => setSettings({ cluesOnRequest: e.target.checked })} />
              {t('settings.cluesOnRequest')}
            </label>
            <label>
              {t('settings.volume')}
              <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => setSettings({ volume: Number(e.target.value) })} />
            </label>
            <LlmKeyControl />
            <button className="btn" onClick={() => setOpen(false)}>{t('common.close')}</button>
          </div>
        )}
      </div>
    </header>
  );
}

/** `short`: a shorter text on the button where room is tight; the full option stays its name for a screen reader. */
export function Segmented<T extends string>({ value, options, onChange, label, short }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string; short?: (v: T) => string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} aria-label={short ? l : undefined} className={value === v ? 'seg-btn on' : 'seg-btn'} onClick={() => onChange(v)}>
          {short ? short(v) : l}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`panel ${className ?? ''}`} aria-label={title}>
      {(title || actions) && (
        <div className="panel-head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Copy an export to the clipboard. In the shared (sandboxed) artifact view downloads are blocked, so every
 * export also has this button; when the clipboard is refused too, the text is shown for manual copying.
 */
export function CopyButton({ label, text }: { label: string; text: () => string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'manual'>('idle');
  const [content, setContent] = useState('');
  return (
    <>
      <button
        className="btn"
        onClick={async () => {
          const t = text();
          setContent(t);
          setState((await copyText(t)) ? 'ok' : 'manual');
        }}
      >
        {label}
      </button>
      {state === 'ok' && <span className="ok small" role="status">Gekopieerd naar het klembord.</span>}
      {state === 'manual' && (
        <span className="copy-manual">
          <span className="warn small" role="status">Kopiëren is hier geblokkeerd: selecteer de tekst en kopieer handmatig.</span>
          <textarea readOnly rows={6} value={content} onFocus={(e) => e.currentTarget.select()} aria-label={`${label}: tekst om te kopiëren`} />
        </span>
      )}
    </>
  );
}
