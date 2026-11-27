import test from 'node:test';
import assert from 'node:assert/strict';
import { riassunto, sintesiColonna, plurale } from '../lib/testi.js';
import { pulisci } from '../lib/pulisci.js';
import { ESEMPIO } from '../lib/esempio.js';

test('plurali', () => {
  assert.equal(plurale(1, 'riga', 'righe'), '1 riga');
  assert.equal(plurale(0, 'riga', 'righe'), '0 righe');
  assert.equal(plurale(1234, 'riga', 'righe'), '1.234 righe');
});

test('riassunto: solo le parti che ci sono', () => {
  const base = { righe: Array(12), sistemate: 0, problemi: 0, avvisi: 0, tolte: { vuote: 0, doppie: [], colonne: 0 } };
  assert.deepEqual(riassunto(base), ['12 righe', 'niente da sistemare']);
  assert.deepEqual(riassunto({ ...base, sistemate: 1, problemi: 3, avvisi: 1, tolte: { vuote: 2, doppie: [{}], colonne: 0 } }),
    ['12 righe', '1 cella sistemata', '3 da controllare', '1 ripetuto', '1 doppione tolto', '2 righe vuote tolte']);
});

test('sintesi di una colonna', () => {
  const conti = (x = {}) => ({ sistemate: 0, problemi: 0, avvisi: 0, note: 0, vuote: 0, ...x });
  assert.equal(sintesiColonna({ tipo: 'data', ordineDate: 'gm', conti: conti({ sistemate: 4, problemi: 1 }) }), '4 sistemate: date scritte come gg/mm/aaaa. 1 da controllare.');
  assert.equal(sintesiColonna({ tipo: 'data', ordineDate: 'mg', conti: conti({ sistemate: 2 }) }), "2 sistemate: date scritte come gg/mm/aaaa. Erano all'americana, col mese prima del giorno.");
  assert.equal(sintesiColonna({ tipo: 'email', conti: conti() }), 'Già a posto.');
  assert.equal(sintesiColonna({ tipo: 'lascia', conti: conti({ sistemate: 3 }) }), "Resta com'era.");
  assert.equal(sintesiColonna({ tipo: 'fiscale', conti: conti({ avvisi: 2, sistemate: 1 }) }), '1 sistemata: codice senza spazi e in maiuscolo. 2 ripetuti in altre righe.');
});

test("l'esempio ha dati finti e mostra tutto quello che lo strumento sa fare", () => {
  const r = pulisci(ESEMPIO, { annoCorrente: 2026 });
  assert.ok(r.sistemate > 20);
  assert.ok(r.problemi >= 3);
  assert.ok(r.avvisi >= 1);
  assert.ok(r.tolte.doppie.length >= 1);
  assert.ok(r.tolte.vuote >= 1);
  assert.deepEqual(r.colonne.map(c => c.tipo), ['persona', 'email', 'telefono', 'fiscale', 'data', 'indirizzo', 'cap', 'euro', 'iban']);
});
