import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analizza, controllaFile, EmailError, parlaDiSoldi, VERDETTI } from '../lib/analizza.js';
import { ESEMPI } from '../lib/esempi.js';

// Email d'esempio: domini .example (riservati, non esistono), persone e IBAN finti.
const leggi = nome => analizza(readFileSync(new URL(`./email/${nome}`, import.meta.url)));
const esiti = r => Object.fromEntries(r.prove.map(p => [p.id, p.esito]));

test('lecita, ricevuta da Gmail: affidabile, con link e allegato a posto', () => {
  const r = leggi('lecita-gmail.eml');
  assert.equal(r.verdetto, 'affidabile');
  assert.deepEqual(esiti(r), { server: 'ok', allineamento: 'ok', sosia: 'ok', link: 'ok', allegati: 'ok' });
  assert.equal(r.mittente.nome, 'Studio Bianchi Società tra professionisti');
  assert.equal(r.mittente.oggetto, 'Fattura n. 124/2026, dicembre è pronta');
  assert.equal(r.mittente.server, 'mx.google.com');
  assert.deepEqual(r.allegati.map(a => a.nome), ['Fattura 124-2026.pdf']);
  assert.deepEqual(r.percorso.passi.map(p => p.verso), ['mail.studiobianchi.example', 'mx.google.com', '2002:a05:6400:1a2b:b0:1c3:abcd:1234']);
  assert.deepEqual(r.prove.find(p => p.id === 'server').voci.map(v => v.esito), ['pass', 'pass', 'pass']);
});

test('lecita, ricevuta da Outlook: risultati Microsoft, ISO-8859-1 e link avvolti', () => {
  const r = leggi('lecita-outlook.eml');
  assert.equal(r.verdetto, 'affidabile');
  assert.equal(r.mittente.oggetto, 'Le novità di dicembre');
  assert.equal(esiti(r).risposta, 'ok');
  assert.ok(r.link.every(l => l.esito === 'ok'));
  assert.equal(r.percorso.passi.length, 3);
});

test('spoofing con DMARC non superato: probabile truffa', () => {
  const r = leggi('spoofing-dmarc-fail.eml');
  assert.equal(r.verdetto, 'truffa');
  assert.equal(r.prove[0].id, 'server');
  assert.equal(r.prove[0].esito, 'pericolo');
  assert.match(r.prove[0].testo, /rifiutare/);
  assert.deepEqual(r.link.map(l => l.motivi), [['ip']]);
});

test("truffa dell'IBAN: casella vera, ma le risposte vanno a una casella gratuita", () => {
  const r = leggi('iban-reply-to.eml');
  assert.equal(r.verdetto, 'truffa');
  assert.equal(esiti(r).server, 'ok');
  assert.equal(esiti(r).risposta, 'pericolo');
  assert.equal(esiti(r).soldi, 'avviso');
  assert.match(r.prove.find(p => p.id === 'soldi').tecnico[0], /IT60 X054 2811 1010 0000 0123 456/);
});

test('dominio sosia del destinatario, con tutti i controlli superati', () => {
  const r = leggi('dominio-sosia.eml');
  assert.equal(r.verdetto, 'truffa');
  assert.equal(esiti(r).server, 'ok');
  const s = r.prove.find(p => p.id === 'sosia');
  assert.equal(s.esito, 'pericolo');
  assert.equal(s.titolo, 'broterm.example sembra brotem.example, ma non lo è');
  assert.match(s.testo, /il tuo dominio/);
});

test('link mascherati e nome di un marchio con un altro dominio', () => {
  const r = leggi('link-mascherati.eml');
  assert.equal(r.verdetto, 'truffa');
  assert.equal(esiti(r)['nome-marchio'], 'pericolo');
  assert.equal(esiti(r).link, 'pericolo');
  assert.deepEqual(r.link.map(l => l.esito), ['pericolo', 'pericolo', 'pericolo', 'avviso']);
  assert.equal(r.link.find(l => l.motivi.includes('punycode')).hostLeggibile, 'p\u043este.example');
});

test('allegati pericolosi, con nomi codificati in ogni modo', () => {
  const r = leggi('allegati-pericolosi.eml');
  assert.equal(r.verdetto, 'truffa');
  assert.deepEqual(r.allegati.map(a => [a.nome, a.esito]), [
    ['fattura.pdf.exe', 'pericolo'], ['documenti ordine.zip', 'avviso'], ['ordine.docm', 'avviso'], ['pagamento.html', 'pericolo'], ['ricevutafdp.exe', 'pericolo']
  ]);
  assert.equal(esiti(r).server, 'avviso');
});

test('intestazioni copiate a metà: nessun verdetto inventato', () => {
  const r = analizza(readFileSync(new URL('./email/intestazioni-incomplete.txt', import.meta.url), 'utf8'));
  assert.equal(r.verdetto, 'incompleta');
  assert.equal(esiti(r).server, 'manca');
  assert.equal(esiti(r).corpo, 'info');
  assert.equal(r.soloIntestazioni, true);
});

test('il nome mostrato contiene un altro indirizzo', () => {
  const r = analizza('From: "Banca Esempio <info@bancaesempio.example>" <altro@truffa.example>\nTo: a@b.example\nAuthentication-Results: mx.b.example; spf=pass smtp.mailfrom=truffa.example; dmarc=pass header.from=truffa.example');
  assert.equal(r.verdetto, 'truffa');
  assert.equal(esiti(r)['nome-indirizzo'], 'pericolo');
});

test("truffa dell'IBAN con un dominio sosia preso dal messaggio citato", () => {
  const r = analizza([
    'From: Amministrazione <amministrazione@fornitoreross1.example>',
    'To: contabilita@cliente.example',
    'Subject: Re: fattura 88',
    'Authentication-Results: mx.cliente.example; spf=pass smtp.mailfrom=fornitoreross1.example; dkim=pass header.d=fornitoreross1.example; dmarc=pass header.from=fornitoreross1.example',
    '',
    'Buongiorno, come anticipato il nostro IBAN è cambiato.',
    '> Da: amministrazione@fornitorerossi.example',
    '> Vi mandiamo la fattura 88.'
  ].join('\n'));
  assert.equal(r.verdetto, 'truffa');
  const s = r.prove.find(p => p.id === 'sosia');
  assert.match(s.titolo, /fornitoreross1.example sembra fornitorerossi.example/);
  assert.match(s.testo, /compare nella stessa email/);
});

test('Reply-To di un altro dominio, senza altri segnali: solo sospetta', () => {
  const r = analizza('From: Negozio <info@negozio.example>\nReply-To: assistenza@servizioclienti.example\nTo: a@b.example\nAuthentication-Results: mx.b.example; spf=pass smtp.mailfrom=negozio.example; dkim=pass header.d=negozio.example; dmarc=pass header.from=negozio.example');
  assert.equal(r.verdetto, 'sospetta');
  assert.equal(esiti(r).risposta, 'avviso');
});

test('stessa email, stesso risultato', () => {
  const eml = readFileSync(new URL('./email/link-mascherati.eml', import.meta.url));
  assert.deepEqual(analizza(eml), analizza(eml));
});

test('testi che non sono email: errore spiegato', () => {
  assert.throws(() => analizza('Ciao, mi controlli questa email?'), EmailError);
  assert.throws(() => analizza('Subject: prova\nTo: a@b.example'), /Non trovo la riga «From:»/);
  assert.throws(() => analizza('From: Mario Rossi\nTo: a@b.example'), /non c'è un indirizzo email/);
});

test('file sbagliati: .msg di Outlook, PDF, immagini', () => {
  assert.throws(() => controllaFile(new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 0]), 'email.msg'), /Intestazioni Internet/);
  assert.throws(() => controllaFile(new TextEncoder().encode('%PDF-1.7'), 'a.pdf'), /è un PDF/);
  assert.throws(() => controllaFile(new Uint8Array(), 'vuoto.eml'), /è vuoto/);
  assert.doesNotThrow(() => controllaFile(new TextEncoder().encode('From: a@b.example'), 'ok.eml'));
});

test('soldi: coordinate cambiate e fretta', () => {
  assert.deepEqual(parlaDiSoldi('Il nuovo IBAN è IT60 X054 2811 1010 0000 0123 456, urgente'), { iban: ['IT60 X054 2811 1010 0000 0123 456'], tema: true, cambio: true, fretta: true });
  assert.equal(parlaDiSoldi('Ci vediamo domani alle 10').tema, false);
});

test('gli esempi della pagina danno il verdetto che promettono', () => {
  for (const e of ESEMPI) assert.equal(analizza(e.testo).verdetto, e.atteso, e.nome);
  assert.deepEqual(Object.keys(VERDETTI), ['truffa', 'sospetta', 'affidabile', 'incompleta']);
});

test('gli esempi della pagina sono uguali alle email dei test', () => {
  for (const e of ESEMPI) assert.equal(e.testo, readFileSync(new URL(`./email/${e.file}`, import.meta.url), 'utf8'), e.file);
});
