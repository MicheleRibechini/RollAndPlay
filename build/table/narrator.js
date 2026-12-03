/* Frasi del Narratore nella Prova. Le frasi della situazione stanno nei testi del tavolo
   (i18n/<lingua>/tables.json, chiave trial), le formule del sì e del no nei testi del motore. */
const Narrator = (() => {
// la frase dello stato comincia con la risposta: il grado della Prova e la sua formula ("3: No, ma...").
// Prima di lei, il riquadro dice l'esito del tiro e la sua spinta sulla Prova (step); per ultima l'Eventualità (RNP-DESIGN, Forme).
// Dopo "No." e "Sì." la frase ricomincia con la maiuscola, dopo "No, ma..." continua
function line(T, g, text){
  const f = T.formula[g];
  return `${g}: ${f} ${f.endsWith("...") ? text : text[0].toUpperCase() + text.slice(1)}`;
}
// la frase dopo un Esito, il passo nel registro, l'Eventualità e la chiusura.
// step: {from, to, up, ended}; S: i testi della situazione; evt: l'indice della frase dell'Eventualità, o -1
function afterStep(T, S, v, step, evt){
  const text = line(T, step.to, S.lines[step.up ? "up" : "down"][step.to]);
  const head = UI.fill(T.trial.step[step.up ? "up" : "down"], {v, to: step.to});
  const events = evt >= 0 ? S.events[v][evt] : "";
  const msgs = [{to: "log", key: `trial.${step.up ? "up" : "down"}`, vars: {from: step.from, to: step.to}}];
  if (events) msgs.push({to: "log", key: "trial.event", vars: {event: events}});
  if (step.ended) msgs.push({to: "log", key: step.to === Rules.MAX ? "trial.won" : "trial.lost", vars: {}});
  return {text, event: events, step: head, msgs};
}
const opening = (T, S, g) => line(T, g, S.lines.start);
const stop = (T, S, g) => line(T, g, S.lines.stop[g]);
// quante frasi ha l'Eventualità di un risultato (0 se non ce n'è)
const eventCount = (S, v) => (S.events[v] || []).length;

return {line, afterStep, opening, stop, eventCount};
})();
