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
