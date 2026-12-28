import { describe, expect, it } from 'vitest';
import { loadRawContent } from '../src/content/load-node.ts';
import { validateContent } from '../src/content/validate.ts';

const P = { type: 'placeholder' };
const learn = (id: string, extra = {}) => ({ id, kind: 'learn', title: 'T', teaser: [P], ...extra });
const question = (id: string, extra = {}) => ({ id, kind: 'question', prompt: 'Î', options: ['a', 'b'], answer: 0, explanation: [P], ...extra });
const make = (cards: unknown[], extra: Record<string, unknown> = {}, status = 'draft') => ({
  modules: [{ id: 1, title: 'M', lessons: [{ id: '1.1', title: 'L' }] }],
  lessons: [{ id: '1.1', status, cards }], claims: [], sources: [], glossary: [], ...extra,
});
const claim = { id: 'c1', text: 't', sourceId: 'S', url: 'https://example.org', section: 's', quote: 'q', checkedAt: '2026-12-28' };

describe('validarea conținutului', () => {
  it('acceptă conținutul din depozit', () => expect(validateContent(loadRawContent(process.cwd()))).toEqual([]));
  it('acceptă o lecție minimă', () => expect(validateContent(make([learn('a'), question('q')]))).toEqual([]));

  it.each([
    ['text liber', make([learn('a', { teaser: [{ type: 'text', text: 'x' }] }), question('q')]), 'teaser'],
    ['siguranță sub „Mai mult”', make([learn('a', { more: [{ type: 'safety', text: 'x' }] }), question('q')]), 'ascuns'],
    ['card de siguranță cu more', make([{ id: 's', kind: 'safety', title: 'T', body: [P], more: [P] }, question('q')]), 'more'],
    ['5 carduri fără întrebare', make([...'abcde'].map((x) => learn(x)).concat(question('q') as never)), 'fără întrebare'],
    ['lecție fără întrebare finală', make([learn('a')]), 'ultimul card'],
    ['id dublat', make([learn('a'), learn('a'), question('q')]), 'dublat'],
    ['răspuns inexistent', make([question('q', { answer: 2 })]), 'nu există între variante'],
    ['afirmație inexistentă', make([learn('a', { teaser: [{ type: 'claim', claimId: 'zz' }] }), question('q')]), 'zz'],
    ['sursă inexistentă', make([question('q')], { claims: [claim] }), 'sursa S nu există'],
    ['sursă doar propusă', make([question('q')], { claims: [claim], sources: [{ id: 'S', title: 't', author: 'a', url: 'https://example.org', accessedAt: '2026-12-28', license: '-', topics: [], status: 'propusă', reason: '-' }] }), 'este propusă, nu acceptată'],
    ['afirmație fără citat', make([question('q')], { claims: [{ ...claim, quote: '' }] }), 'quote'],
    ['link javascript:', make([question('q')], { claims: [{ ...claim, url: 'javascript:alert(1)' }] }), 'url'],
    ['publicare cu text în lucru', make([learn('a'), question('q')], {}, 'published'), 'publicată'],
  ])('respinge: %s', (_name, content, expected) => expect(validateContent(content).join('\n')).toContain(expected));
});
