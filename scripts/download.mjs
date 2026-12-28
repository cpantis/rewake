// Descărcarea și textul brut al unei pagini, folosite de fetch-sources și check-sources.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// jsdom înlocuiește dispatcher-ul global al lui fetch la încărcare și ar pierde setarea de proxy.
const DISPATCHER = Symbol.for('undici.globalDispatcher.1');
await fetch('data:,');
const dispatcher = globalThis[DISPATCHER];
export const { countWords, htmlToText, pdfToText, tidy } = await import('./extract-text.mjs');
if (dispatcher) globalThis[DISPATCHER] = dispatcher;

/** Sub atâtea cuvinte, răspunsul nu este documentul, ci o pagină de eroare sau un formular. */
export const MIN_WORDS = 60;

export class Refused extends Error {}
export class Gone extends Error {}

export function archiveToTexts(buffer, files) {
  const dir = mkdtempSync(join(tmpdir(), 'rewake-tar-'));
  try {
    const file = join(dir, 'in.tar.gz');
    writeFileSync(file, buffer);
    // Citește doar fișierele numite; nu despachetează și nu execută nimic.
    return files.map((name) => ({ part: name, text: execFileSync('tar', ['-xzOf', file, name], { maxBuffer: 1 << 26 }).toString('utf8') }));
  } finally { rmSync(dir, { recursive: true }); }
}

export function toText(buffer, contentType) {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return pdfToText(buffer);
  if (/^text\/(plain|markdown)/.test(contentType)) return tidy(buffer.toString('utf8'));
  return htmlToText(buffer, contentType);
}

export async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'rewake-fetch-sources', 'Accept-Language': 'en-US,en' }, signal: AbortSignal.timeout(45_000) });
      if ([401, 403, 429, 451].includes(res.status)) throw new Refused(`răspuns ${res.status}`);
      if ([404, 410].includes(res.status)) throw new Gone(`răspuns ${res.status}`);
      if (!res.ok) throw new Error(`răspuns ${res.status}`);
      return { buffer: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') ?? '' };
    } catch (e) {
      if (e instanceof Refused || e instanceof Gone || attempt === 3) throw e;
      await new Promise((ok) => setTimeout(ok, attempt * 1000));
    }
  }
}

/** Pe rând la același site, în paralel între site-uri. */
export async function perHost(items, urlOf, work) {
  const groups = Map.groupBy(items, (i) => new URL(urlOf(i)).hostname.replace(/^www\./, ''));
  await Promise.all([...groups.values()].map(async (g) => { for (const i of g) await work(i); }));
}
