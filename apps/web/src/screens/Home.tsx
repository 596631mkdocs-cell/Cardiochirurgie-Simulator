import { defaultRegister, statusSummary } from '@dsim/parameters';
import { SCENARIOS } from '@dsim/content';
import { navigate } from '../router';
import { APP_LEVELS, useApp } from '../store';
import { AppHeader, Disclaimer } from '../ui';
import { MDO_CASES } from '../mdo/cases';


type Module = { id: string; mark: string; title: string; body: string; meta?: string; go: () => void };

/** One module as a quiet row in the side list (UI round U1, proposal A). */
function ModuleRow({ m }: { m: Module }) {
  return (
    <button className="module-card start-row" data-mark={m.mark} onClick={m.go}>
      <span className="start-row-text">
        <span className="module-title">{m.title}</span>
        <span className="module-body">{m.body}</span>
        {m.meta && <span className="module-meta">{m.meta}</span>}
      </span>
      <span className="start-row-go" aria-hidden="true">›</span>
    </button>
  );
}

/**
 * Start menu: first the role (level), then the module. Layout from UI round U1 (proposal A, docs/ui/README.md):
 * the ICU shift is the one main button under the role; the other modules are a list beside it, expert tools apart.
 */
export function Home({ onStartDemo }: { onStartDemo: () => void }) {
  const { t, settings, setSettings } = useApp();
  const reg = defaultRegister();
  const s = statusSummary(reg);
  const level = settings.level;
  const shown = SCENARIOS.filter((x) => x.levels.includes(level));
  const complex = shown.filter((x) => x.complexity === 'complex').length;
  const practice: Module[] = [
    { id: 'ok', mark: 'OK', title: t('nav.ok'), body: t('home.ok.body'), meta: 'technisch bewijs + taak T0', go: () => navigate('ok') },
    { id: 'mdo', mark: 'MDO', title: t('nav.mdo'), body: t('home.mdo.body'), meta: t('home.mdo.meta', { n: MDO_CASES.length }), go: () => navigate('mdo') },
    { id: 'lab', mark: 'Lab', title: t('nav.lab'), body: t('home.lab.body'), go: () => navigate('lab') },
  ];
  const experts: Module[] = [
    { id: 'review', mark: 'Rev', title: t('nav.review'), body: t('home.review.body'), go: () => navigate('review') },
    { id: 'register', mark: 'Reg', title: t('nav.register'), body: t('home.register.body', { n: reg.entries.length }), meta: `placeholder ${s.placeholder} · reviewed ${s.reviewed} · validated ${s.validated}`, go: () => navigate('register') },
  ];
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="home start">
        <section className="start-hero" aria-labelledby="start-title">
          <h1 id="start-title" className="start-title">{t('home.title')}</h1>
          <p className="home-intro">{t('home.intro')}</p>
          <section aria-labelledby="lvl-h" className="start-block">
            <h2 id="lvl-h" className="start-h">{t('home.level.title')}</h2>
            <div className="level-grid" role="radiogroup" aria-label={t('level.label')}>
              {APP_LEVELS.map((l) => (
                <button key={l} role="radio" aria-checked={level === l} className={`level-card${level === l ? ' on' : ''}`} onClick={() => setSettings({ level: l })}>
                  <span className="level-name">{t(`level.${l}`)}</span>
                  <span className="level-body">{t(`level.${l}.body`)}</span>
                </button>
              ))}
            </div>
          </section>
          <section aria-labelledby="mod-h" className="start-block">
            <h2 id="mod-h" className="start-h">{t('home.module.title')}</h2>
            <button className="module-card start-main primary" data-mark="IC" onClick={() => navigate('ic')}>
              <span className="start-main-text">
                <span className="module-title">{t('nav.icu')}</span>
                <span className="module-body">{t('home.icu.body')}</span>
                <span className="module-meta">{t('home.icu.meta', { n: shown.length, c: complex })}</span>
              </span>
              <span className="start-main-go">{t('home.icu.start')}</span>
            </button>
          </section>
          <button className="module-card start-demo" onClick={onStartDemo}>
            <span className="module-title">{t('home.demo.title')}</span>{' '}
            <span className="module-body">{t('home.demo.body')}</span>
          </button>
        </section>
        <div className="start-side">
          <section aria-labelledby="other-h" className="start-list">
            <h2 id="other-h" className="start-h">{t('home.other.title')}</h2>
            {practice.map((m) => <ModuleRow key={m.id} m={m} />)}
          </section>
          <section aria-labelledby="experts-h" className="start-list">
            <h2 id="experts-h" className="start-h grp">{t('home.experts.title')}</h2>
            {experts.map((m) => <ModuleRow key={m.id} m={m} />)}
          </section>
        </div>
      </main>
    </div>
  );
}
