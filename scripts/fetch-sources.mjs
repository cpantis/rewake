// Descarcă textul brut al surselor în sources-cache/ și îi notează amprenta în content/source-fingerprints.json.
//   npm run fetch-sources                toate sursele
//   npm run fetch-sources -- LIEC ESDA   doar unele
// O pagină care refuză descărcarea nu se ocolește: ajunge în content/blocked.md.
// O salvezi din browser ca sources-cache/manual/<ID>.html (sau .pdf, .txt) și rulezi din nou.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// jsdom înlocuiește dispatcher-ul global al lui fetch la încărcare și ar pierde setarea de proxy.
const DISPATCHER = Symbol.for('undici.globalDispatcher.1');
await fetch('data:,');
const dispatcher = globalThis[DISPATCHER];
const { countWords, htmlToText, pdfToText, tidy } = await import('./extract-text.mjs');
if (dispatcher) globalThis[DISPATCHER] = dispatcher;

const PAGES = 'content/source-pages.json';
const PRINTS = 'content/source-fingerprints.json';
const BLOCKED = 'content/blocked.md';
const CACHE = 'sources-cache';
/** Sub atâtea cuvinte, răspunsul nu este documentul, ci o pagină de eroare sau un formular. */
const MIN_WORDS = 60;

const all = JSON.parse(readFileSync(PAGES, 'utf8'));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !all[id]);
if (unknown.length) { console.error(`Surse necunoscute: ${unknown.join(', ')}`); process.exit(2); }
const ids = wanted.length ? wanted : Object.keys(all);
const prints = existsSync(PRINTS) ? JSON.parse(readFileSync(PRINTS, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);

class Refused extends Error {}

function archiveToTexts(buffer, files) {
  const dir = mkdtempSync(join(tmpdir(), 'rewake-tar-'));
  try {
    const file = join(dir, 'in.tar.gz');
    writeFileSync(file, buffer);
    // Citește doar fișierele numite; nu despachetează și nu execută nimic.
    return files.map((name) => ({ part: name, text: execFileSync('tar', ['-xzOf', file, name], { maxBuffer: 1 << 26 }).toString('utf8') }));
  } finally { rmSync(dir, { recursive: true }); }
}

function toText(buffer, contentType) {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return pdfToText(buffer);
  if (/^text\/(plain|markdown)/.test(contentType)) return tidy(buffer.toString('utf8'));
  return htmlToText(buffer, contentType);
}

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'rewake-fetch-sources', 'Accept-Language': 'en-US,en' }, signal: AbortSignal.timeout(45_000) });
      if ([401, 403, 429, 451].includes(res.status)) throw new Refused(`răspuns ${res.status}`);
      if (!res.ok) throw new Error(`răspuns ${res.status}`);
      return { buffer: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') ?? '' };
    } catch (e) {
      if (e instanceof Refused || attempt === 3) throw e;
      await new Promise((ok) => setTimeout(ok, attempt * 1000));
    }
  }
}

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

// Pe rând la același site, în paralel între site-uri.
const byHost = Map.groupBy(ids, (id) => { const p = all[id][0]; return new URL(typeof p === 'string' ? p : p.url).hostname.replace(/^www\./, ''); });
await Promise.all([...byHost.values()].map(async (group) => { for (const id of group) await fetchSource(id); }));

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
