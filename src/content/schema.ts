import { z } from 'zod';
import { LAB_FILES } from './code.ts';
import { MAX_ACTIVITIES } from './limits.ts';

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
  /** Formula este imagine în sursă și nu a fost încă comparată de un om. */
  needsHumanCheck: z.boolean().optional(),
  /** Data la care proprietarul proiectului a comparat formula cu imaginea din sursă. Nu o completează Claude. */
  humanCheckedAt: date.optional(),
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
  // Cu `claimId`, rezultatul „{=}” este calculat de cod din `inputs`. Fără, sunt doar valori alese, fără calcul.
  z.strictObject({
    type: z.literal('example'),
    text,
    claimId: id.optional(),
    inputs: z.record(z.string().regex(/^[A-Za-z]\w*$/), z.number()).optional(),
    unit: z.string().optional(),
  }),
  z.strictObject({ type: z.literal('safety'), text }),
  // „La job”: legătura cu munca și întrebări pentru mentor. Nu afirmă nimic tehnic.
  z.strictObject({ type: z.literal('job'), text }),
  // Subiect fără sursă, din content/gaps.md. Se afișează „Fără sursă verificată”.
  z.strictObject({ type: z.literal('gap'), topic: text }),
  // Cod importat din lab/ (vezi src/content/code.ts); `region` este fragmentul marcat în fișier.
  z.strictObject({ type: z.literal('code'), file: z.enum(LAB_FILES), region: z.string().regex(/^\w+$/).optional() }),
  placeholder,
]);

const figureSchema = z.union([
  placeholder,
  z.strictObject({ type: z.literal('svg'), src: z.string().regex(/^\/figures\/[\w.-]+\.svg$/), alt: text, claimIds: z.array(id).min(1) }),
]);

const blocks = z.array(blockSchema).min(1);

export const cardSchema = z.discriminatedUnion('kind', [
  z.strictObject({ id, kind: z.literal('learn'), title: text, teaser: blocks, figure: figureSchema.optional(), more: blocks.optional() }),
  // Fără `more`: siguranța se vede mereu întreagă.
  z.strictObject({ id, kind: z.literal('safety'), title: text, body: blocks }),
  z.strictObject({ id, kind: z.literal('exercise'), title: text, prompt: text, solution: blocks,
    /** Un calculator din aplicație sau un fișier cu date simulate. */
    link: z.strictObject({ href: z.string().regex(/^(#\/calculator\/\w+|\/date\/[\w-]+\.csv)$/), label: text }).optional(),
  }),
  z.strictObject({
    id,
    kind: z.literal('question'),
    prompt: text,
    options: z.array(text).min(2).max(5),
    answer: z.int().nonnegative(),
    explanation: blocks,
    /** De ce ar putea fi ambiguă. Cât timp există, întrebarea nu intră în testul pe modul, iar lecția nu se publică. */
    doubt: text.optional(),
  }),
]);

export const lessonSchema = z.strictObject({
  id: lessonId,
  status: z.enum(['draft', 'published']),
  /** Continuă „La final vei ști”. */
  goal: text.optional(),
  cards: z.array(cardSchema).min(1),
});

export const modulesSchema = z.array(
  z.strictObject({
    id: z.int().positive(),
    title: text,
    lessons: z.array(z.strictObject({ id: lessonId, title: text })).min(1),
  }),
);

/** Un cartonaș este o afirmație cu o parte ascunsă: textul din `hide` sau, la `formula`, chiar formula. */
export const flashcardsSchema = z.array(z.discriminatedUnion('kind', [
  z.strictObject({ claimId: id, kind: z.literal('formula') }),
  z.strictObject({ claimId: id, kind: z.enum(['value', 'term']), hide: text }),
]));


const refs = z.array(lessonId);
/** „Primele 90 de zile”: harta competențelor, propunerea de plan și întrebările pentru mentor. Fără afirmații tehnice. */
export const planSchema = z.strictObject({
  competencies: z.array(z.strictObject({ id, title: text, lessons: refs, gaps: z.array(text) })).min(1),
  stages: z.array(z.strictObject({ title: text, activities: z.array(text).min(1).max(MAX_ACTIVITIES) })).length(3),
  questions: z.array(z.strictObject({ text: text.regex(/\?$/), lessons: refs })).min(1),
});

export const glossarySchema = z.array(z.strictObject({ en: text, ro: text, claimId: id }));

export type Claim = z.infer<typeof claimSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Block = z.infer<typeof blockSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Question = Extract<Card, { kind: 'question' }>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Module = z.infer<typeof modulesSchema>[number];
export type Plan = z.infer<typeof planSchema>;
export type Flashcard = z.infer<typeof flashcardsSchema>[number];
export type GlossaryEntry = z.infer<typeof glossarySchema>[number];

export interface Content {
  modules: Module[];
  lessons: Lesson[];
  claims: Claim[];
  sources: Source[];
  glossary: GlossaryEntry[];
  flashcards?: Flashcard[];
  plan?: Plan;
  /** Fișierele din lab/, doar la validare; în aplicație vin din index.ts. */
  lab?: Record<string, string>;
}
