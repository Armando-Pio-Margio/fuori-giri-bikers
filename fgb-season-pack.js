/* ============================================================
   FUORI GIRI BIKERS · fgb-season-pack.js v2.0
   Season Pack per vetrina.html e index.html.

   PARTE 1 — CALENDARIO "CIRCUITO & PADDOCK PRO"
     • Banner "Prossimo GP" con countdown live
     • Switch vista 📋 Lista | 🏁 Circuito
     • Tracciato SVG interattivo con curve, cordoli, semaforo F1
     • Eventi = tappe cliccabili (bandiera bianca = passato,
       pulse --accent = prossima tappa)
     • Esportazione .ics dalla preview

   PARTE 2 — CHRISTMAS RACING EDITION 2.0
     • Neve sui tetti delle card (pseudo-effetto soffice)
     • Nevicata canvas fluida (z-index: 9998)
     • Babbo Natale Biker che fa capolino in topbar
     • Slitta volante ogni ~35s
     • Easter Egg 1: 3 click su Babbo → scintille + toast + campanelli
     • Easter Egg 2: digita "natale" o "fgb" → boost natalizio
     • Toggle 🎄 XMAS ON/OFF persistente
     • Rispetta prefers-reduced-motion

   Zero modifiche a vetrina.js / app.js / admin.js / dati.js.
   ============================================================ */
(function () {
  "use strict";

  // ==================== CONFIG ====================
  var LS_XMAS = "fgb_season_xmas_on";
  var LS_VIEW = "fgb_season_cal_view";
  var SLEIGH_INTERVAL = 35000;
  var TOAST_MS = 4200;
  var CIRCUIT_VB = { w: 1000, h: 600 };

  // ==================== STATE ====================
  var currentView = "list";
  var xmasOn = false;
  var prefersReduced = false;
  var snowRaf = null;
  var snowCanvas = null;
  var snowCtx = null;
  var snowFlakes = [];
  var cdTimer = null;
  var sleighTimer = null;
  var santaEl = null;
  var santaClicks = 0;
  var santaClickResetTimer = null;
  var secretBuffer = "";
  var secretTimer = null;
  var audioCtx = null;
  var updTimer = null;
  var toastTimer = null;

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
      if (ev && ev.date) {
        ev.idx = out.length;
        out.push(ev);
      }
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

  // ==================== PART 1 · COUNTDOWN ====================
  function getActiveScope() {
    var b = document.querySelector(".m-btn[data-cal-scope].active");
    return b ? (b.dataset.calScope || "programma") : "programma";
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
        '<div class="fgb-cd-inner"><div class="fgb-cd-empty">Nessuna uscita in programma al momento</div></div>';
    } else {
      var next = future[0];
      banner.innerHTML =
        '<div class="fgb-cd-inner">' +
          '<div class="fgb-cd-label">🚀 PROSSIMO GP · APPUNTAMENTO</div>' +
          '<div class="fgb-cd-title">' + esc(next.title) + "</div>" +
          '<div class="fgb-cd-meta">' +
            esc(formatItDate(next.date)) +
            (next.location ? " · " + esc(next.location) : "") +
          "</div>" +
          '<div class="fgb-cd-countdown" data-fgb-cd="' + next.date.getTime() + '">' +
            '<span class="fgb-cd-cell"><strong>--</strong><small>GG</small></span>' +
            '<span class="fgb-cd-sep">:</span>' +
            '<span class="fgb-cd-cell"><strong>--</strong><small>HH</small></span>' +
            '<span class="fgb-cd-sep">:</span>' +
            '<span class="fgb-cd-cell"><strong>--</strong><small>MM</small></span>' +
            '<span class="fgb-cd-sep">:</span>' +
            '<span class="fgb-cd-cell"><strong>--</strong><small>SS</small></span>' +
          "</div>" +
        "</div>";
    }

    // Inserimento: vetrina → dentro #calendario; cockpit → prima del "Albo d'Oro" card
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
        if (card && card.parentNode) {
          card.parentNode.insertBefore(banner, card);
        }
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
        var cells = el.querySelectorAll(".fgb-cd-cell strong");
        if (cells.length === 4) {
          cells[0].textContent = pad2(dd);
          cells[1].textContent = pad2(hh);
          cells[2].textContent = pad2(mm);
          cells[3].textContent = pad2(ss);
        }
      });
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  // ==================== PART 1 · VIEW SWITCH ====================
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
    sw.setAttribute("aria-label", "Modalità vista calendario");
    sw.innerHTML =
      '<button type="button" class="fgb-vs-btn active" data-view="list" role="tab" aria-selected="true">📋 Lista</button>' +
      '<button type="button" class="fgb-vs-btn" data-view="circuit" role="tab" aria-selected="false">🏁 Circuito</button>';

    if (monthBar) {
      monthBar.parentNode.insertBefore(sw, monthBar.nextSibling);
    } else if (eg) {
      eg.parentNode.insertBefore(sw, eg);
    }

    sw.querySelectorAll(".fgb-vs-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setViewMode(btn.dataset.view);
      });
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

  // ==================== PART 1 · CIRCUIT ====================
  // Track positions around centerline (viewBox 1000x600)
  // Track: outer rounded-rect (160..800 x, 60..540 y, r=80), inner (220..740 x, 120..480 y, r=20)
  var TRACK_POS = [
    { x: 640, y: 90 },   // 1: top straight right
    { x: 770, y: 240 },  // 2: right straight upper
    { x: 770, y: 360 },  // 3: right straight lower
    { x: 640, y: 510 },  // 4: bottom straight right
    { x: 360, y: 510 },  // 5: bottom straight left
    { x: 190, y: 360 },  // 6: left straight lower
    { x: 190, y: 240 },  // 7: left straight upper
    { x: 360, y: 90 }    // 8: top straight left
  ];

  function renderCircuit() {
    var container = document.getElementById("fgbCircuitView");
    if (!container) return;

    var events = getEvents();
    var now = Date.now();

    var nextIdx = -1;
    for (var i = 0; i < events.length; i++) {
      if (events[i].date && events[i].date.getTime() > now) {
        nextIdx = i;
        break;
      }
    }

    container.innerHTML = buildCircuitSvg(events, nextIdx);

    container.querySelectorAll(".fgb-circuit-marker").forEach(function (g) {
      g.addEventListener("click", function () {
        var idx = parseInt(g.dataset.evIdx, 10);
        if (isNaN(idx)) return;
        selectEventByIndex(idx);
      });
    });

    syncCircuitSelection();
  }

  function buildCircuitSvg(events, nextIdx) {
    var markersHtml = "";
    events.forEach(function (ev, i) {
      var pos = TRACK_POS[i % TRACK_POS.length];
      var isNext = i === nextIdx;
      var isPast = ev.date && ev.date.getTime() < Date.now();

      var cls = "fgb-circuit-marker";
      if (isNext) cls += " is-next";
      if (isPast) cls += " is-past";

      var fill = isNext
        ? "rgba(0,240,255,0.25)"
        : isPast
        ? "rgba(120,130,150,0.2)"
        : "rgba(0,240,255,0.12)";
      var stroke = isNext ? "#00f0ff" : isPast ? "#6a7490" : "#00f0ff";
      var textFill = isNext ? "#00f0ff" : isPast ? "#8aa0c0" : "#eef6ff";

      markersHtml +=
        '<g class="' + cls + '" data-ev-idx="' + i + '" transform="translate(' + pos.x + " " + pos.y + ')">' +
          (isNext
            ? '<circle r="32" fill="none" stroke="#00f0ff" stroke-width="2" class="fgb-circuit-pulse"/>'
            : "") +
          '<circle r="20" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<text y="5" text-anchor="middle" class="fgb-circuit-num" fill="' + textFill + '">' + (i + 1) + "</text>" +
          (isPast ? '<text y="-28" text-anchor="middle" font-size="14">🏁</text>' : "") +
          '<text y="38" text-anchor="middle" class="fgb-circuit-name" fill="' + textFill + '">' +
            esc(ev.date ? formatShortDate(ev.date) : "TBD") +
          "</text>" +
        "</g>";
    });

    return (
      '<div class="fgb-circuit-wrap">' +
        '<div class="fgb-circuit-header">' +
          '<span class="fgb-circuit-title">🏁 CIRCUITO FGB · PADDOCK PRO</span>' +
          '<span class="fgb-circuit-sub">' + events.length + " tappe in calendario</span>" +
        "</div>" +
        '<div class="fgb-circuit-svg-wrap">' +
          '<svg viewBox="0 0 ' + CIRCUIT_VB.w + " " + CIRCUIT_VB.h + '" class="fgb-circuit-svg" preserveAspectRatio="xMidYMid meet">' +
            "<defs>" +
              '<pattern id="fgb-checker" patternUnits="userSpaceOnUse" width="10" height="10">' +
                '<rect width="5" height="5" fill="#fff"/>' +
                '<rect x="5" y="5" width="5" height="5" fill="#fff"/>' +
                '<rect x="5" y="0" width="5" height="5" fill="#000"/>' +
                '<rect x="0" y="5" width="5" height="5" fill="#000"/>' +
              "</pattern>" +
              '<linearGradient id="fgb-asphalt" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#252525"/>' +
                '<stop offset="100%" stop-color="#141414"/>' +
              "</linearGradient>" +
            "</defs>" +
            // Grass outer
            '<rect x="0" y="0" width="' + CIRCUIT_VB.w + '" height="' + CIRCUIT_VB.h + '" fill="#0a2a10"/>' +
            // Track outer (asphalt)
            '<path d="M 240 60 L 720 60 A 80 80 0 0 1 800 140 L 800 460 A 80 80 0 0 1 720 540 L 240 540 A 80 80 0 0 1 160 460 L 160 140 A 80 80 0 0 1 240 60 Z" fill="url(#fgb-asphalt)" stroke="#333" stroke-width="3"/>' +
            // Curbs outer (red/white dashed)
            '<path d="M 240 60 L 720 60 A 80 80 0 0 1 800 140 L 800 460 A 80 80 0 0 1 720 540 L 240 540 A 80 80 0 0 1 160 460 L 160 140 A 80 80 0 0 1 240 60 Z" fill="none" stroke="#ff3b00" stroke-width="8" stroke-dasharray="14 14" opacity="0.9"/>' +
            // Inner grass
            '<path d="M 240 120 L 720 120 A 20 20 0 0 1 740 140 L 740 460 A 20 20 0 0 1 720 480 L 240 480 A 20 20 0 0 1 220 460 L 220 140 A 20 20 0 0 1 240 120 Z" fill="#0a2a10" stroke="#1a5c20" stroke-width="2"/>' +
            // Curbs inner
            '<path d="M 240 120 L 720 120 A 20 20 0 0 1 740 140 L 740 460 A 20 20 0 0 1 720 480 L 240 480 A 20 20 0 0 1 220 460 L 220 140 A 20 20 0 0 1 240 120 Z" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="12 12" opacity="0.6"/>' +
            // Start/Finish line (top straight center)
            '<rect x="430" y="60" width="40" height="60" fill="url(#fgb-checker)" stroke="#fff" stroke-width="1"/>' +
            // Semaforo F1 (5 lights)
            '<g class="fgb-start-lights" transform="translate(450 26)">' +
              '<circle cx="-80" cy="0" r="9" fill="#ff2a3c" class="fgb-light" stroke="#444" stroke-width="1.5"/>' +
              '<circle cx="-40" cy="0" r="9" fill="#ff2a3c" class="fgb-light" stroke="#444" stroke-width="1.5"/>' +
              '<circle cx="0" cy="0" r="9" fill="#ff2a3c" class="fgb-light" stroke="#444" stroke-width="1.5"/>' +
              '<circle cx="40" cy="0" r="9" fill="#ff2a3c" class="fgb-light" stroke="#444" stroke-width="1.5"/>' +
              '<circle cx="80" cy="0" r="9" fill="#ff2a3c" class="fgb-light" stroke="#444" stroke-width="1.5"/>' +
            "</g>" +
            '<text x="450" y="16" text-anchor="middle" class="fgb-circuit-start-label">START</text>' +
            // Markers
            '<g class="fgb-circuit-markers">' + markersHtml + "</g>" +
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
      var isSelected = parseInt(g.dataset.evIdx, 10) === idx;
      g.classList.toggle("is-selected", isSelected);
    });
  }

  // ==================== PART 1 · ICS EXPORT ====================
  function escapeIcs(s) {
    return String(s || "")
      .replace(/\\/g, "\\\\")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;")
      .replace(/\n/g, "\\n");
  }
  function formatIcsStamp(d) {
    return (
      pad4(d.getUTCFullYear()) +
      pad2(d.getUTCMonth() + 1) +
      pad2(d.getUTCDate()) +
      "T" +
      pad2(d.getUTCHours()) +
      pad2(d.getUTCMinutes()) +
      pad2(d.getUTCSeconds()) +
      "Z"
    );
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
    btn.innerHTML = "📅 Salva nel Calendario";
    btn.addEventListener("click", function () {
      downloadIcs(ev);
    });
    panel.appendChild(btn);
  }

  // ==================== PART 2 · XMAS EDITION ====================
  function detectReducedMotion() {
    try {
      prefersReduced =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      prefersReduced = false;
    }
  }
  function getInitialXmasState() {
    try {
      var stored = localStorage.getItem(LS_XMAS);
      if (stored === "true") return true;
      if (stored === "false") return false;
    } catch (_) {}
    return new Date().getMonth() === 11;
  }

  function injectXmasBar() {
    if (document.getElementById("fgbXmasBar")) return;
    var bar = document.createElement("div");
    bar.id = "fgbXmasBar";
    bar.className = "fgb-xmas-bar";
    bar.innerHTML =
      '<span class="fgb-xmas-text">🎄 FGB Winter &amp; Christmas Racing Edition · Auguri a tutta la crew</span>' +
      '<button type="button" class="fgb-xmas-toggle" id="fgbXmasToggle" aria-pressed="false">🎄 XMAS OFF</button>';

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
      btn.addEventListener("click", function () {
        setXmasState(!xmasOn);
      });
    }
    updateXmasToggleLabel();
  }

  function updateXmasToggleLabel() {
    var btn = document.getElementById("fgbXmasToggle");
    if (!btn) return;
    btn.textContent = xmasOn ? "🎄 XMAS ON" : "🎄 XMAS OFF";
    btn.setAttribute("aria-pressed", xmasOn ? "true" : "false");
  }

  function setXmasState(on) {
    xmasOn = !!on;
    try { localStorage.setItem(LS_XMAS, xmasOn ? "true" : "false"); } catch (_) {}

    if (xmasOn) {
      document.body.classList.add("fgb-xmas-on");
      initSnowRoofs();
      if (!prefersReduced) {
        initSnow();
        initSanta();
        startSleighTimer();
      }
    } else {
      document.body.classList.remove("fgb-xmas-on");
      stopSnow();
      stopSnowRoofs();
      stopSanta();
      stopSleighTimer();
    }
    updateXmasToggleLabel();
  }

  // ---- SNOW CANVAS ----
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
    populateSnow();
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
  function populateSnow() {
    var count = Math.max(30, Math.min(90, Math.floor(window.innerWidth / 24)));
    snowFlakes = [];
    for (var i = 0; i < count; i++) {
      snowFlakes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 1 + Math.random() * 2.6,
        vy: 0.35 + Math.random() * 1.3,
        vx: -0.3 + Math.random() * 0.6,
        alpha: 0.35 + Math.random() * 0.5,
        sway: Math.random() * Math.PI * 2
      });
    }
  }
  function loopSnow() {
    if (!snowCtx || !snowCanvas) return;
    snowCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.sway) * 0.4;
      f.sway += 0.02;
      if (f.y > window.innerHeight + 8) {
        f.y = -8;
        f.x = Math.random() * window.innerWidth;
      }
      if (f.x < -8) f.x = window.innerWidth + 8;
      if (f.x > window.innerWidth + 8) f.x = -8;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fillStyle = "rgba(255,255,255," + f.alpha + ")";
      snowCtx.fill();
    }
    snowRaf = requestAnimationFrame(loopSnow);
  }
  function stopSnow() {
    if (snowRaf) {
      cancelAnimationFrame(snowRaf);
      snowRaf = null;
    }
    if (snowCanvas && snowCanvas.parentNode) {
      snowCanvas.parentNode.removeChild(snowCanvas);
    }
    snowCanvas = null;
    snowCtx = null;
    snowFlakes = [];
  }

  // ---- SNOW ON ROOFS ----
  var SNOW_ROOF_SELECTORS = ".welcome-gate-card, .hero-box, .glass-card, .info-box, .cal-row, .item-card, .fgb-cd-inner, .topbar, .top-nav";

  function initSnowRoofs() {
    if (prefersReduced) return;
    document.querySelectorAll(SNOW_ROOF_SELECTORS).forEach(function (el) {
      if (hasDirectChild(el, "fgb-snow-roof")) return;
      // Non aggiungere su element con overflow: hidden? — il roof ha top: 0, va dentro
      var s = document.createElement("span");
      s.className = "fgb-snow-roof";
      s.setAttribute("aria-hidden", "true");
      el.insertBefore(s, el.firstChild);
    });
  }
  function stopSnowRoofs() {
    document.querySelectorAll(".fgb-snow-roof").forEach(function (s) {
      if (s.parentNode) s.parentNode.removeChild(s);
    });
  }

  // ---- SANTA BIKER ----
  function initSanta() {
    if (santaEl) return;
    var host = document.querySelector(".topbar") || document.querySelector(".top-nav");
    if (!host) return;
    santaEl = document.createElement("button");
    santaEl.type = "button";
    santaEl.className = "fgb-santa";
    santaEl.setAttribute("aria-label", "Babbo Natale Biker");
    santaEl.textContent = "🎅";
    santaEl.addEventListener("click", handleSantaClick);
    host.appendChild(santaEl);
  }
  function stopSanta() {
    if (santaEl && santaEl.parentNode) santaEl.parentNode.removeChild(santaEl);
    santaEl = null;
  }
  function handleSantaClick() {
    santaClicks++;
    if (santaClickResetTimer) clearTimeout(santaClickResetTimer);
    santaClickResetTimer = setTimeout(function () { santaClicks = 0; }, 3000);
    if (santaClicks >= 3) {
      santaClicks = 0;
      playBells();
      sparkleRain();
      showToast("🎅 Modalità Renna Turbo sbloccata: +46 CV sulla slitta FGB!");
    }
  }

  // ---- SLEIGH ----
  var sleighFirstTimeout = null;
  function startSleighTimer() {
    stopSleighTimer();
    sleighFirstTimeout = setTimeout(function () {
      if (xmasOn && !prefersReduced) launchSleigh();
    }, 3500);
    sleighTimer = setInterval(function () {
      if (!xmasOn || prefersReduced) return;
      launchSleigh();
    }, SLEIGH_INTERVAL);
  }
  function stopSleighTimer() {
    if (sleighFirstTimeout) { clearTimeout(sleighFirstTimeout); sleighFirstTimeout = null; }
    if (sleighTimer) {
      clearInterval(sleighTimer);
      sleighTimer = null;
    }
  }
  function launchSleigh() {
    if (document.querySelector(".fgb-santa-sleigh")) return;
    var sleigh = document.createElement("div");
    sleigh.className = "fgb-santa-sleigh";
    sleigh.textContent = "🎅🛷";
    document.body.appendChild(sleigh);
    setTimeout(function () {
      if (sleigh.parentNode) sleigh.parentNode.removeChild(sleigh);
    }, 12500);
  }

  // ---- SPARKLE RAIN ----
  function sparkleRain() {
    var count = 45;
    var symbols = ["✨", "⭐", "🌟", "💫", "🎄"];
    for (var i = 0; i < count; i++) {
      (function (idx) {
        setTimeout(function () {
          var s = document.createElement("div");
          s.className = "fgb-sparkle";
          s.textContent = symbols[Math.floor(Math.random() * symbols.length)];
          s.style.left = Math.random() * 100 + "vw";
          s.style.fontSize = 12 + Math.random() * 16 + "px";
          s.style.color = Math.random() < 0.5 ? "#ffd54f" : "#ff3b00";
          s.style.animationDuration = 2 + Math.random() * 1.5 + "s";
          document.body.appendChild(s);
          setTimeout(function () {
            if (s.parentNode) s.parentNode.removeChild(s);
          }, 3900);
        }, idx * 25);
      })(i);
    }
  }

  // ---- TOAST ----
  function showToast(msg) {
    var old = document.getElementById("fgbToast");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var t = document.createElement("div");
    t.id = "fgbToast";
    t.className = "fgb-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("is-show"); }, 10);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("is-show");
      setTimeout(function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 400);
    }, TOAST_MS);
  }

  // ---- AUDIO BELLS ----
  function ensureAudioCtx() {
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }
  function playBells() {
    var ctx = ensureAudioCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var freqs = [880, 1320, 1760, 2200, 2640];
    freqs.forEach(function (f, i) {
      try {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        var startT = now + i * 0.06;
        gain.gain.setValueAtTime(0.0001, startT);
        gain.gain.exponentialRampToValueAtTime(0.14, startT + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, startT + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startT);
        osc.stop(startT + 1.0);
      } catch (_) {}
    });
  }

  // ---- SECRET CODE ----
  function initSecretCode() {
    document.addEventListener("keydown", function (e) {
      var k = (e.key || "").toLowerCase();
      if (k.length === 1 && /[a-z]/.test(k)) {
        secretBuffer += k;
        if (secretBuffer.length > 20) secretBuffer = secretBuffer.slice(-20);
        if (secretTimer) clearTimeout(secretTimer);
        secretTimer = setTimeout(function () { secretBuffer = ""; }, 3000);
        if (secretBuffer.indexOf("natale") !== -1 || secretBuffer.indexOf("fgb") !== -1) {
          secretBuffer = "";
          boostXmas();
        }
      }
    });
  }
  function boostXmas() {
    if (!xmasOn) setXmasState(true);
    playBells();
    sparkleRain();
    showToast("🎁 Codice segreto attivato! Boost natalizio FGB 🎄");
    if (snowFlakes && snowFlakes.length) {
      snowFlakes.forEach(function (f) {
        f.vy = 1.5 + Math.random() * 2;
        f.alpha = 0.6 + Math.random() * 0.4;
      });
    }
  }

  // ==================== STYLES ====================
  function injectStyles() {
    if (document.getElementById("fgb-season-pack-styles")) return;
    var s = document.createElement("style");
    s.id = "fgb-season-pack-styles";
    s.textContent = [
      /* Countdown */
      ".fgb-countdown-banner { margin: 16px 0; }",
      ".fgb-cd-inner { position: relative; overflow: hidden; background: linear-gradient(135deg, rgba(0,240,255,0.12), rgba(255,59,0,0.10)); border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); border-radius: 18px; padding: 16px 20px; box-shadow: 0 0 30px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-cd-label { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.12em; color: var(--accent, #00f0ff); text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48)); margin-bottom: 4px; }",
      ".fgb-cd-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.15rem; font-weight: 800; color: #fff; margin-bottom: 2px; }",
      ".fgb-cd-meta { font-size: 0.82rem; color: var(--text-muted, #8aa0c0); margin-bottom: 12px; }",
      ".fgb-cd-countdown { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }",
      ".fgb-cd-cell { display: flex; flex-direction: column; align-items: center; min-width: 48px; padding: 6px 10px; border-radius: 10px; background: rgba(4,8,16,0.75); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); box-shadow: inset 0 1px 0 rgba(255,255,255,0.05); }",
      ".fgb-cd-cell strong { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.15rem; font-weight: 900; line-height: 1; color: var(--accent, #00f0ff); text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-cd-cell small { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em; color: var(--text-muted, #8aa0c0); margin-top: 2px; }",
      ".fgb-cd-sep { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 1.05rem; font-weight: 900; color: var(--accent, #00f0ff); opacity: 0.6; text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-cd-empty { font-family: var(--font-racing, 'Chakra Petch', sans-serif); color: var(--text-muted, #8aa0c0); font-size: 0.9rem; text-align: center; padding: 6px; }",

      /* View switch */
      ".fgb-view-switch { display: inline-flex; gap: 4px; margin-bottom: 10px; padding: 3px; border-radius: 999px; background: rgba(4,8,16,0.72); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }",
      ".fgb-vs-btn { border: none; background: transparent; color: var(--text-muted, #8aa0c0); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.76rem; padding: 7px 14px; border-radius: 999px; cursor: pointer; transition: all 0.2s ease; min-height: 32px; }",
      ".fgb-vs-btn.active { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48)); }",

      /* Circuit layout */
      ".calendar-split > .calendar-list, .calendar-split > #fgbCircuitView { grid-column: 1; grid-row: 1; }",
      ".calendar-split > .calendar-photo-panel { grid-column: 2; grid-row: 1; }",
      "@media (max-width: 820px) { .calendar-split > .calendar-list, .calendar-split > #fgbCircuitView, .calendar-split > .calendar-photo-panel { grid-column: 1; grid-row: auto; } }",

      ".fgb-circuit-view { background: var(--bg-card, rgba(14,22,42,0.72)); border: 1px solid var(--border-glass, rgba(0,240,255,0.18)); border-radius: 18px; padding: 14px; backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); box-shadow: 0 14px 34px rgba(0,0,0,0.5); }",
      ".fgb-circuit-wrap { display: flex; flex-direction: column; gap: 8px; }",
      ".fgb-circuit-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 4px 8px; border-bottom: 1px solid rgba(255,255,255,0.08); }",
      ".fgb-circuit-title { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 0.95rem; font-weight: 800; color: var(--accent, #00f0ff); letter-spacing: 0.06em; text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48)); }",
      ".fgb-circuit-sub { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.74rem; color: var(--text-muted, #8aa0c0); letter-spacing: 0.04em; }",
      ".fgb-circuit-svg-wrap { width: 100%; overflow: hidden; border-radius: 12px; background: #0a2a10; box-shadow: inset 0 0 30px rgba(0,0,0,0.5); }",
      ".fgb-circuit-svg { display: block; width: 100%; height: auto; max-width: 100%; }",
      ".fgb-circuit-num { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 14px; font-weight: 900; pointer-events: none; }",
      ".fgb-circuit-name { font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 11px; font-weight: 700; pointer-events: none; }",
      ".fgb-circuit-marker { transition: opacity 0.2s ease; }",
      ".fgb-circuit-marker:hover { opacity: 0.85; }",
      ".fgb-circuit-marker.is-selected circle { fill: rgba(0,240,255,0.35); stroke-width: 3; }",
      ".fgb-circuit-pulse { transform-origin: center; animation: fgbCircuitPulse 1.6s ease-in-out infinite; pointer-events: none; }",
      "@keyframes fgbCircuitPulse { 0%, 100% { transform: scale(1); opacity: 0.9; } 50% { transform: scale(1.18); opacity: 0.4; } }",
      ".fgb-circuit-start-label { font-family: var(--font-display, 'Orbitron', sans-serif); font-size: 10px; font-weight: 900; fill: var(--accent, #00f0ff); letter-spacing: 0.08em; }",
      ".fgb-light { filter: drop-shadow(0 0 6px #ff2a3c); animation: fgbLightBlink 2s ease-in-out infinite; }",
      ".fgb-light:nth-child(2) { animation-delay: 0.2s; }",
      ".fgb-light:nth-child(3) { animation-delay: 0.4s; }",
      ".fgb-light:nth-child(4) { animation-delay: 0.6s; }",
      ".fgb-light:nth-child(5) { animation-delay: 0.8s; }",
      "@keyframes fgbLightBlink { 0%, 45%, 100% { opacity: 1; } 55%, 95% { opacity: 0.55; } }",

      /* ICS button */
      ".fgb-ics-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; margin-top: 10px; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--border-strong, rgba(0,240,255,0.48)); background: rgba(0,240,255,0.08); color: var(--accent, #00f0ff); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-weight: 700; font-size: 0.82rem; cursor: pointer; transition: all 0.2s ease; min-height: 40px; }",
      ".fgb-ics-btn:hover { background: var(--accent, #00f0ff); color: #041018; box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.48)); transform: translateY(-1px); }",

      /* XMAS BAR */
      ".fgb-xmas-bar { position: relative; z-index: 120; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 10px auto; max-width: 1120px; width: calc(100% - 24px); padding: 8px 14px; border-radius: 999px; background: linear-gradient(135deg, rgba(255,213,79,0.14), rgba(255,59,0,0.14)); border: 1px solid rgba(255,213,79,0.5); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 0 24px rgba(255,213,79,0.22); font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.78rem; color: #fff; }",
      ".fgb-xmas-text { font-weight: 700; letter-spacing: 0.04em; text-shadow: 0 0 12px rgba(255,213,79,0.4); }",
      ".fgb-xmas-toggle { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,213,79,0.6); background: rgba(4,8,16,0.6); color: #ffd54f; font-family: var(--font-racing, 'Chakra Petch', sans-serif); font-size: 0.74rem; font-weight: 700; letter-spacing: 0.04em; cursor: pointer; transition: all 0.2s ease; min-height: 32px; }",
      ".fgb-xmas-toggle:hover { background: rgba(255,213,79,0.2); box-shadow: 0 0 18px rgba(255,213,79,0.5); }",
      ".fgb-xmas-toggle[aria-pressed='true'] { background: linear-gradient(135deg, #ffd54f, #ffb300); color: #041018; border-color: #ffd54f; box-shadow: 0 0 22px rgba(255,213,79,0.6); }",

      /* Snow canvas */
      ".fgb-snow-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 9998; opacity: 0.85; }",

      /* Snow on roofs */
      ".fgb-snow-roof { position: absolute; top: 0; left: 0; right: 0; height: 14px; pointer-events: none; z-index: 5; border-top-left-radius: inherit; border-top-right-radius: inherit; border-bottom-left-radius: 0; border-bottom-right-radius: 0; background: radial-gradient(circle at 6px 12px, #fff 5px, transparent 6px) 0 0 / 14px 100% repeat-x, radial-gradient(circle at 3px 8px, #fff 4px, transparent 5px) 7px 0 / 14px 100% repeat-x, linear-gradient(180deg, rgba(255,255,255,0.92), rgba(255,255,255,0.42) 45%, transparent 80%); filter: drop-shadow(0 2px 4px rgba(255,255,255,0.4)); }",
      "body.fgb-xmas-on .welcome-gate-card, body.fgb-xmas-on .hero-box, body.fgb-xmas-on .glass-card, body.fgb-xmas-on .info-box, body.fgb-xmas-on .cal-row, body.fgb-xmas-on .item-card, body.fgb-xmas-on .top-nav { position: relative; }",

      /* Santa Biker */
      ".fgb-santa { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 1.5rem; background: transparent; border: none; cursor: pointer; padding: 4px; filter: drop-shadow(0 0 10px rgba(255,213,79,0.9)); animation: fgbSantaBounce 2.4s ease-in-out infinite; z-index: 5; }",
      ".fgb-santa:hover { transform: translateY(-50%) scale(1.1); }",
      "@keyframes fgbSantaBounce { 0%, 100% { transform: translateY(-50%) rotate(-4deg); } 50% { transform: translateY(-50%) rotate(4deg); } }",

      /* Sleigh animation */
      ".fgb-santa-sleigh { position: fixed; top: 15%; left: -120px; font-size: 3rem; filter: drop-shadow(0 0 20px rgba(255,213,79,0.9)); z-index: 9997; pointer-events: none; animation: fgbSantaFly 12s linear forwards; }",
      "@keyframes fgbSantaFly { 0% { left: -120px; transform: translateY(0); } 25% { transform: translateY(-20px); } 50% { transform: translateY(10px); } 75% { transform: translateY(-15px); } 100% { left: 100vw; transform: translateY(0); } }",

      /* Sparkle */
      ".fgb-sparkle { position: fixed; top: -30px; pointer-events: none; z-index: 9999; animation: fgbSparkleFall linear forwards; }",
      "@keyframes fgbSparkleFall { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(105vh) rotate(720deg); opacity: 0; } }",

      /* Toast */
      ".fgb-toast { position: fixed; left: 50%; bottom: 30px; transform: translateX(-50%) translateY(20px); padding: 12px 20px; border-radius: 14px; background: linear-gradient(135deg, rgba(255,213,79,0.95), rgba(255,59,0,0.95)); color: #041018; font-family: var(--font-display, 'Orbitron', sans-serif); font-weight: 800; font-size: 0.85rem; letter-spacing: 0.02em; box-shadow: 0 12px 30px rgba(0,0,0,0.6), 0 0 30px rgba(255,213,79,0.5); opacity: 0; transition: opacity 0.4s ease, transform 0.4s ease; z-index: 10000; text-align: center; max-width: 90vw; }",
      ".fgb-toast.is-show { opacity: 1; transform: translateX(-50%) translateY(0); }",

      /* Xmas card glow */
      "body.fgb-xmas-on .glass-card, body.fgb-xmas-on .hero-box, body.fgb-xmas-on .info-box, body.fgb-xmas-on .partner-tile, body.fgb-xmas-on .cal-row, body.fgb-xmas-on .card-form { outline: 1px solid rgba(255,213,79,0.4); outline-offset: 2px; box-shadow: 0 0 30px rgba(255,213,79,0.16), 0 0 20px rgba(255,59,0,0.12); }",

      /* Reduced motion */
      "@media (prefers-reduced-motion: reduce) { .fgb-santa, .fgb-santa-sleigh, .fgb-sparkle, .fgb-circuit-pulse, .fgb-light, .fgb-vs-btn { animation: none !important; } .fgb-snow-canvas { display: none; } .fgb-snow-roof { display: none; } }"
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
        if (currentView === "circuit") {
          setTimeout(syncCircuitSelection, 60);
        }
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
          initSnowRoofs();
        }, 400);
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

  // ==================== DEBUG API ====================
  if (typeof window !== "undefined") {
    window.__FGB_SEASON_PACK__ = {
      version: "2.0.0",
      parseDate: parseDateText,
      getEvents: getEvents,
      getVetrinaEvents: getVetrinaEvents,
      setView: setViewMode,
      toggleXmas: function () { setXmasState(!xmasOn); },
      isXmasOn: function () { return xmasOn; },
      rerender: onCalendarChange,
      launchSleigh: launchSleigh,
      playBells: playBells,
      sparkleRain: sparkleRain,
      boostXmas: boostXmas
    };
  }
})();