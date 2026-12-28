// Testează dist/ într-un browser real, cu antetele din vercel.json. Rulează întâi `npm run build`.
import assert from 'node:assert/strict';
import { existsSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const OUT = 'e2e/output';
mkdirSync(OUT, { recursive: true });
const rules = JSON.parse(readFileSync('vercel.json', 'utf8')).headers.map((r) => ({ re: new RegExp(`^${r.source}$`), headers: r.headers }));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

async function serve(dir) {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    try {
      const file = normalize(path === '/' ? '/index.html' : path);
      const body = readFileSync(join(dir, file));
      if (TYPES[extname(file)]) res.setHeader('Content-Type', TYPES[extname(file)]);
      for (const r of rules) if (r.re.test(path)) for (const { key, value } of r.headers) res.setHeader(key, value);
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } };
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const main = await serve('dist');
const phone = { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const desktop = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 };

async function open(options, url = main.url) {
  const context = await browser.newContext({ locale: 'ro-RO', ...options });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  return { context, page, errors, done: async () => { assert.deepEqual(errors, []); await context.close(); } };
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); };
const lessons = JSON.parse(readFileSync('content/modules.json', 'utf8')).flatMap((m) => m.lessons.map((l) => `content/lessons/${l.id}.json`))
  .filter((f) => existsSync(f)).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const allCards = lessons.flatMap((l) => l.cards);
/** Prima întrebare din feed și textele ei, citite din conținut. */
const Q = allCards.find((c) => c.kind === 'question');
const RIGHT = Q.options[Q.answer];
const WRONG = Q.options[(Q.answer + 1) % Q.options.length];
const option = (page, name) => page.locator('.card-question').first().getByRole('button', { name });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rewake.progress.v1')));
/** Citește feedul ca un om: fiecare final de card stă pe ecran până e numărat. */
async function readAll(page) {
  // Cardurile citite în sesiunile dinainte rămân pe ecran; le parcurgi doar pe cele noi.
  for (const id of await page.locator('.card:not(.card-question)').evaluateAll((els) => {
    const { seen } = JSON.parse(localStorage.getItem('rewake.progress.v1') ?? '{"seen":{}}');
    return els.map((e) => e.dataset.card).filter((k) => !seen[k]);
  })) {
    await page.locator(`[data-end="${id}"]`).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem('rewake.progress.v1') ?? '{"seen":{}}').seen[k], id);
  }
}
const ROUTES = ['#/', '#/module', '#/lectie/1.1', '#/lectie/4.10', '#/lectie/6.4', '#/exercitii', '#/calculator/specificatie', '#/calculator/depanare', '#/calculator/circuit', '#/calculator/stand', '#/calculator/limite', '#/calculator/masurare', '#/calculator/cg', '#/calculator/grr', '#/recapitulare', '#/test', '#/test/5', '#/fisa', '#/meniu', '#/glosar', '#/surse', '#/despre', '#/90-zile', '#/90-zile/competente', '#/90-zile/plan', '#/90-zile/intrebari', '#/90-zile/jurnal', '#/90-zile/nu-exista', '#/exercitiul-zilei', '#/progres', '#/nu-exista'];

const tests = {
  async 'toate ecranele, fără depășire la 360 px și pe desktop'() {
    await Promise.all([[phone, '360'], [desktop, 'desktop']].map(async ([device, name]) => {
      const { page, done } = await open(device);
      await page.getByText('merge acum și fără internet').waitFor();
      await page.getByRole('button', { name: 'OK' }).click();
      for (const route of ROUTES) {
        await go(page, route);
        await page.locator('h1').waitFor();
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(over <= 0, `${route} depășește cu ${over}px la ${name}`);
        const small = await page.evaluate(() => [...document.querySelectorAll('button:not(#skip), nav a, .rows a')]
          .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.textContent));
        assert.deepEqual(small, [], `ținte prea mici pe ${route}`);
        const file = route.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'acasa';
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: `${OUT}/${name}-${file}.png` });
      }
      await done();
    }));
  },

  async 'sesiune: citit, răspuns greșit, final, prelungire, ziua următoare'() {
    const context = await browser.newContext(phone);
    context.setDefaultTimeout(8000);
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-28T10:00:00') });
    const ticking = setInterval(() => page.clock.runFor(1000).catch(() => {}), 40);
    await page.goto(main.url);
    await readAll(page);
    assert.equal((await saved(page)).day.seen, 8);
    await page.getByRole('heading', { name: 'Gata pe azi' }).waitFor();
    const first = page.locator('.card-question').first();
    await first.getByRole('button', { name: WRONG }).click();
    await first.getByText(`Răspunsul este: ${RIGHT}`).waitFor();
    await first.screenshot({ path: `${OUT}/360-raspuns-gresit.png` });
    // Încă o sesiune, apoi încă una, până la ultimul card scris.
    const total = allCards.filter((c) => c.kind !== 'question').length;
    for (let left = total - 8; left > 0; left -= 8) {
      await page.getByRole('button', { name: 'Mai vreau o sesiune' }).click();
      await readAll(page);
    }
    await page.getByRole('heading', { name: 'Ai ajuns la zi' }).waitFor();
    const ids = await page.locator('[data-card]').evaluateAll((e) => e.map((x) => x.dataset.card));
    assert.equal(new Set(ids).size, ids.length, 'carduri dublate după prelungire');
    assert.equal(ids.length, allCards.length, 'nu au apărut toate cardurile');
    clearInterval(ticking);
    await page.clock.setFixedTime(new Date('2026-12-29T08:00:00'));
    await page.reload();
    assert.equal(await page.locator('.card .tag').first().textContent(), 'De reluat');
    await context.close();
  },

  async 'build-ul conține doar fișierele aplicației, fără textul brut al surselor'() {
    const list = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).replaceAll('\\', '/').slice(dir.length + 1));
    const files = list('dist');
    const own = new Set(list('public'));
    const extra = files.filter((f) => !own.has(f) && !/^(index\.html|manifest\.webmanifest|sw\.js|workbox-\w+\.js|assets\/[\w.-]+\.(js|css|woff2))$/.test(f));
    assert.deepEqual(extra, [], 'fișiere neașteptate în build');
    const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const built = ` ${words(files.filter((f) => /\.(js|html|css|svg|csv|webmanifest)$/.test(f)).map((f) => readFileSync(join('dist', f), 'utf8')).join(' ')).join(' ')} `;
    // Un citat are cel mult 25 de cuvinte. Un șir de 40 ar însemna că a ajuns text brut în build.
    if (!existsSync('sources-cache/text')) return;
    for (const f of list('sources-cache/text')) {
      const w = words(readFileSync(join('sources-cache/text', f), 'utf8'));
      for (let i = 0; i + 40 <= w.length; i += 20) assert.ok(!built.includes(` ${w.slice(i, i + 40).join(' ')} `), `text brut din ${f}: ${w.slice(i, i + 12).join(' ')}`);
    }
  },

  async 'offline după prima deschidere'() {
    const site = await serve('dist');
    const { context, page } = await open(phone, site.url);
    await page.getByText('merge acum și fără internet').waitFor();
    site.close(); // serverul chiar nu mai există
    await context.setOffline(true);
    await page.reload();
    await page.locator('.card').first().waitFor();
    await go(page, '#/lectie/1.2');
    await page.getByRole('heading', { level: 1, name: /1\.2/ }).waitFor();
    assert.ok(await page.evaluate(() => document.fonts.load('16px "Atkinson Hyperlegible Next Variable"', 'aș').then((f) => f.length > 0)));
    await page.screenshot({ path: `${OUT}/360-offline.png` });
    await context.close();
  },

  async 'versiune nouă fără pierderea progresului'() {
    const dir = mkdtempSync(join(tmpdir(), 'rewake-'));
    cpSync('dist', dir, { recursive: true });
    const site = await serve(dir);
    const { page, done } = await open(phone, site.url);
    await page.getByText('merge acum și fără internet').waitFor();
    await page.getByRole('button', { name: 'OK' }).click();
    await option(page, RIGHT).click();
    await page.evaluate(() => localStorage.setItem('rewake.90zile.v1', '{"proba":1}'));
    const before = await saved(page);
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    writeFileSync(join(dir, 'index.html'), html.replace('<html ', '<html data-v="2" '));
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    const changed = sw.replace(/(url:\s*"index\.html",\s*revision:\s*")\w+|(revision:\s*")\w+(",\s*url:\s*"index\.html")/, (_m, a, b, c) => (a ? `${a}v2` : `${b}v2${c}`));
    assert.notEqual(changed, sw);
    writeFileSync(join(dir, 'sw.js'), changed);
    await page.reload();
    await page.getByRole('button', { name: 'Actualizează' }).click();
    await page.locator('html[data-v="2"]').waitFor({ state: 'attached' });
    assert.deepEqual((await saved(page)).reviews, before.reviews);
    assert.equal(await page.evaluate(() => localStorage.getItem('rewake.90zile.v1')), '{"proba":1}');
    await done();
    site.close();
    rmSync(dir, { recursive: true });
  },

  async 'export, import, fișier greșit, ștergere'() {
    const { page, done } = await open(desktop);
    await option(page, RIGHT).click();
    const before = await saved(page);
    await go(page, '#/progres');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportă progresul' }).click()]);
    const file = await download.path();
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Șterge progresul' }).click();
    assert.deepEqual((await saved(page)).reviews, {});
    const input = page.getByLabel('Importă dintr-un fișier');
    await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
    await page.getByText('nu este un export Rewake valid').waitFor();
    await input.setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: readFileSync(file) });
    await page.getByText('Progres importat').waitFor();
    assert.deepEqual(await saved(page), before);
    await done();
  },

  async 'tastatură'() {
    const { page, done } = await open(desktop);
    const focused = () => page.evaluate(() => document.activeElement.textContent);
    await page.keyboard.press('Tab');
    assert.equal(await focused(), 'Sari la conținut');
    await page.keyboard.press('Enter');
    assert.equal(await focused(), 'Azi');
    const more = page.getByRole('button', { name: 'Mai mult', exact: true }).first();
    for (let i = 0; i < 6 && !(await more.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await focused(), 'Mai puțin');
    assert.ok(await page.locator('.more').first().isVisible());
    await page.screenshot({ path: `${OUT}/desktop-mai-mult.png` });
    await done();
  },

  async 'lecție reală: scheme, sursă, rezolvare ascunsă, exemplu calculat'() {
    // Lecțiile se împart în două ferestre paralele, ca testul să nu dureze tot mai mult.
    await Promise.all([0, 1].map(async (half) => {
      const { page, done } = await open(phone);
      for (const l of lessons.filter((_, i) => i % 2 === half)) {
        await go(page, `#/lectie/${l.id}`);
        await page.getByRole('heading', { level: 1, name: l.id }).waitFor();
        await page.getByText('La final vei ști').waitFor();
        const solve = page.getByRole('button', { name: 'Arată rezolvarea' });
        assert.equal(await page.locator('.card-exercise .more').isVisible(), false);
        await solve.click();
        for (const b of await page.getByRole('button', { name: 'Mai mult', exact: true }).all()) await b.scrollIntoViewIfNeeded();
        while (await page.getByRole('button', { name: 'Mai mult', exact: true }).count()) await page.getByRole('button', { name: 'Mai mult', exact: true }).first().click();
        await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        if (l.id === '1.2') await page.getByText('Tensiunea ei este 9 V').waitFor();
        await page.screenshot({ path: `${OUT}/360-lectie-${l.id}-deschisa.png`, fullPage: true });
      }
      await done();
    }));
  },

  async 'calculatoare: exemplul NIST, date greșite, revenire, offline'() {
    const { page, context, done } = await open(phone);
    await page.getByText('merge acum și fără internet').waitFor();
    await context.setOffline(true);
    await page.reload(); // de acum pagina vine din service worker
    await go(page, '#/calculator/grr');
    const out = page.locator('.results');
    await out.getByText('0,07871').waitFor(); // s1 publicat de NIST
    await out.getByText('0,02742').waitFor(); // s2 publicat de NIST
    await page.screenshot({ path: `${OUT}/360-calculator-grr.png`, fullPage: true });
    await go(page, '#/calculator/cg');
    await page.getByRole('heading', { name: 'Calculator nevalidat' }).waitFor();
    const start = await out.textContent();
    await page.getByLabel('Valoarea de referință').fill('5.05');
    assert.notEqual(await out.textContent(), start);
    await page.getByLabel('Toleranța totală').fill('0');
    await page.getByText('Toleranța trebuie să fie mai mare decât zero.').waitFor();
    await page.getByLabel('Măsurători, câte una pe rând').fill('5\nabc');
    await page.getByText('Rândul 2: „abc” nu este un număr.').waitFor();
    await page.getByRole('button', { name: 'Pune la loc' }).click();
    assert.equal(await out.textContent(), start);
    await page.screenshot({ path: `${OUT}/360-calculator-cg.png`, fullPage: true });
    assert.equal(await page.evaluate(() => fetch('/date/placi-simulate.csv').then((r) => r.text()).then((t) => t.trim().split('\n').length)), 101);
    await done();
  },

  async 'foaia de specificație: listă, exemplu, nimic salvat'() {
    const { page, done } = await open(phone, `${main.url}#/calculator/specificatie`);
    await page.getByText('0 din 8 puncte').waitFor();
    await page.getByLabel('Unitatea').fill('V');
    await page.getByText('1 din 8 puncte').waitFor();
    await page.getByRole('button', { name: 'Arată un exemplu' }).click();
    await page.getByText('8 din 8 puncte').waitFor();
    await page.screenshot({ path: `${OUT}/360-specificatie.png`, fullPage: true });
    assert.ok(!(await page.evaluate(() => JSON.stringify({ ...localStorage }))).includes('TP_5V'));
    await page.reload();
    await page.getByText('0 din 8 puncte').waitFor();
    await done();
  },

  async 'depanare: măsoară, restrânge zona, găsește defectul'() {
    const { page, done } = await open(phone, `${main.url}#/calculator/depanare`);
    const status = page.locator('.calc [role=status]');
    await page.getByRole('button', { name: 'Aici este defectul: Siguranța F1' }).click();
    assert.match(await status.textContent(), /Încă sunt 5 piese/);
    await page.getByRole('button', { name: 'Măsoară în TP2' }).click();
    assert.match(await status.textContent(), /TP2: 0\sV, față de 12\sV/);
    assert.equal(await page.locator('.part.out').count(), 3);
    await page.getByRole('button', { name: 'Măsoară în TP1' }).click();
    await page.getByRole('button', { name: 'Aici este defectul: Conectorul J1' }).click();
    assert.match(await status.textContent(), /nu se potrivește/);
    await page.getByRole('button', { name: 'Aici este defectul: Siguranța F1' }).click();
    assert.match(await status.textContent(), /Corect.*2 măsurări/);
    await page.screenshot({ path: `${OUT}/360-depanare.png`, fullPage: true });
    await page.getByRole('button', { name: 'Următorul defect' }).click();
    assert.equal(await page.locator('.part.out').count(), 0);
    await done();
  },

  async 'simulatoare: valori, cazuri limită, revenire, legătura din lecție'() {
    const { page, done } = await open(phone);
    const out = page.locator('.sim-out');
    const slide = (id, v) => page.locator(`#sim-${id}`).fill(String(v));
    await page.getByRole('button', { name: 'OK' }).click();
    const shot = (name) => page.screenshot({ path: `${OUT}/360-sim-${name}.png`, fullPage: true });
    await go(page, '#/lectie/1.3');
    await page.getByRole('link', { name: /Circuit: tensiune/ }).click();
    await out.getByText('40\u00a0mA').first().waitFor();
    await shot('circuit');
    await page.getByLabel('R1 și R2 legate').selectOption('paralel');
    await out.getByText('180\u00a0mA').first().waitFor();
    await page.getByLabel('R1 (Ω)').fill('0');
    await out.getByText('împărțire la zero').waitFor();
    await page.getByLabel('R1 (Ω)').fill('');
    await out.getByText('Completează toate valorile.').waitFor();
    await page.getByRole('button', { name: 'Pune la loc' }).click();
    await out.getByText('40\u00a0mA').first().waitFor();

    await go(page, '#/calculator/stand');
    await out.getByText('15 din 20').waitFor();
    const start = await out.textContent();
    await slide('retests', 2);
    assert.match(await out.textContent(), /Retestări făcute8/);
    await out.getByText('(false accept)').first().waitFor();
    await shot('stand');
    await slide('noise', 0);
    assert.equal(await out.getByText(/\(false/).count(), 0);
    await page.getByRole('button', { name: 'Pune la loc' }).click();
    assert.equal(await out.textContent(), start);

    await go(page, '#/calculator/limite');
    await shot('limite');
    await slide('noise', 0);
    assert.match(await out.textContent(), /respinse \(false reject\)0 din/);
    await slide('guard', 80);
    await slide('noise', 40);
    await page.locator('.chart').screenshot({ path: `${OUT}/360-grafic-limite.png` });
    assert.doesNotMatch(await out.textContent(), /respinse \(false reject\)0 din/);
    await page.getByText('Tabelul graficului').click();
    assert.equal(await out.locator('tbody tr').count(), 24);

    await go(page, '#/calculator/masurare');
    assert.match(await out.textContent(), /Cg1,67Cgk1,33/);
    await shot('masurare');
    await page.locator('.chart').screenshot({ path: `${OUT}/360-grafic-masurare.png` });
    await slide('spread', 0);
    await out.getByText('împrăștierea este zero').waitFor();
    await done();
  },

  async 'recapitulare: cartonaș, test pe modul, fișa pe o pagină'() {
    const cards = JSON.parse(readFileSync('content/flashcards.json', 'utf8'));
    const { page, context, done } = await open(phone);
    // De pe Acasă, un card văzut ar salva progresul peste datele de probă.
    await go(page, '#/fisa');
    await page.getByRole('button', { name: 'OK' }).click();
    // Cele mai lungi formule și praguri sunt greșite: fișa trebuie să încapă și atunci pe o pagină.
    await page.evaluate(({ ids, seen }) => {
      const day = '2020-01-01';
      localStorage.setItem('rewake.progress.v1', JSON.stringify({ version: 1, seen: Object.fromEntries(seen.map((s) => [s, day])),
        reviews: Object.fromEntries(ids.map((id) => [`f.${id}`, { level: 0, due: '2999-01-01', last: /^(5|4.10)/.test(id) ? '2020-01-02' : day, correct: false, missed: true }])), day: { date: day, seen: 0, budget: 8 } }));
    }, { ids: cards.filter((c) => c.kind !== 'term').map((c) => c.claimId), seen: allCards.filter((c) => c.kind === 'learn').map((c) => c.id) });
    await page.reload();
    await page.locator('.sheet li').first().waitFor();
    assert.equal(await page.locator('.sheet li').count(), 18);
    await page.screenshot({ path: `${OUT}/360-fisa.png`, fullPage: true });
    // Cea mai defavorabilă alegere: înlocuim lista cu cele mai înalte 18 rânduri posibile.
    const pages = async (name) => ((await page.pdf({ path: `${OUT}/${name}.pdf`, preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
    assert.equal(await pages('fisa'), 1);
    await page.locator('.sheet').evaluate((s) => {
      const tall = [...s.querySelectorAll('li')].sort((a, b) => b.offsetHeight - a.offsetHeight)[0];
      s.querySelectorAll('li').forEach((li) => { if (li !== tall) li.replaceWith(tall.cloneNode(true)); });
    });
    assert.equal(await pages('fisa-plina'), 1);

    await go(page, '#/recapitulare');
    const flash = page.locator('.card-flash').first();
    await flash.waitFor();
    assert.equal(await page.locator('.card-flash').count(), 5);
    const id = await flash.getAttribute('data-flash');
    await page.screenshot({ path: `${OUT}/360-cartonas.png` });
    await flash.getByRole('button', { name: 'Arată răspunsul' }).click();
    await flash.getByRole('button', { name: 'Sursă' }).click();
    await flash.getByText(`Afirmația ${id}`).waitFor();
    await flash.screenshot({ path: `${OUT}/360-cartonas-raspuns.png` });
    await flash.getByRole('button', { name: 'Nu am știut' }).click();
    assert.equal((await saved(page)).reviews[`f.${id}`].missed, true);

    await go(page, '#/test/1');
    await page.getByRole('button', { name: 'Începe testul' }).click();
    const byPrompt = new Map(allCards.filter((c) => c.kind === 'question').map((c) => [c.prompt.replaceAll('\u00a0', ' '), c]));
    const wrong = [];
    for (let i = 0; i < 15; i++) {
      const q = byPrompt.get((await page.locator('#test-q').textContent()).replaceAll('\u00a0', ' '));
      if (i < 2) wrong.push(q.id);
      const pick = i < 2 ? q.options[(q.answer + 1) % q.options.length] : q.options[q.answer];
      if (i !== 2) await page.locator('.option').getByText(pick, { exact: true }).click();
      if (i === 3) await page.screenshot({ path: `${OUT}/360-test-intrebare.png` });
      if (i < 14) await page.getByRole('button', { name: 'Următoarea' }).click();
    }
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Termină testul' }).click();
    await page.getByRole('heading', { name: '12 din 15 corecte' }).waitFor();
    await page.screenshot({ path: `${OUT}/360-test-rezultat.png` });
    const after = await saved(page);
    for (const w of wrong) assert.equal(after.reviews[w].correct, false);
    assert.equal(await page.getByText('Fără răspuns', { exact: true }).count(), 1);
    await go(page, '#/recapitulare');
    await page.getByRole('heading', { name: 'Lecții de reluat' }).waitFor();
    await done();
    void context;
  },

  async 'primele 90 de zile: competențe, plan, întrebări, jurnal, offline'() {
    const { page, context, done } = await open(phone);
    await page.getByText('merge acum și fără internet').waitFor();
    await page.getByRole('button', { name: 'OK' }).click();
    await page.reload();
    await context.setOffline(true);
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('rewake.90zile.v1')));
    const full = (name) => page.screenshot({ path: `${OUT}/360-${name}.png`, fullPage: true });

    await go(page, '#/90-zile/competente');
    await page.getByText('Siguranța și ESD vin înaintea').waitFor();
    assert.equal(await page.locator('select').count(), 13);
    await page.locator('#nivel-msa').selectOption({ label: 'înțeleg' });
    assert.deepEqual((await stored()).levels, { msa: 1 });
    await full('competente');

    await go(page, '#/90-zile/plan');
    await page.getByText('Propunere de învățare, nu planul angajatorului').waitFor();
    const second = page.locator('[data-stage="1"]');
    await second.getByRole('button', { name: 'Adaugă o activitate' }).click();
    await page.keyboard.type('Activitatea mea');
    await second.getByText('Cel mult 5 activități').waitFor();
    await second.getByRole('button', { name: 'Scoate activitatea 1' }).click();
    await second.getByRole('checkbox').first().check();
    await page.reload();
    assert.equal(await second.locator('textarea').last().inputValue(), 'Activitatea mea');
    assert.equal(await second.getByRole('checkbox').first().isChecked(), true);
    await full('plan');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Pune la loc propunerea' }).click();
    assert.equal((await stored()).stages, null);

    await go(page, '#/90-zile/intrebari');
    await page.getByLabel('Cine aprobă schimbarea unei limite de test?').check();
    assert.equal((await stored()).asked.length, 1);
    await full('intrebari');

    await go(page, '#/90-zile/jurnal');
    await page.getByText('Fără date interne: valori, scheme, coduri, fotografii, nume').waitFor();
    await page.getByRole('button', { name: 'Salvează nota' }).click();
    await page.getByText('Scrie ceva').waitFor();
    await page.getByLabel('Ce am învățat').fill('Diferența dintre <b>toleranță</b> și limita de test.');
    await page.getByLabel('Pe cine întreb').fill('mentorul');
    // Ciorna rezistă la ieșirea din ecran.
    await go(page, '#/90-zile');
    await page.getByRole('link', { name: 'Jurnal' }).click();
    assert.equal(await page.getByLabel('Pe cine întreb').inputValue(), 'mentorul');
    await page.getByRole('button', { name: 'Salvează nota' }).click();
    await page.locator('.entry').getByText('<b>toleranță</b>').waitFor();
    await full('jurnal');
    const [txt] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportă jurnalul' }).click()]);
    assert.match(readFileSync(await txt.path(), 'utf8'), /Pe cine întreb: mentorul/);
    await go(page, '#/90-zile');
    const [copy] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportă copia' }).click()]);
    const backup = await copy.path();

    await go(page, '#/90-zile/jurnal');
    await page.evaluate(() => localStorage.setItem('rewake.90zile.v1.deteriorat', 'x'));
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: 'Șterge tot jurnalul' }).click();
    assert.equal((await stored()).journal.length, 1);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Șterge tot jurnalul' }).click();
    await page.getByText('Jurnal șters.').waitFor();
    const left = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert.ok(!left.includes('toleranță') && !left.includes('deteriorat'));
    assert.equal((await stored()).levels.msa, 1);

    await go(page, '#/90-zile');
    page.once('dialog', (d) => d.accept());
    await page.locator('#import-90').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: readFileSync(backup) });
    await page.getByText('Copie importată.').waitFor();
    assert.equal((await stored()).journal.length, 1);
    await page.locator('#import-90').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') });
    await page.getByText('nu este o copie validă').waitFor();
    assert.equal((await stored()).journal.length, 1);
    await done();
  },

  async 'exercițiul zilei: cartonaș, calcul, depanare'() {
    const { page, done } = await open(phone, `${main.url}#/exercitiul-zilei`);
    assert.equal(await page.locator('.card-flash').count(), 1);
    const prompt = await page.locator('form p').first().textContent();
    await page.getByLabel(/Răspunsul tău/).fill('abc');
    await page.getByRole('button', { name: 'Verifică' }).click();
    await page.getByText('Scrie doar un număr').waitFor();
    await page.getByLabel(/Răspunsul tău/).fill('123456');
    await page.keyboard.press('Enter');
    await page.getByText('Nu încă.').waitFor();
    await page.locator('form').getByRole('button', { name: 'Arată răspunsul' }).click();
    const answer = (await page.locator('form .result strong').first().textContent()).match(/[\d,]+/)[0];
    await page.getByLabel(/Răspunsul tău/).fill(answer.replace(/,$/, ''));
    await page.getByRole('button', { name: 'Verifică' }).click();
    await page.getByText(/^Corect:/).waitFor();
    await page.screenshot({ path: `${OUT}/360-zilnic.png`, fullPage: true });
    await page.reload();
    assert.equal(await page.locator('form p').first().textContent(), prompt);
    await done();
  },

  async 'testul pe modul se încheie când expiră timpul'() {
    const { page, done } = await open(phone);
    await page.clock.install();
    await go(page, '#/test/3');
    await page.getByRole('button', { name: 'Începe testul' }).click();
    await page.clock.fastForward('14:30');
    await page.getByText('Mai ai un minut.').waitFor();
    await page.clock.fastForward('00:31');
    await page.getByText('Timpul a expirat.').waitFor();
    await page.getByRole('heading', { name: '0 din 15 corecte' }).waitFor();
    assert.equal(Object.keys((await saved(page))?.reviews ?? {}).length, 0);
    await done();
  },

  async 'manifest instalabil, temă deschisă și pe telefon întunecat'() {
    const { context, page, done } = await open({ ...phone, colorScheme: 'dark' });
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'rgb(233, 237, 234)');
    await page.getByText('merge acum și fără internet').waitFor();
    const cdp = await context.newCDPSession(page);
    const { errors } = await cdp.send('Page.getAppManifest');
    assert.deepEqual(errors, []);
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    // Contextele de test sunt mereu incognito; orice altă eroare este reală.
    assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito'), []);
    await done();
  },
};

const results = await Promise.all(Object.entries(tests).map(async ([name, run]) => {
  const start = Date.now();
  try { await run(); return { name, ms: Date.now() - start }; } catch (error) { return { name, ms: Date.now() - start, error }; }
}));
await browser.close();
main.close();
for (const r of results) console.log(`${r.error ? 'PICAT' : 'OK   '} ${r.name} (${r.ms} ms)${r.error ? `\n${r.error.stack}` : ''}`);
process.exit(results.some((r) => r.error) ? 1 : 0);
