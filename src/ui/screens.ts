import { content, gaps, lessonTitle, verifiedAt } from '../content/index.ts';
import type { Card, Lesson } from '../content/schema.ts';
import { buildFeed, lessonProgress, nextLesson } from '../feed.ts';
import { emptyProgress, extendSession, forDay, markSeen, parseProgress, recordAnswer } from '../progress.ts';
import { getProgress, setProgress, storageFailed, today, update } from '../store.ts';
import { canInstall, install } from '../pwa.ts';
import { calculators as sheets } from './calculators.ts';
import { simulators } from './simulators.ts';
import { renderBlock, renderCard, watchSeen } from './card.ts';
import { h, icon, type IconName } from './dom.ts';

export interface Screen { title: string; body: HTMLElement[]; mounted?: () => (() => void) }

export const claims = new Map(content.claims.map((c) => [c.id, c]));
export const sources = new Map(content.sources.map((s) => [s.id, s]));

export const card = (c: Card, lessonId: string, review = false): HTMLElement =>
  renderCard(c, {
    lessonId, review, claims, sources, lessonTitle: lessonTitle(lessonId),
    onAnswer: (id, correct) => update((p, d) => recordAnswer(p, id, correct, d)),
  });

const goal = (l: Lesson | undefined): HTMLElement | null => (l?.goal ? h('p', { class: 'goal' }, h('strong', {}, 'La final vei ști: '), l.goal) : null);

export const empty = (text: string): HTMLElement => h('p', { class: 'panel empty' }, text);
const meter = (done: number, total: number, label: string): HTMLElement =>
  h('progress', { value: String(done), max: String(Math.max(total, 1)), 'aria-label': label });

export function home(): Screen {
  const count = h('p', { class: 'meta', role: 'status' });
  const bar = h('progress', { 'aria-label': 'Carduri văzute azi' });
  const list = h('div', { class: 'feed' });
  let stop = (): void => {};

  const refreshCount = (): void => {
    const { seen, budget } = forDay(getProgress(), today()).day;
    count.textContent = `${Math.min(seen, budget)} din ${budget} carduri azi`;
    bar.max = budget;
    bar.value = Math.min(seen, budget);
  };

  const append = (focus: boolean): void => {
    const feed = buildFeed(content.lessons, getProgress(), today());
    // La prelungire, cardurile încă necitite sunt deja pe ecran.
    const shown = new Set([...list.querySelectorAll<HTMLElement>('[data-card]')].map((e) => e.dataset.card));
    const added = feed.items.filter((i) => !shown.has(i.card.id)).flatMap((i) => {
      const el = card(i.card, i.lessonId, i.review);
      const l = content.lessons.find((x) => x.id === i.lessonId);
      const intro = !i.review && l?.cards[0] === i.card ? goal(l) : null;
      return intro ? [intro, el] : [el];
    });
    const more = h('button', { type: 'button', class: 'primary', onclick: () => {
      update(extendSession);
      end.remove();
      append(true);
    } }, 'Mai vreau o sesiune');
    const end = feed.hasMore
      ? h('section', { class: 'panel done' }, h('h2', {}, 'Gata pe azi'), h('p', {}, 'Revino mâine. Întrebările greșite reapar atunci.'), more)
      : h('section', { class: 'panel done' }, h('h2', {}, 'Ai ajuns la zi'), h('p', {}, 'Cardurile noi apar pe măsură ce lecțiile sunt gata.'),
          h('a', { class: 'button', href: '#/module' }, 'Vezi modulele'));
    list.append(...added, end);
    refreshCount();
    if (focus) (added.find((e) => e.dataset.card)?.querySelector('h2') ?? end.querySelector('h2'))?.focus();
    stop();
    stop = watchSeen(list, (id) => { update((p, d) => markSeen(p, id, d)); refreshCount(); });
  };

  return {
    title: 'Azi',
    body: [h('div', { class: 'today' }, count, bar), list],
    mounted: () => { append(false); return () => stop(); },
  };
}

export function modules(): Screen {
  const p = getProgress();
  const next = nextLesson(content.lessons, p);
  return {
    title: 'Module',
    body: [
      ...(next ? [h('a', { class: 'button primary', href: `#/lectie/${next.id}` }, `Continuă: ${next.id} ${lessonTitle(next.id)}`)] : []),
      ...content.modules.map((m) => {
        const rows = m.lessons.map((l) => ({ ...l, ...lessonProgress(content.lessons.find((x) => x.id === l.id), p) }));
        const finished = rows.filter((r) => r.total > 0 && r.done === r.total).length;
        return h('section', { class: 'panel' },
          h('h2', {}, `${m.id}. ${m.title}`),
          h('p', { class: 'meta' }, `${finished} din ${rows.length} lecții terminate`),
          meter(finished, rows.length, `Progres modul ${m.id}`),
          h('ul', { class: 'rows' }, ...rows.map((r) => h('li', {}, h('a', { href: `#/lectie/${r.id}` },
            h('span', { class: 'num' }, r.id), h('span', {}, r.title),
            h('span', { class: 'meta' }, r.total === 0 ? 'în lucru' : r.done === r.total ? 'gata' : `${r.done}/${r.total}`))))));
      }),
    ],
  };
}

export function lesson(id: string): Screen | null {
  const all = content.modules.flatMap((m) => m.lessons);
  const i = all.findIndex((l) => l.id === id);
  const meta = all[i];
  if (!meta) return null;
  const written = content.lessons.find((l) => l.id === id);
  const cards = written?.cards;
  const tools = Object.entries(simulators).filter(([, x]) => x.lessons.includes(id));
  const list = h('div', { class: 'feed' }, ...(cards?.map((c) => card(c, id)) ?? [empty('Conținut în lucru')]));
  const link = (l: typeof meta | undefined, label: string) => l ? h('a', { class: 'button', href: `#/lectie/${l.id}` }, `${label}: ${l.id}`) : h('span');
  return {
    title: `${id} ${meta.title}`,
    body: [
      ...(written?.status === 'draft' ? [h('p', { class: 'meta' }, 'Ciornă: textul așteaptă verificarea ta.')] : []),
      ...[goal(written)].filter((e) => e !== null),
      list,
      ...(tools.length ? [h('section', { class: 'panel' }, h('h2', {}, 'Vezi și în simulator'), h('ul', { class: 'rows' }, ...tools.map(toolRow)))] : []),
      h('nav', { class: 'pager', 'aria-label': 'Lecții vecine' }, link(all[i - 1], 'Înapoi'), link(all[i + 1], 'Înainte')),
    ],
    mounted: () => watchSeen(list, (c) => update((p, d) => markSeen(p, c, d))),
  };
}

const calculators: Record<string, { title: string; tag: string; body: (claim: (id: string) => HTMLElement) => HTMLElement[] }> = { ...sheets, ...simulators };
const toolRow = ([id, c]: [string, { title: string; tag: string }]): HTMLElement => h('li', {}, h('a', { href: `#/calculator/${id}` },
  h('span', {}, c.title), h('span', { class: 'meta' }, c.tag)));

export const practice = (): Screen => ({
  title: 'Exerciții și simulatoare',
  body: [
    h('ul', { class: 'panel rows menu' }, h('li', {}, h('a', { href: '#/exercitiul-zilei' }, h('span', {}, 'Exercițiul zilei'), h('span', { class: 'meta' }, '10 minute')))),
    h('section', { class: 'panel' }, h('h2', {}, 'Simulatoare'), h('ul', { class: 'rows' }, ...Object.entries(simulators).map(toolRow))),
    h('section', { class: 'panel' }, h('h2', {}, 'Calculatoare și foi de lucru'),
      h('ul', { class: 'rows' }, ...Object.entries(sheets).map(toolRow))),
    h('section', { class: 'panel' }, h('h2', {}, 'Exerciții din lecții'),
      h('ul', { class: 'rows' }, ...content.lessons.flatMap((l) => l.cards.filter((c) => c.kind === 'exercise').map((c) => h('li', {},
        h('a', { href: `#/lectie/${l.id}` }, h('span', { class: 'num' }, l.id), h('span', {}, c.title))))))),
  ],
});

export function calculator(id: string): Screen | null {
  if (!Object.hasOwn(calculators, id)) return null;
  const c = calculators[id]!;
  return { title: c.title, body: c.body((claimId) => renderBlock({ type: 'claim', claimId }, { claims, sources })) };
}

export const glossary = (): Screen => ({
  title: 'Glosar engleză–română',
  body: content.glossary.length
    ? [h('dl', { class: 'panel' }, ...content.glossary.flatMap((g) => [h('dt', { lang: 'en' }, g.en), h('dd', {}, g.ro)]))]
    : [empty('Conținut în lucru')],
});

const SOURCE_GROUPS = [
  ['acceptată', 'Surse acceptate'],
  ['propusă', 'Așteaptă aprobarea'],
  ['blocată', 'Nu s-au putut descărca'],
  ['respinsă', 'Respinse'],
] as const;

export const sourcesScreen = (): Screen => ({
  title: 'Surse',
  body: [
    ...SOURCE_GROUPS.map(([status, label]) => [label, content.sources.filter((s) => s.status === status)] as const)
      .filter(([, list]) => list.length > 0)
      .map(([label, list]) => h('section', { class: 'panel' }, h('h2', {}, `${label} (${list.length})`),
        h('ul', { class: 'plain sources' }, ...list.map((s) => h('li', {},
          h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', lang: 'en' }, s.title),
          h('p', {}, s.topics.join(', ')),
          h('p', { class: 'meta' }, `${s.author.replace(/\.$/, '')}. Accesat la ${s.accessedAt.split('-').reverse().join('.')}. Licență: ${s.license}`)))))),
    h('section', { class: 'panel' }, h('h2', {}, 'Fără sursă verificată'),
      h('p', {}, 'Despre aceste subiecte aplicația nu afirmă nimic până nu există o sursă bună.'),
      h('ul', { class: 'plain' }, ...gaps.map((g) => h('li', {}, g)))),
  ],
});

const roDate = (iso: string): string => iso.split('-').reverse().join('.');

export function about(): Screen {
  const used = new Set(content.claims.map((c) => c.sourceId));
  const drafts = content.lessons.filter((l) => l.status !== 'published').length;
  return {
    title: 'Despre',
    body: [
      h('section', { class: 'panel' }, h('h2', {}, 'Material de învățare'),
        h('p', {}, 'Rewake este un material de învățare. Nu înlocuiește instruirea și procedurile de la locul de muncă.'),
        h('p', {}, 'La locul de muncă urmezi instruirea și procedurile angajatorului. Nu lucrezi pe un stand fără instruire și autorizare.')),
      h('section', { class: 'panel' }, h('h2', {}, 'Cât de verificat este'),
        h('p', {}, `Ultima verificare automată a citatelor: ${roDate(verifiedAt)}. Fiecare dintre cele ${content.claims.length} de afirmații are un citat găsit atunci în textul sursei.`),
        h('p', {}, 'Verificarea automată caută citatul și numerele. Nu poate garanta că explicația în română este înțeleasă corect.'),
        drafts > 0 && h('p', {}, `${drafts} din ${content.lessons.length} lecții sunt „Ciornă”: un om nu le-a comparat încă până la capăt cu sursele.`)),
      h('section', { class: 'panel' }, h('h2', {}, 'Datele tale'),
        h('p', {}, 'Progresul și jurnalul rămân doar în browserul acestui dispozitiv. Aplicația nu are cont și nu le trimite nicăieri.'),
        h('p', {}, h('a', { href: '#/progres' }, 'Exportă sau șterge progresul'))),
      h('section', { class: 'panel' }, h('h2', {}, 'Licențele surselor'),
        h('p', {}, 'Explicațiile și schemele sunt făcute pentru Rewake. Din surse apar doar citate scurte, cu legătură la pagina originală. Drepturile asupra lor rămân ale autorilor.'),
        h('ul', { class: 'plain sources' }, ...content.sources.filter((s) => used.has(s.id)).map((s) => h('li', {},
          h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', lang: 'en' }, s.title),
          h('p', { class: 'meta' }, `${s.author.replace(/\.$/, '')}. Licență: ${s.license}`)))),
        h('p', {}, h('a', { href: '#/surse' }, 'Toate sursele, inclusiv cele blocate'))),
      h('section', { class: 'panel' }, h('h2', {}, 'Fontul'),
        h('p', {}, h('span', { lang: 'en' }, 'Atkinson Hyperlegible Next'), ', sub ', h('a', { href: 'https://openfontlicense.org', target: '_blank', rel: 'noopener noreferrer', lang: 'en' }, 'SIL Open Font License 1.1'), '.')),
    ],
  };
}

export const MORE: { path: string; label: string; icon: IconName }[] = [
  { path: 'glosar', label: 'Glosar', icon: 'glossary' },
  { path: 'surse', label: 'Surse', icon: 'sources' },
  { path: '90-zile', label: 'Primele 90 de zile', icon: 'plan' },
  { path: 'progres', label: 'Progres și date', icon: 'progress' },
  { path: 'despre', label: 'Despre', icon: 'about' },
];

export const menu = (): Screen => ({
  title: 'Meniu',
  body: [h('ul', { class: 'panel rows menu' }, ...MORE.map((m) => h('li', {}, h('a', { href: `#/${m.path}` }, icon(m.icon), h('span', {}, m.label)))))],
});

export function progressScreen(): Screen {
  const message = h('p', { role: 'status', class: 'message' });
  if (storageFailed()) message.textContent = 'Browserul nu permite salvarea. Progresul se pierde la închidere.';

  const file = h('input', { type: 'file', accept: 'application/json,.json', id: 'import-file', onchange: async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    const parsed = parseProgress(await chosen.text());
    file.value = '';
    if (!parsed) { message.textContent = 'Fișierul nu este un export Rewake valid. Progresul tău nu s-a schimbat.'; return; }
    if (!confirm('Progresul de pe acest dispozitiv va fi înlocuit cu cel din fișier. Continui?')) return;
    setProgress(parsed);
    message.textContent = 'Progres importat.';
  } });

  const exportFile = (): void => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getProgress(), null, 2)], { type: 'application/json' }));
    h('a', { href: url, download: `rewake-progres-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    message.textContent = 'Fișierul de progres a fost creat.';
  };

  const erase = (): void => {
    if (!confirm('Ștergi tot progresul de pe acest dispozitiv? Nu se poate anula.')) return;
    setProgress(emptyProgress(today()));
    message.textContent = 'Progres șters.';
  };

  return {
    title: 'Progres și date',
    body: [
      message,
      h('section', { class: 'panel' }, h('h2', {}, 'Copie de siguranță'),
        h('p', {}, 'Progresul stă doar pe acest dispozitiv. Exportă-l dacă schimbi telefonul sau browserul.'),
        h('button', { type: 'button', class: 'primary', onclick: exportFile }, 'Exportă progresul'),
        h('label', { for: 'import-file', class: 'field' }, 'Importă dintr-un fișier'), file),
      h('section', { class: 'panel' }, h('h2', {}, 'Instalare'),
        canInstall()
          ? h('button', { type: 'button', onclick: () => void install() }, 'Instalează aplicația')
          : h('p', {}, 'Din meniul browserului alege „Instalează aplicația” sau „Adaugă la ecranul principal”.')),
      h('section', { class: 'panel' }, h('h2', {}, 'Ștergere'),
        h('p', {}, 'Jurnalul, planul și competențele au copia și ștergerea lor, în ', h('a', { href: '#/90-zile' }, 'Primele 90 de zile'), '.'),
        h('button', { type: 'button', class: 'danger', onclick: erase }, 'Șterge progresul')),
    ],
  };
}
