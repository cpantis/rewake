export interface FormulaCase {
  inputs: Record<string, number>;
  /** NaN sau Infinity sunt răspunsuri valide pentru cazuri limită, de exemplu împărțirea la zero. */
  expected: number;
  /** Caz limită: zero, împărțire la zero, valoare extremă. */
  limit?: true;
}

/** Cheia este id-ul afirmației. `npm run verify` le rulează: cel puțin trei, dintre care unul limită. */
export const formulaCases: Record<string, FormulaCase[]> = {
  '1.2-volt': [
    { inputs: { W: 1, Q: 1 }, expected: 1 },
    // Exemplul din sursă: bateria de 9 V dă 9 J pentru fiecare coulomb.
    { inputs: { W: 9, Q: 1 }, expected: 9 },
    { inputs: { W: 36, Q: 4 }, expected: 9 },
    { inputs: { W: 0, Q: 2 }, expected: 0, limit: true },
    { inputs: { W: 5, Q: 0 }, expected: Infinity, limit: true },
  ],
  '4.8-mult': [
    // Sursa: factorul 0,9 pune limita la 90% din toleranță.
    { inputs: { g: 0.9, L: 100 }, expected: 90 },
    { inputs: { g: 0.9, L: 0.25 }, expected: 0.225 },
    { inputs: { g: 1, L: 0.25 }, expected: 0.25, limit: true },
    { inputs: { g: 0, L: 0.25 }, expected: 0, limit: true },
  ],
  '4.10-ytp': [
    // Exemplul Minitab: 950 din 1000 înseamnă 95%.
    { inputs: { B: 950, N: 1000 }, expected: 95 },
    { inputs: { B: 700, N: 800 }, expected: 87.5 },
    { inputs: { B: 0, N: 10 }, expected: 0, limit: true },
    { inputs: { B: 0, N: 0 }, expected: NaN, limit: true },
  ],
  '4.10-produs': [
    // Exemplul Minitab: 0,95 × 0,84 × 0,88, rotunjit în sursă la 0,70.
    { inputs: { p1: 95, p2: 84, p3: 88 }, expected: 70.224 },
    { inputs: { p1: 50, p2: 50, p3: 100 }, expected: 25 },
    { inputs: { p1: 100, p2: 100, p3: 100 }, expected: 100, limit: true },
    { inputs: { p1: 95, p2: 0, p3: 88 }, expected: 0, limit: true },
  ],
  '4.12-takt': [
    { inputs: { T: 27000, n: 900 }, expected: 30 },
    { inputs: { T: 60, n: 4 }, expected: 15 },
    { inputs: { T: 0, n: 4 }, expected: 0, limit: true },
    { inputs: { T: 60, n: 0 }, expected: Infinity, limit: true },
  ],
  '5.3-cg': [
    // Sursa: la K = 20 și L = 6, Cg = 2 înseamnă că 20% din toleranță acoperă împrăștierea de două ori.
    { inputs: { K: 20, T: 60, L: 6, s: 1 }, expected: 2 },
    { inputs: { K: 20, T: 0.5, L: 6, s: 0.01 }, expected: 5 / 3 },
    { inputs: { K: 10, T: 0.5, L: 6, s: 0.01 }, expected: 5 / 6 },
    { inputs: { K: 20, T: 0.5, L: 6, s: 0 }, expected: Infinity, limit: true },
  ],
  '5.3-cgk': [
    // Fără bias și cu L pe jumătate, Cgk este egal cu Cg.
    { inputs: { K: 20, T: 60, m: 5, r: 5, L: 3, s: 1 }, expected: 2 },
    { inputs: { K: 20, T: 60, m: 8, r: 5, L: 3, s: 1 }, expected: 1 },
    { inputs: { K: 20, T: 60, m: 2, r: 5, L: 3, s: 1 }, expected: 1 },
    // Bias cât toată banda permisă: Cgk ajunge la zero.
    { inputs: { K: 20, T: 60, m: 11, r: 5, L: 3, s: 1 }, expected: 0, limit: true },
    { inputs: { K: 20, T: 60, m: 14, r: 5, L: 3, s: 1 }, expected: -1, limit: true },
  ],
  '5.4-s1': [
    { inputs: { SS: 9, nu: 4 }, expected: 1.5 },
    { inputs: { SS: 60, nu: 60 }, expected: 1 },
    { inputs: { SS: 0, nu: 5 }, expected: 0, limit: true },
    { inputs: { SS: 0, nu: 0 }, expected: NaN, limit: true },
  ],
  '5.4-varianta': [
    { inputs: { Vm: 4, Vt: 100 }, expected: 4 },
    { inputs: { Vm: 1, Vt: 8 }, expected: 12.5 },
    { inputs: { Vm: 0, Vt: 8 }, expected: 0, limit: true },
    { inputs: { Vm: 8, Vt: 8 }, expected: 100, limit: true },
  ],
  '5.8-rpn': [
    { inputs: { S: 9, O: 2, D: 4 }, expected: 72 },
    // Capetele scalei din sursă: de la 1 la 1000.
    { inputs: { S: 1, O: 1, D: 1 }, expected: 1, limit: true },
    { inputs: { S: 10, O: 10, D: 10 }, expected: 1000, limit: true },
  ],
  '5.11-cp': [
    // Tabelul NIST: lățimea de 6, 8 și 12 sigma dă 1,00, 1,33 și 2,00.
    { inputs: { Hi: 3, Lo: -3, s: 1 }, expected: 1 },
    { inputs: { Hi: 4, Lo: -4, s: 1 }, expected: 4 / 3 },
    { inputs: { Hi: 6, Lo: -6, s: 1 }, expected: 2 },
    { inputs: { Hi: 3, Lo: -3, s: 0 }, expected: Infinity, limit: true },
  ],
  '5.11-cpk': [
    { inputs: { Hi: 3, Lo: -3, m: 0, s: 1 }, expected: 1 },
    { inputs: { Hi: 6, Lo: -6, m: 3, s: 1 }, expected: 1 },
    { inputs: { Hi: 6, Lo: -6, m: -3, s: 1 }, expected: 1 },
    // Media este chiar pe limită.
    { inputs: { Hi: 6, Lo: -6, m: 6, s: 1 }, expected: 0, limit: true },
  ],
  '5.12-media': [
    // Exemplul din sursă: 30 împărțit la 6 este 5.
    { inputs: { S: 30, n: 6 }, expected: 5 },
    { inputs: { S: 1, n: 4 }, expected: 0.25 },
    { inputs: { S: 0, n: 0 }, expected: NaN, limit: true },
  ],
  '5.12-abatere': [
    { inputs: { SS: 8, n: 3 }, expected: 2 },
    { inputs: { SS: 9, n: 5 }, expected: 1.5 },
    { inputs: { SS: 0, n: 1 }, expected: NaN, limit: true },
  ],
};
