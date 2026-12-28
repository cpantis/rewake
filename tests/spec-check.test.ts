import { expect, it } from 'vitest';
import { SPEC_FIELDS, checkSpec, type Spec } from '../src/spec-check.ts';

const of = (extra: Partial<Spec> = {}): Spec => ({ ...(Object.fromEntries(SPEC_FIELDS.map((f) => [f.id, f.example])) as Spec), ...extra });
const missing = (s: Spec): string[] => checkSpec(s).filter((i) => !i.ok).map((i) => i.text);

it('exemplul trece toate punctele', () => expect(missing(of())).toEqual([]));
it('o foaie goală nu trece niciunul', () => expect(checkSpec(of(Object.fromEntries(SPEC_FIELDS.map((f) => [f.id, ' ']))) ).every((i) => !i.ok)).toBe(true));
it.each([
  ['limite inversate', { min: '5,25', max: '4,75' }, ['Limita minimă este sub cea maximă']],
  ['limite egale', { min: '5', max: '5' }, ['Limita minimă este sub cea maximă']],
  ['limită care nu este număr', { max: 'cam 5' }, ['Are limite scrise ca numere', 'Limita minimă este sub cea maximă']],
  ['număr în loc de unitate', { unit: '5' }, ['Are o unitate de măsură']],
])('prinde: %s', (_n, change, expected) => expect(missing(of(change))).toEqual(expected));
