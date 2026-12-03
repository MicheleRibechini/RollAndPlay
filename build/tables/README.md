# Tavoli: schema delle configurazioni

Un tavolo è un file `build/tables/<id>.json`, richiamato in un MANUAL con `> [!table] <id>` sotto l'esempio "Al tavolo" (RNP-SITE, Tavoli interattivi). L'id è in inglese, minuscolo, con i trattini: `reroll`, `kharma-shift`. Per fare un tavolo nuovo bastano questa pagina e un esempio: `sandbox.json` per il gioco libero, `reroll.json` per un tavolo dell'esempio, `build/tests/tables/` per altri passi. Il motore non si legge.

La build controlla ogni configurazione e si ferma con un errore se trova una chiave sconosciuta, un componente sconosciuto, un nome che non è nel glossario o un dado fuori da 1-6. Dopo ogni modifica al motore o alle regole Claude lancia `python build/tests/check_tables.py`.

## Chiavi

| Chiave | Cosa contiene | Usata dal motore |
|---|---|---|
| `about` | Una riga per chi legge il file: quale esempio del manuale ripropone. Non va nella pagina. | No, è un commento |
| `kind` | Il componente: `play` (un Turno con il motore: la sandbox e, con `steps`, il tavolo dell'esempio), `ruler` (righello del Kairos), `card` (Tarocco annotato), `layout` (disposizione ufficiale sopra i dadi), `actants` (carte degli Attanti), `sheet` (foglio di carta A5), `board` (il tavolo intero: Tarocchi, dadi del tiro, carte e foglio degli appunti). Senza: `play`. | Sì |
| `marks` | Solo `ruler`: i dadi degli Attanti dell'esempio, `[{"id": "lord", "g": 2}]`; `"tint": "R"` per il dado rosso di un Eroe. Nome e frase stanno nei testi, sotto `marks.<id>` (`name`, `label` facoltativo per un nome più corto sopra il dado, `line`). | Sì |
| `tarot` | Solo `card`: il Tarocco da annotare, con la faccia fausta (`skill`). | Sì |
| `cards` | Solo `actants`: le carte, `[{"id": "hester", "side": "back"}]`; `side` è il lato di partenza (`front` di partenza), `g` e `tint` mettono il dado del grado sotto la carta. Nome, ruolo, Tratti (`special`: gli indici dei Tratti speciali), Obiettivo e, se l'esempio la mette, l'illustrazione sul davanti (`art`: `hammer` o `cat`, disegnate in `actants.js`) stanno nei testi, sotto `actants.<id>`, una volta sola per tutti i tavoli. Passi: `{"do": "condition", "card": "hester", "text": "wounded"}` scrive una Condizione a matita in coda ai Tratti; `{"do": "grow", "card": "thaddeus", "trait": 1, "text": "broke"}` barra il Tratto e lo riscrive al suo posto. Il testo scritto sta sotto `write.<text>` nei testi del tavolo. Con `start: {"dice": [2, 3, 4]}` accanto alle carte c'è il tiro, e `"price": 1` in una `condition` sposta il dado di mezzo mentre si scrive (il Prezzo, tappa 6). | Sì |
| `rows` | Solo `sheet`: le righe scritte a mano, `[{"text": "port", "g": 2}]`; `g` è il Kairos a matita. Il testo sta sotto `rows.<text>` nei testi del tavolo, con `title`, `start` e `say`. Senza righe, un foglio bianco. | Sì |
| `cast` | Solo `play`: altri Attanti con il loro dado fermo, prima della carta dell'Eroe, `[{"id": "hester", "g": 6, "tint": "G"}]`. I nomi stanno sotto `cast.<id>` nei testi del tavolo. | Sì |
| `tints` | Solo `play`: il colore dei dadi dell'Eroe e dell'altro Attante, `{"hero": "R", "other": "Y"}`. Colori: R, B, G, V, Y. | Sì |
| `modes` | Le schede: `turn` (un Turno), `trial` (una Prova). Con due modi il tavolo ha le schede; la prima è quella di partenza. Senza: `["turn"]`. | Sì |
| `hash` | Per ogni modo, l'ancora dell'indirizzo che lo apre: `{"trial": "prova"}` vuol dire che `#prova` apre la Prova. L'ancora è pubblica, quindi in italiano. | Sì |
| `start` | Lo stato di partenza, sotto. | Sì |
| `sound` | `true` se il tavolo parte con il suono acceso; assente, parte spento (build 0.51: acceso solo nella sandbox). La scelta del lettore, quando c'è, vale per tutti i tavoli. Il rigioco automatico è sempre muto. | Sì |
| `gestures` | I gesti permessi: `reroll` (ritirare), `unleash` (sprigionare), `swap` (scambio), `shift` (avvicinamento), `tie` (dadi uguali). Un gesto non permesso dà il messaggio `not_here`. Senza la chiave, tutti. | Sì |
| `steps` | I passi da rigiocare, sotto. Con i passi, un tavolo `play` è un tavolo dell'esempio: rigioco e Prova tu. | Sì |
| `goal` | L'obiettivo di Prova tu: `{"do": "reroll", "tarot": "skill"}`, il gesto che l'esempio chiede (`reroll`, `unleash`, `swap`, `shift`, `tie`). Con `"only": true` gli altri Tarocchi non rispondono. `{"do": "roll"}` e `{"do": "trial"}` danno il tasto Tira, a ripetizione: un tiro a caso, e nella Prova anche il passo della Prova; con `roll` anche un tocco su un dado lo ritira da solo. `{"do": "swap_other"}`: si tocca uno dei due dadi degli Attanti. Senza `goal`, niente Prova tu. I messaggi stanno nei testi, sotto `try`. | Sì |
| `hide` | Cosa non si vede: `["tarots"]` (il tiro, la Prova), `["dice"]` (il Falò). | Sì |
| `rewind` | `true` se l'esempio mostra un gesto che poi non si fa: dopo il rigioco il tavolo torna allo stato di partenza, con la frase `rewound`. | Sì |
| `expect` | Lo stato finale atteso dopo i passi, nella forma di `start` più `phase`. Obbligatorio se ci sono passi. Non va nella pagina. | Sì, nella verifica |

### Stato (`start`, `expect`)

- `dice`: i tre dadi del tiro, per esempio `[1, 3, 5]`. In `start` sono il primo tiro; senza, il primo tiro è a caso. In `expect` sono in ordine crescente.
- `hero`: il grado dell'Eroe. Di partenza 6.
- `other`: il grado di un altro Attante, per uno scambio tra due Attanti (`swap_other`); il suo nome sta nei testi, sotto `other`.
- `trial`: il grado della Prova, solo con il modo `trial`. Di partenza 2.
- `trial_closed`: solo in `expect`, `true` se la Prova è chiusa (a 1, a 6 o con Basta così).
- `tarots`: solo i Tarocchi che non sono verticali e fausti. Ogni Tarocco si chiama con la sua faccia fausta: `talent`, `passion`, `ambition`, `skill`, `duty`, `redemption`. Lo stato è la faccia che si vede, più ` h` se è in orizzontale: `{"skill": "skill h"}`, `{"passion": "nightmare"}`.
- `phase`: solo in `expect` (`fate`, `kharma`, `outcome`). In `start` vale solo `kharma`, per un tavolo che parte dal Kharma.

### Passi (`steps`)

Una lista di oggetti con `do`. I valori a caso si scrivono sempre: un passo che chiederebbe un numero a caso è un errore.

| `do` | Altre chiavi | Gesto |
|---|---|---|
| `roll` | `dice` | Un tiro con questi dadi. |
| `reroll` | `tarot` (una faccia), `to` | Il Tarocco ritira il suo dado, che diventa `to`. |
| `kharma` | | Fine della Sorte. |
| `unleash` | `tarot` | Sprigionare. |
| `swap`, `shift` | | Scambio o avvicinamento tra Eroe e dado di mezzo. |
| `tie` | `value` | Dadi uguali: i due dadi a quel valore. |
| `outcome` | | Esito; nella Prova anche il passo della Prova. |
| `swap_other` | | Scambio tra l'Eroe e l'altro Attante (`other`). |
| `stop` | | Basta così: chiude la Prova dopo un successo che l'ha portata a 4 o a 5. |
| `bonfire` | | Falò. |

Ogni passo può avere `say`, la chiave della frase da mostrare in quel passo, sotto `say` nei testi del tavolo.

## Testi

I testi di un tavolo stanno in `i18n/<lingua>/tables.json`, sotto il suo id:

- sandbox: `note` (per modo) e, per una Prova, `trial` con `name`, `lines` (le frasi del Narratore: `start`, poi `up`, `down` e `stop` per grado) ed `events` (le Eventualità per risultato del dado);
- tavolo dell'esempio: `start` (la riga sotto i dadi prima del rigioco), `say` (una frase per passo), `hero` e `trial` (il nome sotto il dado dell'Eroe o della Prova), `rewound` (con `rewind`), `try` (Prova tu: `start`; il verdetto, `done` oppure, con un altro Tarocco, `same_die` e `other_die` per ritirare, `same_effect` e `other_effect` per sprigionare; `only`, con `goal.only`; `result`, cosa è successo; `again`, se tocca di nuovo; per la Prova `up`, `down`, `won`, `lost`, `stopped`). Variabili: `{card}`, `{Card}` (con l'articolo), `{which}`, `{from_the}`, `{to}`, `{row}`, `{v}`, `{v_the}`; nella Prova `{side}`, `{action}`, `{g}`;
- righello: `start`, `die_aria`, `marks`. Le frasi per grado, se servono, stanno nel MANUAL: una tabella sotto il richiamo, `> | 3 | No, ma... |`, con in testa la domanda; la build le passa al righello;
- carta annotata: `turn` (il tasto) e `legend`, una frase per numero (`name_auspicious`, `name_ominous`, `traits`, `omen`, `die`, `unleash`, più `better` e `worse`);
- disposizione: `start`.

I testi comuni a tutti i tavoli stanno in `i18n/<lingua>/table.json`: tra questi le letture dei gradi (`reading`), le facce con l'articolo (`the_face`) e i tasti del tavolo dell'esempio (`example`).

## Tavoli del manuale

| Tavolo | Tappa | `kind` |
|---|---|---|
| `kairos` | 1, Il Kairos | `ruler` |
| `roll` | 3, Tre dadi | `play`, Tira a ripetizione |
| `gate` | 3, Il risultato | `ruler`, con le frasi dal MANUAL |
| `tarot-layout` | 4, apertura | `layout` |
| `reroll` | 4, Ritirare | `play` |
| `swap-squad` | 5, Scambiare, primo esempio | `play`, scambio tra due Attanti |
| `swap` | 5, Scambiare, secondo esempio | `play`, `rewind` |
| `shift` | 5, Avvicinare | `play` |
| `tie` | 5, Spareggiare | `play`, `rewind` |
| `unleash` | 5, Sprigionare | `play`, `goal.only` |
| `unleash-vertical` | 5, Un Tarocco verticale | `play` |
| `narrator-turn` | 6, Il Turno del Narratore | `play` |
| `trial` | 7, La Prova | `play`, modo `trial`, Tira a ripetizione |
| `bonfire` | 8, Il Falò | `play`, senza Prova tu, con `cast` (Hester e Osric) e `tints` |
| `heroes` | Prima di giocare, Gli Eroi | `actants`, con i dadi del Kairos, uno per colore |
| `tarot-showcase` | Prima di giocare, I Tarocchi | `layout`, `hide: ["dice"]`: solo i sei Tarocchi |
| `tarot-card` | Prima di giocare, I Tarocchi | `card` |
| `actants-intro` | 1, Nome e Tratti | `actants`, Thaddeus e la Squadra con i loro dadi |
| `price` | 6, Le Condizioni: la Condizione e il +1 del Prezzo insieme | `actants`, con il tiro (`start.dice`) e un passo |
| `growth` | 8, La Crescita | `actants`, con un passo |
| `table-full` | Prima di giocare, il tavolo pronto | `board` |
| `notes` | 6, Gli Indizi | `sheet`, il foglio degli appunti |
| `ledger` | 7, Lo Status | `sheet`, il foglio Imprese e Status |
