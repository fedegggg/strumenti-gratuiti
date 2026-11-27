// Le frasi che la pagina mostra sul risultato.
import { numeroIt } from './pulisci.js';

export const plurale = (n, uno, tanti) => `${numeroIt(n)} ${n === 1 ? uno : tanti}`;

/** Le parti della riga di stato, solo quelle che servono. */
export function riassunto(r) {
  const parti = [plurale(r.righe.length, 'riga', 'righe')];
  if (r.sistemate) parti.push(plurale(r.sistemate, 'cella sistemata', 'celle sistemate'));
  if (r.problemi) parti.push(`${numeroIt(r.problemi)} da controllare`);
  if (r.avvisi) parti.push(plurale(r.avvisi, 'ripetuto', 'ripetuti'));
  if (r.tolte.doppie.length) parti.push(plurale(r.tolte.doppie.length, 'doppione tolto', 'doppioni tolti'));
  if (r.tolte.vuote) parti.push(plurale(r.tolte.vuote, 'riga vuota tolta', 'righe vuote tolte'));
  if (r.tolte.colonne) parti.push(plurale(r.tolte.colonne, 'colonna vuota tolta', 'colonne vuote tolte'));
  if (parti.length === 1) parti.push('niente da sistemare');
  return parti;
}

const COSA = {
  data: 'date scritte come gg/mm/aaaa',
  euro: 'importi diventati numeri, che Excel sa sommare',
  numero: 'diventati numeri, che Excel sa sommare',
  email: 'in minuscolo e senza spazi',
  telefono: 'scritti tutti nello stesso modo',
  fiscale: 'codice senza spazi e in maiuscolo',
  iban: 'senza spazi e in maiuscolo',
  cap: 'a 5 cifre, con gli zeri iniziali',
  persona: 'maiuscole e spazi a posto',
  indirizzo: 'maiuscole e spazi a posto',
  testo: 'spazi in più tolti'
};

/** Cosa è successo in una colonna, in una o due frasi. */
export function sintesiColonna(col) {
  if (col.tipo === 'lascia') return "Resta com'era.";
  const { sistemate, problemi, avvisi } = col.conti;
  const frasi = [];
  if (sistemate) frasi.push(`${plurale(sistemate, 'sistemata', 'sistemate')}: ${COSA[col.tipo]}`);
  if (sistemate && col.tipo === 'data' && col.ordineDate === 'mg') frasi.push("Erano all'americana, col mese prima del giorno");
  if (problemi) frasi.push(`${numeroIt(problemi)} da controllare`);
  if (avvisi) frasi.push(`${plurale(avvisi, 'ripetuto', 'ripetuti')} in altre righe`);
  return frasi.length ? `${frasi.join('. ')}.` : 'Già a posto.';
}
