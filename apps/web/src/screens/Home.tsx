import { defaultRegister, statusSummary } from '@dsim/parameters';
import { SCENARIOS } from '@dsim/content';
import { navigate } from '../router';
import { useApp, type AppLevel } from '../store';
import { AppHeader, Disclaimer } from '../ui';
import { MDO_CASES } from '../mdo/cases';

const LEVELS: AppLevel[] = ['co-assistent', 'aios', 'specialist', 'mdo'];

/** Start menu: first the role (level), then the module. */
export function Home({ onStartDemo }: { onStartDemo: () => void }) {
  const { t, settings, setSettings } = useApp();
  const reg = defaultRegister();
  const s = statusSummary(reg);
  const level = settings.level;
  const icuCount = level === 'mdo' ? SCENARIOS.length : SCENARIOS.filter((x) => x.levels.includes(level)).length;
  const modules: { id: string; title: string; body: string; meta?: string; primary?: boolean; go: () => void }[] = [
    { id: 'ic', title: t('nav.icu'), body: t('home.icu.body'), meta: `${icuCount} scenario’s voor dit niveau`, primary: level !== 'mdo', go: () => navigate('ic') },
    { id: 'mdo', title: t('nav.mdo'), body: t('home.mdo.body'), meta: `${MDO_CASES.length} casussen`, primary: level === 'mdo', go: () => navigate('mdo') },
    { id: 'ok', title: t('nav.ok'), body: t('home.ok.body'), meta: 'technisch bewijs + taak T0', go: () => navigate('ok') },
    { id: 'lab', title: t('nav.lab'), body: t('home.lab.body'), go: () => navigate('lab') },
    { id: 'demo', title: t('home.demo.title'), body: t('home.demo.body'), go: onStartDemo },
    { id: 'review', title: t('nav.review'), body: t('home.review.body'), go: () => navigate('review') },
    { id: 'register', title: t('nav.register'), body: t('home.register.body', { n: reg.entries.length }), meta: `placeholder ${s.placeholder} · reviewed ${s.reviewed} · validated ${s.validated}`, go: () => navigate('register') },
  ];
  return (
    <div className="screen">
      <AppHeader />
      <Disclaimer />
      <main className="home start">
        <h1 className="start-title">{t('home.title')}</h1>
        <p className="home-intro">{t('home.intro')}</p>
        <section aria-labelledby="lvl-h" className="start-block">
          <h2 id="lvl-h" className="start-h">{t('home.level.title')}</h2>
          <div className="level-grid" role="radiogroup" aria-label={t('level.label')}>
            {LEVELS.map((l) => (
              <button key={l} role="radio" aria-checked={level === l} className={`level-card${level === l ? ' on' : ''}`} onClick={() => setSettings({ level: l })}>
                <span className="level-name">{t(`level.${l}`)}</span>
                <span className="level-body">{t(`level.${l}.body`)}</span>
              </button>
            ))}
          </div>
        </section>
        <section aria-labelledby="mod-h" className="start-block">
          <h2 id="mod-h" className="start-h">{t('home.module.title')}</h2>
          <div className="module-grid">
            {modules.map((m) => (
              <button key={m.id} className={`module-card${m.primary ? ' primary' : ''}`} onClick={m.go}>
                <span className="module-title">{m.title}</span>
                <span className="module-body">{m.body}</span>
                {m.meta && <span className="module-meta">{m.meta}</span>}
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
