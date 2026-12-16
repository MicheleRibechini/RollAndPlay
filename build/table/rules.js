/* Le regole come dati (sezioni di RNP-DESIGN in system/design/: RNP-DESIGN-TIRO, -KHARMA, -TAROCCHI, -TURNO). Solo funzioni pure, nessun disegno.
   Quando una regola cambia in quelle sezioni si cambia qui, e la verifica dei tavoli (build/tests) dice
   quali esempi del manuale non tornano più. Nomi dei termini: colonna Inglese del glossario (RNP-DESIGN-GLOSSARIO). */
const Rules = (() => {
const MIN = 1, MAX = 6;
const PHASES = ["roll", "fate", "kharma", "outcome"];
// il dado che un Tarocco ritira: 0 il più basso, 1 quello di mezzo, 2 il più alto; e il Tratto della carta che lo dice
const DIE_TRAITS = ["easy", "uncertain", "hard"];
// secondo Tratto della carta: con quale esito si sprigiona (trigger) e dove porta il dado di mezzo (step)
const EFFECTS = {
  effective:  {trigger: "pos", step: +1},
  comforting: {trigger: "neg", step: +1},
  costly:     {trigger: "pos", step: -1},
  punishing:  {trigger: "neg", step: -1}};
// disposizione ufficiale: in alto quelli che si sprigionano con Positivo, sotto con Negativo;
// da sinistra a destra il dado più basso, quello di mezzo, il più alto
const TAROTS = [
  {auspicious: {face: "talent",     effect: "effective"},  ominous: {face: "impetus",    effect: "costly"},    die: 0},
  {auspicious: {face: "passion",    effect: "effective"},  ominous: {face: "nightmare",  effect: "costly"},    die: 1},
  {auspicious: {face: "ambition",   effect: "effective"},  ominous: {face: "aberration", effect: "costly"},    die: 2},
  {auspicious: {face: "skill",      effect: "comforting"}, ominous: {face: "pride",      effect: "punishing"}, die: 0},
  {auspicious: {face: "duty",       effect: "comforting"}, ominous: {face: "obsession",  effect: "punishing"}, die: 1},
  {auspicious: {face: "redemption", effect: "comforting"}, ominous: {face: "trauma",     effect: "punishing"}, die: 2}];
// la Prova: parte da un grado, si muove di 1 a ogni Esito, a 1 o a 6 si chiude;
// dopo un successo che la porta a 4 o a 5 si può dire "Basta così" e chiuderla lì (Michele, 2 dicembre 2026)
const TRIAL = {start: 2, step: 1, close: [MIN, MAX], stop: [4, 5]};
const HERO_START = 6;

const outcome = v => v >= 4 ? "pos" : "neg";
const shown = (n, back) => TAROTS[n][back ? "ominous" : "auspicious"];
// il Tarocco con questa faccia, su un lato o sull'altro
const tarotOf = face => TAROTS.findIndex(t => t.auspicious.face === face || t.ominous.face === face);

// Sorte: si ritira solo con un Tarocco in verticale
const canReroll = st => !st.h;
// Kharma, sprigionare: serve l'esito che la faccia chiede, e il dado di mezzo deve potersi spostare
function unleash(n, back, mid){
  const {trigger, step} = EFFECTS[shown(n, back).effect];
  if (outcome(mid) !== trigger) return {ok: false, key: "no_outcome", vars: {need: trigger, have: outcome(mid), v: mid}};
  const to = mid + step;
  if (to < MIN || to > MAX) return {ok: false, key: "no_move", vars: {v: mid}};
  return {ok: true, to};
}
// Kharma, sull'Eroe: lo scambio inverte i due gradi; l'avvicinamento porta ciascuno di 1 verso l'altro
const swap = (h, m) => [m, h];
const shift = (h, m) => [h > m ? h - 1 : h + 1, m > h ? m - 1 : m + 1];
// Kharma, dadi uguali: due dadi uguali del tiro si allontanano di 1, se restano tra 1 e 6
function tie(values, i){
  const v = values[i], twin = values.findIndex((x, j) => j !== i && x === v);
  if (twin < 0) return {ok: false, key: "no_tie", vars: {v}};
  if (v === MIN || v === MAX) return {ok: false, key: "tie_edge", vars: {v}};
  return {ok: true, twin, up: v + 1, down: v - 1};
}
// la Prova dopo un Esito
function trialStep(g, v){
  const up = outcome(v) === "pos";
  const to = Math.min(MAX, Math.max(MIN, g + (up ? TRIAL.step : -TRIAL.step)));
  const ended = TRIAL.close.includes(to);
  return {up, to, ended, canStop: up && !ended && TRIAL.stop.includes(to)};
}

return {MIN, MAX, PHASES, DIE_TRAITS, EFFECTS, TAROTS, TRIAL, HERO_START,
        outcome, shown, tarotOf, canReroll, unleash, swap, shift, tie, trialStep};
})();
