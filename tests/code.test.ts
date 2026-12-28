import { describe, expect, it } from 'vitest';
import { codeRegion } from '../src/content/code.ts';
import { loadRawContent } from '../src/content/load-node.ts';
import { validateContent } from '../src/content/validate.ts';

const file = ['import x', '    # [start:a]', '    def f():', '        return 1', '    # [stop:a]', '# [start:b]', 'y', ''].join('\n');

describe('codul importat din lab/', () => {
  it('ia doar fragmentul și scoate indentarea comună', () => expect(codeRegion(file, 'a')).toBe('def f():\n    return 1'));
  it('fără fragment, dă fișierul fără marcaje', () => expect(codeRegion(file)).not.toContain('[start'));
  it.each([['lipsește', 'c'], ['nu se închide', 'b']])('respinge fragmentul care %s', (_n, region) => expect(codeRegion(file, region)).toBeNull());
  it('respinge un fișier lipsă', () => expect(codeRegion(undefined, 'a')).toBeNull());
  it('respinge conținutul care cere un fragment inexistent', () => {
    const raw = structuredClone(loadRawContent(process.cwd())) as { lessons: { cards: { teaser?: unknown[] }[] }[] };
    raw.lessons[0]!.cards.find((c) => c.teaser)!.teaser!.push({ type: 'code', file: 'placa.py', region: 'inventat' });
    expect(validateContent(raw).join()).toContain('inventat');
  });
});
