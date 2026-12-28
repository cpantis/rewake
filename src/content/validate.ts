import { z } from 'zod';
import { codeRegion } from './code.ts';
import {
  claimSchema, glossarySchema, lessonSchema, modulesSchema, sourceSchema,
  type Block, type Card, type Content,
} from './schema.ts';

export const MAX_CARDS_WITHOUT_QUESTION = 4;

const contentSchema = z.strictObject({
  modules: modulesSchema,
  lessons: z.array(lessonSchema),
  claims: z.array(claimSchema),
  sources: z.array(sourceSchema),
  glossary: glossarySchema,
  lab: z.record(z.string(), z.string()).optional(),
});

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
}

export function cardBlocks(card: Card): Block[] {
  switch (card.kind) {
    case 'learn': return [...card.teaser, ...(card.more ?? [])];
    case 'safety': return card.body;
    case 'exercise': return card.solution;
    case 'question': return card.explanation;
  }
}

/** Întoarce lista problemelor; listă goală = conținut valid. */
export function validateContent(raw: unknown): string[] {
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  }
  const c: Content = parsed.data;
  const errors: string[] = [];

  const known = c.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const groups: [string, string[]][] = [
    ['modul', c.modules.map((m) => String(m.id))],
    ['lecție în modules.json', known],
    ['fișier de lecție', c.lessons.map((l) => l.id)],
    ['card', c.lessons.flatMap((l) => l.cards.map((k) => k.id))],
    ['afirmație', c.claims.map((k) => k.id)],
    ['sursă', c.sources.map((s) => s.id)],
  ];
  for (const [name, ids] of groups) for (const d of duplicates(ids)) errors.push(`${name} cu id dublat: ${d}`);

  for (const m of c.modules) {
    for (const l of m.lessons) if (!l.id.startsWith(`${m.id}.`)) errors.push(`lecția ${l.id} nu aparține modulului ${m.id}`);
  }

  const claims = new Set(c.claims.map((k) => k.id));
  const status = new Map(c.sources.map((s) => [s.id, s.status]));
  for (const k of c.claims) {
    const st = status.get(k.sourceId);
    if (!st) errors.push(`afirmația ${k.id}: sursa ${k.sourceId} nu există`);
    else if (st !== 'acceptată') errors.push(`afirmația ${k.id}: sursa ${k.sourceId} este ${st}, nu acceptată`);
  }
  for (const g of c.glossary) if (!claims.has(g.claimId)) errors.push(`glosar „${g.en}”: afirmația ${g.claimId} nu există`);

  for (const lesson of c.lessons) {
    if (!known.includes(lesson.id)) errors.push(`lecția ${lesson.id} nu apare în modules.json`);
    if (lesson.status === 'published' && !lesson.goal) errors.push(`lecția ${lesson.id}: lipsește „La final vei ști”`);
    let run = 0;
    for (const card of lesson.cards) {
      run = card.kind === 'question' ? 0 : run + 1;
      if (run === MAX_CARDS_WITHOUT_QUESTION + 1) {
        errors.push(`lecția ${lesson.id}: peste ${MAX_CARDS_WITHOUT_QUESTION} carduri fără întrebare, la ${card.id}`);
      }
      if (card.kind === 'question' && card.answer >= card.options.length) errors.push(`${card.id}: răspunsul corect nu există între variante`);
      if (card.kind === 'exercise' && card.solution.some((b) => b.type === 'safety')) errors.push(`${card.id}: avertisment de siguranță ascuns în rezolvare`);
      if (card.kind === 'learn' && card.more?.some((b) => b.type === 'safety')) errors.push(`${card.id}: avertisment de siguranță ascuns sub „Mai mult”`);
      for (const b of cardBlocks(card)) {
        if (b.type === 'claim' && !claims.has(b.claimId)) errors.push(`${card.id}: afirmația ${b.claimId} nu există`);
        if (b.type === 'code' && codeRegion(c.lab?.[b.file], b.region) === null) errors.push(`${card.id}: codul ${b.file}${b.region ? `, fragmentul „${b.region}”,` : ''} nu există în lab/`);
        if (b.type === 'placeholder' && lesson.status === 'published') errors.push(`${card.id}: lecție publicată cu text în lucru`);
      }
      if (card.kind === 'learn' && card.figure?.type === 'svg') {
        for (const k of card.figure.claimIds) if (!claims.has(k)) errors.push(`${card.id}: afirmația ${k} nu există`);
      }
      if (lesson.status === 'published' && card.kind === 'learn' && card.figure?.type === 'placeholder') errors.push(`${card.id}: lecție publicată cu schemă în lucru`);
    }
    if (run > 0) errors.push(`lecția ${lesson.id}: ultimul card trebuie să fie o întrebare`);
  }
  return errors;
}
