// Excel e CSV dall'elenco pulito: date e numeri veri, celle da controllare colorate e commentate,
// e un secondo foglio con ogni cambiamento, così si può verificare tutto.
import * as XLSX from '../../assets/vendor/xlsx.mjs';
import { unzipSync, zipSync, strFromU8, strToU8 } from '../../assets/vendor/fflate.mjs';
import { spazi } from './valori.js';

const ROSSO = 'FFF4C7C0';
const GIALLO = 'FFFBE7B5';
const AUTORE = 'fgarau.dev';

const MOTIVI = {
  data: 'data scritta come gg/mm/aaaa',
  euro: 'importo trasformato in numero, che Excel sa sommare',
  numero: 'trasformato in numero, che Excel sa sommare',
  email: 'email in minuscolo e senza spazi',
  telefono: 'telefono scritto in una forma sola',
  fiscale: 'codice senza spazi e in maiuscolo',
  iban: 'IBAN senza spazi e in maiuscolo',
  cap: 'CAP a 5 cifre',
  persona: 'maiuscole sistemate',
  indirizzo: 'maiuscole sistemate',
  testo: 'spazi in più tolti'
};

/** Perché una cella è cambiata o va controllata, in una frase. */
export function motivo(cella, tipo) {
  if (cella.problema) return cella.problema;
  if (cella.avviso) return cella.avviso;
  if (cella.nota) return cella.nota;
  if (cella.prima !== undefined && spazi(cella.prima) === cella.mostra) return 'spazi in più tolti';
  return MOTIVI[tipo] ?? 'sistemata';
}

const controlli = (r, riga) => riga.celle
  .map((c, j) => (c.problema || c.avviso ? `${r.intestazioni[j]}: ${c.problema || c.avviso}` : ''))
  .filter(Boolean).join('; ');

const conControlli = (r, opzioni) => opzioni.colonnaControlli !== false && r.problemi + r.avvisi > 0;

// Excel ----------------------------------------------------------------------

function cellaXlsx(c) {
  if (c.t === 'd') return { t: 'n', v: c.v, z: c.z };
  if (c.t === 'n') return c.z ? { t: 'n', v: c.v, z: c.z } : { t: 'n', v: c.v };
  return { t: 's', v: c.v };
}

function foglioPulito(r, opzioni, colori) {
  const controllo = conControlli(r, opzioni);
  const titoli = controllo ? [...r.intestazioni, 'Da controllare'] : r.intestazioni;
  const ws = XLSX.utils.aoa_to_sheet([titoli]);
  r.righe.forEach((riga, i) => {
    riga.celle.forEach((c, j) => {
      const ref = XLSX.utils.encode_cell({ r: i + 1, c: j });
      const x = cellaXlsx(c);
      const nota = c.problema || c.avviso;
      if (nota) {
        x.c = [{ a: AUTORE, t: nota }];
        x.c.hidden = true;
        colori.set(ref, c.problema ? ROSSO : GIALLO);
      }
      ws[ref] = x;
    });
    if (controllo) {
      const testo = controlli(r, riga);
      if (testo) ws[XLSX.utils.encode_cell({ r: i + 1, c: riga.celle.length })] = { t: 's', v: testo };
    }
  });
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(r.righe.length, 1), c: Math.max(titoli.length - 1, 0) } });
  ws['!autofilter'] = { ref: ws['!ref'] };
  ws['!cols'] = titoli.map((t, j) => {
    let lungo = t.length;
    for (const riga of r.righe.slice(0, 500)) lungo = Math.max(lungo, (j < riga.celle.length ? riga.celle[j].mostra : controlli(r, riga)).length);
    return { wch: Math.min(Math.max(lungo + 2, 8), 60) };
  });
  return ws;
}

function foglioModifiche(r) {
  const righe = [['Riga', 'Colonna', 'Prima', 'Dopo', 'Perché']];
  for (const riga of r.righe) riga.celle.forEach((c, j) => {
    if (c.prima === undefined && !c.problema && !c.avviso && !c.nota) return;
    righe.push([riga.numero, r.intestazioni[j], c.prima ?? c.mostra, c.mostra, motivo(c, r.colonne[j].tipo)]);
  });
  for (const d of r.tolte.doppie) righe.push([d.numero, '', '', '', `riga tolta: uguale alla riga ${d.uguale}`]);
  if (r.tolte.vuote) righe.push(['', '', '', '', r.tolte.vuote === 1 ? '1 riga vuota tolta' : `${r.tolte.vuote} righe vuote tolte`]);
  if (r.tolte.colonne) righe.push(['', '', '', '', r.tolte.colonne === 1 ? '1 colonna vuota tolta' : `${r.tolte.colonne} colonne vuote tolte`]);
  const ws = XLSX.utils.aoa_to_sheet(righe);
  ws['!cols'] = [{ wch: 7 }, { wch: 22 }, { wch: 32 }, { wch: 32 }, { wch: 60 }];
  ws['!autofilter'] = { ref: ws['!ref'] };
  return ws;
}

const elementi = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}\\b[^>]*?(?:/>|>[\\s\\S]*?</${tag}>)`, 'g'))].map(m => m[0]);

/** Colora le celle segnate: aggiunge i riempimenti in styles.xml e uno stile per ogni combinazione. */
function colora(file, colori) {
  if (!colori.size) return;
  let stili = strFromU8(file['xl/styles.xml']);
  const fills = stili.match(/<fills[^>]*>([\s\S]*?)<\/fills>/);
  const quantiFill = elementi(fills[1], 'fill').length;
  const idFill = { [ROSSO]: quantiFill, [GIALLO]: quantiFill + 1 };
  const nuoviFill = [ROSSO, GIALLO].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('');
  stili = stili.replace(fills[0], `<fills count="${quantiFill + 2}">${fills[1]}${nuoviFill}</fills>`);

  const xfs = stili.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/);
  const lista = elementi(xfs[1], 'xf');
  const nuovi = new Map();
  let foglio = strFromU8(file['xl/worksheets/sheet1.xml']);
  foglio = foglio.replace(/<c r="([A-Z]+\d+)"([^>]*?)(\/?)>/g, (tutto, ref, attributi, chiusa) => {
    const colore = colori.get(ref);
    if (!colore) return tutto;
    const base = Number(attributi.match(/\bs="(\d+)"/)?.[1] ?? 0);
    const chiave = `${base}-${colore}`;
    if (!nuovi.has(chiave)) {
      const xf = lista[base].replace(/\sfillId="\d+"/, '').replace(/\sapplyFill="\d"/, '').replace(/^<xf\b/, `<xf fillId="${idFill[colore]}" applyFill="1"`);
      nuovi.set(chiave, { indice: lista.length + nuovi.size, xf });
    }
    const s = nuovi.get(chiave).indice;
    return `<c r="${ref}"${/\bs="/.test(attributi) ? attributi.replace(/\bs="\d+"/, `s="${s}"`) : `${attributi} s="${s}"`}${chiusa}>`;
  });
  const tutti = [...lista, ...[...nuovi.values()].map(n => n.xf)];
  stili = stili.replace(xfs[0], `<cellXfs count="${tutti.length}">${tutti.join('')}</cellXfs>`);
  file['xl/styles.xml'] = strToU8(stili);
  file['xl/worksheets/sheet1.xml'] = strToU8(foglio);
}

function bloccaPrimaRiga(file) {
  const RIQUADRO = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  for (const nome of Object.keys(file)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(nome)) continue;
    let xml = strFromU8(file[nome]);
    xml = /<sheetViews>[\s\S]*?<\/sheetViews>/.test(xml)
      ? xml.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, RIQUADRO)
      : xml.replace(/<sheetFormatPr|<cols>|<sheetData/, m => RIQUADRO + m);
    file[nome] = strToU8(xml);
  }
}

/** Il programma che ha scritto il file non deve comparire nei metadati. */
function senzaFirma(file) {
  for (const nome of Object.keys(file)) {
    if (!/^docProps\/.*\.xml$/.test(nome)) continue;
    file[nome] = strToU8(strFromU8(file[nome]).replace(/<Application>[^<]*<\/Application>/, '').replace(/<AppVersion>[^<]*<\/AppVersion>/, ''));
  }
}

/** @returns {Uint8Array} */
export function creaXlsx(r, opzioni = {}) {
  const wb = XLSX.utils.book_new();
  const colori = new Map();
  XLSX.utils.book_append_sheet(wb, foglioPulito(r, opzioni, colori), 'Elenco pulito');
  XLSX.utils.book_append_sheet(wb, foglioModifiche(r), 'Cosa ho cambiato');
  const file = unzipSync(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true })));
  colora(file, colori);
  bloccaPrimaRiga(file);
  senzaFirma(file);
  return zipSync(file);
}

// CSV ------------------------------------------------------------------------

function testoCsv(s) {
  // Un testo che comincia come una formula diventerebbe una formula in Excel: lo neutralizzo con l'apostrofo.
  const t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function cellaCsv(c) {
  if (c.t === 'd') return c.mostra;
  if (c.t === 'n') return c.z && c.z.endsWith('%') ? c.mostra : String(c.v).replace('.', ',');
  return testoCsv(String(c.v));
}

/** CSV con «;» e virgola decimale: si apre col doppio clic nell'Excel italiano. */
export function creaCsv(r, opzioni = {}) {
  const controllo = conControlli(r, opzioni);
  const titoli = controllo ? [...r.intestazioni, 'Da controllare'] : r.intestazioni;
  const righe = [titoli.map(testoCsv).join(';')];
  for (const riga of r.righe) {
    const celle = riga.celle.map(cellaCsv);
    if (controllo) celle.push(testoCsv(controlli(r, riga)));
    righe.push(celle.join(';'));
  }
  return '﻿' + righe.join('\r\n') + '\r\n';
}

export function nomeUscita(nome, ext) {
  const base = spazi(String(nome ?? '')).replace(/\.[^.]+$/, '') || 'elenco';
  return `${base} pulito.${ext}`;
}
