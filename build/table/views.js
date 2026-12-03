/* Tavoli senza Turno (RNP-SITE, Tavoli interattivi): il righello del Kairos, il Tarocco annotato, la disposizione
   ufficiale. Mostrano lo stato del loro esempio e si toccano; niente motore e niente rigioco.
   Configurazione: build/tables/<id>.json con "kind" ("ruler", "card", "layout"); testi sotto il suo id. */
const Views = (() => {
const fill = UI.fill;
const head = sound => `<div class="head solo">${sound ? `<button type="button" class="sound" hidden></button>` : ""}</div>`;
// il comando del suono di un tavolo che suona: spento, salvo "sound": true (la sandbox)
function sound(root, cfg, T){
  const b = root.querySelector(".sound");
  const on = () => Sfx.enabled(cfg.sound === true);
  if (!b) return on;
  const render = () => UI.soundButton(b, T, on());
  b.onclick = () => Sfx.set(!on());
  document.addEventListener("rnp-sound", render);
  render();
  return on;
}
const key = (ev, fn) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn(); } };

// ---------- righello del Kairos: i gradi da 1 a 6, i dadi degli Attanti dell'esempio; un tocco, la lettura
function ruler(root, cfg, T){
  const S = cfg.texts || {}, marks = cfg.marks || [];
  // le frasi per grado, se il richiamo nel MANUAL ha una tabella (il cancello della tappa 3): {"1": "No: ...", ...}
  const readings = root.dataset.readings ? JSON.parse(root.dataset.readings) : null;
  root.classList.add("v-ruler");
  const col = g => marks.filter(m => m.g === g).map(m =>
    `<button type="button" class="mark" data-mark="${m.id}"><span class="mark-die"></span><span class="mark-name">${S.marks[m.id].label || S.marks[m.id].name}</span></button>`).join("");
  root.innerHTML = head(false) + (readings && readings.q ? `<p class="ruler-q">${readings.q}</p>` : "") + `<div class="ruler">`
    + `<div class="marks">${[1, 2, 3, 4, 5, 6].map(g => `<div>${col(g)}</div>`).join("")}</div>`
    + `<div class="cells">${[1, 2, 3, 4, 5, 6].map(g => `<button type="button" class="cell${g > 3 ? " pos" : " neg"}" data-g="${g}">${g}</button>`).join("")}</div>`
    + `<div class="sides"><span>${T.neg}</span><span>${T.pos}</span></div></div>`
    + `<p class="caption" aria-live="polite">${S.start || ""}</p>`
    // con le frasi del MANUAL, sotto il righello restano tutte visibili, e quella del grado scelto si accende
    + (readings ? `<ol class="readings">${[1, 2, 3, 4, 5, 6].map(g => `<li data-g="${g}"><b>${g}</b> ${readings[g]}</li>`).join("")}</ol>` : "");
  for (const m of marks) {
    const d = Dice.make(m.g, m.tint || "", fill(S.die_aria || "{name}: {g}", {name: S.marks[m.id].name, g: m.g}));
    d.classList.add("fixed"); d.removeAttribute("tabindex"); d.setAttribute("role", "img");
    root.querySelector(`[data-mark="${m.id}"] .mark-die`).append(d);
  }
  const cap = root.querySelector(".caption");
  const pick = (b, text, g) => {
    root.querySelectorAll(".cell, .mark").forEach(x => x.classList.toggle("on", x === b));
    root.querySelectorAll(".readings li").forEach(x => x.classList.toggle("on", +x.dataset.g === g));
    cap.textContent = text;
  };
  const cellText = g => `${g}: ${T.reading[g]}. ${readings ? readings[g] : T.formula[g]}`;
  root.querySelector(".ruler").addEventListener("click", ev => {
    const c = ev.target.closest(".cell"), m = ev.target.closest(".mark");
    if (c) { const g = +c.dataset.g; pick(c, cellText(g), g); }
    else if (m) pick(m, S.marks[m.dataset.mark].line, marks.find(x => x.id === m.dataset.mark).g);
  });
  root.querySelectorAll(".readings li").forEach(li => li.addEventListener("click", () => root.querySelector(`.cell[data-g="${li.dataset.g}"]`).click()));
  // con le frasi, si parte dal grado dell'esempio già scelto
  if (readings && marks[0]) { const g = marks[0].g; pick(root.querySelector(`.cell[data-g="${g}"]`), cellText(g), g); }
  root.rnp = {pick: g => root.querySelector(`.cell[data-g="${g}"]`).click()};
}

// ---------- Tarocco annotato: una carta grande, numeri sulle sue parti e una legenda che segue la faccia
function card(root, cfg, T, art){
  const S = cfg.texts || {}, n = Rules.tarotOf(cfg.tarot), t = Rules.TAROTS[n], st = {h: false, back: false};
  root.classList.add("v-card");
  root.innerHTML = head(true) + `<div class="anno"><div class="anno-card s-graphic">${Tarot.card(t, n, st, T, art)}`
    + [1, 2, 3, 4, 5].map(i => `<span class="badge b${i}" aria-hidden="true">${i}</span>`).join("") + `</div>`
    + `<div class="anno-side"><ol class="legend" aria-live="polite"></ol><button type="button" class="turn"></button></div></div>`;
  const on = sound(root, cfg, T), c = root.querySelector(".tarot"), list = root.querySelector(".legend");
  function legend(){
    const which = st.back ? "ominous" : "auspicious", side = t[which], fx = Rules.EFFECTS[side.effect];
    const [name, omen] = T.faces[side.face];
    const v = {name, omen, t1: T.tags[Rules.DIE_TRAITS[t.die]], t2: T.tags[side.effect], which: T.which[t.die],
               need: T[fx.trigger], effect: S.legend[fx.step > 0 ? "better" : "worse"],
               mark: fx.trigger === "pos" ? "✓" : "✗", step: fx.step > 0 ? "+1" : "-1"};   // i segni disegnati sulla carta
    c.setAttribute("aria-label", fill(T.card_face_aria, {name}));
    list.innerHTML = ["name_" + which, "traits", "omen", "die", "unleash"].map(k => `<li>${fill(S.legend[k], v)}</li>`).join("");
    root.querySelector(".turn").textContent = S.turn;
  }
  const turn = () => { st.back = !st.back; c.classList.toggle("back", st.back); Sfx.play("flip", on()); legend(); };
  c.addEventListener("click", turn);
  c.addEventListener("keydown", ev => key(ev, turn));
  root.querySelector(".turn").onclick = turn;
  legend();
  root.rnp = {turn, state: st};
}

// ---------- disposizione ufficiale: i sei Tarocchi sopra i dadi dell'esempio, ogni colonna sopra il dado che ritira
function layout(root, cfg, T, art){
  const S = cfg.texts || {}, st = Rules.TAROTS.map(() => ({h: false, back: false}));
  // "hide": ["dice"]: solo i sei Tarocchi, da esaminare (Prima di giocare)
  const noDice = (cfg.hide || []).includes("dice");
  root.classList.add("ex", "v-layout");
  root.innerHTML = head(true) + `<div class="ex-board"><div class="grid s-graphic">`
    + Rules.TAROTS.map((t, n) => Tarot.card(t, n, st[n], T, art)).join("")
    + `</div>${noDice ? "" : `<div class="ex-dice row"></div><div class="ex-labels">${T.which.map(w => `<span>${w}</span>`).join("")}</div>`}</div>`
    + `<p class="caption">${S.start || ""}</p>`;
  const on = sound(root, cfg, T), row = root.querySelector(".ex-dice");
  [...(noDice ? [] : cfg.start.dice)].sort((a, b) => a - b).forEach((v, i) => {
    const d = Dice.make(v, "", T.die_aria);
    d.classList.add("fixed"); d.classList.toggle("mid", i === 1); d.removeAttribute("tabindex"); d.setAttribute("role", "img");
    row.append(d);
  });
  const grid = root.querySelector(".grid");
  const label = x => { const k = +x.dataset.n; x.setAttribute("aria-label", fill(T.card_zoom_aria, {name: T.faces[Rules.shown(k, st[k].back).face][0]})); };
  // la carta si apre grande; girata lì, resta girata anche qui
  const open = x => { const k = +x.dataset.n; Zoom.open(k, st[k], T, art, () => { x.classList.toggle("back", st[k].back); label(x); }, on); };
  grid.querySelectorAll(".tarot").forEach(label);
  grid.addEventListener("click", ev => { const x = ev.target.closest(".tarot"); if (x) open(x); });
  grid.addEventListener("keydown", ev => { const x = ev.target.closest(".tarot"); if (x) key(ev, () => open(x)); });
  root.rnp = {state: st};
}

// ---------- foglio di carta (A5): un titolo e righe scritte a mano, con il Kairos a matita. Serve per ciò che si
// conserva tra le sessioni (Imprese e Status) e per gli appunti degli Attori (gli Indizi). Le righe si scrivono
// una volta quando il foglio entra nello schermo; Rigioca le riscrive. Senza righe è un foglio bianco.
function sheet(root, cfg, T){
  const S = cfg.texts || {}, rows = cfg.rows || [], R = S.rows || {};
  const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
  root.classList.add("v-sheet");
  root.innerHTML = `<div class="paper"><p class="paper-t">${S.title || ""}</p><ol class="paper-rows">`
    + rows.map((r, i) => `<li data-i="${i}"><span class="p-text"></span><span class="p-g"></span></li>`).join("")
    + `${rows.length ? "" : "<li></li><li></li><li></li>"}</ol></div>`
    + (S.start ? `<p class="caption" aria-live="polite">${S.start}</p>` : "")
    + (rows.length && !cfg.still ? `<div class="ex-btns"><button type="button" class="replay">${T.example.replay}</button></div>` : "");
  const lis = [...root.querySelectorAll(".paper-rows li[data-i]")], cap = root.querySelector(".caption");
  let busy = false, played = false;
  const write = (el, text, cls) => { el.innerHTML = `<span class="hand ${cls} write">${text}</span>`; };
  async function replay(){
    if (busy) return;
    busy = true;
    const b = root.querySelector(".replay"); if (b) b.disabled = true;
    lis.forEach(li => { li.querySelector(".p-text").innerHTML = ""; li.querySelector(".p-g").innerHTML = ""; });
    if (cap) cap.textContent = S.start || "";
    for (const [i, r] of rows.entries()) {
      await wait(500);
      write(lis[i].querySelector(".p-text"), R[r.text] || r.text, "ink");
      if (r.g) { await wait(900); write(lis[i].querySelector(".p-g"), r.g, "pencil"); }
    }
    await wait(900);
    if (cap && S.say) cap.textContent = S.say;
    busy = false; played = true;
    if (b) b.disabled = false;
  }
  const rb = root.querySelector(".replay"); if (rb) rb.onclick = replay;
  root.rnp = {replay};
  if (!rows.length) return root;
  if (cfg.still || Dice.reduce()) { rows.forEach((r, i) => { lis[i].querySelector(".p-text").innerHTML = `<span class="hand ink">${R[r.text] || r.text}</span>`; if (r.g) lis[i].querySelector(".p-g").innerHTML = `<span class="hand pencil">${r.g}</span>`; }); if (cap && S.say) cap.textContent = S.say; return root; }
  const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting) && !played && !busy) { io.disconnect(); replay(); } }, {threshold: .6});
  io.observe(root.querySelector(".paper"));
  return root;
}

return {ruler, card, layout, sheet};
})();

/* Una carta da vicino: si apre grande al centro dello schermo, con il tasto per vedere l'altra faccia.
   Serve da telefono, dove nei tavoli le carte sono piccole. Si chiude con la X, toccando fuori o con Esc. */
const Zoom = (() => {
let box = null, last = null;
// n: il Tarocco; st: il suo stato {h, back}, che il tasto cambia; done: dopo ogni giro; on: il suono
function open(n, st, T, art, done, on){
  close();
  last = document.activeElement;
  box = document.createElement("div");
  box.className = "rnp-table rnp-zoom";
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = `<div class="zoom-in"><button type="button" class="zoom-x" aria-label="${T.zoom.close}">&times;</button>`
    + `<div class="s-graphic">${Tarot.card(Rules.TAROTS[n], n, {h: false, back: st.back}, T, art)}</div>`
    + `<button type="button" class="zoom-turn main">${T.zoom.turn}</button></div>`;
  document.body.append(box);
  const c = box.querySelector(".tarot");
  c.removeAttribute("tabindex"); c.setAttribute("role", "img");
  const label = () => c.setAttribute("aria-label", T.faces[Rules.shown(n, st.back).face][0]);
  label();
  const turn = () => { st.back = !st.back; c.classList.toggle("back", st.back); Sfx.play("flip", on ? on() : Sfx.enabled(false)); label(); if (done) done(); };
  box.querySelector(".zoom-turn").onclick = turn;
  c.addEventListener("click", turn);
  box.querySelector(".zoom-x").onclick = close;
  box.addEventListener("click", ev => { if (ev.target === box) close(); });
  document.addEventListener("keydown", esc);
  box.querySelector(".zoom-turn").focus();
}
function esc(ev){ if (ev.key === "Escape") close(); }
function close(){
  if (!box) return;
  box.remove(); box = null;
  document.removeEventListener("keydown", esc);
  if (last && last.focus) last.focus();
}
return {open, close};
})();
