# Build

Script che genera il sito di Roll&Play dai documenti del vault. Python 3, nessuna dipendenza esterna. Cosa fa il sito e quale formato si aspetta dai MANUAL sta in `RNP-SITE.md` nel vault: qui non si ripete.

## Uso

```
python build/build-site.py --vault "C:\Users\miche\Documents\RedEnso\Roll&Play"
```

- `--vault`: la cartella `Roll&Play` del vault. Obbligatorio; se non contiene `system/RNP-MANUAL.md` la build si ferma subito.
- `--out`: cartella di uscita. Di norma `docs/`, accanto a `build/`.
- `--bump`: alza di 1 la seconda cifra del numero di versione in `site.json` (0.10, 0.11...). Si usa solo per la build da pubblicare; il footer mostra "Versione X.Y" e il momento della build, `YYMMDD-HHMMSS` (RNP-PROTOCOL, Versioning). `site.json` si aggiorna solo a build riuscita: una build che si ferma non consuma un numero.
- `--manual SETTING=FILE`: usa `FILE` al posto del MANUAL di quel setting. Serve per il materiale di prova, e la pagina lo dichiara con un avviso. Un file che non esiste ferma la build; un setting che non c'è dà un avviso.

Dopo ogni modifica a `table/`, `tables/` o alle regole, Claude lancia anche la verifica dei tavoli (vedi Tavoli interattivi):

```
python build/tests/check_tables.py
```

Lo script prepara tutto il sito in memoria e scrive solo alla fine, così una build che si ferma lascia `docs/` com'era. Scrive `docs/index.html`, `docs/<setting>/index.html`, le stesse pagine sotto `docs/<lingua>/` per ogni altra lingua attiva, e `docs/assets/`, immagini dei setting comprese, ma solo i file il cui contenuto cambia: gli altri li segnala come `invariato`. Le pagine HTML cambiano sempre, perché portano il momento della build. I link a CSS, JavaScript, illustrazioni e suoni portano `?v=` con l'impronta del contenuto: il browser riscarica un file solo quando cambia davvero. CSS e motore dei tavoli escono senza i commenti, che restano nei sorgenti: circa un quarto in meno da scaricare (`strip_css` e `strip_js` in `tables.py`). Nei dati della pagina le configurazioni dei tavoli arrivano senza `about` ed `expect`, che servono solo a chi legge il file e alla verifica.

Non cancella niente, ma avvisa: un file di `docs/` che la build non genera più (un setting tolto, un'immagine cambiata) è ancora online e va eliminato a mano; una configurazione di `tables/` che nessuna pagina richiama è un tavolo dimenticato o un richiamo sbagliato.

## Cosa legge

- `system/RNP-MANUAL.md`: le sezioni `## Introduzione`, `## Come si gioca` e `## Narratore` della home.
- In tutti i MANUAL: i titoli `####` diventano titoli interni apribili; un titolo `#####` diventa un titoletto laterale, che vale fino al titolo successivo.
- **Marcatori** (RNP-SITE, Formato dei MANUAL):
  - `> [!lead]` come primo blocco di una sottosezione `###` ne diventa il sottotitolo. Altrove resta una riga d'invito nel testo.
  - `%%rnp: compendio%%` sotto un titolo `###` dà alla sottosezione la resa a colonne a compendio, nata per il gioco in una pagina e oggi non usata: `####` per le pagine, `#####` per i riquadri. Non vale nelle sezioni di creazione. Le direttive note stanno in `DIRECTIVES`, nello script; una sconosciuta dà un avviso.
  - `> [!table] <id>` diventa il tavolo interattivo `<id>`. Se `build/tables/<id>.json` non esiste, la build si ferma con un errore. Sotto il richiamo vale solo la tabella delle frasi di un righello, una riga per grado: la build la passa al righello (`data-readings`), con la stessa resa del testo del MANUAL (corsivo, grassetto, caratteri speciali); altro testo non si usa.
- **Wikilink:** `[[MANUAL#Titolo|testo]]` diventa un link alla pagina e all'ancora del titolo (`##`, `###` o `####`); `[[#Titolo]]` resta nella pagina; con più titoli (`[[F#A#B]]`) conta l'ultimo. Senza alias il testo è il titolo, o il nome della pagina. Un link a un documento che non è un MANUAL resta testo, un titolo non trovato porta alla pagina: in entrambi i casi la build avvisa. Gli embed `![[...]]` si tolgono. In una tabella la barra dell'alias si scrive `\|`.
- `settings/<nome>/<NOME>-MANUAL.md`: ogni cartella con un MANUAL è un setting e ha una pagina in `docs/<nome>/`.
- `system/RNP-THEME.md` e i THEME dei setting (`settings/<nome>/<NOME>-THEME.md`, anche dei setting senza MANUAL): solo le tabelle di palette. Ogni titolo `###` con "chiaro" o "scuro" è un tema del menu; il resto del titolo è la variante (`### Tema scuro (neon)`). Una riga `` `--texture` `` con un nome (`esoterico`, `neon`, `celtico`, `solare`, `acciaio`) dà al tema una trama di fondo di `site.css`. Le righe `` `--font-display` ``, `` `--font-head` `` e `` `--font-body` `` danno i font: valore CSS nel primo codice, famiglia di Google Fonts nell'ultimo (`Inter:ital,wght@0,400;1,400`); la build scarica i font una volta e li ospita sul sito (vedi `fonts/` in File). Una riga `` `--ornament` `` con un segno tra virgolette sostituisce ✠ sotto il titolo; un segno disegnato in `site.css` si richiama con `var(--orn-<nome>)` (oggi `triskele`). `` `--ornament-color` `` gli dà il colore, se no è color accento. Le variabili finiscono in testa a `docs/assets/site.css`.

## Temi

Il pulsante del tema apre una tendina compatta (`theme_menu`). In alto tre modi: **Automatico**, **Chiaro**, **Scuro**.

- **Automatico** si applica al clic: il tema della pagina, chiaro o scuro come il sistema. Sotto c'è solo la sua spiegazione.
- **Chiaro** e **Scuro** non applicano niente: mostrano sotto, in pillole, i temi di quel modo di tutti i setting, base compresa (RNP-THEME, pillola "Roll & Play"). La pillola applica il tema e chiude la tendina.
- Ogni pillola ha come campione il segno del tema (riga `--ornament`, lo stesso sotto il titolo della testata) nel colore dell'ornamento, su un tondo del colore della carta (`theme_swatch`). Un segno disegnato (`var(--orn-<nome>)`) si usa come maschera, così prende il colore del suo tema e non quello della pagina.
- Un setting con più temi dello stesso modo li distingue per variante: il titolo `### Tema scuro (neon)` diventa la pillola "Sovietpunk Neon". Il nome del setting viene dal suo MANUAL o, per un setting in arrivo, da `i18n/<lingua>/site.json`.
- All'apertura il modo mostrato è quello della scelta salvata.

La scelta vale su tutto il sito e si salva nel browser con la chiave `rnp-theme`: l'id del tema (`sovietpunk-dark-neon`), niente per Automatico. Un vecchio valore `light` o `dark` vale come il tema della pagina in quel modo. Lo script in testa alla pagina (`theme_head`) la applica prima del CSS, senza lampi.

## File

- `build-site.py`: lo script.
- `fonts/`: i font dei temi e delle app, ospitati sul sito (RNP-SITE, Privacy). La build legge le famiglie dalle righe `--font-*` dei THEME e dai `fonts` delle app in `site.json`; se l'elenco è cambiato rispetto a `families.txt`, scarica da Google Fonts solo le famiglie nuove o cambiate (file woff2, solo `latin` e `latin-ext`) e riscrive `fonts.css` con indirizzi locali; le altre tengono i loro file, anche se nel frattempo Google ha aggiornato i font. Se l'elenco non cambia usa la copia, senza rete. La build copia in `docs/assets/fonts/` solo i file che `fonts.css` usa. Nessuna pagina deve chiamare server esterni: dopo la build, `grep -r googleapis docs` non deve trovare niente.
- `site.json`: solo dati che non dipendono dalla lingua. Lingue del selettore (`languages`, vedi Lingue), indirizzo pubblico del sito (`base_url`), contatti della home (vedi Contatti), app autonome (`apps`, vedi App), codici delle opzioni non selezionabili in creazione, elenco dei setting (`settings`, vedi sotto).
- `assets/site.css`, `assets/site.js`: CSS e JavaScript comuni a tutte le pagine. In home, in fondo a Come si gioca (o prima di una sottosezione a compendio, se ce n'è una), la build mette l'invito grande a Prova un Turno e, alla sua sinistra, Scarica PDF Vademecum (`manual_block`, `before_nucleus`).
- **PDF del Vademecum:** la build copia `system/RNP-VADEMECUM.pdf` dal vault in `docs/assets/vademecum.pdf`, che si scarica come `RollAndPlay-Vademecum.pdf` (costanti `VADEMECUM_*` in `build-site.py`). Se il file manca, la build avvisa e il pulsante non c'è. Il PDF si costruisce da `system/RNP-VADEMECUM.md` con `python build/build-vademecum.py "<vault>/system/RNP-VADEMECUM.md" "<vault>/system/RNP-VADEMECUM.pdf"` (A4 orizzontale, due pagine, due A5 affiancati: Attori e Narratore, retro specchiato per il fronte-retro sul lato corto; usa Google Fonts come il sito, oppure `--fonts <cartella>` con i .ttf; su Windows `--chrome` come per `check_tables.py`; esce con errore se una facciata sborda dall'A5). Va rifatto a ogni modifica del testo, prima della build del sito. Una versione per lingua: vedi Lingue. Il CSS usa solo le variabili dei THEME.
- `assets/img/`: i file delle immagini dei setting.
- `apps/<id>/`: le app autonome (vedi App).
- `tables.py`: la parte della build che riguarda i tavoli interattivi (vedi Tavoli interattivi).
- `table/`: il motore dei tavoli, a moduli, e il suo CSS `table.css`, che la build copia in `docs/assets/table.css`: un file solo, in cache tra le pagine con tavoli, non ripetuto in ognuna.
- `tables/`: una configurazione per tavolo, `<id>.json`, e lo schema in `tables/README.md`. `sandbox.json` è la pagina Prova un Turno.
- `tests/`: la verifica dei tavoli, `check_tables.py`, e i tavoli che servono solo a lei, in `tests/tables/`.
- `assets/tarot/`: le illustrazioni dei Tarocchi, quando ci sono (vedi Tavoli interattivi).
- `assets/sfx/`: gli effetti sonori dei tavoli (vedi Tavoli interattivi).
- `i18n/<lingua>/`: i testi di una lingua, divisi per area. `site.json`: l'interfaccia del sito (`ui`), i testi segnaposto, i testi delle schede dei setting (`settings`, vedi sotto) e dei contatti (`contacts`), le frasi che lo script riconosce nei MANUAL (`parse`, `manual_sections`) e nel Vademecum (`vademecum`), e la tabella che dà a ogni termine un codice indipendente dalla lingua (`terms`). `table.json`: i testi del motore dei tavoli, comuni a tutti. `tables.json`: i testi dei singoli tavoli, sotto il loro id; per la sandbox anche la situazione della Prova (il barcaiolo) e le frasi del Narratore.

## Convenzioni dei nomi

Decise da Michele il 2 dicembre 2026 (RNP-SITE, Indirizzi).

- **In inglese** tutto ciò che è codice: file, cartelle, identificatori, chiavi dei file di configurazione e di lingua, classi CSS, nomi dei tavoli, il richiamo nel MANUAL (`> [!table]`).
- **Termini di gioco:** si usa la colonna Inglese del glossario (RNP-DESIGN-GLOSSARIO, in `system/design/`) (Fate, Trial, Swap, Unleash, Auspicious, Ominous...), così la fonte resta una. Se il glossario non ha ancora il termine, il codice usa un nome provvisorio e la mancanza va nel TODO.
- **In italiano** restano i testi, che stanno nei file di lingua, e gli indirizzi pubblici (`prova/`).
- Rinomina fatta con la fase 1 dei tavoli interattivi: `sandbox/` è diventata `table/`, le chiavi `prova`, `say`, `evt` sono diventate `trial`, `lines`, `events`, `.sandbox` è `.rnp-table`, `.prova-card` è `.trial-card`, fausta e infausta sono `auspicious` e `ominous`, le fasi sono `roll`, `fate`, `kharma`, `outcome`. Nome provvisorio, perché il glossario non ha ancora l'inglese: `tie` per i dadi uguali.

## Tavoli interattivi

Piano approvato da Michele il 2 dicembre 2026 (RNP-SITE, Tavoli interattivi), da costruire a fasi; fatte la fase 1, le fondamenta, e i tavoli delle tappe da 1 a 8 (elenco in `tables/README.md`). Lo scopo dell'architettura: ogni cambio tocca pochi file piccoli, così costa poco a Michele e a Claude.

- **Motore a moduli** in `table/`, ognuno sotto le 300 righe: `dice.js` (disegno e animazioni dei dadi), `rules.js` (le regole come dati: quale dado ritira ogni Tarocco, innesco, effetto, gesti del Kharma e loro limiti, la Prova), `tarot.js` (le carte e le illustrazioni), `sfx.js` (gli effetti sonori), `engine.js` (stato e azioni, senza disegno e senza testi), `narrator.js` (frasi del Narratore della Prova), `ui.js` (schede, barra delle fasi, spiegazioni, registro), `views.js` (i tavoli senza Turno: righello, Tarocco annotato, disposizione; e la carta da vicino, `Zoom`), `example.js` (il tavolo dell'esempio: rigioco quando entra nello schermo, mossa scartata, Prova tu), `actants.js` (le carte degli Attanti: si girano, Condizione e Crescita scritte a mano), `mount.js` (monta i tavoli della pagina, ognuno con il suo componente; per la sandbox, ordine delle azioni e tempi delle animazioni). `tables.py` li unisce in questo ordine in `docs/assets/table.js`: niente strumenti in più, e la pagina funziona anche aperta dal disco. Una regola che cambia tocca solo `rules.js`.
- **Il motore non conosce i testi.** Ogni azione restituisce lo stato nuovo e i messaggi come chiavi di `table.json` con le loro variabili in codici (facce, esiti); `ui.js` li traduce. Per questo la stessa azione vale in ogni lingua e si verifica senza guardare lo schermo.
- **Tavoli come configurazioni:** `tables/<id>.json`, schema in `tables/README.md`. La sandbox di Prova un Turno è il tavolo `sandbox`. Nel MANUAL un tavolo si richiama con `> [!table] <id>`; la pagina che ne ha almeno uno riceve CSS, dati (`window.RNP.table`) e motore. Un tavolo con `steps` è un tavolo dell'esempio, con il rigioco e Prova tu; righello, carta annotata e disposizione hanno un loro `kind`.
- **Verifica automatica:** `tests/check_tables.py`, che usa solo Claude, in un browser senza finestra: rigioca i passi di ogni tavolo e controlla di arrivare allo stato atteso, controlla a mano alcune regole ai bordi, controlla che ogni messaggio del motore abbia il suo testo in ogni lingua, fa una prova veloce della sandbox, prova righello, carta annotata, disposizione e Prova tu, e controlla che il tavolo dell'esempio si rigiochi quando entra nello schermo (aspetta lo stato atteso, non un tempo fisso: circa 45 secondi in tutto). Se una regola cambiata rompe un esempio del manuale, si vede subito. Michele non deve installare niente.
- **Illustrazioni dei Tarocchi:** `assets/tarot/<face>.webp`, una per faccia, con il nome inglese della faccia: `talent`, `impetus`, `passion`, `nightmare`, `ambition`, `aberration`, `skill`, `pride`, `duty`, `obsession`, `redemption`, `trauma`. Un file con un altro nome dà un avviso. Solo l'illustrazione, in formato 5:7, 1000x1400 px (ipotesi); nome, Tratti, presagio e icone li disegna il codice sopra. La build copia i file in `docs/assets/tarot/` e li passa al motore; se un file manca, la carta usa l'illustrazione generata, senza errori. Il prototipo dei Tarocchi carica le stesse immagini con un percorso relativo.
  - **Area utile**, misurata il 2 dicembre 2026 su 1000x1400: in alto la targhetta con nome e Tratti copre fino a circa 430 px; il presagio comincia da circa 720 px, il piede con le icone da circa 990 px. Il soggetto va quindi nella fascia libera tra 430 e 720 px, centrato in orizzontale; il sole e la luna generati stanno a 580 px. Il resto dell'immagine si vede attorno a targhetta, presagio e piede: può portare sfondo e atmosfera, non dettagli importanti. Misura presa con il font di riserva, che va a capo più spesso: con Cormorant Garamond la fascia può solo allargarsi.
- **Effetti sonori:** `assets/sfx/<nome>.mp3`, in MP3 perché lo legge ogni browser: `roll` (il tiro, uno solo anche per tre dadi), `bump` (un dado che cambia valore senza essere tirato: Kharma, Falò, dado della Prova; uno solo anche per due dadi insieme), `rotate` (un Tarocco che ruota in orizzontale o torna verticale), `flip` (un Tarocco che si gira, e il Falò che rimette a posto le carte). File dati da Michele il 2 dicembre 2026, da Pixabay (licenza Pixabay: uso anche commerciale, senza attribuzione); `bump` è tagliato da Claude per togliere il silenzio iniziale e la coda. La build li copia in `docs/assets/sfx/` e li passa al motore; un file che manca è un suono che non c'è, un file con un altro nome dà un avviso. Il comando per accendere e spegnere il suono sta a destra delle schede; la scelta del lettore vale per tutti i tavoli e il browser la ricorda (`rnp-sound`), senza scelta vale `sound` nella configurazione del tavolo, e senza `sound` il suono parte spento: acceso di partenza solo nella sandbox, `"sound": true` (build 0.51). Il rigioco automatico del tavolo dell'esempio è muto. Prima del primo tocco del lettore i browser non suonano, quindi il tiro iniziale è muto.

## Schede dei setting

Un setting si gestisce in tre punti, sempre con lo stesso codice (il nome della cartella nel vault, in minuscolo).

1. **`site.json` → `settings`:** l'elenco, nell'ordine del carosello. Ogni voce ha `code`, `upcoming: true` se il setting è in arrivo (scheda bloccata, nessuna pagina) e, se c'è, `image`:
   - `file`: il nome del file in `assets/img/`;
   - `position`: facoltativo, il punto da tenere nel ritaglio 16:7 (`object-position` CSS, per esempio `center 30%`);
   - `ai: true` per un'immagine generata con AI, ammessa solo come segnaposto: didascalia e crediti li scrive la build;
   - `source`: per un'immagine non AI, il link alla fonte.
2. **`i18n/<lingua>/site.json` → `settings`:** i testi di ogni setting. `image_alt` (testo alternativo) per tutti; `name` e `description` solo per un setting in arrivo, perché un setting pubblicato li prende dal suo MANUAL; per un'immagine non AI, `image_credit` (autore, titolo, anno), `image_license` ed eventualmente `image_caption`, la didascalia breve sull'immagine.
3. **`assets/img/`:** il file. Formato consigliato: JPEG, qualità 80, 1920 px di larghezza per un setting pubblicato, perché fa da sfondo a tutta larghezza all'intestazione della sua pagina (oltre i 1920 px di finestra l'immagine sfuma ai lati) e 1000 px per uno in arrivo.

Un setting del vault che manca in `settings` compare comunque, in fondo al carosello e senza immagine. Una voce che non ha un MANUAL nel vault e non è `upcoming` viene ignorata con un avviso.

Un'immagine senza file, o non AI e senza credito e licenza, non si pubblica: la build avvisa, mostra il segnaposto e non copia il file in `docs/`, perché un file in `docs/` è già online. Quando un setting in arrivo ottiene il suo MANUAL, basta togliere `upcoming` e, da `i18n`, `name` e `description`.

## Lingue

L'italiano (`default_language`) va nella radice di `docs/`, ogni altra lingua in `docs/<lingua>/` con gli stessi percorsi (`/drustvar/` e `/en/drustvar/`).

**Elenco.** `languages` in `site.json`, nell'ordine del selettore:

```json
"languages": [
  {"code": "it", "name": "Italiano", "flag": "it"},
  {"code": "en", "name": "English", "flag": "gb", "upcoming": true}
]
```

- `code`: codice ISO 639-1, che è anche la cartella in `i18n/` e in `docs/`.
- `name`: il nome della lingua nella lingua stessa (English, non Inglese), uguale in tutte le pagine.
- `flag`: il file `assets/flags/<flag>.svg`. È un paese, non una lingua: per l'inglese `gb`. Senza file la build avvisa e la voce resta senza bandiera.
- `upcoming`: la lingua si vede nel selettore, spenta, con l'etichetta In arrivo (`coming_soon`), e la build non genera le sue pagine.

**Attiva** è una lingua senza `upcoming` e con i testi in `i18n/<lingua>/`; se i testi mancano la build avvisa e la tratta come in arrivo. La lingua di default deve essere attiva, se no la build si ferma.

**Selettore** (`lang_menu`): nella barra, accanto al tema (contenitore `.prefs`), bandiera e codice della lingua in corso. Nella tendina le lingue attive portano alla stessa pagina nell'altra lingua (`lang_href`, dalla cartella della pagina in `page_rel`); la lingua in corso ha la spunta.

**Motori di ricerca** (`lang_links`): con almeno due lingue attive e `base_url` in `site.json`, ogni pagina dichiara le sue versioni con `<link rel="alternate" hreflang>`, più `x-default` verso l'italiano. Con una lingua sola non scrive niente.

**Testi dai MANUAL** (`localized`): per una lingua diversa dal default la build legge il file con il suffisso della lingua accanto all'originale: `system/RNP-MANUAL-EN.md`, `settings/drustvar/DRUSTVAR-MANUAL-EN.md`. Se manca, usa l'originale e avvisa una volta per file: il sito resta completo, ma quella pagina esce in italiano. I THEME non si traducono: le palette valgono per tutte le lingue.

**Controllo dei testi:** con più lingue attive la build confronta i tre file di ogni lingua con quelli della lingua di default e avvisa per ogni chiave che manca o che è in più (`check_languages`; `terms` escluso). `check_tables.py` fa lo stesso per i messaggi del motore dei tavoli.

**Vademecum:** un PDF per lingua, `system/RNP-VADEMECUM-EN.pdf` accanto all'italiano, pubblicato come `assets/vademecum-en.pdf`. Senza traduzione la pagina inglese scarica il PDF italiano. Si costruisce con `build-vademecum.py ... --lang en`, che prende da `i18n/en/site.json` → `vademecum` le parole che riconosce nel testo (il titolo delle facciate davanti, l'intestazione della tabella del Kairos).

**Codici indipendenti dalla lingua:** le scelte della creazione, le loro voci di esempio e le bestie si salvano con un codice. Il codice viene da `terms` e, se la parola non c'è, dallo slug della parola italiana: la lingua nuova mette in `terms` le sue parole con il codice italiano (`"Ballad": "ballata"`), così una scheda salvata in italiano si apre anche in inglese.

**Cosa non si traduce:** la sintassi dei MANUAL (`[!lead]`, `[!example]`, `[!table]`, `%%rnp: compendio%%`), i nomi dei file del vault nei wikilink (in un MANUAL tradotto vale anche `[[RNP-MANUAL-EN#...]]`), i THEME (le parole "chiaro" e "scuro" nei titoli restano italiane), gli indirizzi pubblici (`prova/`), le chiavi del browser (`rnp-sheet-<setting>`, `rnp-theme`). I font si scaricano solo per l'alfabeto latino (`FONT_SUBSETS`): una lingua con un altro alfabeto dovrà aggiungere il suo sottoinsieme.

**Aggiungere una lingua** (esempio: l'inglese, già in elenco come in arrivo):

1. Copiare `i18n/it/` in `i18n/en/`, mettere `"lang": "en"` e tradurre i tre file. In `site.json` vanno tradotte anche le frasi che lo script riconosce nei MANUAL (`parse`, `manual_sections`) e nel Vademecum (`vademecum`), le parole iniziali da saltare nell'iniziale degli Attanti (`table.json` → `actant.monogram_skip`) e la tabella dei termini (`terms`): i codici a destra non cambiano.
2. Scrivere nel vault i MANUAL tradotti con il suffisso `-EN` (ed eventualmente il Vademecum, `RNP-VADEMECUM-EN.md` e il suo PDF).
3. Togliere `"upcoming": true` dalla voce in `site.json`.
4. Build: nessun avviso `i18n/en/...` deve restare. Poi la verifica dei tavoli (`check_tables.py`).

Una lingua nuova in arrivo si aggiunge con una voce `upcoming` e la sua bandiera in `assets/flags/`, senza altro.

## Scheda salvata

Si salva nel browser come codici e non come testo, quindi resta valida se cambia la lingua. Tre chiavi per setting:

- `rnp-sheet-<setting>`: l'Eroe in modifica;
- `rnp-heroes-<setting>`: gli altri Eroi, salvati con "Crea un altro Eroe";
- `rnp-sheet-<setting>-squad`: la Squadra.

Le schede del vecchio sito (`drustvar-scheda-v1`) non si recuperano.

## Più creazioni nella stessa pagina

Ogni sezione `##` del MANUAL che inizia con `parse.creation_prefix` ("Creazione") è una creazione. Se il titolo contiene `parse.squad_section` ("Squadra") è quella della Squadra, altrimenti quella dell'Eroe; una sola per tipo. Nell'HTML la sezione porta `data-creation="hero"` o `"squad"`, e i nomi dei gruppi di scelte hanno lo stesso prefisso (`hero-nature`, `squad-...`), così le due creazioni non si disturbano. Le liste delle categorie sono condivise: un Tratto della Squadra con un parametro `(Classe)` usa la lista delle Classi dell'Eroe. Se la sezione della Squadra c'è ma non ha passi, la build mette il segnaposto `placeholders.squad_section`.

## App

Un'app è una pagina autonoma, con HTML, CSS e JavaScript suoi, pubblicata senza la cornice del sito (niente barra, temi, selettore della lingua). Oggi una: **Scene Kairos** (`docs/scenekairos/`, indirizzo `/scenekairos/`), musica a strati comandata dal Kairos e timer della sessione. Nasce come artifact su claude.ai: la copia nel repo è la fonte per il sito.

- In `site.json` → `apps`: `id` (cartella e indirizzo), `fonts` (famiglie Google Fonts che l'app usa, scritte come nei THEME), `static` (sottocartelle pesanti, facoltativo).
- I file stanno in `build/apps/<id>/` e la build li copia in `docs/<id>/`. Negli HTML toglie i link a Google Fonts e mette al loro posto `assets/fonts/fonts.css` del sito; avvisa per ogni altro indirizzo esterno (`src` o `href` con `http`), che non deve esserci.
- Le cartelle `static` (per Scene Kairos `audio/`, circa 53 MB di WAV) stanno **solo** in `docs/<id>/`: la build non le copia né le segnala come orfane, così il repo non le tiene due volte. Si aggiornano a mano, direttamente in `docs/`.
- Se l'app ha `manifest.json`, la build controlla che ogni file audio o immagine che nomina esista, in `build/apps/<id>/` o in `docs/<id>/`, e avvisa per quelli mancanti.
- Per aggiornare Scene Kairos dall'artifact: `index.html` e `manifest.json` in `build/apps/scenekairos/`, i WAV in `docs/scenekairos/audio/`, poi la build. L'audio resta in WAV: MP3 e AAC aggiungono silenzio in testa e in coda e rompono i loop.
- La lingua dell'app (IT/EN) è dentro l'app, non segue il selettore del sito.

## Ancore e menu

Ogni titolo ha un identificativo ricavato dal testo (`4. La Sorte` diventa `#4-la-sorte`). Capitoli e sottosezioni lo prendono per primi, così il loro indirizzo non cambia se un titolo interno ha lo stesso testo; un doppione prende un numero (`#mannari-2`). Le sezioni della home hanno identificativi fissi (`#intro`, `#play`...). La build gira due volte per lingua: la prima, senza scrivere niente, raccoglie le ancore che la seconda usa per i wikilink.

Nella barra in alto, un capitolo con sottosezioni ha accanto una freccia che apre il menu a tendina con le sottosezioni `###`. Su schermo largo con il mouse il menu si apre anche al passaggio. In home il menu di Ambientazioni elenca le schede del carosello, nello stesso ordine: un setting pubblicato apre la sua pagina, uno in arrivo si vede ma non si apre.

## Contatti

In `site.json` → `contacts` i dati, nell'ordine della home: `id`, `url` (facoltativo), `text` (il testo del link, per esempio l'indirizzo) e `status` (facoltativo, un codice come `wip`). I testi stanno nel file di lingua: `contacts.<id>.label` è il nome del contatto, `ui.status_<codice>` l'etichetta dello stato (`status_wip`: "WIP"). Un `label` scritto direttamente in `site.json` vale ancora, come ripiego.

Un contatto con `url` che comincia con `mailto:` non compare intero nell'HTML: la build lo scrive codificato e `site.js` lo compone al caricamento. Senza JavaScript si vede il testo `ui.email_hidden`.

## Dove si cambia cosa

| Cambio | File |
|---|---|
| Un testo dell'interfaccia | `i18n/<lingua>/site.json` (sito), `table.json` (motore dei tavoli), `tables.json` (un tavolo) |
| Una lingua, un setting, un contatto | `site.json` |
| Colori, font, segno di un tema | il THEME nel vault |
| Aspetto comune | `assets/site.css`; tavoli in `table/table.css` |
| Una regola di gioco nei tavoli | `table/rules.js`, poi `check_tables.py` |
| Un tavolo del manuale | `tables/<id>.json` e il richiamo nel MANUAL |
| Come si legge un MANUAL | `build-site.py`, parte Markdown, e RNP-SITE nel vault |
| Un'app (Scene Kairos) | `apps/<id>/` per codice e manifest, `docs/<id>/audio/` per l'audio, `site.json` → `apps` |

Le funzioni di `build-site.py` più toccate: `home`, `setting_page`, `try_page` (le tre pagine), `shell` (la cornice comune: barra, testata, piede), `theme_menu` e `lang_menu` (le tendine), `Creation` (la creazione dell'Eroe e della Squadra).

## Controllo in locale

Con il doppio clic su `docs/index.html` i link alle cartelle (`drustvar/`) non si aprono. Meglio un server locale:

```
python -m http.server 8000 --directory docs
```

poi apri `http://localhost:8000`.
