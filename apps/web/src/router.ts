import { useSyncExternalStore } from 'react';

/**
 * Minimal router. In a normal window the route lives in the hash (`#/ic/V1`), which works from file://
 * without a server. Inside a sandboxed frame (the shared artifact view) the route stays in memory, so the
 * page never fights the host over the address bar.
 */
export type Route = { name: string; params: string[] };

const framed = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] ?? 'home', params: parts.slice(1) };
}

let current = parse(framed ? '' : window.location.hash);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
if (!framed) {
  window.addEventListener('hashchange', () => {
    current = parse(window.location.hash);
    emit();
  });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

export function navigate(name: string, ...params: string[]) {
  const target = '#/' + [name, ...params].map(encodeURIComponent).join('/');
  if (!framed) {
    if (window.location.hash !== target) window.location.hash = target;
    return;
  }
  current = parse(target);
  emit();
  window.scrollTo?.(0, 0);
}
