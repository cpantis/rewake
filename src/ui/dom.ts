type Child = Node | string | null | undefined | false;
type Props = Record<string, string | boolean | ((e: Event) => void) | undefined>;

/** Creează un element. Textul intră mereu ca text, niciodată ca HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (typeof value === 'function') el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return el;
}

const PATHS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  modules: 'M4 5h16v5H4zM4 14h16v5H4z',
  practice: 'M3 12h4l2.5-7 5 14 2.5-7h4',
  review: 'M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  glossary: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 9h6M9 13h6',
  sources: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  plan: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5',
  about: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 11v6M12 7.5v.5',
  progress: 'M5 20V11M12 20V4M19 20v-6',
} as const;
export type IconName = keyof typeof PATHS;

export function icon(name: IconName): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}
