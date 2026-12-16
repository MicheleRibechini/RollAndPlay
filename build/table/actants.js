/* Carte degli Attanti (RNP-SITE, Tavoli interattivi): il cartoncino di Prima di giocare, davanti il Nome,
   dietro i Tratti e l'Obiettivo; accanto, se serve, il dado del grado. Un tocco gira la carta.
   Con i passi la carta cambia sotto gli occhi del lettore: una Condizione scritta a mano, un Tratto che cresce.
   Con start.dice accanto alle carte c'è il tiro: il Prezzo (tappa 6) sposta il dado di mezzo mentre si scrive
   la Condizione, così si vede che l'una paga l'altro.
   Configurazione: build/tables/<id>.json con "kind": "actants", "cards" e, se servono, "steps".
   Testi: i dati delle carte sotto "actants" in i18n/<lingua>/tables.json; le righe del tavolo sotto il suo id. */
const Actants = (() => {
const fill = UI.fill;
const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

// le illustrazioni sul davanti, solo dove l'esempio le mette (Prima di giocare): Tommaso disegna Thaddeus con il martello,
// Davide incolla un'illustrazione stampata di Osric, agile come un gatto. Le altre carte hanno il monogramma.
// Segnaposto finché non arrivano le illustrazioni vere (RNP-SITE, Tavoli interattivi). "art" sta in actants.<id>
const ART = {
  // a matita: Thaddeus a mezzo busto con il martello alzato, tratti doppi e un po' storti, come disegnati a mano
  hammer: `<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
<circle cx="23" cy="17" r="6.5" stroke-width="2"/><path d="M17.5 19.5 Q23 27 28.5 19.5" stroke-width="1.1" opacity=".6"/>
<path d="M10 54 C10.5 38 15 29 23 27.5 C30 28 34 32 37 37" stroke-width="2"/><path d="M23 27.5 C28 31 30.5 41 31 54" stroke-width="1.6"/>
<path d="M37 37 L44.5 27" stroke-width="2.2"/><path d="M44.5 27 L47 9" stroke-width="2.2"/><path d="M45.6 26 L48 10" stroke-width="1" opacity=".55"/>
<path d="M39 6 L54.5 9.5 L53.4 14.8 L38 11.3 Z" stroke-width="2"/><path d="M40.2 7.4 L53.6 10.6" stroke-width="1" opacity=".55"/>
<path d="M14 40 L18 41 M27 38 L29 43" stroke-width="1" opacity=".5"/></g></svg>`,
  // stampata: una piccola incisione in cornice, piena d'inchiostro. Il soggetto, un gatto sui tetti sotto la luna, è un segnaposto
  // ricavato dal Tratto "agile come un gatto": l'esempio non dice cosa raffigura l'illustrazione
  cat: `<svg viewBox="0 0 60 70" aria-hidden="true"><rect x="3" y="3" width="54" height="64" rx="1.5" fill="currentColor" opacity=".16"/>
<rect x="3" y="3" width="54" height="64" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/>
<circle cx="41" cy="18" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
<path d="M3 67 V49 L13 41 L23 49 V45 H33 V40 L45 31 L57 40 V67 Z" fill="currentColor"/>
<path d="M27.5 45 C26 38 28 33.5 31.5 32.5 L30.5 27.5 L33.2 30.6 L36.3 30.6 L38.8 27.4 L38.3 32.6 C41.3 34.4 41.7 39.6 40 45 Z" fill="currentColor"/>
<path d="M39.5 44 C46 43.5 48 39 45 35.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`};
// senza illustrazione, l'iniziale del nome; gli articoli e i titoli iniziali della lingua (actant.monogram_skip
// in table.json: "Il Barcaiolo" -> B) non contano
const initial = (name, skip) => {
  const words = name.split(/\s+/), low = (skip || []).map(w => w.toLowerCase());
  while (words.length > 1 && low.includes(words[0].toLowerCase())) words.shift();
  return words[0][0] || "";
};
const front = (a, L) => a.art && ART[a.art] ? `<span class="ac-art ${a.art}">${ART[a.art]}</span>`
  : `<span class="ac-mono" aria-hidden="true">${esc(initial(a.name, L.monogram_skip))}</span>`;

// una carta: a è il testo dell'Attante (name, role, traits, special, goal); T i testi comuni
function cardHtml(id, a, T, extra){
  const L = T.actant;
  const traits = a.traits.map((t, i) => `<li data-i="${i}"${(a.special || []).includes(i) ? ` class="special" title="${esc(L.special)}"` : ""}><span class="old">${esc(t)}</span></li>`).join("");
  return `<div class="ac-card" data-id="${id}" tabindex="0" role="button">
<div class="ac-flip">
<div class="ac-side ac-front">${front(a, L)}<span class="ac-name">${esc(a.name)}</span></div>
<div class="ac-side ac-back"><span class="ac-name sm">${esc(a.name)}</span>
<span class="ac-h">${esc(L.traits)}</span><ul class="ac-traits">${traits}</ul>
${a.goal ? `<span class="ac-h">${esc(L.goal)}</span><p class="ac-goal">${esc(a.goal)}</p>` : ""}
</div></div></div><span class="ac-role">${esc(a.role)}</span>${extra || ""}`;
}

// root: l'elemento .rnp-table; cfg: la configurazione; T: testi comuni; A: gli Attanti dei testi
function mount(root, cfg, T, A){
  const S = cfg.texts || {}, cards = cfg.cards || [], steps = cfg.steps || [], roll = (cfg.start || {}).dice;
  root.classList.add("v-actants");
  if (roll) root.classList.add("with-roll");
  root.innerHTML = `<div class="head solo"><button type="button" class="sound" hidden></button></div>
<div class="ac-board">${roll ? `<div class="ac-slot ac-roll"><div class="ac-dice row"></div><div class="ac-labels">${T.which.map(w => `<span>${w}</span>`).join("")}</div></div>` : ""}${cards.map(c => `<div class="ac-slot">${cardHtml(c.id, A[c.id], T, c.g ? `<span class="ac-die"></span>` : "")}</div>`).join("")}</div>
${cards.some(c => (A[c.id].special || []).length) ? `<p class="ac-legend">✦ ${T.actant.special}</p>` : ""}
<p class="caption" aria-live="polite"></p>${steps.length ? `<div class="ex-btns"><button type="button" class="replay">${T.example.replay}</button></div>` : ""}`;
  const cap = root.querySelector(".caption");
  const on = () => Sfx.enabled(cfg.sound === true);
  const sb = root.querySelector(".sound");
  const renderSound = () => UI.soundButton(sb, T, on());
  sb.onclick = () => Sfx.set(!on());
  document.addEventListener("rnp-sound", renderSound);
  renderSound();
  let busy = false, muted = false, played = false;

  const el = id => root.querySelector(`.ac-card[data-id="${id}"]`);
  const label = c => { const a = A[c.dataset.id]; c.setAttribute("aria-label", fill(T.actant.aria, {name: a.name, side: c.classList.contains("back") ? T.actant.back : T.actant.front})); };
  const turn = c => { c.classList.toggle("back"); Sfx.play("flip", !muted && on()); label(c); };
  // il tiro, in fila, con il dado di mezzo segnato
  const rowEl = root.querySelector(".ac-dice");
  const markMid = () => [...rowEl.children].forEach((d, i) => d.classList.toggle("mid", i === 1));
  function resetDice(){
    if (!rowEl) return;
    rowEl.replaceChildren(...[...roll].sort((a, b) => a - b).map(v => {
      const d = Dice.make(v, "", T.die_aria); d.classList.add("fixed"); d.removeAttribute("tabindex"); d.setAttribute("role", "img"); return d;
    }));
    markMid();
  }
  // il Prezzo: il dado di mezzo si sposta di step.price, poi la fila si riordina
  async function price(by){
    const d = rowEl.children[1];
    Sfx.play("bump", !muted && on());
    await Dice.set(d, +d.dataset.v + by); await Dice.sort(rowEl, [d]); markMid();
  }
  // da capo: ogni carta sul lato di partenza, senza Condizioni e senza Crescita
  function reset(){
    resetDice();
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
      // con il Prezzo il dado sale mentre la matita scrive: una Condizione, un punto sul tiro
      if (step.price && rowEl) { await wait(250); await price(step.price); }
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
