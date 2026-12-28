import { content, lessonTitle } from '../content/index.ts';
import { MAX_ACTIVITIES } from '../content/limits.ts';
import {
  LEVELS, MAX_TEXT, checkAnswer, dailyCalculation, dayRandom, emptyPlan, eraseJournal, journalText, parsePlan, saveEntry, stagesOf, suggestLesson,
  type JournalText, type PlanData, type Suggestion,
} from '../plan.ts';
import { reviewQueue } from '../review.ts';
import { getProgress, today } from '../store.ts';
import { keepUnits, renderBlock } from './card.ts';
import { h } from './dom.ts';
import { faultFinder } from './fault-finder.ts';
import { flashcard } from './review.ts';
import { claims, sources, type Screen } from './screens.ts';

const KEY = 'rewake.90zile.v1';
const DAMAGED = `${KEY}.deteriorat`;
const plan = content.plan!;
const flashcards = content.flashcards ?? [];
const parse = (json: string): PlanData | null => parsePlan(json, plan.stages.length, MAX_ACTIVITIES);

/** Ce nu s-a putut salva rămâne valabil până la închiderea aplicației. */
let unsaved: PlanData | undefined;
function load(): PlanData {
  if (unsaved) return unsaved;
  let json: string | null = null;
  try { json = localStorage.getItem(KEY); } catch { return emptyPlan(); }
  if (json === null) return emptyPlan();
  const d = parse(json);
  // Nu suprascrie date pe care nu le înțelegem.
  if (!d) try { localStorage.setItem(DAMAGED, json); } catch { /* spațiu plin: rămân sub cheia lor până la prima salvare */ }
  return d ?? emptyPlan();
}
function save(d: PlanData): void {
  try { localStorage.setItem(KEY, JSON.stringify(d)); unsaved = undefined; } catch { unsaved = d; }
}
const NOT_SAVED = 'Browserul nu permite salvarea. Ce scrii se pierde la închidere.';
const saveWarning = (): HTMLElement => h('p', { class: 'message error', role: 'alert' }, NOT_SAVED);

const NO_INTERNAL = 'Fără date interne: valori, scheme, coduri, fotografii, nume';
const privacy = (): HTMLElement => h('p', { class: 'panel notice' }, h('strong', {}, NO_INTERNAL));
const lessonLink = (id: string): HTMLElement => h('li', {}, h('a', { href: `#/lectie/${id}` }, h('span', { class: 'num' }, id), h('span', {}, lessonTitle(id))));

function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const PARTS: Record<string, { title: string; note: string; screen: () => HTMLElement[] }> = {
  competente: { title: 'Harta competențelor', note: 'ce știi, ce urmează', screen: competencies },
  plan: { title: 'Planul în trei etape', note: 'îl poți modifica', screen: stages },
  intrebari: { title: 'Întrebări pentru mentor', note: `${plan.questions.length} întrebări`, screen: questions },
  jurnal: { title: 'Jurnal de învățare', note: 'doar pe dispozitiv', screen: journal },
};

export function plan90(part: string): Screen | null {
  if (part !== '') {
    if (!Object.hasOwn(PARTS, part)) return null;
    const p = PARTS[part]!;
    return { title: p.title, body: [...p.screen(), h('a', { class: 'button', href: '#/90-zile' }, 'Înapoi la cele 90 de zile')] };
  }
  const message = h('p', { role: 'status', class: 'message' });
  const file = h('input', { type: 'file', accept: 'application/json,.json', id: 'import-90', onchange: async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    const d = parse(await chosen.text());
    file.value = '';
    if (!d) { message.textContent = 'Fișierul nu este o copie validă. Datele tale nu s-au schimbat.'; return; }
    if (!confirm('Competențele, planul și jurnalul de pe acest dispozitiv vor fi înlocuite cu cele din fișier. Continui?')) return;
    save(d);
    message.textContent = 'Copie importată.';
  } });
  return {
    title: 'Primele 90 de zile',
    body: [
      h('ul', { class: 'panel rows menu' },
        ...Object.entries(PARTS).map(([id, p]) => h('li', {}, h('a', { href: `#/90-zile/${id}` }, h('span', {}, p.title), h('span', { class: 'meta' }, p.note)))),
        h('li', {}, h('a', { href: '#/exercitiul-zilei' }, h('span', {}, 'Exercițiul zilei'), h('span', { class: 'meta' }, '10 minute')))),
      message,
      h('section', { class: 'panel' }, h('h2', {}, 'Copie de siguranță'),
        h('p', {}, 'Competențele, planul și jurnalul stau doar pe acest dispozitiv. Copia le conține pe toate, inclusiv jurnalul.'),
        h('button', { type: 'button', onclick: () => { download(`rewake-90-zile-${today()}.json`, 'application/json', JSON.stringify(load(), null, 2)); message.textContent = 'Copia a fost creată.'; } }, 'Exportă copia'),
        h('label', { for: 'import-90', class: 'field' }, 'Importă dintr-un fișier'), file),
    ],
  };
}

function why(s: Suggestion): string {
  if (s.why === 'siguranță') return 'Siguranța și ESD vin înaintea celorlalte.';
  if (s.why === 'ordine') return 'Urmează în ordinea lecțiilor. Alege niveluri mai jos, ca propunerea să țină cont de ele.';
  if (s.why === 'greșeli') return 'Ai citit toate lecțiile. Aici ai încă greșeli de reluat.';
  const c = plan.competencies.find((k) => k.id === s.competency)!;
  return `Pentru „${c.title}”, unde ai ales „${LEVELS[load().levels[c.id]!]}”.`;
}

function competencies(): HTMLElement[] {
  const next = h('section', { class: 'panel', role: 'status' });
  const warn = h('div', {});
  const drawNext = (): void => {
    const s = suggestLesson(plan, load().levels, content.lessons, getProgress(), flashcards);
    next.replaceChildren(h('h2', {}, 'Lecția propusă'),
      ...(s ? [h('p', {}, why(s)), h('ul', { class: 'rows menu' }, lessonLink(s.lessonId))] : [h('p', {}, 'Ai parcurs toate lecțiile scrise și nu ai greșeli de reluat.')]));
  };
  drawNext();
  const levels = load().levels;
  return [
    next, warn,
    h('p', { class: 'meta' }, 'Nivelul ți-l dai singur. Nu este o evaluare.'),
    ...plan.competencies.map((c) => {
      const select = h('select', { id: `nivel-${c.id}`, onchange: () => {
        const d = load();
        const { [c.id]: _old, ...rest } = d.levels;
        save({ ...d, levels: select.value === '' ? rest : { ...rest, [c.id]: Number(select.value) } });
        warn.replaceChildren(...(unsaved ? [saveWarning()] : []));
        drawNext();
      } },
        h('option', { value: '' }, 'alege'), ...LEVELS.map((l, i) => h('option', { value: String(i), selected: levels[c.id] === i }, l)));
      return h('section', { class: 'panel calc' }, h('h2', {}, c.title),
        h('label', { for: select.id, class: 'field' }, 'Nivelul meu'), select,
        c.lessons.length > 0 && h('ul', { class: 'rows' }, ...c.lessons.map(lessonLink)),
        ...c.gaps.map((g) => h('p', { class: 'placeholder' }, h('strong', {}, 'Fără sursă verificată: '), g)));
    }),
  ];
}

function stages(): HTMLElement[] {
  const list = h('div', { class: 'feed' });
  const warn = h('div', {});
  const change = (stage: number, edit: (a: { text: string; done: boolean }[]) => { text: string; done: boolean }[]): void => {
    const d = load();
    save({ ...d, stages: stagesOf(d, plan).map((s, i) => (i === stage ? edit(s) : s)) });
    warn.replaceChildren(...(unsaved ? [saveWarning()] : []));
  };
  const draw = (focus?: string): void => {
    list.replaceChildren(...stagesOf(load(), plan).map((acts, s) => h('section', { class: 'panel calc', 'data-stage': String(s) },
      h('h2', {}, plan.stages[s]!.title),
      h('ul', { class: 'activities' }, ...acts.map((a, i) => {
        const box = h('input', { type: 'checkbox', checked: a.done, 'aria-label': `Făcută: activitatea ${i + 1}`, onchange: () => change(s, (x) => x.map((y, n) => (n === i ? { ...y, done: box.checked } : y))) });
        const text = h('textarea', { id: `act-${s}-${i}`, rows: '2', maxlength: '200', 'aria-label': `Activitatea ${i + 1}`, oninput: () => change(s, (x) => x.map((y, n) => (n === i ? { ...y, text: text.value } : y))) }, a.text);
        return h('li', {}, h('label', { class: 'check' }, box), text,
          h('button', { type: 'button', class: 'icon-button', 'aria-label': `Scoate activitatea ${i + 1}`, onclick: () => { change(s, (x) => x.filter((_, n) => n !== i)); draw(`add-${s}`); } }, '×'));
      })),
      acts.length < MAX_ACTIVITIES
        ? h('button', { type: 'button', id: `add-${s}`, onclick: () => { change(s, (x) => [...x, { text: '', done: false }]); draw(`act-${s}-${acts.length}`); } }, 'Adaugă o activitate')
        : h('p', { class: 'meta', id: `add-${s}`, tabindex: '-1' }, `Cel mult ${MAX_ACTIVITIES} activități pe etapă.`))));
    if (focus) document.getElementById(focus)?.focus();
  };
  draw();
  return [
    h('p', { class: 'panel notice' }, h('strong', {}, 'Propunere de învățare, nu planul angajatorului')),
    h('p', { class: 'card-safety panel' }, 'La locul de muncă urmezi instruirea și procedurile angajatorului. Nu lucrezi pe un stand fără instruire și autorizare.'),
    warn, list,
    h('p', { class: 'meta' }, `${NO_INTERNAL}.`),
    h('button', { type: 'button', onclick: () => {
      if (!confirm('Modificările tale din plan se pierd. Pui la loc propunerea inițială?')) return;
      save({ ...load(), stages: null });
      draw();
    } }, 'Pune la loc propunerea'),
  ];
}

function questions(): HTMLElement[] {
  const asked = new Set(load().asked);
  return [
    h('p', { class: 'meta' }, 'Aplicația nu știe răspunsurile. Nu le scrie aici: pot fi date interne.'),
    h('ul', { class: 'panel ask' }, ...plan.questions.map((q, i) => {
      const box = h('input', { type: 'checkbox', id: `q-${i}`, checked: asked.has(q.text), onchange: () => {
        const d = load();
        save({ ...d, asked: box.checked ? [...d.asked, q.text] : d.asked.filter((x) => x !== q.text) });
      } });
      return h('li', {}, h('label', { class: 'check', for: box.id }, box, h('span', {}, q.text)),
        q.lessons.length > 0 && h('p', { class: 'links' }, 'Pregătire: ', ...q.lessons.map((id) => h('a', { href: `#/lectie/${id}`, 'aria-label': `Lecția ${id}, ${lessonTitle(id)}` }, id))));
    })),
    h('p', { class: 'meta' }, 'Bifează ce ai întrebat deja.'),
  ];
}

const FIELDS: [keyof JournalText, string, string][] = [
  ['learned', 'Ce am învățat', ''],
  ['unclear', 'Ce nu am înțeles', ''],
  ['ask', 'Pe cine întreb', 'Un rol, nu un nume: de exemplu „mentorul”.'],
];

function journal(): HTMLElement[] {
  const message = h('p', { role: 'status', class: 'message' });
  const list = h('div', { class: 'feed' });
  const inputs = FIELDS.map(([key, label, hint]) => {
    const area = h('textarea', { id: `jurnal-${key}`, rows: '3', maxlength: String(MAX_TEXT), 'aria-describedby': hint ? `jurnal-${key}-nota` : undefined, oninput: () => {
      const d = load();
      save({ ...d, draft: { ...d.draft, [key]: area.value } });
      message.textContent = unsaved ? NOT_SAVED : '';
    } }, load().draft[key]);
    return { area, el: [h('label', { for: area.id, class: 'field' }, label), hint ? h('p', { class: 'meta', id: `jurnal-${key}-nota` }, hint) : null, area] };
  });
  const clearInputs = (): void => inputs.forEach((i) => { i.area.value = ''; });
  const draw = (): void => list.replaceChildren(...load().journal.map((e, i) => h('article', { class: 'panel entry' },
    h('h2', {}, e.date.split('-').reverse().join('.')),
    ...FIELDS.flatMap(([key, label]) => (e[key] ? [h('h3', {}, label), h('p', { class: 'written' }, e[key])] : [])),
    h('button', { type: 'button', 'aria-label': `Șterge nota din ${e.date.split('-').reverse().join('.')}`, onclick: () => {
      if (!confirm('Ștergi această notă?')) return;
      const d = load();
      save({ ...d, journal: d.journal.filter((_, n) => n !== i) });
      message.textContent = 'Notă ștearsă.';
      draw();
    } }, 'Șterge nota'))));
  draw();
  return [
    privacy(), message,
    h('section', { class: 'panel calc' }, h('h2', {}, 'Azi'), ...inputs.flatMap((i) => i.el.filter((x) => x !== null)),
      h('button', { type: 'button', class: 'primary', onclick: () => {
        const before = load();
        const after = saveEntry(before, today());
        if (after === before) { message.textContent = 'Scrie ceva în cel puțin un câmp.'; return; }
        save(after);
        clearInputs();
        draw();
        message.textContent = unsaved ? NOT_SAVED : 'Notă salvată pe acest dispozitiv.';
      } }, 'Salvează nota')),
    list,
    h('section', { class: 'panel' }, h('h2', {}, 'Datele jurnalului'),
      h('p', {}, 'Jurnalul rămâne doar pe acest dispozitiv. Aplicația nu îl trimite nicăieri.'),
      h('button', { type: 'button', onclick: () => {
        const entries = load().journal;
        if (!entries.length) { message.textContent = 'Jurnalul este gol.'; return; }
        download(`rewake-jurnal-${today()}.txt`, 'text/plain;charset=utf-8', journalText(entries));
        message.textContent = 'Fișierul cu jurnalul a fost creat.';
      } }, 'Exportă jurnalul'),
      h('button', { type: 'button', class: 'danger', onclick: () => {
        if (!confirm('Ștergi tot jurnalul de pe acest dispozitiv? Nu se poate anula.')) return;
        save(eraseJournal(load()));
        // Și copia datelor deteriorate poate conține note.
        try { localStorage.removeItem(DAMAGED); } catch { /* fără acces la stocare nu există nici copie */ }
        clearInputs();
        draw();
        message.textContent = 'Jurnal șters.';
      } }, 'Șterge tot jurnalul')),
  ];
}

export function daily(): Screen {
  const day = today();
  const random = dayRandom(day);
  const p = getProgress();
  const read = new Set(content.lessons.filter((l) => l.cards.some((c) => c.kind !== 'question' && Object.hasOwn(p.seen, c.id))).map((l) => l.id));

  // Cartonașul care urmează la reluat; altfel unul din lecțiile începute; altfel din legea lui Ohm.
  const queued = reviewQueue(content.lessons, flashcards, p, day).flatMap((i) => ('flashcard' in i ? [i.flashcard] : []))[0];
  const pool = flashcards.filter((f) => read.has(f.claimId.split('-')[0]!));
  const from = pool.length ? pool : flashcards.filter((f) => f.claimId.startsWith('1.3-'));
  const chosen = from[Math.floor(random() * from.length)]!;
  const fc = queued ?? chosen;

  const calc = dailyCalculation(read, random);
  const shown = `${new Intl.NumberFormat('ro-RO', { maximumSignificantDigits: 4, useGrouping: false }).format(calc.answer)}${calc.unit ? ` ${calc.unit}` : ''}`;
  const status = h('div', { class: 'result', role: 'status' });
  const input = h('input', { id: 'raspuns', inputmode: 'decimal', autocomplete: 'off' });
  const reveal = (text: string): void => status.replaceChildren(h('p', {}, h('strong', {}, text)), renderBlock({ type: 'claim', claimId: calc.claimId }, { claims, sources }));
  const check = (e: Event): void => {
    e.preventDefault();
    const ok = checkAnswer(input.value, calc.answer, calc.unit);
    if (ok === null) status.replaceChildren(h('p', { class: 'error' }, 'Scrie doar un număr, de exemplu 2,5.'));
    else if (ok) reveal(`Corect: ${shown}.`);
    else status.replaceChildren(h('p', {}, h('strong', {}, 'Nu încă. Verifică unitățile și mai încearcă.')));
  };
  return {
    title: 'Exercițiul zilei',
    body: [
      h('p', { class: 'meta' }, 'Cam 10 minute: un cartonaș, un calcul și o placă defectă. Mâine sunt altele.'),
      flashcard(fc, fc.claimId.split('-')[0]!),
      h('form', { class: 'panel calc', onsubmit: check }, h('h2', {}, 'Un calcul'),
        h('p', {}, h('strong', {}, 'Exemplu cu valori alese. '), keepUnits(calc.prompt)),
        h('label', { for: 'raspuns', class: 'field' }, `Răspunsul tău${calc.unit ? `, în ${calc.unit}` : ''}`), input,
        h('div', { class: 'pair' }, h('button', { type: 'submit', class: 'primary' }, 'Verifică'),
          h('button', { type: 'button', onclick: () => reveal(`Răspuns: ${shown}.`) }, 'Arată răspunsul')),
        status),
      h('p', { class: 'meta' }, 'Caz fictiv de depanare. Date simulate.'),
      faultFinder(Math.floor(random() * 5)),
      h('section', { class: 'panel done' }, h('h2', {}, 'Gata pe azi'), h('p', {}, 'Dacă ai terminat cele trei exerciții, ajunge.'), h('a', { class: 'button', href: '#/' }, 'Mergi la Acasă')),
    ],
  };
}
