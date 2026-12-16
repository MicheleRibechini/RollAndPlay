// JavaScript comune del sito Roll&Play. I testi stanno in window.RNP, scritto dalla build.
(function(){
  "use strict";
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
  const RNP = window.RNP || {};

  // ---------- tendine della barra (tema e lingua): si aprono al clic e, con il mouse, al passaggio
  function dropdown(pick, btn, menu, onOpen) {
    let closeT = null, byHover = false;
    const open = () => { clearTimeout(closeT); menu.hidden = false; btn.setAttribute("aria-expanded", "true"); pick.classList.add("is-open"); if (onOpen) onOpen(); };
    const close = () => { byHover = false; menu.hidden = true; btn.setAttribute("aria-expanded", "false"); pick.classList.remove("is-open"); };
    // il clic dopo un'apertura al passaggio del mouse la lascia aperta invece di richiuderla
    btn.addEventListener("click", e => {
      e.stopPropagation();
      if (menu.hidden) open(); else if (byHover) byHover = false; else close();
    });
    const hover = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
    pick.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse" && hover()) { if (menu.hidden) byHover = true; open(); }
    });
    pick.addEventListener("pointerleave", e => {
      if (e.pointerType !== "mouse" || !hover()) return;
      clearTimeout(closeT); closeT = setTimeout(close, 220);
    });
    document.addEventListener("click", e => { if (!pick.contains(e.target)) close(); });
    document.addEventListener("keydown", e => {
      if (menu.hidden) return;
      if (e.key === "Escape") { close(); btn.focus(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        // si scorre tra le voci visibili e attive della tendina
        const items = $$("button,a", menu).filter(i => i.offsetParent !== null && !i.disabled);
        if (!items.length) return;
        e.preventDefault();
        const k = items.indexOf(document.activeElement), n = items.length;
        items[(k < 0 ? 0 : k + (e.key === "ArrowDown" ? 1 : n - 1)) % n].focus();
      }
    });
    return { open, close };
  }

  // ---------- tema: Automatico, Chiaro, Scuro; sotto Chiaro e Scuro i temi di quel modo (RNP-SITE, Temi)
  // Il tema si applica già in testa alla pagina (window.RNPTheme, scritto dalla build); qui il menu.
  // La scelta vale su tutto il sito: in localStorage l'id del tema, "light"/"dark" per Della pagina, niente per Automatico.
  const THEME_KEY = "rnp-theme";
  const root = document.documentElement;
  const pick = $(".theme-pick");
  if (pick && window.RNPTheme) {
    const btn = $(".theme-toggle", pick), menu = $(".theme-menu", pick);
    const modes = $$(".theme-mode", menu), panels = $$(".theme-panel", menu), chips = $$("[data-theme-id]", menu);
    // il modo mostrato: quello della scelta salvata; Chiaro e Scuro cambiano solo la vista, non il tema
    const chosenMode = () => { const c = root.dataset.choice || ""; return c ? (c === "light" || c === "dark" ? c : root.dataset.theme) : ""; };
    const show = mode => {
      modes.forEach(m => m.setAttribute("aria-pressed", String(m.dataset.mode === mode)));
      panels.forEach(p => { p.hidden = p.dataset.mode !== mode; });
    };
    const mark = () => chips.forEach(i => i.setAttribute("aria-checked", String(i.dataset.themeId === (root.dataset.choice || ""))));
    const save = id => { try { id ? localStorage.setItem(THEME_KEY, id) : localStorage.removeItem(THEME_KEY); } catch(e){} };
    const dd = dropdown(pick, btn, menu, () => { show(chosenMode()); mark(); });
    modes.forEach(m => m.addEventListener("click", e => {
      e.stopPropagation();
      show(m.dataset.mode);
      if (!m.dataset.mode) { save(null); window.RNPTheme.apply(null); mark(); }   // Automatico si applica subito
    }));
    chips.forEach(i => i.addEventListener("click", () => {
      save(i.dataset.themeId);
      window.RNPTheme.apply(i.dataset.themeId);
      mark(); dd.close(); btn.focus();
    }));
    // Automatico segue il sistema anche a pagina aperta
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (!root.dataset.choice) window.RNPTheme.apply(null);
    });
  }

  // ---------- lingua: le lingue attive portano alla stessa pagina nell'altra lingua, quelle in arrivo sono spente (RNP-SITE, Lingue)
  const lpick = $(".lang-pick");
  if (lpick) dropdown(lpick, $(".lang-toggle", lpick), $(".lang-menu", lpick));

  // ---------- sezioni a fisarmonica: aprendone una si chiudono le altre
  $$("details.top").forEach(d => d.addEventListener("toggle", () => {
    if (d.open) $$("details.top").forEach(o => { if (o !== d) o.open = false; });
  }));
  // un indirizzo con #sezione apre la sezione e le sue genitrici
  function openHash(){
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (!el) return;
    for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
    el.scrollIntoView();
  }
  addEventListener("hashchange", openHash);
  // un link interno riapre la sezione anche se l'indirizzo non cambia
  $$("a[href^='#']").forEach(a => a.addEventListener("click", () => {
    if (location.hash === a.hash) openHash();
  }));
  openHash();

  // ---------- menu ☰ da telefono: i link della barra in una lista verticale, sotto la barra (RNP-SITE, Principi)
  const topbar = $(".topbar"), navToggle = $(".nav-toggle");
  const menuOpen = () => topbar && topbar.classList.contains("menu-open");
  function setNav(open){
    if (!topbar || !navToggle) return;
    topbar.style.setProperty("--tb-h", topbar.getBoundingClientRect().bottom + "px");
    topbar.classList.toggle("menu-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
  }
  if (navToggle) {
    navToggle.addEventListener("click", e => { e.stopPropagation(); setNav(!menuOpen()); });
    // un link scelto chiude la lista; la freccia di un capitolo apre le sue sottosezioni senza chiuderla
    $(".topbar .links").addEventListener("click", e => { if (e.target.closest("a")) setNav(false); });
    document.addEventListener("click", e => { if (menuOpen() && !topbar.contains(e.target)) setNav(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && menuOpen()) { setNav(false); navToggle.focus(); } });
    addEventListener("resize", () => { if (menuOpen() && getComputedStyle(navToggle).display === "none") setNav(false); });
  }

  // ---------- menu a tendina della barra in alto: sottosezioni di un capitolo
  // La freccia apre e chiude il menu; su schermo largo con il mouse si apre anche al passaggio.
  // Il menu è fisso sotto la barra, così la fila di link che scorre in orizzontale non lo taglia.
  const hoverDevice = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  let openItem = null, closeTimer = null;
  function placeMenu(item){
    const menu = $(".nav-menu", item), bar = item.closest(".topbar").getBoundingClientRect();
    menu.hidden = false;
    menu.style.top = bar.bottom + "px";
    const left = item.getBoundingClientRect().left;
    menu.style.left = Math.max(8, Math.min(left, innerWidth - menu.offsetWidth - 8)) + "px";
  }
  function openMenu(item){
    clearTimeout(closeTimer);
    if (openItem && openItem !== item) closeMenu(openItem);
    placeMenu(item);
    item.classList.add("is-open");
    $(".nav-caret", item).setAttribute("aria-expanded", "true");
    openItem = item;
  }
  function closeMenu(item = openItem){
    if (!item) return;
    $(".nav-menu", item).hidden = true;
    item.classList.remove("is-open");
    $(".nav-caret", item).setAttribute("aria-expanded", "false");
    if (openItem === item) openItem = null;
  }
  $$(".nav-item").forEach(item => {
    $(".nav-caret", item).addEventListener("click", e => {
      e.stopPropagation();
      openItem === item ? closeMenu(item) : openMenu(item);
    });
    item.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && hoverDevice()) openMenu(item); });
    item.addEventListener("pointerleave", e => {
      if (e.pointerType !== "mouse" || !hoverDevice()) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => closeMenu(item), 220);
    });
    item.addEventListener("focusout", e => { if (e.relatedTarget && !item.contains(e.relatedTarget)) closeMenu(item); });
    $(".nav-menu", item).addEventListener("click", e => { if (e.target.closest("a")) closeMenu(item); });
  });
  document.addEventListener("click", e => { if (openItem && !openItem.contains(e.target)) closeMenu(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && openItem) { const c = $(".nav-caret", openItem); closeMenu(); c.focus(); }
  });
  addEventListener("resize", () => { if (!menuOpen()) closeMenu(); });
  // la fila di link che scorre di lato chiude il menu; nella lista verticale da telefono no
  $$(".topbar .links").forEach(l => l.addEventListener("scroll", () => { if (!menuOpen()) closeMenu(); }, {passive: true}));

  // ---------- email dei contatti: l'indirizzo arriva codificato e si compone qui
  $$(".js-mail").forEach(a => {
    try {
      const bytes = Uint8Array.from(atob(a.dataset.m), c => c.charCodeAt(0));
      const addr = Array.from(new TextDecoder().decode(bytes)).reverse().join("");
      a.href = "mailto:" + addr;
      a.textContent = addr;
    } catch(e){}
  });

  // ---------- carosello dei setting: frecce attive solo se c'è da scorrere
  $$(".carousel").forEach(c => {
    const track = $(".carousel-track", c), prev = $(".prev", c), next = $(".next", c);
    const step = () => { const k = track.firstElementChild; return k ? k.getBoundingClientRect().width + 16 : track.clientWidth; };
    function update(){
      const max = track.scrollWidth - track.clientWidth;
      c.classList.toggle("no-scroll", max <= 1);
      prev.disabled = track.scrollLeft <= 1;
      next.disabled = track.scrollLeft >= max - 1;
    }
    prev.addEventListener("click", () => track.scrollBy({left: -step(), behavior: "smooth"}));
    next.addEventListener("click", () => track.scrollBy({left: step(), behavior: "smooth"}));
    track.addEventListener("scroll", update, {passive: true});
    addEventListener("resize", update);
    const sec = c.closest("details");
    if (sec) sec.addEventListener("toggle", update);
    update();
  });

  // ---------- creazione interattiva
  // Una pagina può avere più creazioni (Eroe e Squadra), ognuna nella sua sezione [data-creation].
  const CS = RNP.creations || [];
  if (!CS.length) return;
  const UI = RNP.ui;
  const all = {};

  function makeCreation(C){
    const box = document.querySelector(`[data-creation="${C.id}"]`);
    if (!box) return null;
    const META = C.meta, LABELS = C.labels;
    const rn = cat => `${C.id}-${cat}`;
    const q = s => $(s, box), qq = s => $$(s, box);

    function load(){ try { return JSON.parse(localStorage.getItem(C.key)) || {}; } catch(e){ return {}; } }

    // Obiettivi: una riga per Obiettivo; le schede salvate prima avevano un solo campo "goal"
    const goalsOf = st => (st.goals || (st.goal ? [st.goal] : [])).map(g => (g || "").trim()).filter(Boolean);
    const goalBox = q(".goals");
    const goalTpl = goalBox && $(".goal-row", goalBox).cloneNode(true);
    function goalRows(){ return goalBox ? $$(".goal-row", goalBox) : []; }
    function addGoal(value){
      const row = goalTpl.cloneNode(true), inp = $("input", row);
      inp.removeAttribute("id"); inp.value = value || "";
      $(".goal-add", goalBox).before(row);
      return inp;
    }
    function setGoals(list){
      if (!goalBox) return;
      goalRows().forEach(r => r.remove());
      (list.length ? list : [""]).forEach((g, i) => {
        const inp = addGoal(g);
        if (i === 0) inp.id = $("input", goalTpl).id;   // il primo resta collegato all'etichetta
      });
    }
    function save(st){ try { localStorage.setItem(C.key, JSON.stringify(st)); } catch(e){} }

    // le selezioni attive di una scelta: escluse quelle dentro una forma non scelta
    function activeSelects(opt, cat){
      return $$(`select[data-sub="${cat}"]`, opt).filter(s => {
        const f = s.closest(".form-opt");
        return !f || f.querySelector("input[type=radio]").checked;
      });
    }

    function readState(){
      const st = {v: 2, picks: {}};
      qq("[data-field]").forEach(el => st[el.dataset.field] = el.value);
      st.goals = goalRows().map(r => $("input", r).value);
      META.forEach(m => {
        if (!m.type) return;
        const r = q(`input[name="${rn(m.key)}"]:checked`);
        if (!r) return;
        const opt = r.closest(".option");
        const e = {code: r.value, sub: {}, other: {}};
        const f = $(`input[name="${rn(m.key)}-form"]:checked`, opt);
        if (f) e.form = f.value;
        activeSelects(opt, m.key).forEach(s => {
          const k = s.dataset.key;
          if (s.value === "__other") {
            const o = $(`input[data-other="${m.key}"][data-key="${k}"]`, opt);
            if (o && o.value) e.other[k] = o.value;
          } else if (s.value) e.sub[k] = s.value;
        });
        st.picks[m.key] = e;
      });
      return st;
    }

    function isEmpty(st){
      return !st || (!(st.name || "").trim() && !goalsOf(st).length && !Object.keys(st.picks || {}).length);
    }

    function labelOf(cat, e){
      if (!e) return "";
      const opt = q(`input[name="${rn(cat)}"][value="${e.code}"]`)?.closest(".option");
      const subLabel = k => {
        const s = opt && $(`select[data-sub="${cat}"][data-key="${k}"]`, opt);
        return s ? (LABELS[`${s.dataset.ns}/${e.sub[k]}`] || e.sub[k]) : e.sub[k];
      };
      const extras = Object.keys(e.sub || {}).map(subLabel).concat(Object.values(e.other || {}));
      if (e.form) {
        const t = LABELS[`${cat}/${e.code}/${e.form}`] || e.form;
        return extras.length ? `${t} · ${extras.join(", ")}` : t;
      }
      const base = LABELS[`${cat}/${e.code}`] || e.code;
      const plain = base.replace(/\s*\(.*\)$/, "");
      return extras.length ? `${plain} (${extras.join(", ")})` : base;
    }

    // una scelta senza la sua forma o senza il suo parametro è da completare (RNP-SITE, Creazione)
    function incomplete(m, st){
      const e = (st.picks || {})[m.key]; if (!m.type || !e) return false;
      const opt = q(`input[name="${rn(m.key)}"][value="${e.code}"]`)?.closest(".option"); if (!opt) return false;
      if ($(".form-opt", opt) && !e.form) return true;
      return activeSelects(opt, m.key).some(s => !(e.sub || {})[s.dataset.key] && !(e.other || {})[s.dataset.key]);
    }
    // una Dote che non può avere come parametro la propria scelta (Apprentice: una Vocazione che non è la tua)
    function notOwn(){
      (C.not_own || []).forEach(code => {
        const opt = q(`input[name^="${C.id}-"][value="${code}"]`)?.closest(".option"); if (!opt) return;
        $$("select[data-sub]", opt).forEach(s => {
          const own = q(`input[name="${rn(s.dataset.ns)}"]:checked`)?.value;
          [...s.options].forEach(o => {
            const mine = !!own && o.value === own;
            o.disabled = mine;
            o.textContent = (o.dataset.t ??= o.textContent) + (mine ? ` (${UI.not_own})` : "");
          });
          if (own && s.value === own) s.value = "";
        });
      });
    }

    function valueOf(m, st){
      if (m.type) return labelOf(m.key, (st.picks || {})[m.key]);
      return m.key === "goal" ? goalsOf(st).join("\n") : (st[m.key] || "");
    }

    // righe della scheda: quelle della creazione, più gli Eroi nella scheda della Squadra
    function rows(st){
      const r = META.map(m => ({label: m.label, type: m.type, value: valueOf(m, st), todo: incomplete(m, st)}));
      if (C.kind === "squad" && all.hero) r.splice(2, 0, {label: UI.squad_heroes, type: "", value: all.hero.heroNames().join(", ")});
      return r;
    }

    function renderSheet(st){
      const dl = q(".sheet-list"); if (!dl) return;
      dl.innerHTML = "";
      rows(st).forEach(row => {
        const dt = document.createElement("dt");
        dt.textContent = row.label;
        if (row.type) { const sm = document.createElement("small"); sm.textContent = row.type; dt.append(sm); }
        const dd = document.createElement("dd");
        dd.textContent = row.value ? row.value + (row.todo ? ` · ${UI.to_complete}` : "") : UI.to_choose;
        if (!row.value) dd.className = "empty";
        else if (row.todo) dd.className = "todo";
        dl.append(dt, dd);
      });
    }

    function clearForm(){
      qq(".top-body input[type=radio]").forEach(r => r.checked = false);
      qq("select[data-sub]").forEach(s => s.value = "");
      qq("[data-field],[data-other]").forEach(i => i.value = "");
      setGoals([]);
    }

    function apply(st){
      clearForm();
      if (!st || st.v !== 2) return;
      qq("[data-field]").forEach(el => { if (st[el.dataset.field]) el.value = st[el.dataset.field]; });
      setGoals(goalsOf(st));
      META.forEach(m => {
        const e = st.picks && st.picks[m.key]; if (!m.type || !e) return;
        const r = q(`input[name="${rn(m.key)}"][value="${e.code}"]`); if (!r || r.disabled) return;
        r.checked = true;
        const opt = r.closest(".option");
        if (e.form) { const f = $(`input[name="${rn(m.key)}-form"][value="${e.form}"]`, opt); if (f) f.checked = true; }
        $$(`select[data-sub="${m.key}"]`, opt).forEach(s => {
          const k = s.dataset.key;
          if (e.sub && e.sub[k] && [...s.options].some(o => o.value === e.sub[k])) s.value = e.sub[k];
          else if (e.other && e.other[k]) {
            s.value = "__other";
            const o = $(`input[data-other="${m.key}"][data-key="${k}"]`, opt); if (o) o.value = e.other[k];
          }
        });
      });
    }

    function update(){
      qq("select[data-sub]").forEach(s => {
        const o = $(`input[data-other="${s.dataset.sub}"][data-key="${s.dataset.key}"]`, s.closest(".subchoice"));
        if (o) o.hidden = s.value !== "__other";
      });
      notOwn();
      const st = readState(); save(st); renderSheet(st);
      if (C.kind === "hero") { renderSaved(); all.squad && all.squad.refresh(); }
    }

    // ---------- altri Eroi: salvati nel browser, uno si modifica alla volta (solo per l'Eroe)
    function loadList(){ try { return JSON.parse(localStorage.getItem(C.list_key)) || []; } catch(e){ return []; } }
    function saveList(l){ try { localStorage.setItem(C.list_key, JSON.stringify(l)); } catch(e){} }
    const nameOf = st => (st.name || "").trim() || UI.unnamed_hero;
    const summary = st => META.filter(m => m.type).slice(0, 3).map(m => valueOf(m, st)).filter(Boolean).join(" · ");

    function heroNames(){
      const cur = readState();
      return loadList().map(nameOf).concat(isEmpty(cur) ? [] : [nameOf(cur)]);
    }

    function renderSaved(){
      const sec = q(".saved-heroes"); if (!sec) return;
      const ul = $(".saved-list", sec), list = loadList();
      ul.innerHTML = "";
      list.forEach((st, i) => {
        const li = document.createElement("li");
        const txt = document.createElement("div");
        const b = document.createElement("strong"); b.textContent = nameOf(st);
        const sm = document.createElement("small"); sm.textContent = summary(st);
        txt.append(b, sm);
        const open = document.createElement("button"); open.type = "button"; open.textContent = UI.open_hero;
        open.addEventListener("click", () => {
          // l'Eroe aperto prende il posto di quello in modifica, che torna nell'elenco
          const l = loadList(), cur = readState(), pick = l.splice(i, 1)[0];
          if (!isEmpty(cur)) l.push(cur);
          saveList(l); apply(pick); update(); msg("");
        });
        const del = document.createElement("button"); del.type = "button"; del.className = "ghost"; del.textContent = UI.delete_hero;
        del.addEventListener("click", () => sure(del, () => { const l = loadList(); l.splice(i, 1); saveList(l); update(); }));
        li.append(txt, open, del);
        ul.append(li);
      });
      sec.hidden = !list.length;
    }

    // il messaggio sotto la scheda resta qualche secondo, poi se ne va
    let msgTimer = null;
    const msg = t => { const m = q(".sheet-msg"); if (!m) return; m.textContent = t; clearTimeout(msgTimer); if (t) msgTimer = setTimeout(() => { m.textContent = ""; }, 4000); };
    // Elimina e Azzera chiedono conferma: il primo tocco cambia il testo del pulsante, il secondo agisce
    function sure(b, fn){
      if (b.dataset.armed) { clearTimeout(+b.dataset.armed); delete b.dataset.armed; b.textContent = b.dataset.t; fn(); return; }
      b.dataset.t = b.textContent; b.textContent = UI.confirm_again;
      b.dataset.armed = setTimeout(() => { delete b.dataset.armed; b.textContent = b.dataset.t; }, 3000);
    }

    q(".copy-sheet")?.addEventListener("click", async () => {
      const txt = rows(readState()).map(r => `${r.label}${r.type ? " (" + r.type + ")" : ""}: ${(r.value || "-").replace(/\n/g, "; ")}`).join("\n");
      try { await navigator.clipboard.writeText(txt); msg(UI.sheet_copied); }
      catch(e){ msg(UI.sheet_copy_failed); }
    });
    goalBox?.addEventListener("click", e => {
      if (e.target.closest(".goal-add")) { addGoal("").focus(); update(); }
      const del = e.target.closest(".goal-del");
      if (del) {
        const row = del.closest(".goal-row");
        if (goalRows().length > 1) row.remove(); else $("input", row).value = "";
        update();
      }
    });
    q(".reset-sheet")?.addEventListener("click", e => sure(e.currentTarget, () => { clearForm(); msg(""); update(); }));
    q(".new-hero")?.addEventListener("click", () => {
      const cur = readState();
      if (isEmpty(cur)) { msg(UI.sheet_empty); return; }
      const l = loadList(); l.push(cur); saveList(l);
      // la pagina resta dov'è: la conferma si vede sotto il pulsante
      clearForm(); update(); msg(UI.hero_saved);
    });

    return {kind: C.kind, box, update, heroNames, refresh(){ renderSheet(readState()); },
            init(){ apply(load()); update(); }};
  }

  CS.forEach(C => { const c = makeCreation(C); if (c) all[C.kind] = c; });
  const ofBox = el => { const b = el.closest("[data-creation]"); return b && all[CS.find(C => C.id === b.dataset.creation)?.kind]; };

  // clic su tutta la scheda dell'opzione per sceglierla, di nuovo per toglierla
  let pressed = null;
  function radioFor(target){
    if (target.closest("select, textarea, input[type=text], option, button")) return null;
    const form = target.closest(".form-opt");
    if (form) return form.querySelector("input[type=radio]");
    if (target.closest(".subchoice")) return null;
    const opt = target.closest(".option");
    return opt ? opt.querySelector(".option-head input[type=radio]") : null;
  }
  function remember(e){ const r = radioFor(e.target); pressed = r ? {r, was: r.checked} : null; }
  document.addEventListener("pointerdown", remember, true);
  document.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") remember(e); }, true);
  document.addEventListener("click", e => {
    const r = radioFor(e.target);
    if (!r || r.disabled) return;
    const was = pressed && pressed.r === r ? pressed.was : r.checked && e.target !== r;
    pressed = null;
    r.checked = !was;
    if (!r.checked && !r.name.endsWith("-form")) {
      r.closest(".option").querySelectorAll(".form-opt input[type=radio]").forEach(f => f.checked = false);
    }
    ofBox(r)?.update();
  });
  document.addEventListener("change", e => { if (e.target.matches("select[data-sub]")) ofBox(e.target)?.update(); });
  document.addEventListener("input", e => { if (e.target.matches("[data-field],[data-other],[data-goal]")) ofBox(e.target)?.update(); });

  // prima l'Eroe, così la scheda della Squadra trova già i nomi
  ["hero", "squad"].forEach(k => all[k] && all[k].init());
})();
