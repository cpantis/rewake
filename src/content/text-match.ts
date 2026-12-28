/** Aduce la aceeași formă doar spațiile, ghilimelele, liniuțele și ligaturile din PDF. Nimic aproximativ. */
export const normalize = (t: string): string => t
  .replace(/\u00ad/g, '')
  .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl')
  // Semnul × dintr-un PDF NIST, extras greșit din cauza fontului.
  .replace(/ൈ/g, '×')
  .replace(/[‘’‚‛′`]/g, "'")
  .replace(/[“”„‟″«»]/g, '"')
  .replace(/[‐‑‒–—―−]/g, '-')
  .replace(/\s+/g, ' ')
  .trim();

const UNITS: Record<string, string> = {
  '%': '%', 'percent': '%', 'la sută': '%',
  'v': 'V', 'volt': 'V', 'volts': 'V', 'volți': 'V', 'mv': 'mV', 'millivolts': 'mV', 'kv': 'kV',
  'a': 'A', 'amp': 'A', 'amps': 'A', 'amperes': 'A', 'amperi': 'A', 'ma': 'mA', 'milliamps': 'mA', 'milliamperes': 'mA', 'miliamperi': 'mA', 'µa': 'µA', 'μa': 'µA',
  'w': 'W', 'watts': 'W', 'wați': 'W', 'mw': 'mW', 'kw': 'kW',
  'ω': 'Ω', 'ohm': 'Ω', 'ohms': 'Ω', 'ohmi': 'Ω', 'kω': 'kΩ', 'mω': 'MΩ',
  'hz': 'Hz', 'hertz': 'Hz', 'khz': 'kHz', 'mhz': 'MHz',
  'mm': 'mm', 'cm': 'cm', 'm': 'm', 'mil': 'mil', 's': 's', 'ms': 'ms',
};
const UNIT = Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|');
const WORDS: Record<string, number> = {
  two: 2, both: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, hundred: 100, thousand: 1000,
  doi: 2, două: 2, ambele: 2, ambii: 2, trei: 3, patru: 4, cinci: 5, șase: 6, șapte: 7, opt: 8, nouă: 9, zece: 10, unsprezece: 11, doisprezece: 12, douăsprezece: 12, sută: 100, mie: 1000,
};

export interface Num { value: string; unit?: string; raw: string }

/**
 * Numerele dintr-un text. „1,33” și „1.33” sunt același număr.
 * `thousands`: în sursele în engleză „1,000” înseamnă o mie; în română scriem 1000.
 */
export function numbersIn(input: string, thousands: boolean): Num[] {
  let t = normalize(input);
  if (thousands) t = t.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,])/g, (m) => m.replaceAll(',', ''));
  const found: Num[] = [];
  // Etichete precum R1 sau D8 se compară ca text întreg.
  for (const m of t.matchAll(/(?<![\p{L}\p{N}])\p{L}+\d+(?!\p{N})/gu)) found.push({ value: m[0].toLowerCase(), raw: m[0] });
  const re = new RegExp(`(?<![\\p{L}\\d.,])((?<=^|[\\s(±])-)?(\\d+(?:[.,]\\d+)?|[.,]\\d+)(?:[\\s-]?(${UNIT})(?![\\p{L}\\d]))?`, 'giu');
  for (const m of t.matchAll(re)) {
    const unit = m[3] ? UNITS[m[3].toLowerCase()] : undefined;
    // Tabelul ignoră majusculele, dar M (mega) și m (mili) diferă de un miliard de ori.
    const prefix = m[3]?.[0];
    // „Mil” este doar „mil” scris cu majusculă, nu un prefix.
    const exact = unit && unit !== 'mil' && unit.length > 1 && m[3]!.length === unit.length && (prefix === 'M' || prefix === 'm') ? prefix + unit.slice(1) : unit;
    found.push({ value: String(Number(`${m[1] ? '-' : ''}${m[2]!.replace(',', '.')}`)), ...(exact && { unit: exact }), raw: m[0].trim() });
  }
  for (const m of t.matchAll(/(?<!\p{L})\p{L}+(?!\p{L})/gu)) {
    const n = WORDS[m[0].toLowerCase()];
    if (n !== undefined && Object.hasOwn(WORDS, m[0].toLowerCase())) found.push({ value: String(n), raw: m[0] });
  }
  return found;
}

/** Numerele din textul românesc care nu apar în citat sau apar cu altă unitate. */
export function numbersNotInQuote(ro: string, quotes: string[]): string[] {
  const source = quotes.flatMap((q) => numbersIn(q, true));
  return numbersIn(ro, false).filter((n) => {
    const same = source.filter((s) => s.value === n.value);
    if (same.length === 0) return true;
    return n.unit !== undefined && same.every((s) => s.unit !== undefined && s.unit !== n.unit);
  }).map((n) => n.raw);
}
