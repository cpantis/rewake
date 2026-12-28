import { expect, it } from 'vitest';
// @ts-expect-error script JavaScript, fără tipuri
import { htmlToText, pagesToText } from '../scripts/extract-text.mjs';

it('PDF: păstrează cratima de la capătul rândului și numărul paginii', () => {
  expect(pagesToText('that in-\n  tolerance attributes\n\fnext')).toBe('[[pagina 1]]\nthat in-tolerance attributes\n\n[[pagina 2]]\nnext');
});
it('PDF: nu lipește o liniuță de listă', () => expect(pagesToText('a -\nb')).toBe('[[pagina 1]]\na -\nb'));
it('HTML: separă blocurile, păstrează indicii și scoate scripturile', () => {
  const html = '<style>x{}</style><p>C<sub>p</sub> &gt; 1.33</p><p>doi</p><script>rau()</script><table><tr><td>a</td><td>b</td></tr></table>';
  expect(htmlToText(Buffer.from(html), 'text/html; charset=utf-8')).toBe('Cp > 1.33\n\ndoi\n\na b');
});
it('HTML: respectă setul de caractere al paginii', () => {
  expect(htmlToText(Buffer.from([0x3c, 0x70, 0x3e, 0xb1, 0x35]), 'text/html; charset=ISO-8859-1')).toBe('±5');
});
