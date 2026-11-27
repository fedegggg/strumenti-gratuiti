import test from 'node:test';
import assert from 'node:assert/strict';
import { riconosciTipo, pulisci, haTitoli } from '../lib/pulisci.js';

test('tipo dal titolo della colonna', () => {
  assert.equal(riconosciTipo('E-mail', ['a@b.it']), 'email');
  assert.equal(riconosciTipo('PEC', ['a@pec.it']), 'email');
  assert.equal(riconosciTipo('Cellulare', ['333 1234567']), 'telefono');
  assert.equal(riconosciTipo('Codice Fiscale', ['RSSMRA80A01H501U']), 'fiscale');
  assert.equal(riconosciTipo('P.IVA', ['12345678903']), 'fiscale');
  assert.equal(riconosciTipo('IBAN', ['IT60X0542811101000000123456']), 'iban');
  assert.equal(riconosciTipo('CAP', [9100]), 'cap');
  assert.equal(riconosciTipo('Data di nascita', ['05/03/1980']), 'data');
  assert.equal(riconosciTipo('Luogo di nascita', ['CAGLIARI']), 'indirizzo');
  assert.equal(riconosciTipo('Importo', ['1.234,56']), 'euro');
  assert.equal(riconosciTipo('Cognome e nome', ['ROSSI MARIO']), 'persona');
  assert.equal(riconosciTipo('Ragione sociale', ['ROSSI SRL']), 'indirizzo');
  assert.equal(riconosciTipo('Città', ['cagliari']), 'indirizzo');
});

test('tipo dai valori, quando il titolo non dice niente', () => {
  assert.equal(riconosciTipo('Colonna C', ['05/03/2024', '2024-03-06', '7 marzo 2024', '']), 'data');
  assert.equal(riconosciTipo('X', ['mario@esempio.it', 'anna@esempio.it']), 'email');
  assert.equal(riconosciTipo('X', ['1.234,56', '12,5', '€ 3']), 'euro');
  assert.equal(riconosciTipo('X', ['12', '3,5', '7']), 'numero');
  assert.equal(riconosciTipo('X', ['RSSMRA80A01H501U', 'VRDLGU75B12F205Z']), 'fiscale');
  assert.equal(riconosciTipo('X', ['IT60X0542811101000000123456']), 'iban');
  assert.equal(riconosciTipo('X', ['ciao', 'mondo']), 'testo');
  assert.equal(riconosciTipo('X', ['', '']), 'testo');
});

test('cellulari salvati come numeri non diventano partite IVA', () => {
  assert.notEqual(riconosciTipo('X', [3331234567, 3401234567]), 'fiscale');
});

test('codici con gli zeri davanti restano testo', () => {
  assert.equal(riconosciTipo('Codice articolo', ['00123', '00456']), 'testo');
  assert.equal(riconosciTipo('X', ['0012', '0034']), 'testo');
});

test('un titolo che mente cede ai valori', () => {
  assert.equal(riconosciTipo('Data', ['Mario', 'Anna', 'Luca']), 'testo');
});

test('la prima riga è di titoli?', () => {
  assert.equal(haTitoli([['Nome', 'Email', 'Data'], ['Mario', 'm@e.it', '05/03/2024']]), true);
  assert.equal(haTitoli([['Mario', 'm@e.it', '05/03/2024'], ['Anna', 'a@e.it', '06/03/2024']]), false);
  assert.equal(haTitoli([['Nome', '', 'Importo'], ['Mario', '', '12']]), true);
});

const elenco = [
  ['Cognome e nome', ' Email ', 'Telefono', 'Codice fiscale', 'Data di nascita', 'Importo', 'CAP', ''],
  ['ROSSI MARIO', 'Mario.Rossi@Gmail.com', '333.123.4567', 'rssmra80a01h501u', '1/1/80', '1.234,50', 9100, ''],
  ['', '', '', '', '', '', '', ''],
  ['bianchi  anna', 'anna@esempio', '070 123456', 'RSSMRA80A01H501X', '31/02/1990', 'dodici', '09100', ''],
  ['Rossi Mario', 'mario.rossi@gmail.com', '3331234567', 'RSSMRA80A01H501U', '01/01/1980', '1234,5', '09100', '']
];

test('una tabella vera: righe vuote, colonna vuota, doppioni e problemi', () => {
  const r = pulisci(elenco, { annoCorrente: 2026 });
  assert.deepEqual(r.intestazioni, ['Cognome e nome', 'Email', 'Telefono', 'Codice fiscale', 'Data di nascita', 'Importo', 'CAP']);
  assert.deepEqual(r.colonne.map(c => c.tipo), ['persona', 'email', 'telefono', 'fiscale', 'data', 'euro', 'cap']);
  assert.equal(r.righe.length, 2);
  assert.deepEqual(r.righe.map(x => x.numero), [2, 4]);
  assert.equal(r.tolte.vuote, 1);
  assert.deepEqual(r.tolte.doppie, [{ numero: 5, uguale: 2 }]);
  assert.equal(r.tolte.colonne, 1);

  const [mario, anna] = r.righe;
  assert.deepEqual(mario.celle.map(c => c.mostra), ['Rossi Mario', 'mario.rossi@gmail.com', '333 123 4567', 'RSSMRA80A01H501U', '01/01/1980', '1.234,50 €', '09100']);
  assert.equal(mario.celle[4].t, 'd');
  assert.equal(mario.celle[4].v, 29221);
  assert.equal(mario.celle[5].t, 'n');
  assert.equal(mario.celle[5].v, 1234.5);
  assert.equal(mario.celle[0].prima, 'ROSSI MARIO');
  assert.equal(mario.celle[6].nota, 'rimesso lo zero iniziale che Excel aveva tolto');

  assert.equal(anna.celle[0].mostra, 'Bianchi Anna');
  assert.match(anna.celle[1].problema, /dominio/);
  assert.match(anna.celle[3].problema, /controllo/);
  assert.match(anna.celle[4].problema, /data/);
  assert.equal(anna.celle[4].mostra, '31/02/1990');
  assert.match(anna.celle[5].problema, /numero/);
  assert.equal(anna.celle[6].prima, undefined);

  assert.equal(r.problemi, 4);
  assert.equal(r.colonne[3].conti.problemi, 1);
  assert.ok(r.colonne[0].conti.sistemate >= 2);
});

test('senza togliere i doppioni restano tutte le righe', () => {
  const r = pulisci(elenco, { doppioni: false, annoCorrente: 2026 });
  assert.equal(r.righe.length, 3);
  assert.deepEqual(r.tolte.doppie, []);
});

test('stesso codice fiscale su righe diverse: avviso, non errore', () => {
  const r = pulisci([['Nome', 'CF'], ['Mario', 'RSSMRA80A01H501U'], ['Mario R.', 'rssmra80a01h501u']]);
  assert.equal(r.righe[1].celle[1].avviso, 'lo stesso codice compare anche alla riga 2');
  assert.equal(r.righe[0].celle[1].avviso, 'lo stesso codice compare anche alla riga 3');
  assert.equal(r.avvisi, 2);
});

test('il tipo scelto a mano vince su quello riconosciuto', () => {
  const r = pulisci([['Sigla', 'Note'], ['ROSSI', 'TUTTO MAIUSCOLO']], { tipi: { 1: 'persona', 0: 'lascia' } });
  assert.equal(r.righe[0].celle[0].mostra, 'ROSSI');
  assert.equal(r.righe[0].celle[1].mostra, 'Tutto Maiuscolo');
  assert.equal(r.colonne[1].scelto, true);
});

test('senza titoli le colonne prendono le lettere di Excel', () => {
  const r = pulisci([['Mario', 'm@e.it'], ['Anna', 'a@e.it']]);
  assert.deepEqual(r.intestazioni, ['Colonna A', 'Colonna B']);
  assert.equal(r.righe.length, 2);
  assert.deepEqual(r.righe.map(x => x.numero), [1, 2]);
});

test("date all'americana in una colonna intera", () => {
  const r = pulisci([['Data'], ['03/25/2024'], ['04/01/2024']]);
  assert.deepEqual(r.righe.map(x => x.celle[0].mostra), ['25/03/2024', '01/04/2024']);
  assert.equal(r.colonne[0].ordineDate, 'mg');
});

test('date già vere di Excel e numeri già numeri non contano come sistemati', () => {
  const r = pulisci([['Data', 'Importo'], [{ seriale: 45356 }, 12.5]]);
  assert.equal(r.righe[0].celle[0].mostra, '05/03/2024');
  assert.equal(r.righe[0].celle[0].prima, undefined);
  assert.equal(r.righe[0].celle[1].prima, undefined);
  assert.equal(r.sistemate, 0);
});

test('percentuali in una colonna di numeri', () => {
  const r = pulisci([['Sconto'], ['10%'], ['7,5%']]);
  assert.equal(r.righe[0].celle[0].v, 0.1);
  assert.equal(r.righe[0].celle[0].z, '0%');
  assert.equal(r.righe[1].celle[0].z, '0.0%');
  assert.equal(r.righe[1].celle[0].mostra, '7,5%');
});

test('tabella vuota', () => {
  const r = pulisci([]);
  assert.deepEqual(r.intestazioni, []);
  assert.deepEqual(r.righe, []);
});

test('un codice ripetuto tante volte: avviso corto, elenco limitato', () => {
  const righe = [['Nome', 'CF'], ...Array.from({ length: 6 }, (_, i) => [`Persona ${i}`, 'RSSMRA80A01H501U'])];
  const r = pulisci(righe);
  assert.equal(r.righe[0].celle[1].avviso, 'lo stesso codice compare anche alle righe 3, 4, 5 e in altre 2');
  assert.equal(r.righe[5].celle[1].avviso, 'lo stesso codice compare anche alle righe 2, 3, 4 e in altre 2');
});

test('ventimila righe senza bloccarsi', () => {
  const righe = [['Nome', 'Email', 'CF', 'Data']];
  for (let i = 0; i < 20000; i++) righe.push([`ROSSI MARIO ${i}`, 'mario@esempio.it', 'RSSMRA80A01H501U', '5/3/24']);
  const inizio = Date.now();
  const r = pulisci(righe);
  assert.equal(r.righe.length, 20000);
  assert.ok(Date.now() - inizio < 15000, `${Date.now() - inizio} ms`);
});
