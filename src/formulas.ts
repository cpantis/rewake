import { cg, cgk } from './calc.ts';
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
  // Tensiunea E în V, curentul I în A, rezistența R în Ω, puterea în W.
  '1.3-lege': { params: ['I', 'R'], compute: ({ I, R }) => I! * R! },
  '1.3-curent': { params: ['E', 'R'], compute: ({ E, R }) => E! / R! },
  '1.3-rezistenta': { params: ['E', 'I'], compute: ({ E, I }) => E! / I! },
  '1.4-formula': { params: ['I', 'E'], compute: ({ I, E }) => I! * E! },
  '1.5-s-total': { params: ['R1', 'R2'], compute: ({ R1, R2 }) => R1! + R2! },
  '1.5-p-total': { params: ['R1', 'R2'], compute: ({ R1, R2 }) => 1 / (1 / R1! + 1 / R2!) },
  // I1, I2: curenții care intră în nod. Rezultatul: curentul care iese.
  '1.6-kcl': { params: ['I1', 'I2'], compute: ({ I1, I2 }) => I1! + I2! },
  // Rn: rezistorul măsurat; Rt: rezistența totală.
  '1.7-formula': { params: ['E', 'Rn', 'Rt'], compute: ({ E, Rn, Rt }) => (E! * Rn!) / Rt! },
  // T: perioada în secunde.
  '1.8-invers': { params: ['T'], compute: ({ T }) => 1 / T! },
  // V: valoarea de vârf a unei unde sinusoidale.
  '1.8-sinusrms': { params: ['V'], compute: ({ V }) => 0.707 * V! },
  '2.7-castig': { params: ['R1', 'R2'], compute: ({ R1, R2 }) => R2! / R1! + 1 },
  // Po: puterea de la ieșire; Pin: puterea de la intrare. Rezultat în procente.
  '2.9-eficienta': { params: ['Pin', 'Po'], compute: ({ Pin, Po }) => (100 * Po!) / Pin! },
  // V: tensiunea setată; I: limita de curent setată.
  '3.5-prag': { params: ['V', 'I'], compute: ({ V, I }) => V! / I! },
  // m: valoarea măsurată; ref: valoarea etalonului, folosită în locul valorii adevărate.
  '3.7-bias': { params: ['m', 'ref'], compute: ({ m, ref }) => m! - ref! },
  // g: factorul de guardband; L: toleranța față de nominal.
  '4.8-mult': { params: ['g', 'L'], compute: ({ g, L }) => g! * L! },
  // B: unități bune; N: unități intrate. Rezultat în procente.
  '4.10-ytp': { params: ['B', 'N'], compute: ({ B, N }) => (100 * B!) / N! },
  // Randamentele a trei pași, în procente.
  '4.10-produs': { params: ['p1', 'p2', 'p3'], compute: ({ p1, p2, p3 }) => (p1! * p2! * p3!) / 10_000 },
  // T: timpul disponibil; n: câte unități cere clientul în acel timp.
  '4.12-takt': { params: ['T', 'n'], compute: ({ T, n }) => T! / n! },
  // K: procent din toleranță; T: toleranța; L: numărul de abateri standard; s: abaterea standard.
  '5.3-cg': { params: ['K', 'T', 'L', 's'], compute: ({ K, T, L, s }) => cg(K!, T!, L!, s!) },
  // m: media măsurătorilor; r: valoarea de referință.
  '5.3-cgk': { params: ['K', 'T', 'm', 'r', 'L', 's'], compute: ({ K, T, m, r, L, s }) => cgk(K!, T!, m! - r!, L!, s!) },
  // SS: suma pătratelor; nu: gradele de libertate.
  '5.4-s1': { params: ['SS', 'nu'], compute: ({ SS, nu }) => Math.sqrt(SS! / nu!) },
  // Vm: varianța sistemului de măsurare; Vt: varianța totală. Rezultat în procente.
  '5.4-varianta': { params: ['Vm', 'Vt'], compute: ({ Vm, Vt }) => (100 * Vm!) / Vt! },
  '5.8-rpn': { params: ['S', 'O', 'D'], compute: ({ S, O, D }) => S! * O! * D! },
  // Hi: limita superioară (USL); Lo: limita inferioară (LSL); m: media; s: abaterea standard.
  '5.11-cp': { params: ['Hi', 'Lo', 's'], compute: ({ Hi, Lo, s }) => (Hi! - Lo!) / (6 * s!) },
  '5.11-cpk': { params: ['Hi', 'Lo', 'm', 's'], compute: ({ Hi, Lo, m, s }) => Math.min((Hi! - m!) / (3 * s!), (m! - Lo!) / (3 * s!)) },
  '5.12-media': { params: ['S', 'n'], compute: ({ S, n }) => S! / n! },
  // SS: suma pătratelor abaterilor față de medie.
  '5.12-abatere': { params: ['SS', 'n'], compute: ({ SS, n }) => Math.sqrt(SS! / (n! - 1)) },
};

const format = (n: number): string => new Intl.NumberFormat('ro-RO', { maximumSignificantDigits: 4, useGrouping: false }).format(n);

/** Formulele LaTeX din paginile NIST, ca text simplu. Afirmația păstrează forma din sursă. */
export const plainFormula = (f: string): string => f.includes('\\') || f.includes('_{') ? f
  .replace(/\s+/g, ' ')
  .replace(/\\mbox\{([^{}]*)\}/g, '$1').replace(/\\bar\{x\}/g, 'x\u0304').replace(/\{\\large s\}_1/g, 's1')
  .replace(/\\frac ?\{([^{}]*)\} ?\{([^{}]*)\}/g, '($1) / ($2)').replace(/\\nu\b/g, 'ν').replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
  .replace(/_\{([^{}]*)\}/g, '$1').replace(/\\min \\left\[ ?/g, 'min[').replace(/ ?\\right\]/g, ']').replace(/ - /g, ' − ') : f;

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
