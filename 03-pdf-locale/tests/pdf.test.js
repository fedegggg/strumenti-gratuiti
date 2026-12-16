import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from '../../assets/vendor/pdf-lib.mjs';
import { unzipSync } from '../../assets/vendor/fflate.mjs';
import { apri, componi, dividi, impacchetta, sembraPdf, PdfError } from '../lib/pdf.js';
import { creaPdf, creaPdfCifrato, nonPdf, pdfRovinato } from './dati/pdf-finti.js';

// Le pagine finte sono larghe 595 + scarto + indice: dalla larghezza si risale alla pagina.
const larghezze = async bytes => (await PDFDocument.load(bytes)).getPages().map(p => Math.round(p.getWidth()));
const rotazioni = async bytes => (await PDFDocument.load(bytes)).getPages().map(p => p.getRotation().angle);

async function dueFile() {
  const a = await apri(await creaPdf(3, { titolo: 'Contratto' }), 'contratto.pdf');
  const b = await apri(await creaPdf(2, { titolo: 'Allegato', scarto: 100 }), 'allegato.pdf');
  return new Map([['a', a.doc], ['b', b.doc]]);
}

test('riconosce un PDF dall\'intestazione, non dal nome', async () => {
  assert.equal(sembraPdf(await creaPdf(1)), true);
  assert.equal(sembraPdf(nonPdf()), false);
  const conSporco = new Uint8Array([...new TextEncoder().encode('xxxx'), ...(await creaPdf(1))]);
  assert.equal(sembraPdf(conSporco), true);
});

test('apre un PDF vero e conta le pagine', async () => {
  const r = await apri(await creaPdf(4), 'prova.pdf');
  assert.equal(r.pagine, 4);
});

test('file sbagliati: ogni caso con il suo tipo di errore', async () => {
  const tipo = async (bytes, nome = 'x.pdf') => { try { await apri(bytes, nome); return 'nessuno'; } catch (e) { assert.ok(e instanceof PdfError); assert.equal(e.nome, nome); return e.tipo; } };
  assert.equal(await tipo(new Uint8Array()), 'vuoto');
  assert.equal(await tipo(nonPdf(), 'fattura.pdf'), 'non-pdf');
  assert.equal(await tipo(await pdfRovinato()), 'rovinato');
  assert.equal(await tipo(creaPdfCifrato()), 'cifrato');
  assert.equal(await tipo(creaPdfCifrato({ utente: '' })), 'cifrato');
});

test('unire due file nell\'ordine scelto, con le rotazioni', async () => {
  const docs = await dueFile();
  const pagine = [
    { fonte: 'b', indice: 1, rotazione: 0 },
    { fonte: 'a', indice: 0, rotazione: 90 },
    { fonte: 'a', indice: 2, rotazione: 270 },
    { fonte: 'b', indice: 0, rotazione: 180 }
  ];
  const out = await componi(docs, pagine);
  assert.deepEqual(await larghezze(out), [696, 595, 597, 695]);
  assert.deepEqual(await rotazioni(out), [0, 90, 270, 180]);
});

test('la rotazione si somma a quella che la pagina aveva già', async () => {
  const doc = await PDFDocument.load(await creaPdf(2));
  doc.getPage(0).setRotation(degrees(90));
  const girato = await apri(await doc.save(), 'girato.pdf');
  const out = await componi(new Map([['g', girato.doc]]), [{ fonte: 'g', indice: 0, rotazione: 270 }, { fonte: 'g', indice: 1, rotazione: -90 }]);
  assert.deepEqual(await rotazioni(out), [0, 270]);
});

test('la stessa pagina due volte resta due pagine', async () => {
  const docs = await dueFile();
  const out = await componi(docs, [{ fonte: 'a', indice: 0, rotazione: 0 }, { fonte: 'a', indice: 0, rotazione: 90 }]);
  assert.deepEqual(await larghezze(out), [595, 595]);
  assert.deepEqual(await rotazioni(out), [0, 90]);
});

test('metadati: niente nome del programma, titolo e autore tenuti se il file è uno solo', async () => {
  const docs = await dueFile();
  const out = await componi(docs, [{ fonte: 'a', indice: 0, rotazione: 0 }], { metadatiDa: 'a' });
  const testo = new TextDecoder('latin1').decode(out);
  assert.doesNotMatch(testo, /pdf-lib/i);
  const d = await PDFDocument.load(out, { updateMetadata: false });
  assert.equal(d.getTitle(), 'Contratto');
  assert.equal(d.getAuthor(), 'Mario Rossi');
  assert.equal(d.getProducer(), undefined);
  const unito = new TextDecoder('latin1').decode(await componi(docs, [{ fonte: 'a', indice: 0, rotazione: 0 }, { fonte: 'b', indice: 0, rotazione: 0 }]));
  assert.doesNotMatch(unito, /pdf-lib/i);
});

test('dividere per gruppi: un file per gruppo, nomi chiari', async () => {
  const docs = await dueFile();
  const pagine = [0, 1, 2].map(i => ({ fonte: 'a', indice: i, rotazione: 0 })).concat([{ fonte: 'b', indice: 0, rotazione: 90 }]);
  const parti = await dividi(docs, pagine, [[1, 2], [3], [4]], 'contratto.pdf');
  assert.deepEqual(parti.map(p => p.nome), ['contratto-pagine-1-2.pdf', 'contratto-pagina-3.pdf', 'contratto-pagina-4.pdf']);
  assert.deepEqual(parti.map(p => p.pagine), [2, 1, 1]);
  assert.deepEqual(await larghezze(parti[0].bytes), [595, 596]);
  assert.deepEqual(await rotazioni(parti[2].bytes), [90]);

  const zip = unzipSync(impacchetta(parti));
  assert.deepEqual(Object.keys(zip), parti.map(p => p.nome));
  assert.deepEqual(await larghezze(zip['contratto-pagina-3.pdf']), [597]);
});

test('un PDF di 60 pagine si divide pagina per pagina in tempi ragionevoli', async () => {
  const grande = await apri(await creaPdf(60), 'grande.pdf');
  const docs = new Map([['g', grande.doc]]);
  const pagine = Array.from({ length: 60 }, (_, i) => ({ fonte: 'g', indice: i, rotazione: 0 }));
  const t = performance.now();
  const parti = await dividi(docs, pagine, pagine.map((_, i) => [i + 1]), 'grande.pdf');
  assert.equal(parti.length, 60);
  assert.deepEqual(await larghezze(parti[59].bytes), [654]);
  assert.ok(performance.now() - t < 15000);
});
