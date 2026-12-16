// Due PDF d'esempio creati al momento, con dati finti: un preventivo e la sua planimetria.
import { PDFDocument, StandardFonts, rgb, degrees } from '../../assets/vendor/pdf-lib.mjs';

const NOTTE = rgb(0.18, 0.29, 0.39);
const GRIGIO = rgb(0.45, 0.45, 0.45);
const RIGA = rgb(0.86, 0.86, 0.86);

async function documento(titolo, righe, { orizzontale = [], storta = [] } = {}) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const forte = await doc.embedFont(StandardFonts.HelveticaBold);
  righe.forEach((sottotitolo, i) => {
    const [w, h] = orizzontale.includes(i) ? [842, 595] : [595, 842];
    const p = doc.addPage([w, h]);
    p.drawText('Studio Rossi', { x: 56, y: h - 64, size: 11, font: forte, color: GRIGIO });
    p.drawText(titolo, { x: 56, y: h - 112, size: 30, font: forte, color: NOTTE });
    p.drawText(sottotitolo, { x: 56, y: h - 140, size: 14, font, color: GRIGIO });
    let y = h - 200;
    for (let r = 0; y > 120; r++, y -= 22) {
      p.drawRectangle({ x: 56, y, width: (w - 112) * [1, 0.92, 0.75, 0.97, 0.6][r % 5], height: 7, color: RIGA });
    }
    p.drawText(`Pagina ${i + 1} di ${righe.length}`, { x: 56, y: 48, size: 10, font, color: GRIGIO });
    p.drawText(String(i + 1), { x: w - 96, y: 48, size: 40, font: forte, color: NOTTE });
    if (storta.includes(i)) p.setRotation(degrees(90));
  });
  doc.setTitle(titolo);
  doc.setAuthor('Mario Rossi');
  return doc.save();
}

export async function esempi() {
  return [
    { nome: 'preventivo-rossi.pdf', bytes: await documento('Preventivo n. 18', ['Lavori di ristrutturazione', 'Voci e prezzi', 'Condizioni', 'Firma per accettazione']) },
    { nome: 'planimetria.pdf', bytes: await documento('Planimetria', ['Piano terra', 'Primo piano'], { orizzontale: [0, 1], storta: [1] }) }
  ];
}
