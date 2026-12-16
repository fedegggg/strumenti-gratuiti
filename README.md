# Strumenti gratuiti

Ventiquattro piccoli strumenti per chi passa le giornate tra fatture, elenchi, documenti e conti: studi professionali, artigiani, piccole imprese. Ne esce uno a settimana, e ognuno risolve un problema solo, fatto bene.

Le regole sono le stesse per tutti.

- **Lavorano nel browser.** I file non escono dal computer. Ogni pagina ha una Content Security Policy che le vieta di collegarsi a internet: anche volendo, non potrebbe spedire i dati da nessuna parte. Per provarlo basta staccare il Wi-Fi.
- **Non salvano niente.** Niente account, niente registrazione, niente cookie. Quando chiudi la scheda non resta nulla.
- **Niente intelligenza artificiale.** Con lo stesso file si ottiene lo stesso risultato, e lo strumento dice che cosa ha cambiato e perché.
- **Sono gratis**, e il codice è tutto qui.

## Gli strumenti

| | Strumento | Cosa fa |
|---|---|---|
| 01 | Il tuo Excel in 10 secondi<br>[prova](https://fgarau.dev/strumenti/excel/), [codice](01-excel-pulito/) | Pulisce un elenco Excel o CSV: date, numeri, spazi, maiuscole e doppioni. Segna in rosso codici fiscali, partite IVA, IBAN ed email sbagliati, e nel file scaricato elenca ogni modifica. |
| 02 | Questa email è vera?<br>[prova](https://fgarau.dev/strumenti/email/), [codice](02-email-vera/) | Si incollano le intestazioni di un'email o si trascina il file .eml: dice se il mittente è vero (SPF, DKIM e DMARC), se le risposte vanno altrove, se il dominio è un sosia e se link e allegati nascondono un trucco. Pensato per la truffa dell'IBAN cambiato. |
| 03 | PDF in locale<br>[prova](https://fgarau.dev/strumenti/pdf/), [codice](03-pdf-locale/) | Unisce più PDF, li divide, riordina le pagine trascinando le miniature, le ruota e le toglie. I file non vengono caricati da nessuna parte: in cima, cosa scrivono di fare con i file i siti più usati, con le fonti. |

Gli altri arrivano una settimana alla volta.

Ognuno si usa direttamente su [fgarau.dev](https://fgarau.dev/#lavori), senza installare niente.

## Provarli sul proprio computer

Le pagine non hanno bisogno di installazioni: basta servirle da una cartella.

```sh
python3 -m http.server 8000
```

Poi si apre `http://localhost:8000/01-excel-pulito/`, `http://localhost:8000/02-email-vera/` o `http://localhost:8000/03-pdf-locale/`.

Per i test servono Node.js 20 o successivo e, per quelli nel browser, Playwright.

```sh
npm test            # test unitari
npm run test:e2e    # prove nel browser, al telefono e al computer
```

## Com'è fatto

HTML, CSS e JavaScript, senza framework e senza passaggi di compilazione. Ogni strumento sta nella sua cartella, con un `LEGGIMI.md` che spiega come funziona, cosa resta da fare e cosa ho imparato facendolo.

In `assets/` ci sono le parti comuni: colori e misure, i font in locale (Bricolage Grotesque, Outfit, Ubuntu Mono) e le librerie esterne, ciascuna con la sua licenza: [SheetJS](https://sheetjs.com/) per i file Excel, [fflate](https://github.com/101arrowz/fflate) per gli zip, [pdf-lib](https://pdf-lib.js.org/) per scrivere i PDF e [pdf.js](https://mozilla.github.io/pdf.js/) per disegnarne le pagine.

## Chi li fa

Sono Federico Garau. Costruisco siti, app su misura e automazioni per piccole imprese e professionisti. Il resto del lavoro è su [fgarau.dev](https://fgarau.dev/).
