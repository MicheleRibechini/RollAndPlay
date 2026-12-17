#!/usr/bin/env python3
"""Build del sito Roll&Play, comune a tutti i setting.

Legge i MANUAL e i THEME dal vault e genera tutto il sito in docs/.
Uso e opzioni: vedi build/README.md.
"""
import argparse
import base64
import hashlib
import importlib.util
import datetime
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent

# tavoli interattivi: modulo a parte, build/tables.py (caricato dal percorso: build/tables/ è la cartella delle configurazioni)
_spec = importlib.util.spec_from_file_location("rnp_tables", HERE / "tables.py")
rnp_tables = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rnp_tables)
TABLES = rnp_tables.Tables()


# =====================================================================
# Utilita
# =====================================================================

def esc(s):
    return html.escape(s, quote=True)


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def roman(n):
    vals = [(10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out = ""
    for v, r in vals:
        while n >= v:
            out += r
            n -= v
    return out


def read_text(path):
    return Path(path).read_text(encoding="utf8").replace("\r\n", "\n")


WARNED = set()


def warn(msg):
    """Avviso su stderr, una volta sola per testo; muto nella prima passata."""
    if not CTX["quiet"] and msg not in WARNED:
        WARNED.add(msg)
        print("ATTENZIONE:", msg, file=sys.stderr)


def digest(data):
    """Impronta corta di un contenuto: il ?v= dei file, che cambia solo se cambia il file."""
    return hashlib.sha1(data.encode("utf8") if isinstance(data, str) else data).hexdigest()[:8]


# Stato della pagina in costruzione. La build gira in due passate per lingua: la prima, muta,
# raccoglie le ancore di ogni pagina; la seconda scrive il sito e risolve i wikilink con quelle.
CTX = {
    "quiet": False,
    "ids": set(),      # identificativi già usati nella pagina
    "anchors": {},     # slug del titolo -> identificativo (prima occorrenza)
    "page": None,      # nome del MANUAL della pagina, per esempio RNP-MANUAL
    "root": "",        # percorso relativo verso la radice di docs/
    "index": {},       # MANUAL -> {"path", "name", "anchors"}
}


def anchor_id(title, base=None):
    """Identificativo univoco nella pagina per un titolo; con base, un identificativo fisso (#play)."""
    s = base or slug(title) or "sezione"
    uid, n = s, 2
    while uid in CTX["ids"]:
        uid, n = f"{s}-{n}", n + 1
    CTX["ids"].add(uid)
    CTX["anchors"].setdefault(slug(title), uid)
    return uid


# =====================================================================
# Markdown (sottoinsieme usato nei MANUAL)
# =====================================================================

DIRECTIVE = "\x00rnp:"          # riga speciale lasciata da un commento %%rnp: nome%%
DIRECTIVES = {"compendio"}      # direttive di resa note (RNP-SITE, Formato dei MANUAL)
# il Vademecum A5 in PDF: fonte nel vault, copia in docs/, nome del file scaricato (RNP-SITE, Home)
VADEMECUM_SRC = "system/RNP-VADEMECUM.pdf"
VADEMECUM_OUT = "assets/vademecum.pdf"
VADEMECUM_NAME = "RollAndPlay-Vademecum.pdf"
APPS_DIR = HERE / "apps"   # app autonome del sito (RNP-SITE, App): build/apps/<id>/ -> docs/<id>/


def clean_markdown(text):
    """Toglie frontmatter e commenti %%...%%. Un commento direttiva (%%rnp: compendio%%) resta
    come riga speciale, che parse_page assegna al titolo sotto cui sta."""
    text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
    text = re.sub(r"%%\s*rnp:\s*([\w-]+)\s*%%", lambda m: f"\n{DIRECTIVE}{m.group(1).lower()}\n", text)
    text = re.sub(r"%%.*?%%", "", text, flags=re.S)
    return text


def wikilink(m):
    """[[MANUAL#Titolo|testo]] diventa un link del sito. Valgono solo i MANUAL; un link a un
    documento di lavoro resta testo, con un avviso (RNP-PROTOCOL, Sintassi dei MANUAL)."""
    raw = html.unescape(m.group(1))
    target, _, alias = raw.partition("|")
    file_, _, heading = target.partition("#")
    file_ = Path(file_.strip()).stem if file_.strip() else CTX["page"]
    # in un MANUAL tradotto vale anche il nome con il suffisso della lingua: [[RNP-MANUAL-EN#...]] = [[RNP-MANUAL#...]]
    base = re.sub(r"-[A-Z]{2}$", "", file_)
    if file_ not in CTX["index"] and base in CTX["index"]:
        file_ = base
    heading = heading.split("#")[-1].strip()          # [[F#A#B]]: conta l'ultimo titolo
    if heading.startswith("^"):                       # rimando a un blocco: si va alla pagina
        heading = ""
    entry = CTX["index"].get(file_)
    text = alias.strip() or heading or (entry["name"] if entry else file_)
    if not entry:
        if CTX["index"]:
            warn(f"{CTX['page']}: wikilink a '{file_}', che non è un MANUAL pubblicato: resta testo.")
        return esc(text)
    href = "" if file_ == CTX["page"] else CTX["root"] + entry["path"]
    if heading:
        aid = entry["anchors"].get(slug(heading))
        if aid:
            href += f"#{aid}"
        else:
            warn(f"{CTX['page']}: wikilink a '{file_}#{heading}', titolo non trovato: porta alla pagina.")
    return f"<a href='{esc(href or '#')}'>{esc(text)}</a>"


def link_md(m):
    """Link markdown. Un link a Prova un Turno si apre in una scheda nuova, così il lettore non perde
    il punto del manuale in cui era (RNP-SITE, Home)."""
    text, href = m.group(1), m.group(2)
    new_tab = ' target="_blank" rel="noopener"' if re.match(r"^(\.\./)*prova/", href) else ""
    return f'<a href="{href}"{new_tab}>{text}</a>'


def inline(s):
    s = re.sub(r"!\[\[[^\[\]]*\]\]", "", s)           # niente embed nei MANUAL
    s = esc(s)
    s = re.sub(r"\[\[([^\[\]]+?)\]\]", wikilink, s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link_md, s)
    s = re.sub(r"\*\*\*(.+?)\*\*\*", r"<strong><em>\1</em></strong>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", s)
    return s


# i tavoli usano gli stessi avvisi (muti nella prima passata, una volta per testo) e la stessa resa del testo
rnp_tables.warn = warn
rnp_tables.inline = inline


def parse_page(text):
    """Divide un MANUAL in titolo (#), apertura, sezioni (##) e sottosezioni (###)."""
    page = {"title": "", "intro": [], "sections": []}
    for ln in clean_markdown(text).split("\n"):
        if ln.startswith(DIRECTIVE):
            # direttiva di resa: vale per il titolo sotto cui sta
            name = ln[len(DIRECTIVE):].strip()
            if name not in DIRECTIVES:
                warn(f"direttiva sconosciuta '%%rnp: {name}%%', ignorata.")
            secs = page["sections"]
            tgt = (secs[-1]["subs"][-1] if secs[-1]["subs"] else secs[-1]) if secs else page
            tgt.setdefault("directives", []).append(name)
        elif ln.startswith("# "):
            page["title"] = ln[2:].strip()
        elif ln.startswith("## "):
            page["sections"].append({"title": ln[3:].strip(), "intro": [], "subs": []})
        elif ln.startswith("### ") and page["sections"]:
            page["sections"][-1]["subs"].append({"title": ln[4:].strip(), "lines": []})
        elif page["sections"]:
            sec = page["sections"][-1]
            (sec["subs"][-1]["lines"] if sec["subs"] else sec["intro"]).append(ln)
        else:
            page["intro"].append(ln)
    return page


def is_empty(lines):
    return not any(ln.strip() for ln in lines)


def parse_items(block_lines):
    """Elenco puntato con voci annidate di due spazi e righe di continuazione."""
    items = []
    for ln in block_lines:
        m = re.match(r"^(\s*)- (.*)$", ln)
        if m:
            item = {"text": m.group(2), "extra": [], "children": []}
            if len(m.group(1)) // 2 == 0 or not items:
                items.append(item)
            else:
                items[-1]["children"].append(item)
        elif items:
            tgt = items[-1]["children"][-1] if items[-1]["children"] else items[-1]
            tgt["extra"].append(ln.strip())
    return items


def blocks(lines):
    """Raggruppa le righe in blocchi: p, h4, h5, ul, ol, table, callout."""
    res, i, L = [], 0, lines
    starts = r"^(\s*- |\d+\. |\||>|#{4,5} )"
    while i < len(L):
        ln = L[i]
        if not ln.strip():
            i += 1
        elif ln.startswith("##### "):
            res.append(("h5", [ln[6:].strip()]))
            i += 1
        elif ln.startswith("#### "):
            res.append(("h4", [ln[5:].strip()]))
            i += 1
        elif re.match(r"^\s*- ", ln):
            j = i
            while j < len(L) and L[j].strip() and (re.match(r"^\s*- ", L[j]) or L[j].startswith("  ")):
                j += 1
            res.append(("ul", L[i:j]))
            i = j
        elif re.match(r"^\d+\. ", ln):
            j = i
            while j < len(L) and re.match(r"^\d+\. ", L[j]):
                j += 1
            res.append(("ol", L[i:j]))
            i = j
        else:
            for kind, pre in (("table", "|"), ("callout", ">")):
                if ln.startswith(pre):
                    j = i
                    while j < len(L) and L[j].startswith(pre):
                        j += 1
                    res.append((kind, L[i:j]))
                    i = j
                    break
            else:
                j = i
                while j < len(L) and L[j].strip() and not re.match(starts, L[j]):
                    j += 1
                res.append(("p", L[i:j]))
                i = j
    return res


def render_list(items, ordered=False):
    tag = "ol" if ordered else "ul"
    out = [f"<{tag}>"]
    for it in items:
        inner = inline(it["text"])
        for ex in it["extra"]:
            inner += "<br>" + inline(ex)
        if it["children"]:
            inner += render_list(it["children"])
        out.append(f"<li>{inner}</li>")
    out.append(f"</{tag}>")
    return "".join(out)


def table_rows(rows_raw):
    # una barra scritta \| (per esempio nell'alias di un wikilink) non divide le celle
    rows = [[c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", r.strip().strip("|"))]
            for r in rows_raw]
    return [r for r in rows if not all(re.fullmatch(r":?-+:?", c) for c in r)]


def render_table(rows_raw, merge=False):
    """Tabella markdown. Con merge, le celle vicine uguali e non vuote di una riga si uniscono."""
    rows = table_rows(rows_raw)
    head, body = rows[0], rows[1:]
    # una tabella larga esce dalla colonna di testo e scorre in orizzontale (RNP-SITE, Principi);
    # nel gioco in una pagina (merge) le tabelle seguono le regole del compendio
    wide = " tw-wide" if not merge and len(head) > 4 else ""
    # da telefono una tabella con quattro colonne o più diventa una scheda per riga (RNP-SITE, Principi)
    cards = " tw-cards" if not merge and len(head) >= 4 else ""
    labels = [re.sub(r"<[^>]+>", "", inline(c)) for c in head]
    t = f"<div class='table-wrap{wide}{cards}'><table><thead><tr>"
    t += "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"
    for r in body:
        cells, i = [], 0
        while i < len(r):
            j = i + 1
            while merge and r[i] and j < len(r) and r[j] == r[i]:
                j += 1
            span = f" colspan='{j - i}'" if j - i > 1 else ""
            lab = f" data-label='{labels[i]}'" if cards and i < len(labels) else ""
            cells.append(f"<td{span}{lab}>{inline(r[i])}</td>")
            i = j
        t += "<tr>" + "".join(cells) + "</tr>"
    return t + "</tbody></table></div>"


def sub_title(title):
    """Titolo di sottosezione: un numero di tappa iniziale ("4. La Sorte") va in colore accento."""
    m = re.match(r"^(\d+)\.\s+(.*)$", title)
    if m:
        return f"<span class='sub-num'>{m.group(1)}</span>{inline(m.group(2))}"
    return inline(title)


def render_callout(lines, merge=False):
    content = [re.sub(r"^>\s?", "", x) for x in lines]
    kind, title = "note", ""
    m = re.match(r"\[!(\w+)\][+-]?\s*(.*)", content[0])
    if m:
        kind, title = m.group(1).lower(), m.group(2)
        content = content[1:]
    if kind == "table":
        # richiamo di un tavolo interattivo (RNP-SITE, Tavoli interattivi): solo il nome, lo stato è nella configurazione
        return TABLES.callout(title, content)
    head = f"<div class='callout-title'>{inline(title)}</div>" if title else ""
    if kind == "lead":
        # sottotitolo fuori dalla testa di una sottosezione: resta una riga d'invito nel testo
        text = " ".join(x.strip() for x in [title] + content if x.strip())
        return f"<p class='sub-lead lead-inline'>{inline(text)}</p>"
    if kind in ("example", "scroll"):
        # esempi di gioco ([!example]; [!scroll] è il nome di prima): ogni battuta e ogni azione va su una riga sua, come in Obsidian
        body = "".join(f"<p>{inline(x.strip())}</p>" for x in content if x.strip())
    else:
        body = render_blocks(content, merge)
    return f"<aside class='callout callout-{esc(kind)}'>{head}{body}</aside>"


def render_blocks(lines, merge=False):
    return render_blocks_list(blocks(lines), merge)


def render_blocks_list(blist, merge=False):
    out = []
    for kind, bl in blist:
        if kind == "p":
            out.append(f"<p>{inline(' '.join(x.strip() for x in bl))}</p>")
        elif kind == "h4":
            out.append(f"<h4>{inline(bl[0])}</h4>")
        elif kind == "h5":
            out.append(f"<h5>{inline(bl[0])}</h5>")
        elif kind == "ul":
            out.append(render_list(parse_items(bl)))
        elif kind == "ol":
            items = [{"text": re.sub(r"^\d+\. ", "", x), "extra": [], "children": []} for x in bl]
            out.append(render_list(items, ordered=True))
        elif kind == "table":
            out.append(render_table(bl, merge))
        elif kind == "callout":
            out.append(render_callout(bl, merge))
    return "".join(out)


def render_prose(blist):
    """Blocchi di testo nella colonna, con il titoletto laterale (#####): il titoletto sta
    nello spazio a sinistra della colonna e una linea accompagna i blocchi che lo seguono,
    fino al titolo successivo (RNP-SITE, Formato dei MANUAL; RNP-THEME, Impaginazione)."""
    out, side = [], None

    def close():
        if side:
            title, inner = side
            out.append(f"<div class='side-block'><h5 class='side-h'>{inline(title)}</h5>"
                       f"<div class='side-body'>{''.join(inner)}</div></div>")

    for kind, bl in blist:
        if kind == "h5":
            close()
            side = (bl[0], [])
            continue
        html_ = render_blocks_list([(kind, bl)])
        (side[1] if side else out).append(html_)
    close()
    return f"<div class='prose'>{''.join(out)}</div>" if out else ""


def render_body(lines):
    """Corpo di una sezione o sottosezione: testo nella colonna e titoli interni (####)
    apribili e chiudibili, aperti all'inizio."""
    groups, cur = [], {"title": None, "blocks": []}
    for kind, bl in blocks(lines):
        if kind == "h4":
            groups.append(cur)
            cur = {"title": bl[0], "blocks": []}
        else:
            cur["blocks"].append((kind, bl))
    groups.append(cur)
    out = []
    for g in groups:
        body = render_prose(g["blocks"])
        if g["title"] is None:
            out.append(body)
        else:
            out.append(f"<details class='h4' id='{anchor_id(g['title'])}' open><summary><h4>{inline(g['title'])}</h4>"
                       f"</summary>{body}</details>")
    return "".join(out)


def prose(html_):
    return f"<div class='prose'>{html_}</div>" if html_ else ""


def split_lead(lines):
    """Sottotitolo di una sottosezione: il callout > [!lead] in testa (RNP-SITE, Formato dei MANUAL).
    Restituisce (sottotitolo, righe restanti)."""
    i = next((k for k, ln in enumerate(lines) if ln.strip()), None)
    if i is None or not re.match(r"^>\s*\[!lead\]", lines[i], re.I):
        return None, lines
    j = i
    while j < len(lines) and lines[j].startswith(">"):
        j += 1
    content = [re.sub(r"^>\s?", "", x) for x in lines[i:j]]
    content[0] = re.sub(r"^\[!lead\][+-]?\s*", "", content[0], flags=re.I)
    return " ".join(x.strip() for x in content if x.strip()), lines[:i] + lines[j:]


def render_nucleus(lines):
    """Il gioco in una pagina: pagine (####) divise in riquadri (#####), impaginate a colonne.

    Un riquadro con una tabella di più di quattro colonne prende tutta la larghezza della pagina.
    Nelle tabelle le celle uguali vicine si uniscono. Vedi RNP-SITE, Il gioco in una pagina.
    """
    pages, cur = [], None
    for ln in lines:
        if ln.startswith("#### "):
            cur = {"title": ln[5:].strip(), "boxes": [{"title": "", "lines": []}]}
            pages.append(cur)
        elif ln.startswith("##### ") and cur:
            cur["boxes"].append({"title": ln[6:].strip(), "lines": []})
        elif cur:
            cur["boxes"][-1]["lines"].append(ln)
    if not pages:
        return render_blocks(lines)
    out = []
    for n, pg in enumerate(pages, 1):
        boxes = []
        for b in pg["boxes"]:
            if not b["title"] and is_empty(b["lines"]):
                continue
            wide = any(kind == "table" and len(table_rows(bl)[0]) > 4 for kind, bl in blocks(b["lines"]))
            head = f"<h5 class='nb-h'>{inline(b['title'])}</h5>" if b["title"] else ""
            boxes.append(f"<section class='nb{' nb-wide' if wide else ''}'>{head}{render_blocks(b['lines'], merge=True)}</section>")
        out.append(f"<article class='np' id='{anchor_id(pg['title'])}'><header class='np-h'><span class='num'>{roman(n)}</span>"
                   f"<span class='np-title'>{inline(pg['title'])}</span></header>"
                   f"<div class='np-body'>{''.join(boxes)}</div></article>")
    return f"<div class='nucleus'>{''.join(out)}</div>"


# =====================================================================
# Tema: palette dai THEME
# =====================================================================

THEME_MODES = {"chiaro": "light", "scuro": "dark"}  # parola nel titolo ### del THEME


def read_themes(path):
    """Temi di un THEME, in ordine: uno per ogni titolo ### con "chiaro" o "scuro" e una tabella di palette.
    Il resto del titolo dopo la parola è la variante ("### Tema scuro (acciaio)" -> "acciaio"), così un setting
    può avere quanti temi vuole. Una riga `--texture` con un nome (es. `acciaio`) dà al tema la trama di fondo
    omonima di site.css. Una riga `--ornament` con un segno tra virgolette lo mette sotto il titolo della testata
    al posto di ✠. Una riga `--font-display`, `--font-head` o `--font-body` dà il font (valore CSS nel primo
    codice, famiglia di Google Fonts nel secondo, es. `Inter:ital,wght@0,400;1,400`). Ogni tema: {mode, variant, vars,
    texture, fonts}."""
    themes, cur = [], None
    if not path or not Path(path).exists():
        return themes
    for ln in read_text(path).split("\n"):
        if ln.startswith("#"):
            cur = None
            low = ln.lower()
            if ln.startswith("### "):
                for word, mode in THEME_MODES.items():
                    if word in low:
                        variant = low.split(word, 1)[1].strip(" ()-:")
                        cur = {"mode": mode, "variant": variant, "vars": {}, "texture": None, "fonts": set()}
                        themes.append(cur)
                        break
        elif cur is not None and ln.startswith("|"):
            m = re.search(r"`(--[\w-]+)`.*?`(#[0-9a-fA-F]{3,8}|rgba?\([^`]*\))`", ln)
            if m:
                cur["vars"][m.group(1)] = m.group(2)
            t = re.search(r"`--texture`.*?`([a-z][\w-]*)`", ln)
            if t:
                cur["texture"] = t.group(1)
            f = re.search(r"`(--font-[\w-]+|--ornament)`.*?`([^`]+)`", ln)
            if f:
                cur["vars"][f.group(1)] = f.group(2)
                g = re.findall(r"`([A-Z][A-Za-z0-9 ]+(?::[a-z,]+@[\d.,;]+)?)`", ln)
                if g and f.group(1).startswith("--font-"):
                    cur["fonts"].add(g[-1])
    return [t for t in themes if t["vars"]]


def read_palette(path):
    """La palette di base di un THEME: il primo tema chiaro e il primo scuro, {light: {...}, dark: {...}}."""
    pal = {"light": {}, "dark": {}}
    for t in read_themes(path):
        if not pal[t["mode"]]:
            pal[t["mode"]] = t["vars"]
    return pal


def palette_css(pal, selector_light=":root", selector_dark=':root[data-theme="dark"]'):
    def decl(d):
        return ";".join(f"{k}:{v}" for k, v in d.items())
    css = []
    if pal["light"]:
        css.append(f"{selector_light}{{{decl(pal['light'])}}}")
    if pal["dark"]:
        css.append(f"{selector_dark}{{{decl(pal['dark'])}}}")
        auto = ':root:not([data-theme="light"])' if selector_light == ":root" else selector_light
        css.append(f"@media (prefers-color-scheme: dark){{{auto}{{{decl(pal['dark'])}}}}}")
    return "\n".join(css)


# =====================================================================
# Font ospitati sul sito
# =====================================================================

FONT_CACHE = HERE / "fonts"            # copia dei font nel repo: la build va in rete solo se cambiano le famiglie
FONT_SUBSETS = ("latin", "latin-ext")  # i testi sono in alfabeto latino: niente cirillico, greco, vietnamita
FONT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"


def local_fonts(fams):
    """Scarica da Google Fonts i file woff2 delle famiglie (solo FONT_SUBSETS) e scrive fonts.css con
    indirizzi locali, tutto in build/fonts/. Va in rete solo per le famiglie nuove o cambiate: quelle già
    presenti tengono i loro file, così aggiungere un font non riscarica (e non cambia) quelli degli altri.
    Ritorna {nome file: byte} dei soli file usati, fonts.css compreso."""
    import urllib.request
    spec = "\n".join(fams) + "\n"
    css_path, spec_path = FONT_CACHE / "fonts.css", FONT_CACHE / "families.txt"
    face_re = r"/\*\s*([\w-]+)\s*\*/\s*(@font-face\s*\{[^}]*\})"
    if not (spec_path.exists() and spec_path.read_text("utf8") == spec and css_path.exists()):
        def get(url):
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": FONT_UA}), timeout=60) as r:
                return r.read()
        def family(face):
            return re.search(r"font-family:\s*'([^']+)'", face).group(1)
        # blocchi già in cache, per nome di famiglia, validi se la riga di families.txt non è cambiata
        old_specs = set(spec_path.read_text("utf8").split("\n")) if spec_path.exists() else set()
        cached = {}
        if css_path.exists():
            for subset, face in re.findall(face_re, css_path.read_text("utf8")):
                cached.setdefault(family(face), []).append(f"/* {subset} */\n{face}")
        FONT_CACHE.mkdir(exist_ok=True)
        out = ["/* Font dei temi e delle app, ospitati sul sito (RNP-SITE, Privacy). Generato da build-site.py: non si modifica a mano. */"]
        fetched = []
        for f in fams:
            name = f.split(":")[0]
            if f in old_specs and name in cached:
                out += cached[name]
                continue
            try:
                src = get(f"https://fonts.googleapis.com/css2?family={f.replace(' ', '+')}&display=swap").decode("utf8")
            except Exception as e:
                sys.exit(f"font: non riesco a scaricare {name} da Google Fonts ({e}). Servono la rete o build/fonts/ aggiornata.")
            for subset, face in re.findall(face_re, src):
                if subset not in FONT_SUBSETS:
                    continue
                def local(m):
                    fname = hashlib.sha1(m.group(1).encode()).hexdigest()[:16] + ".woff2"
                    if not (FONT_CACHE / fname).exists():
                        (FONT_CACHE / fname).write_bytes(get(m.group(1)))
                    return f"url({fname})"
                out.append(f"/* {subset} */\n" + re.sub(r"url\((https://[^)]+)\)", local, face))
            fetched.append(name)
        css_path.write_text("\n".join(out) + "\n", encoding="utf8", newline="\n")
        spec_path.write_text(spec, encoding="utf8", newline="\n")
        if fetched:
            print("font scaricati in build/fonts/:", ", ".join(fetched))
    css = css_path.read_text("utf8")
    files = {"fonts.css": css}
    for name in sorted(set(re.findall(r"url\(([0-9a-f]{16}\.woff2)\)", css))):
        files[name] = (FONT_CACHE / name).read_bytes()
    return files


# =====================================================================
# Creazione interattiva
# =====================================================================

class Creation:
    """Trasforma una sezione di creazione in opzioni con codici indipendenti dalla lingua.

    Una pagina può avere più creazioni: quella dell'Eroe (kind "hero") e quella della Squadra
    (kind "squad"), ognuna con un suo identificativo (cid) che separa campi, scelte e scheda.
    Le liste delle categorie sono condivise tra le creazioni della pagina, così un Tratto della
    Squadra può avere come parametro una categoria dell'Eroe, per esempio (Società).
    """

    def __init__(self, section, lang, disabled_codes, kind="hero", shared_lists=None):
        self.sec = section
        self.kind = kind
        self.cid = kind
        self.P = {k: re.compile(v) for k, v in lang["parse"].items()
                  if k not in ("creation_prefix", "examples_open")}
        self.open_word = lang["parse"]["examples_open"]
        self.terms = lang["terms"]
        self.ui = lang["ui"]
        self.t = lambda key: self.ui[f"{kind}_{key}"]   # testi che cambiano tra Eroe e Squadra
        self.disabled = set(disabled_codes)
        self.meta = [{"key": "name", "label": self.t("sheet_name"), "type": ""},
                     {"key": "goal", "label": self.t("sheet_goal"), "type": ""}]
        self.labels = {}          # "namespace/codice" -> etichetta
        self.lists = shared_lists if shared_lists is not None else {}  # categoria -> [(codice, nome)]
        for sub in section["subs"]:
            m = self.P["step"].match(sub["title"])
            if m:
                self.lists[m.group(2)] = [(self.code(base), base) for _, base, _, _ in self.names(sub)]

    def rname(self, cat):
        """Nome del gruppo di radio: diverso per ogni creazione della pagina."""
        return f"{self.cid}-{cat}"

    def code(self, word):
        """Codice di un termine, uguale in ogni lingua: dalla tabella terms del file di lingua, se no lo slug.
        Una lingua nuova mappa le sue parole sui codici di oggi ("Ballad": "ballata"), così le schede salvate restano valide."""
        return self.terms.get(word, slug(word))

    @staticmethod
    def split_name(item_text):
        m = re.match(r"\*\*(.+?):\*\*\s*(.*)$", item_text)
        full, desc = (m.group(1), m.group(2)) if m else (item_text, "")
        pm = re.match(r"^(.*?)\s*\((.+)\)$", full)
        base, param = (pm.group(1), pm.group(2)) if pm else (full, None)
        return full, base, param, desc[:1].upper() + desc[1:]

    def names(self, sub):
        out = []
        for kind, bl in blocks(sub["lines"]):
            if kind == "ul":
                out += [self.split_name(it["text"]) for it in parse_items(bl)]
        return out

    def label(self, ns, code, text):
        self.labels[f"{ns}/{code}"] = text

    def select(self, cat, key, options, open_ended, ns):
        ui = self.ui
        opts = "".join(f"<option value='{esc(c)}'>{esc(t)}</option>" for c, t in options)
        for c, t in options:
            self.label(ns, c, t)
        other = f"<option value='__other'>{esc(ui['other'])}</option>" if open_ended else ""
        return (f"<select data-sub='{cat}' data-key='{esc(key)}' data-ns='{esc(ns)}'>"
                f"<option value=''>{esc(ui['choose'])}</option>{opts}{other}</select>")

    def option(self, cat, it):
        ui = self.ui
        full, base, param, desc = self.split_name(it["text"])
        code = self.code(base)
        self.label(cat, code, full)
        disabled = code in self.disabled
        sub_html = ""
        if it["children"]:
            forms = []
            for ch in it["children"]:
                cfull, _, cparam, cdesc = self.split_name(ch["text"])
                fcode = self.code(cparam or cfull)
                self.label(f"{cat}/{code}", fcode, cfull)
                beast, extra = "", []
                for ex in ch["extra"]:
                    bm = self.P["beasts"].match(ex)
                    if bm:
                        names = [b.strip() for b in bm.group(1).split(",") if b.strip()]
                        beast = (f"<label class='sub-label'>{esc(ui['beast'])} "
                                 + self.select(cat, "beast", [(self.code(re.sub(r"\s*\(.*\)$", "", b)), b) for b in names],
                                             False, "beast")
                                 + "</label>")
                    else:
                        extra.append(ex)
                text = " ".join([cdesc] + extra)
                forms.append(
                    f"<div class='form-opt'><input type='radio' name='{self.rname(cat)}-form' value='{fcode}'"
                    f" aria-label='{esc(cparam or cfull)}'>"
                    f"<span class='form-name'>{esc(cparam or cfull)}</span>"
                    f"<span class='form-desc'>{inline(text)}</span>{beast}</div>")
            sub_html = (f"<div class='subchoice'><div class='sub-title'>{esc(ui['form_title'])}</div>"
                        f"{''.join(forms)}</div>")
        elif param:
            key = self.code(param)
            m = self.P["examples"].search(desc)
            if m:
                parts = [p.strip() for p in self.P["list_split"].split(m.group(1)) if p.strip()]
                options, open_ended, ns = [(self.code(p), p) for p in parts], self.open_word in m.group(0), key
            elif param in self.lists:
                options, open_ended, ns = self.lists[param], False, self.code(param)
            else:
                options, open_ended, ns = [], True, key
            sub_html = (f"<div class='subchoice'><label class='sub-label'>{esc(param)} "
                        + self.select(cat, key, options, open_ended, ns) + "</label>"
                        f"<input class='other-input' type='text' placeholder='{esc(ui['other_placeholder'])}'"
                        f" data-other='{cat}' data-key='{esc(key)}' hidden></div>")
        dis = " disabled" if disabled else ""
        badge = f"<span class='badge'>{esc(ui['only_experience'])}</span>" if disabled else ""
        return (f"<div class='option{' is-disabled' if disabled else ''}' data-cat='{cat}'>"
                f"<div class='option-head'><input type='radio' name='{self.rname(cat)}' value='{code}'"
                f" aria-label='{esc(full)}'{dis}>"
                f"<span class='option-name'>{esc(full)}</span>{badge}</div>"
                f"<div class='option-desc'>{inline(desc)}</div>{sub_html}</div>")

    def step(self, sub):
        ui = self.ui
        if self.P["step_zero"].match(sub["title"]):
            c, t = self.cid, self.t
            return render_blocks(sub["lines"]) + (
                f"<div class='field'><label for='{c}-name'>{esc(t('name'))}</label>"
                f"<input id='{c}-name' type='text' data-field='name' placeholder='{esc(t('name_placeholder'))}'></div>"
                # Obiettivi: una riga per Obiettivo, con + per aggiungerne e × per toglierne (RNP-SITE)
                f"<div class='field goals'><label for='{c}-goal'>{esc(t('goal'))}</label>"
                f"<div class='goal-row'><input id='{c}-goal' type='text' data-goal placeholder='{esc(t('goal_placeholder'))}'>"
                f"<button type='button' class='goal-del' aria-label='{esc(ui['goal_remove'])}' title='{esc(ui['goal_remove'])}'>×</button></div>"
                f"<button type='button' class='goal-add'>+ {esc(ui['goal_add'])}</button></div>")
        m = self.P["step"].match(sub["title"])
        if not m:
            return render_blocks(sub["lines"])
        cat_word, type_word = m.group(2), m.group(3)
        cat = self.code(cat_word)
        self.meta.append({"key": cat, "label": cat_word, "type": type_word})
        out = []
        for kind, bl in blocks(sub["lines"]):
            if kind == "ul":
                out.append("<div class='options'>"
                           + "".join(self.option(cat, it) for it in parse_items(bl)) + "</div>")
            else:
                out.append(render_blocks(bl))
        return "".join(out)

    def sheet(self):
        """Scheda riepilogativa. Per l'Eroe anche il tasto per crearne un altro e l'elenco degli
        Eroi già creati nel browser (RNP-SITE, Funzioni del viewer)."""
        ui = self.ui
        new = (f"<button type='button' class='new-hero'>{esc(ui['new_hero'])}</button>"
               if self.kind == "hero" else "")
        saved = (f"<section class='saved-heroes' hidden><h4>{esc(ui['saved_heroes'])}</h4>"
                 f"<ul class='saved-list'></ul></section>" if self.kind == "hero" else "")
        return (f"<section class='sheet' id='{self.cid}-sheet' aria-live='polite'><h3>{esc(self.t('sheet_title'))}</h3>"
                f"<dl class='sheet-list'></dl><div class='sheet-actions'>{new}"
                f"<button type='button' class='copy-sheet'>{esc(ui['copy_sheet'])}</button>"
                f"<button type='button' class='reset-sheet ghost'>{esc(ui['reset_sheet'])}</button></div>"
                f"<p class='sheet-msg'></p>{saved}</section>")

    def data(self, storage_key):
        d = {"id": self.cid, "kind": self.kind, "key": storage_key, "meta": self.meta, "labels": self.labels,
             "not_own": getattr(self, "not_own", [])}
        if self.kind == "hero":
            d["list_key"] = storage_key.replace("rnp-sheet-", "rnp-heroes-", 1)
        return d


# =====================================================================
# Pagine
# =====================================================================

class Site:
    def __init__(self, vault, out, manual_overrides, bump=False):
        self.vault = Path(vault)
        self.out = Path(out)
        self.overrides = manual_overrides
        self.config = json.loads(read_text(HERE / "site.json"))
        self.css = read_text(HERE / "assets" / "site.css")
        self.js = read_text(HERE / "assets" / "site.js")
        self.palette = read_palette(self.vault / "system" / "RNP-THEME.md")
        # versione della build, ora di Roma (RNP-PROTOCOL, Versioning); senza tzdata usa l'ora locale
        try:
            from zoneinfo import ZoneInfo
            now = datetime.datetime.now(ZoneInfo("Europe/Rome"))
        except Exception:
            now = datetime.datetime.now()
        self.version = now.strftime("%y%m%d-%H%M%S")
        # numero di versione X.Y da site.json; con --bump sale di 1 nella seconda cifra (RNP-PROTOCOL, Versioning).
        # site.json si riscrive solo a build riuscita (build()), così una build fallita non brucia un numero
        self.release = str(self.config.get("version", "0.1"))
        self.bump = bump
        if bump:
            major, minor = self.release.split(".")
            self.release = f"{major}.{int(minor) + 1}"
        if not self.palette["light"]:
            sys.exit("RNP-THEME: palette chiara non trovata.")
        if not self.palette["dark"]:
            warn("RNP-THEME: palette scura non definita, il tema scuro usa la chiara.")
        self.languages = self.load_languages()
        self.settings = self.find_settings()
        self.theme_groups = self.find_themes()
        self.apps = self.load_apps()
        self.font_files = self.google_fonts()
        unknown = set(self.overrides) - {s["code"] for s in self.settings}
        if unknown:
            warn(f"--manual: {', '.join(sorted(unknown))} non è un setting del vault, ignorato.")
        self.hashes = {}      # percorso in docs/ -> impronta, per il ?v= dei link (build())
        self.cards = self.load_cards()
        self.card_by_code = {c["code"]: c for c in self.cards}
        self.page_rel = ""    # cartella della pagina in corso, uguale in ogni lingua ("", "prova/", "drustvar/")

    # ---------- lingue (RNP-SITE, Lingue)

    def load_languages(self):
        """Le lingue del selettore, in ordine, da site.json: [{code, name, flag, upcoming}].
        Attiva = senza "upcoming" e con i suoi testi in i18n/<codice>/: la build ne genera le pagine.
        In arrivo = "upcoming": si vede nel selettore, spenta, con l'etichetta In arrivo, e non genera niente.
        name è il nome della lingua in quella lingua (English, non Inglese); flag è il file assets/flags/<flag>.svg."""
        res = []
        for e in self.config.get("languages", []):
            e = {"code": e} if isinstance(e, str) else dict(e)   # formato vecchio: solo il codice
            code = e["code"]
            e.setdefault("name", code.upper())
            e.setdefault("flag", code)
            e["upcoming"] = bool(e.get("upcoming"))
            if not e["upcoming"] and not (HERE / "i18n" / code / "site.json").is_file():
                warn(f"site.json: la lingua '{code}' non ha i testi in build/i18n/{code}/, la mostro come in arrivo.")
                e["upcoming"] = True
            if e["flag"] and not (HERE / "assets" / "flags" / f"{e['flag']}.svg").is_file():
                warn(f"site.json: manca build/assets/flags/{e['flag']}.svg, la lingua '{code}' resta senza bandiera.")
                e["flag"] = None
            res.append(e)
        default = self.config["default_language"]
        if not any(e["code"] == default and not e["upcoming"] for e in res):
            sys.exit(f"site.json: la lingua di default '{default}' deve essere tra le lingue attive.")
        return res

    def active_languages(self):
        return [e for e in self.languages if not e["upcoming"]]

    def localized(self, path, L):
        """La fonte nel vault per la lingua della pagina. Per la lingua di default il file stesso; per le altre
        il file con il suffisso della lingua accanto all'originale (RNP-MANUAL.md -> RNP-MANUAL-EN.md).
        Se la traduzione manca si usa l'originale, con un avviso: il sito resta completo, ma in quella lingua
        la pagina esce in italiano."""
        path = Path(path)
        if L["lang"] == self.config["default_language"]:
            return path
        loc = path.with_name(f"{path.stem}-{L['lang'].upper()}{path.suffix}")
        if loc.is_file():
            return loc
        if path.is_file():
            warn(f"manca {loc.name} ({L['lang']}): uso {path.name}, nella lingua di default.")
        return path

    def lang_href(self, root, code):
        """Indirizzo della pagina in corso in un'altra lingua: dalla radice di docs/ alla cartella della lingua."""
        base = "" if code == self.config["default_language"] else f"{code}/"
        return f"{root}{base}{self.page_rel}"

    def lang_menu(self, L, root):
        """Il selettore della lingua, accanto al tema: bandiera e codice della lingua in corso; nella tendina
        le lingue attive (stessa pagina nell'altra lingua) e quelle in arrivo, visibili ma spente."""
        ui = L["ui"]

        def flag(e):
            return (f"<img class='lang-flag' src='{self.asset(root, 'flags/' + e['flag'] + '.svg')}' alt='' width='20' height='14'>"
                    if e["flag"] else "<span class='lang-flag is-none' aria-hidden='true'></span>")
        cur = next(e for e in self.languages if e["code"] == L["lang"])
        items = []
        for e in self.languages:
            label = f"{flag(e)}<span class='lang-name'>{esc(e['name'])}</span>"
            if e["upcoming"]:
                items.append(f"<span class='lang-item is-soon' role='menuitem' aria-disabled='true' lang='{e['code']}'>{label}"
                             f"<span class='tag'>{esc(ui['coming_soon'])}</span></span>")
            elif e["code"] == L["lang"]:
                items.append(f"<span class='lang-item is-current' role='menuitemradio' aria-checked='true' lang='{e['code']}'>{label}</span>")
            else:
                items.append(f"<a class='lang-item' role='menuitemradio' aria-checked='false' lang='{e['code']}' hreflang='{e['code']}'"
                             f" href='{self.lang_href(root, e['code'])}'>{label}</a>")
        return (f"<div class='lang-pick'><button type='button' class='lang-toggle' aria-haspopup='true' aria-expanded='false'"
                f" aria-label=\"{esc(ui['language'])}: {esc(cur['name'])}\" title=\"{esc(ui['language'])}\">{flag(cur)}"
                f"<span class='lang-code'>{esc(cur['code'].upper())}</span></button>"
                f"<div class='lang-menu' role='menu' aria-label=\"{esc(ui['language'])}\" hidden>{''.join(items)}</div></div>")

    def lang_links(self, root):
        """<link rel=alternate hreflang> verso la stessa pagina nelle altre lingue attive, per i motori di ricerca.
        Vogliono indirizzi completi: servono base_url in site.json e almeno due lingue attive, se no niente."""
        base_url = self.config.get("base_url", "").rstrip("/")
        active = self.active_languages()
        if not base_url or len(active) < 2:
            return ""
        def url(code):
            pre = "" if code == self.config["default_language"] else f"{code}/"
            return f"{base_url}/{pre}{self.page_rel}"
        links = [f'<link rel="alternate" hreflang="{e["code"]}" href="{url(e["code"])}">' for e in active]
        links.append(f'<link rel="alternate" hreflang="x-default" href="{url(self.config["default_language"])}">')
        return "".join(links)

    # ---------- sorgenti

    def find_settings(self):
        """Ogni cartella settings/<nome>/ con un <NOME>-MANUAL.md e un setting."""
        res, root = [], self.vault / "settings"
        for d in sorted(root.iterdir()) if root.is_dir() else []:
            manual = d / f"{d.name.upper()}-MANUAL.md"
            if d.is_dir() and manual.exists():
                code = slug(d.name)
                res.append({"code": code, "dir": d,
                            "manual": Path(self.overrides.get(code, manual)),
                            "test": code in self.overrides,
                            "theme": d / f"{d.name.upper()}-THEME.md"})
        return res

    def find_themes(self):
        """Temi del menu, a gruppi: prima quelli di RNP-THEME (gruppo "rnp", la base neutra della home), poi quelli
        dei THEME dei setting, anche dei setting senza pagina (RNP-SITE, Temi). Ogni gruppo: {code, themes},
        ogni tema con il suo id per data-palette e localStorage ("drustvar-dark", "sovietpunk-dark-neon")."""
        sources = [("rnp", self.vault / "system" / "RNP-THEME.md")]
        root = self.vault / "settings"
        for d in sorted(root.iterdir()) if root.is_dir() else []:
            if d.is_dir():
                sources.append((slug(d.name), d / f"{d.name.upper()}-THEME.md"))
        groups = []
        for code, path in sources:
            themes, seen = [], set()
            for t in read_themes(path):
                tid = f"{code}-{t['mode']}" + (f"-{slug(t['variant'])}" if t["variant"] else "")
                if tid in seen:
                    warn(f"{path.name}: due temi con lo stesso nome ({tid}), tengo il primo.")
                    continue
                seen.add(tid)
                themes.append(dict(t, id=tid))
            if themes:
                groups.append({"code": code, "themes": themes})
        return groups

    def google_fonts(self):
        """I font di tutti i temi (righe --font-* dei THEME), ospitati sul sito: {nome file in assets/fonts/: byte},
        con fonts.css. Il visitatore non contatta mai Google, che altrimenti riceverebbe il suo indirizzo IP
        (RNP-SITE, Privacy; LG München I, 20 gennaio 2022). Il browser scarica un font solo quando un tema lo usa."""
        fams = sorted({f for g in self.theme_groups for t in g["themes"] for f in t["fonts"]}
                      | {f for a in self.apps for f in a.get("fonts", [])})
        if not fams:
            warn("THEME: nessun font di Google Fonts dichiarato, il sito usa i font di sistema.")
            return {}
        return local_fonts(fams)

    # ---------- app autonome (RNP-SITE, App)

    def load_apps(self):
        """Le app del sito da site.json: [{id, fonts, static}]. Ogni app è una pagina autonoma con il suo HTML,
        CSS e JS in build/apps/<id>/, pubblicata in docs/<id>/ senza il guscio del sito (niente menu, temi, lingue).
        fonts: famiglie Google Fonts che usa, ospitate in assets/fonts/ come quelle dei temi.
        static: sottocartelle pesanti (audio) che stanno solo in docs/<id>/, fuori dalla build, per non tenerle
        due volte nel repo: la build le controlla ma non le scrive."""
        apps = []
        for a in self.config.get("apps", []):
            if not (APPS_DIR / a["id"]).is_dir():
                warn(f"site.json: l'app {a['id']} non ha la cartella build/apps/{a['id']}/, ignorata.")
                continue
            apps.append(a)
        return apps

    GOOGLE_FONT_LINK = re.compile(r'<link[^>]+href="https://fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\s*')

    def app_files(self):
        """{percorso in docs/: byte} delle app. Nell'index.html i link a Google Fonts diventano il fonts.css
        del sito (RNP-SITE, Privacy); restano vietati altri indirizzi esterni. I file che manifest.json
        nomina devono esistere, nella cartella dell'app o nelle sue cartelle static in docs/."""
        files = {}
        for a in self.apps:
            src, static = APPS_DIR / a["id"], set(a.get("static", []))
            for p in sorted(src.rglob("*")):
                rel = p.relative_to(src)
                if not p.is_file() or rel.parts[0] in static:
                    continue
                data = p.read_bytes()
                if p.suffix == ".html":
                    text = data.decode("utf8")
                    if self.GOOGLE_FONT_LINK.search(text):
                        css = f'<link rel="stylesheet" href="{self.asset("../" * len(rel.parts), "fonts/fonts.css")}">\n'
                        text = self.GOOGLE_FONT_LINK.sub("", text, count=0)
                        text = text.replace("</head>", css + "</head>", 1)
                    for url in sorted(set(re.findall(r'(?:src|href)="(https?://[^"]+)"', text))):
                        warn(f"build/apps/{a['id']}/{rel.as_posix()}: indirizzo esterno {url} (RNP-SITE, Privacy).")
                    data = text.encode("utf8")
                files[f"{a['id']}/{rel.as_posix()}"] = data
            man = src / "manifest.json"
            if man.is_file():
                names = re.findall(r'"([^"\s]+\.(?:wav|ogg|mp3|m4a|flac|png|jpe?g|webp|svg))"', man.read_text("utf8"))
                missing = sorted({n for n in names
                                  if not (src / n).is_file() and not (self.out / a["id"] / n).is_file()})
                for n in missing[:10]:
                    warn(f"app {a['id']}: manifest.json nomina {n}, che non c'è né in build/apps/ né in docs/{a['id']}/.")
                if len(missing) > 10:
                    warn(f"app {a['id']}: altri {len(missing) - 10} file mancanti.")
        return files

    def app_static(self):
        """Le cartelle static delle app in docs/, che la build non genera ma non sono orfane."""
        return [Path(a["id"]) / d for a in self.apps for d in a.get("static", [])]

    def theme_family(self, code):
        """Il gruppo di temi di una pagina: quello del setting, se il setting ha un THEME, se no la base."""
        return code if any(g["code"] == code for g in self.theme_groups) else "rnp"

    def themes_css(self):
        """Tutte le palette del menu, per id. html:root pesa più dei selettori della palette di base e di quella
        della pagina, così il tema scelto vince su entrambi."""
        def decl(d):
            return ";".join(f"{k}:{v}" for k, v in d.items())
        return "\n".join(f'html:root[data-palette="{t["id"]}"]{{{decl(t["vars"])}}}'
                         for g in self.theme_groups for t in g["themes"])

    def theme_group_name(self, L, code):
        if code == "rnp":
            return L["ui"]["brand"]
        s = next((x for x in self.settings if x["code"] == code), None)
        if s and self.card_by_code.get(code, {}).get("setting"):
            return self.setting_info(L, s)[1]
        return L.get("settings", {}).get(code, {}).get("name", code.capitalize())

    def theme_head(self, family):
        """Script in testa alla pagina, prima del CSS: applica il tema salvato senza lampi (RNP-SITE, Temi).
        T: id -> [gruppo, chiaro/scuro, trama]; F: il gruppo della pagina, usato da Automatico.
        La scelta salvata è l'id di un tema o niente (Automatico). Un vecchio "light" o "dark" vale come il tema
        della pagina in quel modo."""
        T = {t["id"]: [g["code"], t["mode"], t["texture"] or ""] for g in self.theme_groups for t in g["themes"]}
        return ("<script>(function(){var T=" + json.dumps(T, separators=(",", ":")) + ",F=" + json.dumps(family)
                + ",r=document.documentElement,s;"
                "function apply(c){var id=T[c]?c:null,m,k;"
                "if(!id){m=(c==\"light\"||c==\"dark\")?c:(matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\");"
                "for(k in T)if(T[k][0]==F&&T[k][1]==m){id=k;break}"
                "if(!id)for(k in T)if(T[k][0]==F){id=k;break}}"
                "if(!id)return;r.dataset.palette=id;r.dataset.theme=T[id][1];"
                "if(T[id][2])r.dataset.texture=T[id][2];else delete r.dataset.texture;"
                "r.dataset.choice=(T[c]||c==\"light\"||c==\"dark\")?c:\"\"}"
                "try{s=localStorage.getItem(\"rnp-theme\")}catch(e){}"
                "window.RNPTheme={apply:apply};apply(s)})();</script>")

    def theme_swatch(self, t):
        """Il campione di un tema: il suo segno (riga --ornament, quello sotto il titolo della testata) nel colore
        dell'ornamento, su un tondo del colore della carta. Unisce stile e colori del tema. Un segno disegnato
        (var(--orn-<nome>)) si usa come maschera, così prende il colore del tema e non quello della pagina."""
        v, base = t["vars"], self.palette[t["mode"]] or self.palette["light"]
        bg = v.get("--paper", base.get("--paper", "#fff"))
        color = v.get("--ornament-color") or v.get("--accent") or base.get("--ornament-color") or base.get("--accent", "#000")
        orn = (v.get("--ornament") or base.get("--ornament") or '"✠"').strip()
        style = f"--sw-bg:{bg};--sw-oc:{color}"
        if orn.startswith("var("):
            return f"<span class='theme-swatch is-mask' style='{style};--sw-mask:{esc(orn)}' aria-hidden='true'></span>"
        return f"<span class='theme-swatch' style='{style}' aria-hidden='true'>{esc(orn.strip(chr(34) + chr(39)))}</span>"

    def theme_menu(self, L):
        """Il pulsante del tema e la sua tendina (RNP-SITE, Temi): in alto tre modi, Automatico, Chiaro, Scuro.
        Automatico applica subito il tema della pagina, chiaro o scuro come il sistema. Chiaro e Scuro non
        applicano niente: mostrano sotto i temi di quel modo, uno per pillola, e la pillola applica il tema.
        Un setting con più temi dello stesso modo li distingue per variante ("Sovietpunk Neon")."""
        ui = L["ui"]
        modes = [("", ui["theme_auto"]), ("light", ui["theme_mode_light"]), ("dark", ui["theme_mode_dark"])]
        seg = "".join(f"<button type='button' class='theme-mode' data-mode='{m}' aria-pressed='false'>{esc(t)}</button>"
                      for m, t in modes)
        panels = [f"<p class='theme-panel theme-hint' data-mode=''>{esc(ui['theme_auto_hint'])}</p>"]
        for mode in ("light", "dark"):
            chips = []
            for g in self.theme_groups:
                name = self.theme_group_name(L, g["code"])
                for t in g["themes"]:
                    if t["mode"] != mode:
                        continue
                    label = name + (f" {t['variant'].capitalize()}" if t["variant"] else "")
                    chips.append(f"<button type='button' class='theme-chip' role='menuitemradio' aria-checked='false'"
                                 f" data-theme-id='{t['id']}'>{self.theme_swatch(t)}<span>{esc(label)}</span></button>")
            panels.append(f"<div class='theme-panel theme-chips' data-mode='{mode}' role='group'"
                          f" aria-label=\"{esc(dict(modes)[mode])}\" hidden>{''.join(chips)}</div>")
        icon = ('<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" '
                'stroke="currentColor" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg>')
        return (f"<div class='theme-pick'><button type='button' class='theme-toggle' aria-haspopup='true' aria-expanded='false'"
                f" aria-label=\"{esc(ui['theme_toggle'])}\" title=\"{esc(ui['theme_toggle'])}\">{icon}</button>"
                f"<div class='theme-menu' role='menu' aria-label=\"{esc(ui['theme_toggle'])}\" hidden>"
                f"<div class='theme-modes'>{seg}</div>{''.join(panels)}</div></div>")

    def lang(self, code):
        """Testi di una lingua, divisi per area: il sito, il motore dei tavoli (L["table"]), i singoli tavoli (L["tables"])."""
        d = HERE / "i18n" / code
        L = json.loads(read_text(d / "site.json"))
        L["table"] = json.loads(read_text(d / "table.json"))
        L["tables"] = json.loads(read_text(d / "tables.json"))
        return L

    def check_languages(self, langs):
        """Ogni lingua attiva deve avere gli stessi testi della lingua di default: avvisa per ogni chiave che
        manca o che è in più, nei tre file di i18n. Non conta terms, che per natura ha parole diverse."""
        default = next(L for L in langs if L["lang"] == self.config["default_language"])

        def keys(d, pre=""):
            out = set()
            for k, v in d.items():
                if pre == "" and k in ("lang", "terms", "table", "tables"):
                    continue
                out |= keys(v, f"{pre}{k}.") if isinstance(v, dict) else {f"{pre}{k}"}
            return out
        for L in langs:
            if L is default:
                continue
            for area, a, b in (("site.json", default, L), ("table.json", default["table"], L["table"]),
                               ("tables.json", default["tables"], L["tables"])):
                ka, kb = keys(a), keys(b)
                for k in sorted(ka - kb):
                    warn(f"i18n/{L['lang']}/{area}: manca {k}")
                for k in sorted(kb - ka):
                    warn(f"i18n/{L['lang']}/{area}: {k} non c'è in i18n/{default['lang']}/, non si usa")

    # ---------- pezzi comuni

    def prefix(self, lang_code, depth):
        """Percorso relativo verso la radice di docs/ da una pagina."""
        extra = 0 if lang_code == self.config["default_language"] else 1
        return "../" * (depth + extra)

    def placeholder(self, ui, text):
        return (f"<div class='placeholder'><span class='ph-label'>{esc(ui['placeholder_label'])}</span>"
                f"<p>{esc(text)}</p></div>")

    def asset(self, root, name):
        """Indirizzo di un file di docs/assets/ con ?v= dall'impronta del contenuto: il browser
        riscarica un file solo quando cambia davvero, non a ogni build."""
        return f"{root}assets/{name}?v={self.hashes.get(f'assets/{name}', self.version)}"

    def shell(self, L, root, title, topbar, header, main, extra_css="", data=None, scripts=(), family="rnp"):
        ui = L["ui"]
        styles = ["site.css"]
        if TABLES.used:
            # la pagina ha dei tavoli: il loro CSS (file a parte, in cache tra le pagine), i loro dati e il motore
            styles.append("table.css")
            data = dict(data or {}, table=TABLES.page_data(L, root))
            scripts = tuple(scripts) + ("table.js",)
        links = "".join(f'<link rel="stylesheet" href="{self.asset(root, x)}">' for x in styles)
        data_js = f"<script>window.RNP={json.dumps(data, ensure_ascii=False)};</script>" if data else ""
        return f"""<!doctype html>
<html lang="{L['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
{self.lang_links(root)}{self.theme_head(family)}
{f'<link rel="stylesheet" href="{self.asset(root, "fonts/fonts.css")}">' if self.font_files else ""}
{links}{f'<style>{extra_css}</style>' if extra_css else ''}
</head>
<body>
<nav class="topbar"><a class="brand-m" href="{root}" title="{esc(ui['back_home'])}">{esc(ui['brand'])}</a>{topbar}<button type="button" class="nav-toggle" aria-expanded="false" aria-label="{esc(ui['nav_menu'])}" title="{esc(ui['nav_menu'])}"><span></span></button><div class="prefs">{self.lang_menu(L, root)}{self.theme_menu(L)}</div></nav>
<div class="wrap">
{header}
<main>
{main}
</main>
<footer>{esc(ui['footer'])}<br><small class='version'>{esc(ui['version'])} {esc(self.release)}<br>{self.version}</small>
<details class='privacy'><summary>{esc(ui['privacy_title'])}</summary><p>{ui['privacy_text']}</p></details></footer>
</div>
{data_js}{''.join(f'<script src="{self.asset(root, x)}"></script>' for x in ("site.js",) + tuple(scripts))}
</body>
</html>
"""

    @staticmethod
    def masthead(title, subtitle, kicker="", image=None):
        k = f"<div class='kicker'>{esc(kicker)}</div>" if kicker else ""
        bg = f" has-image' style=\"--hero:url('{image}')\"" if image else "'"
        return (f"<header class='masthead{bg}>{k}"
                f"<h1>{esc(title)}</h1><div class='sub'>{esc(subtitle)}</div>"
                f"<div class='ornament' aria-hidden='true'><span class='orn'></span></div></header>")

    @staticmethod
    def image_placeholder(ui):
        """Segnaposto neutro per l'immagine del setting: nessuna immagine vera."""
        return ("<figure><svg viewBox='0 0 160 70' preserveAspectRatio='xMidYMid slice' role='img'"
                f" aria-label='{esc(ui['image_placeholder'])}'>"
                "<rect width='160' height='70' style='fill:var(--paper-2)'/>"
                "<path d='M0 70 L160 0 M0 0 L160 70' style='stroke:var(--line);stroke-width:.4'/>"
                "<text x='80' y='41' text-anchor='middle' font-size='14' style='fill:var(--accent)'>✠</text></svg>"
                f"<figcaption>{esc(ui['image_placeholder'])}</figcaption></figure>")

    # ---------- schede dei setting: un solo elenco per home, pagine e immagini

    def load_cards(self):
        """Schede in ordine: prima quelle elencate in site.json, poi i setting del vault non elencati.
        Pubblicata = ha un MANUAL nel vault. In arrivo = "upcoming" in site.json, senza pagina."""
        by_code = {s["code"]: s for s in self.settings}
        cards, listed = [], set()
        for entry in self.config.get("settings", []):
            code = entry["code"]
            listed.add(code)
            if entry.get("upcoming"):
                setting = None
            elif code in by_code:
                setting = by_code[code]
            else:
                warn(f"site.json: '{code}' non ha un MANUAL nel vault e non è upcoming, scheda ignorata.")
                continue
            cards.append({"code": code, "setting": setting, "image": self.check_image(code, entry.get("image"))})
        cards += [{"code": c, "setting": s, "image": None} for c, s in by_code.items() if c not in listed]
        return cards

    @staticmethod
    def check_image(code, img):
        """L'immagine vale solo se il suo file esiste in build/assets/img/."""
        if img and not (HERE / "assets" / "img" / img["file"]).exists():
            warn(f"immagine di {code}: manca build/assets/img/{img['file']}, uso il segnaposto.")
            return None
        return img

    def image_texts(self, L, code, img):
        """Didascalia, credito (HTML) e licenza nella lingua L, o None se fonte e licenza mancano."""
        ui, t = L["ui"], L.get("settings", {}).get(code, {})
        if img.get("ai"):
            return ui["image_ai_caption"], esc(ui["image_ai_credit"]), ui["image_ai_license"]
        if not (t.get("image_credit") and t.get("image_license")):
            warn(f"immagine di {code} ({L['lang']}): fonte e licenza non dichiarate, uso il segnaposto.")
            return None
        who = (f"<a href='{esc(img['source'])}'>{esc(t['image_credit'])}</a>" if img.get("source")
               else esc(t["image_credit"]))
        return t.get("image_caption", t["image_credit"]), who, t["image_license"]

    def published_image(self, L, card):
        """L'immagine della scheda con i suoi testi, solo se si può pubblicare."""
        img = card["image"]
        texts = self.image_texts(L, card["code"], img) if img else None
        return (img, texts) if texts else (None, None)

    def figure(self, L, card, root):
        img, texts = self.published_image(L, card)
        if not img:
            return self.image_placeholder(L["ui"])
        alt = L.get("settings", {}).get(card["code"], {}).get("image_alt", "")
        pos = f" style='object-position:{esc(img['position'])}'" if img.get("position") else ""
        return (f"<figure class='has-img'><img src='{root}assets/img/{esc(img['file'])}' alt='{esc(alt)}'"
                f" loading='lazy' decoding='async'{pos}><figcaption>{esc(texts[0])}</figcaption></figure>")

    def card_html(self, L, card, root):
        """Una scheda: link alla pagina se il setting è pubblicato, bloccata se è in arrivo."""
        ui, ph = L["ui"], L["placeholders"]
        s, t = card["setting"], L.get("settings", {}).get(card["code"], {})
        if s:
            _, name, desc = self.setting_info(L, s)
            tag = f" <span class='tag'>{esc(ui['test_label'])}</span>" if s["test"] else ""
            desc = (f"{desc}{tag}" if desc else
                    f"<span class='ph-label'>{esc(ui['placeholder_label'])}</span> {esc(ph['setting_description'])}")
            tag_open, tag_close, cta = f"<a class='setting-card' href='{card['code']}/'>", "</a>", ui["open_setting"]
        else:
            name = t.get("name", card["code"].capitalize())
            desc = inline(t["description"]) if t.get("description") else (
                f"<span class='ph-label'>{esc(ui['placeholder_label'])}</span> {esc(ph['setting_description'])}")
            tag_open, tag_close, cta = "<div class='setting-card is-locked' aria-disabled='true'>", "</div>", ui["coming_soon"]
        return (f"{tag_open}{self.figure(L, card, root)}<div class='card-body'><span class='card-name'>{esc(name)}</span>"
                f"<p class='card-desc'>{desc}</p><span class='card-cta'>{esc(cta)}</span></div>{tag_close}"), name

    def credits(self, L, named_cards):
        """Fonte e licenza di ogni immagine pubblicata nella pagina: coppie (nome, scheda)."""
        groups = {}  # stesso credito e stessa licenza: un'unica voce con tutti i nomi
        for name, card in named_cards:
            img, texts = self.published_image(L, card)
            if img:
                groups.setdefault((texts[1], texts[2]), []).append(esc(name))
        items = [f"{', '.join(names)}: {who} ({esc(lic)})" for (who, lic), names in groups.items()]
        return f"<p class='image-credits'>{esc(L['ui']['image_credits'])}: {'; '.join(items)}.</p>" if items else ""

    def setting_info(self, L, s):
        """Nome dal # del MANUAL, descrizione dal paragrafo di apertura prima del primo ##."""
        page = parse_page(read_text(self.localized(s["manual"], L)))
        name = page["title"] or s["code"].capitalize()
        para = next((b for k, b in blocks(page["intro"]) if k == "p"), None)
        desc = inline(" ".join(x.strip() for x in para)) if para else None
        return page, name, desc

    @staticmethod
    def sub_summary(title, lead, tag="h3"):
        """Titolo di una sottosezione apribile, con l'eventuale sottotitolo (callout > [!lead])."""
        lead_html = f"<p class='sub-lead'>{inline(lead)}</p>" if lead else ""
        return (f"<summary><div class='sub-titles'><{tag} class='sub-h'>{sub_title(title)}</{tag}>{lead_html}</div>"
                f"</summary>")

    def sub_html(self, sub, open_=False, tag="h3", creation=None):
        """Una sottosezione ### apribile, in home e nelle pagine dei setting: (identificativo, html).
        Sottotitolo dal callout > [!lead]; resa a compendio con la direttiva %%rnp: compendio%%,
        come il gioco in una pagina (render_nucleus), tranne che in una creazione."""
        sid = sub.get("id") or anchor_id(sub["title"])
        special = "compendio" in sub.get("directives", [])
        if special and creation:
            warn(f"{CTX['page']}: %%rnp: compendio%% ignorato in una creazione ('{sub['title']}').")
            special = False
        lead, lines = split_lead(sub["lines"])
        if creation:
            inner = prose(creation.step(dict(sub, lines=lines)))
        else:
            inner = render_nucleus(lines) if special else render_body(lines)
        return sid, (f"<details class='sub{' sub-nucleus' if special else ''}' id='{sid}'{' open' if open_ else ''}>"
                     f"{self.sub_summary(sub['title'], lead, tag)}<div class='sub-body'>{inner}</div></details>")

    def manual_block(self, ui, lines, subs, placeholder_text, menu=None, before_nucleus=""):
        """Corpo di una sezione ## di RNP-MANUAL in home: sottosezioni ### apribili, aperte all'inizio.
        In menu finiscono le coppie (identificativo, titolo) delle sottosezioni, per la barra in alto.
        before_nucleus: HTML da mettere prima della sottosezione del gioco in una pagina (l'invito a Prova un Turno)."""
        if is_empty(lines) and not subs:
            return prose(self.placeholder(ui, placeholder_text))
        out = render_body(lines)
        for sub in subs:
            if before_nucleus and "compendio" in sub.get("directives", []):
                out += before_nucleus
                before_nucleus = ""
            sid, sub_out = self.sub_html(sub, open_=True)
            out += sub_out
            if menu is not None:
                menu.append((sid, sub["title"]))
        return out + before_nucleus

    # ---------- home

    def nav_item(self, ui, href, label_html, menu, cls="", items=None):
        """Voce della barra in alto. Se il capitolo ha sottosezioni, una freccia apre il menu a
        tendina con le sottosezioni ###, solo il primo livello (RNP-SITE, Funzioni del viewer).
        Su schermo largo il menu si apre anche al passaggio del mouse (site.js)."""
        c = f" class='{cls}'" if cls else ""
        link = f"<a{c} href='{href}'>{label_html}</a>"
        if not menu and not items:
            return link
        items = items or "".join(f"<a href='#{sid}'>{sub_title(t)}</a>" for sid, t in menu)
        label = re.sub(r"<[^>]+>", "", label_html)
        return (f"<div class='nav-item'>{link}<button type='button' class='nav-caret' aria-expanded='false'"
                f" aria-label='{esc(ui['nav_submenu'].format(label=html.unescape(label)))}'></button>"
                f"<div class='nav-menu' hidden>{items}</div></div>")

    def contact_html(self, c, L):
        """Un contatto della home. site.json dà i dati (id, url, testo dell'indirizzo, stato); i testi che si
        leggono stanno nel file di lingua: contacts.<id>.label e ui.status_<stato>. Un indirizzo mailto non
        compare intero nell'HTML: lo compone site.js al caricamento, così i bot più semplici non lo raccolgono
        (RNP-SITE, Home)."""
        ui = L["ui"]
        t = L.get("contacts", {}).get(c.get("id", ""), {})
        name = t.get("label") or c.get("label") or c.get("id", "")
        label = f"<span class='contact-label'>{esc(name)}</span>"
        url = c.get("url", "")
        if url.startswith("mailto:"):
            addr = url[len("mailto:"):]
            code = base64.b64encode(addr[::-1].encode("utf8")).decode("ascii")
            value = (f"<a class='js-mail' data-m='{code}' href='#contacts'>"
                     f"{esc(ui['email_hidden'])}</a>")
        elif url:
            value = f"<a href='{esc(url)}'>{esc(t.get('text') or c.get('text') or name)}</a>"
        else:
            value = esc(t.get("text") or c.get("text", ""))
        st = c.get("status")
        status = f" <span class='tag'>{esc(ui.get(f'status_{st}', st))}</span>" if st else ""
        return f"<li>{label}{' ' + value if value else ''}{status}</li>"

    def home(self, L):
        """Home a scorrimento: introduzione, setting, come si gioca, Narratore, contatti."""
        ui, ph = L["ui"], L["placeholders"]
        root = self.prefix(L["lang"], 0)
        manual = parse_page(read_text(self.localized(self.vault / "system" / "RNP-MANUAL.md", L)))
        found = {k: None for k in L["manual_sections"]}
        for sec in manual["sections"]:
            # il titolo può chiudersi con un punto interrogativo ("Come si gioca?")
            t = sec["title"].rstrip(" ?")
            for key, title in L["manual_sections"].items():
                if t == title:
                    found[key] = sec
            if t not in L["manual_sections"].values():
                warn(f"RNP-MANUAL: sezione '{sec['title']}' non prevista in home, ignorata.")

        menus = {}

        def block(key, before_nucleus=""):
            sec = found[key]
            menus[key] = []
            return self.manual_block(ui, sec["intro"] if sec else [], sec["subs"] if sec else [], ph[key], menus[key], before_nucleus)

        # invito a Prova un Turno: un pulsante grande, centrato, in fondo a Come si gioca (Michele, 2 dicembre 2026);
        # alla sua sinistra, se il PDF c'è, Scarica PDF Vademecum (Michele, 4 dicembre 2026; RNP-SITE, Home)
        pdf = self.vademecum.get(L["lang"])
        pdf_btn = (f"<a class='try-btn pdf-btn' href='{root}{pdf}' download='{VADEMECUM_NAME}'>"
                   f"{esc(ui['vademecum_download'])}</a>") if pdf else ""
        try_big = (f"<div class='try-big'><div class='try-btns'>{pdf_btn}"
                   f"<a class='try-btn' href='{root}prova/' target='_blank' rel='noopener'>{esc(ui['try_title'])}</a></div>"
                   f"<p>{esc(ui['try_cta_sub'])}</p></div>")

        rendered = [self.card_html(L, c, root) + (c,) for c in self.cards]
        cards = [html for html, _, _ in rendered]
        carousel = (f"<div class='carousel'><div class='carousel-track' tabindex='0' role='region'"
                    f" aria-label='{esc(ui['carousel_label'])}'>{''.join(cards)}</div>"
                    f"<div class='carousel-nav'>"
                    f"<button type='button' class='carousel-btn prev' aria-label='{esc(ui['carousel_prev'])}'>&#8249;</button>"
                    f"<button type='button' class='carousel-btn next' aria-label='{esc(ui['carousel_next'])}'>&#8250;</button>"
                    f"</div></div>")

        contacts = [self.contact_html(c, L) for c in self.config["contacts"]]
        contacts_html = self.placeholder(ui, ph["contacts"]) if any(c.get("placeholder") for c in self.config["contacts"]) else ""
        contacts_html = prose(contacts_html + f"<ul class='contacts'>{''.join(contacts)}</ul>")

        # gli identificativi fissi delle sezioni si prenotano prima, poi le sottosezioni
        keys = ["intro", "settings", "play", "narrator", "contacts"]
        for k in keys:
            sec = found.get(k)
            anchor_id(sec["title"] if sec else k, base=k)
        # le sottosezioni prima dei titoli interni: i loro indirizzi non cambiano se un #### ha lo stesso titolo
        for sec in found.values():
            for sub in (sec["subs"] if sec else []):
                sub["id"] = anchor_id(sub["title"])
        parts = [("intro", ui["nav_intro"], block("intro")),
                 ("settings", ui["nav_settings"], f"<p class='sec-lead'>{esc(ui['settings_lead'])}</p>{carousel}"),
                 ("play", ui["nav_play"], block("play", try_big)),
                 ("narrator", ui["nav_narrator"], block("narrator")),
                 ("contacts", ui["nav_contacts"], contacts_html)]
        # sezioni richiudibili e indipendenti; all'apertura solo l'Introduzione è aperta (RNP-SITE, Home)
        main = "".join(f"<details class='home-sec' id='{k}'{' open' if k == 'intro' else ''}><summary><h2 class='sec-h'><span class='num'>{roman(i)}</span>"
                       f"<span>{esc(t)}</span></h2></summary><div class='home-body'>{body}</div></details>"
                       for i, (k, t, body) in enumerate(parts, 1))
        # menu delle Ambientazioni: i setting pubblicati aprono la loro pagina, quelli in arrivo
        # si vedono ma non si aprono, come nel carosello (RNP-SITE, Home)
        setting_items = "".join(
            f"<a href='{root}{c['code']}/'>{esc(name)}</a>" if c["setting"] else
            f"<span class='nav-soon' aria-disabled='true'>{esc(name)} <span class='tag'>{esc(ui['coming_soon'])}</span></span>"
            for _, name, c in rendered)
        topbar = ("<div class='links'>"
                  + "".join(self.nav_item(ui, f"#{k}", esc(t), menus.get(k),
                                          items=setting_items if k == "settings" else None)
                            for k, t, _ in parts)
                  + f"<a href='{root}prova/'>{esc(ui['nav_try'])}</a></div>")
        main += self.credits(L, [(name, c) for _, name, c in rendered])
        header = self.masthead(ui["home_title"], ui["home_subtitle"])
        return self.shell(L, root, ui["home_title"], topbar, header, main)

    # ---------- pagina Prova un Turno

    def try_page(self, L):
        """La sandbox del Turno (RNP-SITE, Prova un Turno): un tiro, sei Tarocchi, un Eroe, con le schede Un Turno
        e Una Prova. È il tavolo "sandbox" del motore dei tavoli: configurazione in build/tables/sandbox.json."""
        ui, root = L["ui"], self.prefix(L["lang"], 1)
        TABLES.reset()
        frag = TABLES.element("sandbox", esc(ui["try_noscript"]))
        topbar = (f"<div class='links'><a class='home' href='{root}' title='{esc(ui['back_home'])}'>{esc(ui['brand'])}</a>"
                  f"<a href='{root}#play'>{esc(ui['nav_play'])}</a></div>")
        header = self.masthead(ui["try_title"], ui["try_subtitle"], ui["brand"])
        return self.shell(L, root, f"{ui['try_title']} · {ui['brand']}", topbar, header, frag)

    # ---------- pagina del setting

    def setting_page(self, L, s):
        """Setting, creazione dell'eroe, regole speciali: sezioni ## a fisarmonica, ### apribili."""
        ui, ph = L["ui"], L["placeholders"]
        root = self.prefix(L["lang"], 1)
        page, name, _ = self.setting_info(L, s)
        sections = page["sections"] or [{"title": t, "intro": [], "subs": []} for t in L["placeholder_sections"]]
        creations, lists, out, nav = [], {}, [], []
        squad_re = re.compile(L["parse"]["squad_section"])
        # capitoli e sottosezioni prima dei titoli interni: i loro indirizzi restano stabili
        sec_ids = [anchor_id(sec["title"]) for sec in sections]
        for sec in sections:
            for sub in sec["subs"]:
                sub["id"] = anchor_id(sub["title"])
        for i, (sec, sec_id) in enumerate(zip(sections, sec_ids), 1):
            creation = None
            if sec["title"].startswith(L["parse"]["creation_prefix"]):
                kind = "squad" if squad_re.search(sec["title"]) else "hero"
                if any(c.kind == kind for c in creations):
                    warn(f"{s['code']}: più di una sezione di creazione '{kind}', uso solo la prima.")
                elif sec["subs"]:
                    creation = Creation(sec, L, self.config["creation_disabled"], kind, lists)
                    # Doti che non possono avere come parametro la propria scelta (Apprentice: un'altra Vocazione)
                    creation.not_own = self.config.get("creation_not_own", [])
                    creations.append(creation)
                elif kind == "squad":
                    # titolo già nel MANUAL, lista non ancora scritta: segnaposto dedicato
                    sec = dict(sec, placeholder=ph["squad_section"])
            if "compendio" in sec.get("directives", []):
                warn(f"{s['code']}: %%rnp: compendio%% vale sotto un titolo ###, non sotto '{sec['title']}'.")
            body, menu = render_body(sec["intro"]), []
            for sub in sec["subs"]:
                sid, sub_out = self.sub_html(sub, tag="span", creation=creation)
                body += sub_out
                menu.append((sid, sub["title"]))
            if creation:
                body += prose(creation.sheet())
            elif sec.get("placeholder"):
                body += prose(self.placeholder(ui, sec["placeholder"]))
            if not body:
                body = prose(self.placeholder(ui, ph["setting_section"]))
            attr = f" data-creation='{creation.cid}'" if creation else ""
            out.append(f"<details class='top' name='chapters' id='{sec_id}'{attr}>"
                       f"<summary><span class='num'>{roman(i)}</span><span class='top-h'>{inline(sec['title'])}</span>"
                       f"</summary><div class='top-body'>{body}</div></details>")
            nav.append((sec_id, inline(sec["title"]), menu))

        lead = render_blocks(page["intro"])
        note = (f"<p class='test-note'><span class='tag'>{esc(ui['test_label'])}</span> {esc(ui['test_note'])}</p>"
                if s["test"] else "")
        card = self.card_by_code[s["code"]]
        img, _ = self.published_image(L, card)
        hero = f"{root}assets/img/{img['file']}" if img else None
        header = self.masthead(name, ui["setting_subtitle"], ui["brand"], hero) + note
        main = (f"<div class='lead prose'>{lead}</div>" if lead else "") + "\n".join(out) + self.credits(L, [(name, card)])
        # barra in alto: ritorno alla home, poi i capitoli della pagina con le loro sottosezioni (RNP-SITE)
        chapters = "".join(self.nav_item(ui, f"#{sid}", label, menu) for sid, label, menu in nav)
        topbar = (f"<div class='links'><a class='home' href='{root}' title='{esc(ui['back_home'])}'>{esc(ui['brand'])}</a>"
                  f"{chapters}</div>")
        data = None
        if creations:
            keys = ["to_choose", "sheet_copied", "sheet_copy_failed", "open_hero", "delete_hero",
                    "unnamed_hero", "squad_heroes", "hero_saved",
                    "to_complete", "sheet_empty", "confirm_again", "not_own"]
            # chiave della scheda dell'Eroe invariata, così le schede già salvate restano valide
            data = {"ui": {k: ui[k] for k in keys},
                    "creations": [c.data(f"rnp-sheet-{s['code']}" + ("" if c.kind == "hero" else f"-{c.kind}"))
                                  for c in creations]}
        extra_css = palette_css(read_palette(s["theme"]))
        return self.shell(L, root, f"{name} · {ui['brand']}", topbar, header, main, extra_css, data,
                          family=self.theme_family(s["code"]))

    # ---------- scrittura

    def write(self, rel, data):
        """Scrive un file di docs/ solo se il contenuto cambia: righe LF, come nel repo (.gitattributes)."""
        if isinstance(data, str):
            data = data.encode("utf8")
        path = self.out / rel
        if path.exists() and path.read_bytes() == data:
            print("invariato", rel)
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        print("scritto", rel)

    def start_page(self, name, root):
        """Nuova pagina: identificativi azzerati, wikilink risolti rispetto a questo MANUAL."""
        CTX.update(ids=set(), anchors={}, page=name, root=root)
        TABLES.reset()

    def end_page(self, name, path, title):
        """Ancore della pagina appena costruita, per i wikilink della passata successiva."""
        self.next_index[name] = {"path": path, "name": title, "anchors": dict(CTX["anchors"])}

    def render_language(self, L, base):
        """Tutte le pagine di una lingua: {percorso: html}."""
        pages, root = {}, self.prefix(L["lang"], 0)
        self.used_tables = set()      # tavoli richiamati nelle pagine della lingua
        self.start_page("RNP-MANUAL", root)
        self.page_rel = ""
        pages[f"{base}index.html"] = self.home(L)
        self.used_tables.update(TABLES.used)
        self.end_page("RNP-MANUAL", "", L["ui"]["home_title"])
        self.page_rel = "prova/"
        pages[f"{base}prova/index.html"] = self.try_page(L)
        self.used_tables.update(TABLES.used)
        for s in self.settings:
            if not self.card_by_code[s["code"]]["setting"]:
                continue  # in arrivo (site.json, upcoming): scheda senza pagina
            name = f"{s['dir'].name.upper()}-MANUAL"
            self.start_page(name, self.prefix(L["lang"], 1))
            self.page_rel = f"{s['code']}/"
            pages[f"{base}{s['code']}/index.html"] = self.setting_page(L, s)
            self.used_tables.update(TABLES.used)
            self.end_page(name, f"{s['code']}/", parse_page(read_text(self.localized(s["manual"], L)))["title"] or s["code"])
        return pages

    def build(self):
        """Prepara tutto il sito in memoria e scrive solo alla fine: se qualcosa si ferma a metà,
        docs/ resta com'era, senza pagine nuove accanto a CSS o motore vecchi."""
        files = {"assets/site.css": palette_css(self.palette) + "\n" + self.themes_css() + "\n" + rnp_tables.strip_css(self.css),
                 "assets/site.js": self.js,
                 **TABLES.files(),
                 ".nojekyll": "",
                 **{f"assets/fonts/{n}": b for n, b in self.font_files.items()}}
        self.hashes = {rel: digest(data) for rel, data in files.items()}
        langs = [self.lang(e["code"]) for e in self.active_languages()]
        # bandiere del selettore della lingua, anche delle lingue in arrivo
        for e in self.languages:
            if e["flag"]:
                files[f"assets/flags/{e['flag']}.svg"] = (HERE / "assets" / "flags" / f"{e['flag']}.svg").read_bytes()
                self.hashes[f"assets/flags/{e['flag']}.svg"] = digest(files[f"assets/flags/{e['flag']}.svg"])
        self.check_languages(langs)
        # il PDF del Vademecum, uno per lingua: la fonte sta nel vault, la build lo copia in docs/ (RNP-SITE, Home).
        # Una lingua senza il suo PDF usa quello della lingua di default; senza nessun PDF il pulsante non c'è.
        self.vademecum = {}
        for L in langs:
            src = self.localized(self.vault / VADEMECUM_SRC, L)
            if not src.is_file():
                continue
            out = VADEMECUM_OUT if src == self.vault / VADEMECUM_SRC else VADEMECUM_OUT.replace(".pdf", f"-{L['lang']}.pdf")
            files[out] = src.read_bytes()
            self.vademecum[L["lang"]] = out
        if not self.vademecum:
            warn(f"manca {VADEMECUM_SRC} nel vault: niente pulsante Scarica PDF Vademecum.")
        for card in self.cards:
            # si copia solo un'immagine pubblicabile: un file in docs/ è già online
            if any(self.published_image(L, card)[0] for L in langs):
                f = card["image"]["file"]
                files[f"assets/img/{f}"] = (HERE / "assets" / "img" / f).read_bytes()
        used = set()
        for L in langs:
            base = "" if L["lang"] == self.config["default_language"] else f"{L['lang']}/"
            # prima passata, muta: raccoglie le ancore di ogni pagina; la seconda prepara il sito
            self.next_index = {}
            CTX.update(quiet=True, index={})
            self.render_language(L, base)
            CTX.update(quiet=False, index=self.next_index)
            files.update(self.render_language(L, base))
            used |= self.used_tables
        files.update(self.app_files())
        for tid in sorted(set(TABLES.configs) - used):
            warn(f"build/tables/{tid}.json non è richiamato da nessuna pagina.")
        for rel, data in files.items():
            self.write(rel, data)
        self.orphans(files)
        if self.bump:
            self.config["version"] = self.release
            (HERE / "site.json").write_text(json.dumps(self.config, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
            print("versione", self.release)

    def orphans(self, files):
        """Avvisa dei file in docs/ che la build non genera più (un setting tolto, un'immagine cambiata):
        sono ancora online. Non li cancella: lo fa Michele, dopo averli visti."""
        if not self.out.exists():
            return
        made = {Path(r) for r in files}
        static = self.app_static()
        for p in sorted(self.out.rglob("*")):
            rel = p.relative_to(self.out)
            if p.is_file() and rel not in made and not any(rel.is_relative_to(d) for d in static):
                warn(f"docs/{rel.as_posix()} non è più generato dalla build: resta online finché non si cancella.")


def main():
    ap = argparse.ArgumentParser(description="Genera il sito Roll&Play in docs/.")
    ap.add_argument("--vault", required=True, help="cartella Roll&Play del vault")
    ap.add_argument("--out", default=str(HERE.parent / "docs"), help="cartella di uscita (default: docs/)")
    ap.add_argument("--manual", action="append", default=[], metavar="SETTING=FILE",
                    help="usa FILE come MANUAL del setting (materiale di prova)")
    ap.add_argument("--bump", action="store_true",
                    help="alza il numero di versione in site.json (build da pubblicare)")
    a = ap.parse_args()
    overrides = {}
    for x in a.manual:
        code, sep, file_ = x.partition("=")
        if not sep or not code or not file_:
            ap.error(f"--manual vuole SETTING=FILE, non '{x}'")
        if not Path(file_).is_file():
            ap.error(f"--manual {code}: il file '{file_}' non esiste")
        overrides[code] = file_
    if not (Path(a.vault) / "system" / "RNP-MANUAL.md").is_file():
        ap.error(f"--vault: '{a.vault}' non è la cartella Roll&Play del vault (manca system/RNP-MANUAL.md)")
    Site(a.vault, a.out, overrides, a.bump).build()


if __name__ == "__main__":
    main()
