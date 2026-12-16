/* ============================================================
   FUORI GIRI BIKERS · fgb-cockpit-pro.js
   Modulo PRO isolato per il Digital Cockpit (index.html).
   Aggiunge: motore audio sintetizzato (Web Audio API),
   toggle audio in topbar, suoni mappa/settori, modalità
   "Sgasata / Rev-Limiter" sul contagiri, widget "Briefing &
   Checklist Pre-Giro" nella Home.
   Zero dipendenze esterne · zero file MP3 · zero modifiche
   a index.html o app.js.
   ============================================================ */
(function () {
  "use strict";

  // ------------------------------------------------------------
  // COSTANTI / PERSISTENZA
  // ------------------------------------------------------------
  const LS_AUDIO = "fgb_pro_audio_enabled";
  const LS_CHECKLIST = "fgb_pro_checklist_state";

  let audioEnabled = (localStorage.getItem(LS_AUDIO) !== "false"); // default ON
  let audioCtx = null;

  // ------------------------------------------------------------
  // MOTORE AUDIO (Web Audio API)
  // ------------------------------------------------------------
  function ensureAudio() {
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  // Suono cambio mappa — timbro diverso per ogni mappa
  function playMapSound(map) {
    if (!audioEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const CFG = {
      ROAD:  { base: 210,  sweep: 420,  dur: 0.20, type: "sawtooth", gain: 0.07, q: 6 },
      SPORT: { base: 300,  sweep: 620,  dur: 0.16, type: "square",   gain: 0.06, q: 4 },
      RACE:  { base: 420,  sweep: 920,  dur: 0.12, type: "sawtooth", gain: 0.08, q: 8 },
      "46":  { base: 520,  sweep: 1040, dur: 0.22, type: "triangle", gain: 0.07, q: 3 },
    };
    const c = CFG[map] || CFG.ROAD;

    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = c.type;
    osc.frequency.setValueAtTime(c.base, now);
    osc.frequency.exponentialRampToValueAtTime(c.sweep, now + c.dur);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(c.sweep * 2.2, now);
    filt.frequency.exponentialRampToValueAtTime(c.base * 1.4, now + c.dur);
    filt.Q.value = c.q;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(c.gain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + c.dur + 0.02);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + c.dur + 0.05);
  }

  // Bip telemetrico settore
  function playSectorBeep() {
    if (!audioEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.07);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.14);
  }

  // ------------------------------------------------------------
  // REV LIMITER (sgasata) — rombo + scoppiettii
  // ------------------------------------------------------------
  let revState = null;

  function startRev() {
    if (!audioEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    if (revState) return; // già in corso

    const now = ctx.currentTime;

    // Drone motore
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const master = ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(55, now);
    osc1.frequency.linearRampToValueAtTime(180, now + 0.45);

    osc2.type = "square";
    osc2.frequency.setValueAtTime(28, now);
    osc2.frequency.linearRampToValueAtTime(90, now + 0.45);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(700, now);
    filt.frequency.linearRampToValueAtTime(2400, now + 0.55);
    filt.Q.value = 5;

    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.12, now + 0.06);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(master);
    master.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);

    // Scoppiettii a limitatore
    const popTimer = setInterval(function () {
      if (!audioCtx || !revState) return;
      try {
        const t = audioCtx.currentTime;
        const pop = audioCtx.createOscillator();
        const pg = audioCtx.createGain();
        pop.type = "square";
        pop.frequency.setValueAtTime(70 + Math.random() * 55, t);
        pg.gain.setValueAtTime(0.09, t);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
        pop.connect(pg);
        pg.connect(audioCtx.destination);
        pop.start(t);
        pop.stop(t + 0.05);
      } catch (e) {}
    }, 95);

    revState = { ctx: ctx, osc1: osc1, osc2: osc2, master: master, popTimer: popTimer };
  }

  function stopRev() {
    if (!revState) return;
    try {
      const ctx = revState.ctx;
      const now = ctx.currentTime;
      revState.master.gain.cancelScheduledValues(now);
      revState.master.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      revState.osc1.stop(now + 0.2);
      revState.osc2.stop(now + 0.2);
    } catch (e) {}
    if (revState.popTimer) {
      clearInterval(revState.popTimer);
    }
    revState = null;
  }

  // ------------------------------------------------------------
  // TOGGLE AUDIO in .topbar-controls
  // ------------------------------------------------------------
  function injectAudioToggle() {
    const controls = document.querySelector(".topbar-controls");
    if (!controls) return;
    if (document.getElementById("fgbProAudioBtn")) return;

    const btn = document.createElement("button");
    btn.id = "fgbProAudioBtn";
    btn.type = "button";
    btn.className = "fgb-pro-audio-btn";
    btn.setAttribute("aria-label", "Attiva o disattiva audio cockpit");
    btn.title = "Audio cockpit";
    btn.textContent = audioEnabled ? "🔊" : "🔇";

    btn.addEventListener("click", function () {
      audioEnabled = !audioEnabled;
      localStorage.setItem(LS_AUDIO, audioEnabled ? "true" : "false");
      btn.textContent = audioEnabled ? "🔊" : "🔇";
      if (audioEnabled) {
        // Sblocca il contesto audio al primo gesto utile
        ensureAudio();
        // Piccola conferma sonora
        playSectorBeep();
      } else {
        stopRev();
      }
    });

    controls.appendChild(btn);
  }

  // ------------------------------------------------------------
  // SUONI MAPPA (delegation — funziona anche se app.js ricrea i bottoni)
  // ------------------------------------------------------------
  function attachMapSounds() {
    document.addEventListener(
      "click",
      function (e) {
        const btn = e.target.closest(".map-btn");
        if (!btn) return;
        let map = btn.getAttribute("data-map-btn");
        if (!map && btn.id === "btnVr46") map = "46";
        if (!map) map = "ROAD";
        playMapSound(map);
      },
      { passive: true }
    );
  }

  // ------------------------------------------------------------
  // SUONI SETTORI CONTAGIRI (delegation)
  // ------------------------------------------------------------
  function attachSectorSounds() {
    document.addEventListener(
      "click",
      function (e) {
        const wedge = e.target.closest(".sector-wedge");
        if (!wedge) return;
        playSectorBeep();
      },
      { passive: true }
    );
  }

  // ------------------------------------------------------------
  // REV LIMITER — pressione prolungata sul contagiri
  // ------------------------------------------------------------
  function attachRevLimiter() {
    const tach = document.getElementById("tachometerHud");
    if (!tach) return;
    if (tach.dataset.fgbProRev === "1") return;
    tach.dataset.fgbProRev = "1";

    let holdTimer = null;
    let isHolding = false;

    // Esclude bersagli interattivi specifici
    function isRevTarget(e) {
      if (!e.target || !e.target.closest) return false;
      if (e.target.closest(".sector-wedge")) return false;
      if (e.target.closest(".sector-label")) return false;
      if (e.target.closest(".quick-fab-anchor")) return false;
      if (e.target.closest(".quick-menu")) return false;
      if (e.target.closest(".quick-item")) return false;
      return true;
    }

    function enterRev() {
      if (isHolding) return;
      isHolding = true;
      tach.classList.add("rev-limiter");
      startRev();

      // Feedback visivo: RPM/gear fittizi durante la sgasata
      const rpmEl = document.getElementById("rpmNumberDisplay");
      const gearEl = document.getElementById("gearNumberDisplay");
      if (rpmEl && !rpmEl.dataset.fgbProOrig) {
        rpmEl.dataset.fgbProOrig = rpmEl.textContent;
        rpmEl.textContent = "12.800 RPM";
      }
      if (gearEl && !gearEl.dataset.fgbProOrig) {
        gearEl.dataset.fgbProOrig = gearEl.textContent;
      }
    }

    function exitRev() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (!isHolding) return;
      isHolding = false;
      tach.classList.remove("rev-limiter");
      stopRev();

      const rpmEl = document.getElementById("rpmNumberDisplay");
      const gearEl = document.getElementById("gearNumberDisplay");
      if (rpmEl && rpmEl.dataset.fgbProOrig) {
        rpmEl.textContent = rpmEl.dataset.fgbProOrig;
        delete rpmEl.dataset.fgbProOrig;
      }
      if (gearEl && gearEl.dataset.fgbProOrig) {
        gearEl.textContent = gearEl.dataset.fgbProOrig;
        delete gearEl.dataset.fgbProOrig;
      }
    }

    function onDown(e) {
      if (!isRevTarget(e)) return;
      // 220ms di attesa per distinguere tap rapido da pressione
      holdTimer = setTimeout(enterRev, 220);
    }

    function onUp() {
      exitRev();
    }

    // pointerdown è supportato su iOS/Android moderni + desktop
    tach.addEventListener("pointerdown", onDown, { passive: true });
    tach.addEventListener("pointerup", onUp, { passive: true });
    tach.addEventListener("pointercancel", onUp, { passive: true });
    tach.addEventListener("pointerleave", onUp, { passive: true });

    // Evita il menu contestuale del long-press su mobile durante la sgasata
    tach.addEventListener(
      "contextmenu",
      function (e) {
        if (isHolding) e.preventDefault();
      },
      { passive: false }
    );
  }

  // ------------------------------------------------------------
  // CHECKLIST PRE-GIRO (widget in Home)
  // ------------------------------------------------------------
  const CHECK_ITEMS = [
    { id: "gomme",     label: "Pressione gomme verificata",     icon: "🛞" },
    { id: "catena",    label: "Catena lubrificata",             icon: "⛓️" },
    { id: "benzina",   label: "Pieno benzina",                  icon: "⛽" },
    { id: "documenti", label: "Documenti & Patente",            icon: "📄" },
    { id: "protezioni",label: "Protezioni / Paraschiena",       icon: "🦺" },
  ];

  function loadChecklist() {
    try {
      return JSON.parse(localStorage.getItem(LS_CHECKLIST) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function saveChecklist(state) {
    try {
      localStorage.setItem(LS_CHECKLIST, JSON.stringify(state));
    } catch (e) {}
  }

  function renderChecklist() {
    const container = document.getElementById("fgbProChecklistCard");
    if (!container) return;

    const state = loadChecklist();
    const checked = CHECK_ITEMS.filter(function (it) { return state[it.id]; }).length;
    const total = CHECK_ITEMS.length;
    const pct = Math.round((checked / total) * 100);

    container.innerHTML =
      '<div class="fgb-pro-checklist-head">' +
        '<div>' +
          '<span class="fgb-pro-checklist-eyebrow">PRE-GIRO</span>' +
          '<h3 class="fgb-pro-checklist-title">Briefing &amp; Checklist Pilota</h3>' +
        '</div>' +
        '<span class="fgb-pro-checklist-badge">' + checked + "/" + total + "</span>" +
      "</div>" +
      '<div class="fgb-pro-progress-bg">' +
        '<div class="fgb-pro-progress-fill" style="width:' + pct + '%;"></div>' +
      "</div>" +
      '<div class="fgb-pro-checklist-list">' +
        CHECK_ITEMS.map(function (it) {
          const on = !!state[it.id];
          return (
            '<label class="fgb-pro-check-item ' + (on ? "is-checked" : "") + '" data-id="' + it.id + '">' +
              '<input type="checkbox" ' + (on ? "checked" : "") + " />" +
              '<span class="fgb-pro-check-box" aria-hidden="true">' + (on ? "✓" : "") + "</span>" +
              '<span class="fgb-pro-check-icon" aria-hidden="true">' + it.icon + "</span>" +
              '<span class="fgb-pro-check-label">' + it.label + "</span>" +
            "</label>"
          );
        }).join("") +
      "</div>" +
      (pct === 100
        ? '<div class="fgb-pro-checklist-ready">🏁 Tutto pronto, buona strada!</div>'
        : "");

    // Wire up dei checkbox (delegation interna al container)
    container.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener("change", function () {
        const label = cb.closest(".fgb-pro-check-item");
        if (!label) return;
        const id = label.dataset.id;
        const st = loadChecklist();
        st[id] = cb.checked;
        saveChecklist(st);
        renderChecklist();
        if (cb.checked) playSectorBeep();
      });
    });
  }

  function injectChecklist() {
    const page1 = document.getElementById("page-1");
    if (!page1) return;
    if (document.getElementById("fgbProChecklistCard")) return;

    const card = document.createElement("div");
    card.id = "fgbProChecklistCard";
    card.className = "glass-card fgb-pro-checklist-card";

    // Posiziona subito dopo .page-header (in cima alla Home)
    const header = page1.querySelector(".page-header");
    if (header && header.nextSibling) {
      page1.insertBefore(card, header.nextSibling);
    } else {
      page1.insertBefore(card, page1.firstChild);
    }

    renderChecklist();
  }

  // ------------------------------------------------------------
  // STILI SCOPED (id #fgb-pro-styles)
  // ------------------------------------------------------------
  function injectStyles() {
    if (document.getElementById("fgb-pro-styles")) return;

    const style = document.createElement("style");
    style.id = "fgb-pro-styles";
    style.textContent = [
      "/* FGB COCKPIT PRO — Audio toggle */",
      ".fgb-pro-audio-btn {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  width: 36px;",
      "  height: 36px;",
      "  padding: 0;",
      "  border-radius: 50%;",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  background: rgba(4,8,16,0.72);",
      "  color: var(--accent, #00f0ff);",
      "  font-size: 1rem;",
      "  line-height: 1;",
      "  cursor: pointer;",
      "  transition: all 0.2s ease;",
      "  backdrop-filter: blur(10px);",
      "  -webkit-backdrop-filter: blur(10px);",
      "  -webkit-tap-highlight-color: transparent;",
      "}",
      ".fgb-pro-audio-btn:hover {",
      "  border-color: var(--border-strong, rgba(0,240,255,0.48));",
      "  box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48));",
      "  transform: translateY(-1px);",
      "}",
      ".fgb-pro-audio-btn:active { transform: scale(0.94); }",
      "",
      "/* FGB COCKPIT PRO — Pre-ride checklist card */",
      ".fgb-pro-checklist-card {",
      "  padding: 16px;",
      "  position: relative;",
      "  overflow: hidden;",
      "}",
      ".fgb-pro-checklist-card::before {",
      "  content: \"\";",
      "  position: absolute;",
      "  inset: 0;",
      "  background:",
      "    radial-gradient(circle at 12% 8%, var(--accent-dim, rgba(0,240,255,0.12)), transparent 55%),",
      "    repeating-linear-gradient(45deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 6px);",
      "  pointer-events: none;",
      "  border-radius: inherit;",
      "}",
      ".fgb-pro-checklist-card > * { position: relative; z-index: 1; }",
      ".fgb-pro-checklist-head {",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: space-between;",
      "  gap: 10px;",
      "  margin-bottom: 10px;",
      "}",
      ".fgb-pro-checklist-eyebrow {",
      "  display: block;",
      "  font-family: var(--font-racing, \"Chakra Petch\", sans-serif);",
      "  font-size: 0.68rem;",
      "  font-weight: 700;",
      "  color: var(--accent, #00f0ff);",
      "  letter-spacing: 0.12em;",
      "  text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48));",
      "  margin-bottom: 2px;",
      "}",
      ".fgb-pro-checklist-title {",
      "  font-family: var(--font-display, \"Orbitron\", sans-serif);",
      "  font-size: 0.95rem;",
      "  font-weight: 800;",
      "  letter-spacing: 0.02em;",
      "  margin: 0;",
      "}",
      ".fgb-pro-checklist-badge {",
      "  font-family: var(--font-display, \"Orbitron\", sans-serif);",
      "  font-size: 0.78rem;",
      "  font-weight: 800;",
      "  padding: 5px 10px;",
      "  border-radius: 999px;",
      "  background: var(--accent-dim, rgba(0,240,255,0.12));",
      "  color: var(--accent, #00f0ff);",
      "  border: 1px solid var(--border-strong, rgba(0,240,255,0.48));",
      "  box-shadow: 0 0 14px var(--accent-glow, rgba(0,240,255,0.48));",
      "  letter-spacing: 0.04em;",
      "  white-space: nowrap;",
      "}",
      ".fgb-pro-progress-bg {",
      "  height: 8px;",
      "  border-radius: 999px;",
      "  background: rgba(255,255,255,0.08);",
      "  overflow: hidden;",
      "  margin-bottom: 12px;",
      "}",
      ".fgb-pro-progress-fill {",
      "  height: 100%;",
      "  border-radius: 999px;",
      "  background: linear-gradient(90deg, var(--accent, #00f0ff), #ffd54f, #ff3b00);",
      "  box-shadow: 0 0 14px var(--accent-glow, rgba(0,240,255,0.48));",
      "  transition: width 0.35s ease;",
      "}",
      ".fgb-pro-checklist-list {",
      "  display: flex;",
      "  flex-direction: column;",
      "  gap: 8px;",
      "}",
      ".fgb-pro-check-item {",
      "  display: flex;",
      "  align-items: center;",
      "  gap: 10px;",
      "  padding: 10px 12px;",
      "  border-radius: 12px;",
      "  background: rgba(4,8,16,0.65);",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  cursor: pointer;",
      "  transition: all 0.2s ease;",
      "  min-height: 46px;",
      "  user-select: none;",
      "  font-size: 0.88rem;",
      "  -webkit-tap-highlight-color: transparent;",
      "}",
      ".fgb-pro-check-item:hover {",
      "  border-color: var(--border-strong, rgba(0,240,255,0.48));",
      "  background: rgba(0,240,255,0.05);",
      "}",
      ".fgb-pro-check-item.is-checked {",
      "  border-color: var(--accent, #00f0ff);",
      "  background: var(--accent-dim, rgba(0,240,255,0.12));",
      "  box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-pro-check-item input[type=\"checkbox\"] {",
      "  position: absolute;",
      "  opacity: 0;",
      "  pointer-events: none;",
      "  width: 0;",
      "  height: 0;",
      "}",
      ".fgb-pro-check-box {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  width: 20px;",
      "  height: 20px;",
      "  min-width: 20px;",
      "  border-radius: 6px;",
      "  border: 2px solid var(--accent, #00f0ff);",
      "  background: rgba(4,8,16,0.9);",
      "  color: #041018;",
      "  font-size: 13px;",
      "  font-weight: 900;",
      "  line-height: 1;",
      "  transition: all 0.18s ease;",
      "}",
      ".fgb-pro-check-item.is-checked .fgb-pro-check-box {",
      "  background: var(--accent, #00f0ff);",
      "  box-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-pro-check-icon {",
      "  font-size: 1rem;",
      "  line-height: 1;",
      "  flex-shrink: 0;",
      "}",
      ".fgb-pro-check-label {",
      "  font-family: var(--font-body, \"Plus Jakarta Sans\", sans-serif);",
      "  font-weight: 600;",
      "  color: var(--text-main, #eef6ff);",
      "  line-height: 1.3;",
      "}",
      ".fgb-pro-check-item.is-checked .fgb-pro-check-label {",
      "  color: var(--accent, #00f0ff);",
      "}",
      ".fgb-pro-checklist-ready {",
      "  margin-top: 12px;",
      "  padding: 10px 12px;",
      "  border-radius: 12px;",
      "  text-align: center;",
      "  font-family: var(--font-racing, \"Chakra Petch\", sans-serif);",
      "  font-size: 0.85rem;",
      "  font-weight: 700;",
      "  letter-spacing: 0.04em;",
      "  color: #041018;",
      "  background: linear-gradient(135deg, var(--accent, #00f0ff), #00b8cc);",
      "  box-shadow: 0 0 20px var(--accent-glow, rgba(0,240,255,0.48));",
      "  animation: fgbProPopIn 0.35s ease-out;",
      "}",
      "@keyframes fgbProPopIn {",
      "  from { opacity: 0; transform: translateY(6px) scale(0.96); }",
      "  to   { opacity: 1; transform: translateY(0) scale(1); }",
      "}",
      "",
      "/* Rev limiter visual hint */",
      "#tachometerHud { cursor: pointer; -webkit-tap-highlight-color: transparent; }",
      "#tachometerHud.rev-limiter { animation: fgbProRevShake 0.06s infinite alternate; }",
      "@keyframes fgbProRevShake {",
      "  from { transform: translateX(-1px); }",
      "  to   { transform: translateX(1px); }",
      "}",
      "",
      "@media (prefers-reduced-motion: reduce) {",
      "  .fgb-pro-checklist-ready { animation: none; }",
      "  #tachometerHud.rev-limiter { animation: none; }",
      "}",
    ].join("\n");

    document.head.appendChild(style);
  }

  // ------------------------------------------------------------
  // BOOT
  // ------------------------------------------------------------
  function boot() {
    injectStyles();
    injectAudioToggle();
    attachMapSounds();
    attachSectorSounds();
    attachRevLimiter();
    if (window.FGB_ENABLE_PRE_RIDE_BRIEFING === true) {
      injectChecklist();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  // API minimale per debug / estensioni future
  window.__FGB_COCKPIT_PRO__ = {
    playMapSound: playMapSound,
    playSectorBeep: playSectorBeep,
    startRev: startRev,
    stopRev: stopRev,
    isAudioEnabled: function () { return audioEnabled; },
  };
})();