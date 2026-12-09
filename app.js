/* =========================================================
   FUORI GIRI BIKERS — LOGICA FRONTEND PRINCIPALE v93
   ========================================================= */
(() => {
  "use strict";

  const LS_KEYS = {
    USER: "fgb_v93_user",
    GARAGE: "fgb_v93_garage",
    CHECKLIST: "fgb_v93_checklist",
    DISMISSED_BANNERS: "fgb_v93_dismissed_banners",
    HUD_MINIMIZED: "fgb_v93_hud_min",
    MAP_MODE: "fgb_v93_map_mode",
    LOCAL_STATE_CACHE: "fgb_v93_state_cache"
  };

  let appState = JSON.parse(JSON.stringify(window.FGB_DEFAULT_STATE));
  let currentUser = null; // { id, name, levelId, cardCode, bike }
  let activeMarketCategory = "Tutti";
  let currentGear = 1;
  let redlineForced = false;

  const GEAR_TELEMETRY = {
    1: { label: "1ª", rpm: "3.200 RPM", angle: -65, offset: 225, leds: 2, name: "Home & Bacheca" },
    2: { label: "2ª", rpm: "5.800 RPM", angle: -38, offset: 185, leds: 4, name: "Sondaggi & Meteo" },
    3: { label: "3ª", rpm: "8.400 RPM", angle: -8,  offset: 140, leds: 6, name: "Albo & Fotografi" },
    4: { label: "4ª", rpm: "10.900 RPM", angle: 24, offset: 95,  leds: 8, name: "Partner & Mercatino" },
    5: { label: "5ª", rpm: "12.800 RPM", angle: 54, offset: 48,  leds: 9, name: "Il Mio Box & Card" },
    6: { label: "6ª", rpm: "14.500 REDLINE", angle: 82, offset: 0, leds: 10, name: "FUORIGIRI" }
  };

  /* =========================================================
     UTILITY & HELPER
     ========================================================= */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function showToast(msg) {
    const el = $("#toastNotification");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add("hidden"), 3400);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getApiUrl(path) {
    const base = (appState.apiBaseUrl || "").replace(/\/$/, "");
    return `${base}${path}`;
  }

  async function compressImageFile(file, maxWidth = 960, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* =========================================================
     CARICAMENTO STATO CLOUD / FALLBACK OFFLINE
     ========================================================= */
  async function loadCloudState() {
    try {
      const cached = localStorage.getItem(LS_KEYS.LOCAL_STATE_CACHE);
      if (cached) {
        const parsed = JSON.parse(cached);
        appState = { ...appState, ...parsed };
      }
    } catch (_) {}

    try {
      const res = await fetch(getApiUrl("/api/state"), { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (data && typeof data === "object") {
        appState = { ...window.FGB_DEFAULT_STATE, ...data };
        localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
      }
    } catch (_) {
      // Fallback silenzioso su default-state.js / cache locale
    }
    syncPhotographerStepsAutomatically();
  }

  function syncPhotographerStepsAutomatically() {
    if (!Array.isArray(appState.photographers) || !appState.poll || !Array.isArray(appState.poll.options)) return;
    appState.photographers.forEach((ph) => {
      if (!ph.active || !ph.passName) return;
      const exists = appState.poll.options.some(
        (opt) => opt.label.toLowerCase().trim() === ph.passName.toLowerCase().trim()
      );
      if (!exists) {
        appState.poll.options.push({
          id: "opt-auto-" + ph.id,
          label: ph.passName,
          km: "Spot Fotografo",
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ph.passName)}`,
          votes: 0,
          voters: [],
          autoAddedByPhotographer: true
        });
      }
    });
  }

  /* =========================================================
     HUD CONTAGIRI / CONTAMARCE & CHECK-CONTROL D'AVVIO
     ========================================================= */
  function initHud() {
    const savedMap = localStorage.getItem(LS_KEYS.MAP_MODE) || "ROAD";
    setEngineMap(savedMap);

    if (localStorage.getItem(LS_KEYS.HUD_MINIMIZED) === "1") {
      $("#fgbHud").classList.add("minimized");
      document.body.classList.add("hud-minimized");
    }

    // Check-Control Sweep d'Avvio
    setGearDisplay(6, true);
    setTimeout(() => {
      setGearDisplay(1, false);
    }, 650);

    // Map buttons
    $$(".map-btn").forEach((btn) => {
      btn.addEventListener("click", () => setEngineMap(btn.dataset.setMap));
    });

    // Gear tabs
    $$(".gear-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const gear = Number(tab.dataset.gear);
        const targetId = tab.dataset.target;
        selectGearAndScroll(gear, targetId);
      });
    });

    // Minimize / Expand HUD
    $("#hudMinimizeBtn").addEventListener("click", () => {
      $("#fgbHud").classList.add("minimized");
      document.body.classList.add("hud-minimized");
      localStorage.setItem(LS_KEYS.HUD_MINIMIZED, "1");
    });

    $("#hudExpandBtn").addEventListener("click", () => {
      $("#fgbHud").classList.remove("minimized");
      document.body.classList.remove("hud-minimized");
      localStorage.setItem(LS_KEYS.HUD_MINIMIZED, "0");
    });

    // Scroll spy leggero
    window.addEventListener("scroll", () => {
      const sections = $$(".page-section");
      let activeGear = currentGear;
      const offset = 210;
      sections.forEach((sec) => {
        const top = sec.offsetTop - offset;
        if (window.scrollY >= top) {
          activeGear = Number(sec.dataset.sectionGear);
        }
      });
      if (activeGear !== currentGear) {
        setGearDisplay(activeGear, false);
      }
    }, { passive: true });
  }

  function setEngineMap(mapName) {
    const valid = ["ROAD", "SPORT", "RACE"].includes(mapName) ? mapName : "ROAD";
    document.body.dataset.map = valid;
    localStorage.setItem(LS_KEYS.MAP_MODE, valid);
    $$(".map-btn").forEach((b) => b.classList.toggle("active", b.dataset.setMap === valid));
  }

  function setGearDisplay(gear, isBootSweep = false) {
    currentGear = gear;
    const cfg = GEAR_TELEMETRY[gear] || GEAR_TELEMETRY[1];
    $("#hudGearValue").textContent = cfg.label;
    $("#hudRpmText").textContent = cfg.rpm;
    $("#miniGearBadge").textContent = cfg.label;
    $("#miniSectionLabel").textContent = cfg.name;

    const needle = $("#tachoNeedle");
    const arc = $("#tachoArc");
    if (needle) needle.setAttribute("transform", `rotate(${cfg.angle} 110 104)`);
    if (arc) arc.setAttribute("stroke-dashoffset", String(cfg.offset));

    const leds = $$("#hudShiftLights .led");
    leds.forEach((led, idx) => {
      led.classList.toggle("on", idx < cfg.leds);
    });

    const hud = $("#fgbHud");
    const isRedline = gear === 6 || redlineForced || isBootSweep;
    hud.classList.toggle("redline-active", isRedline);

    $$(".gear-tab").forEach((t) => {
      t.classList.toggle("active", Number(t.dataset.gear) === gear);
    });
  }

  function selectGearAndScroll(gear, targetId) {
    setGearDisplay(gear, false);
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* =========================================================
     AUTENTICAZIONE RIDER / OSPITE
     ========================================================= */
  function loadSavedUser() {
    try {
      const raw = localStorage.getItem(LS_KEYS.USER);
      if (raw) {
        const parsed = JSON.parse(raw);
        const fresh = (appState.members || []).find((m) => m.id === parsed.id);
        currentUser = fresh || parsed;
      }
    } catch (_) {}
  }

  function updateHeroAndAuthUI() {
    const nameEl = $("#heroRiderName");
    const hudBadge = $("#hudUserBadge");
    const ttGuest = $("#ttGuest");
    const ttVip = $("#ttVip");
    const ttFuorigiri = $("#ttFuorigiri");
    const ttVote = $("#ttVote");

    ttGuest.classList.remove("active");
    ttVip.classList.remove("active");
    ttFuorigiri.classList.remove("active");
    ttVote.classList.remove("active");

    if (!currentUser) {
      nameEl.textContent = "Biker";
      hudBadge.textContent = "OSPITE";
      ttGuest.classList.add("active");
      $("#pollAccessHint").textContent = "Accedi con il tuo profilo rider per votare la meta della domenica.";
    } else {
      nameEl.textContent = currentUser.name;
      const lvl = (currentUser.levelId || "ospite").toLowerCase();
      hudBadge.textContent = `${currentUser.name.toUpperCase()} • ${lvl.toUpperCase()}`;
      if (lvl === "vip") ttVip.classList.add("active");
      else if (lvl === "fuorigiri") ttFuorigiri.classList.add("active");
      else ttGuest.classList.add("active");

      const hasVoted = (appState.poll?.options || []).some((o) => (o.voters || []).includes(currentUser.name));
      if (hasVoted) ttVote.classList.add("active");
      $("#pollAccessHint").textContent = `Loggato come ${currentUser.name} (${lvl.toUpperCase()}): clicca sulla meta preferita per votare.`;
    }

    renderWeeklyReminderBanner();
    renderMemberPassCard();
  }

  function renderWeeklyReminderBanner() {
    const box = $("#weeklyActionReminder");
    if (!currentUser) {
      box.classList.add("hidden");
      return;
    }
    const hasVoted = (appState.poll?.options || []).some((o) => (o.voters || []).includes(currentUser.name));
    const att = appState.attendance || {};
    const hasConfirmed = ["venerdi", "sabato", "domenica"].some((d) => (att[d] || []).includes(currentUser.name));

    if (!hasVoted || !hasConfirmed) {
      const missing = [];
      if (!hasVoted) missing.push("votare la meta della domenica");
      if (!hasConfirmed) missing.push("confermare la tua presenza nel weekend");
      $("#weeklyActionText").textContent = `Ciao ${currentUser.name}, ricorda di ${missing.join(" e ")}!`;
      box.classList.remove("hidden");
    } else {
      box.classList.add("hidden");
    }
  }

  /* =========================================================
     RENDER HOME & BACHECA CLUB
     ========================================================= */
  function renderHome() {
    const c = appState.club || {};
    $("#statFounded").textContent = c.foundedYear || "2024";
    $("#statEvents").textContent = c.eventsCount ?? 0;
    $("#statRiders").textContent = c.ridersCount ?? 0;
    $("#statPartners").textContent = (appState.sponsors || []).length;
    $("#statKm").textContent = c.totalKm || "0 km";

    $("#pitBoardMessage").textContent = c.pitBoardMessage || "";
    $("#pitBoardUpdated").textContent = c.pitBoardUpdatedAt || "LIVE";

    $("#btnJoinWhatsapp").href = c.whatsappGroupUrl || "#";
    $("#fabWhatsappLink").href = c.whatsappGroupUrl || "#";
    $("#fabStaffLink").href = `https://wa.me/${(c.staffPhone || "").replace(/\D/g, "")}`;

    renderPhotographerAutoBanner();
    renderHomeEvents();
    renderNews();
    renderChat();
    renderCommunityGallery();
  }

  function renderPhotographerAutoBanner() {
    const banner = $("#photographerAutoBanner");
    const activePh = (appState.photographers || []).find((p) => p.active && p.passName);
    if (!activePh) {
      banner.classList.add("hidden");
      return;
    }
    const dismissed = JSON.parse(localStorage.getItem(LS_KEYS.DISMISSED_BANNERS) || "[]");
    const key = activePh.bannerId || `ph-${activePh.id}-${activePh.passName}`;
    if (dismissed.includes(key)) {
      banner.classList.add("hidden");
      return;
    }
    $("#photographerBannerText").innerHTML =
      `Fotografo verificato <strong>${escapeHtml(activePh.name)}</strong> confermato su <strong>${escapeHtml(activePh.passName)}</strong> (${escapeHtml(activePh.spot || "Passo")} • ${escapeHtml(activePh.hours || "Mattina")}). Meta sincronizzata nel sondaggio domenicale!`;
    banner.dataset.bannerKey = key;
    banner.classList.remove("hidden");
  }

  function renderHomeEvents() {
    const events = appState.pastEvents || [];
    const renderCard = (ev) => {
      const cover = ev.photos && ev.photos.length > 0
        ? `<img src="${ev.photos[0]}" alt="${escapeHtml(ev.title)}" />`
        : `<span style="font-size:2.4rem;">🏍️</span>`;
      const count = ev.photos ? ev.photos.length : 0;
      return `
        <article class="event-card" data-open-event="${escapeHtml(ev.id)}">
          <div class="event-cover">
            ${cover}
            <span class="event-date-tag">${escapeHtml(ev.date)}</span>
            <span class="event-photo-count">📷 ${count} foto</span>
          </div>
          <div class="event-body">
            <h3>${escapeHtml(ev.title)}</h3>
            <p>${escapeHtml(ev.description)}</p>
          </div>
        </article>
      `;
    };

    $("#homeEventsGrid").innerHTML = events.slice(0, 3).map(renderCard).join("");
    $("#fullEventsGrid").innerHTML = events.map(renderCard).join("");

    $$("[data-open-event]").forEach((card) => {
      card.addEventListener("click", () => openEventModal(card.dataset.openEvent));
    });
  }

  function openEventModal(eventId) {
    const ev = (appState.pastEvents || []).find((e) => e.id === eventId);
    if (!ev) return;
    $("#evModalTitle").textContent = ev.title;
    $("#evModalDate").textContent = ev.date;
    $("#evModalLocation").textContent = ev.location || "Uscita Ufficiale FGB";
    $("#evModalDesc").textContent = ev.description;

    const photos = ev.photos || [];
    $("#evModalPhotosGrid").innerHTML = photos.length
      ? photos.map((src, idx) => `<img src="${src}" alt="${escapeHtml(ev.title)} foto ${idx + 1}" data-lightbox-src="${src}" data-lightbox-cap="${escapeHtml(ev.title)} (${idx + 1}/${photos.length})" />`).join("")
      : `<p class="small-hint">Nessuna foto ancora caricata per questo evento. L'Admin può aggiungerle dal pannello di controllo.</p>`;

    $$("#evModalPhotosGrid img").forEach((img) => {
      img.addEventListener("click", () => openLightbox(img.dataset.lightboxSrc, img.dataset.lightboxCap));
    });

    $("#eventDetailModal").classList.remove("hidden");
  }

  function renderNews() {
    const news = (appState.news || []).slice(0, 3);
    $("#homeNewsGrid").innerHTML = news.map((n) => `
      <article class="news-card">
        <div>
          <span class="news-cat">${escapeHtml(n.category)} • ${escapeHtml(n.date || "Oggi")}</span>
          <h3>${escapeHtml(n.title)}</h3>
          <p>${escapeHtml(n.summary)}</p>
        </div>
        <div class="news-card-foot">
          <span class="small-hint">Fonte: ${escapeHtml(n.sourceName || "Motorsport")}</span>
          <button type="button" class="btn btn-sm btn-outline" data-open-news="${escapeHtml(n.id)}">Leggi tutto</button>
        </div>
      </article>
    `).join("");

    $$("[data-open-news]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (appState.news || []).find((x) => x.id === btn.dataset.openNews);
        if (!item) return;
        $("#newsModalCategory").textContent = item.category;
        $("#newsModalTitle").textContent = item.title;
        $("#newsModalMeta").textContent = `Fonte: ${item.sourceName} • ${item.date || "Oggi"}`;
        $("#newsModalContent").textContent = item.content || item.summary;
        $("#newsModalSourceLink").href = item.sourceUrl || "#";
        $("#newsDetailModal").classList.remove("hidden");
      });
    });
  }

  function renderChat() {
    const msgs = appState.chatMessages || [];
    $("#clubChatFeed").innerHTML = msgs.map((m) => `
      <div class="chat-msg">
        <div class="chat-msg-head">
          <span class="chat-author">${escapeHtml(m.author)}</span>
          <span class="chat-time">${escapeHtml(m.time || "")}</span>
        </div>
        <p class="chat-text">${escapeHtml(m.text)}</p>
      </div>
    `).join("");
  }

  function renderCommunityGallery() {
    const items = (appState.galleryItems || []).filter((g) => g.status === "approved");
    if (!items.length) {
      $("#homeGalleryGrid").innerHTML = `<p class="small-hint" style="grid-column:span 2;">Nessuna foto pubblicata ancora. Clicca "+ Invia Foto" per condividere uno scatto della tua moto!</p>`;
      return;
    }
    $("#homeGalleryGrid").innerHTML = items.slice(0, 6).map((g) => `
      <div class="gallery-thumb" data-lightbox-src="${g.photo}" data-lightbox-cap="${escapeHtml(g.caption)} — by ${escapeHtml(g.author)}">
        <img src="${g.photo}" alt="${escapeHtml(g.caption)}" />
        <div class="gallery-thumb-cap">
          <strong>${escapeHtml(g.author)}</strong>: ${escapeHtml(g.caption)}
        </div>
      </div>
    `).join("");

    $$("#homeGalleryGrid .gallery-thumb").forEach((el) => {
      el.addEventListener("click", () => openLightbox(el.dataset.lightboxSrc, el.dataset.lightboxCap));
    });
  }

  /* =========================================================
     SONDAGGI, FOTOGRAFI, PRESENZE & PUNTELLI
     ========================================================= */
  function renderPollsAndWeekend() {
    const options = appState.poll?.options || [];
    const totalVotes = options.reduce((acc, o) => acc + (o.votes || 0), 0);
    $("#pollTotalVotesBadge").textContent = `${totalVotes} voti`;

    const photographers = (appState.photographers || []).filter((p) => p.active);

    $("#sundayPollList").innerHTML = options.map((opt) => {
      const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
      const isVoted = currentUser && (opt.voters || []).includes(currentUser.name);
      const matchedPh = photographers.find(
        (p) => p.passName && p.passName.toLowerCase().trim() === opt.label.toLowerCase().trim()
      );
      const phBadge = matchedPh
        ? `<div class="photo-badge-inline">📸 FOTOGRAFO SUL PERCORSO: ${escapeHtml(matchedPh.name)} (${escapeHtml(matchedPh.spot)} • ${escapeHtml(matchedPh.hours)})</div>`
        : "";

      return `
        <div class="poll-option ${isVoted ? "voted" : ""}">
          <div class="poll-opt-top">
            <div>
              <strong>${escapeHtml(opt.label)}</strong>
              <span class="small-hint"> (${escapeHtml(opt.km || "")})</span>
              ${phBadge}
            </div>
            <button type="button" class="btn btn-sm ${isVoted ? "btn-green" : "btn-cyan"}" data-vote-opt="${escapeHtml(opt.id)}">
              ${isVoted ? "✓ Votato" : "Vota"}
            </button>
          </div>
          <div class="poll-bar-track">
            <div class="poll-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="poll-opt-actions">
            <span>${opt.votes || 0} voti (${pct}%)</span>
            <a href="${escapeHtml(opt.mapsUrl || "#")}" target="_blank" rel="noopener">Apri su Google Maps ↗</a>
          </div>
        </div>
      `;
    }).join("");

    $$("[data-vote-opt]").forEach((btn) => {
      btn.addEventListener("click", () => handleVoteOption(btn.dataset.voteOpt));
    });

    // Proposte itinerari
    const props = appState.poll?.proposals || [];
    $("#routeProposalsList").innerHTML = props.map((pr) => `
      <div class="proposal-row">
        <span><strong>${escapeHtml(pr.name)}</strong> (${escapeHtml(pr.km || "")})</span>
        <button type="button" class="btn btn-sm btn-outline" data-upvote-prop="${escapeHtml(pr.id)}">+1 (${pr.votes || 0})</button>
      </div>
    `).join("");

    $$("[data-upvote-prop]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pr = props.find((x) => x.id === btn.dataset.upvoteProp);
        if (!pr) return;
        pr.votes = (pr.votes || 0) + 1;
        renderPollsAndWeekend();
        await postAtomic("/api/vote", { type: "proposal", proposalId: pr.id });
      });
    });

    // Presenze weekend
    const days = [
      { key: "venerdi", label: "Venerdì" },
      { key: "sabato", label: "Sabato" },
      { key: "domenica", label: "Domenica" }
    ];
    const att = appState.attendance || {};
    $("#attendanceDaysGrid").innerHTML = days.map((d) => {
      const list = att[d.key] || [];
      const joined = currentUser && list.includes(currentUser.name);
      return `
        <div class="day-card">
          <h4>${d.label} (${list.length})</h4>
          <div class="attendee-pills">
            ${list.length ? list.map((n) => `<span class="attendee-pill">${escapeHtml(n)}</span>`).join("") : `<span class="small-hint">Nessuno ancora</span>`}
          </div>
          <button type="button" class="btn btn-sm ${joined ? "btn-green" : "btn-outline"}" style="width:100%;" data-toggle-day="${d.key}">
            ${joined ? "✓ Ci sono!" : "+ Conferma Presenza"}
          </button>
        </div>
      `;
    }).join("");

    $$("[data-toggle-day]").forEach((btn) => {
      btn.addEventListener("click", () => handleToggleAttendance(btn.dataset.toggleDay));
    });

    // Puntelli & Meteo
    $("#puntelliMeteoGrid").innerHTML = (appState.puntelli || []).map((pt) => `
      <div class="puntello-card">
        <h4>📍 ${escapeHtml(pt.name)}</h4>
        <span class="badge-pill gold">Ore ${escapeHtml(pt.time)}</span>
        <div class="puntello-links">
          <a href="${escapeHtml(pt.mapsUrl)}" target="_blank" rel="noopener">Navigatore ↗</a>
          <a href="${escapeHtml(pt.meteoUrl)}" target="_blank" rel="noopener">Meteo 3B ↗</a>
        </div>
      </div>
    `).join("");

    // Radar Fotografi
    $("#photographersGrid").innerHTML = photographers.length
      ? photographers.map((ph) => `
          <div class="photographer-card">
            <span class="section-kicker">SPOTTER VERIFICATO</span>
            <h4 style="margin:4px 0;">📸 ${escapeHtml(ph.name)}</h4>
            <p class="small-hint" style="margin:0 0 6px;"><strong>Passo:</strong> ${escapeHtml(ph.passName)}<br/><strong>Curva:</strong> ${escapeHtml(ph.spot)}<br/><strong>Orario:</strong> ${escapeHtml(ph.hours)}</p>
            <a href="${escapeHtml(ph.instagram || "#")}" target="_blank" rel="noopener" class="btn btn-sm btn-outline">Profilo Fotografo ↗</a>
          </div>
        `).join("")
      : `<p class="small-hint">Nessun fotografo attivo segnalato al momento.</p>`;
  }

  async function handleVoteOption(optionId) {
    if (!currentUser) {
      showToast("Accedi prima con il tuo profilo rider per votare!");
      $("#authModal").classList.remove("hidden");
      return;
    }
    const opts = appState.poll?.options || [];
    opts.forEach((o) => {
      o.voters = o.voters || [];
      if (o.voters.includes(currentUser.name)) {
        o.voters = o.voters.filter((v) => v !== currentUser.name);
        o.votes = Math.max(0, (o.votes || 1) - 1);
      }
    });
    const chosen = opts.find((o) => o.id === optionId);
    if (chosen) {
      chosen.voters.push(currentUser.name);
      chosen.votes = (chosen.votes || 0) + 1;
    }
    localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
    renderPollsAndWeekend();
    updateHeroAndAuthUI();
    showToast(`Voto registrato per: ${chosen ? chosen.label : ""}`);
    await postAtomic("/api/vote", { type: "sunday", optionId, voter: currentUser.name });
  }

  async function handleToggleAttendance(dayKey) {
    if (!currentUser) {
      showToast("Accedi prima con il tuo profilo rider!");
      $("#authModal").classList.remove("hidden");
      return;
    }
    appState.attendance = appState.attendance || { venerdi: [], sabato: [], domenica: [] };
    const list = appState.attendance[dayKey] || [];
    const idx = list.indexOf(currentUser.name);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(currentUser.name);
    appState.attendance[dayKey] = list;

    localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
    renderPollsAndWeekend();
    updateHeroAndAuthUI();
    showToast(`Presenza aggiornata per ${dayKey.toUpperCase()}!`);
    await postAtomic("/api/attendance", { day: dayKey, member: currentUser.name });
  }

  /* =========================================================
     SPONSOR, MERCATINO & STORE
     ========================================================= */
  function renderSponsorsMarketStore() {
    const sponsors = appState.sponsors || [];
    const levels = appState.levels || [];

    $("#sponsorsListGrid").innerHTML = sponsors.map((sp) => {
      const perksHtml = Object.entries(sp.perksByLevel || {}).map(([lvlId, desc]) => {
        if (!desc) return "";
        const lvlObj = levels.find((l) => l.id === lvlId);
        const lvlLabel = lvlObj ? lvlObj.name : lvlId.toUpperCase();
        return `<div class="perk-tag-row ${escapeHtml(lvlId)}"><strong>${escapeHtml(lvlLabel)}:</strong> ${escapeHtml(desc)}</div>`;
      }).join("");

      return `
        <article class="sponsor-card">
          <div>
            <span class="section-kicker">${escapeHtml(sp.category || "Partner Ufficiale")}</span>
            <h4 style="margin:4px 0;font-family:var(--font-display);font-size:1.1rem;">${escapeHtml(sp.name)}</h4>
            <p class="small-hint" style="margin:0 0 8px;">${escapeHtml(sp.description || "")}</p>
            <div class="sponsor-perks-tags">${perksHtml || `<span class="small-hint">Convenzione su richiesta</span>`}</div>
          </div>
          <div class="form-actions-row">
            <a href="${escapeHtml(sp.instagram || "#")}" target="_blank" rel="noopener" class="btn btn-sm btn-outline">Profilo ↗</a>
            <button type="button" class="btn btn-sm btn-gold" data-select-pass-sponsor="${escapeHtml(sp.id)}">Verifica mia Card</button>
          </div>
        </article>
      `;
    }).join("");

    $$("[data-select-pass-sponsor]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("#activeSponsorSelect").value = btn.dataset.selectPassSponsor;
        renderMemberPassCard();
        selectGearAndScroll(5, "sec-box");
      });
    });

    // Popola dropdown sponsor nella Card Vantaggi
    const sel = $("#activeSponsorSelect");
    const prevVal = sel.value;
    sel.innerHTML = sponsors.map((sp) => `<option value="${escapeHtml(sp.id)}">${escapeHtml(sp.name)} — ${escapeHtml(sp.category)}</option>`).join("");
    if (prevVal && sponsors.some((s) => s.id === prevVal)) sel.value = prevVal;

    renderMarketItems();
    renderStoreItems();
  }

  function renderMarketItems() {
    const approved = (appState.marketItems || []).filter((m) => m.status === "approved");
    const filtered = activeMarketCategory === "Tutti"
      ? approved
      : approved.filter((m) => m.category === activeMarketCategory);

    if (!filtered.length) {
      $("#marketItemsGrid").innerHTML = `<p class="small-hint">Nessun annuncio approvato in questa categoria.</p>`;
      return;
    }

    $("#marketItemsGrid").innerHTML = filtered.map((m) => {
      const imgHtml = m.photo ? `<img src="${m.photo}" alt="${escapeHtml(m.title)}" />` : `<span style="font-size:2.2rem;">🏍️</span>`;
      const waMsg = encodeURIComponent(`Ciao ${m.seller}, ti contatto dal Mercatino Fuori Giri Bikers per: ${m.title} (${m.price})`);
      const waUrl = `https://wa.me/${(m.phone || "").replace(/\D/g, "")}?text=${waMsg}`;
      return `
        <article class="market-card">
          <div class="market-img">${imgHtml}</div>
          <div class="market-body">
            <div>
              <span class="section-kicker">${escapeHtml(m.category)}</span>
              <h4 style="margin:3px 0;">${escapeHtml(m.title)}</h4>
              <div class="price-tag">${escapeHtml(m.price)}</div>
              <p class="small-hint">${escapeHtml(m.description)}</p>
            </div>
            <div>
              <p class="small-hint" style="margin-bottom:6px;">Venditore: <strong>${escapeHtml(m.seller)}</strong> • Contatti: ${m.contactsCount || 0}</p>
              <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-green" style="width:100%;">💬 Contatta su WhatsApp</a>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderStoreItems() {
    const items = appState.storeItems || [];
    const staffPhone = (appState.club?.staffPhone || "").replace(/\D/g, "");
    $("#storeMerchGrid").innerHTML = items.map((st) => `
      <article class="store-card">
        <div class="store-body">
          <div>
            <span class="section-kicker gold">MERCHANDISING UFFICIALE</span>
            <h4 style="margin:4px 0;">${escapeHtml(st.name)}</h4>
            <div class="price-tag">${escapeHtml(st.price)}</div>
            <p class="small-hint">${escapeHtml(st.description)}</p>
          </div>
          <div class="inline-form">
            <select id="size-${escapeHtml(st.id)}" aria-label="Taglia">
              ${(st.sizes || ["Unica"]).map((sz) => `<option value="${escapeHtml(sz)}">Taglia: ${escapeHtml(sz)}</option>`).join("")}
            </select>
            <button type="button" class="btn btn-sm btn-gold" data-order-merch="${escapeHtml(st.id)}">Prenota</button>
          </div>
        </div>
      </article>
    `).join("");

    $$("[data-order-merch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = items.find((x) => x.id === btn.dataset.orderMerch);
        if (!st) return;
        const sizeEl = document.getElementById(`size-${st.id}`);
        const size = sizeEl ? sizeEl.value : "Unica";
        const rider = currentUser ? currentUser.name : "Rider";
        const msg = encodeURIComponent(`Ciao Staff FGB! Sono ${rider}, vorrei prenotare: ${st.name} (${size}) - ${st.price}`);
        window.open(`https://wa.me/${staffPhone}?text=${msg}`, "_blank", "noopener");
      });
    });
  }

  /* =========================================================
     PASSAPORTO & CARD VANTAGGI AUTOMATICA + IL MIO BOX
     ========================================================= */
  function renderMemberPassCard() {
    const card = $("#memberPassCard");
    const levelId = currentUser ? (currentUser.levelId || "ospite").toLowerCase() : "ospite";
    const levelObj = (appState.levels || []).find((l) => l.id === levelId) || { name: levelId.toUpperCase() };

    card.className = `pass-card level-${levelId}`;
    $("#passMemberName").textContent = currentUser ? currentUser.name.toUpperCase() : "OSPITE NON LOGGATO";
    $("#passLevelBadge").textContent = levelObj.name.toUpperCase();
    $("#passCardCode").textContent = currentUser ? (currentUser.cardCode || "FGB-MEMBER") : "FGB-GUEST-000";

    const selectedSponsorId = $("#activeSponsorSelect").value;
    const sponsor = (appState.sponsors || []).find((s) => s.id === selectedSponsorId);
    const perkBox = $("#passSponsorPerkResult");

    if (!sponsor) {
      perkBox.className = "pass-perk-highlight inactive";
      perkBox.textContent = "Seleziona uno sponsor dal menu sopra per verificare il tuo vantaggio.";
    } else if (!currentUser || levelId === "ospite") {
      perkBox.className = "pass-perk-highlight inactive";
      perkBox.innerHTML = `<strong>${escapeHtml(sponsor.name)}:</strong> Accedi con la tua tessera <strong>VIP</strong> o <strong>FUORIGIRI</strong> per sbloccare le convenzioni riservate.`;
    } else {
      const perkText = sponsor.perksByLevel ? sponsor.perksByLevel[levelId] : "";
      if (perkText) {
        perkBox.className = "pass-perk-highlight";
        perkBox.innerHTML = `✅ <strong>VANTAGGIO ATTIVO PRESSO ${escapeHtml(sponsor.name.toUpperCase())}:</strong><br/>${escapeHtml(perkText)}`;
      } else {
        perkBox.className = "pass-perk-highlight inactive";
        perkBox.innerHTML = `ℹ️ Presso <strong>${escapeHtml(sponsor.name)}</strong> non risultano convenzioni attive per il livello <strong>${escapeHtml(levelObj.name)}</strong>.`;
      }
    }

    // Riepilogo di tutti gli sponsor per il livello dell'utente
    const listEl = $("#passAllPerksList");
    if (!currentUser || levelId === "ospite") {
      listEl.innerHTML = `<li>Effettua il login dal pulsante "Accesso Rider" per visualizzare tutti i tuoi sconti.</li>`;
    } else {
      const rows = (appState.sponsors || []).map((sp) => {
        const p = sp.perksByLevel ? sp.perksByLevel[levelId] : "";
        return p ? `<li><strong>${escapeHtml(sp.name)}:</strong> ${escapeHtml(p)}</li>` : "";
      }).filter(Boolean);
      listEl.innerHTML = rows.length ? rows.join("") : `<li>Nessuna convenzione attiva associata al tuo livello.</li>`;
    }
  }

  function startPassLiveClock() {
    setInterval(() => {
      const el = $("#passLiveClock");
      if (!el) return;
      const now = new Date();
      el.textContent = now.toLocaleTimeString("it-IT") + " • " + now.toLocaleDateString("it-IT");
    }, 1000);
  }

  function initMyBoxLocalStorage() {
    const saved = JSON.parse(localStorage.getItem(LS_KEYS.GARAGE) || "{}");
    $("#bikeModelInput").value = saved.model || "";
    $("#bikeTyresInput").value = saved.tyres || "";
    $("#pressFrontInput").value = saved.pressFront || "";
    $("#pressRearInput").value = saved.pressRear || "";
    $("#kmCurrentInput").value = saved.kmCurrent || "";
    $("#kmLastTyresInput").value = saved.kmLastTyres || "";
    $("#kmLastServiceInput").value = saved.kmLastService || "";
    $("#insuranceExpiryInput").value = saved.insuranceExpiry || "";
    $("#inspectionExpiryInput").value = saved.inspectionExpiry || "";

    evaluateExpiryCountdowns(saved);

    $("#myGarageForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const data = {
        model: $("#bikeModelInput").value.trim(),
        tyres: $("#bikeTyresInput").value.trim(),
        pressFront: $("#pressFrontInput").value.trim(),
        pressRear: $("#pressRearInput").value.trim(),
        kmCurrent: $("#kmCurrentInput").value.trim(),
        kmLastTyres: $("#kmLastTyresInput").value.trim(),
        kmLastService: $("#kmLastServiceInput").value.trim(),
        insuranceExpiry: $("#insuranceExpiryInput").value,
        inspectionExpiry: $("#inspectionExpiryInput").value
      };
      localStorage.setItem(LS_KEYS.GARAGE, JSON.stringify(data));
      evaluateExpiryCountdowns(data);
      showToast("Telemetria Box & Scadenze salvate sul dispositivo!");
    });

    // Checklist Pre-Ride
    const savedChecks = JSON.parse(localStorage.getItem(LS_KEYS.CHECKLIST) || "{}");
    $$("#preRideChecklist input[type='checkbox']").forEach((cb) => {
      const k = cb.dataset.check;
      cb.checked = !!savedChecks[k];
      cb.addEventListener("change", () => {
        savedChecks[k] = cb.checked;
        localStorage.setItem(LS_KEYS.CHECKLIST, JSON.stringify(savedChecks));
      });
    });
  }

  function evaluateExpiryCountdowns(data) {
    const alerts = [];
    const checkDate = (dateStr, chipId, label) => {
      const chip = $(chipId);
      if (!dateStr) {
        chip.textContent = "Non impostata";
        chip.className = "countdown-chip";
        return;
      }
      const target = new Date(dateStr + "T23:59:59");
      const diffDays = Math.ceil((target - new Date()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) {
        chip.textContent = `SCADUTA da ${Math.abs(diffDays)} gg!`;
        chip.className = "countdown-chip expired";
        alerts.push(`${label} SCADUTA da ${Math.abs(diffDays)} giorni`);
      } else if (diffDays <= 30) {
        chip.textContent = `Scade tra ${diffDays} gg`;
        chip.className = "countdown-chip warn";
        alerts.push(`${label} in scadenza tra ${diffDays} giorni`);
      } else {
        chip.textContent = `Valida (${diffDays} gg rimanenti)`;
        chip.className = "countdown-chip ok";
      }
    };

    checkDate(data.insuranceExpiry, "#insuranceCountdown", "Assicurazione");
    checkDate(data.inspectionExpiry, "#inspectionCountdown", "Revisione");

    const homeAlert = $("#homeExpiryAlert");
    if (alerts.length > 0) {
      $("#homeExpiryText").textContent = `Attenzione Rider: ${alerts.join(" • ")}. Controlla Il Mio Box.`;
      homeAlert.classList.remove("hidden");
    } else {
      homeAlert.classList.add("hidden");
    }
  }

  /* =========================================================
     SQUADRA & ROSTER
     ========================================================= */
  function renderRoster() {
    const members = appState.members || [];
    $("#rosterCountBadge").textContent = `${members.length} Rider`;
    $("#membersRosterGrid").innerHTML = members.map((m) => `
      <div class="roster-card level-${escapeHtml((m.levelId || "ospite").toLowerCase())}">
        <span class="section-kicker">${escapeHtml((m.levelId || "OSPITE").toUpperCase())}</span>
        <h4 style="margin:3px 0;">${escapeHtml(m.name)}</h4>
        <p class="small-hint" style="margin:0;">${escapeHtml(m.bike || "Moto in definizione")} • ${escapeHtml(m.role || "Rider")}</p>
      </div>
    `).join("");

    // Popola anche dropdown login
    const sel = $("#riderSelectDropdown");
    sel.innerHTML = `<option value="">-- Continua come Ospite --</option>` +
      members.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml((m.levelId || "").toUpperCase())} • ${escapeHtml(m.bike || "")})</option>`).join("");
    if (currentUser) sel.value = currentUser.id;
  }

  /* =========================================================
     CHIAMATE API ATOMICHE & EVENT LISTENERS GLOBALI
     ========================================================= */
  async function postAtomic(endpoint, payload) {
    try {
      await fetch(getApiUrl(endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (_) {
      // In anteprima locale resta comunque salvato in localStorage
    }
  }

  function openLightbox(src, caption = "") {
    $("#lightboxImg").src = src;
    $("#lightboxCaption").textContent = caption;
    $("#lightboxOverlay").classList.remove("hidden");
  }

  function bindEvents() {
    // Jump buttons
    $$("[data-jump-gear]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectGearAndScroll(Number(btn.dataset.jumpGear), btn.dataset.jumpTarget);
      });
    });

    // Dismiss photographer banner
    $("#dismissPhotoBannerBtn").addEventListener("click", () => {
      const banner = $("#photographerAutoBanner");
      const key = banner.dataset.bannerKey;
      if (key) {
        const dismissed = JSON.parse(localStorage.getItem(LS_KEYS.DISMISSED_BANNERS) || "[]");
        if (!dismissed.includes(key)) dismissed.push(key);
        localStorage.setItem(LS_KEYS.DISMISSED_BANNERS, JSON.stringify(dismissed));
      }
      banner.classList.add("hidden");
    });

    // Auth modal triggers
    const openAuth = () => $("#authModal").classList.remove("hidden");
    $("#heroAuthBtn").addEventListener("click", openAuth);
    $("#hudLoginShortcut").addEventListener("click", openAuth);
    $("#boxAuthSwitchBtn").addEventListener("click", openAuth);

    $("#confirmRiderLoginBtn").addEventListener("click", () => {
      const chosenId = $("#riderSelectDropdown").value;
      if (!chosenId) {
        currentUser = null;
        localStorage.removeItem(LS_KEYS.USER);
      } else {
        const member = (appState.members || []).find((m) => m.id === chosenId);
        if (member) {
          currentUser = member;
          localStorage.setItem(LS_KEYS.USER, JSON.stringify(member));
        }
      }
      updateHeroAndAuthUI();
      renderPollsAndWeekend();
      $("#authModal").classList.add("hidden");
      showToast(currentUser ? `Benvenuto ${currentUser.name}!` : "Modalità Ospite attiva");
    });

    // Richiesta nuova tessera
    $("#requestMembershipForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const req = {
        id: "req-" + Date.now(),
        name: $("#reqMemberName").value.trim(),
        bike: $("#reqMemberBike").value.trim(),
        phone: $("#reqMemberPhone").value.trim(),
        createdAt: new Date().toLocaleDateString("it-IT")
      };
      appState.pendingMemberRequests = appState.pendingMemberRequests || [];
      appState.pendingMemberRequests.push(req);
      localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
      e.target.reset();
      $("#authModal").classList.add("hidden");
      showToast("Richiesta tessera inviata allo staff FGB!");
      await postAtomic("/api/member-request", req);
    });

    // Chat Bacheca
    $("#clubChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = $("#chatInput").value.trim();
      if (!text) return;
      const author = currentUser ? currentUser.name : "Ospite";
      const now = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
      const msg = { id: "c-" + Date.now(), author, time: now, text };
      appState.chatMessages = appState.chatMessages || [];
      appState.chatMessages.push(msg);
      $("#chatInput").value = "";
      renderChat();
      await postAtomic("/api/chat", msg);
    });

    // Proposta nuovo itinerario
    $("#proposeRouteForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#routeNameInput").value.trim();
      const km = $("#routeKmInput").value.trim();
      if (!name) return;
      const prop = { id: "prop-" + Date.now(), name, km, votes: 1 };
      appState.poll.proposals = appState.poll.proposals || [];
      appState.poll.proposals.push(prop);
      e.target.reset();
      renderPollsAndWeekend();
      showToast("Nuovo itinerario proposto!");
      await postAtomic("/api/vote", { type: "new_proposal", proposal: prop });
    });

    // Sponsor inquiry form (WhatsApp + Email)
    $("#sponsorInquiryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const biz = $("#spBusinessName").value.trim();
      const sec = $("#spSector").value.trim();
      const ref = $("#spContactName").value.trim();
      const prop = $("#spProposal").value.trim();
      const staffPhone = (appState.club?.staffPhone || "").replace(/\D/g, "");
      const text = encodeURIComponent(`Ciao Staff Fuori Giri Bikers! Vorrei richiedere una partnership/sponsorizzazione.
• Attività: ${biz}
• Settore: ${sec}
• Referente: ${ref}
• Proposta: ${prop || "Da definire"}`);
      window.open(`https://wa.me/${staffPhone}?text=${text}`, "_blank", "noopener");
    });

    $("#sendSponsorEmailBtn").addEventListener("click", () => {
      const biz = $("#spBusinessName").value.trim();
      const sec = $("#spSector").value.trim();
      const ref = $("#spContactName").value.trim();
      const prop = $("#spProposal").value.trim();
      if (!biz || !sec || !ref) {
        showToast("Compila Attività, Settore e Referente prima di inviare!");
        return;
      }
      const email = appState.club?.sponsorEmail || "staff@fuorigiribikers.it";
      const subject = encodeURIComponent(`Richiesta Sponsorizzazione FGB - ${biz}`);
      const body = encodeURIComponent(`Attività: ${biz}
Settore: ${sec}
Referente: ${ref}
Proposta: ${prop}`);
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
    });

    // Active Sponsor Select nella Card Vantaggi
    $("#activeSponsorSelect").addEventListener("change", renderMemberPassCard);

    // Filtri Mercatino
    $$("#marketFilterBar .filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        $$("#marketFilterBar .filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        activeMarketCategory = chip.dataset.cat;
        renderMarketItems();
      });
    });

    // Invio annuncio mercatino
    $("#openMarketModalBtn").addEventListener("click", () => $("#marketPostModal").classList.remove("hidden"));
    $("#marketPostForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      let photoData = "";
      const file = $("#mkPhotoInput").files[0];
      if (file) {
        photoData = await compressImageFile(file, 900, 0.72);
      }
      const item = {
        id: "mk-" + Date.now(),
        title: $("#mkTitle").value.trim(),
        category: $("#mkCategory").value,
        price: $("#mkPrice").value.trim(),
        seller: $("#mkSeller").value.trim(),
        phone: $("#mkPhone").value.trim(),
        description: $("#mkDesc").value.trim(),
        photo: photoData,
        status: "pending",
        contactsCount: 0
      };
      appState.marketItems = appState.marketItems || [];
      appState.marketItems.push(item);
      localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
      e.target.reset();
      $("#marketPostModal").classList.add("hidden");
      showToast("Annuncio inviato! Sarà visibile dopo l'approvazione dell'Admin.");
      await postAtomic("/api/market", item);
    });

    // Invio foto gallery
    $("#openGalleryUploadBtn").addEventListener("click", () => $("#galleryPostModal").classList.remove("hidden"));
    $("#galleryPostForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const file = $("#glPhotoInput").files[0];
      if (!file) return;
      const photoData = await compressImageFile(file, 1024, 0.75);
      const item = {
        id: "gl-" + Date.now(),
        author: $("#glAuthor").value.trim(),
        caption: $("#glCaption").value.trim(),
        photo: photoData,
        status: "pending"
      };
      appState.galleryItems = appState.galleryItems || [];
      appState.galleryItems.push(item);
      localStorage.setItem(LS_KEYS.LOCAL_STATE_CACHE, JSON.stringify(appState));
      e.target.reset();
      $("#galleryPostModal").classList.add("hidden");
      showToast("Foto caricata! In attesa di approvazione dello staff.");
      await postAtomic("/api/gallery", item);
    });

    // Modalità Redline Toggle
    $("#toggleRedlineBtn").addEventListener("click", () => {
      redlineForced = !redlineForced;
      setGearDisplay(currentGear, false);
      showToast(redlineForced ? "🔥 Modalità REDLINE attivata!" : "Modalità Redline disattivata");
    });

    // FAB & SOS Strada GPS
    $("#fabMainBtn").addEventListener("click", () => {
      $("#fabContainer").classList.toggle("open");
    });

    $("#fabSosBtn").addEventListener("click", () => {
      const staffPhone = (appState.club?.staffPhone || "").replace(/\D/g, "");
      const rider = currentUser ? currentUser.name : "Rider FGB";
      if (!navigator.geolocation) {
        window.open(`https://wa.me/${staffPhone}?text=${encodeURIComponent("🆘 SOS STRADA FGB da " + rider + ": ho bisogno di supporto!")}`, "_blank");
        return;
      }
      showToast("Rilevamento posizione GPS in corso...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          const maps = `https://www.google.com/maps?q=${latitude},${longitude}`;
          const msg = encodeURIComponent(`🆘 SOS STRADA FUORI GIRI BIKERS!
Rider: ${rider}
Posizione GPS esatta: ${maps}`);
          window.open(`https://wa.me/${staffPhone}?text=${msg}`, "_blank", "noopener");
        },
        () => {
          const msg = encodeURIComponent(`🆘 SOS STRADA FUORI GIRI BIKERS da ${rider}: GPS non disponibile, richiamatemi subito!`);
          window.open(`https://wa.me/${staffPhone}?text=${msg}`, "_blank", "noopener");
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    // Close modals & lightbox
    $$("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal).classList.add("hidden");
      });
    });

    $("#lightboxCloseBtn").addEventListener("click", () => $("#lightboxOverlay").classList.add("hidden"));
    $("#lightboxOverlay").addEventListener("click", (e) => {
      if (e.target.id === "lightboxOverlay") $("#lightboxOverlay").classList.add("hidden");
    });
  }

  /* =========================================================
     BOOTSTRAP APPLICAZIONE
     ========================================================= */
  async function init() {
    initHud();
    await loadCloudState();
    loadSavedUser();
    renderHome();
    renderPollsAndWeekend();
    renderSponsorsMarketStore();
    renderRoster();
    updateHeroAndAuthUI();
    initMyBoxLocalStorage();
    startPassLiveClock();
    bindEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
