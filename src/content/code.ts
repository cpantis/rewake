/** Fișierele din lab/ care pot apărea în lecții. Codul se importă de aici, nu se rescrie de mână. */
export const LAB_FILES = [
  'instrumente.yaml', 'salut.py', 'placa.py', 'ruleaza.py',
  'PLACA-FICTIVA-001.txt', 'PLACA-FICTIVA-002.txt', 'PLACA-FICTIVA-003.txt',
];

/** Fragmentul dintre „# [start:nume]” și „# [stop:nume]”, fără indentarea comună. Fără nume: tot fișierul. Null dacă lipsește. */
export function codeRegion(source: string | undefined, region?: string): string | null {
  if (source === undefined) return null;
  let lines = source.split('\n');
  if (region) {
    const at = (kind: string): number[] => lines.flatMap((l, i) => (l.trim() === `# [${kind}:${region}]` ? [i] : []));
    const [start, stop] = [at('start'), at('stop')];
    if (start.length !== 1 || stop.length !== 1 || stop[0]! <= start[0]!) return null;
    lines = lines.slice(start[0]! + 1, stop[0]);
  }
  lines = lines.filter((l) => !/^\s*# \[(start|stop):\w+\]$/.test(l));
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.search(/\S/)));
  const text = lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join('\n').trim();
  return text || null;
}
