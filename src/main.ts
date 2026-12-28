import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './style.css';
import { startPwa } from './pwa.ts';
import { h, icon, type IconName } from './ui/dom.ts';
import * as r from './ui/review.ts';
import * as n from './ui/plan.ts';
import * as s from './ui/screens.ts';

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '', label: 'Acasă', icon: 'home' },
  { path: 'module', label: 'Module', icon: 'modules' },
  { path: 'exercitii', label: 'Exerciții', icon: 'practice' },
  { path: 'recapitulare', label: 'Reia', icon: 'review' },
  { path: 'meniu', label: 'Meniu', icon: 'menu' },
];

const ROUTES: Record<string, () => s.Screen> = {
  fisa: r.sheet, '': s.home, module: s.modules, exercitii: s.practice, recapitulare: r.review, meniu: s.menu,
  glosar: s.glossary, surse: s.sourcesScreen, despre: s.about, 'exercitiul-zilei': n.daily, progres: s.progressScreen,
};

const main = document.getElementById('main')!;
const nav = document.getElementById('nav')!;
const link = (t: { path: string; label: string; icon: IconName }, className: string) =>
  h('li', { class: className }, h('a', { href: `#/${t.path}`, 'data-path': t.path }, icon(t.icon), h('span', {}, t.label)));
nav.append(h('ul', {}, ...TABS.map((t) => link(t, t.path === 'meniu' ? 'phone-only' : '')), ...s.MORE.map((t) => link(t, 'desktop-only'))));

let unmount: (() => void) | undefined;

function render(moveFocus: boolean): void {
  unmount?.();
  const [path = '', param = ''] = location.hash.replace(/^#\/?/, '').split('/');
  const screen = (path === 'lectie' ? s.lesson(param) : path === 'calculator' ? s.calculator(param) : path === 'test' ? r.moduleTest(param) : path === '90-zile' ? n.plan90(param) : Object.hasOwn(ROUTES, path) ? ROUTES[path]!() : null)
    ?? { title: 'Pagina nu există', body: [h('a', { class: 'button', href: '#/' }, 'Mergi la Acasă')] };
  const title = h('h1', { tabindex: '-1' }, screen.title);
  main.replaceChildren(title, ...screen.body);
  document.title = path === '' ? 'Rewake' : `${screen.title} · Rewake`;

  const inMenu = s.MORE.some((m) => m.path === path);
  nav.querySelectorAll<HTMLElement>('[data-path]').forEach((a) => {
    const p = a.dataset.path;
    if (p === path || (path === 'lectie' && p === 'module') || ((path === 'calculator' || path === 'exercitiul-zilei') && p === 'exercitii') || ((path === 'test' || path === 'fisa') && p === 'recapitulare')) a.setAttribute('aria-current', 'page');
    else if (inMenu && p === 'meniu') a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  if (moveFocus) title.focus({ preventScroll: true });
  unmount = screen.mounted?.();
}

document.getElementById('skip')!.addEventListener('click', () => main.querySelector('h1')?.focus());
window.addEventListener('hashchange', () => render(true));
render(false);
startPwa();
