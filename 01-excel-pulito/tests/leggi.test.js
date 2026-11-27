import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from '../../assets/vendor/xlsx.mjs';
import { leggiTesto, leggiFile, FileError } from '../lib/leggi.js';

const enc = s => new TextEncoder().encode(s);

test('CSV col punto e virgola, virgolette e a capo dentro una cella', () => {
  const righe = leggiTesto('Nome;Note;Importo\r\nMario;"Via Roma 1\nscala B";"1.234,50"\r\n"Anna ""la rossa""";;12\r\n');
  assert.deepEqual(righe, [['Nome', 'Note', 'Importo'], ['Mario', 'Via Roma 1\nscala B', '1.234,50'], ['Anna "la rossa"', '', '12']]);
});

test('CSV con la virgola e celle copiate da Excel (tabulazioni)', () => {
  assert.deepEqual(leggiTesto('a,b,c\n1,2,3'), [['a', 'b', 'c'], ['1', '2', '3']]);
  assert.deepEqual(leggiTesto('Nome\tImporto\nMario\t12,50\n'), [['Nome', 'Importo'], ['Mario', '12,50']]);
  assert.deepEqual(leggiTesto('una sola colonna\nseconda riga'), [['una sola colonna'], ['seconda riga']]);
});

test('i decimali con la virgola non ingannano la scelta del separatore', () => {
  assert.deepEqual(leggiTesto('Nome;Importo\nMario;12,50\nAnna;3,20'), [['Nome', 'Importo'], ['Mario', '12,50'], ['Anna', '3,20']]);
});

test('file di testo: UTF-8 con BOM e Windows-1252', () => {
  const conBom = new Uint8Array([0xEF, 0xBB, 0xBF, ...enc('Città;CAP\nCagliari;09100')]);
  assert.deepEqual(leggiFile(conBom, 'a.csv').fogli[0].righe, [['Città', 'CAP'], ['Cagliari', '09100']]);
  const win = new Uint8Array([...enc('Citt'), 0xE0, ...enc(';Prezzo\nNuoro;'), 0x80, ...enc(' 5')]);
  assert.deepEqual(leggiFile(win, 'b.csv').fogli[0].righe, [['Città', 'Prezzo'], ['Nuoro', '€ 5']]);
});

test('Excel: date vere, numeri, testi con gli zeri e più fogli', () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['Nome', 'Nato il', 'CAP', 'Importo'], ['Mario', 0, '09100', 12.5]]);
  ws.B2 = { t: 'n', v: 29221, z: 'dd/mm/yyyy' };
  XLSX.utils.book_append_sheet(wb, ws, 'Clienti');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Altro']]), 'Secondo');
  const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  const letto = leggiFile(bytes, 'clienti.xlsx');
  assert.deepEqual(letto.fogli.map(f => f.nome), ['Clienti', 'Secondo']);
  assert.deepEqual(letto.fogli[0].righe, [['Nome', 'Nato il', 'CAP', 'Importo'], ['Mario', { seriale: 29221 }, '09100', 12.5]]);
});

test('file che non sono elenchi', () => {
  assert.throws(() => leggiFile(enc('%PDF-1.7 ...'), 'x.pdf'), FileError);
  assert.throws(() => leggiFile(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0, 0, 0, 0]), 'x.png'), /immagine/);
  assert.throws(() => leggiFile(new Uint8Array([0, 1, 2, 0, 0, 3, 4, 0, 5]), 'x.bin'), FileError);
  assert.throws(() => leggiFile(new Uint8Array(0), 'vuoto.csv'), /vuoto/);
});
