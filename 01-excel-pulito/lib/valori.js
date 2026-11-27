// Pulizia di una singola cella. Ogni funzione è pura: stesso valore, stesso risultato.
// Chi restituisce { testo, problema, nota } spiega anche cosa ha fatto o cosa non torna.
import { cfValido, pivaValida, ibanValido, LUNGHEZZE_IBAN } from './controlli.js';

// Spazi ----------------------------------------------------------------------

const INVISIBILI = /[​-‍⁠﻿­]/g;
const SPAZI_STRANI = /[\t   -   　]/g;

/** Toglie gli spazi in più, quelli non separabili e i caratteri invisibili. Tiene gli a capo voluti. */
export function spazi(s) {
  return String(s)
    .replace(INVISIBILI, '')
    .replace(SPAZI_STRANI, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n').map(r => r.replace(/ {2,}/g, ' ').trim()).filter((r, i, tutte) => r || (i > 0 && i < tutte.length - 1))
    .join('\n')
    .trim();
}

// Date -----------------------------------------------------------------------

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = /^(lunedì|lunedi|martedì|martedi|mercoledì|mercoledi|giovedì|giovedi|venerdì|venerdi|sabato|domenica|lun|mar|mer|gio|ven|sab|dom)\.?,?\s+/i;

const bisestile = a => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
const giorniDel = (a, m) => [31, bisestile(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const valida = (a, m, g) => (a >= 1800 && a <= 2200 && m >= 1 && m <= 12 && g >= 1 && g <= giorniDel(a, m) ? { a, m, g } : null);

function anno4(s, annoCorrente) {
  const n = Number(s);
  if (s.length === 4) return n;
  return 2000 + n <= annoCorrente + 10 ? 2000 + n : 1900 + n;
}

function mese(nome) {
  const n = nome.toLowerCase().replace(/\.$/, '');
  if (n.length < 3) return 0;
  const i = MESI.findIndex(m => m === n || (n.length <= 4 && m.startsWith(n)));
  return i + 1;
}

export const DMY = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4}|\d{2})(?:[ T,]+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?$/;

/**
 * Legge una data in tutte le forme comuni. `ordine` è 'gm' (giorno prima, all'italiana) o 'mg' (all'americana).
 * @returns {{a:number, m:number, g:number}|null}
 */
export function leggiData(v, ordine = 'gm', annoCorrente = new Date().getFullYear()) {
  if (v && typeof v === 'object' && 'seriale' in v) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v.seriale) * 86400000);
    return valida(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if (typeof v !== 'string') return null;
  const s = spazi(v).replace(GIORNI, '');
  let r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/))) return valida(+r[1], +r[2], +r[3]);
  if ((r = s.match(DMY))) {
    const [x, y] = ordine === 'mg' ? [+r[2], +r[1]] : [+r[1], +r[2]];
    return valida(anno4(r[3], annoCorrente), y, x);
  }
  if ((r = s.match(/^(\d{4})(\d{2})(\d{2})$/)) && +r[1] >= 1900 && +r[1] <= 2100) {
    const d = valida(+r[1], +r[2], +r[3]);
    if (d) return d;
  }
  if ((r = s.match(/^(\d{2})(\d{2})(\d{4})$/))) return valida(+r[3], +r[2], +r[1]);
  if ((r = s.match(/^(\d{1,2})\s*[°º]?\s+([a-zà-ù]+\.?)\s+(\d{4}|\d{2})$/i))) {
    const m = mese(r[2]);
    return m ? valida(anno4(r[3], annoCorrente), m, +r[1]) : null;
  }
  return null;
}

/** Decide se una colonna scrive le date col giorno prima ('gm') o col mese prima ('mg'). Nel dubbio, all'italiana. */
export function stileDate(valori) {
  let gm = 0, mg = 0;
  for (const v of valori) {
    const r = typeof v === 'string' && spazi(v).match(DMY);
    if (!r) continue;
    if (+r[1] > 12 && +r[2] <= 12) gm++;
    if (+r[2] > 12 && +r[1] <= 12) mg++;
  }
  return mg > 0 && gm === 0 ? 'mg' : 'gm';
}

export const dataIt = d => `${String(d.g).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.a}`;
export const seriale = d => (Date.UTC(d.a, d.m - 1, d.g) - Date.UTC(1899, 11, 30)) / 86400000;

// Numeri ---------------------------------------------------------------------

const VALUTA = /^(?:€|eur|euro)\s*|\s*(?:€|eur|euro)$/gi;

function separatori(corpo, stile) {
  const punti = (corpo.match(/\./g) || []).length;
  const virgole = (corpo.match(/,/g) || []).length;
  if (punti && virgole) {
    const decimale = corpo.lastIndexOf(',') > corpo.lastIndexOf('.') ? ',' : '.';
    const migliaia = decimale === ',' ? '\\.' : ',';
    if (!new RegExp(`^\\d{1,3}(${migliaia}\\d{3})*\\${decimale}\\d+$`).test(corpo)) return null;
    return corpo.replace(new RegExp(migliaia, 'g'), '').replace(decimale, '.');
  }
  const sep = punti ? '.' : virgole ? ',' : '';
  if (!sep) return corpo;
  const quanti = punti || virgole;
  const gruppi = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`);
  const sepMigliaia = sep === '.' ? stile === 'it' : stile === 'en';
  if (quanti > 1) return gruppi.test(corpo) ? corpo.split(sep).join('') : null;
  if (sepMigliaia && gruppi.test(corpo)) return corpo.replace(sep, '');
  return corpo.replace(sep, '.');
}

/**
 * Legge un numero scritto a mano: separatori italiani o inglesi, euro, negativi tra parentesi o col meno in fondo.
 * Con `percento` accetta anche «22%» e restituisce { valore: 0.22, percento: true }.
 */
export function leggiNumero(v, stile = 'it', percento = false) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = spazi(v).replace(VALUTA, '').trim();
  let pct = false;
  if (percento && /%$/.test(s)) { pct = true; s = s.slice(0, -1).trim(); }
  let negativo = false;
  if (/^\(.*\)$/.test(s)) { negativo = true; s = s.slice(1, -1).trim(); }
  if (/^[-−]/.test(s)) { negativo = true; s = s.slice(1).trim(); } else if (/^\+/.test(s)) s = s.slice(1).trim();
  if (/[-−]$/.test(s)) { negativo = true; s = s.slice(0, -1).trim(); }
  s = s.replace(/(\d)[ '’](?=\d{3}(?:\D|$))/g, '$1');
  if (!/^\d[\d.,]*$/.test(s) || /[.,]$/.test(s)) return null;
  const pulito = separatori(s, stile);
  if (pulito == null) return null;
  const n = Number(pulito) * (negativo ? -1 : 1);
  if (!Number.isFinite(n)) return null;
  return pct ? { valore: Number((n / 100).toPrecision(15)), percento: true } : n;
}

/** Decide se una colonna usa la virgola per i decimali ('it') o il punto ('en'). Nel dubbio, all'italiana. */
export function stileNumeri(valori) {
  let it = 0, en = 0;
  for (const v of valori) {
    if (typeof v !== 'string') continue;
    const s = v.replace(/[^\d.,]/g, '');
    const punti = (s.match(/\./g) || []).length, virgole = (s.match(/,/g) || []).length;
    if (punti && virgole) (s.lastIndexOf(',') > s.lastIndexOf('.') ? it++ : en++);
    else if (punti > 1) it++;
    else if (virgole > 1) en++;
    else if (virgole === 1 && !/,\d{3}$/.test(s)) it++;
    else if (punti === 1 && !/\.\d{3}$/.test(s)) en++;
  }
  return en > it ? 'en' : 'it';
}

// Maiuscole ------------------------------------------------------------------

const PICCOLE = new Set(['di', 'da', 'del', 'dello', 'della', 'dei', 'degli', 'delle', 'dal', 'dallo', 'dalla', 'dai', 'dagli', 'dalle', 'e', 'ed', 'in', 'a', 'al', 'allo', 'alla', 'ai', 'agli', 'alle', 'su', 'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle', 'nel', 'nello', 'nella', 'nei', 'negli', 'nelle', 'per', 'con', 'tra', 'fra', 'il', 'lo', 'la', 'i', 'gli', 'le', 'd', 'dell', 'dall', 'all', 'sull', 'nell', 'l']);
const SIGLE = new Set(['srl', 'srls', 'spa', 'snc', 'sas', 'ss', 'sapa', 'scarl', 'scrl', 'scpa', 'asd', 'aps', 'onlus', 'odv', 'ets', 'iva', 'cap', 'cf', 'usa', 'ue', 'uk']);
const PROVINCE = new Set('AG AL AN AO AP AQ AR AT AV BA BG BI BL BN BO BR BS BT BZ CA CB CE CH CL CN CO CR CS CT CZ EN FC FE FG FI FM FR GE GO GR IM IS KR LC LE LI LO LT LU MB MC ME MI MN MO MS MT NA NO NU OR PA PC PD PE PG PI PN PO PR PT PU PV PZ RA RC RE RG RI RM RN RO SA SI SO SP SR SS SU SV TA TE TN TO TP TR TS TV UD VA VB VC VE VI VR VT VV'.split(' '));

const conLettere = s => /\p{L}/u.test(s);
const tuttoUguale = s => s === s.toUpperCase() || s === s.toLowerCase();
const capitale = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/**
 * Sistema un testo scritto TUTTO MAIUSCOLO o tutto minuscolo. Un testo con le maiuscole già miste non si tocca.
 * 'persona': ogni parola con l'iniziale maiuscola (De Luca, D'Angelo). 'indirizzo': preposizioni minuscole, sigle maiuscole.
 */
export function maiuscole(s, tipo = 'persona') {
  if (!conLettere(s) || !tuttoUguale(s)) return s;
  const pezzi = s.split(/(\s+|[-/()&,;]+)/);
  const parole = pezzi.map((p, i) => ({ p, i })).filter(x => x.i % 2 === 0 && x.p);
  return pezzi.map((p, i) => {
    if (i % 2 === 1 || !p) return p;
    const posizione = parole.findIndex(x => x.i === i);
    const prima = posizione === 0;
    const ultima = posizione === parole.length - 1;
    const minuscola = p.toLowerCase();
    if (/\d/.test(p)) return p.toUpperCase();
    if (/^(\p{L}\.)+\p{L}?\.?$/u.test(p) && p.replace(/\./g, '').length > 1) return p.toUpperCase();
    if (tipo === 'indirizzo') {
      if (SIGLE.has(minuscola)) return p.toUpperCase();
      if (/^[ivx]+$/i.test(p) && p.length > 1 && !prima && !PICCOLE.has(minuscola)) return p.toUpperCase();
      const traParentesi = pezzi[i - 1]?.endsWith('(') && pezzi[i + 1]?.startsWith(')');
      const precedente = parole[posizione - 1]?.p.toLowerCase();
      if (PROVINCE.has(p.toUpperCase()) && (traParentesi || (ultima && !prima && !PICCOLE.has(precedente)))) return p.toUpperCase();
    }
    return p.split(/(['’])/).map((parte, j, tutte) => {
      if (j % 2 === 1) return parte;
      const conApostrofo = tutte[j + 1] !== undefined;
      const piccola = tipo === 'indirizzo' && !(prima && j === 0) && PICCOLE.has(parte.toLowerCase()) && (conApostrofo || tutte.length === 1);
      return piccola ? parte.toLowerCase() : capitale(parte);
    }).join('');
  }).join('');
}

// Telefono -------------------------------------------------------------------

const PREFISSI_2 = new Set(['20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98']);

function cellulare(n) {
  return n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : `${n.slice(0, 3)} ${n.slice(3)}`;
}

/** Un numero di telefono in una forma sola: «333 123 4567», «+39 333 123 4567», «070 123456». */
export function telefono(v) {
  const s = spazi(String(v));
  if (!s) return { testo: '' };
  if (/[^\d+\s./()-]/.test(s) || !/\d/.test(s)) return { testo: s, problema: 'non è un numero di telefono' };
  let cifre = s.replace(/\D/g, '');
  let internazionale = '';
  if (/^\+/.test(s) || /^00/.test(cifre)) {
    cifre = cifre.replace(/^00/, '');
    const cc = /^[17]/.test(cifre) ? cifre.slice(0, 1) : PREFISSI_2.has(cifre.slice(0, 2)) ? cifre.slice(0, 2) : cifre.slice(0, 3);
    if (cc !== '39') {
      const resto = cifre.slice(cc.length);
      return resto.length >= 4 && resto.length <= 14 ? { testo: `+${cc} ${resto}` } : { testo: s, problema: `ha ${cifre.length} cifre: troppo poche o troppe per un numero estero` };
    }
    internazionale = '+39 ';
    cifre = cifre.slice(2);
  } else if (/^393\d{9}$/.test(cifre)) {
    internazionale = '+39 ';
    cifre = cifre.slice(2);
  }
  if (cifre.length < 6 || cifre.length > 11) return { testo: s, problema: `ha ${cifre.length} cifre: un numero italiano ne ha da 6 a 11` };
  if (cifre[0] === '3') return cifre.length >= 9 && cifre.length <= 10 ? { testo: internazionale + cellulare(cifre) } : { testo: s, problema: `ha ${cifre.length} cifre: un cellulare ne ha 9 o 10` };
  if (cifre[0] !== '0') return { testo: s, problema: 'sembra un fisso senza lo 0 iniziale: Excel lo toglie quando lo legge come un numero' };
  const gruppi = s.replace(/^\+?\s*(0039|39)?/, '').split(/[\s./()-]+/).filter(Boolean);
  const prefisso = gruppi.length > 1 && /^0\d{1,3}$/.test(gruppi[0]) ? gruppi[0] : /^0[26]/.test(cifre) ? cifre.slice(0, 2) : '';
  return { testo: internazionale + (prefisso ? `${prefisso} ${cifre.slice(prefisso.length)}` : cifre) };
}

// Email ----------------------------------------------------------------------

const REFUSI = {
  'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.it': 'gmail.com',
  'hotmial.it': 'hotmail.it', 'hotmal.it': 'hotmail.it', 'hotmail.con': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hotmai.it': 'hotmail.it',
  'libero.con': 'libero.it', 'liber.it': 'libero.it', 'libreo.it': 'libero.it', 'libero.ti': 'libero.it',
  'yaho.it': 'yahoo.it', 'yahoo.con': 'yahoo.com', 'yhaoo.it': 'yahoo.it',
  'outlok.it': 'outlook.it', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'tiscali.con': 'tiscali.it', 'alice.con': 'alice.it', 'virgilio.con': 'virgilio.it', 'live.con': 'live.com', 'live.ti': 'live.it'
};

function unaEmail(s) {
  const e = s.replace(/^mailto:/i, '').replace(/\s+/g, '').toLowerCase().replace(/^[<"']+|[>"'.,]+$/g, '');
  const chiocciole = (e.match(/@/g) || []).length;
  if (chiocciole === 0) return { testo: e, problema: 'manca la chiocciola @' };
  if (chiocciole > 1) return { testo: e, problema: 'ha più di una chiocciola @' };
  const [chi, dominio] = e.split('@');
  if (!chi) return { testo: e, problema: 'manca il nome prima della chiocciola' };
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(dominio)) return { testo: e, problema: 'il dominio dopo la chiocciola è incompleto' };
  if (REFUSI[dominio]) return { testo: e, problema: `forse è @${REFUSI[dominio]}` };
  if (/\.(con|cm|cmo|ocm)$/.test(dominio)) return { testo: e, problema: `forse finisce con .com` };
  return { testo: e };
}

/** Email in minuscolo, senza spazi né «mailto:». Più indirizzi nella stessa cella restano separati da «; ». */
export function email(v) {
  const s = spazi(String(v));
  if (!s) return { testo: '' };
  const parti = s.split(/\s*[;,]\s*/).filter(Boolean)
    .flatMap(p => { const pezzi = p.split(/\s+/); return pezzi.length > 1 && pezzi.every(x => x.includes('@')) ? pezzi : [p]; })
    .map(unaEmail);
  const problemi = parti.filter(p => p.problema).map(p => (parti.length > 1 ? `${p.testo}: ${p.problema}` : p.problema));
  const testo = parti.map(p => p.testo).join('; ');
  return problemi.length ? { testo, problema: problemi.join('; ') } : { testo };
}

// Codici ---------------------------------------------------------------------

const ZERI = 'rimesso lo zero iniziale che Excel aveva tolto';

/** Codice fiscale di persona (16 caratteri) o partita IVA (11 cifre), con la verifica del controllo. */
export function fiscale(v) {
  if (typeof v === 'number') {
    const p = String(Math.trunc(v));
    if (p.length < 11) {
      const conZeri = p.padStart(11, '0');
      if (pivaValida(conZeri)) return { testo: conZeri, nota: ZERI };
    }
    v = p;
  }
  let c = spazi(String(v)).replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (!c) return { testo: '' };
  if (/^IT\d{11}$/.test(c)) c = c.slice(2);
  if (/^\d+$/.test(c)) {
    if (c.length < 11 && pivaValida(c.padStart(11, '0'))) return { testo: c.padStart(11, '0'), nota: ZERI };
    if (c.length !== 11) return { testo: c, problema: `una partita IVA ha 11 cifre, qui sono ${c.length}` };
    return pivaValida(c) ? { testo: c } : { testo: c, problema: 'partita IVA non valida: la cifra di controllo non torna' };
  }
  if (c.length !== 16) return { testo: c, problema: `un codice fiscale ha 16 caratteri, qui sono ${c.length}` };
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(c)) return { testo: c, problema: 'non ha la forma di un codice fiscale' };
  return cfValido(c) ? { testo: c } : { testo: c, problema: 'codice fiscale non valido: il carattere di controllo non torna' };
}

/** IBAN senza spazi e in maiuscolo, con la verifica delle cifre di controllo. */
export function iban(v) {
  const c = spazi(String(v)).replace(/[^0-9A-Za-z]/g, '').toUpperCase().replace(/^IBAN/, '');
  if (!c) return { testo: '' };
  const paese = c.slice(0, 2);
  const lunghezza = LUNGHEZZE_IBAN[paese];
  if (!lunghezza) return { testo: c, problema: 'non comincia con la sigla di un paese (IT, DE, FR…)' };
  if (c.length !== lunghezza) return { testo: c, problema: `un IBAN ${paese === 'IT' ? 'italiano' : `che comincia con ${paese}`} ha ${lunghezza} caratteri, qui sono ${c.length}` };
  return ibanValido(c) ? { testo: c } : { testo: c, problema: "i caratteri di controllo non tornano: probabilmente c'è un errore di battitura" };
}

/** CAP a 5 cifre, con gli zeri iniziali che Excel toglie (09100 diventa 9100). */
export function cap(v) {
  if (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 10000) return { testo: String(v).padStart(5, '0'), nota: ZERI };
  const c = spazi(String(v)).replace(/\s/g, '');
  if (!c) return { testo: '' };
  return /^\d{5}$/.test(c) ? { testo: c } : { testo: c, problema: 'un CAP ha 5 cifre' };
}
