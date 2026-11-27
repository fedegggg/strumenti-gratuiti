// Lettura dei file: Excel (.xlsx, .xls), LibreOffice (.ods), CSV e testo incollato.
// Il tipo si riconosce dal contenuto, mai dal nome. I CSV li leggo io: così le date restano all'italiana.
import * as XLSX from '../../assets/vendor/xlsx.mjs';

export class FileError extends Error {}

export const LIMITE_BYTE = 50e6;

const inizia = (b, firma) => firma.every((x, i) => b[i] === x);

function nonElenco(b, nome) {
  const e = `«${nome}»`;
  if (inizia(b, [0x89, 0x50, 0x4E, 0x47]) || inizia(b, [0xFF, 0xD8, 0xFF]) || inizia(b, [0x47, 0x49, 0x46, 0x38])) return `${e} è un'immagine: qui servono un file Excel o un CSV.`;
  if (inizia(b, [0x25, 0x50, 0x44, 0x46])) return `${e} è un PDF: qui servono un file Excel o un CSV. Se l'elenco è in un PDF, copia la tabella e incollala qui sotto.`;
  if (inizia(b, [0x1F, 0x8B]) || inizia(b, [0x52, 0x61, 0x72, 0x21]) || inizia(b, [0x37, 0x7A, 0xBC, 0xAF])) return `${e} è un archivio compresso: estrai il file e caricalo da solo.`;
  return null;
}

// Testo e CSV ----------------------------------------------------------------

const WIN1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';

function decodifica(b, nome) {
  if (inizia(b, [0xFF, 0xFE])) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (inizia(b, [0xFE, 0xFF])) return new TextDecoder('utf-16be').decode(b.subarray(2));
  const corpo = b.subarray(inizia(b, [0xEF, 0xBB, 0xBF]) ? 3 : 0);
  const campione = corpo.subarray(0, 65536);
  let controllo = 0;
  for (const x of campione) if (x === 0) { controllo = Infinity; break; } else if (x < 9 || (x > 13 && x < 32 && x !== 27)) controllo++;
  if (controllo > campione.length / 100) throw new FileError(`«${nome}» non è un file Excel né un CSV: non riesco a leggerlo.`);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(corpo); }
  catch {
    let s = '';
    for (let i = 0; i < corpo.length; i += 8192) s += String.fromCharCode(...corpo.subarray(i, i + 8192));
    return s.replace(/[\x80-\x9F]/g, c => WIN1252[c.charCodeAt(0) - 0x80]);
  }
}

function dividi(testo, sep) {
  const righe = [];
  let riga = [], cella = '', virgolette = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (virgolette) {
      if (c === '"' && testo[i + 1] === '"') { cella += '"'; i++; }
      else if (c === '"') virgolette = false;
      else cella += c;
    } else if (c === '"' && cella === '') virgolette = true;
    else if (c === sep) { riga.push(cella); cella = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && testo[i + 1] === '\n') i++;
      riga.push(cella); righe.push(riga); riga = []; cella = '';
    } else cella += c;
  }
  if (cella !== '' || riga.length) { riga.push(cella); righe.push(riga); }
  return righe;
}

/** Sceglie il separatore che divide le righe nello stesso numero di colonne. */
function separatore(testo) {
  const campione = testo.split(/\r?\n/).filter(r => r.trim()).slice(0, 20).join('\n');
  let migliore = null;
  for (const sep of ['\t', ';', ',', '|']) {
    const righe = dividi(campione, sep);
    const larghe = righe.map(r => r.length);
    const colonne = larghe[0];
    if (colonne < 2) continue;
    const uguali = larghe.filter(n => n === colonne).length / larghe.length;
    const punti = uguali * 10 + Math.min(colonne, 10) / 10;
    if (uguali >= 0.8 && (!migliore || punti > migliore.punti)) migliore = { sep, punti };
  }
  return migliore?.sep ?? '\t';
}

/** Righe e celle da un CSV o da celle copiate da Excel. Tutti i valori restano testo. */
export function leggiTesto(testo) {
  const t = testo.replace(/^﻿/, '');
  if (!t.trim()) return [];
  return dividi(t, separatore(t));
}

// Excel e LibreOffice --------------------------------------------------------

function valoreExcel(cella) {
  if (!cella) return '';
  if (cella.t === 'n') return cella.z && XLSX.SSF.is_date(cella.z) ? { seriale: cella.v } : cella.v;
  if (cella.t === 'd') return { seriale: (cella.v.getTime() - Date.UTC(1899, 11, 30)) / 86400000 };
  if (cella.t === 'b') return cella.v ? 'VERO' : 'FALSO';
  if (cella.t === 'e') return cella.w ?? '';
  return cella.v == null ? '' : String(cella.v);
}

function foglio(ws) {
  if (!ws['!ref']) return [];
  const r = XLSX.utils.decode_range(ws['!ref']);
  const righe = [];
  for (let i = r.s.r; i <= r.e.r; i++) {
    const riga = [];
    for (let j = r.s.c; j <= r.e.c; j++) riga.push(valoreExcel(ws[XLSX.utils.encode_cell({ r: i, c: j })]));
    righe.push(riga);
  }
  return righe;
}

function excel(b, nome) {
  let wb;
  try { wb = XLSX.read(b, { type: 'array', cellNF: true, cellDates: false, cellFormula: false, cellHTML: false, cellText: false, dense: false }); }
  catch { throw new FileError(`«${nome}» sembra un file Excel, ma è rovinato o protetto da password: aprilo, salvalo di nuovo e riprova.`); }
  return wb.SheetNames.map(n => ({ nome: n, righe: foglio(wb.Sheets[n]) }));
}

/**
 * @param {Uint8Array} b
 * @returns {{ fogli: Array<{ nome: string, righe: any[][] }> }}
 */
export function leggiFile(b, nome = 'file') {
  if (!b.length) throw new FileError(`«${nome}» è vuoto.`);
  if (b.length > LIMITE_BYTE) throw new FileError(`«${nome}» è troppo grande: arrivo fino a 50 MB.`);
  const motivo = nonElenco(b, nome);
  if (motivo) throw new FileError(motivo);
  if (inizia(b, [0x50, 0x4B, 0x03, 0x04]) || inizia(b, [0xD0, 0xCF, 0x11, 0xE0])) return { fogli: excel(b, nome) };
  return { fogli: [{ nome: nome.replace(/\.[^.]+$/, '') || 'Elenco', righe: leggiTesto(decodifica(b, nome)) }] };
}
