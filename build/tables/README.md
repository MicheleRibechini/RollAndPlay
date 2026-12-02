# Tavoli: schema delle configurazioni

Un tavolo è un file `build/tables/<id>.json`, richiamato in un MANUAL con `> [!table] <id>` sotto l'esempio "Al tavolo" (RNP-SITE, Tavoli interattivi). L'id è in inglese, minuscolo, con i trattini: `reroll`, `kharma-shift`. Per fare un tavolo nuovo bastano questa pagina e un esempio: `sandbox.json` per il gioco libero, `build/tests/tables/` per i passi. Il motore non si legge.

La build controlla ogni configurazione e si ferma con un errore se trova una chiave sconosciuta, un nome che non è nel glossario o un dado fuori da 1-6. Dopo ogni modifica al motore o alle regole Claude lancia `python build/tests/check_tables.py`.

## Chiavi

| Chiave | Cosa contiene | Usata dal motore |
|---|---|---|
| `about` | Una riga per chi legge il file: quale esempio del manuale ripropone. | No, è un commento |
| `modes` | Le schede: `turn` (un Turno), `trial` (una Prova). Con due modi il tavolo ha le schede; la prima è quella di partenza. Senza: `["turn"]`. | Sì |
| `hash` | Per ogni modo, l'ancora dell'indirizzo che lo apre: `{"trial": "prova"}` vuol dire che `#prova` apre la Prova. L'ancora è pubblica, quindi in italiano. | Sì |
| `start` | Lo stato di partenza, sotto. | Sì |
| `sound` | `true` se il tavolo parte con il suono acceso, `false` o assente se parte spento. La scelta del lettore, quando c'è, vale per tutti i tavoli. | Sì |
| `gestures` | I gesti permessi: `reroll` (ritirare), `unleash` (sprigionare), `swap` (scambio), `shift` (avvicinamento), `tie` (dadi uguali). Un gesto non permesso dà il messaggio `not_here`. Senza la chiave, tutti. | Sì |
| `steps` | I passi da rigiocare, sotto. | Sì, nella verifica; nel tavolo dell'esempio dalla fase 2 |
| `goal` | L'obiettivo di Prova tu: quale gesto deve fare il lettore e a che stato deve arrivare. | Dalla fase 2 |
| `expect` | Lo stato finale atteso dopo i passi, nella forma di `start` più `phase`. Obbligatorio se ci sono passi. | Sì, nella verifica |

### Stato (`start`, `expect`)

- `dice`: i tre dadi del tiro, per esempio `[1, 3, 5]`. In `start` sono il primo tiro; senza, il primo tiro è a caso. In `expect` sono in ordine crescente.
- `hero`: il grado dell'Eroe. Di partenza 6.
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
| `stop` | | Basta così: chiude la Prova dopo un successo che l'ha portata a 4 o a 5. |
| `bonfire` | | Falò. |

Ogni passo può avere `say`, la chiave della frase da mostrare in quel passo (fase 2, in `i18n/<lingua>/tables.json`).

## Testi

I testi di un tavolo stanno in `i18n/<lingua>/tables.json`, sotto il suo id: `note` (per modo) e, per una Prova, `trial` con `name`, `lines` (le frasi del Narratore: `start`, poi `up`, `down` e `stop` per grado) ed `events` (le Eventualità per risultato del dado). I testi comuni a tutti i tavoli stanno in `i18n/<lingua>/table.json`.

## Esempio minimo

```json
{
  "about": "Come si gioca, tappa 4, Ritirare: Davide ritira l'1 con la Competenza.",
  "start": {"dice": [1, 3, 5]},
  "gestures": ["reroll"],
  "steps": [{"do": "reroll", "tarot": "skill", "to": 4}],
  "expect": {"phase": "fate", "dice": [3, 4, 5], "tarots": {"skill": "skill h"}}
}
```
