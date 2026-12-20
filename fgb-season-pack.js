/* ============================================================
   FUORI GIRI BIKERS · fgb-season-pack.js v5.2
   Standalone module — plug & play per vetrina.html e index.html

   • vetrina.html only: Roadbook a serpentina (LISTA | PERCORSO)
     con geometria che cambia per mese + export .ics
   • entrambi: Countdown Live, Christmas Cyber-Racing Edition,
     Easter Egg (3 tap cappellino, "natale"/"46", long-press)
   • ZERO EMOJI: solo SVG custom e <canvas> ad alta risoluzione
   • FGB Sound Engine v5.2: motore 4-cilindri sportiva +
     FGB SEQUENTIAL GEARBOX SFX (Quickshifter Up + Blipper Down)
     con event delegation automatico su site + app.
   • Zero modifiche ad altri file
   ============================================================ */
(function () {
  "use strict";

  // ==================== DETECTION ====================
  const isVetrinaPage = () => !!(
    document.getElementById("calendario") &&
    document.querySelector(".calendar-split")
  );
  let IS_VETRINA = isVetrinaPage();

  // ==================== CONFIG ====================
  const LS_XMAS = "fgb_season_xmas_on";
  const LS_VIEW = "fgb_season_cal_view";
  const SLEIGH_INTERVAL = 40000;
  const SLEIGH_FIRST_DELAY = 3000;
  const TOAST_MS = 5000;
  const LONG_PRESS_MS = 1500;
  const MAX_RPM = 13500;
  const MIN_SOUND_GAP = 90;
  const MAX_GAIN = 0.24;

  const MONTH_SHORT = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];
  const MONTH_FULL = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
                      "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];

  // Geometria serpentina per mese (amp = frazione della metà larghezza)
  const MONTH_CFG = {
    "ALL": { amp: 0.28, startSide: "left",  bend: 0.50 },
    "01":  { amp: 0.38, startSide: "left",  bend: 0.34 },
    "02":  { amp: 0.38, startSide: "right", bend: 0.34 },
    "03":  { amp: 0.30, startSide: "left",  bend: 0.50 },
    "04":  { amp: 0.32, startSide: "right", bend: 0.50 },
    "05":  { amp: 0.35, startSide: "left",  bend: 0.50 },
    "06":  { amp: 0.26, startSide: "right", bend: 0.50 },
    "07":  { amp: 0.24, startSide: "left",  bend: 0.50 },
    "08":  { amp: 0.28, startSide: "right", bend: 0.50 },
    "09":  { amp: 0.30, startSide: "left",  bend: 0.50 },
    "10":  { amp: 0.33, startSide: "right", bend: 0.50 },
    "11":  { amp: 0.38, startSide: "left",  bend: 0.34 },
    "12":  { amp: 0.40, startSide: "right", bend: 0.34 }
  };

  const MONTH_ACCENTS = {
    "ALL": "#00f0ff", "01": "#88ccff", "02": "#88ccff", "03": "#22c55e",
    "04": "#22c55e", "05": "#f472b6", "06": "#fbbf24", "07": "#fbbf24",
    "08": "#fb923c", "09": "#fb923c", "10": "#f97316", "11": "#ef4444",
    "12": "#ef4444"
  };

  const LED_COLORS = ["#ff3b00", "#ffd54f", "#22c55e", "#e8f4ff"];

  // ==================== STATE ====================
  let currentView = "list";
  let xmasOn = false;
  let prefersReduced = false;
  let canvas = null, ctx = null;
  let flakes = [];
  let rafId = null;
  let cdTimer = null;
  let sleighTimer = null;
  let firstSleighTimer = null;
  let toastTimer = null;
  let boostTimer = null;
  let hatClicks = [];
  let secretBuffer = "";
  let secretTimer = null;
  let longPressTimer = null;
  let longPressConsumed = false;
  let updTimer = null;
  let rbTimer = null;
  let ledResizeTimer = null;
  let audioCtx = null;
  let lastSoundTime = 0;

  // ==================== UTILITIES ====================
  const pad2 = (n) => String(Math.max(0, Number(n) || 0)).padStart(2, "0");
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const rafFn = () => window.requestAnimationFrame || window.webkitRequestAnimationFrame || ((cb) => setTimeout(cb, 16));
  const cafFn = () => window.cancelAnimationFrame || window.webkitCancelAnimationFrame || clearTimeout;

  const parseDate = (text) => {
    if (!text) return null;
    const t = String(text);
    let m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      const d = new Date(+m[1], +m[2] - 1, +m[3]);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  };

  const formatFullDate = (d) => d ? (d.getDate() + " " + MONTH_FULL[d.getMonth()] + " " + d.getFullYear()) : "";
  const slugify = (s) => String(s || "evento").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "evento";

  // ==================== EVENT EXTRACTION ====================
  const extractCalRow = (el) => {
    const top = el.querySelector(".cal-row-top");
    let dateText = "";
    if (top && top.children[0]) dateText = top.children[0].textContent.trim();
    const strong = el.querySelector("strong, h3, h4");
    const title = strong ? strong.textContent.trim() : "Evento FGB";
    let loc = "";
    const spans = el.querySelectorAll("span");
    for (let i = spans.length - 1; i >= 0; i--) {
      if (top && top.contains(spans[i])) continue;
      const t = spans[i].textContent.trim();
      if (t && t.length >= 2 && !/^\d{4}-\d{2}-\d{2}$/.test(t)) { loc = t; break; }
    }
    return { date: parseDate(dateText), dateText, title, location: loc, el };
  };

  const extractCockpitCard = (el) => {
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    const date = parseDate(text);
    if (!date) return null;
    const titleEl = el.querySelector("h3, h4, strong, .item-title");
    const title = titleEl ? titleEl.textContent.trim() : "Evento FGB";
    const locM = text.match(/(?:localit[àa]|luogo|dove|presso)\s*[:\-]?\s*([^\n,;•|\.]{2,60})/i);
    return { date, title, location: locM ? locM[1].trim() : "" };
  };

  const getVetrinaEvents = () => {
    const out = [];
    document.querySelectorAll(".cal-row").forEach((r) => {
      const e = extractCalRow(r);
      if (e.date) out.push(e);
    });
    return out;
  };

  const getCockpitEvents = () => {
    const out = [];
    document.querySelectorAll("#eventsGallery .item-card, #eventsGallery .featured-event").forEach((c) => {
      const e = extractCockpitCard(c);
      if (e) out.push(e);
    });
    return out;
  };

  const getAllEvents = () => IS_VETRINA ? getVetrinaEvents() : getCockpitEvents();

  // ==================== MODULE 2 · COUNTDOWN ====================
  const buildF1Lights = () => `
    <svg class="fgb-f1-lights" viewBox="0 0 130 26" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="fgbLigOn" cx="50%" cy="35%" r="55%">
          <stop offset="0%" stop-color="#ffcccc"/>
          <stop offset="40%" stop-color="#ff1744"/>
          <stop offset="100%" stop-color="#66000a"/>
        </radialGradient>
        <radialGradient id="fgbLigGlass" cx="50%" cy="30%" r="40%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${[15, 40, 65, 90, 115].map((cx, i) => `
        <g>
          <circle cx="${cx}" cy="13" r="9" fill="#1a1a1e" stroke="#2a2a30" stroke-width="1.2"/>
          <circle cx="${cx}" cy="13" r="6.5" fill="url(#fgbLigOn)" class="fgb-f1-bulb" style="animation-delay:${i * 0.18}s"/>
          <ellipse cx="${cx - 1.5}" cy="9.5" rx="2.4" ry="1.2" fill="url(#fgbLigGlass)"/>
        </g>
      `).join("")}
    </svg>
  `;

  const renderCountdown = () => {
    if (IS_VETRINA) {
      const scopeBtn = document.querySelector(".m-btn[data-cal-scope].active");
      if (scopeBtn && scopeBtn.dataset.calScope === "passato") {
        const old = document.getElementById("fgbCountdownBanner");
        if (old) old.remove();
        return;
      }
    }
    const events = getAllEvents()
      .filter((e) => e.date && e.date.getTime() > Date.now())
      .sort((a, b) => a.date - b.date);
    const old = document.getElementById("fgbCountdownBanner");
    if (old) old.remove();
    if (!events.length) return;
    const next = events[0];

    const banner = document.createElement("div");
    banner.id = "fgbCountdownBanner";
    banner.className = "fgb-cd-banner";
    banner.innerHTML = `
      <div class="fgb-cd-lights">${buildF1Lights()}</div>
      <div class="fgb-cd-info">
        <div class="fgb-cd-eyebrow">PROSSIMO EVENTO FGB</div>
        <div class="fgb-cd-title">${esc(next.title)}</div>
        <div class="fgb-cd-meta">${esc(formatFullDate(next.date))}${next.location ? " · " + esc(next.location) : ""}</div>
      </div>
      <div class="fgb-cd-timer" data-target="${next.date.getTime()}">
        <div class="fgb-cd-cell"><span data-unit="d">00</span><small>GG</small></div>
        <span class="fgb-cd-sep">:</span>
        <div class="fgb-cd-cell"><span data-unit="h">00</span><small>HH</small></div>
        <span class="fgb-cd-sep">:</span>
        <div class="fgb-cd-cell"><span data-unit="m">00</span><small>MM</small></div>
        <span class="fgb-cd-sep">:</span>
        <div class="fgb-cd-cell"><span data-unit="s">00</span><small>SS</small></div>
      </div>
    `;

    if (IS_VETRINA) {
      const cal = document.getElementById("calendario");
      const secTop = cal.querySelector(".sec-top");
      if (secTop && secTop.nextSibling) cal.insertBefore(banner, secTop.nextSibling);
      else cal.insertBefore(banner, cal.firstChild);
    } else {
      const eg = document.getElementById("eventsGallery");
      if (eg) {
        const card = eg.closest(".glass-card");
        if (card && card.parentNode) card.parentNode.insertBefore(banner, card);
        else if (eg.parentNode) eg.parentNode.insertBefore(banner, eg);
      } else {
        const p1 = document.getElementById("page-1");
        if (p1) {
          const hdr = p1.querySelector(".page-header");
          if (hdr && hdr.nextSibling) p1.insertBefore(banner, hdr.nextSibling);
          else p1.insertBefore(banner, p1.firstChild);
        }
      }
    }
    startCountdownTick();
  };

  const startCountdownTick = () => {
    if (cdTimer) clearInterval(cdTimer);
    const tick = () => {
      document.querySelectorAll("[data-target]").forEach((el) => {
        const target = parseInt(el.dataset.target, 10);
        if (!target) return;
        let diff = target - Date.now();
        if (diff < 0) diff = 0;
        const s = Math.floor(diff / 1000);
        const map = {
          d: Math.floor(s / 86400),
          h: Math.floor((s % 86400) / 3600),
          m: Math.floor((s % 3600) / 60),
          s: s % 60
        };
        el.querySelectorAll("[data-unit]").forEach((u) => {
          const v = map[u.dataset.unit];
          if (v !== undefined) u.textContent = pad2(v);
        });
      });
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  };

  // ==================== MODULE 1 · ROADBOOK (vetrina only) ====================
  const getActiveMonth = () => {
    const btns = document.querySelectorAll("#monthFilterBar .m-btn");
    for (const b of btns) {
      if (b.classList.contains("active")) {
        if (b.dataset.month) return b.dataset.month;
        const t = (b.textContent || "").trim().toUpperCase();
        const map = {
          "TUTTO": "ALL", "GEN": "01", "FEB": "02", "MAR": "03", "APR": "04",
          "MAG": "05", "GIU": "06", "LUG": "07", "AGO": "08", "SET": "09",
          "OTT": "10", "NOV": "11", "DIC": "12"
        };
        return map[t] || "ALL";
      }
    }
    return "ALL";
  };

  const sideFor = (i, startSide) => {
    const parity = i % 2;
    if (startSide === "left") return parity === 0 ? "left" : "right";
    return parity === 0 ? "right" : "left";
  };

  const buildSmoothPath = (pts, bend) => {
    if (pts.length < 2) return "";
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const dy = p1.y - p0.y;
      const cp1y = p0.y + dy * bend;
      const cp2y = p1.y - dy * bend;
      d += ` C ${p0.x} ${cp1y}, ${p1.x} ${cp2y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const injectViewSwitch = () => {
    if (!IS_VETRINA) return;
    if (document.getElementById("fgbViewSwitch")) return;
    const monthBar = document.getElementById("monthFilterBar");
    if (!monthBar || !monthBar.parentNode) return;

    const sw = document.createElement("div");
    sw.id = "fgbViewSwitch";
    sw.className = "fgb-view-switch";
    sw.setAttribute("role", "tablist");
    sw.innerHTML = `
      <button type="button" class="fgb-vs-btn active" data-view="list" role="tab" aria-selected="true">LISTA</button>
      <button type="button" class="fgb-vs-btn" data-view="roadbook" role="tab" aria-selected="false">PERCORSO</button>
    `;
    monthBar.parentNode.insertBefore(sw, monthBar.nextSibling);

    sw.querySelectorAll(".fgb-vs-btn").forEach((b) => {
      b.addEventListener("click", () => {
        if (b.dataset.view === "roadbook") playGearUp(2);
        else playGearDown(1);
        setView(b.dataset.view);
      });
    });

    const split = document.querySelector(".calendar-split");
    if (split && !document.getElementById("fgbCircuitView")) {
      const rb = document.createElement("div");
      rb.id = "fgbCircuitView";
      rb.className = "fgb-rb-view";
      rb.style.display = "none";
      split.appendChild(rb);
    }

    const mo = new MutationObserver(() => {
      if (currentView !== "roadbook") return;
      if (rbTimer) clearTimeout(rbTimer);
      rbTimer = setTimeout(() => { rbTimer = null; renderRoadbook(); }, 60);
    });
    document.querySelectorAll("#monthFilterBar .m-btn").forEach((b) => {
      mo.observe(b, { attributes: true, attributeFilter: ["class"] });
    });
    document.querySelectorAll("#calScopeBar .m-btn").forEach((b) => {
      mo.observe(b, { attributes: true, attributeFilter: ["class"] });
    });
  };

  const setView = (mode) => {
    if (!IS_VETRINA) return;
    currentView = mode === "roadbook" ? "roadbook" : "list";
    try { localStorage.setItem(LS_VIEW, currentView); } catch (e) {}

    const list = document.getElementById("calendarItemsList");
    const rb = document.getElementById("fgbCircuitView");
    if (list) list.style.display = currentView === "roadbook" ? "none" : "";
    if (rb) rb.style.display = currentView === "roadbook" ? "block" : "none";

    document.querySelectorAll(".fgb-vs-btn").forEach((b) => {
      const active = b.dataset.view === currentView;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (currentView === "roadbook") renderRoadbook();
  };

  const renderRoadbook = () => {
    if (!IS_VETRINA) return;
    const container = document.getElementById("fgbCircuitView");
    if (!container) return;

    const rows = Array.from(document.querySelectorAll(".cal-row"));
    const events = rows.map(extractCalRow).sort((a, b) => {
      if (a.date && b.date) return a.date.getTime() - b.date.getTime();
      return String(a.dateText || "9999-12-31").localeCompare(String(b.dateText || "9999-12-31"));
    });
    if (!events.length) {
      container.innerHTML = `<div class="fgb-rb-empty">Nessuna tappa visibile in questo filtro.</div>`;
      return;
    }

    const monthKey = getActiveMonth();
    const cfg = MONTH_CFG[monthKey] || MONTH_CFG.ALL;
    const accent = MONTH_ACCENTS[monthKey] || MONTH_ACCENTS.ALL;

    const W = 620;
    const H = Math.min(1100, Math.max(480, 200 + events.length * 130));
    const centerX = W / 2;
    const amp = (W * cfg.amp) / 2;
    const startY = 110;
    const endY = H - 110;
    const stepY = events.length > 1 ? (endY - startY) / (events.length - 1) : 0;

    const now = Date.now();
    let nextIdx = -1;
    events.forEach((e, i) => {
      if (e.date && e.date.getTime() > now && nextIdx === -1) nextIdx = i;
    });

    let selectedIdx = -1;
    events.forEach((e, i) => { if (e.el && e.el.classList.contains("selected")) selectedIdx = i; });

    const positions = events.map((e, i) => {
      const side = sideFor(i, cfg.startSide);
      const x = centerX + (side === "left" ? -1 : 1) * amp;
      const y = events.length === 1 ? H / 2 : startY + i * stepY;
      return { x, y, side };
    });

    const pathPts = [
      { x: centerX, y: 32 },
      ...positions,
      { x: centerX, y: H - 32 }
    ];
    const pathD = buildSmoothPath(pathPts, cfg.bend);

    let nextPathD = "";
    if (nextIdx > 0 && positions.length > 1) {
      const nextPts = [
        { x: centerX, y: 32 },
        ...positions.slice(0, nextIdx + 1)
      ];
      nextPathD = buildSmoothPath(nextPts, cfg.bend);
    }

    const nodesHtml = events.map((ev, i) => {
      const pos = positions[i];
      const isPast = ev.date && ev.date.getTime() < now;
      const isNext = i === nextIdx;
      const isSelected = i === selectedIdx;
      const day = ev.date ? ev.date.getDate() : "?";
      const month = ev.date ? MONTH_SHORT[ev.date.getMonth()] : "—";

      let cardOffset = pos.side === "right" ? 110 : -110;
      const halfW = 60;
      const absCard = pos.x + cardOffset;
      if (absCard - halfW < 12) cardOffset = (12 + halfW) - pos.x;
      if (absCard + halfW > W - 12) cardOffset = (W - 12 - halfW) - pos.x;

      const lineStartX = pos.side === "right" ? 18 : -18;
      const lineEndX = pos.side === "right" ? (cardOffset - halfW) : (cardOffset + halfW);

      const titleShort = ev.title.length > 22 ? ev.title.slice(0, 20) + "…" : ev.title;
      const locShort = ev.location.length > 22 ? ev.location.slice(0, 20) + "…" : ev.location;

      const cls = ["fgb-rb-node"];
      if (isPast) cls.push("is-past");
      if (isNext) cls.push("is-next");
      if (isSelected) cls.push("is-selected");

      return `
        <g class="${cls.join(" ")}" data-idx="${i}" transform="translate(${pos.x}, ${pos.y})" role="button" tabindex="0" aria-label="${esc(ev.title)}">
          ${isNext ? `<circle class="fgb-rb-pulse" r="30" fill="none" stroke="${accent}" stroke-width="1.5"/>` : ""}
          <circle class="fgb-rb-ring" r="18" fill="#0b0e14" stroke="${isPast ? '#6a7490' : accent}" stroke-width="2.5"/>
          <circle class="fgb-rb-inner" r="13" fill="${isNext ? 'rgba(0,240,255,0.32)' : isPast ? 'rgba(120,130,150,0.16)' : 'rgba(0,240,255,0.14)'}"/>
          <text class="fgb-rb-day" y="-1" text-anchor="middle" fill="${isNext ? '#ffffff' : isPast ? '#8aa0c0' : '#eef6ff'}">${day}</text>
          <text class="fgb-rb-mon" y="10" text-anchor="middle" fill="${isPast ? '#8aa0c0' : accent}">${month}</text>
          ${isPast ? `<g transform="translate(11,-16) scale(0.42)" class="fgb-rb-flag"><rect width="6" height="6" fill="#ffffff"/><rect x="6" width="6" height="6" fill="#111"/><rect y="6" width="6" height="6" fill="#111"/><rect x="6" y="6" width="6" height="6" fill="#ffffff"/></g>` : ""}
          ${isNext ? `<text class="fgb-rb-nextbadge" y="-30" text-anchor="middle" fill="${accent}">NEXT</text>` : ""}
          <line x1="${lineStartX}" y1="0" x2="${lineEndX}" y2="0" class="fgb-rb-guide" stroke="${isNext ? accent : 'rgba(0,240,255,0.35)'}" stroke-width="1" stroke-dasharray="3 3"/>
          <g class="fgb-rb-card" transform="translate(${cardOffset}, 0)">
            <rect x="${-halfW}" y="-17" width="${halfW * 2}" height="34" rx="6"
                  fill="${isNext ? 'rgba(0,240,255,0.14)' : isPast ? 'rgba(10,16,30,0.85)' : 'rgba(10,16,30,0.94)'}"
                  stroke="${isNext ? accent : isPast ? 'rgba(120,130,150,0.35)' : 'rgba(0,240,255,0.35)'}" stroke-width="1"/>
            <text class="fgb-rb-title" y="-1" text-anchor="middle" fill="${isNext ? '#ffffff' : '#eef6ff'}">${esc(titleShort)}</text>
            <text class="fgb-rb-loc" y="12" text-anchor="middle" fill="#8aa0c0">${esc(locShort)}</text>
          </g>
        </g>
      `;
    }).join("");

    container.innerHTML = `
      <div class="fgb-rb-header">
        <div class="fgb-rb-title-main">PERCORSO FGB · ROADBOOK</div>
        <div class="fgb-rb-sub">${events.length} ${events.length === 1 ? "TAPPA" : "TAPPE"} · ${monthKey === "ALL" ? "TUTTO L'ANNO" : MONTH_FULL[parseInt(monthKey, 10) - 1].toUpperCase()}</div>
      </div>
      <div class="fgb-rb-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="fgb-rb-svg" preserveAspectRatio="xMidYMid meet" aria-label="Percorso tappe FGB">
          <defs>
            <pattern id="fgbRbChecker" patternUnits="userSpaceOnUse" width="10" height="10">
              <rect width="5" height="5" fill="#ffffff"/>
              <rect x="5" y="5" width="5" height="5" fill="#ffffff"/>
              <rect x="5" y="0" width="5" height="5" fill="#0a0a0a"/>
              <rect x="0" y="5" width="5" height="5" fill="#0a0a0a"/>
            </pattern>
            <linearGradient id="fgbRbRoadShadow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#1a1a20"/>
              <stop offset="0.5" stop-color="#0b0e14"/>
              <stop offset="1" stop-color="#04060c"/>
            </linearGradient>
          </defs>
          <path d="${pathD}" fill="none" stroke="#ff3b00" stroke-width="44" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="8 8"/>
          <path d="${pathD}" fill="none" stroke="#ffffff" stroke-width="44" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="8 8" stroke-dashoffset="8"/>
          <path d="${pathD}" fill="none" stroke="url(#fgbRbRoadShadow)" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="${pathD}" fill="none" stroke="${accent}" stroke-width="50" opacity="0.12" stroke-linejoin="round"/>
          <path d="${pathD}" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="6 10" opacity="0.55" stroke-linejoin="round"/>
          ${nextPathD ? `<path d="${nextPathD}" fill="none" stroke="${accent}" stroke-width="34" opacity="0.18" stroke-linejoin="round" stroke-linecap="round"/>` : ""}

          <g transform="translate(${centerX}, 20)">
            <rect x="-48" y="-14" width="96" height="28" rx="4" fill="#0a0f1c" stroke="${accent}" stroke-width="2"/>
            <rect x="-48" y="-14" width="96" height="28" rx="4" fill="none" stroke="${accent}" stroke-width="1" opacity="0.4"/>
            <text x="0" y="4" text-anchor="middle" font-family="'Orbitron',sans-serif" font-size="11" font-weight="800" fill="${accent}" letter-spacing="0.15em">START</text>
          </g>

          <g transform="translate(${centerX}, ${H - 20})">
            <rect x="-48" y="-9" width="96" height="18" fill="url(#fgbRbChecker)"/>
            <rect x="-48" y="-9" width="96" height="18" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.5"/>
            <text x="0" y="24" text-anchor="middle" font-family="'Orbitron',sans-serif" font-size="10" font-weight="800" fill="#ffd54f" letter-spacing="0.15em">FINISH</text>
          </g>

          ${nodesHtml}
        </svg>
      </div>
    `;

    container.querySelectorAll(".fgb-rb-node").forEach((g) => {
      const activate = () => {
        const idx = parseInt(g.dataset.idx, 10);
        const targetRow = !isNaN(idx) && events[idx] ? events[idx].el : null;
        if (!targetRow) return;
        // The sound is triggered by cal-row delegation
        targetRow.click();
        setTimeout(() => { renderRoadbook(); attachIcsButton(); }, 80);
      };
      g.addEventListener("click", activate);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
      });
    });
  };

  // ==================== ICS EXPORT (vetrina only) ====================
  const icsEscape = (s) => String(s || "")
    .replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");

  const buildIcs = (ev) => {
    const d = ev.date;
    const start = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    const uid = "fgb-" + d.getTime() + "-" + Math.random().toString(36).slice(2, 10);
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0",
      "PRODID:-//Fuori Giri Bikers//FGB//IT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + uid + "@fuorigiribikers",
      "DTSTAMP:" + start + "T000000Z",
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + start,
      "SUMMARY:" + icsEscape(ev.title),
      "LOCATION:" + icsEscape(ev.location || "Campania"),
      "DESCRIPTION:" + icsEscape("Evento ufficiale Fuori Giri Bikers"),
      "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
  };

  const downloadIcs = (ev) => {
    if (!ev || !ev.date) return;
    try {
      const blob = new Blob([buildIcs(ev)], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fgb-" + slugify(ev.title) + ".ics";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 120);
    } catch (e) {}
  };

  const attachIcsButton = () => {
    if (!IS_VETRINA) return;
    const panel = document.getElementById("calendarPhotoPreview");
    if (!panel) return;
    const old = panel.querySelector(".fgb-ics-btn");
    if (old) old.remove();
    const h3 = panel.querySelector("h3");
    if (!h3) return;
    const title = h3.textContent.trim();
    const metaEl = h3.nextElementSibling;
    const metaText = metaEl ? metaEl.textContent.trim() : "";
    const date = parseDate(metaText);
    if (!date) return;
    const parts = metaText.split("·");
    const loc = parts.length > 1 ? parts.slice(1).join("·").trim() : "";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fgb-ics-btn";
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" width="14" height="14" style="vertical-align:middle;margin-right:5px">' +
        '<rect x="1" y="3" width="14" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
        '<line x1="1" y1="6" x2="15" y2="6" stroke="currentColor" stroke-width="1.5"/>' +
        '<circle cx="4" cy="9.5" r="1" fill="currentColor"/>' +
        '<circle cx="8" cy="9.5" r="1" fill="currentColor"/>' +
        '<circle cx="12" cy="9.5" r="1" fill="currentColor"/>' +
      "</svg>SALVA IN CALENDARIO (.ICS)";
    btn.addEventListener("click", () => downloadIcs({ date, title, location: loc }));
    panel.appendChild(btn);
  };

  // ==================== MODULE 2 · XMAS BAR ====================
  const injectXmasBar = () => {
    if (document.getElementById("fgbXmasBar")) return;

    const bar = document.createElement("div");
    bar.id = "fgbXmasBar";
    bar.className = "fgb-xmas-bar";
    bar.innerHTML = `
      <div class="fgb-xmas-label">
        <svg class="fgb-xmas-tree" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <polygon points="12,2 4,13 9,13 6,20 18,20 15,13 20,13" fill="#0a2a10" stroke="#00f0ff" stroke-width="1"/>
          <polygon points="12,6 8,13 12,13 9,18 15,18 12,13 16,13" fill="#0a3a18" opacity="0.7"/>
          <circle cx="12" cy="5" r="1.5" fill="#ffd54f"/>
          <circle cx="8.5" cy="11" r="1" fill="#ff3b00"/>
          <circle cx="15.5" cy="11" r="1" fill="#ff3b00"/>
          <circle cx="12" cy="14" r="1" fill="#ffd54f"/>
          <rect x="10" y="20" width="4" height="3" fill="#5a4028"/>
        </svg>
        <span>FGB CHRISTMAS EDITION</span>
      </div>
      <button type="button" class="fgb-xmas-switch" id="fgbXmasToggle" aria-pressed="false" aria-label="Attiva o disattiva modalità natalizia">
        <span class="fgb-xmas-switch-track"><span class="fgb-xmas-switch-knob"></span></span>
        <span class="fgb-xmas-switch-label">OFF</span>
      </button>
    `;

    const anchor = IS_VETRINA ? document.querySelector(".top-nav") : document.querySelector(".topbar");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);

    const btn = document.getElementById("fgbXmasToggle");
    if (btn) {
      btn.addEventListener("click", () => {
        if (longPressConsumed) { longPressConsumed = false; return; }
        if (!xmasOn) playGearUp(6);
        else playGearDown(1);
        setXmas(!xmasOn);
      });
      btn.addEventListener("pointerdown", () => {
        longPressTimer = setTimeout(() => {
          longPressConsumed = true;
          triggerBoost();
        }, LONG_PRESS_MS);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => {
        btn.addEventListener(ev, () => {
          if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
          setTimeout(() => { longPressConsumed = false; }, 80);
        });
      });
    }
    updateXmasLabel();
  };

  const updateXmasLabel = () => {
    const btn = document.getElementById("fgbXmasToggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", xmasOn ? "true" : "false");
    const lbl = btn.querySelector(".fgb-xmas-switch-label");
    if (lbl) lbl.textContent = xmasOn ? "ON" : "OFF";
  };

  // ==================== LED STRING ====================
  const refreshLedString = (host) => {
    if (!host) return;
    let led = host.querySelector(".fgb-led-string");
    if (!led) {
      led = document.createElement("div");
      led.className = "fgb-led-string";
      led.setAttribute("aria-hidden", "true");
      host.appendChild(led);
    }
    const width = Math.max(80, led.offsetWidth || host.offsetWidth || 300);
    const spacing = 28;
    const count = Math.max(6, Math.floor(width / spacing));
    const viewW = count * spacing;

    const bulbs = [];
    for (let i = 0; i < count; i++) {
      const cx = i * spacing + spacing / 2;
      const color = LED_COLORS[i % LED_COLORS.length];
      const delay = ((i * 0.17) % 1.4).toFixed(2);
      bulbs.push(
        `<circle cx="${cx}" cy="5" r="2.4" fill="${color}" style="color:${color};animation-delay:${delay}s" class="fgb-led-bulb"/>`
      );
    }

    led.innerHTML = `
      <svg viewBox="0 0 ${viewW} 10" preserveAspectRatio="none" width="100%" height="10">
        <line x1="0" y1="1.5" x2="${viewW}" y2="1.5" stroke="#0a0f14" stroke-width="0.8" opacity="0.5"/>
        ${bulbs.join("")}
      </svg>
    `;
  };

  const injectHeaderLed = () => {
    const header = IS_VETRINA ? document.querySelector(".top-nav") : document.querySelector(".topbar");
    if (!header) return;
    if (header.querySelector(".fgb-header-led")) return;
    const led = document.createElement("div");
    led.className = "fgb-header-led";
    led.setAttribute("aria-hidden", "true");
    header.appendChild(led);
    refreshLedString(led);
  };

  // ==================== SNOW RIM + ICICLES ====================
  const injectSnowRim = () => {
    if (prefersReduced) return;
    const sel = IS_VETRINA
      ? ".hero-box, .glass-card, .info-box, .cal-row"
      : ".glass-card, .item-card";
    document.querySelectorAll(sel).forEach((el) => {
      if (el.querySelector(":scope > .fgb-snow-rim")) return;
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      const rim = document.createElement("div");
      rim.className = "fgb-snow-rim";
      rim.setAttribute("aria-hidden", "true");
      rim.innerHTML = `
        <span class="fgb-icicle" style="left:12%"></span>
        <span class="fgb-icicle" style="left:38%"></span>
        <span class="fgb-icicle" style="left:64%"></span>
        <span class="fgb-icicle" style="left:82%"></span>
      `;
      el.insertBefore(rim, el.firstChild);
    });
  };

  const removeSnowRim = () => {
    document.querySelectorAll(".fgb-snow-rim").forEach((el) => el.remove());
  };

  // ==================== SANTA HAT ====================
  const injectSantaHat = () => {
    if (prefersReduced) return;
    let target = null;
    if (IS_VETRINA) {
      const img = document.querySelector(".brand-link .brand-img");
      target = img ? img.parentElement : document.querySelector(".brand-link");
    } else {
      target = document.querySelector(".brand-cluster .brand-emblem");
    }
    if (!target) target = document.querySelector(".brand-emblem, .brand-link");
    if (!target) return;
    if (target.querySelector(".fgb-santa-hat")) return;

    const hat = document.createElement("div");
    hat.className = "fgb-santa-hat";
    hat.setAttribute("aria-hidden", "true");
    hat.innerHTML = `
      <svg viewBox="0 0 48 36" width="30" height="22" aria-hidden="true">
        <defs>
          <linearGradient id="fgbHatRedG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#e8142e"/>
            <stop offset="1" stop-color="#7a0010"/>
          </linearGradient>
        </defs>
        <path d="M 6 26 Q 4 8 20 3 Q 32 0 40 10 L 40 24 Q 38 22 33 24 Q 30 26 27 24 Q 22 22 18 24 Q 14 26 10 24 Q 8 26 6 26 Z" fill="url(#fgbHatRedG)"/>
        <path d="M 6 26 Q 22 30 40 24 L 40 27 Q 22 32 6 28 Z" fill="#ffffff"/>
        <circle cx="40" cy="11" r="4" fill="#ffffff"/>
        <circle cx="40" cy="11" r="4" fill="none" stroke="#ffd54f" stroke-width="0.6" opacity="0.5"/>
      </svg>
    `;
    if (getComputedStyle(target).position === "static") target.style.position = "relative";
    target.appendChild(hat);
    hat.addEventListener("click", onHatClick);
  };

  const removeSantaHat = () => {
    document.querySelectorAll(".fgb-santa-hat").forEach((el) => el.remove());
  };

  const onHatClick = () => {
    const now = Date.now();
    hatClicks = hatClicks.filter((t) => now - t < 3000);
    hatClicks.push(now);
    if (hatClicks.length >= 3) {
      hatClicks = [];
      triggerTurbo();
    }
  };

  // ==================== SNOW CANVAS ====================
  const initSnow = () => {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "fgb-snow-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    if (!ctx) return;
    resizeSnow();
    window.addEventListener("resize", resizeSnow, { passive: true });
    populateSnow();
    loopSnow();
  };

  const resizeSnow = () => {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const populateSnow = () => {
    const layers = [
      { count: 40, rMin: 0.6, rMax: 1.3, aMin: 0.18, aMax: 0.32, speed: 0.35, layer: 0 },
      { count: 30, rMin: 1.3, rMax: 2.2, aMin: 0.35, aMax: 0.55, speed: 0.75, layer: 1 },
      { count: 18, rMin: 2.2, rMax: 3.6, aMin: 0.55, aMax: 0.85, speed: 1.35, layer: 2 }
    ];
    flakes = [];
    const w = window.innerWidth, h = window.innerHeight;
    layers.forEach((L) => {
      for (let i = 0; i < L.count; i++) {
        flakes.push({
          layer: L.layer,
          x: Math.random() * w,
          y: Math.random() * h,
          r: L.rMin + Math.random() * (L.rMax - L.rMin),
          vy: L.speed * (0.75 + Math.random() * 0.5),
          vx: -0.25 + Math.random() * 0.5,
          alpha: L.aMin + Math.random() * (L.aMax - L.aMin),
          sway: Math.random() * Math.PI * 2
        });
      }
    });
  };

  const loopSnow = () => {
    if (!ctx || !canvas) return;
    const w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.sway) * 0.35;
      f.sway += 0.02;
      if (f.y > h + 10) { f.y = -10; f.x = Math.random() * w; }
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255," + f.alpha + ")";
      ctx.fill();
      if (f.layer === 2 && f.r > 2.8) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 1.8, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.8);
        g.addColorStop(0, "rgba(255,255,255," + (f.alpha * 0.35) + ")");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fill();
      }
    }
    rafId = rafFn()(loopSnow);
  };

  const stopSnow = () => {
    if (rafId) { cafFn()(rafId); rafId = null; }
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }
    flakes = [];
    window.removeEventListener("resize", resizeSnow);
  };

  // ==================== SLEIGH ====================
  const launchSleigh = () => {
    if (document.querySelector(".fgb-sleigh")) return;
    const el = document.createElement("div");
    el.className = "fgb-sleigh";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `
      <svg viewBox="0 0 300 40" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="fgbSleighFire" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stop-color="#ffd54f"/>
            <stop offset="0.5" stop-color="#ff3b00"/>
            <stop offset="1" stop-color="#7a0010" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="fgbSleighBody" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#0a0a0e"/>
            <stop offset="0.5" stop-color="#1a1a20"/>
            <stop offset="1" stop-color="#0a0a0e"/>
          </linearGradient>
          <linearGradient id="fgbSleighGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ffec8b"/>
            <stop offset="1" stop-color="#ffb300"/>
          </linearGradient>
        </defs>
        <path d="M 60 24 Q 20 20 0 26 Q -6 28 0 24 Q 20 16 48 18 Z" fill="url(#fgbSleighFire)" opacity="0.9"/>
        <path d="M 56 28 Q 24 28 4 34 Q -4 36 -2 30 Q 14 24 40 24 Z" fill="#ffb300" opacity="0.55"/>
        <path d="M 60 24 L 130 20 Q 170 18 195 12 Q 210 8 215 10 Q 220 18 210 24 L 190 30 Q 150 36 108 36 L 70 36 Q 58 34 56 28 Z" fill="url(#fgbSleighBody)" stroke="url(#fgbSleighGold)" stroke-width="1"/>
        <path d="M 213 16 Q 224 10 230 4 Q 234 0 236 4 Q 234 12 218 20" fill="none" stroke="#c0c0c0" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 52 30 Q 40 32 32 28 Q 28 24 34 22" fill="none" stroke="#c0c0c0" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="130" cy="8" rx="13" ry="10" fill="#b80f2e"/>
        <circle cx="128" cy="-4" r="9" fill="#b80f2e" stroke="#7a0010" stroke-width="0.6"/>
        <path d="M 120 -4 Q 128 -8 138 -4 Q 138 2 128 2 Q 120 2 120 -4 Z" fill="#1a2a4a"/>
        <path d="M 122 -12 Q 128 -20 142 -16 Q 138 -13 132 -13 Z" fill="#b80f2e"/>
        <circle cx="142" cy="-16" r="2.2" fill="#ffffff"/>
        <circle cx="180" cy="20" r="1.4" fill="#ffd54f"/>
        <circle cx="160" cy="24" r="1.1" fill="#ffd54f"/>
        <circle cx="24" cy="22" r="1.8" fill="#ffd54f" opacity="0.85"/>
        <circle cx="10" cy="28" r="1.3" fill="#ff3b00" opacity="0.7"/>
      </svg>
    `;
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 13000);
  };

  const startSleighTimers = () => {
    stopSleighTimers();
    firstSleighTimer = setTimeout(() => {
      if (xmasOn && !prefersReduced) launchSleigh();
      sleighTimer = setInterval(() => {
        if (xmasOn && !prefersReduced) launchSleigh();
      }, SLEIGH_INTERVAL);
    }, SLEIGH_FIRST_DELAY);
  };

  const stopSleighTimers = () => {
    if (firstSleighTimer) { clearTimeout(firstSleighTimer); firstSleighTimer = null; }
    if (sleighTimer) { clearInterval(sleighTimer); sleighTimer = null; }
    document.querySelectorAll(".fgb-sleigh").forEach((el) => el.remove());
  };

  // ==================== XMAS STATE ====================
  const getInitialXmas = () => {
    try {
      const v = localStorage.getItem(LS_XMAS);
      if (v === "true") return true;
      if (v === "false") return false;
    } catch (e) {}
    return new Date().getMonth() === 11;
  };

  const setXmas = (on) => {
    xmasOn = !!on;
    try { localStorage.setItem(LS_XMAS, on ? "true" : "false"); } catch (e) {}

    if (xmasOn) {
      document.body.classList.add("fgb-xmas-on");
      const bar = document.getElementById("fgbXmasBar");
      if (bar) requestAnimationFrame(() => refreshLedString(bar));
      injectHeaderLed();
      injectSnowRim();
      injectSantaHat();
      if (!prefersReduced) {
        initSnow();
        startSleighTimers();
      }
    } else {
      document.body.classList.remove("fgb-xmas-on");
      document.querySelectorAll(".fgb-led-string, .fgb-header-led").forEach((el) => el.remove());
      removeSnowRim();
      removeSantaHat();
      stopSnow();
      stopSleighTimers();
    }
    updateXmasLabel();
  };

  // ==================== AUDIO ENGINE · FGB SOUND ENGINE v5.2 ====================
  // Synthesized 4-cylinder sportbike engine + Sequential Gearbox SFX.
  // Throttle: min 90ms between sounds. Master gain cap: 0.24.

  const canPlaySound = () => {
    if (prefersReduced || document.hidden) return false;
    try { if (localStorage.getItem("fgb_pro_audio_enabled") === "false") return false; } catch (e) {}
    const now = performance.now();
    if (now - lastSoundTime < MIN_SOUND_GAP) return false;
    lastSoundTime = now;
    return true;
  };

  const ensureAudio = () => {
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (e) { return null; }
  };

  const attachAudioUnlock = () => {
    let unlocked = false;
    const unlock = () => {
      if (unlocked) return;
      unlocked = true;
      const c = ensureAudio();
      if (c && c.state === "suspended") {
        c.resume().then(() => {
          try {
            const silent = c.createBufferSource();
            const buf = c.createBuffer(1, 1, c.sampleRate);
            silent.buffer = buf;
            silent.connect(c.destination);
            silent.start(0);
          } catch (e) {}
        }).catch(() => {});
      }
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("touchstart", unlock);
      document.removeEventListener("keydown", unlock);
    };
    document.addEventListener("pointerdown", unlock, { passive: true });
    document.addEventListener("touchstart", unlock, { passive: true });
    document.addEventListener("keydown", unlock, { passive: true });
  };

  // Core engine voice: 4-cylinder inline
  const createEngineVoice = () => {
    const c = ensureAudio();
    if (!c) return null;

    const masterGain = c.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(c.destination);

    // WaveShaper soft-clipping overdrive
    const ws = c.createWaveShaper();
    const curveSize = 4096;
    const curve = new Float32Array(curveSize);
    for (let i = 0; i < curveSize; i++) {
      const x = (i * 2) / curveSize - 1;
      curve[i] = Math.tanh(x * 2.2);
    }
    ws.curve = curve;
    ws.oversample = "4x";

    // Dynamic lowpass filter
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 400;
    filter.Q.value = 7;

    // Formant for exhaust resonance
    const formant = c.createBiquadFilter();
    formant.type = "peaking";
    formant.frequency.value = 900;
    formant.Q.value = 4;
    formant.gain.value = 10;

    // Oscillators
    const osc1 = c.createOscillator();
    osc1.type = "sawtooth";
    osc1.frequency.value = 50;
    osc1.detune.value = -6;

    const osc2 = c.createOscillator();
    osc2.type = "sawtooth";
    osc2.frequency.value = 50;
    osc2.detune.value = +6;

    const osc3 = c.createOscillator();
    osc3.type = "triangle";
    osc3.frequency.value = 25;
    osc3.detune.value = -3;

    const osc4 = c.createOscillator();
    osc4.type = "sine";
    osc4.frequency.value = 12.5;

    const mix = c.createGain();
    mix.gain.value = 0.22;

    osc1.connect(mix);
    osc2.connect(mix);
    osc3.connect(mix);
    osc4.connect(mix);

    mix.connect(ws);
    ws.connect(filter);
    filter.connect(formant);
    formant.connect(masterGain);

    // LFO for mechanical roughness
    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 28;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 35;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Airbox noise
    const noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 3), c.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const noiseFilter = c.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 1400;
    noiseFilter.Q.value = 0.7;
    const noiseGain = c.createGain();
    noiseGain.gain.value = 0.012;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);

    osc1.start();
    osc2.start();
    osc3.start();
    osc4.start();
    lfo.start();
    noise.start();

    const setRPM = (rpm, when) => {
      const t = when != null ? when : c.currentTime;
      const f = Math.max(15, rpm / 30);
      osc1.frequency.linearRampToValueAtTime(f, t);
      osc2.frequency.linearRampToValueAtTime(f, t);
      osc3.frequency.linearRampToValueAtTime(f * 0.5, t);
      osc4.frequency.linearRampToValueAtTime(Math.max(8, f * 0.25), t);

      const norm = Math.min(1, rpm / MAX_RPM);
      const filterFreq = 300 + norm * norm * 5200;
      filter.frequency.linearRampToValueAtTime(filterFreq, t);
      formant.frequency.linearRampToValueAtTime(600 + norm * 1300, t);
      formant.gain.linearRampToValueAtTime(6 + norm * 14, t);
      noiseGain.gain.linearRampToValueAtTime(0.008 + norm * 0.05, t);
    };

    const stop = (afterMs) => {
      setTimeout(() => {
        try { osc1.stop(); } catch (e) {}
        try { osc2.stop(); } catch (e) {}
        try { osc3.stop(); } catch (e) {}
        try { osc4.stop(); } catch (e) {}
        try { lfo.stop(); } catch (e) {}
        try { noise.stop(); } catch (e) {}
      }, afterMs || 0);
    };

    return { masterGain, setRPM, stop, ctx: c };
  };

  // Mechanical selector clack (desmodromic gear drum engagement)
  const scheduleMechanicalClack = (c, when, intensity) => {
    const inten = intensity == null ? 1 : intensity;
    try {
      const osc = c.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(1800, when);
      osc.frequency.exponentialRampToValueAtTime(600, when + 0.015);

      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 2400;
      filter.Q.value = 8;

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.14 * inten, when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.025);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      osc.start(when);
      osc.stop(when + 0.04);
    } catch (e) {}
  };

  // Exhaust backfire pop (short noise burst with bandpass)
  const scheduleBackfirePop = (c, when) => {
    try {
      const t = when;
      const bufSize = Math.floor(c.sampleRate * 0.08);
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2.5);
      }
      const noise = c.createBufferSource();
      noise.buffer = buf;

      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 180 + Math.random() * 300;
      filter.Q.value = 2.5;

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);

      noise.start(t);
      noise.stop(t + 0.1);
    } catch (e) {}
  };

  // Metallic telemetry chime
  const scheduleTelemetryChime = (c, when) => {
    try {
      [1760, 2637, 3520].forEach((freq, i) => {
        const osc = c.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const gain = c.createGain();
        const t = when + i * 0.04;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(t);
        osc.stop(t + 1.0);
      });
      const osc = c.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 5274;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, when + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.04, when + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.8);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(when + 0.1);
      osc.stop(when + 0.9);
    } catch (e) {}
  };

  // ==================== SEQUENTIAL GEARBOX SFX ====================

  // Quickshifter UPSHIFT (1ª → 2ª → 3ª → 4ª → 5ª → 6ª)
  const playGearUp = (gearIndex) => {
    if (!canPlaySound()) return;
    const c = ensureAudio();
    if (!c) return;

    const engine = createEngineVoice();
    if (!engine) return;

    const gear = Math.max(1, Math.min(6, gearIndex || 2));
    const baseRPM = 4000 + (gear - 1) * 1500;

    const t0 = c.currentTime;
    const mg = engine.masterGain;

    // Attack
    mg.gain.setValueAtTime(0.0001, t0);
    mg.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);

    // Pre-shift RPM
    engine.setRPM(baseRPM + 2000, t0);

    // 75ms ignition cut
    engine.setRPM(baseRPM, t0 + 0.03);
    mg.gain.setValueAtTime(0.22, t0 + 0.03);
    mg.gain.exponentialRampToValueAtTime(0.02, t0 + 0.05);
    mg.gain.setValueAtTime(0.02, t0 + 0.10);

    // Mechanical clack at cut moment
    scheduleMechanicalClack(c, t0 + 0.05, 1);

    // Resume at higher gear
    mg.gain.exponentialRampToValueAtTime(0.22, t0 + 0.12);
    engine.setRPM(baseRPM + 1800, t0 + 0.25);

    // Exhaust pop
    scheduleBackfirePop(c, t0 + 0.10);

    // Fade
    mg.gain.setValueAtTime(0.22, t0 + 0.35);
    mg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);

    engine.stop(1200);
  };

  // Auto-blipper DOWNSHIFT (6ª → 5ª → ... → 1ª)
  const playGearDown = (gearIndex) => {
    if (!canPlaySound()) return;
    const c = ensureAudio();
    if (!c) return;

    const engine = createEngineVoice();
    if (!engine) return;

    const gear = Math.max(1, Math.min(6, gearIndex || 1));
    const baseRPM = 4000 + (gear - 1) * 1500;

    const t0 = c.currentTime;
    const mg = engine.masterGain;

    // Attack
    mg.gain.setValueAtTime(0.0001, t0);
    mg.gain.exponentialRampToValueAtTime(0.20, t0 + 0.02);

    // Current gear
    engine.setRPM(baseRPM + 2500, t0);

    // Blipper gas blip (110ms)
    engine.setRPM(baseRPM + 4000, t0 + 0.08);
    engine.setRPM(baseRPM + 1800, t0 + 0.14);

    // Clack at end of blip
    scheduleMechanicalClack(c, t0 + 0.13, 0.9);

    // Backfire pops
    scheduleBackfirePop(c, t0 + 0.15);
    scheduleBackfirePop(c, t0 + 0.22);

    // Fade
    mg.gain.setValueAtTime(0.20, t0 + 0.30);
    mg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);

    engine.stop(1200);
  };

  // Quick shift tap (UI feedback)
  const playQuickShiftTap = () => {
    if (!canPlaySound()) return;
    const c = ensureAudio();
    if (!c) return;

    const t0 = c.currentTime;
    scheduleMechanicalClack(c, t0, 0.6);

    // Tiny exhaust burble
    try {
      const osc = c.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, t0);
      osc.frequency.exponentialRampToValueAtTime(90, t0 + 0.04);

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.06);
    } catch (e) {}
  };

  // Pit-wall / F1 semaforo beep (90ms)
  const playPitBeep = () => {
    if (!canPlaySound()) return;
    const c = ensureAudio();
    if (!c) return;

    const t0 = c.currentTime;

    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1900, t0);
    osc.frequency.exponentialRampToValueAtTime(1500, t0 + 0.08);

    const osc2 = c.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(2850, t0);
    osc2.frequency.exponentialRampToValueAtTime(2250, t0 + 0.08);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.13, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);

    const gain2 = c.createGain();
    gain2.gain.setValueAtTime(0.0001, t0);
    gain2.gain.exponentialRampToValueAtTime(0.055, t0 + 0.006);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);

    osc.connect(gain);
    gain.connect(c.destination);
    osc2.connect(gain2);
    gain2.connect(c.destination);

    osc.start(t0);
    osc.stop(t0 + 0.11);
    osc2.start(t0);
    osc2.stop(t0 + 0.1);
  };

  // Mechanical switch click (aeronautic/centralina) 45ms
  const playSwitchClick = () => {
    if (!canPlaySound()) return;
    const c = ensureAudio();
    if (!c) return;

    const t0 = c.currentTime;

    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1200, t0);
    osc.frequency.exponentialRampToValueAtTime(400, t0 + 0.035);

    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    filter.Q.value = 3;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);

    osc.start(t0);
    osc.stop(t0 + 0.055);

    try {
      const click = c.createOscillator();
      click.type = "square";
      click.frequency.value = 3200;
      const cg = c.createGain();
      cg.gain.setValueAtTime(0.0001, t0);
      cg.gain.exponentialRampToValueAtTime(0.05, t0 + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.012);
      click.connect(cg);
      cg.connect(c.destination);
      click.start(t0);
      click.stop(t0 + 0.02);
    } catch (e) {}
  };

  // ==================== TURBO FULL PULL (Easter Egg 1) ====================
  // Full 1→2→3→4 pull with quickshifter cuts + rev limiter + backfire pops
  const playTurboFullPull = () => {
    if (prefersReduced || document.hidden) return;
    const c = ensureAudio();
    if (!c) return;

    const engine = createEngineVoice();
    if (!engine) return;

    const t0 = c.currentTime;
    const mg = engine.masterGain;

    // 1st gear pull from idle
    mg.gain.setValueAtTime(0.0001, t0);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, t0 + 0.02);
    engine.setRPM(2800, t0);
    engine.setRPM(9500, t0 + 0.4);

    // Upshift 1→2
    mg.gain.setValueAtTime(MAX_GAIN, t0 + 0.4);
    mg.gain.exponentialRampToValueAtTime(0.02, t0 + 0.42);
    mg.gain.setValueAtTime(0.02, t0 + 0.47);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, t0 + 0.52);
    scheduleMechanicalClack(c, t0 + 0.42, 1);
    scheduleBackfirePop(c, t0 + 0.47);
    engine.setRPM(7000, t0 + 0.52);
    engine.setRPM(10500, t0 + 0.85);

    // Upshift 2→3
    mg.gain.setValueAtTime(MAX_GAIN, t0 + 0.85);
    mg.gain.exponentialRampToValueAtTime(0.02, t0 + 0.87);
    mg.gain.setValueAtTime(0.02, t0 + 0.92);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, t0 + 0.97);
    scheduleMechanicalClack(c, t0 + 0.87, 1);
    scheduleBackfirePop(c, t0 + 0.92);
    engine.setRPM(8500, t0 + 0.97);
    engine.setRPM(11500, t0 + 1.3);

    // Upshift 3→4
    mg.gain.setValueAtTime(MAX_GAIN, t0 + 1.3);
    mg.gain.exponentialRampToValueAtTime(0.02, t0 + 1.32);
    mg.gain.setValueAtTime(0.02, t0 + 1.37);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, t0 + 1.42);
    scheduleMechanicalClack(c, t0 + 1.32, 1);
    scheduleBackfirePop(c, t0 + 1.37);
    engine.setRPM(9500, t0 + 1.42);
    engine.setRPM(MAX_RPM, t0 + 1.75);

    // Rev limiter bounce at 13.500 RPM
    for (let i = 0; i < 5; i++) {
      const t = t0 + 1.75 + i * 0.055;
      mg.gain.setValueAtTime(MAX_GAIN, t);
      mg.gain.setValueAtTime(0.08, t + 0.022);
      mg.gain.setValueAtTime(MAX_GAIN, t + 0.048);
    }

    // Finale
    const releaseT = t0 + 1.75 + 5 * 0.055;
    mg.gain.exponentialRampToValueAtTime(0.0001, releaseT + 0.4);
    scheduleBackfirePop(c, releaseT + 0.05);
    scheduleBackfirePop(c, releaseT + 0.15);
    scheduleTelemetryChime(c, releaseT + 0.2);

    engine.stop(Math.max(3500, (releaseT - t0 + 0.7) * 1000));
  };

  // ==================== BOOST LAUNCH + 2 SHIFTS (Easter Egg 2) ====================
  const playBoostLaunchWithShifts = () => {
    if (prefersReduced || document.hidden) return;
    const c = ensureAudio();
    if (!c) return;

    const engine = createEngineVoice();
    if (!engine) return;

    const t0 = c.currentTime;
    const mg = engine.masterGain;

    // Launch control hold
    mg.gain.setValueAtTime(0.0001, t0);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, t0 + 0.05);
    engine.setRPM(3000, t0);
    engine.setRPM(5500, t0 + 0.35);

    // Launch limiter flutter
    for (let i = 0; i < 8; i++) {
      const t = t0 + 0.4 + i * 0.06;
      mg.gain.setValueAtTime(MAX_GAIN, t);
      mg.gain.setValueAtTime(0.08, t + 0.025);
      mg.gain.setValueAtTime(MAX_GAIN, t + 0.05);
    }

    const launchT = t0 + 0.4 + 8 * 0.06;

    // Progression to 1st gear redline
    engine.setRPM(9500, launchT + 0.4);

    // Upshift 1→2
    mg.gain.setValueAtTime(MAX_GAIN, launchT + 0.4);
    mg.gain.exponentialRampToValueAtTime(0.02, launchT + 0.42);
    mg.gain.setValueAtTime(0.02, launchT + 0.47);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, launchT + 0.52);
    scheduleMechanicalClack(c, launchT + 0.42, 1);
    scheduleBackfirePop(c, launchT + 0.47);
    engine.setRPM(7500, launchT + 0.52);
    engine.setRPM(10500, launchT + 0.85);

    // Upshift 2→3
    mg.gain.setValueAtTime(MAX_GAIN, launchT + 0.85);
    mg.gain.exponentialRampToValueAtTime(0.02, launchT + 0.87);
    mg.gain.setValueAtTime(0.02, launchT + 0.92);
    mg.gain.exponentialRampToValueAtTime(MAX_GAIN, launchT + 0.97);
    scheduleMechanicalClack(c, launchT + 0.87, 1);
    scheduleBackfirePop(c, launchT + 0.92);
    engine.setRPM(9000, launchT + 0.97);
    engine.setRPM(11000, launchT + 1.4);

    // Fade out
    mg.gain.exponentialRampToValueAtTime(0.0001, launchT + 1.9);

    engine.stop(Math.max(3500, (launchT - t0 + 2.2) * 1000));
  };

  // ==================== GLOBAL EVENT DELEGATION ====================
  const attachGearboxSFX = () => {
    // 1. Gear display observer (primary for cockpit gear changes)
    const gearNumEl = document.getElementById("gearNumberDisplay");
    if (gearNumEl) {
      let lastGear = parseInt(gearNumEl.textContent, 10) || 1;
      new MutationObserver(() => {
        const newGear = parseInt(gearNumEl.textContent, 10);
        if (newGear && newGear !== lastGear) {
          if (newGear > lastGear) playGearUp(newGear);
          else playGearDown(newGear);
          lastGear = newGear;
        }
      }).observe(gearNumEl, { childList: true, characterData: true, subtree: true });
    }

    // 2. data-jump-page buttons (backup for gear detection)
    let lastJumpGear = 1;
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-page]");
      if (btn) {
        const newGear = parseInt(btn.dataset.jumpPage, 10);
        if (newGear && newGear !== lastJumpGear) {
          if (newGear > lastJumpGear) playGearUp(newGear);
          else playGearDown(newGear);
          lastJumpGear = newGear;
        }
      }
    });

    // 3. sector-wedge (tachometer) — fallback feedback
    document.addEventListener("click", (e) => {
      const wedge = e.target.closest(".sector-wedge");
      if (wedge) {
        setTimeout(() => {
          if (performance.now() - lastSoundTime > 30) {
            playQuickShiftTap();
          }
        }, 10);
      }
    });

    // 4. Navigation links (section order = gear direction)
    const getNavOrder = () => {
      const links = document.querySelectorAll(".nav-menu a");
      const order = [];
      links.forEach((a) => {
        const href = a.getAttribute("href");
        if (href && href.startsWith("#")) order.push(href);
      });
      return order;
    };

    let lastNavIdx = -1;
    document.addEventListener("click", (e) => {
      const link = e.target.closest(".nav-menu a");
      if (link) {
        const order = getNavOrder();
        const href = link.getAttribute("href");
        const idx = order.indexOf(href);
        if (idx >= 0 && idx !== lastNavIdx) {
          if (idx > lastNavIdx) playGearUp(Math.min(6, idx + 2));
          else playGearDown(Math.max(1, idx + 2));
          lastNavIdx = idx;
        }
      }
    });

    // 5. Month filters
    const monthOrder = ["ALL", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
    let lastMonthIdx = 0;
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("#monthFilterBar .m-btn");
      if (btn && btn.dataset.month) {
        const idx = monthOrder.indexOf(btn.dataset.month);
        if (idx >= 0 && idx !== lastMonthIdx) {
          if (idx > lastMonthIdx) playGearUp(Math.min(6, idx));
          else playGearDown(Math.max(1, idx));
          lastMonthIdx = idx;
        }
      }
    });

    // 6. Calendar scope filters (programma/passato)
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("#calScopeBar .m-btn");
      if (btn && btn.dataset.calScope) {
        if (btn.dataset.calScope === "programma") playGearUp(2);
        else playGearDown(1);
      }
    });

    // 7. Calendar rows (includes roadbook node clicks via row.click())
    let lastCalRowIdx = -1;
    document.addEventListener("click", (e) => {
      const row = e.target.closest(".cal-row");
      if (row) {
        const rows = Array.from(document.querySelectorAll(".cal-row"));
        const idx = rows.indexOf(row);
        if (idx >= 0) {
          if (lastCalRowIdx === -1 || idx > lastCalRowIdx) playGearUp(Math.min(6, idx + 2));
          else if (idx < lastCalRowIdx) playGearDown(Math.max(1, idx + 2));
          else playQuickShiftTap();
          lastCalRowIdx = idx;
        }
      }
    });

    // 8. Main buttons — quickShiftTap
    document.addEventListener("click", (e) => {
      // Exclusions
      if (e.target.closest("#fgbXmasToggle")) return;
      if (e.target.closest(".fgb-vs-btn")) return;
      if (e.target.closest("#monthFilterBar .m-btn")) return;
      if (e.target.closest("#calScopeBar .m-btn")) return;
      if (e.target.closest(".cal-row")) return;
      if (e.target.closest(".fgb-rb-node")) return;
      if (e.target.closest("[data-jump-page]")) return;
      if (e.target.closest(".sector-wedge")) return;
      if (e.target.closest(".nav-menu a")) return;
      if (e.target.closest(".brand-link, .brand-cluster")) return;
      if (e.target.closest(".fgb-santa-hat")) return;

      const btn = e.target.closest(".btn-primary, .btn-ghost, .fgb-ics-btn, .btn-cyan, .btn-accent, .btn-outline, .btn-wa, .btn-whatsapp, .btn-primary-sm, .btn-danger-sm, .pill-btn, .home-cta-tile");
      if (btn) playQuickShiftTap();
    });
  };

  // ==================== EASTER EGGS ====================
  const sparkRain = (count) => {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const s = document.createElement("div");
        s.className = "fgb-spark";
        s.style.left = Math.random() * 100 + "vw";
        s.style.top = Math.random() * 50 + "vh";
        const dx = (Math.random() - 0.5) * 220;
        const dy = 150 + Math.random() * 280;
        s.style.setProperty("--dx", dx + "px");
        s.style.setProperty("--dy", dy + "px");
        const palette = ["#ffd54f", "#ff3b00", "#00f0ff"];
        const color = palette[Math.floor(Math.random() * palette.length)];
        s.style.background = color;
        s.style.boxShadow = "0 0 8px " + color + ", 0 0 16px " + color;
        const size = 3 + Math.random() * 4;
        s.style.width = size + "px";
        s.style.height = size + "px";
        document.body.appendChild(s);
        setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 2000);
      }, i * 12);
    }
  };

  const showToast = (msg) => {
    const old = document.getElementById("fgbToast");
    if (old) old.remove();
    const t = document.createElement("div");
    t.id = "fgbToast";
    t.className = "fgb-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("is-show"), 20);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.classList.remove("is-show");
      setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 400);
    }, TOAST_MS);
  };

  const triggerTurbo = () => {
    playTurboFullPull();
    sparkRain(70);
    showToast("MAPPA RENNA TURBO +46 CV · OVERBOOST");
    document.body.classList.add("fgb-turbo-boost");
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(() => { document.body.classList.remove("fgb-turbo-boost"); }, 6000);
  };

  const triggerBoost = () => {
    if (!xmasOn) setXmas(true);
    playBoostLaunchWithShifts();
    document.body.classList.add("fgb-xmas-boost");
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(() => { document.body.classList.remove("fgb-xmas-boost"); }, 5000);
    showToast("MODALITÀ BUFERA & LUCI DI NATALE");
    if (flakes && flakes.length) {
      flakes.forEach((f) => { f.vy *= 2.2; f.alpha = Math.min(1, f.alpha + 0.2); });
    }
  };

  const initSecretCode = () => {
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = (e.key || "").toLowerCase();
      if (k.length === 1 && /[a-z0-9]/.test(k)) {
        secretBuffer += k;
        if (secretBuffer.length > 12) secretBuffer = secretBuffer.slice(-12);
        if (secretTimer) clearTimeout(secretTimer);
        secretTimer = setTimeout(() => { secretBuffer = ""; }, 3000);
        if (secretBuffer.indexOf("natale") !== -1 || secretBuffer.indexOf("46") !== -1) {
          secretBuffer = "";
          triggerBoost();
        }
      }
    });
  };

  // ==================== OBSERVERS ====================
  const scheduleUpdate = () => {
    if (updTimer) clearTimeout(updTimer);
    updTimer = setTimeout(() => {
      updTimer = null;
      renderCountdown();
      if (IS_VETRINA) {
        if (currentView === "roadbook") renderRoadbook();
        attachIcsButton();
      }
      if (xmasOn && !prefersReduced) {
        injectSnowRim();
        const bar = document.getElementById("fgbXmasBar");
        if (bar) refreshLedString(bar);
      }
    }, 180);
  };

  const initObservers = () => {
    if (IS_VETRINA) {
      const list = document.getElementById("calendarItemsList");
      if (list && window.MutationObserver) {
        new MutationObserver(scheduleUpdate).observe(list, { childList: true, subtree: true });
      }
      const photo = document.getElementById("calendarPhotoPreview");
      if (photo && window.MutationObserver) {
        new MutationObserver(() => { setTimeout(attachIcsButton, 40); })
          .observe(photo, { childList: true, subtree: true });
      }
    } else {
      const eg = document.getElementById("eventsGallery");
      if (eg && window.MutationObserver) {
        new MutationObserver(scheduleUpdate).observe(eg, { childList: true, subtree: true });
      }
    }

    if (window.MutationObserver) {
      let t = null;
      new MutationObserver(() => {
        if (!xmasOn || prefersReduced) return;
        if (t) clearTimeout(t);
        t = setTimeout(() => {
          t = null;
          injectSnowRim();
          const bar = document.getElementById("fgbXmasBar");
          if (bar) refreshLedString(bar);
        }, 500);
      }).observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener("resize", () => {
      if (ledResizeTimer) clearTimeout(ledResizeTimer);
      ledResizeTimer = setTimeout(() => {
        ledResizeTimer = null;
        const bar = document.getElementById("fgbXmasBar");
        if (bar && bar.querySelector(".fgb-led-string")) refreshLedString(bar);
        const hLed = document.querySelector(".fgb-header-led");
        if (hLed) refreshLedString(hLed);
      }, 200);
    }, { passive: true });
  };

  // ==================== STYLES ====================
  const injectStyles = () => {
    if (document.getElementById("fgb-season-pack-styles")) return;
    const s = document.createElement("style");
    s.id = "fgb-season-pack-styles";
    s.textContent = [
      ".fgb-cd-banner { position: relative; margin: 16px 0; display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; padding: 12px 16px; border-radius: 16px; background: linear-gradient(135deg, rgba(10,16,30,0.94), rgba(16,24,44,0.9)); border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); box-shadow: 0 0 30px var(--accent-glow, rgba(0,240,255,0.48)), inset 0 1px 0 rgba(255,255,255,0.06); overflow: hidden; }",
      ".fgb-cd-banner > * { position: relative; z-index: 1; }",
      "@media (max-width: 720px) { .fgb-cd-banner { grid-template-columns: 1fr; gap: 10px; text-align: center; padding: 12px; } .fgb-cd-lights, .fgb-cd-timer { justify-self: center; } }",
      ".fgb-cd-lights { width: 132px; flex-shrink: 0; }",
      ".fgb-f1-lights { width: 100%; height: auto; display: block; }",
      ".fgb-f1-bulb { animation: fgbF1Pulse 1.6s ease-in-out infinite; }",
      "@keyframes fgbF1Pulse { 0%,100% { opacity:1; } 50% { opacity:0.55; } }",
      ".fgb-cd-info { min-width: 0; }",
      ".fgb-cd-eyebrow { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.14em; color: var(--accent, #00f0ff); text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48)); margin-bottom: 3px; }",
      ".fgb-cd-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.05rem; font-weight: 800; color: #fff; line-height: 1.25; margin-bottom: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
      ".fgb-cd-meta { font-size: 0.76rem; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); letter-spacing: 0.03em; }",
      ".fgb-cd-timer { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }",
      ".fgb-cd-cell { display: flex; flex-direction: column; align-items: center; min-width: 42px; padding: 6px 5px; border-radius: 8px; background: rgba(4,8,16,0.74); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); }",
      ".fgb-cd-cell span { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.15rem; font-weight: 900; line-height: 1; color: var(--accent, #00f0ff); text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-cd-cell small { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.5rem; font-weight: 700; letter-spacing: 0.1em; color: var(--text-muted, #8aa0c0); margin-top: 2px; }",
      ".fgb-cd-sep { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1rem; font-weight: 900; color: var(--accent, #00f0ff); opacity: 0.5; }",
      ".fgb-view-switch { display: inline-flex; gap: 4px; margin-bottom: 10px; padding: 3px; border-radius: 999px; background: rgba(4,8,16,0.72); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }",
      ".fgb-vs-btn { border: none; background: transparent; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.72rem; padding: 7px 14px; border-radius: 999px; cursor: pointer; transition: all 0.2s ease; min-height: 32px; letter-spacing: 0.06em; }",
      ".fgb-vs-btn.active { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".calendar-split > .calendar-list, .calendar-split > #fgbCircuitView { grid-column: 1; grid-row: 1; }",
      ".calendar-split > .calendar-photo-panel { grid-column: 2; grid-row: 1; }",
      "@media (max-width: 820px) { .calendar-split > .calendar-list, .calendar-split > #fgbCircuitView, .calendar-split > .calendar-photo-panel { grid-column: 1; grid-row: auto; } }",
      ".fgb-rb-view { background: var(--bg-card, rgba(14,22,42,0.72)); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); border-radius: 18px; padding: 14px; backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); box-shadow: 0 14px 34px rgba(0,0,0,0.5); }",
      ".fgb-rb-empty { padding: 24px; text-align: center; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.88rem; }",
      ".fgb-rb-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 4px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); margin-bottom: 8px; }",
      ".fgb-rb-title-main { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.9rem; font-weight: 800; color: var(--accent, #00f0ff); letter-spacing: 0.08em; text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-rb-sub { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.72rem; color: var(--text-muted, #8aa0c0); letter-spacing: 0.06em; }",
      ".fgb-rb-svg-wrap { width: 100%; overflow: hidden; border-radius: 12px; }",
      ".fgb-rb-svg { display: block; width: 100%; height: auto; max-width: 100%; }",
      ".fgb-rb-node { cursor: pointer; outline: none; }",
      ".fgb-rb-node:hover .fgb-rb-ring { filter: brightness(1.3); }",
      ".fgb-rb-node:focus-visible .fgb-rb-ring { stroke: #ffffff; }",
      ".fgb-rb-pulse { transform-origin: 0 0; animation: fgbRbPulse 1.8s ease-out infinite; pointer-events: none; }",
      "@keyframes fgbRbPulse { 0% { transform: scale(0.7); opacity: 0.85; } 100% { transform: scale(1.6); opacity: 0; } }",
      ".fgb-rb-day { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 15px; font-weight: 900; pointer-events: none; }",
      ".fgb-rb-mon { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 8px; font-weight: 700; letter-spacing: 0.1em; pointer-events: none; }",
      ".fgb-rb-nextbadge { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 9px; font-weight: 900; letter-spacing: 0.15em; pointer-events: none; }",
      ".fgb-rb-flag, .fgb-rb-card, .fgb-rb-guide { pointer-events: none; }",
      ".fgb-rb-title { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 10px; font-weight: 700; }",
      ".fgb-rb-loc { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 8px; font-weight: 600; }",
      ".fgb-ics-btn { display: inline-flex; align-items: center; gap: 4px; margin-top: 10px; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); background: rgba(0,240,255,0.08); color: var(--accent, #00f0ff); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.76rem; cursor: pointer; transition: all 0.2s ease; min-height: 40px; letter-spacing: 0.04em; }",
      ".fgb-ics-btn:hover { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.48)); transform: translateY(-1px); }",
      ".fgb-xmas-bar { position: relative; z-index: 40; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 14px 14px; margin: 0 auto; max-width: 1120px; width: calc(100% - 24px); border-radius: 0 0 14px 14px; background: linear-gradient(135deg, rgba(255,213,79,0.12), rgba(255,59,0,0.12)); border: 1px solid rgba(255,213,79,0.4); border-top: none; backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 6px 20px rgba(0,0,0,0.4); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.74rem; color: #fff; letter-spacing: 0.06em; }",
      "@media (max-width: 640px) { .fgb-xmas-bar { padding: 4px 10px 12px; font-size: 0.66rem; gap: 6px; letter-spacing: 0.02em; } }",
      ".fgb-xmas-label { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; }",
      ".fgb-xmas-tree { flex-shrink: 0; }",
      ".fgb-xmas-switch { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: none; cursor: pointer; padding: 2px; -webkit-tap-highlight-color: transparent; }",
      ".fgb-xmas-switch-track { position: relative; width: 44px; height: 22px; border-radius: 11px; background: #0a0a0a; border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); transition: all 0.3s ease; display: inline-block; }",
      ".fgb-xmas-switch-knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: linear-gradient(135deg, #4a4a50, #1a1a1e); transition: all 0.3s ease; box-shadow: 0 1px 3px rgba(0,0,0,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-track { background: linear-gradient(135deg, rgba(255,213,79,0.3), rgba(255,59,0,0.3)); border-color: #ffd54f; box-shadow: 0 0 14px rgba(255,213,79,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-knob { left: 24px; background: linear-gradient(135deg, #ffd54f, #ff9500); box-shadow: 0 0 10px #ffd54f; }",
      ".fgb-xmas-switch-label { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.68rem; font-weight: 900; color: var(--text-muted, #8aa0c0); letter-spacing: 0.08em; min-width: 24px; text-align: left; }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-label { color: #ffd54f; text-shadow: 0 0 8px rgba(255,213,79,0.6); }",
      ".fgb-led-string { position: absolute; left: 6px; right: 6px; bottom: 0; height: 12px; pointer-events: none; z-index: 2; }",
      ".fgb-led-string svg { display: block; width: 100%; height: 100%; }",
      ".fgb-led-bulb { filter: drop-shadow(0 0 2px currentColor); animation: fgbLedPulse 1.4s ease-in-out infinite; }",
      "@keyframes fgbLedPulse { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }",
      ".fgb-header-led { position: absolute; left: 0; right: 0; bottom: -1px; height: 10px; pointer-events: none; z-index: 62; overflow: hidden; }",
      ".fgb-header-led .fgb-led-string { position: relative; left: 0; right: 0; bottom: 0; height: 10px; }",
      ".fgb-snow-rim { position: absolute; top: 0; left: 0; right: 0; height: 12px; pointer-events: none; z-index: 3; border-radius: inherit; background: linear-gradient(to bottom, rgba(255,255,255,0.95) 0%, rgba(220,240,255,0.55) 40%, rgba(220,240,255,0.15) 75%, transparent 100%); box-shadow: 0 1px 0 rgba(255,255,255,0.6), 0 2px 6px rgba(200,230,255,0.35); overflow: visible; }",
      ".fgb-icicle { position: absolute; top: 10px; width: 3px; height: 12px; background: linear-gradient(to bottom, rgba(220,240,255,0.9), rgba(220,240,255,0.35) 65%, transparent); border-radius: 0 0 50% 50%; pointer-events: none; }",
      ".fgb-santa-hat { position: absolute; top: -14px; left: -8px; width: 30px; height: 22px; z-index: 10; cursor: pointer; transform: rotate(-18deg); transform-origin: bottom right; filter: drop-shadow(0 0 6px rgba(255,213,79,0.6)); transition: transform 0.2s ease; }",
      ".fgb-santa-hat:hover { transform: rotate(-18deg) scale(1.15); }",
      ".fgb-santa-hat svg { width: 100%; height: 100%; display: block; pointer-events: none; }",
      ".fgb-snow-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 9990; opacity: 0.9; }",
      ".fgb-sleigh { position: fixed; top: 6px; left: -300px; width: 300px; height: 32px; pointer-events: none; z-index: 9991; opacity: 0.85; filter: drop-shadow(0 0 10px rgba(255,213,79,0.7)) drop-shadow(0 0 18px rgba(255,59,0,0.4)); animation: fgbSleighFly 12s linear forwards; }",
      ".fgb-sleigh svg { width: 100%; height: 100%; display: block; }",
      "@keyframes fgbSleighFly { 0% { left: -300px; } 100% { left: 100vw; } }",
      ".fgb-spark { position: fixed; border-radius: 50%; pointer-events: none; z-index: 9992; animation: fgbSparkFly 1.9s cubic-bezier(0.2, 0.6, 0.4, 1) forwards; }",
      "@keyframes fgbSparkFly { 0% { transform: translate(0,0) scale(1); opacity: 1; } 70% { opacity: 0.8; } 100% { transform: translate(var(--dx), var(--dy)) scale(0.3); opacity: 0; } }",
      ".fgb-toast { position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 20px); padding: 12px 22px; border-radius: 14px; background: linear-gradient(135deg, rgba(255,213,79,0.95), rgba(255,59,0,0.95)); color: #041018; font-family: var(--font-display, 'Orbitron', sans-serif); font-weight: 800; font-size: 0.82rem; letter-spacing: 0.03em; box-shadow: 0 12px 30px rgba(0,0,0,0.6), 0 0 30px rgba(255,213,79,0.5); opacity: 0; transition: opacity 0.4s ease, transform 0.4s ease; z-index: 10001; text-align: center; max-width: 90vw; pointer-events: none; }",
      ".fgb-toast.is-show { opacity: 1; transform: translate(-50%, 0); }",
      "body.fgb-xmas-on .glass-card, body.fgb-xmas-on .hero-box, body.fgb-xmas-on .info-box, body.fgb-xmas-on .cal-row, body.fgb-xmas-on .item-card { outline: 1px solid rgba(255,213,79,0.28); outline-offset: 2px; }",
      "body.fgb-turbo-boost .glass-card, body.fgb-turbo-boost .hero-box, body.fgb-turbo-boost .info-box, body.fgb-turbo-boost .cal-row, body.fgb-turbo-boost .item-card { animation: fgbTurboGlow 0.6s ease-in-out infinite alternate; }",
      "@keyframes fgbTurboGlow { from { box-shadow: 0 0 20px rgba(255,213,79,0.5), inset 0 0 15px rgba(255,213,79,0.15); } to { box-shadow: 0 0 30px rgba(255,213,79,0.85), inset 0 0 25px rgba(255,213,79,0.3); } }",
      "body.fgb-xmas-boost .glass-card, body.fgb-xmas-boost .hero-box, body.fgb-xmas-boost .info-box, body.fgb-xmas-boost .cal-row, body.fgb-xmas-boost .item-card { animation: fgbXmasBoostBorder 0.5s ease-in-out infinite alternate; }",
      "@keyframes fgbXmasBoostBorder { from { outline: 2px solid #ffd54f; outline-offset: 3px; } to { outline: 2px solid #ff3b00; outline-offset: 3px; } }",
      "@media (prefers-reduced-motion: reduce) { .fgb-f1-bulb, .fgb-rb-pulse, .fgb-sleigh, .fgb-spark, .fgb-toast, .fgb-led-bulb, body.fgb-turbo-boost .glass-card, body.fgb-xmas-boost .glass-card, body.fgb-turbo-boost .hero-box, body.fgb-xmas-boost .hero-box, body.fgb-turbo-boost .info-box, body.fgb-xmas-boost .info-box, body.fgb-turbo-boost .cal-row, body.fgb-xmas-boost .cal-row, body.fgb-turbo-boost .item-card, body.fgb-xmas-boost .item-card { animation: none !important; } .fgb-snow-canvas, .fgb-snow-rim, .fgb-icicle { display: none !important; } }"
    ].join("\n");
    document.head.appendChild(s);
  };

  // ==================== BOOT ====================
  const boot = () => {
    IS_VETRINA = isVetrinaPage();
    try {
      prefersReduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) { prefersReduced = false; }

    injectStyles();
    attachAudioUnlock();

    if (IS_VETRINA) {
      injectViewSwitch();
      let savedView = "list";
      try { savedView = localStorage.getItem(LS_VIEW) || "list"; } catch (e) {}
      currentView = savedView === "roadbook" ? "roadbook" : "list";
    }

    injectXmasBar();
    setXmas(getInitialXmas());
    initSecretCode();

    renderCountdown();
    if (IS_VETRINA) {
      attachIcsButton();
      if (currentView === "roadbook") setTimeout(() => setView("roadbook"), 400);
    }

    // Attach gearbox SFX delegation
    attachGearboxSFX();

    initObservers();

    setTimeout(renderCountdown, 800);
    setTimeout(renderCountdown, 2000);
    setTimeout(renderCountdown, 4000);
    if (IS_VETRINA) setTimeout(attachIcsButton, 900);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  // ==================== DEBUG API ====================
  if (typeof window !== "undefined") {
    window.__FGB_SEASON_PACK__ = {
      version: "5.2.0",
      isVetrina: IS_VETRINA,
      parseDate: parseDate,
      getEvents: getAllEvents,
      setView: (v) => { if (IS_VETRINA) setView(v); },
      toggleXmas: () => setXmas(!xmasOn),
      isXmasOn: () => xmasOn,
      rerender: () => {
        renderCountdown();
        if (IS_VETRINA && currentView === "roadbook") renderRoadbook();
      },
      launchSleigh: launchSleigh,
      // Sequential gearbox SFX
      playGearUp: playGearUp,
      playGearDown: playGearDown,
      playQuickShiftTap: playQuickShiftTap,
      // Full pulls
      playTurboFullPull: playTurboFullPull,
      playBoostLaunchWithShifts: playBoostLaunchWithShifts,
      // Utility
      playPitBeep: playPitBeep,
      playSwitchClick: playSwitchClick,
      // Easter eggs
      triggerTurbo: triggerTurbo,
      triggerBoost: triggerBoost
    };
  }
})();