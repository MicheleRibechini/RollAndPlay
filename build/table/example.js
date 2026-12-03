/* Tavolo dell'esempio (RNP-SITE, Tavoli interattivi): ripropone lo stato di un esempio "Al tavolo" e lo rigioca
   passo per passo; con Prova tu il gesto lo fa il lettore. Una volta sola quando entra nello schermo, muto,
   poi resta fermo sullo stato finale. Configurazione: build/tables/<id>.json (start, steps, goal, gestures, hide). */
const Example = (() => {
const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
const MARKUP = `<div class="head solo"><button type="button" class="sound" hidden></button></div>
<div class="ex-board"><div class="grid s-graphic"></div><div class="ex-dice row"></div><div class="ex-labels"></div>
<div class="ex-actors"><div class="actor hero-a"><span class="slot-die"></span><span class="actor-name"></span></div>
<div class="actor other-a"><span class="slot-die"></span><span class="actor-name"></span></div>
<div class="actor trial-a"><span class="slot-die"></span><span class="actor-name"></span></div></div></div>
<p class="caption" aria-live="polite"></p>
<div class="ex-btns"><button type="button" class="b1"></button><button type="button" class="act main" hidden></button><button type="button" class="stop main" hidden></button><button type="button" class="b2 main"></button></div>`;

// root: l'elemento .rnp-table; cfg: la configurazione; T: testi del motore; art: illustrazioni
function mount(root, cfg, T, art){
  const S = cfg.texts || {}, fill = UI.fill, hide = cfg.hide || [], start = cfg.start || {}, goal = cfg.goal;
  const firstRoll = (cfg.steps || [])[0] && cfg.steps[0].do === "roll";
  root.classList.add("ex");
  root.innerHTML = MARKUP;
  const $ = s => root.querySelector(s);
  const el = {grid: $(".grid"), row: $(".ex-dice"), labels: $(".ex-labels"), actors: $(".ex-actors"), hero: $(".hero-a"), other: $(".other-a"), trial: $(".trial-a"),
              cap: $(".caption"), b1: $(".b1"), b2: $(".b2"), act: $(".act"), stop: $(".stop"), sound: $(".sound")};
  el.labels.innerHTML = T.which.map(w => `<span>${w}</span>`).join("");
  if (hide.includes("tarots")) el.grid.remove();
  if (hide.includes("dice")) { el.row.remove(); el.labels.remove(); }
  const hasHero = start.hero !== undefined, hasOther = start.other !== undefined, hasTrial = (cfg.modes || []).includes("trial");
  el.hero.hidden = !hasHero; el.other.hidden = !hasOther; el.trial.hidden = !hasTrial;
  if (!hasHero && !hasOther && !hasTrial) el.actors.remove();
  const tint = cfg.tints || {};
  el.hero.querySelector(".actor-name").textContent = S.hero || "";
  el.other.querySelector(".actor-name").textContent = S.other || "";
  el.trial.querySelector(".actor-name").textContent = S.trial || "";
  let e, mode = "example", busy = false, played = false, muted = false, tried = false, heroDie = null, otherDie = null, trialDie = null;
  const byId = new Map();
  const soundOn = () => !muted && Sfx.enabled(cfg.sound === true);
  const sfx = name => Sfx.play(name, soundOn());
  const say = m => UI.text(T, m);
  function caption(text, warn){ el.cap.textContent = text || ""; el.cap.classList.toggle("warn", !!warn); }
  const fixDie = d => { d.classList.add("fixed"); d.removeAttribute("tabindex"); d.setAttribute("role", "img"); return d; };
  // "cast": altri Attanti con il loro dado, fermi, prima dell'Eroe (il Falò mostra tutti gli Eroi e la Squadra)
  for (const c of [...(cfg.cast || [])].reverse()) {
    const a = document.createElement("div"); a.className = "actor cast-a";
    a.innerHTML = `<span class="slot-die"></span><span class="actor-name"></span>`;
    a.querySelector(".actor-name").textContent = (S.cast || {})[c.id] || c.id;
    a.querySelector(".slot-die").append(fixDie(Dice.make(c.g, c.tint || "", (S.cast || {})[c.id] || c.id)));
    el.actors.prepend(a);
  }

  // da capo: lo stato di partenza dell'esempio, senza animazioni
  function reset(){
    const playCfg = mode === "try" ? cfg : Object.assign({}, cfg, {gestures: undefined});
    e = Engine.create(playCfg, mode === "try" ? Math.random : () => { throw new Error("passo senza valore"); });
    const tryRoll = mode === "try" && goal && goal.do === "roll";
    if (start.dice && !firstRoll) e.roll(start.dice);
    if (tryRoll) e.roll(cfg.steps[0].dice);           // Prova tu del tiro: si parte dalla fila dell'esempio
    if (start.phase === "kharma") e.toKharma();
    if (el.grid.isConnected) el.grid.innerHTML = Rules.TAROTS.map((t, n) => Tarot.card(t, n, e.state.tarots[n], T, art)).join("");
    el.row.replaceChildren(); byId.clear();
    const shown = firstRoll && !tryRoll ? cfg.steps[0].dice : null;
    e.state.dice.forEach((d, i) => {
      const x = fixDie(Dice.make(shown ? shown[i] : d.v, "", T.die_aria)); x.dataset.id = d.id; byId.set(d.id, x); el.row.append(x);
    });
    if (hasHero) { heroDie = fixDie(Dice.make(e.state.hero, tint.hero || "R", S.hero)); el.hero.querySelector(".slot-die").replaceChildren(heroDie); }
    if (hasOther) { otherDie = fixDie(Dice.make(e.state.other, tint.other || "", S.other)); el.other.querySelector(".slot-die").replaceChildren(otherDie); }
    if (hasTrial) { trialDie = fixDie(Dice.make(e.state.trial.g, "B", S.trial)); el.trial.querySelector(".slot-die").replaceChildren(trialDie); }
    marks();
  }
  // il dado di mezzo segnato, e ciò che il lettore può toccare adesso
  function marks(){
    const trying = mode === "try" && !busy && !tried && goal;
    [...el.row.children].forEach((d, i) => {
      d.classList.toggle("mid", i === 1 && (!firstRoll || e.state.phase !== "roll"));
      d.classList.toggle("can", !!(trying && goal.do === "tie" && e.canTie(+d.dataset.id)) || (mode === "try" && !busy && goal && goal.do === "roll"));
    });
    if (heroDie) heroDie.classList.toggle("can", !!(trying && ((goal.do === "swap" || goal.do === "shift") && e.canHero() || goal.do === "swap_other")));
    if (otherDie) otherDie.classList.toggle("can", !!(trying && goal.do === "swap_other"));
    el.grid.querySelectorAll(".tarot").forEach(c => {
      c.classList.toggle("can", !!(trying && (goal.do === "reroll" || goal.do === "unleash") && e.canTarot(+c.dataset.n)));
      c.tabIndex = 0;
    });
  }
  // le carte come le vede il motore: orizzontale, girata
  function syncCards(){
    el.grid.querySelectorAll(".tarot").forEach(c => {
      const t = e.state.tarots[+c.dataset.n];
      c.classList.toggle("h", t.h); c.classList.toggle("back", t.back);
    });
  }
  const repeat = () => goal && (goal.do === "roll" || goal.do === "trial");
  function buttons(){
    const trying = mode === "try";
    el.b1.textContent = trying ? T.example.restart : T.example.replay;
    el.b2.textContent = trying ? T.example.back : T.example.try;
    el.b2.hidden = !goal;
    el.act.hidden = !(trying && repeat());
    el.act.textContent = T.example.roll;
    el.act.disabled = busy || (goal && goal.do === "trial" && e.state.trial.ended);
    el.stop.hidden = !(trying && goal && goal.do === "trial" && e.state.trial.canStop);
    el.stop.textContent = T.trial.stop;
    el.b1.disabled = el.b2.disabled = el.stop.disabled = busy;
    el.b2.classList.toggle("main", !trying || !repeat());
  }
  const bumpAll = pairs => {
    const ch = pairs.filter(([d, v]) => d && v !== undefined && +d.dataset.v !== v);
    if (ch.length) sfx("bump");
    return Promise.all(ch.map(([d, v]) => Dice.set(d, v)));
  };

  // ---------- un passo, con le sue animazioni: lo stesso ordine della sandbox
  async function animate(step, r, before){
    const card = () => el.grid.querySelector(`.tarot[data-n="${Rules.tarotOf(step.tarot)}"]`);
    switch (step.do) {
      case "roll": {
        // il motore ha dato i valori ai dadi nell'ordine della fila di prima, che nel DOM non è ancora cambiato
        const dice = [...el.row.children];
        sfx("roll");
        await Promise.all(r.values.map((v, i) => Dice.roll(dice[i], v, i * 90)));
        await wait(160); await Dice.sort(el.row); break;
      }
      case "reroll": {
        const c = card(); c.classList.add("h"); sfx("rotate");
        await wait(250); sfx("roll");
        await Dice.roll(byId.get(r.id), r.to, 0);
        await wait(140); await Dice.sort(el.row, [byId.get(r.id)]); break;
      }
      case "price":
        await bumpAll([[byId.get(r.id), r.to]]); await Dice.sort(el.row, [byId.get(r.id)]); break;
      case "unleash": {
        const c = card();
        await bumpAll([[byId.get(r.id), r.to]]); await Dice.sort(el.row, [byId.get(r.id)]);
        c.classList.remove("h"); if (r.wasH) sfx("rotate");
        await wait(r.wasH ? 380 : 0);
        c.classList.toggle("back", e.state.tarots[Rules.tarotOf(step.tarot)].back); sfx("flip");
        await wait(420); break;
      }
      case "swap": case "shift":
        await bumpAll([[heroDie, r.hero], [byId.get(r.id), r.mid]]); await Dice.sort(el.row, [byId.get(r.id)]); break;
      case "swap_other":
        await bumpAll([[heroDie, r.hero], [otherDie, r.other]]); break;
      case "die":
        sfx("roll"); await Dice.roll(byId.get(r.id), r.to, 0);
        await wait(140); await Dice.sort(el.row, [byId.get(r.id)]); break;
      case "tie":
        await bumpAll(r.ids.map((i, k) => [byId.get(i), k ? r.down : r.up])); await Dice.sort(el.row, r.ids.map(i => byId.get(i))); break;
      case "outcome":
        if (trialDie) await bumpAll([[trialDie, e.state.trial.g]]); break;
      case "bonfire":
        if (before.some(t => t.h || t.back)) sfx("flip");
        syncCards(); await wait(500);
        await bumpAll([[heroDie, e.state.hero], [otherDie, e.state.other]]); break;
    }
    syncCards();
  }
  // rigioca l'esempio: dallo stato di partenza, un passo alla volta, con la frase di ogni passo
  async function replay(silent){
    if (busy) return;
    busy = true; muted = !!silent; mode = "example"; tried = false; buttons();
    reset();
    caption(S.start);
    await wait(900);
    for (const step of cfg.steps || []) {
      const before = e.state.tarots.map(t => ({...t}));
      const r = e.play(step);
      await animate(step, r, before);
      marks();
      if (step.say && S.say) { caption(S.say[step.say]); await wait(step.do === "kharma" ? 300 : 900); }
    }
    if (cfg.rewind) {
      await wait(1600);
      const back = Engine.create(Object.assign({}, cfg, {gestures: undefined}));
      if (start.dice) back.roll(start.dice);
      const pairs = back.state.dice.map(d => [byId.get(e.state.dice.find(x => x.id === d.id).id), d.v]);
      if (heroDie) pairs.push([heroDie, back.state.hero]);
      await bumpAll(pairs); await Dice.sort(el.row);
      reset(); if (S.rewound) caption(S.rewound);
    }
    busy = false; muted = false; played = true; marks(); buttons();
  }

  // ---------- Prova tu: lo stesso tavolo, il gesto lo fa il lettore
  function tryStart(){
    if (busy || !goal) return;
    mode = "try"; tried = false; played = true; reset(); buttons();
    caption(S.try.start);
  }
  // il messaggio di Prova tu: prima se il lettore ha fatto ciò che l'esempio chiedeva, poi cosa è successo
  function verdict(r, n, face){
    const v = {to: r.to, row: e.row(), v: e.mid(), from_the: T.the[r.from]};
    let key = "done";
    if (n !== undefined) {
      const want = Rules.tarotOf(goal.tarot);
      Object.assign(v, {card: T.the_face[face], which: T.which[Rules.TAROTS[n].die]});
      v.Card = v.card[0].toUpperCase() + v.card.slice(1);
      if (n !== want) key = goal.do === "reroll" ? (Rules.TAROTS[n].die === Rules.TAROTS[want].die ? "same_die" : "other_die")
        : (Math.sign(r.to - r.from) === Math.sign(Rules.EFFECTS[Rules.shown(want, false).effect].step) ? "same_effect" : "other_effect");
    }
    // le note del Kharma (engine.js, notes): "al tavolo", perché in Prova tu il gesto è uno solo
    const more = r.msgs.filter(m => m.key === "same_result" || m.key.startsWith("now_unleash")).map(m => UI.text(T, m, "_try"));
    return [fill(S.try[key], v), fill(S.try.result || "", v), ...more].filter(Boolean).join(" ");
  }
  async function gesture(fn, target, n){
    if (mode !== "try" || busy || !goal) return;
    if (tried) { UI.nopeEl(target); caption(S.try.again, true); return; }
    // goal.only: in questa sezione vale solo il Tarocco dell'esempio (gli altri gesti arrivano più avanti nel testo)
    if (goal.only && n !== undefined && n !== Rules.tarotOf(goal.tarot)) { UI.nopeEl(target); caption(S.try.only, true); return; }
    const before = e.state.tarots.map(t => ({...t}));
    const face = n !== undefined ? Rules.shown(n, e.state.tarots[n].back).face : null;   // la faccia toccata, prima che si giri
    const r = fn();
    if (!r.ok) { if (r.nope) UI.nopeEl(target); caption(r.msgs.map(say).join(" "), true); return; }
    busy = true; tried = true; marks(); buttons();
    await animate({do: goal.do, tarot: n !== undefined ? Rules.TAROTS[n].auspicious.face : undefined}, r, before);
    busy = false; marks(); buttons();
    caption(verdict(r, n, face));
  }
  // Tira, a ripetizione: un tiro a caso; nella Prova anche l'esito e il passo della Prova
  async function rollAgain(){
    if (mode !== "try" || busy) return;
    const trial = goal.do === "trial";
    if (trial && e.state.trial.ended) return;
    busy = true; buttons();
    if (e.state.phase !== "roll") e.newTurn(false);
    [...el.row.children].forEach(d => d.classList.remove("mid"));
    const r = e.roll();
    await animate({do: "roll"}, r, []);
    let text = fill(S.try.result, {row: e.row(), v: e.mid(), v_the: T.the[e.mid()]});
    if (trial) {
      e.toKharma(); const c = e.conclude(), st = e.advanceTrial();
      await bumpAll([[trialDie, st.to]]);
      text = fill(S.try[st.ended ? (st.up ? "won" : "lost") : st.up ? "up" : "down"],
                  {row: e.row(), v: c.v, side: T[Rules.outcome(c.v)], action: T.trial.action[Rules.outcome(c.v)], g: st.to});
    }
    busy = false; marks(); buttons(); caption(text);
  }
  // Tre dadi, Prova tu: un tocco su un dado ritira solo quello, e la fila si riordina
  async function rerollOne(id){
    if (mode !== "try" || busy) return;
    busy = true; buttons();
    const r = e.rerollDie(id);
    await animate({do: "die"}, r, []);
    busy = false; marks(); buttons();
    caption(fill(S.try.result, {row: e.row(), v: e.mid(), v_the: T.the[e.mid()]}));
  }
  function stopTrial(){
    const r = e.stopTrial();
    if (r.ok) { caption(fill(S.try.stopped, {g: r.g})); buttons(); }
  }

  // ---------- un tocco: in Prova tu è il gesto, altrimenti la carta si ingrandisce
  el.grid.addEventListener("click", ev => {
    const c = ev.target.closest(".tarot"); if (!c) return;
    const n = +c.dataset.n;
    if (mode === "try" && goal && (goal.do === "reroll" || goal.do === "unleash"))
      return gesture(() => goal.do === "reroll" ? e.reroll(n) : e.unleash(n), c, n);
    if (!busy) Zoom.open(n, e.state.tarots[n], T, art);
  });
  el.grid.addEventListener("keydown", ev => {
    const c = ev.target.closest(".tarot");
    if (c && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); c.click(); }
  });
  // in Prova tu un tocco su ciò che il gesto della tappa non usa lo dice, invece di non rispondere
  const notHere = target => { if (mode !== "try" || busy || !goal || !target) return; UI.nopeEl(target); caption(T.log.not_here, true); };
  el.hero.addEventListener("click", () => {
    if (goal && (goal.do === "swap" || goal.do === "shift")) return gesture(() => e.hero(goal.do), heroDie);
    if (goal && goal.do === "swap_other") return gesture(() => e.swapOther(), heroDie);
    notHere(heroDie);
  });
  el.other.addEventListener("click", () => { if (goal && goal.do === "swap_other") gesture(() => e.swapOther(), otherDie); });
  el.row.addEventListener("click", ev => {
    const d = ev.target.closest(".die");
    if (!d) return;
    if (goal && goal.do === "tie") return gesture(() => e.tie(+d.dataset.id), d);
    if (goal && goal.do === "roll") return rerollOne(+d.dataset.id);
    notHere(d);
  });
  el.b1.onclick = () => mode === "try" ? tryStart() : replay(false);
  el.b2.onclick = () => mode === "try" ? replay(false) : tryStart();
  el.act.onclick = rollAgain;
  el.stop.onclick = stopTrial;
  el.sound.onclick = () => Sfx.set(!Sfx.enabled(cfg.sound === true));
  const renderSound = () => UI.soundButton(el.sound, T, Sfx.enabled(cfg.sound === true));
  document.addEventListener("rnp-sound", renderSound);
  renderSound();

  // stato di partenza subito; il rigioco quando il tavolo entra nello schermo, una volta sola, muto.
  // Con le animazioni ridotte si vede subito lo stato finale
  reset(); buttons(); caption(S.start);
  root.rnp = {get engine(){ return e; }, replay, tryStart, rollAgain};   // per la verifica automatica
  if (Dice.reduce()) { replay(true); return root; }
  const io = new IntersectionObserver(es => {
    // se il lettore ha già aperto Prova tu, il rigioco non parte più
    if (es.some(x => x.isIntersecting) && !played && !busy && mode === "example") { io.disconnect(); replay(true); }
  }, {threshold: .6});
  io.observe(el.row.isConnected ? el.row : el.actors.isConnected ? el.actors : el.grid);
  return root;
}
return {mount};
})();
