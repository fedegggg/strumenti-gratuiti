// Il verdetto: mette insieme i controlli e li spiega in italiano semplice.
// Stessa email, stesso risultato: nessuna rete, nessun caso.
import { leggiEmail, prima, tutte } from './mime.js';
import { leggiIndirizzo, leggiIndirizzi, indirizziNelTesto, dominioDi } from './indirizzi.js';
import { risultati, allineamento } from './autenticazione.js';
import { somiglianza, stessoDominio, dominioBase, inUnicode, haPunycode, dominioImitato, IMITATI, POSTA_GRATUITA } from './domini.js';
import { linkDaHtml, linkDaTesto, controllaLink, testoLeggibile } from './link.js';
import { controllaAllegati } from './allegati.js';
import { percorso } from './percorso.js';

export class EmailError extends Error {}

const PESO = { pericolo: 0, avviso: 1, manca: 2, info: 3, ok: 4 };

const ESITO_LEGGIBILE = {
  pass: 'superato', fail: 'non superato', hardfail: 'non superato', softfail: 'non superato (debole)', neutral: 'senza risposta',
  none: 'assente', temperror: 'errore temporaneo', permerror: 'regola sbagliata', policy: 'non valutato', bestguesspass: 'superato (stima)'
};
export const esitoLeggibile = e => ESITO_LEGGIBILE[e] ?? e;

const elenco = parti => parti.length < 2 ? parti.join('') : `${parti.slice(0, -1).join(', ')} e ${parti.at(-1)}`;

// Controlli del server: SPF, DKIM, DMARC ----------------------------------------

function provaServer(ris, from) {
  const d = from.dominio;
  const voci = [
    { nome: 'SPF', esito: ris.spf?.esito ?? 'none', su: ris.spf?.dominio ?? '' },
    { nome: 'DKIM', esito: ris.dkim.find(x => x.esito === 'pass')?.esito ?? ris.dkim[0]?.esito ?? 'none', su: [...new Set(ris.dkim.map(x => x.dominio).filter(Boolean))].join(', ') },
    { nome: 'DMARC', esito: ris.dmarc?.esito ?? 'none', su: ris.dmarc?.dominio ?? '' }
  ];
  const tecnico = [
    ris.server ? `Controlli scritti da: ${ris.server}` : '',
    ...voci.map(v => `${v.nome}: ${v.esito}${v.su ? ` (${v.su})` : ''}`),
    ris.dmarc?.politica ? `Regola DMARC del dominio: p=${ris.dmarc.politica}` : ''
  ].filter(Boolean);
  const base = { id: 'server', voci, tecnico };

  if (ris.nessuno) {
    const firma = ris.firme.length ? ` C'è una firma digitale di ${elenco([...new Set(ris.firme)])}, ma senza i risultati non so se il server l'ha trovata valida.` : '';
    return { ...base, esito: 'manca', titolo: 'Mancano i risultati dei controlli del server',
      testo: `Nelle intestazioni non trovo i risultati di SPF, DKIM e DMARC: forse ne è stata copiata solo una parte, oppure il servizio di posta non li scrive. Senza questi risultati non posso dire se l'email arriva davvero da ${d}.${firma} Per un verdetto completo servono tutte le intestazioni, o il file .eml.` };
  }
  const dm = ris.dmarc?.esito;
  if (dm === 'fail') {
    const severo = ['reject', 'quarantine'].includes(ris.dmarc.politica) ? ` Il dominio chiede perfino di ${ris.dmarc.politica === 'reject' ? 'rifiutare' : 'mettere da parte'} le email come questa.` : '';
    return { ...base, esito: 'pericolo', titolo: `${d} non riconosce questa email`,
      testo: `Il dominio ${d} dichiara quali server possono spedire a suo nome e come firma le sue email (è la regola DMARC). Questa email non la rispetta: chi l'ha spedita non è autorizzato da ${d}. È il segno tipico di un mittente falsificato.${severo}` };
  }
  if (dm === 'pass') {
    return { ...base, esito: 'ok', titolo: `${d} conferma il mittente`,
      testo: `Il server che ha ricevuto l'email ha verificato che arriva da un server autorizzato da ${d}, o che porta la sua firma digitale, e che il dominio mostrato è proprio quello (SPF, DKIM e DMARC). Quindi l'indirizzo non è falsificato. Non dice però se chi scrive è onesto: anche un truffatore può avere un dominio suo, in regola.` };
  }
  const spf = ris.spf?.esito;
  const dkimOk = ris.dkim.some(x => x.esito === 'pass');
  const dkimKo = ris.dkim.some(x => x.esito === 'fail') && !dkimOk;
  if ((spf === 'fail' || spf === 'hardfail') && !dkimOk) {
    return { ...base, esito: 'pericolo', titolo: 'Il server di partenza non è autorizzato',
      testo: `L'email è partita da un server che ${ris.spf.dominio || d} non autorizza a spedire per conto suo (SPF non superato), e non c'è una firma digitale valida che la salvi. Di solito vuol dire che il mittente è falsificato.` };
  }
  if (dkimKo && spf !== 'pass') {
    return { ...base, esito: 'pericolo', titolo: 'La firma digitale non è valida',
      testo: `L'email porta una firma digitale (DKIM) che non corrisponde al contenuto: è stata modificata lungo la strada, oppure la firma è falsa. Neanche il controllo del server di partenza (SPF) è superato.` };
  }
  if (dkimOk || spf === 'pass') {
    const quali = [spf === 'pass' ? 'il server di partenza è autorizzato (SPF)' : '', dkimOk ? 'la firma digitale è valida (DKIM)' : ''].filter(Boolean);
    const senzaRegola = dm === 'none' || !dm ? ` Il dominio ${d} però non pubblica una regola DMARC, quindi il controllo che lega questi risultati al mittente mostrato non c'è: lo faccio io qui sotto.` : '';
    return { ...base, esito: 'ok', titolo: 'I controlli del server sono superati',
      testo: `Il server che ha ricevuto l'email dice che ${elenco(quali)}.${senzaRegola}` };
  }
  return { ...base, esito: 'avviso', titolo: 'Il mittente non si può confermare',
    testo: `Il server che ha ricevuto l'email non è riuscito a confermare né il server di partenza (SPF: ${esitoLeggibile(spf ?? 'none')}) né una firma digitale (DKIM: ${esitoLeggibile(ris.dkim[0]?.esito ?? 'none')}). Non è una prova di falso, ma l'indirizzo del mittente potrebbe essere inventato.` };
}

// Allineamento: From, firma DKIM e mittente tecnico ------------------------------

function provaAllineamento(all, from, ris, returnPath) {
  if (ris.nessuno && !returnPath && !ris.firme.length) return null;
  const firmato = all.dkimDomini.length ? elenco(all.dkimDomini) : 'nessuno';
  const spedito = all.spfDominio || 'non indicato';
  const tecnico = [`Mittente mostrato (From): ${from.dominio}`, `Firmato da (DKIM d=): ${firmato}`, `Mittente tecnico (Return-Path, smtp.mailfrom): ${spedito}`];
  const base = { id: 'allineamento', tecnico };
  if (all.dkim === true || (all.spf === true && all.spfPassa)) {
    return { ...base, esito: 'ok', titolo: 'Mittente, firma e server di partenza coincidono',
      testo: `Il dominio che vedi come mittente, ${from.dominio}, è lo stesso ${all.dkim === true ? 'che ha firmato l\'email' : 'del mittente tecnico, quello a cui tornano gli errori di consegna'}.` };
  }
  if (all.dkim === null && all.spf === null) {
    if (!ris.firme.length) return null;
    const alline = ris.firme.some(f => stessoDominio(f, from.dominio));
    return { ...base, esito: 'info', titolo: alline ? `C'è una firma di ${from.dominio}` : `La firma è di un altro dominio`,
      testo: alline ? `L'email porta una firma digitale di ${from.dominio}, ma senza i risultati del server non so se è valida.` : `L'email porta una firma digitale di ${firmato}, non di ${from.dominio}. Senza i risultati del server non so se è valida.` };
  }
  const altri = elenco([...new Set([...all.dkimDomini, all.spfDominio].filter(x => x && !stessoDominio(x, from.dominio)))]);
  // Domini uguali ma controlli non superati: lo dice già la prova del server.
  if (!altri) return null;
  return { ...base, esito: 'avviso', titolo: 'Firma e server di partenza sono di un altro dominio',
    testo: `Il mittente mostrato è ${from.dominio}, ma la firma e il server di partenza appartengono a ${altri}. Succede con le newsletter e con i gestionali che spediscono per conto di altri, ma è anche quello che fa chi si finge qualcun altro.` };
}

// Reply-To e nome mostrato ----------------------------------------------------------

function provaRisposta(replyTo, from, gravi) {
  if (!replyTo.length) return null;
  const diversi = replyTo.filter(r => !stessoDominio(r.dominio, from.dominio));
  const tecnico = [`From: ${from.email}`, `Reply-To: ${replyTo.map(r => r.email).join(', ')}`];
  if (!diversi.length) {
    return { id: 'risposta', esito: 'ok', titolo: 'Le risposte tornano al mittente', tecnico,
      testo: `Se premi «Rispondi», la risposta va a ${replyTo[0].email}, dello stesso dominio del mittente.` };
  }
  const r = diversi[0];
  const gratuita = POSTA_GRATUITA.has(dominioBase(r.dominio)) && !POSTA_GRATUITA.has(dominioBase(from.dominio));
  const grave = gratuita || gravi.has(r.dominio) || gravi.has('soldi');
  const perche = gratuita ? ` ${r.dominio} è una casella gratuita, che chiunque può aprire in un minuto: un'azienda vera di solito non fa rispondere lì.`
    : gravi.has(r.dominio) ? ` E ${r.dominio} somiglia a un dominio vero (lo vedi qui sotto).`
    : gravi.has('soldi') ? ` E l'email parla di soldi o di coordinate bancarie: è proprio lo schema della truffa dell'IBAN.` : '';
  return { id: 'risposta', esito: grave ? 'pericolo' : 'avviso', titolo: 'Le risposte vanno a un altro indirizzo', tecnico,
    testo: `Se premi «Rispondi», la risposta non va a ${from.email} ma a ${r.email}. Le newsletter lo fanno per motivi pratici. Nelle truffe serve a ricevere le tue risposte senza passare dalla casella vera.${perche}` };
}

function proveNome(from) {
  const out = [];
  const dentro = indirizziNelTesto(from.nome).filter(e => !stessoDominio(dominioDi(e), from.dominio));
  if (dentro.length) {
    out.push({ id: 'nome-indirizzo', esito: 'pericolo', titolo: 'Il nome del mittente contiene un altro indirizzo',
      tecnico: [`Nome mostrato: ${from.nome}`, `Indirizzo vero: ${from.email}`],
      testo: `Molti programmi, soprattutto al telefono, mostrano solo il nome: qui il nome è «${from.nome}» e sembra l'indirizzo ${dentro[0]}. L'indirizzo vero, però, è ${from.email}. È un trucco per farti credere che scriva qualcun altro.` });
  }
  const marchio = IMITATI.find(x => x.cerca.test(from.nome) && !x.domini.some(d => stessoDominio(d, from.dominio)));
  if (marchio && !dentro.length) {
    out.push({ id: 'nome-marchio', esito: 'pericolo', titolo: `Il nome dice ${marchio.nome}, l'indirizzo no`,
      tecnico: [`Nome mostrato: ${from.nome}`, `Indirizzo vero: ${from.email}`, `Domini di ${marchio.nome}: ${marchio.domini.join(', ')}`],
      testo: `Il mittente si presenta come «${from.nome}», ma scrive da ${from.dominio}, che non è un dominio di ${marchio.nome}. Le email vere di ${marchio.nome} arrivano da ${marchio.domini[0]}.` });
  }
  return out;
}

// Domini sosia --------------------------------------------------------------------

const SPIEGA_SOSIA = {
  alfabeto: (a, b) => `Usa lettere di un altro alfabeto (per esempio la «о» cirillica) che sullo schermo sono identiche alle nostre. Si legge ${inUnicode(a)}, ma il dominio vero è ${a}, non ${b}.`,
  finale: (a, b) => `Il nome è lo stesso, ma il finale cambia: .${dominioBase(a).split('.').slice(1).join('.')} invece di .${dominioBase(b).split('.').slice(1).join('.')}. Chiunque può registrare lo stesso nome con un altro finale.`,
  lettere: () => 'Cambia una lettera, o due sono scambiate o sostituite da simili (rn al posto di m, 1 al posto di l, 0 al posto di o). Letti di fretta sembrano uguali.',
  davanti: (a) => `Il nome vero è messo all'inizio, ma il dominio che conta è l'ultimo: ${dominioBase(a)}.`,
  contiene: (a, b) => `Contiene il nome ${b.split('.')[0]} con qualcosa in più. Un dominio così lo può registrare chiunque.`
};

function cercaSosia(dominio, candidati) {
  for (const c of candidati) {
    const motivo = somiglianza(dominio, c.dominio);
    if (motivo) return { ...c, motivo };
  }
  return null;
}

function provaSosia(from, replyTo, candidati) {
  const trovati = [];
  for (const [chi, dominio] of [['mittente', from.dominio], ...replyTo.map(r => ['risposta', r.dominio])]) {
    if (!dominio || dominioImitato(dominio) || trovati.some(t => t.dominio === dominio)) continue;
    const s = cercaSosia(dominio, candidati);
    if (s) trovati.push({ ...s, chi, dominio, vero: s.dominio });
  }
  if (trovati.length) {
    const t = trovati[0];
    const dove = t.fonte === 'destinatario' ? ', il tuo dominio' : t.fonte === 'email' ? ', un dominio che compare nella stessa email' : `, di ${t.marchio}`;
    const chi = t.chi === 'mittente' ? 'Il mittente scrive da' : 'Le risposte vanno a';
    return { id: 'sosia', esito: 'pericolo', titolo: `${t.dominio} sembra ${t.vero}, ma non lo è`, domini: trovati.map(x => x.dominio),
      tecnico: trovati.map(x => `${x.dominio} somiglia a ${x.vero} (${x.fonte === 'imitato' ? x.marchio : x.fonte})`),
      testo: `${chi} ${t.dominio}, che somiglia a ${t.vero}${dove}. ${SPIEGA_SOSIA[t.motivo](t.dominio, t.vero)} ${t.fonte === 'imitato' ? `È il modo più comune per fingersi ${t.marchio}.` : "È il trucco della truffa dell'IBAN: un dominio quasi uguale a quello di un fornitore, di un cliente o del tuo."}` };
  }
  if (haPunycode(from.dominio)) {
    return { id: 'sosia', esito: 'avviso', titolo: 'Il dominio del mittente usa lettere speciali',
      tecnico: [`${from.dominio} si legge ${inUnicode(from.dominio)}`],
      testo: `Il dominio ${from.dominio} contiene lettere non latine e sullo schermo si legge ${inUnicode(from.dominio)}. È un modo per imitare un nome conosciuto.` };
  }
  const quanti = IMITATI.length;
  return { id: 'sosia', esito: 'ok', titolo: 'Nessun dominio sosia',
    testo: `Ho confrontato ${from.dominio}${replyTo.length ? ' e l\'indirizzo di risposta' : ''} con il tuo indirizzo, con gli altri domini dell'email e con ${quanti} nomi tra i più imitati in Italia: banche, Poste, PEC, Agenzia delle Entrate, corrieri. Non ho trovato domini quasi uguali.` };
}

// Soldi e coordinate bancarie -------------------------------------------------------

const IBAN = /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g;

export function parlaDiSoldi(testo) {
  const t = testo.replace(/\s+/g, ' ');
  const iban = [...t.matchAll(IBAN)].map(m => m[0]).filter(x => /^(IT|SM|VA|DE|FR|ES|GB|LT|LV|EE|BE|NL|PT|IE|MT|CY|HR|SI|AT|LU|PL|RO|BG|CZ|SK|HU|GR|DK|SE|FI|CH|LI|NO|IS)\d\d/.test(x) && x.replace(/ /g, '').length >= 15);
  const tema = /\biban\b|coordinate bancarie|conto corrente|nuovo conto|bonifico|estremi (bancari|di pagamento)|banca d'appoggio|\bpagamento\b/i.test(t);
  const cambio = /\b(cambi[aoi]t?[aeo]?|cambiamento|variazion[ei]|variat[aeo]|aggiornat[aeo]|nuov[aeo]|diverso|modificat[aeo]|sostituit[aeo]|non più attivo|sospes[ao])\b/i.test(t);
  const fretta = /\b(urgente|urgenza|entro oggi|entro le ore|immediatamente|al più presto|riservat[ao])\b/i.test(t);
  return { iban, tema, cambio, fretta };
}

function provaSoldi(s) {
  if (!(s.tema && (s.cambio || s.iban.length)) && !s.iban.length) return null;
  const urg = s.fretta ? ' Mette anche fretta, come fanno quasi sempre queste truffe.' : '';
  return { id: 'soldi', esito: 'avviso', titolo: s.cambio ? 'Parla di coordinate bancarie nuove' : 'Nel testo ci sono coordinate bancarie',
    tecnico: s.iban.length ? [`IBAN nel testo: ${[...new Set(s.iban)].join(', ')}`] : [],
    testo: `Le truffe che costano di più alle aziende sono proprio queste: un fornitore «cambia IBAN» per email.${urg} Anche se tutti gli altri controlli sono in regola, prima di pagare chiama chi ti ha scritto a un numero che avevi già, non a quello scritto nell'email.` };
}

// Link e allegati -------------------------------------------------------------------

function provaLink(link, haCorpo) {
  if (!haCorpo) return null;
  if (!link.length) return { id: 'link', esito: 'ok', titolo: 'Nessun link nel testo', testo: "Nel testo dell'email non ci sono link da aprire." };
  const cattivi = link.filter(l => l.esito === 'pericolo');
  const dubbi = link.filter(l => l.esito === 'avviso');
  const n = link.length;
  if (cattivi.length) {
    const uno = cattivi.length === 1;
    return { id: 'link', esito: 'pericolo', titolo: uno ? 'Un link è una trappola' : `${cattivi.length} link sono trappole`,
      testo: `${uno ? 'Lo trovi' : 'Li trovi'} qui sotto, nell'elenco dei link, con il motivo: un indirizzo finto al posto di quello vero, un numero al posto del nome, lettere di altri alfabeti. Non ${uno ? 'aprirlo' : 'aprirli'}: se devi entrare nel sito della banca o del servizio, scrivi tu l'indirizzo nel browser.` };
  }
  if (dubbi.length) {
    return { id: 'link', esito: 'avviso', titolo: dubbi.length === 1 ? 'Un link va controllato' : `${dubbi.length} link vanno controllati`,
      testo: 'Mostrano un indirizzo e portano a un altro, oppure passano da un servizio che accorcia gli indirizzi e ne nasconde la destinazione. Le newsletter lo fanno per contare i clic, ma è anche il trucco più usato. Li trovi qui sotto.' };
  }
  return { id: 'link', esito: 'ok', titolo: n === 1 ? 'Il link porta dove dice' : `I ${n} link portano dove dicono`,
    testo: 'Nessun link mostra un indirizzo e ne apre un altro, punta a un numero al posto del nome o usa lettere di altri alfabeti.' };
}

function provaAllegati(allegati) {
  if (!allegati.length) return null;
  const cattivi = allegati.filter(a => a.esito === 'pericolo');
  const dubbi = allegati.filter(a => a.esito === 'avviso');
  if (cattivi.length) {
    return { id: 'allegati', esito: 'pericolo', titolo: cattivi.length === 1 ? `L'allegato ${cattivi[0].nome} è pericoloso` : `${cattivi.length} allegati sono pericolosi`,
      testo: `Con un doppio clic un file così esegue un programma o apre una pagina che chiede le tue password. Le fatture e i documenti veri arrivano in PDF, Word o Excel. ${cattivi.length === 1 ? 'Non aprirlo.' : 'Non aprirli.'}` };
  }
  if (dubbi.length) {
    return { id: 'allegati', esito: 'avviso', titolo: dubbi.length === 1 ? `Attenzione all'allegato ${dubbi[0].nome}` : `${dubbi.length} allegati da aprire con attenzione`,
      testo: "Gli archivi compressi possono nascondere un programma, e i documenti Office con le macro possono eseguirne uno. Aprili solo se li aspettavi, e se Word o Excel ti chiedono di «abilitare il contenuto», rispondi di no." };
  }
  return { id: 'allegati', esito: 'ok', titolo: allegati.length === 1 ? "L'allegato non è un programma" : 'Gli allegati non sono programmi',
    testo: 'Nessun allegato è un programma, uno script o una pagina web travestita. Non li ho aperti: un PDF può comunque contenere un link a una pagina truffa.' };
}

// File trascinati ---------------------------------------------------------------------

export const LIMITE_BYTE = 30e6;
const inizia = (b, firma) => firma.every((x, i) => b[i] === x);

/** Controlla un file prima di leggerlo: un .msg di Outlook, un PDF o una foto non sono un .eml. */
export function controllaFile(bytes, nome) {
  const e = `«${nome}»`;
  if (bytes.length > LIMITE_BYTE) throw new EmailError(`${e} è troppo grande per un'email (più di 30 MB).`);
  if (!bytes.length) throw new EmailError(`${e} è vuoto.`);
  if (inizia(bytes, [0xD0, 0xCF, 0x11, 0xE0])) throw new EmailError(`${e} è un file .msg di Outlook, che non riesco a leggere. In Outlook apri l'email, poi File, Proprietà: in fondo trovi le «Intestazioni Internet». Copiale e incollale qui.`);
  if (inizia(bytes, [0x25, 0x50, 0x44, 0x46])) throw new EmailError(`${e} è un PDF, non un'email. Qui serve il file .eml, oppure le intestazioni copiate.`);
  if (inizia(bytes, [0x89, 0x50, 0x4E, 0x47]) || inizia(bytes, [0xFF, 0xD8, 0xFF])) throw new EmailError(`${e} è un'immagine. Da una foto dell'email non si vedono le intestazioni: servono il file .eml o le intestazioni copiate.`);
  if (inizia(bytes, [0x50, 0x4B, 0x03, 0x04])) throw new EmailError(`${e} è un archivio compresso o un documento Office, non un'email.`);
}

// Verdetto ------------------------------------------------------------------------------

export const VERDETTI = {
  truffa: { titolo: 'Probabile truffa', frase: "Ho trovato segni chiari che quest'email non viene da chi dice, o che vuole portarti altrove.",
    consiglio: 'Non rispondere e non aprire link e allegati. Se chiede un pagamento o un IBAN nuovo, telefona al mittente a un numero che avevi già.' },
  sospetta: { titolo: 'Sospetta', frase: 'Non ci sono prove di un falso, ma qualcosa non torna.',
    consiglio: "Prima di pagare, aprire link o mandare dati, verifica con il mittente per un'altra strada: una telefonata al numero che conosci." },
  affidabile: { titolo: 'Sembra affidabile', frase: 'Arriva davvero dal dominio che vedi e non ho trovato trucchi.',
    consiglio: "Il controllo dice da dove arriva l'email, non se chi scrive è onesto: una casella rubata supera tutti i controlli." },
  incompleta: { titolo: 'Non posso dirlo', frase: 'Nelle intestazioni mancano i risultati dei controlli del server.',
    consiglio: 'Copia tutte le intestazioni, oppure trascina qui il file .eml, e riprova.' }
};

/**
 * Analizza un'email (testo incollato o byte di un .eml).
 * Restituisce verdetto, prove ordinate dalla più grave, mittente, link, allegati e percorso.
 */
export function analizza(input) {
  const email = leggiEmail(input);
  const h = email.intestazioni;
  const fromGrezzo = prima(h, 'from');
  if (!h.length || !fromGrezzo) {
    throw new EmailError(h.length
      ? "Non trovo la riga «From:», quella del mittente. Copia tutte le intestazioni, dall'inizio, e riprova."
      : "Questo non sembra l'intestazione di un'email: manca la riga «From:» del mittente. Copia tutte le intestazioni, dall'inizio, e riprova.");
  }
  const from = leggiIndirizzo(fromGrezzo);
  if (!from.email) throw new EmailError(`Nella riga «From:» non c'è un indirizzo email che riesco a leggere: «${fromGrezzo.slice(0, 120)}».`);

  const replyTo = leggiIndirizzi(prima(h, 'reply-to'));
  const destinatari = [...leggiIndirizzi(tutte(h, 'to').join(',')), ...leggiIndirizzi(tutte(h, 'cc').join(',')),
    ...[...tutte(h, 'delivered-to'), ...tutte(h, 'x-original-to'), ...tutte(h, 'envelope-to')].map(x => leggiIndirizzo(x))].filter(x => x.email);
  const returnPath = leggiIndirizzo(prima(h, 'return-path')).email;
  const ris = risultati(h);
  const all = allineamento(from.dominio, ris, returnPath);

  // Il testo leggibile: semplice se c'è, altrimenti ricavato dall'HTML.
  const semplici = email.testi.filter(t => t.tipo === 'text/plain').map(t => t.testo);
  const html = email.testi.filter(t => t.tipo === 'text/html').map(t => t.testo);
  const testo = [prima(h, 'subject'), ...semplici, ...html.map(testoLeggibile)].join('\n');
  const haCorpo = !email.soloIntestazioni;

  const link = controllaLink([...html.flatMap(linkDaHtml), ...semplici.flatMap(linkDaTesto)], { dominioFrom: from.dominio });
  const allegati = controllaAllegati(email.allegati);

  // Domini con cui confrontare il mittente: i destinatari, gli indirizzi scritti nell'email (anche nei messaggi citati), i più imitati.
  // I domini dei link no: le newsletter passano da domini di servizio con nomi simili.
  const candidati = [];
  const aggiungi = (dominio, fonte, marchio) => {
    if (dominio && !candidati.some(c => stessoDominio(c.dominio, dominio))) candidati.push({ dominio: dominioBase(dominio), fonte, marchio });
  };
  destinatari.forEach(x => aggiungi(x.dominio, 'destinatario'));
  indirizziNelTesto(testo).forEach(e => aggiungi(dominioDi(e), 'email'));
  IMITATI.forEach(x => x.domini.forEach(d => aggiungi(d, 'imitato', x.nome)));

  const sosia = provaSosia(from, replyTo, candidati.filter(c => !stessoDominio(c.dominio, from.dominio)));
  const soldi = parlaDiSoldi(testo);
  const gravi = new Set(sosia.esito === 'pericolo' ? sosia.domini : []);
  if (soldi.tema && (soldi.cambio || soldi.iban.length)) gravi.add('soldi');

  const prove = [
    provaServer(ris, from),
    provaAllineamento(all, from, ris, returnPath),
    ...proveNome(from),
    provaRisposta(replyTo, from, gravi),
    sosia,
    provaSoldi(soldi),
    provaLink(link, haCorpo),
    provaAllegati(allegati),
    haCorpo ? null : { id: 'corpo', esito: 'info', titolo: 'Link e allegati non controllati', testo: 'Hai incollato solo le intestazioni. Per controllare anche i link e gli allegati serve l\'email intera: trascina qui il file .eml.' }
  ].filter(Boolean).sort((a, b) => PESO[a.esito] - PESO[b.esito]);

  const c = esito => prove.some(p => p.esito === esito);
  const verdetto = c('pericolo') ? 'truffa' : c('avviso') ? 'sospetta' : c('manca') ? 'incompleta' : 'affidabile';

  return {
    verdetto,
    prove,
    mittente: {
      nome: from.nome, email: from.email, dominio: from.dominio, dominioLeggibile: inUnicode(from.dominio),
      risposta: replyTo.map(r => r.email), destinatari: [...new Set(leggiIndirizzi(tutte(h, 'to').join(',')).map(x => x.email))],
      oggetto: prima(h, 'subject'), data: prima(h, 'date'), returnPath,
      firmatoDa: all.dkimDomini, server: ris.server
    },
    link,
    allegati,
    percorso: percorso(h),
    soloIntestazioni: email.soloIntestazioni
  };
}
