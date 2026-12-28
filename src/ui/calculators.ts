import { gageStudy, nestedStudy, parseDays, parseList, parseNumber, type Outcome } from '../calc.ts';
import { GAGE_SAMPLE, NIST_SAMPLE } from '../sample-data.ts';
import { SPEC_FIELDS, checkSpec, type Spec } from '../spec-check.ts';
import { h } from './dom.ts';
import { faultFinder } from './fault-finder.ts';

type ShowClaim = (claimId: string) => HTMLElement;
type Row = [label: string, value: string, main?: boolean];
interface Field { id: string; label: string; value: string }

const fmt = (n: number, digits = 4): string => new Intl.NumberFormat('ro-RO', { maximumSignificantDigits: digits, useGrouping: false }).format(n);

/** Un formular care recalculează la fiecare modificare. Datele de intrare rămân mereu vizibile. */
function form(data: { label: string; value: string; rows: number }, fields: Field[], compute: (data: string, v: Record<string, number>) => Outcome<Row[]>): HTMLElement {
  const area = h('textarea', { id: 'calc-data', rows: String(data.rows), inputmode: 'text', autocomplete: 'off', spellcheck: 'false' });
  area.value = data.value;
  const inputs = fields.map((f) => {
    const input = h('input', { id: `calc-${f.id}`, inputmode: 'decimal', autocomplete: 'off' });
    input.value = f.value;
    return input;
  });
  const out = h('div', { role: 'status' });
  const refresh = (): void => {
    const values: Record<string, number> = {};
    for (const [i, f] of fields.entries()) {
      const n = parseNumber(inputs[i]!.value);
      if (n === null) { out.replaceChildren(h('p', { class: 'error' }, `${f.label}: scrie un număr.`)); return; }
      values[f.id] = n;
    }
    const r = compute(area.value, values);
    out.replaceChildren(r.ok
      ? h('dl', { class: 'results' }, ...r.value.flatMap(([label, value, main]) => [h('dt', {}, label), h('dd', { class: main ? 'main' : undefined }, value)]))
      : h('p', { class: 'error' }, r.error));
  };
  const reset = h('button', { type: 'button', onclick: () => {
    area.value = data.value;
    fields.forEach((f, i) => { inputs[i]!.value = f.value; });
    refresh();
  } }, 'Pune la loc valorile inițiale');
  for (const el of [area, ...inputs]) el.addEventListener('input', refresh);
  refresh();
  return h('section', { class: 'panel calc' },
    h('h2', {}, 'Rezultat'), out,
    h('h2', {}, 'Date'),
    h('div', { class: 'fields' }, ...fields.map((f, i) => h('label', { for: `calc-${f.id}` }, h('span', {}, f.label), inputs[i]))),
    h('label', { for: 'calc-data', class: 'field' }, data.label), area, reset);
}

const panel = (title: string, ...children: HTMLElement[]): HTMLElement => h('section', { class: 'panel' }, h('h2', {}, title), ...children);

/** Nu se salvează nimic: textul dispare la ieșirea din ecran, ca să nu rămână date reale pe dispozitiv. */
function specSheet(): HTMLElement {
  const long = new Set(['conditions', 'steps', 'fail']);
  const inputs = SPEC_FIELDS.map((f) => long.has(f.id) ? h('textarea', { id: `spec-${f.id}`, rows: '3' }) : h('input', { id: `spec-${f.id}`, autocomplete: 'off' }));
  const list = h('ul', { class: 'plain checklist' });
  const score = h('p', { role: 'status', class: 'field' });
  const refresh = (): void => {
    const items = checkSpec(Object.fromEntries(SPEC_FIELDS.map((f, i) => [f.id, inputs[i]!.value])) as Spec);
    list.replaceChildren(...items.map((i) => h('li', { class: i.ok ? 'ok' : undefined }, h('strong', {}, i.ok ? 'Da. ' : 'Lipsește. '), i.text)));
    score.textContent = `${items.filter((i) => i.ok).length} din ${items.length} puncte`;
  };
  inputs.forEach((el) => el.addEventListener('input', refresh));
  const fill = (example: boolean) => () => { SPEC_FIELDS.forEach((f, i) => { inputs[i]!.value = example ? f.example : ''; }); refresh(); };
  refresh();
  return h('div', { class: 'stack' },
    h('section', { class: 'panel calc' }, h('h2', {}, 'Specificația ta'),
      ...SPEC_FIELDS.flatMap((f, i) => [h('label', { for: `spec-${f.id}`, class: 'field' }, f.label), inputs[i]!])),
    h('section', { class: 'panel calc' }, h('h2', {}, 'Lista de verificare'), score, list,
      h('p', { class: 'meta' }, 'Lista vede doar ce lipsește. Citește textul ca un coleg care nu știe placa: ar face același test?'),
      h('button', { type: 'button', onclick: fill(true) }, 'Arată un exemplu'), h('button', { type: 'button', onclick: fill(false) }, 'Golește')));
}

export const calculators = {
  depanare: {
    title: 'Depanare: găsește întreruperea',
    tag: 'exercițiu',
    body: (claim: ShowClaim) => [
      h('section', { class: 'panel' }, h('h2', {}, 'Placă fictivă, simulată'),
        h('p', {}, 'Nu lucrezi pe un circuit real. Valorile sunt calculate de aplicație pentru un circuit ideal, cu valori alese.')),
      faultFinder(),
      panel('Pe ce te sprijini', ...['3.6-sectiuni', '1.2-intrerupere', '1.2-ruptura'].map(claim)),
    ],
  },
  specificatie: {
    title: 'Foaie de lucru: specificația de test',
    tag: 'exercițiu',
    body: (claim: ShowClaim) => [
      h('section', { class: 'panel' }, h('h2', {}, 'Doar pentru placa fictivă'),
        h('p', {}, 'Placa primește 12 V și scoate 5 V. Nu scrie aici date reale de la muncă. Textul nu se salvează.')),
      specSheet(),
      panel('Pe ce se sprijină lista', h('p', {}, 'Lista este a proiectului, nu un standard. Doar punctele de mai jos au sursă.'), ...['4.7-spec', '4.7-nume', '4.7-ordine', '4.7-sarcina'].map(claim)),
    ],
  },
  cg: {
    title: 'Calculator Cg și Cgk',
    tag: 'nevalidat',
    body: (claim: ShowClaim) => [
      panel('Calculator nevalidat',
        h('p', {}, 'Nu am găsit un exemplu publicat, cu date și rezultat, cu care să îl compar. Nu îl folosi pentru decizii reale. Măsurătorile de mai jos sunt date simulate.')),
      form({ label: 'Măsurători, câte una pe rând', value: GAGE_SAMPLE.join('\n'), rows: 8 }, [
        { id: 'reference', label: 'Valoarea de referință', value: '5' },
        { id: 'tolerance', label: 'Toleranța totală', value: '0,5' },
        { id: 'K', label: 'K (% din toleranță)', value: '20' },
        { id: 'L', label: 'L pentru Cg', value: '6' },
        { id: 'Lk', label: 'L pentru Cgk', value: '3' },
      ], (text, v) => {
        const list = parseList(text);
        if (!list.ok) return list;
        const r = gageStudy({ values: list.value, reference: v.reference!, tolerance: v.tolerance!, K: v.K!, L: v.L!, Lk: v.Lk! });
        if (!r.ok) return r;
        const x = r.value;
        return { ok: true, value: [['Cg', fmt(x.cg, 3), true], ['Cgk', fmt(x.cgk, 3), true], ['Măsurători', String(x.n)], ['Media', fmt(x.mean)], ['Abaterea standard', fmt(x.s)], ['Bias', fmt(x.bias)]] };
      }),
      panel('Formulele și sursa lor', ...['5.3-cg', '5.3-cgk', '5.3-prag', '5.3-prag-jmp'].map(claim)),
    ],
  },
  grr: {
    title: 'Calculator de repetabilitate și reproductibilitate',
    tag: 'validat',
    body: (claim: ShowClaim) => [
      panel('Validat cu exemplul NIST',
        h('p', {}, 'Pornește cu datele publicate de NIST și dă aceleași rezultate ca pagina lor. Aici reproductibilitatea este variația de la o zi la alta, ca la NIST, nu diferența dintre operatori. Calculatorul nu dă procentul GR&R din ghidul AIAG.')),
      form({ label: 'Câte un rând pe zi: seria; media zilei; abaterea standard a zilei', value: NIST_SAMPLE, rows: 12 }, [
        { id: 'J', label: 'Repetări pe zi', value: '6' },
      ], (text, v) => {
        const rows = parseDays(text);
        if (!rows.ok) return rows;
        const r = nestedStudy(rows.value, v.J!);
        if (!r.ok) return r;
        const x = r.value;
        return { ok: true, value: [['Repetabilitate, s1', fmt(x.s1), true], ['Între zile, s2', fmt(x.s2), true], ['Componenta zilelor', fmt(x.days)], ...x.runs.map((k): Row => [`s2, seria ${k.run}`, fmt(k.s2)])] };
      }),
      panel('Formula și sursa ei', ...['5.4-s1', '5.4-s2', '5.4-negativ'].map(claim)),
    ],
  },
} satisfies Record<string, { title: string; tag: string; body: (claim: ShowClaim) => HTMLElement[] }>;
