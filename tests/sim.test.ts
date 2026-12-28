import { describe, expect, it } from 'vitest';
import { LIMIT_BOARDS, NOMINAL, TOL, circuit, fct, gage, limits, normals } from '../src/sim.ts';

const val = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: { ok: boolean; error?: string }): string => (r.ok ? '' : r.error!);

it('generatorul: același seed, aceleași numere; media și abaterea aproape de 0 și 1', () => {
  const take = (seed: number, n: number): number[] => { const z = normals(seed); return Array.from({ length: n }, z); };
  expect(take(3, 5)).toEqual(take(3, 5));
  expect(take(3, 5)).not.toEqual(take(4, 5));
  const v = take(3, 20000);
  const m = v.reduce((a, b) => a + b) / v.length;
  expect(Math.abs(m)).toBeLessThan(0.03);
  expect(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)).toBeCloseTo(1, 1);
});

describe('circuit', () => {
  it('serie: 12 V pe 100 Ω și 200 Ω dau 40 mA, 4 V și 8 V', () => {
    const r = val(circuit({ mode: 'serie', E: 12, R1: 100, R2: 200 }));
    expect(r.total.I).toBeCloseTo(0.04, 12);
    expect(r.parts.map((p) => p.E)).toEqual([4, 8]);
    expect(r.parts[0].P + r.parts[1].P).toBeCloseTo(r.total.P, 12);
  });
  it('paralel: curenții ramurilor se adună și se potrivesc cu rezistența totală', () => {
    const r = val(circuit({ mode: 'paralel', E: 12, R1: 100, R2: 200 }));
    expect(r.total.I).toBeCloseTo(0.18, 12);
    expect(12 / r.Rt).toBeCloseTo(r.total.I, 12);
    expect(r.parts[0].P + r.parts[1].P).toBeCloseTo(r.total.P, 12);
  });
  it('zero volți dau curent și putere zero', () => expect(val(circuit({ mode: 'serie', E: 0, R1: 1, R2: 1 })).total).toEqual({ E: 0, I: 0, P: 0 }));
  it.each([
    ['valoare lipsă', { mode: 'serie', E: NaN, R1: 1, R2: 1 }, 'Completează'],
    ['total zero în serie', { mode: 'serie', E: 5, R1: 0, R2: 0 }, 'împărțire la zero'],
    ['o ramură zero în paralel', { mode: 'paralel', E: 5, R1: 0, R2: 100 }, 'împărțire la zero'],
    ['peste 12 V', { mode: 'serie', E: 12.1, R1: 1, R2: 1 }, 'între 0 și 12 V'],
    ['rezistență negativă', { mode: 'serie', E: 5, R1: -1, R2: 2 }, 'negativă'],
  ] as const)('respinge: %s', (_n, input, text) => expect(err(circuit(input))).toContain(text));
});

describe('stand FCT', () => {
  it('stand perfect: testul nu greșește, iar retestarea nu schimbă nimic', () => {
    for (const retests of [0, 3]) {
      const r = val(fct({ bias: 0, noise: 0, retests }));
      expect([r.falseReject, r.falseAccept]).toEqual([0, 0]);
      expect(r.finalPass).toBe(r.boards.filter((b) => b.good).length);
    }
  });
  it('lotul implicit este repetabil și arată efectul retestării', () => {
    const [a, b] = [val(fct({ bias: 0, noise: 0.05, retests: 0 })), val(fct({ bias: 0, noise: 0.05, retests: 2 }))];
    expect([a.firstPass, a.firstYield, a.falseReject, a.falseAccept]).toEqual([15, 75, 1, 0]);
    expect([b.firstPass, b.finalPass, b.retests, b.falseReject, b.savedByRetest]).toEqual([15, 17, 8, 0, 1]);
    expect(b.boards.map((x) => x.value)).toEqual(a.boards.map((x) => x.value));
  });
  it('numără corect din tabel: retestări, PASS, greșeli', () => {
    const r = val(fct({ bias: 0.05, noise: 0.1, retests: 3 }));
    for (const b of r.boards) {
      expect(b.pass).toBe(Math.abs(b.reads.at(-1)! - NOMINAL) <= TOL);
      expect(b.reads.slice(0, -1).every((x) => Math.abs(x - NOMINAL) > TOL)).toBe(true);
    }
    expect(r.finalPass - r.falseAccept + r.falseReject).toBe(r.boards.filter((b) => b.good).length);
  });
  it.each([
    [{ bias: NaN, noise: 0, retests: 0 }, 'Completează'], [{ bias: 0, noise: -1, retests: 0 }, 'negativă'],
    [{ bias: 0, noise: 0, retests: 1.5 }, 'întreg'], [{ bias: 0, noise: 0, retests: 0, count: 0 }, 'împărțire la zero'],
  ])('respinge %o', (input, text) => expect(err(fct(input))).toContain(text));
});

describe('limite', () => {
  const at = (guard: number, noise: number) => val(limits({ guard, noise }));
  it('fără împrăștiere, limitele egale cu toleranța nu greșesc', () => expect([at(1, 0).falseReject, at(1, 0).falseAccept]).toEqual([0, 0]));
  it('mai strânse: mai multe bune respinse, mai puține defecte trecute', () => {
    const steps = [0.6, 0.8, 1, 1.2, 1.4].map((g) => at(g, 0.04));
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.falseReject).toBeLessThan(steps[i - 1]!.falseReject);
      expect(steps[i]!.falseAccept).toBeGreaterThanOrEqual(steps[i - 1]!.falseAccept);
    }
    expect(steps[4]!.falseAccept).toBeGreaterThan(steps[0]!.falseAccept);
  });
  it('fiecare placă apare o singură dată în grafic', () => {
    const r = at(1, 0.1);
    expect(r.bins.reduce((a, b) => a + b.good, 0)).toBe(r.good);
    expect(r.good + r.bad).toBe(LIMIT_BOARDS);
    expect(r.bins.reduce((a, b) => a + b.bad, 0)).toBe(r.bad);
  });
  it('respinge limita zero și valorile lipsă', () => {
    expect(err(limits({ guard: 0, noise: 0 }))).toContain('mai mari decât zero');
    expect(err(limits({ guard: 1, noise: NaN }))).toContain('Completează');
  });
});

describe('sistem de măsurare', () => {
  it('citirile au exact bias-ul și împrăștierea cerute', () => {
    const r = val(gage({ bias: 0.01, spread: 0.01 }));
    expect(r.bias).toBeCloseTo(0.01, 10);
    expect(r.s).toBeCloseTo(0.01, 10);
    // Calcul de mână: Cg = 0,2×0,5/(6×0,01); Cgk = (0,1×0,5−0,01)/(3×0,01).
    expect(r.cg).toBeCloseTo(0.1 / 0.06, 9);
    expect(r.cgk).toBeCloseTo(0.04 / 0.03, 9);
  });
  it('bias-ul schimbă doar Cgk, la fel în ambele sensuri; fără bias sunt egali', () => {
    const [zero, plus, minus] = [0, 0.02, -0.02].map((bias) => val(gage({ bias, spread: 0.01 })));
    expect(plus!.cg).toBeCloseTo(zero!.cg, 9);
    expect(plus!.cgk).toBeLessThan(zero!.cgk);
    expect(minus!.cgk).toBeCloseTo(plus!.cgk, 9);
    expect(zero!.cgk).toBeCloseTo(zero!.cg, 9);
  });
  it('împrăștiere zero, negativă sau lipsă', () => {
    expect(err(gage({ bias: 0, spread: 0 }))).toContain('împrăștierea este zero');
    expect(err(gage({ bias: 0, spread: -1 }))).toContain('negativă');
    expect(err(gage({ bias: NaN, spread: 1 }))).toContain('Completează');
  });
});
