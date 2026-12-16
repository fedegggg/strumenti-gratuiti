import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiIntervalli, ogniN, descriviGruppo, IntervalliError } from '../lib/intervalli.js';

test('intervalli scritti come capita', () => {
  assert.deepEqual(leggiIntervalli('1-3, 5', 10), [[1, 2, 3], [5]]);
  assert.deepEqual(leggiIntervalli('1 - 3;5', 10), [[1, 2, 3], [5]]);
  assert.deepEqual(leggiIntervalli(' 2 4 6 ', 10), [[2], [4], [6]]);
  assert.deepEqual(leggiIntervalli('1–2', 10), [[1, 2]], 'trattino lungo da Word');
  assert.deepEqual(leggiIntervalli('8-', 10), [[8, 9, 10]]);
  assert.deepEqual(leggiIntervalli('8-fine', 10), [[8, 9, 10]]);
  assert.deepEqual(leggiIntervalli('-2', 10), [[1, 2]]);
  assert.deepEqual(leggiIntervalli('3,3', 4), [[3], [3]], 'una pagina può finire in due file');
});

test('errori spiegati', () => {
  assert.throws(() => leggiIntervalli('', 5), /Scrivi quali pagine/);
  assert.throws(() => leggiIntervalli('1-3, abc', 5), /Non capisco «abc»/);
  assert.throws(() => leggiIntervalli('7', 5), /La pagina 7 non c'è: le pagine sono 5/);
  assert.throws(() => leggiIntervalli('2', 1), /c'è una pagina sola/);
  assert.throws(() => leggiIntervalli('0-2', 5), /da 1/);
  assert.throws(() => leggiIntervalli('5-3', 5), /Forse volevi 3-5/);
  assert.throws(() => leggiIntervalli('-', 5), IntervalliError);
});

test('ogni N pagine', () => {
  assert.deepEqual(ogniN(2, 5), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(ogniN(1, 3), [[1], [2], [3]]);
  assert.deepEqual(ogniN(10, 3), [[1, 2, 3]]);
  assert.deepEqual(ogniN('3', 3), [[1, 2, 3]]);
  assert.throws(() => ogniN(0, 3), IntervalliError);
  assert.throws(() => ogniN(1.5, 3), IntervalliError);
});

test('descrizione di un gruppo', () => {
  assert.equal(descriviGruppo([3, 4, 5]), '3-5');
  assert.equal(descriviGruppo([7]), '7');
});
