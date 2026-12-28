import type { Claim, Flashcard, Lesson, Question } from './content/schema.ts';
import { cardBlocks } from './content/blocks.ts';
import { dueQuestions } from './feed.ts';
import { isMissed, type Progress } from './progress.ts';

export const REVIEW_BATCH = 10;
export const NEW_FLASHCARDS = 5;
export const TEST_QUESTIONS = 15;
export const TEST_MINUTES = 15;
/** Cât încape pe o pagină A4, verificat în testul e2e. */
export const SHEET_ITEMS = 18;

export const flashId = (claimId: string): string => `f.${claimId}`;
export const lessonOf = (claimId: string, lessons: Lesson[]): string | undefined => learnCards(lessons).find((c) => c.claims.includes(claimId))?.lessonId;

const learnCards = (lessons: Lesson[]) => lessons.flatMap((l) => l.cards.flatMap((c) => (c.kind === 'learn'
  ? [{ lessonId: l.id, id: c.id, claims: cardBlocks(c).flatMap((b) => (b.type === 'claim' ? [b.claimId] : [])) }] : [])));

export type ReviewItem = { lessonId: string } & ({ question: Question } | { flashcard: Flashcard });

/** Ce este la termen, cu greșelile întâi, apoi câteva cartonașe noi din cardurile deja citite. */
export function reviewQueue(lessons: Lesson[], flashcards: Flashcard[], p: Progress, today: string): ReviewItem[] {
  const seen = new Map<string, string>();
  for (const c of learnCards(lessons)) if (Object.hasOwn(p.seen, c.id)) for (const k of c.claims) if (!seen.has(k)) seen.set(k, c.lessonId);
  const known = flashcards.map((flashcard) => ({ flashcard, lessonId: lessonOf(flashcard.claimId, lessons) ?? '', review: p.reviews[flashId(flashcard.claimId)] }));

  const due = [
    ...dueQuestions(lessons, p, today).map((d) => ({ item: { lessonId: d.lessonId, question: d.card } as ReviewItem, r: p.reviews[d.card.id]! })),
    ...known.flatMap((f) => (f.review && f.review.due <= today ? [{ item: { lessonId: f.lessonId, flashcard: f.flashcard } as ReviewItem, r: f.review }] : [])),
  ].sort((a, b) => Number(isMissed(b.r)) - Number(isMissed(a.r)) || a.r.due.localeCompare(b.r.due));

  const doneToday = known.filter((f) => f.review?.last === today).length;
  const fresh = known.filter((f) => !f.review && seen.has(f.flashcard.claimId))
    .slice(0, Math.max(0, NEW_FLASHCARDS - doneToday)).map((f): ReviewItem => ({ lessonId: f.lessonId, flashcard: f.flashcard }));
  return [...due.map((d) => d.item), ...fresh];
}

const shuffle = <T>(list: T[], random: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

export interface TestQuestion { lessonId: string; card: Question; order: number[] }

/** Câte o întrebare din fiecare lecție, apoi altele la întâmplare. Cele marcate ca posibil ambigue nu intră. */
export function pickTest(lessons: Lesson[], random: () => number): TestQuestion[] {
  const perLesson = lessons.map((l) => shuffle(l.cards.flatMap((c) => (c.kind === 'question' && !c.doubt ? [{ lessonId: l.id, card: c }] : [])), random));
  const first = shuffle(perLesson.flatMap((q) => q.slice(0, 1)), random);
  const rest = shuffle(perLesson.flatMap((q) => q.slice(1)), random);
  const picked = new Set([...first, ...rest].slice(0, TEST_QUESTIONS));
  return perLesson.flat().filter((q) => picked.has(q)).map((q) => ({ ...q, order: shuffle(q.card.options.map((_, i) => i), random) }));
}

export interface TestResult { right: number; total: number; repeat: string[] }

/** Un răspuns lipsă contează ca greșit la scor, dar nu intră în istoricul de recapitulare. */
export function scoreTest(test: TestQuestion[], picks: (number | undefined)[]): TestResult {
  const wrong = test.filter((q, i) => picks[i] !== q.card.answer);
  return { right: test.length - wrong.length, total: test.length, repeat: [...new Set(wrong.map((q) => q.lessonId))] };
}

/** Lecțiile cu întrebări sau cartonașe greșite și încă neînvățate. */
export function weakLessons(lessons: Lesson[], flashcards: Flashcard[], p: Progress): string[] {
  const weak = new Set(flashcards.filter((f) => isMissed(p.reviews[flashId(f.claimId)])).map((f) => lessonOf(f.claimId, lessons)));
  return lessons.filter((l) => weak.has(l.id) || l.cards.some((c) => c.kind === 'question' && isMissed(p.reviews[c.id]))).map((l) => l.id);
}

export interface SheetItem { lessonId: string; claim: Claim; last: string }

/** Formulele și pragurile din cartonașele greșite sau din explicațiile întrebărilor greșite, cele recente întâi. */
export function sheetItems(lessons: Lesson[], flashcards: Flashcard[], claims: Map<string, Claim>, p: Progress): SheetItem[] {
  const missed = new Map<string, string>();
  const add = (claimId: string, last: string): void => { if ((missed.get(claimId) ?? '') < last) missed.set(claimId, last); };
  for (const f of flashcards) { const r = p.reviews[flashId(f.claimId)]; if (r && isMissed(r)) add(f.claimId, r.last); }
  for (const c of lessons.flatMap((l) => l.cards)) {
    const r = c.kind === 'question' ? p.reviews[c.id] : undefined;
    if (r && isMissed(r)) for (const b of cardBlocks(c)) if (b.type === 'claim') add(b.claimId, r.last);
  }
  return flashcards.filter((f) => f.kind !== 'term' && missed.has(f.claimId))
    .map((f) => ({ lessonId: lessonOf(f.claimId, lessons) ?? '', claim: claims.get(f.claimId)!, last: missed.get(f.claimId)! }))
    .sort((a, b) => b.last.localeCompare(a.last));
}
