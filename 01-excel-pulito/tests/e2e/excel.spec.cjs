const { test, expect } = require('@playwright/test');
const { mkdtempSync, writeFileSync, readFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

let cartella, fileExcel;
test.beforeAll(async () => {
  const XLSX = await import('../../../assets/vendor/xlsx.mjs');
  const { ESEMPIO } = await import('../../lib/esempio.js');
  cartella = mkdtempSync(join(tmpdir(), 'excel-e2e-'));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), 'Copertina');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ESEMPIO), 'Soci');
  fileExcel = join(cartella, 'Soci 2026.xlsx');
  writeFileSync(fileExcel, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  writeFileSync(join(cartella, 'documento.pdf'), '%PDF-1.7 finto');
});

function sorveglia(page) {
  const esterne = [], errori = [];
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:8771/') && !/^(blob|data):/.test(r.url())) esterne.push(r.url()); });
  page.on('pageerror', e => errori.push(e.message));
  return { esterne, errori };
}

test('carica un Excel, cambia il tipo di una colonna e scarica Excel e CSV senza uscire dal browser', async ({ page }) => {
  const { esterne, errori } = sorveglia(page);
  await page.goto('/01-excel-pulito/');
  await page.setInputFiles('#scegli', fileExcel);

  await expect(page.locator('#risultato')).toBeVisible();
  await expect(page.locator('#risultato-titolo')).toHaveText('Soci 2026.xlsx');
  await expect(page.locator('#stato')).toContainText('6 righe');
  await expect(page.locator('#stato')).toContainText('1 doppione tolto');
  await expect(page.locator('#scelta-foglio')).toBeVisible();
  await expect(page.locator('#foglio option:checked')).toHaveText('Soci');

  await expect(page.locator('#tabella tbody tr').first()).toContainText('Rossi Mario');
  await page.locator('.cella.problema').first().click();
  await expect(page.locator('#dettaglio')).toBeVisible();
  await expect(page.locator('#dettaglio')).toContainText('Riga 3, Email');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dettaglio')).toBeHidden();

  await page.selectOption('#tipo-0', 'lascia');
  await expect(page.locator('#tabella tbody tr').nth(1)).toContainText('bianchi  anna');
  await page.selectOption('#tipo-0', 'persona');

  await page.check('#solo-problemi');
  await expect(page.locator('#tabella tbody tr')).toHaveCount(4);
  await page.uncheck('#solo-problemi');

  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.click('[data-azione="xlsx"]')]);
  expect(xlsx.suggestedFilename()).toBe('Soci 2026 pulito.xlsx');
  const XLSX = await import('../../../assets/vendor/xlsx.mjs');
  const wb = XLSX.read(readFileSync(await xlsx.path()), { type: 'buffer' });
  expect(wb.SheetNames).toEqual(['Elenco pulito', 'Cosa ho cambiato']);
  expect(wb.Sheets['Elenco pulito'].A2.v).toBe('Rossi Mario');

  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('[data-azione="csv"]')]);
  expect(csv.suggestedFilename()).toBe('Soci 2026 pulito.csv');
  expect(readFileSync(await csv.path(), 'utf8')).toContain('Rossi Mario;mario.rossi@gmail.com;333 123 4567');

  const tracce = await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]);
  expect(tracce).toEqual([0, 0, '']);
  expect(esterne).toEqual([]);
  expect(errori).toEqual([]);

  await page.click('[data-azione="ricomincia"]');
  await expect(page.locator('#carica')).toBeVisible();
});

test('celle incollate da Excel', async ({ page }) => {
  const { errori } = sorveglia(page);
  await page.goto('/01-excel-pulito/');
  await page.locator('.incolla summary').click();
  await page.click('[data-azione="incolla"]');
  await expect(page.locator('#errore')).toContainText('Prima incolla');
  await page.fill('#incollato', 'Nome\tData\nROSSI MARIO\t5/3/24\n');
  await page.click('[data-azione="incolla"]');
  await expect(page.locator('#tabella tbody')).toContainText('05/03/2024');
  await expect(page.locator('#tabella tbody')).toContainText('Rossi Mario');
  expect(errori).toEqual([]);
});

test('un PDF viene rifiutato con una spiegazione', async ({ page }) => {
  await page.goto('/01-excel-pulito/');
  await page.setInputFiles('#scegli', join(cartella, 'documento.pdf'));
  await expect(page.locator('#errore')).toContainText('è un PDF');
  await expect(page.locator('#carica')).toBeVisible();
});

test('al telefono niente scorrimento di lato', async ({ page }) => {
  await page.goto('/01-excel-pulito/');
  await page.click('[data-azione="esempio"]');
  const largo = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largo).toBeLessThanOrEqual(0);
});
