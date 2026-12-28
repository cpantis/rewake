import { PARTS, POINTS, SUPPLY, suspects, voltages } from '../fault-model.ts';
import { h } from './dom.ts';

const volts = (n: number): string => `${new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 }).format(n)}\u00a0V`;
/** Ordine fixă, ca exercițiul să treacă prin toate defectele. */
const ORDER = [1, 3, 0, 4, 2];

/** Alegi un punct, vezi tensiunea, restrângi zona. Valorile vin din fault-model.ts. */
export function faultFinder(start = 0): HTMLElement {
  let round = start;
  let measured = new Set<number>();
  let message = '';
  let solved = false;
  const good = voltages(null);
  const board = h('ol', { class: 'plain chain' });
  const status = h('p', { role: 'status' });
  const next = h('button', { type: 'button', onclick: () => { round++; measured = new Set(); message = ''; solved = false; draw(); board.querySelector('button')?.focus(); } }, 'Alt defect');

  const measure = (p: number) => (): void => { measured.add(p); message = `${POINTS[p]!}: ${volts(voltages(ORDER[round % ORDER.length]!)[p]!)}, față de ${volts(good[p]!)} pe placa bună.`; draw(`punct-${p}`); };
  const guess = (i: number) => (): void => {
    const open = ORDER[round % ORDER.length]!;
    const left = suspects(open, measured);
    if (left.length > 1) message = `Încă sunt ${left.length} piese posibile. Mai măsoară înainte să alegi.`;
    else if (i !== open) message = `${PARTS[i]!.name} nu se potrivește cu valorile măsurate.`;
    else { solved = true; message = `Corect. ${PARTS[i]!.name}: circuit întrerupt, găsit din ${measured.size} ${measured.size === 1 ? 'măsurare' : 'măsurări'}.`; }
    draw(`piesa-${i}`);
  };

  function draw(focus?: string): void {
    const open = ORDER[round % ORDER.length]!;
    const left = suspects(open, measured);
    board.replaceChildren(
      h('li', { class: 'node' }, h('span', {}, 'Plusul sursei'), h('strong', {}, volts(SUPPLY))),
      ...PARTS.flatMap((part, i) => [
        h('li', { class: left.includes(i) ? 'part' : 'part out' },
          h('span', {}, h('span', { class: 'name' }, part.name), h('span', { class: 'meta' }, left.includes(i) ? ' suspect' : ' exclus')),
          h('button', { type: 'button', id: `piesa-${i}`, 'aria-label': `Aici este defectul: ${part.name}`, onclick: guess(i) }, 'E defect')),
        i < POINTS.length
          ? h('li', { class: 'node' }, h('span', {}, `${POINTS[i]!} `, h('span', { class: 'meta' }, `bun: ${volts(good[i]!)}`)),
            measured.has(i) ? h('strong', { id: `punct-${i}`, tabindex: '-1' }, volts(voltages(open)[i]!))
              : h('button', { type: 'button', id: `punct-${i}`, 'aria-label': `Măsoară în ${POINTS[i]!}`, onclick: measure(i) }, 'Măsoară'))
          : h('li', { class: 'node' }, h('span', {}, 'Minusul sursei'), h('strong', {}, volts(0))),
      ]));
    status.textContent = message || 'Alege primul punct de test.';
    next.textContent = solved ? 'Următorul defect' : 'Alt defect';
    if (focus) document.getElementById(focus)?.focus();
  }
  draw();
  return h('section', { class: 'panel calc' }, h('h2', {}, 'Placa nu funcționează'),
    h('p', {}, 'Pe buclă este o singură întrerupere. Toate valorile sunt măsurate față de minusul sursei. Cât mai puține măsurări!'),
    status, board, next,
    h('h3', {}, 'Ipotezele modelului'),
    h('ul', {},
      h('li', {}, `${PARTS.filter((p) => p.ohms).map((p) => `${p.name}: ${p.ohms}\u00a0Ω`).join('. ')}. Valori alese.`),
      h('li', {}, 'Conectorul, siguranța și firul nu au rezistență.'),
      h('li', {}, 'Voltmetrul nu influențează circuitul.')));
}
