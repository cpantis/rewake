import type { Card, Lesson, Question } from './content/schema.ts';
import { forDay, type Progress } from './progress.ts';

export const MAX_REVIEWS = 3;
export interface FeedItem { lessonId: string; card: Card; review: boolean }
export interface Feed { items: FeedItem[]; hasMore: boolean }

/** Întâi întrebările ajunse la termen, apoi cardurile noi în ordinea lecțiilor, în limita sesiunii. */
export function buildFeed(lessons: Lesson[], progress: Progress, today: string): Feed {
  const p = forDay(progress, today);
  const all = lessons.flatMap((l) => l.cards.map((card) => ({ lessonId: l.id, card })));

  const allDue = dueQuestions(lessons, p, today);
  const due = allDue
    .slice(0, MAX_REVIEWS)
    .map((d): FeedItem => ({ ...d, review: true }));

  const pending = all.filter(({ card }) => !isDone(card, p));
  const fresh: FeedItem[] = [];
  let left = Math.max(0, p.day.budget - p.day.seen);
  for (const item of pending) {
    if (item.card.kind !== 'question') {
      if (left === 0) break;
      left--;
    }
    fresh.push({ ...item, review: false });
  }
  return { items: [...due, ...fresh], hasMore: fresh.length < pending.length || due.length < allDue.length };
}

export function dueQuestions(lessons: Lesson[], p: Progress, today: string): { lessonId: string; card: Question }[] {
  return lessons
    .flatMap((l) => l.cards.flatMap((card) => (card.kind === 'question' ? [{ lessonId: l.id, card }] : [])))
    .filter(({ card }) => (p.reviews[card.id]?.due ?? '9999') <= today)
    .sort((a, b) => p.reviews[a.card.id]!.due.localeCompare(p.reviews[b.card.id]!.due));
}

export const isDone = (card: Card, p: Progress): boolean => Object.hasOwn(card.kind === 'question' ? p.reviews : p.seen, card.id);

export function lessonProgress(lesson: Lesson | undefined, p: Progress): { done: number; total: number } {
  const cards = lesson?.cards ?? [];
  return { done: cards.filter((c) => isDone(c, p)).length, total: cards.length };
}

export const nextLesson = (lessons: Lesson[], p: Progress): Lesson | undefined => lessons.find((l) => l.cards.some((c) => !isDone(c, p)));
