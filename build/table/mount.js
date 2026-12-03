/* Monta i tavoli della pagina: ogni elemento .rnp-table con data-table="<id>" riceve la sua configurazione
   (build/tables/<id>.json) e i suoi testi da window.RNP.table. Qui stanno l'ordine delle azioni e i tempi
   delle animazioni; le regole sono nel motore, il disegno nell'interfaccia. */
(() => {
const D = (window.RNP || {}).table;
if (!D) return;
Sfx.init(D.sfx);
const wait = ms => new Promise(r => setTimeout(r, Dice.reduce() ? 0 : ms));
const pause = ms => new Promise(r => setTimeout(r, ms));

function mount(root){
  const id = root.dataset.table, cfg = D.tables[id];
  if (!cfg) return;
  const T = D.texts, S = cfg.texts || {}, modes = cfg.modes || ["turn"];
  const e = Engine.create(cfg), st = e.state;
  // la scheda iniziale può venire dall'indirizzo (prova/#prova apre la Prova)
  const hashes = cfg.hash || {};
  const fromHash = Object.keys(hashes).find(m => location.hash === `#${hashes[m]}`);
  if (fromHash && fromHash !== st.mode) st.mode = fromHash;
  const ui = UI.create(root, T, S, e, D.art, modes), el = ui.el;
  // suoni: la scelta del lettore, o quella del tavolo (senza "sound": true il suono parte spento)
  const soundOn = () => Sfx.enabled(cfg.sound === true);
  const sfx = name => Sfx.play(name, soundOn());
  // dadi che cambiano valore senza essere tirati: un balzo ciascuno, un solo suono per tutti, e solo se qualcosa cambia
  const bump = (...pairs) => {
    if (pairs.some(([d, v]) => +d.dataset.v !== v)) sfx("bump");
    return Promise.all(pairs.map(([d, v]) => Dice.set(d, v)));
  };
  let busy = false, heroDie = null, trialDie = null;
  // all'apertura e al cambio di scheda il tavolo è fermo sul tiro di prima: il pulsante della barra fa partire
  let idle = false;
  const byId = new Map();                         // id del motore -> dado nel DOM
  const update = () => { ui.update(busy); if (idle) idleBar(); };
  const I = T.idle || {};
  function idleBar(){
    const trial = e.isTrial();
    el.next.innerHTML = `<span>${trial ? I.trial : I.turn}</span>`;
    el.next.disabled = busy;
    el.bonfire.hidden = true; el.stop.hidden = true;
    el.result.textContent = I.prev || "";
    el.grid.querySelectorAll(".tarot").forEach(c => c.classList.remove("can", "dim"));
  }
  const idleHint = () => { el.hint.classList.remove("warn"); el.hint.textContent = e.isTrial() ? I.hint_trial : I.hint_turn; };
  // un tiro a caso, fermo, come se fosse il tiro di prima
  function idleStart(){
    idle = true;
    const v = [0, 1, 2].map(() => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
    st.dice.forEach((d, i) => { d.v = v[i]; });
    el.row.replaceChildren(); byId.clear();
    ensureDice();
    update(); idleHint();
  }
  async function begin(){
    idle = false; el.bonfire.hidden = false;
    if (e.isTrial()) { busy = true; update(); await newTrial(); busy = false; }
    newTurn(true, true);
  }
  async function lock(fn){ if (busy) return; busy = true; update(); try { await fn(); } finally { busy = false; update(); } }
  const sorted = changed => Dice.sort(el.row, changed && changed.map(i => byId.get(i)));

  function ensureDice(){
    if (!heroDie) { heroDie = Dice.make(st.hero, "R", T.hero_aria); el.heroSlot.append(heroDie); }
    if (!el.row.children.length) for (const d of st.dice) {
      const x = Dice.make(d.v, "", T.die_aria); x.dataset.id = d.id; byId.set(d.id, x); el.row.append(x);
    }
  }
  function ensureTrialDie(){
    if (trialDie) return;
    trialDie = Dice.make(st.trial.g, "B");
    trialDie.classList.add("fixed");
    trialDie.removeAttribute("tabindex"); trialDie.setAttribute("role", "img");
    el.trialSlot.append(trialDie);
  }

  // ---------- turni
  async function newTurn(bonfire, keepNarrator){
    if (busy) return;
    busy = true;
    if (e.isTrial() && !keepNarrator) ui.fadeNarrator();
    const turned = bonfire && st.tarots.some(t => t.h || t.back);   // il Falò rimette a posto delle carte
    const r = e.newTurn(bonfire);
    if (bonfire) ui.renderCards();
    if (turned) sfx("flip");
    ui.show(r.msgs);
    ensureDice();
    if (bonfire) await bump([heroDie, st.hero]);
    update(); ui.hint();
    const rolled = e.roll(cfg.start && cfg.start.dice && st.rollNo === 0 ? cfg.start.dice : undefined);
    sfx("roll");
    await Promise.all(rolled.values.map((v, i) => Dice.roll(el.row.children[i], v, i * 90)));
    await pause(160);
    await sorted();
    busy = false;
    ui.show(rolled.msgs);
    update(); ui.hint();
  }
  async function newTrial(){
    const r = e.newTrial();
    ensureTrialDie();
    await bump([trialDie, r.g]);
    ui.narrate(Narrator.opening(T, S.trial, r.g), "");
    ui.show(r.msgs);
  }
  async function bonfire(){
    if (busy) return;
    if (idle) return begin();
    const fresh = e.isTrial() && st.trial.ended;
    if (fresh) { busy = true; update(); await newTrial(); busy = false; }
    newTurn(true, fresh);
  }
  async function switchMode(m){
    if (busy || m === st.mode) return;
    idle = false;
    busy = true;
    e.switchMode(m);
    const h = hashes[m];
    history.replaceState(null, "", h ? `#${h}` : location.pathname + location.search);
    el.log.replaceChildren();
    ui.renderCards(); ui.renderText();
    if (heroDie) await bump([heroDie, st.hero]);
    busy = false;
    idleStart();
  }

  // ---------- gesti
  async function tapCard(n){
    if (busy) return;
    if (idle) return idleHint();
    const c = el.grid.querySelector(`.tarot[data-n="${n}"]`);
    if (st.phase === "fate") {
      const r = e.reroll(n);
      if (!r.ok) { if (r.nope) ui.nope(c); ui.show(r.msgs); return; }
      await lock(async () => {
        c.classList.add("h"); sfx("rotate");
        const d = byId.get(r.id);
        await wait(250);
        sfx("roll");
        await Dice.roll(d, r.to, 0);
        await wait(140);
        await sorted([r.id]);
        ui.show(r.msgs);
      });
      return;
    }
    const r = e.unleash(n);
    if (!r.ok) { if (r.nope) ui.nope(c); ui.show(r.msgs); return; }
    await lock(async () => {
      await bump([byId.get(r.id), r.to]);
      await sorted([r.id]);
      c.classList.remove("h"); if (r.wasH) sfx("rotate");
      await wait(r.wasH ? 380 : 0);
      c.classList.toggle("back", st.tarots[n].back); sfx("flip");
      await wait(420);
      ui.show(r.msgs);
    });
  }
  async function heroAct(kind){
    if (busy) return;
    if (idle) return idleHint();
    const r = e.hero(kind);
    if (!r.ok) { if (r.nope) ui.nope(heroDie); ui.show(r.msgs); return; }
    await lock(async () => {
      await bump([heroDie, r.hero], [byId.get(r.id), r.mid]);
      await sorted([r.id]);
      ui.show(r.msgs);
    });
  }
  async function tapDie(d){
    if (busy) return;
    if (idle) return idleHint();
    const r = e.tie(+d.dataset.id);
    if (!r.ok) { if (r.nope) ui.nope(d); ui.show(r.msgs); return; }
    await lock(async () => {
      const [a, b] = r.ids.map(i => byId.get(i));
      await bump([a, r.up], [b, r.down]);
      await sorted(r.ids);
      ui.show(r.msgs);
    });
  }
  async function trialStep(){
    const step = e.advanceTrial();
    await bump([trialDie, step.to]);
    const evt = e.event(step.v, Narrator.eventCount(S.trial, step.v));
    const a = Narrator.afterStep(T, S.trial, step.v, step, evt);
    ui.narrate(a.text, a.event, a.step);
    ui.show(a.msgs);
  }
  async function undo(){
    if (busy) return;
    const r = e.undo();
    if (!r.ok) return;
    await lock(async () => {
      // le carte che il gesto aveva cambiato ruotano e si girano indietro, come nei gesti
      let rot = false, flip = false;
      el.grid.querySelectorAll(".tarot").forEach(c => {
        const t = st.tarots[+c.dataset.n];
        if (c.classList.contains("h") !== t.h) { c.classList.toggle("h", t.h); rot = true; }
        if (c.classList.contains("back") !== t.back) { c.classList.toggle("back", t.back); flip = true; }
      });
      if (rot) sfx("rotate");
      if (flip) sfx("flip");
      await bump(...st.dice.map(d => [byId.get(d.id), d.v]), [heroDie, st.hero]);
      await sorted();
      if (rot || flip) await wait(420);
      ui.renderCards();
      ui.show(r.msgs);
    });
  }
  async function stop(){
    if (busy) return;
    const r = e.stopTrial();
    if (!r.ok) return;
    ui.narrate(Narrator.stop(T, S.trial, r.g), "");
    ui.show(r.msgs);
    update(); ui.hint();
  }
  async function next(){
    if (busy) return;
    if (idle) return begin();
    if (st.phase === "fate") { ui.show(e.toKharma().msgs); update(); ui.hint(); return; }
    if (st.phase === "kharma") {
      const r = e.conclude();
      ui.show(r.msgs);
      if (r.trial) await lock(trialStep);
      update(); ui.hint();
      return;
    }
    if (st.phase === "outcome") {
      const fresh = e.isTrial() && st.trial.ended;
      if (fresh) { busy = true; update(); await newTrial(); busy = false; }
      newTurn(false, fresh);
    }
  }

  // ---------- eventi: un tocco, e sul dado dell'Eroe due tocchi veloci per lo scambio
  const DOUBLE = 280; let heroPending = null;
  const key = (ev, fn) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn(); } };
  el.grid.addEventListener("click", ev => { const c = ev.target.closest(".tarot"); if (c) tapCard(+c.dataset.n); });
  el.grid.addEventListener("keydown", ev => { const c = ev.target.closest(".tarot"); if (c) key(ev, () => tapCard(+c.dataset.n)); });
  el.row.addEventListener("click", ev => { const d = ev.target.closest(".die"); if (d) tapDie(d); });
  el.row.addEventListener("keydown", ev => { const d = ev.target.closest(".die"); if (d) key(ev, () => tapDie(d)); });
  el.heroSlot.addEventListener("click", ev => {
    if (!ev.target.closest(".die")) return;
    if (heroPending) { clearTimeout(heroPending); heroPending = null; heroAct("swap"); return; }
    heroPending = setTimeout(() => { heroPending = null; heroAct("shift"); }, DOUBLE);
  });
  el.heroSlot.addEventListener("keydown", ev => {
    if (ev.target.closest(".die") && ev.key === "Enter") { ev.preventDefault(); heroAct(ev.shiftKey ? "swap" : "shift"); }
  });
  el.next.onclick = next;
  el.bonfire.onclick = bonfire;
  el.undo.onclick = undo;
  el.stop.onclick = stop;
  el.sound.onclick = () => Sfx.set(!soundOn());
  document.addEventListener("rnp-sound", () => ui.renderSound(soundOn()));
  ui.renderSound(soundOn());
  if (modes.length > 1) el.tabs.addEventListener("click", ev => { const b = ev.target.closest(".tab"); if (b) switchMode(b.dataset.mode); });

  ui.renderCards(); ui.renderText();
  idleStart();
  root.rnp = {engine: e, ui};                   // per la verifica automatica
}

// la barra delle fasi si ferma sotto la barra del sito
const tb = document.querySelector(".topbar");
// ogni tavolo con il suo componente: righello, carta annotata, disposizione, tavolo dell'esempio (con passi) o sandbox
const VIEWS = {ruler: Views.ruler, card: Views.card, layout: Views.layout, sheet: Views.sheet};
document.querySelectorAll(".rnp-table[data-table]").forEach(root => {
  const cfg = D.tables[root.dataset.table];
  if (!cfg) return;
  if (VIEWS[cfg.kind]) return VIEWS[cfg.kind](root, cfg, D.texts, D.art);
  if (cfg.kind === "actants") return Actants.mount(root, cfg, D.texts, D.actants || {});
  if (cfg.kind === "board") return Board.mount(root, cfg, D.texts, D.art, D.actants || {});
  if (cfg.steps) return Example.mount(root, cfg, D.texts, D.art);
  if (tb) root.style.setProperty("--bar-top", `${tb.offsetHeight}px`);
  mount(root);
});
})();
