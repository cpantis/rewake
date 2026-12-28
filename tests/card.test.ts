// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import type { Card, Claim, Source } from '../src/content/schema.ts';
import { keepUnits, renderCard } from '../src/ui/card.ts';

const claim: Claim = { id: 'c', text: 'Text <b>fictiv</b>', sourceId: 'S', url: 'https://example.org/p', section: 'Cap. 1', quote: 'Fictional quote', checkedAt: '2026-12-28' };
const source: Source = { id: 'S', title: 'Sursă fictivă', author: 'A', url: 'https://example.org', accessedAt: '2026-12-28', license: '-', topics: [], status: 'acceptată', reason: '-' };
const render = (card: Card, onAnswer = vi.fn()) =>
  renderCard(card, { lessonId: '1.1', lessonTitle: 'L', claims: new Map([['c', claim]]), sources: new Map([['S', source]]), onAnswer });

it('butonul Sursă arată citatul, linkul și data', () => {
  const el = render({ id: 'a', kind: 'learn', title: 'T', teaser: [{ type: 'claim', claimId: 'c' }] });
  const button = el.querySelector<HTMLButtonElement>('.source-button')!;
  const proof = el.querySelector<HTMLElement>('.proof')!;
  expect(proof.hidden).toBe(true);
  button.click();
  expect(proof.hidden).toBe(false);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(proof.textContent).toContain('Fictional quote');
  expect(proof.textContent).toContain('28.12.2026');
  expect(proof.querySelector('a')!.href).toBe('https://example.org/p');
  expect(el.querySelector('b')).toBeNull();
});

it('o afirmație lipsă nu se inventează', () => {
  expect(render({ id: 'a', kind: 'learn', title: 'T', teaser: [{ type: 'claim', claimId: 'zz' }] }).textContent).toContain('Fără sursă verificată');
});

it('întrebarea înregistrează doar primul răspuns', () => {
  const onAnswer = vi.fn();
  const el = render({ id: 'q', kind: 'question', prompt: 'Î', options: ['a', 'b'], answer: 1, explanation: [{ type: 'placeholder' }] }, onAnswer);
  const [a, b] = el.querySelectorAll<HTMLButtonElement>('.option');
  a!.click(); b!.click();
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith('q', false);
  expect(el.querySelector('.result')!.textContent).toContain('Răspunsul este: b.');
});

it('ține numărul și unitatea pe același rând', () => {
  expect(keepUnits('35000 V, 5 mA, 4 C, 10 kΩ, 3 mm')).toBe('35000\u00a0V, 5\u00a0mA, 4\u00a0C, 10\u00a0kΩ, 3\u00a0mm');
  expect(keepUnits('50 Hz, 10 s, 3 secunde')).toBe('50\u00a0Hz, 10\u00a0s, 3 secunde');
  expect(keepUnits('1 volt înseamnă 1 joule, 2 Volume')).toBe('1 volt înseamnă 1 joule, 2 Volume');
});
