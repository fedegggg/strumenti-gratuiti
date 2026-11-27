// Cifre di controllo dei dati italiani e generatori di dati finti che le rispettano.

const LETTERE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const OMOCODIA = 'LMNPQRSTUV';
const MESI_CF = 'ABCDEHLMPRST';
const DISPARI = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };

/** Lunghezza dell'IBAN per paese (registro SWIFT), per i paesi che si incontrano più spesso. */
export const LUNGHEZZE_IBAN = { IT: 27, SM: 27, VA: 22, DE: 22, FR: 27, ES: 24, PT: 25, AT: 20, BE: 16, NL: 18, LU: 20, CH: 21, LI: 21, GB: 22, IE: 22, MT: 31, SI: 19, HR: 21, GR: 27, PL: 28, RO: 24, MC: 27, CZ: 24, SK: 24, HU: 28, DK: 18, SE: 24, FI: 18, NO: 15, BG: 22, CY: 28, EE: 20, LV: 21, LT: 20 };

export const compatta = s => s.replace(/[^0-9A-Za-z]/g, '');

/** Rimette `compatto` nelle posizioni alfanumeriche di `originale`, con le sue maiuscole e i suoi separatori. */
export function rimettiInForma(originale, compatto) {
  const tuttoMinuscolo = /[a-z]/.test(originale) && !/[A-Z]/.test(originale);
  let i = 0;
  return originale.replace(/[0-9A-Za-z]/g, c => {
    const n = compatto[i++] ?? c;
    return tuttoMinuscolo || /[a-z]/.test(c) ? n.toLowerCase() : n.toUpperCase();
  });
}

// Validazioni ------------------------------------------------------------

function carattereCf(primi15) {
  let somma = 0;
  for (let i = 0; i < 15; i++) {
    const c = primi15[i];
    somma += i % 2 === 0 ? DISPARI[c] : (/\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65);
  }
  return LETTERE[somma % 26];
}

const STRUTTURA_CF = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;

export function cfValido(s) {
  const cf = compatta(s).toUpperCase();
  return STRUTTURA_CF.test(cf) && carattereCf(cf.slice(0, 15)) === cf[15];
}

function cifraPiva(primi10) {
  let somma = 0;
  for (let i = 0; i < 10; i++) {
    let d = Number(primi10[i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    somma += d;
  }
  return String((10 - (somma % 10)) % 10);
}

export function pivaValida(s) {
  const p = compatta(s);
  return /^\d{11}$/.test(p) && !/^0{7}/.test(p) && cifraPiva(p.slice(0, 10)) === p[10];
}

function mod97(s) {
  let resto = 0;
  for (const c of s) {
    const v = /\d/.test(c) ? c : String(c.charCodeAt(0) - 55);
    for (const d of v) resto = (resto * 10 + Number(d)) % 97;
  }
  return resto;
}

export function ibanValido(s) {
  const i = compatta(s).toUpperCase();
  const lunghezza = LUNGHEZZE_IBAN[i.slice(0, 2)];
  return Boolean(lunghezza) && i.length === lunghezza && /^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(i) && mod97(i.slice(4) + i.slice(0, 4)) === 1;
}

function sommaLuhn(cifre, conControllo) {
  let somma = 0;
  for (let i = 0; i < cifre.length; i++) {
    let d = Number(cifre[cifre.length - 1 - i]);
    if ((i % 2 === 1) === conControllo) { d *= 2; if (d > 9) d -= 9; }
    somma += d;
  }
  return somma;
}

export const luhnValido = s => { const c = compatta(s); return /^\d{12,19}$/.test(c) && sommaLuhn(c, true) % 10 === 0; };

// Generatori -------------------------------------------------------------

const scegli = (rng, alfabeto) => alfabeto[Math.floor(rng() * alfabeto.length)];
const cifre = (rng, n) => Array.from({ length: n }, () => scegli(rng, '0123456789')).join('');
/** Stesse classi di caratteri dell'originale: lettera dove c'era una lettera, cifra dove c'era una cifra. */
const comeClassi = (rng, compatto, lettere = LETTERE) => [...compatto].map(c => (/\d/.test(c) ? scegli(rng, '0123456789') : scegli(rng, lettere))).join('');

const GENERATORI = {
  cf(rng) {
    const giorno = String(1 + Math.floor(rng() * 28) + (rng() < 0.5 ? 40 : 0)).padStart(2, '0');
    const primi = comeClassi(rng, 'AAAAAA') + cifre(rng, 2) + scegli(rng, MESI_CF) + giorno + scegli(rng, 'ABCDEFGHILM') + cifre(rng, 3);
    return primi + carattereCf(primi);
  },
  piva(rng) {
    const primi = String(1 + Math.floor(rng() * 9999999)).padStart(7, '0') + String(1 + Math.floor(rng() * 100)).padStart(3, '0');
    return primi + cifraPiva(primi);
  },
  iban(rng, compatto) {
    const paese = compatto.slice(0, 2).toUpperCase();
    const bban = comeClassi(rng, compatto.slice(4).toUpperCase());
    const controllo = String(98 - mod97(bban + paese + '00')).padStart(2, '0');
    return paese + controllo + bban;
  },
  carta(rng, compatto) {
    const corpo = compatto[0] + cifre(rng, compatto.length - 2);
    const controllo = (10 - (sommaLuhn(corpo, false) % 10)) % 10;
    return corpo + controllo;
  },
  telefono(rng, compatto) {
    const internazionale = /^(0039|39)\d{9,11}$/.test(compatto) && compatto.length > 10 ? compatto.match(/^(0039|39)/)[0] : '';
    const nazionale = compatto.slice(internazionale.length);
    // Un fisso vero comincia con 0 e una cifra da 1 a 9 (prefisso del distretto).
    const seconda = nazionale[0] === '0' ? String(1 + Math.floor(rng() * 9)) : cifre(rng, 1);
    return internazionale + nazionale[0] + seconda + cifre(rng, nazionale.length - 2);
  },
  targa: (rng, compatto) => comeClassi(rng, compatto, 'ABCDEFGHJKLMNPRSTVWXYZ'),
  documento: (rng, compatto) => comeClassi(rng, compatto),
  numero: (rng, compatto) => comeClassi(rng, compatto)
};

/** Un dato finto dello stesso tipo e della stessa forma, diverso dall'originale. */
export function finto(tipo, originale, rng) {
  const compatto = compatta(originale);
  const genera = GENERATORI[tipo] ?? GENERATORI.numero;
  for (let tentativo = 0; tentativo < 20; tentativo++) {
    const nuovo = genera(rng, compatto);
    if (nuovo.toUpperCase() !== compatto.toUpperCase()) return rimettiInForma(originale, nuovo);
  }
  throw new Error(`Non riesco a generare un ${tipo} diverso`);
}
