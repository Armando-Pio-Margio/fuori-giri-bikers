let state = JSON.parse(JSON.stringify(window.FGB_DATA));
let riderProfile = JSON.parse(localStorage.getItem("fgb_rider_profile") || '{"name":"Ospite","level":"ospite","code":"FGB-GUEST"}');
let votedPollOption = localStorage.getItem("fgb_voted_option") || null;
let dismissedPhotoSpots = JSON.parse(localStorage.getItem("fgb_dismissed_spots") || "[]");

const TOTAL_GEARS = 6;
const START_ANGLE = -90; // Semicerchio da -90° (sinistra) a +90° (destra)
const END_ANGLE = 90;
const TOTAL_SWEEP = 180;
const SECTOR_SWEEP = TOTAL_SWEEP / TOTAL_GEARS; // 30° a spicchio
const MAX_RPM = 16000;
const gearLabels = ["HOME", "SONDAGGI", "ALBO", "PARTNER", "BOX", "FUORIGIRI"];

let currentGear = 1;
let isBootSweeping = true;
let redlineForced = false;
let easterEggTriggered = false;
let hubClickCount = 0;
let hubClickTimer = null;

// Fallback SVG se vr46.png non è ancora nella cartella
const vr46FallbackSvg = "data:image/svg+xml;utf8," + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140">
    <text x="110" y="106" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-style="italic" font-weight="900" font-size="112" fill="#dfff00" stroke="#0033a0" stroke-width="8" paint-order="stroke">46</text>
  </svg>
`);

["vr46-bg-img", "vr46-fab-img"].forEach(id => {
  const img = document.getElementById(id);
  if (img) img.onerror = () => { img.src = vr46FallbackSvg; };
});

// =========================================================================
// 1. CLOUD SYNC (GET /state & POST /action)
// =========================================================================
async function syncCloudState() {
  const badge = document.getElementById("cloudSyncBadge");
  try {
    const res = await fetch(`${state.apiBase}/state`, { cache: "no-store" });
    if (res.ok) {
      const remote = await res.json();
      if (remote && typeof remote === "object") {
        state = { ...state, ...remote };
        if (badge) badge.textContent = "CLOUD LIVE";
      }
    }
  } catch (err) {
    if (badge) badge.textContent = "OFFLINE CACHE";
  }
  integratePhotographerSpots();
  renderAll();
}

async function postCloudAction(type, payload) {
  try {
    await fetch(`${state.apiBase}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload, rider: riderProfile.name, timestamp: new Date().toISOString() })
    });
  } catch (e) {
    console.warn("Action queued locally:", type);
  }
}

// =========================================================================
// 2. AUTOMAZIONE RADAR FOTOGRAFI SUI PASSI
// =========================================================================
function integratePhotographerSpots() {
  if (!state.photographers || !state.poll) return;
  const existingLabels = state.poll.options.map(o => o.label.toLowerCase().trim());

  state.photographers.forEach(ph => {
    const spotLower = ph.spot.toLowerCase().trim();
    if (!existingLabels.includes(spotLower)) {
      state.poll.options.push({
        id: "auto-ph-" + ph.id,
        label: ph.spot,
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(ph.spot)}`,
        votes: 0,
        autoFromPhotographer: true
      });
      existingLabels.push(spotLower);

      if (!dismissedPhotoSpots.includes(ph.id)) {
        const banner = document.getElementById("newPhotoSpotBanner");
        const txt = document.getElementById("newPhotoSpotText");
        if (banner && txt) {
          txt.textContent = `${ph.name} sarà su ${ph.spot} (${ph.hours}). Meta aggiunta automaticamente al sondaggio di domenica!`;
          banner.classList.remove("hidden");
          document.getElementById("dismissPhotoSpotBtn").onclick = () => {
            dismissedPhotoSpots.push(ph.id);
            localStorage.setItem("fgb_dismissed_spots", JSON.stringify(dismissedPhotoSpots));
            banner.classList.add("hidden");
          };
        }
      }
    }
  });
}

// =========================================================================
// 3. HUD CONTAGIRI SEMICERCHIO FISSO IN BASSO AL CENTRO + 6 SPICCHI
// =========================================================================
const cx = 190, cy = 195;
const outerR = 172, innerR = 64;

function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const rad = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + radius * Math.cos(rad),
    y: centerY + radius * Math.sin(rad)
  };
}

function describeSector(x, y, rIn, rOut, startAngle, endAngle) {
  const sOut = polarToCartesian(x, y, rOut, endAngle);
  const eOut = polarToCartesian(x, y, rOut, startAngle);
  const sIn = polarToCartesian(x, y, rIn, endAngle);
  const eIn = polarToCartesian(x, y, rIn, startAngle);
  return [
    "M", sOut.x, sOut.y,
    "A", rOut, rOut, 0, 0, 0, eOut.x, eOut.y,
    "L", eIn.x, eIn.y,
    "A", rIn, rIn, 0, 0, 1, sIn.x, sIn.y,
    "Z"
  ].join(" ");
}

function buildSemiTachometer() {
  const sectorsGroup = document.getElementById("sectorsGroup");
  const ticksGroup = document.getElementById("ticksGroup");
  sectorsGroup.innerHTML = "";
  ticksGroup.innerHTML = "";

  for (let g = 1; g <= TOTAL_GEARS; g++) {
    const sAngle = START_ANGLE + (g - 1) * SECTOR_SWEEP;
    const eAngle = sAngle + SECTOR_SWEEP;
    const midAngle = (sAngle + eAngle) / 2;

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", describeSector(cx, cy, innerR, outerR, sAngle + 0.7, eAngle - 0.7));
    path.setAttribute("class", `gear-sector ${g === 1 ? "active" : ""}`);
    path.setAttribute("data-sector-gear", g);
    path.addEventListener("click", () => shiftToGear(g));
    sectorsGroup.appendChild(path);

    const lblPos = polarToCartesian(cx, cy, 114, midAngle);
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", lblPos.x);
    text.setAttribute("y", lblPos.y);
    text.setAttribute("class", `sector-label ${g === 1 ? "active" : ""}`);
    text.setAttribute("data-sector-label", g);
    text.textContent = `${g}ª ${gearLabels[g - 1]}`;
    sectorsGroup.appendChild(text);
  }

  for (let rpm = 0; rpm <= 16; rpm += 2) {
    const angle = START_ANGLE + (rpm / 16) * TOTAL_SWEEP;
    const p1 = polarToCartesian(cx, cy, outerR, angle);
    const p2 = polarToCartesian(cx, cy, outerR - 12, angle);

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", p1.x);
    line.setAttribute("y1", p1.y);
    line.setAttribute("x2", p2.x);
    line.setAttribute("y2", p2.y);
    line.setAttribute("stroke", rpm >= 14 ? "#ff2a2a" : "rgba(255,255,255,0.55)");
    line.setAttribute("stroke-width", "2");
    ticksGroup.appendChild(line);

    const nPos = polarToCartesian(cx, cy, outerR - 23, angle);
    const num = document.createElementNS("http://www.w3.org/2000/svg", "text");
    num.setAttribute("x", nPos.x);
    num.setAttribute("y", nPos.y);
    num.setAttribute("class", "rpm-num");
    num.textContent = rpm;
    ticksGroup.appendChild(num);
  }
}

// Check-Control d'Avvio stile MotoGP
function runBootCheckControl() {
  const needle = document.getElementById("needlePivot");
  needle.style.transform = `rotate(${END_ANGLE}deg)`;
  updateShiftLeds(1, true);

  setTimeout(() => {
    needle.style.transform = `rotate(${START_ANGLE}deg)`;
    updateShiftLeds(0, false);
  }, 550);

  setTimeout(() => {
    isBootSweeping = false;
    updateNeedleFromScroll();
  }, 1050);
}

function shiftToGear(gear) {
  const target = document.getElementById(`gear-${gear}`);
  if (!target) return;
  setActiveGearVisuals(gear);
  const y = target.getBoundingClientRect().top + window.scrollY - 76;
  window.scrollTo({ top: y, behavior: "smooth" });
}

function setActiveGearVisuals(gear) {
  currentGear = gear;
  document.getElementById("gearDisplay").textContent = gear;
  document.getElementById("gearPageLabel").textContent = gearLabels[gear - 1];
  document.getElementById("miniGearNum").textContent = `${gear}ª`;
  document.getElementById("miniGearLabel").textContent = gearLabels[gear - 1];

  document.querySelectorAll(".gear-sector").forEach(el => {
    el.classList.toggle("active", Number(el.dataset.sectorGear) === gear);
  });
  document.querySelectorAll(".sector-label").forEach(el => {
    el.classList.toggle("active", Number(el.dataset.sectorLabel) === gear);
  });
  document.querySelectorAll(".gear-page").forEach(sec => {
    sec.classList.toggle("active-page", Number(sec.dataset.gear) === gear);
  });
}

function updateNeedleFromScroll() {
  if (isBootSweeping) return;

  const sections = Array.from(document.querySelectorAll(".gear-page"));
  const anchor = window.scrollY + window.innerHeight * 0.35;
  let activeSec = sections[0];

  for (const sec of sections) {
    if (anchor >= sec.offsetTop) activeSec = sec;
  }

  const gear = Number(activeSec.dataset.gear);
  if (gear !== currentGear) setActiveGearVisuals(gear);

  const secTop = activeSec.offsetTop;
  const secHeight = Math.max(activeSec.offsetHeight - window.innerHeight * 0.35, 220);
  let progress = (anchor - secTop) / secHeight;
  progress = Math.max(0.06, Math.min(1, progress));

  const sectorStart = START_ANGLE + (gear - 1) * SECTOR_SWEEP;
  let needleAngle = sectorStart + progress * SECTOR_SWEEP;
  if (redlineForced) needleAngle = END_ANGLE - 1;

  const normalized = (needleAngle - START_ANGLE) / TOTAL_SWEEP;
  const currentRpm = Math.round(normalized * MAX_RPM);

  const needle = document.getElementById("needlePivot");
  needle.style.setProperty("--needle-deg", `${needleAngle}deg`);
  needle.style.transform = `rotate(${needleAngle}deg)`;

  document.getElementById("rpmReadout").textContent = currentRpm.toLocaleString("it-IT");
  document.getElementById("miniRpmText").textContent = `${currentRpm.toLocaleString("it-IT")} RPM`;

  const isFuorigiri = gear === 6 && (progress >= 0.85 || currentRpm >= 14500 || redlineForced);
  needle.classList.toggle("rev-limiter", isFuorigiri);
  updateShiftLeds(isFuorigiri ? 1 : progress, isFuorigiri);

  const promptEl = document.getElementById("shiftPromptText");
  if (isFuorigiri) {
    promptEl.textContent = "🔥 LIMITATORE FUORIGIRI 16.000 RPM!";
  } else if (gear < 6 && progress >= 0.85) {
    promptEl.textContent = `SHIFT UP → TOCCA SPICCHIO ${gear + 1}ª`;
  } else {
    promptEl.textContent = `MARCIA ${gear}ª · TOCCA SPICCHI PER NAVIGARE`;
  }

  // Easter egg VR46 se si passa intorno a 4600 RPM in modalità VR46
  const mode = document.documentElement.getAttribute("data-mode");
  if (mode === "vr46" && !easterEggTriggered && Math.abs(currentRpm - 4600) < 250) {
    easterEggTriggered = true;
    triggerVr46EasterEgg();
  }
}

function updateShiftLeds(progress, isLimiter) {
  const bar = document.getElementById("shiftLightBar");
  const leds = bar.querySelectorAll(".shift-led");
  const isVr46 = document.documentElement.getAttribute("data-mode") === "vr46";
  const lit = isLimiter ? 10 : Math.round(progress * 10);

  bar.classList.toggle("limiter-flash", isLimiter);
  leds.forEach((led, idx) => {
    led.className = "shift-led";
    if (idx < lit) {
      if (isVr46) led.classList.add("on-vr46");
      else if (idx < 4) led.classList.add("on-green");
      else if (idx < 7) led.classList.add("on-amber");
      else led.classList.add("on-red");
    }
  });
}

// =========================================================================
// 4. RIDING MODES, FAB (+ <-> X / 46 <-> X) & VR46 EASTER EGG
// =========================================================================
function setRidingMode(mode) {
  document.documentElement.setAttribute("data-mode", mode);
  document.getElementById("mapReadout").textContent = mode.toUpperCase();
  document.querySelectorAll(".mode-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.setMode === mode);
  });
  if (mode === "vr46") triggerVr46EasterEgg();
  updateNeedleFromScroll();
}

document.querySelectorAll(".mode-btn").forEach(btn => {
  btn.addEventListener("click", () => setRidingMode(btn.dataset.setMode));
});

const quickContainer = document.getElementById("quickAccessContainer");
const fabTrigger = document.getElementById("fabTrigger");

function toggleQuickAccess(force) {
  const open = typeof force === "boolean" ? force : !quickContainer.classList.contains("open");
  quickContainer.classList.toggle("open", open);
  fabTrigger.setAttribute("aria-expanded", String(open));
}
fabTrigger.addEventListener("click", () => toggleQuickAccess());

function toggleHudMinimize(minimize) {
  const dock = document.getElementById("hudTachoDock");
  dock.classList.toggle("minimized", minimize);
}
document.getElementById("hudMinimizeBtn").addEventListener("click", () => toggleHudMinimize(true));

function triggerVr46EasterEgg() {
  const toast = document.getElementById("vr46Toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4800);
}

document.getElementById("centerGearHub").addEventListener("click", () => {
  hubClickCount++;
  clearTimeout(hubClickTimer);
  hubClickTimer = setTimeout(() => { hubClickCount = 0; }, 1400);
  if (hubClickCount >= 4) {
    hubClickCount = 0;
    setRidingMode("vr46");
  }
});

document.getElementById("toggleRedlineBtn").addEventListener("click", () => {
  redlineForced = !redlineForced;
  shiftToGear(6);
  updateNeedleFromScroll();
});

// =========================================================================
// 5. RENDERING CONTENUTI DINAMICI (HOME, SONDAGGI, ALBO, PARTNER, BOX, SQUADRA)
// =========================================================================
function renderAll() {
  updateRiderUI();
  renderStats();
  renderEvents();
  renderNews();
  renderChatAndGallery();
  renderPollAndAttendance();
  renderPhotographers();
  renderSponsorsMarketplaceStore();
  renderPassportCard();
  renderGarageAndRoster();
}

function updateRiderUI() {
  document.getElementById("headerRiderName").textContent = `${riderProfile.name} · ${riderProfile.level.toUpperCase()}`;
  document.getElementById("heroRiderName").textContent = riderProfile.name;
  document.getElementById("heroLevelBadge").textContent = `LIVELLO: ${riderProfile.level.toUpperCase()}`;
  document.getElementById("heroVoteBadge").textContent = votedPollOption ? "VOTO WEEKEND: REGISTRATO ✅" : "VOTO WEEKEND: DA VOTARE";
  document.getElementById("pitBoardText").textContent = state.pitBoard;

  const dot = document.getElementById("riderLevelDot");
  if (riderProfile.level === "vip") dot.style.background = "#ffd000";
  else if (riderProfile.level === "fuorigiri") dot.style.background = "#ff2a2a";
  else dot.style.background = "#94a3b8";

  // Promemoria azione settimanale o scadenze moto
  const remBanner = document.getElementById("weeklyReminderBanner");
  const alerts = [];
  if (riderProfile.level !== "ospite" && !votedPollOption) {
    alerts.push("Non hai ancora votato la meta di domenica in 2ª Marcia!");
  }
  const garage = JSON.parse(localStorage.getItem("fgb_garage") || "{}");
  ["insuranceDate", "inspectionDate"].forEach(k => {
    if (garage[k]) {
      const days = Math.ceil((new Date(garage[k]) - new Date()) / 86400000);
      if (days <= 30) {
        alerts.push(`⚠️ Scadenza ${k === "insuranceDate" ? "Assicurazione" : "Revisione"} tra ${days} giorni!`);
      }
    }
  });
  if (alerts.length) {
    remBanner.innerHTML = `<span>${alerts.join(" · ")}</span><button class="btn-small-accent" onclick="shiftToGear(2)">Vai</button>`;
    remBanner.classList.remove("hidden");
  } else {
    remBanner.classList.add("hidden");
  }
}

function renderStats() {
  const grid = document.getElementById("clubStatsGrid");
  grid.innerHTML = state.stats.map(s => `
    <div class="stat-tile">
      <strong>${s.value}</strong>
      <span>${s.label}</span>
    </div>
  `).join("");
}

function renderEvents() {
  const html = state.events.map((ev, idx) => `
    <div class="item-card">
      <img src="${ev.photos?.[0] || 'logo-fgb.png'}" alt="${ev.title}" class="card-thumb" />
      <span class="mono-muted">${ev.date} · ${ev.location}</span>
      <h4>${ev.title}</h4>
      <p>${ev.summary}</p>
      <button class="btn-small-accent" onclick="openEventModal(${idx})">Apri Racconto & Gallery (${ev.photos?.length || 1} foto)</button>
    </div>
  `).join("");
  document.getElementById("homeEventsPreview").innerHTML = html;
  document.getElementById("fullEventsGrid").innerHTML = html;
}

function renderNews() {
  const grid = document.getElementById("motorsportNewsGrid");
  grid.innerHTML = state.news.slice(0, 3).map((n, i) => `
    <div class="item-card">
      <span class="badge-chip">${n.category}</span>
      <h4>${n.title}</h4>
      <p>${n.summary}</p>
      <div style="display:flex; gap:8px; margin-top:auto;">
        <button class="btn-small-accent" onclick="openNewsModal(${i})">Leggi Articolo</button>
        <a href="${n.sourceUrl}" target="_blank" rel="noopener" class="btn-link">Fonte ↗</a>
      </div>
    </div>
  `).join("");
}

function renderChatAndGallery() {
  const feed = document.getElementById("liveChatFeed");
  feed.innerHTML = state.chat.map(m => `
    <div class="chat-msg"><strong>${m.author}</strong> <span class="mono-muted">${m.time}</span><div>${m.text}</div></div>
  `).join("");
  feed.scrollTop = feed.scrollHeight;

  const approvedPhotos = state.communityGallery.filter(p => p.approved);
  document.getElementById("communityGalleryGrid").innerHTML = approvedPhotos.map(p => `
    <img src="${p.url}" alt="${p.caption}" title="${p.caption} — by ${p.author}" onclick="openLightbox('${p.url}', '${p.caption} (${p.author})')" />
  `).join("");
}

function renderPollAndAttendance() {
  const totalVotes = state.poll.options.reduce((acc, o) => acc + (o.votes || 0), 0);
  document.getElementById("totalPollVotesLabel").textContent = `${totalVotes} voti totali`;

  document.getElementById("sundayPollList").innerHTML = state.poll.options.map(opt => {
    const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
    const phMatch = (state.photographers || []).find(p => p.spot.toLowerCase().trim() === opt.label.toLowerCase().trim());
    return `
      <div class="poll-option-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${opt.label}</strong>
          <span class="mono-muted">${opt.votes} voti (${pct}%)</span>
        </div>
        ${phMatch ? `<div class="photo-spot-badge">📸 FOTOGRAFO SUL PERCORSO: ${phMatch.name} (${phMatch.hours})</div>` : ""}
        <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button class="btn-small-accent" onclick="voteSundayOption('${opt.id}')">${votedPollOption === opt.id ? "Votato ✅" : "Vota Meta"}</button>
          ${opt.mapsUrl ? `<a href="${opt.mapsUrl}" target="_blank" rel="noopener" class="btn-link">Google Maps ↗</a>` : ""}
        </div>
      </div>
    `;
  }).join("");

  // Presenze Weekend
  const days = ["Venerdi", "Sabato", "Domenica"];
  document.getElementById("weekendAttendanceGrid").innerHTML = days.map(d => {
    const list = state.attendance[d] || [];
    const present = list.includes(riderProfile.name);
    return `
      <div class="day-box">
        <strong>${d}</strong>
        <div class="mono-muted" style="margin:6px 0;">${list.length} confermati</div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-bottom:8px;">${list.join(", ") || "Nessuno"}</div>
        <button class="btn-small-accent" onclick="toggleAttendance('${d}')">${present ? "Confermato ✅" : "Ci sono"}</button>
      </div>
    `;
  }).join("");

  // Meteo & Puntelli
  document.getElementById("weatherCheckpointsGrid").innerHTML = state.checkpoints.map(c => `
    <div class="weather-tile">
      <strong>${c.name}</strong> · <span class="mono-muted">${c.time}</span>
      <div>${c.weather}</div>
      <a href="${c.maps}" target="_blank" rel="noopener" class="btn-link">Navigatore ↗</a>
    </div>
  `).join("");
}

function renderPhotographers() {
  document.getElementById("photographersGrid").innerHTML = state.photographers.map(p => `
    <div class="item-card">
      <span class="photo-spot-badge">SPOT VERIFICATO</span>
      <h4>${p.name}</h4>
      <p><strong>Passo/Curva:</strong> ${p.spot}<br/><strong>Orario:</strong> ${p.hours}</p>
      <a href="${p.instagram}" target="_blank" rel="noopener" class="btn-link">Profilo Fotografo ↗</a>
    </div>
  `).join("");
}

function renderSponsorsMarketplaceStore(catFilter = "Tutti") {
  document.getElementById("sponsorsDirectoryGrid").innerHTML = state.sponsors.map(sp => `
    <div class="item-card">
      <span class="badge-chip">${sp.category}</span>
      <h4>${sp.name}</h4>
      <p><strong>Vantaggio VIP:</strong> ${sp.benefitsByLevel.vip}</p>
      <p><strong>Vantaggio FUORIGIRI:</strong> ${sp.benefitsByLevel.fuorigiri}</p>
    </div>
  `).join("");

  const items = state.marketplace.filter(m => m.approved && (catFilter === "Tutti" || m.category === catFilter));
  document.getElementById("marketplaceGrid").innerHTML = items.map(m => `
    <div class="item-card">
      <img src="${m.image || 'logo-fgb.png'}" alt="${m.title}" class="card-thumb" />
      <span class="badge-chip">${m.category} · ${m.price}</span>
      <h4>${m.title}</h4>
      <p>${m.description}</p>
      <a href="https://wa.me/${m.phone}?text=${encodeURIComponent('Ciao! Ti contatto dal Mercatino Fuori Giri Bikers per: ' + m.title)}" target="_blank" rel="noopener" class="btn-small-accent" style="text-decoration:none; text-align:center;">Contatta ${m.seller} su WhatsApp</a>
    </div>
  `).join("") || `<p class="mono-muted">Nessun annuncio approvato in questa categoria.</p>`;

  document.getElementById("clubStoreGrid").innerHTML = state.store.map(st => `
    <div class="item-card">
      <img src="${st.image || 'logo-fgb.png'}" alt="${st.name}" class="card-thumb" />
      <h4>${st.name}</h4>
      <p>Prezzo: <strong>${st.price}</strong> · Taglie: ${st.sizes.join(", ")}</p>
      <a href="https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent('Ciao Staff FGB! Vorrei prenotare: ' + st.name)}" target="_blank" rel="noopener" class="btn-small-accent" style="text-decoration:none; text-align:center;">Prenota su WhatsApp</a>
    </div>
  `).join("");
}

function renderPassportCard() {
  const select = document.getElementById("passportSponsorSelect");
  const prevVal = select.value;
  select.innerHTML = state.sponsors.map(s => `<option value="${s.id}">${s.name} (${s.category})</option>`).join("");
  if (prevVal) select.value = prevVal;

  const updateBenefit = () => {
    const sp = state.sponsors.find(s => s.id === select.value) || state.sponsors[0];
    const card = document.getElementById("digitalPassportCard");
    card.className = `digital-passport-card level-${riderProfile.level}`;
    document.getElementById("passportLevelTag").textContent = riderProfile.level.toUpperCase();
    document.getElementById("passportRiderName").textContent = riderProfile.name;
    document.getElementById("passportMemberCode").textContent = `ID TESSERA: ${riderProfile.code}`;

    if (sp) {
      const benefit = sp.benefitsByLevel[riderProfile.level] || "Nessuna convenzione attiva per il tuo livello.";
      document.getElementById("passportBenefitResult").innerHTML = `<strong>${sp.name}:</strong><br/>${benefit}`;
    }
  };
  select.onchange = updateBenefit;
  updateBenefit();
}

function renderGarageAndRoster() {
  const garage = JSON.parse(localStorage.getItem("fgb_garage") || "{}");
  if (garage.model) document.getElementById("bikeModel").value = garage.model;
  if (garage.tires) document.getElementById("bikeTires").value = garage.tires;
  if (garage.kmNow) document.getElementById("bikeKmNow").value = garage.kmNow;
  if (garage.serviceKm) document.getElementById("bikeServiceKm").value = garage.serviceKm;
  if (garage.insuranceDate) document.getElementById("bikeInsuranceDate").value = garage.insuranceDate;
  if (garage.inspectionDate) document.getElementById("bikeInspectionDate").value = garage.inspectionDate;

  document.getElementById("clubRosterGrid").innerHTML = state.members.map(m => `
    <div class="item-card">
      <span class="badge-chip">${m.level.toUpperCase()} · ${m.code}</span>
      <h4>${m.name}</h4>
      <p>${m.bike || "Moto del club"}</p>
    </div>
  `).join("");

  document.getElementById("clubRulesList").innerHTML = state.rules.map(r => `<li>${r}</li>`).join("");
}

// =========================================================================
// 6. INTERAZIONI UTENTE (VOTI, CHAT, SOS GPS, LOGIN, MODALI)
// =========================================================================
function voteSundayOption(optId) {
  if (riderProfile.level === "ospite") {
    openLoginModal("Accedi come membro tesserato per votare la meta della domenica!");
    return;
  }
  if (votedPollOption) return;
  const opt = state.poll.options.find(o => o.id === optId);
  if (opt) {
    opt.votes++;
    votedPollOption = optId;
    localStorage.setItem("fgb_voted_option", optId);
    postCloudAction("vote_poll", { optionId: optId });
    renderAll();
  }
}

function toggleAttendance(day) {
  if (riderProfile.level === "ospite") {
    openLoginModal("Inserisci il tuo nome/tessera per confermare la presenza nel weekend!");
    return;
  }
  const list = state.attendance[day] || [];
  const idx = list.indexOf(riderProfile.name);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(riderProfile.name);
  state.attendance[day] = list;
  postCloudAction("toggle_attendance", { day, name: riderProfile.name });
  renderPollAndAttendance();
}

function triggerSosGps() {
  if (!navigator.geolocation) {
    window.open(`https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent("🆘 SOS STRADA FGB: Ho bisogno di assistenza!")}`, "_blank");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    pos => {
      const link = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`;
      const msg = `🆘 SOS STRADA FUORI GIRI BIKERS (${riderProfile.name})!
Posizione GPS reale: ${link}`;
      window.open(`https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent(msg)}`, "_blank");
    },
    () => {
      window.open(`https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent("🆘 SOS STRADA FGB (" + riderProfile.name + "): Posizione GPS non rilevata automaticamente, vi invio la posizione qui!")}`, "_blank");
    }
  );
}

// Modale Universale
const modal = document.getElementById("universalModal");
const modalBody = document.getElementById("universalModalContent");
document.getElementById("closeUniversalModal").onclick = () => modal.classList.add("hidden");

function openLoginModal(notice = "") {
  modalBody.innerHTML = `
    <h3>🏍️ Accesso Rider / Ospite</h3>
    ${notice ? `<p style="color:var(--accent); margin:8px 0;">${notice}</p>` : ""}
    <p class="section-desc">Inserisci il tuo nome o codice tessera FGB per personalizzare tutto il Digital Cockpit.</p>
    <form id="riderLoginForm" style="display:flex; flex-direction:column; gap:10px;">
      <input type="text" id="loginNameInput" placeholder="Il tuo Nome o Nickname" value="${riderProfile.name !== 'Ospite' ? riderProfile.name : ''}" required />
      <input type="text" id="loginCodeInput" placeholder="Codice Tessera (es. FGB-001, opzionale)" />
      <button type="submit" class="cta-btn primary">Entra nel Cockpit</button>
    </form>
  `;
  modal.classList.remove("hidden");
  document.getElementById("riderLoginForm").onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById("loginNameInput").value.trim();
    const code = document.getElementById("loginCodeInput").value.trim().toUpperCase();
    const found = state.members.find(m => m.name.toLowerCase() === name.toLowerCase() || (code && m.code === code));
    riderProfile = found
      ? { name: found.name, level: found.level, code: found.code }
      : { name, level: "ospite", code: "FGB-GUEST" };
    localStorage.setItem("fgb_rider_profile", JSON.stringify(riderProfile));
    modal.classList.add("hidden");
    renderAll();
  };
}
document.getElementById("openLoginModalBtn").onclick = () => openLoginModal();

function openSponsorModal() {
  modalBody.innerHTML = `
    <h3>🤝 Richiedi Sponsorizzazione FGB</h3>
    <p class="section-desc">Invia i dati della tua attività direttamente allo staff Fuori Giri Bikers.</p>
    <form id="sponsorReqForm" style="display:flex; flex-direction:column; gap:10px;">
      <input type="text" id="spCompany" placeholder="Nome Azienda / Officina / Brand" required />
      <input type="text" id="spSector" placeholder="Settore (es. Officina, Abbigliamento, Detailing)" required />
      <input type="text" id="spOffer" placeholder="Idea di convenzione per i rider FGB" required />
      <button type="submit" class="cta-btn primary">Invia su WhatsApp Staff</button>
    </form>
  `;
  modal.classList.remove("hidden");
  document.getElementById("sponsorReqForm").onsubmit = (e) => {
    e.preventDefault();
    const msg = `🤝 RICHIESTA PARTNERSHIP FGB
Azienda: ${document.getElementById("spCompany").value}
Settore: ${document.getElementById("spSector").value}
Proposta: ${document.getElementById("spOffer").value}`;
    window.open(`https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent(msg)}`, "_blank");
    modal.classList.add("hidden");
  };
}

function openEventModal(idx) {
  const ev = state.events[idx];
  if (!ev) return;
  modalBody.innerHTML = `
    <span class="mono-muted">${ev.date} · ${ev.location}</span>
    <h3>${ev.title}</h3>
    <p style="margin:12px 0; line-height:1.6;">${ev.summary}</p>
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:8px;">
      ${(ev.photos || []).map(p => `<img src="${p}" style="width:100%; border-radius:10px;" />`).join("")}
    </div>
  `;
  modal.classList.remove("hidden");
}

function openNewsModal(idx) {
  const n = state.news[idx];
  if (!n) return;
  modalBody.innerHTML = `
    <span class="badge-chip">${n.category}</span>
    <h3 style="margin:10px 0;">${n.title}</h3>
    <p style="line-height:1.65; margin-bottom:14px;">${n.body}</p>
    <a href="${n.sourceUrl}" target="_blank" rel="noopener" class="cta-btn primary">Leggi Fonte Ufficiale ↗</a>
  `;
  modal.classList.remove("hidden");
}

function openLightbox(url, caption) {
  modalBody.innerHTML = `
    <img src="${url}" alt="${caption}" style="width:100%; border-radius:12px; margin-bottom:10px;" />
    <p class="mono-muted">${caption}</p>
  `;
  modal.classList.remove("hidden");
}

function openJoinClubModal() {
  modalBody.innerHTML = `
    <h3>📝 Richiedi Tessera Fuori Giri Bikers</h3>
    <form id="joinClubForm" style="display:flex; flex-direction:column; gap:10px; margin-top:10px;">
      <input type="text" id="joinName" placeholder="Nome e Cognome" required />
      <input type="text" id="joinBike" placeholder="Moto posseduta" required />
      <input type="text" id="joinCity" placeholder="Città / Zona" required />
      <button type="submit" class="cta-btn primary">Invia Richiesta Tessera</button>
    </form>
  `;
  modal.classList.remove("hidden");
  document.getElementById("joinClubForm").onsubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById("joinName").value,
      bike: document.getElementById("joinBike").value,
      city: document.getElementById("joinCity").value
    };
    postCloudAction("join_request", payload);
    window.open(`https://wa.me/${state.channels.whatsappStaff}?text=${encodeURIComponent("📝 RICHIESTA TESSERA FGB
Nome: " + payload.name + "
Moto: " + payload.bike + "
Zona: " + payload.city)}`, "_blank");
    modal.classList.add("hidden");
  };
}

// Form Chat, Garage, Proposte, Filtri Mercatino
document.getElementById("liveChatForm").onsubmit = (e) => {
  e.preventDefault();
  const inp = document.getElementById("liveChatInput");
  const text = inp.value.trim();
  if (!text) return;
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  state.chat.push({ author: riderProfile.name, text, time });
  inp.value = "";
  postCloudAction("chat_message", { author: riderProfile.name, text, time });
  renderChatAndGallery();
};

document.getElementById("proposeRouteForm").onsubmit = (e) => {
  e.preventDefault();
  const label = document.getElementById("newRouteName").value.trim();
  const mapsUrl = document.getElementById("newRouteMaps").value.trim();
  if (!label) return;
  state.poll.options.push({ id: "prop-" + Date.now(), label, mapsUrl, votes: 1 });
  postCloudAction("propose_route", { label, mapsUrl });
  e.target.reset();
  renderPollAndAttendance();
};

document.getElementById("garageForm").onsubmit = (e) => {
  e.preventDefault();
  const data = {
    model: document.getElementById("bikeModel").value,
    tires: document.getElementById("bikeTires").value,
    kmNow: document.getElementById("bikeKmNow").value,
    serviceKm: document.getElementById("bikeServiceKm").value,
    insuranceDate: document.getElementById("bikeInsuranceDate").value,
    inspectionDate: document.getElementById("bikeInspectionDate").value
  };
  localStorage.setItem("fgb_garage", JSON.stringify(data));
  document.getElementById("garageSavedStatus").textContent = "Salvato sul dispositivo ✅";
  updateRiderUI();
};

document.querySelectorAll("#marketFilterPills .filter-pill").forEach(pill => {
  pill.onclick = () => {
    document.querySelectorAll("#marketFilterPills .filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    renderSponsorsMarketplaceStore(pill.dataset.cat);
  };
});

// Orologio Live Passaporto
setInterval(() => {
  const el = document.getElementById("passportLiveClock");
  if (el) el.textContent = new Date().toLocaleTimeString("it-IT");
}, 1000);

// Scroll & Tastiera 1-6
window.addEventListener("scroll", updateNeedleFromScroll, { passive: true });
window.addEventListener("resize", updateNeedleFromScroll);
window.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA") return;
  if (e.key >= "1" && e.key <= "6") shiftToGear(Number(e.key));
});

// INIT
buildSemiTachometer();
renderAll();
runBootCheckControl();
syncCloudState();
