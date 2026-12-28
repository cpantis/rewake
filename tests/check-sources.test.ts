import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const filler = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');

test('check-sources deosebește: neschimbat, schimbat, citat dispărut, pagină dispărută, refuz', async () => {
  const bodies: Record<string, string> = {
    '/same': filler, '/moved': `${filler} new line. The quote stays here.`, '/lost': `${filler} something else.`,
  };
  const server = createServer((req, res) => {
    const body = bodies[req.url!];
    if (body) res.setHeader('Content-Type', 'text/plain').end(body);
    else res.writeHead(req.url === '/refused' ? 403 : 404).end();
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const root = mkdtempSync(join(tmpdir(), 'rewake-check-'));
  try {
    mkdirSync(join(root, 'content/claims'), { recursive: true });
    const print = (path: string) => ({ file: '01.txt', url: base + path, sha256: sha(filler) });
    writeFileSync(join(root, 'content/source-fingerprints.json'), JSON.stringify({ A: ['/same', '/moved', '/lost', '/gone', '/refused'].map(print) }));
    writeFileSync(join(root, 'content/claims/x.json'), JSON.stringify(['/moved', '/lost'].map((p) => ({ id: `x${p}`, sourceId: 'A', url: `${base}${p}#s`, quote: 'The quote stays here.' }))));
    const run = await new Promise<{ code: unknown; out: string }>((ok) => {
      execFile(process.execPath, [resolve('scripts/check-sources.mjs')], { cwd: root }, (e, out) => ok({ code: e?.code ?? 0, out }));
    });
    expect(run.out).toContain('Pagini: 5. Neschimbate: 1.');
    expect(run.out).toContain('/moved\n    toate cele 1 citate sunt încă acolo');
    expect(run.out).toContain('/lost\n    CITATE DISPĂRUTE: x/lost');
    expect(run.out).toMatch(/Dispărute\..*\n {2}A: răspuns 404 \S+\/gone/);
    expect(run.out).toMatch(/Refuză.*\n {2}A: răspuns 403 \S+\/refused/);
    expect(run.code).toBe(1);
    expect(readdirSync(root)).toEqual(['content']);
  } finally { server.close(); rmSync(root, { recursive: true }); }
}, 20_000);
