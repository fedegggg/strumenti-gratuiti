// Pulizia di un elenco intero: riconosce che cosa c'è in ogni colonna, sistema ogni cella,
// toglie righe vuote e doppioni, e tiene il conto di tutto quello che ha fatto.
import { spazi, leggiData, stileDate, leggiNumero, stileNumeri, maiuscole, telefono, email, fiscale, iban, cap, dataIt, seriale, DMY } from './valori.js';

export const TIPI = {
  data: 'Date',
  euro: 'Importi in euro',
  numero: 'Numeri',
  email: 'Email',
  telefono: 'Telefoni',
  fiscale: 'Codici fiscali e partite IVA',
  iban: 'IBAN',
  cap: 'CAP',
  persona: 'Nomi di persona',
  indirizzo: 'Indirizzi, città e ditte',
  testo: 'Testo libero',
  lascia: "Lascia com'è"
};

// Riconoscere le colonne -----------------------------------------------------

const normale = s => spazi(String(s ?? '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const vuoto = v => v == null || (typeof v === 'string' && spazi(v) === '');

const DAL_TITOLO = [
  ['email', /\b(e ?-?mail|mail|posta elettronica|pec)\b/],
  ['iban', /\biban\b/],
  ['fiscale', /codice fiscale|cod\.? ?fisc|^c\.? ?f\.?$|^cf\b|partita iva|p\.? ?iva\b|\bpiva\b|\bvat\b/],
  ['telefono', /\b(tel|telefono|telefoni|cell|cellulare|mobile|fax|whatsapp|recapito telefonico)\b/],
  ['cap', /^c\.?a\.?p\.?$|\bcap\b|codice postale/],
  ['indirizzo', /ragione sociale|denominazione|ditta|azienda|societa|fornitore|impresa|indirizzo|\bvia\b|citta|comune|localita|luogo|provincia|\bprov\b|residenza|sede|paese|regione|frazione|nazione/],
  ['persona', /\bnome\b|cognome|nominativo|cliente|referente|contatto|titolare|\bsoci?\b|dipendente|intestatario|persona|iscritto|alunno|studente|paziente/],
  ['data', /\bdata\b|\bdate?\b|nato il|nata il|nascita|scadenza|\bdal\b|\bal\b|giorno|emissione|assunzione/],
  ['euro', /importo|prezzo|totale|costo|euro|€|imponibile|saldo|\bdare\b|\bavere\b|entrate|uscite|compenso|stipendio|quota|spesa|incasso|fatturato|canone|acconto|pagato|valore/],
  ['numero', /quantit|\bqta\b|\bq\.ta\b|pezzi|^n\.?$|\bnum\b|\bore\b|giorni|sconto|aliquota|%|percentuale|peso|\bkg\b|\beta\b|\banni\b/]
];

const STRUTTURA_CF = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;
const compatto = v => String(v).replace(/[^0-9A-Za-z]/g, '').toUpperCase();

const PROVE = {
  data: (v, c) => (typeof v === 'object' && v && 'seriale' in v) || (typeof v === 'string' && leggiData(v, c.ordine) !== null),
  email: v => String(v).includes('@'),
  iban: v => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(compatto(v)),
  fiscale: v => STRUTTURA_CF.test(compatto(v)) || /^(IT)?\d{9,11}$/.test(compatto(v)),
  numero: (v, c) => leggiNumero(v, c.stile, true) !== null
};
PROVE.euro = PROVE.numero;

const quota = (valori, prova, c) => valori.filter(v => prova(v, c)).length / valori.length;

/** Il tipo di una colonna: prima dal titolo, se i valori non lo smentiscono, poi dai valori. */
export function riconosciTipo(titolo, valori) {
  const pieni = valori.filter(v => !vuoto(v));
  const c = { ordine: stileDate(pieni), stile: stileNumeri(pieni) };
  const t = normale(titolo);
  const dalTitolo = DAL_TITOLO.find(([, re]) => re.test(t))?.[0];
  const conZeri = pieni.some(v => typeof v === 'string' && /^0\d+$/.test(spazi(v)));
  if (dalTitolo && (!PROVE[dalTitolo] || !pieni.length || quota(pieni, PROVE[dalTitolo], c) >= 0.5)) {
    if ((dalTitolo === 'numero' || dalTitolo === 'euro') && conZeri) return 'testo';
    return dalTitolo;
  }
  if (!pieni.length) return 'testo';
  for (const tipo of ['data', 'email', 'iban']) if (quota(pieni, PROVE[tipo], c) >= 0.8) return tipo;
  // Senza titolo, 11 cifre possono essere tante cose: si riconosce solo la forma del codice fiscale.
  if (quota(pieni, v => STRUTTURA_CF.test(compatto(v)), c) >= 0.8) return 'fiscale';
  if (quota(pieni, PROVE.numero, c) >= 0.8) {
    if (conZeri) return 'testo';
    return pieni.some(v => typeof v === 'string' && /€|\beur/i.test(v)) ? 'euro' : 'numero';
  }
  return 'testo';
}

/** La prima riga è di titoli se ha almeno un testo e nessuna cella che sembri un dato. */
export function haTitoli(righe) {
  const prima = righe.find(r => r.some(v => !vuoto(v)));
  if (!prima) return false;
  return prima.every(v => vuoto(v) || (typeof v === 'string' && !PROVE.data(v, { ordine: 'gm' }) && !v.includes('@') && leggiNumero(v, 'it', true) === null));
}

// Numeri in forma italiana ---------------------------------------------------

export function numeroIt(n, decimali) {
  const neg = n < 0;
  const testo = decimali == null ? String(Number(Math.abs(n).toPrecision(15))) : Math.abs(n).toFixed(decimali);
  if (/e/i.test(testo)) return String(n);
  const [intero, dec] = testo.split('.');
  const migliaia = intero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + migliaia + (dec ? `,${dec}` : '');
}

/** Come appare un valore originale, per dire «prima era così». */
function comeEra(v) {
  if (v == null) return '';
  if (typeof v === 'object' && 'seriale' in v) { const d = leggiData(v); return d ? dataIt(d) : String(v.seriale); }
  if (typeof v === 'number') return numeroIt(v);
  return String(v);
}

// Pulire una cella secondo il tipo della colonna -----------------------------

const testo = (mostra, extra = {}) => ({ v: mostra, t: 's', mostra, ...extra });

function daCodice(r) {
  const c = testo(r.testo);
  if (r.problema) c.problema = r.problema;
  if (r.nota) c.nota = r.nota;
  return c;
}

function pulisciCella(v, tipo, c) {
  if (tipo === 'lascia') return { v: v ?? '', t: typeof v === 'number' ? 'n' : 's', mostra: comeEra(v), z: c.formato };
  if (vuoto(v)) return testo('');
  switch (tipo) {
    case 'data': {
      const n = typeof v === 'number' && v > 10000 && v < 100000 ? { seriale: v } : v;
      const d = leggiData(n, c.ordine, c.annoCorrente);
      if (d) return { v: seriale(d), t: 'd', mostra: dataIt(d), z: 'dd/mm/yyyy' };
      const s = spazi(comeEra(v));
      const sembra = DMY.test(s) || /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s);
      return testo(s, { problema: sembra ? 'data impossibile: quel giorno non esiste' : 'non riesco a leggerla come data' });
    }
    case 'euro':
    case 'numero': {
      const n = leggiNumero(v, c.stile, true);
      if (n === null) return testo(spazi(comeEra(v)), { problema: 'non è un numero' });
      if (typeof n === 'object') {
        const decimali = Math.max(0, (String(Number((n.valore * 100).toPrecision(12))).split('.')[1] || '').length);
        return { v: n.valore, t: 'n', mostra: `${numeroIt(n.valore * 100, decimali)}%`, z: decimali ? `0.${'0'.repeat(decimali)}%` : '0%' };
      }
      if (tipo === 'euro') return { v: n, t: 'n', mostra: `${numeroIt(n, 2)} €`, z: '#,##0.00 "€"' };
      return { v: n, t: 'n', mostra: numeroIt(n), z: c.formato };
    }
    case 'email': return daCodice(email(v));
    case 'telefono': return daCodice(telefono(v));
    case 'fiscale': return daCodice(fiscale(v));
    case 'iban': return daCodice(iban(v));
    case 'cap': return daCodice(cap(v));
    case 'persona':
    case 'indirizzo': return typeof v === 'number' ? { v, t: 'n', mostra: numeroIt(v) } : testo(maiuscole(spazi(v), tipo));
    default: return typeof v === 'number' ? { v, t: 'n', mostra: numeroIt(v), z: c.formato } : testo(spazi(v));
  }
}

function cambiata(originale, cella) {
  if (typeof originale === 'number' && cella.t === 'n' && cella.v === originale) return false;
  if (typeof originale === 'number' && cella.t === 'd' && cella.v === Math.floor(originale)) return false;
  if (originale && typeof originale === 'object' && 'seriale' in originale && cella.t === 'd' && cella.v === Math.floor(originale.seriale)) return false;
  return comeEra(originale) !== cella.mostra;
}

// La tabella -----------------------------------------------------------------

const lettera = i => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const elencoRighe = n => (n.length === 1 ? `alla riga ${n[0]}` : `alle righe ${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`);
const CHIAVI = { fiscale: 'lo stesso codice compare anche', email: 'la stessa email compare anche', iban: 'lo stesso IBAN compare anche' };

/**
 * @param {Array<Array<string|number|{seriale:number}|null>>} righe  le celle come arrivano dal file
 * @param {{titoli?: boolean|'auto', doppioni?: boolean, tipi?: Record<number,string>, annoCorrente?: number, formati?: Record<string,string>}} opzioni
 */
export function pulisci(righe, opzioni = {}) {
  const { doppioni = true, tipi = {}, annoCorrente = new Date().getFullYear(), formati = {} } = opzioni;
  const larghezza = Math.max(0, ...righe.map(r => r.length));
  const piene = righe.map((r, i) => ({ celle: Array.from({ length: larghezza }, (_, j) => r[j] ?? ''), numero: i + 1 }));
  const conTitoli = (opzioni.titoli ?? 'auto') === 'auto' ? haTitoli(righe) : Boolean(opzioni.titoli);
  const primaPiena = piene.findIndex(r => r.celle.some(v => !vuoto(v)));
  const titoli = conTitoli && primaPiena >= 0 ? piene[primaPiena].celle.map(v => spazi(comeEra(v))) : Array(larghezza).fill('');
  const dati = conTitoli && primaPiena >= 0 ? piene.slice(primaPiena + 1) : piene;

  const vuote = dati.filter(r => r.celle.every(vuoto)).length;
  const conDati = dati.filter(r => !r.celle.every(vuoto));
  const tenute = [...Array(larghezza).keys()].filter(j => titoli[j] || conDati.some(r => !vuoto(r.celle[j])));

  const colonne = tenute.map(j => {
    const valori = conDati.map(r => r.celle[j]);
    const pieni = valori.filter(v => !vuoto(v));
    const scelto = Boolean(tipi[j] && TIPI[tipi[j]]);
    return {
      indice: j,
      nome: titoli[j] || `Colonna ${lettera(j)}`,
      tipo: scelto ? tipi[j] : riconosciTipo(titoli[j], valori),
      scelto,
      ordineDate: stileDate(pieni),
      stileNumeri: stileNumeri(pieni),
      formato: formati[j],
      conti: { sistemate: 0, problemi: 0, avvisi: 0, note: 0, vuote: 0 }
    };
  });

  const pulite = conDati.map(r => ({
    numero: r.numero,
    celle: colonne.map(col => {
      const originale = r.celle[col.indice];
      const cella = pulisciCella(originale, col.tipo, { ordine: col.ordineDate, stile: col.stileNumeri, annoCorrente, formato: col.formato });
      if (col.tipo !== 'lascia' && cambiata(originale, cella)) cella.prima = comeEra(originale);
      return cella;
    })
  }));

  const doppie = [];
  const viste = new Map();
  const finali = [];
  for (const r of pulite) {
    const chiave = r.celle.map(c => c.mostra.toLowerCase()).join('\u0001');
    if (doppioni && viste.has(chiave)) { doppie.push({ numero: r.numero, uguale: viste.get(chiave) }); continue; }
    if (!viste.has(chiave)) viste.set(chiave, r.numero);
    finali.push(r);
  }

  colonne.forEach((col, j) => {
    if (!CHIAVI[col.tipo]) return;
    const dove = new Map();
    for (const r of finali) {
      const k = r.celle[j].mostra.toLowerCase();
      if (k && !r.celle[j].problema) dove.set(k, [...(dove.get(k) ?? []), r]);
    }
    for (const gruppo of dove.values()) {
      if (gruppo.length < 2) continue;
      // Al massimo tre righe per nome: con migliaia di ripetizioni l'elenco intero non servirebbe a nessuno.
      const primi = gruppo.slice(0, 4).map(x => x.numero);
      for (const r of gruppo) {
        const altri = primi.filter(n => n !== r.numero).slice(0, 3);
        const resto = gruppo.length - 1 - altri.length;
        r.celle[j].avviso = `${CHIAVI[col.tipo]} ${resto ? `alle righe ${altri.join(', ')} e in altre ${numeroIt(resto)}` : elencoRighe(altri)}`;
      }
    }
  });

  let sistemate = 0, problemi = 0, avvisi = 0;
  for (const r of finali) r.celle.forEach((c, j) => {
    const conti = colonne[j].conti;
    if (c.prima !== undefined) { conti.sistemate++; sistemate++; }
    if (c.problema) { conti.problemi++; problemi++; }
    if (c.avviso) { conti.avvisi++; avvisi++; }
    if (c.nota) conti.note++;
    if (c.mostra === '') conti.vuote++;
  });

  return {
    intestazioni: colonne.map(c => c.nome),
    conTitoli,
    colonne,
    righe: finali,
    tolte: { vuote, doppie, colonne: larghezza - tenute.length },
    sistemate,
    problemi,
    avvisi
  };
}
