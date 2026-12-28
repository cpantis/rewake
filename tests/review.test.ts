import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadRawContent } from '../src/content/load-node.ts';
import type { Content, Question } from '../src/content/schema.ts';
import { validateContent } from '../src/content/validate.ts';
import { addDays, emptyProgress, markSeen, parseProgress, recordAnswer } from '../src/progress.ts';
import { TEST_QUESTIONS, flashId, pickTest, reviewQueue, scoreTest, sheetItems, weakLessons } from '../src/review.ts';

const D = '2026-12-28';
const c = loadRawContent(join(import.meta.dirname, '..')) as unknown as Content;
const cards = c.flashcards!;
const claims = new Map(c.claims.map((k) => [k.id, k]));
const questions = c.lessons.flatMap((l) => l.cards.filter((k): k is Question => k.kind === 'question'));
const module = (n: number) => c.lessons.filter((l) => l.id.startsWith(`${n}.`));
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const readLesson = (id: string) => c.lessons.find((l) => l.id === id)!.cards.reduce((p, k) => markSeen(p, k.id, D), emptyProgress(D));

describe('cartonașe', () => {
  it('fiecare are o afirmație dintr-o lecție și ascunde o parte din ea', () => {
    expect(validateContent(c)).toEqual([]);
    const bad = (f: object) => validateContent({ ...c, flashcards: [f] });
    expect(bad({ claimId: 'nu-exista', kind: 'formula' })).toEqual(['cartonașul nu-exista: afirmația nu există']);
    expect(bad({ claimId: '1.9-100v', kind: 'value', hide: '200 V' })[0]).toContain('exact o dată');
    expect(bad({ claimId: '1.9-100v', kind: 'formula' })[0]).toContain('nu are formulă');
  });
  it('apar doar după ce cardul lor a fost citit, cel mult 5 noi pe zi', () => {
    expect(reviewQueue(c.lessons, cards, emptyProgress(D), D)).toEqual([]);
    let p = readLesson('1.3');
    const n = cards.filter((f) => f.claimId.startsWith('1.3-')).length;
    expect(reviewQueue(c.lessons, cards, p, D)).toHaveLength(n);
    for (const l of ['1.8', '2.5']) for (const k of c.lessons.find((x) => x.id === l)!.cards) p = markSeen(p, k.id, D);
    expect(reviewQueue(c.lessons, cards, p, D)).toHaveLength(5);
    p = recordAnswer(p, flashId('1.3-lege'), true, D);
    expect(reviewQueue(c.lessons, cards, p, D)).toHaveLength(4);
  });
  it('greșelile vin înaintea celor știute', () => {
    let p = recordAnswer(emptyProgress(D), flashId('1.3-lege'), true, D);
    p = recordAnswer(p, flashId('1.4-formula'), false, addDays(D, 2));
    const q = reviewQueue(c.lessons, cards, p, addDays(D, 3)).map((i) => ('flashcard' in i ? i.flashcard.claimId : ''));
    expect(q).toEqual(['1.4-formula', '1.3-lege']);
  });
});

describe('test pe modul', () => {
  it.each([1, 2, 3, 4, 5, 6])('modulul %i: 15 întrebări diferite, fiecare lecție prezentă, fără cele ambigue', (n) => {
    for (let seed = 1; seed < 30; seed++) {
      const t = pickTest(module(n), seeded(seed));
      expect(new Set(t.map((q) => q.card.id)).size).toBe(TEST_QUESTIONS);
      expect(new Set(t.map((q) => q.lessonId)).size).toBe(module(n).length);
      expect(t.some((q) => q.card.doubt)).toBe(false);
      for (const q of t) expect([...q.order].sort()).toEqual(q.card.options.map((_, i) => i));
    }
  });
  it('scorul numără și răspunsurile lipsă ca greșite', () => {
    const t = pickTest(module(1), seeded(3));
    const picks = t.map((q, i): number | undefined => (i === 0 ? undefined : i === 1 ? (q.card.answer + 1) % q.card.options.length : q.card.answer));
    const r = scoreTest(t, picks);
    expect(r.right).toBe(TEST_QUESTIONS - 2);
    expect(r.repeat).toEqual([...new Set([t[0]!.lessonId, t[1]!.lessonId])]);
    expect(scoreTest([], [])).toEqual({ right: 0, total: 0, repeat: [] });
  });
});

describe('fișa mea', () => {
  const items = (p: ReturnType<typeof emptyProgress>) => sheetItems(c.lessons, cards, claims, p).map((i) => i.claim.id);
  it('adună formule și praguri, nu termeni, și din întrebări greșite', () => {
    let p = recordAnswer(emptyProgress(D), flashId('1.2-curent'), false, D);
    expect(items(p)).toEqual([]);
    expect(weakLessons(c.lessons, cards, p)).toEqual(['1.2']);
    p = recordAnswer(p, '1.3-q-lege', false, D);
    p = recordAnswer(p, flashId('5.4-sv10'), false, addDays(D, 1));
    expect(items(p)).toEqual(['5.4-sv10', '1.3-lege']);
  });
  it('un element iese după două răspunsuri corecte la termen', () => {
    const id = flashId('1.3-lege');
    let p = recordAnswer(emptyProgress(D), id, false, D);
    p = recordAnswer(p, id, true, addDays(D, 1));
    expect(items(p)).toEqual(['1.3-lege']);
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
    p = recordAnswer(p, id, true, addDays(D, 4));
    expect(items(p)).toEqual([]);
  });
  it('o greșeală înainte de termen o ia de la capăt', () => {
    const p = recordAnswer(recordAnswer(emptyProgress(D), 'q', true, D), 'q', false, addDays(D, 1));
    expect(p.reviews.q).toMatchObject({ level: 0, due: addDays(D, 2), missed: true });
  });
});

it('orice întrebare se sprijină pe o afirmație și are variante diferite', () => {
  for (const q of questions) {
    expect(q.explanation.some((b) => b.type === 'claim'), q.id).toBe(true);
    expect(new Set(q.options).size, q.id).toBe(q.options.length);
  }
});
