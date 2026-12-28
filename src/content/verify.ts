import type { FormulaCase } from '../../tests/formula-cases.ts';
import type { Formula } from '../formulas.ts';
import type { Block, Card, Claim, Content } from './schema.ts';
import { cardBlocks } from './blocks.ts';
import { normalize, numbersNotInQuote } from './text-match.ts';
import { validateContent } from './validate.ts';

export const MAX_QUOTE_WORDS = 25;
/** Un citat de unul-două cuvinte s-ar găsi în orice pagină și n-ar dovedi nimic. */
export const MIN_QUOTE_WORDS = 4;

/** Singurele texte de siguranță fără citat: regulile proiectului, din CLAUDE.md, Regula 4. Restul au nevoie de `claim`. */
export const PROJECT_SAFETY = [
  'La locul de muncă urmezi instruirea și procedurile angajatorului. Nu lucrezi pe un stand fără instruire și autorizare.',
  'Exercițiile practice folosesc doar baterii sau surse de cel mult 12 V, cu limitare de curent. Aceasta este o limită a proiectului.',
];

export interface VerifyContext {
  /** Textul brut al paginii, sau null dacă pagina nu este printre cele descărcate ale sursei. */
  pageText: (sourceId: string, url: string) => string | null;
  formulas: Record<string, Formula>;
  cases: Record<string, FormulaCase[]>;
}
export interface Issue { rule: string; where: string; claimId?: string; message: string }
/** `complete: false` înseamnă că o eroare de schemă a oprit verificarea; restul afirmațiilor nu au fost judecate. */
export interface Result { complete: boolean; claims: number; failed: number; issues: Issue[]; warnings: Issue[] }

/** Caută citatul; la PDF cere și pagina corectă în `section`. Întoarce problema sau null. */
function checkQuote(claim: Claim, page: string): string | null {
  const quote = normalize(claim.quote);
  const parts = page.split(/\[\[pagina (\d+)\]\]\n/);
  if (parts.length === 1) return normalize(page).includes(quote) ? null : 'citatul nu apare în textul brut al paginii';
  const on: string[] = [];
  for (let i = 1; i < parts.length; i += 2) if (normalize(parts[i + 1]!).includes(quote)) on.push(parts[i]!);
  if (on.length === 0) return 'citatul nu apare în textul brut al documentului';
  const stated = claim.section.match(/pagina (\d+)/)?.[1];
  return stated && on.includes(stated) ? null : `secțiunea trebuie să spună „pagina ${on.join('” sau „pagina ')}” (pagina din PDF)`;
}

function checkFormula(id: string, ctx: VerifyContext): string | null {
  const formula = Object.hasOwn(ctx.formulas, id) ? ctx.formulas[id] : undefined;
  if (!formula) return 'formula nu are cod în src/formulas.ts';
  const cases = (Object.hasOwn(ctx.cases, id) && ctx.cases[id]) || [];
  if (cases.length < 3) return `formula are ${cases.length} cazuri de test, minimum 3`;
  if (!cases.some((c) => c.limit)) return 'formula nu are un caz limită';
  for (const c of cases) {
    if (Object.keys(c.inputs).sort().join() !== [...formula.params].sort().join()) return `cazul ${JSON.stringify(c.inputs)} nu are exact mărimile ${formula.params.join(', ')}`;
    const got = formula.compute(c.inputs);
    const ok = Object.is(got, c.expected) || got === c.expected || Math.abs(got - c.expected) <= 1e-9 * Math.max(1, Math.abs(c.expected));
    if (!ok) return `cazul ${JSON.stringify(c.inputs)} dă ${got}, nu ${c.expected}`;
  }
  return null;
}

function checkExample(block: Extract<Block, { type: 'example' }>, ctx: VerifyContext): string | null {
  const used = [...block.text.matchAll(/\{(=|\w+)\}/g)].map((m) => m[1]!);
  if (!block.claimId) {
    if (used.length || block.inputs || block.unit) return 'exemplu cu valori de calculat, dar fără claimId';
    return /[=≈]/.test(block.text) ? 'exemplu cu un calcul scris de mână; folosește claimId, inputs și {=}' : null;
  }
  const formula = Object.hasOwn(ctx.formulas, block.claimId) ? ctx.formulas[block.claimId] : undefined;
  if (!formula) return `exemplul cere formula ${block.claimId}, care nu are cod`;
  const inputs = Object.keys(block.inputs ?? {});
  if ([...inputs].sort().join() !== [...formula.params].sort().join()) return `exemplul trebuie să aibă exact mărimile ${formula.params.join(', ')}`;
  if (!used.includes('=')) return 'exemplul nu afișează rezultatul calculat {=}';
  const missing = [...inputs.filter((i) => !used.includes(i)), ...used.filter((u) => u !== '=' && !inputs.includes(u))];
  if (missing.length) return `exemplul nu folosește corect: ${missing.join(', ')}`;
  if (/(?<!\p{L})\d/u.test(block.text.replace(/\{[^}]*\}/g, ''))) return 'exemplul are un număr scris de mână; pune-l în inputs';
  if (!Number.isFinite(formula.compute(block.inputs ?? {}))) return 'rezultatul exemplului nu este un număr finit';
  return null;
}

/** Tot textul liber al unui card trebuie să se sprijine pe afirmațiile lui. */
function checkCard(card: Card, claims: Map<string, Claim>, ctx: VerifyContext): string[] {
  const out: string[] = [];
  const blocks = cardBlocks(card);
  for (const b of blocks) {
    if (b.type === 'analogy' && numbersNotInQuote(b.text, []).length) out.push('analogie cu numere: numerele au nevoie de sursă');
    if (b.type === 'job' && numbersNotInQuote(b.text, []).length) out.push('„La job” cu numere: numerele au nevoie de sursă');
    if (b.type === 'safety' && !PROJECT_SAFETY.includes(b.text)) out.push('text de siguranță care nu este regulă a proiectului și nu are citat');
    if (b.type === 'example') { const e = checkExample(b, ctx); if (e) out.push(e); }
  }
  if (blocks.every((b) => b.type === 'placeholder' || b.type === 'safety')) return out;
  // Un card poate spune doar că un subiect nu are sursă. Atunci nu are voie să afirme nimic altceva.
  if (card.kind === 'learn' && !card.figure && blocks.some((b) => b.type === 'gap') && blocks.every((b) => b.type === 'gap' || b.type === 'job')) {
    if (numbersNotInQuote(card.title, blocks.flatMap((b) => (b.type === 'gap' ? [b.topic] : []))).length) out.push('titlul conține numere fără sursă');
    return out;
  }

  const ids = [
    ...blocks.flatMap((b) => (b.type === 'claim' ? [b.claimId] : [])),
    ...(card.kind === 'learn' && card.figure?.type === 'svg' ? card.figure.claimIds : []),
  ];
  const quotes = ids.flatMap((id) => claims.get(id)?.quote ?? []);
  if (!blocks.some((b) => b.type === 'claim')) out.push('niciun text al cardului nu este legat de o afirmație cu sursă');
  // Variantele greșite pot conține orice număr; titlul, întrebarea și răspunsul corect, nu.
  const free: [string, string | undefined][] = card.kind === 'question'
    ? [['întrebarea', card.prompt], ['răspunsul corect', card.options[card.answer]]]
    : [['titlul', card.title], ['cerința', card.kind === 'exercise' ? card.prompt : undefined], ['descrierea schemei', card.kind === 'learn' && card.figure?.type === 'svg' ? card.figure.alt : undefined]];
  for (const [name, text] of free) {
    const bad = text ? numbersNotInQuote(text, quotes) : [];
    if (bad.length) out.push(`${name} conține ${bad.join(', ')}, care nu apare în citatele cardului`);
  }
  return out;
}

/** Aplică regulile 1–8 din document. `raw` este conținutul nevalidat. */
export function verifyContent(raw: unknown, ctx: VerifyContext): Result {
  const structural = validateContent(raw);
  const rawClaims = (raw as { claims?: { id?: unknown }[] }).claims ?? [];
  const issues: Issue[] = structural.map((message) => {
    const at = message.match(/^claims\.(\d+)/)?.[1];
    const claimId = message.match(/^afirmația (\S+):/)?.[1] ?? (at !== undefined ? String(rawClaims[Number(at)]?.id ?? `nr. ${Number(at) + 1}`) : undefined);
    const rule = at !== undefined ? '1 câmpuri' : claimId ? '2 sursă' : 'structură';
    return { rule, where: claimId ?? 'conținut', ...(claimId && { claimId }), message };
  });
  const warnings: Issue[] = [];
  const done = (complete: boolean): Result => ({
    complete,
    claims: rawClaims.length,
    failed: new Set(issues.flatMap((i) => i.claimId ?? [])).size,
    issues, warnings,
  });
  // Fără schemă validă, celelalte reguli nu au pe ce rula.
  if (issues.some((i) => i.rule === '1 câmpuri') || structural.some((m) => /^[a-z]+(\.|:)/.test(m))) return done(false);

  const c = raw as Content;
  const claims = new Map(c.claims.map((k) => [k.id, k]));
  const published = new Set(c.lessons.filter((l) => l.status === 'published').flatMap((l) => l.cards.flatMap((card) => [
    ...cardBlocks(card).flatMap((b) => ('claimId' in b && b.claimId ? [b.claimId] : [])),
    ...(card.kind === 'learn' && card.figure?.type === 'svg' ? card.figure.claimIds : []),
  ])).concat(c.glossary.map((g) => g.claimId)));

  for (const k of c.claims) {
    const add = (rule: string, message: string): void => { issues.push({ rule, where: k.id, claimId: k.id, message }); };
    const page = ctx.pageText(k.sourceId, k.url);
    if (page === null) add('3 citat', `pagina nu este descărcată pentru ${k.sourceId}: ${k.url}`);
    else {
      const problem = checkQuote(k, page);
      if (problem) add('3 citat', problem);
    }
    const words = k.quote.trim().split(/\s+/).length;
    if (words > MAX_QUOTE_WORDS) add('4 lungime', `citatul are ${words} cuvinte, maximum ${MAX_QUOTE_WORDS}`);
    if (words < MIN_QUOTE_WORDS) add('4 lungime', `citatul are ${words} cuvinte, prea puține ca să dovedească ceva`);
    const bad = numbersNotInQuote(k.text, [k.quote]);
    if (bad.length) add('5 numere', `${bad.join(', ')} nu apare în citat`);
    if (k.formula) {
      const problem = checkFormula(k.id, ctx);
      if (problem) add('6 formulă', problem);
      const asText = page !== null && normalize(page).includes(normalize(k.formula));
      if (!asText && !k.needsHumanCheck && !k.humanCheckedAt) add('6 formulă', 'formula nu apare ca text în sursă; pune needsHumanCheck până o compară un om');
    }
    if (k.needsHumanCheck) {
      const issue = { rule: '8 verificare umană', where: k.id, claimId: k.id, message: 'așteaptă compararea cu imaginea din sursă' };
      (published.has(k.id) ? issues : warnings).push(issue);
    }
  }
  for (const l of c.lessons) {
    for (const card of l.cards) {
      if (card.kind === 'question' && card.doubt) (l.status === 'published' ? issues : warnings).push({ rule: '8 verificare umană', where: card.id, message: `întrebare posibil ambiguă: ${card.doubt}` });
    }
    if (l.goal && numbersNotInQuote(l.goal, []).length) issues.push({ rule: '7 text legat', where: `lecția ${l.id}`, message: '„La final vei ști” conține numere' });
    for (const card of l.cards) for (const message of checkCard(card, claims, ctx)) issues.push({ rule: '7 text legat', where: card.id, message });
  }
  for (const g of c.glossary) {
    const bad = numbersNotInQuote(g.ro, [claims.get(g.claimId)?.quote ?? '']);
    if (bad.length) issues.push({ rule: '5 numere', where: `glosar „${g.en}”`, message: `${bad.join(', ')} nu apare în citat` });
  }
  return done(true);
}
