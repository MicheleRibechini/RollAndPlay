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
