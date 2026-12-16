// Leggere e scrivere i PDF con pdf-lib, tutto nel browser.
import { PDFDocument, degrees } from '../../assets/vendor/pdf-lib.mjs';
import { zipSync } from '../../assets/vendor/fflate.mjs';
import { nomiParti } from './testi.js';

export class PdfError extends Error {
  constructor(tipo, nome) {
    super(`${tipo}: ${nome}`);
    this.tipo = tipo;
    this.nome = nome;
  }
}

// L'intestazione %PDF- può avere qualche byte davanti: la specifica ne tollera fino a 1024.
export function sembraPdf(bytes) {
  const inizio = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  return inizio.includes('%PDF-');
}

export async function apri(bytes, nome) {
  if (!bytes.length) throw new PdfError('vuoto', nome);
  if (!sembraPdf(bytes)) throw new PdfError('non-pdf', nome);
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    if (/encrypted/i.test(e.message)) throw new PdfError('cifrato', nome);
    if (e instanceof RangeError) throw new PdfError('troppo', nome);
    throw new PdfError('rovinato', nome);
  }
  let pagine;
  try { pagine = doc.getPages(); } catch { throw new PdfError('rovinato', nome); }
  if (!pagine.length) throw new PdfError('rovinato', nome);
  return { doc, pagine: pagine.length };
}

// docs: Map id -> PDFDocument; pagine: [{ fonte, indice, rotazione }] nell'ordine voluto.
export async function componi(docs, pagine, { metadatiDa } = {}) {
  const nuovo = await PDFDocument.create({ updateMetadata: false });
  // Una sola copia per file: pdf-lib condivide font e immagini tra le pagine copiate insieme.
  const perFonte = new Map();
  for (const p of pagine) {
    if (!perFonte.has(p.fonte)) perFonte.set(p.fonte, []);
    perFonte.get(p.fonte).push(p.indice);
  }
  const copiate = new Map();
  for (const [fonte, indici] of perFonte) {
    const unici = [...new Set(indici)];
    const fatte = await nuovo.copyPages(docs.get(fonte), unici);
    unici.forEach((ind, k) => copiate.set(`${fonte}:${ind}`, fatte[k]));
  }
  const usate = new Set();
  for (const p of pagine) {
    const chiave = `${p.fonte}:${p.indice}`;
    let pagina = copiate.get(chiave);
    // La stessa pagina due volte nello stesso file: serve una seconda copia.
    if (usate.has(chiave)) [pagina] = await nuovo.copyPages(docs.get(p.fonte), [p.indice]);
    usate.add(chiave);
    const iniziale = pagina.getRotation().angle;
    pagina.setRotation(degrees((((iniziale + p.rotazione) % 360) + 360) % 360));
    nuovo.addPage(pagina);
  }
  const da = metadatiDa && docs.get(metadatiDa);
  if (da) {
    const t = da.getTitle(), a = da.getAuthor(), s = da.getSubject(), k = da.getKeywords(), c = da.getCreationDate();
    if (t) nuovo.setTitle(t);
    if (a) nuovo.setAuthor(a);
    if (s) nuovo.setSubject(s);
    if (k) nuovo.setKeywords([k]);
    if (c) nuovo.setCreationDate(c);
  }
  return nuovo.save();
}

// gruppi: posizioni da 1 in su nell'elenco delle pagine, come le mostra la pagina.
export async function dividi(docs, pagine, gruppi, nome) {
  const nomi = nomiParti(nome, gruppi);
  const parti = [];
  for (let i = 0; i < gruppi.length; i++) {
    const scelte = gruppi[i].map(n => pagine[n - 1]);
    const unica = new Set(scelte.map(p => p.fonte)).size === 1 ? scelte[0].fonte : null;
    parti.push({ nome: nomi[i], bytes: await componi(docs, scelte, { metadatiDa: unica }), pagine: scelte.length });
  }
  return parti;
}

// I PDF sono già compressi: nello zip vanno così come sono, senza perdere tempo.
export function impacchetta(parti) {
  const voci = {};
  for (const p of parti) voci[p.nome] = [p.bytes, { level: 0 }];
  return zipSync(voci);
}
