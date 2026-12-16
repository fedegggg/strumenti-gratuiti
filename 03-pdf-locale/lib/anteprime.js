// Miniature delle pagine con pdf.js, caricato solo quando serve.
// Nessun file esterno: niente font standard né mappe dei caratteri da scaricare.
// Se un PDF usa font non inclusi, la miniatura li disegna con quelli del sistema.

let libreria = null;

async function pdfjs() {
  if (!libreria) {
    libreria = await import('../../assets/vendor/pdfjs.mjs');
    libreria.GlobalWorkerOptions.workerSrc = new URL('../../assets/vendor/pdfjs.worker.mjs', import.meta.url).href;
  }
  return libreria;
}

const OPZIONI = { useWorkerFetch: false, useWasm: false, enableXfa: false, useSystemFonts: true, verbosity: 0 };

// pdf.js si tiene i byte che riceve (li passa al worker): gli do una copia.
export async function apriAnteprime(bytes) {
  const lib = await pdfjs();
  return lib.getDocument({ ...OPZIONI, data: bytes.slice() }).promise;
}

// Libera la memoria del worker quando il file non serve più.
export function chiudi(doc) {
  (doc?.loadingTask ?? doc)?.destroy?.()?.catch?.(() => {});
}

// Un PDF cifrato: chiede la password per aprirsi, o si apre ma ha le modifiche bloccate?
export async function tipoProtezione(bytes) {
  try {
    chiudi(await apriAnteprime(bytes));
    return 'limiti';
  } catch (e) {
    return e?.name === 'PasswordException' ? 'password' : 'cifrato';
  }
}

// Disegna la pagina (con la rotazione che ha già nel file): il lato più lungo misura `lato` pixel.
export async function disegna(doc, indice, lato) {
  const pagina = await doc.getPage(indice + 1);
  const base = pagina.getViewport({ scale: 1 });
  const vista = pagina.getViewport({ scale: lato / Math.max(base.width, base.height) });
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(vista.width));
  tela.height = Math.max(1, Math.round(vista.height));
  const ctx = tela.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, tela.width, tela.height);
  await pagina.render({ canvas: tela, canvasContext: ctx, viewport: vista, background: '#ffffff' }).promise;
  pagina.cleanup();
  return tela;
}
