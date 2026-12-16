# 03. PDF in locale

**Provalo:** [fgarau.dev/strumenti/pdf](https://fgarau.dev/strumenti/pdf/)

Settimana 3 dei 24 progetti. Si trascinano uno o più PDF e si vedono le miniature di tutte le pagine. Da lì si uniscono i file, si cambia l'ordine trascinando le pagine, si ruotano quelle storte, si tolgono quelle che non servono e si scarica il risultato. Oppure si divide il documento in più file. Tutto succede nel browser: i PDF non vengono caricati su nessun server e non viene salvato niente.

In cima alla pagina c'è un riquadro con quello che i siti più usati (iLovePDF, Smallpdf, Adobe Acrobat online, PDF24, Sejda) scrivono di fare con i file caricati. Ogni frase ha la citazione originale, il link alla pagina e la data di controllo. Le fonti, con le frasi intere, sono in [fonti.md](fonti.md).

## Cosa fa

- **Unire:** più PDF scelti insieme o aggiunti dopo. Le pagine si mettono in fila, ogni file ha una lettera (A, B, C) per capire da dove viene ogni pagina.
- **Riordinare:** con il mouse si trascina subito. Al telefono serve una pressione lunga sulla pagina (un terzo di secondo), così il dito che scorre la pagina non sposta niente per sbaglio. Con la tastiera si va sulla pagina e si usano le frecce, Inizio e Fine.
- **Ruotare e togliere:** pulsanti su ogni pagina, più «Ruota tutte». La rotazione si somma a quella che la pagina ha già nel file.
- **Annullare:** ogni modifica si può annullare, fino a 50 passi indietro.
- **Dividere:** una pagina per file, un file ogni N pagine, oppure gruppi scritti a mano (`1-3, 5, 8-`, anche con il trattino lungo che Word mette da solo). Più file escono in uno zip, un file solo esce come PDF.
- **Nomi chiari:** `preventivo-modificato.pdf`, `preventivo-unito.pdf`, `verbale-pagine-1-3.pdf`, `verbale-diviso.zip`.
- **Errori spiegati, file per file:** non è un PDF, è protetto da password, ha le modifiche bloccate, è rovinato. Se tra tanti file uno è sbagliato, gli altri si aprono lo stesso.

## Cosa non fa

- **Non toglie le password** e non apre i PDF con le modifiche bloccate: copiarne le pagine darebbe un file illeggibile.
- **Segnalibri e campi compilabili dei moduli** possono andare persi quando si uniscono o dividono i file. Le pagine restano identiche.
- **Non comprime, non modifica il testo e non legge le scansioni.**
- I metadati del file scaricato non dicono con che programma è stato fatto. Se il file di partenza è uno solo, titolo e autore restano quelli.

## Come è fatto

Moduli in `lib/`:

- `lib/intervalli.js`: legge i gruppi di pagine scritti a mano e prepara «ogni N pagine».
- `lib/pagine.js`: l'elenco delle pagine (da quale file, in che ordine, quanto ruotate) con funzioni pure e la pila per annullare.
- `lib/pdf.js`: apre, unisce e divide con [pdf-lib](https://pdf-lib.js.org/). Riconosce un PDF dall'intestazione, non dal nome. Copia le pagine di ogni file in una volta sola, così font e immagini condivisi non si duplicano. Lo zip lo fa [fflate](https://github.com/101arrowz/fflate), senza ricomprimere i PDF.
- `lib/anteprime.js`: miniature con [pdf.js](https://mozilla.github.io/pdf.js/), caricato solo al primo file. Distingue un PDF con la password da uno con le sole modifiche bloccate.
- `lib/testi.js`: nomi dei file, plurali, dimensioni ed errori.
- `lib/esempio.js`: i due PDF d'esempio, creati al momento con dati finti.

Le miniature si disegnano quando entrano nello schermo, due alla volta, e si ruotano sul canvas senza ridisegnare la pagina. Le librerie stanno in `../assets/vendor/`: pdf-lib 1.17.1 e pdf.js 6.5.438 nella versione «legacy», perché quella normale usa funzioni JavaScript che molti browser non hanno ancora.

La pagina ha una CSP con `connect-src 'none'`: non può collegarsi a niente. pdf.js gira in un worker dalla stessa cartella e non scarica font o mappe di caratteri: se un PDF usa font non inclusi, la miniatura li disegna con quelli del sistema. Il file scaricato invece è sempre identico all'originale.

## Prove

```sh
npm test              # test unitari (node --test), insieme a quelli degli altri strumenti
npm run test:e2e      # browser: Chromium telefono e computer, WebKit se installato
```

I PDF delle prove si creano al momento in `tests/dati/pdf-finti.js`: niente file veri nel repository. Ogni pagina ha una larghezza diversa, così dal file scaricato si capisce quale pagina è finita dove. Ci sono anche un PDF cifrato con password e uno con le sole modifiche bloccate, scritti a mano secondo la specifica PDF (RC4 a 40 bit), perché pdf-lib non sa cifrare.

Le prove nel browser scaricano davvero i file e li rileggono: ordine, rotazioni, nomi, contenuto degli zip, metadati. Controllano anche che non parta nessuna richiesta verso internet e che non resti niente nel browser. Al telefono provano la pressione lunga con tocchi veri.

Il server locale delle prove è `python3 -m http.server` su 127.0.0.1:8771.

## Dopo

- Provarlo con WebKit (Safari) e su un iPhone vero: la pressione lunga è provata solo con Chromium.
- Tenere i segnalibri quando il file è uno solo.
- Selezionare più pagine insieme per ruotarle o toglierle in un colpo.
- Estrarre le pagine selezionate in un file a parte, senza passare da «Dividi».
- Comprimere i PDF fatti di scansioni: servirebbe ricodificare le immagini, ed è un lavoro a parte.
- Ricontrollare a ogni pubblicazione le fonti del riquadro (date e frasi in [fonti.md](fonti.md)).

## Cosa ho imparato

- La versione normale di pdf.js 6 usa `Map.prototype.getOrInsertComputed`, che il Chromium 143 delle prove non ha, e come lui tanti browser in uso: le miniature restavano vuote senza nessun errore visibile. La versione «legacy» porta con sé quello che manca.
- In pdf.js 6 un documento aperto non si chiude da sé: `destroy()` sta sul compito di caricamento (`loadingTask`).
- pdf-lib scrive il proprio nome nei metadati di ogni file salvato. Con `updateMetadata: false` non lo fa.
- Sul telefono il trascinamento deve partire con una pressione lunga, altrimenti scorrere le miniature le sposta. Dopo la pressione, bloccare `touchmove` basta a non far scorrere la pagina.
- Le privacy policy dei siti più famosi sono quasi tutte solo in inglese, e i tempi di cancellazione non sempre stanno lì: per Sejda sono scritti nella pagina dello strumento, per Adobe non sono scritti.

Fatto da [Federico Garau](https://fgarau.dev/).
