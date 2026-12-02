/* Tavoli senza Turno (RNP-SITE, Tavoli interattivi): il righello del Kairos, il Tarocco annotato, la disposizione
   ufficiale. Mostrano lo stato del loro esempio e si toccano; niente motore e niente rigioco.
   Configurazione: build/tables/<id>.json con "kind" ("ruler", "card", "layout"); testi sotto il suo id. */
const Views = (() => {
const fill = UI.fill;
const head = sound => `<div class="head solo">${sound ? `<button type="button" class="sound" hidden></button>` : ""}</div>`;
// il comando del suono di un tavolo che suona: acceso, salvo "sound": false
function sound(root, cfg, T){
  const b = root.querySelector(".sound");
  const on = () => Sfx.enabled(cfg.sound !== false);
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
  root.classList.add("v-ruler");
  const col = g => marks.filter(m => m.g === g).map(m =>
    `<button type="button" class="mark" data-mark="${m.id}"><span class="mark-die"></span><span class="mark-name">${S.marks[m.id].label || S.marks[m.id].name}</span></button>`).join("");
  root.innerHTML = head(false) + `<div class="ruler">`
    + `<div class="marks">${[1, 2, 3, 4, 5, 6].map(g => `<div>${col(g)}</div>`).join("")}</div>`
    + `<div class="cells">${[1, 2, 3, 4, 5, 6].map(g => `<button type="button" class="cell${g > 3 ? " pos" : " neg"}" data-g="${g}">${g}</button>`).join("")}</div>`
    + `<div class="sides"><span>${T.neg}</span><span>${T.pos}</span></div></div>`
    + `<p class="caption" aria-live="polite">${S.start || ""}</p>`;
  for (const m of marks) {
    const d = Dice.make(m.g, m.tint || "", fill(S.die_aria || "{name}: {g}", {name: S.marks[m.id].name, g: m.g}));
    d.classList.add("fixed"); d.removeAttribute("tabindex"); d.setAttribute("role", "img");
    root.querySelector(`[data-mark="${m.id}"] .mark-die`).append(d);
  }
  const cap = root.querySelector(".caption");
  const pick = (b, text) => {
    root.querySelectorAll(".cell, .mark").forEach(x => x.classList.toggle("on", x === b));
    cap.textContent = text;
  };
  root.querySelector(".ruler").addEventListener("click", ev => {
    const c = ev.target.closest(".cell"), m = ev.target.closest(".mark");
    if (c) { const g = +c.dataset.g; pick(c, `${g}: ${T.reading[g]}. ${T.formula[g]}`); }
    else if (m) pick(m, S.marks[m.dataset.mark].line);
  });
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
               need: T[fx.trigger], effect: S.legend[fx.step > 0 ? "better" : "worse"]};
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
  root.classList.add("ex", "v-layout");
  root.innerHTML = head(true) + `<div class="ex-board"><div class="grid s-graphic">`
    + Rules.TAROTS.map((t, n) => Tarot.card(t, n, st[n], T, art)).join("")
    + `</div><div class="ex-dice row"></div><div class="ex-labels">${T.which.map(w => `<span>${w}</span>`).join("")}</div></div>`
    + `<p class="caption">${S.start || ""}</p>`;
  const on = sound(root, cfg, T), row = root.querySelector(".ex-dice");
  [...cfg.start.dice].sort((a, b) => a - b).forEach((v, i) => {
    const d = Dice.make(v, "", T.die_aria);
    d.classList.add("fixed"); d.classList.toggle("mid", i === 1); d.removeAttribute("tabindex"); d.setAttribute("role", "img");
    row.append(d);
  });
  const grid = root.querySelector(".grid");
  const label = x => { const k = +x.dataset.n; x.setAttribute("aria-label", fill(T.card_face_aria, {name: T.faces[Rules.shown(k, st[k].back).face][0]})); };
  const turn = x => { const k = +x.dataset.n; st[k].back = !st[k].back; x.classList.toggle("back", st[k].back); Sfx.play("flip", on()); label(x); };
  grid.querySelectorAll(".tarot").forEach(label);
  grid.addEventListener("click", ev => { const x = ev.target.closest(".tarot"); if (x) turn(x); });
  grid.addEventListener("keydown", ev => { const x = ev.target.closest(".tarot"); if (x) key(ev, () => turn(x)); });
  root.rnp = {state: st};
}

return {ruler, card, layout};
})();
