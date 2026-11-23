/**
 * Local persistence (§11: learner data stays local, exportable and deletable).
 * Browser storage can be unavailable or throw (file://, private mode); every call is guarded.
 */
const PREFIX = 'dsim.r1a.';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

type DownloadsNs = { save: (r: { filename: string; data: string }) => Promise<{ status: string }> };
let downloadsNs: Promise<DownloadsNs | null> | null = null;

/**
 * Download a text file (export of runlogs, reviews, reports). In the shared artifact view the host's
 * `downloads` capability asks the viewer to confirm; as a local file a normal browser download is used.
 */
export function download(filename: string, content: string, mime = 'application/json'): Promise<'saved' | 'declined' | 'failed' | 'local'> {
  const host = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
  if (host && typeof host.use === 'function') {
    downloadsNs ??= host.use('downloads').then((x) => (x as DownloadsNs | null) ?? null, () => null);
    return downloadsNs.then(async (d) => {
      if (!d) return 'failed';
      try {
        await d.save({ filename, data: content });
        return 'saved';
      } catch (e) {
        return (e as { code?: string } | null)?.code === 'declined' ? 'declined' : 'failed';
      }
    });
  }
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return Promise.resolve('local');
}

/** Copy text to the clipboard (only from a click handler); resolves false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
