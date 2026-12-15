/* ============================================================
   FUORI GIRI BIKERS · fgb-season-pack.js v4.0.0
   Standalone module — vetrina.html + index.html

   ARCHITETTURA:
   • Solo vetrina.html (#calendario + .calendar-split): switch
     LISTA | PERCORSO (Roadbook a settori) + esportazione .ics.
   • Su entrambi: Countdown Live Prossimo Evento, Christmas
     Edition (barra ON/OFF, brina sui bordi card, nevicata
     canvas, cappellino sul logo, slitta discreta) + Easter Egg.
   • Zero modifiche ad altri file; tutti gli stili in
     <style id="fgb-season-pack-styles">; solo CSS vars esistenti.
   ============================================================ */
(function () {
  "use strict";

  // ==================== PAGE DETECTION ====================
  const isVetrinaPage = () => !!(
    document.getElementById("calendario") &&
    document.querySelector(".calendar-split")
  );
  let IS_VETRINA = isVetrinaPage();

  // ==================== CONFIG ====================
  const LS_XMAS = "fgb_season_xmas_on";
  const LS_VIEW = "fgb_season_cal_view";
  const SLEIGH_INTERVAL = 45000;
  const SLEIGH_FIRST_DELAY = 3000;
  const TOAST_MS = 5000;
  const LONG_PRESS_MS = 1500;
  const MONTHS_SHORT = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];
  const MONTHS_FULL = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
                       "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];

  // ==================== STATE ====================
  let currentView = "list";
  let xmasOn = false;
  let prefersReduced = false;
  let canvas = null;
  let ctx = null;
  let flakes = [];
  let rafId = null;
  let cdTimer = null;
  let sleighTimer = null;
  let firstSleighTimer = null;
  let toastTimer = null;
  let boostTimer = null;
  let logoClicks = [];
  let secretBuffer = "";
  let secretTimer = null;
  let longPressTimer = null;
  let longPressConsumed = false;
  let currentSelectedIdx = -1;
  let updTimer = null;
  let audioCtx = null;

  // ==================== UTILS ====================
  const pad2 = (n) => String(Math.max(0, Number(n) || 0)).padStart(2, "0");
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const raf = () => window.requestAnimationFrame || window.webkitRequestAnimationFrame || ((cb) => setTimeout(cb, 16));
  const caf = () => window.cancelAnimationFrame || window.webkitCancelAnimationFrame || clearTimeout;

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

  const formatFullDate = (d) => {
    if (!d) return "";
    return d.getDate() + " " + MONTHS_FULL[d.getMonth()] + " " + d.getFullYear();
  };

  const slugify = (s) =>
    String(s || "evento").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "evento";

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

  // ==================== MODULE 2 · COUNTDOWN BANNER ====================
  const buildF1Lights = () => {
    return `<svg class="fgb-f1-lights" viewBox="0 0 200 30" preserveAspectRatio="xMidYMid meet">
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
      ${[20, 55, 100, 145, 180].map((cx, i) => `
        <g>
          <circle cx="${cx}" cy="15" r="11" fill="#1a1a1e" stroke="#2a2a30" stroke-width="1.5"/>
          <circle cx="${cx}" cy="15" r="8" fill="url(#fgbLigOn)" class="fgb-f1-bulb" style="animation-delay:${i * 0.18}s"/>
          <ellipse cx="${cx - 2}" cy="11" rx="3" ry="1.5" fill="url(#fgbLigGlass)"/>
        </g>
      `).join("")}
    </svg>`;
  };

  const renderCountdown = () => {
    // Hide if vetrina filter scope is "passato"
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
        const d = Math.floor(s / 86400);
        const h = Math.floor((s % 86400) / 3600);
        const m = Math.floor((s % 3600) / 60);
        const ss = s % 60;
        const map = { d: d, h: h, m: m, s: ss };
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
      b.addEventListener("click", () => setView(b.dataset.view));
    });

    const split = document.querySelector(".calendar-split");
    if (split && !document.getElementById("fgbCircuitView")) {
      const rb = document.createElement("div");
      rb.id = "fgbCircuitView";
      rb.className = "fgb-rb-view";
      rb.style.display = "none";
      split.appendChild(rb);
    }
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

  const computeNodePositions = (count, w, h) => {
    if (count === 0) return [];
    if (count === 1) return [{ x: w * 0.5, y: h * 0.5 }];
    if (count === 2) return [
      { x: w * 0.25, y: h * 0.5 },
      { x: w * 0.75, y: h * 0.5 }
    ];
    if (count === 3) return [
      { x: w * 0.18, y: h * 0.35 },
      { x: w * 0.5,  y: h * 0.62 },
      { x: w * 0.82, y: h * 0.35 }
    ];

    const perRow = 3;
    const rows = Math.ceil(count / perRow);
    const rowH = h / rows;
    const positions = [];
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const isRev = row % 2 === 1;
      const colIdx = isRev ? (perRow - 1 - col) : col;
      const x = ((colIdx + 0.5) / perRow) * w;
      const y = (row + 0.5) * rowH;
      positions.push({ x, y });
    }
    return positions;
  };

  const renderRoadbook = () => {
    if (!IS_VETRINA) return;
    const container = document.getElementById("fgbCircuitView");
    if (!container) return;

    const rows = Array.from(document.querySelectorAll(".cal-row"));
    const events = rows.map(extractCalRow);

    if (!events.length) {
      container.innerHTML = `<div class="fgb-rb-empty">Nessuna tappa visibile. Modifica il filtro mese o stato per vedere il percorso.</div>`;
      return;
    }

    const now = Date.now();
    let nextIdx = -1;
    events.forEach((e, i) => {
      if (e.date && e.date.getTime() > now && nextIdx === -1) nextIdx = i;
    });

    let selectedIdx = -1;
    rows.forEach((r, i) => {
      if (r.classList.contains("selected")) selectedIdx = i;
    });
    currentSelectedIdx = selectedIdx;

    const W = 620, H = 480;
    const positions = computeNodePositions(events.length, W, H);

    // Build path (bezier Q through nodes)
    let pathD = "";
    if (positions.length >= 2) {
      pathD = `M ${positions[0].x} ${positions[0].y}`;
      for (let i = 1; i < positions.length; i++) {
        const p = positions[i - 1];
        const c = positions[i];
        const midX = (p.x + c.x) / 2;
        pathD += ` Q ${midX} ${p.y} ${c.x} ${c.y}`;
      }
    }

    // Highlight path from start to nextIdx
    let nextPathD = "";
    if (nextIdx > 0 && positions.length > 1) {
      nextPathD = `M ${positions[0].x} ${positions[0].y}`;
      for (let i = 1; i <= nextIdx; i++) {
        const p = positions[i - 1];
        const c = positions[i];
        const midX = (p.x + c.x) / 2;
        nextPathD += ` Q ${midX} ${p.y} ${c.x} ${c.y}`;
      }
    }

    const nodesHtml = events.map((ev, i) => {
      const pos = positions[i];
      const isPast = ev.date && ev.date.getTime() < now;
      const isNext = i === nextIdx;
      const isSelected = i === selectedIdx;

      const day = ev.date ? ev.date.getDate() : "?";
      const month = ev.date ? MONTHS_SHORT[ev.date.getMonth()] : "—";

      const cls = ["fgb-rb-node"];
      if (isPast) cls.push("is-past");
      if (isNext) cls.push("is-next");
      if (isSelected) cls.push("is-selected");

      // Card horizontally to the side (a fianco) — never overlaps vertically
      const cardOffsetX = pos.x > W / 2 ? -36 : 36;

      const titleShort = ev.title.length > 18 ? ev.title.slice(0, 16) + "…" : ev.title;
      const locShort = ev.location.length > 18 ? ev.location.slice(0, 16) + "…" : ev.location;

      return `
        <g class="${cls.join(" ")}" data-idx="${i}" transform="translate(${pos.x}, ${pos.y})" role="button" tabindex="0" aria-label="${esc(ev.title)}">
          ${isNext ? '<circle class="fgb-rb-pulse" r="30" fill="none" stroke="currentColor" stroke-width="1.5"/>' : ""}
          <circle class="fgb-rb-ring" r="24"/>
          <circle class="fgb-rb-inner" r="20"/>
          <text class="fgb-rb-day" y="-1" text-anchor="middle">${day}</text>
          <text class="fgb-rb-mon" y="12" text-anchor="middle">${month}</text>
          ${isPast ? '<g class="fgb-rb-flag" transform="translate(14,-22) scale(0.5)"><rect width="6" height="6" fill="#fff"/><rect x="6" width="6" height="6" fill="#111"/><rect y="6" width="6" height="6" fill="#111"/><rect x="6" y="6" width="6" height="6" fill="#fff"/></g>' : ""}
          ${isNext ? '<text class="fgb-rb-nextbadge" y="-32" text-anchor="middle">NEXT</text>' : ""}
          <g class="fgb-rb-card" transform="translate(${cardOffsetX}, 0)">
            <rect x="-65" y="-17" width="130" height="34" rx="6" class="fgb-rb-card-bg"/>
            <text class="fgb-rb-title" y="-1" text-anchor="middle">${esc(titleShort)}</text>
            <text class="fgb-rb-loc" y="13" text-anchor="middle">${esc(locShort)}</text>
          </g>
        </g>
      `;
    }).join("");

    container.innerHTML = `
      <div class="fgb-rb-header">
        <div class="fgb-rb-title-main">PERCORSO FGB · ROADBOOK</div>
        <div class="fgb-rb-sub">${events.length} ${events.length === 1 ? "TAPPA" : "TAPPE"}</div>
      </div>
      <div class="fgb-rb-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="fgb-rb-svg" preserveAspectRatio="xMidYMid meet" aria-label="Percorso tappe FGB">
          ${pathD ? `<path d="${pathD}" class="fgb-rb-path-base"/>` : ""}
          ${nextPathD ? `<path d="${nextPathD}" class="fgb-rb-path-next"/>` : ""}
          ${nodesHtml}
        </svg>
      </div>
    `;

    container.querySelectorAll(".fgb-rb-node").forEach((g) => {
      g.addEventListener("click", () => {
        const idx = parseInt(g.dataset.idx, 10);
        if (isNaN(idx)) return;
        if (rows[idx]) rows[idx].click();
        currentSelectedIdx = idx;
        setTimeout(() => {
          renderRoadbook();
          attachIcsButton();
        }, 80);
      });
    });
  };

  // ==================== MODULE 1 · ICS EXPORT (vetrina only) ====================
  const icsEscape = (s) =>
    String(s || "").replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");

  const buildIcs = (ev) => {
    const d = ev.date;
    const start = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    const uid = "fgb-" + d.getTime() + "-" + Math.random().toString(36).slice(2, 10);
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Fuori Giri Bikers//FGB//IT",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + uid + "@fuorigiribikers",
      "DTSTAMP:" + start + "T000000Z",
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + start,
      "SUMMARY:" + icsEscape(ev.title),
      "LOCATION:" + icsEscape(ev.location || "Campania"),
      "DESCRIPTION:" + icsEscape("Evento ufficiale Fuori Giri Bikers"),
      "END:VEVENT",
      "END:VCALENDAR"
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
        <svg class="fgb-xmas-tree" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <polygon points="12,2 5,12 9,12 6,18 18,18 15,12 19,12" fill="#0a2a10" stroke="#00f0ff" stroke-width="1"/>
          <circle cx="12" cy="5" r="1.5" fill="#ffd54f"/>
          <circle cx="9" cy="11" r="1" fill="#ff3b00"/>
          <circle cx="15" cy="11" r="1" fill="#ff3b00"/>
          <rect x="10" y="18" width="4" height="3" fill="#5a4028"/>
        </svg>
        <span>FGB WINTER EDITION</span>
      </div>
      <button type="button" class="fgb-xmas-switch" id="fgbXmasToggle" aria-pressed="false" aria-label="Attiva o disattiva modalità natalizia">
        <span class="fgb-xmas-switch-track"><span class="fgb-xmas-switch-knob"></span></span>
        <span class="fgb-xmas-switch-label">OFF</span>
      </button>
    `;

    const anchor = IS_VETRINA ? document.querySelector(".top-nav") : document.querySelector(".topbar");
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
    }

    const btn = document.getElementById("fgbXmasToggle");
    if (btn) {
      btn.addEventListener("click", () => {
        if (longPressConsumed) { longPressConsumed = false; return; }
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
      injectSnowRim();
      injectSantaHat();
      if (!prefersReduced) {
        initSnow();
        startSleighTimers();
      }
    } else {
      document.body.classList.remove("fgb-xmas-on");
      removeSnowRim();
      removeSantaHat();
      stopSnow();
      stopSleighTimers();
    }
    updateXmasLabel();
  };

  // ==================== SNOW RIM (on top edges of cards) ====================
  const injectSnowRim = () => {
    if (prefersReduced) return;
    const selectors = IS_VETRINA
      ? ".hero-box, .glass-card, .info-box, .cal-row"
      : ".glass-card, .item-card";
    document.querySelectorAll(selectors).forEach((el) => {
      if (el.querySelector(":scope > .fgb-snow-rim")) return;
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      const rim = document.createElement("div");
      rim.className = "fgb-snow-rim";
      rim.setAttribute("aria-hidden", "true");
      el.insertBefore(rim, el.firstChild);
    });
  };

  const removeSnowRim = () => {
    document.querySelectorAll(".fgb-snow-rim").forEach((el) => el.remove());
  };

  // ==================== SANTA HAT (top-left of logo) ====================
  const injectSantaHat = () => {
    if (prefersReduced) return;
    let target = null;

    if (IS_VETRINA) {
      // Put hat on .brand-link (parent of .brand-img — img can't have children)
      const img = document.querySelector(".brand-link .brand-img");
      target = img ? img.parentElement : document.querySelector(".brand-link");
    } else {
      // Put hat on .brand-emblem (div container)
      target = document.querySelector(".brand-cluster .brand-emblem");
    }
    if (!target) {
      target = document.querySelector(".brand-badge, .brand-logo, .topbar-brand, .brand-emblem, .brand-link");
    }
    if (!target) return;
    if (target.querySelector(".fgb-santa-hat")) return;

    const hat = document.createElement("div");
    hat.className = "fgb-santa-hat";
    hat.setAttribute("aria-hidden", "true");
    hat.innerHTML = `
      <svg viewBox="0 0 40 30" width="26" height="20" aria-hidden="true">
        <defs>
          <linearGradient id="fgbHatRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#e8142e"/>
            <stop offset="1" stop-color="#7a0010"/>
          </linearGradient>
        </defs>
        <path d="M 6 22 Q 6 6 20 3 Q 30 1 34 8 L 34 20 Q 32 18 28 20 Q 26 22 24 20 Q 20 18 16 20 Q 12 22 8 20 Q 6 22 6 22 Z" fill="url(#fgbHatRed)"/>
        <path d="M 6 22 Q 20 26 34 20 L 34 22 Q 20 26 6 24 Z" fill="#ffffff"/>
        <circle cx="34" cy="9" r="2.5" fill="#ffffff"/>
      </svg>
    `;
    if (getComputedStyle(target).position === "static") target.style.position = "relative";
    target.appendChild(hat);
    hat.addEventListener("click", onHatClick);
  };

  const removeSantaHat = () => {
    document.querySelectorAll(".fgb-santa-hat").forEach((el) => el.remove());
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
    const count = Math.max(25, Math.min(60, Math.floor(window.innerWidth / 32)));
    flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.8 + Math.random() * 2.2,
        vy: 0.4 + Math.random() * 1.2,
        vx: -0.3 + Math.random() * 0.6,
        alpha: 0.35 + Math.random() * 0.5,
        sway: Math.random() * Math.PI * 2
      });
    }
  };

  const loopSnow = () => {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const f of flakes) {
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.sway) * 0.3;
      f.sway += 0.02;
      if (f.y > window.innerHeight + 8) { f.y = -8; f.x = Math.random() * window.innerWidth; }
      if (f.x < -8) f.x = window.innerWidth + 8;
      if (f.x > window.innerWidth + 8) f.x = -8;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255," + f.alpha + ")";
      ctx.fill();
    }
    rafId = raf()(loopSnow);
  };

  const stopSnow = () => {
    if (rafId) { caf()(rafId); rafId = null; }
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }
    flakes = [];
    window.removeEventListener("resize", resizeSnow);
  };

  // ==================== SLEIGH FLYBY ====================
  const launchSleigh = () => {
    if (document.querySelector(".fgb-sleigh")) return;
    const el = document.createElement("div");
    el.className = "fgb-sleigh";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `
      <svg viewBox="0 0 260 50" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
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
        <path d="M 60 30 Q 30 26 6 32 Q 0 34 4 30 Q 18 22 42 24 Z" fill="url(#fgbSleighFire)" opacity="0.9"/>
        <path d="M 56 34 Q 28 34 12 40 Q 6 42 8 36 Q 20 30 38 30 Z" fill="#ffb300" opacity="0.65"/>
        <path d="M 60 30 L 128 26 Q 163 24 188 18 Q 203 14 208 16 Q 212 24 203 30 L 183 36 Q 148 42 106 42 L 70 42 Q 58 40 56 34 Z" fill="url(#fgbSleighBody)" stroke="url(#fgbSleighGold)" stroke-width="1"/>
        <path d="M 206 22 Q 216 16 222 10 Q 226 6 228 10 Q 226 18 212 26" fill="none" stroke="#c0c0c0" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 50 36 Q 40 38 34 34 Q 30 30 36 28" fill="none" stroke="#c0c0c0" stroke-width="2.5" stroke-linecap="round"/>
        <ellipse cx="128" cy="10" rx="14" ry="11" fill="#b80f2e"/>
        <circle cx="126" cy="-4" r="10" fill="#b80f2e" stroke="#7a0010" stroke-width="0.6"/>
        <path d="M 118 -4 Q 126 -8 136 -4 Q 136 2 126 2 Q 118 2 118 -4 Z" fill="#1a2a4a"/>
        <path d="M 120 -12 Q 126 -22 140 -18 Q 136 -14 130 -14 Z" fill="#b80f2e"/>
        <circle cx="140" cy="-18" r="2.5" fill="#ffffff"/>
        <circle cx="178" cy="24" r="1.5" fill="#ffd54f"/>
        <circle cx="158" cy="28" r="1.2" fill="#ffd54f"/>
        <circle cx="26" cy="28" r="2" fill="#ffd54f" opacity="0.85"/>
        <circle cx="14" cy="34" r="1.5" fill="#ff3b00" opacity="0.7"/>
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

  // ==================== EASTER EGGS ====================
  const onHatClick = () => {
    const now = Date.now();
    logoClicks = logoClicks.filter((t) => now - t < 3000);
    logoClicks.push(now);
    if (logoClicks.length >= 3) {
      logoClicks = [];
      triggerTurbo();
    }
  };

  const triggerTurbo = () => {
    playBells();
    sparkRain(60);
    showToast("MAPPA RENNA TURBO +46 CV SBLOCCATA");
    document.body.classList.add("fgb-turbo-boost");
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(() => {
      document.body.classList.remove("fgb-turbo-boost");
    }, 5000);
  };

  const triggerBoost = () => {
    if (!xmasOn) setXmas(true);
    playBells();
    document.body.classList.add("fgb-xmas-boost");
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(() => {
      document.body.classList.remove("fgb-xmas-boost");
    }, 4000);
    showToast("BOOST NATALIZIO FGB ATTIVATO");
    // Snow acceleration
    if (flakes && flakes.length) {
      flakes.forEach((f) => {
        f.vy *= 1.8;
        f.alpha = Math.min(1, f.alpha + 0.15);
      });
    }
  };

  const sparkRain = (count) => {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const s = document.createElement("div");
        s.className = "fgb-spark";
        s.style.left = Math.random() * 100 + "vw";
        s.style.top = Math.random() * 50 + "vh";
        const dx = (Math.random() - 0.5) * 200;
        const dy = 150 + Math.random() * 250;
        s.style.setProperty("--dx", dx + "px");
        s.style.setProperty("--dy", dy + "px");
        const color = Math.random() < 0.5 ? "#ffd54f" : "#00f0ff";
        s.style.background = color;
        s.style.boxShadow = "0 0 8px " + color;
        const size = 3 + Math.random() * 3;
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

  const playBells = () => {
    const c = ensureAudio();
    if (!c) return;
    const now = c.currentTime;
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      try {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(f, now);
        const t = now + i * 0.06;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + 1.3);
      } catch (e) {}
    });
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
      if (xmasOn && !prefersReduced) injectSnowRim();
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
        new MutationObserver(() => {
          setTimeout(attachIcsButton, 40);
        }).observe(photo, { childList: true, subtree: true });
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
        }, 500);
      }).observe(document.body, { childList: true, subtree: true });
    }
  };

  // ==================== STYLES ====================
  const injectStyles = () => {
    if (document.getElementById("fgb-season-pack-styles")) return;
    const s = document.createElement("style");
    s.id = "fgb-season-pack-styles";
    s.textContent = [
      /* ========== COUNTDOWN BANNER ========== */
      ".fgb-cd-banner { position: relative; margin: 16px 0; display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; padding: 12px 16px; border-radius: 16px; background: linear-gradient(135deg, rgba(10,16,30,0.94), rgba(16,24,44,0.9)); border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); box-shadow: 0 0 30px var(--accent-glow, rgba(0,240,255,0.48)), inset 0 1px 0 rgba(255,255,255,0.06); overflow: hidden; }",
      ".fgb-cd-banner > * { position: relative; z-index: 1; }",
      "@media (max-width: 720px) { .fgb-cd-banner { grid-template-columns: 1fr; gap: 10px; text-align: center; padding: 12px; } .fgb-cd-lights { justify-self: center; } .fgb-cd-timer { justify-self: center; } }",
      ".fgb-cd-lights { width: 132px; flex-shrink: 0; }",
      ".fgb-f1-lights { width: 100%; height: auto; display: block; }",
      ".fgb-f1-bulb { animation: fgbF1Pulse 1.6s ease-in-out infinite; }",
      "@keyframes fgbF1Pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }",
      ".fgb-cd-info { min-width: 0; }",
      ".fgb-cd-eyebrow { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.14em; color: var(--accent, #00f0ff); text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48)); margin-bottom: 3px; }",
      ".fgb-cd-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.05rem; font-weight: 800; color: #fff; line-height: 1.25; margin-bottom: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
      ".fgb-cd-meta { font-size: 0.76rem; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); letter-spacing: 0.03em; }",
      ".fgb-cd-timer { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }",
      ".fgb-cd-cell { display: flex; flex-direction: column; align-items: center; min-width: 42px; padding: 6px 5px; border-radius: 8px; background: rgba(4,8,16,0.74); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); }",
      ".fgb-cd-cell span { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.15rem; font-weight: 900; line-height: 1; color: var(--accent, #00f0ff); text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-cd-cell small { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.5rem; font-weight: 700; letter-spacing: 0.1em; color: var(--text-muted, #8aa0c0); margin-top: 2px; }",
      ".fgb-cd-sep { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1rem; font-weight: 900; color: var(--accent, #00f0ff); opacity: 0.5; }",

      /* ========== VIEW SWITCH ========== */
      ".fgb-view-switch { display: inline-flex; gap: 4px; margin-bottom: 10px; padding: 3px; border-radius: 999px; background: rgba(4,8,16,0.72); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }",
      ".fgb-vs-btn { border: none; background: transparent; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.72rem; padding: 7px 14px; border-radius: 999px; cursor: pointer; transition: all 0.2s ease; min-height: 32px; letter-spacing: 0.06em; }",
      ".fgb-vs-btn.active { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48)); }",

      /* ========== ROADBOOK ========== */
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
      ".fgb-rb-path-base { fill: none; stroke: var(--border-strong, rgba(0,240,255,0.48)); stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 6 8; opacity: 0.55; }",
      ".fgb-rb-path-next { fill: none; stroke: var(--accent, #00f0ff); stroke-width: 3.5; stroke-linecap: round; filter: drop-shadow(0 0 6px var(--accent-glow, rgba(0,240,255,0.48))); }",
      ".fgb-rb-node { cursor: pointer; color: var(--accent, #00f0ff); outline: none; }",
      ".fgb-rb-ring { fill: var(--bg-card, rgba(14,22,42,0.95)); stroke: currentColor; stroke-width: 2; transition: all 0.2s ease; }",
      ".fgb-rb-inner { fill: rgba(0,240,255,0.14); stroke: none; }",
      ".fgb-rb-node.is-past { color: #6a7490; }",
      ".fgb-rb-node.is-past .fgb-rb-inner { fill: rgba(120,130,150,0.16); }",
      ".fgb-rb-node.is-next { color: var(--accent, #00f0ff); }",
      ".fgb-rb-node.is-next .fgb-rb-inner { fill: rgba(0,240,255,0.32); }",
      ".fgb-rb-node.is-next .fgb-rb-ring { stroke-width: 2.6; filter: drop-shadow(0 0 8px var(--accent-glow, rgba(0,240,255,0.48))); }",
      ".fgb-rb-node.is-selected .fgb-rb-ring { stroke: #ffffff; stroke-width: 2.8; filter: drop-shadow(0 0 10px var(--accent-glow, rgba(0,240,255,0.48))); }",
      ".fgb-rb-node.is-selected .fgb-rb-inner { fill: rgba(0,240,255,0.5); }",
      ".fgb-rb-node:hover .fgb-rb-ring { filter: brightness(1.3); }",
      ".fgb-rb-node:focus-visible .fgb-rb-ring { stroke: #ffffff; }",
      ".fgb-rb-pulse { transform-origin: 0 0; animation: fgbRbPulse 1.8s ease-out infinite; pointer-events: none; }",
      "@keyframes fgbRbPulse { 0% { transform: scale(0.7); opacity: 0.85; } 100% { transform: scale(1.6); opacity: 0; } }",
      ".fgb-rb-day { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 16px; font-weight: 900; fill: #eef6ff; pointer-events: none; }",
      ".fgb-rb-node.is-past .fgb-rb-day { fill: #8aa0c0; }",
      ".fgb-rb-node.is-next .fgb-rb-day { fill: #ffffff; }",
      ".fgb-rb-mon { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 8px; font-weight: 700; fill: var(--accent, #00f0ff); letter-spacing: 0.1em; pointer-events: none; }",
      ".fgb-rb-node.is-past .fgb-rb-mon { fill: #8aa0c0; }",
      ".fgb-rb-nextbadge { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 9px; font-weight: 900; fill: var(--accent, #00f0ff); letter-spacing: 0.15em; pointer-events: none; }",
      ".fgb-rb-flag { pointer-events: none; }",
      ".fgb-rb-card { pointer-events: none; }",
      ".fgb-rb-card-bg { fill: rgba(10,16,30,0.94); stroke: rgba(0,240,255,0.35); stroke-width: 1; }",
      ".fgb-rb-title { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 10px; font-weight: 700; fill: #eef6ff; }",
      ".fgb-rb-loc { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 8px; font-weight: 600; fill: var(--text-muted, #8aa0c0); }",
      ".fgb-rb-node.is-next .fgb-rb-card-bg { stroke: rgba(0,240,255,0.75); fill: rgba(0,240,255,0.16); }",
      ".fgb-rb-node.is-past .fgb-rb-card-bg { stroke: rgba(120,130,150,0.35); }",

      /* ========== ICS BUTTON ========== */
      ".fgb-ics-btn { display: inline-flex; align-items: center; gap: 4px; margin-top: 10px; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); background: rgba(0,240,255,0.08); color: var(--accent, #00f0ff); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.76rem; cursor: pointer; transition: all 0.2s ease; min-height: 40px; letter-spacing: 0.04em; }",
      ".fgb-ics-btn:hover { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.48)); transform: translateY(-1px); }",

      /* ========== XMAS BAR ========== */
      ".fgb-xmas-bar { position: relative; z-index: 120; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 18px; margin: 0 auto; max-width: 1120px; width: calc(100% - 24px); border-radius: 0 0 14px 14px; background: linear-gradient(135deg, rgba(255,213,79,0.12), rgba(255,59,0,0.12)); border: 1px solid rgba(255,213,79,0.4); border-top: none; backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 6px 20px rgba(0,0,0,0.4); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.74rem; color: #fff; letter-spacing: 0.06em; }",
      "@media (max-width: 640px) { .fgb-xmas-bar { padding: 6px 12px; font-size: 0.68rem; gap: 8px; } }",
      ".fgb-xmas-label { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; }",
      ".fgb-xmas-tree { flex-shrink: 0; }",
      ".fgb-xmas-switch { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: none; cursor: pointer; padding: 2px; -webkit-tap-highlight-color: transparent; }",
      ".fgb-xmas-switch-track { position: relative; width: 44px; height: 22px; border-radius: 11px; background: #0a0a0a; border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); transition: all 0.3s ease; display: inline-block; }",
      ".fgb-xmas-switch-knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: linear-gradient(135deg, #4a4a50, #1a1a1e); transition: all 0.3s ease; box-shadow: 0 1px 3px rgba(0,0,0,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-track { background: linear-gradient(135deg, rgba(255,213,79,0.3), rgba(255,59,0,0.3)); border-color: #ffd54f; box-shadow: 0 0 14px rgba(255,213,79,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-knob { left: 24px; background: linear-gradient(135deg, #ffd54f, #ff9500); box-shadow: 0 0 10px #ffd54f; }",
      ".fgb-xmas-switch-label { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.68rem; font-weight: 900; color: var(--text-muted, #8aa0c0); letter-spacing: 0.08em; min-width: 24px; text-align: left; }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-label { color: #ffd54f; text-shadow: 0 0 8px rgba(255,213,79,0.6); }",

      /* ========== SNOW RIM ========== */
      ".fgb-snow-rim { position: absolute; top: 0; left: 0; right: 0; height: 8px; pointer-events: none; z-index: 3; border-radius: inherit; background: linear-gradient(to bottom, rgba(255,255,255,0.9), rgba(220,240,255,0.45) 55%, rgba(220,240,255,0.15) 80%, transparent 95%); opacity: 0.85; }",

      /* ========== SANTA HAT ========== */
      ".fgb-santa-hat { position: absolute; top: -12px; left: -8px; width: 26px; height: 20px; z-index: 10; cursor: pointer; transform: rotate(-18deg); transform-origin: bottom right; filter: drop-shadow(0 0 6px rgba(255,213,79,0.6)); transition: transform 0.2s ease; }",
      ".fgb-santa-hat:hover { transform: rotate(-18deg) scale(1.15); }",
      ".fgb-santa-hat svg { width: 100%; height: 100%; display: block; pointer-events: none; }",

      /* ========== SNOW CANVAS ========== */
      ".fgb-snow-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 9990; opacity: 0.9; }",

      /* ========== SLEIGH ========== */
      ".fgb-sleigh { position: fixed; top: 6px; left: -280px; width: 260px; height: 26px; pointer-events: none; z-index: 9991; opacity: 0.85; filter: drop-shadow(0 0 10px rgba(255,213,79,0.7)); animation: fgbSleighFly 12s linear forwards; }",
      ".fgb-sleigh svg { width: 100%; height: 100%; display: block; }",
      "@keyframes fgbSleighFly { 0% { left: -280px; } 100% { left: 100vw; } }",

      /* ========== SPARK ========== */
      ".fgb-spark { position: fixed; border-radius: 50%; pointer-events: none; z-index: 9992; animation: fgbSparkFly 1.9s cubic-bezier(0.2, 0.6, 0.4, 1) forwards; }",
      "@keyframes fgbSparkFly { 0% { transform: translate(0, 0) scale(1); opacity: 1; } 70% { opacity: 0.8; } 100% { transform: translate(var(--dx), var(--dy)) scale(0.3); opacity: 0; } }",

      /* ========== TOAST ========== */
      ".fgb-toast { position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 20px); padding: 12px 22px; border-radius: 14px; background: linear-gradient(135deg, rgba(255,213,79,0.95), rgba(255,59,0,0.95)); color: #041018; font-family: var(--font-display, 'Orbitron', sans-serif); font-weight: 800; font-size: 0.82rem; letter-spacing: 0.03em; box-shadow: 0 12px 30px rgba(0,0,0,0.6), 0 0 30px rgba(255,213,79,0.5); opacity: 0; transition: opacity 0.4s ease, transform 0.4s ease; z-index: 10001; text-align: center; max-width: 90vw; pointer-events: none; }",
      ".fgb-toast.is-show { opacity: 1; transform: translate(-50%, 0); }",

      /* ========== CARD GLOW WHEN XMAS ON ========== */
      "body.fgb-xmas-on .glass-card, body.fgb-xmas-on .hero-box, body.fgb-xmas-on .info-box, body.fgb-xmas-on .cal-row, body.fgb-xmas-on .item-card { outline: 1px solid rgba(255,213,79,0.28); outline-offset: 2px; }",

      /* ========== TURBO BOOST ========== */
      "body.fgb-turbo-boost .glass-card, body.fgb-turbo-boost .hero-box, body.fgb-turbo-boost .info-box, body.fgb-turbo-boost .cal-row, body.fgb-turbo-boost .item-card { animation: fgbTurboGlow 0.6s ease-in-out infinite alternate; }",
      "@keyframes fgbTurboGlow { from { box-shadow: 0 0 20px rgba(255,213,79,0.5), inset 0 0 15px rgba(255,213,79,0.15); } to { box-shadow: 0 0 30px rgba(255,213,79,0.85), inset 0 0 25px rgba(255,213,79,0.3); } }",

      /* ========== XMAS BOOST (STROBO BORDER) ========== */
      "body.fgb-xmas-boost .glass-card, body.fgb-xmas-boost .hero-box, body.fgb-xmas-boost .info-box, body.fgb-xmas-boost .cal-row, body.fgb-xmas-boost .item-card { animation: fgbXmasBoostBorder 0.5s ease-in-out infinite alternate; }",
      "@keyframes fgbXmasBoostBorder { from { outline: 2px solid #ffd54f; outline-offset: 3px; } to { outline: 2px solid #ff3b00; outline-offset: 3px; } }",

      /* ========== REDUCED MOTION ========== */
      "@media (prefers-reduced-motion: reduce) { .fgb-f1-bulb, .fgb-rb-pulse, .fgb-sleigh, .fgb-spark, .fgb-toast, body.fgb-turbo-boost .glass-card, body.fgb-xmas-boost .glass-card, body.fgb-turbo-boost .hero-box, body.fgb-xmas-boost .hero-box, body.fgb-turbo-boost .info-box, body.fgb-xmas-boost .info-box, body.fgb-turbo-boost .cal-row, body.fgb-xmas-boost .cal-row, body.fgb-turbo-boost .item-card, body.fgb-xmas-boost .item-card { animation: none !important; } .fgb-snow-canvas, .fgb-snow-rim { display: none !important; } }"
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
      if (currentView === "roadbook") {
        setTimeout(() => setView("roadbook"), 400);
      }
    }

    initObservers();

    // Retry render after dynamic content (cloud sync)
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
      version: "4.0.0",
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
      playBells: playBells,
      triggerTurbo: triggerTurbo,
      triggerBoost: triggerBoost
    };
  }
})();