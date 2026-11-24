import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { UnitProfile } from '@dsim/parameters';
import { translate, type Lang } from './i18n';
import { load, save } from './storage';
import { setAppLevel } from './sim/session';

/** Training level chosen in the start menu: decides which scenarios, how much help and which hints. */
export type AppLevel = 'co-assistent' | 'aios' | 'specialist' | 'mdo';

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
}

const DEFAULT_SETTINGS: Settings = { level: 'aios', lang: 'nl', units: 'nl', sound: false, volume: 0.6, night: false, provenance: false, rhythmLabels: true };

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
  const [settings, setS] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...load<Partial<Settings>>('settings', {}), sound: false }));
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
