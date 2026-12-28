import type { Block } from './content/schema.ts';

export interface Formula {
  /** Numele mărimilor, exact ca în `inputs` dintr-un exemplu. */
  params: string[];
  compute: (v: Record<string, number>) => number;
}

/** Cheia este id-ul afirmației care citează formula. Fiecare are cazuri de test în tests/formula-cases.ts. */
export const formulas: Record<string, Formula> = {
  // 1 volt = 1 joule pe 1 coulomb. W: energia în J, Q: sarcina în C.
  '1.2-volt': { params: ['W', 'Q'], compute: ({ W, Q }) => W! / Q! },
};

const format = (n: number): string => new Intl.NumberFormat('ro-RO', { maximumSignificantDigits: 4, useGrouping: false }).format(n);

/** Înlocuiește {nume} cu valorile alese și {=} cu rezultatul calculat. */
export function exampleText(block: Extract<Block, { type: 'example' }>, registry = formulas): string {
  const { claimId, inputs = {}, unit } = block;
  return block.text.replace(/\{(=|\w+)\}/g, (whole, key: string) => {
    if (key !== '=') return Object.hasOwn(inputs, key) ? format(inputs[key]!) : whole;
    const formula = claimId ? registry[claimId] : undefined;
    if (!formula) return whole;
    return `${format(formula.compute(inputs))}${unit ? ` ${unit}` : ''}`;
  });
}
