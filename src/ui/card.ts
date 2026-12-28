import type { Block, Card, Claim, Question, Source } from '../content/schema.ts';
import { labCode } from '../content/index.ts';
import { exampleText, plainFormula } from '../formulas.ts';
import { h } from './dom.ts';

export interface CardContext {
  lessonId: string;
  lessonTitle: string;
  claims: Map<string, Claim>;
  sources: Map<string, Source>;
  review?: boolean;
  onAnswer: (questionId: string, correct: boolean) => void;
}

let uid = 0;
const nextId = (): string => `x${++uid}`;

function disclosure(closed: string, open: string, className: string, body: HTMLElement): HTMLElement[] {
  body.id = nextId();
  body.hidden = true;
  const button = h('button', { type: 'button', class: className, 'aria-expanded': 'false', 'aria-controls': body.id }, closed);
  button.addEventListener('click', () => {
    body.hidden = !body.hidden;
    button.setAttribute('aria-expanded', String(!body.hidden));
    button.textContent = body.hidden ? closed : open;
  });
  return [button, body];
}

/** Leagă numărul de unitate cu spațiu nedespărțitor: „1500 V” rămâne pe un rând. */
export const keepUnits = (text: string): string => text.replace(/(\d) (?=[a-zµ]{0,2}[VAWJCΩF]\b|[kM]?Ω|[mcµ]?m\b|[kM]?Hz\b|m?s\b)/g, '$1\u00a0');

export function renderBlock(block: Block, ctx: Pick<CardContext, 'claims' | 'sources'>): HTMLElement {
  switch (block.type) {
    case 'placeholder': return h('p', { class: 'placeholder' }, 'Conținut în lucru');
    case 'analogy': return h('p', { class: 'marked' }, h('strong', {}, 'Analogie. '), keepUnits(block.text));
    case 'example': return h('p', { class: 'marked' }, h('strong', {}, 'Exemplu cu valori alese. '), keepUnits(exampleText(block)));
    case 'gap': return h('p', { class: 'placeholder' }, h('strong', {}, 'Fără sursă verificată: '), block.topic);
    case 'job': return h('p', { class: 'job' }, h('strong', {}, 'La job. '), block.text);
    case 'code': return h('figure', { class: 'code' },
      h('figcaption', {}, block.file.endsWith('.txt') ? 'Ieșirea reală a laboratorului' : `Cod din lab/${block.file}`),
      h('pre', { tabindex: '0' }, h('code', {}, labCode(block.file, block.region))));
    case 'safety': return h('p', {}, keepUnits(block.text));
    case 'claim': {
      const claim = ctx.claims.get(block.claimId);
      const source = claim && ctx.sources.get(claim.sourceId);
      if (!claim || !source) return h('p', { class: 'placeholder' }, 'Fără sursă verificată');
      const proof = h('div', { class: 'proof' },
        h('blockquote', { lang: 'en' }, claim.quote),
        h('p', {}, h('a', { href: claim.url, target: '_blank', rel: 'noopener noreferrer' }, source.title), `, ${claim.section}`),
        h('p', { class: 'meta' }, `Afirmația ${claim.id}, verificată la ${claim.checkedAt.split('-').reverse().join('.')}`));
      return h('div', { class: 'claim' },
        h('p', {}, keepUnits(claim.text)),
        // O formulă spusă doar în cuvinte se vede în citat; aici ar repeta textul în engleză.
        claim.formula && /[=×√]/.test(claim.formula) ? h('p', { class: 'formula' }, plainFormula(claim.formula)) : null,
        claim.needsHumanCheck ? h('p', { class: 'meta' }, 'În sursă formula este o imagine. Așteaptă comparația ta.') : null,
        ...disclosure('Sursă', 'Ascunde sursa', 'source-button', proof));
    }
  }
}

export const doubt = (q: Question): HTMLElement[] => (q.doubt ? [h('p', { class: 'marked' }, h('strong', {}, 'Întrebare de verificat. '), q.doubt)] : []);

function renderQuestion(card: Question, ctx: CardContext, titleId: string): HTMLElement[] {
  const result = h('div', { class: 'result', role: 'status' });
  const buttons = card.options.map((label, i) =>
    h('button', { type: 'button', class: 'option', onclick: () => choose(i) }, h('span', {}, label)));
  const choose = (picked: number): void => {
    if (result.hasChildNodes()) return;
    const correct = picked === card.answer;
    buttons.forEach((b, i) => {
      // aria-disabled, nu disabled: focusul de la tastatură rămâne pe loc.
      b.setAttribute('aria-disabled', 'true');
      if (i === card.answer) { b.classList.add('right'); b.append(h('span', { class: 'verdict' }, 'Corect')); }
      else if (i === picked) { b.classList.add('wrong'); b.append(h('span', { class: 'verdict' }, 'Alegerea ta')); }
    });
    result.append(
      h('p', {}, h('strong', {}, correct ? 'Răspuns corect.' : `Nu e corect. Răspunsul este: ${card.options[card.answer]}.`)),
      ...card.explanation.map((b) => renderBlock(b, ctx)), ...doubt(card));
    ctx.onAnswer(card.id, correct);
  };
  return [h('div', { class: 'options', role: 'group', 'aria-labelledby': titleId }, ...buttons), result];
}

export function renderCard(card: Card, ctx: CardContext): HTMLElement {
  const titleId = nextId();
  const title = h('h2', { id: titleId, tabindex: '-1' }, keepUnits(card.kind === 'question' ? card.prompt : card.title));
  const tag = card.kind === 'question' ? (ctx.review ? 'De reluat' : 'Întrebare') : card.kind === 'exercise' ? 'Exercițiu' : card.kind === 'safety' ? 'Siguranță' : null;
  const el = h('article', { class: `card card-${card.kind}`, 'aria-labelledby': titleId, 'data-card': card.id },
    h('header', { class: 'card-head' },
      h('span', { class: 'badge', 'aria-hidden': 'true' }, ctx.lessonId),
      h('a', { class: 'card-lesson', href: `#/lectie/${ctx.lessonId}` }, ctx.lessonTitle),
      tag && h('span', { class: 'tag' }, tag)),
    title);

  if (card.kind === 'question') el.append(...renderQuestion(card, ctx, titleId));
  if (card.kind === 'safety') el.append(...card.body.map((b) => renderBlock(b, ctx)));
  if (card.kind === 'exercise') {
    el.append(h('p', {}, keepUnits(card.prompt)),
      ...(card.link ? [h('a', { class: 'button', href: card.link.href, download: card.link.href.endsWith('.csv') }, card.link.label)] : []),
      ...disclosure('Arată rezolvarea', 'Ascunde rezolvarea', 'solve-button', h('div', { class: 'more' }, ...card.solution.map((b) => renderBlock(b, ctx)))));
  }
  if (card.kind === 'learn') {
    el.append(...card.teaser.map((b) => renderBlock(b, ctx)));
    if (card.figure?.type === 'svg') el.append(h('img', { class: 'figure', src: card.figure.src, alt: card.figure.alt }));
    if (card.figure?.type === 'placeholder') el.append(h('div', { class: 'figure figure-empty' }, 'Schemă în lucru'));
    if (card.more) el.append(...disclosure('Mai mult', 'Mai puțin', 'more-button', h('div', { class: 'more' }, ...card.more.map((b) => renderBlock(b, ctx)))));
  }
  // Santinela de la final: cardul contează ca văzut când se ajunge aici.
  el.append(h('span', { class: 'end-mark', 'data-end': card.id, 'aria-hidden': 'true' }));
  return el;
}

const DWELL_MS = 1000;

/** Marchează cardul ca văzut după ce finalul lui stă pe ecran o secundă. */
export function watchSeen(root: ParentNode, onSeen: (cardId: string) => void): () => void {
  const timers = new Map<Element, number>();
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      window.clearTimeout(timers.get(e.target));
      if (!e.isIntersecting) continue;
      timers.set(e.target, window.setTimeout(() => {
        observer.unobserve(e.target);
        onSeen((e.target as HTMLElement).dataset.end!);
      }, DWELL_MS));
    }
  });
  root.querySelectorAll('.card:not(.card-question) [data-end]').forEach((el) => observer.observe(el));
  return () => { observer.disconnect(); timers.forEach((t) => window.clearTimeout(t)); };
}
