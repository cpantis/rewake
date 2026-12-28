import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LAB_FILES } from './code.ts';

export const RECEIPT = 'content/verify-report.json';

/** Tot ce influențează rezultatul verificării: conținutul, amprentele surselor, formulele și verificatorul însuși. */
const INPUTS = [
  'content/modules.json', 'content/lessons', 'content/claims', 'content/glossary.json', 'content/flashcards.json', 'content/plan.json', 'content/sources.json', 'content/source-fingerprints.json',
  'content/gaps.md', 'public/figures', 'public/date', 'src/formulas.ts', 'src/calc.ts', 'src/sample-data.ts', 'tests/formula-cases.ts',
  ...LAB_FILES.map((f) => `lab/${f}`), 'src/content/code.ts', 'src/content/blocks.ts', 'src/content/limits.ts', 'src/content/schema.ts', 'src/content/validate.ts', 'src/content/verify.ts', 'src/content/text-match.ts',
];

const list = (root: string, path: string): string[] => {
  const full = join(root, path);
  if (!existsSync(full)) return [];
  return statSync(full).isDirectory() ? readdirSync(full).filter((f) => !f.startsWith('.')).sort().flatMap((f) => list(root, `${path}/${f}`)) : [path];
};

export function contentHash(root: string): string {
  const hash = createHash('sha256');
  for (const path of INPUTS.flatMap((p) => list(root, p))) {
    // Sfârșitul de rând diferă între Windows și Linux; conținutul, nu.
    hash.update(`${path}\0${readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n')}\0`);
  }
  return hash.digest('hex');
}

/** Întoarce problema care oprește build-ul, sau null. */
export function checkReceipt(root: string): string | null {
  const file = join(root, RECEIPT);
  if (!existsSync(file)) return `Lipsește ${RECEIPT}. Rulează „npm run verify” și include fișierul în commit.`;
  const { contentHash: stored } = JSON.parse(readFileSync(file, 'utf8')) as { contentHash?: string };
  return stored === contentHash(root) ? null : 'Conținutul s-a schimbat după ultima verificare. Rulează „npm run verify” și include raportul în commit.';
}
