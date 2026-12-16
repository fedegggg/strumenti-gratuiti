const { test, expect } = require('@playwright/test');
const { mkdtempSync, writeFileSync, readFileSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

// I PDF finti: tests/dati qui, tests/pdf/dati nel sito (dove la cartella dei test si chiama come lo strumento).
const dati = [join(__dirname, '..', 'dati'), join(__dirname, '..', 'pdf', 'dati')].find(d => existsSync(join(d, 'pdf-finti.js')));
const importa = f => import(pathToFileURL(f).href);
let cartella, finti, pdfLib, unzip;
const file = nome => join(cartella, nome);

test.beforeAll(async () => {
  finti = await importa(join(dati, 'pdf-finti.js'));
  pdfLib = await importa(join(dati, '..', '..', '..', 'assets', 'vendor', 'pdf-lib.mjs'));
  ({ unzipSync: unzip } = await importa(join(dati, '..', '..', '..', 'assets', 'vendor', 'fflate.mjs')));
  cartella = mkdtempSync(join(tmpdir(), 'pdf-e2e-'));
  writeFileSync(file('contratto.pdf'), await finti.creaPdf(5, { titolo: 'Contratto' }));
  writeFileSync(file('allegato.pdf'), await finti.creaPdf(2, { titolo: 'Allegato', scarto: 100 }));
  writeFileSync(file('fattura.pdf'), finti.nonPdf());
  writeFileSync(file('riservato.pdf'), finti.creaPdfCifrato());
  writeFileSync(file('bloccato.pdf'), finti.creaPdfCifrato({ utente: '' }));
  writeFileSync(file('rovinato.pdf'), await finti.pdfRovinato());
});

function sorveglia(page) {
  const esterne = [], errori = [];
  page.on('request', r => { if (!/^http:\/\/127\.0\.0\.1:877\d\//.test(r.url()) && !/^(blob|data):/.test(r.url())) esterne.push(r.url()); });
  page.on('pageerror', e => errori.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errori.push(m.text()); });
  return { esterne, errori };
}

// Le pagine finte sono larghe 595 + scarto + indice: dalla larghezza si capisce quale pagina è.
async function leggiPdf(bytes) {
  const doc = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false });
  return { larghezze: doc.getPages().map(p => Math.round(Math.min(p.getWidth(), p.getHeight()))), rotazioni: doc.getPages().map(p => p.getRotation().angle), doc, testo: Buffer.from(bytes).toString('latin1') };
}

async function scaricaCon(page, azione) {
  const [download] = await Promise.all([page.waitForEvent('download'), azione()]);
  return { nome: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}

const pagine = page => page.locator('#pagine > li');
const pronte = (page, n) => expect(page.locator('#pagine > li.pronta')).toHaveCount(n, { timeout: 15000 });

test('in alto, prima di tutto, cosa fanno dei file i siti più usati, con le fonti', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  const riquadro = page.getByRole('complementary', { name: 'Dove finiscono i file negli altri siti' });
  await expect(riquadro).toBeVisible();
  const box = await riquadro.boundingBox();
  expect(box.y).toBeLessThan(page.viewportSize().height);
  for (const nome of ['iLovePDF', 'Smallpdf', 'Adobe Acrobat online', 'PDF24', 'Sejda']) await expect(riquadro.getByText(nome, { exact: true })).toBeVisible();
  await riquadro.getByText('iLovePDF', { exact: true }).click();
  await expect(riquadro.getByText(/within TWO \(2\) HOURS/)).toBeVisible();
  await expect(riquadro.getByRole('link', { name: 'Privacy Policy di iLovePDF' })).toHaveAttribute('href', 'https://www.ilovepdf.com/help/privacy');
  expect(await riquadro.getByText(/Controllat[ae] il 16 dicembre 2026/).count()).toBe(5);
});

test('esempi: due file, miniature, scaricato uno solo, niente fuori dal browser', async ({ page }) => {
  const { esterne, errori } = sorveglia(page);
  await page.goto('/03-pdf-locale/');
  await page.getByRole('button', { name: "Prova con due PDF d'esempio" }).click();
  await expect(page.getByRole('heading', { name: 'Le pagine', exact: true })).toBeFocused();
  await expect(pagine(page)).toHaveCount(6);
  await pronte(page, 6);
  await expect(page.locator('#conto')).toHaveText('6 pagine da 2 file');
  await expect(page.locator('#fonti')).toContainText('preventivo-rossi.pdf');

  const { nome, bytes } = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica il PDF' }).click());
  expect(nome).toBe('preventivo-rossi-unito.pdf');
  const r = await leggiPdf(bytes);
  expect(r.doc.getPageCount()).toBe(6);
  expect(r.testo).not.toMatch(/pdf-lib/i);
  await expect(page.locator('#esito')).toContainText('Scaricato «preventivo-rossi-unito.pdf»: 6 pagine');

  const tracce = await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]);
  expect(tracce).toEqual([0, 0, '']);
  expect(esterne).toEqual([]);
  expect(errori).toEqual([]);
});

test('ruotare, togliere, annullare e spostare con la tastiera: il file scaricato è come lo vedi', async ({ page }) => {
  const { errori } = sorveglia(page);
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('contratto.pdf'));
  await expect(pagine(page)).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Annulla' }).first()).toBeDisabled();

  await page.getByRole('button', { name: 'Ruota la pagina 2' }).click();
  await page.getByRole('button', { name: 'Togli la pagina 4' }).click();
  await expect(pagine(page)).toHaveCount(4);
  await expect(page.locator('#esito')).toContainText('Pagina 4 tolta.');
  await page.locator('#esito').getByRole('button', { name: 'Annulla' }).click();
  await expect(pagine(page)).toHaveCount(5);
  await page.getByRole('button', { name: 'Togli la pagina 4' }).click();

  // pagina 1 in fondo con il tasto Fine
  await page.locator('#pagine > li').first().locator('.foglio').focus();
  await page.keyboard.press('End');
  await expect(page.locator('#esito')).toContainText('Pagina 1 spostata in posizione 4');
  await expect(page.locator('#pagine > li').nth(3).locator('.foglio')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');

  const { nome, bytes } = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica il PDF' }).click());
  expect(nome).toBe('contratto-modificato.pdf');
  const r = await leggiPdf(bytes);
  expect(r.larghezze).toEqual([596, 597, 599, 595]);
  expect(r.rotazioni).toEqual([90, 0, 0, 0]);
  expect(r.doc.getTitle()).toBe('Contratto');
  expect(errori).toEqual([]);
});

test('trascinare una pagina con il mouse', async ({ page }, info) => {
  test.skip(info.project.name.includes('telefono'), 'il telefono usa la pressione lunga');
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('contratto.pdf'));
  await pronte(page, 5);
  const prima = await page.locator('#pagine > li').nth(0).locator('.foglio').boundingBox();
  const terza = await page.locator('#pagine > li').nth(2).locator('.foglio').boundingBox();
  await page.mouse.move(prima.x + prima.width / 2, prima.y + prima.height / 2);
  await page.mouse.down();
  await page.mouse.move(prima.x + prima.width / 2 + 20, prima.y + prima.height / 2, { steps: 3 });
  await expect(page.locator('.fantasma')).toBeVisible();
  await page.mouse.move(terza.x + terza.width * 0.8, terza.y + terza.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator('.fantasma')).toHaveCount(0);
  await expect(page.locator('#esito')).toContainText('Pagina 1 spostata in posizione 3');
  const { bytes } = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica il PDF' }).click());
  expect((await leggiPdf(bytes)).larghezze).toEqual([596, 597, 595, 598, 599]);
});

test('aggiungere un secondo file e toglierlo tutto insieme', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('contratto.pdf'));
  await page.setInputFiles('#aggiungi', file('allegato.pdf'));
  await expect(pagine(page)).toHaveCount(7);
  await expect(page.locator('#esito')).toContainText('Aggiunto un file');
  await page.getByRole('button', { name: 'Togli tutte le pagine di contratto.pdf' }).click();
  await expect(pagine(page)).toHaveCount(2);
  await expect(page.locator('#conto')).toHaveText('2 pagine');
  const { nome, bytes } = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica il PDF' }).click());
  expect(nome).toBe('allegato-modificato.pdf');
  expect((await leggiPdf(bytes)).larghezze).toEqual([695, 696]);
});

test('dividere: una pagina per file, gruppi scritti a mano, errori spiegati', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('contratto.pdf'));
  await page.getByRole('button', { name: 'Dividi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dividi in più file' })).toBeFocused();
  await expect(page.locator('#anteprima-divisione')).toHaveText('Escono 5 file: 1, 2, 3, 4, 5.');

  let r = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica 5 file in uno zip' }).click());
  expect(r.nome).toBe('contratto-diviso.zip');
  expect(Object.keys(unzip(new Uint8Array(r.bytes)))).toEqual([1, 2, 3, 4, 5].map(n => `contratto-pagina-${n}.pdf`));

  await page.getByLabel('Scelgo io le pagine').check();
  await page.getByLabel('Pagine per ogni file, separate da virgole').fill('1-2, 9');
  await expect(page.locator('#anteprima-divisione')).toHaveText("La pagina 9 non c'è: le pagine sono 5.");
  await expect(page.locator('[data-azione="scarica-parti"]')).toBeDisabled();
  await page.getByLabel('Pagine per ogni file, separate da virgole').fill('1-2, 5');
  r = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica 2 file in uno zip' }).click());
  const zip = unzip(new Uint8Array(r.bytes));
  expect(Object.keys(zip)).toEqual(['contratto-pagine-1-2.pdf', 'contratto-pagina-5.pdf']);
  expect((await leggiPdf(zip['contratto-pagine-1-2.pdf'])).larghezze).toEqual([595, 596]);

  await page.getByLabel('Pagine per ogni file, separate da virgole').fill('2-4');
  r = await scaricaCon(page, () => page.getByRole('button', { name: 'Scarica il PDF' }).first().click());
  expect(r.nome).toBe('contratto-pagine-2-4.pdf');

  await page.getByLabel('Numero di pagine per file').fill('2');
  await expect(page.locator('#anteprima-divisione')).toHaveText('Escono 3 file: 1-2, 3-4, 5.');
});

test('file che non si possono aprire: ognuno con il suo motivo', async ({ page }) => {
  const { errori } = sorveglia(page);
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', [file('fattura.pdf'), file('riservato.pdf'), file('bloccato.pdf'), file('rovinato.pdf')]);
  const avviso = page.getByRole('alert');
  await expect(avviso.locator('li')).toHaveCount(4);
  await expect(avviso).toContainText('«fattura.pdf» non è un PDF');
  await expect(avviso).toContainText('«riservato.pdf» è protetto da una password');
  await expect(avviso).toContainText('«bloccato.pdf» si apre, ma chi l\'ha creato ne ha bloccato le modifiche');
  await expect(avviso).toContainText('«rovinato.pdf» sembra rovinato');
  await expect(page.locator('#carica')).toBeVisible();
  await expect(page.locator('#lavoro')).toBeHidden();

  // un file buono insieme a uno sbagliato: il buono si apre, l'errore resta scritto
  await page.setInputFiles('#scegli', [file('fattura.pdf'), file('allegato.pdf')]);
  await expect(pagine(page)).toHaveCount(2);
  await expect(avviso).toContainText('«fattura.pdf» non è un PDF');
  expect(errori).toEqual([]);
});

test('togliere tutte le pagine e ricominciare', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('allegato.pdf'));
  await page.getByRole('button', { name: 'Togli la pagina 1' }).click();
  await page.getByRole('button', { name: 'Togli la pagina 1' }).click();
  await expect(page.locator('#vuote')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scarica il PDF' })).toBeDisabled();
  await page.getByRole('button', { name: 'Ricomincia' }).click();
  await expect(page.locator('#carica')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dove finiscono i file negli altri siti' })).toBeVisible();
});

test('file trascinato sulla pagina', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  const dati = [...readFileSync(file('allegato.pdf'))];
  const dt = await page.evaluateHandle(d => { const t = new DataTransfer(); t.items.add(new File([new Uint8Array(d)], 'allegato.pdf', { type: 'application/pdf' })); return t; }, dati);
  await page.dispatchEvent('body', 'dragenter', { dataTransfer: dt });
  await expect(page.locator('#rilascia')).toBeVisible();
  await page.dispatchEvent('body', 'drop', { dataTransfer: dt });
  await expect(page.locator('#rilascia')).toBeHidden();
  await expect(pagine(page)).toHaveCount(2);
});

test('al telefono niente scorrimento di lato, anche con nomi lunghissimi', async ({ page }) => {
  await page.goto('/03-pdf-locale/');
  const largo = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await largo()).toBeLessThanOrEqual(0);
  const lungo = file('Verbale-di-consegna-dei-lavori-di-ristrutturazione-del-secondo-piano-firmato-da-tutti.pdf');
  writeFileSync(lungo, readFileSync(file('contratto.pdf')));
  await page.setInputFiles('#scegli', [lungo, file('allegato.pdf')]);
  await expect(pagine(page)).toHaveCount(7);
  expect(await largo()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Dividi', exact: true }).click();
  expect(await largo()).toBeLessThanOrEqual(0);
});

test('al telefono: pressione lunga e la pagina si sposta, uno scorrimento veloce invece scorre', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || !info.project.name.includes('telefono'), 'tocchi veri solo con Chromium');
  await page.goto('/03-pdf-locale/');
  await page.setInputFiles('#scegli', file('contratto.pdf'));
  await pronte(page, 5);
  const cdp = await page.context().newCDPSession(page);
  const tocco = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const centro = async i => { const b = await page.locator('#pagine > li').nth(i).locator('.foglio').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

  // dito che scorre subito: nessuna presa
  let [x, y] = await centro(0);
  await tocco('touchStart', x, y);
  for (let k = 1; k <= 5; k++) await tocco('touchMove', x, y - k * 12);
  await tocco('touchEnd');
  await expect(page.locator('.fantasma')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  [x, y] = await centro(0);
  const [x2, y2] = await centro(1);
  await tocco('touchStart', x, y);
  await page.waitForTimeout(500);
  await expect(page.locator('.fantasma')).toBeVisible();
  for (let k = 1; k <= 8; k++) await tocco('touchMove', x + (x2 + 40 - x) * k / 8, y + (y2 - y) * k / 8);
  await tocco('touchEnd');
  await expect(page.locator('#esito')).toContainText('Pagina 1 spostata in posizione 2');
});
