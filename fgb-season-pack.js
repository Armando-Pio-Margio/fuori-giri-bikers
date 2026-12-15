/* ============================================================
   FUORI GIRI BIKERS · fgb-season-pack.js
   Season Pack isolato per vetrina.html e index.html.

   PARTE 1 — CALENDARIO PRO
     • Banner "Prossimo Appuntamento" con countdown live
     • Switch vista Lista ↔ Griglia Mensile 3D
     • Tasto "Salva nel Calendario" (.ics Apple/Google)

   PARTE 2 — CHRISTMAS RACING EDITION
     • Nevicata cyber (canvas, pointer-events:none, z-index:-1)
     • Bagliori oro/rosso + cappello 🎅 sul logo FGB
     • Pillola "🎄 XMAS ON/OFF" persistente (default dicembre)
     • Rispetta prefers-reduced-motion

   Zero modifiche a vetrina.js / app.js / index.html / vetrina.html.
   ============================================================ */
(function () {
  "use strict";

  // ==================== CONFIG ====================
  var LS_XMAS = "fgb_season_xmas_on";
  var LS_VIEW = "fgb_season_cal_view";
  var MONTH_ABBR = ["GEN","FEB","MAR","APR","MAG","GIU","LUG","AGO","SET","OTT","NOV","DIC"];

  // ==================== UTILS ====================
  function pad2(n) { n = Number(n) || 0; return n < 10 ? "0" + n : "" + n; }
  function pad4(n) { n = Number(n) || 0; return String(n).padStart(4, "0"); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function slugify(s) {
    return String(s || "evento").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "evento";
  }
  function dateKey(d) {
    if (!d || !d.getTime) return "";
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function isSameDay(a, b) {
    return a && b && a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function formatItDate(d) {
    if (!d) return "";
    return d.getDate() + " " + ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
      "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"][d.getMonth()] +
      " " + d.getFullYear();
  }

  // ==================== PARSER DATE ====================
  var MONTHS_IT = {
    "gennaio":0,"gen":0,"febbraio":1,"feb":1,"marzo":2,"mar":2,"aprile":3,"apr":3,
    "maggio":4,"mag":4,"giugno":5,"giu":5,"luglio":6,"lug":6,"agosto":7,"ago":7,
    "settembre":8,"set":8,"ottobre":9,"ott":9,"novembre":10,"nov":10,"dicembre":11,"dic":11
  };
  var MONTH_RE = Object.keys(MONTHS_IT).join("|");

  function parseDateText(text) {
    if (!text) return null;
    var t = String(text);

    // ISO YYYY-MM-DD
    var m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      var d0 = new Date(+m[1], +m[2] - 1, +m[3]);
      if (!isNaN(d0.getTime())) return d0;
    }
    // DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY (anno opzionale)
    m = t.match(/(\d{1,2})[\/\.\-](\d{1,2})(?:[\/\.\-](\d{2,4}))?/);
    if (m) {
      var day = +m[1], mon = +m[2] - 1;
      var yr = m[3] ? +m[3] : new Date().getFullYear();
      if (yr < 100) yr += 2000;
      if (day >= 1 && day <= 31 && mon >= 0 && mon <= 11) {
        var d1 = new Date(yr, mon, day);
        if (!isNaN(d1.getTime())) return d1;
      }
    }
    // "15 Dicembre 2026" o "15-16 Dicembre" o "15 dic"
    var re = new RegExp("(\\d{1,2})(?:\\s*[\\-–]\\s*\\d{1,2})?\\s+(" + MONTH_RE + ")(?:\\s+(\\d{4}))?", "i");
    m = t.match(re);
    if (m) {
      var dd = +m[1], mm = MONTHS_IT[(m[2] || "").toLowerCase()];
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
    return { date: date, dateText: text.slice(0, 120), title: title, location: loc, el: el };
  }

  function extractEventFromPhotoPanel(panel) {
    if (!panel) return null;
    var h3 = panel.querySelector("h3");
    if (!h3) return null;
    var title = (h3.textContent || "").trim();
    var metaEl = panel.querySelector("h3 + div");
    var metaText = metaEl ? (metaEl.textContent || "").trim() : "";
    var date = parseDateText(metaText);
    var loc = "";
    var parts = metaText.split("·");
    if (parts.length > 1) loc = parts.slice(1).join("·").trim();
    return { date: date, dateText: metaText, title: title, location: loc };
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
    var out = [];
    var containers = [];
    var eg = document.getElementById("eventsGallery");
    if (eg) containers.push(eg);
    var egAll = document.querySelectorAll(".events-gallery");
    egAll.forEach(function (c) { if (containers.indexOf(c) === -1) containers.push(c); });
    containers.forEach(function (c) {
      c.querySelectorAll(".item-card, .featured-event, [data-event-id]").forEach(function (card) {
        var ev = extractEventFromItemCard(card);
        if (ev) out.push(ev);
      });
    });
    return out;
  }

  function getAllEvents() {
    var v = getVetrinaEvents();
    if (v.length) return v;
    return getCockpitEvents();
  }

  // ==================== PART 1 · COUNTDOWN ====================
  var cdTimer = null;

  function getActiveScope() {
    var b = document.querySelector(".m-btn[data-cal-scope].active");
    return b ? (b.dataset.calScope || "programma") : "programma";
  }

  function renderCountdownBanner() {
    var scope = getActiveScope();
    var existing = document.getElementById("fgbCountdownBanner");
    if (existing) existing.remove();

    // Non mostrare banner se l'utente sta guardando l'Albo d'Oro
    if (scope === "passato") return;

    var events = getAllEvents();
    if (!events.length) return;

    var now = Date.now();
    var future = events.filter(function (e) { return e.date.getTime() > now; });
    future.sort(function (a, b) { return a.date - b.date; });

    var banner = document.createElement("div");
    banner.id = "fgbCountdownBanner";
    banner.className = "fgb-countdown-banner";

    if (!future.length) {
      banner.innerHTML =
        '<div class="fgb-cd-inner"><div class="fgb-cd-empty">' +
        "Nessuna uscita in programma al momento" +
        "</div></div>";
    } else {
      var next = future[0];
      banner.innerHTML =
        '<div class="fgb-cd-inner">' +
          '<div class="fgb-cd-label">🚀 PROSSIMO APPUNTAMENTO</div>' +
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

    // Inserimento: prima nel #calendario (vetrina), poi nel cockpit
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
      if (eg && eg.parentNode) {
        eg.parentNode.insertBefore(banner, eg);
      } else {
        var viewport = document.getElementById("cockpitViewport");
        if (viewport && viewport.querySelector("#page-1")) {
          var p1 = viewport.querySelector("#page-1");
          var ph = p1.querySelector(".page-header");
          if (ph && ph.nextSibling) p1.insertBefore(banner, ph.nextSibling);
          else p1.insertBefore(banner, p1.firstChild);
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
  var currentView = "list";

  function injectViewSwitch() {
    if (document.getElementById("fgbViewSwitch")) return;
    var monthBar = document.getElementById("monthFilterBar");
    if (!monthBar || !monthBar.parentNode) return;

    var sw = document.createElement("div");
    sw.id = "fgbViewSwitch";
    sw.className = "fgb-view-switch";
    sw.setAttribute("role", "tablist");
    sw.setAttribute("aria-label", "Modalità vista calendario");
    sw.innerHTML =
      '<button type="button" class="fgb-vs-btn active" data-view="list" role="tab" aria-selected="true">📋 Lista</button>' +
      '<button type="button" class="fgb-vs-btn" data-view="grid" role="tab" aria-selected="false">📅 Griglia</button>';

    monthBar.parentNode.insertBefore(sw, monthBar.nextSibling);

    sw.querySelectorAll(".fgb-vs-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setViewMode(btn.dataset.view);
      });
    });

    // Griglia container
    var split = document.querySelector(".calendar-split");
    if (split && !document.getElementById("fgbMonthGrid")) {
      var grid = document.createElement("div");
      grid.id = "fgbMonthGrid";
      grid.className = "fgb-grid-month";
      grid.style.display = "none";
      split.appendChild(grid);
    }
  }

  function setViewMode(mode) {
    currentView = mode === "grid" ? "grid" : "list";
    try { localStorage.setItem(LS_VIEW, currentView); } catch (_) {}

    var split = document.querySelector(".calendar-split");
    if (split) split.classList.toggle("fgb-view-grid", currentView === "grid");

    var list = document.getElementById("calendarItemsList");
    var grid = document.getElementById("fgbMonthGrid");
    if (list) list.style.display = currentView === "grid" ? "none" : "";
    if (grid) grid.style.display = currentView === "grid" ? "block" : "none";

    document.querySelectorAll(".fgb-vs-btn").forEach(function (b) {
      var active = b.dataset.view === currentView;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (currentView === "grid") renderGridContent();
    syncGridSelection();
  }

  function getSelectedMonth() {
    var b = document.querySelector(".m-btn[data-month].active");
    return b ? (b.dataset.month || "ALL") : "ALL";
  }

  function renderGridContent() {
    var grid = document.getElementById("fgbMonthGrid");
    if (!grid) return;

    // Raccogli eventi attualmente visibili in lista
    var rows = document.querySelectorAll(".cal-row");
    var eventsByDay = {};
    rows.forEach(function (row) {
      var ev = extractEventFromCalRow(row);
      if (!ev || !ev.date) return;
      var k = dateKey(ev.date);
      if (!eventsByDay[k]) eventsByDay[k] = [];
      eventsByDay[k].push(ev);
    });

    var selMonth = getSelectedMonth();
    var now = new Date();
    var year, month;
    if (selMonth === "ALL" || !selMonth) {
      year = now.getFullYear();
      month = now.getMonth();
    } else {
      year = now.getFullYear();
      month = parseInt(selMonth, 10) - 1;
      if (isNaN(month)) { month = now.getMonth(); }
    }

    grid.innerHTML = renderMonthGrid(year, month, eventsByDay);

    // Handler click giorni
    grid.querySelectorAll(".fgb-grid-cell.has-events").forEach(function (cell) {
      cell.addEventListener("click", function () {
        var key = cell.dataset.gridDate;
        if (key) clickDayByKey(key);
      });
    });
  }

  function renderMonthGrid(year, month, eventsByDay) {
    var firstDay = new Date(year, month, 1);
    var lastDay = new Date(year, month + 1, 0);
    var daysInMonth = lastDay.getDate();
    var startWeekday = firstDay.getDay(); // 0=Dom
    var offset = (startWeekday === 0 ? 6 : startWeekday - 1); // Lun=0
    var headers = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];
    var now = new Date();

    var html = '<div class="fgb-grid-month">';
    html += '<div class="fgb-grid-month-head">' +
      headers.map(function (h) { return '<div class="fgb-grid-dow">' + h + "</div>"; }).join("") +
      "</div>";
    html += '<div class="fgb-grid-cells">';

    for (var i = 0; i < offset; i++) {
      html += '<div class="fgb-grid-cell is-empty"></div>';
    }

    for (var d = 1; d <= daysInMonth; d++) {
      var key = year + "-" + pad2(month + 1) + "-" + pad2(d);
      var dayEvents = eventsByDay[key] || [];
      var has = dayEvents.length > 0;
      var today = isSameDay(new Date(year, month, d), now);

      html += '<button type="button" class="fgb-grid-cell' +
        (has ? " has-events" : "") +
        (today ? " is-today" : "") +
        '" data-grid-date="' + key + '"' +
        (has ? "" : " disabled") + ">" +
        '<span class="fgb-grid-daynum">' + d + "</span>" +
        (has
          ? '<span class="fgb-grid-dots">' +
              Array(Math.min(dayEvents.length, 3)).fill(0)
                .map(function () { return '<span class="fgb-grid-dot"></span>'; }).join("") +
            "</span>"
          : "") +
        "</button>";
    }

    var totalCells = offset + daysInMonth;
    var trailing = (7 - (totalCells % 7)) % 7;
    for (var j = 0; j < trailing; j++) {
      html += '<div class="fgb-grid-cell is-empty"></div>';
    }

    html += "</div></div>";
    return html;
  }

  function clickDayByKey(key) {
    var rows = document.querySelectorAll(".cal-row");
    for (var i = 0; i < rows.length; i++) {
      var ev = extractEventFromCalRow(rows[i]);
      if (ev && ev.date && dateKey(ev.date) === key) {
        rows[i].click();
        return true;
      }
    }
    return false;
  }

  function syncGridSelection() {
    var grid = document.getElementById("fgbMonthGrid");
    if (!grid) return;
    var selected = document.querySelector(".cal-row.selected");
    if (!selected) return;
    var ev = extractEventFromCalRow(selected);
    if (!ev || !ev.date) return;
    var key = dateKey(ev.date);
    grid.querySelectorAll(".fgb-grid-cell").forEach(function (cell) {
      cell.classList.toggle("is-selected", cell.dataset.gridDate === key);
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
    return pad4(d.getUTCFullYear()) + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) +
      "T" + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + "Z";
  }

  function buildIcs(event) {
    var d = event.date;
    var start = pad4(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate());
    var end = start;
    var uid = "fgb-" + d.getTime() + "-" + Math.random().toString(36).slice(2, 10);
    var stamp = formatIcsStamp(new Date());
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Fuori Giri Bikers//FGB Calendar//IT",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + uid + "@fuorigiribikers",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + end,
      "SUMMARY:" + escapeIcs(event.title || "Evento FGB"),
      "LOCATION:" + escapeIcs(event.location || "Campania"),
      "DESCRIPTION:" + escapeIcs("Evento ufficiale Fuori Giri Bikers"),
      "END:VEVENT",
      "END:VCALENDAR"
    ];
    return lines.join("\r\n");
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
    btn.addEventListener("click", function () { downloadIcs(ev); });
    panel.appendChild(btn);
  }

  // ==================== PART 2 · XMAS EDITION ====================
  var prefersReduced = false;
  var xmasOn = false;
  var snowCanvas = null;
  var snowCtx = null;
  var snowFlakes = [];
  var snowRaf = null;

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
    // Default: attivo a dicembre
    return new Date().getMonth() === 11;
  }

  function injectXmasBar() {
    if (document.getElementById("fgbXmasBar")) return;

    var bar = document.createElement("div");
    bar.id = "fgbXmasBar";
    bar.className = "fgb-xmas-bar";
    bar.innerHTML =
      '<span class="fgb-xmas-text">🎄 FGB Winter &amp; Christmas Edition · Auguri a tutta la crew</span>' +
      '<button type="button" class="fgb-xmas-toggle" id="fgbXmasToggle" aria-pressed="false">🎄 XMAS OFF</button>';

    // Inserimento: top di .page-wrap (vetrina) o #cockpitViewport (cockpit)
    var host = document.querySelector(".page-wrap") || document.getElementById("cockpitViewport");
    if (host) {
      host.insertBefore(bar, host.firstChild);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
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
      if (!prefersReduced) initSnow();
    } else {
      document.body.classList.remove("fgb-xmas-on");
      stopSnow();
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
    var count = Math.max(20, Math.min(70, Math.floor(window.innerWidth / 28)));
    snowFlakes = [];
    for (var i = 0; i < count; i++) {
      snowFlakes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 1 + Math.random() * 2.4,
        vy: 0.35 + Math.random() * 1.1,
        vx: -0.25 + Math.random() * 0.5,
        alpha: 0.35 + Math.random() * 0.45,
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

  // ==================== STYLES ====================
  function injectStyles() {
    if (document.getElementById("fgb-season-pack-styles")) return;
    var s = document.createElement("style");
    s.id = "fgb-season-pack-styles";
    s.textContent = [
      /* ---- Countdown banner ---- */
      ".fgb-countdown-banner { margin: 16px 0; }",
      ".fgb-cd-inner {",
      "  position: relative; overflow: hidden;",
      "  background: linear-gradient(135deg, rgba(0,240,255,0.12), rgba(255,59,0,0.10));",
      "  border: 1px solid var(--border-strong, rgba(0,240,255,0.48));",
      "  border-radius: 18px; padding: 16px 20px;",
      "  box-shadow: 0 0 30px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-cd-inner::before {",
      "  content: ''; position: absolute; inset: 0; pointer-events: none;",
      "  background: repeating-linear-gradient(45deg, rgba(255,255,255,0.015) 0 1px, transparent 1px 6px);",
      "}",
      ".fgb-cd-label {",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.12em;",
      "  color: var(--accent, #00f0ff);",
      "  text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48));",
      "  margin-bottom: 4px;",
      "}",
      ".fgb-cd-title {",
      "  font-family: var(--font-display, 'Orbitron', sans-serif);",
      "  font-size: 1.15rem; font-weight: 800; color: #fff; margin-bottom: 2px;",
      "}",
      ".fgb-cd-meta {",
      "  font-size: 0.82rem; color: var(--text-muted, #8aa0c0); margin-bottom: 12px;",
      "}",
      ".fgb-cd-countdown { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }",
      ".fgb-cd-cell {",
      "  display: flex; flex-direction: column; align-items: center;",
      "  min-width: 48px; padding: 6px 10px; border-radius: 10px;",
      "  background: rgba(4,8,16,0.75);",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);",
      "}",
      ".fgb-cd-cell strong {",
      "  font-family: var(--font-display, 'Orbitron', sans-serif);",
      "  font-size: 1.15rem; font-weight: 900; line-height: 1;",
      "  color: var(--accent, #00f0ff);",
      "  text-shadow: 0 0 12px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-cd-cell small {",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.62rem; font-weight: 700; letter-spacing: 0.08em;",
      "  color: var(--text-muted, #8aa0c0); margin-top: 2px;",
      "}",
      ".fgb-cd-sep {",
      "  font-family: var(--font-display, 'Orbitron', sans-serif);",
      "  font-size: 1.05rem; font-weight: 900;",
      "  color: var(--accent, #00f0ff); opacity: 0.6;",
      "  text-shadow: 0 0 10px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-cd-empty {",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  color: var(--text-muted, #8aa0c0); font-size: 0.9rem;",
      "  text-align: center; padding: 6px;",
      "}",

      /* ---- View switch ---- */
      ".fgb-view-switch {",
      "  display: inline-flex; gap: 4px; margin-bottom: 10px; padding: 3px;",
      "  border-radius: 999px; background: rgba(4,8,16,0.72);",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);",
      "}",
      ".fgb-vs-btn {",
      "  border: none; background: transparent;",
      "  color: var(--text-muted, #8aa0c0);",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-weight: 700; font-size: 0.76rem; padding: 7px 14px;",
      "  border-radius: 999px; cursor: pointer;",
      "  transition: all 0.2s ease; min-height: 32px;",
      "}",
      ".fgb-vs-btn.active {",
      "  background: var(--accent, #00f0ff); color: #041018;",
      "  box-shadow: 0 0 16px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",

      /* ---- Monthly grid ---- */
      ".calendar-split > .calendar-list,",
      ".calendar-split > #fgbMonthGrid { grid-column: 1; grid-row: 1; }",
      ".calendar-split > .calendar-photo-panel { grid-column: 2; grid-row: 1; }",
      "@media (max-width: 820px) {",
      "  .calendar-split > .calendar-list,",
      "  .calendar-split > #fgbMonthGrid,",
      "  .calendar-split > .calendar-photo-panel {",
      "    grid-column: 1; grid-row: auto;",
      "  }",
      "}",
      ".fgb-grid-month {",
      "  background: var(--bg-card, rgba(14,22,42,0.72));",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  border-radius: 18px; padding: 14px;",
      "  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);",
      "  box-shadow: 0 14px 34px rgba(0,0,0,0.5);",
      "}",
      ".fgb-grid-month-head {",
      "  display: grid; grid-template-columns: repeat(7, 1fr);",
      "  gap: 4px; margin-bottom: 6px;",
      "}",
      ".fgb-grid-dow {",
      "  text-align: center;",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em;",
      "  color: var(--accent, #00f0ff);",
      "  text-shadow: 0 0 8px var(--accent-glow, rgba(0,240,255,0.48));",
      "  padding: 6px 0;",
      "}",
      ".fgb-grid-cells {",
      "  display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px;",
      "}",
      ".fgb-grid-cell {",
      "  position: relative; aspect-ratio: 1 / 1; min-height: 44px;",
      "  border: 1px solid var(--border-glass, rgba(0,240,255,0.18));",
      "  background: rgba(4,8,16,0.6); border-radius: 10px;",
      "  display: flex; flex-direction: column; align-items: center; justify-content: center;",
      "  cursor: pointer; transition: all 0.2s ease;",
      "  color: var(--text-main, #eef6ff);",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.82rem; font-weight: 700; padding: 4px 2px;",
      "}",
      ".fgb-grid-cell.is-empty {",
      "  border-color: transparent; background: transparent;",
      "  cursor: default; pointer-events: none;",
      "}",
      ".fgb-grid-cell:not(.is-empty):not([disabled]):hover {",
      "  border-color: var(--border-strong, rgba(0,240,255,0.48));",
      "  background: rgba(0,240,255,0.06); transform: translateY(-1px);",
      "}",
      ".fgb-grid-cell.has-events {",
      "  border-color: var(--accent, #00f0ff);",
      "  background: rgba(0,240,255,0.12);",
      "  box-shadow: 0 0 14px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      ".fgb-grid-cell.is-today {",
      "  border-color: var(--gold, #ffd54f);",
      "  box-shadow: 0 0 14px rgba(255,213,79,0.5);",
      "}",
      ".fgb-grid-cell.is-selected {",
      "  border-color: var(--accent, #00f0ff);",
      "  background: rgba(0,240,255,0.24);",
      "  box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.6));",
      "  color: #fff;",
      "}",
      ".fgb-grid-cell[disabled] { opacity: 0.55; cursor: default; }",
      ".fgb-grid-daynum { position: relative; z-index: 1; }",
      ".fgb-grid-dots { display: flex; gap: 2px; margin-top: 2px; }",
      ".fgb-grid-dot {",
      "  width: 4px; height: 4px; border-radius: 50%;",
      "  background: var(--accent, #00f0ff);",
      "  box-shadow: 0 0 4px var(--accent-glow, rgba(0,240,255,0.48));",
      "}",
      "@media (max-width: 540px) {",
      "  .fgb-grid-cell { min-height: 38px; font-size: 0.72rem; }",
      "  .fgb-grid-dow { font-size: 0.64rem; }",
      "}",

      /* ---- ICS button ---- */
      ".fgb-ics-btn {",
      "  display: inline-flex; align-items: center; justify-content: center; gap: 6px;",
      "  margin-top: 10px; padding: 9px 14px; border-radius: 12px;",
      "  border: 1px solid var(--border-strong, rgba(0,240,255,0.48));",
      "  background: rgba(0,240,255,0.08);",
      "  color: var(--accent, #00f0ff);",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-weight: 700; font-size: 0.82rem; cursor: pointer;",
      "  transition: all 0.2s ease; min-height: 40px;",
      "}",
      ".fgb-ics-btn:hover {",
      "  background: var(--accent, #00f0ff); color: #041018;",
      "  box-shadow: 0 0 22px var(--accent-glow, rgba(0,240,255,0.48));",
      "  transform: translateY(-1px);",
      "}",

      /* ---- XMAS BAR ---- */
      ".fgb-xmas-bar {",
      "  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;",
      "  gap: 10px; margin: 14px 0; padding: 8px 14px; border-radius: 999px;",
      "  background: linear-gradient(135deg, rgba(255,213,79,0.14), rgba(255,59,0,0.14));",
      "  border: 1px solid rgba(255,213,79,0.5);",
      "  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);",
      "  box-shadow: 0 0 24px rgba(255,213,79,0.22);",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.78rem; color: #fff;",
      "}",
      ".fgb-xmas-text {",
      "  font-weight: 700; letter-spacing: 0.04em;",
      "  text-shadow: 0 0 12px rgba(255,213,79,0.4);",
      "}",
      ".fgb-xmas-toggle {",
      "  padding: 6px 12px; border-radius: 999px;",
      "  border: 1px solid rgba(255,213,79,0.6);",
      "  background: rgba(4,8,16,0.6); color: #ffd54f;",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.74rem; font-weight: 700; letter-spacing: 0.04em;",
      "  cursor: pointer; transition: all 0.2s ease; min-height: 32px;",
      "}",
      ".fgb-xmas-toggle:hover {",
      "  background: rgba(255,213,79,0.2);",
      "  box-shadow: 0 0 18px rgba(255,213,79,0.5);",
      "}",
      ".fgb-xmas-toggle[aria-pressed='true'] {",
      "  background: linear-gradient(135deg, #ffd54f, #ffb300);",
      "  color: #041018; border-color: #ffd54f;",
      "  box-shadow: 0 0 22px rgba(255,213,79,0.6);",
      "}",

      /* ---- Snow canvas ---- */
      ".fgb-snow-canvas {",
      "  position: fixed; inset: 0; pointer-events: none;",
      "  z-index: -1; opacity: 0.9;",
      "}",

      /* ---- Xmas ON effects ---- */
      "body.fgb-xmas-on .glass-card,",
      "body.fgb-xmas-on .hero-box,",
      "body.fgb-xmas-on .info-box,",
      "body.fgb-xmas-on .partner-tile,",
      "body.fgb-xmas-on .cal-row,",
      "body.fgb-xmas-on .item-card,",
      "body.fgb-xmas-on .card-form {",
      "  outline: 1px solid rgba(255,213,79,0.35);",
      "  outline-offset: 2px;",
      "}",
      "body.fgb-xmas-on .brand-link,",
      "body.fgb-xmas-on .brand-emblem,",
      "body.fgb-xmas-on .logo-halo { position: relative; }",
      "body.fgb-xmas-on .brand-link::after,",
      "body.fgb-xmas-on .brand-emblem::after {",
      "  content: '🎅'; position: absolute; top: -14px; right: -14px;",
      "  font-size: 1.1rem;",
      "  filter: drop-shadow(0 0 10px rgba(255,213,79,0.9));",
      "  animation: fgbXmasTwinkle 2.4s ease-in-out infinite;",
      "  pointer-events: none; z-index: 3;",
      "}",
      "body.fgb-xmas-on .logo-halo::after {",
      "  content: '🎄'; position: absolute; top: -18px; right: -18px;",
      "  font-size: 2rem;",
      "  filter: drop-shadow(0 0 14px rgba(255,213,79,0.9));",
      "  animation: fgbXmasTwinkle 3s ease-in-out infinite;",
      "  pointer-events: none; z-index: 3;",
      "}",
      "@keyframes fgbXmasTwinkle {",
      "  0%, 100% { transform: scale(1) rotate(-6deg); filter: drop-shadow(0 0 10px rgba(255,213,79,0.9)); }",
      "  50% { transform: scale(1.08) rotate(6deg); filter: drop-shadow(0 0 20px rgba(255,213,79,1)); }",
      "}",
      "@media (prefers-reduced-motion: reduce) {",
      "  body.fgb-xmas-on .brand-link::after,",
      "  body.fgb-xmas-on .brand-emblem::after,",
      "  body.fgb-xmas-on .logo-halo::after { animation: none; }",
      "  .fgb-snow-canvas { display: none; }",
      "}",
      /* ---- Reduced motion per griglia e countdown ---- */
      "@media (prefers-reduced-motion: reduce) {",
      "  .fgb-grid-cell:not(.is-empty):not([disabled]):hover { transform: none; }",
      "  .fgb-ics-btn:hover { transform: none; }",
      "}",
    ].join("\n");
    document.head.appendChild(style);
  }

  // ==================== OBSERVERS ====================
  var updTimer = null;
  function scheduleUpdate() {
    if (updTimer) clearTimeout(updTimer);
    updTimer = setTimeout(function () {
      updTimer = null;
      onCalendarChange();
    }, 150);
  }

  function onCalendarChange() {
    try { renderCountdownBanner(); } catch (_) {}
    if (currentView === "grid") {
      try { renderGridContent(); } catch (_) {}
    }
    try { syncGridSelection(); } catch (_) {}
  }

  function initObservers() {
    // Vetrina: lista calendario
    var listEl = document.getElementById("calendarItemsList");
    if (listEl && window.MutationObserver) {
      new MutationObserver(scheduleUpdate).observe(listEl, { childList: true, subtree: true });
    }

    // Vetrina: pannello foto (per ICS button)
    var photoPanel = document.getElementById("calendarPhotoPreview");
    if (photoPanel && window.MutationObserver) {
      new MutationObserver(function () {
        setTimeout(attachIcsToPhotoPanel, 30);
      }).observe(photoPanel, { childList: true, subtree: true });
    }

    // Cockpit: event gallery
    var eg = document.getElementById("eventsGallery");
    if (eg && window.MutationObserver) {
      new MutationObserver(scheduleUpdate).observe(eg, { childList: true, subtree: true });
    }

    // Generico: osserviamo anche body per nuove card cockpit (page switch)
    if (document.body && window.MutationObserver) {
      var lastCheck = 0;
      new MutationObserver(function (muts) {
        // Debounce: solo se davvero cambiano card evento
        var now = Date.now();
        if (now - lastCheck < 300) return;
        var hasCard = muts.some(function (m) {
          if (m.type !== "childList") return false;
          var nodes = [].concat(
            Array.prototype.slice.call(m.addedNodes || []),
            Array.prototype.slice.call(m.removedNodes || [])
          );
          return nodes.some(function (n) {
            return n.nodeType === 1 && (
              (n.classList && (n.classList.contains("item-card") || n.classList.contains("cal-row") || n.classList.contains("featured-event"))) ||
              (n.querySelector && n.querySelector(".item-card, .cal-row"))
            );
          });
        });
        if (hasCard) {
          lastCheck = now;
          scheduleUpdate();
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  // ==================== BOOT ====================
  function boot() {
    detectReducedMotion();
    injectStyles();

    // Parte 1: calendario pro
    injectViewSwitch();
    // Ripristina vista salvata
    var savedView = "list";
    try { savedView = localStorage.getItem(LS_VIEW) || "list"; } catch (_) {}
    currentView = savedView === "grid" ? "grid" : "list";

    // Parte 2: Xmas
    injectXmasBar();
    var initialState = getInitialXmasState();
    setXmasState(initialState);

    // Render iniziale + observers
    onCalendarChange();
    initObservers();

    // Se view salvata era grid, applica dopo un attimo (per attendere render iniziale)
    if (currentView === "grid") {
      setTimeout(function () { setViewMode("grid"); }, 350);
    }

    // Rende visibile il pannello foto corrente con ICS
    setTimeout(attachIcsToPhotoPanel, 500);

    // Polling leggero per countdown grid sync (fallback per mutazioni non osservate)
    setInterval(function () {
      var sel = document.querySelector(".cal-row.selected");
      if (sel) syncGridSelection();
    }, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  // Debug API
  if (typeof window !== "undefined") {
    window.__FGB_SEASON_PACK__ = {
      version: "1.0.0",
      parseDate: parseDateText,
      getEvents: getAllEvents,
      setView: setViewMode,
      toggleXmas: function () { setXmasState(!xmasOn); },
      isXmasOn: function () { return xmasOn; },
      rerender: onCalendarChange
    };
  }
})();