/* Interfaccia di un tavolo: schede, barra delle fasi, spiegazione, carte, risultato, registro.
   Disegna lo stato del motore con i testi della lingua; non decide niente. */
const UI = (() => {
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => k in v ? v[k] : `{${k}}`);
// simboli del pulsante di fase: avanti (›) e, a Prova chiusa, ricomincia (›|)
const NEXT_ICON = {
  next: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  restart: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.5 L9 8 L4.5 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3.5 V12.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`};
// altoparlante, con le onde o barrato
const SOUND_ICON = {
  on: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="M13.2 7.3a4 4 0 0 1 0 5.4M15.4 5.2a7 7 0 0 1 0 9.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  off: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="M13.5 7.5l4.5 5M18 7.5l-4.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`};
const MARKUP = `<div class="head"><div class="tabs" role="tablist"></div><button type="button" class="sound" hidden></button></div>
<p class="note"></p>
<div class="bar"><div class="phases"></div><div class="bar-btns"><button type="button" class="undo"><span class="u-ico" aria-hidden="true">&#8630;</span><span class="u-txt"></span></button><button type="button" class="bonfire"></button><button type="button" class="stop" hidden></button><button type="button" class="phase-btn"></button></div></div>
<p class="hint" aria-live="polite"></p>
<div class="play">
<div class="board">
  <div class="hero hero-card"><div class="hero-name"></div><div class="hero-sub"></div><div class="slot-die"></div><div class="hero-help"></div></div>
  <div class="hero trial-card" hidden><div class="hero-name"></div><div class="hero-sub"></div><div class="slot-die"></div><div class="hero-help"></div></div>
  <div class="trial-track" hidden><div class="narrator"><span class="who"></span><p class="step"></p><p class="line"></p>
    <div class="evt-wrap"><div><p class="evt"><span class="evt-k"></span><span class="evt-t"></span></p><p class="evt-note"></p></div></div></div></div>
</div>
<div class="table-col">
  <div class="grid s-graphic"></div>
  <div class="roll"><div class="row"></div><div class="roll-labels"></div><div class="result"></div></div>
</div>
</div>
<div class="log"><ol></ol></div>`;

// un messaggio del motore in testo: i codici delle variabili diventano parole della lingua
function textOf(T, m, suffix = ""){
  const tpl = m.key.startsWith("trial.") ? T.trial.log[m.key.slice(6)] : T.log[m.key + suffix] || T.log[m.key];
  const v = {...m.vars};
  // un elenco di Tarocchi: "il Talento, la Passione e l'Ambizione"
  if (Array.isArray(v.cards)) { const c = v.cards.map(f => T.the_face[f]); v.cards = c.length > 1 ? c.slice(0, -1).join(", ") + T.list_and + c[c.length - 1] : c[0]; }
  for (const k of ["card", "other"]) if (k in v) v[k] = T.faces[v[k]][0];
  for (const k of ["need", "have", "side"]) if (k in v) v[k] = T[v[k]];
  if ("which" in v) v.which = T.which[v.which];
  if ("from" in v && T.the) v.from_the = T.the[v.from];   // "l'1", "il 3": l'articolo dipende dal numero
  if ("action" in v) v.action = T.trial.action[v.action];
  if ("formula" in v) v.formula = T.formula[v.formula];
  return fill(tpl, v);
}
// il comando del suono, con l'icona e il testo per lo stato; si vede solo se ci sono suoni
function soundButton(b, T, on){
  b.hidden = !Sfx.has();
  b.innerHTML = SOUND_ICON[on ? "on" : "off"] + `<span class="s-txt">${T.sound_label}</span>`;
  const label = on ? T.sound_on : T.sound_off;
  b.setAttribute("aria-label", label); b.title = label;
  b.setAttribute("aria-pressed", String(on));
}
// un tocco che non si può fare: l'elemento trema
function nopeEl(x){ x.classList.remove("nope"); void x.offsetWidth; x.classList.add("nope"); }

// root: l'elemento .rnp-table; T: testi del motore; S: testi di questo tavolo; e: il motore; art: illustrazioni
function create(root, T, S, e, art, modes){
  root.innerHTML = MARKUP;
  const $ = sel => root.querySelector(sel);
  const hc = $(".hero-card"), tc = $(".trial-card");
  const el = {tabs: $(".tabs"), note: $(".note"), phases: $(".phases"), bonfire: $(".bonfire"), stop: $(".stop"), sound: $(".sound"), next: $(".phase-btn"), undo: $(".undo"),
    step: $(".narrator .step"), evtK: $(".narrator .evt-k"), evtT: $(".narrator .evt-t"), labels: $(".roll-labels"),
    hint: $(".hint"), board: $(".board"), row: $(".row"), result: $(".result"), grid: $(".grid"), log: $(".log ol"),
    heroSlot: hc.querySelector(".slot-die"), trialCard: tc, trialSlot: tc.querySelector(".slot-die"), track: $(".trial-track"),
    narrator: $(".narrator"), line: $(".narrator .line"), evt: $(".narrator .evt"), evtNote: $(".narrator .evt-note"), who: $(".narrator .who")};
  if (modes.length < 2) { el.tabs.remove(); root.querySelector(".head").classList.add("solo"); }
  // sotto ogni dado la colonna dei Tarocchi che lo ritirano, come nel manuale
  el.labels.innerHTML = T.which.map(w => `<span>${w}</span>`).join("");
  const st = e.state;

  const text = m => textOf(T, m);
  // più messaggi della stessa azione (un gesto e le sue note) si leggono di fila nella spiegazione
  function show(msgs){
    const hint = [];
    for (const m of msgs) {
      const s = text(m);
      if (m.to !== "log") { hint.push(s); el.hint.classList.toggle("warn", m.to === "warn"); }
      if (m.to !== "warn") { const li = document.createElement("li"); li.textContent = s; el.log.append(li); }
    }
    if (hint.length) el.hint.textContent = hint.join(" ");
  }
  const renderSound = on => soundButton(el.sound, T, on);
  const nope = nopeEl;

  function renderCards(){
    el.grid.innerHTML = Rules.TAROTS.map((t, n) => Tarot.card(t, n, st.tarots[n], T, art)).join("");
  }
  function renderText(){
    const trial = e.isTrial();
    if (modes.length > 1) el.tabs.innerHTML = modes.map(m =>
      `<button type="button" role="tab" class="tab${m === st.mode ? " on" : ""}" data-mode="${m}" aria-selected="${m === st.mode}">${T.tabs[m]}</button>`).join("");
    el.note.textContent = S.note[st.mode] || "";
    el.trialCard.hidden = !trial; el.track.hidden = !trial;
    el.board.classList.toggle("with-trial", trial);
    tc.querySelector(".hero-name").textContent = S.trial ? S.trial.name : "";
    tc.querySelector(".hero-sub").textContent = T.trial.sub;
    tc.querySelector(".hero-help").textContent = T.trial.help;
    el.who.textContent = T.trial.who;
    const td = el.trialSlot.firstChild;
    if (td) td.setAttribute("aria-label", fill(T.trial.die_aria, {g: st.trial.g}));
    el.bonfire.textContent = T.again; el.bonfire.title = T.again_title;
    el.undo.querySelector(".u-txt").textContent = T.undo; el.undo.title = T.undo_title; el.undo.setAttribute("aria-label", T.undo);
    el.stop.textContent = T.trial.stop; el.stop.title = T.trial.stop_title;
    hc.querySelector(".hero-name").textContent = T.hero;
    hc.querySelector(".hero-sub").textContent = T.hero_sub;
    hc.querySelector(".hero-help").textContent = T.hero_help;
    const order = Rules.PHASES, at = order.indexOf(st.phase);
    el.phases.innerHTML = order.map((p, i) =>
      `<span class="phase${p === st.phase ? " on" : i < at ? " done" : ""}">${i + 1}. ${T.phases[p]}</span>`).join("");
    const hd = el.heroSlot.firstChild;
    if (hd) hd.setAttribute("aria-label", T.hero_aria);
    for (const d of el.row.children) d.setAttribute("aria-label", T.die_aria);
  }
  function update(busy){
    renderText();
    const trial = e.isTrial(), restart = st.phase === "outcome" && trial && st.trial.ended;
    el.next.innerHTML = `<span>${restart ? T.trial.next_new : T.next[st.phase]}</span>${st.phase === "roll" ? "" : NEXT_ICON[restart ? "restart" : "next"]}`;
    el.next.disabled = busy || st.phase === "roll";
    // Basta così: solo nella Prova, all'Esito di un successo che l'ha portata a 4 o a 5
    el.stop.hidden = !(trial && st.phase === "outcome" && st.trial.canStop);
    el.stop.disabled = busy;
    el.undo.disabled = busy || !e.canUndo();
    const dice = [...el.row.children];
    if (dice.length === 3 && st.phase !== "roll") {
      // il risultato lo dicono i dadi che si vedono: durante un'animazione il motore è già avanti
      const v = +dice[1].dataset.v, side = Rules.outcome(v);
      el.result.innerHTML = trial
        ? fill(T.trial.result, {v: `<b>${v}</b>`, side: T[side], action: T.trial.action[side]})
        : `${fill(T.result, {v: `<b>${v}</b>`, side: T[side]})}${st.phase === "outcome" ? ` · ${T.formula[v]}` : ""}`;
      dice.forEach((d, i) => d.classList.toggle("mid", i === 1));
    } else { el.result.textContent = ""; dice.forEach(d => d.classList.remove("mid")); }
    // cosa si può toccare adesso
    el.grid.querySelectorAll(".tarot").forEach(c => {
      const can = !busy && e.canTarot(+c.dataset.n);
      c.classList.toggle("can", can);
      c.classList.toggle("dim", st.phase === "kharma" && !can && !busy);
    });
    const hd = el.heroSlot.firstChild;
    if (hd) hd.classList.toggle("can", !busy && e.canHero());
    for (const d of dice) d.classList.toggle("can", !busy && e.canTie(+d.dataset.id));
  }
  // la spiegazione della fase
  function hint(){
    el.hint.classList.remove("warn");
    const v = e.mid(), side = Rules.outcome(v);
    if (st.phase === "outcome" && e.isTrial())
      el.hint.textContent = fill(st.trial.ended ? T.trial.hint.end : st.trial.canStop ? T.trial.hint.outcome_stop : T.trial.hint.outcome,
                                 {v, side: T[side], action: T.trial.action[side], g: st.trial.g});
    else if (st.phase === "outcome") el.hint.textContent = fill(T.hint.outcome, {v, side: T[side], formula: T.formula[v]});
    else el.hint.textContent = T.hint[st.phase];
  }
  // Narratore della Prova: la frase, l'Eventualità, e tra un tiro e l'altro la frase che sfuma
  let thinkTimer = 0;
  // step: l'esito del tiro e la spinta sulla Prova; line: il nuovo stato; evt: l'Eventualità, per ultima (RNP-DESIGN, Forme)
  function narrate(line, evt, step){
    el.step.textContent = step || "";
    el.line.textContent = line;
    const m = /^([^:]+):\s*(.*)$/s.exec(evt || "");
    el.evtK.textContent = m ? m[1] : "";
    el.evtT.textContent = m ? m[2] : (evt || "");
    el.evt.hidden = !evt;
    el.evtNote.textContent = evt ? T.trial.events_note : "";
    clearTimeout(thinkTimer);
    el.narrator.classList.remove("pop", "faded", "thinking"); void el.narrator.offsetWidth; el.narrator.classList.add("pop");
  }
  // a ogni tiro nuovo la frase precedente sfuma: adesso conta il tiro, non il racconto;
  // poi al suo posto compaiono dei puntini, il Narratore aspetta l'esito
  function fadeNarrator(){
    el.narrator.classList.add("faded");
    clearTimeout(thinkTimer);
    thinkTimer = setTimeout(() => {
      if (!el.narrator.classList.contains("faded")) return;
      el.line.textContent = T.trial.thinking; el.step.textContent = "";
      el.narrator.classList.add("thinking");
    }, 500);
  }
  return {el, text, show, nope, renderSound, renderCards, renderText, update, hint, narrate, fadeNarrator};
}
return {create, fill, text: textOf, soundButton, nopeEl};
})();
