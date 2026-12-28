// Spune ce pagini-sursă s-au schimbat sau au dispărut de la ultima descărcare. Nu modifică niciun fișier.
//   npm run check-sources                toate sursele folosite
//   npm run check-sources -- LIEC ESDA   doar unele
// La o pagină schimbată caută din nou citatele ei. Codul de ieșire este 0 doar dacă toate au putut fi verificate și niciuna nu s-a schimbat.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { normalize } from '../src/content/text-match.ts';
import { Gone, MIN_WORDS, Refused, archiveToTexts, countWords, download, perHost, toText } from './download.mjs';

const prints = JSON.parse(readFileSync('content/source-fingerprints.json', 'utf8'));
const claims = readdirSync('content/claims').filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`content/claims/${f}`, 'utf8')));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !prints[id]);
if (unknown.length) { console.error(`Surse necunoscute: ${unknown.join(', ')}`); process.exit(2); }

const out = { same: 0, changed: [], gone: [], refused: [], failed: [], manual: [] };
const pages = Object.entries(prints).filter(([id]) => !wanted.length || wanted.includes(id))
  .flatMap(([id, list]) => [...Map.groupBy(list, (p) => p.url)].map(([url, parts]) => ({ id, url, parts })));

await perHost(pages, (p) => p.url, async ({ id, url, parts }) => {
  if (parts.some((p) => p.manual)) { out.manual.push(`${id}: ${url}`); return; }
  try {
    const { buffer, type } = await download(url);
    const texts = parts[0].part ? archiveToTexts(buffer, parts.map((p) => p.part)).map((t) => t.text) : [toText(buffer, type)];
    if (texts.some((t) => countWords(t) < MIN_WORDS)) throw new Refused('aproape fără text');
    if (texts.every((t, i) => createHash('sha256').update(t).digest('hex') === parts[i].sha256)) { out.same++; return; }
    const now = normalize(texts.join('\n\n'));
    const used = claims.filter((c) => c.sourceId === id && c.url.replace(/#.*$/, '') === url);
    const lost = used.filter((c) => !now.includes(normalize(c.quote))).map((c) => c.id);
    out.changed.push(`${id}: ${url}\n    ${lost.length ? `CITATE DISPĂRUTE: ${lost.join(', ')}` : `toate cele ${used.length} citate sunt încă acolo`}`);
  } catch (e) {
    out[e instanceof Gone ? 'gone' : e instanceof Refused ? 'refused' : 'failed'].push(`${id}: ${e.message}${e.cause ? ` (${e.cause.message})` : ''} ${url}`);
  }
});

const show = (title, list) => { if (list.length) console.log(`\n${title}\n${list.sort().map((x) => `  ${x}`).join('\n')}`); };
console.log(`Pagini: ${pages.length}. Neschimbate: ${out.same}.`);
show('Schimbate. Rulează „npm run fetch-sources”, apoi „npm run verify”.', out.changed);
show('Dispărute. Afirmațiile lor au nevoie de altă sursă sau se șterg.', out.gone);
show('Refuză descărcarea. Verifică în browser.', out.refused);
show('Erori de rețea. Mai încearcă.', out.failed);
show('Salvate manual. Verifică în browser.', out.manual);
process.exit(out.same === pages.length ? 0 : 1);
