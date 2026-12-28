import { STORAGE_KEY, dayOf, emptyProgress, parseProgress, type Progress } from './progress.ts';

export const today = (): string => dayOf(new Date());

let current: Progress | undefined;
let saveFailed = false;

export function getProgress(): Progress {
  if (!current) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch { saveFailed = true; }
    const parsed = saved === null ? null : parseProgress(saved);
    if (saved !== null && !parsed) {
      // Nu suprascrie date pe care nu le înțelegem.
      try { localStorage.setItem(`${STORAGE_KEY}.deteriorat`, saved); } catch { saveFailed = true; }
    }
    current = parsed ?? emptyProgress(today());
  }
  return current;
}

export function setProgress(p: Progress): void {
  current = p;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
}

export const update = (change: (p: Progress, day: string) => Progress): void => setProgress(change(getProgress(), today()));
export const storageFailed = (): boolean => saveFailed;

// Altă filă deschisă a salvat progres nou.
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY || e.key === null) current = undefined; });
