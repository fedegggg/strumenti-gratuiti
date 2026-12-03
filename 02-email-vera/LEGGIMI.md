# 02. Questa email è vera?

**Provalo:** [fgarau.dev/strumenti/email](https://fgarau.dev/strumenti/email/)

Settimana 2 dei 24 progetti. Si incollano le intestazioni di un'email, oppure si trascina il file .eml, e si ottiene un verdetto: **sembra affidabile**, **sospetta** o **probabile truffa**. Ogni prova è spiegata in italiano semplice, per chi non è tecnico. Il caso da cui sono partito è la truffa dell'IBAN cambiato. Tutto succede nel browser: l'email non esce dal computer e non viene salvato niente.

## Cosa fa

- **SPF, DKIM e DMARC:** legge i risultati che il server di arrivo ha scritto in `Authentication-Results`. Se mancano, li cerca in `ARC-Authentication-Results` e `Received-SPF`. Usa le intestazioni più in alto, perché quelle più in basso le può scrivere anche chi spedisce. Se non trova risultati non inventa un verdetto: dice «Non posso dirlo» e spiega come copiare le intestazioni intere.
- **Allineamento:** confronta il dominio del mittente visibile (From) con chi ha firmato (`d=` di DKIM) e con il mittente tecnico (`smtp.mailfrom`, Return-Path). Considera uguali i sottodomini dello stesso dominio.
- **Risposte e nome del mittente:** segnala un Reply-To su un altro dominio. Diventa pericolo se va a una casella gratuita, a un dominio sosia o se l'email parla di soldi. Segnala anche un nome mostrato che contiene un altro indirizzo (`"Banca <info@banca.it>" <altro@truffa.com>`) o il nome di un marchio noto con un dominio che non è il suo.
- **Domini sosia:** confronta il dominio del mittente e quello di risposta con il destinatario, con gli indirizzi scritti nell'email (anche nei messaggi citati) e con 36 nomi italiani molto imitati: banche, Poste, PEC, Agenzia delle Entrate, INPS e corrieri. Riconosce una o due lettere diverse (distanza di edit con lo scambio di lettere vicine), le sostituzioni rn/m, 1/l, 0/o, lo stesso nome con un altro finale, il nome vero messo davanti (`poste.it.consegne.example`) e i domini punycode `xn--` scritti con lettere di altri alfabeti.
- **Coordinate bancarie:** segnala le email che parlano di IBAN nuovi o cambiati e riporta l'IBAN trovato nel testo.
- **Link** (dal file .eml, anche nell'HTML e in quoted-printable o base64): testo che mostra un dominio e porta a un altro, link a indirizzi IP, abbreviatori, punycode, la `@` per nascondere il dominio vero, `javascript:` e moduli che spediscono dati. I link avvolti da Outlook (safelinks) e da Google si guardano dentro.
- **Allegati** (dal file .eml): programmi, script, pagine web, immagini disco, doppie estensioni (`fattura.pdf.exe`) e il carattere che rovescia il nome. Gli allegati non si aprono: si leggono solo nome e tipo.
- **Percorso:** i server attraversati, dal primo all'ultimo, con orario e attese, all'ora italiana.

Un file .msg di Outlook non si può leggere. Lo strumento lo riconosce e spiega dove trovare le «Intestazioni Internet» da copiare.

## Cosa non fa

- **Non sostituisce un antivirus.** Non apre gli allegati e non li analizza.
- **Non verifica DKIM con la crittografia** e non interroga i DNS: niente rete, per scelta. Si fida dei risultati scritti dal server che ha ricevuto la posta, come fa il programma di posta.
- **Non dice se chi scrive è onesto.** Se la casella vera di un fornitore viene rubata, le email del truffatore superano tutti i controlli. Per questo, quando si parla di soldi, il consiglio resta una telefonata a un numero già noto.

## Come è fatto

Moduli puri in `lib/`, ognuno con i suoi test:

- `lib/mime.js`: intestazioni ripiegate, parole codificate RFC 2047 (UTF-8 e ISO-8859-1, anche spezzate a metà di un carattere), parametri RFC 2231, quoted-printable, base64, multipart annidati ed email inoltrate.
- `lib/indirizzi.js`: indirizzi nelle forme reali, con virgolette, commenti ed elenchi.
- `lib/autenticazione.js`: lettura di `Authentication-Results` di Gmail e di Microsoft (che non scrive il nome del server), ARC, `Received-SPF` e allineamento.
- `lib/domini.js`: dominio principale, decodifica punycode (RFC 3492), scheletro delle lettere simili, distanza di edit, elenco dei domini imitati.
- `lib/link.js`, `lib/allegati.js`, `lib/percorso.js`: i controlli su link, allegati e `Received`.
- `lib/analizza.js`: mette insieme le prove, le ordina dalla più grave e decide il verdetto.
- `lib/testi.js`: le frasi della pagina, le date e le attese.
- `lib/esempi.js`: i tre esempi della pagina, uguali alle email in `tests/email/`.

Il testo dell'email entra nella pagina solo con `textContent`, mai come HTML, e i link sono mostrati come testo. La pagina ha una CSP con `connect-src 'none'`: non può collegarsi a niente. Nessuna dipendenza nuova.

## Prove

```sh
npm test              # test unitari (node --test), insieme a quelli del 01
npm run test:e2e      # browser: Chromium telefono e computer, WebKit se installato
```

In `tests/email/` ci sono sette email finte: lecita ricevuta da Gmail, lecita ricevuta da Outlook, spoofing con DMARC non superato, truffa dell'IBAN con Reply-To su Gmail, dominio sosia del destinatario, link mascherati, allegati pericolosi, più intestazioni copiate a metà. I domini sono tutti `.example`, riservati e inesistenti. Persone e IBAN sono finti.

Il server locale delle prove è `python3 -m http.server` su 127.0.0.1:8771.

## Dopo

- Provarlo con WebKit (Safari): qui non è installato (`npx playwright install webkit`).
- Leggere i file .msg di Outlook: è un formato binario (OLE) e servirebbe un lettore apposta.
- Riconoscere quale `Authentication-Results` appartiene davvero al proprio servizio di posta. Oggi prendo le prime in alto: se il server di arrivo non le scrive, quelle che trovo le potrebbe aver messe chi spedisce.
- Allargare l'elenco dei domini imitati: assicurazioni, energia, comuni, ordini professionali. E i domini dei fornitori dell'utente, scritti da lui (senza salvarli).
- Le firme di Outlook con le immagini compaiono tra gli allegati (image001.png): andrebbero raggruppate.
- PEC: i messaggi di posta certificata hanno la loro busta (`daticert.xml`, `postacert.eml`), da leggere a parte.

## Cosa ho imparato

- Microsoft scrive `Authentication-Results` senza il nome del server e a volte senza spazio dopo il punto e virgola. Un lettore scritto guardando solo Gmail si rompe subito.
- Una parola codificata può spezzare a metà una lettera accentata: «è» arriva in due pezzi. Le parole vicine vanno unite prima di decodificare.
- I link delle newsletter passano quasi sempre da un dominio di servizio diverso dal mittente. Segnarli tutti come truffa sarebbe stato inutile, perché un allarme che suona sempre non lo ascolta nessuno. Il pericolo vero è quando il testo mostra il dominio di una banca o del mittente stesso.
- Nella truffa dell'IBAN il dominio sosia spesso sta solo nel messaggio citato sotto: il vero `fornitorerossi` è più in basso, nella risposta. Cercare gli indirizzi dentro il testo ha reso il controllo molto più utile.

Fatto da [Federico Garau](https://fgarau.dev/).
