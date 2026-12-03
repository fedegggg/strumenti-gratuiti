// Allegati: si guardano solo nome e tipo. Non si aprono mai.

// Programmi, script, pagine web e immagini disco: con un doppio clic eseguono qualcosa o chiedono una password.
const PERICOLOSE = new Set(['exe', 'scr', 'com', 'bat', 'cmd', 'pif', 'msi', 'msp', 'js', 'jse', 'vbs', 'vbe', 'wsf', 'wsh', 'hta', 'ps1', 'jar', 'lnk', 'reg', 'cpl', 'iso', 'img', 'vhd', 'vhdx', 'html', 'htm', 'shtml', 'xhtml', 'svg', 'one', 'chm', 'dll', 'apk', 'app', 'pkg', 'dmg', 'sh', 'url', 'appx', 'msix', 'xll', 'iqy', 'slk', 'library-ms', 'settingcontent-ms']);
// Documenti con macro e archivi: possono nascondere un programma.
const ATTENZIONE = new Set(['docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'xlam', 'ppam', 'doc', 'xls', 'ppt', 'rtf', 'zip', 'rar', '7z', 'gz', 'tgz', 'tar', 'ace', 'cab', 'arj', 'z', 'xz', 'bz2']);
// Estensioni che si usano per travestire un programma: «fattura.pdf.exe».
const DOCUMENTI = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'gif', 'txt', 'csv', 'odt', 'ods', 'xml', 'p7m', 'zip', 'mp3', 'mp4', 'eml']);

const estensioni = nome => nome.toLowerCase().replace(/[\s.]+$/, '').split('.').slice(1).map(e => e.trim());

/** { nome, tipo, byte, esito, motivi }. motivi: 'programma', 'doppia', 'rovesciato', 'macro', 'archivio', 'senza-nome'. */
export function controllaAllegato({ nome = '', tipo = '', byte = 0 }) {
  const motivi = [];
  if (/[‪-‮⁦-⁩]/.test(nome)) motivi.push('rovesciato');
  const nomePulito = nome.replace(/[‪-‮⁦-⁩]/g, '');
  const est = estensioni(nomePulito);
  const ultima = est.at(-1) ?? '';
  if (PERICOLOSE.has(ultima)) motivi.push('programma');
  if (est.length >= 2 && PERICOLOSE.has(ultima) && DOCUMENTI.has(est.at(-2))) motivi.push('doppia');
  if (!motivi.includes('doppia') && /\.(pdf|docx?|xlsx?|jpe?g|png)\s{2,}\S/i.test(nomePulito)) motivi.push('doppia');
  if (/^(docm|xlsm|pptm|dotm|xltm|xlam|ppam)$/.test(ultima)) motivi.push('macro');
  else if (ATTENZIONE.has(ultima)) motivi.push(/^(doc|xls|ppt|rtf)$/.test(ultima) ? 'vecchio-office' : 'archivio');
  if (!ultima && /(x-msdownload|x-msdos|javascript|x-sh|hta|octet-stream)/i.test(tipo)) motivi.push('senza-nome');
  const esito = motivi.some(m => ['programma', 'doppia', 'rovesciato'].includes(m)) ? 'pericolo' : motivi.length ? 'avviso' : 'ok';
  return { nome: nomePulito || '(senza nome)', tipo, byte, estensione: ultima, esito, motivi };
}

export const controllaAllegati = elenco => elenco.map(controllaAllegato);
