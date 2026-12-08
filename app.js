/* ==========================================================================
   FUORI GIRI BIKERS — DIGITAL COCKPIT APPLICATION ENGINE (v14.0 - PARTE 1/2)
   ========================================================================== */

const STORAGE_KEYS = {
  STATE: "fgb_cloud_live_v14",
  SESSION: "fgb_session_v14",
  MAP: "fgb_engine_map_v14",
  MY_BOX: "fgb_my_box_v14",
  PRE_RIDE: "fgb_pre_ride_v14"
};

let APP_STATE = null;
let CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
let ACTIVE_VIEW = "home";
let ACTIVE_WEATHER_ZONE = "aversa";
let ACTIVE_MKT_CAT = "Tutti";

const NEEDLE_PHYSICS = {
  currentDeg: -154,
  targetDeg: -154,
  velocity: 0,
  scrollBoostDeg: 0,
  isSweeping: true,
  sweepPhase: 0,
  lastRenderedLeds: -1
};

const TACH_SLICES = [
  { id: "home", num: "1", label: "HOME", gearName: "N · HOME", angleDeg: -154, redzone: false },
  { id: "regolamento", num: "2", label: "SQUADRA", gearName: "1ª · SQUADRA", angleDeg: -124, redzone: false },
  { id: "cruscotto", num: "3", label: "BOX", gearName: "2ª · IL MIO BOX", angleDeg: -96, redzone: false },
  { id: "sponsor", num: "4", label: "PARTNER", gearName: "3ª · PARTNER", angleDeg: -68, redzone: false },
  { id: "eventi", num: "5", label: "POLLS", gearName: "4ª · SONDAGGI", angleDeg: -40, redzone: false },
  { id: "fuorigiri", num: "6+", label: "FUORIGIRI", gearName: "6+ · FUORIGIRI", angleDeg: -12, redzone: true }
];

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getFirebaseUrl() {
  const cfg = window.FGB_FIREBASE_CONFIG;
  if (!cfg || !cfg.databaseURL) return null;
  return cfg.databaseURL.replace(/\/$/, "") + "/fgb_cockpit_state.json";
}

function mergeWithBase(saved) {
  const base = JSON.parse(JSON.stringify(FGB_DATA));
  if (!saved || typeof saved !== "object") {
    return {
      ...base,
      pendingMembers: [],
      pendingPhotos: [],
      chatMessages: [],
      mercatinoApprovati: base.mercatinoDefault || [],
      mercatinoPending: [],
      mercatinoInteractions: []
    };
  }
  return {
    ...base,
    ...saved,
    appConfig: {
      ...base.appConfig,
      ...(saved.appConfig || {}),
      clubShowcase: {
        ...base.appConfig.clubShowcase,
        ...((saved.appConfig && saved.appConfig.clubShowcase) || {})
      }
    },
    membri: { ...base.membri, ...(saved.membri || {}) },
    pendingMembers: saved.pendingMembers || [],
    pendingPhotos: saved.pendingPhotos || [],
    chatMessages: saved.chatMessages || [],
    mercatinoApprovati: Array.isArray(saved.mercatinoApprovati) ? saved.mercatinoApprovati : (base.mercatinoDefault || []),
    mercatinoPending: saved.mercatinoPending || [],
    mercatinoInteractions: saved.mercatinoInteractions || []
  };
}

function loadStateLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STATE);
    if (raw) return mergeWithBase(JSON.parse(raw));
  } catch (e) {}
  return mergeWithBase(null);
}

async function saveState() {
  localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(APP_STATE));
  const url = getFirebaseUrl();
  if (!url) return;
  try {
    await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(APP_STATE)
    });
  } catch (e) {
    console.warn("Sync Firebase non riuscito:", e);
  }
}

async function syncFromCloud() {
  const url = getFirebaseUrl();
  if (!url) return;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return;
    const remote = await res.json();
    if (remote && typeof remote === "object") {
      APP_STATE = mergeWithBase(remote);
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(APP_STATE));
      renderAll();
    }
  } catch (e) {}
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.logged && APP_STATE.membri[parsed.username]) {
        CURRENT_SESSION = { logged: true, username: parsed.username, isGuest: false };
        return;
      }
    }
  } catch (e) {}
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
}

function saveSession() {
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(CURRENT_SESSION));
}

function getCurrentMember() {
  if (!CURRENT_SESSION.logged) return null;
  return APP_STATE.membri[CURRENT_SESSION.username] || null;
}

function openPop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("open");
}

function closePop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("open");
}

function openLightbox(src, caption) {
  const m = document.getElementById("lightboxModal");
  const img = document.getElementById("lightboxImg");
  const cap = document.getElementById("lightboxCaption");
  if (!m || !img) return;
  img.src = src;
  if (cap) cap.textContent = caption || "";
  m.classList.add("open");
}

function closeLightbox() {
  const m = document.getElementById("lightboxModal");
  if (m) m.classList.remove("open");
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeAnnularSector(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z"
  ].join(" ");
}

function buildSemiTachometer() {
  const slicesGroup = document.getElementById("tachSlicesGroup");
  const ticksGroup = document.getElementById("tachTicksGroup");
  if (!slicesGroup || !ticksGroup) return;

  const cx = 182;
  const cy = 174;
  const rInner = 66;
  const rOuter = 160;
  const stepDeg = 180 / TACH_SLICES.length;

  let slicesHtml = "";
  TACH_SLICES.forEach((slice, idx) => {
    const startDeg = -180 + idx * stepDeg;
    const endDeg = startDeg + stepDeg;
    const midDeg = (startDeg + endDeg) / 2;
    const d = describeAnnularSector(cx, cy, rInner + 2, rOuter - 2, startDeg + 0.8, endDeg - 0.8);
    const numPos = polarToCartesian(cx, cy, 134, midDeg);
    const lblPos = polarToCartesian(cx, cy, 102, midDeg);
    const isActive = slice.id === ACTIVE_VIEW;

    slicesHtml += `
      <g class="slice-seg ${slice.redzone ? "redzone" : ""} ${isActive ? "active" : ""}" data-view="${slice.id}" onclick="switchView('${slice.id}')">
        <path d="${d}" />
        <text x="${numPos.x.toFixed(1)}" y="${numPos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle"
              fill="${slice.redzone ? "#ff4d4d" : "#00f0ff"}" font-size="11" font-weight="900">${slice.num}</text>
        <text class="slice-label ${isActive ? "active" : ""}" x="${lblPos.x.toFixed(1)}" y="${lblPos.y.toFixed(1)}"
              text-anchor="middle" dominant-baseline="middle">${slice.label}</text>
      </g>
    `;
  });
  slicesGroup.innerHTML = slicesHtml;

  let ticksHtml = "";
  for (let deg = -180; deg <= 0; deg += 7.5) {
    const isMajor = deg % 30 === 0;
    const isMedium = deg % 15 === 0;
    const pStart = polarToCartesian(cx, cy, isMajor ? 154 : isMedium ? 158 : 161, deg);
    const pEnd = polarToCartesian(cx, cy, 166, deg);
    const isRed = deg >= -30;
    ticksHtml += `<line x1="${pStart.x.toFixed(1)}" y1="${pStart.y.toFixed(1)}" x2="${pEnd.x.toFixed(1)}" y2="${pEnd.y.toFixed(1)}"
      stroke="${isRed ? "#ff1e1e" : "rgba(255,255,255,0.48)"}" stroke-width="${isMajor ? 2.1 : isMedium ? 1.3 : 0.8}" />`;
  }
  ticksGroup.innerHTML = ticksHtml;
}

function applyNeedleGeometry(angleDeg) {
  const clamped = Math.max(-180, Math.min(-3, angleDeg));
  const cx = 182;
  const cy = 174;
  const tip = polarToCartesian(cx, cy, 146, clamped);
  const tail = polarToCartesian(cx, cy, 14, clamped + 180);

  const line = document.getElementById("tachNeedleLine");
  const shadow = document.getElementById("tachNeedleShadow");
  if (line) {
    line.setAttribute("x1", tail.x.toFixed(2));
    line.setAttribute("y1", tail.y.toFixed(2));
    line.setAttribute("x2", tip.x.toFixed(2));
    line.setAttribute("y2", tip.y.toFixed(2));
  }
  if (shadow) {
    shadow.setAttribute("x1", tail.x.toFixed(2));
    shadow.setAttribute("y1", tail.y.toFixed(2));
    shadow.setAttribute("x2", tip.x.toFixed(2));
    shadow.setAttribute("y2", tip.y.toFixed(2));
  }

  const progress = Math.max(0, Math.min(1, (clamped + 180) / 180));
  const arc = document.getElementById("rpmGlowArc");
  if (arc) {
    const totalLen = 522;
    arc.setAttribute("stroke-dashoffset", (totalLen * (1 - progress)).toFixed(1));
    arc.classList.toggle("rpm-flash", progress > 0.84);
  }

  const activeLeds = ACTIVE_VIEW === "fuorigiri" && !NEEDLE_PHYSICS.isSweeping
    ? 12
    : Math.round(progress * 12);

  if (activeLeds !== NEEDLE_PHYSICS.lastRenderedLeds) {
    NEEDLE_PHYSICS.lastRenderedLeds = activeLeds;
    const bar = document.getElementById("shiftLightsBar");
    if (bar) bar.classList.toggle("limiter-strobe", activeLeds >= 12);
    const leds = document.querySelectorAll("#shiftLightsBar .shift-led");
    leds.forEach((led, idx) => {
      led.className = "shift-led";
      if (idx < activeLeds) {
        if (idx < 4) led.classList.add("on-green");
        else if (idx < 8) led.classList.add("on-yellow");
        else if (idx < 10) led.classList.add("on-orange");
        else led.classList.add("on-red");
      }
    });
  }
}

function startTachometerPhysicsLoop() {
  function tick(now) {
    const slice = TACH_SLICES.find((s) => s.id === ACTIVE_VIEW) || TACH_SLICES[0];

    if (NEEDLE_PHYSICS.isSweeping) {
      if (NEEDLE_PHYSICS.sweepPhase === 0) {
        NEEDLE_PHYSICS.currentDeg += (-5 - NEEDLE_PHYSICS.currentDeg) * 0.14 + 1.4;
        if (NEEDLE_PHYSICS.currentDeg >= -7) NEEDLE_PHYSICS.sweepPhase = 1;
      } else {
        const dest = slice.angleDeg;
        const force = (dest - NEEDLE_PHYSICS.currentDeg) * 0.12;
        NEEDLE_PHYSICS.velocity = (NEEDLE_PHYSICS.velocity + force) * 0.76;
        NEEDLE_PHYSICS.currentDeg += NEEDLE_PHYSICS.velocity;
        if (Math.abs(dest - NEEDLE_PHYSICS.currentDeg) < 0.35 && Math.abs(NEEDLE_PHYSICS.velocity) < 0.25) {
          NEEDLE_PHYSICS.currentDeg = dest;
          NEEDLE_PHYSICS.velocity = 0;
          NEEDLE_PHYSICS.isSweeping = false;
        }
      }
      applyNeedleGeometry(NEEDLE_PHYSICS.currentDeg);
    } else {
      const baseTarget = Math.min(-8, slice.angleDeg + NEEDLE_PHYSICS.scrollBoostDeg);
      const force = (baseTarget - NEEDLE_PHYSICS.currentDeg) * 0.11;
      NEEDLE_PHYSICS.velocity = (NEEDLE_PHYSICS.velocity + force) * 0.74;
      NEEDLE_PHYSICS.currentDeg += NEEDLE_PHYSICS.velocity;

      let displayDeg = NEEDLE_PHYSICS.currentDeg;
      if (ACTIVE_VIEW === "fuorigiri") {
        displayDeg = -9 + Math.sin(now * 0.055) * 3.2 + Math.cos(now * 0.13) * 1.6;
      } else {
        displayDeg += Math.sin(now * 0.008) * 0.65;
      }
      applyNeedleGeometry(displayDeg);
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function updateTachometerUI(viewId) {
  const slice = TACH_SLICES.find((s) => s.id === viewId) || TACH_SLICES[0];

  document.querySelectorAll(".slice-seg").forEach((el) => {
    const active = el.getAttribute("data-view") === slice.id;
    el.classList.toggle("active", active);
    const lbl = el.querySelector(".slice-label");
    if (lbl) lbl.classList.toggle("active", active);
  });

  document.body.classList.toggle("fuorigiri-active", slice.id === "fuorigiri");
  NEEDLE_PHYSICS.targetDeg = slice.angleDeg;
  NEEDLE_PHYSICS.velocity += (slice.angleDeg > NEEDLE_PHYSICS.currentDeg ? 3.5 : -2.5);

  const hud = document.getElementById("hudGearPill");
  if (hud) {
    hud.textContent = slice.gearName;
    hud.classList.remove("gear-punch");
    void hud.offsetWidth;
    hud.classList.add("gear-punch");
  }
}

function initCockpitParticles() {
  const canvas = document.getElementById("fxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const particles = Array.from({ length: 34 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1 + Math.random() * 1.8,
    speedY: 0.35 + Math.random() * 0.9,
    driftX: (Math.random() - 0.5) * 0.35,
    alpha: 0.2 + Math.random() * 0.55
  }));

  function renderParticles() {
    ctx.clearRect(0, 0, width, height);
    const isRedline = ACTIVE_VIEW === "fuorigiri";
    const speedMult = isRedline ? 3.4 : 1.0;

    particles.forEach((p) => {
      p.y -= p.speedY * speedMult;
      p.x += p.driftX * (isRedline ? 2.2 : 1);

      if (p.y < -10) {
        p.y = height + 10;
        p.x = Math.random() * width;
      }
      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;

      ctx.beginPath();
      if (isRedline) {
        ctx.strokeStyle = `rgba(255, ${60 + Math.floor(Math.random() * 80)}, 40, ${p.alpha})`;
        ctx.lineWidth = p.r;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.driftX * 6, p.y + 14);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(0, 240, 255, ${p.alpha * 0.7})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    requestAnimationFrame(renderParticles);
  }
  requestAnimationFrame(renderParticles);
}

function switchView(viewId) {
  const vis = APP_STATE.appConfig.sezioniVisibili || {};
  if (vis[viewId] === false) {
    alert("Questa sezione è momentaneamente disattivata dalla Direzione Gara.");
    return;
  }
  ACTIVE_VIEW = viewId;
  NEEDLE_PHYSICS.scrollBoostDeg = 0;
  document.querySelectorAll(".page-view").forEach((sec) => {
    sec.classList.toggle("active", sec.id === "view-" + viewId);
  });

  const flash = document.getElementById("slipstreamFlash");
  if (flash) {
    flash.classList.remove("fire");
    void flash.offsetWidth;
    flash.classList.add("fire");
  }

  updateTachometerUI(viewId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setEngineMap(mapName) {
  document.body.classList.remove("map-road", "map-sport", "map-race");
  document.body.classList.add("map-" + mapName);
  localStorage.setItem(STORAGE_KEYS.MAP, mapName);
  const lbl = document.getElementById("activeMapLabel");
  if (lbl) lbl.textContent = mapName.toUpperCase();
  document.querySelectorAll(".map-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-map") === mapName);
  });
}

function switchAuthMode(mode) {
  const loginBox = document.getElementById("authLoginBox");
  const regBox = document.getElementById("authRegisterBox");
  const tLog = document.getElementById("tabAuthLogin");
  const tReg = document.getElementById("tabAuthReg");
  if (mode === "login") {
    loginBox.style.display = "block";
    regBox.style.display = "none";
    tLog.className = "btn-plasma";
    tReg.className = "btn-outline-glass";
  } else {
    loginBox.style.display = "none";
    regBox.style.display = "block";
    tLog.className = "btn-outline-glass";
    tReg.className = "btn-plasma";
  }
}

function doLogin() {
  const user = (document.getElementById("inUser").value || "").trim().toLowerCase();
  const pass = (document.getElementById("inPass").value || "").trim();
  const member = APP_STATE.membri[user];
  if (!member || member.password !== pass) {
    alert("Credenziali non valide. Controlla username e password.");
    return;
  }
  CURRENT_SESSION = { logged: true, username: user, isGuest: false };
  saveSession();
  closePop("loginPop");
  renderAll();
}

function enterAsGuest() {
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
  saveSession();
  closePop("loginPop");
  renderAll();
}

function doLogout() {
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
  saveSession();
  renderAll();
}

function doRegisterMember() {
  const nome = (document.getElementById("regNome").value || "").trim();
  const username = (document.getElementById("regUser").value || "").trim().toLowerCase();
  const password = (document.getElementById("regPass").value || "").trim();
  if (!nome || !username || !password) {
    alert("Compila tutti i campi per inviare la richiesta.");
    return;
  }
  if (APP_STATE.membri[username]) {
    alert("Questo nome utente è già registrato.");
    return;
  }
  APP_STATE.pendingMembers.push({
    nome,
    username,
    password,
    date: new Date().toLocaleDateString("it-IT")
  });
  saveState();
  closePop("loginPop");
  alert("Richiesta inviata alla Direzione Gara F.G.B.! Appena approvata potrai accedere.");
}
