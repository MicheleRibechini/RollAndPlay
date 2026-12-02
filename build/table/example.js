/* Tavolo dell'esempio (RNP-SITE, Tavoli interattivi): ripropone lo stato di un esempio "Al tavolo" e lo rigioca
   passo per passo; con Prova tu il gesto lo fa il lettore. Una volta sola quando entra nello schermo, muto,
   poi resta fermo sullo stato finale. Configurazione: build/tables/<id>.json (start, steps, goal, gestures). */
const Example = (() => {
const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
const MARKUP = `<div class="head solo"><button type="button" class="sound" hidden></button></div>
<div class="ex-board"><div class="grid s-graphic"></div><div class="ex-dice row"></div><div class="ex-labels"></div></div>
<p class="caption" aria-live="polite"></p>
<div class="ex-btns"><button type="button" class="b1"></button><button type="button" class="b2 main"></button></div>`;

// root: l'elemento .rnp-table; cfg: la configurazione; T: testi del motore; art: illustrazioni
function mount(root, cfg, T, art){
  const S = cfg.texts || {}, fill = UI.fill;
  root.classList.add("ex");
  root.innerHTML = MARKUP;
  const $ = s => root.querySelector(s);
  const el = {grid: $(".grid"), row: $(".ex-dice"), labels: $(".ex-labels"), cap: $(".caption"), b1: $(".b1"), b2: $(".b2"), sound: $(".sound")};
  el.labels.innerHTML = T.which.map(w => `<span>${w}</span>`).join("");
  let e, mode = "example", busy = false, played = false, muted = false, tried = false;
  const byId = new Map();
  const soundOn = () => !muted && Sfx.enabled(cfg.sound !== false);
  const sfx = name => Sfx.play(name, soundOn());

  // un messaggio del motore, nelle parole della lingua (lo stesso testo del registro della sandbox)
  const say = m => UI.text(T, m);
  function caption(text, warn){ el.cap.textContent = text; el.cap.classList.toggle("warn", !!warn); }

  // da capo: lo stato di partenza dell'esempio, senza animazioni
  function reset(){
    e = Engine.create(mode === "try" ? cfg : Object.assign({}, cfg, {gestures: undefined}),
                      mode === "try" ? Math.random : () => { throw new Error("passo senza valore"); });
    e.roll(cfg.start.dice);
    if (cfg.start.phase === "kharma") e.toKharma();
    el.grid.innerHTML = Rules.TAROTS.map((t, n) => Tarot.card(t, n, e.state.tarots[n], T, art)).join("");
    el.row.replaceChildren(); byId.clear();
    for (const d of e.state.dice) { const x = Dice.make(d.v, "", T.die_aria); x.dataset.id = d.id; byId.set(d.id, x); el.row.append(x); }
    marks();
  }
  // il dado di mezzo segnato, e ciò che il lettore può toccare
  function marks(){
    [...el.row.children].forEach((d, i) => { d.classList.toggle("mid", i === 1); d.classList.add("fixed"); d.removeAttribute("tabindex"); });
    el.grid.querySelectorAll(".tarot").forEach(c => {
      const can = mode === "try" && !busy && !tried && e.canTarot(+c.dataset.n);
      c.classList.toggle("can", can);
      if (mode === "try") { c.tabIndex = 0; c.removeAttribute("aria-disabled"); }
      else { c.removeAttribute("tabindex"); c.setAttribute("aria-disabled", "true"); }
    });
  }
  function buttons(){
    el.b1.textContent = mode === "try" ? T.example.restart : T.example.replay;
    el.b2.textContent = mode === "try" ? T.example.back : T.example.try;
    el.b1.disabled = el.b2.disabled = busy;
  }

  // ---------- un passo, con le sue animazioni: lo stesso ordine della sandbox
  async function animate(step, r){
    if (step.do === "reroll") {
      const c = el.grid.querySelector(`.tarot[data-n="${Rules.tarotOf(step.tarot)}"]`);
      c.classList.add("h"); sfx("rotate");
      await wait(250);
      sfx("roll");
      await Dice.roll(byId.get(r.id), r.to, 0);
      await wait(140);
      await Dice.sort(el.row, [r.id].map(i => byId.get(i)));
    }
  }
  // rigioca l'esempio: dallo stato di partenza, un passo alla volta, con la frase di ogni passo
  async function replay(silent){
    if (busy) return;
    busy = true; muted = !!silent; mode = "example"; buttons();
    reset();
    caption(S.start || "");
    await wait(900);
    for (const step of cfg.steps || []) {
      const r = e.play(step);
      await animate(step, r);
      marks();
      if (step.say && S.say) caption(S.say[step.say]);
      await wait(600);
    }
    busy = false; muted = false; played = true; marks(); buttons();
  }

  // ---------- Prova tu: lo stesso tavolo, il gesto lo fa il lettore
  function tryStart(){
    if (busy) return;
    mode = "try"; tried = false; reset(); buttons();
    caption(S.try.start);
  }
  // il messaggio di Prova tu: prima se il lettore ha fatto ciò che l'esempio chiedeva, poi cosa è successo.
  // r: il risultato del motore; n: il Tarocco usato
  function verdict(n, r){
    const g = cfg.goal || {}, want = Rules.tarotOf(g.tarot), die = Rules.TAROTS[n].die;
    const card = T.the_face[Rules.shown(n, false).face], Card = card[0].toUpperCase() + card.slice(1);
    const vars = {card, Card, which: T.which[die], from_the: T.the[r.from], to: r.to, row: e.row(), v: e.mid()};
    const key = n === want ? "done" : die === Rules.TAROTS[want].die ? "same_die" : "other_die";
    return `${fill(S.try[key], vars)} ${fill(S.try.result, vars)}`;
  }
  async function tap(n){
    if (mode !== "try" || busy) return;
    const c = el.grid.querySelector(`.tarot[data-n="${n}"]`);
    if (tried) { UI.nopeEl(c); caption(S.try.again, true); return; }
    const r = e.reroll(n);
    if (!r.ok) { if (r.nope) UI.nopeEl(c); caption(r.msgs.map(say).join(" "), true); return; }
    busy = true; tried = true; marks(); buttons();
    c.classList.add("h"); sfx("rotate");
    await wait(250);
    sfx("roll");
    await Dice.roll(byId.get(r.id), r.to, 0);
    await wait(140);
    await Dice.sort(el.row, [byId.get(r.id)]);
    busy = false; marks(); buttons();
    caption(verdict(n, r));
  }

  // ---------- eventi
  el.grid.addEventListener("click", ev => { const c = ev.target.closest(".tarot"); if (c) tap(+c.dataset.n); });
  el.grid.addEventListener("keydown", ev => {
    const c = ev.target.closest(".tarot");
    if (c && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); tap(+c.dataset.n); }
  });
  el.b1.onclick = () => mode === "try" ? tryStart() : replay(false);
  el.b2.onclick = () => mode === "try" ? (mode = "example", replay(false)) : tryStart();
  el.sound.onclick = () => Sfx.set(!Sfx.enabled(cfg.sound !== false));
  const renderSound = () => UI.soundButton(el.sound, T, Sfx.enabled(cfg.sound !== false));
  document.addEventListener("rnp-sound", renderSound);
  renderSound();

  // stato di partenza subito; il rigioco quando il tavolo entra nello schermo, una volta sola, muto.
  // Con le animazioni ridotte si vede subito lo stato finale
  reset(); buttons(); caption(S.start || "");
  root.rnp = {get engine(){ return e; }, replay, tryStart, tap};   // per la verifica automatica
  if (Dice.reduce()) { replay(true); return root; }
  const io = new IntersectionObserver(es => {
    if (es.some(x => x.isIntersecting) && !played && !busy) { io.disconnect(); replay(true); }
  }, {threshold: .6});
  io.observe(el.row);
  return root;
}
return {mount};
})();
