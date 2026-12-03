// Lettura di un'email: intestazioni, parole codificate (RFC 2047), parti MIME annidate.
// Tutto lavora su «stringhe di byte»: un carattere per byte, come arriva dal file .eml.
// Un testo incollato può contenere già caratteri oltre il 255: lo tratto come già decodificato.

const MAX_PROFONDITA = 20;

/** Byte di un file in stringa: un carattere per byte, senza toccare niente. */
export function daByte(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return s;
}

const soloByte = s => !/[^\x00-\xFF]/.test(s);

function aByte(s) {
  if (!soloByte(s)) return new TextEncoder().encode(s);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

const ALIAS = { 'iso-8859-1': 'windows-1252', latin1: 'windows-1252', 'us-ascii': 'utf-8', ascii: 'utf-8', 'utf8': 'utf-8', 'x-unknown': 'utf-8', unknown: 'utf-8', 'ansi_x3.4-1968': 'utf-8' };

/** Byte (o stringa di byte) in testo, con il charset dichiarato. Se il charset è sconosciuto: UTF-8, poi Windows-1252. */
export function testoDa(dati, charset = 'utf-8') {
  if (typeof dati === 'string' && !soloByte(dati)) return dati;
  const bytes = typeof dati === 'string' ? aByte(dati) : dati;
  const cs = (charset || 'utf-8').toLowerCase().trim().replace(/^"|"$/g, '');
  const nome = ALIAS[cs] ?? cs;
  if (nome === 'utf-8') {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
  }
  try { return new TextDecoder(nome).decode(bytes); } catch { return testoDa(bytes, 'utf-8'); }
}

// Codifiche di trasferimento ---------------------------------------------------

/** Quoted-printable in stringa di byte. */
export function daQuotedPrintable(s) {
  return s.replace(/[ \t]+(?=\r?\n)/g, '').replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/** Base64 in stringa di byte. Tollera righe spezzate, spazi e il riempimento mancante. */
export function daBase64(s) {
  let pulito = s.replace(/[^A-Za-z0-9+/]/g, '');
  pulito = pulito.slice(0, pulito.length - (pulito.length % 4 === 1 ? 1 : 0));
  while (pulito.length % 4) pulito += '=';
  try { return atob(pulito); } catch { return ''; }
}

// Parole codificate nelle intestazioni (RFC 2047) -----------------------------

const PAROLA = /=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=/g;

function parolaInByte(codifica, testo) {
  if (codifica.toUpperCase() === 'B') return daBase64(testo);
  return testo.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/** «=?UTF-8?B?...?=» e «=?ISO-8859-1?Q?...?=» in testo leggibile. Le parole vicine dello stesso charset si uniscono prima di decodificare. */
export function decodificaParole(valore) {
  if (!valore.includes('=?')) return valore;
  const pezzi = [];
  let ultimo = 0;
  for (const m of valore.matchAll(PAROLA)) {
    const tra = valore.slice(ultimo, m.index);
    const charset = m[1].split('*')[0].toLowerCase();
    const prec = pezzi.at(-1);
    if (prec?.charset === charset && /^\s*$/.test(tra)) prec.byte += parolaInByte(m[2], m[3]);
    else {
      if (tra) pezzi.push({ testo: tra });
      pezzi.push({ charset, byte: parolaInByte(m[2], m[3]) });
    }
    ultimo = m.index + m[0].length;
  }
  if (ultimo < valore.length) pezzi.push({ testo: valore.slice(ultimo) });
  return pezzi.map(p => p.charset ? testoDa(p.byte, p.charset) : p.testo).join('');
}

// Intestazioni -----------------------------------------------------------------

const RIGA_INTESTAZIONE = /^[!-9;-~]+:/;

/**
 * Separa intestazioni e corpo. Salta le righe iniziali che non sono intestazioni
 * (chi copia dalla pagina di Gmail si porta dietro anche il riepilogo).
 */
export function separa(testo) {
  const righe = testo.split(/\r?\n/);
  let inizio = 0;
  while (inizio < righe.length) {
    const r = righe[inizio];
    if (RIGA_INTESTAZIONE.test(r) && (RIGA_INTESTAZIONE.test(righe[inizio + 1] ?? '') || /^[ \t]/.test(righe[inizio + 1] ?? '') || /^(received|from|return-path|delivered-to|authentication-results|arc-|dkim-signature|x-|message-id|date|mime-version):/i.test(r))) break;
    inizio++;
  }
  if (inizio === righe.length) return { testa: '', corpo: testo };
  let fine = inizio;
  while (fine < righe.length && righe[fine].trim() !== '') fine++;
  return { testa: righe.slice(inizio, fine).join('\n'), corpo: righe.slice(fine + 1).join('\n') };
}

/** Le intestazioni in ordine, con le righe ripiegate riunite. `valore` è decodificato, `grezzo` no. */
export function leggiIntestazioni(testa) {
  const uniti = testa.replace(/\r?\n(?=[ \t])/g, '');
  const elenco = [];
  for (const riga of uniti.split(/\r?\n/)) {
    const i = riga.indexOf(':');
    if (i <= 0 || !RIGA_INTESTAZIONE.test(riga)) continue;
    const grezzo = riga.slice(i + 1).trim();
    elenco.push({ nome: riga.slice(0, i).trim().toLowerCase(), originale: riga.slice(0, i).trim(), grezzo, valore: decodificaParole(testoDa(grezzo)) });
  }
  return elenco;
}

export const prima = (intestazioni, nome) => intestazioni.find(x => x.nome === nome)?.valore ?? '';
export const tutte = (intestazioni, nome) => intestazioni.filter(x => x.nome === nome).map(x => x.valore);

// Parametri di Content-Type e Content-Disposition ------------------------------

/** «text/plain; charset="utf-8"» in { tipo, parametri }. Gestisce virgolette e la forma RFC 2231 (name*=utf-8''...). */
export function leggiParametri(valore = '') {
  const parti = [];
  let corrente = '', virgolette = false;
  for (let i = 0; i < valore.length; i++) {
    const c = valore[i];
    if (c === '"' && valore[i - 1] !== '\\') virgolette = !virgolette;
    if (c === ';' && !virgolette) { parti.push(corrente); corrente = ''; } else corrente += c;
  }
  parti.push(corrente);
  const tipo = parti.shift().trim().toLowerCase();
  const grezzi = {};
  for (const p of parti) {
    const i = p.indexOf('=');
    if (i < 0) continue;
    const k = p.slice(0, i).trim().toLowerCase();
    let v = p.slice(i + 1).trim();
    if (v.startsWith('"')) v = v.slice(1, v.endsWith('"') ? -1 : undefined).replace(/\\(.)/g, '$1');
    grezzi[k] = v;
  }
  const parametri = {};
  const continuazioni = {};
  for (const [k, v] of Object.entries(grezzi)) {
    const m = k.match(/^([^*]+)(?:\*(\d+))?(\*)?$/);
    if (!m) continue;
    const [, base, n, estesa] = m;
    if (n === undefined && !estesa) { parametri[base] = decodificaParole(v); continue; }
    (continuazioni[base] ??= []).push({ n: Number(n ?? 0), v, estesa: Boolean(estesa) });
  }
  for (const [base, pezzi] of Object.entries(continuazioni)) {
    pezzi.sort((a, b) => a.n - b.n);
    let charset = 'utf-8';
    const byte = pezzi.map((p, i) => {
      let v = p.v;
      if (p.estesa && i === 0 && /^[^']*'[^']*'/.test(v)) { charset = v.split("'")[0] || 'utf-8'; v = v.split("'").slice(2).join("'"); }
      return p.estesa ? v.replace(/%([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) : v;
    }).join('');
    parametri[base] = testoDa(byte, charset);
  }
  return { tipo, parametri };
}

// Parti MIME -------------------------------------------------------------------

function corpoDecodificato(corpo, codifica) {
  const c = (codifica || '').toLowerCase().trim();
  if (c === 'base64') return daBase64(corpo);
  if (c === 'quoted-printable') return daQuotedPrintable(corpo);
  return corpo;
}

function dividiMultipart(corpo, confine) {
  const righe = corpo.split(/\r?\n/);
  const parti = [];
  let corrente = null;
  for (const riga of righe) {
    const r = riga.trimEnd();
    if (r === `--${confine}--`) { if (corrente) parti.push(corrente); corrente = null; break; }
    if (r === `--${confine}`) { if (corrente) parti.push(corrente); corrente = []; continue; }
    if (corrente) corrente.push(riga);
  }
  if (corrente) parti.push(corrente);
  return parti.map(p => p.join('\n'));
}

function leggiParte(testo, profondita, foglie) {
  const { testa, corpo } = separaParte(testo);
  const intestazioni = leggiIntestazioni(testa);
  const ct = leggiParametri(prima(intestazioni, 'content-type') || 'text/plain');
  const disp = leggiParametri(prima(intestazioni, 'content-disposition'));
  const tipo = ct.tipo || 'text/plain';

  if (tipo.startsWith('multipart/') && ct.parametri.boundary && profondita < MAX_PROFONDITA) {
    for (const p of dividiMultipart(corpo, ct.parametri.boundary)) leggiParte(p, profondita + 1, foglie);
    return;
  }
  const nomeFile = disp.parametri.filename || ct.parametri.name || '';
  const allegato = disp.tipo === 'attachment' || Boolean(nomeFile) || !(tipo.startsWith('text/') || tipo.startsWith('multipart/') || tipo === 'message/rfc822');
  const byte = corpoDecodificato(corpo, prima(intestazioni, 'content-transfer-encoding'));

  if (tipo === 'message/rfc822' && !allegato && profondita < MAX_PROFONDITA) {
    leggiParte(byte, profondita + 1, foglie);
    return;
  }
  const foglia = { tipo, nomeFile, allegato, byte: soloByte(byte) ? byte.length : new TextEncoder().encode(byte).length };
  if (!allegato && (tipo === 'text/plain' || tipo === 'text/html')) foglia.testo = testoDa(byte, ct.parametri.charset);
  foglie.push(foglia);
}

// Dentro una parte la riga vuota separa sempre testa e corpo, senza cercare intestazioni sparse.
function separaParte(testo) {
  const m = testo.match(/\r?\n\r?\n/);
  if (!m) return /^[!-9;-~]+:/.test(testo) ? { testa: testo, corpo: '' } : { testa: '', corpo: testo };
  const testa = testo.slice(0, m.index);
  if (testa === '' || !/^[!-9;-~]+:/.test(testa)) return { testa: '', corpo: testo.replace(/^\r?\n/, '') };
  return { testa, corpo: testo.slice(m.index + m[0].length) };
}

/**
 * Un'email intera o solo le intestazioni (testo incollato o byte di un .eml).
 * Restituisce le intestazioni in ordine, i testi (semplice e HTML) e gli allegati, solo con nome, tipo e dimensione.
 */
export function leggiEmail(input) {
  let s = typeof input === 'string' ? input : daByte(input);
  s = s.replace(/^﻿/, '');
  const { testa, corpo } = separa(s);
  // Le intestazioni scritte direttamente in UTF-8 (senza parole codificate) si leggono come UTF-8.
  const intestazioni = leggiIntestazioni(testoDa(testa, 'utf-8'));
  const foglie = [];
  if (corpo.trim()) leggiParte(`${testa}\n\n${corpo}`, 0, foglie);
  return {
    intestazioni,
    soloIntestazioni: !corpo.trim(),
    testi: foglie.filter(f => f.testo !== undefined).map(f => ({ tipo: f.tipo, testo: f.testo })),
    allegati: foglie.filter(f => f.allegato).map(({ nomeFile, tipo, byte }) => ({ nome: nomeFile, tipo, byte }))
  };
}
