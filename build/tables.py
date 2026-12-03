"""Tavoli interattivi per la build del sito (RNP-SITE, Tavoli interattivi).

Unisce i moduli di build/table/ in docs/assets/table.js, legge le configurazioni di build/tables/<id>.json,
trasforma il richiamo > [!table] <id> di un MANUAL nel tavolo e prepara i dati della pagina.
Schema delle configurazioni: build/tables/README.md.
"""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# ordine di unione: ogni modulo usa solo quelli prima di lui
MODULES = ["dice.js", "rules.js", "tarot.js", "sfx.js", "engine.js", "narrator.js", "ui.js", "views.js", "example.js", "actants.js", "mount.js"]
SOUNDS = ["roll", "bump", "rotate", "flip"]   # assets/sfx/<nome>.mp3: dado tirato, dado che cambia valore, Tarocco ruotato e girato
FACES = ["talent", "impetus", "passion", "nightmare", "ambition", "aberration",
         "skill", "pride", "duty", "obsession", "redemption", "trauma"]
TAROT_IDS = ["talent", "passion", "ambition", "skill", "duty", "redemption"]   # ogni Tarocco, con la faccia fausta
MODES = ["turn", "trial"]
GESTURES = ["reroll", "unleash", "swap", "shift", "tie"]
STEPS = {"roll": ["dice"], "reroll": ["tarot", "to"], "kharma": [], "unleash": ["tarot"], "swap": [], "shift": [],
         "tie": ["value"], "outcome": [], "stop": [], "bonfire": [], "swap_other": []}
KEYS = {"about", "kind", "modes", "hash", "start", "gestures", "steps", "goal", "expect", "sound", "marks", "tarot", "hide", "rewind", "cards",
        "rows", "still", "cast", "tints"}
KINDS = ["play", "ruler", "card", "layout", "actants", "sheet", "board"]   # play: sandbox e tavoli degli esempi; gli altri senza Turno
TINTS = ("", "R", "B", "G", "V", "Y")       # colori dei dadi: Eroi e Squadra ognuno il suo, la Prova blu
START_KEYS = {"dice", "hero", "other", "trial", "tarots", "phase"}


# campi delle configurazioni che servono solo a chi legge il file (about) o alla verifica (expect): non vanno nella pagina
PAGE_SKIP = ("about", "expect")


def strip_js(src):
    """Toglie dal motore generato le righe di solo commento: i sorgenti in build/table/ restano commentati,
    la pagina scarica circa un quarto in meno. Vale solo per righe che cominciano con // o /* (mai dentro
    una stringa nei moduli: lo controlla la verifica, che carica proprio questo file)."""
    out, block = [], False
    for line in src.split("\n"):
        t = line.strip()
        if block:
            block = "*/" not in t
            continue
        if t.startswith("/*"):
            block = "*/" not in t
            continue
        if t.startswith("//"):
            continue
        out.append(line)
    return "\n".join(out)


def strip_css(src):
    """Toglie i commenti /* ... */ dal CSS pubblicato; il sorgente resta commentato."""
    return re.sub(r"\n{2,}", "\n", re.sub(r"/\*.*?\*/", "", src, flags=re.S)).strip() + "\n"


def fail(msg):
    sys.exit(f"ERRORE tavoli: {msg}")


# la build le sostituisce con le sue: avvisi muti nella prima passata e una volta per testo,
# resa del testo dei MANUAL (escape e markdown in linea). Queste valgono per la verifica dei tavoli.
def warn(msg):
    print("ATTENZIONE:", msg, file=sys.stderr)


def inline(s):
    return html.escape(s, quote=True)


def check_die(v, where):
    if not isinstance(v, int) or not 1 <= v <= 6:
        fail(f"{where}: {v!r} non è un dado da 1 a 6")


def check_tarots(m, where):
    for tid, how in (m or {}).items():
        if tid not in TAROT_IDS:
            fail(f"{where}: '{tid}' non è un Tarocco (si usa la faccia fausta: {', '.join(TAROT_IDS)})")
        parts = how.split()
        if not parts or parts[0] not in FACES or parts[1:] not in ([], ["h"]):
            fail(f"{where}: '{how}' non è uno stato di Tarocco (faccia, più ' h' se in orizzontale)")


def check(tid, cfg):
    """Controlla una configurazione: chiavi note, nomi del glossario, dadi da 1 a 6."""
    w = f"build/tables/{tid}.json"
    for k in set(cfg) - KEYS:
        fail(f"{w}: chiave sconosciuta '{k}'")
    kind = cfg.get("kind", "play")
    if kind not in KINDS:
        fail(f"{w}: kind '{kind}' sconosciuto ({', '.join(KINDS)})")
    if kind == "ruler":
        for i, m in enumerate(cfg.get("marks", []), 1):
            if set(m) - {"id", "g", "tint"} or "id" not in m:
                fail(f"{w}: marks, voce {i}: servono id e g (e, se serve, tint)")
            check_die(m.get("g"), f"{w}, marks, voce {i}")
            if m.get("tint", "") not in ("", "R", "B"):
                fail(f"{w}: marks, voce {i}: tint vale R (Eroe) o B (Prova)")
    if kind == "sheet":
        for i, r in enumerate(cfg.get("rows") or [], 1):
            if set(r) - {"text", "g"} or "text" not in r:
                fail(f"{w}: rows, voce {i}: servono text e, se serve, g (il Kairos a matita)")
            if "g" in r:
                check_die(r["g"], f"{w}, rows, voce {i}")
        return
    if kind == "board":
        if len(cfg.get("start", {}).get("dice", [])) != 3 or set(cfg.get("start", {})) != {"dice"}:
            fail(f"{w}: il tavolo intero vuole start.dice, i tre dadi del tiro, e basta")
        for v in cfg["start"]["dice"]:
            check_die(v, f"{w}, start.dice")
    if kind in ("actants", "board"):
        cards = cfg.get("cards") or []
        if not cards:
            fail(f"{w}: un tavolo di carte vuole cards, almeno una")
        for i, c in enumerate(cards, 1):
            if set(c) - {"id", "side", "g", "tint"} or "id" not in c or c.get("side", "front") not in ("front", "back"):
                fail(f"{w}: cards, voce {i}: servono id e, se serve, side (front o back), g e tint")
            if "g" in c:
                check_die(c["g"], f"{w}, cards, voce {i}")
            if c.get("tint", "") not in TINTS:
                fail(f"{w}: cards, voce {i}: tint vale {', '.join(t for t in TINTS if t)}")
        roll = cfg.get("start", {}).get("dice") if kind == "actants" else None
        if kind == "actants" and (set(cfg.get("start", {})) - {"dice"} or (roll is not None and len(roll) != 3)):
            fail(f"{w}: per le carte start vale solo dice, i tre dadi del tiro")
        for v in roll or []:
            check_die(v, f"{w}, start.dice")
        for i, st in enumerate(cfg.get("steps") or [], 1):
            if st.get("do") not in ("condition", "grow") or "card" not in st or "text" not in st or set(st) - {"do", "card", "text", "trait", "say", "price"}:
                fail(f"{w}: passo {i}: per le carte valgono condition (card, text, e price con il tiro) e grow (card, trait, text)")
            if "price" in st and (st["do"] != "condition" or not roll or st["price"] not in (-1, 1)):
                fail(f"{w}: passo {i}: price vale 1 o -1, solo in una condition, con start.dice")
            if st["card"] not in [c["id"] for c in cards]:
                fail(f"{w}: passo {i}: la carta {st['card']} non è sul tavolo")
        if "sound" in cfg and not isinstance(cfg["sound"], bool):
            fail(f"{w}: sound vale true o false")
        return                                        # le carte non hanno Turno: il resto dei controlli non vale
    if kind == "card" and cfg.get("tarot") not in TAROT_IDS:
        fail(f"{w}: tarot vuole un Tarocco, con la faccia fausta: {', '.join(TAROT_IDS)}")
    if kind == "layout" and "dice" not in cfg.get("hide", []) and len(cfg.get("start", {}).get("dice", [])) != 3:
        fail(f"{w}: la disposizione vuole start.dice, i tre dadi dell'esempio")
    hide = cfg.get("hide", [])
    for h in hide:
        if h not in ("tarots", "dice"):
            fail(f"{w}: hide vale tarots o dice")
    steps = cfg.get("steps") or []
    if steps and "dice" not in hide and not cfg.get("start", {}).get("dice") and steps[0].get("do") != "roll":
        fail(f"{w}: un tavolo dell'esempio vuole start.dice, o un primo passo roll")
    goal = cfg.get("goal")
    if goal is not None and (set(goal) - {"do", "tarot", "only"} or goal.get("do") not in GESTURES + ["roll", "trial", "swap_other"]
                             or goal.get("tarot", "talent") not in FACES):
        fail(f"{w}: goal vuole do (un gesto, roll o trial) e, per ritirare o sprigionare, tarot")
    if "rewind" in cfg and not isinstance(cfg["rewind"], bool):
        fail(f"{w}: rewind vale true o false")
    for m in cfg.get("modes", []):
        if m not in MODES:
            fail(f"{w}: modo '{m}' sconosciuto")
    for g in cfg.get("gestures", []):
        if g not in GESTURES:
            fail(f"{w}: gesto '{g}' sconosciuto")
    start = cfg.get("start", {})
    for k in set(start) - START_KEYS:
        fail(f"{w}: chiave sconosciuta in start, '{k}'")
    for v in start.get("dice", []):
        check_die(v, f"{w}, start.dice")
    if "dice" in start and len(start["dice"]) != 3:
        fail(f"{w}: start.dice vuole tre dadi")
    for k in ("hero", "other", "trial"):
        if k in start:
            check_die(start[k], f"{w}, start.{k}")
    check_tarots(start.get("tarots"), f"{w}, start.tarots")
    for i, step in enumerate(cfg.get("steps", []), 1):
        do = step.get("do")
        if do not in STEPS:
            fail(f"{w}: passo {i}, '{do}' sconosciuto")
        for k in set(step) - {"do", "say"} - set(STEPS[do]):
            fail(f"{w}: passo {i}, chiave '{k}' fuori posto")
        if "tarot" in step and step["tarot"] not in FACES:
            fail(f"{w}: passo {i}, '{step['tarot']}' non è una faccia dei Tarocchi")
        for k in ("to", "value"):
            if k in step:
                check_die(step[k], f"{w}, passo {i}")
    if "sound" in cfg and not isinstance(cfg["sound"], bool):
        fail(f"{w}: sound vale true o false")
    for i, c in enumerate(cfg.get("cast") or [], 1):
        if set(c) - {"id", "g", "tint"} or "id" not in c or c.get("tint", "") not in TINTS:
            fail(f"{w}: cast, voce {i}: servono id, g e, se serve, tint")
        check_die(c.get("g"), f"{w}, cast, voce {i}")
    for k, t in (cfg.get("tints") or {}).items():
        if k not in ("hero", "other") or t not in TINTS:
            fail(f"{w}: tints vale per hero e other, con {', '.join(x for x in TINTS if x)}")
    exp = cfg.get("expect", {})
    check_tarots(exp.get("tarots"), f"{w}, expect.tarots")
    if cfg.get("steps") and not exp:
        fail(f"{w}: ha dei passi ma non lo stato finale atteso (expect)")


class Tables:
    def __init__(self):
        self.dir = HERE / "table"
        self.configs = {}
        for p in sorted((HERE / "tables").glob("*.json")):
            cfg = json.loads(p.read_text(encoding="utf8"))
            check(p.stem, cfg)
            self.configs[p.stem] = cfg
        art = HERE / "assets" / "tarot"
        self.art = {}
        for p in sorted(art.glob("*.webp")) if art.exists() else []:
            if p.stem in FACES:
                self.art[p.stem] = p
            else:
                warn(f"assets/tarot/{p.name} non ha il nome di una faccia dei Tarocchi, ignorato.")
        sfx = HERE / "assets" / "sfx"
        self.sfx = {}
        for p in sorted(sfx.glob("*.mp3")) if sfx.exists() else []:
            if p.stem in SOUNDS:
                self.sfx[p.stem] = p
            else:
                warn(f"assets/sfx/{p.name} non è un suono previsto ({', '.join(SOUNDS)}), ignorato.")
        # illustrazioni e suoni si leggono una volta: contenuto e impronta per il ?v= (prima a ogni pagina)
        self.blobs = {f"assets/tarot/{f}.webp": p.read_bytes() for f, p in self.art.items()}
        self.blobs.update({f"assets/sfx/{s}.mp3": p.read_bytes() for s, p in self.sfx.items()})
        self.hashes = {rel: hashlib.sha1(b).hexdigest()[:8] for rel, b in self.blobs.items()}
        self.used = []

    # ---------- per la pagina in costruzione
    def reset(self):
        self.used = []

    def element(self, tid, noscript="", readings=None):
        """Il segnaposto che mount.js trasforma nel tavolo. readings: le frasi per grado di un righello, dal MANUAL."""
        if tid not in self.configs:
            fail(f"il richiamo > [!table] {tid} non ha una configurazione in build/tables/{tid}.json")
        if tid not in self.used:
            self.used.append(tid)
        ns = f"<noscript><p>{noscript}</p></noscript>" if noscript else ""
        data = f" data-readings='{html.escape(json.dumps(readings, ensure_ascii=False), quote=True)}'" if readings else ""
        return f"<div class='rnp-table' data-table='{tid}'{data}>{ns}</div>"

    def callout(self, title, rest):
        """> [!table] <id>: il nome del tavolo e basta, lo stato sta nella configurazione.
        Un righello può avere sotto il richiamo una tabella con una riga per grado: | 3 | No, ma... |.
        Le frasi restano nel MANUAL, così Obsidian e il PDF le mostrano; sul sito le legge il righello."""
        tid = title.strip()
        if not re.fullmatch(r"[a-z0-9-]+", tid):
            fail(f"> [!table] '{tid}': il nome del tavolo va in minuscolo, senza spazi")
        readings, question = {}, ""
        for x in rest:
            cells = [c.strip() for c in x.strip().strip("|").split("|")] if x.strip().startswith("|") else []
            # le frasi passano dalla stessa resa del testo del MANUAL: niente markdown o HTML crudi nel righello
            if len(cells) >= 2 and re.fullmatch(r"[1-6]", cells[0]):
                readings[cells[0]] = inline(cells[-1])
            elif len(cells) >= 2 and not readings and not set(cells[-1]) <= set("-: "):
                question = inline(cells[-1])  # l'intestazione: la domanda a cui rispondono le frasi
        if readings:
            if tid in self.configs and self.configs[tid].get("kind") != "ruler":
                fail(f"> [!table] {tid}: una tabella sotto il richiamo vale solo per un righello")
            if sorted(readings) != list("123456"):
                fail(f"> [!table] {tid}: la tabella vuole una riga per ogni grado, da 1 a 6")
            if question:
                readings["q"] = question
        elif any(x.strip() for x in rest):
            warn(f"> [!table] {tid}: il testo sotto il richiamo non si usa.")
        return self.element(tid, readings=readings or None)

    def page_data(self, L, root):
        """window.RNP.table: testi del motore, illustrazioni, configurazioni e testi dei tavoli della pagina."""
        return {"texts": L["table"],
                "art": {f: f"{root}assets/tarot/{f}.webp?v={self.hashes[f'assets/tarot/{f}.webp']}" for f in self.art},
                "sfx": {s: f"{root}assets/sfx/{s}.mp3?v={self.hashes[f'assets/sfx/{s}.mp3']}" for s in self.sfx},
                "tables": {t: dict({k: v for k, v in self.configs[t].items() if k not in PAGE_SKIP},
                                   texts=L["tables"].get(t, {})) for t in self.used},
                "actants": L["tables"].get("actants", {})}     # le carte degli Attanti degli esempi

    # ---------- file comuni
    def css(self):
        return strip_css((self.dir / "table.css").read_text(encoding="utf8").replace("\r\n", "\n"))

    def js(self, expose=False):
        """Il motore in un file solo. expose: per la verifica, rende visibili regole e motore (window.__rnp)."""
        parts = ["/* Tavoli interattivi di Roll&Play: file generato dalla build unendo build/table/, non si modifica qui. */",
                 "(() => {", '"use strict";']
        for m in MODULES:
            parts += [f"// ===== {m}", (self.dir / m).read_text(encoding="utf8").replace("\r\n", "\n").rstrip()]
        if expose:
            parts.append("window.__rnp = {Rules, Engine, Narrator};")
        parts.append("})();")
        return strip_js("\n".join(parts)) + "\n"

    def files(self):
        """{percorso in docs/: contenuto} dei file comuni dei tavoli. Il CSS è un file a parte, non
        ripetuto in ogni pagina: il browser lo tiene in cache tra la home e Prova un Turno."""
        return {"assets/table.js": self.js(), "assets/table.css": self.css(), **self.blobs}
