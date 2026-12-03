/* Carte degli Attanti (RNP-SITE, Tavoli interattivi): il cartoncino di Prima di giocare, davanti il Nome,
   dietro i Tratti e l'Obiettivo; accanto, se serve, il dado del grado. Un tocco gira la carta.
   Con i passi la carta cambia sotto gli occhi del lettore: una Condizione scritta a mano, un Tratto che cresce.
   Configurazione: build/tables/<id>.json con "kind": "actants", "cards" e, se servono, "steps".
   Testi: i dati delle carte sotto "actants" in i18n/<lingua>/tables.json; le righe del tavolo sotto il suo id. */
const Actants = (() => {
const fill = UI.fill;
const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

// una carta: a è il testo dell'Attante (name, role, traits, special, goal); T i testi comuni
function cardHtml(id, a, T, extra){
  const L = T.actant;
  const traits = a.traits.map((t, i) => `<li data-i="${i}"${(a.special || []).includes(i) ? ` class="special" title="${esc(L.special)}"` : ""}><span class="old">${esc(t)}</span></li>`).join("");
  return `<div class="ac-card" data-id="${id}" tabindex="0" role="button">
<div class="ac-flip">
<div class="ac-side ac-front"><span class="ac-mono" aria-hidden="true">${esc(a.name.replace(/^(lord|la|il|i|gli|le) /i, "")[0])}</span><span class="ac-name">${esc(a.name)}</span></div>
<div class="ac-side ac-back"><span class="ac-name sm">${esc(a.name)}</span>
<span class="ac-h">${esc(L.traits)}</span><ul class="ac-traits">${traits}</ul>
${a.goal ? `<span class="ac-h">${esc(L.goal)}</span><p class="ac-goal">${esc(a.goal)}</p>` : ""}
</div></div></div><span class="ac-role">${esc(a.role)}</span>${extra || ""}`;
}

// root: l'elemento .rnp-table; cfg: la configurazione; T: testi comuni; A: gli Attanti dei testi
function mount(root, cfg, T, A){
  const S = cfg.texts || {}, cards = cfg.cards || [], steps = cfg.steps || [];
  root.classList.add("v-actants");
  root.innerHTML = `<div class="head solo"><button type="button" class="sound" hidden></button></div>
<div class="ac-board">${cards.map(c => `<div class="ac-slot">${cardHtml(c.id, A[c.id], T, c.g ? `<span class="ac-die"></span>` : "")}</div>`).join("")}</div>
${cards.some(c => (A[c.id].special || []).length) ? `<p class="ac-legend">✦ ${T.actant.special}</p>` : ""}
<p class="caption" aria-live="polite"></p>${steps.length ? `<div class="ex-btns"><button type="button" class="replay">${T.example.replay}</button></div>` : ""}`;
  const cap = root.querySelector(".caption");
  const on = () => Sfx.enabled(cfg.sound !== false);
  const sb = root.querySelector(".sound");
  const renderSound = () => UI.soundButton(sb, T, on());
  sb.onclick = () => Sfx.set(!on());
  document.addEventListener("rnp-sound", renderSound);
  renderSound();
  let busy = false, muted = false, played = false;

  const el = id => root.querySelector(`.ac-card[data-id="${id}"]`);
  const label = c => { const a = A[c.dataset.id]; c.setAttribute("aria-label", fill(T.actant.aria, {name: a.name, side: c.classList.contains("back") ? T.actant.back : T.actant.front})); };
  const turn = c => { c.classList.toggle("back"); Sfx.play("flip", !muted && on()); label(c); };
  // da capo: ogni carta sul lato di partenza, senza Condizioni e senza Crescita
  function reset(){
    for (const c of cards) {
      const x = el(c.id);
      x.classList.toggle("back", c.side === "back");
      x.querySelectorAll(".ac-traits li").forEach(li => { li.classList.remove("struck"); li.querySelector(".hand")?.remove(); });
      x.querySelectorAll(".ac-traits li.cond").forEach(li => li.remove());
      label(x);
    }
    cap.textContent = S.start || "";
  }
  // un passo: la Condizione scritta a mano; il Tratto barrato e quello nuovo scritto a mano
  async function play(step){
    const x = el(step.card);
    if (!x.classList.contains("back")) { turn(x); await wait(600); }
    // la Condizione è un Tratto che se ne va con la storia: in coda ai Tratti, a matita
    if (step.do === "condition") {
      const li = document.createElement("li");
      li.className = "cond"; li.innerHTML = `<span class="hand pencil write">${esc(S.write[step.text])}</span>`;
      x.querySelector(".ac-traits").append(li);
    // la Crescita trasforma il Tratto: barrato, e riscritto al suo posto
    } else if (step.do === "grow") {
      const old = x.querySelector(`.ac-traits li[data-i="${step.trait}"]`);
      old.classList.add("struck");
      await wait(700);
      const n = document.createElement("span");
      n.className = "hand write"; n.textContent = S.write[step.text];
      old.append(n);
    }
    await wait(1100);
    if (step.say && S.say) cap.textContent = S.say[step.say];
  }
  async function replay(silent){
    if (busy) return;
    busy = true; muted = !!silent;
    const b = root.querySelector(".replay"); if (b) b.disabled = true;
    reset();
    await wait(700);
    for (const st of steps) await play(st);
    busy = false; muted = false; played = true;
    if (b) b.disabled = false;
  }

  // dadi del grado, accanto alla carta
  cards.forEach(c => {
    if (!c.g) return;
    const d = Dice.make(c.g, c.tint || "", fill(T.actant.die_aria, {name: A[c.id].name, g: c.g}));
    d.classList.add("fixed"); d.removeAttribute("tabindex"); d.setAttribute("role", "img");
    root.querySelector(`.ac-card[data-id="${c.id}"]`).parentNode.querySelector(".ac-die").append(d);
  });
  root.querySelector(".ac-board").addEventListener("click", ev => { const c = ev.target.closest(".ac-card"); if (c && !busy) turn(c); });
  root.querySelector(".ac-board").addEventListener("keydown", ev => {
    const c = ev.target.closest(".ac-card");
    if (c && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); if (!busy) turn(c); }
  });
  const rb = root.querySelector(".replay"); if (rb) rb.onclick = () => replay(false);
  reset();
  root.rnp = {replay, turn: id => turn(el(id))};   // per la verifica automatica
  if (!steps.length) return root;
  // i passi si vedono una volta quando il tavolo entra nello schermo, senza suono; con le animazioni ridotte, subito
  if (Dice.reduce()) { replay(true); return root; }
  const io = new IntersectionObserver(es => {
    if (es.some(x => x.isIntersecting) && !played && !busy) { io.disconnect(); replay(true); }
  }, {threshold: .6});
  io.observe(root.querySelector(".ac-board"));
  return root;
}
return {mount, cardHtml};
})();

/* Il tavolo intero (RNP-SITE, Tavoli interattivi; Prima di giocare): le carte degli Eroi e della Squadra con i loro
   dadi, i sei Tarocchi con sotto i tre dadi del tiro, il foglio degli appunti. Compone i tavoli che ci sono già:
   le carte si girano, i Tarocchi si aprono grandi. Configurazione: "kind": "board", "cards", "start.dice". */
const Board = (() => {
function mount(root, cfg, T, art, A){
  const S = cfg.texts || {};
  root.classList.add("v-board");
  root.innerHTML = `<div class="bd"><div class="bd-tarots rnp-table"></div><div class="bd-side"><div class="bd-cards rnp-table"></div>`
    + `<div class="bd-notes rnp-table"></div></div></div><p class="caption">${S.start || ""}</p>`;
  Views.layout(root.querySelector(".bd-tarots"), {start: {dice: cfg.start.dice}, sound: cfg.sound}, T, art);
  Actants.mount(root.querySelector(".bd-cards"), {cards: cfg.cards, sound: cfg.sound}, T, A);
  Views.sheet(root.querySelector(".bd-notes"), {texts: {title: S.notes}}, T);
  return root;
}
return {mount};
})();
