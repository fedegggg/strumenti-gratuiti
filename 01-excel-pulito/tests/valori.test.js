import test from 'node:test';
import assert from 'node:assert/strict';
import { spazi, leggiData, stileDate, leggiNumero, stileNumeri, maiuscole, telefono, email, fiscale, iban, cap } from '../lib/valori.js';

test('spazi: doppi, iniziali, finali, non separabili e invisibili', () => {
  assert.equal(spazi('  Mario   Rossi '), 'Mario Rossi');
  assert.equal(spazi('Mario Rossi​'), 'Mario Rossi');
  assert.equal(spazi('\tVia Roma 1\t'), 'Via Roma 1');
  assert.equal(spazi('riga uno\r\n  riga due  '), 'riga uno\nriga due');
  assert.equal(spazi(''), '');
});

test('date: le forme che si trovano davvero', () => {
  const gm = 'gm';
  assert.deepEqual(leggiData('05/03/2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5/3/24', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('05.03.2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('05-03-2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024-03-05', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024-03-05 10:30:00', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('2024/3/5', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5 marzo 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('5 Mar 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('lunedì 5 marzo 2024', gm), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('1° gennaio 2025', gm), { a: 2025, m: 1, g: 1 });
  assert.deepEqual(leggiData('05032024', gm), { a: 2024, m: 3, g: 5 });
});

test('date: anno a due cifre, le nascite vanno nel Novecento', () => {
  assert.deepEqual(leggiData('12/07/85', 'gm', 2026), { a: 1985, m: 7, g: 12 });
  assert.deepEqual(leggiData('12/07/30', 'gm', 2026), { a: 2030, m: 7, g: 12 });
  assert.deepEqual(leggiData('12/07/40', 'gm', 2026), { a: 1940, m: 7, g: 12 });
});

test('date: ordine americano solo quando la colonna lo dice', () => {
  assert.deepEqual(leggiData('03/05/2024', 'mg'), { a: 2024, m: 3, g: 5 });
  assert.deepEqual(leggiData('03/05/2024', 'gm'), { a: 2024, m: 5, g: 3 });
});

test('date: impossibili o non date', () => {
  assert.equal(leggiData('31/02/2024', 'gm'), null);
  assert.equal(leggiData('29/02/2023', 'gm'), null);
  assert.deepEqual(leggiData('29/02/2024', 'gm'), { a: 2024, m: 2, g: 29 });
  assert.equal(leggiData('Mario', 'gm'), null);
  assert.equal(leggiData('12,50', 'gm'), null);
  assert.equal(leggiData('3331234567', 'gm'), null);
});

test('date: seriale di Excel', () => {
  assert.deepEqual(leggiData({ seriale: 45356 }, 'gm'), { a: 2024, m: 3, g: 5 });
});

test('ordine delle date di una colonna', () => {
  assert.equal(stileDate(['05/03/2024', '12/11/2024']), 'gm');
  assert.equal(stileDate(['05/23/2024', '03/05/2024']), 'mg');
  assert.equal(stileDate(['23/05/2024', '05/23/2024']), 'gm');
  assert.equal(stileDate([]), 'gm');
});

test("numeri all'italiana", () => {
  assert.equal(leggiNumero('1.234,56', 'it'), 1234.56);
  assert.equal(leggiNumero('1234,5', 'it'), 1234.5);
  assert.equal(leggiNumero('€ 1.234', 'it'), 1234);
  assert.equal(leggiNumero('1.234.567', 'it'), 1234567);
  assert.equal(leggiNumero('12,50 €', 'it'), 12.5);
  assert.equal(leggiNumero('EUR 80', 'it'), 80);
  assert.equal(leggiNumero('- 15,00', 'it'), -15);
  assert.equal(leggiNumero('(15,00)', 'it'), -15);
  assert.equal(leggiNumero('15,00-', 'it'), -15);
  assert.equal(leggiNumero('1 234,56', 'it'), 1234.56);
  assert.equal(leggiNumero("1'234,56", 'it'), 1234.56);
  assert.equal(leggiNumero('0,5', 'it'), 0.5);
  assert.equal(leggiNumero(42, 'it'), 42);
});

test("numeri all'inglese, quando la colonna li scrive così", () => {
  assert.equal(leggiNumero('1,234.56', 'en'), 1234.56);
  assert.equal(leggiNumero('12.5', 'en'), 12.5);
  assert.equal(leggiNumero('1,234', 'en'), 1234);
  assert.equal(leggiNumero('1.234,56', 'en'), 1234.56);
});

test('numeri: percentuali', () => {
  assert.deepEqual(leggiNumero('22%', 'it', true), { valore: 0.22, percento: true });
  assert.deepEqual(leggiNumero('7,5 %', 'it', true), { valore: 0.075, percento: true });
});

test('numeri: cosa non lo è', () => {
  assert.equal(leggiNumero('dodici', 'it'), null);
  assert.equal(leggiNumero('12 pezzi', 'it'), null);
  assert.equal(leggiNumero('1,2,3', 'it'), null);
  assert.equal(leggiNumero('', 'it'), null);
});

test('stile dei numeri di una colonna', () => {
  assert.equal(stileNumeri(['1.234,56', '12,5', '1.000']), 'it');
  assert.equal(stileNumeri(['1,234.56', '12.5', '1,000']), 'en');
  assert.equal(stileNumeri(['1.000', '2.000']), 'it');
  assert.equal(stileNumeri(['12.5', '3.75', '1.234']), 'en');
});

test('maiuscole: nomi di persona', () => {
  assert.equal(maiuscole('ROSSI MARIO', 'persona'), 'Rossi Mario');
  assert.equal(maiuscole('mario de luca', 'persona'), 'Mario De Luca');
  assert.equal(maiuscole("D'ANGELO ANNA", 'persona'), "D'Angelo Anna");
  assert.equal(maiuscole('MARIA-GRAZIA DI STEFANO', 'persona'), 'Maria-Grazia Di Stefano');
  assert.equal(maiuscole('NICOLÒ CANTÙ', 'persona'), 'Nicolò Cantù');
  assert.equal(maiuscole('Mario McDonald', 'persona'), 'Mario McDonald');
});

test('maiuscole: indirizzi, città e ditte', () => {
  assert.equal(maiuscole('VIA DELLA REPUBBLICA 12', 'indirizzo'), 'Via della Repubblica 12');
  assert.equal(maiuscole('SAN GIOVANNI IN FIORE (CS)', 'indirizzo'), 'San Giovanni in Fiore (CS)');
  assert.equal(maiuscole('VIA XX SETTEMBRE 3/B', 'indirizzo'), 'Via XX Settembre 3/B');
  assert.equal(maiuscole('ROSSI COSTRUZIONI SRL', 'indirizzo'), 'Rossi Costruzioni SRL');
  assert.equal(maiuscole('bianchi & figli s.n.c.', 'indirizzo'), 'Bianchi & Figli S.N.C.');
  assert.equal(maiuscole("VIALE DELL'ARTIGIANATO", 'indirizzo'), "Viale dell'Artigianato");
  assert.equal(maiuscole('CAGLIARI CA', 'indirizzo'), 'Cagliari CA');
});

test('maiuscole: un testo già scritto a modo non si tocca', () => {
  assert.equal(maiuscole('Via dei Mille 4', 'indirizzo'), 'Via dei Mille 4');
  assert.equal(maiuscole('Mario de Luca', 'persona'), 'Mario de Luca');
});

test('telefono: cellulari e fissi italiani', () => {
  assert.deepEqual(telefono('333.123.4567'), { testo: '333 123 4567' });
  assert.deepEqual(telefono('+39 3331234567'), { testo: '+39 333 123 4567' });
  assert.deepEqual(telefono('0039 333 1234567'), { testo: '+39 333 123 4567' });
  assert.deepEqual(telefono('393331234567'), { testo: '+39 333 123 4567' });
  assert.deepEqual(telefono('070/123456'), { testo: '070 123456' });
  assert.deepEqual(telefono('(02) 1234 5678'), { testo: '02 12345678' });
  assert.deepEqual(telefono(3331234567), { testo: '333 123 4567' });
  assert.deepEqual(telefono('+44 20 7946 0958'), { testo: '+44 2079460958' });
});

test('telefono: numeri che non tornano', () => {
  assert.match(telefono('12345').problema, /cifre/);
  assert.match(telefono('70123456').problema, /0 iniziale/);
  assert.match(telefono('chiamare dopo le 18').problema, /non è un numero/);
});

test('email: minuscole, spazi, mailto e refusi comuni', () => {
  assert.deepEqual(email(' Mario.Rossi@Gmail.com '), { testo: 'mario.rossi@gmail.com' });
  assert.deepEqual(email('mailto:info@esempio.it'), { testo: 'info@esempio.it' });
  assert.deepEqual(email('mario rossi@esempio.it'), { testo: 'mariorossi@esempio.it' });
  assert.deepEqual(email('a@esempio.it; b@esempio.it'), { testo: 'a@esempio.it; b@esempio.it' });
  assert.match(email('mario.rossi@gmail.con').problema, /gmail\.com/);
  assert.match(email('mario.rossi@hotmial.it').problema, /hotmail\.it/);
  assert.match(email('mario.rossi.gmail.com').problema, /chiocciola/);
  assert.match(email('mario@rossi').problema, /dominio/);
  assert.match(email('a@@b.it').problema, /chiocciola/);
});

test('codice fiscale e partita IVA', () => {
  assert.deepEqual(fiscale('rssmra80a01h501u'), { testo: 'RSSMRA80A01H501U' });
  assert.deepEqual(fiscale('RSS MRA 80A01 H501U'), { testo: 'RSSMRA80A01H501U' });
  assert.match(fiscale('RSSMRA80A01H501X').problema, /carattere di controllo/);
  assert.match(fiscale('RSSMRA80A01H501').problema, /16/);
  assert.deepEqual(fiscale('IT 12345678903'), { testo: '12345678903' });
  assert.deepEqual(fiscale('01234567897'), { testo: '01234567897' });
  assert.deepEqual(fiscale(1234567897), { testo: '01234567897', nota: 'rimesso lo zero iniziale che Excel aveva tolto' });
  assert.match(fiscale('12345678901').problema, /partita IVA/);
});

test('IBAN', () => {
  assert.deepEqual(iban('it60 x054 2811 1010 0000 0123 456'), { testo: 'IT60X0542811101000000123456' });
  assert.match(iban('IT60X0542811101000000123457').problema, /controllo/);
  assert.match(iban('IT60X054281110100000012345').problema, /27/);
});

test('CAP: gli zeri che Excel toglie', () => {
  assert.deepEqual(cap('09100'), { testo: '09100' });
  assert.deepEqual(cap(9100), { testo: '09100', nota: 'rimesso lo zero iniziale che Excel aveva tolto' });
  assert.deepEqual(cap('00187 '), { testo: '00187' });
  assert.match(cap('123').problema, /5 cifre/);
});
