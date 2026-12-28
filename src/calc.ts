/** Calculele din spatele calculatoarelor. Formulele au sursa în afirmațiile afișate lângă rezultat. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Acceptă „5,01” și „5.01”. Întoarce null dacă textul nu este un număr. */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  return /^[+-]?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null;
}

/** Câte o valoare pe rând. Rândurile goale se sar. */
export function parseList(text: string): Outcome<number[]> {
  const values: number[] = [];
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const n = parseNumber(line);
    if (n === null) return fail(`Rândul ${i + 1}: „${line.trim()}” nu este un număr.`);
    values.push(n);
  }
  return { ok: true, value: values };
}

export const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
/** Abaterea standard a unui eșantion, metoda n−1. */
export function stdev(v: number[]): number {
  const m = mean(v);
  return Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1));
}

export interface GageInput { values: number[]; reference: number; tolerance: number; K: number; L: number; Lk: number }
export interface GageResult { n: number; mean: number; s: number; bias: number; cg: number; cgk: number }

export const cg = (K: number, T: number, L: number, s: number): number => ((K / 100) * T) / (L * s);
export const cgk = (K: number, T: number, bias: number, L: number, s: number): number => ((K / 200) * T - Math.abs(bias)) / (L * s);

/** Studiu de tip 1: un operator, o piesă de referință. `L` este pentru Cg, `Lk` pentru Cgk. */
export function gageStudy({ values, reference, tolerance, K, L, Lk }: GageInput): Outcome<GageResult> {
  if (values.length < 2) return fail('Sunt necesare cel puțin 2 măsurători.');
  if (!(tolerance > 0)) return fail('Toleranța trebuie să fie mai mare decât zero.');
  if (!(K > 0 && L > 0 && Lk > 0)) return fail('K și L trebuie să fie mai mari decât zero.');
  const s = stdev(values);
  const m = mean(values);
  // Valori identice pot da o abatere de ordinul 1e-16, doar din rotunjire.
  if (s <= 1e-12 * Math.max(1, Math.abs(m))) return fail('Toate valorile sunt identice: împrăștierea este zero și Cg nu se poate calcula.');
  const bias = m - reference;
  return { ok: true, value: { n: values.length, mean: m, s, bias, cg: cg(K, tolerance, L, s), cgk: cgk(K, tolerance, bias, Lk, s) } };
}

export interface DayRow { run: string; average: number; sd: number }
export interface NestedResult { s1: number; s2: number; days: number; runs: { run: string; s2: number }[] }

/** Câte un rând pe zi: seria; media zilei; abaterea standard a zilei. */
export function parseDays(text: string): Outcome<DayRow[]> {
  const rows: DayRow[] = [];
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const [run, a, s, ...rest] = line.split(';').map((x) => x.trim());
    const average = parseNumber(a ?? '');
    const sd = parseNumber(s ?? '');
    if (!run || average === null || sd === null || sd < 0 || rest.length) return fail(`Rândul ${i + 1}: scrie seria; media zilei; abaterea standard.`);
    rows.push({ run, average, sd });
  }
  return { ok: true, value: rows };
}

/** Repetabilitate și reproductibilitate de la o zi la alta, după NIST (mpc441 și mpc442). `J` = repetări pe zi. */
export function nestedStudy(rows: DayRow[], J: number): Outcome<NestedResult> {
  if (!Number.isInteger(J) || J < 2) return fail('Repetările pe zi trebuie să fie un număr întreg, cel puțin 2.');
  const byRun = new Map<string, DayRow[]>();
  for (const r of rows) byRun.set(r.run, [...(byRun.get(r.run) ?? []), r]);
  if (byRun.size === 0) return fail('Scrie cel puțin o serie cu 2 zile.');
  if ([...byRun.values()].some((r) => r.length < 2)) return fail('Fiecare serie are nevoie de cel puțin 2 zile.');
  // Toate zilele au J−1 grade de libertate, deci media ponderată a varianțelor este media simplă.
  const s1 = Math.sqrt(mean(rows.map((r) => r.sd ** 2)));
  const runs = [...byRun].map(([run, r]) => ({ run, s2: stdev(r.map((x) => x.average)), df: r.length - 1 }));
  const s2 = Math.sqrt(runs.reduce((a, r) => a + r.df * r.s2 ** 2, 0) / runs.reduce((a, r) => a + r.df, 0));
  // O varianță negativă înseamnă, la NIST, componentă zero.
  const days = Math.sqrt(Math.max(0, s2 ** 2 - s1 ** 2 / J));
  return { ok: true, value: { s1, s2, days, runs: runs.map(({ run, s2: s }) => ({ run, s2: s })) } };
}
