export const STORAGE_KEY = 'rewake.progress.v1';
export const SESSION_CARDS = 8;
/** Zile până la următoarea revenire. Greșit = nivelul 0; fiecare răspuns corect urcă un nivel. */
export const REVIEW_DAYS = [1, 3, 7, 14, 30] as const;

export interface Review { level: number; due: string; last: string; correct: boolean; missed?: true }
export interface Progress {
  version: 1;
  seen: Record<string, string>;
  reviews: Record<string, Review>;
  day: { date: string; seen: number; budget: number };
}

/** Data locală, nu UTC: „azi” se schimbă la miezul nopții utilizatorului. */
export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return dayOf(new Date(y, m - 1, d + n, 12));
}

export const emptyProgress = (today: string): Progress => ({
  version: 1, seen: {}, reviews: {}, day: { date: today, seen: 0, budget: SESSION_CARDS },
});

/** La o zi nouă, sesiunea pornește de la zero. */
export function forDay(p: Progress, today: string): Progress {
  return p.day.date === today ? p : { ...p, day: { date: today, seen: 0, budget: SESSION_CARDS } };
}

export function markSeen(p: Progress, cardId: string, today: string): Progress {
  const q = forDay(p, today);
  if (Object.hasOwn(q.seen, cardId)) return q;
  return { ...q, seen: { ...q.seen, [cardId]: today }, day: { ...q.day, seen: q.day.seen + 1 } };
}

/** După o greșeală, un element rămâne în „Fișa mea” până la acest nivel, adică două răspunsuri corecte la rând, la termen. */
const LEARNED_LEVEL = 2;

/** Un răspuns corect înainte de termen nu schimbă programarea. Unul greșit o ia mereu de la capăt. */
export function recordAnswer(p: Progress, questionId: string, correct: boolean, today: string): Progress {
  const q = forDay(p, today);
  const old = Object.hasOwn(q.reviews, questionId) ? q.reviews[questionId] : undefined;
  if (old && old.due > today && correct) return q;
  const level = correct ? Math.min((old?.level ?? 0) + 1, REVIEW_DAYS.length - 1) : 0;
  const review: Review = { level, due: addDays(today, REVIEW_DAYS[level] ?? 1), last: today, correct, ...((!correct || (isMissed(old) && level < LEARNED_LEVEL)) && { missed: true as const }) };
  return { ...q, reviews: { ...q.reviews, [questionId]: review } };
}

/** `correct: false` acoperă și progresul salvat înainte de câmpul `missed`. */
export const isMissed = (r: Review | undefined): boolean => r !== undefined && (r.missed === true || !r.correct);

export function extendSession(p: Progress, today: string): Progress {
  const q = forDay(p, today);
  return { ...q, day: { ...q.day, budget: Math.max(q.day.seen, q.day.budget) + SESSION_CARDS } };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Validează un fișier importat sau datele salvate. Întoarce null dacă nu sunt un progres Rewake. */
export function parseProgress(json: string): Progress | null {
  let v: unknown;
  try { v = JSON.parse(json); } catch { return null; }
  if (!isObject(v) || v.version !== 1 || !isObject(v.seen) || !isObject(v.reviews) || !isObject(v.day)) return null;
  const { date, seen, budget } = v.day;
  if (!isDay(date) || !isCount(seen) || !isCount(budget)) return null;
  if (!Object.values(v.seen).every(isDay)) return null;
  const reviews: [string, Review][] = [];
  for (const [id, r] of Object.entries(v.reviews)) {
    if (!isObject(r) || !isCount(r.level) || r.level >= REVIEW_DAYS.length || !isDay(r.due) || !isDay(r.last) || typeof r.correct !== 'boolean' || (r.missed !== undefined && r.missed !== true)) return null;
    reviews.push([id, { level: r.level, due: r.due, last: r.last, correct: r.correct, ...(r.missed === true && { missed: true as const }) }]);
  }
  return { version: 1, seen: v.seen as Record<string, string>, reviews: Object.fromEntries(reviews), day: { date, seen, budget } };
}
