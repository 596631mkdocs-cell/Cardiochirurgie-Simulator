import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { UnitProfile } from '@dsim/parameters';
import { translate, type Lang } from './i18n';
import { load, save } from './storage';
import { setAppLevel } from './sim/session';

/** Training level chosen in the start menu: decides which scenarios, how much help and which hints. */
export type AppLevel = 'co-assistent' | 'aios' | 'specialist';
export const APP_LEVELS: AppLevel[] = ['co-assistent', 'aios', 'specialist'];

/** Round 5b: the MDO is no longer a level; a stored MDO level becomes specialist, anything unknown the default. */
export function normaliseLevel(l: unknown): AppLevel {
  if (l === 'mdo') return 'specialist';
  return (APP_LEVELS as unknown[]).includes(l) ? (l as AppLevel) : 'aios';
}

export interface Settings {
  level: AppLevel;
  lang: Lang;
  units: UnitProfile;
  sound: boolean;
  volume: number;
  night: boolean;
  /** Review overlay: P markers and provenance popovers on every value (§9.5, §17.5). */
  provenance: boolean;
  /** Round 3: the monitor names VF/VT and asystole in its alarms (off: "Ritmealarm", the learner reads the ECG). */
  rhythmLabels: boolean;
  /** Round 6: a start from the case list gives a new patient, or the standard patient (the case as described). */
  patients: 'nieuw' | 'standaard';
  /** IC round 17.1 (H7, beslispunt 2d): a button that gives one clue of the handover at a time; off by default. */
  cluesOnRequest: boolean;
}

export const DEFAULT_SETTINGS: Settings = { level: 'aios', lang: 'nl', units: 'nl', sound: false, volume: 0.6, night: false, provenance: false, rhythmLabels: true, patients: 'nieuw', cluesOnRequest: false };

export type DemoStep = 'lab' | 'scenario' | 'debrief' | 'review';
export interface DemoState {
  active: boolean;
  step: DemoStep;
  startedAt: number;
  stepStartedAt: number;
}

interface Ctx {
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  demo: DemoState;
  setDemo: (d: DemoState) => void;
}

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setS] = useState<Settings>(() => {
    const stored = load<Partial<Settings>>('settings', {});
    return { ...DEFAULT_SETTINGS, ...stored, level: normaliseLevel(stored.level ?? DEFAULT_SETTINGS.level), patients: stored.patients === 'standaard' ? 'standaard' : 'nieuw', sound: false };
  });
  const [demo, setDemo] = useState<DemoState>({ active: false, step: 'lab', startedAt: 0, stepStartedAt: 0 });
  setAppLevel(settings.level);
  const setSettings = useCallback((patch: Partial<Settings>) => {
    setS((prev) => {
      const next = { ...prev, ...patch };
      setAppLevel(next.level);
      save('settings', { ...next, sound: false });
      return next;
    });
  }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(settings.lang, key, vars), [settings.lang]);
  const value = useMemo(() => ({ settings, setSettings, t, demo, setDemo }), [settings, setSettings, t, demo]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppProvider ontbreekt');
  return c;
}
