# Build

Script che genera il sito di Roll&Play dai documenti del vault. Python 3, nessuna dipendenza esterna. Cosa fa il sito e quale formato si aspetta dai MANUAL sta in `RNP-SITE.md` nel vault: qui non si ripete.

## Uso

```
python build/build-site.py --vault "C:\Users\miche\Documents\RedEnso\Roll&Play"
```

- `--vault`: la cartella `Roll&Play` del vault. Obbligatorio.
- `--out`: cartella di uscita. Di norma `docs/`, accanto a `build/`.
- `--bump`: alza di 1 la seconda cifra del numero di versione in `site.json` (0.10, 0.11...). Si usa solo per la build da pubblicare; il footer mostra "Versione X.Y" e il momento della build, `YYMMDD-HHMMSS` (RNP-PROTOCOL, Versioning).
- `--manual SETTING=FILE`: usa `FILE` al posto del MANUAL di quel setting. Serve per il materiale di prova, e la pagina lo dichiara con un avviso.

Lo script scrive `docs/index.html`, `docs/<setting>/index.html` e `docs/assets/`, immagini dei setting comprese, ma solo i file il cui contenuto cambia: gli altri li segnala come `invariato`. Le pagine HTML cambiano sempre, perché portano il momento della build. Non cancella niente: un setting tolto dal vault va eliminato a mano da `docs/`. I link a CSS e JavaScript portano `?v=` con il momento della build, così il browser non tiene la versione vecchia di un file cambiato.

## Cosa legge

- `system/RNP-MANUAL.md`: le sezioni `## Introduzione`, `## Come si gioca` e `## Narratore` della home.
- In tutti i MANUAL: i titoli `####` diventano titoli interni apribili; un titolo `#####` diventa un titoletto laterale, che vale fino al titolo successivo.
- **Marcatori** (RNP-SITE, Formato dei MANUAL):
  - `> [!lead]` come primo blocco di una sottosezione `###` ne diventa il sottotitolo. Altrove resta una riga d'invito nel testo.
  - `%%rnp: compendio%%` sotto un titolo `###` dà alla sottosezione la resa a colonne del gioco in una pagina: `####` per le pagine, `#####` per i riquadri. Non vale nelle sezioni di creazione. Le direttive note stanno in `DIRECTIVES`, nello script; una sconosciuta dà un avviso.
- **Wikilink:** `[[MANUAL#Titolo|testo]]` diventa un link alla pagina e all'ancora del titolo (`##`, `###` o `####`); `[[#Titolo]]` resta nella pagina; con più titoli (`[[F#A#B]]`) conta l'ultimo. Senza alias il testo è il titolo, o il nome della pagina. Un link a un documento che non è un MANUAL resta testo, un titolo non trovato porta alla pagina: in entrambi i casi la build avvisa. Gli embed `![[...]]` si tolgono. In una tabella la barra dell'alias si scrive `\|`.
- `settings/<nome>/<NOME>-MANUAL.md`: ogni cartella con un MANUAL è un setting e ha una pagina in `docs/<nome>/`.
- `system/RNP-THEME.md` e i THEME dei setting: solo le tabelle di palette, sotto i titoli `### Tema chiaro` e `### Tema scuro`. Le variabili finiscono in testa a `docs/assets/site.css`.

## File

- `build-site.py`: lo script.
- `site.json`: solo dati che non dipendono dalla lingua. Lingue attive, contatti della home (con un'etichetta di stato facoltativa, `status`), codici delle opzioni non selezionabili in creazione, elenco dei setting (`settings`, vedi sotto).
- `assets/img/`: i file delle immagini dei setting.
- `sandbox/`: la pagina Prova un Turno (RNP-SITE, Prova un Turno), con le schede Un Turno e Una Prova. `sandbox.html` è il frammento che va nel corpo della pagina, `sandbox.css` il suo CSS, tutto dentro `.sandbox` e inserito nella pagina, `sandbox.js` il codice, copiato in `docs/assets/sandbox.js`. I testi stanno nel file di lingua, chiave `sandbox`, e arrivano al codice in `window.RNP.sandbox`. Le frasi del Narratore della Prova stanno nella chiave `sandbox.prova`. Le regole del Turno e della Prova sono scritte nel codice: quando cambiano in RNP-DESIGN, va cambiato anche `sandbox.js`.
- `i18n/<lingua>.json`: tutti i testi dell'interfaccia, i testi segnaposto, i testi delle schede dei setting (`settings`, vedi sotto), le frasi che lo script riconosce nei MANUAL e la tabella che dà a ogni termine un codice indipendente dalla lingua.

## Convenzioni dei nomi

Decise da Michele il 2 dicembre 2026 (RNP-SITE, Indirizzi).

- **In inglese** tutto ciò che è codice: file, cartelle, identificatori, chiavi dei file di configurazione e di lingua, classi CSS, nomi dei tavoli, il richiamo nel MANUAL (`> [!table]`).
- **Termini di gioco:** si usa la colonna Inglese del glossario di RNP-DESIGN (Fate, Trial, Swap, Unleash, Auspicious, Ominous...), così la fonte resta una. Se il glossario non ha ancora il termine, il codice usa un nome provvisorio e la mancanza va nel TODO.
- **In italiano** restano i testi, che stanno nei file di lingua, e gli indirizzi pubblici (`prova/`).
- Quello che oggi è in italiano si rinomina nella fase 1 dei tavoli interattivi, che tocca comunque gli stessi file: `sandbox/` diventa `table/`, le chiavi `prova`, `say`, `evt` diventano `trial`, `lines`, `events`, `.prova-card` diventa `.trial-card`, e così via.

## Tavoli interattivi (piano)

Piano approvato da Michele il 2 dicembre 2026 (RNP-SITE, Tavoli interattivi), da costruire a fasi. Lo scopo dell'architettura: ogni cambio tocca pochi file piccoli, così costa poco a Michele e a Claude.

- **Motore a moduli piccoli** in `build/table/`, ognuno sotto le 300 righe (ipotesi): `dice.js` (disegno e animazioni dei dadi), `tarot.js` (carte e caricamento delle illustrazioni), `rules.js` (le regole come dati: quale dado ritira ogni Tarocco, innesco, effetto, gesti del Kharma e loro limiti), `engine.js` (stato e azioni), `narrator.js` (frasi del Narratore), `ui.js` (barra delle fasi, spiegazioni, schede). La build li unisce in un file solo, `docs/assets/table.js`: niente strumenti in più, e la pagina funziona anche aperta dal disco. Una regola che cambia tocca solo `rules.js`. La sandbox di Prova un Turno diventa una configurazione del motore.
- **Tavoli come configurazioni:** `build/tables/<id>.json`, 10-30 righe: stato di partenza, gesti permessi, passi da rigiocare, obiettivo di Prova tu, stato finale atteso. Lo schema sta in `build/tables/README.md`, una pagina: per fare un tavolo nuovo si leggono lo schema e un esempio, non il motore.
- **Testi divisi per area:** `i18n/<lingua>/site.json` (il sito), `i18n/<lingua>/table.json` (il motore), `i18n/<lingua>/tables.json` (i singoli tavoli). Prende il posto di `i18n/<lingua>.json`.
- **Build:** la gestione dei tavoli sta in un modulo a parte, `build/tables.py`, non in `build-site.py`. Un richiamo `> [!table] <id>` senza configurazione ferma la build con un errore chiaro.
- **Verifica automatica:** `build/tests/check_tables.py`, che usa solo Claude, in un browser senza finestra: per ogni tavolo rigioca i passi e controlla di arrivare allo stato atteso, poi fa una prova veloce della sandbox. Se una regola cambiata rompe un esempio del manuale, si vede subito. Michele non deve installare niente.
- **Illustrazioni dei Tarocchi:** `assets/tarot/<face>.webp`, una per faccia, con il nome inglese della faccia: `talent`, `impetus`, `passion`, `nightmare`, `ambition`, `aberration`, `skill`, `pride`, `duty`, `obsession`, `redemption`, `trauma`. Solo l'illustrazione, in formato 5:7 (ipotesi: 1000x1400 px); nome, Tratti, presagio e icone li disegna il codice sopra, quindi l'area utile è quella centrale, misura esatta da fissare nella fase 1. Se un file manca, la carta usa l'illustrazione generata. Il prototipo dei Tarocchi carica le stesse immagini con un percorso relativo.

## Schede dei setting

Un setting si gestisce in tre punti, sempre con lo stesso codice (il nome della cartella nel vault, in minuscolo).

1. **`site.json` → `settings`:** l'elenco, nell'ordine del carosello. Ogni voce ha `code`, `upcoming: true` se il setting è in arrivo (scheda bloccata, nessuna pagina) e, se c'è, `image`:
   - `file`: il nome del file in `assets/img/`;
   - `position`: facoltativo, il punto da tenere nel ritaglio 16:7 (`object-position` CSS, per esempio `center 30%`);
   - `ai: true` per un'immagine generata con AI, ammessa solo come segnaposto: didascalia e crediti li scrive la build;
   - `source`: per un'immagine non AI, il link alla fonte.
2. **`i18n/<lingua>.json` → `settings`:** i testi di ogni setting. `image_alt` (testo alternativo) per tutti; `name` e `description` solo per un setting in arrivo, perché un setting pubblicato li prende dal suo MANUAL; per un'immagine non AI, `image_credit` (autore, titolo, anno), `image_license` ed eventualmente `image_caption`, la didascalia breve sull'immagine.
3. **`assets/img/`:** il file. Formato consigliato: JPEG, qualità 80, 1920 px di larghezza per un setting pubblicato, perché fa da sfondo a tutta larghezza all'intestazione della sua pagina (oltre i 1920 px di finestra l'immagine sfuma ai lati) e 1000 px per uno in arrivo.

Un setting del vault che manca in `settings` compare comunque, in fondo al carosello e senza immagine. Una voce che non ha un MANUAL nel vault e non è `upcoming` viene ignorata con un avviso.

Un'immagine senza file, o non AI e senza credito e licenza, non si pubblica: la build avvisa, mostra il segnaposto e non copia il file in `docs/`, perché un file in `docs/` è già online. Quando un setting in arrivo ottiene il suo MANUAL, basta togliere `upcoming` e, da `i18n`, `name` e `description`.
- `assets/site.css`, `assets/site.js`: CSS e JavaScript comuni a tutte le pagine. Il CSS usa solo le variabili dei THEME.

## Lingue

L'italiano va nella radice di `docs/`, ogni altra lingua in `docs/<lingua>/`. Per aggiungerne una servono il suo `i18n/<lingua>.json`, la voce in `site.json` e i MANUAL tradotti (formato dei nomi ancora da decidere).

## Scheda salvata

Si salva nel browser come codici e non come testo, quindi resta valida se cambia la lingua. Tre chiavi per setting:

- `rnp-sheet-<setting>`: l'Eroe in modifica;
- `rnp-heroes-<setting>`: gli altri Eroi, salvati con "Crea un altro Eroe";
- `rnp-sheet-<setting>-squad`: la Squadra.

Le schede del vecchio sito (`drustvar-scheda-v1`) non si recuperano.

## Più creazioni nella stessa pagina

Ogni sezione `##` del MANUAL che inizia con `parse.creation_prefix` ("Creazione") è una creazione. Se il titolo contiene `parse.squad_section` ("Squadra") è quella della Squadra, altrimenti quella dell'Eroe; una sola per tipo. Nell'HTML la sezione porta `data-creation="hero"` o `"squad"`, e i nomi dei gruppi di scelte hanno lo stesso prefisso (`hero-nature`, `squad-...`), così le due creazioni non si disturbano. Le liste delle categorie sono condivise: un Tratto della Squadra con un parametro `(Classe)` usa la lista delle Classi dell'Eroe. Se la sezione della Squadra c'è ma non ha passi, la build mette il segnaposto `placeholders.squad_section`.

## Ancore e menu

Ogni titolo ha un identificativo ricavato dal testo (`4. La Sorte` diventa `#4-la-sorte`). Capitoli e sottosezioni lo prendono per primi, così il loro indirizzo non cambia se un titolo interno ha lo stesso testo; un doppione prende un numero (`#mannari-2`). Le sezioni della home hanno identificativi fissi (`#intro`, `#play`...). La build gira due volte per lingua: la prima, senza scrivere niente, raccoglie le ancore che la seconda usa per i wikilink.

Nella barra in alto, un capitolo con sottosezioni ha accanto una freccia che apre il menu a tendina con le sottosezioni `###`. Su schermo largo con il mouse il menu si apre anche al passaggio. In home il menu di Ambientazioni elenca le schede del carosello, nello stesso ordine: un setting pubblicato apre la sua pagina, uno in arrivo si vede ma non si apre.

## Contatti

Un contatto con `url` che comincia con `mailto:` non compare intero nell'HTML: la build lo scrive codificato e `site.js` lo compone al caricamento. Senza JavaScript si vede il testo `ui.email_hidden`.

## Controllo in locale

Con il doppio clic su `docs/index.html` i link alle cartelle (`drustvar/`) non si aprono. Meglio un server locale:

```
python -m http.server 8000 --directory docs
```

poi apri `http://localhost:8000`.
