#!/usr/bin/env python3
"""Costruisce il PDF del Vademecum Roll&Play da RNP-VADEMECUM.md.

Uscita: un PDF A4 orizzontale di 2 pagine, ogni pagina con due A5 affiancati.
  Pagina 1 (fronte): Attori fronte | Narratore fronte
  Pagina 2 (retro):  Narratore retro | Attori retro
Il retro è specchiato apposta: stampando fronte-retro con il capovolgimento
sul lato CORTO del foglio, dopo il taglio verticale al centro ogni metà ha
il suo retro dietro (Attori con Attori, Narratore con Narratore).

Uso:
  python3 build-vademecum.py RNP-VADEMECUM.md vademecum.pdf [--lang it] [--fonts DIR] [--chrome PATH] [--html out.html]
Con --lang le parole che lo script riconosce nel testo vengono da build/i18n/<lingua>/site.json, chiave
vademecum (default: la lingua di default di build/site.json). Per un Vademecum tradotto:
RNP-VADEMECUM-EN.md -> RNP-VADEMECUM-EN.pdf, con --lang en (vedi build/README.md, Lingue).

Requisiti: python-markdown, playwright (con Chrome/Chromium).
Con --fonts usa i .ttf locali (CinzelDecorative-Bold, CormorantGaramond[wght],
SourceSans3[wght], SourceSans3-Italic[wght]); senza, carica i Google Fonts come il sito.
Esce con codice 1 se una facciata sborda dall'A5.
"""
import argparse, asyncio, os, re, sys
import markdown

HERE = os.path.dirname(os.path.abspath(__file__))
# parole del testo che lo script riconosce, per lingua (i18n/<lingua>/site.json, vademecum); si caricano in main()
WORDS = {"front": "fronte", "kairos_header": "Grado", "nested_list_start": "cambi"}
LANG = "it"

W, H = 559, 794  # un A5 in px CSS (148 x 210 mm a 96 dpi)

CSS = """
@page{size:297mm 210mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
.page{width:1123px;height:794px;display:flex;position:relative;page-break-after:always;overflow:hidden}
.page:last-child{page-break-after:auto}
.face{width:559px;height:794px;padding:24px 32px 26px;color:#1b1f27;font-family:'Source Sans 3',sans-serif;font-size:10px;line-height:1.28;display:flex;flex-direction:column;gap:8px;position:relative}
.cut{position:absolute;left:561px;width:1px;background:repeating-linear-gradient(to bottom,#a9b6c3 0 3px,transparent 3px 6px);top:0;bottom:0}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #6b1d27;padding-bottom:4px}
.hd .a{font-size:8px;letter-spacing:.22em;text-transform:uppercase;color:#8a7348;font-weight:700}
.hd .t{font-family:'Cinzel Decorative',serif;font-weight:700;font-size:20px;line-height:1.1}
.hd .r{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:13px;color:#6b1d27;text-align:right}
.hd .r small{display:block;font-size:8px;letter-spacing:.18em;text-transform:uppercase;color:#8a7348;font-family:'Source Sans 3',sans-serif}
.body{flex:1;column-count:2;column-gap:18px;column-fill:balance;overflow:visible}
.s{break-inside:avoid;margin-bottom:6px}
.s.wide{column-span:all;background:#eef2f5;border:2px solid #6b1d27;border-radius:6px;padding:6px 10px 2px;margin-bottom:8px}
.s.wide h3{border-bottom:0;font-family:'Cinzel Decorative',serif;font-size:15px;margin-bottom:2px}
h3{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:16px;line-height:1.1;color:#6b1d27;margin:0 0 4px;padding-bottom:2px;border-bottom:1px solid #a9b6c3}
p{margin:0 0 4px}
strong{font-weight:700;color:#1b1f27}
ol,ul{margin:0 0 4px;padding-left:14px}
li{margin:0 0 2px}
ol.steps{list-style:none;padding-left:0}
ol.steps>li{position:relative;background:#eef2f5;border:1px solid #a9b6c3;border-radius:4px;padding:2px 6px 2px 25px;margin-bottom:3px;counter-increment:st}
ol.steps>li::before{content:counter(st);position:absolute;left:6px;top:3px;width:13px;height:13px;border-radius:7px;background:#6b1d27;color:#fff;font-size:8.5px;font-weight:700;text-align:center;line-height:13px}
ol.steps{counter-reset:st}
blockquote{margin:2px 0 4px;background:#fff;border:1px solid #6b1d27;border-radius:4px;padding:3px 6px}
blockquote p{margin:0}
blockquote ol,blockquote ul{margin:2px 0 3px}
table{width:100%;border-collapse:collapse;font-size:9.5px;margin:2px 0 4px}
th{font-family:'Cormorant Garamond',serif;font-size:11.5px;text-align:left;background:#d2dbe3;padding:1px 4px;border:1px solid #a9b6c3}
td{padding:1px 4px;border:1px solid #a9b6c3}
table.kairos{table-layout:fixed;font-size:9.5px;background:#fff}
table.kairos th,table.kairos td{text-align:center;padding:2px 2px}
table.kairos td:first-child{font-family:'Cormorant Garamond',serif;font-size:11.5px;font-weight:700;text-align:left;background:#d2dbe3;padding-left:4px}
table.kairos th:first-child{width:50px}
p.fin{margin-top:6px;text-align:center;font-family:'Cormorant Garamond',serif;font-weight:700;font-size:13px;color:#6b1d27}
p.fin em{font-style:normal}
"""


def fonts_css(fonts):
    if not fonts:  # come il sito: Google Fonts (serve la rete)
        return ("@import url('https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700"
                "&family=Cormorant+Garamond:wght@700&family=Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400"
                "&display=swap');\n")
    u = lambda f: "url('file://%s')" % os.path.abspath(os.path.join(fonts, f))
    return (
        "@font-face{font-family:'Cinzel Decorative';font-weight:700;src:%s}\n"
        "@font-face{font-family:'Cormorant Garamond';font-weight:300 700;src:%s}\n"
        "@font-face{font-family:'Source Sans 3';font-weight:200 900;src:%s}\n"
        "@font-face{font-family:'Source Sans 3';font-style:italic;font-weight:200 900;src:%s}\n"
    ) % (u("CinzelDecorative-Bold.ttf"), u("CormorantGaramond[wght].ttf"),
         u("SourceSans3[wght].ttf"), u("SourceSans3-Italic[wght].ttf"))


def parse(path):
    src = open(path, encoding="utf-8").read()
    src = re.sub(r"%%.*?%%", "", src, flags=re.S)  # commenti di Obsidian
    # callout [!question] (provvisori): non si stampano
    src = re.sub(r"^> \[!question\].*?(?=^(?!>)|\Z)", "", src, flags=re.S | re.M)
    sheets = []  # [(nome foglio, [(titolo facciata, markdown)])]
    for h1 in re.split(r"^# (?=\S)", src, flags=re.M)[1:]:
        name, _, rest = h1.partition("\n")
        faces = []
        for h2 in re.split(r"^## (?=\S)", rest, flags=re.M)[1:]:
            title, _, body = h2.partition("\n")
            faces.append((title.strip(), body.strip()))
        sheets.append((name.strip(), faces))
    return sheets


def render_md(md):
    md = re.sub(r"^(> [^\n]*[^\n>])\n> (\d+\.)", r"\1\n>\n> \2", md, flags=re.M)  # lista dopo riga nel box
    html = markdown.markdown(md, extensions=["tables", "sane_lists", "nl2br"])
    html = re.sub(r"<p><em>(.*?)</em></p>", r'<p class="fin"><em>\1</em></p>', html, flags=re.S)
    head = "<table>\n<thead>\n<tr>\n<th>%s</th>" % WORDS["kairos_header"]
    html = html.replace(head, head.replace("<table>", '<table class="kairos">'))
    return merge_cells(html)


def merge_cells(html):
    # nelle tabelle del Kairos, celle uguali adiacenti (Negativo x3, successo x3...) diventano una cella larga
    def row(m):
        cells = re.findall(r"<td>(.*?)</td>", m.group(0), flags=re.S)
        if len(cells) < 3 or not m.group(0).startswith("<tr>\n<td>"):
            return m.group(0)
        out, i = [cells[0]], 1
        res = "<td>%s</td>" % cells[0]
        while i < len(cells):
            j = i
            while j + 1 < len(cells) and cells[j + 1] == cells[i] and cells[i].strip():
                j += 1
            res += '<td colspan="%d">%s</td>' % (j - i + 1, cells[i]) if j > i else "<td>%s</td>" % cells[i]
            i = j + 1
        return "<tr>\n%s\n</tr>" % res
    def tab(m):
        return re.sub(r"<tr>\n<td>.*?</tr>", row, m.group(0), flags=re.S) if 'class="kairos"' in m.group(0) else m.group(0)
    return re.sub(r"<table.*?</table>", tab, html, flags=re.S)


def face_html(sheet, title, body):
    # sezioni ### avvolte in div.s (non si spezzano tra colonne)
    chunks = re.split(r"^### ", body, flags=re.M)
    parts = []
    if chunks[0].strip():
        parts.append('<div class="s">%s</div>' % render_md(chunks[0]))
    for c in chunks[1:]:
        head, _, rest = c.partition("\n")
        inner = "<h3>%s</h3>%s" % (head.strip(), render_md(rest))
        cls = "s wide" if 'class="kairos"' in inner else "s"
        parts.append('<div class="%s">%s</div>' % (cls, inner))
    html = "".join(parts)
    # le liste numerate di soli passi (tiro, scena, preparazione) diventano a riquadri
    html = re.sub(r"<ol>", '<ol class="steps">', html)
    w = WORDS["nested_list_start"]  # lista dentro il box Sprigionare: resta una lista normale
    html = html.replace('<ol class="steps">\n<li>' + w, "<ol>\n<li>" + w)
    label, _, sub = title.partition("·")
    return (
        '<div class="face"><div class="hd"><div><div class="a">Roll &amp; Play</div><div class="t">Vademecum</div></div>'
        '<div class="r"><small>%s</small>%s</div></div><div class="body">%s</div></div>'
        % (sheet, (sub.strip() or label.strip()) if sub else label.strip(), html)
    )


def build_html(sheets, fonts):
    by = {}
    for name, faces in sheets:
        for t, b in faces:
            kind = "fronte" if t.lower().startswith(WORDS["front"].lower()) else "retro"
            by[(name, kind)] = face_html(name, t, b)
    names = [n for n, _ in sheets]
    if len(names) != 2:
        sys.exit("Servono due H1 (Attori e Narratore), trovati: %s" % names)
    a, n = names
    p1 = by[(a, "fronte")] + by[(n, "fronte")]
    p2 = by[(n, "retro")] + by[(a, "retro")]  # specchiato
    cut = '<div class="cut"></div>'
    return (
        '<!doctype html><html lang="%s"><head><meta charset="utf-8"><style>%s%s</style></head><body>'
        '<div class="page">%s%s</div><div class="page">%s%s</div></body></html>'
        % (LANG, fonts_css(fonts), CSS, p1, cut, p2, cut)
    )


CHECK = """()=>{const out=[];document.querySelectorAll('.face').forEach((f,i)=>{
  const fb=f.getBoundingClientRect(), pad=26;
  let worst=0; f.querySelectorAll('.s').forEach(e=>{const r=e.getBoundingClientRect();if(r.bottom>worst)worst=r.bottom});
  const body=f.querySelector('.body'); let right=0;
  f.querySelectorAll('.s').forEach(e=>{const r=e.getBoundingClientRect();if(r.right>right)right=r.right});
  out.push({face:i,title:f.querySelector('.hd .r').textContent,bottomFree:Math.round(fb.bottom-pad-worst),
            overflowX:Math.round(right-(fb.right-32)),bodyOverflow:body.scrollHeight>body.clientHeight+1})});
  return out}"""


async def render(html_path, pdf_path, chrome):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        kw = {"executable_path": chrome} if chrome else {}
        b = await p.chromium.launch(**kw)
        pg = await b.new_page(viewport={"width": 1123, "height": 794})
        await pg.goto("file://" + os.path.abspath(html_path), wait_until="networkidle")
        await pg.evaluate("document.fonts.ready")
        info = await pg.evaluate(CHECK)
        await pg.pdf(path=pdf_path, width="297mm", height="210mm", print_background=True, prefer_css_page_size=True)
        await b.close()
    return info


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("md"); ap.add_argument("pdf")
    ap.add_argument("--fonts"); ap.add_argument("--chrome"); ap.add_argument("--html"); ap.add_argument("--lang")
    a = ap.parse_args()
    global LANG
    import json
    LANG = a.lang or json.load(open(os.path.join(HERE, "site.json"), encoding="utf-8"))["default_language"]
    WORDS.update(json.load(open(os.path.join(HERE, "i18n", LANG, "site.json"), encoding="utf-8")).get("vademecum", {}))
    html = build_html(parse(a.md), a.fonts)
    hp = a.html or os.path.splitext(a.pdf)[0] + ".html"
    open(hp, "w", encoding="utf-8").write(html)
    info = asyncio.run(render(hp, a.pdf, a.chrome))
    bad = False
    for f in info:
        flag = f["bottomFree"] < 4 or f["overflowX"] > 2 or f["bodyOverflow"]
        bad |= flag
        print(("SBORDA " if flag else "ok     ") + str(f))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
