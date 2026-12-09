/* ==========================================================================
   FUORI GIRI BIKERS · DIGITAL COCKPIT ENGINE (v24)
   Contagiri a 6 Spicchi Esclusivo + Lancetta Progressiva Scroll + VR46 Mode
   ========================================================================== */

let APP_STATE = JSON.parse(JSON.stringify(window.FGB_DATA));
let CURRENT_GEAR = 1;
let CURRENT_RIDER = JSON.parse(localStorage.getItem("fgb_rider") || "null");
let MARKET_CATEGORY = "Tutti";
let VR46_INTERVAL = null;

const SECTORS = [
  { gear: 1, label: "1ª CLUB & EVENTI", startAngle: -88, endAngle: -60 },
  { gear: 2, label: "2ª SONDAGGI & METEO", startAngle: -58, endAngle: -30 },
  { gear: 3, label: "3ª STORE & MERCATINO", startAngle: -28, endAngle: 0 },
  { gear: 4, label: "4ª PARTNER & SCONTI", startAngle: 2, endAngle: 30 },
  { gear: 5, label: "5ª IL MIO BOX", startAngle: 32, endAngle: 60 },
  { gear: 6, label: "6ª FUORIGIRI", startAngle: 62, endAngle: 88 }
];

document.addEventListener("DOMContentLoaded", async () => {
  buildTachometerSectors();
  initEngineMapSwitcher();
  initFormsAndEvents();
  startClock();

  await syncCloudState();
  applyPhotographerAutomation();
  renderAllViews();
  runStartupCheckControl();

  window.addEventListener("scroll", updateNeedleByScrollProgress, { passive: true });
});

/* --------------------------------------------------------------------------
   1. COSTRUZIONE CONTAGIRI A 6 SPICCHI CURVI (SENZA TESTI EXTRA AL CENTRO)
   -------------------------------------------------------------------------- */
function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function buildTachometerSectors() {
  const sectorsGroup = document.getElementById("tacho-sectors");
  const defs = document.querySelector("#tacho-svg defs");
  sectorsGroup.innerHTML = "";

  SECTORS.forEach((sec) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", `sector-wedge sector-${sec.gear}`);
    g.setAttribute("data-gear", sec.gear);
    g.addEventListener("click", () => switchGear(sec.gear));

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", describeArc(210, 210, 152, sec.startAngle, sec.endAngle));
    path.setAttribute("class", "sector-arc");
    g.appendChild(path);

    const textPathId = `sector-text-path-${sec.gear}`;
    const textPathDef = document.createElementNS("http://www.w3.org/2000/svg", "path");
    textPathDef.setAttribute("id", textPathId);
    textPathDef.setAttribute("d", describeArc(210, 210, 152, sec.startAngle + 2, sec.endAngle - 2));
    defs.appendChild(textPathDef);

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("class", "sector-label");
    text.setAttribute("dy", "4");

    const tp = document.createElementNS("http://www.w3.org/2000/svg", "textPath");
    tp.setAttribute("href", `#${textPathId}`);
    tp.setAttribute("startOffset", "50%");
    tp.setAttribute("text-anchor", "middle");
    tp.textContent = sec.label;

    text.appendChild(tp);
    g.appendChild(text);
    sectorsGroup.appendChild(g);
  });
}

/* --------------------------------------------------------------------------
   2. CHECK-CONTROL AVVIO & LANCETTA PROGRESSIVA NELLO SPICCHIO
   -------------------------------------------------------------------------- */
function runStartupCheckControl() {
  const needle = document.getElementById("tacho-needle");
  const gearEl = document.getElementById("gear-number");
  const leds = document.querySelectorAll("#shift-lights .led");

  let step = 0;
  const sweep = setInterval(() => {
    step++;
    const angle = -88 + (step / 12) * 176;
    needle.setAttribute("transform", `rotate(${angle} 210 210)`);
    gearEl.textContent = Math.min(6, Math.max(1, Math.ceil(step / 2)));

    leds.forEach((led, idx) => {
      led.className = "led";
      if (idx < step) {
        if (idx < 4) led.classList.add("on-green");
        else if (idx < 8) led.classList.add("on-amber");
        else led.classList.add("on-red");
      }
    });

    if (step >= 12) {
      clearInterval(sweep);
      setTimeout(() => switchGear(1, true), 180);
    }
  }, 45);
}

function switchGear(gear, skipScrollReset = false) {
  CURRENT_GEAR = gear;
  if (!skipScrollReset) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Mostra esclusivamente la pagina corrispondente allo spicchio
  document.querySelectorAll(".cockpit-page").forEach((page) => {
    page.classList.toggle("active", Number(page.dataset.gear) === gear);
  });

  // Evidenzia spicchio attivo
  document.querySelectorAll(".sector-wedge").forEach((w) => {
    w.classList.toggle("active", Number(w.dataset.gear) === gear);
  });

  const sec = SECTORS.find((s) => s.gear === gear) || SECTORS[0];
  document.getElementById("gear-number").textContent = gear;
  document.getElementById("topbar-page-label").textContent = sec.label;

  // Animazione Fuorigiri sulla 6ª marcia
  const gearBox = document.getElementById("gear-isolated");
  const shiftLights = document.getElementById("shift-lights");
  const flash = document.getElementById("redline-flash");

  if (gear === 6) {
    gearBox.classList.add("fuorigiri-mode");
    shiftLights.classList.add("redline-blink");
    flash.classList.remove("active");
    void flash.offsetWidth;
    flash.classList.add("active");
  } else {
    gearBox.classList.remove("fuorigiri-mode");
    shiftLights.classList.remove("redline-blink");
  }

  updateNeedleByScrollProgress();
}

function updateNeedleByScrollProgress() {
  const sec = SECTORS.find((s) => s.gear === CURRENT_GEAR) || SECTORS[0];
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = docHeight > 10 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0.12;

  // La lancetta parte dall'inizio dello spicchio e sale progressivamente fino quasi alla fine dello spicchio
  const span = sec.endAngle - sec.startAngle - 3;
  const targetAngle = sec.startAngle + 1.5 + progress * span;
  document.getElementById("tacho-needle").setAttribute("transform", `rotate(${targetAngle.toFixed(1)} 210 210)`);

  // Shift lights proporzionali
  const leds = document.querySelectorAll("#shift-lights .led");
  const activeCount = CURRENT_GEAR === 6 ? 12 : Math.max(2, Math.round(((CURRENT_GEAR - 1 + progress) / 6) * 12));
  leds.forEach((led, idx) => {
    led.className = "led";
    if (idx < activeCount) {
      if (CURRENT_GEAR === 6) led.classList.add(idx % 2 === 0 ? "on-red" : "on-gold");
      else if (idx < 4) led.classList.add("on-green");
      else if (idx < 8) led.classList.add("on-amber");
      else led.classList.add("on-red");
    }
  });
}

/* --------------------------------------------------------------------------
   3. MAPPE MOTORE & EASTER EGG SPECIALE VR46
   -------------------------------------------------------------------------- */
function initEngineMapSwitcher() {
  document.querySelectorAll(".map-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.mapTarget;
      document.documentElement.setAttribute("data-map", target);
      document.querySelectorAll(".map-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const vr46Banner = document.getElementById("vr46-banner");
      if (target === "vr46") {
        vr46Banner.classList.remove("hidden");
        startVr46Quotes();
      } else {
        vr46Banner.classList.add("hidden");
        if (VR46_INTERVAL) clearInterval(VR46_INTERVAL);
      }
      renderAllViews();
    });
  });
}

function startVr46Quotes() {
  const quotes = APP_STATE.vr46Quotes || window.FGB_DATA.vr46Quotes;
  const el = document.getElementById("vr46-quote-live");
  let idx = 0;
  el.textContent = quotes[0];
  if (VR46_INTERVAL) clearInterval(VR46_INTERVAL);
  VR46_INTERVAL = setInterval(() => {
    idx = (idx + 1) % quotes.length;
    el.textContent = quotes[idx];
  }, 4500);
}

/* --------------------------------------------------------------------------
   4. SYNC CLOUD & HELPER LIVELLO UTENTE
   -------------------------------------------------------------------------- */
async function syncCloudState() {
  try {
    const res = await fetch(`${window.FGB_CONFIG.apiUrl}/state`);
    if (res.ok) {
      const remote = await res.json();
      if (remote && typeof remote === "object") {
        APP_STATE = { ...APP_STATE, ...remote };
      }
    }
  } catch (err) {
    console.warn("Offline o Worker non raggiungibile, uso dati locali:", err);
  }
}

async function postAction(type, payload) {
  try {
    await fetch(`${window.FGB_CONFIG.apiUrl}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload, timestamp: new Date().toISOString() })
    });
  } catch (e) {
    console.warn("Sync action locale:", e);
  }
}

function getEffectiveUser() {
  if (!CURRENT_RIDER) {
    return { name: "Ospite", level: "ospite", code: "FGB-GUEST", isMember: false };
  }
  const found = (APP_STATE.members || []).find(
    (m) =>
      m.name.toLowerCase() === CURRENT_RIDER.name.toLowerCase() ||
      (m.code && m.code.toLowerCase() === CURRENT_RIDER.name.toLowerCase())
  );
  if (found) {
    return { name: found.name, level: found.level || "platino", code: found.code || "FGB-MEMBER", isMember: true };
  }
  return { name: CURRENT_RIDER.name, level: "ospite", code: "FGB-GUEST", isMember: false };
}

/* --------------------------------------------------------------------------
   5. AUTOMAZIONE FOTOGRAFI SUI PASSI -> SONDAGGIO DOMENICALE
   -------------------------------------------------------------------------- */
function applyPhotographerAutomation() {
  const photographers = APP_STATE.photographers || [];
  const options = APP_STATE.poll?.options || [];
  let newAddedPass = null;

  photographers.forEach((ph) => {
    const exists = options.some((o) => o.label.toLowerCase().includes(ph.passName.toLowerCase()));
    if (!exists && ph.passName) {
      options.push({
        id: `auto-ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: ph.passName,
        mapsQuery: encodeURIComponent(ph.passName),
        votes: [],
        autoFromPhotographer: true
      });
      newAddedPass = ph;
    }
  });

  const alertBox = document.getElementById("photographer-alert-box");
  const dismissedKey = newAddedPass ? `fgb_ack_ph_${newAddedPass.passName}` : null;
  if (newAddedPass && !localStorage.getItem(dismissedKey)) {
    alertBox.classList.remove("hidden");
    document.getElementById("photographer-alert-text").textContent =
      `Il fotografo ${newAddedPass.name} sarà su "${newAddedPass.passName}" (${newAddedPass.spot || "curva ufficiale"} · ${newAddedPass.timeSlot || "mattina"}). La meta è stata aggiunta automaticamente al sondaggio della domenica!`;
    document.getElementById("btn-ack-photo-alert").onclick = () => {
      localStorage.setItem(dismissedKey, "1");
      alertBox.classList.add("hidden");
    };
  } else {
    alertBox.classList.add("hidden");
  }
}

/* --------------------------------------------------------------------------
   6. RENDERING DI TUTTE LE PAGINE
   -------------------------------------------------------------------------- */
function renderAllViews() {
  const user = getEffectiveUser();
  const isVr46 = document.documentElement.getAttribute("data-map") === "vr46";

  // Topbar & Hero
  document.getElementById("topbar-rider-name").textContent = user.name;
  document.getElementById("hero-greeting").textContent = isVr46
    ? `Ciao ${user.name} · Che spettacolo! 46`
    : `Bentornato nel Box, ${user.name}`;

  const badgeEl = document.getElementById("hero-level-badge");
  badgeEl.className = `level-badge theme-${user.level}`;
  badgeEl.textContent = user.level === "fuorigiri" ? "LIVELLO FUORIGIRI" : user.level === "platino" ? "LIVELLO PLATINO" : "OSPITE";

  document.getElementById("hero-wa-group").href = window.FGB_CONFIG.whatsappGroup;
  document.getElementById("hero-ig-link").href = window.FGB_CONFIG.instagramUrl;

  // Banner Promemoria Ospiti / Non Loggati
  const promoBanner = document.getElementById("guest-promo-banner");
  if (!user.isMember && !sessionStorage.getItem("fgb_dismiss_promo")) {
    promoBanner.classList.remove("hidden");
  } else {
    promoBanner.classList.add("hidden");
  }

  // Pit Board
  const pitBar = document.getElementById("pit-board-bar");
  if (APP_STATE.pitBoard?.active && APP_STATE.pitBoard?.message) {
    pitBar.classList.remove("hidden");
    document.getElementById("pit-badge").textContent = APP_STATE.pitBoard.badge || "DIREZIONE GARA";
    document.getElementById("pit-message").textContent = APP_STATE.pitBoard.message;
  } else {
    pitBar.classList.add("hidden");
  }

  renderPage1Home();
  renderPage2PollAndWeather(user);
  renderPage3StoreAndMarket(user);
  renderPage4Partners(user);
  renderPage5PassportAndBox(user);
  renderPage6FuorigiriVault(user);
}

function renderPage1Home() {
  const stats = APP_STATE.clubStats || {};
  const statsItems = [
    { label: "Anno di Fondazione", value: stats.foundedYear || "2024" },
    { label: "Eventi & Raduni", value: stats.eventsCount || "In agg." },
    { label: "Rider Attivi", value: stats.activeRiders || "In agg." },
    { label: "Partner Ufficiali", value: (APP_STATE.sponsors || []).length },
    { label: "Km Percorsi Insieme", value: stats.totalKm || "In agg." }
  ];
  document.getElementById("club-stats-grid").innerHTML = statsItems
    .map(
      (s) => `
      <div class="stat-card">
        <div class="stat-value">${s.value}</div>
        <div class="stat-label">${s.label}</div>
      </div>`
    )
    .join("");

  // Albo d'Oro
  const albo = APP_STATE.alboOro || [];
  document.getElementById("albo-oro-grid").innerHTML = albo
    .map(
      (ev, idx) => `
      <article class="racing-card">
        ${ev.cover ? `<img src="./${ev.cover}" alt="${ev.title}" class="card-cover" onerror="this.style.display='none'" />` : ""}
        <span class="card-tag">${ev.badge || "ALBO D'ORO"} · ${ev.date}</span>
        <h3>${ev.title}</h3>
        <p>${ev.summary}</p>
        <button type="button" class="btn-outline-racing" onclick="openAlboDetail(${idx})">Racconto & Galleria Foto</button>
      </article>`
    )
    .join("");

  // Top 3 News Motorsport (apertura diretta interna senza link esterni)
  const news = (APP_STATE.motorsportNews || []).slice(0, 3);
  document.getElementById("news-grid").innerHTML = news
    .map(
      (n, idx) => `
      <article class="racing-card">
        <span class="card-tag">${n.category} · ${n.slotLabel || "Oggi"}</span>
        <h3>${n.title}</h3>
        <p>${n.summary}</p>
        <button type="button" class="btn-racing btn-sm" onclick="openNewsDetail(${idx})">Leggi Notizia Completa</button>
      </article>`
    )
    .join("");
}

function renderPage2PollAndWeather(user) {
  const poll = APP_STATE.poll || { question: "", options: [] };
  document.getElementById("poll-question").textContent = poll.question;
  document.getElementById("poll-deadline").textContent = poll.deadline || "";

  const totalVotes = poll.options.reduce((acc, o) => acc + (o.votes?.length || 0), 0);
  const photographers = APP_STATE.photographers || [];

  document.getElementById("poll-options-list").innerHTML = poll.options
    .map((opt) => {
      const count = opt.votes?.length || 0;
      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
      const hasVoted = user.isMember && (opt.votes || []).includes(user.name);
      const matchedPhoto = photographers.find((p) => opt.label.toLowerCase().includes(p.passName.toLowerCase()));

      return `
      <div class="poll-option-card ${hasVoted ? "voted" : ""}" onclick="votePollOption('${opt.id}')">
        <div class="poll-progress-fill" style="width:${pct}%"></div>
        <div class="poll-option-content">
          <div>
            <strong>${opt.label}</strong>
            ${matchedPhoto ? `<div class="photographer-badge">📸 FOTOGRAFO SUL PERCORSO: ${matchedPhoto.name} (${matchedPhoto.spot || "Spot"} · ${matchedPhoto.timeSlot || ""})</div>` : ""}
          </div>
          <div style="text-align:right">
            <strong>${pct}%</strong>
            <div style="font-size:0.74rem;color:var(--text-muted)">${count} voti</div>
          </div>
        </div>
      </div>`;
    })
    .join("");

  // Presenze Weekend
  const days = [
    { key: "venerdi", label: "Venerdì Sera / Uscita" },
    { key: "sabato", label: "Sabato" },
    { key: "domenica", label: "Domenica Giro Ufficiale" }
  ];
  document.getElementById("presence-grid").innerHTML = days
    .map((d) => {
      const list = APP_STATE.weekendPresence?.[d.key] || [];
      const joined = user.isMember && list.includes(user.name);
      return `
      <div class="presence-day-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <strong>${d.label}</strong>
          <button type="button" class="btn-racing btn-sm" onclick="togglePresence('${d.key}')">
            ${joined ? "✓ Ci sono" : "+ Partecipo"}
          </button>
        </div>
        <div class="riders-chips">
          ${list.length ? list.map((r) => `<span class="rider-chip">${r}</span>`).join("") : `<span class="panel-sub">Nessuna conferma ancora</span>`}
        </div>
      </div>`;
    })
    .join("");

  // Puntelli & Meteo
  document.getElementById("meeting-points-grid").innerHTML = (APP_STATE.meetingPoints || [])
    .map(
      (mp) => `
      <div class="racing-card">
        <span class="card-tag">ORE ${mp.time}</span>
        <h3>${mp.name}</h3>
        <p>Zona: ${mp.area}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <a href="${mp.mapsUrl}" target="_blank" rel="noopener" class="btn-racing btn-sm">Navigatore</a>
          <a href="https://www.3bmeteo.com/meteo/${encodeURIComponent(mp.weatherCity || mp.area)}" target="_blank" rel="noopener" class="btn-outline-racing btn-sm">Meteo Live</a>
        </div>
      </div>`
    )
    .join("");

  // Proposte
  const proposals = APP_STATE.routeProposals || [];
  document.getElementById("proposals-list").innerHTML = proposals.length
    ? proposals
        .map(
          (pr, idx) => `
        <div class="racing-card" style="margin-top:8px;flex-direction:row;align-items:center">
          <div>
            <strong>${pr.title}</strong>
            <div class="panel-sub">Proposto da ${pr.author} · ${pr.likes || 0} +1</div>
          </div>
          <button type="button" class="btn-outline-racing btn-sm" onclick="likeProposal(${idx})">+1</button>
        </div>`
        )
        .join("")
    : `<p class="panel-sub">Nessuna proposta extra al momento.</p>`;
}

function renderPage3StoreAndMarket(user) {
  // Store Ufficiale
  const store = APP_STATE.storeItems || [];
  document.getElementById("store-grid").innerHTML = store
    .map(
      (item, idx) => `
      <article class="racing-card">
        ${item.image ? `<img src="./${item.image}" alt="${item.name}" class="card-cover" onerror="this.style.display='none'" />` : ""}
        <span class="card-tag">${item.badge || "STORE UFFICIALE"} · ${item.price}</span>
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <div style="display:flex;gap:6px;align-items:center">
          <select id="store-size-${idx}" style="background:#050609;color:#fff;border:1px solid var(--border-subtle);padding:6px;border-radius:6px">
            ${(item.sizes || ["Unica"]).map((s) => `<option value="${s}">Taglia ${s}</option>`).join("")}
          </select>
          <button type="button" class="btn-racing btn-sm" onclick="orderStoreItem(${idx})">Ordina su WhatsApp</button>
        </div>
      </article>`
    )
    .join("");

  // Mercatino (SOLO ANNUNCI APPROVATI DA ADMIN)
  const approvedAds = (APP_STATE.marketplace || []).filter(
    (ad) => ad.approved === true && (MARKET_CATEGORY === "Tutti" || ad.category === MARKET_CATEGORY)
  );
  document.getElementById("marketplace-grid").innerHTML = approvedAds.length
    ? approvedAds
        .map(
          (ad) => `
        <article class="racing-card">
          ${ad.photoData ? `<img src="${ad.photoData}" alt="${ad.title}" class="card-cover" />` : ""}
          <span class="card-tag">${ad.category} · ${ad.price}</span>
          <h3>${ad.title}</h3>
          <p>${ad.description}</p>
          <div class="panel-sub">Venditore: ${ad.seller}</div>
          <a href="https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent(`Ciao, info per l'annuncio sul Mercatino FGB: ${ad.title}`)}" target="_blank" rel="noopener" class="btn-outline-racing btn-sm">Contatta su WhatsApp</a>
        </article>`
        )
        .join("")
    : `<p class="panel-sub">Nessun annuncio approvato in questa categoria al momento.</p>`;
}

function renderPage4Partners(user) {
  const tierLabels = { ospite: "Ospite", platino: "Platino", fuorigiri: "FUORIGIRI (Massimo)" };
  document.getElementById("partner-page-tier-indicator").innerHTML = `Il tuo livello: <strong>${tierLabels[user.level] || "Ospite"}</strong>`;

  const sponsors = APP_STATE.sponsors || [];
  document.getElementById("partners-list-grid").innerHTML = sponsors
    .map((sp) => {
      const platinoPerk = sp.perks?.platino?.trim() || "";
      const fuorigiriPerk = sp.perks?.fuorigiri?.trim() || "";

      let userBoxHtml = "";
      if (user.level === "fuorigiri") {
        userBoxHtml = fuorigiriPerk
          ? `<div class="partner-perk-box perk-active-user"><strong>✓ IL TUO VANTAGGIO ATTIVO (FUORIGIRI):</strong><br/>${fuorigiriPerk}</div>`
          : `<div class="partner-perk-box perk-none-user">Convenzione FUORIGIRI in fase di aggiornamento da Direzione Gara.</div>`;
      } else if (user.level === "platino") {
        userBoxHtml = platinoPerk
          ? `<div class="partner-perk-box perk-active-user"><strong>✓ IL TUO VANTAGGIO ATTIVO (PLATINO):</strong><br/>${platinoPerk}</div>`
          : `<div class="partner-perk-box perk-none-user">Nessuno sconto attivo sul tuo livello Platino presso questo partner.</div>`;
      } else {
        userBoxHtml = `<div class="partner-perk-box perk-none-user">Livello Ospite: nessun diritto a sconto attivo in cassa.</div>`;
      }

      const upsellHtml =
        user.level !== "fuorigiri" && fuorigiriPerk
          ? `<div class="partner-perk-box perk-upsell-fuorigiri">🔒 <strong>Con livello massimo FUORIGIRI avresti:</strong> ${fuorigiriPerk}</div>`
          : "";

      return `
      <article class="racing-card">
        <div>
          <span class="card-tag">${sp.category}</span>
          <h3 style="margin-top:6px">${sp.name}</h3>
          <p style="margin-top:4px">${sp.description}</p>
        </div>
        <div>
          ${userBoxHtml}
          ${upsellHtml}
        </div>
      </article>`;
    })
    .join("");
}

function renderPage5PassportAndBox(user) {
  const card = document.getElementById("passport-card");
  card.className = `passport-card theme-${user.level}`;
  document.getElementById("passport-holder-name").textContent = user.name;
  document.getElementById("passport-code").textContent = user.code;
  document.getElementById("passport-tier-badge").textContent =
    user.level === "fuorigiri" ? "FUORIGIRI · MAX" : user.level === "platino" ? "PLATINO" : "OSPITE";

  const select = document.getElementById("passport-sponsor-select");
  const sponsors = APP_STATE.sponsors || [];
  select.innerHTML = sponsors.map((s) => `<option value="${s.id}">${s.name}</option>`).join("");
  select.onchange = () => updatePassportPerkDisplay(user);
  updatePassportPerkDisplay(user);

  // Moto & Scadenze
  const savedBike = JSON.parse(localStorage.getItem("fgb_my_bike") || "{}");
  document.getElementById("bike-model").value = savedBike.model || "";
  document.getElementById("bike-tires").value = savedBike.tires || "";
  document.getElementById("bike-km").value = savedBike.km || "";
  document.getElementById("bike-insurance").value = savedBike.insurance || "";
  document.getElementById("bike-inspection").value = savedBike.inspection || "";
  renderBikeDeadlineAlerts(savedBike);

  // Pre-ride checklist
  const checks = ["Pressione gomme", "Tensione e grasso catena", "Livello olio motore", "Documenti & Patente", "Interfono / Action Cam"];
  const savedChecks = JSON.parse(localStorage.getItem("fgb_preride") || "{}");
  document.getElementById("preride-list").innerHTML = checks
    .map(
      (c, i) => `
      <label class="preride-item">
        <input type="checkbox" ${savedChecks[i] ? "checked" : ""} onchange="togglePreRide(${i}, this.checked)" />
        <span>${c}</span>
      </label>`
    )
    .join("");

  // Regolamento
  document.getElementById("club-rules-list").innerHTML = (APP_STATE.clubRules || []).map((r) => `<li>${r}</li>`).join("");
}

function updatePassportPerkDisplay(user) {
  const select = document.getElementById("passport-sponsor-select");
  const resEl = document.getElementById("passport-perk-result");
  const sponsor = (APP_STATE.sponsors || []).find((s) => s.id === select.value);
  if (!sponsor) return;

  if (user.level === "fuorigiri" && sponsor.perks?.fuorigiri) {
    resEl.style.background = "rgba(0, 230, 118, 0.2)";
    resEl.style.border = "1px solid #00e676";
    resEl.innerHTML = `✅ VALIDO IN CASSA (${sponsor.name}):<br/>${sponsor.perks.fuorigiri}`;
  } else if (user.level === "platino" && sponsor.perks?.platino) {
    resEl.style.background = "rgba(0, 230, 118, 0.2)";
    resEl.style.border = "1px solid #00e676";
    resEl.innerHTML = `✅ VALIDO IN CASSA (${sponsor.name}):<br/>${sponsor.perks.platino}`;
  } else {
    resEl.style.background = "rgba(255, 42, 42, 0.18)";
    resEl.style.border = "1px solid #ff2a2a";
    resEl.innerHTML = `❌ NESSUNO SCONTO ATTIVO per il tuo livello (${user.level.toUpperCase()}) presso ${sponsor.name}.`;
  }
}

function renderBikeDeadlineAlerts(bike) {
  const box = document.getElementById("bike-alerts-container");
  const alerts = [];
  const now = new Date();

  [
    { label: "Assicurazione", dateStr: bike.insurance },
    { label: "Revisione", dateStr: bike.inspection }
  ].forEach((d) => {
    if (!d.dateStr) return;
    const diffDays = Math.ceil((new Date(d.dateStr) - now) / (1000 * 60 * 60 * 24));
    if (diffDays <= 30) {
      alerts.push(
        `<div class="alert-card" style="border-color:#ff2a2a;background:rgba(255,42,42,0.14)">
          <strong>⚠️ ${d.label}: ${diffDays < 0 ? "SCADUTA!" : `scade tra ${diffDays} giorni`} (${d.dateStr})</strong>
        </div>`
      );
    }
  });
  box.innerHTML = alerts.join("");
}

function renderPage6FuorigiriVault(user) {
  const container = document.getElementById("fuorigiri-vault-container");
  const isMax = user.level === "fuorigiri";

  const maxBenefits = [
    "Massime percentuali di sconto presso tutti i Partner Ufficiali FGB",
    "Priorità assoluta nelle iscrizioni a raduni, pista e giri a numero chiuso",
    "Passaporto Digitale esclusivo livrea Rosso Rubino & Oro",
    "Accesso diretto alle iniziative speciali e merchandising riservato FUORIGIRI"
  ];

  if (isMax) {
    container.innerHTML = `
      <div class="vault-unlocked">
        <span class="level-badge theme-fuorigiri">ACCESSO CONCESSO · LIVELLO MASSIMO</span>
        <h2 style="font-family:var(--font-display);color:var(--rubino-gold);margin-top:10px">
          Benvenuto nell'Élite FUORIGIRI, ${user.name}!
        </h2>
        <p style="margin-top:6px">Tutti i privilegi massimi del club sono attivi sul tuo profilo:</p>
        <ul class="vault-perks-list">
          ${maxBenefits.map((b) => `<li><span style="color:var(--rubino-gold);font-weight:800">👑</span><span>${b}</span></li>`).join("")}
        </ul>
      </div>`;
  } else {
    container.innerHTML = `
      <div class="vault-locked">
        <span class="level-badge theme-ospite">🔒 AREA RISERVATA AL LIVELLO FUORIGIRI</span>
        <h2 style="font-family:var(--font-display);margin-top:10px">
          Sblocca il Livello Massimo Rosso Rubino & Oro
        </h2>
        <p style="margin-top:6px">Il tuo livello attuale (<b>${user.level.toUpperCase()}</b>) non ha accesso ai privilegi élite:</p>
        <ul class="vault-perks-list">
          ${maxBenefits.map((b) => `<li><span style="color:#ff4d4d;font-weight:800">✖</span><span>${b}</span></li>`).join("")}
        </ul>
        <button type="button" class="btn-racing" style="margin-top:14px" onclick="switchGear(5)">Richiedi Upgrade nel Mio Box</button>
      </div>`;
  }
}

/* --------------------------------------------------------------------------
   7. AZIONI UTENTE, MODALI, FAB +/X & SOS GPS
   -------------------------------------------------------------------------- */
function initFormsAndEvents() {
  document.getElementById("btn-open-login").addEventListener("click", openLoginModal);

  document.getElementById("form-rider-login").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("login-input-name").value.trim();
    if (!val) return;
    CURRENT_RIDER = { name: val };
    localStorage.setItem("fgb_rider", JSON.stringify(CURRENT_RIDER));
    closeModal("modal-login");
    renderAllViews();
  });

  // Diventa Partner -> WhatsApp + Email
  document.getElementById("form-become-partner").addEventListener("submit", (e) => {
    e.preventDefault();
    const biz = document.getElementById("partner-biz-name").value.trim();
    const sec = document.getElementById("partner-sector").value.trim();
    const tel = document.getElementById("partner-phone").value.trim();
    const off = document.getElementById("partner-offer").value.trim();
    const msg = `Ciao Staff FGB! Vorrei diventare Partner Ufficiale.
Attività: ${biz}
Settore: ${sec}
Tel: ${tel}
Proposta: ${off}`;
    window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`, "_blank");
  });

  document.getElementById("btn-partner-email").addEventListener("click", () => {
    const biz = document.getElementById("partner-biz-name").value.trim();
    const sec = document.getElementById("partner-sector").value.trim();
    const tel = document.getElementById("partner-phone").value.trim();
    const off = document.getElementById("partner-offer").value.trim();
    const subject = `Richiesta Partnership FGB - ${biz || "Nuovo Partner"}`;
    const body = `Attività: ${biz}
Settore: ${sec}
Telefono: ${tel}
Proposta: ${off}`;
    window.location.href = `mailto:${window.FGB_CONFIG.sponsorEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  // Proposta giro
  document.getElementById("form-route-proposal").addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getEffectiveUser();
    if (!user.isMember) {
      openLoginModal();
      return;
    }
    const title = document.getElementById("proposal-title").value.trim();
    if (!title) return;
    APP_STATE.routeProposals = APP_STATE.routeProposals || [];
    APP_STATE.routeProposals.push({ title, author: user.name, likes: 1 });
    document.getElementById("proposal-title").value = "";
    renderPage2PollAndWeather(user);
    await postAction("route_proposal", { title, author: user.name });
  });

  // Mercatino (con compressione canvas + invio in coda moderazione admin)
  document.getElementById("form-market-add").addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = getEffectiveUser();
    const title = document.getElementById("mkt-title").value.trim();
    const price = document.getElementById("mkt-price").value.trim();
    const category = document.getElementById("mkt-category").value;
    const description = document.getElementById("mkt-desc").value.trim();
    const fileInput = document.getElementById("mkt-photo");

    let photoData = "";
    if (fileInput.files && fileInput.files[0]) {
      photoData = await compressImageToDataUrl(fileInput.files[0], 640, 0.72);
    }

    const newAd = {
      id: `ad-${Date.now()}`,
      title,
      price,
      category,
      description,
      seller: user.name,
      photoData,
      approved: false
    };

    APP_STATE.marketplace = APP_STATE.marketplace || [];
    APP_STATE.marketplace.push(newAd);
    await postAction("market_add", newAd);
    e.target.reset();
    toggleMarketForm();
    alert("Annuncio inviato! Sarà visibile a tutti non appena approvato dal pannello Admin.");
  });

  // Filtri Mercatino
  document.querySelectorAll("#market-filters .filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      MARKET_CATEGORY = chip.dataset.cat;
      document.querySelectorAll("#market-filters .filter-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      renderPage3StoreAndMarket(getEffectiveUser());
    });
  });

  // Salvataggio Moto Personale
  document.getElementById("form-my-bike").addEventListener("submit", (e) => {
    e.preventDefault();
    const bike = {
      model: document.getElementById("bike-model").value.trim(),
      tires: document.getElementById("bike-tires").value.trim(),
      km: document.getElementById("bike-km").value.trim(),
      insurance: document.getElementById("bike-insurance").value,
      inspection: document.getElementById("bike-inspection").value
    };
    localStorage.setItem("fgb_my_bike", JSON.stringify(bike));
    renderBikeDeadlineAlerts(bike);
    alert("Dati della tua moto salvati sul dispositivo!");
  });

  // Richiesta Tessera
  document.getElementById("form-membership-req").addEventListener("submit", async (e) => {
    e.preventDefault();
    const req = {
      id: `req-${Date.now()}`,
      name: document.getElementById("req-name").value.trim(),
      bike: document.getElementById("req-bike").value.trim(),
      phone: document.getElementById("req-phone").value.trim(),
      requestedLevel: document.getElementById("req-tier").value
    };
    await postAction("membership_request", req);
    const waMsg = `Ciao Staff FGB! Richiedo la tessera ${req.requestedLevel.toUpperCase()}.
Nome: ${req.name}
Moto: ${req.bike}
Tel: ${req.phone}`;
    window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent(waMsg)}`, "_blank");
    e.target.reset();
  });

  // FAB + che ruota in X
  document.getElementById("fab-main-btn").addEventListener("click", toggleFab);
}

async function votePollOption(optionId) {
  const user = getEffectiveUser();
  if (!user.isMember) {
    openLoginModal();
    return;
  }
  APP_STATE.poll.options.forEach((opt) => {
    opt.votes = (opt.votes || []).filter((v) => v !== user.name);
    if (opt.id === optionId) opt.votes.push(user.name);
  });
  renderPage2PollAndWeather(user);
  await postAction("poll_vote", { optionId, voter: user.name });
}

async function togglePresence(dayKey) {
  const user = getEffectiveUser();
  if (!user.isMember) {
    openLoginModal();
    return;
  }
  APP_STATE.weekendPresence[dayKey] = APP_STATE.weekendPresence[dayKey] || [];
  const idx = APP_STATE.weekendPresence[dayKey].indexOf(user.name);
  if (idx >= 0) APP_STATE.weekendPresence[dayKey].splice(idx, 1);
  else APP_STATE.weekendPresence[dayKey].push(user.name);

  renderPage2PollAndWeather(user);
  await postAction("weekend_presence", { dayKey, rider: user.name });
}

function orderStoreItem(idx) {
  const item = APP_STATE.storeItems[idx];
  const size = document.getElementById(`store-size-${idx}`).value;
  const msg = `Ciao Staff FGB! Vorrei prenotare dallo Store Ufficiale:
Articolo: ${item.name} (${item.price})
Taglia: ${size}`;
  window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`, "_blank");
}

function openAlboDetail(idx) {
  const ev = APP_STATE.alboOro[idx];
  document.getElementById("detail-modal-title").textContent = ev.title;
  const photosHtml = (ev.photos || []).length
    ? `<div class="gallery-thumbs">${ev.photos.map((p) => `<img src="${p}" alt="Foto evento" onclick="openLightbox('${p}')" />`).join("")}</div>`
    : "";
  document.getElementById("detail-modal-body").innerHTML = `
    <span class="card-tag">${ev.date} · ${ev.location}</span>
    <p>${ev.story || ev.summary}</p>
    ${photosHtml}`;
  document.getElementById("modal-detail").classList.remove("hidden");
}

function openNewsDetail(idx) {
  const n = APP_STATE.motorsportNews[idx];
  document.getElementById("detail-modal-title").textContent = n.title;
  document.getElementById("detail-modal-body").innerHTML = `
    <span class="card-tag">${n.category} · ${n.updatedAt || ""}</span>
    <p>${n.fullText || n.summary}</p>
    <div class="panel-sub">Redazione: ${n.sourceName || "Direzione Gara FGB"}</div>`;
  document.getElementById("modal-detail").classList.remove("hidden");
}

function openLightbox(src) {
  document.getElementById("lightbox-img").src = src;
  document.getElementById("modal-lightbox").classList.remove("hidden");
}

function openLoginModal() {
  document.getElementById("modal-login").classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function dismissGuestBanner() {
  sessionStorage.setItem("fgb_dismiss_promo", "1");
  document.getElementById("guest-promo-banner").classList.add("hidden");
}

function toggleMarketForm() {
  document.getElementById("form-market-add").classList.toggle("hidden");
}

function togglePreRide(idx, checked) {
  const saved = JSON.parse(localStorage.getItem("fgb_preride") || "{}");
  saved[idx] = checked;
  localStorage.setItem("fgb_preride", JSON.stringify(saved));
}

function toggleFab() {
  const wrap = document.getElementById("fab-wrapper");
  const btn = document.getElementById("fab-main-btn");
  const open = wrap.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(open));
}

function triggerSosGps() {
  toggleFab();
  if (!navigator.geolocation) {
    window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent("🆘 SOS STRADA FGB! Ho bisogno di supporto.")}`, "_blank");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const mapsLink = `https://maps.google.com/?q=${latitude},${longitude}`;
      const msg = `🆘 SOS STRADA FGB! Posizione GPS attuale:
${mapsLink}`;
      window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`, "_blank");
    },
    () => {
      window.open(`https://wa.me/${window.FGB_CONFIG.whatsappNumber}?text=${encodeURIComponent("🆘 SOS STRADA FGB! GPS non disponibile, contattatemi.")}`, "_blank");
    }
  );
}

function startClock() {
  setInterval(() => {
    const el = document.getElementById("passport-clock");
    if (el) el.textContent = new Date().toLocaleTimeString("it-IT");
  }, 1000);
}

function compressImageToDataUrl(file, maxWidth, quality) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
