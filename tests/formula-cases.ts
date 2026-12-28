export interface FormulaCase {
  inputs: Record<string, number>;
  /** NaN sau Infinity sunt răspunsuri valide pentru cazuri limită, de exemplu împărțirea la zero. */
  expected: number;
  /** Caz limită: zero, împărțire la zero, valoare extremă. */
  limit?: true;
}

/** Cheia este id-ul afirmației. `npm run verify` le rulează: cel puțin trei, dintre care unul limită. */
export const formulaCases: Record<string, FormulaCase[]> = {};
