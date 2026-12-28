import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gageStudy, mean, nestedStudy, parseDays, parseList, stdev } from '../src/calc.ts';
import { GAGE_SAMPLE, NIST_SAMPLE } from '../src/sample-data.ts';
import { plainFormula } from '../src/formulas.ts';

const ok = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => { if (!r.ok) throw new Error(r.error); return r.value; };
const base = { reference: 5, tolerance: 0.5, K: 20, L: 6, Lk: 3 };

describe('GR&R după exemplul publicat de NIST (mpc441, mpc442)', () => {
  const r = ok(nestedStudy(ok(parseDays(NIST_SAMPLE)), 6));
  it('repetabilitatea', () => expect(r.s1).toBeCloseTo(0.07871, 5));
  it('abaterea dintre zile, pe serii', () => {
    expect(r.runs[0]!.s2).toBeCloseTo(0.02728, 5);
    expect(r.runs[1]!.s2).toBeCloseTo(0.02756, 5);
  });
  it('abaterea dintre zile, comună', () => expect(r.s2).toBeCloseTo(0.02742, 5));
  it('varianța negativă a zilelor devine zero', () => expect(r.days).toBe(0));
  it('serii cu număr diferit de zile sunt ponderate', () => {
    const x = ok(nestedStudy(ok(parseDays('a; 1; 0\na; 3; 0\nb; 5; 0\nb; 5; 0\nb; 5; 0')), 2));
    expect(x.s2).toBeCloseTo(Math.sqrt(2 / 3), 12);
  });
  it.each([['', 6], ['1; 2; 3', 6], ['1; 2; 3\n1; 2; 3', 1], ['1; 2; 3\n1; 2; 3', 2.5]])('respinge „%s” cu J = %s', (t, J) => expect(nestedStudy(ok(parseDays(t)), J).ok).toBe(false));
  it.each(['1; 2', '1; x; 3', '1; 2; -3', '1; 2; 3; 4'])('respinge rândul „%s”', (t) => expect(parseDays(t).ok).toBe(false));
});

describe('Cg și Cgk', () => {
  it('fără bias, cu L pe jumătate, sunt egale', () => {
    const r = ok(gageStudy({ ...base, values: [4.99, 5, 5.01] }));
    expect(r.s).toBeCloseTo(0.01, 12);
    expect(r.cg).toBeCloseTo(5 / 3, 9);
    expect(r.cgk).toBeCloseTo(r.cg, 9);
  });
  it('bias-ul scade doar Cgk, la fel în ambele sensuri', () => {
    const up = ok(gageStudy({ ...base, values: [5.01, 5.02, 5.03] }));
    const down = ok(gageStudy({ ...base, values: [4.97, 4.98, 4.99] }));
    expect(up.cg).toBeCloseTo(5 / 3, 9);
    expect(up.cgk).toBeCloseTo(1, 9);
    expect(down.cgk).toBeCloseTo(1, 9);
  });
  it('datele simulate din aplicație se citesc', () => expect(ok(parseList(GAGE_SAMPLE.join('\n')))).toHaveLength(25));
  it.each([
    ['o singură valoare', { values: [5] }], ['valori identice', { values: [5.1, 5.1, 5.1] }],
    ['toleranță zero', { values: [5, 5.1], tolerance: 0 }], ['K zero', { values: [5, 5.1], K: 0 }],
  ])('respinge: %s', (_n, x) => expect(gageStudy({ ...base, ...x }).ok).toBe(false));
});

it('exemplele Microsoft: media este 5; abaterea folosește n−1', () => {
  expect(mean([2, 3, 3, 5, 7, 10])).toBe(5);
  expect(stdev([2, 4, 6])).toBe(2);
});

it('exercițiul din Excel folosește exact suma, numărul și pătratele din CSV', () => {
  const rows = readFileSync('public/date/placi-simulate.csv', 'utf8').trim().split('\r\n').slice(1).map((l) => l.split(';'));
  const v = rows.map((r) => Number(r[2]!.replace(',', '.')));
  const lesson = JSON.parse(readFileSync('content/lessons/5.12.json', 'utf8')) as { cards: { kind: string; solution?: { inputs?: Record<string, number> }[] }[] };
  const [a, b] = lesson.cards.find((c) => c.kind === 'exercise')!.solution!.flatMap((s) => (s.inputs ? [s.inputs] : []));
  expect(a!.S! / a!.n!).toBeCloseTo(mean(v), 6);
  expect(Math.sqrt(b!.SS! / (b!.n! - 1))).toBeCloseTo(stdev(v), 5);
  expect(rows.some((r) => r[3] === 'FAIL')).toBe(true);
});

it('formulele LaTeX din NIST se afișează ca text simplu', () => {
  const f = Object.fromEntries((['5.4', '5.11'] as const).flatMap((l) => (JSON.parse(readFileSync(`content/claims/${l}.json`, 'utf8')) as { id: string; formula?: string }[]).flatMap((c) => (c.formula ? [[c.id, plainFormula(c.formula)]] : []))));
  expect(f['5.4-s1']).toBe('s1 = √(SS/ν)');
  expect(f['5.11-cp']).toBe('Cp = (USL − LSL) / (6s)');
  expect(f['5.11-cpk']).toBe('Cpk = min[(USL − x\u0304) / (3s), (x\u0304 − LSL) / (3s)]');
});
