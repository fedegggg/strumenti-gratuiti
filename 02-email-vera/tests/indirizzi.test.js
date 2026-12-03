import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiIndirizzo, leggiIndirizzi, indirizziNelTesto } from '../lib/indirizzi.js';

test('indirizzi nelle forme che si trovano davvero', () => {
  assert.deepEqual(leggiIndirizzo('Mario Rossi <Mario.Rossi@Esempio.it>'), { nome: 'Mario Rossi', email: 'mario.rossi@esempio.it', dominio: 'esempio.it' });
  assert.deepEqual(leggiIndirizzo('"Rossi, Mario" <m@esempio.it>'), { nome: 'Rossi, Mario', email: 'm@esempio.it', dominio: 'esempio.it' });
  assert.deepEqual(leggiIndirizzo('m@esempio.it (Mario)'), { nome: 'Mario', email: 'm@esempio.it', dominio: 'esempio.it' });
  assert.deepEqual(leggiIndirizzo('<m@esempio.it>'), { nome: '', email: 'm@esempio.it', dominio: 'esempio.it' });
  assert.equal(leggiIndirizzo('Mario Rossi').email, '');
});

test('nome mostrato che contiene un altro indirizzo', () => {
  const a = leggiIndirizzo('"Banca Esempio <info@bancaesempio.example>" <altro@truffa.example>');
  assert.equal(a.email, 'altro@truffa.example');
  assert.equal(a.nome, 'Banca Esempio <info@bancaesempio.example>');
  assert.deepEqual(indirizziNelTesto(a.nome), ['info@bancaesempio.example']);
});

test('elenchi di destinatari con virgole dentro le virgolette', () => {
  assert.deepEqual(leggiIndirizzi('"Rossi, Mario" <m@a.example>, b@b.example, Anna <anna@c.example>').map(x => x.email), ['m@a.example', 'b@b.example', 'anna@c.example']);
  assert.deepEqual(leggiIndirizzi(''), []);
});
