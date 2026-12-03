/* Tavoli interattivi di Roll&Play: file generato dalla build unendo build/table/, non si modifica qui. */
(() => {
"use strict";
// ===== dice.js
/* Dadi: disegno SVG in vista di tre quarti e animazioni (tiro, cambio di valore, riordino).
   Non conosce le regole: mostra e anima i valori che gli si danno. Prototipo d'origine: prototypes/dadi.html. */
const Dice = (() => {
const NS = "http://www.w3.org/2000/svg";
// posizioni dei punti su una griglia 3x3 (x, y in un viewBox 0-100)
const P = {tl:[28,28], tr:[72,28], ml:[28,50], c:[50,50], mr:[72,50], bl:[28,72], br:[72,72]};
const PIPS = {1:["c"], 2:["tr","bl"], 3:["tr","c","bl"], 4:["tl","tr","bl","br"],
              5:["tl","tr","c","bl","br"], 6:["tl","tr","ml","mr","bl","br"]};

// gradienti condivisi da tutti i dadi della pagina, inseriti una volta sola.
// Tinte: "" bianco, il tiro; "R" rosso, l'Eroe, come la faccia fausta dei Tarocchi;
// "B" blu scuro, la Prova, come la faccia infausta: sta dalla parte del Mondo;
// "G" verde, "V" viola, "Y" ocra: i segnalini degli altri Eroi e della Squadra, ognuno con il suo colore (Michele, 3 dicembre 2026)
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" id="rnp-dice-defs"><defs>
<linearGradient id="dBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f4f3ee"/><stop offset="1" stop-color="#dcdbd3"/></linearGradient>
<linearGradient id="dEdge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".5" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#9c9a90" stop-opacity=".55"/></linearGradient>
<linearGradient id="dRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ecebe5"/><stop offset="1" stop-color="#bdbbb1"/></linearGradient>
<radialGradient id="dPip" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#3a3f4a"/><stop offset="1" stop-color="#11141a"/></radialGradient>
<linearGradient id="dBodyR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2603f"/><stop offset=".55" stop-color="#c8341f"/><stop offset="1" stop-color="#93231a"/></linearGradient>
<linearGradient id="dRimR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b53a27"/><stop offset="1" stop-color="#761a10"/></linearGradient>
<linearGradient id="dBodyB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b7b8d"/><stop offset=".55" stop-color="#4a5868"/><stop offset="1" stop-color="#2c3540"/></linearGradient>
<linearGradient id="dRimB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#465362"/><stop offset="1" stop-color="#20272f"/></linearGradient>
<linearGradient id="dBodyG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5f9a72"/><stop offset=".55" stop-color="#3d7a52"/><stop offset="1" stop-color="#25553a"/></linearGradient>
<linearGradient id="dRimG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a6e4b"/><stop offset="1" stop-color="#1c4029"/></linearGradient>
<linearGradient id="dBodyV" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6aa8"/><stop offset=".55" stop-color="#6a4a8a"/><stop offset="1" stop-color="#47305f"/></linearGradient>
<linearGradient id="dRimV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e4479"/><stop offset="1" stop-color="#33224a"/></linearGradient>
<linearGradient id="dBodyY" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0b453"/><stop offset=".55" stop-color="#c8952c"/><stop offset="1" stop-color="#93681a"/></linearGradient>
<linearGradient id="dRimY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b58428"/><stop offset="1" stop-color="#6e4e12"/></linearGradient>
<radialGradient id="dPipW" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ebe4da"/></radialGradient>
<symbol id="base" viewBox="0 0 100 100"><rect x="3" y="3" width="94" height="94" rx="20" fill="url(#dBody)"/><rect x="4.5" y="4.5" width="91" height="91" rx="18.5" fill="none" stroke="url(#dEdge)" stroke-width="3"/><rect x="3" y="3" width="94" height="94" rx="20" fill="none" stroke="#8d8b82" stroke-opacity=".45" stroke-width="1"/></symbol>
</defs></svg>`;
function ensureDefs(){
  if (!document.getElementById("rnp-dice-defs")) document.body.insertAdjacentHTML("afterbegin", DEFS);
}

function pips(n, tint = ""){
  let out = "";
  for (const k of PIPS[n]) {
    const [x, y] = P[k], r = n === 1 ? 10 : 8.5;
    // incavo: un bordo chiaro sotto, il punto scuro sopra
    out += `<circle cx="${x + .6}" cy="${y + 1.2}" r="${r}" fill="${tint ? "#000000" : "#ffffff"}" opacity="${tint ? .45 : .9}"/>`
         + `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#dPip${tint ? "W" : ""})"/>`;
  }
  return out;
}
// vista di tre quarti: per ogni faccia in alto, le facce a sinistra e a destra di un dado vero
// (facce opposte che sommano 7, 1-2-3 in senso antiorario attorno al loro vertice)
const SIDES = {1:[2,3], 2:[4,6], 3:[5,1], 4:[6,2], 5:[1,3], 6:[4,5]};
const S = 46, C = .866 * S, H = .5 * S, OX = 50, OY = 4;
const ISO = {   // matrici affini: dal quadrato 0-100 della faccia allo schermo
  top:   [C/100, H/100, -C/100, H/100, OX, OY],
  left:  [C/100, H/100, 0, S/100, OX - C, OY + H],
  right: [C/100, -H/100, 0, S/100, OX, OY + S]};
const HEX = [[OX,OY],[OX+C,OY+H],[OX+C,OY+H+S],[OX,OY+2*S],[OX-C,OY+H+S],[OX-C,OY+H]].map(p => p.join(",")).join(" ");
function faceSvg(n, tint = ""){
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 100 100");
  s.setAttribute("class", "face");
  const [l, r] = SIDES[n];
  const face = (m, v, shade) => `<g transform="matrix(${m.join(" ")})">`
    + `<rect x="0" y="0" width="100" height="100" rx="30" fill="url(#dBody${tint})"/>` + pips(v, tint)
    + (shade ? `<rect x="0" y="0" width="100" height="100" rx="30" fill="#1b1f27" opacity="${shade}"/>` : "") + `</g>`;
  // spigoli e punte smussati: un contorno spesso con giunzioni tonde, e tutto il dado
  // rimpicciolito quanto basta perché resti delle stesse dimensioni
  s.innerHTML = `<g transform="translate(50 50) scale(.9) translate(-50 -50)">`
    + `<polygon points="${HEX}" fill="url(#dRim${tint})" stroke="url(#dRim${tint})" stroke-width="13" stroke-linejoin="round"/>`
    + face(ISO.left, l, .10) + face(ISO.right, r, .24) + face(ISO.top, n, 0) + `</g>`;
  s.dataset.v = n;
  return s;
}
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// ogni dado tiene le sei facce impilate: se ne vedono al massimo due, mentre gira
function make(v, tint = "", label = ""){
  ensureDefs();
  const d = document.createElement("div");
  d.className = "die"; d.dataset.v = v;
  d.tabIndex = 0; d.setAttribute("role", "button"); d.setAttribute("aria-label", label);
  d.innerHTML = `<div class="shadow"></div><div class="body"></div>`;
  const body = d.querySelector(".body");
  for (let n = 1; n <= 6; n++) body.append(faceSvg(n, tint));
  show(d, v);
  return d;
}
function showFaces(d, a, b, mix){
  // a sotto, piena; b sopra, con opacità mix: un crossfade continuo tra due facce vicine
  for (const f of d.querySelectorAll("svg.face")) {
    const v = +f.dataset.v;
    f.style.opacity = v === a ? 1 : v === b ? mix : 0;
    f.style.zIndex = v === b ? 2 : 1;
  }
}
function show(d, n){ showFaces(d, n, 0, 0); d.dataset.v = n; }

// curve
const clamp = x => Math.min(1, Math.max(0, x));
const outQ = x => 1 - (1 - x) * (1 - x), inQ = x => x * x;
const bump = x => Math.sin(Math.PI * clamp(x));
// ordine delle facce nel giro: mescolato, così il passaggio non sembra un conteggio
const CYCLE = [1, 5, 3, 6, 2, 4];
// tempi del tiro, in frazioni della durata: fine della carica, punto più alto, appoggio
const A = .07, UP = .40, DOWN = .70, HEIGHT = 70;
// la rotazione parte al 90% della salita e finisce al 10% della discesa
const SPIN0 = A + (UP - A) * (1 - Math.sqrt(.1));
const SPIN1 = UP + (DOWN - UP) * Math.sqrt(.1);

function roll(d, final, delay = 0){
  if (reduce()) { show(d, final); return Promise.resolve(); }
  const T = 1100, body = d.querySelector(".body"), shadow = d.querySelector(".shadow");
  const start = CYCLE.indexOf(+d.dataset.v);
  // passi nel giro: almeno 12, e l'ultimo cade sulla faccia finale
  let k = 12; while (CYCLE[(start + k) % 6] !== final) k++;
  let landed = false;   // la faccia finale è già al suo posto
  return new Promise(res => setTimeout(() => {
    const t0 = performance.now();
    const frame = now => {
      const u = clamp((now - t0) / T);
      let y = 0;
      if (u > A && u <= UP) y = -HEIGHT * outQ((u - A) / (UP - A));
      else if (u > UP && u < DOWN) y = -HEIGHT * (1 - inQ((u - UP) / (DOWN - UP)));
      else if (u >= .78 && u < .92) y = -9 * bump((u - .78) / .14);           // rimbalzo
      // schiacciamento: carica, partenza, appoggio, secondo appoggio
      let sx = 1, sy = 1;
      const sq = (c, w, amt) => { const b = bump((u - c) / w); sx += amt * b; sy -= amt * 1.15 * b; };
      if (u < A + .02) sq(0, A + .02, .14);
      if (u > A && u < A + .10) sq(A, .10, -.08);
      if (u > DOWN && u < .78) sq(DOWN, .08, .16);
      if (u > .92) sq(.92, .08, .05);
      // rotazione, lineare, e sfocatura solo mentre gira
      const sp = clamp((u - SPIN0) / (SPIN1 - SPIN0));
      const spinning = u > SPIN0 && u < SPIN1;
      const blur = spinning ? 2.6 * Math.min(1, sp / .15, (1 - sp) / .25) : 0;
      body.style.transform = `translateY(${y + (1 - sy) * 36}px) rotate(${360 * sp}deg) scale(${sx},${sy})`;
      body.style.filter = blur > .05 ? `blur(${blur.toFixed(2)}px)` : "";
      // il passaggio tra le facce finisce all'85% del giro: l'ultimo tratto, ancora sfocato,
      // è già sulla faccia finale, e la discesa parte nitida
      const phi = Math.min(1, sp / .85) * k;
      if (spinning && phi < k) {
        const i = Math.floor(phi);
        showFaces(d, CYCLE[(start + i) % 6], CYCLE[(start + i + 1) % 6], phi - i);
      } else if (u > SPIN0 && !landed) { show(d, final); landed = true; }
      // ombra: si stringe e schiarisce con l'altezza
      const h = -Math.min(0, y) / HEIGHT;
      shadow.style.transform = `scale(${(1 - .55 * h) * sx})`;
      shadow.style.opacity = 1 - .65 * h;
      if (u < 1) requestAnimationFrame(frame);
      else { body.style.transform = body.style.filter = ""; shadow.style.transform = shadow.style.opacity = ""; show(d, final); res(); }
    };
    requestAnimationFrame(frame);
  }, delay));
}

// riordino della fila, FLIP: posizione prima, riordino nel DOM, posizione dopo, animazione della differenza.
// Salta solo il dado che è cambiato (o tutti, dopo un tiro); gli altri scorrono piatti per fargli posto,
// così non sembra che qualcuno li abbia toccati
function sort(row, changed){
  const dice = [...row.children], sorted = [...dice].sort((a, b) => a.dataset.v - b.dataset.v);
  if (sorted.every((d, i) => d === dice[i])) return Promise.resolve();   // ordine invariato: nessuno si muove
  const before = new Map(dice.map(d => [d, d.getBoundingClientRect().left]));
  sorted.forEach(d => row.append(d));
  const T = 420, still = reduce();
  for (const d of dice) {
    const dx = before.get(d) - d.getBoundingClientRect().left;
    if (Math.abs(dx) < 1 || still) continue;
    const hop = !changed || changed.includes(d);
    d.animate(hop ? [{transform:`translate(${dx}px,0)`}, {transform:`translate(${dx/2}px,-14px)`, offset:.5}, {transform:"translate(0,0)"}]
                  : [{transform:`translate(${dx}px,0)`}, {transform:"translate(0,0)"}], {duration:T, easing:"ease-in-out"});
  }
  return new Promise(res => setTimeout(res, still ? 0 : T));
}

// un dado che cambia valore senza essere tirato: un balzo breve. Sale rimpicciolendo fino al 75%,
// in alto cambia faccia e "scoppia" a mezz'aria (110%, poi 100%), poi scende e rimbalza di un 5%
// della sua altezza prima di posarsi. Il cambio di faccia, a dado piccolo e in movimento, lo copre lo scoppio.
function set(d, v){
  const from = +d.dataset.v;
  if (from === v) return Promise.resolve();
  if (reduce()) { show(d, v); return Promise.resolve(); }
  const T = 720, body = d.querySelector(".body"), shadow = d.querySelector(".shadow");
  const size = d.offsetHeight || 64, H = .45 * size, B = .05 * size;
  const UP1 = .28, POP = .38, BACK = .48, DOWN1 = .78, BNC = .9;
  const t0 = performance.now();
  let swapped = false;
  return new Promise(res => {
    const frame = now => {
      const u = clamp((now - t0) / T);
      let y = 0, k = 1;
      if (u < UP1) { const x = outQ(u / UP1); y = -H * x; k = 1 - .25 * x; }
      else if (u < POP) { y = -H; k = .75 + .35 * outQ((u - UP1) / (POP - UP1)); }        // scoppio: fino al 110%
      else if (u < BACK) { y = -H; k = 1.10 - .10 * inQ((u - POP) / (BACK - POP)); }       // e torna al 100%
      else if (u < DOWN1) { y = -H * (1 - inQ((u - BACK) / (DOWN1 - BACK))); }           // discesa
      else if (u < BNC) { y = -B * bump((u - DOWN1) / (BNC - DOWN1)); }                    // rimbalzo
      // un piccolo schiacciamento a ogni appoggio
      let sx = 1, sy = 1;
      const sq = (c, w, amt) => { const bb = bump((u - c) / w); sx += amt * bb; sy -= amt * 1.15 * bb; };
      if (u > DOWN1 - .02 && u < DOWN1 + .06) sq(DOWN1 - .02, .08, .10);
      if (u > BNC - .01 && u < BNC + .07) sq(BNC - .01, .08, .04);
      if (!swapped && u >= UP1) { show(d, v); swapped = true; }
      body.style.transform = `translateY(${y + (1 - sy) * size * .5}px) scale(${k * sx},${k * sy})`;
      const h = -y / H;
      shadow.style.transform = `scale(${1 - .4 * h})`;
      shadow.style.opacity = 1 - .5 * h;
      if (u < 1) requestAnimationFrame(frame);
      else { body.style.transform = shadow.style.transform = shadow.style.opacity = ""; show(d, v); res(); }
    };
    requestAnimationFrame(frame);
  });
}

return {make, show, roll, set, sort, reduce};
})();
// ===== rules.js
/* Le regole come dati (RNP-DESIGN: Sorte, Kharma, Tarocchi, Prova). Solo funzioni pure, nessun disegno.
   Quando una regola cambia in RNP-DESIGN si cambia qui, e la verifica dei tavoli (build/tests) dice
   quali esempi del manuale non tornano più. Nomi dei termini: colonna Inglese del glossario. */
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
// ===== tarot.js
/* Tarocchi: disegno delle carte, stile grafico. Nome, Tratti delle carte, presagio e icone li disegna il codice;
   l'illustrazione viene da assets/tarot/<face>.webp se la build l'ha trovata, altrimenti è generata qui.
   Prototipo d'origine: prototypes/tarocchi.html. */
const Tarot = (() => {
const SIGIL = {auspicious: "☀", ominous: "☽"};   // sole e luna

// ---------- icone del piede
function hexPts(cx, cy, r){   // esagono con la punta in alto
  return [0,1,2,3,4,5].map(k => { const a = Math.PI / 180 * (60 * k - 90);
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`; }).join(" ");
}
function hexStack(die, label){
  // tre dadi uno sopra l'altro: in alto il più alto, in basso il più basso; acceso quello che il Tarocco ritira
  let g = `<rect x=".7" y=".7" width="12.6" height="34.6" rx="3" fill="none" stroke="currentColor" stroke-width="1.1"/>`;
  [2, 1, 0].forEach((d, k) => {
    const on = d === die, cy = 7.6 + k * 10.4;
    g += `<polygon points="${hexPts(7, cy, 4.6)}" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1" stroke-linejoin="round" opacity="${on ? 1 : .75}"/>`;
  });
  return `<svg class="hexes" viewBox="0 0 14 36" role="img" aria-label="${label}">${g}</svg>`;
}
function effectIcon(trigger, step, label){
  // un rettangolo verticale: sopra la spunta (Positivo) o la X (Negativo), sotto il dado di mezzo con +1 o -1
  const mark = trigger === "pos"
    ? `<path d="M3.6 8.6 L6.1 11.1 L10.6 5.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M4.3 5.8 L9.7 11.2 M9.7 5.8 L4.3 11.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`;
  return `<svg class="effect" viewBox="0 0 14 36" role="img" aria-label="${label}">`
    + `<rect x=".7" y=".7" width="12.6" height="34.6" rx="3" fill="none" stroke="currentColor" stroke-width="1.1"/>${mark}`
    + `<polygon points="${hexPts(7, 25.6, 5.6)}" fill="currentColor" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/>`
    + `<text x="7" y="27.6" text-anchor="middle" font-family="Nunito Sans,system-ui,sans-serif" font-weight="800" font-size="5.4" fill="var(--hex-ink)">${step > 0 ? "+1" : "-1"}</text></svg>`;
}

// ---------- illustrazione generata: un primo abbozzo, uguale per tutte le carte della stessa faccia,
// con piccole variazioni per carta (numero dei raggi, stelle, macchie), finché manca il file dell'illustrazione
function rng(seed){ let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function artAuspicious(seed){
  const R = rng(seed + 11), n = 36 + 4 * (seed % 3), cx = 50, cy = 58;
  let rays = "";
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * k / n, long = k % 2 === 0, r0 = 24 + 2 * R(), r1 = long ? 120 : 44 + 14 * R();
    rays += `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy + r1 * Math.sin(a)).toFixed(1)}"`
          + ` stroke="var(--auspicious)" stroke-width="${long ? .55 : .9}" stroke-linecap="round" opacity="${long ? .45 : .7}"/>`;
  }
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><radialGradient id="glow${seed}" cx="${cx}" cy="${cy}" r="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--auspicious-2)" stop-opacity=".22"/><stop offset="1" stop-color="var(--auspicious-2)" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="sun${seed}" cx=".45" cy=".4"><stop offset="0" stop-color="#ffcf7a"/><stop offset=".6" stop-color="var(--auspicious-2)"/><stop offset="1" stop-color="var(--auspicious)"/></radialGradient></defs>`
    + `<rect width="100" height="140" fill="url(#glow${seed})"/>` + rays
    + `<circle cx="${cx}" cy="${cy}" r="19" fill="none" stroke="var(--auspicious)" stroke-width=".5" opacity=".7"/>`
    + `<circle cx="${cx}" cy="${cy}" r="13" fill="url(#sun${seed})"/></svg>`;
}
function artOminous(seed){
  const R = rng(seed + 7), cx = 50, cy = 58;
  let blots = "", stars = "";
  // macchie d'ombra lungo i bordi
  for (let k = 0; k < 22; k++) {
    const edge = k % 4, t = R();
    const x = edge === 0 ? -4 + 8 * R() : edge === 1 ? 104 - 8 * R() : t * 100;
    const y = edge === 2 ? -4 + 8 * R() : edge === 3 ? 144 - 8 * R() : t * 140;
    blots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(5 + 11 * R()).toFixed(1)}" ry="${(4 + 12 * R()).toFixed(1)}" fill="var(--ominous-2)" opacity="${(.28 + .3 * R()).toFixed(2)}"/>`;
  }
  // macchie più piccole, sparse anche verso il centro, lontane dalla luna
  for (let k = 0; k < 10; k++) {
    let x, y; do { x = 6 + 88 * R(); y = 10 + 120 * R(); } while (Math.hypot(x - cx, y - cy) < 30);
    blots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(2.5 + 5 * R()).toFixed(1)}" ry="${(2 + 4.5 * R()).toFixed(1)}" fill="var(--ominous-2)" opacity="${(.25 + .3 * R()).toFixed(2)}"/>`;
  }
  // stelle a quattro punte, sparse attorno alla luna
  for (let k = 0; k < 11; k++) {
    let x, y; do { x = 8 + 84 * R(); y = 22 + 80 * R(); } while (Math.hypot(x - cx, y - cy) < 25);
    const s = 1.2 + 2.4 * R();
    stars += `<path d="M${x} ${y - s} L${x + s * .28} ${y - s * .28} L${x + s} ${y} L${x + s * .28} ${y + s * .28} L${x} ${y + s} L${x - s * .28} ${y + s * .28} L${x - s} ${y} L${x - s * .28} ${y - s * .28} Z" fill="var(--ominous)" opacity="${(.5 + .5 * R()).toFixed(2)}"/>`;
  }
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><filter id="blur${seed}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>`
    + `<mask id="moon${seed}"><rect width="100" height="140" fill="white"/><circle cx="${cx + 7}" cy="${cy - 4}" r="13.5" fill="black"/></mask></defs>`
    + `<g filter="url(#blur${seed})">${blots}</g>` + stars
    + `<circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="var(--ominous)" stroke-width=".6" stroke-dasharray="1.5 2.5" opacity=".8"/>`
    + `<circle cx="${cx}" cy="${cy}" r="16" fill="var(--ominous)" mask="url(#moon${seed})"/></svg>`;
}

// una faccia della carta. tarot: la voce di Rules.TAROTS; n: la sua posizione; which: "auspicious" o "ominous";
// T: i testi del motore; art: {faccia: indirizzo dell'illustrazione}
function side(tarot, n, which, T, art){
  const {face, effect} = tarot[which], {trigger, step} = Rules.EFFECTS[effect];
  const [name, omen] = T.faces[face];
  const pic = art && art[face] ? `<img class="art" src="${art[face]}" alt="" aria-hidden="true" loading="lazy" decoding="async">`
    : which === "auspicious" ? artAuspicious(n + 1) : artOminous(n + 1);
  return `<div class="side ${which}${which === "ominous" ? " b" : ""}">${pic}<div class="frame"></div><div class="content">`
    + `<div class="plate"><div class="name${name.length > 9 ? " long" : ""}">${name}</div>`
    + `<div class="traits">${T.tags[Rules.DIE_TRAITS[tarot.die]]} · ${T.tags[effect]}</div></div>`
    + `<div class="center"><div class="sigil" aria-hidden="true">${SIGIL[which]}</div></div>`
    + `<div class="omen">${omen}</div>`
    + `<div class="foot"><div class="plate">${hexStack(tarot.die, T.die_label[tarot.die])}</div>`
    + `<div class="plate">${effectIcon(trigger, step, `${T.eff_label[trigger]} ${T.eff_label[step > 0 ? "up" : "down"]}`)}</div></div>`
    + `</div></div>`;
}
// la carta intera, nel suo spazio; state: {h, back}
function card(tarot, n, state, T, art){
  return `<div class="slot"><div class="tarot${state.h ? " h" : ""}${state.back ? " back" : ""}" data-n="${n}" tabindex="0" role="button" aria-label="${T.card_aria}">`
    + `<div class="flip">${side(tarot, n, "auspicious", T, art)}${side(tarot, n, "ominous", T, art)}</div></div></div>`;
}

return {card, side};
})();
// ===== sfx.js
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
// ===== engine.js
/* Stato e azioni di un tavolo. Niente disegno e niente testi: ogni azione cambia lo stato e restituisce
   cosa è successo (valori prima e dopo, quali dadi) e i messaggi come chiavi dei file di lingua con le loro
   variabili, in codici (facce, esiti), così la stessa azione vale in ogni lingua e si verifica senza browser.
   Il disegno e le animazioni li fa mount.js, nello stesso ordine. */
const Engine = (() => {
// msg: dove va un messaggio. "say": spiegazione e registro; "warn": solo spiegazione, in evidenza; "log": solo registro
const say = (key, vars = {}) => ({to: "say", key, vars});
const warn = (key, vars = {}) => ({to: "warn", key, vars});
const log = (key, vars = {}) => ({to: "log", key, vars});

// cfg: la configurazione del tavolo (build/tables/<id>.json); rng: il caso, di norma Math.random
function create(cfg = {}, rng = Math.random){
  const start = cfg.start || {};
  const allowed = g => !cfg.gestures || cfg.gestures.includes(g);
  const die = () => 1 + Math.floor(rng() * 6);
  const s = {
    mode: (cfg.modes || ["turn"])[0], phase: "roll", rollNo: 0,
    dice: [1, 2, 3].map((v, id) => ({id, v})),          // in ordine di fila: dopo ogni azione, crescente
    hero: start.hero ?? Rules.HERO_START,
    other: start.other,                                  // un altro Attante con il suo grado, per uno scambio tra due Attanti
    tarots: Rules.TAROTS.map(() => ({h: false, back: false})),
    trial: {g: start.trial ?? Rules.TRIAL.start, ended: false, canStop: false},
    events: {}};                                         // a che frase è arrivata ogni Eventualità
  const isTrial = () => s.mode === "trial";
  const vals = () => s.dice.map(d => d.v);
  const mid = () => s.dice[1].v;
  const row = () => vals().join(", ");
  const sortDice = () => s.dice.sort((a, b) => a.v - b.v);   // stabile: a parità resta l'ordine di prima
  const faceOf = n => Rules.shown(n, s.tarots[n].back).face;
  const closed = () => warn("closed");
  // dopo un gesto del Kharma, due dinamiche che le regole non dicono da sole (RNP-SITE, Tavoli interattivi):
  // il dado di mezzo si sposta ma il risultato resta, perché un altro dado aveva già quel valore;
  // il risultato cambia esito e ora si possono sprigionare Tarocchi che prima no. "Al tavolo": vale anche dove il tavolo non permette il gesto
  function notes(v1, moved, touched){
    const out = [], v2 = mid();
    if (moved !== undefined && moved !== v1 && v2 === v1) out.push(say("same_result", {from: v1, to: moved, row: row(), v: v2}));
    if (Rules.outcome(v2) !== Rules.outcome(v1)) {
      const cards = s.tarots.map((t, n) => n).filter(n => n !== touched && Rules.unleash(n, s.tarots[n].back, v2).ok).map(faceOf);
      if (cards.length) out.push(say(cards.length > 1 ? "now_unleash_many" : "now_unleash", {side: Rules.outcome(v2), cards}));
    }
    return out;
  }
  // Annulla (RNP-SITE, Prova un Turno): gli stati prima di ogni gesto della fase in corso. Il tiro e il cambio di fase lo svuotano
  let hist = [];
  const remember = () => hist.push({dice: s.dice.map(d => ({...d})), hero: s.hero, tarots: s.tarots.map(t => ({...t}))});
  const forget = () => { hist = []; };

  // stato di partenza dei Tarocchi: {"skill": "pride h"} = il Tarocco skill/pride mostra pride, in orizzontale
  function applyTarots(map){
    for (const [id, how] of Object.entries(map || {})) {
      const n = Rules.tarotOf(id), [face, h] = how.split(" ");
      if (n < 0) throw new Error(`Tarocco sconosciuto: ${id}`);
      s.tarots[n] = {back: Rules.TAROTS[n].ominous.face === face, h: h === "h"};
    }
  }
  applyTarots(start.tarots);

  const api = {
    state: s, mid, row, faceOf, isTrial,
    // ---------- cosa si può toccare adesso (per gli aloni verdi)
    canTarot(n){
      if (s.phase === "fate") return allowed("reroll") && Rules.canReroll(s.tarots[n]);
      if (s.phase === "kharma") return allowed("unleash") && Rules.unleash(n, s.tarots[n].back, mid()).ok;
      return false;
    },
    canHero: () => s.phase === "kharma" && (allowed("swap") || allowed("shift")) && s.hero !== mid(),
    canTie: id => s.phase === "kharma" && allowed("tie") && Rules.tie(vals(), s.dice.findIndex(d => d.id === id)).ok,
    canUndo: () => (s.phase === "fate" || s.phase === "kharma") && hist.length > 0,
    // toglie l'ultimo gesto della fase in corso: dadi, Tarocchi ed Eroe tornano come prima
    undo(){
      if (!api.canUndo()) return {ok: false, msgs: []};
      const p = hist.pop();
      s.dice = p.dice; s.hero = p.hero; s.tarots = p.tarots;
      return {ok: true, msgs: [say("undo")]};
    },

    // ---------- turno: un tiro nuovo; con il Falò, Tarocchi verticali e fausti ed Eroe al grado di partenza
    newTurn(bonfire){
      s.phase = "roll"; s.trial.canStop = false; forget();
      const msgs = [];
      if (bonfire) {
        s.tarots.forEach(t => { t.h = false; t.back = false; });
        if (s.rollNo) msgs.push(isTrial() ? log("trial.bonfire", {g: s.trial.g}) : say("bonfire"));
        s.hero = Rules.HERO_START;
        if (s.other !== undefined) s.other = Rules.HERO_START;   // nell'esempio del Falò anche la Squadra torna a 6
      }
      return {msgs, hero: s.hero};
    },
    roll(values){
      const v = values || [die(), die(), die()];
      s.dice.forEach((d, i) => { d.v = v[i]; });
      sortDice();
      s.phase = "fate"; s.rollNo++; forget();
      return {values: v, msgs: [say("roll", {n: s.rollNo, row: row(), v: mid()})]};
    },
    // ---------- Sorte
    reroll(n, to){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "fate") return {ok: false, msgs: []};
      if (!allowed("reroll")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      if (!Rules.canReroll(s.tarots[n])) return {ok: false, nope: true, msgs: [warn("locked", {card: faceOf(n)})]};
      remember();
      s.tarots[n].h = true;
      const idx = Rules.TAROTS[n].die, d = s.dice[idx], from = d.v;
      d.v = to ?? die();
      sortDice();
      return {ok: true, id: d.id, from, to: d.v,
              msgs: [say("reroll", {card: faceOf(n), which: idx, from, to: d.v, row: row(), v: mid()})]};
    },
    toKharma(){
      if (s.phase !== "fate") return {ok: false, msgs: []};
      s.phase = "kharma"; forget();
      return {ok: true, msgs: [say("to_kharma")]};
    },
    // ---------- Kharma
    unleash(n){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, msgs: []};
      if (!allowed("unleash")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const t = s.tarots[n], c = Rules.unleash(n, t.back, mid());
      if (!c.ok) return {ok: false, nope: true, msgs: [warn(c.key, {card: faceOf(n), ...c.vars})]};
      remember();
      const card = faceOf(n), wasH = t.h, d = s.dice[1], from = d.v;
      d.v = c.to; sortDice();
      t.h = false; t.back = !t.back;
      return {ok: true, id: d.id, from, to: c.to, wasH,
              msgs: [say(wasH ? "unleash_h" : "unleash", {card, from, to: c.to, other: faceOf(n), row: row(), v: mid()}), ...notes(from, c.to, n)]};
    },
    hero(kind){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, nope: true, msgs: [warn("fate_only")]};
      if (!allowed(kind)) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const d = s.dice[1], h1 = s.hero, m1 = d.v;
      if (h1 === m1) return {ok: false, nope: true, msgs: [warn("equal", {v: h1})]};
      const [h2, m2] = kind === "swap" ? Rules.swap(h1, m1) : Rules.shift(h1, m1);
      remember();
      s.hero = h2; d.v = m2; sortDice();
      const key = kind === "swap" ? "swap" : Math.abs(h1 - m1) === 1 ? "shift_one" : "shift";
      return {ok: true, id: d.id, hero: h2, mid: m2, msgs: [say(key, {h1, m1, h2, m2, row: row(), v: mid()}), ...notes(m1, m2)]};
    },
    // Kharma tra due Attanti: l'Eroe e l'altro Attante si scambiano i gradi (tappa 5, la Squadra e Thaddeus)
    swapOther(){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.other === undefined) return {ok: false, msgs: []};
      if (s.hero === s.other) return {ok: false, nope: true, msgs: [warn("equal", {v: s.hero})]};
      [s.hero, s.other] = [s.other, s.hero];
      return {ok: true, hero: s.hero, other: s.other, msgs: []};
    },
    // solo per mostrare il riordino (Tre dadi): un dado si ritira da solo, senza Tarocchi. Non è una regola del Turno
    rerollDie(id, to){
      const d = s.dice.find(x => x.id === id), from = d.v;
      d.v = to ?? die(); sortDice();
      return {ok: true, id, from, to: d.v, msgs: []};
    },
    tie(id){
      if (s.phase === "outcome") return {ok: false, msgs: [closed()]};
      if (s.phase !== "kharma") return {ok: false, nope: true, msgs: [warn("fate_only")]};
      if (!allowed("tie")) return {ok: false, nope: true, msgs: [warn("not_here")]};
      const i = s.dice.findIndex(d => d.id === id), c = Rules.tie(vals(), i);
      if (!c.ok) return {ok: false, nope: true, msgs: [warn(c.key, c.vars)]};
      remember();
      const a = s.dice[i], b = s.dice[c.twin], v = a.v, v1 = mid();
      a.v = c.up; b.v = c.down; sortDice();
      return {ok: true, ids: [a.id, b.id], up: c.up, down: c.down,
              msgs: [say("tie", {v, up: c.up, down: c.down, row: row(), r: mid()}), ...notes(v1)]};
    },
    // ---------- Esito; nella Prova, il passo della Prova e l'eventuale Eventualità
    conclude(){
      if (s.phase !== "kharma") return {ok: false, msgs: []};
      s.phase = "outcome"; forget();
      const v = mid(), side = Rules.outcome(v);
      if (!isTrial()) return {ok: true, v, msgs: [say("outcome", {v, side, formula: v})]};
      return {ok: true, v, trial: true, msgs: [log("trial.outcome", {v, side, action: side})]};
    },
    // il passo della Prova dopo l'Esito: a parte, perché l'interfaccia lo mostra dopo l'Esito
    advanceTrial(){
      const v = mid(), from = s.trial.g, st = Rules.trialStep(from, v);
      s.trial.g = st.to; s.trial.ended = st.ended; s.trial.canStop = st.canStop;
      return {v, from, to: st.to, up: st.up, ended: st.ended, canStop: st.canStop};
    },
    // "Basta così": dopo un successo a 4 o a 5 la Prova si chiude lì, finché non si tira di nuovo
    stopTrial(){
      if (s.phase !== "outcome" || !s.trial.canStop) return {ok: false, msgs: []};
      s.trial.ended = true; s.trial.canStop = false;
      return {ok: true, g: s.trial.g, msgs: [log("trial.stopped", {g: s.trial.g})]};
    },
    // la frase successiva di un'Eventualità (lista di n frasi, a rotazione), o -1 se a quel risultato non ce n'è
    event(v, n){
      if (!n) return -1;
      const i = s.events[v] = ((s.events[v] ?? Math.floor(rng() * n)) + 1) % n;
      return i;
    },
    newTrial(){
      s.trial = {g: start.trial ?? Rules.TRIAL.start, ended: false, canStop: false};
      return {g: s.trial.g, msgs: [log("trial.start", {g: s.trial.g})]};
    },
    // cambio di scheda: registro e Tarocchi da capo, Eroe al grado di partenza
    switchMode(m){
      s.mode = m; s.rollNo = 0; s.phase = "roll"; forget();
      s.tarots.forEach(t => { t.h = false; t.back = false; });
      s.hero = Rules.HERO_START;
    },

    // ---------- per i tavoli degli esempi e per la verifica: i passi di build/tables/<id>.json, senza animazioni
    play(step){
      const n = () => { const i = Rules.tarotOf(step.tarot); if (i < 0) throw new Error(`Tarocco sconosciuto: ${step.tarot}`); return i; };
      const dieWith = v => { const d = s.dice.find(x => x.v === v); if (!d) throw new Error(`Nessun dado a ${v}`); return d.id; };
      switch (step.do) {
        case "roll": return api.roll(step.dice);
        case "reroll": return api.reroll(n(), step.to);
        case "kharma": return api.toKharma();
        case "unleash": return api.unleash(n());
        case "swap": case "shift": return api.hero(step.do);
        case "swap_other": return api.swapOther();
        case "tie": return api.tie(dieWith(step.value));
        case "outcome": { const r = api.conclude(); if (r.trial) api.advanceTrial(); return r; }
        case "stop": return api.stopTrial();
        case "bonfire": return api.newTurn(true);
        default: throw new Error(`Passo sconosciuto: ${step.do}`);
      }
    },
    // lo stato in forma leggibile, come "expect" nelle configurazioni
    snapshot(){
      const tarots = {};
      s.tarots.forEach((t, n) => {
        const how = faceOf(n) + (t.h ? " h" : "");
        if (how !== Rules.TAROTS[n].auspicious.face) tarots[Rules.TAROTS[n].auspicious.face] = how;
      });
      const snap = {phase: s.phase, dice: vals(), hero: s.hero, tarots};
      if (s.other !== undefined) snap.other = s.other;
      if (isTrial()) { snap.trial = s.trial.g; snap.trial_closed = s.trial.ended; }
      return snap;
    }};
  return api;
}

// un tavolo d'esempio rigiocato da capo: lo stato di partenza, poi i passi. Se un passo non riesce, si ferma lì
function replay(cfg){
  // il rigioco mostra l'esempio: tutti i gesti valgono, anche quelli che Prova tu non permette
  const e = create(Object.assign({}, cfg, {gestures: undefined}), () => { throw new Error("un passo senza valore ha chiesto un numero a caso"); });
  if (cfg.start && cfg.start.dice) e.roll(cfg.start.dice);
  if (cfg.start && cfg.start.phase === "kharma") e.toKharma();
  for (const [i, step] of (cfg.steps || []).entries()) {
    const r = e.play(step);
    if (r && r.ok === false) return {engine: e, failed: i, msgs: r.msgs};
  }
  return {engine: e, failed: -1};
}

return {create, replay};
})();
// ===== narrator.js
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
// ===== ui.js
/* Interfaccia di un tavolo: schede, barra delle fasi, spiegazione, carte, risultato, registro.
   Disegna lo stato del motore con i testi della lingua; non decide niente. */
const UI = (() => {
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => k in v ? v[k] : `{${k}}`);
// simboli del pulsante di fase: avanti (›) e, a Prova chiusa, ricomincia (›|)
const NEXT_ICON = {
  next: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  restart: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.5 L9 8 L4.5 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3.5 V12.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`};
// altoparlante, con le onde o barrato
const SOUND_ICON = {
  on: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="M13.2 7.3a4 4 0 0 1 0 5.4M15.4 5.2a7 7 0 0 1 0 9.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  off: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="M13.5 7.5l4.5 5M18 7.5l-4.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`};
const MARKUP = `<div class="head"><div class="tabs" role="tablist"></div><button type="button" class="sound" hidden></button></div>
<p class="note"></p>
<div class="bar"><div class="phases"></div><div class="bar-btns"><button type="button" class="undo"><span class="u-ico" aria-hidden="true">&#8630;</span><span class="u-txt"></span></button><button type="button" class="bonfire"></button><button type="button" class="stop" hidden></button><button type="button" class="phase-btn"></button></div></div>
<p class="hint" aria-live="polite"></p>
<div class="play">
<div class="board">
  <div class="hero hero-card"><div class="hero-name"></div><div class="hero-sub"></div><div class="slot-die"></div><div class="hero-help"></div></div>
  <div class="hero trial-card" hidden><div class="hero-name"></div><div class="hero-sub"></div><div class="slot-die"></div><div class="hero-help"></div></div>
  <div class="trial-track" hidden><div class="narrator"><span class="who"></span><p class="step"></p><p class="line"></p>
    <div class="evt-wrap"><div><p class="evt"><span class="evt-k"></span><span class="evt-t"></span></p><p class="evt-note"></p></div></div></div></div>
</div>
<div class="table-col">
  <div class="grid s-graphic"></div>
  <div class="roll"><div class="row"></div><div class="roll-labels"></div><div class="result"></div></div>
</div>
</div>
<div class="log"><ol></ol></div>`;

// un messaggio del motore in testo: i codici delle variabili diventano parole della lingua
function textOf(T, m, suffix = ""){
  const tpl = m.key.startsWith("trial.") ? T.trial.log[m.key.slice(6)] : T.log[m.key + suffix] || T.log[m.key];
  const v = {...m.vars};
  // un elenco di Tarocchi: "il Talento, la Passione e l'Ambizione"
  if (Array.isArray(v.cards)) { const c = v.cards.map(f => T.the_face[f]); v.cards = c.length > 1 ? c.slice(0, -1).join(", ") + T.list_and + c[c.length - 1] : c[0]; }
  for (const k of ["card", "other"]) if (k in v) v[k] = T.faces[v[k]][0];
  for (const k of ["need", "have", "side"]) if (k in v) v[k] = T[v[k]];
  if ("which" in v) v.which = T.which[v.which];
  if ("from" in v && T.the) v.from_the = T.the[v.from];   // "l'1", "il 3": l'articolo dipende dal numero
  if ("action" in v) v.action = T.trial.action[v.action];
  if ("formula" in v) v.formula = T.formula[v.formula];
  return fill(tpl, v);
}
// il comando del suono, con l'icona e il testo per lo stato; si vede solo se ci sono suoni
function soundButton(b, T, on){
  b.hidden = !Sfx.has();
  b.innerHTML = SOUND_ICON[on ? "on" : "off"] + `<span class="s-txt">${T.sound_label}</span>`;
  const label = on ? T.sound_on : T.sound_off;
  b.setAttribute("aria-label", label); b.title = label;
  b.setAttribute("aria-pressed", String(on));
}
// un tocco che non si può fare: l'elemento trema
function nopeEl(x){ x.classList.remove("nope"); void x.offsetWidth; x.classList.add("nope"); }

// root: l'elemento .rnp-table; T: testi del motore; S: testi di questo tavolo; e: il motore; art: illustrazioni
function create(root, T, S, e, art, modes){
  root.innerHTML = MARKUP;
  const $ = sel => root.querySelector(sel);
  const hc = $(".hero-card"), tc = $(".trial-card");
  const el = {tabs: $(".tabs"), note: $(".note"), phases: $(".phases"), bonfire: $(".bonfire"), stop: $(".stop"), sound: $(".sound"), next: $(".phase-btn"), undo: $(".undo"),
    step: $(".narrator .step"), evtK: $(".narrator .evt-k"), evtT: $(".narrator .evt-t"), labels: $(".roll-labels"),
    hint: $(".hint"), board: $(".board"), row: $(".row"), result: $(".result"), grid: $(".grid"), log: $(".log ol"),
    heroSlot: hc.querySelector(".slot-die"), trialCard: tc, trialSlot: tc.querySelector(".slot-die"), track: $(".trial-track"),
    narrator: $(".narrator"), line: $(".narrator .line"), evt: $(".narrator .evt"), evtNote: $(".narrator .evt-note"), who: $(".narrator .who")};
  if (modes.length < 2) { el.tabs.remove(); root.querySelector(".head").classList.add("solo"); }
  // sotto ogni dado la colonna dei Tarocchi che lo ritirano, come nel manuale
  el.labels.innerHTML = T.which.map(w => `<span>${w}</span>`).join("");
  const st = e.state;

  const text = m => textOf(T, m);
  // più messaggi della stessa azione (un gesto e le sue note) si leggono di fila nella spiegazione
  function show(msgs){
    const hint = [];
    for (const m of msgs) {
      const s = text(m);
      if (m.to !== "log") { hint.push(s); el.hint.classList.toggle("warn", m.to === "warn"); }
      if (m.to !== "warn") { const li = document.createElement("li"); li.textContent = s; el.log.append(li); }
    }
    if (hint.length) el.hint.textContent = hint.join(" ");
  }
  const renderSound = on => soundButton(el.sound, T, on);
  const nope = nopeEl;

  function renderCards(){
    el.grid.innerHTML = Rules.TAROTS.map((t, n) => Tarot.card(t, n, st.tarots[n], T, art)).join("");
  }
  function renderText(){
    const trial = e.isTrial();
    if (modes.length > 1) el.tabs.innerHTML = modes.map(m =>
      `<button type="button" role="tab" class="tab${m === st.mode ? " on" : ""}" data-mode="${m}" aria-selected="${m === st.mode}">${T.tabs[m]}</button>`).join("");
    el.note.textContent = S.note[st.mode] || "";
    el.trialCard.hidden = !trial; el.track.hidden = !trial;
    el.board.classList.toggle("with-trial", trial);
    tc.querySelector(".hero-name").textContent = S.trial ? S.trial.name : "";
    tc.querySelector(".hero-sub").textContent = T.trial.sub;
    tc.querySelector(".hero-help").textContent = T.trial.help;
    el.who.textContent = T.trial.who;
    const td = el.trialSlot.firstChild;
    if (td) td.setAttribute("aria-label", fill(T.trial.die_aria, {g: st.trial.g}));
    el.bonfire.textContent = T.again; el.bonfire.title = T.again_title;
    el.undo.querySelector(".u-txt").textContent = T.undo; el.undo.title = T.undo_title; el.undo.setAttribute("aria-label", T.undo);
    el.stop.textContent = T.trial.stop; el.stop.title = T.trial.stop_title;
    hc.querySelector(".hero-name").textContent = T.hero;
    hc.querySelector(".hero-sub").textContent = T.hero_sub;
    hc.querySelector(".hero-help").textContent = T.hero_help;
    const order = Rules.PHASES, at = order.indexOf(st.phase);
    el.phases.innerHTML = order.map((p, i) =>
      `<span class="phase${p === st.phase ? " on" : i < at ? " done" : ""}">${i + 1}. ${T.phases[p]}</span>`).join("");
    const hd = el.heroSlot.firstChild;
    if (hd) hd.setAttribute("aria-label", T.hero_aria);
    for (const d of el.row.children) d.setAttribute("aria-label", T.die_aria);
  }
  function update(busy){
    renderText();
    const trial = e.isTrial(), restart = st.phase === "outcome" && trial && st.trial.ended;
    el.next.innerHTML = `<span>${restart ? T.trial.next_new : T.next[st.phase]}</span>${st.phase === "roll" ? "" : NEXT_ICON[restart ? "restart" : "next"]}`;
    el.next.disabled = busy || st.phase === "roll";
    // Basta così: solo nella Prova, all'Esito di un successo che l'ha portata a 4 o a 5
    el.stop.hidden = !(trial && st.phase === "outcome" && st.trial.canStop);
    el.stop.disabled = busy;
    el.undo.disabled = busy || !e.canUndo();
    const dice = [...el.row.children];
    if (dice.length === 3 && st.phase !== "roll") {
      // il risultato lo dicono i dadi che si vedono: durante un'animazione il motore è già avanti
      const v = +dice[1].dataset.v, side = Rules.outcome(v);
      el.result.innerHTML = trial
        ? fill(T.trial.result, {v: `<b>${v}</b>`, side: T[side], action: T.trial.action[side]})
        : `${fill(T.result, {v: `<b>${v}</b>`, side: T[side]})}${st.phase === "outcome" ? ` · ${T.formula[v]}` : ""}`;
      dice.forEach((d, i) => d.classList.toggle("mid", i === 1));
    } else { el.result.textContent = ""; dice.forEach(d => d.classList.remove("mid")); }
    // cosa si può toccare adesso
    el.grid.querySelectorAll(".tarot").forEach(c => {
      const can = !busy && e.canTarot(+c.dataset.n);
      c.classList.toggle("can", can);
      c.classList.toggle("dim", st.phase === "kharma" && !can && !busy);
    });
    const hd = el.heroSlot.firstChild;
    if (hd) hd.classList.toggle("can", !busy && e.canHero());
    for (const d of dice) d.classList.toggle("can", !busy && e.canTie(+d.dataset.id));
  }
  // la spiegazione della fase
  function hint(){
    el.hint.classList.remove("warn");
    const v = e.mid(), side = Rules.outcome(v);
    if (st.phase === "outcome" && e.isTrial())
      el.hint.textContent = fill(st.trial.ended ? T.trial.hint.end : st.trial.canStop ? T.trial.hint.outcome_stop : T.trial.hint.outcome,
                                 {v, side: T[side], action: T.trial.action[side], g: st.trial.g});
    else if (st.phase === "outcome") el.hint.textContent = fill(T.hint.outcome, {v, side: T[side], formula: T.formula[v]});
    else el.hint.textContent = T.hint[st.phase];
  }
  // Narratore della Prova: la frase, l'Eventualità, e tra un tiro e l'altro la frase che sfuma
  let thinkTimer = 0;
  // step: l'esito del tiro e la spinta sulla Prova; line: il nuovo stato; evt: l'Eventualità, per ultima (RNP-DESIGN, Forme)
  function narrate(line, evt, step){
    el.step.textContent = step || "";
    el.line.textContent = line;
    const m = /^([^:]+):\s*(.*)$/s.exec(evt || "");
    el.evtK.textContent = m ? m[1] : "";
    el.evtT.textContent = m ? m[2] : (evt || "");
    el.evt.hidden = !evt;
    el.evtNote.textContent = evt ? T.trial.events_note : "";
    clearTimeout(thinkTimer);
    el.narrator.classList.remove("pop", "faded", "thinking"); void el.narrator.offsetWidth; el.narrator.classList.add("pop");
  }
  // a ogni tiro nuovo la frase precedente sfuma: adesso conta il tiro, non il racconto;
  // poi al suo posto compaiono dei puntini, il Narratore aspetta l'esito
  function fadeNarrator(){
    el.narrator.classList.add("faded");
    clearTimeout(thinkTimer);
    thinkTimer = setTimeout(() => {
      if (!el.narrator.classList.contains("faded")) return;
      el.line.textContent = T.trial.thinking; el.step.textContent = "";
      el.narrator.classList.add("thinking");
    }, 500);
  }
  return {el, text, show, nope, renderSound, renderCards, renderText, update, hint, narrate, fadeNarrator};
}
return {create, fill, text: textOf, soundButton, nopeEl};
})();
// ===== views.js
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
// ===== example.js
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
// ===== actants.js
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
const front = a => a.art && ART[a.art] ? `<span class="ac-art ${a.art}">${ART[a.art]}</span>`
  : `<span class="ac-mono" aria-hidden="true">${esc(a.name.replace(/^(lord|la|il|i|gli|le) /i, "")[0])}</span>`;

// una carta: a è il testo dell'Attante (name, role, traits, special, goal); T i testi comuni
function cardHtml(id, a, T, extra){
  const L = T.actant;
  const traits = a.traits.map((t, i) => `<li data-i="${i}"${(a.special || []).includes(i) ? ` class="special" title="${esc(L.special)}"` : ""}><span class="old">${esc(t)}</span></li>`).join("");
  return `<div class="ac-card" data-id="${id}" tabindex="0" role="button">
<div class="ac-flip">
<div class="ac-side ac-front">${front(a)}<span class="ac-name">${esc(a.name)}</span></div>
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
// ===== mount.js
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
})();
