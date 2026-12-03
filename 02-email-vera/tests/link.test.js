import test from 'node:test';
import assert from 'node:assert/strict';
import { linkDaHtml, linkDaTesto, controllaLink, dominioMostrato, decodificaEntita } from '../lib/link.js';

test('link da HTML, con entità e attributi in ogni forma', () => {
  const l = linkDaHtml(`<a class="x" href="https://a.example/?a=1&amp;b=2">Vai <b>qui</b></a><A HREF='https://b.example'>B</A><a href=https://c.example>C</a><a name="x">no</a><form action="https://raccolta.example/dati">`);
  assert.deepEqual(l, [
    { href: 'https://a.example/?a=1&b=2', testo: 'Vai qui' },
    { href: 'https://b.example', testo: 'B' },
    { href: 'https://c.example', testo: 'C' },
    { href: 'https://raccolta.example/dati', testo: '', modulo: true }
  ]);
});

test('link nel testo semplice', () => {
  assert.deepEqual(linkDaTesto('Vai su https://esempio.example/a, oppure www.esempio.example.').map(x => x.href), ['https://esempio.example/a', 'http://www.esempio.example']);
});

test('dominio mostrato dal testo del link', () => {
  assert.equal(dominioMostrato('https://www.poste.it/accedi'), 'www.poste.it');
  assert.equal(dominioMostrato('Vai su banca.example'), 'banca.example');
  assert.equal(dominioMostrato('Scarica fattura.pdf'), '');
  assert.equal(dominioMostrato('Clicca qui'), '');
  assert.equal(decodificaEntita('1,99 &euro; &#232; &#xe0;'), '1,99 € è à');
});

test('ogni trucco ha il suo motivo', () => {
  const r = controllaLink([
    { href: 'http://198.51.100.23/accesso', testo: 'https://www.poste.it/accedi' },
    { href: 'https://xn--pste-55d.example/', testo: 'Traccia' },
    { href: 'https://bit.ly/abc', testo: 'Paga' },
    { href: 'https://www.poste.it@truffa.example/', testo: 'Accedi' },
    { href: 'javascript:alert(1)', testo: 'x' },
    { href: 'https://click.newsletter.example/1', testo: 'www.negozio.example' },
    { href: 'https://www.negozio.example/', testo: 'www.negozio.example' },
    { href: 'mailto:a@b.example', testo: 'scrivici' }
  ], { dominioFrom: 'negozio.example' });
  const per = h => r.find(x => x.href === h);
  assert.deepEqual(per('http://198.51.100.23/accesso').motivi, ['ip', 'mascherato']);
  assert.ok(per('https://xn--pste-55d.example/').motivi.includes('punycode'));
  assert.deepEqual(per('https://bit.ly/abc').motivi, ['abbreviato']);
  assert.equal(per('https://bit.ly/abc').esito, 'avviso');
  assert.ok(per('https://www.poste.it@truffa.example/').motivi.includes('chiocciola'));
  assert.deepEqual(per('javascript:alert(1)').motivi, ['script']);
  assert.deepEqual(per('https://click.newsletter.example/1').motivi, ['mascherato']);
  assert.equal(per('https://www.negozio.example/').esito, 'ok');
  assert.equal(r.length, 7);
  assert.equal(r[0].esito, 'pericolo');
  assert.equal(r.at(-1).esito, 'ok');
});

test('i link avvolti da Outlook si guardano dentro', () => {
  const [l] = controllaLink([{ href: 'https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.negozio.example%2Fa&data=1', testo: 'www.negozio.example' }]);
  assert.equal(l.host, 'www.negozio.example');
  assert.equal(l.esito, 'ok');
});

test('testo con un dominio diverso, ma senza fingere un dominio noto: avviso, non allarme', () => {
  const [l] = controllaLink([{ href: 'https://tracciamento.example/x', testo: 'www.negozio.example' }], { dominioFrom: 'altro.example' });
  assert.deepEqual(l.motivi, ['diverso']);
  assert.equal(l.esito, 'avviso');
});
