const { test, expect } = require('@playwright/test');
const { mkdtempSync, writeFileSync, readFileSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

// Le email d'esempio: tests/email qui, tests/email/email nel sito (dove la cartella dei test si chiama come lo strumento).
const dati = [join(__dirname, '..', 'email'), join(__dirname, '..', 'email', 'email')].find(d => existsSync(join(d, 'lecita-gmail.eml')));
const email = nome => join(dati, nome);
let cartella;
test.beforeAll(() => {
  cartella = mkdtempSync(join(tmpdir(), 'email-e2e-'));
  writeFileSync(join(cartella, 'email.msg'), Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0]));
});

function sorveglia(page) {
  const esterne = [], errori = [];
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:8771/') && !/^(blob|data):/.test(r.url())) esterne.push(r.url()); });
  page.on('pageerror', e => errori.push(e.message));
  return { esterne, errori };
}

const verdetto = page => page.getByRole('heading', { level: 2 }).first();

test("esempio della truffa dell'IBAN: verdetto, prove e niente fuori dal browser", async ({ page }) => {
  const { esterne, errori } = sorveglia(page);
  await page.goto('/02-email-vera/');
  await page.getByRole('button', { name: "la truffa dell'IBAN" }).click();

  await expect(page.locator('#risultato')).toBeVisible();
  await expect(verdetto(page)).toHaveText('Probabile truffa');
  await expect(verdetto(page)).toBeFocused();
  const prove = page.getByRole('list').filter({ has: page.getByRole('heading', { name: /Le risposte vanno a un altro indirizzo/ }) });
  await expect(prove).toBeVisible();
  await expect(page.getByRole('heading', { name: /Parla di coordinate bancarie nuove/ })).toBeVisible();
  await expect(page.locator('#mittente')).toContainText('amministrazione.fornitorerossi@gmail.com');

  const soldi = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: /coordinate bancarie/ }) });
  await soldi.getByText('Dettagli tecnici').click();
  await expect(page.getByText('IBAN nel testo: IT60 X054 2811 1010 0000 0123 456')).toBeVisible();

  const tracce = await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]);
  expect(tracce).toEqual([0, 0, '']);
  expect(esterne).toEqual([]);
  expect(errori).toEqual([]);

  await page.getByRole('button', { name: "Controlla un'altra email" }).click();
  await expect(page.getByLabel('Incolla qui le intestazioni')).toBeFocused();
});

test('un .eml in regola: link, allegato e percorso', async ({ page }) => {
  const { errori } = sorveglia(page);
  await page.goto('/02-email-vera/');
  await page.setInputFiles('#scegli', email('lecita-gmail.eml'));
  await expect(verdetto(page)).toHaveText('Sembra affidabile');
  await expect(page.locator('#verdetto-frase')).toHaveText('Arriva davvero da studiobianchi.example e non ho trovato trucchi.');
  await expect(page.getByRole('heading', { name: 'I 3 link nel testo' })).toBeVisible();
  await expect(page.locator('#allegati')).toContainText('Fattura 124-2026.pdf');
  await expect(page.locator('#percorso li')).toHaveCount(3);
  await expect(page.locator('#percorso')).toContainText('mx.google.com');
  await expect(page.locator('#prove .voce')).toHaveCount(3);
  expect(errori).toEqual([]);
});

test('link mascherati: ogni link con il suo motivo, nessuno cliccabile', async ({ page }) => {
  await page.goto('/02-email-vera/');
  await page.setInputFiles('#scegli', email('link-mascherati.eml'));
  await expect(verdetto(page)).toHaveText('Probabile truffa');
  await expect(page.locator('#link')).toContainText('Il testo mostra www.poste.it, ma il link porta a 198.51.100.23.');
  await expect(page.locator('#link')).toContainText('a schermo si legge pоste.example');
  await expect(page.locator('#link a')).toHaveCount(0);
});

test('intestazioni copiate a metà: nessun verdetto inventato', async ({ page }) => {
  await page.goto('/02-email-vera/');
  await page.getByLabel('Incolla qui le intestazioni').fill(readFileSync(email('intestazioni-incomplete.txt'), 'utf8'));
  await page.getByRole('button', { name: "Controlla l'email" }).click();
  await expect(verdetto(page)).toHaveText('Non posso dirlo');
  await expect(page.getByRole('heading', { name: /Mancano i risultati dei controlli del server/ })).toBeVisible();
});

test('riquadro vuoto, testo che non è un email, file .msg: errori spiegati', async ({ page }) => {
  await page.goto('/02-email-vera/');
  await page.getByRole('button', { name: "Controlla l'email" }).click();
  await expect(page.getByRole('alert')).toContainText('Prima incolla le intestazioni');
  await page.getByLabel('Incolla qui le intestazioni').fill('Ciao, è vera questa?');
  await page.getByRole('button', { name: "Controlla l'email" }).click();
  await expect(page.getByRole('alert')).toContainText('manca la riga «From:»');
  await page.setInputFiles('#scegli', join(cartella, 'email.msg'));
  await expect(page.getByRole('alert')).toContainText('Intestazioni Internet');
  await expect(page.locator('#carica')).toBeVisible();
});

test("il testo dell'email non diventa mai HTML", async ({ page }) => {
  const { errori } = sorveglia(page);
  await page.goto('/02-email-vera/');
  await page.getByLabel('Incolla qui le intestazioni').fill('From: "<img src=x onerror=alert(1)>" <a@truffa.example>\nSubject: <b>ciao</b>\nTo: b@esempio.example\n\n<a href="javascript:alert(2)">clicca</a>');
  await page.getByRole('button', { name: "Controlla l'email" }).click();
  await expect(page.locator('#mittente')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.locator('#risultato img')).toHaveCount(0);
  await expect(page.locator('#risultato b')).toHaveCount(0);
  expect(errori).toEqual([]);
});

test('file trascinato sulla pagina', async ({ page }) => {
  await page.goto('/02-email-vera/');
  const testo = readFileSync(email('spoofing-dmarc-fail.eml'), 'utf8');
  const dt = await page.evaluateHandle(t => { const d = new DataTransfer(); d.items.add(new File([t], 'avviso.eml', { type: 'message/rfc822' })); return d; }, testo);
  await page.dispatchEvent('body', 'dragenter', { dataTransfer: dt });
  await expect(page.locator('#rilascia')).toBeVisible();
  await page.dispatchEvent('body', 'drop', { dataTransfer: dt });
  await expect(page.locator('#rilascia')).toBeHidden();
  await expect(verdetto(page)).toHaveText('Probabile truffa');
  await expect(page.getByRole('heading', { name: /bancaesempio.example non riconosce questa email/ })).toBeVisible();
});

test('al telefono niente scorrimento di lato, anche con indirizzi lunghissimi', async ({ page }) => {
  await page.goto('/02-email-vera/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'il pacco in giacenza' }).click();
  await expect(verdetto(page)).toHaveText('Probabile truffa');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
