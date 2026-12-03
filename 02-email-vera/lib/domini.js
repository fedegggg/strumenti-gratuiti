// Domini: il dominio «vero» di un indirizzo, il punycode, i domini sosia.

// Finali a due livelli (esempio.co.uk): bastano i più comuni, non serve la lista completa.
const SECONDO_LIVELLO = new Set(['co', 'com', 'gov', 'edu', 'org', 'net', 'ac', 'or', 'ne', 'go', 'gob', 'mil', 'nic']);

export function pulisciDominio(d = '') {
  return d.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
}

/** Il dominio che conta: «mail.esempio.it» → «esempio.it», «a.esempio.co.uk» → «esempio.co.uk». */
export function dominioBase(d) {
  const p = pulisciDominio(d).split('.').filter(Boolean);
  if (p.length <= 2) return p.join('.');
  const n = p.at(-1).length === 2 && SECONDO_LIVELLO.has(p.at(-2)) ? 3 : 2;
  return p.slice(-n).join('.');
}

/** Il nome senza finale: «esempio.it» → «esempio», «agenziaentrate.gov.it» → «agenziaentrate». */
export function nomeDominio(d) {
  return dominioBase(d).split('.')[0] ?? '';
}

export const stessoDominio = (a, b) => Boolean(a && b) && dominioBase(a) === dominioBase(b);

export const eIndirizzoIp = h => /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || /^\[?[0-9a-f:]+:[0-9a-f:]*\]?$/i.test(h) && h.includes(':');

// Punycode (RFC 3492), solo la decodifica: «xn--pste-6ve.it» → «pоste.it» --------------

function decodificaEtichetta(input) {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  const out = [];
  let i = 0, n = 128, bias = 72;
  const fine = input.lastIndexOf('-');
  for (let j = 0; j < Math.max(fine, 0); j++) out.push(input.charCodeAt(j));
  const adatta = (delta, numPunti, primo) => {
    delta = primo ? Math.floor(delta / damp) : delta >> 1;
    delta += Math.floor(delta / numPunti);
    let k = 0;
    for (; delta > ((base - tMin) * tMax) >> 1; k += base) delta = Math.floor(delta / (base - tMin));
    return k + Math.floor((base - tMin + 1) * delta / (delta + skew));
  };
  for (let pos = fine > 0 ? fine + 1 : 0; pos < input.length;) {
    const vecchio = i;
    for (let w = 1, k = base; ; k += base) {
      if (pos >= input.length) throw new Error('punycode');
      const c = input.charCodeAt(pos++);
      const cifra = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
      if (cifra >= base) throw new Error('punycode');
      i += cifra * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (cifra < t) break;
      w *= base - t;
    }
    bias = adatta(i - vecchio, out.length + 1, vecchio === 0);
    n += Math.floor(i / (out.length + 1));
    i %= out.length + 1;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}

/** Il dominio come lo vede chi legge: le parti «xn--» tornano nei loro caratteri. */
export function inUnicode(d) {
  return pulisciDominio(d).split('.').map(e => {
    if (!e.startsWith('xn--')) return e;
    try { return decodificaEtichetta(e.slice(4)); } catch { return e; }
  }).join('.');
}

export const haPunycode = d => /(^|\.)xn--/i.test(d);

// Lettere che sembrano altre ----------------------------------------------------

// Cirillico e greco che a schermo sembrano latino.
const SOSIA_UNICODE = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g', 'һ': 'h', 'ӏ': 'l', 'ո': 'n', 'ս': 'u', 'ԛ': 'q', 'ԝ': 'w',
  'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'τ': 't', 'κ': 'k', 'ι': 'i', 'υ': 'u', 'ε': 'e',
  'à': 'a', 'á': 'a', 'è': 'e', 'é': 'e', 'ì': 'i', 'í': 'i', 'ò': 'o', 'ó': 'o', 'ù': 'u', 'ú': 'u', 'ł': 'l', 'ı': 'i'
};

/** Lo «scheletro» di un nome: come appare all'occhio. rn e m, vv e w, 1 e l, 0 e o diventano uguali. */
export function scheletro(nome) {
  return [...inUnicode(nome).toLowerCase()].map(c => SOSIA_UNICODE[c] ?? c).join('')
    .replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/cl/g, 'd').replace(/[1i|!]/g, 'l').replace(/0/g, 'o').replace(/5/g, 's').replace(/-/g, '');
}

/** Distanza di edit con lo scambio di due lettere vicine (Damerau, versione OSA). */
export function distanza(a, b) {
  if (a === b) return 0;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export const POSTA_GRATUITA = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'outlook.it', 'hotmail.com', 'hotmail.it', 'live.com', 'live.it', 'msn.com', 'yahoo.com', 'yahoo.it', 'libero.it', 'virgilio.it', 'alice.it', 'tin.it', 'tim.it', 'tiscali.it', 'email.it', 'fastwebnet.it', 'icloud.com', 'me.com', 'aol.com', 'gmx.com', 'gmx.it', 'proton.me', 'protonmail.com', 'inwind.it', 'iol.it']);

/**
 * Perché il dominio `a` sembra il dominio `b` senza esserlo, oppure null.
 * Il motivo è una frase breve, da mettere dopo «sembra … ma».
 */
export function somiglianza(a, b) {
  const da = pulisciDominio(a), db = pulisciDominio(b);
  if (!da || !db || stessoDominio(da, db)) return null;
  if (POSTA_GRATUITA.has(dominioBase(da)) && POSTA_GRATUITA.has(dominioBase(db))) return null;
  const na = nomeDominio(da), nb = nomeDominio(db);
  const ua = inUnicode(nomeDominio(da));
  if (nb.length < 3) return null;
  if (/[^\x00-\x7F]/.test(ua) && scheletro(ua) === scheletro(nb)) return 'alfabeto';
  if (na === nb) return 'finale';
  if (scheletro(na) === scheletro(nb)) return 'lettere';
  const soglia = nb.length >= 8 ? 2 : nb.length >= 4 ? 1 : 0;
  if (soglia && Math.abs(na.length - nb.length) <= soglia && distanza(na, nb) <= soglia) return 'lettere';
  if (da.startsWith(`${dominioBase(db)}.`) || da.includes(`.${dominioBase(db)}.`)) return 'davanti';
  if (nb.length >= 5 && scheletro(na).includes(scheletro(nb))) return 'contiene';
  return null;
}

// Domini italiani molto imitati -------------------------------------------------
// `nome` serve a riconoscere il marchio scritto nel nome del mittente.

export const IMITATI = [
  { nome: 'Poste Italiane', domini: ['poste.it', 'posteitaliane.it', 'postepay.it', 'poste-italiane.it'], cerca: /\bposte\b|\bpostepay\b|poste ?italiane|\bbancoposta\b/i },
  { nome: 'Intesa Sanpaolo', domini: ['intesasanpaolo.com', 'intesasanpaolo.it'], cerca: /intesa ?san ?paolo/i },
  { nome: 'UniCredit', domini: ['unicredit.it', 'unicredit.eu', 'unicreditgroup.eu'], cerca: /\bunicredit\b/i },
  { nome: 'Banco BPM', domini: ['bancobpm.it'], cerca: /banco ?bpm/i },
  { nome: 'BPER Banca', domini: ['bper.it'], cerca: /\bbper\b/i },
  { nome: 'Monte dei Paschi', domini: ['mps.it'], cerca: /monte dei paschi|\bmps\b/i },
  { nome: 'BNL', domini: ['bnl.it'], cerca: /\bBNL\b/ },
  { nome: 'FinecoBank', domini: ['fineco.it', 'finecobank.com'], cerca: /\bfineco/i },
  { nome: 'Crédit Agricole', domini: ['credit-agricole.it'], cerca: /cr[eé]dit ?agricole/i },
  { nome: 'Credem', domini: ['credem.it'], cerca: /\bcredem\b/i },
  { nome: 'Mediolanum', domini: ['bancamediolanum.it', 'mediolanum.it'], cerca: /\bmediolanum\b/i },
  { nome: 'ING', domini: ['ing.it', 'ing.com'], cerca: /\bING\b/ },
  { nome: 'Nexi', domini: ['nexi.it'], cerca: /\bnexi\b/i },
  { nome: 'PayPal', domini: ['paypal.com', 'paypal.it'], cerca: /\bpay ?pal\b/i },
  { nome: 'Satispay', domini: ['satispay.com'], cerca: /\bsatispay\b/i },
  { nome: 'Agenzia delle Entrate', domini: ['agenziaentrate.gov.it', 'agenziaentrate.it', 'agenziaentrateriscossione.gov.it'], cerca: /agenzia (delle )?entrate/i },
  { nome: 'INPS', domini: ['inps.it'], cerca: /\binps\b/i },
  { nome: 'INAIL', domini: ['inail.it'], cerca: /\binail\b/i },
  { nome: 'pagoPA', domini: ['pagopa.gov.it', 'pagopa.it'], cerca: /\bpago ?pa\b/i },
  { nome: 'Guardia di Finanza', domini: ['gdf.gov.it', 'gdf.it'], cerca: /guardia di finanza/i },
  { nome: 'Polizia di Stato', domini: ['poliziadistato.it', 'interno.it'], cerca: /polizia (di stato|postale)/i },
  { nome: 'Aruba', domini: ['aruba.it', 'arubapec.it', 'pec.it', 'arubabusiness.it'], cerca: /\baruba\b/i },
  { nome: 'Legalmail', domini: ['legalmail.it', 'infocert.it'], cerca: /\blegalmail\b|\binfocert\b/i },
  { nome: 'Register.it', domini: ['register.it'], cerca: /\bregister\.it\b/i },
  { nome: 'BRT', domini: ['brt.it'], cerca: /\bBRT\b|\bbartolini\b/i },
  { nome: 'GLS', domini: ['gls-italy.com', 'gls-group.eu', 'gls-group.com'], cerca: /\bGLS\b/ },
  { nome: 'SDA', domini: ['sda.it'], cerca: /\bSDA\b/ },
  { nome: 'DHL', domini: ['dhl.it', 'dhl.com', 'dhl.de'], cerca: /\bDHL\b/i },
  { nome: 'UPS', domini: ['ups.com'], cerca: /\bUPS\b/ },
  { nome: 'FedEx', domini: ['fedex.com'], cerca: /\bfed ?ex\b/i },
  { nome: 'Amazon', domini: ['amazon.it', 'amazon.com', 'amazon.de', 'amazon.fr', 'amazon.es', 'amazonses.com'], cerca: /\bamazon\b/i },
  { nome: 'Telepass', domini: ['telepass.com', 'telepass.it'], cerca: /\btelepass\b/i },
  { nome: 'Enel', domini: ['enel.it', 'enel.com'], cerca: /\benel\b/i },
  { nome: 'Microsoft', domini: ['microsoft.com', 'office.com', 'outlook.com', 'live.com', 'microsoftonline.com'], cerca: /\bmicrosoft\b|\boffice ?365\b/i },
  { nome: 'Apple', domini: ['apple.com', 'icloud.com'], cerca: /\bapple\b|\bicloud\b/i },
  { nome: 'Netflix', domini: ['netflix.com'], cerca: /\bnetflix\b/i }
];

export const dominioImitato = d => IMITATI.find(x => x.domini.some(y => stessoDominio(y, d)));
