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
};
