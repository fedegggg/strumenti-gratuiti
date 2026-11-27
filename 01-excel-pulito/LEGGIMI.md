# 01. Il tuo Excel in 10 secondi

**Provalo:** [fgarau.dev/strumenti/excel](https://fgarau.dev/strumenti/excel/)

Settimana 1 dei 24 progetti. Si trascina un elenco Excel o CSV (clienti, soci, fornitori) e si scarica lo stesso elenco pulito. Tutto succede nel browser: il file non esce dal computer e non viene salvato niente.

## Cosa fa

- **Spazi:** toglie quelli doppi, quelli all'inizio e alla fine e quelli invisibili.
- **Maiuscole:** nei nomi e negli indirizzi scritti TUTTO MAIUSCOLO o tutto minuscolo. Lascia maiuscole le sigle (SRL, la provincia tra parentesi, XX Settembre). Non tocca un testo già scritto a modo.
- **Date:** le legge in tutte le forme comuni (5/3/24, 2024-03-05, 5 marzo 2024, 05032024, date vere di Excel). In uscita sono date vere in gg/mm/aaaa. Se in una colonna il secondo numero supera il 12, capisce che le date sono all'americana.
- **Numeri e importi:** riconosce i separatori italiani e inglesi, i simboli € ed EUR, i negativi tra parentesi e le percentuali.
- **Telefoni, email, CAP:** li scrive tutti nello stesso modo, rimette gli zeri iniziali tolti da Excel e segnala i refusi più comuni (gmail.con, hotmial.it).
- **Codice fiscale, partita IVA, IBAN:** fa la verifica dei caratteri di controllo.
- **Righe:** toglie quelle doppie e quelle vuote, e segnala lo stesso codice o la stessa email su righe diverse.

Il tipo di ogni colonna si riconosce prima dal titolo e poi dai valori. Sulla pagina si può cambiare.

L'Excel scaricato contiene:

- le date e i numeri come valori veri;
- le celle da controllare in rosso (errore) o in giallo (ripetizione), con il motivo nel commento;
- la prima riga bloccata e il filtro;
- la colonna «Da controllare»;
- il foglio «Cosa ho cambiato», con ogni modifica riga per riga.

Il CSV usa il `;` e la virgola decimale, così si apre col doppio clic nell'Excel italiano.

## Come è fatto

- `lib/valori.js`: pulizia di una cella. Ogni funzione è pura.
- `lib/pulisci.js`: tipo delle colonne, pulizia della tabella, doppioni e avvisi.
- `lib/leggi.js`: lettura dei file. Excel e LibreOffice passano da SheetJS. I CSV li legge un lettore nostro, perché SheetJS li legge all'americana e cambierebbe le date.
- `lib/esporta.js`: Excel e CSV. SheetJS gratuito non scrive i colori, quindi li aggiunge `colora()` direttamente in `styles.xml`. Dai metadati viene tolto il nome del programma.
- `lib/controlli.js`: verifiche di CF, P. IVA e IBAN, prese dall'anonimizzatore di fgarau.dev.
- `../assets/`: token, font e librerie in comune, presi da fgarau.dev.

La pagina ha una CSP con `connect-src 'none'`: non può collegarsi a niente.

## Prove

```sh
npm test              # 52 test unitari (node --test)
npm run test:e2e      # browser: Chromium telefono e computer, WebKit se installato
```

Il server locale delle prove è `python3 -m http.server` su 127.0.0.1:8771.

## Dopo

- Provarlo con WebKit (Safari): qui non è installato (`npx playwright install webkit`).
- Spostare pulizia ed esportazione in un worker. Ventimila righe si puliscono in un secondo, ma l'Excel con migliaia di celle commentate richiede circa 7 secondi e nel frattempo la pagina è ferma.
- Riconoscere una colonna «Nome» e una «Cognome» separate e proporre di unirle o dividerle.
- Telefoni fissi: il prefisso si separa solo se nel file c'era già uno spazio (02 e 06 a parte).

## Cosa ho imparato

- Excel toglie gli zeri iniziali: i CAP sardi (09100) diventano 9100 e le partite IVA che cominciano con 0 perdono una cifra. Rimetterli è la correzione che si nota di più.
- Le prove sotto carico servono. Con un codice ripetuto su migliaia di righe, ogni avviso elencava tutte le altre righe: memoria esaurita e testo oltre il limite di 32.767 caratteri di una cella Excel. Ora l'elenco si ferma a tre righe.
- Un CSV non va dato a SheetJS così com'è: «05/03/2024» diventerebbe il 3 maggio.

Fatto da [Federico Garau](https://fgarau.dev/).
