import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiReceived, percorso } from '../lib/percorso.js';
import { leggiIntestazioni } from '../lib/mime.js';

test('una riga Received di Gmail', () => {
  const r = leggiReceived('from mail.esempio.example (mail.esempio.example. [192.0.2.10]) by mx.google.com with ESMTPS id a1 for <x@gmail.com> (version=TLS1_3); Tue, 01 Dec 2026 09:14:06 -0800 (PST)');
  assert.equal(r.da, 'mail.esempio.example');
  assert.equal(r.ip, '192.0.2.10');
  assert.equal(r.verso, 'mx.google.com');
  assert.equal(r.protocollo, 'ESMTPS');
  assert.equal(r.quando, Date.UTC(2026, 11, 1, 17, 14, 6));
});

test('Microsoft, IPv6 e data senza giorno della settimana', () => {
  const r = leggiReceived('from AM9PR01 (2603:10a6:20b:1::10) by DB9PR01.esempio.example with HTTPS; 2 Dec 2026 08:30:12 +0000');
  assert.equal(r.ip, '2603:10a6:20b:1::10');
  assert.equal(r.quando, Date.UTC(2026, 11, 2, 8, 30, 12));
  assert.equal(leggiReceived('by 2002:a05:6400 with SMTP id x; data sbagliata').quando, null);
});

test('il percorso si legge dal fondo, con le attese', () => {
  const h = leggiIntestazioni([
    'Received: from b.example by c.example; Mon, 30 Nov 2026 10:00:40 +0100',
    'Received: from a.example by b.example; Mon, 30 Nov 2026 10:00:10 +0100'
  ].join('\n'));
  const p = percorso(h);
  assert.deepEqual(p.passi.map(x => x.da), ['a.example', 'b.example']);
  assert.deepEqual(p.passi.map(x => x.attesa), [null, 30]);
  assert.equal(p.durata, 30);
});
