// Generează datele simulate, cu seed fix: aceleași valori la fiecare rulare.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

function normal(seed) {
  let a = seed;
  const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return (m, s) => m + s * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}
const ro = (n, d) => n.toFixed(d).replace('.', ',');

const g = normal(5);
const gage = Array.from({ length: 25 }, () => ro(g(5.006, 0.01), 3)).join(' ');
const file = 'src/sample-data.ts';
writeFileSync(file, readFileSync(file, 'utf8').replace(/(GAGE_SAMPLE = ')[^']*/, `$1${gage}`));

const v = normal(15);
const rows = Array.from({ length: 100 }, (_, i) => {
  const stand = i % 2 ? 'B' : 'A';
  const volts = Number(v(stand === 'A' ? 5.0 : 5.08, 0.1).toFixed(3));
  return `P${String(i + 1).padStart(3, '0')};${stand};${ro(volts, 3)};${volts >= 4.75 && volts <= 5.25 ? 'PASS' : 'FAIL'}`;
});
mkdirSync('public/date', { recursive: true });
writeFileSync('public/date/placi-simulate.csv', `placa;stand;tensiune_V;rezultat\r\n${rows.join('\r\n')}\r\n`);
