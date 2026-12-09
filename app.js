// Fuori Giri Bikers · Digital Cockpit v25.0 — Logica Principale
const STORAGE_KEY = "fgb_cockpit_state_v25";

const VR46_QUOTES = [
  "« Corro in moto perché è la cosa più bella che c'è, non c'è niente di meglio. »",
  "« Il bello della moto è che non ti chiede mai niente, ti dà solo emozioni. »",
  "« Se non hai paura, non sei normale; se hai troppa paura, hai sbagliato sport. »",
  "« Ogni giro è una storia nuova: testa fredda, cuore caldo e gas aperto. »"
];

const SECTORS_META = [
  { gear: 1, code: "1ª", label: "CLUB" },
  { gear: 2, code: "2ª", label: "USCITE" },
  { gear: 3, code: "3ª", label: "STORE" },
  { gear: 4, code: "4ª", label: "PARTNER" },
  { gear: 5, code: "5ª", label: "M. BOX" },
  { gear: 6, code: "6ª", label: "FUORIGIRI" }
];

let state = loadState();
let vr46Timer = null;
let vr46QuoteIdx = 0;

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return deepClone(FGB_CONFIG.defaultState);
    const parsed = JSON.parse(raw);
    return mergeDeep(deepClone(FGB_CONFIG.defaultState), parsed);
  } catch (e) {
    return deepClone(FGB_CONFIG.defaultState);
  }
}

function mergeDeep(target, source) {
  if (!source || typeof source !== "object") return target;
  for (const key of Object.keys(source)) {
    if (Array.isArray(source[key])) {
      target[key] = source[key];
    } else if (source[key] && typeof source[key] === "object") {
      if (!target[key] || typeof target[key] !== "object") target[key] = {};
      mergeDeep(target[key], source[key]);
    } else if (source[key] !== undefined) {
      target[key] = source[key];
    }
  }
  return target;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg) {
  const el = document.getElementById("fgbToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

// Mappe Motore & VR46
function setMapMode(map) {
  state.mappaMotore = map;
  document.body.setAttribute("data-map", map);
  document.querySelectorAll(".map-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.map === map);
  });
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const colorMap = { ROAD: "#00e5ff", SPORT: "#ff7a00", RACE: "#ff2a2a", "46": "#dfff00" };
  if (themeMeta) themeMeta.setAttribute("content", colorMap[map] || "#00e5ff");

  clearInterval(vr46Timer);
  if (map === "46") {
    updateVr46Quote();
    vr46Timer = setInterval(updateVr46Quote, 5500);
  }
  saveState();
  renderTachometerGauge();
}

function updateVr46Quote() {
  const qEl = document.getElementById("vr46QuoteText");
  if (!qEl) return;
  qEl.textContent = VR46_QUOTES[vr46QuoteIdx % VR46_QUOTES.length];
  vr46QuoteIdx++;
}

// Navigazione Esclusiva tramite i 6 Spicchi del Contagiri
function selectGearPage(gearNum) {
  const gear = Math.max(1, Math.min(6, Number(gearNum) || 1));
  state.activePage = gear;
  saveState();

  document.querySelectorAll(".page-view").forEach((sec) => {
    sec.classList.toggle("active", Number(sec.dataset.page) === gear);
  });

  document.querySelectorAll(".sector-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.gear) === gear);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
  renderAll();
  triggerPageEntryNeedle(gear);
}

// Check-control all'avvio + avanzamento progressivo nello spicchio durante lo scroll
let needleSweepActive = false;

function runStartupCheckControl() {
  needleSweepActive = true;
  const needle = document.getElementById("tachNeedle");
  const leds = Array.from(document.querySelectorAll(".led-pip"));
  let step = 0;
  const totalSteps = 18;
  const interval = setInterval(() => {
    step++;
    const ratio = step <= 10 ? step / 10 : Math.max(0.08, 1 - (step - 10) / 8);
    const angle = -115 + ratio * 230;
    if (needle) needle.setAttribute("transform", `rotate(${angle} 220 104)`);

    const litCount = Math.round(ratio * leds.length);
    leds.forEach((led, idx) => {
      led.className = "led-pip";
      if (idx < litCount) {
        if (idx >= leds.length - 2) led.classList.add("lit-redline");
        else if (idx >= leds.length - 4) led.classList.add("lit-warn");
        else led.classList.add("lit-ok");
      }
    });

    if (step >= totalSteps) {
      clearInterval(interval);
      needleSweepActive = false;
      updateProgressiveNeedleAndLeds();
    }
  }, 36);
}

function triggerPageEntryNeedle(gear) {
  needleSweepActive = true;
  const startAngle = -115 + ((gear - 1) / 6) * 230;
  const needle = document.getElementById("tachNeedle");
  if (needle) needle.setAttribute("transform", `rotate(${startAngle} 220 104)`);
  setTimeout(() => {
    needleSweepActive = false;
    updateProgressiveNeedleAndLeds();
  }, 180);
}

function updateProgressiveNeedleAndLeds() {
  if (needleSweepActive) return;
  const gear = state.activePage || 1;
  const sectorSpan = 230 / 6; // ~38.33 deg per spicchio
  const sectorStart = -115 + (gear - 1) * sectorSpan;
  const sectorMax = sectorStart + sectorSpan * 0.88;

  const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const scrollRatio = docHeight > 10 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0.15;

  const angle = gear === 6
    ? Math.min(115, sectorStart + scrollRatio * (115 - sectorStart))
    : sectorStart + scrollRatio * (sectorMax - sectorStart);

  const needle = document.getElementById("tachNeedle");
  if (needle) {
    needle.setAttribute("transform", `rotate(${angle.toFixed(1)} 220 104)`);
  }

  // Shift lights reattivi all'avanzamento nello spicchio e alla 6a marcia
  const leds = Array.from(document.querySelectorAll(".led-pip"));
  const progressNorm = (angle + 115) / 230;
  const activeCount = gear === 6 ? leds.length : Math.max(1, Math.round(progressNorm * leds.length));

  leds.forEach((led, idx) => {
    led.className = "led-pip";
    if (idx < activeCount) {
      if (gear === 6 || idx >= leds.length - 2) led.classList.add("lit-redline");
      else if (idx >= leds.length - 4) led.classList.add("lit-warn");
      else led.classList.add("lit-ok");
    }
  });

  // Contamarce isolato: mostra SOLO il numero della marcia (1..6)
  const gearDisplay = document.getElementById("isolatedGearNumber");
  if (gearDisplay) gearDisplay.textContent = String(gear);

  const hudShell = document.getElementById("hudShell");
  if (hudShell) hudShell.classList.toggle("redline-6th", gear === 6);
}

function renderTachometerGauge() {
  const sectorsContainer = document.getElementById("sectorsRow");
  if (sectorsContainer && !sectorsContainer.dataset.built) {
    sectorsContainer.dataset.built = "1";
    sectorsContainer.innerHTML = SECTORS_META.map((s) => `
      <button type="button" class="sector-btn ${state.activePage === s.gear ? "active" : ""}" data-gear="${s.gear}" onclick="selectGearPage(${s.gear})">
        <span class="sector-num">${s.code}</span>
        <span class="sector-label">${s.label}</span>
      </button>
    `).join("");
  }
  updateProgressiveNeedleAndLeds();
}

// Personalizzazione dinamica rider
function getRiderDisplayName() {
  const r = state.rider || {};
  return (r.nickname && r.nickname.trim()) || (r.nome && r.nome.trim()) || "Rider Ospite";
}

function renderAll() {
  document.body.setAttribute("data-map", state.mappaMotore || "ROAD");
  document.querySelectorAll(".map-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.map === (state.mappaMotore || "ROAD"));
  });

  renderTachometerGauge();
  renderPage1Club();
  renderPage2Uscite();
  renderPage3StoreMercatino();
  renderPage4Partner();
  renderPage5MyBox();
  renderPage6Vault();
}

// SPICCHIO 1: CLUB
function renderPage1Club() {
  const name = getRiderDisplayName();
  const lvl = state.rider?.livello || "Ospite";

  const greetEl = document.getElementById("heroRiderName");
  if (greetEl) greetEl.textContent = name;

  const lvlBadge = document.getElementById("heroLevelBadge");
  if (lvlBadge) lvlBadge.textContent = `Livello: ${lvl}`;

  // Banner promemoria ospiti / non loggati
  const guestBanner = document.getElementById("guestReminderBanner");
  if (guestBanner) {
    const isGuestOrPending = !state.rider?.nome || lvl === "Ospite" || state.rider?.statoAccount !== "approvato";
    guestBanner.style.display = isGuestOrPending ? "flex" : "none";
  }

  // Banner notifica fotografo su passo nuovo
  const photoBanner = document.getElementById("newPassPhotoBanner");
  const notif = state.sondaggio?.notificaFotografoPasso;
  if (photoBanner) {
    if (notif && !notif.letto) {
      photoBanner.style.display = "flex";
      document.getElementById("newPassPhotoText").textContent =
        `Radar Fotografi: ${notif.fotografo} ha segnalato il passo "${notif.meta}" (${notif.curva || "Spot"} · ${notif.orario || "Oggi"}) — aggiunto automaticamente al sondaggio!`;
    } else {
      photoBanner.style.display = "none";
    }
  }

  // Numeri reali del club
  const st = state.clubStats || {};
  const statsGrid = document.getElementById("clubStatsGrid");
  if (statsGrid) {
    const items = [
      { label: "Anno Fondazione", val: st.annoFondazione || "2024" },
      { label: "Eventi & Raduni", val: st.eventiRaduni ?? 0 },
      { label: "Rider Attivi", val: st.riderAttivi ?? 0 },
      { label: "Partner Ufficiali", val: st.partnerUfficiali ?? state.partner.length },
      { label: "Km Percorsi Insieme", val: st.kmPercorsi ?? 0 }
    ];
    statsGrid.innerHTML = items.map((i) => `
      <div class="stat-tile">
        <div class="stat-val">${i.val}</div>
        <div class="stat-lbl">${i.label}</div>
      </div>
    `).join("");
  }

  // Albo d'Oro
  const alboEl = document.getElementById("alboOroList");
  if (alboEl) {
    alboEl.innerHTML = (state.alboOro || []).map((ev, idx) => `
      <div class="mini-card">
        <div>
          <span class="chip">${ev.badge || "ALBO D'ORO"}</span>
          <h3 style="margin:10px 0 4px; font-family:'Chakra Petch',sans-serif;">${ev.titolo}</h3>
          <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:8px;">${ev.data || ""} · ${ev.luogo || ""}</div>
          <p style="margin:0; font-size:0.88rem; color:var(--text-muted); line-height:1.45;">${ev.descrizioneBreve || ""}</p>
        </div>
        <div style="margin-top:12px;">
          <button type="button" class="btn btn-primary btn-sm" onclick="openAlboModal(${idx})">Apri Racconto & Galleria (${(ev.foto || []).length} foto)</button>
        </div>
      </div>
    `).join("");
  }

  // Top 3 News Motorsport (lettura diretta interna, mai siti esterni)
  const newsEl = document.getElementById("top3NewsGrid");
  if (newsEl) {
    newsEl.innerHTML = (state.newsMotorsport || []).slice(0, 3).map((n, idx) => `
      <div class="mini-card">
        <div>
          <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
            <span class="chip">${n.categoria || "MOTORSPORT"}</span>
            <span style="font-size:0.72rem; color:var(--text-muted);">${n.aggiornamento || "12h"}</span>
          </div>
          <h3 style="margin:10px 0 6px; font-family:'Chakra Petch',sans-serif; font-size:1rem;">${n.titolo}</h3>
          <p style="margin:0; font-size:0.85rem; color:var(--text-muted); line-height:1.45;">${n.sommario || ""}</p>
        </div>
        <div style="margin-top:12px;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="openNewsModal(${idx})">Leggi qui (${n.letturaMin || "3 min"})</button>
        </div>
      </div>
    `).join("");
  }
}

function markNewPassRead() {
  if (state.sondaggio?.notificaFotografoPasso) {
    state.sondaggio.notificaFotografoPasso.letto = true;
    saveState();
    renderPage1Club();
  }
}

function openAlboModal(idx) {
  const ev = (state.alboOro || [])[idx];
  if (!ev) return;
  const galleryHtml = (ev.foto && ev.foto.length)
    ? `<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; margin-top:14px;">
        ${ev.foto.map((src) => `<img src="${src}" alt="${ev.titolo}" style="width:100%; height:135px; object-fit:cover; border-radius:12px; cursor:pointer; border:1px solid var(--glass-border);" onclick="openLightbox('${src}')">`).join("")}
       </div>`
    : `<p style="font-size:0.82rem; color:var(--warn); margin-top:12px;">Nessuna foto caricata ancora per questo evento (aggiungibile da Admin).</p>`;

  openModal(`
    <div class="section-head">
      <h3 class="section-title">${ev.titolo}</h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal()">Chiudi ✕</button>
    </div>
    <div style="font-size:0.8rem; color:var(--map-color); margin-bottom:10px;">${ev.data} · ${ev.luogo}</div>
    <p style="line-height:1.6; color:var(--text-main); white-space:pre-line;">${ev.raccontoCompleto}</p>
    ${galleryHtml}
  `);
}

function openNewsModal(idx) {
  const n = (state.newsMotorsport || [])[idx];
  if (!n) return;
  openModal(`
    <div class="section-head">
      <span class="chip">${n.categoria} · ${n.aggiornamento}</span>
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal()">Chiudi ✕</button>
    </div>
    <h3 style="font-family:'Chakra Petch',sans-serif; font-size:1.25rem; margin:6px 0 12px;">${n.titolo}</h3>
    <p style="line-height:1.65; color:var(--text-main); white-space:pre-line;">${n.corpo}</p>
  `);
}

function openLightbox(src) {
  openModal(`
    <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
      <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal()">Chiudi ✕</button>
    </div>
    <img src="${src}" style="width:100%; max-height:70vh; object-fit:contain; border-radius:12px;">
  `);
}

function submitPartnerRequest(e) {
  e.preventDefault();
  const azienda = document.getElementById("partnerAzienda").value.trim();
  const referente = document.getElementById("partnerReferente").value.trim();
  const contatto = document.getElementById("partnerContatto").value.trim();
  const proposta = document.getElementById("partnerProposta").value.trim();
  const msg = encodeURIComponent(
    `Ciao Staff Fuori Giri Bikers, richiesta partnership ufficiale:
• Attività: ${azienda}
• Referente: ${referente}
• Contatto: ${contatto}
• Proposta: ${proposta}`
  );
  window.open(`https://wa.me/${FGB_CONFIG.contacts.phoneIntl}?text=${msg}`, "_blank", "noopener");
  showToast("Richiesta partnership pronta su WhatsApp!");
}

// SPICCHIO 2: USCITE, SONDAGGIO, RADAR FOTOGRAFI, PRESENZE, METEO
function renderPage2Uscite() {
  const poll = state.sondaggio || { domanda: "", opzioni: [] };
  const qEl = document.getElementById("pollQuestionTitle");
  if (qEl) qEl.textContent = poll.domanda || "Sondaggio Uscita Domenicale";

  const totalVotes = (poll.opzioni || []).reduce((acc, o) => acc + (Number(o.voti) || 0), 0);
  const optsEl = document.getElementById("pollOptionsList");
  if (optsEl) {
    optsEl.innerHTML = (poll.opzioni || []).map((opt) => {
      const v = Number(opt.voti) || 0;
      const pct = totalVotes > 0 ? Math.round((v / totalVotes) * 100) : 0;
      const isVoted = poll.votoUtenteId === opt.id;
      const matchPhotog = (state.fotografiRadar || []).find(
        (f) => f.attivo !== false && f.meta && opt.titolo.toLowerCase().includes(f.meta.toLowerCase())
      );

      return `
        <div class="poll-option ${isVoted ? "voted" : ""}" onclick="votePollOption('${opt.id}')">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <div>
              <strong>${opt.titolo}</strong>
              <span style="font-size:0.78rem; color:var(--text-muted); margin-left:6px;">${opt.zona || ""}</span>
            </div>
            <span class="chip">${v} voti · ${pct}%</span>
          </div>
          <div class="poll-bar-track">
            <div class="poll-bar-fill" style="width:${pct}%"></div>
          </div>
          ${matchPhotog ? `
            <div class="photographer-badge">
              📸 Fotografo verificato: ${matchPhotog.nome} · ${matchPhotog.curva || "Curve"} (${matchPhotog.orario || "Mattina"})
            </div>
          ` : ""}
        </div>
      `;
    }).join("");
  }

  // Radar Fotografi lista
  const photogEl = document.getElementById("photographersRadarList");
  if (photogEl) {
    const list = (state.fotografiRadar || []).filter((f) => f.attivo !== false);
    photogEl.innerHTML = list.length
      ? list.map((f) => `
          <div class="mini-card">
            <div>
              <span class="chip chip-ok">FOTOGRAFO VERIFICATO</span>
              <h4 style="margin:8px 0 4px; font-family:'Chakra Petch',sans-serif;">${f.nome}</h4>
              <div style="font-size:0.84rem; color:var(--text-muted);">Meta: <strong>${f.meta}</strong> · Spot: ${f.curva || "N/D"}</div>
              <div style="font-size:0.8rem; color:var(--map-color); margin-top:4px;">Fascia oraria: ${f.orario || "Da confermare"}</div>
            </div>
          </div>
        `).join("")
      : `<p style="color:var(--text-muted); font-size:0.88rem;">Nessun fotografo attivo al momento (inseribile da Admin).</p>`;
  }

  // Tabellone Presenze Weekend
  const attEl = document.getElementById("weekendAttendanceGrid");
  if (attEl) {
    const days = ["Venerdi", "Sabato", "Domenica"];
    const riderName = getRiderDisplayName();
    attEl.innerHTML = days.map((d) => {
      const list = (state.presenzeWeekend && state.presenzeWeekend[d]) || [];
      const joined = list.includes(riderName);
      return `
        <div class="mini-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-family:'Chakra Petch',sans-serif; font-size:1rem;">${d}</strong>
              <span class="chip">${list.length} rider</span>
            </div>
            <div style="margin-top:8px; font-size:0.84rem; color:var(--text-muted);">
              ${list.length ? list.join(", ") : "Nessuna presenza confermata ancora."}
            </div>
          </div>
          <div style="margin-top:12px;">
            <button type="button" class="btn ${joined ? "btn-primary" : "btn-ghost"} btn-sm" onclick="toggleWeekendPresence('${d}')">
              ${joined ? "✓ Confermato" : "Conferma presenza"}
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Meteo & Puntelli Ufficiali
  const meteoEl = document.getElementById("meteoPuntelliGrid");
  if (meteoEl) {
    meteoEl.innerHTML = (state.meteoPuntelli || []).map((p) => {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.puntello + " punto ritrovo")}`;
      return `
        <div class="mini-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <strong style="font-family:'Chakra Petch',sans-serif;">${p.puntello}</strong>
              <span class="chip">${p.orario}</span>
            </div>
            <div style="font-size:0.78rem; color:var(--map-color); margin-top:4px;">${p.ruolo}</div>
            <div style="font-size:0.86rem; margin-top:6px;">${p.meteo}</div>
            <p style="font-size:0.8rem; color:var(--text-muted); margin:6px 0 0;">${p.note}</p>
          </div>
          <div style="margin-top:10px;">
            <a class="btn btn-ghost btn-sm" href="${mapsUrl}" target="_blank" rel="noopener">Navigatore Maps</a>
          </div>
        </div>
      `;
    }).join("");
  }

  // Itinerari Community
  const itinEl = document.getElementById("itinerariList");
  if (itinEl) {
    itinEl.innerHTML = (state.itinerariProposti || []).map((it) => `
      <div class="mini-card">
        <strong>${it.titolo}</strong>
        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">
          ${it.difficolta} · ${it.km} · Proposto da ${it.autore}
        </div>
      </div>
    `).join("");
  }
}

function votePollOption(optId) {
  const poll = state.sondaggio;
  if (!poll || !Array.isArray(poll.opzioni)) return;
  if (poll.votoUtenteId === optId) {
    showToast("Hai gia votato questa meta.");
    return;
  }
  if (poll.votoUtenteId) {
    const prev = poll.opzioni.find((o) => o.id === poll.votoUtenteId);
    if (prev && prev.voti > 0) prev.voti--;
  }
  const target = poll.opzioni.find((o) => o.id === optId);
  if (target) {
    target.voti = (Number(target.voti) || 0) + 1;
    poll.votoUtenteId = optId;
  }
  saveState();
  renderPage2Uscite();
  showToast(`Voto registrato per ${target ? target.titolo : "la meta"}!`);
}

function toggleWeekendPresence(day) {
  const riderName = getRiderDisplayName();
  if (!state.presenzeWeekend[day]) state.presenzeWeekend[day] = [];
  const idx = state.presenzeWeekend[day].indexOf(riderName);
  if (idx >= 0) {
    state.presenzeWeekend[day].splice(idx, 1);
    showToast(`Presenza rimossa per ${day}.`);
  } else {
    state.presenzeWeekend[day].push(riderName);
    showToast(`Presenza confermata per ${day}!`);
  }
  saveState();
  renderPage2Uscite();
}

function addCommunityItinerary(e) {
  e.preventDefault();
  const titolo = document.getElementById("itinTitolo").value.trim();
  const km = document.getElementById("itinKm").value.trim() || "N/D";
  const difficolta = document.getElementById("itinDiff").value;
  if (!titolo) return;
  state.itinerariProposti.unshift({
    titolo,
    km,
    difficolta,
    autore: getRiderDisplayName()
  });
  saveState();
  e.target.reset();
  renderPage2Uscite();
  showToast("Itinerario aggiunto alla community!");
}

// SPICCHIO 3: STORE UFFICIALE & MERCATINO MODERATO
function renderPage3StoreMercatino() {
  const storeEl = document.getElementById("officialStoreGrid");
  if (storeEl) {
    storeEl.innerHTML = (state.storeArticoli || []).map((art) => {
      const sizes = art.taglie || ["S", "M", "L", "XL", "XXL"];
      const imgHtml = art.foto
        ? `<img src="${art.foto}" alt="${art.nome}" style="width:100%; height:170px; object-fit:cover; border-radius:12px; margin-bottom:10px;">`
        : `<div style="height:120px; border-radius:12px; background:rgba(255,255,255,0.04); border:1px dashed rgba(255,255,255,0.16); display:grid; place-items:center; color:var(--text-muted); font-size:0.82rem; margin-bottom:10px;">Foto articolo caricabile da Admin</div>`;

      return `
        <div class="mini-card">
          <div>
            ${imgHtml}
            <span class="chip">${art.categoria || "STORE FGB"}</span>
            <h3 style="margin:8px 0 4px; font-family:'Chakra Petch',sans-serif;">${art.nome}</h3>
            <div style="font-family:'Orbitron',sans-serif; font-size:1.25rem; font-weight:800; color:var(--map-color);">${art.prezzo}€</div>
            <p style="font-size:0.84rem; color:var(--text-muted); margin:8px 0;">${art.descrizione || ""}</p>
            <div class="field" style="margin-top:8px;">
              <label>Seleziona Taglia</label>
              <select id="size-${art.id}">
                ${sizes.map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
          </div>
          <div style="margin-top:12px;">
            <button type="button" class="btn btn-primary" style="width:100%;" onclick="prenotaArticoloWhatsApp('${art.id}')">
              Prenota su WhatsApp (${art.prezzo}€)
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  const catFilter = document.getElementById("mercatinoFilter")?.value || "Tutti";
  const listEl = document.getElementById("mercatinoApprovedList");
  if (listEl) {
    const approved = (state.mercatinoAnnunci || []).filter(
      (a) => a.stato === "approvato" && (catFilter === "Tutti" || a.categoria === catFilter)
    );
    listEl.innerHTML = approved.length
      ? approved.map((a) => `
          <div class="mini-card">
            <div>
              ${a.foto ? `<img src="${a.foto}" alt="${a.titolo}" style="width:100%; height:145px; object-fit:cover; border-radius:12px; margin-bottom:10px;">` : ""}
              <span class="chip">${a.categoria}</span>
              <h4 style="margin:8px 0 4px; font-family:'Chakra Petch',sans-serif;">${a.titolo}</h4>
              <div style="font-family:'Orbitron',sans-serif; font-weight:800; color:var(--map-color);">${a.prezzo}€</div>
              <p style="font-size:0.84rem; color:var(--text-muted); margin:6px 0;">${a.descrizione}</p>
              <div style="font-size:0.76rem; color:var(--text-muted);">Venditore: ${a.venditore || "Rider"} · ${a.contatto || ""}</div>
            </div>
          </div>
        `).join("")
      : `<p style="color:var(--text-muted); font-size:0.88rem;">Nessun annuncio approvato in questa categoria. Gli annunci inviati passano prima dall'approvazione Admin.</p>`;
  }
}

function prenotaArticoloWhatsApp(artId) {
  const art = (state.storeArticoli || []).find((x) => x.id === artId);
  if (!art) return;
  const taglia = document.getElementById(`size-${art.id}`)?.value || "L";
  const txt = encodeURIComponent(
    `Ciao Staff Fuori Giri Bikers, vorrei prenotare:
• Articolo: ${art.nome}
• Taglia: ${taglia}
• Prezzo: ${art.prezzo}€
• Rider: ${getRiderDisplayName()}`
  );
  window.open(`https://wa.me/${FGB_CONFIG.contacts.phoneIntl}?text=${txt}`, "_blank", "noopener");
}

// Compressione foto su <canvas> per Mercatino
function compressImageFile(file, maxWidth = 800, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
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
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function submitMercatinoAd(e) {
  e.preventDefault();
  const titolo = document.getElementById("mercTitolo").value.trim();
  const categoria = document.getElementById("mercCategoria").value;
  const prezzo = document.getElementById("mercPrezzo").value.trim();
  const contatto = document.getElementById("mercContatto").value.trim();
  const descrizione = document.getElementById("mercDescrizione").value.trim();
  const fileInput = document.getElementById("mercFoto");

  let fotoData = "";
  if (fileInput && fileInput.files && fileInput.files[0]) {
    try {
      fotoData = await compressImageFile(fileInput.files[0]);
    } catch (_) {
      fotoData = "";
    }
  }

  const ad = {
    id: "ad-" + Date.now(),
    titolo,
    categoria,
    prezzo,
    contatto,
    descrizione,
    foto: fotoData,
    venditore: getRiderDisplayName(),
    stato: "in_attesa", // mai visibile al pubblico prima dell'approvazione su admin.html
    data: new Date().toLocaleDateString("it-IT")
  };

  state.mercatinoInAttesa.unshift(ad);
  saveState();
  e.target.reset();
  showToast("Annuncio inviato in moderazione Admin! Sara visibile dopo l'approvazione.");
}

// SPICCHIO 4: PARTNER UFFICIALI & SCONTI PER LIVELLO
function renderPage4Partner() {
  const userLevel = state.rider?.livello || "Ospite";
  const lvlLabelEl = document.getElementById("partnerCurrentLevelChip");
  if (lvlLabelEl) lvlLabelEl.textContent = `Il tuo livello attuale: ${userLevel}`;

  const gridEl = document.getElementById("partnersGrid");
  if (!gridEl) return;

  gridEl.innerHTML = (state.partner || []).map((p) => {
    const v = p.vantaggi || {};
    const activeBenefit = (v[userLevel] || "").trim() || "Parametro da configurare nell'Admin per il livello " + userLevel;
    const fuorigiriBenefit = (v["FUORIGIRI"] || "").trim() || "Privilegio massimo FUORIGIRI configurabile da Admin";
    const showUnlockBox = userLevel !== "FUORIGIRI";

    return `
      <div class="mini-card">
        <div>
          <span class="chip">${p.categoria || "PARTNER UFFICIALE"}</span>
          <h3 style="margin:10px 0 4px; font-family:'Chakra Petch',sans-serif;">${p.nome}</h3>
          <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:8px;">${p.citta || ""}</div>
          <p style="font-size:0.85rem; color:var(--text-muted); margin:0 0 12px;">${p.descrizione || ""}</p>

          <div class="benefit-active-box">
            <div class="benefit-active-title">Vantaggio attivo per livello ${userLevel}</div>
            <div style="font-size:0.9rem; font-weight:600;">${activeBenefit}</div>
          </div>

          ${showUnlockBox ? `
            <div class="benefit-unlock-box">
              <strong style="color:#f5c451;">Cosa sbloccheresti con il livello massimo FUORIGIRI:</strong><br>
              <span>${fuorigiriBenefit}</span>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }).join("");
}

// SPICCHIO 5: IL MIO BOX (PASSAPORTO, GARAGE MOTO, REGOLAMENTO, TESSERA)
function renderPage5MyBox() {
  const rider = state.rider || {};
  const lvl = rider.livello || "Ospite";
  const cardEl = document.getElementById("digitalPassportCard");
  if (cardEl) {
    cardEl.className = "passport-card " + (
      lvl === "FUORIGIRI" ? "passport-fuorigiri" :
      lvl === "Platino" ? "passport-platino" : "passport-ospite"
    );
    const partnerSelect = document.getElementById("passportPartnerSelect");
    const chosenId = partnerSelect ? partnerSelect.value : (state.partner[0]?.id || "");
    const partnerObj = (state.partner || []).find((p) => p.id === chosenId) || state.partner[0];
    const vantaggioInCassa = partnerObj
      ? ((partnerObj.vantaggi && partnerObj.vantaggi[lvl]) || "").trim() || "Vantaggio da impostare in Admin"
      : "Seleziona partner";

    cardEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-family:'Orbitron',sans-serif; font-size:0.75rem; letter-spacing:0.1em; opacity:0.85;">FUORI GIRI BIKERS · PASSAPORTO DIGITALE</span>
        <span class="chip">${lvl.toUpperCase()}</span>
      </div>
      <div style="margin-top:16px; font-family:'Chakra Petch',sans-serif; font-size:1.45rem; font-weight:700;">
        ${getRiderDisplayName()}
      </div>
      <div style="font-size:0.84rem; opacity:0.85; margin-top:2px;">
        Stato account: ${rider.statoAccount || "ospite"} · Moto: ${state.boxMoto?.modello || "N/D"}
      </div>
      <div style="margin-top:16px; padding:12px 14px; border-radius:14px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.18);">
        <div style="font-size:0.74rem; text-transform:uppercase; letter-spacing:0.05em; opacity:0.8;">
          Verifica in cassa · ${partnerObj ? partnerObj.nome : "Partner"}
        </div>
        <div style="font-size:0.98rem; font-weight:700; margin-top:4px; color:#ffffff;">
          ${vantaggioInCassa}
        </div>
      </div>
    `;
  }

  // Popola tendina partner passaporto
  const sel = document.getElementById("passportPartnerSelect");
  if (sel && sel.options.length !== (state.partner || []).length) {
    sel.innerHTML = (state.partner || []).map((p) => `<option value="${p.id}">${p.nome}</option>`).join("");
  }

  // Box Moto & Scadenze
  const b = state.boxMoto || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v ?? ""; };
  setVal("boxModello", b.modello);
  setVal("boxGomme", b.gomme);
  setVal("boxPressAnt", b.pressioneAnt);
  setVal("boxPressPost", b.pressionePost);
  setVal("boxKm", b.kmAttuali);
  setVal("boxAssicurazione", b.scadenzaAssicurazione);
  setVal("boxRevisione", b.scadenzaRevisione);

  const alertsEl = document.getElementById("scadenzeAlerts");
  if (alertsEl) {
    const alerts = [];
    const today = new Date();
    const checkDate = (iso, label) => {
      if (!iso) {
        alerts.push(`<div class="chip chip-warn">Scadenza ${label} non impostata</div>`);
        return;
      }
      const d = new Date(iso);
      const diffDays = Math.ceil((d - today) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) alerts.push(`<div class="chip" style="color:#ff4757;border-color:#ff4757;">${label} SCADUTA (${iso})</div>`);
      else if (diffDays <= 20) alerts.push(`<div class="chip chip-warn">${label} in scadenza tra ${diffDays} gg (${iso})</div>`);
      else alerts.push(`<div class="chip chip-ok">${label} valida fino al ${iso}</div>`);
    };
    checkDate(b.scadenzaAssicurazione, "Assicurazione");
    checkDate(b.scadenzaRevisione, "Revisione");
    alertsEl.innerHTML = alerts.join("");
  }

  // Checklist Pre-Ride
  const chkContainer = document.getElementById("preRideChecklist");
  if (chkContainer) {
    const items = [
      { key: "gomme", label: "Pressioni pneumatici a freddo e battistrada" },
      { key: "freni", label: "Corsa leva freno, livello olio e pastiglie" },
      { key: "catena", label: "Tensione e lubrificazione catena trasmissione" },
      { key: "luciFrecce", label: "Fari, stop, frecce e clacson funzionanti" },
      { key: "documenti", label: "Patente, libretto, assicurazione e telefono carico" }
    ];
    const chkState = b.checklist || {};
    chkContainer.innerHTML = items.map((it) => `
      <label style="display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:10px; background:rgba(255,255,255,0.03); margin-bottom:6px; cursor:pointer;">
        <input type="checkbox" style="width:auto;" ${chkState[it.key] ? "checked" : ""} onchange="togglePreRideItem('${it.key}', this.checked)">
        <span style="font-size:0.88rem;">${it.label}</span>
      </label>
    `).join("");
  }

  // Regolamento
  const regEl = document.getElementById("regolamentoList");
  if (regEl) {
    regEl.innerHTML = (state.regolamentoClub || []).map((r, i) => `
      <li style="margin-bottom:8px; color:var(--text-muted); font-size:0.88rem; line-height:1.45;">
        <strong style="color:var(--map-color);">0${i + 1}.</strong> ${r}
      </li>
    `).join("");
  }
}

function saveBoxMoto(e) {
  e.preventDefault();
  state.boxMoto = {
    ...(state.boxMoto || {}),
    modello: document.getElementById("boxModello").value.trim(),
    gomme: document.getElementById("boxGomme").value.trim(),
    pressioneAnt: document.getElementById("boxPressAnt").value.trim(),
    pressionePost: document.getElementById("boxPressPost").value.trim(),
    kmAttuali: Number(document.getElementById("boxKm").value) || 0,
    scadenzaAssicurazione: document.getElementById("boxAssicurazione").value,
    scadenzaRevisione: document.getElementById("boxRevisione").value
  };
  saveState();
  renderPage5MyBox();
  showToast("Dati garage e scadenze salvati!");
}

function togglePreRideItem(key, checked) {
  if (!state.boxMoto.checklist) state.boxMoto.checklist = {};
  state.boxMoto.checklist[key] = checked;
  saveState();
}

function submitMembershipRequest(e) {
  e.preventDefault();
  const nome = document.getElementById("tessNome").value.trim();
  const nickname = document.getElementById("tessNick").value.trim();
  const livelloRichiesto = document.getElementById("tessLivello").value;
  const telefono = document.getElementById("tessTel").value.trim();
  const note = document.getElementById("tessNote").value.trim();

  const req = {
    id: "req-" + Date.now(),
    nome,
    nickname,
    livelloRichiesto,
    telefono,
    note,
    data: new Date().toLocaleDateString("it-IT"),
    stato: "in_attesa"
  };

  state.richiesteTessera.unshift(req);
  state.rider.nome = nome;
  state.rider.nickname = nickname || nome;
  state.rider.statoAccount = "in_attesa";
  state.rider.richiestaInviata = true;
  saveState();

  const msg = encodeURIComponent(
    `Richiesta Tessera / Livello FGB:
• Nome: ${nome} (${nickname || "-"})
• Livello richiesto: ${livelloRichiesto}
• Telefono: ${telefono}
• Note: ${note}`
  );
  window.open(`https://wa.me/${FGB_CONFIG.contacts.phoneIntl}?text=${msg}`, "_blank", "noopener");
  renderAll();
  showToast("Richiesta inviata! Attende approvazione ufficiale dell'Admin.");
}

// SPICCHIO 6: VAULT ESCLUSIVO FUORIGIRI
function renderPage6Vault() {
  const lvl = state.rider?.livello || "Ospite";
  const isFuorigiri = lvl === "FUORIGIRI";
  const vaultCard = document.getElementById("vaultMainCard");
  if (!vaultCard) return;

  vaultCard.className = "glass-card " + (isFuorigiri ? "vault-unlocked" : "vault-locked");

  const privileges = [
    "Accesso prioritario a raduni speciali, uscite riservate e iniziative del club",
    "Trattamento massimo dedicato sui partner convenzionati del circuito",
    "Badge esclusivo FUORIGIRI in livrea Rosso Rubino & Oro nel cockpit e nel passaporto",
    "Priorita sulle edizioni limitate e sulle comunicazioni interne del club"
  ];

  const listHtml = privileges.map((p) => isFuorigiri
    ? `<div style="display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:12px; background:rgba(245,196,81,0.1); border:1px solid rgba(245,196,81,0.35); margin-bottom:8px;">
         <span style="color:#ffd700; font-weight:900;">★</span>
         <span>${p}</span>
       </div>`
    : `<div class="locked-item">
         <span class="lock-cross">✖</span>
         <span>${p}</span>
       </div>`
  ).join("");

  vaultCard.innerHTML = `
    <div class="section-head">
      <h2 class="section-title" style="color:${isFuorigiri ? "#ffd700" : "#cbd5e1"};">
        ${isFuorigiri ? "FUORIGIRI VAULT · LIVELLO MASSIMO SBLOCCATO" : "FUORIGIRI VAULT · ACCESSO RISERVATO"}
      </h2>
      <span class="chip">${isFuorigiri ? "ELITE ATTIVO" : "BLOCCATO · " + lvl}</span>
    </div>
    <p style="color:${isFuorigiri ? "#fff3cc" : "#9aa3b2"}; margin-bottom:14px;">
      ${isFuorigiri
        ? "Benvenuto nell'area esclusiva Rosso Rubino & Oro riservata ai rider con livello massimo FUORIGIRI verificato."
        : "Questa sezione e riservata al livello massimo FUORIGIRI. Con il tuo livello attuale (" + lvl + ") i privilegi risultano bloccati (✖)."}
    </p>
    ${listHtml}
    ${!isFuorigiri ? `
      <div style="margin-top:14px;">
        <button type="button" class="btn btn-primary" onclick="selectGearPage(5)">Richiedi Upgrade nel Mio Box</button>
      </div>
    ` : ""}
  `;
}

// Pulsante Rapido "+" -> "X" & SOS Strada GPS
function toggleQuickFab() {
  const menu = document.getElementById("fabMenu");
  const btn = document.getElementById("fabMainBtn");
  const isOpen = menu.classList.toggle("open");
  btn.classList.toggle("is-open", isOpen);
  btn.setAttribute("aria-expanded", String(isOpen));
}

function sendSosGpsWhatsApp() {
  showToast("Rilevamento coordinate GPS in corso...");
  const sendWithCoords = (coordsText) => {
    const rider = getRiderDisplayName();
    const moto = state.boxMoto?.modello || "Moto";
    const text = encodeURIComponent(
      `🆘 SOS STRADA FUORI GIRI BIKERS
• Rider: ${rider}
• Moto: ${moto}
• Posizione: ${coordsText}`
    );
    window.open(`https://wa.me/${FGB_CONFIG.contacts.phoneIntl}?text=${text}`, "_blank", "noopener");
  };

  if (!navigator.geolocation) {
    sendWithCoords("GPS non supportato dal dispositivo - inviare posizione manuale");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lon = pos.coords.longitude.toFixed(6);
      const mapsLink = `https://www.google.com/maps?q=${lat},${lon}`;
      sendWithCoords(`${lat}, ${lon} -> ${mapsLink}`);
    },
    () => {
      sendWithCoords("Permesso GPS negato o non disponibile - inviare posizione da WhatsApp");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

// Modale
function openModal(html) {
  const m = document.getElementById("fgbModal");
  const p = document.getElementById("fgbModalPanel");
  if (!m || !p) return;
  p.innerHTML = html;
  m.classList.add("open");
}

function closeModal() {
  const m = document.getElementById("fgbModal");
  if (m) m.classList.remove("open");
}

window.addEventListener("scroll", updateProgressiveNeedleAndLeds, { passive: true });
window.addEventListener("DOMContentLoaded", () => {
  renderAll();
  runStartupCheckControl();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
