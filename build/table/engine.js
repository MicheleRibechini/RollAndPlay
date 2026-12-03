/* Stato e azioni di un tavolo. Niente disegno e niente testi: ogni azione cambia lo stato e restituisce
   cosa è successo (valori prima e dopo, quali dadi) e i messaggi come chiavi dei file di lingua con le loro
   variabili, in codici (facce, esiti), così la stessa azione vale in ogni lingua e si verifica senza browser.
   Il disegno e le animazioni li fa mount.js, nello stesso ordine. */
const Engine = (() => {
// msg: dove va un messaggio. "say": spiegazione e registro; "warn": solo spiegazione, in evidenza; "log": solo registro
const say = (key, vars = {}) => ({to: "say", key, vars});
const warn = (key, vars = {}) => ({to: "warn", key, vars});
const log = (key, vars = {}) => ({to: "log", key, vars});

// cfg: la configurazione del tavolo (build/tables/<id>.json); rng: il caso, di norma Math.random
function create(cfg = {}, rng = Math.random){
  const start = cfg.start || {};
  const allowed = g => !cfg.gestures || cfg.gestures.includes(g);
  const die = () => 1 + Math.floor(rng() * 6);
  const s = {
    mode: (cfg.modes || ["turn"])[0], phase: "roll", rollNo: 0,
    dice: [1, 2, 3].map((v, id) => ({id, v})),          // in ordine di fila: dopo ogni azione, crescente
    hero: start.hero ?? Rules.HERO_START,
    other: start.other,                                  // un altro Attante con il suo grado, per uno scambio tra due Attanti
    tarots: Rules.TAROTS.map(() => ({h: false, back: false})),
    trial: {g: start.trial ?? Rules.TRIAL.start, ended: false, canStop: false},
    events: {}};                                         // a che frase è arrivata ogni Eventualità
  const isTrial = () => s.mode === "trial";
  const vals = () => s.dice.map(d => d.v);
  const mid = () => s.dice[1].v;
  const row = () => vals().join(", ");
  const sortDice = () => s.dice.sort((a, b) => a.v - b.v);   // stabile: a parità resta l'ordine di prima
  const faceOf = n => Rules.shown(n, s.tarots[n].back).face;
  const closed = () => warn("closed");
  // dopo un gesto del Kharma, due dinamiche che le regole non dicono da sole (RNP-SITE, Tavoli interattivi):
  // il dado di mezzo si sposta ma il risultato resta, perché un altro dado aveva già quel valore;
  // il risultato cambia esito e ora si possono sprigionare Tarocchi che prima no. "Al tavolo": vale anche dove il tavolo non permette il gesto
  function notes(v1, moved, touched){
    const out = [], v2 = mid();
    if (moved !== undefined && moved !== v1 && v2 === v1) out.push(say("same_result", {from: v1, to: moved, row: row(), v: v2}));
    if (Rules.outcome(v2) !== Rules.outcome(v1)) {
      const cards = s.tarots.map((t, n) => n).filter(n => n !== touched && Rules.unleash(n, s.tarots[n].back, v2).ok).map(faceOf);
      if (cards.length) out.push(say(cards.length > 1 ? "now_unleash_many" : "now_unleash", {side: Rules.outcome(v2), cards}));
    }
    return out;
  }
  // Annulla (RNP-SITE, Prova un Turno): gli stati prima di ogni gesto della fase in corso. Il tiro e il cambio di fase lo svuotano
  let hist = [];
  const remember = () => hist.push({dice: s.dice.map(d => ({...d})), hero: s.hero, tarots: s.tarots.map(t => ({...t}))});
  const forget = () => { hist = []; };

  // stato di partenza dei Tarocchi: {"skill": "pride h"} = il Tarocco skill/pride mostra pride, in orizzontale
  function applyTarots(map){
    for (const [id, how] of Object.entries(map || {})) {
      const n = Rules.tarotOf(id), [face, h] = how.split(" ");
      if (n < 0) throw new Error(`Tarocco sconosciuto: ${id}`);
      s.tarots[n] = {back: Rules.TAROTS[n].ominous.face === face, h: h === "h"};
    }
  }
  applyTarots(start.tarots);

  const api = {
    state: s, mid, row, faceOf, isTrial,
    // ---------- cosa si può toccare adesso (per gli aloni verdi)
    canTarot(n){
      if (s.phase === "fate") return allowed("reroll") && Rules.canReroll(s.tarots[n]);
      if (s.phase === "kharma") return allowed("unleash") && Rules.unleash(n, s.tarots[n].back, mid()).ok;
      return false;
    },
    canHero: () => s.phase === "kharma" && (allowed("swap") || allowed("shift")) && s.hero !== mid(),
    canTie: id => s.phase === "kharma" && allowed("tie") && Rules.tie(vals(), s.dice.findIndex(d => d.id === id)).ok,
    canUndo: () => (s.phase === "fate" || s.phase === "kharma") && hist.length > 0,
    // toglie l'ultimo gesto della fase in corso: dadi, Tarocchi ed Eroe tornano come prima
    undo(){
      if (!api.canUndo()) return {ok: false, msgs: []};
      const p = hist.pop();
      s.dice = p.dice; s.hero = p.hero; s.tarots = p.tarots;
      return {ok: true, msgs: [say("undo")]};
    },

    // ---------- turno: un tiro nuovo; con il Falò, Tarocchi verticali e fausti ed Eroe al grado di partenza
    newTurn(bonfire){
      s.phase = "roll"; s.trial.canStop = false; forget();
      const msgs = [];
      if (bonfire) {
        s.tarots.forEach(t => { t.h = false; t.back = false; });
        if (s.rollNo) msgs.push(isTrial() ? log("trial.bonfire", {g: s.trial.g}) : say("bonfire"));
        s.hero = Rules.HERO_START;
        if (s.other !== undefined) s.other = Rules.HERO_START;   // nell'esempio del Falò anche la Squadra torna a 6
      }
      return {msgs, hero: s.hero};
    },
    roll(values){
      const v = values || [die(), die(), die()];
      s.dice.forEach((d, i) => { d.v = v[i]; });
      sortDice();
      s.phase = "fate"; s.rollNo++; forget();
      return {values: v, msgs: [say("roll", {n: s.rollNo, row: row(), v: mid()})]};
    },
    // ---------- Sorte
    reroll(n, to){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "fate") return {ok: false, msgs: []};
      if (!allowed("reroll")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      if (!Rules.canReroll(s.tarots[n])) return {ok: false, nope: true, msgs: [warn("locked", {card: faceOf(n)})]};
      remember();
      s.tarots[n].h = true;
      const idx = Rules.TAROTS[n].die, d = s.dice[idx], from = d.v;
      d.v = to ?? die();
      sortDice();
      return {ok: true, id: d.id, from, to: d.v,
              msgs: [say("reroll", {card: faceOf(n), which: idx, from, to: d.v, row: row(), v: mid()})]};
    },
    toKharma(){
      if (s.phase !== "fate") return {ok: false, msgs: []};
      s.phase = "kharma"; forget();
      return {ok: true, msgs: [say("to_kharma")]};
    },
    // ---------- Kharma
    unleash(n){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, msgs: []};
      if (!allowed("unleash")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const t = s.tarots[n], c = Rules.unleash(n, t.back, mid());
      if (!c.ok) return {ok: false, nope: true, msgs: [warn(c.key, {card: faceOf(n), ...c.vars})]};
      remember();
      const card = faceOf(n), wasH = t.h, d = s.dice[1], from = d.v;
      d.v = c.to; sortDice();
      t.h = false; t.back = !t.back;
      return {ok: true, id: d.id, from, to: c.to, wasH,
              msgs: [say(wasH ? "unleash_h" : "unleash", {card, from, to: c.to, other: faceOf(n), row: row(), v: mid()}), ...notes(from, c.to, n)]};
    },
    hero(kind){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, nope: true, msgs: [warn("fate_only")]};
      if (!allowed(kind)) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const d = s.dice[1], h1 = s.hero, m1 = d.v;
      if (h1 === m1) return {ok: false, nope: true, msgs: [warn("equal", {v: h1})]};
      const [h2, m2] = kind === "swap" ? Rules.swap(h1, m1) : Rules.shift(h1, m1);
      remember();
      s.hero = h2; d.v = m2; sortDice();
      const key = kind === "swap" ? "swap" : Math.abs(h1 - m1) === 1 ? "shift_one" : "shift";
      return {ok: true, id: d.id, hero: h2, mid: m2, msgs: [say(key, {h1, m1, h2, m2, row: row(), v: mid()}), ...notes(m1, m2)]};
    },
    // Kharma tra due Attanti: l'Eroe e l'altro Attante si scambiano i gradi (tappa 5, la Squadra e Thaddeus)
    swapOther(){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.other === undefined) return {ok: false, msgs: []};
      if (s.hero === s.other) return {ok: false, nope: true, msgs: [warn("equal", {v: s.hero})]};
      [s.hero, s.other] = [s.other, s.hero];
      return {ok: true, hero: s.hero, other: s.other, msgs: []};
    },
    // il Prezzo (tappa 6): il Narratore vende un punto sul tiro, il dado di mezzo si sposta di "by"
    price(by){
      const d = s.dice[1], from = d.v, to = from + by;
      if (!by || to < Rules.MIN || to > Rules.MAX) return {ok: false, msgs: [warn("no_price", {v: from})]};
      d.v = to; sortDice();
      return {ok: true, id: d.id, from, to, msgs: [say("price", {from, to, row: row(), v: mid()})]};
    },
    // solo per mostrare il riordino (Tre dadi): un dado si ritira da solo, senza Tarocchi. Non è una regola del Turno
    rerollDie(id, to){
      const d = s.dice.find(x => x.id === id), from = d.v;
      d.v = to ?? die(); sortDice();
      return {ok: true, id, from, to: d.v, msgs: []};
    },
    tie(id){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, nope: true, msgs: [warn("fate_only")]};
      if (!allowed("tie")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const i = s.dice.findIndex(d => d.id === id), c = Rules.tie(vals(), i);
      if (!c.ok) return {ok: false, nope: true, msgs: [warn(c.key, c.vars)]};
      remember();
      const a = s.dice[i], b = s.dice[c.twin], v = a.v, v1 = mid();
      a.v = c.up; b.v = c.down; sortDice();
      return {ok: true, ids: [a.id, b.id], up: c.up, down: c.down,
              msgs: [say("tie", {v, up: c.up, down: c.down, row: row(), r: mid()}), ...notes(v1)]};
    },
    // ---------- Esito; nella Prova, il passo della Prova e l'eventuale Eventualità
    conclude(){
      if (s.phase !== "kharma") return {ok: false, msgs: []};
      s.phase = "outcome"; forget();
      const v = mid(), side = Rules.outcome(v);
      if (!isTrial()) return {ok: true, v, msgs: [say("outcome", {v, side, formula: v})]};
      return {ok: true, v, trial: true, msgs: [log("trial.outcome", {v, side, action: side})]};
    },
    // il passo della Prova dopo l'Esito: a parte, perché l'interfaccia lo mostra dopo l'Esito
    advanceTrial(){
      const v = mid(), from = s.trial.g, st = Rules.trialStep(from, v);
      s.trial.g = st.to; s.trial.ended = st.ended; s.trial.canStop = st.canStop;
      return {v, from, to: st.to, up: st.up, ended: st.ended, canStop: st.canStop};
    },
    // "Basta così": dopo un successo a 4 o a 5 la Prova si chiude lì, finché non si tira di nuovo
    stopTrial(){
      if (s.phase !== "outcome" || !s.trial.canStop) return {ok: false, msgs: []};
      s.trial.ended = true; s.trial.canStop = false;
      return {ok: true, g: s.trial.g, msgs: [log("trial.stopped", {g: s.trial.g})]};
    },
    // la frase successiva di un'Eventualità (lista di n frasi, a rotazione), o -1 se a quel risultato non ce n'è
    event(v, n){
      if (!n) return -1;
      const i = s.events[v] = ((s.events[v] ?? Math.floor(rng() * n)) + 1) % n;
      return i;
    },
    newTrial(){
      s.trial = {g: start.trial ?? Rules.TRIAL.start, ended: false, canStop: false};
      return {g: s.trial.g, msgs: [log("trial.start", {g: s.trial.g})]};
    },
    // cambio di scheda: registro e Tarocchi da capo, Eroe al grado di partenza
    switchMode(m){
      s.mode = m; s.rollNo = 0; s.phase = "roll"; forget();
      s.tarots.forEach(t => { t.h = false; t.back = false; });
      s.hero = Rules.HERO_START;
    },

    // ---------- per i tavoli degli esempi e per la verifica: i passi di build/tables/<id>.json, senza animazioni
    play(step){
      const n = () => { const i = Rules.tarotOf(step.tarot); if (i < 0) throw new Error(`Tarocco sconosciuto: ${step.tarot}`); return i; };
      const dieWith = v => { const d = s.dice.find(x => x.v === v); if (!d) throw new Error(`Nessun dado a ${v}`); return d.id; };
      switch (step.do) {
        case "roll": return api.roll(step.dice);
        case "reroll": return api.reroll(n(), step.to);
        case "kharma": return api.toKharma();
        case "unleash": return api.unleash(n());
        case "swap": case "shift": return api.hero(step.do);
        case "swap_other": return api.swapOther();
        case "tie": return api.tie(dieWith(step.value));
        case "outcome": { const r = api.conclude(); if (r.trial) api.advanceTrial(); return r; }
        case "stop": return api.stopTrial();
        case "bonfire": return api.newTurn(true);
        case "price": return api.price(step.by);
        default: throw new Error(`Passo sconosciuto: ${step.do}`);
      }
    },
    // lo stato in forma leggibile, come "expect" nelle configurazioni
    snapshot(){
      const tarots = {};
      s.tarots.forEach((t, n) => {
        const how = faceOf(n) + (t.h ? " h" : "");
        if (how !== Rules.TAROTS[n].auspicious.face) tarots[Rules.TAROTS[n].auspicious.face] = how;
      });
      const snap = {phase: s.phase, dice: vals(), hero: s.hero, tarots};
      if (s.other !== undefined) snap.other = s.other;
      if (isTrial()) { snap.trial = s.trial.g; snap.trial_closed = s.trial.ended; }
      return snap;
    }};
  return api;
}

// un tavolo d'esempio rigiocato da capo: lo stato di partenza, poi i passi. Se un passo non riesce, si ferma lì
function replay(cfg){
  // il rigioco mostra l'esempio: tutti i gesti valgono, anche quelli che Prova tu non permette
  const e = create(Object.assign({}, cfg, {gestures: undefined}), () => { throw new Error("un passo senza valore ha chiesto un numero a caso"); });
  if (cfg.start && cfg.start.dice) e.roll(cfg.start.dice);
  if (cfg.start && cfg.start.phase === "kharma") e.toKharma();
  for (const [i, step] of (cfg.steps || []).entries()) {
    const r = e.play(step);
    if (r && r.ok === false) return {engine: e, failed: i, msgs: r.msgs};
  }
  return {engine: e, failed: -1};
}

return {create, replay};
})();
