import { expect, it } from 'vitest';
import { PARTS, POINTS, SUPPLY, suspects, voltages } from '../src/fault-model.ts';

const all = PARTS.map((_, i) => i);

it('placa bună: 12 V împărțiți pe 100 Ω și 200 Ω dau 4 V și 8 V', () => {
  voltages(null).forEach((v, i) => expect(v).toBeCloseTo([12, 12, 8, 0][i]!, 9));
});
it('KVL: căderile de pe buclă adună tensiunea sursei, cu orice defect', () => {
  for (const open of [null, ...all]) {
    const nodes = [SUPPLY, ...voltages(open), 0];
    expect(nodes.slice(1).reduce((sum, v, i) => sum + nodes[i]! - v, 0)).toBeCloseTo(SUPPLY, 9);
  }
});
it('toată tensiunea apare pe piesa întreruptă', () => {
  for (const open of all) {
    const nodes = [SUPPLY, ...voltages(open), 0];
    expect(all.map((i) => nodes[i]! - nodes[i + 1]!)).toEqual(all.map((i) => (i === open ? SUPPLY : 0)));
  }
});
it('fără măsurători, toate piesele sunt suspecte; cu toate punctele, rămâne doar defectul', () => {
  for (const open of all) {
    expect(suspects(open, new Set())).toEqual(all);
    expect(suspects(open, new Set(POINTS.map((_, i) => i)))).toEqual([open]);
  }
});
it('o măsurare la mijloc taie zona suspectă, iar defectul real rămâne mereu în ea', () => {
  expect(suspects(1, new Set([1]))).toEqual([0, 1]);
  expect(suspects(3, new Set([1]))).toEqual([2, 3, 4]);
  for (const open of all) for (let p = 0; p < POINTS.length; p++) expect(suspects(open, new Set([p]))).toContain(open);
});
