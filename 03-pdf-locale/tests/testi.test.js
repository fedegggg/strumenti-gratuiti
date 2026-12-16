import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pagine, file, dimensione, base, nomeRisultato, nomiParti, nomeArchivio, messaggioErrore } from '../lib/testi.js';

test('plurali e dimensioni', () => {
  assert.equal(pagine(1), '1 pagina');
  assert.equal(pagine(12), '12 pagine');
  assert.equal(file(1), '1 file');
  assert.equal(file(3), '3 file');
  assert.equal(dimensione(512), '512 byte');
  assert.equal(dimensione(2048), '2 kB');
  assert.equal(dimensione(1.25 * 1024 * 1024), '1,3 MB');
  assert.equal(dimensione(42 * 1024 * 1024), '42 MB');
});

test('nomi dei file scaricati', () => {
  assert.equal(base('Contratto firmato.PDF'), 'Contratto firmato');
  assert.equal(base('a/b:c*.pdf'), 'a-b-c');
  assert.equal(base('.pdf'), 'documento');
  assert.equal(base(''), 'documento');
  assert.equal(nomeRisultato([{ nome: 'preventivo.pdf' }]), 'preventivo-modificato.pdf');
  assert.equal(nomeRisultato([{ nome: 'preventivo.pdf' }, { nome: 'allegato.pdf' }]), 'preventivo-unito.pdf');
  assert.deepEqual(nomiParti('verbale.pdf', [[1, 2, 3], [4], [4]]), ['verbale-pagine-1-3.pdf', 'verbale-pagina-4.pdf', 'verbale-pagina-4 (2).pdf']);
  assert.equal(nomeArchivio('verbale.pdf'), 'verbale-diviso.zip');
});

test('errori: il nome del file e cosa fare', () => {
  assert.match(messaggioErrore('non-pdf', 'foto.jpg'), /^«foto\.jpg» non è un PDF/);
  assert.match(messaggioErrore('password', 'busta.pdf'), /password/);
  assert.match(messaggioErrore('limiti', 'busta.pdf'), /bloccato le modifiche/);
  assert.match(messaggioErrore('sconosciuto', 'x.pdf'), /rovinato/);
});
