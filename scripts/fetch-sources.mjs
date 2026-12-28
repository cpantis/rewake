// Descarcă textul brut al surselor în sources-cache/ și îi notează amprenta în content/source-fingerprints.json.
//   npm run fetch-sources                toate sursele
//   npm run fetch-sources -- LIEC ESDA   doar unele
// O pagină care refuză descărcarea nu se ocolește: ajunge în content/blocked.md.
// O salvezi din browser ca sources-cache/manual/<ID>.html (sau .pdf, .txt) și rulezi din nou.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MIN_WORDS, Refused, archiveToTexts, countWords, download, perHost, toText } from './download.mjs';

const PAGES = 'content/source-pages.json';
const PRINTS = 'content/source-fingerprints.json';
const BLOCKED = 'content/blocked.md';
const CACHE = 'sources-cache';

const all = JSON.parse(readFileSync(PAGES, 'utf8'));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !all[id]);
if (unknown.length) { console.error(`Surse necunoscute: ${unknown.join(', ')}`); process.exit(2); }
const ids = wanted.length ? wanted : Object.keys(all);
const prints = existsSync(PRINTS) ? JSON.parse(readFileSync(PRINTS, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);

function manualFile(id, index) {
  for (const base of index === 0 ? [id, `${id}-1`] : [`${id}-${index + 1}`]) {
    for (const ext of ['html', 'htm', 'pdf', 'txt']) {
      const path = join(CACHE, 'manual', `${base}.${ext}`);
      if (existsSync(path)) return path;
    }
  }
  return null;
}

async function readPage(id, index, page) {
  const { url, files } = typeof page === 'string' ? { url: page } : page;
  const manual = manualFile(id, index);
  if (manual) return [{ url, manual: true, text: toText(readFileSync(manual), manual.endsWith('.txt') ? 'text/plain' : 'text/html; charset=utf-8') }];
  const { buffer, type } = await download(url);
  return files ? archiveToTexts(buffer, files).map((t) => ({ url, ...t })) : [{ url, text: toText(buffer, type) }];
}

const report = { ok: [], changed: [], refused: [], failed: [] };

async function fetchSource(id) {
  const parts = [];
  for (const [index, page] of all[id].entries()) {
    const url = typeof page === 'string' ? page : page.url;
    try {
      for (const part of await readPage(id, index, page)) {
        if (countWords(part.text) < MIN_WORDS) throw new Refused(`doar ${countWords(part.text)} cuvinte de text`);
        parts.push(part);
      }
    } catch (e) {
      // Un refuz al site-ului și o problemă de rețea de la noi nu sunt același lucru.
      report[e instanceof Refused ? 'refused' : 'failed'].push({ id, url, why: e instanceof Refused ? e.message : `${e.message}${e.cause ? ` (${e.cause.message})` : ''}` });
      return;
    }
  }
  const dir = resolve(CACHE, 'text', id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const previous = prints[id] ?? [];
  prints[id] = parts.map((p, i) => {
    const file = `${String(i + 1).padStart(2, '0')}.txt`;
    writeFileSync(join(dir, file), `${p.text}\n`);
    const entry = { file, url: p.url, ...(p.part && { part: p.part }), ...(p.manual && { manual: true }), sha256: createHash('sha256').update(p.text).digest('hex'), words: countWords(p.text) };
    const old = previous.find((o) => o.url === p.url && o.part === p.part);
    if (old && old.sha256 !== entry.sha256) report.changed.push({ id, url: p.url });
    return { ...entry, fetchedAt: old?.sha256 === entry.sha256 ? old.fetchedAt : today };
  });
  report.ok.push(`${id}: ${parts.length} fișiere, ${parts.reduce((n, p) => n + countWords(p.text), 0)} cuvinte`);
}

await perHost(ids, (id) => { const p = all[id][0]; return typeof p === 'string' ? p : p.url; }, fetchSource);

writeFileSync(PRINTS, `${JSON.stringify(Object.fromEntries(Object.keys(all).filter((id) => prints[id]).map((id) => [id, prints[id]])), null, 2)}\n`);

// Păstrează rândurile surselor care nu au fost cerute acum.
const kept = existsSync(BLOCKED) ? readFileSync(BLOCKED, 'utf8').split('\n').filter((l) => l.startsWith('- ') && !ids.includes(l.match(/^- \*\*(.+?)\*\*/)?.[1])) : [];
const rows = [...kept, ...report.refused.map((r) => `- **${r.id}** (${r.why}): ${r.url}`)].sort();
writeFileSync(BLOCKED, `# Pagini care refuză descărcarea

Generat de \`npm run fetch-sources\`. Deschide pagina în browser, salveaz-o ca
\`sources-cache/manual/<ID>.html\` (sau \`.pdf\`, \`.txt\`) și rulează din nou.

${rows.length ? rows.join('\n') : 'Nimic blocat.'}
`);

const show = (title, list) => { if (list.length) console.log(`\n${title}\n${list.map((x) => `  ${typeof x === 'string' ? x : `${x.id}: ${x.why ?? ''} ${x.url}`}`).join('\n')}`); };
show('Descărcate', report.ok.sort());
show('Schimbate față de ultima descărcare (recitește citatele)', report.changed);
show('Refuzate (vezi content/blocked.md)', report.refused);
show('Erori de rețea (mai încearcă)', report.failed);
process.exit(report.failed.length ? 1 : 0);
