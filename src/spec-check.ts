import { parseNumber } from './calc.ts';

/** Foaia de lucru pentru specificația unei plăci fictive. Lista de verificare este a proiectului, nu un standard. */
export const SPEC_FIELDS = [
  { id: 'dut', label: 'Ce testezi', example: 'Placă fictivă: intrare 12 V, ieșire 5 V' },
  { id: 'measure', label: 'Ce măsori și unde', example: 'Tensiunea la ieșire, între TP_5V și TP_GND' },
  { id: 'conditions', label: 'În ce condiții', example: 'Alimentare 12 V cu limitare de curent; consumator de 0,1 A la ieșire' },
  { id: 'steps', label: 'Pașii, în ordine', example: '1. Pornești alimentarea. 2. Aștepți 1 s. 3. Măsori. 4. Oprești alimentarea.' },
  { id: 'unit', label: 'Unitatea', example: 'V' },
  { id: 'min', label: 'Limita minimă', example: '4,75' },
  { id: 'max', label: 'Limita maximă', example: '5,25' },
  { id: 'fail', label: 'Ce faci la FAIL', example: 'Notezi valoarea, pui placa deoparte și urmezi procedura de analiză' },
] as const;
export type SpecFieldId = (typeof SPEC_FIELDS)[number]['id'];
export type Spec = Record<SpecFieldId, string>;
export interface SpecItem { ok: boolean; text: string }

export function checkSpec(s: Spec): SpecItem[] {
  const filled = (id: SpecFieldId): boolean => s[id].trim().length > 0;
  const min = parseNumber(s.min);
  const max = parseNumber(s.max);
  return [
    { ok: filled('dut'), text: 'Spune ce placă testezi' },
    { ok: filled('measure'), text: 'Spune ce măsori și între ce puncte' },
    { ok: filled('conditions'), text: 'Spune condițiile: alimentarea și consumatorul' },
    { ok: filled('steps'), text: 'Are pașii în ordine' },
    { ok: filled('unit') && parseNumber(s.unit) === null, text: 'Are o unitate de măsură' },
    { ok: min !== null && max !== null, text: 'Are limite scrise ca numere' },
    { ok: min !== null && max !== null && min < max, text: 'Limita minimă este sub cea maximă' },
    { ok: filled('fail'), text: 'Spune ce urmează după FAIL' },
  ];
}
