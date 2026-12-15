/* ============================================================
   FUORI GIRI BIKERS · fgb-meteo.js
   Plugin meteo isolato per vetrina.html e index.html.
   Rileva automaticamente uscite/eventi, estrae località e data,
   interroga Open-Meteo (geocoding + forecast, no API key) con
   cache in sessionStorage, e mostra un badge telemetrico stile
   cockpit dentro le card e nel pannello foto.

   Zero dipendenze · zero modifiche a vetrina.js / app.js / dati.js.
   ============================================================ */
(function () {
  "use strict";

  // ==================== CONFIG ====================
  var TTL_WX = 30 * 60 * 1000;            // 30 min cache meteo
  var TTL_GEO = 7 * 24 * 60 * 60 * 1000;  // 7 giorni cache geocoding
  var MAX_FORECAST_DAYS = 14;             // limite previsioni mostrabili
  var FETCH_TIMEOUT_MS = 8000;

  // ==================== CACHE (mem + sessionStorage) ====================
  var mem = new Map();
  function cGet(k) {
    if (mem.has(k)) {
      var e = mem.get(k);
      if (Date.now() < e.x) return e.v;
      mem.delete(k);
    }
    try {
      var raw = sessionStorage.getItem(k);
      if (!raw) return null;
      var e2 = JSON.parse(raw);
      if (Date.now() < e2.x) { mem.set(k, e2); return e2.v; }
      sessionStorage.removeItem(k);
    } catch (_) {}
    return null;
  }
  function cSet(k, v, ttl) {
    var e = { v: v, x: Date.now() + ttl };
    mem.set(k, e);
    try { sessionStorage.setItem(k, JSON.stringify(e)); } catch (_) {}
  }

  // ==================== PARSER DATE ====================
  var MF = ["gennaio","febbraio","marzo","aprile","maggio","giugno",
            "luglio","agosto","settembre","ottobre","novembre","dicembre"];
  var MA = ["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  var ML = {};
  MF.forEach(function (m, i) { ML[m] = i; });
  MA.forEach(function (m, i) { ML[m] = i; });

  function parseDateText(t) {
    if (!t) return null;
    var m;

    // DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY (anno opzionale)
    m = t.match(/\b(\d{1,2})[\/\.\-](\d{1,2})(?:[\/\.\-](\d{2,4}))?\b/);
    if (m) {
      var d = +m[1], mo = +m[2] - 1;
      var y = m[3] ? +m[3] : new Date().getFullYear();
      if (y < 100) y += 2000;
      if (d >= 1 && d <= 31 && mo >= 0 && mo <= 11) {
        var dt = new Date(y, mo, d);
        if (!isNaN(dt.getTime())) return dt;
      }
    }

    // "15 Dicembre 2026" o "15-16 Dicembre" o "15 dic"
    var allMonths = MF.concat(MA).join("|");
    var re = new RegExp(
      "\\b(\\d{1,2})(?:\\s*[\\-–]\\s*\\d{1,2})?\\s+(" + allMonths + ")(?:\\s+(\\d{4}))?\\b",
      "i"
    );
    m = t.match(re);
    if (m) {
      var d2 = +m[1];
      var moWord = (m[2] || "").toLowerCase();
      var mo2 = ML[moWord];
      if (mo2 !== undefined && d2 >= 1 && d2 <= 31) {
        var y2 = m[3] ? +m[3] : new Date().getFullYear();
        var dt2 = new Date(y2, mo2, d2);
        if (!isNaN(dt2.getTime())) return dt2;
      }
    }

    return null;
  }

  function parseDate(text, el) {
    if (el) {
      var attrs = ["data-date", "data-data", "data-when", "data-iso"];
      for (var i = 0; i < attrs.length; i++) {
        var v = el.getAttribute && el.getAttribute(attrs[i]);
        if (v) {
          var mm = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (mm) {
            var d = new Date(+mm[1], +mm[2] - 1, +mm[3]);
            if (!isNaN(d.getTime())) return d;
          }
          var dt = parseDateText(v);
          if (dt) return dt;
        }
      }
    }
    return parseDateText(text);
  }

  // ==================== PARSER LOCALITÀ ====================
  var CITIES = [
    "Caserta","Napoli","Benevento","Avellino","Salerno",
    "Sorrento","Amalfi","Positano","Pompei","Ercolano",
    "Torre del Greco","Torre Annunziata","Castellammare","Ischia","Capri","Procida",
    "Santa Maria Capua Vetere","Aversa","Maddaloni","Marcianise","Mondragone",
    "Sessa Aurunca","Piedimonte Matese","Vico Equense","Gragnano","Scafati",
    "Nocera","Cava de' Tirreni","Vietri sul Mare","Ravello","Paestum",
    "Agropoli","Palinuro","Marina di Camerota","Battipaglia","Eboli",
    "Contursi Terme","Ariano Irpino","Montella","Telese Terme","Pietrelcina",
    "Costiera Amalfitana","Monte Faito","Monte Terminio","Partenio","Matese",
    "Lago di Telese","Taburno","Cilento","Vesuvio"
  ];

  function parseLocation(text, el) {
    if (el) {
      var attrs = ["data-location", "data-luogo", "data-place", "data-citta", "data-city"];
      for (var i = 0; i < attrs.length; i++) {
        var v = el.getAttribute && el.getAttribute(attrs[i]);
        if (v && v.trim().length >= 2) return v.trim();
      }
    }
    if (!text) return null;

    // Pattern con etichetta esplicita
    var m = text.match(
      /(?:localit[àa]|luogo|dove|presso|ritrovo|partenza|destinazione|zona)\s*[:\-]\s*([^\n\r,;•|\.]{2,60})/i
    );
    if (m) {
      var v2 = m[1].trim();
      if (v2.length >= 2) return v2;
    }

    // Città note (Campania)
    for (var j = 0; j < CITIES.length; j++) {
      var city = CITIES[j];
      var esc = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "[''']");
      var re = new RegExp("\\b" + esc + "\\b", "i");
      if (re.test(text)) return city;
    }

    return null;
  }

  // ==================== FETCH CON TIMEOUT ====================
  async function fetchJsonWithTimeout(url) {
    var ctrl = null, timer = null;
    try {
      if (typeof AbortController !== "undefined") {
        ctrl = new AbortController();
        timer = setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, FETCH_TIMEOUT_MS);
      }
      var res = await fetch(url, {
        cache: "default",
        mode: "cors",
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res || !res.ok) return null;
      return await res.json();
    } catch (_) {
      if (timer) clearTimeout(timer);
      return null;
    }
  }

  // ==================== API OPEN-METEO ====================
  async function geocode(loc) {
    var k = "fgb_geo_" + loc.toLowerCase().replace(/\s+/g, "_");
    var c = cGet(k);
    if (c) return c;
    var url = "https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent(loc) + "&count=1&language=it&format=json";
    var j = await fetchJsonWithTimeout(url);
    if (!j || !j.results || !j.results.length) return null;
    var r = j.results[0];
    var out = { lat: r.latitude, lon: r.longitude, name: r.name };
    cSet(k, out, TTL_GEO);
    return out;
  }

  async function fetchWx(lat, lon, iso) {
    var k = "fgb_wx_" + lat.toFixed(3) + "_" + lon.toFixed(3) + "_" + iso;
    var c = cGet(k);
    if (c) return c;
    var url = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + lat + "&longitude=" + lon +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,weather_code" +
      "&timezone=auto&start_date=" + iso + "&end_date=" + iso;
    var j = await fetchJsonWithTimeout(url);
    if (!j || !j.daily || !j.daily.time || !j.daily.time.length) return null;
    var out = {
      tmax: j.daily.temperature_2m_max[0],
      tmin: j.daily.temperature_2m_min[0],
      rain: j.daily.precipitation_probability_max[0],
      wind: j.daily.wind_speed_10m_max[0],
      code: j.daily.weather_code[0]
    };
    cSet(k, out, TTL_WX);
    return out;
  }

  // ==================== ICONE METEO (WMO codes) ====================
  function ico(code) {
    if (code === 0) return "☀️";
    if (code === 1 || code === 2) return "🌤️";
    if (code === 3) return "☁️";
    if (code === 45 || code === 48) return "🌫️";
    if (code >= 51 && code <= 57) return "🌦️";
    if (code >= 61 && code <= 67) return "🌧️";
    if (code >= 71 && code <= 77) return "🌨️";
    if (code >= 80 && code <= 82) return "🌧️";
    if (code >= 85 && code <= 86) return "🌨️";
    if (code >= 95) return "⛈️";
    return "🌡️";
  }

  // ==================== BADGE BUILDER ====================
  function buildBadge(state, data) {
    var el = document.createElement("span");
    el.className = "fgb-meteo-badge";
    el.setAttribute("data-state", state);
    el.setAttribute("aria-label", "Meteo previsto per l'uscita");

    if (state === "loading") {
      el.innerHTML =
        '<span class="fgb-meteo-ico">🛰️</span>' +
        '<span class="fgb-meteo-txt">Meteo…</span>';
    } else if (state === "far") {
      el.innerHTML =
        '<span class="fgb-meteo-ico">📅</span>' +
        '<span class="fgb-meteo-txt">Previsioni a ' + MAX_FORECAST_DAYS + 'gg dall\'uscita</span>';
    } else if (state === "past") {
      el.innerHTML =
        '<span class="fgb-meteo-ico">📜</span>' +
        '<span class="fgb-meteo-txt">Uscita passata</span>';
    } else if (state === "error" || !data) {
      el.innerHTML =
        '<span class="fgb-meteo-ico">📡</span>' +
        '<span class="fgb-meteo-txt">Meteo N/D</span>';
    } else {
      el.innerHTML =
        '<span class="fgb-meteo-ico">' + ico(data.code) + '</span>' +
        '<span class="fgb-meteo-txt">' +
          Math.round(data.tmax) + "°/" + Math.round(data.tmin) + "° · " +
          "💧" + Math.round(data.rain || 0) + "% · " +
          "💨" + Math.round(data.wind || 0) + " km/h" +
        "</span>";
    }
    return el;
  }

  // ==================== PROCESS ELEMENT ====================
  var tokens = new WeakMap();
  function bump(el) {
    var t = (tokens.get(el) || 0) + 1;
    tokens.set(el, t);
    return t;
  }
  function alive(el, t) { return tokens.get(el) === t; }

  async function processEl(el, mount) {
    if (!el) return;
    var st = el.getAttribute("data-fgb-meteo");
    if (st === "done" || st === "skip" || st === "processing") return;

    var text = (el.textContent || "").replace(/\s+/g, " ").trim();
    var loc = parseLocation(text, el);
    var dt = parseDate(text, el);

    if (!loc || !dt) {
      el.setAttribute("data-fgb-meteo", "skip");
      return;
    }

    el.setAttribute("data-fgb-meteo", "processing");
    var tk = bump(el);

    // Rimuovi vecchio badge (se presente)
    var old = el.querySelector(".fgb-meteo-badge");
    if (old) old.remove();

    var b = buildBadge("loading");
    mount(el, b);

    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    var diffDays = Math.round((d - today) / 86400000);

    if (diffDays < -1) {
      if (!alive(el, tk)) return;
      b.replaceWith(buildBadge("past"));
      el.setAttribute("data-fgb-meteo", "done");
      return;
    }
    if (diffDays > MAX_FORECAST_DAYS) {
      if (!alive(el, tk)) return;
      b.replaceWith(buildBadge("far"));
      el.setAttribute("data-fgb-meteo", "done");
      return;
    }

    var geo = await geocode(loc);
    if (!alive(el, tk)) return;
    if (!geo) {
      b.replaceWith(buildBadge("error"));
      el.setAttribute("data-fgb-meteo", "done");
      return;
    }

    var iso = d.toISOString().split("T")[0];
    var wx = await fetchWx(geo.lat, geo.lon, iso);
    if (!alive(el, tk)) return;
    if (!wx) {
      b.replaceWith(buildBadge("error"));
      el.setAttribute("data-fgb-meteo", "done");
      return;
    }

    b.replaceWith(buildBadge("ok", wx));
    el.setAttribute("data-fgb-meteo", "done");
  }

  // ==================== MOUNT HELPERS ====================
  function mountCard(el, b) {
    var top = el.querySelector(".cal-row-top");
    if (top && top.parentNode === el) {
      top.parentNode.insertBefore(b, top.nextSibling);
      return;
    }
    var head = el.querySelector(".card-head");
    if (head && head.parentNode === el) {
      head.parentNode.insertBefore(b, head.nextSibling);
      return;
    }
    el.appendChild(b);
  }

  function mountPanel(panel, b) {
    panel.appendChild(b);
  }

  // ==================== SCAN ====================
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () {
      pending = false;
      scan();
    }, 250);
  }

  function scan() {
    try {
      // Card calendario vetrina
      var rows = document.querySelectorAll(".cal-row");
      for (var i = 0; i < rows.length; i++) {
        processEl(rows[i], mountCard);
      }

      // Card eventi cockpit (item-card è usato in più griglie)
      var cards = document.querySelectorAll(".item-card");
      for (var j = 0; j < cards.length; j++) {
        processEl(cards[j], mountCard);
      }

      // Pannello foto vetrina (cambia contenuto al click di un .cal-row)
      var panel = document.getElementById("calendarPhotoPreview");
      if (panel) {
        var text = (panel.textContent || "").replace(/\s+/g, " ").trim();
        var hash = text.length + ":" + text.slice(0, 120);
        if (panel.dataset.fgbMeteoHash !== hash) {
          panel.dataset.fgbMeteoHash = hash;
          var old = panel.querySelector(".fgb-meteo-badge");
          if (old) old.remove();
          panel.removeAttribute("data-fgb-meteo");
          if (text.length > 20) {
            processEl(panel, mountPanel);
          }
        }
      }
    } catch (_) {}
  }

  // ==================== STILI SCOPED ====================
  function injectStyles() {
    if (document.getElementById("fgb-meteo-styles")) return;
    var s = document.createElement("style");
    s.id = "fgb-meteo-styles";
    s.textContent = [
      ".fgb-meteo-badge {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 6px;",
      "  margin: 8px 0 0;",
      "  padding: 5px 10px;",
      "  border-radius: 999px;",
      "  font-family: var(--font-racing, 'Chakra Petch', sans-serif);",
      "  font-size: 0.72rem;",
      "  font-weight: 700;",
      "  letter-spacing: 0.04em;",
      "  line-height: 1;",
      "  background: rgba(0, 240, 255, 0.08);",
      "  border: 1px solid var(--border-glass, rgba(0, 240, 255, 0.18));",
      "  color: var(--text-main, #eef6ff);",
      "  box-shadow: 0 0 12px rgba(0, 240, 255, 0.16);",
      "  white-space: nowrap;",
      "  max-width: 100%;",
      "  overflow: hidden;",
      "  text-overflow: ellipsis;",
      "}",
      ".fgb-meteo-badge[data-state='far'],",
      ".fgb-meteo-badge[data-state='past'],",
      ".fgb-meteo-badge[data-state='error'] {",
      "  background: rgba(120, 130, 150, 0.14);",
      "  border-color: rgba(150, 160, 180, 0.28);",
      "  color: var(--text-muted, #8aa0c0);",
      "  box-shadow: none;",
      "}",
      ".fgb-meteo-ico { font-size: 0.9rem; line-height: 1; flex-shrink: 0; }",
      ".fgb-meteo-txt { overflow: hidden; text-overflow: ellipsis; }",
    ].join("\n");
    document.head.appendChild(s);
  }

  // ==================== OBSERVER ====================
  function initObserver() {
    if (!document.body || typeof MutationObserver === "undefined") return;
    var obs = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === "childList" && m.addedNodes && m.addedNodes.length) {
          schedule();
          return;
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  // ==================== BOOT ====================
  function boot() {
    injectStyles();
    scan();
    initObserver();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  // API di debug
  if (typeof window !== "undefined") {
    window.__FGB_METEO__ = {
      parseDate: function (t) { return parseDateText(t); },
      parseLocation: function (t) { return parseLocation(t, null); },
      scan: scan
    };
  }
})();