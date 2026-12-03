import test from 'node:test';
import assert from 'node:assert/strict';
import { dominioBase, nomeDominio, inUnicode, haPunycode, scheletro, distanza, somiglianza, dominioImitato, eIndirizzoIp } from '../lib/domini.js';

test('dominio principale', () => {
  assert.equal(dominioBase('mail.esempio.it'), 'esempio.it');
  assert.equal(dominioBase('ESEMPIO.IT.'), 'esempio.it');
  assert.equal(dominioBase('a.b.esempio.co.uk'), 'esempio.co.uk');
  assert.equal(dominioBase('agenziaentrate.gov.it'), 'agenziaentrate.gov.it');
  assert.equal(nomeDominio('pec.esempio.it'), 'esempio');
});

test('punycode: le lettere cirilliche tornano visibili', () => {
  assert.equal(inUnicode('xn--pste-55d.example'), 'pоste.example');
  assert.equal(inUnicode('xn--bancasempio-skj.example'), 'bancaеsempio.example');
  assert.equal(inUnicode('xn--caff-8oa.example'), 'caffè.example');
  assert.equal(inUnicode('xn--rotto!.example'), 'xn--rotto!.example');
  assert.ok(haPunycode('a.xn--pste-55d.example'));
  assert.ok(!haPunycode('esempio.it'));
});

test('scheletro: rn e m, 1 e l, 0 e o, alfabeti diversi', () => {
  assert.equal(scheletro('rnario'), scheletro('mario'));
  assert.equal(scheletro('paypa1'), scheletro('paypal'));
  assert.equal(scheletro('r0ssi'), scheletro('rossi'));
  assert.equal(scheletro('pоste'), scheletro('poste'));
  assert.equal(scheletro('vvind'), scheletro('wind'));
});

test('distanza di edit, con lo scambio di due lettere', () => {
  assert.equal(distanza('brotem', 'broterm'), 1);
  assert.equal(distanza('intesasanpaolo', 'intesasnapaolo'), 1);
  assert.equal(distanza('esempio', 'esempio'), 0);
  assert.equal(distanza('', 'abc'), 3);
});

test('domini sosia: una lettera in più, come brotem e broterm', () => {
  assert.equal(somiglianza('broterm.example', 'brotem.example'), 'lettere');
  assert.equal(somiglianza('fornitorerossi.example', 'fornitoreross1.example'), 'lettere');
  assert.equal(somiglianza('studiobianchi.com', 'studiobianchi.example'), 'finale');
  assert.equal(somiglianza('xn--pste-55d.example', 'poste.example'), 'alfabeto');
  assert.equal(somiglianza('poste.it.consegne.example', 'poste.it'), 'davanti');
  assert.equal(somiglianza('poste-italiane-verifica.example', 'posteitaliane.it'), 'contiene');
  assert.equal(somiglianza('fornitorerossi-srl.example', 'fornitorerossi.example'), 'contiene');
});

test('domini sosia: niente allarmi a vuoto', () => {
  assert.equal(somiglianza('mail.esempio.it', 'esempio.it'), null);
  assert.equal(somiglianza('studiobianchi.example', 'studioneri.example'), null);
  assert.equal(somiglianza('gmail.com', 'email.it'), null);
  assert.equal(somiglianza('libero.it', 'tiscali.it'), null);
  assert.equal(somiglianza('esempio.it', 'ing.it'), null);
  assert.equal(somiglianza('abc.it', 'abd.it'), null);
});

test('domini imitati e indirizzi IP', () => {
  assert.equal(dominioImitato('comunicazioni.poste.it')?.nome, 'Poste Italiane');
  assert.equal(dominioImitato('esempio.it'), undefined);
  assert.ok(eIndirizzoIp('198.51.100.23'));
  assert.ok(eIndirizzoIp('2001:db8::1'));
  assert.ok(!eIndirizzoIp('esempio.it'));
});
