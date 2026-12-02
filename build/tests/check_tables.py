#!/usr/bin/env python3
"""Verifica automatica dei tavoli interattivi (build/README.md, Tavoli interattivi). La usa Claude.

In un browser senza finestra carica il motore da build/table/ e:
1. rigioca i passi di ogni tavolo con passi (build/tables/ e i tavoli di prova in build/tests/tables/)
   e controlla di arrivare allo stato atteso (expect): se una regola cambiata rompe un esempio, si vede qui;
2. controlla alcune regole a mano (scambio, avvicinamento, dadi uguali, sprigionare ai bordi);
3. controlla che ogni messaggio del motore abbia il suo testo in ogni lingua;
4. fa una prova veloce della sandbox, Un Turno e Una Prova, senza errori nella pagina.

Uso: python build/tests/check_tables.py [--chrome PERCORSO]. Serve Playwright per Python.
Esce con codice 1 se qualcosa non torna.
"""
import argparse
import importlib.util
import json
import re
import sys
import tempfile
from pathlib import Path

BUILD = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("rnp_tables", BUILD / "tables.py")
tables = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tables)

RULES_JS = """() => {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), bad = [];
  const t = (name, got, want) => { if (!eq(got, want)) bad.push(`${name}: ${JSON.stringify(got)} invece di ${JSON.stringify(want)}`); };
  t("scambio 6 e 3", Rules.swap(6, 3), [3, 6]);
  t("avvicinamento 6 e 3", Rules.shift(6, 3), [5, 4]);
  t("avvicinamento 2 e 3", Rules.shift(2, 3), [3, 2]);
  t("dadi uguali 3 3 5", Rules.tie([3, 3, 5], 0), {ok: true, twin: 1, up: 4, down: 2});
  t("dadi uguali a 6", Rules.tie([2, 6, 6], 1).key, "tie_edge");
  t("dadi uguali a 1", Rules.tie([1, 1, 4], 0).key, "tie_edge");
  t("niente da spareggiare", Rules.tie([1, 2, 4], 0).key, "no_tie");
  t("Talento con Negativo", Rules.unleash(0, false, 3).key, "no_outcome");
  t("Ambizione a 6", Rules.unleash(2, false, 6).key, "no_move");
  t("Trauma a 1", Rules.unleash(5, true, 1).key, "no_move");
  t("Competenza a 3", Rules.unleash(3, false, 3), {ok: true, to: 4});
  t("Prova da 5 con Positivo", Rules.trialStep(5, 4), {up: true, to: 6, ended: true, canStop: false});
  t("Prova da 2 con Negativo", Rules.trialStep(2, 3), {up: false, to: 1, ended: true, canStop: false});
  t("Prova da 3 con Positivo: Basta così", Rules.trialStep(3, 5).canStop, true);
  t("Prova da 4 con Positivo: Basta così", Rules.trialStep(4, 6).canStop, true);
  t("Prova da 5 con Negativo: niente Basta così", Rules.trialStep(5, 2).canStop, false);
  t("Tarocco di Orgoglio", Rules.tarotOf("pride"), 3);
  return bad;
}"""

REPLAY_JS = """(cfg) => {
  const r = Engine.replay(cfg), snap = r.engine.snapshot(), exp = cfg.expect || {}, bad = [];
  if (r.failed >= 0) bad.push(`il passo ${r.failed + 1} non riesce: ${r.msgs.map(m => m.key).join(", ")}`);
  for (const k of Object.keys(exp)) if (k !== "tarots" && JSON.stringify(snap[k]) !== JSON.stringify(exp[k]))
    bad.push(`${k}: ${JSON.stringify(snap[k])} invece di ${JSON.stringify(exp[k])}`);
  if (JSON.stringify(Object.entries(snap.tarots).sort()) !== JSON.stringify(Object.entries(exp.tarots || {}).sort()))
    bad.push(`tarots: ${JSON.stringify(snap.tarots)} invece di ${JSON.stringify(exp.tarots || {})}`);
  return bad;
}"""


def engine_keys():
    """Le chiavi dei messaggi che il motore e il Narratore usano, lette dal codice."""
    src = "\n".join((BUILD / "table" / m).read_text(encoding="utf8") for m in ("engine.js", "narrator.js"))
    keys = set()
    # il primo argomento di say(, warn(, log(: una chiave, o una scelta tra chiavi ("a" : "b")
    for arg in re.findall(r'\b(?:say|warn|log)\(([^,{)]+)', src):
        keys |= set(re.findall(r'"([a-z_.]+)"', arg))
    for expr in re.findall(r'const key = ([^;]+);', src):   # key = kind === "swap" ? "swap" : ...
        keys |= set(re.findall(r'"([a-z_]+)"', expr))
    keys |= set(re.findall(r'key: "(trial\.[a-z_]+)"', src))
    keys |= {"trial.won", "trial.lost", "trial.up", "trial.down"}      # costruite con un template
    keys |= set(re.findall(r'key: "([a-z_]+)", vars', (BUILD / "table" / "rules.js").read_text(encoding="utf8")))
    return keys


def check_texts():
    bad = []
    for d in sorted((BUILD / "i18n").iterdir()):
        T = json.loads((d / "table.json").read_text(encoding="utf8"))
        for k in sorted(engine_keys()):
            ok = k[6:] in T["trial"]["log"] if k.startswith("trial.") else k in T["log"]
            if not ok:
                bad.append(f"{d.name}/table.json: manca il testo del messaggio '{k}'")
        for f in tables.FACES:
            if f not in T["faces"]:
                bad.append(f"{d.name}/table.json: manca la faccia '{f}'")
    return bad


def harness(tmp, lang="it"):
    """Una pagina minima con il motore, i testi e la sandbox."""
    t = tables.Tables()
    d = BUILD / "i18n" / lang
    texts = json.loads((d / "table.json").read_text(encoding="utf8"))
    tt = json.loads((d / "tables.json").read_text(encoding="utf8"))
    data = {"table": {"texts": texts, "art": {},
                      "tables": {"sandbox": dict(t.configs["sandbox"], texts=tt.get("sandbox", {}))}}}
    (tmp / "table.js").write_text(t.js(expose=True), encoding="utf8")
    (tmp / "index.html").write_text(
        f"<!doctype html><meta charset='utf-8'><style>{t.css()}</style>"
        f"<div class='rnp-table' data-table='sandbox'></div>"
        f"<script>window.RNP={json.dumps(data, ensure_ascii=False)};</script><script src='table.js'></script>",
        encoding="utf8")
    return t


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--chrome", default="/usr/bin/google-chrome", help="eseguibile di Chrome o Chromium")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    problems = check_texts()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        tmp = Path(tmp)
        t = harness(tmp)
        b = p.chromium.launch(executable_path=a.chrome, args=["--no-sandbox"])
        pg = b.new_page(reduced_motion="reduce")
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto((tmp / "index.html").as_uri())
        pg.wait_for_timeout(800)
        pg.evaluate("() => { window.Rules = __rnp.Rules; window.Engine = __rnp.Engine; }")
        problems += [f"regole: {x}" for x in pg.evaluate(RULES_JS)]
        configs = dict(t.configs)
        for f in sorted((BUILD / "tests" / "tables").glob("*.json")):
            cfg = json.loads(f.read_text(encoding="utf8"))
            tables.check(f"../tests/tables/{f.stem}", cfg)
            configs[f"tests/{f.stem}"] = cfg
        n = 0
        for tid, cfg in configs.items():
            if not cfg.get("steps"):
                continue
            n += 1
            problems += [f"tavolo {tid}: {x}" for x in pg.evaluate(REPLAY_JS, cfg)]
        # sandbox: un Turno, poi la Prova fino al cambio di scheda
        for sel in [".grid .tarot >> nth=0", ".phase-btn", ".phase-btn", ".phase-btn",
                    ".tab[data-mode=trial]", ".phase-btn", ".phase-btn", ".phase-btn", ".bonfire"]:
            pg.locator(sel).click(force=True)
            pg.wait_for_timeout(700)
        log = pg.locator(".log li").all_text_contents()
        if len(log) < 4:
            problems.append(f"sandbox: registro troppo corto dopo la prova veloce ({len(log)} righe)")
        if "{" in " ".join(log):
            problems.append("sandbox: una variabile non sostituita nel registro")
        problems += [f"errore nella pagina: {e}" for e in errors]
        b.close()
    print(f"tavoli con passi rigiocati: {n}")
    for x in problems:
        print("NON TORNA:", x)
    print("tutto torna" if not problems else f"{len(problems)} problemi")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
