import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LAB_FILES } from './code.ts';

const read = (p: string): unknown => JSON.parse(readFileSync(p, 'utf8'));
const readDir = (p: string): unknown[] => readdirSync(p).filter((f) => f.endsWith('.json')).sort().map((f) => read(join(p, f)));

/** Citește conținutul de pe disc, pentru build și teste. */
export function loadRawContent(root: string) {
  const dir = join(root, 'content');
  return {
    modules: read(join(dir, 'modules.json')),
    lessons: readDir(join(dir, 'lessons')),
    claims: readDir(join(dir, 'claims')).flat(),
    sources: read(join(dir, 'sources.json')),
    glossary: read(join(dir, 'glossary.json')),
    flashcards: read(join(dir, 'flashcards.json')),
    plan: read(join(dir, 'plan.json')),
    lab: Object.fromEntries(LAB_FILES.map((f) => [f, readFileSync(join(root, 'lab', f), 'utf8')])),
  };
}
