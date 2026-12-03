#!/usr/bin/env python3
"""Verifica automatica dei tavoli interattivi (build/README.md, Tavoli interattivi). La usa Claude.

In un browser senza finestra carica il motore da build/table/ e:
1. rigioca i passi di ogni tavolo con passi (build/tables/ e i tavoli di prova in build/tests/tables/)
   e controlla di arrivare allo stato atteso (expect): se una regola cambiata rompe un esempio, si vede qui;
2. controlla alcune regole a mano (scambio, avvicinamento, dadi uguali, sprigionare ai bordi);
3. controlla che ogni messaggio del motore abbia il suo testo in ogni lingua;
4. fa una prova veloce della sandbox, Un Turno e Una Prova, senza errori nella pagina;
5. prova i tavoli del manuale: righello, carta annotata, disposizione, tavolo dell'esempio con Prova tu,
   e il rigioco quando il tavolo entra nello schermo (con le animazioni vere, non ridotte).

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
  // le note del Kharma (engine.js, notes): il risultato che resta per il riordino, i Tarocchi che il nuovo esito libera
  const keys = r => r.msgs.slice(1).map(m => m.key + (m.vars.cards ? ":" + m.vars.cards.join("+") : ""));
  let e = Engine.create({}); e.roll([3, 5, 5]); e.toKharma();
  t("nota: 3 5 5, Talento", keys(e.unleash(0)), ["same_result"]);
  e = Engine.create({}); e.roll([2, 3, 5]); e.toKharma();
  t("nota: 2 3 5, Dovere", keys(e.unleash(4)), ["now_unleash_many:talent+passion+ambition"]);
  e = Engine.create({}); e.roll([2, 3, 6]); e.toKharma();
  t("nota: 2 3 6, scambio a 6: risultato 6, nessun Tarocco", keys(e.hero("swap")), []);
  e = Engine.create({start: {tarots: {skill: "pride"}}}); e.roll([2, 3, 5]); e.toKharma();
  t("nota: Orgoglio, nessuna nota", keys(e.unleash(3)), []);
  e = Engine.create({}); e.roll([2, 3, 4]);
  t("Prezzo +1", e.price(1).to, 4);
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
    """Una pagina minima con il motore, i testi e tutti i tavoli: la sandbox in cima, gli altri sotto, distanziati."""
    t = tables.Tables()
    d = BUILD / "i18n" / lang
    texts = json.loads((d / "table.json").read_text(encoding="utf8"))
    tt = json.loads((d / "tables.json").read_text(encoding="utf8"))
    data = {"table": {"texts": texts, "art": {},
                      "tables": {tid: dict(cfg, texts=tt.get(tid, {})) for tid, cfg in t.configs.items()},
                      "actants": tt.get("actants", {})}}
    others = [x for x in t.configs if x != "sandbox"]
    (tmp / "table.js").write_text(t.js(expose=True), encoding="utf8")
    (tmp / "index.html").write_text(
        f"<!doctype html><meta charset='utf-8'><style>{t.css()}</style>"
        f"<div class='rnp-table' data-table='sandbox'></div>"
        + "".join(f"<div style='height:1500px'></div><div class='rnp-table' data-table='{x}'></div>" for x in others)
        + f"<script>window.RNP={json.dumps(data, ensure_ascii=False)};</script><script src='table.js'></script>",
        encoding="utf8")
    return t


VIEWS_JS = """() => {
  const bad = [], q = id => document.querySelector(`.rnp-table[data-table='${id}']`);
  const has = (name, txt, want) => { if (!txt.includes(want)) bad.push(`${name}: "${txt}" non contiene "${want}"`); };
  const k = q("kairos");
  if (k) { k.rnp.pick(3); has("righello, grado 3", k.querySelector(".caption").textContent, "3: Negativo, con un'Opportunità. No, ma...");
           k.querySelector("[data-mark=lord]").click(); has("righello, lord", k.querySelector(".caption").textContent, "Il lord è a 2"); }
  const c = q("tarot-card");
  if (c) { has("carta, fausta", c.querySelector(".legend").textContent, "Competenza");
           c.rnp.turn(); has("carta, girata", c.querySelector(".legend").textContent, "Orgoglio");
           has("carta, girata", c.querySelector(".legend").textContent, "lo peggiora"); }
  const l = q("tarot-layout");
  if (l) { l.querySelector(".tarot").click();
           const z = document.querySelector(".rnp-zoom");
           if (!z) bad.push("disposizione: il tocco non ingrandisce la carta");
           else { z.querySelector(".zoom-turn").click(); z.querySelector(".zoom-x").click(); }
           if (!l.rnp.state[0].back) bad.push("disposizione: il Talento non si è girato");
           if (document.querySelector(".rnp-zoom")) bad.push("disposizione: la carta ingrandita non si chiude");
           const dice = [...l.querySelectorAll(".ex-dice .die")].map(d => +d.dataset.v);
           if (JSON.stringify(dice) !== "[1,3,5]") bad.push(`disposizione: dadi ${dice}`); }
  // carte degli Attanti: si girano, e con i passi compaiono la Condizione e la Crescita
  for (const r of document.querySelectorAll(".rnp-table.v-actants")) {
    const id = r.dataset.table, c = r.querySelector(".ac-card"), was = c.classList.contains("back");
    c.click(); if (c.classList.contains("back") === was) bad.push(`carte ${id}: la carta non si gira`);
    c.click();
  }
  const cond = q("condition");
  if (cond && !cond.querySelector(".hand.pencil")) bad.push("carte condition: la Condizione non è scritta");
  const grow = q("growth");
  if (grow && !(grow.querySelector("li.struck") && grow.querySelector("li.struck .hand"))) bad.push("carte growth: il Tratto non è trasformato");
  return bad;
}"""


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--chrome", default="/usr/bin/google-chrome", help="eseguibile di Chrome o Chromium")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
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
            if not cfg.get("steps") or cfg.get("kind", "play") != "play":
                continue
            n += 1
            problems += [f"tavolo {tid}: {x}" for x in pg.evaluate(REPLAY_JS, cfg)]
        # sandbox: un Turno, poi la Prova fino al cambio di scheda
        sb = ".rnp-table[data-table=sandbox] "
        for sel in [".grid .tarot >> nth=0", ".phase-btn", ".phase-btn", ".phase-btn",
                    ".tab[data-mode=trial]", ".phase-btn", ".phase-btn", ".phase-btn", ".bonfire"]:
            pg.locator(sb + sel).click(force=True)
            pg.wait_for_timeout(700)
        log = pg.locator(sb + ".log li").all_text_contents()
        if len(log) < 4:
            problems.append(f"sandbox: registro troppo corto dopo la prova veloce ({len(log)} righe)")
        if "{" in " ".join(log):
            problems.append("sandbox: una variabile non sostituita nel registro")
        # tavoli del manuale, con le animazioni ridotte: stato finale subito, poi Prova tu
        problems += [f"tavoli senza Turno: {x}" for x in pg.evaluate(VIEWS_JS)]
        for tid, cfg in t.configs.items():
            if not cfg.get("steps") or cfg.get("kind", "play") != "play":
                continue
            sel = f".rnp-table[data-table='{tid}']"
            problems += [f"tavolo dell'esempio {tid}: {x}" for x in pg.evaluate(
                "([sel, cfg]) => { const r = document.querySelector(sel).rnp, s = r.engine.snapshot(), bad = [];"
                " const want = cfg.rewind ? {dice: [...cfg.start.dice].sort((a, b) => a - b)} : cfg.expect;"
                " for (const k of ['phase', 'dice']) if (k in want && JSON.stringify(s[k]) !== JSON.stringify(want[k])) bad.push(`${k}: ${JSON.stringify(s[k])}`);"
                " return bad; }", [sel, cfg])]
            goal = cfg.get("goal")
            if goal:
                pg.evaluate(f"() => document.querySelector(\"{sel}\").rnp.tryStart()")
                if goal.get("tarot"):
                    idx = pg.evaluate(f"() => __rnp.Rules.tarotOf('{goal['tarot']}')")
                    pg.locator(f"{sel} .tarot[data-n='{idx}']").click()
                elif goal["do"] in ("swap", "shift", "swap_other"):
                    pg.locator(f"{sel} .hero-a .die").click()
                elif goal["do"] == "tie":
                    pg.locator(f"{sel} .ex-dice .die.can").first.click()
                else:
                    pg.evaluate(f"() => document.querySelector(\"{sel}\").rnp.rollAgain()")
                pg.wait_for_timeout(300)
                cap = pg.locator(f"{sel} .caption").text_content()
                if "{" in cap or not cap.strip():
                    problems.append(f"Prova tu {tid}: messaggio vuoto o con variabili: {cap!r}")
        problems += [f"errore nella pagina: {e}" for e in errors]
        errors.clear()
        # rigioco all'ingresso nello schermo, con le animazioni vere
        pg2 = b.new_page()
        pg2.on("pageerror", lambda e: errors.append(str(e)))
        pg2.goto((tmp / "index.html").as_uri())
        pg2.wait_for_timeout(500)
        for tid, cfg in t.configs.items():
            if not cfg.get("steps") or cfg.get("kind", "play") != "play":
                continue
            sel = f".rnp-table[data-table='{tid}']"
            before = pg2.evaluate(f"() => document.querySelector(\"{sel}\").rnp.engine.snapshot().dice")
            if "dice" in cfg.get("hide", []) or not cfg.get("start", {}).get("dice"):
                continue
            if before != sorted(cfg["start"]["dice"]):
                problems.append(f"tavolo dell'esempio {tid}: prima di entrare nello schermo non mostra lo stato di partenza ({before})")
            pg2.locator(sel).scroll_into_view_if_needed()
            want = sorted(cfg["start"]["dice"]) if cfg.get("rewind") else cfg["expect"]["dice"]
            # si aspetta lo stato giusto invece di un tempo fisso: con rewind prima i dadi devono cambiare,
            # poi tornare come all'inizio; se lo stato finale è uguale a quello di partenza resta l'attesa fissa
            dice = f"document.querySelector(\"{sel}\").rnp.engine.snapshot().dice"
            same = f"JSON.stringify({dice}) === JSON.stringify(%s)"
            try:
                if want == before and not cfg.get("rewind"):
                    pg2.wait_for_timeout(5000)
                else:
                    if cfg.get("rewind"):
                        pg2.wait_for_function(f"() => !({same % json.dumps(before)})", timeout=12000)
                    pg2.wait_for_function(f"() => {same % json.dumps(want)}", timeout=12000)
            except PWTimeout:
                pass                                  # lo stato sbagliato lo segnala il controllo qui sotto
            after = pg2.evaluate(f"() => {dice}")
            if after != want:
                problems.append(f"tavolo dell'esempio {tid}: entrato nello schermo non si è rigiocato ({after})")
        pg2.wait_for_timeout(1500)                    # la coda dell'ultima animazione, per gli errori tardivi
        problems += [f"errore nella pagina, animazioni vere: {e}" for e in errors]
        b.close()
    print(f"tavoli con passi rigiocati: {n}")
    for x in problems:
        print("NON TORNA:", x)
    print("tutto torna" if not problems else f"{len(problems)} problemi")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
