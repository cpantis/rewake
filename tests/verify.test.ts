import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RECEIPT, checkReceipt, contentHash } from '../src/content/receipt.ts';
import { numbersNotInQuote } from '../src/content/text-match.ts';
import { PROJECT_SAFETY, verifyContent, type VerifyContext } from '../src/content/verify.ts';
import { exampleText } from '../src/formulas.ts';

// Texte de sursă fictive, doar pentru test.
const PAGE = 'https://example.org/gage';
const PDF = 'https://example.org/doc.pdf';
const PAGES: Record<string, string> = {
  [PAGE]: 'Intro.\n\nA Cgk value of 1.33 is a common\nbenchmark value to denote a “capable” gage – one that is precise. Widgets obey the rule: Y = A / B in all cases.',
  [PDF]: '[[pagina 1]]\nCover page of the document\n\n[[pagina 2]]\nTest pads need a diameter of 0.6 mm or larger',
};
const source = (id: string, status: string) => ({ id, title: 't', author: 'a', url: 'https://example.org', accessedAt: '2026-12-28', license: '-', topics: [], status, reason: '-' });
const good = {
  id: 'cgk', text: 'Un Cgk de 1,33 este un prag uzual.', sourceId: 'S', url: PAGE, section: 'Cgk',
  quote: 'A Cgk value of 1.33 is a common benchmark value to denote a "capable" gage - one', checkedAt: '2026-12-28',
};
const formula = { ...good, id: 'f', text: 'Y se obține împărțind A la B.', quote: 'Widgets obey the rule: Y = A / B', formula: 'Y = A / B' };
const ctx = (extra: Partial<VerifyContext> = {}): VerifyContext => ({ pageText: (id, url) => (id === 'S' ? (PAGES[url] ?? null) : null), formulas: {}, cases: {}, ...extra });
const withFormula = ctx({
  formulas: { f: { params: ['A', 'B'], compute: ({ A, B }) => A! / B! } },
  cases: { f: [{ inputs: { A: 6, B: 2 }, expected: 3 }, { inputs: { A: 1, B: 4 }, expected: 0.25 }, { inputs: { A: 1, B: 0 }, expected: Infinity, limit: true }] },
});
const P = { type: 'placeholder' };
const question = (extra = {}) => ({ id: 'q', kind: 'question', prompt: 'Î', options: ['a', 'b'], answer: 0, explanation: [P], ...extra });
const content = (claims: unknown[], cards: unknown[] = [question()], status = 'draft', lesson = {}) => ({
  modules: [{ id: 1, title: 'M', lessons: [{ id: '1.1', title: 'L' }] }],
  lessons: [{ id: '1.1', status, goal: 'ceva.', cards, ...lesson }], claims, sources: [source('S', 'acceptată'), source('NOU', 'propusă')], glossary: [],
});
const run = (claims: unknown[], cards?: unknown[], c = ctx(), status?: string) => verifyContent(content(claims, cards, status), c);
const rules = (r: ReturnType<typeof run>) => r.issues.map((i) => i.rule);

describe('dovada cerută în document', () => {
  it('ACCEPTĂ: „1,33” în română, „1.33” în sursă', () => expect(run([good])).toEqual({ complete: true, claims: 1, failed: 0, issues: [], warnings: [] }));
  it('RESPINGE: citat inventat', () => expect(rules(run([{ ...good, quote: 'A Cgk value of 1.33 is always enough' }]))).toEqual(['3 citat']));
  it('RESPINGE: număr schimbat', () => expect(rules(run([{ ...good, text: 'Un Cgk de 1,67 este un prag uzual.' }]))).toEqual(['5 numere']));
  it('RESPINGE: sursă neaprobată', () => expect(rules(run([{ ...good, sourceId: 'NOU' }]))).toContain('2 sursă'));
  it('RESPINGE: afirmație fără sursă', () => {
    const { sourceId: _, ...rest } = good;
    expect(run([rest])).toMatchObject({ complete: false, claims: 1, failed: 1, issues: [{ rule: '1 câmpuri', claimId: 'cgk' }] });
  });
});

describe('citatul', () => {
  it.each([
    ['un cuvânt schimbat', { quote: 'A Cgk value of 1.33 is a rare benchmark value' }, '3 citat'],
    ['altă literă mare', { quote: 'a cgk value of 1.33 is a common' }, '3 citat'],
    ['pagină care nu ține de sursă', { url: 'https://example.org/alta' }, '3 citat'],
    ['peste 25 de cuvinte', { quote: `${'cuvânt '.repeat(26)}` }, '4 lungime'],
    ['prea scurt', { quote: '1.33 is' }, '4 lungime'],
  ])('respinge: %s', (_n, change, rule) => expect(rules(run([{ ...good, ...change }]))).toContain(rule));

  const pdf = { ...good, text: 'Diametrul punctelor de test este de cel puțin 0,6 mm.', url: PDF, quote: 'Test pads need a diameter of 0.6 mm or larger', section: 'Test pads, pagina 2' };
  it('PDF: acceptă pagina corectă', () => expect(run([pdf]).issues).toEqual([]));
  it('PDF: respinge pagina greșită', () => expect(run([{ ...pdf, section: 'pagina 1' }]).issues[0]!.message).toContain('pagina 2'));
});

describe('numere și unități', () => {
  it.each([
    ['între 10% și 30%', 'Between 10% and 30%', []],
    ['cel puțin 0,6 mm', '0.6 mm or larger', []],
    ['cel puțin 0,6 cm', '0.6 mm or larger', ['0,6 cm']],
    ['5 mA', '5 A flows', ['5 mA']],
    ['5 mA', '5 milliamps', []],
    ['1000 de plăci', '1,000 boards', []],
    ['două găuri', 'Two holes', []],
    ['trei găuri', 'Two holes', ['trei']],
    ['−20 de grade', '20 degrees', ['-20']],
    ['pașii D0–D8', 'steps D0 through D8', []],
    ['pasul D7', 'step D8', ['D7']],
    ['10', '100 items at 0.10', ['10']],
    ['5 mV', '5 MV', ['5 mV']],
    ['5 kHz', '5 kilohertz or 5 kHz', []],
    ['10', '100 items', ['10']],
    ['3 mΩ', '3 MΩ', ['3 mΩ']],
    ['sub 10', '10-30%', []],
  ])('„%s” față de „%s”', (ro, quote, bad) => expect(numbersNotInQuote(ro, [quote])).toEqual(bad));
});

describe('formule', () => {
  it('acceptă trei cazuri, dintre care unul limită', () => expect(run([formula], undefined, withFormula).issues).toEqual([]));
  it('respinge fără cod', () => expect(rules(run([formula]))).toEqual(['6 formulă']));
  it.each([
    ['două cazuri', withFormula.cases.f!.slice(1)],
    ['fără caz limită', withFormula.cases.f!.map(({ limit: _, ...c }) => c)],
    ['rezultat greșit', withFormula.cases.f!.map((c) => (c.limit ? c : { ...c, expected: 9 }))],
  ])('respinge: %s', (_n, cases) => expect(rules(run([formula], undefined, { ...withFormula, cases: { f: cases } }))).toEqual(['6 formulă']));
  it('formula care nu e text în sursă cere un om', () => {
    const image = { ...formula, formula: 'Y = A · B⁻¹' };
    expect(rules(run([image], undefined, withFormula))).toEqual(['6 formulă']);
    expect(run([{ ...image, needsHumanCheck: true }], undefined, withFormula)).toMatchObject({ issues: [], warnings: [{ where: 'f' }] });
    expect(run([{ ...image, humanCheckedAt: '2026-12-28' }], undefined, withFormula)).toMatchObject({ issues: [], warnings: [] });
  });
  it('o afirmație publicată nu poate aștepta un om', () => {
    const r = run([{ ...formula, needsHumanCheck: true }], [question({ explanation: [{ type: 'claim', claimId: 'f' }] })], withFormula, 'published');
    expect(rules(r)).toEqual(['8 verificare umană']);
  });
});

it('„50 Mil” din sursă este 50 mil, dar 5 MV nu este 5 mV', () => {
  expect(numbersNotInQuote('Cel puțin 50 mil (1,27 mm).', ['should be 50 Mil (1.27mm) or larger'])).toEqual([]);
  expect(numbersNotInQuote('5 mV', ['a signal of 5 MV'])).toEqual(['5 mV']);
});

describe('textul cardurilor', () => {
  const claimBlock = { type: 'claim', claimId: 'cgk' };
  const learn = (teaser: unknown[], extra = {}) => [{ id: 'k', kind: 'learn', title: 'Titlu', teaser, ...extra }, question()];
  const example = (extra = {}) => ({ type: 'example', text: 'Pentru A de {A} și B de {B}, Y este {=}.', claimId: 'f', inputs: { A: 1, B: 8 }, unit: 'V', ...extra });

  it('acceptă un card legat de o afirmație', () => expect(run([good], learn([claimBlock, { type: 'analogy', text: 'Ca un cântar.' }])).issues).toEqual([]));
  it('acceptă textele de siguranță ale proiectului', () => expect(run([], learn([{ type: 'safety', text: PROJECT_SAFETY[0] }])).issues).toEqual([]));
  it.each([
    ['doar analogie', learn([{ type: 'analogy', text: 'Ca un cântar.' }])],
    ['analogie cu număr', learn([claimBlock, { type: 'analogy', text: 'Ca o pantă de 30%.' }])],
    ['siguranță fără citat', learn([{ type: 'safety', text: 'Tensiunea mică este mereu sigură.' }])],
    ['număr străin în titlu', learn([claimBlock], { title: 'Pragul 1,67' })],
    ['număr străin în răspunsul corect', [question({ options: ['1,67', '1,33'], explanation: [claimBlock] })]],
    ['calcul scris de mână', learn([claimBlock, { type: 'example', text: '6 / 2 = 4' }])],
  ])('respinge: %s', (_n, cards) => expect(rules(run([good], cards))).toEqual(['7 text legat']));
  it('acceptă un număr greșit într-o variantă greșită', () => expect(run([good], [question({ options: ['1,33', '1,67'], explanation: [claimBlock] })]).issues).toEqual([]));

  it('un card poate spune doar că subiectul nu are sursă', () => expect(run([], [...learn([{ type: 'gap', topic: '8D' }]).slice(0, 1), question({ explanation: [{ type: 'placeholder' }] })]).issues).toEqual([]));
  it('„fără sursă” nu acoperă alte afirmații', () => expect(rules(run([good], learn([{ type: 'gap', topic: '8D' }, { type: 'analogy', text: 'Ca un cântar.' }])))).toEqual(['7 text legat']));
  it('exemplul este calculat de cod', () => {
    expect(run([good, formula], learn([claimBlock, example()]), withFormula).issues).toEqual([]);
    expect(exampleText(example() as never, withFormula.formulas)).toBe('Pentru A de 1 și B de 8, Y este 0,125 V.');
  });
  it.each([
    ['mărime lipsă', { inputs: { A: 1 } }],
    ['fără rezultat', { text: 'A este {A}, B este {B}.' }],
    ['rezultat infinit', { inputs: { A: 1, B: 0 } }],
    ['număr scris de mână', { text: 'A {A}, B {B}, deci {=}, adică 9.' }],
  ])('respinge exemplul: %s', (_n, change) => expect(rules(run([good, formula], learn([claimBlock, example(change)]), withFormula))).toEqual(['7 text legat']));
});

it('build-ul cere dovada și o respinge după orice schimbare', () => {
  const root = mkdtempSync(join(tmpdir(), 'rewake-receipt-'));
  try {
    for (const d of ['content', 'src', 'tests']) cpSync(d, join(root, d), { recursive: true });
    rmSync(join(root, RECEIPT), { force: true });
    expect(checkReceipt(root)).toContain('Lipsește');
    writeFileSync(join(root, RECEIPT), JSON.stringify({ contentHash: contentHash(root) }));
    expect(checkReceipt(root)).toBeNull();
    writeFileSync(join(root, 'content/lessons/1.1.json'), '{}');
    expect(checkReceipt(root)).toContain('s-a schimbat');
  } finally { rmSync(root, { recursive: true }); }
});

describe('exerciții, „La job” și „La final vei ști”', () => {
  const claim = { type: 'claim', claimId: 'cgk' };
  const exercise = (extra = {}) => ({ id: 'e', kind: 'exercise', title: 'T', prompt: 'Cerință.', solution: [claim], ...extra });
  const q = question({ explanation: [claim] });
  it('acceptă un exercițiu cu rezolvare din sursă', () => expect(run([good], [exercise(), q]).issues).toEqual([]));
  it('respinge o rezolvare fără afirmație', () => expect(rules(run([good], [exercise({ solution: [{ type: 'job', text: 'Întreabă mentorul.' }] }), q]))).not.toEqual([]));
  it('respinge un număr fără sursă în cerință', () => expect(rules(run([good], [exercise({ prompt: 'Folosește 7 V.' }), q]))).toEqual(['7 text legat']));
  it('respinge numere în „La job”', () => expect(rules(run([good], [question({ explanation: [claim, { type: 'job', text: 'Standul are 48 V.' }] })]))).not.toEqual([]));
  it('respinge siguranță ascunsă în rezolvare', () => expect(rules(run([good], [exercise({ solution: [claim, { type: 'safety', text: PROJECT_SAFETY[0]! }] }), q]))).toContain('structură'));
  it('respinge numere în „La final vei ști”', () => expect(rules(verifyContent(content([good], [q], 'draft', { goal: 'de ce 5 V.' }), ctx()))).toEqual(['7 text legat']));
  it('o lecție publicată are „La final vei ști”', () => expect(rules(verifyContent(content([good], [q], 'published', { goal: undefined }), ctx()))).toEqual(['structură']));
});
