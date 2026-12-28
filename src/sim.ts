import { gageStudy, stdev, mean, type GageResult, type Outcome } from './calc.ts';
import { formulas } from './formulas.ts';

/** Modelele din spatele simulatoarelor. Formulele vin din src/formulas.ts; restul sunt ipoteze alese, afișate pe ecran. */
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const f = (id: string, v: Record<string, number>): number => formulas[id]!.compute(v);

/** Numere cu distribuție normală (media 0, abaterea 1). Același seed dă mereu aceleași numere. */
export function normals(seed: number): () => number {
  let a = seed;
  const u = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}

export interface CircuitInput { mode: 'serie' | 'paralel'; E: number; R1: number; R2: number }
export interface Part { E: number; I: number; P: number }
export interface CircuitResult { Rt: number; total: Part; parts: [Part, Part] }
/** Limita proiectului pentru exerciții, din CLAUDE.md, Regula 4. */
export const MAX_VOLTS = 12;

/** Sursă ideală, fire fără rezistență, rezistoare cu valoare constantă. */
export function circuit({ mode, E, R1, R2 }: CircuitInput): Outcome<CircuitResult> {
  if (![E, R1, R2].every(Number.isFinite)) return fail('Completează toate valorile.');
  if (E < 0 || E > MAX_VOLTS) return fail(`Tensiunea trebuie să fie între 0 și ${MAX_VOLTS} V, limita proiectului.`);
  if (R1 < 0 || R2 < 0) return fail('Rezistența nu poate fi negativă.');
  const part = (I: number, V: number): Part => ({ E: V, I, P: f('1.4-formula', { I, E: V }) });
  if (mode === 'serie') {
    const Rt = f('1.5-s-total', { R1, R2 });
    if (Rt === 0) return fail('Rezistența totală este zero: împărțire la zero, curentul nu se poate calcula.');
    const I = f('1.3-curent', { E, R: Rt });
    return { ok: true, value: { Rt, total: part(I, E), parts: [part(I, f('1.3-lege', { I, R: R1 })), part(I, f('1.3-lege', { I, R: R2 }))] } };
  }
  if (R1 === 0 || R2 === 0) return fail('O ramură are rezistența zero: împărțire la zero, curentul nu se poate calcula.');
  const parts: [Part, Part] = [part(f('1.3-curent', { E, R: R1 }), E), part(f('1.3-curent', { E, R: R2 }), E)];
  return { ok: true, value: { Rt: f('1.5-p-total', { R1, R2 }), total: part(parts[0].I + parts[1].I, E), parts } };
}

/** Placa fictivă: ieșire de 5 V, toleranță ±0,25 V. Volți. */
export const NOMINAL = 5;
export const TOL = 0.25;
/** Cât diferă plăcile între ele (abatere standard aleasă). Mare, ca să apară destule defecte. */
export const BOARD_SPREAD = 0.15;
export const MAX_RETESTS = 3;

const inside = (v: number, limit: number): boolean => Math.abs(v - NOMINAL) <= limit;
const badStand = (bias: number, noise: number): string | null =>
  ![bias, noise].every(Number.isFinite) ? 'Completează toate valorile.' : noise < 0 ? 'Împrăștierea nu poate fi negativă.' : null;

export interface FctInput { bias: number; noise: number; retests: number; count?: number }
export interface FctBoard { id: number; value: number; good: boolean; reads: number[]; pass: boolean }
export interface FctResult { boards: FctBoard[]; firstPass: number; firstYield: number; retests: number; finalPass: number; falseReject: number; falseAccept: number; savedByRetest: number }

/** Testează fiecare placă; una picată se retestează până trece sau până la limita de retestări. */
export function fct({ bias, noise, retests, count = 20 }: FctInput, seed = FCT_SEED): Outcome<FctResult> {
  const bad = badStand(bias, noise);
  if (bad) return fail(bad);
  if (!Number.isInteger(retests) || retests < 0 || retests > MAX_RETESTS) return fail(`Numărul de retestări este întreg, între 0 și ${MAX_RETESTS}.`);
  if (!Number.isInteger(count) || count < 1) return fail('Este nevoie de cel puțin o placă: altfel randamentul ar fi o împărțire la zero.');
  const z = normals(seed);
  const boards = Array.from({ length: count }, (_, i): FctBoard => {
    const value = NOMINAL + BOARD_SPREAD * z();
    // Zgomotul se trage mereu pentru toate testele posibile, ca aceleași plăci să rămână la orice setare.
    const all = Array.from({ length: 1 + MAX_RETESTS }, () => value + bias + noise * z()).slice(0, 1 + retests);
    const hit = all.findIndex((r) => inside(r, TOL));
    return { id: i + 1, value, good: inside(value, TOL), reads: hit < 0 ? all : all.slice(0, hit + 1), pass: hit >= 0 };
  });
  const n = (p: (b: FctBoard) => boolean): number => boards.filter(p).length;
  const firstPass = n((b) => b.pass && b.reads.length === 1);
  return { ok: true, value: {
    boards, firstPass, firstYield: f('4.10-ytp', { B: firstPass, N: count }),
    retests: boards.reduce((a, b) => a + b.reads.length - 1, 0), finalPass: n((b) => b.pass),
    falseReject: n((b) => b.good && !b.pass), falseAccept: n((b) => !b.good && b.pass), savedByRetest: n((b) => !b.good && b.pass && b.reads.length > 1),
  } };
}
/** Ales ca lotul de 20 de plăci să conțină cazurile discutate în lecții. */
export const FCT_SEED = 80;

export const LIMIT_BOARDS = 1000;
export const BIN = 0.05;
export interface Bin { from: number; good: number; bad: number }
export interface LimitsResult { limit: number; good: number; bad: number; falseReject: number; falseAccept: number; bins: Bin[] }

/** `guard`: cât din toleranță reprezintă limitele de test (1 = la fel). Stand fără bias, fără retestare. */
export function limits({ guard, noise }: { guard: number; noise: number }, seed = 8): Outcome<LimitsResult> {
  const bad = badStand(0, noise);
  if (bad) return fail(bad);
  if (!Number.isFinite(guard) || guard <= 0) return fail('Limitele de test trebuie să fie mai mari decât zero.');
  const limit = f('4.8-mult', { g: guard, L: TOL });
  const z = normals(seed);
  const [first, count] = [4.4, 24];
  const r: LimitsResult = { limit, good: 0, bad: 0, falseReject: 0, falseAccept: 0, bins: Array.from({ length: count }, (_, i) => ({ from: first + i * BIN, good: 0, bad: 0 })) };
  for (let i = 0; i < LIMIT_BOARDS; i++) {
    const value = NOMINAL + BOARD_SPREAD * z();
    const read = value + noise * z();
    const kind = inside(value, TOL) ? 'good' : 'bad';
    r[kind]++;
    if (kind === 'good' && !inside(read, limit)) r.falseReject++;
    if (kind === 'bad' && inside(read, limit)) r.falseAccept++;
    r.bins[Math.min(count - 1, Math.max(0, Math.floor((read - first) / BIN)))]![kind]++;
  }
  return { ok: true, value: r };
}

export const GAGE = { reference: NOMINAL, tolerance: 2 * TOL, K: 20, L: 6, Lk: 3, count: 25 };
/** 25 de măsurători pe un etalon, având exact bias-ul și împrăștierea cerute. */
export function gage({ bias, spread }: { bias: number; spread: number }, seed = 5): Outcome<GageResult & { values: number[] }> {
  const bad = badStand(bias, spread);
  if (bad) return fail(bad);
  const z = normals(seed);
  const raw = Array.from({ length: GAGE.count }, z);
  const [m, s] = [mean(raw), stdev(raw)];
  const values = raw.map((x) => GAGE.reference + bias + (spread * (x - m)) / s);
  const r = gageStudy({ ...GAGE, values });
  return r.ok ? { ok: true, value: { ...r.value, values } } : r;
}
