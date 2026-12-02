/* Effetti sonori dei tavoli: assets/sfx/<nome>.mp3, se la build li ha trovati (roll, bump, rotate, flip).
   Un file che manca è un suono che non c'è, senza errori. Acceso o spento: la scelta del lettore vale per tutti
   i tavoli del sito e il browser la ricorda; senza scelta vale quella del tavolo ("sound" nella configurazione).
   Prima del primo tocco del lettore i browser non suonano: il tiro iniziale resta muto. */
const Sfx = (() => {
const KEY = "rnp-sound", VOLUME = .7;
let urls = {}, choice = null;                     // choice: la scelta di questa visita, se il browser non la ricorda
const base = {};                                   // un elemento audio per suono, già caricato
function init(map){
  urls = map || {};
  for (const [name, url] of Object.entries(urls)) {
    if (base[name]) continue;
    const a = new Audio(url); a.preload = "auto"; base[name] = a;
  }
}
const has = () => Object.keys(urls).length > 0;
function stored(){ try { const v = localStorage.getItem(KEY); if (v !== null) return v; } catch (e) { /* niente memoria */ } return choice; }
const enabled = fallback => { const v = stored(); return v === null ? !!fallback : v === "on"; };
function set(on){
  choice = on ? "on" : "off";
  try { localStorage.setItem(KEY, choice); } catch (e) { /* senza memoria vale per questa visita */ }
  document.dispatchEvent(new CustomEvent("rnp-sound", {detail: on}));
}
// suona una copia, così due suoni uguali vicini si sovrappongono invece di interrompersi
function play(name, on){
  if (!on || !base[name]) return;
  const a = base[name].cloneNode();
  a.volume = VOLUME;
  const p = a.play();
  if (p && p.catch) p.catch(() => {});             // bloccato prima del primo tocco: niente
}
return {init, has, enabled, set, play};
})();
