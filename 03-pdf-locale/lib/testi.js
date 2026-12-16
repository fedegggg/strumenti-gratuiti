// Frasi, nomi dei file e numeri come si scrivono in italiano.

export const pagine = n => (n === 1 ? '1 pagina' : `${n} pagine`);
export const file = n => (n === 1 ? '1 file' : `${n} file`);

export function dimensione(byte) {
  if (byte < 1024) return `${byte} byte`;
  const kb = byte / 1024;
  if (kb < 1024) return `${Math.round(kb)} kB`;
  const mb = kb / 1024;
  return `${mb.toLocaleString('it-IT', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

// «Contratto firmato.PDF» -> «Contratto firmato»; i caratteri che Windows non accetta diventano trattini.
export function base(nome) {
  const b = String(nome ?? '')
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.-]+|[\s.-]+$/g, '');
  return b.slice(0, 80) || 'documento';
}

export function nomeRisultato(fonti) {
  const b = base(fonti[0]?.nome);
  return fonti.length > 1 ? `${b}-unito.pdf` : `${b}-modificato.pdf`;
}

// Un nome per ogni gruppo di pagine; se due gruppi sono uguali, il secondo prende (2).
export function nomiParti(nome, gruppi) {
  const b = base(nome);
  const visti = new Map();
  return gruppi.map(g => {
    const nucleo = g.length === 1 ? `${b}-pagina-${g[0]}` : `${b}-pagine-${g[0]}-${g[g.length - 1]}`;
    const volte = (visti.get(nucleo) ?? 0) + 1;
    visti.set(nucleo, volte);
    return volte === 1 ? `${nucleo}.pdf` : `${nucleo} (${volte}).pdf`;
  });
}

export const nomeArchivio = nome => `${base(nome)}-diviso.zip`;

const ERRORI = {
  vuoto: n => `«${n}» è un file vuoto.`,
  'non-pdf': n => `«${n}» non è un PDF. Qui si aprono solo file PDF.`,
  rovinato: n => `«${n}» sembra rovinato: non riesco a leggerne le pagine. Prova ad aprirlo e salvarlo di nuovo con il programma che l'ha creato.`,
  password: n => `«${n}» è protetto da una password. Aprilo con la password e salvalo senza protezione, poi riprova: qui non posso toglierla.`,
  limiti: n => `«${n}» si apre, ma chi l'ha creato ne ha bloccato le modifiche. Per cambiarlo bisogna prima togliere la protezione, con il programma usato per crearlo.`,
  cifrato: n => `«${n}» è protetto, con una password o con un blocco delle modifiche. Togli la protezione con il programma usato per crearlo, poi riprova.`,
  troppo: n => `«${n}» è troppo grande per il browser di questo dispositivo. Prova dal computer, o dividilo in parti più piccole.`
};

export const messaggioErrore = (tipo, nome) => (ERRORI[tipo] ?? ERRORI.rovinato)(nome);
