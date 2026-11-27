import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from '../../assets/vendor/xlsx.mjs';
import { unzipSync, strFromU8 } from '../../assets/vendor/fflate.mjs';
import { creaXlsx, creaCsv, nomeUscita } from '../lib/esporta.js';
import { pulisci } from '../lib/pulisci.js';

const elenco = [
  ['Nome', 'Email', 'CF', 'Nato il', 'Importo'],
  ['ROSSI MARIO', 'Mario@Esempio.it', 'RSSMRA80A01H501X', '1/1/80', '1.234,5'],
  ['Anna', '=HYPERLINK("x")', '', '02/03/1990', '7']
];

test('Excel pulito: valori veri, rosso dove non torna, prima riga bloccata e foglio delle modifiche', () => {
  const r = pulisci(elenco, { annoCorrente: 2026 });
  const bytes = creaXlsx(r, { colonnaControlli: true });
  const wb = XLSX.read(bytes, { type: 'array', cellNF: true, cellStyles: true });
  assert.deepEqual(wb.SheetNames, ['Elenco pulito', 'Cosa ho cambiato']);
  const ws = wb.Sheets['Elenco pulito'];
  assert.equal(ws.A2.v, 'Rossi Mario');
  assert.equal(ws.D2.t, 'n');
  assert.equal(ws.D2.v, 29221);
  assert.equal(ws.D2.z, 'dd/mm/yyyy');
  assert.equal(ws.E2.v, 1234.5);
  assert.equal(ws.F1.v, 'Da controllare');
  assert.match(ws.F2.v, /^CF: codice fiscale non valido/);
  assert.match(ws.F3.v, /^Email: manca la chiocciola/);
  assert.match(ws.C2.c[0].t, /carattere di controllo/);

  const file = unzipSync(bytes);
  const foglio = strFromU8(file['xl/worksheets/sheet1.xml']);
  assert.match(foglio, /state="frozen"/);
  const stili = strFromU8(file['xl/styles.xml']);
  assert.match(stili, /FFF4C7C0/);
  const s = foglio.match(/<c r="C2"[^>]*\bs="(\d+)"/)[1];
  const xf = [...stili.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/)[1].matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)][Number(s)][0];
  const fill = Number(xf.match(/fillId="(\d+)"/)[1]);
  const fills = [...stili.match(/<fills[^>]*>([\s\S]*?)<\/fills>/)[1].matchAll(/<fill>[\s\S]*?<\/fill>/g)];
  assert.match(fills[fill][0], /FFF4C7C0/);

  for (const [percorso, contenuto] of Object.entries(file)) assert.doesNotMatch(strFromU8(contenuto), /SheetJS/i, percorso);

  const modifiche = XLSX.utils.sheet_to_json(wb.Sheets['Cosa ho cambiato'], { header: 1 });
  assert.deepEqual(modifiche[0], ['Riga', 'Colonna', 'Prima', 'Dopo', 'Perché']);
  assert.ok(modifiche.some(m => m[0] === 2 && m[1] === 'Nome' && m[2] === 'ROSSI MARIO' && m[3] === 'Rossi Mario'));
});

test('senza colonna dei controlli', () => {
  const wb = XLSX.read(creaXlsx(pulisci(elenco), { colonnaControlli: false }), { type: 'array' });
  assert.equal(wb.Sheets['Elenco pulito'].F1, undefined);
});

test("CSV per l'Excel italiano: punto e virgola, virgola decimale, formule neutralizzate", () => {
  const csv = creaCsv(pulisci(elenco, { annoCorrente: 2026 }), { colonnaControlli: false });
  assert.ok(csv.startsWith('﻿Nome;Email;CF;Nato il;Importo\r\n'));
  assert.match(csv, /\r\nRossi Mario;mario@esempio\.it;RSSMRA80A01H501X;01\/01\/1980;1234,5\r\n/);
  assert.match(csv, /'=hyperlink/);
});

test('nome del file pulito', () => {
  assert.equal(nomeUscita('Clienti 2024.xlsx', 'xlsx'), 'Clienti 2024 pulito.xlsx');
  assert.equal(nomeUscita('elenco.csv', 'csv'), 'elenco pulito.csv');
  assert.equal(nomeUscita('', 'xlsx'), 'elenco pulito.xlsx');
});
