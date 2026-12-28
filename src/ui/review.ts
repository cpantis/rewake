import { content, lessonTitle } from '../content/index.ts';
import type { Flashcard } from '../content/schema.ts';
import { plainFormula } from '../formulas.ts';
import { recordAnswer } from '../progress.ts';
import {
  REVIEW_BATCH, SHEET_ITEMS, TEST_MINUTES, TEST_QUESTIONS, flashId, pickTest, reviewQueue, scoreTest, sheetItems, weakLessons, type ReviewItem,
} from '../review.ts';
import { getProgress, today, update } from '../store.ts';
import { doubt, keepUnits, renderBlock } from './card.ts';
import { h } from './dom.ts';
import { card, claims, empty, sources, type Screen } from './screens.ts';

const flashcards = content.flashcards ?? [];
const dateRo = (d: string): string => d.split('-').reverse().join('.');
const lessonLinks = (ids: string[]): HTMLElement => h('ul', { class: 'rows' }, ...ids.map((id) =>
  h('li', {}, h('a', { href: `#/lectie/${id}` }, h('span', { class: 'num' }, id), h('span', {}, lessonTitle(id))))));

export function flashcard(f: Flashcard, lessonId: string): HTMLElement {
  const claim = claims.get(f.claimId)!;
  const front = h('p', { class: 'front' });
  if (f.kind === 'formula') front.append(keepUnits(claim.text));
  else {
    const [before = '', after = ''] = claim.text.split(f.hide);
    front.append(before, h('span', { class: 'gap' }, h('span', { class: 'hidden-text' }, 'lipsește')), after);
  }
  const title = f.kind === 'formula' ? 'Care este formula?' : /^([A-Z]{2,4}|op-amp)$/.test(f.hide) ? 'Care este prescurtarea?' : 'Ce lipsește?';
  const back = h('div', { class: 'result', role: 'status' });
  const show = h('button', { type: 'button', class: 'primary', onclick: () => {
    show.remove();
    if (f.kind !== 'formula') front.remove();
    const verdict = h('p', { class: 'message' });
    const rate = (known: boolean): void => {
      update((p, d) => recordAnswer(p, flashId(f.claimId), known, d));
      buttons.remove();
      verdict.textContent = known ? 'Notat: ai știut.' : 'Notat: revine mâine.';
      verdict.tabIndex = -1;
      verdict.focus();
    };
    const known = h('button', { type: 'button', onclick: () => rate(true) }, 'Am știut');
    const buttons = h('div', { class: 'pair' }, known, h('button', { type: 'button', onclick: () => rate(false) }, 'Nu am știut'));
    back.append(
      ...(f.kind === 'formula' ? [] : [h('p', {}, h('strong', {}, `Răspuns: ${f.hide}`))]),
      renderBlock({ type: 'claim', claimId: f.claimId }, { claims, sources }), buttons, verdict);
    known.focus({ preventScroll: true });
  } }, 'Arată răspunsul');
  return h('article', { class: 'card card-flash', 'data-flash': f.claimId },
    h('header', { class: 'card-head' },
      h('span', { class: 'badge', 'aria-hidden': 'true' }, lessonId),
      h('a', { class: 'card-lesson', href: `#/lectie/${lessonId}` }, lessonTitle(lessonId)),
      h('span', { class: 'tag' }, 'Cartonaș')),
    h('h2', {}, title), front, show, back);
}

const reviewItem = (i: ReviewItem): HTMLElement => ('question' in i ? card(i.question, i.lessonId, true) : flashcard(i.flashcard, i.lessonId));

export function review(): Screen {
  const p = getProgress();
  const queue = reviewQueue(content.lessons, flashcards, p, today());
  const list = h('div', { class: 'feed' });
  const append = (from: number, focus: boolean): void => {
    const items = queue.slice(from, from + REVIEW_BATCH).map(reviewItem);
    const left = queue.length - from - items.length;
    const more = h('button', { type: 'button', class: 'primary', onclick: () => { end.remove(); append(from + REVIEW_BATCH, true); } }, 'Mai vreau');
    const end = h('section', { class: 'panel done' }, h('h2', {}, 'Gata pe azi'),
      left > 0 ? h('p', {}, `Mai ${left === 1 ? 'este unul' : `sunt ${left}`} de reluat. Poți continua acum sau mâine.`) : h('p', {}, 'Ai parcurs tot ce era de reluat azi.'),
      left > 0 && more);
    list.append(...items, end);
    if (focus) { const t = items[0]?.querySelector('h2'); t?.setAttribute('tabindex', '-1'); t?.focus(); }
  };
  if (queue.length) append(0, false);
  const weak = weakLessons(content.lessons, flashcards, p);
  return {
    title: 'Recapitulare',
    body: [
      h('ul', { class: 'panel rows menu' },
        h('li', {}, h('a', { href: '#/test' }, h('span', {}, 'Test pe modul'), h('span', { class: 'meta' }, `${TEST_MINUTES} minute`))),
        h('li', {}, h('a', { href: '#/fisa' }, h('span', {}, 'Fișa mea'), h('span', { class: 'meta' }, 'o pagină, de tipărit')))),
      ...(queue.length ? [h('p', { class: 'meta' }, queue.length === 1 ? 'Un card pentru azi.' : `${queue.length} carduri pentru azi.`)] : []),
      queue.length ? list : empty(Object.keys(p.seen).length ? 'Nimic de reluat azi.' : 'Cartonașele apar după ce citești primele carduri din lecții.'),
      ...(weak.length ? [h('section', { class: 'panel' }, h('h2', {}, 'Lecții de reluat'), h('p', {}, 'Aici ai greșit și încă nu ai răspuns corect de două ori la rând.'), lessonLinks(weak))] : []),
      h('section', { class: 'panel' }, h('h2', {}, 'Cum revin cardurile'),
        h('p', {}, 'Ce greșești revine mâine. Ce știi revine după 3, 7, 14, apoi 30 de zile, iar o greșeală o ia de la capăt.')),
    ],
  };
}

export function moduleTest(id: string): Screen | null {
  if (id === '') {
    return {
      title: 'Test pe modul',
      body: [
        h('p', { class: 'meta' }, `${TEST_QUESTIONS} întrebări în ${TEST_MINUTES} minute. Numărul și durata sunt alese de noi.`),
        h('ul', { class: 'panel rows menu' }, ...content.modules.map((m) => h('li', {}, h('a', { href: `#/test/${m.id}` },
          h('span', { class: 'num' }, String(m.id)), h('span', {}, m.title))))),
      ],
    };
  }
  const module = content.modules.find((m) => String(m.id) === id);
  if (!module) return null;
  const ids = new Set(module.lessons.map((l) => l.id));
  const lessons = content.lessons.filter((l) => ids.has(l.id));
  const box = h('div', { class: 'stack' });
  let timer = 0;

  const run = (): void => {
    const test = pickTest(lessons, Math.random);
    const picks: (number | undefined)[] = test.map(() => undefined);
    const end = Date.now() + TEST_MINUTES * 60_000;
    let at = 0;
    const clock = h('span', { class: 'clock' });
    const warning = h('p', { class: 'message', role: 'status' });
    const area = h('div', { class: 'stack' });

    const tick = (): void => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left <= 60 && !warning.textContent) warning.textContent = 'Mai ai un minut.';
      if (left === 0) finish(true);
    };

    const show = (focus: boolean): void => {
      const q = test[at]!;
      const title = h('h2', { id: 'test-q', tabindex: '-1' }, keepUnits(q.card.prompt));
      const options = q.order.map((i) => h('button', { type: 'button', class: 'option', 'aria-pressed': String(picks[at] === i), onclick: () => {
        picks[at] = i;
        options.forEach((b, n) => b.setAttribute('aria-pressed', String(q.order[n] === i)));
      } }, h('span', {}, q.card.options[i]!)));
      const last = at === test.length - 1;
      const step = (n: number) => (): void => { at += n; show(true); };
      area.replaceChildren(h('section', { class: 'card card-question' },
        h('p', { class: 'meta' }, `Întrebarea ${at + 1} din ${test.length}`), title,
        h('div', { class: 'options', role: 'group', 'aria-labelledby': 'test-q' }, ...options),
        h('div', { class: 'pair' },
          h('button', { type: 'button', 'aria-disabled': at === 0 && 'true', onclick: () => { if (at > 0) step(-1)(); } }, 'Înapoi'),
          last ? h('button', { type: 'button', class: 'primary', onclick: () => {
            const blank = picks.filter((x) => x === undefined).length;
            if (blank && !confirm(`Nu ai răspuns la ${blank === 1 ? 'o întrebare' : `${blank} întrebări`}. Termini testul?`)) return;
            finish(false);
          } }, 'Termină testul')
            : h('button', { type: 'button', class: 'primary', onclick: step(1) }, 'Următoarea'))));
      if (focus) title.focus();
    };

    const finish = (timeUp: boolean): void => {
      window.clearInterval(timer);
      test.forEach((q, i) => { const pick = picks[i]; if (pick !== undefined) update((p, d) => recordAnswer(p, q.card.id, pick === q.card.answer, d)); });
      const r = scoreTest(test, picks);
      const title = h('h2', { tabindex: '-1' }, `${r.right} din ${r.total} corecte`);
      box.replaceChildren(
        h('section', { class: 'panel' }, title, timeUp && h('p', {}, 'Timpul a expirat.'),
          h('p', {}, 'Întrebările greșite revin mâine în recapitulare.'),
          h('button', { type: 'button', onclick: run }, 'Alt test')),
        h('section', { class: 'panel' }, h('h2', {}, 'Lecții de reluat'), r.repeat.length ? lessonLinks(r.repeat) : h('p', {}, 'Niciuna. Ai răspuns corect la tot.')),
        h('div', { class: 'feed' }, ...test.map((q, i) => {
          const pick = picks[i];
          const ok = pick === q.card.answer;
          return h('section', { class: 'card' },
            h('p', { class: ok ? 'mark-ok' : 'mark-bad' }, ok ? 'Corect' : pick === undefined ? 'Fără răspuns' : 'Greșit'),
            h('h3', {}, keepUnits(q.card.prompt)),
            pick !== undefined && !ok && h('p', {}, `Ai ales: ${q.card.options[pick]}`),
            h('p', {}, h('strong', {}, `Răspuns: ${q.card.options[q.card.answer]}`)),
            ...q.card.explanation.map((b) => renderBlock(b, { claims, sources })), ...doubt(q.card));
        })));
      window.scrollTo(0, 0);
      title.focus({ preventScroll: true });
    };

    window.clearInterval(timer);
    timer = window.setInterval(tick, 500);
    box.replaceChildren(h('p', { class: 'test-bar', role: 'timer' }, 'Timp rămas: ', clock), warning, area);
    tick();
    show(true);
  };

  box.append(h('section', { class: 'panel' },
    h('p', {}, `${TEST_QUESTIONS} întrebări, din toate lecțiile scrise ale modulului. Ai ${TEST_MINUTES} minute, iar răspunsurile corecte le vezi la final.`),
    h('p', {}, 'Dacă ieși din ecran, testul se pierde.'),
    h('button', { type: 'button', class: 'primary', onclick: run }, 'Începe testul')));
  return { title: `Test: ${module.title}`, body: [box], mounted: () => () => window.clearInterval(timer) };
}

export function sheet(): Screen {
  const all = sheetItems(content.lessons, flashcards, claims, getProgress());
  const items = all.slice(0, SHEET_ITEMS);
  if (!items.length) return { title: 'Fișa mea', body: [empty('Fișa este goală. Aici se adună formulele și pragurile la care greșești.')] };
  return {
    title: 'Fișa mea',
    body: [
      h('section', { class: 'panel no-print' },
        h('p', {}, 'Formulele și pragurile la care ai greșit. Dispar după două răspunsuri corecte la rând, la termen.'),
        all.length > items.length && h('p', {}, `Pe pagină încap ${items.length}. Celelalte ${all.length - items.length} apar după ce le înveți pe acestea.`),
        h('button', { type: 'button', class: 'primary', onclick: () => window.print() }, 'Tipărește')),
      h('section', { class: 'panel sheet' },
        h('ul', {}, ...items.map(({ claim, lessonId }) => h('li', {},
          h('p', {}, keepUnits(claim.text)),
          claim.formula && /[=×√]/.test(claim.formula) && h('p', { class: 'formula' }, plainFormula(claim.formula)),
          h('p', { class: 'meta' }, `Lecția ${lessonId}. ${sources.get(claim.sourceId)?.title ?? ''}, ${claim.section}`)))),
        h('p', { class: 'meta' }, `Rewake, ${dateRo(today())}. Valorile sunt cele din sursele citate, nu limitele unui produs.`)),
    ],
  };
}
