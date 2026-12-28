import type { Lesson, Plan } from './content/schema.ts';
import { formulas } from './formulas.ts';
import { lessonProgress, nextLesson } from './feed.ts';
import type { Progress } from './progress.ts';
import { weakLessons } from './review.ts';

export const LEVELS = ['nu știu', 'înțeleg', 'pot face cu ajutor', 'pot face singur'] as const;
export const MAX_TEXT = 2000;
export const JOURNAL_FIELDS = ['learned', 'unclear', 'ask'] as const;
export type JournalText = Record<(typeof JOURNAL_FIELDS)[number], string>;
export interface Entry extends JournalText { date: string }
export interface Activity { text: string; done: boolean }
export interface PlanData {
  version: 1;
  /** Nivelul ales pentru fiecare competență: indice în LEVELS. */
  levels: Record<string, number>;
  /** null cât timp propunerea nu a fost modificată. */
  stages: Activity[][] | null;
  asked: string[];
  journal: Entry[];
  draft: JournalText;
}

const blank = (): JournalText => ({ learned: '', unclear: '', ask: '' });
export const emptyPlan = (): PlanData => ({ version: 1, levels: {}, stages: null, asked: [], journal: [], draft: blank() });
export const stagesOf = (d: PlanData, plan: Plan): Activity[][] => d.stages ?? plan.stages.map((s) => s.activities.map((text) => ({ text, done: false })));

/** Adaugă ciorna în jurnal, cele noi întâi. O intrare goală nu se salvează. */
export function saveEntry(d: PlanData, date: string): PlanData {
  const e = { date, learned: d.draft.learned.trim(), unclear: d.draft.unclear.trim(), ask: d.draft.ask.trim() };
  return e.learned || e.unclear || e.ask ? { ...d, journal: [e, ...d.journal], draft: blank() } : d;
}
export const eraseJournal = (d: PlanData): PlanData => ({ ...d, journal: [], draft: blank() });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_TEXT;
const isJournal = (v: unknown): v is JournalText => isObject(v) && JOURNAL_FIELDS.every((f) => isText(v[f]));
const pick = (v: JournalText): JournalText => ({ learned: v.learned, unclear: v.unclear, ask: v.ask });

/** Validează un fișier importat sau datele salvate. Întoarce null dacă nu le înțelege. */
export function parsePlan(json: string, stageCount: number, maxActivities: number): PlanData | null {
  let v: unknown;
  try { v = JSON.parse(json); } catch { return null; }
  if (!isObject(v) || v.version !== 1 || !isObject(v.levels) || !Array.isArray(v.asked) || !Array.isArray(v.journal) || !isJournal(v.draft)) return null;
  if (!Object.values(v.levels).every((l) => typeof l === 'number' && Number.isInteger(l) && l >= 0 && l < LEVELS.length)) return null;
  if (!v.asked.every(isText)) return null;
  if (!v.journal.every((e) => isJournal(e) && /^\d{4}-\d{2}-\d{2}$/.test(String((e as Partial<Entry>).date)))) return null;
  const okStage = (s: unknown): boolean => Array.isArray(s) && s.length <= maxActivities && s.every((a) => isObject(a) && isText(a.text) && typeof a.done === 'boolean');
  if (v.stages !== null && !(Array.isArray(v.stages) && v.stages.length === stageCount && v.stages.every(okStage))) return null;
  return {
    version: 1, levels: v.levels as Record<string, number>, asked: v.asked as string[], draft: pick(v.draft),
    stages: (v.stages as Activity[][] | null)?.map((s) => s.map(({ text, done }) => ({ text, done }))) ?? null,
    journal: (v.journal as Entry[]).map((e) => ({ date: e.date, ...pick(e) })),
  };
}

export interface Suggestion { lessonId: string; why: 'siguranță' | 'competență' | 'ordine' | 'greșeli'; competency?: string }

/** Întâi siguranța, apoi competența cu nivelul cel mai mic, apoi ordinea lecțiilor, apoi greșelile. */
export function suggestLesson(plan: Plan, levels: Record<string, number>, lessons: Lesson[], p: Progress, flashcards: Parameters<typeof weakLessons>[1]): Suggestion | null {
  const open = (id: string): boolean => { const { done, total } = lessonProgress(lessons.find((l) => l.id === id), p); return done < total; };
  for (const id of ['1.1', '1.9']) if (open(id)) return { lessonId: id, why: 'siguranță' };
  const rated = plan.competencies.filter((c) => levels[c.id] !== undefined && levels[c.id]! < LEVELS.length - 1).sort((a, b) => levels[a.id]! - levels[b.id]!);
  for (const c of rated) { const id = c.lessons.find(open); if (id) return { lessonId: id, why: 'competență', competency: c.id }; }
  const next = nextLesson(lessons, p);
  if (next) return { lessonId: next.id, why: 'ordine' };
  const weak = weakLessons(lessons, flashcards, p)[0];
  return weak ? { lessonId: weak, why: 'greșeli' } : null;
}

/** Același exercițiu toată ziua, altul mâine. */
export function dayRandom(day: string): () => number {
  let x = [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7);
  const next = (): number => { x = (x * 48271) % 2147483647; return x / 2147483647; };
  for (let i = 0; i < 5; i++) next();
  return next;
}

interface Template { claimId: string; values: Record<string, number[]>; inputs: (v: Record<string, number>) => Record<string, number>; ask: (v: Record<string, string>) => string; unit: string; scale?: number }
const same = (v: Record<string, number>): Record<string, number> => v;
const VOLTS = [3, 5, 6, 9, 12];
const OHMS = [100, 150, 220, 330, 470];
/** Valorile sunt alese de noi, cu cel mult 12 V. Formula este a afirmației. */
export const TEMPLATES: Template[] = [
  { claimId: '1.3-curent', values: { E: VOLTS, R: OHMS }, inputs: same, scale: 1000, unit: 'mA', ask: (v) => `O baterie de ${v.E} V alimentează un rezistor de ${v.R} Ω. Cât curent trece?` },
  { claimId: '1.3-lege', values: { mA: [5, 10, 15, 20], R: OHMS }, inputs: (v) => ({ I: v.mA! / 1000, R: v.R! }), unit: 'V', ask: (v) => `Prin rezistorul de ${v.R} Ω trec ${v.mA} mA. Ce tensiune este pe el?` },
  { claimId: '1.3-rezistenta', values: { E: VOLTS, mA: [10, 20, 30, 50] }, inputs: (v) => ({ E: v.E!, I: v.mA! / 1000 }), unit: 'Ω', ask: (v) => `Pe un rezistor sunt ${v.E} V și prin el trec ${v.mA} mA. Ce rezistență are?` },
  { claimId: '1.4-formula', values: { E: VOLTS, mA: [20, 50, 100, 200] }, inputs: (v) => ({ E: v.E!, I: v.mA! / 1000 }), unit: 'W', ask: (v) => `Un circuit consumă ${v.mA} mA la ${v.E} V. Ce putere consumă?` },
  { claimId: '1.7-formula', values: { E: VOLTS, R1: OHMS, R2: OHMS }, inputs: (v) => ({ E: v.E!, Rn: v.R2!, Rt: v.R1! + v.R2! }), unit: 'V', ask: (v) => `R1 = ${v.R1} Ω și R2 = ${v.R2} Ω sunt în serie, la ${v.E} V. Ce tensiune este pe R2?` },
  { claimId: '1.8-invers', values: { ms: [1, 2, 4, 5, 20, 50] }, inputs: (v) => ({ T: v.ms! / 1000 }), unit: 'Hz', ask: (v) => `Un semnal are perioada de ${v.ms} ms. Ce frecvență are?` },
  { claimId: '4.10-ytp', values: { N: [200, 400, 500], bad: [6, 10, 18, 24] }, inputs: (v) => ({ B: v.N! - v.bad!, N: v.N! }), unit: '%', ask: (v) => `Într-un pas intră ${v.N} de plăci fictive. ${v.bad} au nevoie de reprelucrare. Care este throughput yield?` },
  { claimId: '4.10-produs', values: { p1: [95, 97, 99], p2: [90, 94, 96], p3: [92, 98] }, inputs: same, unit: '%', ask: (v) => `Trei pași fictivi au randamentele ${v.p1}%, ${v.p2}% și ${v.p3}%. Care este rolled throughput yield?` },
  { claimId: '5.11-cp', values: { tol: [0.15, 0.25, 0.3], mV: [25, 40, 50] }, inputs: (v) => ({ Hi: 5 + v.tol!, Lo: 5 - v.tol!, s: v.mV! / 1000 }), unit: '', ask: (v) => `Ieșirea unei plăci fictive are limitele 5 V ± ${v.tol} V, iar abaterea standard este ${v.mV} mV. Cât este Cp?` },
];

export interface Calculation { claimId: string; prompt: string; answer: number; unit: string }
const ro = (n: number): string => new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 3, useGrouping: false }).format(n);

/** Un calcul din lecțiile începute; dacă nu există, unul din legea lui Ohm. */
export function dailyCalculation(readLessons: ReadonlySet<string>, random: () => number): Calculation {
  const known = TEMPLATES.filter((t) => readLessons.has(t.claimId.split('-')[0]!));
  const from = known.length ? known : TEMPLATES.slice(0, 1);
  const choose = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;
  const t = choose(from);
  const v = Object.fromEntries(Object.entries(t.values).map(([k, list]) => [k, choose(list)]));
  return {
    claimId: t.claimId, unit: t.unit, prompt: t.ask(Object.fromEntries(Object.entries(v).map(([k, n]) => [k, ro(n)]))),
    answer: formulas[t.claimId]!.compute(t.inputs(v)) * (t.scale ?? 1),
  };
}

/** Acceptă virgulă sau punct și o abatere pentru rotunjire: 1% din valoare, iar la procente 0,1 puncte. null = nu este un număr. */
export function checkAnswer(typed: string, answer: number, unit = ''): boolean | null {
  const s = typed.trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Math.abs(Number(s) - answer) <= (unit === '%' ? 0.1 : Math.abs(answer) * 0.01) + 1e-9;
}

export const journalText = (journal: Entry[]): string => ['Rewake: jurnal de învățare', ...journal.map((e) =>
  [e.date.split('-').reverse().join('.'), e.learned && `Ce am învățat: ${e.learned}`, e.unclear && `Ce nu am înțeles: ${e.unclear}`, e.ask && `Pe cine întreb: ${e.ask}`].filter(Boolean).join('\n'))].join('\n\n') + '\n';
