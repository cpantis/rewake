import { gaps } from '../content/index.ts';
import type { Outcome } from '../calc.ts';
import { parseNumber } from '../calc.ts';
import { BIN, BOARD_SPREAD, GAGE, LIMIT_BOARDS, MAX_RETESTS, MAX_VOLTS, NOMINAL, TOL, circuit, fct, gage, limits, type CircuitInput, type LimitsResult } from '../sim.ts';
import { h } from './dom.ts';

type ShowClaim = (claimId: string) => HTMLElement;
const num = (n: number, d = 2): string => new Intl.NumberFormat('ro-RO', { maximumFractionDigits: d, useGrouping: false }).format(n);
const volt3 = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const sig = (n: number): string => new Intl.NumberFormat('ro-RO', { maximumSignificantDigits: 3, useGrouping: false }).format(n);
const panel = (title: string, ...children: (HTMLElement | SVGElement)[]): HTMLElement => h('section', { class: 'panel' }, h('h2', {}, title), ...children);
const list = (...items: string[]): HTMLElement => h('ul', { class: 'bullets' }, ...items.map((t) => h('li', {}, t)));
const error = (text: string): HTMLElement => h('p', { class: 'error' }, text);
type Row = [label: string, value: string, main?: boolean];
const results = (rows: Row[]): HTMLElement => h('dl', { class: 'results' }, ...rows.flatMap(([label, value, main]) => [h('dt', {}, label), h('dd', { class: main ? 'main' : undefined }, value)]));
const SIMULATED = 'Date simulate';

function s(tag: string, props: Record<string, string | number>, ...children: (SVGElement | string)[]): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
}

interface Slider { id: string; label: string; min: number; max: number; step: number; value: number; show: (v: number) => string }
/** Cursoare cu rezultat recalculat la fiecare mișcare și un buton de revenire. Nu se salvează nimic. */
function controls(sliders: Slider[], draw: (v: Record<string, number>) => (HTMLElement | SVGElement)[], announce: (v: Record<string, number>) => string): HTMLElement {
  const inputs = sliders.map((c) => h('input', { type: 'range', id: `sim-${c.id}`, min: String(c.min), max: String(c.max), step: String(c.step), value: String(c.value) }));
  const shown = sliders.map((c) => h('output', { for: `sim-${c.id}` }));
  const out = h('div', { class: 'sim-out' });
  const live = h('p', { role: 'status', class: 'hidden-text' });
  const read = (): Record<string, number> => Object.fromEntries(sliders.map((c, i) => [c.id, Number(inputs[i]!.value)]));
  const refresh = (): void => {
    const v = read();
    sliders.forEach((c, i) => { shown[i]!.textContent = c.show(v[c.id]!); inputs[i]!.setAttribute('aria-valuetext', c.show(v[c.id]!)); });
    out.replaceChildren(...draw(v));
  };
  // Cititorul de ecran primește rezumatul la oprire, nu la fiecare pas al cursorului.
  for (const el of inputs) { el.addEventListener('input', refresh); el.addEventListener('change', () => { live.textContent = announce(read()); }); }
  refresh();
  return h('section', { class: 'panel calc' }, h('h2', {}, SIMULATED),
    ...sliders.map((c, i) => h('div', { class: 'slider' }, h('label', { for: `sim-${c.id}` }, c.label), shown[i]!, inputs[i]!)),
    h('button', { type: 'button', onclick: () => { sliders.forEach((c, i) => { inputs[i]!.value = String(c.value); }); refresh(); live.textContent = announce(read()); } }, 'Pune la loc valorile inițiale'),
    out, live);
}
const mv = (v: number): string => `${num(v, 0)}\u00a0mV`;
const both = <T>(r: Outcome<T>, ok: (x: T) => (HTMLElement | SVGElement)[]): (HTMLElement | SVGElement)[] => (r.ok ? ok(r.value) : [error(r.error)]);
const say = <T>(r: Outcome<T>, ok: (x: T) => string): string => (r.ok ? ok(r.value) : r.error);

function circuitForm(): HTMLElement {
  const fields = [['E', 'Tensiunea sursei (V)', '12'], ['R1', 'R1 (Ω)', '100'], ['R2', 'R2 (Ω)', '200']] as const;
  const inputs = fields.map(([id]) => h('input', { id: `sim-${id}`, inputmode: 'decimal', autocomplete: 'off' }));
  const mode = h('select', { id: 'sim-mode' }, h('option', { value: 'serie' }, 'în serie'), h('option', { value: 'paralel' }, 'în paralel'));
  const out = h('div', { role: 'status', class: 'sim-out' });
  const amps = (i: number): string => (Math.abs(i) < 1 ? `${sig(i * 1000)}\u00a0mA` : `${sig(i)}\u00a0A`);
  const refresh = (): void => {
    const [E, R1, R2] = inputs.map((i) => parseNumber(i.value) ?? NaN) as [number, number, number];
    out.replaceChildren(...both(circuit({ mode: mode.value as CircuitInput['mode'], E, R1, R2 }), (r) => [
      results([['Curentul total', amps(r.total.I), true], ['Puterea totală', `${sig(r.total.P)}\u00a0W`, true], ['Rezistența totală', `${sig(r.Rt)}\u00a0Ω`]]),
      h('table', {}, h('thead', {}, h('tr', {}, ...['', 'Tensiune', 'Curent', 'Putere'].map((t) => (t ? h('th', { scope: 'col' }, t) : h('td'))))),
        h('tbody', {}, ...r.parts.map((p, i) => h('tr', {}, h('th', { scope: 'row' }, `R${i + 1}`), h('td', {}, `${sig(p.E)}\u00a0V`), h('td', {}, amps(p.I)), h('td', {}, `${sig(p.P)}\u00a0W`))))),
    ]));
  };
  const reset = (): void => { fields.forEach(([, , v], i) => { inputs[i]!.value = v; }); mode.value = 'serie'; refresh(); };
  for (const el of [...inputs, mode]) el.addEventListener('input', refresh);
  reset();
  return h('section', { class: 'panel calc' }, h('h2', {}, SIMULATED),
    h('div', { class: 'fields' }, h('label', { for: 'sim-mode' }, h('span', {}, 'R1 și R2 legate'), mode),
      ...fields.map(([id, label], i) => h('label', { for: `sim-${id}` }, h('span', {}, label), inputs[i]!))),
    out, h('button', { type: 'button', onclick: reset }, 'Pune la loc valorile inițiale'));
}

const W = 340;
const key = (cls: string, text: string): HTMLElement => h('li', {}, h('span', { class: `swatch ${cls}`, 'aria-hidden': 'true' }), text);

/** Câte plăci au fiecare citire. Culoarea spune starea adevărată, liniile spun decizia testului. */
function histogram(r: LimitsResult): HTMLElement {
  const [left, base, top] = [34, 168, 26];
  const from = r.bins[0]!.from;
  const x = (v: number): number => left + ((v - from) / (r.bins.length * BIN)) * (W - left - 6);
  const max = Math.max(...r.bins.map((b) => b.good + b.bad));
  const y = (n: number): number => (n / max) * (base - top);
  const bw = x(from + BIN) - x(from) - 2;
  const volts = (v: number): string => num(v);
  const line = (v: number, cls: string): SVGElement => s('line', { x1: x(v), x2: x(v), y1: top - 8, y2: base, class: cls });
  const svg = s('svg', { viewBox: `0 0 ${W} 206`, role: 'img', class: 'plot', 'aria-label': `Distribuția citirilor pentru ${LIMIT_BOARDS} de plăci. Valorile sunt în tabelul de mai jos.` },
    s('line', { x1: left, x2: W - 6, y1: base, y2: base, class: 'axis' }),
    s('text', { x: left - 6, y: base + 4, 'text-anchor': 'end' }, '0'), s('text', { x: left - 6, y: top + 4, 'text-anchor': 'end' }, String(max)),
    ...r.bins.flatMap((b) => {
      const gap = b.good && b.bad ? 2 : 0;
      return [
        s('rect', { x: x(b.from) + 1, y: base - y(b.bad), width: bw, height: y(b.bad), class: 'bad' }),
        s('rect', { x: x(b.from) + 1, y: base - y(b.bad + b.good) - gap, width: bw, height: y(b.good), class: 'good' }),
        s('rect', { x: x(b.from), y: top, width: bw + 2, height: base - top, class: 'hit' }, s('title', {}, `${volts(b.from)}–${volts(b.from + BIN)} V: ${b.good} bune, ${b.bad} defecte`)),
      ];
    }),
    line(NOMINAL - TOL, 'tol'), line(NOMINAL + TOL, 'tol'), line(NOMINAL - r.limit, 'lim'), line(NOMINAL + r.limit, 'lim'),
    ...[4.5, 4.75, 5, 5.25, 5.5].map((v) => s('text', { x: x(v), y: base + 18, 'text-anchor': 'middle' }, volts(v))),
    s('text', { x: (left + W) / 2, y: base + 34, 'text-anchor': 'middle' }, 'tensiunea citită (V)'));
  return h('figure', { class: 'chart' }, svg,
    h('ul', { class: 'legend' }, key('good', 'placă bună'), key('bad', 'placă defectă'), key('lim', 'limită de test'), key('tol', 'toleranță')));
}

/** Citirile de pe etalon, în ordinea măsurării. */
function dots(values: number[]): HTMLElement {
  const [left, base, top, half] = [44, 168, 14, 0.15];
  const x = (i: number): number => left + 10 + (i / (values.length - 1)) * (W - left - 24);
  const y = (v: number): number => top + ((GAGE.reference + half - v) / (2 * half)) * (base - top);
  const band = (GAGE.K / 200) * GAGE.tolerance;
  const out = values.filter((v) => Math.abs(v - GAGE.reference) > half).length;
  const svg = s('svg', { viewBox: `0 0 ${W} 200`, role: 'img', class: 'plot', 'aria-label': `${values.length} de citiri pe același etalon, față de valoarea de referință ${num(GAGE.reference)} V.` },
    s('rect', { x: left, y: y(GAGE.reference + band), width: W - left - 6, height: y(GAGE.reference - band) - y(GAGE.reference + band), class: 'band' }),
    s('line', { x1: left, x2: W - 6, y1: y(GAGE.reference), y2: y(GAGE.reference), class: 'tol' }),
    ...[-0.1, 0, 0.1].map((d) => s('text', { x: left - 6, y: y(GAGE.reference + d) + 4, 'text-anchor': 'end' }, num(GAGE.reference + d))),
    ...values.filter((v) => Math.abs(v - GAGE.reference) <= half).map((v) => s('circle', { cx: x(values.indexOf(v)), cy: y(v), r: 4.5, class: 'good' }, s('title', {}, `Citirea ${values.indexOf(v) + 1}: ${num(v, 3)} V`))),
    s('text', { x: (left + W) / 2, y: base + 22, 'text-anchor': 'middle' }, 'citirile, în ordine (V)'));
  return h('figure', { class: 'chart' }, svg,
    h('ul', { class: 'legend' }, key('good', 'citire'), key('tol', 'referința'), key('band', `±${num(band * 1000, 0)}\u00a0mV, ${GAGE.K}% din toleranță în total`)),
    ...(out ? [h('p', { class: 'meta' }, `${out} ${out === 1 ? 'citire este' : 'citiri sunt'} în afara graficului.`)] : []));
}

const NOISE: Omit<Slider, 'value'> = { id: 'noise', label: 'Împrăștierea standului (abatere standard)', min: 0, max: 100, step: 5, show: mv };
const BOARDS = [`Placa fictivă are ieșirea de ${num(NOMINAL)} V, cu toleranța de ±${num(TOL)} V.`, `Valorile plăcilor sunt generate, cu abaterea standard de ${num(BOARD_SPREAD)} V. Am ales-o mare, ca să apară destule defecte.`];
const SEED = 'Generatorul pornește mereu la fel: aceleași setări dau aceleași rezultate.';
const HIDDEN = 'Simulatorul știe valoarea adevărată a fiecărei plăci. Pe un stand real vezi doar citirea.';

export const simulators = {
  circuit: {
    title: 'Circuit: tensiune, curent, putere', tag: 'date simulate', lessons: ['1.3', '1.4', '1.5'],
    body: (claim: ShowClaim) => [
      circuitForm(),
      panel('Încearcă', list('Înjumătățește tensiunea. Ce se întâmplă cu puterea?', 'Treci din serie în paralel. De ce crește curentul?', 'Pune zero la o rezistență din paralel. Ce spune aplicația?')),
      panel('Ipotezele modelului', list('Sursa este ideală: tensiunea nu scade, oricât curent cere circuitul.', 'Firele nu au rezistență, iar R1 și R2 nu se schimbă la încălzire.', `Tensiunea se oprește la ${MAX_VOLTS} V, limita proiectului. Simulatorul nu îți spune dacă un rezistor real rezistă la putere.`)),
      panel('Formulele și sursa lor', ...['1.3-curent', '1.3-lege', '1.4-formula', '1.5-s-total', '1.5-p-total', '1.5-p-curent'].map(claim)),
    ],
  },
  stand: {
    title: 'Stand FCT: 20 de plăci', tag: 'date simulate', lessons: ['4.5', '4.10', '4.11', '6.7'],
    body: (claim: ShowClaim) => {
      const run = (v: Record<string, number>) => fct({ bias: v.bias! / 1000, noise: v.noise! / 1000, retests: v.retests! });
      return [
        controls([
          { ...NOISE, value: 50 },
          { id: 'bias', label: 'Bias-ul standului', min: -200, max: 200, step: 10, value: 0, show: mv },
          { id: 'retests', label: 'Retestări permise pentru o placă picată', min: 0, max: MAX_RETESTS, step: 1, value: 0, show: String },
        ], (v) => both(run(v), (r) => [
          results([['Trecute din prima', `${r.firstPass} din ${r.boards.length}`, true], ['Randament la prima testare', `${num(r.firstYield, 1)}%`, true], ['PASS la final', String(r.finalPass)], ['Retestări făcute', String(r.retests)],
            ['Bune, respinse la final', String(r.falseReject)], ['Defecte, acceptate la final', String(r.falseAccept)], ['… dintre ele, trecute la retest', String(r.savedByRetest)]]),
          h('table', {}, h('thead', {}, h('tr', {}, ...['Placa', 'Citiri (V)', 'Test', 'De fapt'].map((t) => h('th', { scope: 'col' }, t)))),
            h('tbody', {}, ...r.boards.map((b) => h('tr', { class: b.pass === b.good ? undefined : 'wrong-call' },
              h('th', { scope: 'row' }, String(b.id)), h('td', {}, b.reads.map((x) => volt3.format(x)).join(' → ')), h('td', {}, b.pass ? 'PASS' : 'FAIL'),
              h('td', {}, b.good ? 'bună' : 'defectă', b.pass === b.good ? null : h('strong', {}, b.good ? ' (false reject)' : ' (false accept)')))))),
        ]), (v) => say(run(v), (r) => `${r.firstPass} din ${r.boards.length} trecute din prima, ${r.finalPass} la final, ${r.retests} retestări.`)),
        panel('Încearcă', list('Permite retestări. Câte plăci bune salvezi și câte defecte scapă?', 'Pune împrăștierea pe zero. Mai greșește testul?', 'Adaugă bias. Ce fel de greșeli apar?')),
        panel('Ipotezele modelului', list(...BOARDS, 'Limitele de test sunt chiar limitele de toleranță.', 'O placă picată se retestează până trece sau până se termină retestările. Fiecare citire are altă eroare.', HIDDEN, SEED, 'Lotul a fost ales ca să apară toate tipurile de greșeli. Numerele nu descriu o linie reală.')),
        panel('Formula și sursa ei', ...['4.10-ytp', '4.10-numara', '5.1-reject', '5.1-accept', '3.7-bias'].map(claim),
          ...gaps.filter((g) => /FPY|retest/i.test(g)).map((g) => h('p', { class: 'placeholder' }, h('strong', {}, 'Fără sursă verificată: '), g)),
          h('p', {}, 'De aceea scrie „randament la prima testare”, nu FPY. Întreabă mentorul cum calculați FPY și cum numărați retestările.')),
      ];
    },
  },
  limite: {
    title: 'Limite de test: ce respingi, ce scapi', tag: 'date simulate', lessons: ['4.8', '4.11', '5.1'],
    body: (claim: ShowClaim) => {
      const run = (v: Record<string, number>) => limits({ guard: v.guard! / 100, noise: v.noise! / 1000 });
      return [
        controls([
          { id: 'guard', label: 'Limitele de test, față de toleranță', min: 60, max: 140, step: 5, value: 100, show: (v) => `${v}% (±${num((v / 100) * TOL, 3)}\u00a0V)` },
          { ...NOISE, value: 40 },
        ], (v) => both(run(v), (r) => [
          results([['Bune, respinse (false reject)', `${r.falseReject} din ${r.good}`, true], ['Defecte, acceptate (false accept)', `${r.falseAccept} din ${r.bad}`, true]]),
          histogram(r),
          h('details', {}, h('summary', {}, 'Tabelul graficului'), h('table', {}, h('thead', {}, h('tr', {}, ...['Citire (V)', 'Bune', 'Defecte'].map((t) => h('th', { scope: 'col' }, t)))),
            h('tbody', {}, ...r.bins.map((b) => h('tr', {}, h('th', { scope: 'row' }, `${num(b.from)}–${num(b.from + BIN)}`), h('td', {}, String(b.good)), h('td', {}, String(b.bad))))))),
        ]), (v) => say(run(v), (r) => `${r.falseReject} plăci bune respinse, ${r.falseAccept} defecte acceptate.`)),
        panel('Încearcă', list('Strânge limitele până nu mai scapă nicio placă defectă. Câte bune pierzi?', 'Lărgește limitele peste toleranță. Ce crește acum?', 'Pune împrăștierea pe zero și limitele pe 100%. De ce dispar greșelile?')),
        panel('Ipotezele modelului', list(...BOARDS, `Sunt ${LIMIT_BOARDS} de plăci, fiecare măsurată o singură dată.`, 'Standul nu are bias, iar limitele se mișcă la fel sus și jos.', 'Citirile foarte îndepărtate sunt adunate în barele de la margine.', HIDDEN, SEED)),
        panel('Formula și sursa ei', ...['4.8-mult', '4.8-inauntru', '4.8-afara', '5.1-reject', '5.1-accept'].map(claim)),
      ];
    },
  },
  masurare: {
    title: 'Sistem de măsurare: bias și împrăștiere', tag: 'date simulate', lessons: ['3.7', '5.3'],
    body: (claim: ShowClaim) => {
      const run = (v: Record<string, number>) => gage({ bias: v.bias! / 1000, spread: v.spread! / 1000 });
      return [
        controls([
          { id: 'bias', label: 'Bias', min: -60, max: 60, step: 1, value: 10, show: mv },
          { id: 'spread', label: 'Împrăștierea (abatere standard, s)', min: 0, max: 40, step: 1, value: 10, show: mv },
        ], (v) => both(run(v), (r) => [results([['Cg', num(r.cg), true], ['Cgk', num(r.cgk), true], ['Media citirilor', `${num(r.mean, 3)}\u00a0V`]]), dots(r.values)]),
        (v) => say(run(v), (r) => `Cg ${num(r.cg)}, Cgk ${num(r.cgk)}.`)),
        panel('Încearcă', list('Mișcă doar bias-ul. Care dintre Cg și Cgk se schimbă?', 'Mișcă doar împrăștierea. Ce se întâmplă cu amândoi?', 'Pune bias-ul pe zero. Cât de departe sunt acum Cg și Cgk?')),
        panel('Ipotezele modelului', list(`Referința este ${num(GAGE.reference)} V, iar toleranța totală este ${num(GAGE.tolerance)} V. Sunt valori alese.`, `K = ${GAGE.K}, L = ${GAGE.L} pentru Cg și L = ${GAGE.Lk} pentru Cgk, ca în sursă.`, `Cele ${GAGE.count} de citiri sunt generate, apoi ajustate ca să aibă exact bias-ul și împrăștierea alese.`, 'Aparatul nu se schimbă în timp și nu are trepte de rezoluție.', 'Nu am găsit un exemplu publicat cu date și rezultat pentru Cg și Cgk. Nu folosi simulatorul pentru decizii reale.', SEED)),
        panel('Formulele și sursa lor', ...['5.3-cg', '5.3-cgk', '5.3-scade', '5.3-prag', '5.3-prag-jmp', '3.7-bias'].map(claim)),
      ];
    },
  },
} satisfies Record<string, { title: string; tag: string; lessons: string[]; body: (claim: ShowClaim) => HTMLElement[] }>;
