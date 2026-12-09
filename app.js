(() => {
  const CFG = window.FGB_CONFIG;
  const STORAGE_KEY = "fgb_cockpit_state_v25";
  const USER_KEY = "fgb_cockpit_rider_v25";
  const MAP_KEY = "fgb_cockpit_map_v25";
  const GEAR_KEY = "fgb_cockpit_gear_v25";

  // Caricamento stato persistente (senza mai inventare dati mancanti)
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return structuredClone(CFG.initialState);
      return {
        ...structuredClone(CFG.initialState),
        ...saved,
        clubStats: { ...structuredClone(CFG.initialState.clubStats), ...(saved.clubStats || {}) },
        photographerAlert: { ...structuredClone(CFG.initialState.photographerAlert), ...(saved.photographerAlert || {}) },
        sundayPoll: { ...structuredClone(CFG.initialState.sundayPoll), ...(saved.sundayPoll || {}) },
        attendance: { ...structuredClone(CFG.initialState.attendance), ...(saved.attendance || {}) }
      };
    } catch {
      return structuredClone(CFG.initialState);
    }
  }

  let state = loadState();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // Tentativo sincronizzazione con Cloudflare Worker API se disponibile
  async function syncFromWorker() {
    const endpoint = `${CFG.contacts.apiBaseUrl}/state`;
    try {
      const res = await fetch(endpoint, { method: "GET", headers: { "Accept": "application/json" } });
      if (!res.ok) return;
      const remote = await res.json();
      if (remote && typeof remote === "object" && remote.data) {
        state = {
          ...state,
          ...remote.data,
          clubStats: { ...state.clubStats, ...(remote.data.clubStats || {}) },
          photographerAlert: { ...state.photographerAlert, ...(remote.data.photographerAlert || {}) },
          sundayPoll: { ...state.sundayPoll, ...(remote.data.sundayPoll || {}) }
        };
        saveState();
        renderAll();
      }
    } catch {
      // Mantiene stato locale senza errori bloccanti
    }
  }

  // Utente / Rider dinamico
  function loadRider() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null") || {
        name: "Ospite",
        tier: "Ospite" // 'Ospite' | 'Platino' | 'FUORIGIRI'
      };
    } catch {
      return { name: "Ospite", tier: "Ospite" };
    }
  }

  let rider = loadRider();

  function saveRider(newName, explicitTier) {
    const cleanName = (newName || "").trim() || "Ospite";
    let resolvedTier = explicitTier || "Ospite";
    const found = (state.membersRoster || []).find(
      (m) => (m.name || "").trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (found && !explicitTier) {
      resolvedTier = found.tier || "Ospite";
    }
    if (cleanName.toLowerCase() === "ospite" && !explicitTier) {
      resolvedTier = "Ospite";
    }
    rider = { name: cleanName, tier: resolvedTier };
    localStorage.setItem(USER_KEY, JSON.stringify(rider));
    applyRiderClasses();
    renderAll();
    showToast(`Profilo attivo: ${rider.name} (${rider.tier})`);
  }

  function applyRiderClasses() {
    document.body.classList.remove("user-tier-ospite", "user-tier-platino", "user-tier-fuorigiri", "user-tier-locked");
    const t = rider.tier || "Ospite";
    if (t === "FUORIGIRI") {
      document.body.classList.add("user-tier-fuorigiri");
    } else if (t === "Platino") {
      document.body.classList.add("user-tier-platino", "user-tier-locked");
    } else {
      document.body.classList.add("user-tier-ospite", "user-tier-locked");
    }
  }

  // Mappa motore & Modalita' VR46
  let activeMap = localStorage.getItem(MAP_KEY) || "ROAD";
  let vr46Enabled = false;
  let vr46QuoteIdx = 0;

  function applyMapTheme(mapKey, enableVr46 = false) {
    vr46Enabled = Boolean(enableVr46);
    if (vr46Enabled) {
      document.body.classList.add("vr46-mode");
      document.documentElement.style.setProperty("--map-color", CFG.maps.VR46.color);
      document.documentElement.style.setProperty("--map-glow", CFG.maps.VR46.glow);
      renderVr46Quote();
    } else {
      document.body.classList.remove("vr46-mode");
      const m = CFG.maps[mapKey] || CFG.maps.ROAD;
      activeMap = m.key;
      localStorage.setItem(MAP_KEY, activeMap);
      document.documentElement.style.setProperty("--map-color", m.color);
      document.documentElement.style.setProperty("--map-glow", m.glow);
    }
    document.querySelectorAll(".map-btn").forEach((btn) => {
      btn.classList.toggle("active", !vr46Enabled && btn.dataset.map === activeMap);
    });
    updateGaugeNeedleForScroll();
  }

  function renderVr46Quote() {
    const qEl = document.getElementById("vr46QuoteText");
    if (qEl) {
      qEl.textContent = `“${CFG.vr46Quotes[vr46QuoteIdx % CFG.vr46Quotes.length]}” — Valentino Rossi`;
    }
  }

  setInterval(() => {
    if (vr46Enabled) {
      vr46QuoteIdx = (vr46QuoteIdx + 1) % CFG.vr46Quotes.length;
      renderVr46Quote();
    }
  }, 6500);

  // Gestione 6 Spicchi & Contamarce Isolato + Lancetta + Check-Control
  let currentGear = Number(localStorage.getItem(GEAR_KEY) || "1");
  if (![1, 2, 3, 4, 5, 6].includes(currentGear)) currentGear = 1;

  // Angoli della lancetta (pivot in 280,214):
  // Ogni spicchio occupa 30 gradi su un arco totale da -75 deg (estrema sinistra) a +75 deg (estrema destra)
  const SLICE_ANGLES = {
    1: { start: -75, end: -51 },
    2: { start: -50, end: -26 },
    3: { start: -25, end: -1 },
    4: { start: 1,  end: 25 },
    5: { start: 26, end: 50 },
    6: { start: 51, end: 75 }
  };

  function setNeedleAngle(deg, instant = false) {
    const pivot = document.getElementById("needlePivot");
    if (!pivot) return;
    if (instant) {
      pivot.classList.add("no-transition");
      pivot.style.transform = `rotate(${deg}deg)`;
      void pivot.offsetWidth;
      pivot.classList.remove("no-transition");
    } else {
      pivot.style.transform = `rotate(${deg}deg)`;
    }
  }

  function updateGaugeNeedleForScroll() {
    const range = SLICE_ANGLES[currentGear] || SLICE_ANGLES[1];
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    // Avanza progressivamente dallo start dello spicchio fino quasi alla fine (92% del settore)
    const angle = range.start + (range.end - range.start) * (ratio * 0.92);
    setNeedleAngle(angle, false);
  }

  function selectGearPage(gear, scrollToTop = true) {
    const g = Number(gear);
    if (![1, 2, 3, 4, 5, 6].includes(g)) return;
    currentGear = g;
    localStorage.setItem(GEAR_KEY, String(currentGear));

    // Aggiorna contamarce centrale isolato (solo il numero)
    const gearNumEl = document.getElementById("isolatedGearNumber");
    if (gearNumEl) gearNumEl.textContent = String(currentGear);

    // Aggiorna spicchi attivi
    document.querySelectorAll(".slice-group").forEach((grp) => {
      grp.classList.toggle("active", Number(grp.dataset.gear) === currentGear);
    });

    // Attiva animazione Fuorigiri in 6a marcia
    const tachStage = document.getElementById("tachometerStage");
    if (tachStage) {
      tachStage.classList.toggle("fuorigiri-limiter", currentGear === 6);
    }
    document.body.classList.toggle("gear-6-active", currentGear === 6);

    // Mostra esclusivamente la pagina corrispondente allo spicchio
    document.querySelectorAll(".cockpit-page").forEach((page) => {
      page.classList.toggle("active", Number(page.dataset.gearPage) === currentGear);
    });

    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    const range = SLICE_ANGLES[currentGear];
    setNeedleAngle(range.start, false);
    setTimeout(updateGaugeNeedleForScroll, 220);

    if (currentGear === 6) {
      renderGear6Vault();
    }
  }

  // Check-Control d'avvio stile cruscotto MotoGP
  function runStartupCheckControl() {
    const leds = Array.from(document.querySelectorAll(".shift-led"));
    leds.forEach((l) => l.classList.remove("lit"));
    setNeedleAngle(-75, true);

    setTimeout(() => {
      setNeedleAngle(75, false);
      leds.forEach((led, idx) => {
        setTimeout(() => led.classList.add("lit"), idx * 55);
      });
    }, 90);

    setTimeout(() => {
      leds.slice().reverse().forEach((led, idx) => {
        setTimeout(() => led.classList.remove("lit"), idx * 45);
      });
      const range = SLICE_ANGLES[currentGear];
      setNeedleAngle(range.start, false);
    }, 680);
  }

  window.addEventListener("scroll", updateGaugeNeedleForScroll, { passive: true });

  // Loghi nella cartella principale GitHub con fallback automatico
  function initLogoAssets() {
    const candidates = CFG.rootAssets.fallbackLogoCandidates || ["./logo.png"];
    document.querySelectorAll("img[data-root-logo]").forEach((img) => {
      const explicitSrc = img.getAttribute("data-root-logo");
      const list = explicitSrc ? [explicitSrc, ...candidates.filter((x) => x !== explicitSrc)] : candidates;
      let idx = 0;

      function tryNext() {
        if (idx >= list.length) {
          img.style.display = "none";
          const fb = img.parentElement && img.parentElement.querySelector(".brand-logo-fallback");
          if (fb) fb.style.display = "block";
          return;
        }
        img.src = list[idx++];
      }

      img.onerror = tryNext;
      tryNext();
    });
  }

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("statusToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("visible"), 2800);
  }

  // Helper beneficio partner in base al livello
  function getPartnerBenefitByTier(partner, tier) {
    if (tier === "FUORIGIRI") return partner.fuorigiriBenefit || partner.platinoBenefit || partner.guestBenefit || "";
    if (tier === "Platino") return partner.platinoBenefit || partner.guestBenefit || "";
    return partner.guestBenefit || "";
  }

  // Rendering Pagina 1: 1a CLUB
  function renderClubPage() {
    const greetEl = document.getElementById("heroGreeting");
    if (greetEl) {
      greetEl.textContent = `Ciao ${rider.name}, benvenuto nel Digital Cockpit`;
    }
    const badgeEl = document.getElementById("heroTierBadge");
    if (badgeEl) {
      badgeEl.textContent = `Livello: ${rider.tier}`;
    }

    // Banner promemoria Ospiti / Non Loggati
    const guestBanner = document.getElementById("guestReminderBanner");
    if (guestBanner) {
      guestBanner.style.display = rider.tier === "Ospite" ? "flex" : "none";
    }

    // Banner avviso fotografo aggiunto automaticamente
    const photoAlertBox = document.getElementById("homePhotographerAlert");
    const pa = state.photographerAlert || {};
    if (photoAlertBox) {
      if (pa.active && pa.spotName) {
        photoAlertBox.style.display = "block";
        document.getElementById("homePhotographerAlertText").textContent =
          `Fotografo ${pa.photographerName || "verificato"} segnalato su ${pa.spotName}` +
          (pa.curveOrSpot ? ` (${pa.curveOrSpot})` : "") +
          (pa.timeWindow ? ` · Fascia: ${pa.timeWindow}` : "") +
          (pa.addedToPoll ? " — Meta aggiunta automaticamente al sondaggio domenicale." : "");
      } else {
        photoAlertBox.style.display = "none";
      }
    }

    // Numeri reali del club (zero dati inventati: se null mostra 'Da configurare')
    const st = state.clubStats || {};
    const fmtStat = (val) => (val === null || val === undefined || val === "" ? "Da configurare" : String(val));
    const statsData = [
      { label: "Anno Fondazione", val: fmtStat(st.foundedYear || CFG.foundedYear) },
      { label: "Eventi & Raduni", val: fmtStat(st.eventsCount) },
      { label: "Rider Attivi", val: fmtStat(st.activeRiders) },
      { label: "Partner Ufficiali", val: fmtStat(st.officialPartners ?? (state.partners || []).length) },
      { label: "Km Percorsi Insieme", val: fmtStat(st.kmRiddenTogether) }
    ];
    const statsGrid = document.getElementById("clubStatsGrid");
    if (statsGrid) {
      statsGrid.innerHTML = statsData.map((s) => `
        <div class="stat-box">
          <div class="stat-value">${escapeHtml(s.val)}</div>
          <div class="stat-label">${escapeHtml(s.label)}</div>
        </div>
      `).join("");
    }

    // Albo d'Oro Eventi & Raduni
    const alboWrap = document.getElementById("alboDoroList");
    if (alboWrap) {
      alboWrap.innerHTML = (state.alboDoro || []).map((ev, idx) => `
        <article class="glass-card" style="margin-bottom:0;">
          <div class="section-head" style="margin-bottom:6px;">
            <span class="pill-badge">${escapeHtml(ev.date || "")}</span>
            <span class="muted-note">${escapeHtml(ev.location || "")}</span>
          </div>
          <h3 style="margin:4px 0 6px; font-family:var(--font-tech);">${escapeHtml(ev.title)}</h3>
          <p class="muted-note" style="margin:0 0 10px;">${escapeHtml(ev.summary || "")}</p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-open-albo="${idx}">Apri Racconto & Foto (${(ev.photos || []).length})</button>
          </div>
        </article>
      `).join("");

      alboWrap.querySelectorAll("[data-open-albo]").forEach((btn) => {
        btn.addEventListener("click", () => openAlboModal(Number(btn.dataset.openAlbo)));
      });
    }

    // Top 3 News Motorsport (lettura interna diretta, mai su siti esterni)
    const newsWrap = document.getElementById("top3NewsGrid");
    if (newsWrap) {
      newsWrap.innerHTML = (state.newsTop3 || []).slice(0, 3).map((item, idx) => `
        <article class="glass-card" style="margin-bottom:0; cursor:pointer;" data-open-news="${idx}">
          <div class="section-head" style="margin-bottom:6px;">
            <span class="pill-badge">${escapeHtml(item.category || "MOTORSPORT")}</span>
            <span class="muted-note">${escapeHtml(item.slotLabel || "Mezza giornata")}</span>
          </div>
          <h4 style="margin:4px 0 6px; font-family:var(--font-tech);">${escapeHtml(item.title)}</h4>
          <p class="muted-note" style="margin:0;">${escapeHtml(item.summary || "")}</p>
        </article>
      `).join("");

      newsWrap.querySelectorAll("[data-open-news]").forEach((card) => {
        card.addEventListener("click", () => openNewsModal(Number(card.dataset.openNews)));
      });
    }
  }

  // Rendering Pagina 2: 2a USCITE
  function renderUscitePage() {
    const pollOptionsWrap = document.getElementById("pollOptionsList");
    const pollQ = document.getElementById("pollQuestionTitle");
    if (pollQ) pollQ.textContent = state.sundayPoll?.question || "Sondaggio Uscita Domenicale";

    const opts = state.sundayPoll?.options || [];
    const totalVotes = opts.reduce((acc, o) => acc + (Number(o.votes) || 0), 0);

    if (pollOptionsWrap) {
      if (!opts.length) {
        pollOptionsWrap.innerHTML = `<p class="muted-note">Nessuna meta attiva al momento. Le opzioni vengono impostate da Admin o aggiunte automaticamente quando un fotografo segnala un passo.</p>`;
      } else {
        pollOptionsWrap.innerHTML = opts.map((opt, idx) => {
          const votes = Number(opt.votes) || 0;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const matchedPhotogs = (state.photographers || []).filter(
            (p) => (p.spot || "").trim().toLowerCase() === (opt.label || "").trim().toLowerCase()
          );
          const photogBadges = matchedPhotogs.map((p) => `
            <span class="pill-badge photo-live">
              Fotografo: ${escapeHtml(p.name)}${p.curve ? " · " + escapeHtml(p.curve) : ""}${p.timeWindow ? " · " + escapeHtml(p.timeWindow) : ""}
            </span>
          `).join(" ");

          return `
            <div class="stat-box" style="margin-bottom:10px; cursor:pointer;" data-vote-idx="${idx}">
              <div class="section-head" style="margin-bottom:4px;">
                <strong>${escapeHtml(opt.label)}</strong>
                <span class="pill-badge">${votes} voti (${pct}%)</span>
              </div>
              ${photogBadges ? `<div style="margin:6px 0;">${photogBadges}</div>` : ""}
              <div class="poll-bar-track">
                <div class="poll-bar-fill" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        }).join("");

        pollOptionsWrap.querySelectorAll("[data-vote-idx]").forEach((box) => {
          box.addEventListener("click", () => {
            const i = Number(box.dataset.voteIdx);
            state.sundayPoll.options[i].votes = (Number(state.sundayPoll.options[i].votes) || 0) + 1;
            saveState();
            renderUscitePage();
            showToast(`Voto registrato per ${state.sundayPoll.options[i].label}`);
          });
        });
      }
    }

    // Radar Fotografi elenco
    const radarWrap = document.getElementById("photographersList");
    if (radarWrap) {
      const list = state.photographers || [];
      radarWrap.innerHTML = list.length
        ? list.map((p) => `
          <div class="stat-box" style="margin-bottom:8px;">
            <span class="pill-badge photo-live">${escapeHtml(p.name)}</span>
            <div style="margin-top:6px; font-weight:600;">${escapeHtml(p.spot)} ${p.curve ? "— " + escapeHtml(p.curve) : ""}</div>
            <div class="muted-note">${escapeHtml(p.timeWindow || "Fascia oraria da confermare")}</div>
          </div>
        `).join("")
        : `<p class="muted-note">Nessun fotografo verificato attivo al momento.</p>`;
    }

    // Presenze Weekend
    const attWrap = document.getElementById("attendanceBoard");
    if (attWrap) {
      const days = ["Venerdi", "Sabato", "Domenica"];
      attWrap.innerHTML = days.map((day) => {
        const names = state.attendance?.[day] || [];
        return `
          <div class="stat-box">
            <div class="section-head" style="margin-bottom:8px;">
              <strong>${day}</strong>
              <button type="button" class="btn btn-primary" style="padding:5px 10px; font-size:0.76rem;" data-confirm-day="${day}">Conferma presenza</button>
            </div>
            <div class="muted-note">${names.length ? names.map(escapeHtml).join(", ") : "Nessuna presenza ancora confermata."}</div>
          </div>
        `;
      }).join("");

      attWrap.querySelectorAll("[data-confirm-day]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const day = btn.dataset.confirmDay;
          const who = rider.name || "Ospite";
          state.attendance[day] = state.attendance[day] || [];
          if (!state.attendance[day].includes(who)) {
            state.attendance[day].push(who);
            saveState();
            renderUscitePage();
            showToast(`Presenza confermata per ${day}`);
          }
        });
      });
    }

    // Meteo & Puntelli Ufficiali
    const meetWrap = document.getElementById("meetingPointsGrid");
    if (meetWrap) {
      meetWrap.innerHTML = (state.meetingPoints || []).map((mp) => {
        const tempTxt = mp.weatherTemp !== null && mp.weatherTemp !== undefined && mp.weatherTemp !== ""
          ? `${mp.weatherTemp}°C` : "N/D";
        const condTxt = mp.weatherCondition || "Da configurare in Admin";
        const q = encodeURIComponent(mp.mapsQuery || mp.name);
        return `
          <div class="stat-box">
            <strong>${escapeHtml(mp.name)}</strong>
            <div class="muted-note">${escapeHtml(mp.role || "Puntello")}</div>
            <div style="margin-top:8px; font-family:var(--font-tech); color:var(--map-color);">${escapeHtml(tempTxt)} · ${escapeHtml(condTxt)}</div>
            <div class="btn-row">
              <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">Navigatore</a>
            </div>
          </div>
        `;
      }).join("");
    }

    // Proposte itinerari community
    const propList = document.getElementById("routeProposalsList");
    if (propList) {
      const props = state.routeProposals || [];
      propList.innerHTML = props.length
        ? props.map((pr) => `
          <div class="stat-box" style="margin-bottom:8px;">
            <strong>${escapeHtml(pr.title)}</strong> <span class="muted-note">di ${escapeHtml(pr.author || rider.name)}</span>
            <p class="muted-note" style="margin:4px 0 0;">${escapeHtml(pr.details)}</p>
          </div>
        `).join("")
        : `<p class="muted-note">Nessuna proposta itinerario inviata ancora.</p>`;
    }
  }

  // Rendering Pagina 3: 3a STORE & MERCATINO
  let activeMarketCat = "Tutti";

  function renderStoreAndMarket() {
    const storeWrap = document.getElementById("officialStoreGrid");
    if (storeWrap) {
      storeWrap.innerHTML = (state.storeItems || []).map((item, idx) => {
        const sizes = item.sizes || ["S", "M", "L", "XL", "XXL"];
        return `
          <div class="stat-box">
            <img src="${escapeHtml(item.image || "./maglia-fgb.png")}" alt="${escapeHtml(item.name)}"
              style="width:100%; height:155px; object-fit:contain; border-radius:10px; background:rgba(255,255,255,0.04); padding:8px;"
              onerror="this.style.display='none';" />
            <div class="section-head" style="margin-top:10px; margin-bottom:4px;">
              <strong>${escapeHtml(item.name)}</strong>
              <span class="pill-badge">${escapeHtml(String(item.priceEur))}€</span>
            </div>
            <p class="muted-note" style="margin:0 0 8px;">${escapeHtml(item.description || "")}</p>
            <label>Taglia</label>
            <select id="storeSize_${idx}">
              ${sizes.map((sz) => `<option value="${escapeHtml(sz)}">${escapeHtml(sz)}</option>`).join("")}
            </select>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" data-book-store="${idx}">Prenota su WhatsApp</button>
            </div>
          </div>
        `;
      }).join("");

      storeWrap.querySelectorAll("[data-book-store]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = state.storeItems[Number(btn.dataset.bookStore)];
          const szEl = document.getElementById(`storeSize_${btn.dataset.bookStore}`);
          const chosenSize = szEl ? szEl.value : "M";
          const txt = encodeURIComponent(
            `Ciao Staff Fuori Giri Bikers, sono ${rider.name} (Livello: ${rider.tier}). Vorrei prenotare: ${item.name} (${item.priceEur}€) - Taglia: ${chosenSize}.`
          );
          window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${txt}`, "_blank", "noopener");
        });
      });
    }

    // Filtri Mercatino
    const cats = ["Tutti", "Moto Intere", "Scarichi & Motore", "Abbigliamento & Caschi", "Accessori & Ricambi"];
    const filterBar = document.getElementById("marketFilterBar");
    if (filterBar) {
      filterBar.innerHTML = cats.map((c) => `
        <button type="button" class="btn ${activeMarketCat === c ? "btn-primary" : ""}" data-mcat="${escapeHtml(c)}">${escapeHtml(c)}</button>
      `).join("");
      filterBar.querySelectorAll("[data-mcat]").forEach((b) => {
        b.addEventListener("click", () => {
          activeMarketCat = b.dataset.mcat;
          renderStoreAndMarket();
        });
      });
    }

    // Mostra SOLO annunci approvati da Admin
    const approved = (state.marketListings || []).filter((ad) => ad.status === "approved");
    const filtered = activeMarketCat === "Tutti" ? approved : approved.filter((ad) => ad.category === activeMarketCat);
    const listWrap = document.getElementById("approvedMarketList");
    if (listWrap) {
      listWrap.innerHTML = filtered.length
        ? filtered.map((ad) => `
          <div class="stat-box" style="margin-bottom:10px;">
            <div class="section-head" style="margin-bottom:4px;">
              <strong>${escapeHtml(ad.title)}</strong>
              <span class="pill-badge">${escapeHtml(ad.category)} · ${escapeHtml(String(ad.price || ""))}€</span>
            </div>
            ${ad.photoDataUrl ? `<img src="${ad.photoDataUrl}" alt="${escapeHtml(ad.title)}" style="max-width:220px; max-height:140px; border-radius:10px; margin:6px 0; display:block;" />` : ""}
            <p class="muted-note" style="margin:4px 0 0;">${escapeHtml(ad.description || "")} — Contatto: ${escapeHtml(ad.sellerName || rider.name)}</p>
          </div>
        `).join("")
        : `<p class="muted-note">Nessun annuncio approvato in questa categoria. Gli annunci inviati passano prima dalla moderazione in Admin.</p>`;
    }
  }

  // Rendering Pagina 4: 4a PARTNER (Zero Confusione)
  function renderPartnersPage() {
    const wrap = document.getElementById("partnersGrid");
    if (!wrap) return;

    wrap.innerHTML = (state.partners || []).map((p) => {
      const activeBenefit = getPartnerBenefitByTier(p, rider.tier);
      const showUpgradeBox = rider.tier !== "FUORIGIRI";
      const fuorigiriPerk = p.fuorigiriBenefit || "Da configurare in Admin per il livello FUORIGIRI";

      return `
        <article class="glass-card" style="margin-bottom:0;">
          <div class="section-head" style="margin-bottom:8px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <img src="${escapeHtml(p.logo || "./logo.png")}" alt="${escapeHtml(p.name)}"
                style="width:42px; height:42px; object-fit:contain; border-radius:10px; background:rgba(255,255,255,0.05); padding:4px;"
                onerror="this.style.display='none';" />
              <div>
                <h3 style="margin:0; font-family:var(--font-tech);">${escapeHtml(p.name)}</h3>
                <div class="muted-note">${escapeHtml(p.category || "Partner Ufficiale")}</div>
              </div>
            </div>
            <span class="pill-badge">${escapeHtml(rider.tier)}</span>
          </div>

          <div class="benefit-active-box">
            <div class="benefit-active-title">Vantaggio attivo per te (${escapeHtml(rider.tier)})</div>
            <div>${activeBenefit ? escapeHtml(activeBenefit) : "Nessun vantaggio configurato ancora in Admin per questo partner/livello."}</div>
          </div>

          ${showUpgradeBox ? `
            <div class="benefit-upgrade-box">
              <strong>Cosa sbloccheresti con il livello massimo FUORIGIRI:</strong><br/>
              ${escapeHtml(fuorigiriPerk)}
            </div>
          ` : ""}
        </article>
      `;
    }).join("");
  }

  // Rendering Pagina 5: 5a IL MIO BOX
  function renderMyBoxPage() {
    const pCard = document.getElementById("passportCard");
    if (pCard) {
      pCard.className = "passport-card";
      if (rider.tier === "FUORIGIRI") pCard.classList.add("tier-fuorigiri");
      else if (rider.tier === "Platino") pCard.classList.add("tier-platino");
      else pCard.classList.add("tier-ospite");
    }

    const pName = document.getElementById("passportRiderName");
    const pTier = document.getElementById("passportRiderTier");
    if (pName) pName.textContent = rider.name;
    if (pTier) pTier.textContent = rider.tier;

    const sel = document.getElementById("passportPartnerSelect");
    if (sel) {
      const currentVal = sel.value;
      sel.innerHTML = (state.partners || []).map((p, i) => `<option value="${i}">${escapeHtml(p.name)}</option>`).join("");
      if (currentVal) sel.value = currentVal;
      updatePassportPartnerCheckout();
    }

    // Moto & Scadenze da localStorage
    const bike = JSON.parse(localStorage.getItem("fgb_my_bike_v25") || "{}");
    if (bike.model) document.getElementById("bikeModelInput").value = bike.model;
    if (bike.km) document.getElementById("bikeKmInput").value = bike.km;
    if (bike.tires) document.getElementById("bikeTiresInput").value = bike.tires;
    if (bike.insuranceDate) document.getElementById("bikeInsuranceInput").value = bike.insuranceDate;
    if (bike.inspectionDate) document.getElementById("bikeInspectionInput").value = bike.inspectionDate;

    const alertsEl = document.getElementById("bikeExpiryAlerts");
    if (alertsEl) {
      const msgs = [];
      const checkDate = (dStr, label) => {
        if (!dStr) return;
        const target = new Date(dStr + "T00:00:00");
        const diffDays = Math.ceil((target - new Date()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) msgs.push(`⚠️ ${label} SCADUTA da ${Math.abs(diffDays)} giorni.`);
        else if (diffDays <= 20) msgs.push(`🔔 ${label} in scadenza tra ${diffDays} giorni (${dStr}).`);
        else msgs.push(`✅ ${label} valida fino al ${dStr} (${diffDays} giorni residui).`);
      };
      checkDate(bike.insuranceDate, "Assicurazione");
      checkDate(bike.inspectionDate, "Revisione");
      alertsEl.innerHTML = msgs.length ? msgs.map((m) => `<div style="margin-top:4px;">${escapeHtml(m)}</div>`).join("") : "<span class='muted-note'>Inserisci le date di Assicurazione e Revisione per attivare gli avvisi.</span>";
    }

    // Regolamento club
    const rulesEl = document.getElementById("clubRulesList");
    if (rulesEl) {
      rulesEl.innerHTML = (state.clubRules || []).map((r, i) => `<li>${escapeHtml(r)}</li>`).join("");
    }
  }

  function updatePassportPartnerCheckout() {
    const sel = document.getElementById("passportPartnerSelect");
    const box = document.getElementById("passportActiveBenefit");
    if (!sel || !box) return;
    const p = (state.partners || [])[Number(sel.value || 0)];
    if (!p) {
      box.textContent = "Nessun partner disponibile.";
      return;
    }
    const ben = getPartnerBenefitByTier(p, rider.tier);
    box.innerHTML = `
      <strong>${escapeHtml(p.name)}</strong> — Livello <strong>${escapeHtml(rider.tier)}</strong>:<br/>
      ${ben ? escapeHtml(ben) : "Nessun vantaggio configurato ancora in Admin per questo livello."}
    `;
  }

  // Rendering Pagina 6: 6a FUORIGIRI Vault
  function renderGear6Vault() {
    const statusBox = document.getElementById("fuorigiriVaultStatus");
    const perksList = document.getElementById("fuorigiriPerksList");
    const isFuorigiri = rider.tier === "FUORIGIRI";

    if (statusBox) {
      if (isFuorigiri) {
        statusBox.innerHTML = `
          <div class="benefit-active-box" style="border-color:#f5c542; background:rgba(245,197,66,0.14);">
            <div class="benefit-active-title" style="color:#f5c542;">ACCESSO ELITE SBLOCCATO · FUORIGIRI</div>
            <div>Benvenuto ${escapeHtml(rider.name)}. Tutti i privilegi del livello massimo Rosso Rubino & Oro sono attivi sul tuo profilo.</div>
          </div>
        `;
      } else {
        statusBox.innerHTML = `
          <div class="stat-box" style="border-color:rgba(255,77,94,0.5);">
            <strong>Livello attuale: ${escapeHtml(rider.tier)} (Accesso Limitato)</strong>
            <p class="muted-note" style="margin:6px 0 10px;">Questa sezione è riservata al livello massimo <strong>FUORIGIRI</strong>. Puoi inviare richiesta di upgrade allo staff.</p>
            <button type="button" class="btn btn-primary" id="btnRequestFuorigiriUpgrade">Richiedi Upgrade a FUORIGIRI</button>
          </div>
        `;
        const upBtn = document.getElementById("btnRequestFuorigiriUpgrade");
        if (upBtn) {
          upBtn.addEventListener("click", () => {
            const msg = encodeURIComponent(`Ciao Staff Fuori Giri Bikers, sono ${rider.name} (attualmente ${rider.tier}) e vorrei richiedere l'upgrade al livello FUORIGIRI.`);
            window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${msg}`, "_blank", "noopener");
          });
        }
      }
    }

    if (perksList) {
      const perks = state.fuorigiriPerks && state.fuorigiriPerks.length
        ? state.fuorigiriPerks
        : (state.partners || []).map((p) => `${p.name}: ${p.fuorigiriBenefit || "Vantaggio FUORIGIRI da configurare in Admin"}`);

      perksList.innerHTML = perks.map((perk) => `
        <div class="stat-box">
          ${isFuorigiri ? "✅" : "<span class='lock-cross'>✖</span>"}
          <span>${escapeHtml(perk)}</span>
        </div>
      `).join("");
    }
  }

  // Modali Albo d'Oro + Lightbox + News Interna + Accesso Rider
  function openAlboModal(index) {
    const ev = (state.alboDoro || [])[index];
    if (!ev) return;
    const photos = ev.photos || [];
    const body = document.getElementById("genericModalContent");
    body.innerHTML = `
      <span class="pill-badge">${escapeHtml(ev.date || "")} · ${escapeHtml(ev.location || "")}</span>
      <h2 style="margin:10px 0 8px; font-family:var(--font-display);">${escapeHtml(ev.title)}</h2>
      <p style="line-height:1.55;">${escapeHtml(ev.fullStory || ev.summary || "")}</p>
      <h4 style="margin:14px 0 6px; font-family:var(--font-tech);">Galleria Foto (${photos.length})</h4>
      ${photos.length ? `
        <div class="gallery-grid">
          ${photos.map((src) => `<img src="${src}" class="gallery-thumb" alt="Foto raduno" data-lightbox-src="${src}" />`).join("")}
        </div>
      ` : `<p class="muted-note">Nessuna foto caricata ancora per questo evento. Puoi caricarle dalla sezione Albo d'Oro del pannello Admin.</p>`}
    `;
    body.querySelectorAll("[data-lightbox-src]").forEach((img) => {
      img.addEventListener("click", () => openLightbox(img.dataset.lightboxSrc));
    });
    openModal();
  }

  function openLightbox(src) {
    const lb = document.getElementById("lightboxOverlay");
    const lbImg = document.getElementById("lightboxImage");
    if (!lb || !lbImg) return;
    lbImg.src = src;
    lb.style.display = "flex";
  }

  function openNewsModal(index) {
    const item = (state.newsTop3 || [])[index];
    if (!item) return;
    const body = document.getElementById("genericModalContent");
    body.innerHTML = `
      <span class="pill-badge">${escapeHtml(item.category || "MOTORSPORT")}</span>
      <h2 style="margin:10px 0 8px; font-family:var(--font-display);">${escapeHtml(item.title)}</h2>
      <p style="line-height:1.6;">${escapeHtml(item.body || item.summary || "")}</p>
      <p class="muted-note" style="margin-top:14px;">Lettura interna Fuori Giri Bikers Cockpit · Nessun reindirizzamento esterno.</p>
    `;
    openModal();
  }

  function openRiderLoginModal() {
    const body = document.getElementById("genericModalContent");
    body.innerHTML = `
      <h2 style="margin:0 0 8px; font-family:var(--font-display);">Identità Rider</h2>
      <p class="muted-note">L'app ti riconosce per nome o nickname e applica il livello associato (Ospite, Platino o FUORIGIRI).</p>
      <label for="loginRiderName">Nome o Nickname</label>
      <input id="loginRiderName" type="text" value="${escapeHtml(rider.name)}" placeholder="Es. Mario o Ospite" />
      <label for="loginRiderTier">Livello Tessera</label>
      <select id="loginRiderTier">
        <option value="Ospite" ${rider.tier === "Ospite" ? "selected" : ""}>Ospite</option>
        <option value="Platino" ${rider.tier === "Platino" ? "selected" : ""}>Platino</option>
        <option value="FUORIGIRI" ${rider.tier === "FUORIGIRI" ? "selected" : ""}>FUORIGIRI</option>
      </select>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="saveRiderBtn">Salva Profilo</button>
      </div>
    `;
    document.getElementById("saveRiderBtn").addEventListener("click", () => {
      const n = document.getElementById("loginRiderName").value;
      const t = document.getElementById("loginRiderTier").value;
      saveRider(n, t);
      closeModal();
    });
    openModal();
  }

  function openModal() {
    document.getElementById("genericModal").classList.add("open");
  }

  function closeModal() {
    document.getElementById("genericModal").classList.remove("open");
  }

  // Eventi UI generali
  function bindEvents() {
    // 6 spicchi del contagiri
    document.querySelectorAll(".slice-group").forEach((grp) => {
      grp.addEventListener("click", () => {
        selectGearPage(Number(grp.dataset.gear), true);
      });
    });

    // Mappe motore ROAD / SPORT / RACE
    document.querySelectorAll(".map-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyMapTheme(btn.dataset.map, false);
      });
    });

    // Modalita' speciale VR46 (46)
    document.getElementById("btnVr46").addEventListener("click", () => {
      applyMapTheme(activeMap, !vr46Enabled);
    });
    document.querySelectorAll("[data-vr46-return]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyMapTheme(btn.dataset.vr46Return, false);
      });
    });

    // Profilo rider
    document.getElementById("btnRiderProfile").addEventListener("click", openRiderLoginModal);
    const guestLoginBtn = document.getElementById("guestLoginShortcut");
    if (guestLoginBtn) guestLoginBtn.addEventListener("click", openRiderLoginModal);

    // Banner fotografo "Ho letto"
    const ackPhotoBtn = document.getElementById("btnAckPhotographerAlert");
    if (ackPhotoBtn) {
      ackPhotoBtn.addEventListener("click", () => {
        state.photographerAlert.active = false;
        saveState();
        renderClubPage();
      });
    }

    // Modulo Diventa Partner Ufficiale FGB (in fondo alla Home)
    const partnerForm = document.getElementById("becomePartnerForm");
    if (partnerForm) {
      partnerForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const company = document.getElementById("partnerCompanyInput").value.trim();
        const contact = document.getElementById("partnerContactInput").value.trim();
        const proposal = document.getElementById("partnerProposalInput").value.trim();
        if (!company) return;

        const text = `Richiesta Partnership Fuori Giri Bikers\nAttività/Brand: ${company}\nContatto: ${contact}\nProposta: ${proposal}`;
        window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        const mailto = `mailto:${CFG.contacts.email}?subject=${encodeURIComponent("Richiesta Partnership FGB - " + company)}&body=${encodeURIComponent(text)}`;
        window.location.href = mailto;
      });
    }

    // Proposta itinerario Pagina 2
    const propForm = document.getElementById("routeProposalForm");
    if (propForm) {
      propForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("propTitleInput").value.trim();
        const details = document.getElementById("propDetailsInput").value.trim();
        if (!title) return;
        state.routeProposals = state.routeProposals || [];
        state.routeProposals.unshift({ id: Date.now(), author: rider.name, title, details });
        saveState();
        propForm.reset();
        renderUscitePage();
        showToast("Proposta itinerario salvata");
      });
    }

    // Mercatino Bikers: compressione foto su <canvas> + invio in moderazione
    const marketForm = document.getElementById("marketSubmitForm");
    if (marketForm) {
      marketForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = document.getElementById("marketTitleInput").value.trim();
        const category = document.getElementById("marketCatInput").value;
        const price = document.getElementById("marketPriceInput").value.trim();
        const description = document.getElementById("marketDescInput").value.trim();
        const fileInput = document.getElementById("marketPhotoInput");
        if (!title) return;

        let photoDataUrl = "";
        if (fileInput && fileInput.files && fileInput.files[0]) {
          photoDataUrl = await compressImageFile(fileInput.files[0], 960, 0.72);
        }

        state.marketListings = state.marketListings || [];
        state.marketListings.unshift({
          id: "ad-" + Date.now(),
          title,
          category,
          price,
          description,
          photoDataUrl,
          sellerName: rider.name,
          status: "pending" // Moderazione preventiva obbligatoria in admin.html
        });
        saveState();
        marketForm.reset();
        showToast("Annuncio inviato in attesa di approvazione Admin");
      });
    }

    // Selettore partner nel Passaporto
    const pSel = document.getElementById("passportPartnerSelect");
    if (pSel) pSel.addEventListener("change", updatePassportPartnerCheckout);

    // Salvataggio Moto & Scadenze
    const bikeForm = document.getElementById("bikeGarageForm");
    if (bikeForm) {
      bikeForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const bikeData = {
          model: document.getElementById("bikeModelInput").value.trim(),
          km: document.getElementById("bikeKmInput").value.trim(),
          tires: document.getElementById("bikeTiresInput").value.trim(),
          insuranceDate: document.getElementById("bikeInsuranceInput").value,
          inspectionDate: document.getElementById("bikeInspectionInput").value
        };
        localStorage.setItem("fgb_my_bike_v25", JSON.stringify(bikeData));
        renderMyBoxPage();
        showToast("Dati moto e scadenze salvati in locale");
      });
    }

    // Richiesta Tessera / Upgrade
    const cardReqForm = document.getElementById("cardRequestForm");
    if (cardReqForm) {
      cardReqForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fullName = document.getElementById("reqMemberName").value.trim();
        const desiredTier = document.getElementById("reqMemberTier").value;
        const bikeInfo = document.getElementById("reqMemberBike").value.trim();
        if (!fullName) return;
        const msg = `Richiesta Tessera / Livello FGB\nNome: ${fullName}\nLivello richiesto: ${desiredTier}\nMoto: ${bikeInfo}`;
        window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
      });
    }

    // Pulsante rapido '+' che ruota in 'x'
    const fabTrigger = document.getElementById("fabTrigger");
    const fabMenu = document.getElementById("fabMenu");
    fabTrigger.addEventListener("click", () => {
      const isOpen = fabMenu.classList.toggle("open");
      fabTrigger.classList.toggle("rotated", isOpen);
      fabTrigger.setAttribute("aria-expanded", String(isOpen));
    });

    // SOS Strada / Invia GPS
    document.getElementById("fabSosGps").addEventListener("click", () => {
      fabMenu.classList.remove("open");
      fabTrigger.classList.remove("rotated");
      if (!navigator.geolocation) {
        const fallbackMsg = encodeURIComponent(`SOS STRADA FGB — Rider: ${rider.name}. GPS non disponibile sul dispositivo, richiedo supporto.`);
        window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${fallbackMsg}`, "_blank", "noopener");
        return;
      }
      showToast("Rilevamento coordinate GPS in corso...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(6);
          const lon = pos.coords.longitude.toFixed(6);
          const mapsUrl = `https://www.google.com/maps?q=${lat},${lon}`;
          const msg = encodeURIComponent(`🆘 SOS STRADA FGB — Rider: ${rider.name} (${rider.tier})\nPosizione GPS: ${mapsUrl}`);
          window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${msg}`, "_blank", "noopener");
        },
        () => {
          const fallbackMsg = encodeURIComponent(`🆘 SOS STRADA FGB — Rider: ${rider.name}. Impossibile leggere il GPS esatto, richiedo contatto urgente.`);
          window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${fallbackMsg}`, "_blank", "noopener");
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    document.getElementById("fabQuickVote").addEventListener("click", () => {
      fabMenu.classList.remove("open");
      fabTrigger.classList.remove("rotated");
      selectGearPage(2, true);
    });

    document.getElementById("fabQuickPassport").addEventListener("click", () => {
      fabMenu.classList.remove("open");
      fabTrigger.classList.remove("rotated");
      selectGearPage(5, true);
    });

    document.getElementById("fabQuickStaffWa").addEventListener("click", () => {
      fabMenu.classList.remove("open");
      fabTrigger.classList.remove("rotated");
      const msg = encodeURIComponent(`Ciao Staff Fuori Giri Bikers, sono ${rider.name}.`);
      window.open(`https://wa.me/${CFG.contacts.phoneIntl}?text=${msg}`, "_blank", "noopener");
    });

    // Chiusura modali e lightbox
    document.getElementById("closeModalBtn").addEventListener("click", closeModal);
    document.getElementById("genericModal").addEventListener("click", (e) => {
      if (e.target.id === "genericModal") closeModal();
    });
    document.getElementById("closeLightboxBtn").addEventListener("click", () => {
      document.getElementById("lightboxOverlay").style.display = "none";
    });
    document.getElementById("lightboxOverlay").addEventListener("click", (e) => {
      if (e.target.id === "lightboxOverlay") e.currentTarget.style.display = "none";
    });
  }

  function compressImageFile(file, maxWidth = 960, quality = 0.72) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / (img.width || maxWidth));
          const w = Math.max(1, Math.round((img.width || maxWidth) * scale));
          const h = Math.max(1, Math.round((img.height || maxWidth) * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve("");
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAll() {
    renderClubPage();
    renderUscitePage();
    renderStoreAndMarket();
    renderPartnersPage();
    renderMyBoxPage();
    if (currentGear === 6) renderGear6Vault();
  }

  // Avvio applicazione
  document.addEventListener("DOMContentLoaded", () => {
    initLogoAssets();
    applyRiderClasses();
    applyMapTheme(activeMap, false);
    bindEvents();
    renderAll();
    selectGearPage(currentGear, false);
    runStartupCheckControl();
    syncFromWorker();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  });
})();
