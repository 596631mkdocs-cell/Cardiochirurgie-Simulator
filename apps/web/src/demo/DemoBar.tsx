import { useEffect, useState } from 'react';
import { navigate } from '../router';
import { currentRunner, finalize, lastRun, startScenario } from '../sim/session';
import { useApp, type DemoStep } from '../store';

/** Ten-minute demo path (§14): lab 2 → V1 4 → debrief 2 → review 2 minutes. */
export const DEMO_STEPS: { step: DemoStep; title: string; minutes: number; text: string }[] = [
  { step: 'lab', title: 'Fysiologie-lab', minutes: 2, text: 'Kies “L1 Guyton”, zet “Vergelijk met reflex uit” aan en verschuif alleen de SVR. Kijk hoe MAP, CO en HF reageren met en zonder baroreflex.' },
  { step: 'scenario', title: 'Scenario V1 hypovolemie', minutes: 4, text: 'V1 loopt op 4× snelheid. Herken de hypovolemie (MAP en CVD dalen, HF stijgt), geef vocht in porties, vraag een bloedgas aan en kijk naar het effect.' },
  { step: 'debrief', title: 'Debrief', minutes: 2, text: 'Eén tijdlijn met waarden, jouw acties en de verwachte handelingen. Lees onderaan de beperkingen van het model en controleer de replay.' },
  { step: 'review', title: 'Reviewmodus', minutes: 2, text: 'Beoordeel het beloop eerst blind met de scorekaart, markeer een tijdstip met een opmerking en exporteer de feedback als JSON en verslag.' },
];

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function DemoBar() {
  const { demo, setDemo } = useApp();
  const [, setNow] = useState(0);
  // On a phone in the lab (U8a) the assignment sits behind this button; elsewhere it is always shown (styles.css).
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!demo.active) return;
    const id = window.setInterval(() => setNow((x) => x + 1), 1000);
    return () => window.clearInterval(id);
  }, [demo.active]);
  if (!demo.active) return null;
  const i = DEMO_STEPS.findIndex((s) => s.step === demo.step);
  const cur = DEMO_STEPS[i] ?? DEMO_STEPS[0];
  if (!cur) return null;
  const now = Date.now();
  const stepMs = now - demo.stepStartedAt;
  const over = stepMs > cur.minutes * 60000;
  const next = () => {
    const t = Date.now();
    if (cur.step === 'lab') {
      startScenario('V1');
      setDemo({ ...demo, step: 'scenario', stepStartedAt: t });
      navigate('ic', 'V1');
    } else if (cur.step === 'scenario') {
      const r = currentRunner('V1');
      if (r) {
        if (r.status === 'running') r.finish('beëindigd');
        finalize(r);
      }
      setDemo({ ...demo, step: 'debrief', stepStartedAt: t });
      navigate('debrief');
    } else if (cur.step === 'debrief') {
      setDemo({ ...demo, step: 'review', stepStartedAt: t });
      navigate('review', lastRun() ? 'laatste' : 'V1-goed');
    } else {
      setDemo({ ...demo, active: false });
      navigate('home');
    }
  };
  return (
    <div className={more ? 'demobar more' : 'demobar'} role="region" aria-label="Demopad" onKeyDown={(e) => { if (e.key === 'Escape') setMore(false); }}>
      <span className="demo-step">Demopad · stap {i + 1} van 4 · <strong>{cur.title}</strong> ({cur.minutes} min)</span>
      <button type="button" className="btn demo-more" aria-expanded={more} aria-controls="demo-detail" onClick={() => setMore((m) => !m)}>Opdracht</button>
      <span className="demo-detail" id="demo-detail">
        <span className="demo-text">{cur.text}</span>
        <span className={`demo-time tab${over ? ' over' : ''}`} title="Tijd in deze stap / totaal">{mmss(stepMs)} / {cur.minutes}:00 · totaal {mmss(now - demo.startedAt)}</span>
      </span>
      <button className="btn primary" onClick={next}>{cur.step === 'review' ? 'Demopad afronden' : 'Volgende stap'}</button>
      <button className="btn ghost" onClick={() => setDemo({ ...demo, active: false })}>Stoppen</button>
    </div>
  );
}
