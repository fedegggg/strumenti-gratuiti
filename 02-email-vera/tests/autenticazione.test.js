import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiRisultati, leggiReceivedSpf, risultati, allineamento } from '../lib/autenticazione.js';
import { leggiIntestazioni } from '../lib/mime.js';

test('Authentication-Results di Gmail', () => {
  const r = leggiRisultati('mx.google.com; dkim=pass header.i=@esempio.example header.s=s1 header.b=Ab; spf=pass (google.com: domain of a@esempio.example designates 192.0.2.1 as permitted sender) smtp.mailfrom=a@esempio.example; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=esempio.example');
  assert.equal(r.server, 'mx.google.com');
  assert.deepEqual(r.metodi.map(m => [m.metodo, m.esito]), [['dkim', 'pass'], ['spf', 'pass'], ['dmarc', 'pass']]);
  assert.equal(r.metodi[0].prop['header.i'], '@esempio.example');
  assert.equal(r.metodi[2].commento, 'p=REJECT sp=REJECT dis=NONE');
});

test('Authentication-Results di Microsoft, senza nome del server e senza spazi dopo il punto e virgola', () => {
  const r = leggiRisultati('spf=pass (sender IP is 203.0.113.44) smtp.mailfrom=bounce.esempio.example; dkim=pass (signature was verified) header.d=esempio.example;dmarc=pass action=none header.from=esempio.example;compauth=pass reason=100');
  assert.equal(r.server, '');
  assert.deepEqual(r.metodi.map(m => m.metodo), ['spf', 'dkim', 'dmarc', 'compauth']);
  assert.equal(r.metodi[2].prop.action, 'none');
});

test('Received-SPF', () => {
  assert.deepEqual(leggiReceivedSpf('Pass (mx: domain of a@esempio.example designates 192.0.2.1 as permitted sender) client-ip=192.0.2.1; envelope-from="a@esempio.example";'), { esito: 'pass', dominio: 'esempio.example' });
  assert.deepEqual(leggiReceivedSpf('SoftFail (mx: domain of transitioning x@altro.example does not designate 192.0.2.1 as permitted sender)'), { esito: 'softfail', dominio: 'altro.example' });
});

test('si usano le Authentication-Results in cima: quelle più in basso le può scrivere chiunque', () => {
  const h = leggiIntestazioni([
    'Authentication-Results: mx.ricevente.example; spf=fail smtp.mailfrom=x@truffa.example; dmarc=fail header.from=banca.example',
    'Received: from truffa.example by mx.ricevente.example; Mon, 1 Dec 2026 10:00:00 +0100',
    'Authentication-Results: finto.example; spf=pass smtp.mailfrom=banca.example; dmarc=pass header.from=banca.example'
  ].join('\n'));
  const r = risultati(h);
  assert.equal(r.server, 'mx.ricevente.example');
  assert.equal(r.spf.esito, 'fail');
  assert.equal(r.dmarc.esito, 'fail');
});

test('senza Authentication-Results: ARC e Received-SPF', () => {
  const h = leggiIntestazioni('ARC-Authentication-Results: i=2; mx.b.example; dkim=pass header.d=esempio.example\nARC-Authentication-Results: i=1; mx.a.example; dkim=fail header.d=esempio.example\nReceived-SPF: pass (x) envelope-from=a@esempio.example');
  const r = risultati(h);
  assert.equal(r.fonte, 'arc');
  assert.deepEqual(r.dkim, [{ esito: 'pass', dominio: 'esempio.example' }]);
  assert.deepEqual(r.spf, { esito: 'pass', dominio: 'esempio.example' });
});

test('nessun risultato, ma una firma DKIM', () => {
  const h = leggiIntestazioni('From: a@esempio.example\nDKIM-Signature: v=1; a=rsa-sha256; d=esempio.example;\n s=s1; b=finta');
  const r = risultati(h);
  assert.equal(r.nessuno, true);
  assert.deepEqual(r.firme, ['esempio.example']);
});

test('allineamento con il mittente mostrato', () => {
  const ris = { spf: { esito: 'pass', dominio: 'bounce.esempio.example' }, dkim: [{ esito: 'pass', dominio: 'invii.example' }], firme: [] };
  const a = allineamento('esempio.example', ris);
  assert.equal(a.dkim, false);
  assert.equal(a.spf, true);
  assert.deepEqual(a.dkimDomini, ['invii.example']);
  assert.equal(allineamento('esempio.example', { spf: null, dkim: [], firme: [] }).spf, null);
});
