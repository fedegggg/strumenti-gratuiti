// Le frasi che la pagina mostra accanto a link, allegati e percorso.

/** Perché un link è segnato, una frase per motivo. */
export function motivoLink(motivo, l) {
  if (motivo.startsWith('sosia:')) return `${l.hostLeggibile} somiglia a un dominio di ${motivo.slice(6)}, ma non lo è.`;
  return {
    ip: `Porta a un indirizzo fatto di numeri (${l.host}) invece che a un nome: i siti veri non lo fanno.`,
    mascherato: `Il testo mostra ${l.mostrato}, ma il link porta a ${l.hostLeggibile}.`,
    diverso: `Il testo mostra ${l.mostrato}, ma il link porta a ${l.hostLeggibile}. Può essere un servizio che conta i clic.`,
    punycode: `Il nome usa lettere di altri alfabeti: a schermo si legge ${l.hostLeggibile}.`,
    abbreviato: `È un indirizzo accorciato (${l.host}): da qui non si vede dove porta.`,
    chiocciola: `Contiene una @: quello che sta prima non conta, il sito vero è ${l.hostLeggibile}.`,
    script: 'Non è un indirizzo web: fa eseguire un comando al programma di posta.',
    modulo: `È un modulo che spedisce quello che scrivi a ${l.hostLeggibile}.`
  }[motivo] ?? '';
}

/** Perché un allegato è segnato. */
export function motivoAllegato(motivo, a) {
  const parti = a.nome.toLowerCase().split('.');
  return {
    programma: a.estensione === 'html' || a.estensione === 'htm' || a.estensione === 'svg'
      ? `È una pagina web (.${a.estensione}): aperta, può mostrare un falso modulo di accesso.`
      : `È un file .${a.estensione}: con un doppio clic esegue qualcosa sul computer.`,
    doppia: `Ha due estensioni: sembra un .${parti.at(-2)?.trim()}, ma è un .${parti.at(-1)}.`,
    rovesciato: 'Il nome contiene un carattere invisibile che rovescia il testo: a schermo si legge in un altro modo.',
    macro: 'È un documento Office con le macro: può eseguire un programma.',
    'vecchio-office': 'È un vecchio formato Office, che può contenere macro.',
    archivio: 'È un archivio compresso: dentro può esserci un programma.',
    'senza-nome': 'Non ha nome, ma il tipo dichiarato è quello di un programma.'
  }[motivo] ?? '';
}

const FMT_DATA = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const FMT_ORA = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** «1 dicembre 2026, 18:14:03», ora italiana. */
export const dataOra = ms => ms == null ? '' : FMT_DATA.format(new Date(ms)).replace(/ alle ore /, ', ').replace(/(\d{4}) (\d)/, '$1, $2');
export const ora = ms => ms == null ? '' : FMT_ORA.format(new Date(ms));

/** Un'attesa in parole: «subito», «3 secondi», «2 minuti», «1 ora e 5 minuti». */
export function attesa(s) {
  if (s == null) return '';
  if (s < 0) return "prima dell'orario precedente: un orologio è sbagliato";
  if (s < 1) return 'subito';
  if (s < 60) return s === 1 ? '1 secondo' : `${s} secondi`;
  const m = Math.round(s / 60);
  if (m < 60) return m === 1 ? '1 minuto' : `${m} minuti`;
  const h = Math.floor(m / 60), r = m % 60;
  const ore = h === 1 ? '1 ora' : `${h} ore`;
  return r ? `${ore} e ${r === 1 ? '1 minuto' : `${r} minuti`}` : ore;
}

/** «12 KB», «1,4 MB». */
export function dimensione(byte) {
  if (byte < 1024) return `${byte} byte`;
  if (byte < 1024 * 1024) return `${Math.round(byte / 1024)} KB`;
  return `${(byte / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;
}

/** Il nome di un esito, per chi usa un lettore di schermo. */
export const ESITI = { ok: 'a posto', avviso: 'da controllare', pericolo: 'pericolo', manca: 'manca', info: 'nota' };

export const VOCI_SERVER = {
  pass: 'superato', fail: 'non superato', hardfail: 'non superato', softfail: 'non superato', neutral: 'nessuna risposta',
  none: 'assente', temperror: 'errore', permerror: 'errore', policy: 'non valutato', bestguesspass: 'superato'
};
export const esitoVoce = e => (e === 'pass' || e === 'bestguesspass') ? 'ok' : (e === 'fail' || e === 'hardfail') ? 'pericolo' : e === 'none' ? 'manca' : 'avviso';
