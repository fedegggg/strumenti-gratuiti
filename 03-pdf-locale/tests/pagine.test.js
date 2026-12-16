import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vuoto, aggiungiFonte, sposta, ruota, ruotaTutte, togli, togliFonte, paginePerFonte, modificato, storia } from '../lib/pagine.js';

const due = () => aggiungiFonte(aggiungiFonte(vuoto(), { id: 'a', nome: 'a.pdf', pagine: 3 }), { id: 'b', nome: 'b.pdf', pagine: 2 });
const ordine = s => s.pagine.map(p => `${p.fonte}${p.indice + 1}`).join(' ');

test('i file aggiunti si mettono in coda, pagina per pagina', () => {
  const s = due();
  assert.equal(ordine(s), 'a1 a2 a3 b1 b2');
  assert.equal(new Set(s.pagine.map(p => p.id)).size, 5);
  assert.equal(paginePerFonte(s, 'b'), 2);
});

test('spostare una pagina avanti e indietro', () => {
  const s = due();
  assert.equal(ordine(sposta(s, 0, 4)), 'a2 a3 b1 b2 a1');
  assert.equal(ordine(sposta(s, 4, 0)), 'b2 a1 a2 a3 b1');
  assert.equal(ordine(sposta(s, 1, 99)), 'a1 a3 b1 b2 a2', 'oltre la fine va in fondo');
  assert.equal(sposta(s, 2, 2), s);
  assert.equal(ordine(s), 'a1 a2 a3 b1 b2', "l'elenco di prima non cambia");
});

test('ruotare: a destra, a sinistra, giro completo', () => {
  let s = ruota(due(), 1);
  assert.deepEqual(s.pagine.map(p => p.rotazione), [0, 90, 0, 0, 0]);
  s = ruota(s, 1, -180);
  assert.equal(s.pagine[1].rotazione, 270);
  s = ruota(ruota(s, 1), 1, 0);
  assert.equal(s.pagine[1].rotazione, 0);
  assert.deepEqual(ruotaTutte(due(), -90).pagine.map(p => p.rotazione), [270, 270, 270, 270, 270]);
});

test('togliere pagine e file', () => {
  let s = togli(due(), 3);
  assert.equal(ordine(s), 'a1 a2 a3 b2');
  s = togli(s, 3);
  assert.deepEqual(s.fonti.map(f => f.id), ['a'], 'il file senza pagine sparisce');
  assert.equal(ordine(togliFonte(due(), 'a')), 'b1 b2');
});

test('modificato: solo se il risultato è diverso dal file di partenza', () => {
  const uno = aggiungiFonte(vuoto(), { id: 'a', nome: 'a.pdf', pagine: 3 });
  assert.equal(modificato(uno), false);
  assert.equal(modificato(ruota(uno, 0)), true);
  assert.equal(modificato(sposta(uno, 0, 1)), true);
  assert.equal(modificato(togli(uno, 2)), true);
  assert.equal(modificato(due()), true, 'due file da unire');
  assert.equal(modificato(vuoto()), false);
});

test('annulla riporta indietro, una mossa alla volta', () => {
  const st = storia();
  const a = due();
  st.ricorda(a, 'Pagina 2 tolta');
  const b = togli(a, 1);
  st.ricorda(b, 'Pagina 1 ruotata');
  assert.equal(st.ultima, 'Pagina 1 ruotata');
  assert.equal(st.annulla().stato, b);
  assert.equal(st.annulla().stato, a);
  assert.equal(st.annulla(), null);
  for (let i = 0; i < 60; i++) st.ricorda(a, 'x');
  assert.equal(st.lunghezza, 50);
});
