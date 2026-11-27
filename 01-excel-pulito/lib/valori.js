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
