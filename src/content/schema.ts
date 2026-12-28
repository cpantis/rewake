import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9][a-z0-9.-]*$/);
const lessonId = z.string().regex(/^\d\.\d{1,2}$/);
const text = z.string().trim().min(1);
const date = z.iso.date();

/** Regula 2: o afirmație tehnică și dovada ei. */
export const claimSchema = z.strictObject({
  id,
  text,
  sourceId: text,
  url: z.url({ protocol: /^https?$/ }),
  section: text,
  quote: text,
  checkedAt: date,
  formula: text.optional(),
  needsHumanCheck: z.boolean().optional(),
});

export const sourceSchema = z.strictObject({
  id: text,
  title: text,
  author: text,
  url: z.url({ protocol: /^https?$/ }),
  accessedAt: date,
  license: text,
  topics: z.array(text),
  status: z.enum(['acceptată', 'propusă', 'respinsă', 'blocată']),
  reason: text,
});

const placeholder = z.strictObject({ type: z.literal('placeholder') });

/** Nu există bloc de text liber: tot ce se afișează are un tip care îi spune proveniența. */
export const blockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('claim'), claimId: id }),
  z.strictObject({ type: z.literal('analogy'), text }),
  z.strictObject({ type: z.literal('example'), text }),
  z.strictObject({ type: z.literal('safety'), text }),
  placeholder,
]);

const figureSchema = z.union([
  placeholder,
  z.strictObject({ type: z.literal('svg'), src: z.string().regex(/^\/figures\/[\w.-]+\.svg$/), alt: text }),
]);

const blocks = z.array(blockSchema).min(1);

export const cardSchema = z.discriminatedUnion('kind', [
  z.strictObject({ id, kind: z.literal('learn'), title: text, teaser: blocks, figure: figureSchema.optional(), more: blocks.optional() }),
  // Fără `more`: siguranța se vede mereu întreagă.
  z.strictObject({ id, kind: z.literal('safety'), title: text, body: blocks }),
  z.strictObject({
    id,
    kind: z.literal('question'),
    prompt: text,
    options: z.array(text).min(2).max(5),
    answer: z.int().nonnegative(),
    explanation: blocks,
  }),
]);

export const lessonSchema = z.strictObject({
  id: lessonId,
  status: z.enum(['draft', 'published']),
  cards: z.array(cardSchema).min(1),
});

export const modulesSchema = z.array(
  z.strictObject({
    id: z.int().positive(),
    title: text,
    lessons: z.array(z.strictObject({ id: lessonId, title: text })).min(1),
  }),
);

export const glossarySchema = z.array(z.strictObject({ en: text, ro: text, claimId: id }));

export type Claim = z.infer<typeof claimSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Block = z.infer<typeof blockSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Question = Extract<Card, { kind: 'question' }>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Module = z.infer<typeof modulesSchema>[number];
export type GlossaryEntry = z.infer<typeof glossarySchema>[number];

export interface Content {
  modules: Module[];
  lessons: Lesson[];
  claims: Claim[];
  sources: Source[];
  glossary: GlossaryEntry[];
}
