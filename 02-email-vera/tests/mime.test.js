import test from 'node:test';
import assert from 'node:assert/strict';
import { decodificaParole, leggiIntestazioni, leggiParametri, leggiEmail, separa, daQuotedPrintable, daBase64, testoDa, prima, tutte } from '../lib/mime.js';

test('parole codificate: UTF-8 e ISO-8859-1, in base64 e quoted-printable', () => {
  assert.equal(decodificaParole('=?UTF-8?B?RmF0dHVyYSBuLiAxMiDigqwgw6ggcGFnYXRh?='), 'Fattura n. 12 € è pagata');
  assert.equal(decodificaParole('=?ISO-8859-1?Q?Perch=E8_=E0_cos=EC?='), 'Perchè à così');
  assert.equal(decodificaParole('=?utf-8?q?Caff=C3=A8?= pronto'), 'Caffè pronto');
  assert.equal(decodificaParole('Mario Rossi'), 'Mario Rossi');
});

test('parole codificate vicine si uniscono, anche con un carattere spezzato a metà', () => {
  // «è» (C3 A8) diviso su due parole
  assert.equal(decodificaParole('=?UTF-8?Q?Perch=C3?= =?UTF-8?Q?=A8_no?='), 'Perchè no');
  assert.equal(decodificaParole('=?UTF-8?B?QW1t?=\t=?UTF-8?B?aW5pc3RyYXppb25l?='), 'Amministrazione');
  assert.equal(decodificaParole('=?UTF-8?Q?Ufficio?= acquisti'), 'Ufficio acquisti');
});

test('charset sconosciuto o UTF-8 sbagliato: non si rompe', () => {
  assert.equal(testoDa('caff\xE8', 'utf-8'), 'caffè');
  assert.equal(testoDa('caff\xC3\xA8', 'x-sconosciuto'), 'caffè');
  assert.equal(testoDa('già testo è', 'utf-8'), 'già testo è');
});

test('intestazioni ripiegate su più righe', () => {
  const h = leggiIntestazioni('Subject: Una riga\n  che continua\nReceived: from a.esempio.it\n\tby b.esempio.it;\n Mon, 1 Dec 2026 10:00:00 +0100\nX-Vuota:\nriga senza due punti');
  assert.equal(prima(h, 'subject'), 'Una riga  che continua');
  assert.equal(prima(h, 'received'), 'from a.esempio.it\tby b.esempio.it; Mon, 1 Dec 2026 10:00:00 +0100');
  assert.equal(h.length, 3);
  assert.deepEqual(tutte(h, 'x-vuota'), ['']);
});

test('separa: salta il riepilogo copiato insieme alle intestazioni', () => {
  const { testa, corpo } = separa('Messaggio originale\nID messaggio\t<abc@esempio.it>\n\nDelivered-To: anna@esempio.it\nReceived: from x\nFrom: a@b.it\n\nCiao');
  assert.match(testa, /^Delivered-To/);
  assert.equal(corpo, 'Ciao');
});

test('parametri con virgolette, punto e virgola dentro e RFC 2231', () => {
  assert.deepEqual(leggiParametri('text/plain; charset="utf-8"; format=flowed'), { tipo: 'text/plain', parametri: { charset: 'utf-8', format: 'flowed' } });
  assert.equal(leggiParametri('attachment; filename="a;b.pdf"').parametri.filename, 'a;b.pdf');
  assert.equal(leggiParametri("attachment; filename*=utf-8''fattura%20n%C2%B0%2012.pdf").parametri.filename, 'fattura n° 12.pdf');
  assert.equal(leggiParametri('attachment; filename*0="fattura_"; filename*1="lunga.pdf"').parametri.filename, 'fattura_lunga.pdf');
  assert.equal(leggiParametri('attachment; filename="=?UTF-8?B?cHJvdmEucGRm?="').parametri.filename, 'prova.pdf');
});

test('quoted-printable e base64', () => {
  assert.equal(daQuotedPrintable('Ciao =C3=A8 una ri=\nga lunga'), 'Ciao \xC3\xA8 una riga lunga');
  assert.equal(daBase64('Q2lh\nbyBt\r\nb25kbw'), 'Ciao mondo');
  assert.equal(daBase64('!!!'), '');
});

test('multipart annidati: testo, HTML in quoted-printable e allegati', () => {
  const eml = [
    'From: Mario Rossi <mario.rossi@esempio.it>',
    'Subject: =?UTF-8?Q?Fattura_di_dicembre?=',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="esterno"',
    '',
    'Questa parte non si vede.',
    '--esterno',
    'Content-Type: multipart/alternative; boundary=interno',
    '',
    '--interno',
    'Content-Type: text/plain; charset=ISO-8859-1',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    'Buongiorno, ecco la fattura. Perch=E8 no.',
    '--interno',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    'PHA+QnVvbmdpb3JubywgPGEgaHJlZj0iaHR0cHM6Ly9lc2VtcGlvLml0Ij5jbGljY2E8L2E+PC9wPg==',
    '--interno--',
    '--esterno',
    'Content-Type: application/pdf; name="fattura.pdf"',
    'Content-Disposition: attachment; filename="fattura.pdf"',
    'Content-Transfer-Encoding: base64',
    '',
    'JVBERi0xLjcK',
    '--esterno',
    'Content-Type: message/rfc822',
    '',
    'From: altro@esempio.it',
    'Content-Type: text/plain',
    '',
    'Email inoltrata',
    '--esterno--',
    ''
  ].join('\r\n');
  const e = leggiEmail(eml);
  assert.equal(prima(e.intestazioni, 'subject'), 'Fattura di dicembre');
  assert.equal(e.soloIntestazioni, false);
  assert.deepEqual(e.testi.map(t => t.tipo), ['text/plain', 'text/html', 'text/plain']);
  assert.equal(e.testi[0].testo.trim(), 'Buongiorno, ecco la fattura. Perchè no.');
  assert.match(e.testi[1].testo, /href="https:\/\/esempio.it"/);
  assert.equal(e.testi[2].testo.trim(), 'Email inoltrata');
  assert.deepEqual(e.allegati, [{ nome: 'fattura.pdf', tipo: 'application/pdf', byte: 9 }]);
});

test('solo intestazioni, senza corpo', () => {
  const e = leggiEmail('From: a@esempio.it\nTo: b@esempio.it\nSubject: prova\n');
  assert.equal(e.soloIntestazioni, true);
  assert.deepEqual(e.testi, []);
});

test('un .eml in byte con intestazioni UTF-8 dirette', () => {
  const bytes = new TextEncoder().encode('From: Società Esempio <info@esempio.it>\nSubject: Città\n\nCorpo');
  const e = leggiEmail(bytes);
  assert.equal(prima(e.intestazioni, 'from'), 'Società Esempio <info@esempio.it>');
  assert.equal(e.testi[0].testo, 'Corpo');
});
