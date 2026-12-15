/* ============================================================
   FUORI GIRI BIKERS · fgb-season-pack.js v3.0 AAA Edition
   Season Pack per vetrina.html e index.html.
   ZERO EMOJI · SVG/CANVAS VETTORIALI CUSTOM.

   MODULO 1 — CALENDARIO "GP CIRCUIT TELEMETRY"
     · Banner pit-wall con 5 luci F1 SVG + countdown 7-seg
     · Vista 📋 Lista | 🏁 Circuito (tracciato SVG realistico)
     · Waypoints tappe con radar pulse (--accent) e bandiera a scacchi
     · Export .ics in #calendarPhotoPreview

   MODULO 2 — CHRISTMAS CYBER-RACING EDITION
     · Neve 3D sui tetti delle card (SVG gradient + ghiaccioli)
     · Canvas nevicata con 3 piani di profondità + scroll modulation
     · Badge SVG Santa Biker (casco racing + cappello) in topbar
     · Moto-Slitta SVG volante ogni 40s con scia infuocata
     · Easter Egg 1: 3 tap sul casco -> Web Audio + spark storm + HUD
     · Easter Egg 2: "natale" / "46" / 1.5s long-press -> strobo boost
     · Switch racing ON/OFF persistente, default ON a dicembre
     · prefers-reduced-motion rispettato

   Zero modifiche a vetrina.js / app.js / admin.js / dati.js.
   ============================================================ */
(function () {
  "use strict";

  // ==================== CONFIG ====================
  var LS_XMAS = "fgb_season_xmas_on";
  var LS_VIEW = "fgb_season_cal_view";
  var SLEIGH_INTERVAL = 40000;
  var SLEIGH_FIRST_DELAY = 4000;
  var TOAST_MS = 5000;
  var LONG_PRESS_MS = 1500;

  // ==================== STATE ====================
  var currentView = "list";
  var xmasOn = false;
  var prefersReduced = false;
  var snowRaf = null;
  var snowCanvas = null;
  var snowCtx = null;
  var snowFlakes = [];
  var scrollVelocity = 0;
  var lastScrollY = 0;
  var santaTapTimes = [];
  var secretBuffer = "";
  var secretTimer = null;
  var longPressTimer = null;
  var audioCtx = null;
  var cdTimer = null;
  var sleighTimer = null;
  var firstSleighTimer = null;
  var updTimer = null;
  var toastTimer = null;
  var boostTimer = null;
  var snowRafActive = false;

  // ==================== UTILS ====================
  function pad2(n) {
    var v = Number(n) || 0;
    return v < 10 ? "0" + v : "" + v;
  }
  function pad4(n) {
    return String(Number(n) || 0).padStart(4, "0");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function dateKey(d) {
    if (!d || !d.getTime) return "";
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function formatItDate(d) {
    if (!d) return "";
    var M = [
      "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
      "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
    ];
    return d.getDate() + " " + M[d.getMonth()] + " " + d.getFullYear();
  }
  function formatShortDate(d) {
    if (!d) return "";
    return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1);
  }
  function slugify(s) {
    return (
      String(s || "evento")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "evento"
    );
  }
  function hasDirectChild(el, cls) {
    if (!el || !el.children) return false;
    for (var i = 0; i < el.children.length; i++) {
      if (el.children[i].classList && el.children[i].classList.contains(cls)) {
        return true;
      }
    }
    return false;
  }
  function rafLoop() {
    return window.requestAnimationFrame ||
      window.webkitRequestAnimationFrame ||
      function (cb) { return setTimeout(cb, 16); };
  }
  function rafCancel() {
    return window.cancelAnimationFrame ||
      window.webkitCancelAnimationFrame ||
      function (id) { clearTimeout(id); };
  }

  // ==================== DATE PARSER ====================
  var MONTHS_IT = {
    "gennaio": 0, "gen": 0,
    "febbraio": 1, "feb": 1,
    "marzo": 2, "mar": 2,
    "aprile": 3, "apr": 3,
    "maggio": 4, "mag": 4,
    "giugno": 5, "giu": 5,
    "luglio": 6, "lug": 6,
    "agosto": 7, "ago": 7,
    "settembre": 8, "set": 8,
    "ottobre": 9, "ott": 9,
    "novembre": 10, "nov": 10,
    "dicembre": 11, "dic": 11
  };
  var MONTH_RE = Object.keys(MONTHS_IT).join("|");

  function parseDateText(text) {
    if (!text) return null;
    var t = String(text);
    var m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      var d0 = new Date(+m[1], +m[2] - 1, +m[3]);
      if (!isNaN(d0.getTime())) return d0;
    }
    m = t.match(/(\d{1,2})[\/\.\-](\d{1,2})(?:[\/\.\-](\d{2,4}))?/);
    if (m) {
      var day = +m[1];
      var mon = +m[2] - 1;
      var yr = m[3] ? +m[3] : new Date().getFullYear();
      if (yr < 100) yr += 2000;
      if (day >= 1 && day <= 31 && mon >= 0 && mon <= 11) {
        var d1 = new Date(yr, mon, day);
        if (!isNaN(d1.getTime())) return d1;
      }
    }
    var re = new RegExp(
      "(\\d{1,2})(?:\\s*[\\-–]\\s*\\d{1,2})?\\s+(" + MONTH_RE + ")(?:\\s+(\\d{4}))?",
      "i"
    );
    m = t.match(re);
    if (m) {
      var dd = +m[1];
      var mm = MONTHS_IT[(m[2] || "").toLowerCase()];
      var yy = m[3] ? +m[3] : new Date().getFullYear();
      if (mm !== undefined && dd >= 1 && dd <= 31) {
        var d2 = new Date(yy, mm, dd);
        if (!isNaN(d2.getTime())) return d2;
      }
    }
    return null;
  }

  // ==================== EVENT EXTRACTION ====================
  function extractEventFromCalRow(el) {
    if (!el) return null;
    var dateText = "";
    var top = el.querySelector(".cal-row-top");
    if (top && top.children.length >= 1) {
      dateText = (top.children[0].textContent || "").trim();
    }
    if (!dateText) dateText = el.textContent || "";
    var title = "Evento FGB";
    var tEl = el.querySelector("strong, h3, h4");
    if (tEl) title = (tEl.textContent || "").trim() || title;
    var loc = "";
    var spans = el.querySelectorAll("span");
    for (var i = 0; i < spans.length; i++) {
      var sp = spans[i];
      if (top && top.contains(sp)) continue;
      var s = (sp.textContent || "").trim();
      if (s && s.length >= 2 && !parseDateText(s)) { loc = s; break; }
    }
    var date = parseDateText(dateText);
    return { date: date, dateText: dateText, title: title, location: loc, el: el };
  }

  function extractEventFromItemCard(el) {
    if (!el) return null;
    var text = (el.textContent || "").replace(/\s+/g, " ").trim();
    var date = parseDateText(text);
    if (!date) return null;
    var title = "Evento FGB";
    var tEl = el.querySelector("h3, h4, strong, .item-title");
    if (tEl) title = (tEl.textContent || "").trim() || title;
    var locM = text.match(/(?:localit[àa]|luogo|dove|presso)\s*[:\-]?\s*([^\n,;•|\.]{2,60})/i);
    var loc = locM ? locM[1].trim() : "";
    return { date: date, title: title, location: loc, el: el };
  }

  function extractEventFromPhotoPanel(panel) {
    if (!panel) return null;
    var h3 = panel.querySelector("h3");
    if (!h3) return null;
    var title = (h3.textContent || "").trim();
    var metaEl = h3.nextElementSibling;
    var metaText = metaEl ? (metaEl.textContent || "").trim() : "";
    var date = parseDateText(metaText);
    var loc = "";
    var parts = metaText.split("·");
    if (parts.length > 1) loc = parts.slice(1).join("·").trim();
    return { date: date, title: title, location: loc };
  }

  function getVetrinaEvents() {
    var rows = document.querySelectorAll(".cal-row");
    var out = [];
    rows.forEach(function (r) {
      var ev = extractEventFromCalRow(r);
      if (ev && ev.date) out.push(ev);
    });
    return out;
  }
  function getCockpitEvents() {
    var cards = document.querySelectorAll("#eventsGallery .item-card, #eventsGallery .featured-event");
    var out = [];
    cards.forEach(function (c) {
      var ev = extractEventFromItemCard(c);
      if (ev) out.push(ev);
    });
    return out;
  }
  function getEvents() {
    var v = getVetrinaEvents();
    if (v.length) return v;
    return getCockpitEvents();
  }

  // ==================== MODULE 1 · COUNTDOWN HUD ====================
  function getActiveScope() {
    var b = document.querySelector(".m-btn[data-cal-scope].active");
    return b ? (b.dataset.calScope || "programma") : "programma";
  }

  function buildF1LightsSvg() {
    return (
      '<svg class="fgb-f1-lights" viewBox="0 0 300 46" aria-hidden="true">' +
        "<defs>" +
          '<radialGradient id="fgbLightOn" cx="0.5" cy="0.4" r="0.6">' +
            '<stop offset="0%" stop-color="#ffb3b3"/>' +
            '<stop offset="35%" stop-color="#ff1744"/>' +
            '<stop offset="100%" stop-color="#7a0010"/>' +
          "</radialGradient>" +
          '<radialGradient id="fgbLightGlass" cx="0.35" cy="0.25" r="0.5">' +
            '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>' +
            '<stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>' +
          "</radialGradient>" +
          '<filter id="fgbLightGlow" x="-60%" y="-60%" width="220%" height="220%">' +
            '<feGaussianBlur stdDeviation="3" result="blur"/>' +
            "<feMerge>" +
              '<feMergeNode in="blur"/>' +
              '<feMergeNode in="SourceGraphic"/>' +
            "</feMerge>" +
          "</filter>" +
        "</defs>" +
        '<rect x="0" y="0" width="300" height="46" rx="6" fill="#0a0f1c" stroke="rgba(0,240,255,0.25)" stroke-width="1"/>' +
        [30, 90, 150, 210, 270].map(function (cx, i) {
          return (
            '<g transform="translate(' + cx + " 23)\">" +
              '<circle r="16" fill="#141a2a" stroke="#2a3448" stroke-width="1.5"/>' +
              '<circle class="fgb-light-on" r="12" fill="url(#fgbLightOn)" filter="url(#fgbLightGlow)" style="animation-delay:' + (i * 0.18) + 's"/>' +
              '<ellipse cx="-3" cy="-5" rx="4" ry="2" fill="url(#fgbLightGlass)"/>' +
            "</g>"
          );
        }).join("") +
      "</svg>"
    );
  }

  function renderCountdownBanner() {
    var scope = getActiveScope();
    var existing = document.getElementById("fgbCountdownBanner");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    if (scope === "passato") return;

    var events = getEvents();
    if (!events.length) return;
    var now = Date.now();
    var future = events.filter(function (e) { return e.date && e.date.getTime() > now; });
    future.sort(function (a, b) { return a.date - b.date; });

    var banner = document.createElement("div");
    banner.id = "fgbCountdownBanner";
    banner.className = "fgb-countdown-banner";

    if (!future.length) {
      banner.innerHTML =
        '<div class="fgb-hud-inner">' +
          '<div class="fgb-hud-lights">' + buildF1LightsSvg() + "</div>" +
          '<div class="fgb-hud-empty">Nessuna uscita in programma al momento</div>' +
        "</div>";
    } else {
      var next = future[0];
      banner.innerHTML =
        '<div class="fgb-hud-inner">' +
          '<div class="fgb-hud-lights">' + buildF1LightsSvg() + "</div>" +
          '<div class="fgb-hud-info">' +
            '<div class="fgb-hud-label">PROSSIMO GP · APPUNTAMENTO UFFICIALE</div>' +
            '<div class="fgb-hud-title">' + esc(next.title) + "</div>" +
            '<div class="fgb-hud-meta">' +
              esc(formatItDate(next.date)) +
              (next.location ? " · " + esc(next.location) : "") +
            "</div>" +
          "</div>" +
          '<div class="fgb-hud-countdown" data-fgb-cd="' + next.date.getTime() + '">' +
            '<div class="fgb-hud-cell"><span class="fgb-hud-val" data-unit="d">00</span><span class="fgb-hud-lbl">GIORNI</span></div>' +
            '<div class="fgb-hud-sep">:</div>' +
            '<div class="fgb-hud-cell"><span class="fgb-hud-val" data-unit="h">00</span><span class="fgb-hud-lbl">ORE</span></div>' +
            '<div class="fgb-hud-sep">:</div>' +
            '<div class="fgb-hud-cell"><span class="fgb-hud-val" data-unit="m">00</span><span class="fgb-hud-lbl">MIN</span></div>' +
            '<div class="fgb-hud-sep">:</div>' +
            '<div class="fgb-hud-cell"><span class="fgb-hud-val" data-unit="s">00</span><span class="fgb-hud-lbl">SEC</span></div>' +
          "</div>" +
        "</div>";
    }

    var calSection = document.getElementById("calendario");
    if (calSection) {
      var secTop = calSection.querySelector(".sec-top");
      if (secTop && secTop.nextSibling) {
        calSection.insertBefore(banner, secTop.nextSibling);
      } else {
        calSection.insertBefore(banner, calSection.firstChild);
      }
    } else {
      var eg = document.getElementById("eventsGallery");
      if (eg) {
        var card = eg.closest(".glass-card");
        if (card && card.parentNode) card.parentNode.insertBefore(banner, card);
      } else {
        var page1 = document.getElementById("page-1");
        if (page1) {
          var ph = page1.querySelector(".page-header");
          if (ph && ph.nextSibling) page1.insertBefore(banner, ph.nextSibling);
          else page1.insertBefore(banner, page1.firstChild);
        }
      }
    }
    startCountdownTick();
  }

  function startCountdownTick() {
    if (cdTimer) clearInterval(cdTimer);
    var tick = function () {
      var els = document.querySelectorAll("[data-fgb-cd]");
      els.forEach(function (el) {
        var target = parseInt(el.dataset.fgbCd, 10);
        if (!target) return;
        var diff = target - Date.now();
        if (diff < 0) diff = 0;
        var s = Math.floor(diff / 1000);
        var dd = Math.floor(s / 86400);
        var hh = Math.floor((s % 86400) / 3600);
        var mm = Math.floor((s % 3600) / 60);
        var ss = s % 60;
        var map = { d: dd, h: hh, m: mm, s: ss };
        el.querySelectorAll(".fgb-hud-val").forEach(function (v) {
          var u = v.dataset.unit;
          if (u in map) v.textContent = pad2(map[u]);
        });
      });
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  // ==================== MODULE 1 · VIEW SWITCH ====================
  function injectViewSwitch() {
    if (document.getElementById("fgbViewSwitch")) return;
    var monthBar = document.getElementById("monthFilterBar");
    var eg = document.getElementById("eventsGallery");
    var targetAnchor = monthBar || eg;
    if (!targetAnchor || !targetAnchor.parentNode) return;

    var sw = document.createElement("div");
    sw.id = "fgbViewSwitch";
    sw.className = "fgb-view-switch";
    sw.setAttribute("role", "tablist");
    sw.setAttribute("aria-label", "Modalita vista calendario");

    var listBtn = document.createElement("button");
    listBtn.type = "button";
    listBtn.className = "fgb-vs-btn active";
    listBtn.dataset.view = "list";
    listBtn.setAttribute("role", "tab");
    listBtn.setAttribute("aria-selected", "true");
    listBtn.textContent = "LISTA";

    var circuitBtn = document.createElement("button");
    circuitBtn.type = "button";
    circuitBtn.className = "fgb-vs-btn";
    circuitBtn.dataset.view = "circuit";
    circuitBtn.setAttribute("role", "tab");
    circuitBtn.setAttribute("aria-selected", "false");
    circuitBtn.innerHTML =
      '<svg viewBox="0 0 24 12" width="20" height="10" aria-hidden="true" style="vertical-align:middle;margin-right:4px;">' +
        '<rect x="0" y="0" width="3" height="3" fill="currentColor"/>' +
        '<rect x="6" y="0" width="3" height="3" fill="currentColor"/>' +
        '<rect x="12" y="0" width="3" height="3" fill="currentColor"/>' +
        '<rect x="18" y="0" width="3" height="3" fill="currentColor"/>' +
        '<rect x="3" y="3" width="3" height="3" fill="currentColor"/>' +
        '<rect x="9" y="3" width="3" height="3" fill="currentColor"/>' +
        '<rect x="15" y="3" width="3" height="3" fill="currentColor"/>' +
        '<rect x="21" y="3" width="3" height="3" fill="currentColor"/>' +
        '<rect x="0" y="6" width="3" height="3" fill="currentColor"/>' +
        '<rect x="6" y="6" width="3" height="3" fill="currentColor"/>' +
        '<rect x="12" y="6" width="3" height="3" fill="currentColor"/>' +
        '<rect x="18" y="6" width="3" height="3" fill="currentColor"/>' +
        '<rect x="3" y="9" width="3" height="3" fill="currentColor"/>' +
        '<rect x="9" y="9" width="3" height="3" fill="currentColor"/>' +
        '<rect x="15" y="9" width="3" height="3" fill="currentColor"/>' +
        '<rect x="21" y="9" width="3" height="3" fill="currentColor"/>' +
      "</svg>CIRCUITO";

    sw.appendChild(listBtn);
    sw.appendChild(circuitBtn);
    if (monthBar) {
      monthBar.parentNode.insertBefore(sw, monthBar.nextSibling);
    } else if (eg) {
      eg.parentNode.insertBefore(sw, eg);
    }

    sw.querySelectorAll(".fgb-vs-btn").forEach(function (btn) {
      btn.addEventListener("click", function () { setViewMode(btn.dataset.view); });
    });

    var split = document.querySelector(".calendar-split");
    if (split && !document.getElementById("fgbCircuitView")) {
      var circuit = document.createElement("div");
      circuit.id = "fgbCircuitView";
      circuit.className = "fgb-circuit-view";
      circuit.style.display = "none";
      split.appendChild(circuit);
    } else if (eg && !document.getElementById("fgbCircuitView")) {
      var circuitCk = document.createElement("div");
      circuitCk.id = "fgbCircuitView";
      circuitCk.className = "fgb-circuit-view";
      circuitCk.style.display = "none";
      circuitCk.style.marginTop = "10px";
      eg.parentNode.insertBefore(circuitCk, eg);
    }
  }

  function setViewMode(mode) {
    currentView = mode === "circuit" ? "circuit" : "list";
    try { localStorage.setItem(LS_VIEW, currentView); } catch (_) {}

    var list = document.getElementById("calendarItemsList") || document.getElementById("eventsGallery");
    var circuit = document.getElementById("fgbCircuitView");
    if (list) list.style.display = currentView === "circuit" ? "none" : "";
    if (circuit) circuit.style.display = currentView === "circuit" ? "block" : "none";

    document.querySelectorAll(".fgb-vs-btn").forEach(function (b) {
      var active = b.dataset.view === currentView;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (currentView === "circuit") renderCircuit();
    else syncCircuitSelection();
  }

  // ==================== MODULE 1 · CIRCUIT SVG ====================
  // Realistic track path (viewBox 0 0 1000 560)
  var TRACK_OUTER_D =
    "M 200 90 L 700 90 " +
    "C 810 90 860 140 860 220 " +
    "L 860 340 " +
    "C 860 420 810 470 700 470 " +
    "L 550 470 " +
    "C 520 470 500 460 495 440 " +
    "C 490 420 480 420 470 440 " +
    "C 460 460 440 470 410 470 " +
    "L 320 470 " +
    "C 210 470 160 420 160 340 " +
    "L 160 220 " +
    "C 160 140 210 90 320 90 Z";

  var TRACK_INNER_D =
    "M 220 130 L 680 130 " +
    "C 760 130 800 160 800 220 " +
    "L 800 340 " +
    "C 800 400 760 430 680 430 " +
    "L 560 430 " +
    "C 540 430 520 420 515 405 " +
    "C 510 390 500 390 495 405 " +
    "C 490 420 470 430 450 430 " +
    "L 340 430 " +
    "C 260 430 220 400 220 340 " +
    "L 220 220 " +
    "C 220 160 260 130 340 130 Z";

  var TRACK_CENTER_D =
    "M 210 110 L 690 110 " +
    "C 785 110 830 150 830 220 " +
    "L 830 340 " +
    "C 830 410 785 450 690 450 " +
    "L 555 450 " +
    "C 530 450 510 440 505 422 " +
    "C 500 408 490 408 485 422 " +
    "C 480 440 460 450 430 450 " +
    "L 330 450 " +
    "C 235 450 190 410 190 340 " +
    "L 190 220 " +
    "C 190 150 235 110 330 110 Z";

  var CIRCUIT_WP = [
    { x: 760, y: 110, label: "T1" },
    { x: 830, y: 220, label: "T2" },
    { x: 830, y: 340, label: "T3" },
    { x: 700, y: 450, label: "T4" },
    { x: 500, y: 450, label: "T5" },
    { x: 300, y: 450, label: "T6" },
    { x: 190, y: 340, label: "T7" },
    { x: 190, y: 220, label: "T8" }
  ];

  function renderCircuit() {
    var container = document.getElementById("fgbCircuitView");
    if (!container) return;
    var events = getEvents();
    var now = Date.now();
    var nextIdx = -1;
    for (var i = 0; i < events.length; i++) {
      if (events[i].date && events[i].date.getTime() > now) { nextIdx = i; break; }
    }
    container.innerHTML = buildCircuitSvg(events, nextIdx);
    container.querySelectorAll(".fgb-circuit-marker").forEach(function (g) {
      g.addEventListener("click", function () {
        var idx = parseInt(g.dataset.evIdx, 10);
        if (!isNaN(idx)) selectEventByIndex(idx);
      });
    });
    syncCircuitSelection();
  }

  function buildCircuitSvg(events, nextIdx) {
    var markers = "";
    events.forEach(function (ev, i) {
      var pos = CIRCUIT_WP[i % CIRCUIT_WP.length];
      var isNext = i === nextIdx;
      var isPast = ev.date && ev.date.getTime() < Date.now();
      var cls = "fgb-circuit-marker";
      if (isNext) cls += " is-next";
      if (isPast) cls += " is-past";

      var dateLbl = ev.date ? formatShortDate(ev.date) : "TBD";
      var shortTitle = (ev.title || "").slice(0, 14);

      markers +=
        '<g class="' + cls + '" data-ev-idx="' + i + '" transform="translate(' + pos.x + " " + pos.y + ')" role="button" tabindex="0">' +
          (isNext
            ? '<circle r="28" class="fgb-wp-pulse" fill="none" stroke="#00f0ff" stroke-width="2"/>' +
              '<circle r="28" class="fgb-wp-pulse fgb-wp-pulse-2" fill="none" stroke="#00f0ff" stroke-width="1.2"/>'
            : "") +
          '<circle r="16" class="fgb-wp-core ' + (isPast ? "is-past" : "") + (isNext ? " is-next" : "") + '"/>' +
          '<text class="fgb-wp-num" y="4" text-anchor="middle">' + (i + 1) + "</text>" +
          (isPast
            ? '<g transform="translate(12 -12) scale(0.35)" class="fgb-wp-flag">' +
                '<rect x="0" y="0" width="8" height="8" fill="#fff"/>' +
                '<rect x="8" y="0" width="8" height="8" fill="#111"/>' +
                '<rect x="16" y="0" width="8" height="8" fill="#fff"/>' +
                '<rect x="0" y="8" width="8" height="8" fill="#111"/>' +
                '<rect x="8" y="8" width="8" height="8" fill="#fff"/>' +
                '<rect x="16" y="8" width="8" height="8" fill="#111"/>' +
                '<rect x="0" y="16" width="8" height="8" fill="#fff"/>' +
                '<rect x="8" y="16" width="8" height="8" fill="#111"/>' +
                '<rect x="16" y="16" width="8" height="8" fill="#fff"/>' +
              "</g>"
            : "") +
          '<g class="fgb-wp-label" transform="translate(0 -34)">' +
            '<rect x="-40" y="-14" width="80" height="26" rx="6" class="fgb-wp-label-bg ' + (isNext ? "is-next" : "") + '"/>' +
            '<text y="-2" text-anchor="middle" class="fgb-wp-date">' + esc(dateLbl) + "</text>" +
            '<text y="9" text-anchor="middle" class="fgb-wp-title">' + esc(shortTitle) + "</text>" +
          "</g>" +
        "</g>";
    });

    return (
      '<div class="fgb-circuit-wrap">' +
        '<div class="fgb-circuit-header">' +
          '<div class="fgb-circuit-title">CIRCUITO FGB · PADDOCK TELEMETRY</div>' +
          '<div class="fgb-circuit-sub">' + events.length + " TAPPE REGISTRATE</div>" +
        "</div>" +
        '<div class="fgb-circuit-svg-wrap">' +
          '<svg viewBox="0 0 1000 560" class="fgb-circuit-svg" preserveAspectRatio="xMidYMid meet" aria-label="Tracciato circuito FGB">' +
            "<defs>" +
              '<linearGradient id="fgbAsphalt" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0" stop-color="#2a2a2e"/>' +
                '<stop offset="50%" stop-color="#1a1a1e"/>' +
                '<stop offset="100%" stop-color="#0e0e12"/>' +
              "</linearGradient>" +
              '<linearGradient id="fgbGrass" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0" stop-color="#0a2410"/>' +
                '<stop offset="100%" stop-color="#04110a"/>' +
              "</linearGradient>" +
              '<pattern id="fgbChecker" patternUnits="userSpaceOnUse" width="16" height="16">' +
                '<rect width="8" height="8" fill="#f0f0f0"/>' +
                '<rect x="8" y="8" width="8" height="8" fill="#f0f0f0"/>' +
                '<rect x="8" y="0" width="8" height="8" fill="#111"/>' +
                '<rect x="0" y="8" width="8" height="8" fill="#111"/>' +
              "</pattern>" +
              '<pattern id="fgbGravel" patternUnits="userSpaceOnUse" width="6" height="6">' +
                '<rect width="6" height="6" fill="#3a2a1a"/>' +
                '<circle cx="2" cy="2" r="0.8" fill="#5a4028"/>' +
                '<circle cx="4" cy="4" r="0.6" fill="#4a3520"/>' +
              "</pattern>" +
            "</defs>" +
            // Grass base
            '<rect x="0" y="0" width="1000" height="560" fill="url(#fgbGrass)"/>' +
            // Gravel runoffs (outer border around track)
            '<path d="' + TRACK_OUTER_D + '" fill="none" stroke="url(#fgbGravel)" stroke-width="70" stroke-linejoin="round"/>' +
            // Track surface (asphalt between outer and inner)
            '<path d="' + TRACK_OUTER_D + '" fill="none" stroke="url(#fgbAsphalt)" stroke-width="60" stroke-linejoin="round"/>' +
            // White edge lines (outer and inner)
            '<path d="' + TRACK_OUTER_D + '" fill="none" stroke="#e8e8ec" stroke-width="2" opacity="0.7"/>' +
            '<path d="' + TRACK_INNER_D + '" fill="none" stroke="#e8e8ec" stroke-width="2" opacity="0.7"/>' +
            // Inner grass
            '<path d="' + TRACK_INNER_D + '" fill="url(#fgbGrass)" stroke="#0a2410" stroke-width="1"/>' +
            // Racing line (ideal trajectory)
            '<path d="' + TRACK_CENTER_D + '" fill="none" stroke="#00f0ff" stroke-width="1.5" stroke-dasharray="8 12" opacity="0.35"/>' +
            // Curbs (red/white dashed on corners) — using stroke-dasharray on outline
            '<path d="' + TRACK_OUTER_D + '" fill="none" stroke="#ff3b00" stroke-width="4" stroke-dasharray="14 14" opacity="0.75"/>' +
            '<path d="' + TRACK_INNER_D + '" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="10 10" opacity="0.65"/>' +
            // Start/Finish line
            '<rect x="430" y="60" width="120" height="40" fill="url(#fgbChecker)" opacity="0.95"/>' +
            '<text x="490" y="54" text-anchor="middle" class="fgb-circuit-start-txt">START / FINISH</text>' +
            // F1 start lights near start
            '<g transform="translate(490 30)">' +
              '<rect x="-90" y="-14" width="180" height="28" rx="6" fill="#0a0f1c" stroke="rgba(0,240,255,0.35)" stroke-width="1"/>' +
              [-60, -30, 0, 30, 60].map(function (x, i) {
                return (
                  '<g transform="translate(' + x + " 0)\">" +
                    '<circle r="9" fill="#1a1a1e" stroke="#2a2a30" stroke-width="1"/>' +
                    '<circle class="fgb-start-light" r="6" fill="#ff1744" style="animation-delay:' + (i * 0.2) + 's"/>' +
                    '<ellipse cx="-1.5" cy="-2.5" rx="2" ry="1" fill="#ffffff" opacity="0.5"/>' +
                  "</g>"
                );
              }).join("") +
            "</g>" +
            // Direction arrows on straights
            '<g transform="translate(500 110)" opacity="0.5">' +
              '<path d="M -12 0 L 12 0 M 4 -6 L 12 0 L 4 6" stroke="#00f0ff" stroke-width="2" fill="none"/>' +
            "</g>" +
            '<g transform="translate(680 450)" opacity="0.5">' +
              '<path d="M 12 0 L -12 0 M -4 -6 L -12 0 L -4 6" stroke="#00f0ff" stroke-width="2" fill="none"/>' +
            "</g>" +
            // Waypoint markers
            '<g class="fgb-circuit-markers">' + markers + "</g>" +
          "</svg>" +
        "</div>" +
      "</div>"
    );
  }

  function selectEventByIndex(idx) {
    var rows = document.querySelectorAll(".cal-row");
    if (idx < 0 || idx >= rows.length) return;
    rows[idx].click();
    setTimeout(syncCircuitSelection, 60);
  }

  function syncCircuitSelection() {
    var container = document.getElementById("fgbCircuitView");
    if (!container) return;
    var selected = document.querySelector(".cal-row.selected");
    if (!selected) return;
    var rows = Array.prototype.slice.call(document.querySelectorAll(".cal-row"));
    var idx = rows.indexOf(selected);
    if (idx < 0) return;
    container.querySelectorAll(".fgb-circuit-marker").forEach(function (g) {
      var isSel = parseInt(g.dataset.evIdx, 10) === idx;
      g.classList.toggle("is-selected", isSel);
    });
  }

  // ==================== MODULE 1 · ICS EXPORT ====================
  function escapeIcs(s) {
    return String(s || "")
      .replace(/\\/g, "\\\\")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;")
      .replace(/\n/g, "\\n");
  }
  function formatIcsStamp(d) {
    return pad4(d.getUTCFullYear()) + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) +
      "T" + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + "Z";
  }
  function buildIcs(event) {
    var d = event.date;
    var start = pad4(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate());
    var uid = "fgb-" + d.getTime() + "-" + Math.random().toString(36).slice(2, 10);
    var stamp = formatIcsStamp(new Date());
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Fuori Giri Bikers//FGB Calendar//IT",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + uid + "@fuorigiribikers",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + start,
      "SUMMARY:" + escapeIcs(event.title || "Evento FGB"),
      "LOCATION:" + escapeIcs(event.location || "Campania"),
      "DESCRIPTION:" + escapeIcs("Evento ufficiale Fuori Giri Bikers"),
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
  }
  function downloadIcs(event) {
    if (!event || !event.date) return;
    try {
      var ics = buildIcs(event);
      var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "fgb-" + slugify(event.title) + ".ics";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 200);
    } catch (_) {}
  }
  function attachIcsToPhotoPanel() {
    var panel = document.getElementById("calendarPhotoPreview");
    if (!panel) return;
    var old = panel.querySelector(".fgb-ics-btn");
    if (old) old.remove();
    var ev = extractEventFromPhotoPanel(panel);
    if (!ev || !ev.date) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fgb-ics-btn";
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" style="vertical-align:middle;margin-right:4px;">' +
        '<rect x="1" y="2" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
        '<line x1="1" y1="6" x2="15" y2="6" stroke="currentColor" stroke-width="1.5"/>' +
        '<circle cx="4" cy="9.5" r="1" fill="currentColor"/>' +
        '<circle cx="8" cy="9.5" r="1" fill="currentColor"/>' +
        '<circle cx="12" cy="9.5" r="1" fill="currentColor"/>' +
      "</svg>SALVA IN CALENDARIO (.ICS)";
    btn.addEventListener("click", function () { downloadIcs(ev); });
    panel.appendChild(btn);
  }

  // ==================== MODULE 2 · XMAS EDITION ====================
  function detectReducedMotion() {
    try {
      prefersReduced = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) { prefersReduced = false; }
  }
  function getInitialXmasState() {
    try {
      var stored = localStorage.getItem(LS_XMAS);
      if (stored === "true") return true;
      if (stored === "false") return false;
    } catch (_) {}
    return new Date().getMonth() === 11;
  }

  // ---- ROOF SNOW SVG ----
  var SNOW_ROOF_SELECTORS =
    ".welcome-gate-card, .hero-box, .glass-card, .info-box, .cal-row, .item-card, .fgb-cd-inner, .fgb-hud-inner, .topbar, .top-nav, .cookie-gate-card";

  function injectSnowRoofs() {
    if (prefersReduced) return;
    document.querySelectorAll(SNOW_ROOF_SELECTORS).forEach(function (el) {
      if (hasDirectChild(el, "fgb-snow-roof")) return;
      var svgNS = "http://www.w3.org/2000/svg";
      var id = "fgbSnow_" + Math.random().toString(36).slice(2, 8);
      var svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("class", "fgb-snow-roof");
      svg.setAttribute("viewBox", "0 0 200 18");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      var defs = document.createElementNS(svgNS, "defs");
      var grad = document.createElementNS(svgNS, "linearGradient");
      grad.setAttribute("id", id);
      grad.setAttribute("x1", "0");
      grad.setAttribute("y1", "0");
      grad.setAttribute("x2", "0");
      grad.setAttribute("y2", "1");
      [
        { offset: "0", color: "#ffffff", opacity: "1" },
        { offset: "0.55", color: "#e8f4ff", opacity: "1" },
        { offset: "1", color: "#cceeff", opacity: "0" }
      ].forEach(function (s) {
        var stop = document.createElementNS(svgNS, "stop");
        stop.setAttribute("offset", s.offset);
        stop.setAttribute("stop-color", s.color);
        stop.setAttribute("stop-opacity", s.opacity);
        grad.appendChild(stop);
      });
      defs.appendChild(grad);
      svg.appendChild(defs);
      var path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", "M 0 18 Q 10 3 20 8 Q 30 3 40 9 Q 50 1 60 7 Q 70 3 80 10 Q 90 2 100 8 Q 110 3 120 9 Q 130 2 140 10 Q 150 3 160 8 Q 170 1 180 9 Q 190 3 200 18 Z");
      path.setAttribute("fill", "url(#" + id + ")");
      svg.appendChild(path);
      el.insertBefore(svg, el.firstChild);
    });
  }
  function removeSnowRoofs() {
    document.querySelectorAll(".fgb-snow-roof").forEach(function (s) {
      if (s.parentNode) s.parentNode.removeChild(s);
    });
  }

  // ---- CANVAS SNOW WITH DEPTH ----
  function initSnow() {
    if (snowCanvas) return;
    snowCanvas = document.createElement("canvas");
    snowCanvas.className = "fgb-snow-canvas";
    snowCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(snowCanvas);
    snowCtx = snowCanvas.getContext("2d");
    if (!snowCtx) return;
    resizeSnow();
    window.addEventListener("resize", resizeSnow, { passive: true });
    window.addEventListener("scroll", onScrollSnow, { passive: true });
    populateSnow();
    snowRafActive = true;
    loopSnow();
  }
  function resizeSnow() {
    if (!snowCanvas || !snowCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowCanvas.width = Math.floor(window.innerWidth * dpr);
    snowCanvas.height = Math.floor(window.innerHeight * dpr);
    snowCanvas.style.width = window.innerWidth + "px";
    snowCanvas.style.height = window.innerHeight + "px";
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function onScrollSnow() {
    var now = window.scrollY;
    scrollVelocity = Math.max(-8, Math.min(8, (now - lastScrollY) * 0.05));
    lastScrollY = now;
  }
  function populateSnow() {
    var layers = [
      { count: 40, rMin: 0.6, rMax: 1.3, alphaMin: 0.18, alphaMax: 0.32, speed: 0.35, layer: 0 },
      { count: 30, rMin: 1.3, rMax: 2.2, alphaMin: 0.35, alphaMax: 0.55, speed: 0.75, layer: 1 },
      { count: 18, rMin: 2.2, rMax: 3.8, alphaMin: 0.55, alphaMax: 0.85, speed: 1.35, layer: 2 }
    ];
    snowFlakes = [];
    layers.forEach(function (L) {
      var w = window.innerWidth, h = window.innerHeight;
      for (var i = 0; i < L.count; i++) {
        snowFlakes.push({
          layer: L.layer,
          x: Math.random() * w,
          y: Math.random() * h,
          r: L.rMin + Math.random() * (L.rMax - L.rMin),
          vy: L.speed * (0.75 + Math.random() * 0.5),
          vx: -0.25 + Math.random() * 0.5,
          alpha: L.alphaMin + Math.random() * (L.alphaMax - L.alphaMin),
          sway: Math.random() * Math.PI * 2
        });
      }
    });
  }
  function loopSnow() {
    if (!snowCtx || !snowCanvas || !snowRafActive) return;
    var w = window.innerWidth, h = window.innerHeight;
    snowCtx.clearRect(0, 0, w, h);

    // scroll velocity decay
    scrollVelocity *= 0.92;
    if (Math.abs(scrollVelocity) < 0.02) scrollVelocity = 0;

    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      var boost = f.layer === 2 ? 1.6 : f.layer === 1 ? 1.15 : 0.85;
      f.y += (f.vy + scrollVelocity * boost) * (f.layer === 0 ? 1 : 1);
      f.x += f.vx + Math.sin(f.sway) * 0.35;
      f.sway += 0.02;

      if (f.y > h + 10) { f.y = -10; f.x = Math.random() * w; }
      if (f.y < -10) { f.y = h + 10; f.x = Math.random() * w; }
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;

      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fillStyle = "rgba(255,255,255," + f.alpha + ")";
      snowCtx.fill();

      // subtle glow on closest layer
      if (f.layer === 2 && f.r > 2.8) {
        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.r * 1.8, 0, Math.PI * 2);
        var g = snowCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.8);
        g.addColorStop(0, "rgba(255,255,255," + (f.alpha * 0.4) + ")");
        g.addColorStop(1, "rgba(255,255,255,0)");
        snowCtx.fillStyle = g;
        snowCtx.fill();
      }
    }
    snowRaf = rafLoop()(loopSnow);
  }
  function stopSnow() {
    snowRafActive = false;
    if (snowRaf) { rafCancel()(snowRaf); snowRaf = null; }
    window.removeEventListener("scroll", onScrollSnow);
    if (snowCanvas && snowCanvas.parentNode) snowCanvas.parentNode.removeChild(snowCanvas);
    snowCanvas = null;
    snowCtx = null;
    snowFlakes = [];
  }

  // ---- SANTA BIKER BADGE ----
  function initSantaBadge() {
    if (document.getElementById("fgbSantaBadge")) return;
    var host = document.querySelector(".topbar") || document.querySelector(".top-nav");
    if (!host) return;
    var btn = document.createElement("button");
    btn.id = "fgbSantaBadge";
    btn.type = "button";
    btn.className = "fgb-santa-badge";
    btn.setAttribute("aria-label", "Santa Biker");
    btn.innerHTML =
      '<svg viewBox="0 0 64 72" aria-hidden="true">' +
        "<defs>" +
          '<linearGradient id="fgbHelmetRed" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#e8142e"/>' +
            '<stop offset="0.5" stop-color="#b80f2e"/>' +
            '<stop offset="1" stop-color="#7a0010"/>' +
          "</linearGradient>" +
          '<linearGradient id="fgbHelmetGold" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#ffec8b"/>' +
            '<stop offset="1" stop-color="#ffd54f"/>' +
          "</linearGradient>" +
          '<linearGradient id="fgbVisor" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#3a5a8a"/>' +
            '<stop offset="0.5" stop-color="#1a2a4a"/>' +
            '<stop offset="1" stop-color="#0a0f1c"/>' +
          "</linearGradient>" +
        "</defs>" +
        // Santa hat (behind helmet)
        '<path d="M 14 20 Q 18 2 38 4 Q 46 4 52 12 Q 54 18 48 22 Q 40 20 32 20 L 18 22 Z" fill="#b80f2e" stroke="#7a0010" stroke-width="0.6"/>' +
        '<circle cx="50" cy="10" r="4" fill="#ffffff"/>' +
        // Helmet base
        '<path d="M 14 26 Q 12 40 16 52 Q 20 60 32 62 Q 46 60 50 50 Q 52 38 48 26 Q 38 22 30 24 Q 20 24 14 26 Z" fill="url(#fgbHelmetRed)"/>' +
        // Gold stripe
        '<path d="M 16 42 Q 30 37 48 42" stroke="url(#fgbHelmetGold)" stroke-width="3" fill="none"/>' +
        // Visor
        '<path d="M 18 40 Q 30 34 46 40 Q 46 50 34 50 Q 20 50 18 40 Z" fill="url(#fgbVisor)"/>' +
        '<path d="M 20 42 Q 30 38 42 42 Q 40 46 32 47 Q 24 47 20 42 Z" fill="#6090c0" opacity="0.35"/>' +
        // Chin guard
        '<path d="M 20 54 Q 32 58 44 54 Q 42 60 32 60 Q 22 60 20 54 Z" fill="#0a0f1c" opacity="0.75"/>' +
        // Hat trim (over helmet top)
        '<path d="M 14 22 Q 18 26 32 24 Q 46 22 50 24 Q 50 28 32 28 Q 16 28 14 24 Z" fill="#ffffff"/>' +
        // Reflector
        '<ellipse cx="20" cy="34" rx="3" ry="1.5" fill="#ffffff" opacity="0.5"/>' +
      "</svg>";
    btn.addEventListener("click", onSantaBadgeClick);
    // Peek position: absolute top of topbar
    host.appendChild(btn);
  }
  function onSantaBadgeClick() {
    var now = Date.now();
    santaTapTimes.push(now);
    // keep only taps within last 3 seconds
    santaTapTimes = santaTapTimes.filter(function (t) { return now - t < 3000; });
    if (santaTapTimes.length >= 3) {
      santaTapTimes = [];
      triggerSantaTurbo();
    }
  }
  function stopSantaBadge() {
    var el = document.getElementById("fgbSantaBadge");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  // ---- MOTO-SLEIGH SVG FLYBY ----
  function launchSleigh() {
    if (document.querySelector(".fgb-sleigh-flyby")) return;
    var el = document.createElement("div");
    el.className = "fgb-sleigh-flyby";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<svg viewBox="0 0 260 110" width="260" height="110">' +
        "<defs>" +
          '<linearGradient id="fgbFire" x1="1" y1="0" x2="0" y2="0">' +
            '<stop offset="0" stop-color="#ffd54f"/>' +
            '<stop offset="0.5" stop-color="#ff3b00"/>' +
            '<stop offset="1" stop-color="#7a0010" stop-opacity="0"/>' +
          "</linearGradient>" +
          '<linearGradient id="fgbSleighBody" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#0a0a0e"/>' +
            '<stop offset="0.5" stop-color="#1a1a20"/>' +
            '<stop offset="1" stop-color="#0a0a0e"/>' +
          "</linearGradient>" +
          '<linearGradient id="fgbSleighGold" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#ffec8b"/>' +
            '<stop offset="1" stop-color="#ffb300"/>' +
          "</linearGradient>" +
        "</defs>" +
        // Exhaust flames
        '<path d="M 62 62 Q 30 58 6 64 Q 0 66 4 62 Q 18 54 42 56 Z" fill="url(#fgbFire)" opacity="0.9"/>' +
        '<path d="M 58 66 Q 30 66 14 72 Q 8 74 10 68 Q 22 62 40 62 Z" fill="#ffb300" opacity="0.65"/>' +
        // Sleigh-moto body
        '<path d="M 62 62 L 130 58 Q 165 56 190 50 Q 205 46 210 48 Q 214 56 205 62 L 185 68 Q 150 74 108 74 L 72 74 Q 60 72 58 66 Z" fill="url(#fgbSleighBody)" stroke="url(#fgbSleighGold)" stroke-width="1.2"/>' +
        // Ski front
        '<path d="M 208 54 Q 218 48 224 42 Q 228 38 230 42 Q 228 50 214 58" fill="none" stroke="#c0c0c0" stroke-width="3" stroke-linecap="round"/>' +
        // Ski rear
        '<path d="M 52 68 Q 42 70 36 66 Q 32 62 38 60" fill="none" stroke="#c0c0c0" stroke-width="3" stroke-linecap="round"/>' +
        // Santa body
        '<ellipse cx="130" cy="42" rx="16" ry="13" fill="#b80f2e"/>' +
        '<path d="M 118 44 Q 148 44 158 38" stroke="#b80f2e" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<path d="M 118 44 Q 148 44 158 38" stroke="#7a0010" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.5"/>' +
        // Santa head/helmet
        '<circle cx="128" cy="26" r="12" fill="url(#fgbHelmetRed)" stroke="#7a0010" stroke-width="0.8"/>' +
        // Visor
        '<path d="M 120 26 Q 128 22 138 26 Q 138 32 128 32 Q 120 32 120 26 Z" fill="url(#fgbVisor)"/>' +
        // Santa hat
        '<path d="M 122 18 Q 128 8 142 12 Q 138 16 132 16 Z" fill="#b80f2e"/>' +
        '<circle cx="142" cy="12" r="3" fill="#ffffff"/>' +
        // Gold accents
        '<circle cx="180" cy="56" r="2" fill="#ffd54f"/>' +
        '<circle cx="160" cy="60" r="1.5" fill="#ffd54f"/>' +
        // Trail particles (behind exhaust)
        '<circle cx="28" cy="60" r="2.5" fill="#ffd54f" opacity="0.85"/>' +
        '<circle cx="16" cy="66" r="2" fill="#ff3b00" opacity="0.7"/>' +
        '<circle cx="8" cy="58" r="1.5" fill="#ffd54f" opacity="0.5"/>' +
      "</svg>";
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 13000);
  }
  function startSleighTimer() {
    stopSleighTimer();
    firstSleighTimer = setTimeout(function () {
      if (xmasOn && !prefersReduced) launchSleigh();
      sleighTimer = setInterval(function () {
        if (xmasOn && !prefersReduced) launchSleigh();
      }, SLEIGH_INTERVAL);
    }, SLEIGH_FIRST_DELAY);
  }
  function stopSleighTimer() {
    if (firstSleighTimer) { clearTimeout(firstSleighTimer); firstSleighTimer = null; }
    if (sleighTimer) { clearInterval(sleighTimer); sleighTimer = null; }
  }

  // ---- XMAS TOGGLE BAR ----
  function injectXmasBar() {
    if (document.getElementById("fgbXmasBar")) return;
    var bar = document.createElement("div");
    bar.id = "fgbXmasBar";
    bar.className = "fgb-xmas-bar";
    bar.innerHTML =
      '<div class="fgb-xmas-label">' +
        '<svg class="fgb-xmas-tree" viewBox="0 0 24 24" aria-hidden="true">' +
          '<polygon points="12,2 4,14 9,14 6,20 18,20 15,14 20,14" fill="#0a2a10" stroke="#00f0ff" stroke-width="1"/>' +
          '<polygon points="12,6 7,14 12,14 9,18 15,18 12,14 17,14" fill="#0a3a18" opacity="0.7"/>' +
          '<circle cx="12" cy="5" r="1.5" fill="#ffd54f"/>' +
          '<circle cx="8" cy="12" r="1" fill="#ff3b00"/>' +
          '<circle cx="16" cy="12" r="1" fill="#ff3b00"/>' +
          '<circle cx="12" cy="15" r="1" fill="#ffd54f"/>' +
          '<rect x="10" y="20" width="4" height="3" fill="#5a4028"/>' +
        "</svg>" +
        '<span>FGB WINTER &amp; CHRISTMAS EDITION</span>' +
      "</div>" +
      '<button type="button" class="fgb-xmas-switch" id="fgbXmasToggle" aria-pressed="false">' +
        '<span class="fgb-xmas-switch-track">' +
          '<span class="fgb-xmas-switch-knob"></span>' +
        "</span>" +
        '<span class="fgb-xmas-switch-label">OFF</span>' +
      "</button>";

    var topNav = document.querySelector(".topbar, .top-nav");
    if (topNav && topNav.parentNode) {
      topNav.parentNode.insertBefore(bar, topNav.nextSibling);
    } else {
      var host = document.querySelector(".page-wrap") || document.getElementById("cockpitViewport");
      if (host) host.insertBefore(bar, host.firstChild);
      else document.body.insertBefore(bar, document.body.firstChild);
    }

    var btn = document.getElementById("fgbXmasToggle");
    if (btn) {
      btn.addEventListener("click", function (e) {
        if (longPressConsumed) { longPressConsumed = false; return; }
        setXmasState(!xmasOn);
      });
      // Long-press easter egg
      btn.addEventListener("pointerdown", function () {
        longPressTimer = setTimeout(function () {
          longPressConsumed = true;
          triggerStroboBoost();
        }, LONG_PRESS_MS);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
        btn.addEventListener(ev, function () {
          if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
          setTimeout(function () { longPressConsumed = false; }, 80);
        });
      });
    }
    updateXmasToggleLabel();
  }
  var longPressConsumed = false;

  function updateXmasToggleLabel() {
    var btn = document.getElementById("fgbXmasToggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", xmasOn ? "true" : "false");
    var lbl = btn.querySelector(".fgb-xmas-switch-label");
    if (lbl) lbl.textContent = xmasOn ? "ON" : "OFF";
  }

  function setXmasState(on) {
    xmasOn = !!on;
    try { localStorage.setItem(LS_XMAS, xmasOn ? "true" : "false"); } catch (_) {}
    if (xmasOn) {
      document.body.classList.add("fgb-xmas-on");
      injectSnowRoofs();
      if (!prefersReduced) {
        initSnow();
        initSantaBadge();
        startSleighTimer();
      }
    } else {
      document.body.classList.remove("fgb-xmas-on");
      removeSnowRoofs();
      stopSnow();
      stopSantaBadge();
      stopSleighTimer();
    }
    updateXmasToggleLabel();
  }

  // ---- WEB AUDIO ----
  function ensureAudio() {
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
      return audioCtx;
    } catch (_) { return null; }
  }

  function playBellsAndRev() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;

    // Bells chord (crystal clear)
    [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) {
      try {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        var t = now + i * 0.05;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.13, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.5);
      } catch (_) {}
    });

    // Exhaust rev (sawtooth with lowpass)
    try {
      var osc = ctx.createOscillator();
      var filt = ctx.createBiquadFilter();
      var gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(55, now + 0.8);
      osc.frequency.linearRampToValueAtTime(190, now + 1.05);
      osc.frequency.linearRampToValueAtTime(75, now + 1.5);
      filt.type = "lowpass";
      filt.frequency.value = 900;
      filt.Q.value = 4;
      gain.gain.setValueAtTime(0.0001, now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.8);
      osc.stop(now + 1.8);
    } catch (_) {}
  }

  // ---- SPARK STORM ----
  function sparkStorm() {
    var count = 70;
    for (var i = 0; i < count; i++) {
      (function (idx) {
        setTimeout(function () {
          var s = document.createElement("div");
          s.className = "fgb-spark";
          s.style.left = (Math.random() * 100) + "vw";
          s.style.top = (Math.random() * 40) + "vh";
          var dx = (Math.random() - 0.5) * 260;
          var dy = 180 + Math.random() * 260;
          s.style.setProperty("--dx", dx + "px");
          s.style.setProperty("--dy", dy + "px");
          var color = Math.random() < 0.5 ? "#ffd54f" : "#00f0ff";
          s.style.background = color;
          s.style.boxShadow = "0 0 10px " + color + ", 0 0 20px " + color;
          var size = 3 + Math.random() * 4;
          s.style.width = size + "px";
          s.style.height = size + "px";
          document.body.appendChild(s);
          setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 2000);
        }, idx * 12);
      })(i);
    }
  }

  // ---- HUD UNLOCK BANNER ----
  function showHudBanner(msg, type) {
    var old = document.getElementById("fgbHudUnlock");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var banner = document.createElement("div");
    banner.id = "fgbHudUnlock";
    banner.className = "fgb-hud-unlock" + (type === "strobo" ? " is-strobo" : "");
    banner.innerHTML =
      '<div class="fgb-hud-unlock-icon">' +
        '<svg viewBox="0 0 48 48" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="fgbIconGlow" cx="0.5" cy="0.5" r="0.5">' +
              '<stop offset="0" stop-color="#00f0ff" stop-opacity="0.9"/>' +
              '<stop offset="1" stop-color="#00f0ff" stop-opacity="0"/>' +
            "</radialGradient>" +
          "</defs>" +
          '<circle cx="24" cy="24" r="20" fill="url(#fgbIconGlow)"/>' +
          '<circle cx="24" cy="24" r="10" fill="none" stroke="#00f0ff" stroke-width="2"/>' +
          '<path d="M 24 14 L 24 34 M 14 24 L 34 24" stroke="#00f0ff" stroke-width="2"/>' +
        "</svg>" +
      "</div>" +
      '<div class="fgb-hud-unlock-text">' + esc(msg) + "</div>";
    document.body.appendChild(banner);
    setTimeout(function () { banner.classList.add("is-show"); }, 20);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      banner.classList.remove("is-show");
      setTimeout(function () {
        if (banner.parentNode) banner.parentNode.removeChild(banner);
      }, 500);
    }, TOAST_MS);
  }

  // ---- EASTER EGGS ----
  function triggerSantaTurbo() {
    playBellsAndRev();
    sparkStorm();
    showHudBanner("SANTA TURBO MAP +46 CV · OVERBOOST SBLOCCATO", "turbo");

    // temporary snow boost
    if (snowFlakes && snowFlakes.length) {
      snowFlakes.forEach(function (f) {
        f.vy *= 1.8;
        f.alpha = Math.min(1, f.alpha + 0.15);
      });
    }
  }

  function triggerStroboBoost() {
    if (!xmasOn) setXmasState(true);
    playBellsAndRev();
    document.body.classList.add("fgb-xmas-strobo");
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(function () {
      document.body.classList.remove("fgb-xmas-strobo");
    }, 5000);
    showHudBanner("CODICE SEGRETO ATTIVATO · BOOST NATALIZIO FGB", "strobo");
  }

  function initSecretCode() {
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = (e.key || "").toLowerCase();
      if (k.length === 1 && /[a-z0-9]/.test(k)) {
        secretBuffer += k;
        if (secretBuffer.length > 12) secretBuffer = secretBuffer.slice(-12);
        if (secretTimer) clearTimeout(secretTimer);
        secretTimer = setTimeout(function () { secretBuffer = ""; }, 3500);
        if (secretBuffer.indexOf("natale") !== -1 || secretBuffer.indexOf("46") !== -1) {
          secretBuffer = "";
          triggerStroboBoost();
        }
      }
    });
  }

  // ==================== STYLES ====================
  function injectStyles() {
    if (document.getElementById("fgb-season-pack-styles")) return;
    var s = document.createElement("style");
    s.id = "fgb-season-pack-styles";
    s.textContent = [
      /* === MODULE 1 · HUD BANNER === */
      ".fgb-countdown-banner { margin: 16px 0; }",
      ".fgb-hud-inner { position: relative; overflow: hidden; display: grid; grid-template-columns: auto 1fr auto; gap: 16px; align-items: center; padding: 16px 18px; border-radius: 16px; background: linear-gradient(135deg, rgba(10,16,30,0.92), rgba(16,24,44,0.88)); border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); box-shadow: 0 0 30px var(--accent-glow, rgba(0,240,255,0.48)), inset 0 1px 0 rgba(255,255,255,0.06); }",
      ".fgb-hud-inner::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(45deg, rgba(255,255,255,0.015) 0 1px, transparent 1px 6px); }",
      ".fgb-hud-inner > * { position: relative; z-index: 1; }",
      "@media (max-width: 760px) { .fgb-hud-inner { grid-template-columns: 1fr; gap: 12px; text-align: center; } .fgb-hud-lights { justify-self: center; } .fgb-hud-countdown { justify-self: center; } }",
      ".fgb-hud-lights { width: 180px; }",
      ".fgb-f1-lights { width: 100%; height: auto; display: block; }",
      ".fgb-light-on { animation: fgbLightPulse 1.6s ease-in-out infinite; transform-origin: center; }",
      "@keyframes fgbLightPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }",
      ".fgb-hud-info { min-width: 0; }",
      ".fgb-hud-label { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.14em; color: var(--accent, #00f0ff); text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48)); margin-bottom: 4px; }",
      ".fgb-hud-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.15rem; font-weight: 800; color: #fff; line-height: 1.2; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; }",
      ".fgb-hud-meta { font-size: 0.78rem; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); letter-spacing: 0.03em; }",
      ".fgb-hud-empty { grid-column: 1 / -1; text-align: center; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.9rem; padding: 8px 0; }",
      ".fgb-hud-countdown { display: flex; align-items: center; gap: 4px; }",
      ".fgb-hud-cell { display: flex; flex-direction: column; align-items: center; min-width: 52px; padding: 8px 6px; border-radius: 10px; background: rgba(4,8,16,0.72); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); }",
      ".fgb-hud-val { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.35rem; font-weight: 900; line-height: 1; color: var(--accent, #00f0ff); text-shadow: 0 0 14px var(--accent-glow, rgba(0,240,255,0.48)); letter-spacing: 0.02em; }",
      ".fgb-hud-lbl { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.55rem; font-weight: 700; letter-spacing: 0.1em; color: var(--text-muted, #8aa0c0); margin-top: 3px; }",
      ".fgb-hud-sep { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.1rem; font-weight: 900; color: var(--accent, #00f0ff); opacity: 0.5; }",

      /* === MODULE 1 · VIEW SWITCH === */
      ".fgb-view-switch { display: inline-flex; gap: 4px; margin-bottom: 10px; padding: 3px; border-radius: 999px; background: rgba(4,8,16,0.72); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }",
      ".fgb-vs-btn { border: none; background: transparent; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.74rem; padding: 7px 14px; border-radius: 999px; cursor: pointer; transition: all 0.2s ease; min-height: 32px; display: inline-flex; align-items: center; letter-spacing: 0.06em; }",
      ".fgb-vs-btn.active { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48)); }",

      /* === MODULE 1 · CIRCUIT === */
      ".calendar-split > .calendar-list, .calendar-split > #fgbCircuitView { grid-column: 1; grid-row: 1; }",
      ".calendar-split > .calendar-photo-panel { grid-column: 2; grid-row: 1; }",
      "@media (max-width: 820px) { .calendar-split > .calendar-list, .calendar-split > #fgbCircuitView, .calendar-split > .calendar-photo-panel { grid-column: 1; grid-row: auto; } }",
      ".fgb-circuit-view { background: var(--bg-card, rgba(14,22,42,0.72)); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); border-radius: 18px; padding: 14px; backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); box-shadow: 0 14px 34px rgba(0,0,0,0.5); }",
      ".fgb-circuit-wrap { display: flex; flex-direction: column; gap: 10px; }",
      ".fgb-circuit-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 4px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); }",
      ".fgb-circuit-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.92rem; font-weight: 800; color: var(--accent, #00f0ff); letter-spacing: 0.08em; text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-circuit-sub { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.72rem; color: var(--text-muted, #8aa0c0); letter-spacing: 0.06em; }",
      ".fgb-circuit-svg-wrap { width: 100%; overflow: hidden; border-radius: 12px; box-shadow: inset 0 0 40px rgba(0,0,0,0.55); }",
      ".fgb-circuit-svg { display: block; width: 100%; height: auto; max-width: 100%; }",
      ".fgb-circuit-start-txt { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 9px; font-weight: 900; fill: #ffffff; letter-spacing: 0.15em; }",
      ".fgb-start-light { animation: fgbStartLightBlink 1.4s ease-in-out infinite; filter: drop-shadow(0 0 5px #ff1744); }",
      "@keyframes fgbStartLightBlink { 0%, 40%, 100% { opacity: 1; } 55%, 95% { opacity: 0.5; } }",
      ".fgb-circuit-marker { cursor: pointer; }",
      ".fgb-circuit-marker:hover .fgb-wp-core { filter: brightness(1.4); }",
      ".fgb-wp-core { fill: rgba(0,240,255,0.14); stroke: var(--accent, #00f0ff); stroke-width: 2; transition: all 0.2s ease; }",
      ".fgb-wp-core.is-past { fill: rgba(120,130,150,0.16); stroke: #6a7490; }",
      ".fgb-wp-core.is-next { fill: rgba(0,240,255,0.32); stroke: var(--accent, #00f0ff); stroke-width: 2.6; }",
      ".fgb-circuit-marker.is-selected .fgb-wp-core { fill: rgba(0,240,255,0.5); stroke: #ffffff; stroke-width: 2.8; filter: drop-shadow(0 0 8px var(--accent-glow, rgba(0,240,255,0.48))); }",
      ".fgb-wp-num { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 14px; font-weight: 900; fill: #eef6ff; pointer-events: none; }",
      ".fgb-circuit-marker.is-past .fgb-wp-num { fill: #8aa0c0; }",
      ".fgb-circuit-marker.is-next .fgb-wp-num { fill: #ffffff; }",
      ".fgb-wp-pulse { transform-origin: 0 0; animation: fgbWpPulse 1.8s ease-out infinite; pointer-events: none; }",
      ".fgb-wp-pulse-2 { animation-delay: 0.9s; }",
      "@keyframes fgbWpPulse { 0% { transform: scale(0.6); opacity: 0.85; } 100% { transform: scale(1.5); opacity: 0; } }",
      ".fgb-wp-label { pointer-events: none; opacity: 0; transition: opacity 0.25s ease; }",
      ".fgb-circuit-marker.is-next .fgb-wp-label, .fgb-circuit-marker:hover .fgb-wp-label, .fgb-circuit-marker.is-selected .fgb-wp-label { opacity: 1; }",
      ".fgb-wp-label-bg { fill: rgba(10,16,30,0.94); stroke: rgba(0,240,255,0.35); stroke-width: 1; }",
      ".fgb-wp-label-bg.is-next { fill: rgba(0,240,255,0.18); stroke: rgba(0,240,255,0.75); }",
      ".fgb-wp-date { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 8px; font-weight: 900; fill: var(--accent, #00f0ff); letter-spacing: 0.06em; }",
      ".fgb-wp-title { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 8px; font-weight: 700; fill: #eef6ff; }",
      ".fgb-wp-flag { pointer-events: none; }",

      /* === MODULE 1 · ICS === */
      ".fgb-ics-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; margin-top: 10px; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); background: rgba(0,240,255,0.08); color: var(--accent, #00f0ff); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.78rem; cursor: pointer; transition: all 0.2s ease; min-height: 40px; letter-spacing: 0.04em; }",
      ".fgb-ics-btn:hover { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.48)); transform: translateY(-1px); }",

      /* === MODULE 2 · XMAS BAR === */
      ".fgb-xmas-bar { position: relative; z-index: 120; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 10px auto; max-width: 1120px; width: calc(100% - 24px); padding: 8px 16px; border-radius: 999px; background: linear-gradient(135deg, rgba(255,213,79,0.12), rgba(255,59,0,0.12)); border: 1px solid rgba(255,213,79,0.5); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 0 24px rgba(255,213,79,0.2); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.76rem; color: #fff; letter-spacing: 0.06em; }",
      ".fgb-xmas-label { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; }",
      ".fgb-xmas-tree { width: 22px; height: 22px; }",
      ".fgb-xmas-switch { display: inline-flex; align-items: center; gap: 8px; background: transparent; border: none; cursor: pointer; padding: 4px; }",
      ".fgb-xmas-switch-track { position: relative; width: 52px; height: 26px; border-radius: 13px; background: #0a0a0a; border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); transition: all 0.3s ease; }",
      ".fgb-xmas-switch-knob { position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: linear-gradient(135deg, #4a4a50, #1a1a1e); transition: all 0.3s ease; box-shadow: 0 1px 3px rgba(0,0,0,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-track { background: linear-gradient(135deg, rgba(255,213,79,0.2), rgba(255,59,0,0.2)); border-color: #ffd54f; box-shadow: 0 0 18px rgba(255,213,79,0.5); }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-knob { left: 26px; background: linear-gradient(135deg, #ffd54f, #ff9500); box-shadow: 0 0 12px #ffd54f; }",
      ".fgb-xmas-switch-label { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.72rem; font-weight: 900; color: var(--text-muted, #8aa0c0); letter-spacing: 0.08em; min-width: 28px; text-align: left; }",
      ".fgb-xmas-switch[aria-pressed='true'] .fgb-xmas-switch-label { color: #ffd54f; text-shadow: 0 0 10px rgba(255,213,79,0.6); }",

      /* === MODULE 2 · ROOF SNOW === */
      ".fgb-snow-roof { position: absolute; top: 0; left: 0; width: 100%; height: 16px; display: block; pointer-events: none; z-index: 5; filter: drop-shadow(0 2px 3px rgba(180,220,255,0.35)); }",
      "body.fgb-xmas-on .hero-box, body.fgb-xmas-on .glass-card, body.fgb-xmas-on .info-box, body.fgb-xmas-on .cal-row, body.fgb-xmas-on .item-card, body.fgb-xmas-on .topbar, body.fgb-xmas-on .top-nav, body.fgb-xmas-on .cookie-gate-card, body.fgb-xmas-on .welcome-gate-card { position: relative; }",
      ".top-nav .fgb-snow-roof, .topbar .fgb-snow-roof { z-index: 65; }",

      /* === MODULE 2 · SNOW CANVAS === */
      ".fgb-snow-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 9998; opacity: 0.9; }",

      /* === MODULE 2 · SANTA BADGE === */
      ".fgb-santa-badge { position: absolute; top: -6px; right: 18px; width: 44px; height: 50px; padding: 0; background: transparent; border: none; cursor: pointer; z-index: 70; transition: transform 0.2s ease; filter: drop-shadow(0 0 8px rgba(0,240,255,0.5)); }",
      ".fgb-santa-badge:hover { transform: translateY(4px) scale(1.06); filter: drop-shadow(0 0 14px rgba(255,213,79,0.7)); }",
      ".fgb-santa-badge:active { transform: translateY(6px) scale(0.98); }",
      ".fgb-santa-badge svg { width: 100%; height: 100%; display: block; }",
      "@media (max-width: 520px) { .fgb-santa-badge { width: 36px; height: 42px; right: 10px; top: -4px; } }",

      /* === MODULE 2 · SLEIGH FLYBY === */
      ".fgb-sleigh-flyby { position: fixed; top: 12%; left: -280px; width: 260px; height: 110px; pointer-events: none; z-index: 9997; filter: drop-shadow(0 0 24px rgba(255,213,79,0.85)) drop-shadow(0 0 40px rgba(255,59,0,0.55)); animation: fgbSleighFly 12s linear forwards; }",
      ".fgb-sleigh-flyby svg { width: 100%; height: 100%; display: block; }",
      "@keyframes fgbSleighFly { 0% { left: -280px; transform: translateY(0) rotate(-2deg); } 20% { transform: translateY(-18px) rotate(2deg); } 45% { transform: translateY(8px) rotate(-1deg); } 70% { transform: translateY(-12px) rotate(2deg); } 100% { left: 100vw; transform: translateY(0) rotate(-2deg); } }",

      /* === MODULE 2 · SPARK === */
      ".fgb-spark { position: fixed; border-radius: 50%; pointer-events: none; z-index: 9999; animation: fgbSparkFly 1.9s cubic-bezier(0.2, 0.6, 0.4, 1) forwards; }",
      "@keyframes fgbSparkFly { 0% { transform: translate(0, 0) scale(1); opacity: 1; } 70% { opacity: 0.8; } 100% { transform: translate(var(--dx), var(--dy)) scale(0.3); opacity: 0; } }",

      /* === MODULE 2 · HUD UNLOCK === */
      ".fgb-hud-unlock { position: fixed; left: 50%; top: 24px; transform: translate(-50%, -140%); display: flex; align-items: center; gap: 14px; padding: 14px 22px; border-radius: 16px; background: linear-gradient(135deg, rgba(10,16,30,0.97), rgba(16,24,44,0.95)); border: 1.5px solid var(--accent, #00f0ff); box-shadow: 0 20px 44px rgba(0,0,0,0.7), 0 0 40px var(--accent-glow, rgba(0,240,255,0.48)); z-index: 10001; transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); max-width: 92vw; }",
      ".fgb-hud-unlock.is-show { transform: translate(-50%, 0); }",
      ".fgb-hud-unlock-icon { width: 40px; height: 40px; flex-shrink: 0; }",
      ".fgb-hud-unlock-icon svg { width: 100%; height: 100%; display: block; }",
      ".fgb-hud-unlock-text { font-family: var(--font-display, 'Orbitron', sans-serif); font-weight: 800; font-size: 0.85rem; letter-spacing: 0.06em; color: #fff; text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); line-height: 1.35; }",
      ".fgb-hud-unlock.is-strobo { border-color: #ffd54f; box-shadow: 0 20px 44px rgba(0,0,0,0.7), 0 0 40px rgba(255,213,79,0.6), 0 0 80px rgba(255,59,0,0.4); animation: fgbStroboBorder 0.5s ease-in-out infinite alternate; }",
      "@keyframes fgbStroboBorder { from { border-color: #ffd54f; } to { border-color: #ff3b00; } }",

      /* === MODULE 2 · STROBO BOOST ON CARDS === */
      "body.fgb-xmas-strobo .hero-box, body.fgb-xmas-strobo .glass-card, body.fgb-xmas-strobo .info-box, body.fgb-xmas-strobo .cal-row, body.fgb-xmas-strobo .topbar, body.fgb-xmas-strobo .top-nav { animation: fgbStroboCard 0.32s ease-in-out infinite alternate; }",
      "@keyframes fgbStroboCard { from { box-shadow: 0 0 30px rgba(255,213,79,0.7), inset 0 0 20px rgba(255,213,79,0.25); outline: 2px solid #ffd54f; outline-offset: 2px; } to { box-shadow: 0 0 30px rgba(255,59,0,0.7), inset 0 0 20px rgba(255,59,0,0.25); outline: 2px solid #ff3b00; outline-offset: 2px; } }",

      /* === REDUCED MOTION === */
      "@media (prefers-reduced-motion: reduce) { .fgb-light-on, .fgb-start-light, .fgb-wp-pulse, .fgb-sleigh-flyby, .fgb-spark, .fgb-santa-badge, .fgb-hud-unlock { animation: none !important; } .fgb-snow-canvas, .fgb-snow-roof { display: none !important; } body.fgb-xmas-strobo .hero-box, body.fgb-xmas-strobo .glass-card, body.fgb-xmas-strobo .info-box, body.fgb-xmas-strobo .cal-row, body.fgb-xmas-strobo .topbar, body.fgb-xmas-strobo .top-nav { animation: none !important; } }"
    ].join("\n");
    document.head.appendChild(s);
  }

  // ==================== OBSERVERS ====================
  function scheduleUpdate() {
    if (updTimer) clearTimeout(updTimer);
    updTimer = setTimeout(function () {
      updTimer = null;
      onCalendarChange();
    }, 180);
  }

  function onCalendarChange() {
    try { renderCountdownBanner(); } catch (_) {}
    if (currentView === "circuit") {
      try { renderCircuit(); } catch (_) {}
    } else {
      try { syncCircuitSelection(); } catch (_) {}
    }
    if (xmasOn && !prefersReduced) {
      setTimeout(injectSnowRoofs, 120);
    }
  }

  function initObservers() {
    var listEl = document.getElementById("calendarItemsList");
    if (listEl && window.MutationObserver) {
      new MutationObserver(scheduleUpdate).observe(listEl, { childList: true, subtree: true });
    }
    var photoPanel = document.getElementById("calendarPhotoPreview");
    if (photoPanel && window.MutationObserver) {
      new MutationObserver(function () {
        setTimeout(attachIcsToPhotoPanel, 40);
        if (currentView === "circuit") setTimeout(syncCircuitSelection, 60);
      }).observe(photoPanel, { childList: true, subtree: true });
    }
    var eg = document.getElementById("eventsGallery");
    if (eg && window.MutationObserver) {
      new MutationObserver(scheduleUpdate).observe(eg, { childList: true, subtree: true });
    }
    if (window.MutationObserver) {
      var roofTimer = null;
      new MutationObserver(function () {
        if (!xmasOn || prefersReduced) return;
        if (roofTimer) clearTimeout(roofTimer);
        roofTimer = setTimeout(function () {
          roofTimer = null;
          injectSnowRoofs();
        }, 500);
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  // ==================== BOOT ====================
  function boot() {
    detectReducedMotion();
    injectStyles();
    injectViewSwitch();
    var savedView = "list";
    try { savedView = localStorage.getItem(LS_VIEW) || "list"; } catch (_) {}
    currentView = savedView === "circuit" ? "circuit" : "list";
    injectXmasBar();
    setXmasState(getInitialXmasState());
    initSecretCode();
    onCalendarChange();
    initObservers();
    if (currentView === "circuit") {
      setTimeout(function () { setViewMode("circuit"); }, 350);
    }
    setTimeout(attachIcsToPhotoPanel, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  if (typeof window !== "undefined") {
    window.__FGB_SEASON_PACK__ = {
      version: "3.0.0",
      parseDate: parseDateText,
      getEvents: getEvents,
      getVetrinaEvents: getVetrinaEvents,
      setView: setViewMode,
      toggleXmas: function () { setXmasState(!xmasOn); },
      isXmasOn: function () { return xmasOn; },
      rerender: onCalendarChange,
      launchSleigh: launchSleigh,
      playBellsAndRev: playBellsAndRev,
      sparkStorm: sparkStorm,
      triggerSantaTurbo: triggerSantaTurbo,
      triggerStroboBoost: triggerStroboBoost
    };
  }
})();