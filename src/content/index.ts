import type { Claim, Content, Flashcard, GlossaryEntry, Lesson, Module, Plan, Source } from './schema.ts';
import { codeRegion } from './code.ts';
import modules from '../../content/modules.json';
import sources from '../../content/sources.json';
import glossary from '../../content/glossary.json';
import flashcards from '../../content/flashcards.json';
import plan from '../../content/plan.json';
import report from '../../content/verify-report.json';
import gapsText from '../../content/gaps.md?raw';

// Schema a fost verificată la build (vezi vite.config.ts), deci conversiile de tip sunt sigure.
const lessonFiles = import.meta.glob<Lesson>('../../content/lessons/*.json', { eager: true, import: 'default' });
const claimFiles = import.meta.glob<Claim[]>('../../content/claims/*.json', { eager: true, import: 'default' });

const labFiles = import.meta.glob<string>(['../../lab/*.py', '../../lab/*.yaml', '../../lab/PLACA-*.txt', '!../../lab/test_*.py'], { eager: true, query: '?raw', import: 'default' });

const order = (modules as Module[]).flatMap((m) => m.lessons.map((l) => l.id));

export const content: Content = {
  modules: modules as Module[],
  lessons: Object.values(lessonFiles).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
  claims: Object.values(claimFiles).flat(),
  sources: sources as Source[],
  glossary: glossary as GlossaryEntry[],
  flashcards: flashcards as Flashcard[],
  plan: plan as Plan,
};

/** Ziua în care toate citatele au fost găsite ultima oară în textul brut. */
export const verifiedAt: string = report.verifiedAt;

/** Fragmentul există: a fost verificat la build. */
export const labCode = (file: string, region?: string): string => codeRegion(labFiles[`../../lab/${file}`], region) ?? '';

export const gaps: string[] = gapsText.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());

export const lessonTitle = (id: string): string =>
  content.modules.flatMap((m) => m.lessons).find((l) => l.id === id)?.title ?? id;
