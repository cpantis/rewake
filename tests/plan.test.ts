import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadRawContent } from '../src/content/load-node.ts';
import type { Content } from '../src/content/schema.ts';
import { validateContent } from '../src/content/validate.ts';
import {
  TEMPLATES, checkAnswer, dailyCalculation, dayRandom, emptyPlan, eraseJournal, journalText, parsePlan, saveEntry, stagesOf, suggestLesson,
} from '../src/plan.ts';
import { addDays, emptyProgress, markSeen, recordAnswer } from '../src/progress.ts';

const D = '2026-12-28';
const root = join(import.meta.dirname, '..');
const c = loadRawContent(root) as unknown as Content;
const plan = c.plan!;
const parse = (v: unknown) => parsePlan(JSON.stringify(v), 3, 5);
const finish = (ids: string[]) => c.lessons.filter((l) => ids.includes(l.id)).flatMap((l) => l.cards)
  .reduce((p, k) => (k.kind === 'question' ? recordAnswer(p, k.id, true, D) : markSeen(p, k.id, D)), emptyProgress(D));

describe('conținutul planului', () => {
  it('fiecare competență are lecție sau un subiect din gaps.md', () => {
    const gaps = readFileSync(join(root, 'content/gaps.md'), 'utf8').split('\n').map((l) => l.replace(/^- /, ''));
    expect(plan.competencies).toHaveLength(13);
    for (const k of plan.competencies) for (const g of k.gaps) expect(gaps).toContain(g);
    const bad = structuredClone(c);
    bad.plan!.competencies[0]!.lessons = ['4.4'];
    bad.plan!.competencies[3]!.gaps = [];
    expect(validateContent(bad)).toEqual(['competența npi: nici lecție, nici „Fără sursă verificată”', 'planul trimite la lecția 4.4, care nu este scrisă']);
  });
  it('planul, întrebările și titlurile nu conțin valori tehnice', () => {
    expect(JSON.stringify([plan.stages.map((s) => s.activities), plan.questions.map((q) => q.text), plan.competencies.map((k) => k.title)])).not.toMatch(/\d/);
  });
});

describe('lecția propusă', () => {
  const next = (levels: Record<string, number>, p = emptyProgress(D)) => suggestLesson(plan, levels, c.lessons, p, c.flashcards!);
  it('începe cu siguranța, orice nivel ai ales', () => {
    expect(next({ pfmea: 0 })).toEqual({ lessonId: '1.1', why: 'siguranță' });
    expect(next({}, finish(['1.1']))?.lessonId).toBe('1.9');
  });
  it('apoi competența cu nivelul cel mai mic; „pot face singur” nu mai contează', () => {
    const p = finish(['1.1', '1.9']);
    expect(next({}, p)).toEqual({ lessonId: '1.2', why: 'ordine' });
    expect(next({ msa: 1, pfmea: 0, fct: 3 }, p)).toEqual({ lessonId: '5.8', why: 'competență', competency: 'pfmea' });
    expect(next({ fct: 3 }, p)?.why).toBe('ordine');
    expect(next({ npi: 0, msa: 2 }, p)?.lessonId).toBe('5.1');
    expect(next({ msa: 0 }, finish(['1.1', '1.9', '5.1']))?.lessonId).toBe('5.2');
  });
  it('la final, greșelile, apoi nimic', () => {
    const all = finish(c.lessons.map((l) => l.id));
    expect(next({ pfmea: 0 }, all)).toBeNull();
    expect(next({}, recordAnswer(all, '4.8-q-fail', false, D))).toEqual({ lessonId: '4.8', why: 'greșeli' });
  });
});

describe('datele salvate', () => {
  it('se pot exporta și importa', () => {
    const d = saveEntry({ ...emptyPlan(), levels: { msa: 2 }, stages: stagesOf(emptyPlan(), plan), asked: ['x'], draft: { learned: ' a ', unclear: '', ask: 'mentorul' } }, D);
    expect(d.journal).toEqual([{ date: D, learned: 'a', unclear: '', ask: 'mentorul' }]);
    expect(d.draft.learned).toBe('');
    expect(parse(d)).toEqual(d);
    expect(journalText(d.journal)).toBe('Rewake: jurnal de învățare\n\n28.12.2026\nCe am învățat: a\nPe cine întreb: mentorul\n');
  });
  it('o notă goală nu se salvează, iar ștergerea păstrează restul', () => {
    const d = { ...emptyPlan(), levels: { msa: 1 }, draft: { learned: '  ', unclear: '', ask: '' } };
    expect(saveEntry(d, D)).toBe(d);
    expect(eraseJournal({ ...d, journal: [{ date: D, learned: 'a', unclear: '', ask: '' }] })).toEqual({ ...emptyPlan(), levels: { msa: 1 } });
  });
  it.each([null, [], {}, { version: 1 }, { ...emptyPlan(), levels: { a: 4 } }, { ...emptyPlan(), stages: [[]] },
    { ...emptyPlan(), stages: [[], [], Array(6).fill({ text: 'a', done: false })] }, { ...emptyPlan(), journal: [{ date: 'ieri', learned: '', unclear: '', ask: '' }] },
    { ...emptyPlan(), draft: { learned: 'x'.repeat(2001), unclear: '', ask: '' } }])('respinge %j', (v) => expect(parse(v)).toBeNull());
});

describe('exercițiul zilei', () => {
  it('este același toată ziua și se schimbă în zilele următoare', () => {
    const read = new Set(TEMPLATES.map((t) => t.claimId.split('-')[0]!));
    const of = (n: number) => dailyCalculation(read, dayRandom(addDays(D, n)));
    expect(of(0)).toEqual(of(0));
    const month = Array.from({ length: 60 }, (_, i) => of(i));
    expect(new Set(month.map((m) => m.prompt)).size).toBeGreaterThan(40);
    expect(new Set(month.map((m) => m.claimId)).size).toBe(TEMPLATES.length);
    for (const m of month) expect(Number.isFinite(m.answer) && m.answer > 0).toBe(true);
  });
  it('fiecare tip dă rezultatul calculat separat', () => {
    const first = Object.fromEntries(TEMPLATES.map((t) => { const x = dailyCalculation(new Set([t.claimId.split('-')[0]!]), () => 0); return [x.claimId, x]; }));
    expect(first['1.3-curent']).toMatchObject({ answer: 30, unit: 'mA' });
    const byId = (id: string) => { const t = TEMPLATES.find((k) => k.claimId === id)!; const v = Object.fromEntries(Object.entries(t.values).map(([k, l]) => [k, l[0]!])); return t.inputs(v); };
    expect(byId('1.3-lege')).toEqual({ I: 0.005, R: 100 });
    expect(byId('1.3-rezistenta')).toEqual({ E: 3, I: 0.01 });
    expect(byId('1.7-formula')).toEqual({ E: 3, Rn: 100, Rt: 200 });
    expect(first['1.4-formula']!.answer).toBeCloseTo(0.06);
    expect(first['1.7-formula']!.answer).toBe(1.5);
    expect(first['1.8-invers']!.answer).toBe(1000);
    expect(first['4.10-ytp']!.answer).toBe(97);
    expect(first['5.11-cp']!.answer).toBeCloseTo(2);
    for (const t of TEMPLATES) for (const v of t.values.E ?? []) expect(v).toBeLessThanOrEqual(12);
    expect(Math.max(...TEMPLATES[1]!.values.mA!) * Math.max(...TEMPLATES[1]!.values.R!) / 1000).toBeLessThanOrEqual(12);
  });
  it('fără lecții citite rămâne la legea lui Ohm', () => expect(dailyCalculation(new Set(), dayRandom(D)).claimId).toBe('1.3-curent'));
  it('verifică răspunsul', () => {
    expect([checkAnswer('13,64', 13.6363), checkAnswer('13.6', 13.6363), checkAnswer('14', 13.6363), checkAnswer('', 1), checkAnswer('2 mA', 2), checkAnswer('-3', 3)]).toEqual([true, true, false, null, null, false]);
    // La procente, abaterea este de 0,1 puncte, nu 1% din valoare.
    expect([checkAnswer('97,1', 97, '%'), checkAnswer('97,9', 97, '%'), checkAnswer('96,1', 97, '%')]).toEqual([true, false, false]);
  });
});
