import test from 'node:test';
import assert from 'node:assert/strict';
import { motivoLink, motivoAllegato, dataOra, ora, attesa, dimensione, esitoVoce } from '../lib/testi.js';
import { controllaLink } from '../lib/link.js';
import { controllaAllegato } from '../lib/allegati.js';

test('ogni motivo di un link ha la sua frase', () => {
  const [l] = controllaLink([{ href: 'http://198.51.100.23/a', testo: 'https://www.poste.it/accedi' }]);
  assert.deepEqual(l.motivi.map(m => motivoLink(m, l)), [
    'Porta a un indirizzo fatto di numeri (198.51.100.23) invece che a un nome: i siti veri non lo fanno.',
    'Il testo mostra www.poste.it, ma il link porta a 198.51.100.23.'
  ]);
  for (const m of ['ip', 'mascherato', 'diverso', 'punycode', 'abbreviato', 'chiocciola', 'script', 'modulo', 'sosia:Poste Italiane']) assert.ok(motivoLink(m, l), m);
});

test('ogni motivo di un allegato ha la sua frase', () => {
  const a = controllaAllegato({ nome: 'fattura.pdf.exe' });
  assert.deepEqual(a.motivi.map(m => motivoAllegato(m, a)), ['È un file .exe: con un doppio clic esegue qualcosa sul computer.', 'Ha due estensioni: sembra un .pdf, ma è un .exe.']);
  const h = controllaAllegato({ nome: 'pagamento.html' });
  assert.match(motivoAllegato('programma', h), /pagina web/);
  for (const m of ['rovesciato', 'macro', 'vecchio-office', 'archivio', 'senza-nome']) assert.ok(motivoAllegato(m, a), m);
});

test("date e attese in italiano, all'ora italiana", () => {
  assert.equal(dataOra(Date.UTC(2026, 11, 1, 17, 14, 3)), '1 dicembre 2026, 18:14:03');
  assert.equal(ora(Date.UTC(2026, 6, 1, 8, 0, 0)), '10:00:00');
  assert.equal(dataOra(null), '');
  assert.deepEqual([0, 1, 42, 60, 150, 3600, 3725].map(attesa), ['subito', '1 secondo', '42 secondi', '1 minuto', '3 minuti', '1 ora', '1 ora e 2 minuti']);
  assert.match(attesa(-5), /orologio/);
});

test('dimensioni ed esiti', () => {
  assert.deepEqual([500, 12288, 1500000].map(dimensione), ['500 byte', '12 KB', '1,4 MB']);
  assert.deepEqual(['pass', 'fail', 'softfail', 'none'].map(esitoVoce), ['ok', 'pericolo', 'avviso', 'manca']);
});
