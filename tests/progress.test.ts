import { describe, expect, it } from 'vitest';
import type { Lesson } from '../src/content/schema.ts';
import { buildFeed, lessonProgress } from '../src/feed.ts';
import { addDays, dayOf, emptyProgress, extendSession, markSeen, parseProgress, recordAnswer } from '../src/progress.ts';

const D = '2026-12-28';
const P = { type: 'placeholder' } as const;
const lesson = (id: string): Lesson => ({
  id, status: 'draft',
  cards: [
    ...[1, 2, 3].map((n) => ({ id: `${id}-${n}`, kind: 'learn' as const, title: 'T', teaser: [P] })),
    { id: `${id}-q`, kind: 'question', prompt: 'Î', options: ['a', 'b'], answer: 0, explanation: [P] },
  ],
});
const lessons = ['1.1', '1.2', '1.3', '1.4'].map(lesson);
const ids = (p = emptyProgress(D), day = D) => buildFeed(lessons, p, day).items.map((i) => i.card.id);

describe('zile', () => {
  it('trece peste lună, an și schimbarea orei', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  });
  it('folosește data locală', () => expect(dayOf(new Date(2026, 11, 28, 0, 5))).toBe(D));
});

describe('feed', () => {
  it('păstrează ordinea lecțiilor și se oprește la 8 carduri', () => {
    const feed = buildFeed(lessons, emptyProgress(D), D);
    expect(feed.items.map((i) => i.card.id)).toEqual(['1.1-1', '1.1-2', '1.1-3', '1.1-q', '1.2-1', '1.2-2', '1.2-3', '1.2-q', '1.3-1', '1.3-2']);
    expect(feed.hasMore).toBe(true);
  });
  it('o întrebare sărită reapare prima, iar sesiunea ține cont de ce s-a văzut azi', () => {
    let p = emptyProgress(D);
    for (const id of ['1.1-1', '1.1-2', '1.1-3', '1.2-1', '1.2-2', '1.2-3', '1.3-1', '1.3-2']) p = markSeen(p, id, D);
    expect(ids(p)).toEqual(['1.1-q', '1.2-q']);
    expect(ids(extendSession(p, D))).toEqual(['1.1-q', '1.2-q', '1.3-3', '1.3-q', '1.4-1', '1.4-2', '1.4-3', '1.4-q']);
    expect(ids(p, addDays(D, 1))).toContain('1.3-3');
  });
  it('un card văzut de două ori se numără o dată', () => expect(markSeen(markSeen(emptyProgress(D), 'x', D), 'x', D).day.seen).toBe(1));
  it('întrebarea greșită revine mâine, cea corectă peste 3 zile', () => {
    const wrong = recordAnswer(emptyProgress(D), '1.1-q', false, D);
    const right = recordAnswer(emptyProgress(D), '1.1-q', true, D);
    const isReview = (p: typeof wrong, n: number) => buildFeed(lessons, p, addDays(D, n)).items.some((i) => i.review);
    expect([isReview(wrong, 0), isReview(wrong, 1), isReview(right, 2), isReview(right, 3)]).toEqual([false, true, false, true]);
  });
  it('un răspuns înainte de termen nu schimbă programarea', () => {
    const p = recordAnswer(emptyProgress(D), 'q', false, D);
    expect(recordAnswer(p, 'q', true, D).reviews.q).toEqual(p.reviews.q);
    expect(recordAnswer(p, 'q', true, addDays(D, 1)).reviews.q?.level).toBe(1);
  });
  it('conținut gol', () => {
    expect(buildFeed([], emptyProgress(D), D)).toEqual({ items: [], hasMore: false });
    expect(lessonProgress(undefined, emptyProgress(D))).toEqual({ done: 0, total: 0 });
  });
});

describe('import', () => {
  it('exportul se poate importa', () => {
    const p = recordAnswer(markSeen(emptyProgress(D), 'a', D), 'q', true, D);
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
  });
  it.each(['', 'null', '[]', '{}', '{"version":2}',
    JSON.stringify({ ...emptyProgress(D), seen: { a: 'ieri' } }),
    JSON.stringify({ ...emptyProgress(D), day: { date: '2026-13-40', seen: 0, budget: 8 } }),
    JSON.stringify({ ...emptyProgress(D), reviews: { q: { level: 99, due: D, last: D, correct: true } } }),
  ])('respinge %s', (json) => expect(parseProgress(json)).toBeNull());
});
