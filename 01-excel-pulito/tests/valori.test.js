import test from 'node:test';
import assert from 'node:assert/strict';
import { spazi, leggiData, stileDate } from '../lib/valori.js';

test('spazi: doppi, iniziali, finali, non separabili e invisibili', () => {
  assert.equal(spazi('  Mario   Rossi '), 'Mario Rossi');
  assert.equal(spazi('Mario Rossi​'), 'Mario Rossi');
  assert.equal(spazi('\tVia Roma 1\t'), 'Via Roma 1');
  assert.equal(spazi('riga uno\r\n  riga due  '), 'riga uno\nriga due');
  assert.equal(spazi(''), '');
});

test('date: le forme che si trovano davvero', () => {
  const gm = 'gm';
  assert.deepEqual(leggiData('05/03/2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5/3/24', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('05.03.2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('05-03-2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024-03-05', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024-03-05 10:30:00', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024/3/5', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5 marzo 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5 Mar 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('lunedì 5 marzo 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('1° gennaio 2025', gm), { a: 2025, m: 1, g: 1 });
  assert.deepEqual(leggiData('05032024', gm), { a: 2024, m: 3, g: 5 });
});

test('date: anno a due cifre, le nascite vanno nel Novecento', () => {
  assert.deepEqual(leggiData('12/07/85', 'gm', 2026), { a: 1985, m: 7, g: 12 });
  assert.deepEqual(leggiData('12/07/30', 'gm', 2026), { a: 2030, m: 7, g: 12 });
  assert.deepEqual(leggiData('12/07/40', 'gm', 2026), { a: 1940, m: 7, g: 12 });
});

test('date: ordine americano solo quando la colonna lo dice', () => {
  assert.deepEqual(leggiData('03/05/2024', 'mg'), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('03/05/2024', 'gm'), { a: 2024, m: 5, g: 3 });
});

test('date: impossibili o non date', () => {
  assert.equal(leggiData('31/02/2024', 'gm'), null);
  assert.equal(leggiData('29/02/2023', 'gm'), null);
  assert.deepEqual(leggiData('29/02/2024', 'gm'), { a: 2024, m: 2, g: 29 });
  assert.equal(leggiData('Mario', 'gm'), null);
  assert.equal(leggiData('12,50', 'gm'), null);
  assert.equal(leggiData('3331234567', 'gm'), null);
});

test('date: seriale di Excel', () => {
  assert.deepEqual(leggiData({ seriale: 45356 }, 'gm'), { a: 2024, m: 3, g: 5 });
});

test('ordine delle date di una colonna', () => {
  assert.equal(stileDate(['05/03/2024', '12/11/2024']), 'gm');
  assert.equal(stileDate(['05/23/2024', '03/05/2024']), 'mg');
  assert.equal(stileDate(['23/05/2024', '05/23/2024']), 'gm');
  assert.equal(stileDate([]), 'gm');
});
