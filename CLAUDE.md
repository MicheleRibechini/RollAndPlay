# Roll&Play: istruzioni per Claude Code

Questo repo contiene solo la build del sito del manuale di Roll&Play e il suo output (`docs/`, pubblicato con GitHub Pages). Le fonti, cioè i MANUAL, i documenti di lavoro e i TODO, stanno nel vault Obsidian di Michele, nella cartella `Roll&Play/`. Si lavora in italiano.

## All'apertura

1. Trova il vault tra le cartelle della sessione. Se manca, chiedi a Michele di aggiungerlo (nell'app desktop: **+** accanto al prompt, **Add folder**). Percorsi per PC:

   | PC | Vault | Repo | Tema di Obsidian |
   |---|---|---|---|
   | fausto-netfaust | `C:\Users\miche\Documents\RedEnso\Roll&Play` | `C:\Users\miche\REPO\RollAndPlay` | `C:\Users\miche\Documents\RedEnso\.obsidian\themes\Roll&Play` |
   | donatella | `C:\Users\miche\Documents\RedEnso\Roll&Play` | `C:\Users\miche\REPO\RollAndPlay` | `C:\Users\miche\Documents\RedEnso\.obsidian\themes\Roll&Play` |
   | fisso-casa | `C:\Users\Claudia\Documents\RedEnso\Roll&Play` | `C:\Users\Claudia\Documents\REPO\RollAndPlay` | `C:\Users\Claudia\Documents\RedEnso\.obsidian\themes\Roll&Play` |
   | claudia | `C:\Users\claud\Documents\RedEnso\Roll&Play` | `C:\Users\claud\Documents\REPO\RollAndPlay` | `C:\Users\claud\Documents\RedEnso\.obsidian\themes\Roll&Play` |

   Un PC nuovo: Michele ne dà i percorsi e tu li aggiungi a questa tabella.
2. Leggi `RNP-PROTOCOL.md` nel vault e seguilo: vale qui come in chat, con le differenze sotto. Il protocollo prevale su questo file.
3. Di `RNP-TODO.md` leggi quello che il protocollo dice di leggere all'apertura, più la sezione *Manutenzione ed efficienza*.

## Cosa si fa qui

Il lavoro tecnico: build, motore dei tavoli interattivi (`build/table/`), configurazioni dei tavoli, CSS, script, verifiche, manutenzione del repo e del tema di Obsidian. Design, MANUAL e documenti di lavoro si scrivono in chat, nel progetto claude.ai Roll&Play. Un lavoro tecnico che cambia cosa fa o come appare il sito aggiorna comunque RNP-SITE o RNP-THEME e il TODO, come vuole il protocollo.

## Differenze rispetto alla chat

- **Shell sul PC.** Lavori direttamente sui file: niente copie nel tuo ambiente da riportare sul PC. Resta il controllo della data di modifica prima di salvare un file del vault, perché altri thread in chat possono scriverci.
- **Build:** `python build/build-site.py --vault "<percorso del vault>"`; con `--bump` solo per la build da pubblicare. Dopo ogni modifica a `build/table/`, `build/tables/` o alle regole: `python build/tests/check_tables.py`, che usa Playwright e Chrome; su Windows con `--chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"`. Il PDF del Vademecum: `python build/build-vademecum.py "<vault>/system/RNP-VADEMECUM.md" "<vault>/system/RNP-VADEMECUM.pdf"`, da rifare a ogni modifica del testo. Il resto in `build/README.md`. Se `python` o `git` non sono nel PATH: `%LOCALAPPDATA%\Programs\Python\Python312\python.exe` e `C:\Program Files\Git\cmd\git.exe`.
- **Git:** usa `git status` e `git diff` per controllare il lavoro. A ogni build con `--bump`: verifica dei tavoli, `git diff`, poi commit e push, con messaggio uguale al numero di versione (per esempio `0.55`). Le altre modifiche al repo le committi solo se Michele lo chiede. Se il push chiede l'accesso a GitHub, Michele lo fa una volta per PC con `git credential-manager github login`; finché manca, commit e push li fa lui con GitHub Desktop.
- **Cancellare file:** solo con l'OK di Michele, file per file.
- **Righe:** i file del repo hanno le righe chiuse alla Linux (LF), come vuole `.gitattributes`.
- **Memoria:** la memoria automatica di Claude Code non è una fonte. Non ci salvare decisioni o contenuti del progetto: vanno nei documenti del vault. I percorsi dei PC stanno in questo file.
