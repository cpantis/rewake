import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

export const tidy = (t) => t.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
export const countWords = (t) => t.split(/\s+/).filter(Boolean).length;

export function htmlToText(buffer, contentType) {
  const { document } = new JSDOM(buffer, { contentType: contentType || 'text/html', virtualConsole: new VirtualConsole() }).window;
  document.querySelectorAll('script, style, noscript, template, svg, iframe').forEach((e) => e.remove());
  document.querySelectorAll('br, hr').forEach((e) => e.replaceWith('\n'));
  document.querySelectorAll('td, th').forEach((e) => e.append(' '));
  document.querySelectorAll('p, div, li, tr, dt, dd, h1, h2, h3, h4, h5, h6, pre, blockquote, section, article, table, ul, ol, dl, option')
    .forEach((e) => { e.prepend('\n'); e.append('\n'); });
  return tidy(document.body?.textContent ?? '');
}

/** Ieșirea pdftotext, cu „[[pagina N]]” înaintea fiecărei pagini. */
export const pagesToText = (raw) => raw
  .split('\f')
  // Păstrează cratima de la capătul rândului: „in-” + „tolerance” trebuie să rămână „in-tolerance”.
  // Un cuvânt despărțit în silabe rămâne și el cu cratimă, deci nu poate produce un citat fals.
  .map((p, i) => [i + 1, tidy(p).replace(/(\w-)\n(?=\w)/g, '$1')])
  .filter(([, p]) => p)
  .map(([n, p]) => `[[pagina ${n}]]\n${p}`)
  .join('\n\n');

export function pdfToText(buffer) {
  const dir = mkdtempSync(join(tmpdir(), 'rewake-pdf-'));
  try {
    const file = join(dir, 'in.pdf');
    writeFileSync(file, buffer);
    // Fără -layout, pdftotext șterge singur cratimele de la capătul rândului.
    return pagesToText(execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', file, '-'], { maxBuffer: 1 << 28 }).toString('utf8'));
  } finally { rmSync(dir, { recursive: true }); }
}
