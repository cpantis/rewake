/** Placa fictivă din exercițiul de depanare: o singură buclă, 12 V, cu cel mult o întrerupere. */
export const SUPPLY = 12;
/** Bucla, de la plusul la minusul sursei. Între piese sunt punctele de test. */
export const PARTS = [
  { name: 'Conectorul J1', ohms: 0 },
  { name: 'Siguranța F1', ohms: 0 },
  { name: 'Rezistorul R1', ohms: 100 },
  { name: 'Sarcina R2', ohms: 200 },
  { name: 'Firul de întoarcere', ohms: 0 },
] as const;
export const POINTS = PARTS.slice(1).map((_, i) => `TP${i + 1}`);

/**
 * Tensiunile din TP1–TP4 față de minusul sursei. `open` este indicele piesei întrerupte, null pentru o placă bună.
 * Cu bucla întreruptă nu trece curent, deci pe piesele întregi nu cade tensiune: toată apare pe întrerupere.
 */
export function voltages(open: number | null): number[] {
  if (open !== null) return POINTS.map((_, i) => (i < open ? SUPPLY : 0));
  const current = SUPPLY / PARTS.reduce((sum, p) => sum + p.ohms, 0);
  let v = SUPPLY;
  return POINTS.map((_, i) => (v -= current * PARTS[i]!.ohms));
}

/** Piesele care pot fi întrerupte, după punctele măsurate până acum. */
export function suspects(open: number, measured: ReadonlySet<number>): number[] {
  const seen = voltages(open);
  return PARTS.map((_, i) => i).filter((i) => {
    const v = voltages(i);
    return [...measured].every((p) => v[p] === seen[p]);
  });
}
