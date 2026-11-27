import test from 'node:test';
import assert from 'node:assert/strict';
import { spazi } from '../lib/valori.js';

test('spazi: doppi, iniziali, finali, non separabili e invisibili', () => {
  assert.equal(spazi('  Mario   Rossi '), 'Mario Rossi');
  assert.equal(spazi('Mario Rossi​'), 'Mario Rossi');
  assert.equal(spazi('\tVia Roma 1\t'), 'Via Roma 1');
  assert.equal(spazi('riga uno\r\n  riga due  '), 'riga uno\nriga due');
  assert.equal(spazi(''), '');
});
