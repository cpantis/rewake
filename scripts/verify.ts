// Verifică fiecare afirmație pe textul brut din sources-cache/. Dacă totul trece, scrie dovada cerută de build.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRawContent } from '../src/content/load-node.ts';
import { RECEIPT, contentHash } from '../src/content/receipt.ts';
import { verifyContent, type Issue } from '../src/content/verify.ts';
import { formulas } from '../src/formulas.ts';
import { formulaCases } from '../tests/formula-cases.ts';

interface Print { file: string; url: string; sha256: string }
const root = process.cwd();
const prints = JSON.parse(readFileSync(join(root, 'content/source-fingerprints.json'), 'utf8')) as Record<string, Print[]>;
const cacheProblems = new Set<string>();

/** Textul paginii, doar dacă este exact cel cu amprenta notată. */
function pageText(sourceId: string, url: string): string | null {
  const wanted = url.replace(/#.*$/, '');
  const pages = (prints[sourceId] ?? []).filter((p) => p.url === wanted);
  if (pages.length === 0) return null;
  const texts: string[] = [];
  for (const p of pages) {
    const file = join(root, 'sources-cache/text', sourceId, p.file);
    if (!existsSync(file)) { cacheProblems.add(`${sourceId}: lipsește ${p.file}`); return null; }
    const text = readFileSync(file, 'utf8').replace(/\n$/, '');
    if (createHash('sha256').update(text).digest('hex') !== p.sha256) { cacheProblems.add(`${sourceId}: ${p.file} nu are amprenta notată`); return null; }
    texts.push(text);
  }
  return texts.join('\n\n');
}

const result = verifyContent(loadRawContent(root), { pageText, formulas, cases: formulaCases });

const show = (title: string, list: Issue[]): void => {
  if (list.length === 0) return;
  console.log(`\n${title}`);
  for (const [rule, items] of Map.groupBy(list, (i) => i.rule)) {
    console.log(`  Regula ${rule}`);
    for (const i of items) console.log(`    ${i.where}: ${i.message}`);
  }
};
console.log(result.complete
  ? `Afirmații: ${result.claims}. Trec: ${result.claims - result.failed}. Cad: ${result.failed}.`
  : `Afirmații: ${result.claims}. Cad: ${result.failed}. Restul nu au fost verificate: repară întâi câmpurile.`);
show('Probleme', result.issues);
show('Așteaptă un om (blochează publicarea lecției)', result.warnings);
if (cacheProblems.size) console.log(`\nTextul surselor nu este la zi. Rulează „npm run fetch-sources”.\n  ${[...cacheProblems].join('\n  ')}`);

const file = join(root, RECEIPT);
if (result.issues.length || cacheProblems.size) {
  rmSync(file, { force: true });
  console.log('\nRESPINS. Build-ul rămâne blocat.');
  process.exit(1);
}
const hash = contentHash(root);
const old = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { contentHash?: string; verifiedAt?: string }) : {};
const verifiedAt = new Date().toISOString().slice(0, 10);
if (old.contentHash !== hash || old.verifiedAt !== verifiedAt) {
  writeFileSync(file, `${JSON.stringify({ contentHash: hash, claims: result.claims, waitingForHuman: result.warnings.map((w) => w.where), verifiedAt }, null, 2)}\n`);
}
console.log('\nACCEPTAT. Dovada este în content/verify-report.json.');
