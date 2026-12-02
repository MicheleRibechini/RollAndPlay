/* Sandbox del Turno di Roll&Play: un tiro, sei Tarocchi, un Eroe (RNP-SITE, Prova un Turno).
   Due schede: Un Turno, e Una Prova, con una carta Prova che si muove di 1 a ogni Esito.
   Prototipo d'origine: prototypes/sandbox.html. */
(() => {
"use strict";
// ---------- testi: dai file di lingua della build (i18n/<lingua>.json, chiave "sandbox"), via window.RNP
const TXT = (window.RNP || {}).sandbox || {};
const L = () => TXT;
const t = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => k in v ? v[k] : `{${k}}`);

// ---------- dadi (dal prototipo dei dadi)
const NS = "http://www.w3.org/2000/svg";
// posizioni dei punti su una griglia 3x3 (x, y in un viewBox 0-100)
const P = {tl:[28,28], tr:[72,28], ml:[28,50], c:[50,50], mr:[72,50], bl:[28,72], br:[72,72]};
const PIPS = {1:["c"], 2:["tr","bl"], 3:["tr","c","bl"], 4:["tl","tr","bl","br"],
              5:["tl","tr","c","bl","br"], 6:["tl","tr","ml","mr","bl","br"]};

// colori dei dadi: "" bianco, il tiro; "R" rosso, l'Eroe, come la faccia fausta dei Tarocchi;
// "B" blu scuro, la Prova, come la faccia infausta: sta dalla parte del Mondo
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
let view = "iso";
function faceSvg(n, tint = ""){
  const R = tint;
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 100 100");
  s.setAttribute("class", "face");
  if (view === "top") {
    s.innerHTML = `<use href="#base"/>` + pips(n, tint);
  } else {
    const [l, r] = SIDES[n];
    const face = (m, v, shade) => `<g transform="matrix(${m.join(" ")})">`
      + `<rect x="0" y="0" width="100" height="100" rx="26" fill="url(#dBody${R})"/>` + pips(v, tint)
      + (shade ? `<rect x="0" y="0" width="100" height="100" rx="26" fill="#1b1f27" opacity="${shade}"/>` : "") + `</g>`;
    // spigoli e punte smussati: un contorno spesso con giunzioni tonde, e tutto il dado
    // rimpicciolito quanto basta perché resti delle stesse dimensioni
    s.innerHTML = `<g transform="translate(50 50) scale(.93) translate(-50 -50)">`
      + `<polygon points="${HEX}" fill="url(#dRim${R})" stroke="url(#dRim${R})" stroke-width="9" stroke-linejoin="round"/>`
      + face(ISO.left, l, .10) + face(ISO.right, r, .24) + face(ISO.top, n, 0) + `</g>`;
  }
  s.dataset.v = n;
  return s;
}
const row = document.getElementById("row"), result = document.getElementById("result");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const speed = () => 1;
// ogni dado tiene le sei facce impilate: se ne vedono al massimo due, mentre gira
function makeDie(v, tint = ""){
  const d = document.createElement("div");
  d.className = "die"; d.dataset.v = v;
  d.tabIndex = 0; d.setAttribute("role", "button"); d.setAttribute("aria-label", "Ritira questo dado");
  d.innerHTML = `<div class="shadow"></div><div class="body"></div>`;
  const body = d.querySelector(".body");
  for (let n = 1; n <= 6; n++) body.append(faceSvg(n, tint));
  showFace(d, v);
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
function showFace(d, n){ showFaces(d, n, 0, 0); d.dataset.v = n; }

// curve
const clamp = x => Math.min(1, Math.max(0, x));
const outQ = x => 1 - (1 - x) * (1 - x), inQ = x => x * x;
const bump = x => Math.sin(Math.PI * clamp(x));
// ordine delle facce nel giro: mescolato, così il passaggio non sembra un conteggio
const CYCLE = [1, 5, 3, 6, 2, 4];

// tempi del tiro, in frazioni della durata
const A = .07;                       // fine della carica (schiacciamento)
const UP = .40;                      // punto più alto
const DOWN = .70;                    // appoggio
const HEIGHT = 70;
// la rotazione parte al 90% della salita e finisce al 10% della discesa
const SPIN0 = A + (UP - A) * (1 - Math.sqrt(.1));
const SPIN1 = UP + (DOWN - UP) * Math.sqrt(.1);

function rollDie(d, final, delay){
  if (reduce) { showFace(d, final); return Promise.resolve(); }
  const T = 1100 * speed(), body = d.querySelector(".body"), shadow = d.querySelector(".shadow");
  const start = CYCLE.indexOf(+d.dataset.v);
  // passi nel giro: almeno 12, e l'ultimo cade sulla faccia finale
  let k = 12; while (CYCLE[(start + k) % 6] !== final) k++;
  let landed = false;   // la faccia finale è già al suo posto
  return new Promise(res => setTimeout(() => {
    const t0 = performance.now();
    const frame = now => {
      const u = clamp((now - t0) / T);
      // altezza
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
      const r = 360 * sp;
      const blur = spinning ? 2.6 * Math.min(1, sp / .15, (1 - sp) / .25) : 0;
      body.style.transform = `translateY(${y + (1 - sy) * 36}px) rotate(${r}deg) scale(${sx},${sy})`;
      body.style.filter = blur > .05 ? `blur(${blur.toFixed(2)}px)` : "";
      // facce: prima la partenza, poi un passaggio continuo, poi la finale
      // il passaggio tra le facce finisce all'85% del giro: l'ultimo tratto, ancora sfocato,
      // è già sulla faccia finale, e la discesa parte nitida
      const phi = Math.min(1, sp / .85) * k;
      if (spinning && phi < k) {
        const i = Math.floor(phi);
        showFaces(d, CYCLE[(start + i) % 6], CYCLE[(start + i + 1) % 6], phi - i);
      } else if (u > SPIN0 && !landed) { showFace(d, final); landed = true; }
      // ombra: si stringe e schiarisce con l'altezza
      const h = -Math.min(0, y) / HEIGHT;
      shadow.style.transform = `scale(${(1 - .55 * h) * sx})`;
      shadow.style.opacity = 1 - .65 * h;
      if (u < 1) requestAnimationFrame(frame);
      else { body.style.transform = body.style.filter = ""; shadow.style.transform = shadow.style.opacity = ""; showFace(d, final); res(); }
    };
    requestAnimationFrame(frame);
  }, delay * speed()));
}

function sortRow(changed){
  // FLIP: posizione prima, riordino nel DOM, posizione dopo, animazione della differenza.
  // Salta solo il dado che è cambiato (o tutti, dopo un tiro); gli altri scorrono piatti per fargli posto,
  // così non sembra che qualcuno li abbia toccati
  const dice = [...row.children], sorted = [...dice].sort((a, b) => a.dataset.v - b.dataset.v);
  if (sorted.every((d, i) => d === dice[i])) return Promise.resolve();   // ordine invariato: nessuno si muove
  const before = new Map(dice.map(d => [d, d.getBoundingClientRect().left]));
  sorted.forEach(d => row.append(d));
  const T = 420 * speed();
  for (const d of dice) {
    const dx = before.get(d) - d.getBoundingClientRect().left;
    if (Math.abs(dx) < 1 || reduce) continue;
    const hop = !changed || changed.includes(d);
    d.animate(hop ? [{transform:`translate(${dx}px,0)`}, {transform:`translate(${dx/2}px,-14px)`, offset:.5}, {transform:"translate(0,0)"}]
                  : [{transform:`translate(${dx}px,0)`}, {transform:"translate(0,0)"}], {duration:T, easing:"ease-in-out"});
  }
  return new Promise(res => setTimeout(res, reduce ? 0 : T));
}

// un dado che cambia valore senza essere tirato: un piccolo salto e un crossfade verso la faccia nuova
function setDie(d, v){
  // un balzo breve: sale rimpicciolendo fino al 75%, in alto cambia faccia e "scoppia" a mezz'aria
  // (110%, poi 100%), poi scende e rimbalza di un 5% della sua altezza prima di posarsi.
  // Il cambio di faccia avviene quando il dado è piccolo e in movimento, così lo scoppio lo copre.
  const from = +d.dataset.v;
  if (from === v) return Promise.resolve();
  if (reduce) { showFace(d, v); return Promise.resolve(); }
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
      if (!swapped && u >= UP1) { showFace(d, v); swapped = true; }
      body.style.transform = `translateY(${y + (1 - sy) * size * .5}px) scale(${k * sx},${k * sy})`;
      const h = -y / H;
      shadow.style.transform = `scale(${1 - .4 * h})`;
      shadow.style.opacity = 1 - .5 * h;
      if (u < 1) requestAnimationFrame(frame);
      else { body.style.transform = shadow.style.transform = shadow.style.opacity = ""; showFace(d, v); res(); }
    };
    requestAnimationFrame(frame);
  });
}

// ---------- Tarocchi (dal prototipo dei Tarocchi, stile grafico)
const DIE = ["facile", "incerto", "difficile"];
const EFFECT = {efficace: ["pos", "up"], consolante: ["neg", "up"], costoso: ["pos", "down"], punitivo: ["neg", "down"]};
const CARDS = [
  {f: ["talento", "efficace"],      i: ["impeto", "costoso"],      die: 0, row: 0},
  {f: ["passione", "efficace"],     i: ["incubo", "costoso"],      die: 1, row: 0},
  {f: ["ambizione", "efficace"],    i: ["aberrazione", "costoso"], die: 2, row: 0},
  {f: ["competenza", "consolante"], i: ["orgoglio", "punitivo"],   die: 0, row: 1},
  {f: ["dovere", "consolante"],     i: ["ossessione", "punitivo"], die: 1, row: 1},
  {f: ["riscatto", "consolante"],   i: ["trauma", "punitivo"],     die: 2, row: 1}];
const SIGIL = {fausta: "☀", infausta: "☽"};   // sole e luna
const STYLES = ["grafico", "pieno", "cornice"];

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
function effectIcon(eff, label){
  // un rettangolo verticale: sopra la spunta (Positivo) o la X (Negativo), sotto il dado di mezzo con +1 o -1
  const [when, dir] = EFFECT[eff];
  const mark = when === "pos"
    ? `<path d="M3.6 8.6 L6.1 11.1 L10.6 5.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M4.3 5.8 L9.7 11.2 M9.7 5.8 L4.3 11.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`;
  return `<svg class="effect" viewBox="0 0 14 36" role="img" aria-label="${label}">`
    + `<rect x=".7" y=".7" width="12.6" height="34.6" rx="3" fill="none" stroke="currentColor" stroke-width="1.1"/>${mark}`
    + `<polygon points="${hexPts(7, 25.6, 5.6)}" fill="currentColor" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/>`
    + `<text x="7" y="27.6" text-anchor="middle" font-family="Nunito Sans,system-ui,sans-serif" font-weight="800" font-size="5.4" fill="var(--hex-ink)">${dir === "up" ? "+1" : "-1"}</text></svg>`;
}

// ---------- illustrazione dello stile grafico: un primo abbozzo, uguale per tutte le carte della stessa faccia,
// con piccole variazioni per carta (numero dei raggi, stelle, macchie), in attesa di una grafica per ciascuna
function rng(seed){ let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function artFausta(seed){
  const R = rng(seed + 11), n = 36 + 4 * (seed % 3), cx = 50, cy = 58;
  let rays = "";
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * k / n, long = k % 2 === 0, r0 = 24 + 2 * R(), r1 = long ? 120 : 44 + 14 * R();
    rays += `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy + r1 * Math.sin(a)).toFixed(1)}"`
          + ` stroke="var(--fausta)" stroke-width="${long ? .55 : .9}" stroke-linecap="round" opacity="${long ? .45 : .7}"/>`;
  }
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><radialGradient id="glow${seed}" cx="${cx}" cy="${cy}" r="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--fausta-2)" stop-opacity=".22"/><stop offset="1" stop-color="var(--fausta-2)" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="sun${seed}" cx=".45" cy=".4"><stop offset="0" stop-color="#ffcf7a"/><stop offset=".6" stop-color="var(--fausta-2)"/><stop offset="1" stop-color="var(--fausta)"/></radialGradient></defs>`
    + `<rect width="100" height="140" fill="url(#glow${seed})"/>` + rays
    + `<circle cx="${cx}" cy="${cy}" r="19" fill="none" stroke="var(--fausta)" stroke-width=".5" opacity=".7"/>`
    + `<circle cx="${cx}" cy="${cy}" r="13" fill="url(#sun${seed})"/></svg>`;
}
function artInfausta(seed){
  const R = rng(seed + 7), cx = 50, cy = 58;
  let blots = "", stars = "";
  // macchie d'ombra lungo i bordi
  for (let k = 0; k < 22; k++) {
    const edge = k % 4, t = R();
    const x = edge === 0 ? -4 + 8 * R() : edge === 1 ? 104 - 8 * R() : t * 100;
    const y = edge === 2 ? -4 + 8 * R() : edge === 3 ? 144 - 8 * R() : t * 140;
    blots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(5 + 11 * R()).toFixed(1)}" ry="${(4 + 12 * R()).toFixed(1)}" fill="var(--infausta-2)" opacity="${(.28 + .3 * R()).toFixed(2)}"/>`;
  }
  // macchie più piccole, sparse anche verso il centro, lontane dalla luna
  for (let k = 0; k < 10; k++) {
    let x, y; do { x = 6 + 88 * R(); y = 10 + 120 * R(); } while (Math.hypot(x - cx, y - cy) < 30);
    blots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(2.5 + 5 * R()).toFixed(1)}" ry="${(2 + 4.5 * R()).toFixed(1)}" fill="var(--infausta-2)" opacity="${(.25 + .3 * R()).toFixed(2)}"/>`;
  }
  // stelle a quattro punte, sparse attorno alla luna
  for (let k = 0; k < 11; k++) {
    let x, y; do { x = 8 + 84 * R(); y = 22 + 80 * R(); } while (Math.hypot(x - cx, y - cy) < 25);
    const s = 1.2 + 2.4 * R();
    stars += `<path d="M${x} ${y - s} L${x + s * .28} ${y - s * .28} L${x + s} ${y} L${x + s * .28} ${y + s * .28} L${x} ${y + s} L${x - s * .28} ${y + s * .28} L${x - s} ${y} L${x - s * .28} ${y - s * .28} Z" fill="var(--infausta)" opacity="${(.5 + .5 * R()).toFixed(2)}"/>`;
  }
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><filter id="blur${seed}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>`
    + `<mask id="moon${seed}"><rect width="100" height="140" fill="white"/><circle cx="${cx + 7}" cy="${cy - 4}" r="13.5" fill="black"/></mask></defs>`
    + `<g filter="url(#blur${seed})">${blots}</g>` + stars
    + `<circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="var(--infausta)" stroke-width=".6" stroke-dasharray="1.5 2.5" opacity=".8"/>`
    + `<circle cx="${cx}" cy="${cy}" r="16" fill="var(--infausta)" mask="url(#moon${seed})"/></svg>`;
}

function side(card, n, which){
  const [key, eff] = which === "fausta" ? card.f : card.i, D = TXT;
  const [name, omen] = D.faces[key], [when, dir] = EFFECT[eff];
  const art = which === "fausta" ? artFausta(n + 1) : artInfausta(n + 1);
  return `<div class="side ${which} ${which === "infausta" ? "b" : ""}">${art}<div class="frame"></div><div class="content">`
    + `<div class="plate"><div class="name${name.length > 9 ? " long" : ""}">${name}</div>`
    + `<div class="traits">${D.tags[DIE[card.die]]} · ${D.tags[eff]}</div></div>`
    + `<div class="center"><div class="sigil" aria-hidden="true">${SIGIL[which]}</div></div>`
    + `<div class="omen">${omen}</div>`
    + `<div class="foot"><div class="plate">${hexStack(card.die, D.die_label[card.die])}</div>`
    + `<div class="plate">${effectIcon(eff, `${D.eff_label[when]} ${D.eff_label[dir]}`)}</div></div>`
    + `</div></div>`;
}


// ---------- stato del Turno
let phase = "roll", busy = false;
// scheda: "turno" o "prova"; prova/#prova apre la seconda
let mode = location.hash === "#prova" ? "prova" : "turno";
const isProva = () => mode === "prova";
// la Prova parte da 2, sale di 1 con Positivo e scende di 1 con Negativo; a 1 o a 6 si chiude
const PROVA_START = 2;
let prova = PROVA_START, provaEnded = false, provaDie = null;
const cards = CARDS.map(() => ({h: false, back: false}));   // back: mostra la faccia infausta
const heroSlot = document.getElementById("hero-slot");
let heroDie = null;
const mid = () => row.children[1];
const val = d => +d.dataset.v;
const fila = () => [...row.children].map(val).join(", ");
const side_of = v => v >= 4 ? "pos" : "neg";
const faceOf = n => cards[n].back ? CARDS[n].i : CARDS[n].f;          // [chiave, effetto]
const otherOf = n => cards[n].back ? CARDS[n].f : CARDS[n].i;
const cardName = n => L().faces[faceOf(n)[0]][0];

function say(key, vars, warn){
  const h = document.getElementById("hint");
  h.textContent = t(L().log[key], vars);
  h.classList.toggle("warn", !!warn);
  if (!warn) { const li = document.createElement("li"); li.textContent = h.textContent; document.getElementById("log").append(li); }
}
function nope(el){ el.classList.remove("nope"); void el.offsetWidth; el.classList.add("nope"); }

// un Tarocco si sprigiona se il risultato ha l'esito che chiede e se il dado di mezzo si può spostare
function unleashCheck(n){
  const [, eff] = faceOf(n), [need, dir] = EFFECT[eff], v = val(mid());
  if (side_of(v) !== need) return {ok: false, key: "no_outcome", vars: {need: L()[need], have: L()[side_of(v)], v}};
  if ((dir === "up" && v === 6) || (dir === "down" && v === 1)) return {ok: false, key: "no_move", vars: {v}};
  return {ok: true, to: v + (dir === "up" ? 1 : -1)};
}
function tieCheck(d){
  const v = val(d), twin = [...row.children].find(x => x !== d && val(x) === v);
  if (!twin) return {ok: false, key: "no_tie", vars: {v}};
  if (v === 6 || v === 1) return {ok: false, key: "tie_edge", vars: {v}};
  return {ok: true, twin};
}

// ---------- interfaccia
const grid = document.getElementById("grid");
function renderCards(){
  grid.innerHTML = CARDS.map((c, n) =>
    `<div class="slot"><div class="tarot${cards[n].h ? " h" : ""}${cards[n].back ? " back" : ""}" data-n="${n}" tabindex="0" role="button" aria-label="${L().card_aria}">`
    + `<div class="flip">${side(c, n, "fausta")}${side(c, n, "infausta")}</div></div></div>`).join("");
}
function renderTabs(){
  const D = L();
  document.getElementById("tabs").innerHTML = ["turno", "prova"].map(m =>
    `<button type="button" role="tab" class="tab${m === mode ? " on" : ""}" data-mode="${m}" aria-selected="${m === mode}">${D.tabs[m]}</button>`).join("");
}
function renderText(){
  const D = L(), P = D.prova;
  renderTabs();
  document.getElementById("note").textContent = isProva() ? P.note : D.note;
  document.getElementById("prova-card").hidden = !isProva();
  document.getElementById("prova-track").hidden = !isProva();
  document.querySelector(".sandbox .table").classList.toggle("with-prova", isProva());
  document.getElementById("prova-name").textContent = P.name;
  document.getElementById("prova-sub").textContent = P.sub;
  document.getElementById("prova-help").textContent = P.help;
  document.getElementById("nar-who").textContent = P.who;
  if (provaDie) provaDie.setAttribute("aria-label", t(P.die_aria, {g: prova}));
  document.getElementById("again").textContent = D.again;
  document.getElementById("again").title = D.again_title;
  document.getElementById("hero-name").textContent = D.hero;
  document.getElementById("hero-sub").textContent = D.hero_sub;
  document.getElementById("hero-help").textContent = D.hero_help;
  const order = ["roll", "sorte", "kharma", "esito"];
  document.getElementById("phases").innerHTML = order.map((p, i) =>
    `<span class="phase${p === phase ? " on" : i < order.indexOf(phase) ? " done" : ""}">${i + 1}. ${D.phases[p]}</span>`).join("");
  if (heroDie) heroDie.setAttribute("aria-label", D.hero_aria);
  for (const d of row.children) d.setAttribute("aria-label", D.die_aria);
}
// simboli del pulsante di fase: avanti (›) e, a Prova chiusa, ricomincia (›|)
const NEXT_ICON = {
  next: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  restart: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.5 L9 8 L4.5 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3.5 V12.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`};
function update(){
  renderText();
  const D = L(), next = document.getElementById("next");
  const restart = phase === "esito" && isProva() && provaEnded;
  next.innerHTML = `<span>${restart ? D.prova.next_new : D.next[phase]}</span>${phase === "roll" ? "" : NEXT_ICON[restart ? "restart" : "next"]}`;
  next.disabled = busy || phase === "roll";
  // risultato
  if (row.children.length === 3 && phase !== "roll") {
    const v = val(mid());
    result.innerHTML = isProva()
      ? t(D.prova.result, {v: `<b>${v}</b>`, side: D[side_of(v)], action: D.prova.action[side_of(v)]})
      : `${t(D.result, {v: `<b>${v}</b>`, side: D[side_of(v)]})}${phase === "esito" ? ` · ${D.formula[v]}` : ""}`;
    [...row.children].forEach((d, i) => d.classList.toggle("mid", i === 1));
  } else { result.textContent = ""; [...row.children].forEach(d => d.classList.remove("mid")); }
  // cosa si può toccare adesso
  grid.querySelectorAll(".tarot").forEach(el => {
    const n = +el.dataset.n;
    const can = !busy && (phase === "sorte" ? !cards[n].h : phase === "kharma" ? unleashCheck(n).ok : false);
    el.classList.toggle("can", can);
    el.classList.toggle("dim", phase === "kharma" && !can && !busy);
  });
  const k = phase === "kharma" && !busy;
  heroDie.classList.toggle("can", k && val(heroDie) !== val(mid()));
  for (const d of row.children) d.classList.toggle("can", k && tieCheck(d).ok);
}
function hintPhase(){
  const h = document.getElementById("hint"), D = L();
  h.classList.remove("warn");
  if (phase === "esito" && isProva()) { const v = val(mid());
    h.textContent = t(provaEnded ? D.prova.hint.end : D.prova.hint.esito, {v, side: D[side_of(v)], action: D.prova.action[side_of(v)], g: prova}); }
  else if (phase === "esito") { const v = val(mid()); h.textContent = t(D.hint.esito, {v, side: D[side_of(v)], formula: D.formula[v]}); }
  else h.textContent = D.hint[phase];
}
async function lock(fn){ if (busy) return; busy = true; update(); try { await fn(); } finally { busy = false; update(); } }

// ---------- azioni
// Nuovo tiro: Tarocchi e grado dell'Eroe restano come sono. Falò: tutto come all'inizio, poi un tiro nuovo.
let rollNo = 0;
async function newTurn(falo, keepNarrator){
  if (busy) return;
  busy = true; phase = "roll";
  if (isProva() && !keepNarrator) fadeNarrator();
  if (falo) {
    cards.forEach(c => { c.h = false; c.back = false; });
    renderCards();
    if (rollNo) isProva() ? sayP("falo", {g: prova}) : say("falo", {});
  }
  if (!heroDie) { heroDie = makeDie(6, "R"); heroSlot.append(heroDie); }
  if (falo) await setDie(heroDie, 6);
  if (row.children.length !== 3) row.replaceChildren(makeDie(1), makeDie(2), makeDie(3));
  update(); hintPhase();
  const vals = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6));
  await Promise.all([...row.children].map((d, i) => rollDie(d, vals[i], i * 90)));
  await new Promise(r => setTimeout(r, 160));
  await sortRow();
  phase = "sorte"; busy = false;
  say("roll", {n: ++rollNo, fila: fila(), v: val(mid())});
  update(); hintPhase();
}

async function tapCard(n){
  const el = grid.querySelector(`.tarot[data-n="${n}"]`);
  if (busy) return;
  if (phase === "esito") { say("closed", {}, true); return; }
  if (phase === "sorte") {
    if (cards[n].h) { nope(el); say("locked", {card: cardName(n)}, true); return; }
    await lock(async () => {
      cards[n].h = true; el.classList.add("h");
      const idx = CARDS[n].die, d = row.children[idx], from = val(d);
      const to = 1 + Math.floor(Math.random() * 6);
      await new Promise(r => setTimeout(r, 250));
      await rollDie(d, to, 0);
      await new Promise(r => setTimeout(r, 140));
      await sortRow([d]);
      say("reroll", {card: cardName(n), which: L().which[idx], from, to, fila: fila(), v: val(mid())});
    });
    hintKeep(); return;
  }
  if (phase === "kharma") {
    const c = unleashCheck(n);
    if (!c.ok) { nope(el); say(c.key, {card: cardName(n), ...c.vars}, true); return; }
    await lock(async () => {
      const name = cardName(n), wasH = cards[n].h, from = val(mid()), m = mid();
      await setDie(m, c.to);
      await sortRow([m]);
      cards[n].h = false; el.classList.remove("h");
      await new Promise(r => setTimeout(r, wasH ? 380 : 0));
      cards[n].back = !cards[n].back; el.classList.toggle("back", cards[n].back);
      await new Promise(r => setTimeout(r, 420));
      say(wasH ? "unleash_h" : "unleash", {card: name, from, to: c.to, other: cardName(n), fila: fila(), v: val(mid())});
    });
  }
}
function hintKeep(){ /* il messaggio dell'ultima azione resta visibile come suggerimento */ }

async function heroAct(kind){
  if (busy) return;
  if (phase === "esito") { say("closed", {}, true); return; }
  if (phase !== "kharma") { nope(heroDie); say("sorte_only", {}, true); return; }
  const h1 = val(heroDie), m1 = val(mid());
  if (h1 === m1) { nope(heroDie); say("equal", {v: h1}, true); return; }
  let h2, m2;
  if (kind === "swap") { h2 = m1; m2 = h1; }
  else { h2 = h1 > m1 ? h1 - 1 : h1 + 1; m2 = m1 > h1 ? m1 - 1 : m1 + 1; }
  await lock(async () => {
    const m = mid();
    await Promise.all([setDie(heroDie, h2), setDie(m, m2)]);
    await sortRow([m]);
    const key = kind === "swap" ? "swap" : Math.abs(h1 - m1) === 1 ? "approach_one" : "approach";
    say(key, {h1, m1, h2, m2, fila: fila(), v: val(mid())});
  });
}
async function tapDie(d){
  if (busy) return;
  if (phase === "esito") { say("closed", {}, true); return; }
  if (phase !== "kharma") { nope(d); say("sorte_only", {}, true); return; }
  const c = tieCheck(d);
  if (!c.ok) { nope(d); say(c.key, c.vars, true); return; }
  const v = val(d);
  await lock(async () => {
    await Promise.all([setDie(d, v + 1), setDie(c.twin, v - 1)]);
    await sortRow([d, c.twin]);
    say("tie", {v, up: v + 1, down: v - 1, fila: fila(), r: val(mid())});
  });
}
async function nextPhase(){
  if (busy) return;
  if (phase === "sorte") { phase = "kharma"; say("to_kharma", {}); update(); hintPhase(); return; }
  if (phase === "kharma") {
    phase = "esito";
    const v = val(mid());
    if (isProva()) {
      sayP("esito", {v, side: L()[side_of(v)], action: L().prova.action[side_of(v)]});
      await lock(() => provaStep(v));
    } else say("esito", {v, side: L()[side_of(v)], formula: L().formula[v]});
    update(); hintPhase();
    return;
  }
  if (phase === "esito") {
    const fresh = isProva() && provaEnded;
    if (fresh) { busy = true; update(); await newProva(); busy = false; }
    newTurn(false, fresh);
  }
}

// ---------- la Prova
function sayP(key, vars){
  const li = document.createElement("li");
  li.textContent = t(L().prova.log[key], vars);
  document.getElementById("log").append(li);
}
// ogni frase del Narratore comincia con la risposta: il grado della Prova e la sua formula ("3: No, ma...")
// dopo "No." e "Sì." la frase ricomincia con la maiuscola, dopo "No, ma..." continua
const line = (g, text) => { const f = L().formula[g];
  return `${g}: ${f} ${f.endsWith("...") ? text : text[0].toUpperCase() + text.slice(1)}`; };
function narrate(text, evt){
  const P = L().prova;
  document.getElementById("nar-line").textContent = text;
  document.getElementById("nar-evt").textContent = evt || "";
  document.getElementById("nar-note").textContent = evt ? P.evt_note : "";
  const box = document.getElementById("narrator");
  clearTimeout(thinkTimer);
  box.classList.remove("pop", "faded", "thinking"); void box.offsetWidth; box.classList.add("pop");
}
// a ogni tiro nuovo la frase precedente sfuma: adesso conta il tiro, non il racconto
// la frase sfuma, poi al suo posto compaiono dei puntini: il Narratore aspetta l'esito, pensandoci
let thinkTimer = 0;
function fadeNarrator(){
  const box = document.getElementById("narrator");
  box.classList.add("faded");
  clearTimeout(thinkTimer);
  thinkTimer = setTimeout(() => {
    if (!box.classList.contains("faded")) return;
    document.getElementById("nar-line").textContent = L().prova.thinking;
    box.classList.add("thinking");
  }, 500);
}
function ensureProvaDie(){
  if (provaDie) return;
  provaDie = makeDie(prova, "B");
  provaDie.classList.add("fixed");
  provaDie.removeAttribute("tabindex"); provaDie.setAttribute("role", "img");
  document.getElementById("prova-slot").append(provaDie);
}
// dopo ogni Esito: un passo, sempre di 1; a 1 o a 6 il Narratore dice "Basta così"
async function provaStep(v){
  const P = L().prova, from = prova, up = v >= 4;
  prova = Math.min(6, Math.max(1, prova + (up ? 1 : -1)));
  provaEnded = prova === 1 || prova === 6;
  await setDie(provaDie, prova);
  const evt = pickEvt(v);
  narrate(line(prova, P.say[up ? "up" : "down"][prova]), evt);
  sayP(up ? "up" : "down", {from, to: prova});
  if (evt) sayP("evt", {evt});
  if (provaEnded) sayP(prova === 6 ? "won" : "lost", {});
}
// ogni Eventualità ha più frasi, usate a rotazione: valgono a qualsiasi grado della Prova
const evtNext = {};
function pickEvt(v){
  const list = L().prova.evt[v];
  if (!list) return "";
  const i = evtNext[v] = ((evtNext[v] ?? Math.floor(Math.random() * list.length)) + 1) % list.length;
  return list[i];
}
async function newProva(){
  prova = PROVA_START; provaEnded = false;
  ensureProvaDie();
  await setDie(provaDie, prova);
  narrate(line(prova, L().prova.say.start), "");
  sayP("start", {g: prova});
}
async function falo(){
  if (busy) return;
  const fresh = isProva() && provaEnded;
  if (fresh) { busy = true; update(); await newProva(); busy = false; }
  newTurn(true, fresh);
}
async function switchMode(m){
  if (busy || m === mode) return;
  busy = true; mode = m;
  history.replaceState(null, "", m === "prova" ? "#prova" : location.pathname + location.search);
  document.getElementById("log").replaceChildren();
  rollNo = 0; phase = "roll";
  cards.forEach(c => { c.h = false; c.back = false; });
  renderCards(); renderText();
  if (heroDie) await setDie(heroDie, 6);
  if (isProva()) await newProva();
  busy = false;
  newTurn(true, true);
}

// ---------- eventi: un tocco, e sul dado dell'Eroe due tocchi veloci per lo scambio
const DOUBLE = 280; let heroPending = null;
grid.addEventListener("click", e => { const c = e.target.closest(".tarot"); if (c) tapCard(+c.dataset.n); });
grid.addEventListener("keydown", e => { const c = e.target.closest(".tarot"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tapCard(+c.dataset.n); } });
row.addEventListener("click", e => { const d = e.target.closest(".die"); if (d) tapDie(d); });
row.addEventListener("keydown", e => { const d = e.target.closest(".die"); if (d && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tapDie(d); } });
heroSlot.addEventListener("click", e => {
  if (!e.target.closest(".die")) return;
  if (heroPending) { clearTimeout(heroPending); heroPending = null; heroAct("swap"); return; }
  heroPending = setTimeout(() => { heroPending = null; heroAct("approach"); }, DOUBLE);
});
heroSlot.addEventListener("keydown", e => {
  if (e.target.closest(".die") && e.key === "Enter") { e.preventDefault(); heroAct(e.shiftKey ? "swap" : "approach"); }
});
document.getElementById("next").onclick = nextPhase;
document.getElementById("again").onclick = falo;
document.getElementById("tabs").addEventListener("click", e => { const b = e.target.closest(".tab"); if (b) switchMode(b.dataset.mode); });
// la barra delle fasi si ferma sotto la barra del sito
{ const tb = document.querySelector(".topbar"), sb = document.querySelector(".sandbox");
  if (tb && sb) sb.style.setProperty("--bar-top", `${tb.offsetHeight}px`); }
renderText();
(async () => { if (isProva()) await newProva(); newTurn(true, true); })();
})();
