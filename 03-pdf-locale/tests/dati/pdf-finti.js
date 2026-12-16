// PDF finti per le prove, creati al momento: niente file veri nel repository.
// Ogni pagina ha una larghezza diversa (595 + scarto + indice punti), così dopo
// unire, riordinare o dividere si capisce quale pagina è finita dove.
import { createHash } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from '../../../assets/vendor/pdf-lib.mjs';

export async function creaPdf(pagine, { titolo = 'Documento di prova', scarto = 0, orizzontali = [] } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const grassetto = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < pagine; i++) {
    const larga = 595 + scarto + i;
    const [w, h] = orizzontali.includes(i + 1) ? [842, larga] : [larga, 842];
    const p = doc.addPage([w, h]);
    p.drawRectangle({ x: 48, y: h - 120, width: w - 96, height: 4, color: rgb(0.27, 0.43, 0.45) });
    p.drawText(titolo, { x: 48, y: h - 96, size: 28, font: grassetto, color: rgb(0.18, 0.29, 0.39) });
    p.drawText(String(i + 1), { x: w / 2 - 60, y: h / 2 - 60, size: 180, font: grassetto, color: rgb(0.2, 0.2, 0.2) });
    for (let r = 0; r < 8; r++) {
      p.drawRectangle({ x: 48, y: 200 - r * 18, width: (w - 96) * (r % 3 === 2 ? 0.6 : 1), height: 8, color: rgb(0.85, 0.85, 0.85) });
    }
    p.drawText(`Pagina ${i + 1} di ${pagine}`, { x: 48, y: 40, size: 12, font, color: rgb(0.4, 0.4, 0.4) });
  }
  doc.setTitle(titolo);
  doc.setAuthor('Mario Rossi');
  doc.setProducer('Programma di prova');
  doc.setCreator('Programma di prova');
  return doc.save();
}

// --- PDF cifrato (gestore Standard, RC4 a 40 bit, revisione 2) -----------------------
// pdf-lib non sa cifrare: lo scrivo a mano, seguendo la specifica PDF 1.7 (7.6.3).

const RIEMPI = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex');

function rc4(chiave, dati) {
  const s = [...Array(256).keys()];
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + chiave[i % chiave.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const out = Buffer.alloc(dati.length);
  for (let k = 0, i = 0, j = 0; k < dati.length; k++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    out[k] = dati[k] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}

const md5 = (...parti) => createHash('md5').update(Buffer.concat(parti)).digest();
const riempi = pw => Buffer.concat([Buffer.from(pw, 'latin1'), RIEMPI]).subarray(0, 32);

// password vuota per l'utente = si apre senza chiedere niente, ma ha i limiti di modifica
export function creaPdfCifrato({ utente = 'segreta', proprietario = 'proprietario' } = {}) {
  const id = md5(Buffer.from('prova-cifrata'));
  const permessi = -44;
  const p = Buffer.alloc(4);
  p.writeInt32LE(permessi);
  const O = rc4(md5(riempi(proprietario)).subarray(0, 5), riempi(utente));
  const chiave = md5(riempi(utente), O, p, id).subarray(0, 5);
  const U = rc4(chiave, RIEMPI);
  const cifra = (num, dati) => {
    const n = Buffer.from([num & 255, (num >> 8) & 255, (num >> 16) & 255, 0, 0]);
    return rc4(md5(chiave, n).subarray(0, 10), dati);
  };

  const testo = Buffer.from('BT /F1 48 Tf 72 700 Td (Documento riservato) Tj ET', 'latin1');
  const flusso = cifra(4, testo);
  const oggetti = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Filter /Standard /V 1 /R 2 /O <${O.toString('hex')}> /U <${U.toString('hex')}> /P ${permessi} >>`
  ];
  const pezzi = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const posizioni = [];
  let lunghezza = pezzi[0].length;
  oggetti.forEach((o, i) => {
    posizioni.push(lunghezza);
    const corpo = o === null
      ? Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<< /Length ${flusso.length} >>\nstream\n`, 'latin1'), flusso, Buffer.from('\nendstream\nendobj\n', 'latin1')])
      : Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`, 'latin1');
    pezzi.push(corpo);
    lunghezza += corpo.length;
  });
  const xref = ['xref', `0 ${oggetti.length + 1}`, '0000000000 65535 f ', ...posizioni.map(x => `${String(x).padStart(10, '0')} 00000 n `)].join('\n');
  pezzi.push(Buffer.from(`${xref}\ntrailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R /Encrypt 6 0 R /ID [<${id.toString('hex')}> <${id.toString('hex')}>] >>\nstartxref\n${lunghezza}\n%%EOF\n`, 'latin1'));
  return new Uint8Array(Buffer.concat(pezzi));
}

// Un file che si chiama .pdf ma non lo è, e uno che lo sembra ma è tagliato a metà.
export const nonPdf = () => new TextEncoder().encode('Fattura n. 12 del 3 marzo\nImporto: 120,00 euro\n');
export async function pdfRovinato() {
  const buono = await creaPdf(3);
  return buono.slice(0, 400);
}
