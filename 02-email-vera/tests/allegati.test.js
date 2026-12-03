import test from 'node:test';
import assert from 'node:assert/strict';
import { controllaAllegato } from '../lib/allegati.js';

const esito = nome => { const a = controllaAllegato({ nome }); return [a.esito, a.motivi]; };

test('programmi e doppie estensioni', () => {
  assert.deepEqual(esito('fattura.pdf.exe'), ['pericolo', ['programma', 'doppia']]);
  assert.deepEqual(esito('setup.EXE'), ['pericolo', ['programma']]);
  assert.deepEqual(esito('ordine.js'), ['pericolo', ['programma']]);
  assert.deepEqual(esito('immagine-disco.iso'), ['pericolo', ['programma']]);
  assert.deepEqual(esito('pagamento.html'), ['pericolo', ['programma']]);
  assert.deepEqual(esito('fattura.pdf          .exe'), ['pericolo', ['programma', 'doppia']]);
});

test('nome rovesciato con il carattere da destra a sinistra', () => {
  const a = controllaAllegato({ nome: 'ricevuta‮fdp.exe' });
  assert.equal(a.esito, 'pericolo');
  assert.ok(a.motivi.includes('rovesciato'));
  assert.equal(a.nome, 'ricevutafdp.exe');
});

test('macro, vecchi formati Office e archivi: attenzione', () => {
  assert.deepEqual(esito('ordine.docm'), ['avviso', ['macro']]);
  assert.deepEqual(esito('documenti.zip'), ['avviso', ['archivio']]);
  assert.deepEqual(esito('listino.xls'), ['avviso', ['vecchio-office']]);
});

test('documenti normali', () => {
  assert.deepEqual(esito('Fattura 124-2026.pdf'), ['ok', []]);
  assert.deepEqual(esito('foto.jpeg'), ['ok', []]);
  assert.deepEqual(esito('v1.2 listino.xlsx'), ['ok', []]);
  assert.equal(controllaAllegato({ nome: '', tipo: 'application/x-msdownload' }).esito, 'avviso');
});
