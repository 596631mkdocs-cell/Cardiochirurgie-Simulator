import { useEffect, useState } from 'react';
import { useApp } from '../store';

/**
 * The dienstsimulator as an installable app on a phone (UI round U6a, docs/rondes/ronde-U6.md): service worker,
 * "rotate your phone" in portrait, and the install control in the settings.
 */

/** Register the service worker when the app is served over http(s); opened as a file there is nothing to register. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Served without the app files (e.g. the dev server): the app works as a normal page.
    });
  });
}

/** The browser's install offer (Chrome on Android, desktop Chrome and Edge), kept until the user asks for it. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
let offer: InstallPrompt | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e as InstallPrompt;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    listeners.forEach((l) => l());
  });
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** In the settings: install the app, explain how on an iPhone, or say that it is installed. */
export function InstallControl() {
  const { t } = useApp();
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  if (isStandalone()) return <p className="install-note" data-testid="install-state">{t('app.installed')}</p>;
  if (offer) {
    return (
      <button
        type="button"
        className="btn install-btn"
        data-testid="install-app"
        onClick={() => {
          const o = offer;
          offer = null;
          void o?.prompt();
          listeners.forEach((l) => l());
        }}
      >
        {t('app.install')}
      </button>
    );
  }
  if (isIos()) return <p className="install-note" data-testid="install-state">{t('app.installIos')}</p>;
  return null;
}

/** Phone held upright: the app is made for landscape on a phone, so ask to turn it. The banner stays above this. */
export function RotateHint() {
  const { t } = useApp();
  return (
    <div className="rotate-hint" role="status" data-testid="rotate-hint">
      <div className="rotate-card">
        <strong>{t('app.rotate')}</strong>
        <span>{t('app.rotateBody')}</span>
      </div>
    </div>
  );
}
