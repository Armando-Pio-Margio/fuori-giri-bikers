import {
  readFirebaseConfigDoc,
  readFirebaseMirrorState,
  readSupabaseBackupState,
  syncAtomicVoteToFirebase,
  syncAtomicRsvpToFirebase,
  pushSpilloverRegistrationToFirebase,
  pushGranularSpilloverToEngines,
  readGranularSpilloverQueue,
  applyGranularQueueToState,
  mergeDeletedTombstones,
  applyTombstonesToMembers,
  saveToIndexedDbBackup,
  loadFromIndexedDbBackup
} from "./firebase-sync.js?v=19";

const SECTORS = [
  { gear: 1, label: "1ª CLUB" },
  { gear: 2, label: "2ª USCITE" },
  { gear: 3, label: "3ª STORE" },
  { gear: 4, label: "4ª PARTNER" },
  { gear: 5, label: "5ª BOX" },
  { gear: 6, label: "6ª FUORIGIRI" }
];

const LEVEL_RANK = {
  Ospite: 0,
  VIP: 1,
  FUORIGIRI: 2
};

let appState = mergeOfflineAndCloudState(null);

function mergeOfflineAndCloudState(cloudData) {
  const base = structuredClone(window.FGB_DEFAULT_STATE);
  if (!cloudData || typeof cloudData !== "object") return base;

  const merged = { ...base, ...cloudData };

  // 1. Unisce eventi offline (dati.js) con quelli dinamici del Cloud senza duplicati (priorità al Cloud se modificato lì)
  const byId = new Map();
  (base.eventi || []).forEach((ev) => {
    if (ev && ev.id) byId.set(ev.id, ev);
  });
  (cloudData.eventi || []).forEach((ev) => {
    if (ev && ev.id) byId.set(ev.id, ev);
  });
  merged.eventi = Array.from(byId.values());

  // 2. Se nel Cloud mancano stats/store/partner/vantaggi perché svuotati dopo l'export offline, usa quelli di dati.js
  if (!cloudData.clubStats || !Object.values(cloudData.clubStats).some(Boolean)) {
    merged.clubStats = base.clubStats;
  }
  if (!Array.isArray(cloudData.storeProdotti) || cloudData.storeProdotti.length === 0) {
    merged.storeProdotti = base.storeProdotti;
  }
  if (!Array.isArray(cloudData.partners) || cloudData.partners.length === 0) {
    merged.partners = base.partners;
  }
  if (!Array.isArray(cloudData.vantaggiFuorigiri) || cloudData.vantaggiFuorigiri.length === 0) {
    merged.vantaggiFuorigiri = base.vantaggiFuorigiri;
  }

  // 3. Il regolamento del club non viene mostrato nell'app pubblica
  merged.regolamentoClub = [];

  return merged;
}

let currentGear = 1;
let displayedRpm = 0;
let gearAnimFrame = null;
let currentEventFilter = "all";
let currentNewsCat = "TUTTE";
let currentMercCat = "Tutti";
let prevNonVr46Map = localStorage.getItem("fgb_map") || "ROAD";
let vr46QuoteTimer = null;

// Sessione utente persistente (resta attivo finché l'utente non preme Esci)
const RIDER_SESSION_KEY = "fgb_rider_session_v2";
const STATE_CACHE_KEY = "fgb_cockpit_state_cache_v2";
let sessionUser = null;
let sessionToken = "";

try {
  const savedRider = JSON.parse(localStorage.getItem(RIDER_SESSION_KEY) || "null");
  if (savedRider && savedRider.member && savedRider.member.username) {
    sessionUser = savedRider.member;
    sessionToken = savedRider.token || "";
  }
} catch (e) {}

function saveRiderSession(member, token = "") {
  sessionUser = member;
  sessionToken = token || sessionToken;
  try {
    localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify({ member, token: sessionToken, savedAt: Date.now() }));
  } catch (e) {}
}

function clearRiderSession() {
  sessionUser = null;
  sessionToken = "";
  try {
    localStorage.removeItem(RIDER_SESSION_KEY);
  } catch (e) {}
}

function saveStateToLocalCache(st) {
  try {
    localStorage.setItem(STATE_CACHE_KEY, JSON.stringify(st));
  } catch (e) {}
}

function loadStateFromLocalCache() {
  try {
    const raw = localStorage.getItem(STATE_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Toast avviso anti-spam / stato rete
function showCockpitToast(message, isWarn = true) {
  let toast = document.getElementById("fgbSmartToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "fgbSmartToast";
    toast.style.cssText = [
      "position:fixed",
      "top:76px",
      "left:50%",
      "transform:translateX(-50%)",
      "z-index:99998",
      "max-width:92vw",
      "padding:10px 16px",
      "border-radius:12px",
      "font-size:0.88rem",
      "font-weight:700",
      "text-align:center",
      "box-shadow:0 12px 30px rgba(0,0,0,0.55)",
      "transition:opacity 0.25s ease"
    ].join(";");
    document.body.appendChild(toast);
  }
  toast.style.background = isWarn ? "rgba(255,190,46,0.96)" : "rgba(24,224,127,0.95)";
  toast.style.color = "#080c14";
  toast.textContent = message;
  toast.style.opacity = "1";
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3200);
}

// Coda intelligente: salva solo l'ultima scelta dopo 1.2s di pausa, oppure su cambio pagina o uscita dall'app
const pendingQueue = {
  vote: null, // { voterId, metaId, clearVote }
  rsvp: {}    // { [dayKey]: { username, dayKey, val } }
};
let flushTimer = null;
const tapHistory = [];

function registerTapAndCheckSpam() {
  const now = Date.now();
  tapHistory.push(now);
  while (tapHistory.length && now - tapHistory[0] > 10000) {
    tapHistory.shift();
  }
  if (tapHistory.length >= 6) {
    showCockpitToast("⚠️ Calma col gas! Salviamo automaticamente solo la tua scelta finale appena ti fermi.", true);
  }
}

async function flushPendingQueue(useKeepalive = false) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const voteTask = pendingQueue.vote;
  pendingQueue.vote = null;

  const rsvpTasks = Object.values(pendingQueue.rsvp);
  pendingQueue.rsvp = {};

  if (voteTask) {
    // 1. Scrittura atomica immediata su Firebase Firestore (zero conflitti)
    syncAtomicVoteToFirebase(voteTask.voterId, voteTask.clearVote ? null : voteTask.metaId).catch(() => {});
    // 2. Sync sul Worker KV
    try {
      await fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        keepalive: useKeepalive,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vote_poll",
          payload: {
            voterId: voteTask.voterId,
            metaId: voteTask.metaId,
            clearVote: voteTask.clearVote,
            explicitSet: true
          }
        })
      });
    } catch (e) {}
  }

  for (const rTask of rsvpTasks) {
    syncAtomicRsvpToFirebase(rTask.username, rTask.dayKey, rTask.val).catch(() => {});
    try {
      await fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        keepalive: useKeepalive,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "rsvp", payload: rTask })
      });
    } catch (e) {}
  }

  if (voteTask || rsvpTasks.length > 0) {
    saveStateToLocalCache(appState);
  }
}

function updatePendingSyncBanner(isPending, emergencyHold = false) {
  let banner = document.getElementById("fgbSyncQueueBanner");
  if (!isPending && !emergencyHold) {
    if (banner) banner.remove();
    return;
  }
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "fgbSyncQueueBanner";
    banner.style.cssText = "position:fixed;bottom:14px;left:14px;right:14px;z-index:9998;background:#101726;border:1px solid #ffbe2e;color:#fff;padding:10px 14px;border-radius:12px;font-size:0.84rem;box-shadow:0 8px 24px rgba(0,0,0,0.5);text-align:center;";
    document.body.appendChild(banner);
  }
  banner.innerHTML = emergencyHold
    ? "⏳ <strong>Salvato sul tuo dispositivo!</strong> Per garantire stabilità durante l'alta affluenza, verrà inviato al cloud automaticamente appena la linea si libera: <u>non chiudere o svuotare i dati del browser</u> finché non vedi la spunta verde."
    : "🔄 <strong>Modifiche salvate sul dispositivo:</strong> invio automatico al cloud tra pochi secondi (o appena esci dall'app)...";
}

function scheduleQueueFlush() {
  saveStateToLocalCache(appState);
  saveToIndexedDbBackup("fgb_app_state_cache_v1", appState);
  updatePendingSyncBanner(true, Boolean(appState.emergencyProtocol?.active));
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushPendingQueue(false).then(() => updatePendingSyncBanner(false, false));
  }, 10000);
}

// Intercetta ritorno alla Home (iOS/Android) e cambio scheda per salvare subito l'ultima scelta
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    flushPendingQueue(true);
  }
});
window.addEventListener("pagehide", () => flushPendingQueue(true));
window.addEventListener("online", () => flushPendingQueue(false));

function getUserLevel() {
  if (!sessionUser || !sessionUser.approved) return "Ospite";
  return ["Ospite", "VIP", "FUORIGIRI"].includes(sessionUser.livello) ? sessionUser.livello : "Ospite";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeEventPhotos(ev) {
  if (!ev || !Array.isArray(ev.foto)) return [];
  return ev.foto
    .map((item) => {
      if (typeof item === "string") {
        return { url: item, testo: "" };
      }
      if (item && typeof item === "object" && (item.url || item.dataUrl || item.src)) {
        return {
          url: item.url || item.dataUrl || item.src,
          testo: item.testo || item.didascalia || item.descrizione || ""
        };
      }
      return null;
    })
    .filter(Boolean);
}

// ==================== CONTAGIRI, STRISCIA LED CONTINUA & DOPPIO CHECK ====================
function buildTachometerSectors() {
  const group = document.getElementById("tachoSectorsGroup");
  if (!group) return;
  group.innerHTML = "";

  const cx = 210;
  const cy = 196;
  const rOuter = 165;
  const rInner = 66;
  const startDeg = -172;
  const endDeg = -8;
  const step = (endDeg - startDeg) / 6;

  SECTORS.forEach((sec, idx) => {
    const a1 = ((startDeg + idx * step) * Math.PI) / 180;
    const a2 = ((startDeg + (idx + 1) * step) * Math.PI) / 180;

    const x1Out = cx + rOuter * Math.cos(a1);
    const y1Out = cy + rOuter * Math.sin(a1);
    const x2Out = cx + rOuter * Math.cos(a2);
    const y2Out = cy + rOuter * Math.sin(a2);

    const x2In = cx + rInner * Math.cos(a2);
    const y2In = cy + rInner * Math.sin(a2);
    const x1In = cx + rInner * Math.cos(a1);
    const y1In = cy + rInner * Math.sin(a1);

    const d = [
      `M ${x1Out.toFixed(1)} ${y1Out.toFixed(1)}`,
      `A ${rOuter} ${rOuter} 0 0 1 ${x2Out.toFixed(1)} ${y2Out.toFixed(1)}`,
      `L ${x2In.toFixed(1)} ${y2In.toFixed(1)}`,
      `A ${rInner} ${rInner} 0 0 0 ${x1In.toFixed(1)} ${y1In.toFixed(1)}`,
      "Z"
    ].join(" ");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("class", `sector-wedge ${sec.gear === currentGear ? "active" : ""}`);
    path.dataset.gear = String(sec.gear);
    path.addEventListener("click", () => navigateToGear(sec.gear));

    const midA = (a1 + a2) / 2;
    const rText = (rOuter + rInner) / 2 + 6;
    const tx = cx + rText * Math.cos(midA);
    const ty = cy + rText * Math.sin(midA);
    const rotDeg = (midA * 180) / Math.PI + 90;

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", tx.toFixed(1));
    text.setAttribute("y", ty.toFixed(1));
    text.setAttribute("class", "sector-label");
    text.setAttribute("transform", `rotate(${rotDeg.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})`);
    text.textContent = sec.label;

    group.appendChild(path);
    group.appendChild(text);
  });
}

function updateTachoVisual(rpmValue, gearOverride = null, forceLimiter = null) {
  const clampedRpm = Math.max(0, Math.min(18000, Math.round(rpmValue)));
  displayedRpm = clampedRpm;
  const ratio = clampedRpm / 18000;

  const ledPath = document.getElementById("ledStripActive");
  const needleGroup = document.getElementById("tachoNeedleGroup");
  const rpmDisplay = document.getElementById("rpmNumberDisplay");
  const gearDisplay = document.getElementById("gearNumberDisplay");
  const hud = document.getElementById("tachometerHud");

  const activeGear = gearOverride ?? currentGear;
  const isLimiter = forceLimiter !== null ? forceLimiter : (activeGear === 6 && clampedRpm >= 17400);

  if (ledPath) {
    const totalLen = ledPath.getTotalLength();
    ledPath.style.strokeDasharray = `${totalLen}`;
    ledPath.style.strokeDashoffset = `${totalLen * (1 - ratio)}`;
  }

  if (needleGroup) {
    const angle = -82 + ratio * 164;
    needleGroup.removeAttribute("transform");
    needleGroup.style.transform = `rotate(${angle.toFixed(1)}deg)`;
  }

  if (rpmDisplay) {
    rpmDisplay.textContent = `${clampedRpm.toLocaleString("it-IT")} RPM`;
  }

  if (gearDisplay) {
    gearDisplay.textContent = String(activeGear);
  }

  if (hud) {
    if (isLimiter) {
      hud.classList.add("rev-limiter");
    } else {
      hud.classList.remove("rev-limiter");
    }
  }
}

function computeGearRpm() {
  const docEl = document.documentElement;
  const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
  const scrollProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));

  const gearMinRpm = ((currentGear - 1) / 6) * 18000;
  const gearMaxRpm = (currentGear / 6) * 18000;
  const baseInGear = gearMinRpm + (gearMaxRpm - gearMinRpm) * (0.28 + scrollProgress * 0.72);
  return currentGear === 6 ? 17850 : baseInGear;
}

function animateGearShift(fromRpm, toRpm, gear, isUpshift) {
  if (gearAnimFrame) cancelAnimationFrame(gearAnimFrame);

  const dropRpm = isUpshift
    ? Math.max(1800, Math.min(fromRpm, toRpm) - 2400)
    : Math.min(17600, Math.max(fromRpm, toRpm) + 2200);

  const dropDuration = 140;
  const climbDuration = 460;
  const totalDuration = dropDuration + climbDuration;
  const start = performance.now();

  function step(now) {
    const elapsed = now - start;
    if (elapsed < dropDuration) {
      const p = elapsed / dropDuration;
      const ease = 1 - Math.pow(1 - p, 2);
      const curr = fromRpm + (dropRpm - fromRpm) * ease;
      updateTachoVisual(curr, gear, false);
    } else {
      const p = Math.min(1, (elapsed - dropDuration) / climbDuration);
      const ease = 1 - Math.pow(1 - p, 3);
      const curr = dropRpm + (toRpm - dropRpm) * ease;
      updateTachoVisual(curr, gear, p >= 1 && gear === 6);
    }

    if (elapsed < totalDuration) {
      gearAnimFrame = requestAnimationFrame(step);
    } else {
      gearAnimFrame = null;
      updateTachoVisual(toRpm, gear, gear === 6);
    }
  }

  gearAnimFrame = requestAnimationFrame(step);
}

function runDoubleStartupCheck() {
  const duration = 2200;
  const start = performance.now();

  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    let rpm = 0;
    let simGear = 1;

    if (t < 0.38) {
      const p = t / 0.38;
      rpm = p * 18000;
      simGear = Math.min(6, Math.max(1, Math.ceil(p * 6)));
    } else if (t < 0.62) {
      const p = (t - 0.38) / 0.24;
      rpm = 18000 - p * 15500;
      simGear = Math.min(6, Math.max(1, Math.ceil((rpm / 18000) * 6)));
    } else if (t < 0.84) {
      const p = (t - 0.62) / 0.22;
      rpm = 2500 + p * 15500;
      simGear = Math.min(6, Math.max(1, Math.ceil((rpm / 18000) * 6)));
    } else {
      const p = (t - 0.84) / 0.16;
      const targetRpm = computeGearRpm();
      rpm = 18000 - p * (18000 - targetRpm);
      simGear = currentGear;
    }

    updateTachoVisual(rpm, simGear, false);

    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      updateTachoVisual(computeGearRpm(), currentGear);
    }
  }

  requestAnimationFrame(frame);
}

function navigateToGear(gear) {
  flushPendingQueue(false);
  const prevGear = currentGear;
  const startRpm = displayedRpm || computeGearRpm();
  currentGear = gear;
  document.querySelectorAll(".cockpit-page").forEach((sec) => {
    sec.classList.toggle("active", Number(sec.dataset.gear) === gear);
  });
  document.querySelectorAll(".sector-wedge").forEach((w) => {
    w.classList.toggle("active", Number(w.dataset.gear) === gear);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  animateGearShift(startRpm, computeGearRpm(), currentGear, gear >= prevGear);
}

// ==================== MAPPE MOTORE & MODALITÀ VR46 ====================
function applyEngineMap(mapName) {
  const html = document.documentElement;
  const banner = document.getElementById("vr46Banner");

  if (mapName === "46") {
    const current = html.getAttribute("data-map");
    if (current && current !== "46") {
      prevNonVr46Map = current;
      localStorage.setItem("fgb_map", current);
    }
    html.setAttribute("data-map", "46");
    banner.classList.remove("hidden");
    startVr46Quotes();
  } else {
    prevNonVr46Map = mapName;
    localStorage.setItem("fgb_map", mapName);
    html.setAttribute("data-map", mapName);
    banner.classList.add("hidden");
    stopVr46Quotes();
  }

  document.querySelectorAll(".map-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mapBtn === mapName || (mapName === "46" && btn.id === "btnVr46"));
  });
}

function startVr46Quotes() {
  stopVr46Quotes();
  const quotes = window.FGB_CONFIG.vr46Quotes || [];
  let idx = 0;
  const el = document.getElementById("vr46QuoteText");
  if (el && quotes.length) el.textContent = quotes[0];
  vr46QuoteTimer = setInterval(() => {
    if (!quotes.length || !el) return;
    idx = (idx + 1) % quotes.length;
    el.textContent = quotes[idx];
  }, 4500);
}

function stopVr46Quotes() {
  if (vr46QuoteTimer) {
    clearInterval(vr46QuoteTimer);
    vr46QuoteTimer = null;
  }
}

// ==================== SYNC DOPPIO MOTORE (WORKER + FIREBASE + CACHE LOCALE) ====================
async function loadCockpitState() {
  // 1. Carica istantaneamente dalla cache locale (0 ms di attesa, funziona anche offline)
  const cached = loadStateFromLocalCache();
  if (cached && typeof cached === "object") {
    appState = mergeOfflineAndCloudState(cached);
    renderAll();
  }

  let loadedFromCloud = false;

  // 2. Interroga in parallelo e in modo indipendente tutti e 3 i motori (Worker, Firebase, Supabase)
  const fetchWorkerState = async () => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 3800);
    try {
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      return data && !data.empty ? data : null;
    } finally {
      clearTimeout(tid);
    }
  };

  const withSafeTimeout = (p, ms) =>
    Promise.race([p, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

  const [workerRes, fbRes, sbRes] = await Promise.allSettled([
    fetchWorkerState(),
    withSafeTimeout(readFirebaseMirrorState(), 3800),
    withSafeTimeout(readSupabaseBackupState(), 3800)
  ]);

  const candidates = [
    workerRes.status === "fulfilled" ? workerRes.value : null,
    fbRes.status === "fulfilled" ? fbRes.value : null,
    sbRes.status === "fulfilled" ? sbRes.value : null
  ].filter((x) => x && typeof x === "object");

  if (candidates.length > 0) {
    candidates.sort((a, b) => Number(b._syncTs || 0) - Number(a._syncTs || 0));
    const mergedTombstones = mergeDeletedTombstones(...candidates);
    const mergedObj = mergeOfflineAndCloudState(candidates[0]);
    const filtered = applyTombstonesToMembers(mergedObj.membri, mergedObj.pendingMembers, mergedTombstones);
    mergedObj.membri = filtered.membri;
    mergedObj.pendingMembers = filtered.pendingMembers;
    mergedObj._deletedTombstones = mergedTombstones;
    appState = mergedObj;
    loadedFromCloud = true;
  }

  // 4. Aggiorna silenziosamente profilo Rider se Admin ha cambiato livello (VIP / FUORIGIRI)
  if (sessionUser && sessionUser.username && appState.membri && appState.membri[sessionUser.username]) {
    const freshMember = appState.membri[sessionUser.username];
    if (freshMember.approved) {
      saveRiderSession({ ...sessionUser, ...freshMember });
    }
  }

  const granQueue = await readGranularSpilloverQueue().catch(() => []);
  if (granQueue.length > 0) {
    applyGranularQueueToState(appState, granQueue);
  }

  if (loadedFromCloud || granQueue.length > 0) {
    saveStateToLocalCache(appState);
  }

  await readFirebaseConfigDoc();
  renderAll();
}

async function postUserAction(type, payload) {
  // Partenza simultanea: prova il titolare (Cloudflare Worker) e prepara il frammento granulare per Firebase + Supabase
  const workerPromise = (async () => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, payload })
      });
      if (!res.ok) return { ok: false, status: res.status };
      return await res.json();
    } catch (e) {
      return { ok: false, networkError: true };
    } finally {
      clearTimeout(tid);
    }
  })();

  const wRes = await workerPromise;
  if (wRes && wRes.ok) {
    return wRes;
  }

  // Se il titolare è pieno (429) o irraggiungibile, salva solo il frammento richiesto su Firebase + Supabase
  let sliceSnapshot = null;
  if (type === "mercatino_add") sliceSnapshot = appState.mercatinoPending || [];
  if (type === "proposal_add") sliceSnapshot = appState.proposteGiri || [];
  if (type === "profile_update" && payload?.username) sliceSnapshot = appState.membri?.[payload.username] || null;

  const spillOk = await pushGranularSpilloverToEngines(type, {
    ...payload,
    id: payload?.id || ("item_" + Date.now()),
    createdAt: new Date().toISOString()
  }, sliceSnapshot);

  if (spillOk) {
    applyGranularQueueToState(appState, [{ scope: type, payload, ts: Date.now() }]);
    saveStateToLocalCache(appState);
    return { ok: true, spillover: true };
  }

  return { ok: false, error: "Tutti i server risultano momentaneamente occupati o offline." };
}

// ==================== RENDER DELLE 6 PAGINE ====================
function renderAll() {
  renderHeaderAndAccess();
  renderPage1Club();
  renderPage2Uscite();
  renderPage3Store();
  renderPage4Partners();
  renderPage5Box();
  renderPage6Fuorigiri();
  renderOfficialSundayNotice();
  renderMandatoryProfileCompletionPrompt();
  updateTachoVisual(computeGearRpm(), currentGear);
}

function renderMandatoryProfileCompletionPrompt() {
  let overlay = document.getElementById("fgbMandatoryProfileOverlay");
  if (!sessionUser || !sessionUser.approved) {
    if (overlay) overlay.remove();
    return;
  }

  const cloudProfile = (appState.membri && appState.membri[sessionUser.username]) || {};
  const mergedProfile = { ...sessionUser, ...cloudProfile };
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(mergedProfile.email || "").trim());

  if (hasValidEmail) {
    if (overlay) overlay.remove();
    return;
  }

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "fgbMandatoryProfileOverlay";
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:99997",
      "background:rgba(6,9,18,0.92)",
      "backdrop-filter:blur(10px)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:20px"
    ].join(";");
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div style="max-width:430px;width:100%;background:#111827;border:1.5px solid var(--accent, #00e5ff);border-radius:18px;padding:22px;box-shadow:0 20px 55px rgba(0,0,0,0.8);color:#fff;">
      <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:rgba(0,229,255,0.16);color:#00e5ff;font-weight:800;font-size:0.74rem;letter-spacing:0.6px;margin-bottom:10px;">
        AGGIORNAMENTO PROFILO RIDER
      </div>
      <h2 style="margin:0 0 8px;font-size:1.25rem;">Completa la tua scheda pilota</h2>
      <p style="margin:0 0 14px;color:#b8c2d8;font-size:0.9rem;line-height:1.45;">
        Ciao <strong>${escapeHtml(mergedProfile.nome || mergedProfile.username)}</strong>, il tuo account <strong>${escapeHtml(getUserLevel())}</strong> e tutti i tuoi dati sono già attivi. Inserisci la tua <strong>email</strong> per rendere univoco il tuo profilo e ricevere gli aggiornamenti del club.
      </p>
      <form id="fgbCompleteProfileForm" class="stack-form">
        <input type="text" id="fgbCompNome" value="${escapeHtml(mergedProfile.nome || "")}" placeholder="Nome o Nickname *" required />
        <input type="email" id="fgbCompEmail" placeholder="La tua Email (es. nome@email.it) *" required autocomplete="email" />
        <button type="submit" class="btn-accent" id="fgbCompSubmitBtn" style="width:100%;padding:12px;font-weight:800;">
          Salva &amp; Continua nel Cockpit
        </button>
      </form>
      <div id="fgbCompFeedback" class="feedback-msg" style="margin-top:10px;"></div>
    </div>
  `;

  document.getElementById("fgbCompleteProfileForm").onsubmit = async (e) => {
    e.preventDefault();
    const fb = document.getElementById("fgbCompFeedback");
    const btn = document.getElementById("fgbCompSubmitBtn");
    const emailVal = document.getElementById("fgbCompEmail").value.trim().toLowerCase();
    const nomeVal = document.getElementById("fgbCompNome").value.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      fb.textContent = "Inserisci un indirizzo email valido.";
      return;
    }

    const emailDuplicate = Object.entries(appState.membri || {}).some(
      ([u, m]) => u !== sessionUser.username && m && String(m.email || "").trim().toLowerCase() === emailVal
    );
    if (emailDuplicate) {
      fb.textContent = "Questa email risulta già collegata a un altro pilota.";
      return;
    }

    btn.disabled = true;
    fb.textContent = "Aggiornamento scheda in corso...";

    const res = await postUserAction("profile_complete_required", {
      username: sessionUser.username,
      email: emailVal,
      nome: nomeVal || mergedProfile.nome || sessionUser.username
    });

    if (!res || !res.ok) {
      fb.textContent = (res && res.error) || "Errore durante il salvataggio. Riprova.";
      btn.disabled = false;
      return;
    }

    const updatedMember = {
      ...mergedProfile,
      email: emailVal,
      nome: nomeVal || mergedProfile.nome || sessionUser.username
    };
    appState.membri = appState.membri || {};
    appState.membri[sessionUser.username] = updatedMember;
    saveRiderSession(updatedMember, sessionToken);
    saveStateToLocalCache(appState);
    overlay.remove();
    showCockpitToast("✓ Profilo aggiornato! Tutti i tuoi dati sono al sicuro.", false);
    renderAll();
  };
}

function renderOfficialSundayNotice() {
  const notice = appState.avvisoUscitaUfficiale;
  let overlay = document.getElementById("fgbSundayMandatoryOverlay");

  if (!notice || !notice.attivo || !notice.id) {
    if (overlay) overlay.remove();
    return;
  }

  const ackKey = `fgb_ack_sunday_${notice.id}`;
  if (localStorage.getItem(ackKey) === "1") {
    return;
  }

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "fgbSundayMandatoryOverlay";
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:99999",
      "background:rgba(8,10,15,0.94)",
      "backdrop-filter:blur(10px)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:20px"
    ].join(";");
    document.body.appendChild(overlay);
  }

  const photoInfo = Array.isArray(notice.fotografi) && notice.fotografi.length
    ? `<p style="margin:10px 0;padding:10px;border-radius:10px;background:rgba(255,190,46,0.14);border:1px solid rgba(255,190,46,0.45);color:#ffbe2e;">📸 <strong>Fotografi confermati in zona:</strong> ${notice.fotografi.map((f) => escapeHtml(f.nome)).join(", ")}</p>`
    : "";

  overlay.innerHTML = `
    <div style="max-width:460px;width:100%;background:#131722;border:2px solid #ff3b3b;border-radius:18px;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,0.8);color:#fff;text-align:center;">
      <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#ff3b3b;color:#fff;font-weight:800;font-size:0.78rem;letter-spacing:1px;margin-bottom:12px;">
        AVVISO UFFICIALE DIREZIONE GARA
      </div>
      <h2 style="margin:0 0 8px;font-size:1.45rem;">${escapeHtml(notice.titolo)}</h2>
      <p style="margin:0 0 12px;color:#b8c2d8;">
        Sondaggio chiuso! Il gruppo ha scelto <strong>${escapeHtml(notice.meta)}</strong> per domenica <strong>${escapeHtml(notice.data)}</strong> (${Number(notice.voti || 0)} voti).
      </p>
      ${photoInfo}
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:18px;">
        <button type="button" id="btnAckSundayGo" class="btn-accent" style="width:100%;padding:12px;font-weight:800;">
          Ho capito · Vai all'Evento e Conferma Presenza
        </button>
        <button type="button" id="btnAckSundayDismiss" class="btn-outline" style="width:100%;padding:10px;">
          Ho letto l'avviso, chiudi
        </button>
      </div>
    </div>
  `;

  document.getElementById("btnAckSundayGo").onclick = () => {
    localStorage.setItem(ackKey, "1");
    overlay.remove();
    navigateToGear(2);
  };

  document.getElementById("btnAckSundayDismiss").onclick = () => {
    localStorage.setItem(ackKey, "1");
    overlay.remove();
  };
}

function renderHeaderAndAccess() {
  const level = getUserLevel();
  const greeting = document.getElementById("userGreeting");
  const badge = document.getElementById("userLevelBadge");
  const btnAuth = document.getElementById("btnOpenAuth");
  const guestBanner = document.getElementById("guestBanner");

  if (sessionUser && sessionUser.approved) {
    greeting.textContent = `Ciao ${sessionUser.nome || sessionUser.username} · Cockpit Attivo`;
    btnAuth.textContent = "Profilo";
    guestBanner.classList.add("hidden");
  } else {
    greeting.textContent = "Ospite · Digital Cockpit";
    btnAuth.textContent = "Accedi";
    guestBanner.classList.remove("hidden");
  }

  badge.textContent = level;
  badge.className = `level-pill level-${level.toLowerCase()}`;
}

function renderPage1Club() {
  const stats = appState.clubStats || {};
  const statItems = [
    { label: "Anno Fondazione", val: stats.annoFondazione || "Da configurare" },
    { label: "Eventi & Raduni", val: stats.eventiRaduni || "Da configurare" },
    { label: "Rider Attivi", val: stats.riderAttivi || "Da configurare" },
    { label: "Partner Ufficiali", val: stats.partnerUfficiali || String((appState.partners || []).length) },
    { label: "Km Percorsi", val: stats.kmPercorsi || "Da configurare" }
  ];

  document.getElementById("clubStatsGrid").innerHTML = statItems
    .map(
      (s) => `
      <div class="stat-box">
        <div class="stat-val">${escapeHtml(s.val)}</div>
        <div class="stat-lbl">${escapeHtml(s.label)}</div>
      </div>`
    )
    .join("");

  const events = [...(appState.eventi || [])].sort((a, b) => {
    if (a.stato === "programma" && b.stato !== "programma") return -1;
    if (a.stato !== "programma" && b.stato === "programma") return 1;
    if (a.inEvidenza && !b.inEvidenza) return -1;
    if (!a.inEvidenza && b.inEvidenza) return 1;
    return String(b.data || "").localeCompare(String(a.data || ""));
  });

  const filtered = events.filter((ev) => {
    if (ev.stato === "da_confermare") return false;
    if (currentEventFilter === "all") return true;
    return ev.stato === currentEventFilter;
  });

  const galleryEl = document.getElementById("eventsGallery");
  if (!filtered.length) {
    galleryEl.innerHTML = `<p class="card-desc">Nessun evento presente in questa categoria.</p>`;
    return;
  }

  galleryEl.innerHTML = filtered
    .map((ev, index) => {
      const photos = normalizeEventPhotos(ev);
      const cover = photos.length ? photos[0].url : "";
      const statoLabel = ev.stato === "programma" ? "IN PROGRAMMA" : "ALBO D'ORO · PASSATO";
      return `
      <article class="item-card ${ev.inEvidenza ? "featured-event" : ""}">
        ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(ev.titolo)}" class="item-cover" />` : ""}
        <div class="filter-pills">
          <span class="badge-tag">${statoLabel}</span>
          ${ev.inEvidenza ? `<span class="badge-tag badge-featured">★ IN EVIDENZA</span>` : ""}
          ${photos.length ? `<span class="badge-tag">📸 ${photos.length} foto</span>` : ""}
        </div>
        <h3>${escapeHtml(ev.titolo)}</h3>
        <div class="muted-tag">${escapeHtml(ev.data || "")} ${ev.luogo ? "· " + escapeHtml(ev.luogo) : ""}</div>
        <p class="card-desc">${escapeHtml(ev.descrizione || "Dettagli evento in aggiornamento dal Portale Admin.")}</p>
        <button type="button" class="btn-outline" data-open-event="${escapeHtml(ev.id || index)}">Apri Galleria &amp; Racconto</button>
      </article>`;
    })
    .join("");

  galleryEl.querySelectorAll("[data-open-event]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.openEvent;
      const ev = events.find((x, i) => String(x.id || i) === id);
      if (!ev) return;
      const photos = normalizeEventPhotos(ev);
      const photosHtml = photos
        .map(
          (item, idx) => `
          <figure style="margin:0;padding:12px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);">
            <img src="${escapeHtml(item.url)}" alt="Foto ${idx + 1}" style="width:100%;border-radius:10px;display:block;" />
            ${
              item.testo
                ? `<figcaption style="margin-top:10px;font-size:0.95rem;line-height:1.45;color:#e4eaf5;white-space:pre-line;">${escapeHtml(item.testo)}</figcaption>`
                : ""
            }
          </figure>`
        )
        .join("");

      const attachHtml = (ev.allegati || [])
        .map(
          (att) =>
            `<a href="${escapeHtml(att.url || att.dataUrl || "#")}" target="_blank" rel="noopener" class="ext-chip">📎 ${escapeHtml(att.nome || "Allegato")}</a>`
        )
        .join("");
      openReader(
        ev.titolo,
        `
        <p><strong>Data:</strong> ${escapeHtml(ev.data || "Non indicata")} · <strong>Luogo:</strong> ${escapeHtml(ev.luogo || "Non indicato")}</p>
        <p style="white-space:pre-line;">${escapeHtml(ev.descrizione || "Nessuna descrizione aggiuntiva inserita.")}</p>
        ${photosHtml ? `<div class="stack-list" style="margin-top:14px;">${photosHtml}</div>` : ""}
        ${attachHtml ? `<div class="links-wrap" style="margin-top:12px;">${attachHtml}</div>` : ""}
      `
      );
    });
  });
}
function renderPage2Uscite() {
  const photographers = appState.fotografiWeekend || [];
  const baseOptions = [...((appState.sondaggioMeta && appState.sondaggioMeta.opzioni) || [])];
  const autoAddedPlaces = [];

  photographers.forEach((ph) => {
    const place = String(ph.luogo || "").trim();
    if (!place) return;
    const exists = baseOptions.some((opt) => String(opt.luogo || opt.nome || "").trim().toLowerCase() === place.toLowerCase());
    if (!exists) {
      const autoId = "auto_photo_" + place.toLowerCase().replace(/[^a-z0-9]/g, "_");
      baseOptions.push({
        id: autoId,
        nome: place,
        luogo: place,
        autoAddedForPhoto: true
      });
      autoAddedPlaces.push(place);
    }
  });

  const autoAlert = document.getElementById("pollAutoAlert");
  if (autoAddedPlaces.length) {
    autoAlert.classList.remove("hidden");
    autoAlert.textContent = `📸 Mete aggiunte automaticamente al sondaggio perché nel weekend saranno presenti i fotografi: ${autoAddedPlaces.join(", ")}.`;
  } else {
    autoAlert.classList.add("hidden");
  }

  document.getElementById("pollTitle").textContent = (appState.sondaggioMeta && appState.sondaggioMeta.titolo) || "Sondaggio Uscita Weekend";

  const pollList = document.getElementById("pollOptionsList");
  const votesMap = appState.votiDomenica || {};
  const totalVotes = Object.values(votesMap).reduce((acc, n) => acc + (Number(n) || 0), 0);
  const canVote = Boolean(sessionUser && sessionUser.approved);
  const pollClosed = Boolean(appState.avvisoUscitaUfficiale && appState.avvisoUscitaUfficiale.attivo);
  const myVote = canVote ? (appState.votiPerUtente || {})[sessionUser.username] : null;

  if (!baseOptions.length) {
    pollList.innerHTML = `<p class="card-desc">Nessuna meta inserita al momento nel sondaggio.</p>`;
  } else {
    const topNotice = !canVote
      ? `<div class="info-banner" style="margin-bottom:10px;cursor:pointer;" id="pollLoginHint">🔒 Voto riservato ai membri approvati F.G.B. <strong>Tocca qui per accedere</strong> e votare la meta.</div>`
      : pollClosed
        ? `<div class="info-banner" style="margin-bottom:10px;">🏁 Sondaggio chiuso: uscita domenicale già confermata!</div>`
        : `<div class="hint-text" style="margin-bottom:10px;">Tocca una meta per votarla, oppure tocca di nuovo la tua scelta per rimuovere il voto.</div>`;

    pollList.innerHTML = topNotice + baseOptions
      .map((opt, idx) => {
        const optPlace = String(opt.luogo || opt.nome || "").trim();
        const optId = String(opt.id || optPlace || `meta_${idx}`);
        const matchingPhoto = photographers.find(
          (ph) => String(ph.luogo || "").trim().toLowerCase() === optPlace.toLowerCase()
        );
        const count = Number(votesMap[optId] || 0);
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isMyVote = canVote && myVote === optId;
        const clickable = canVote && !pollClosed;

        return `
        <div class="poll-option ${isMyVote ? "voted" : ""}"
             role="${clickable ? "button" : "region"}"
             tabindex="${clickable ? "0" : "-1"}"
             data-vote-id="${escapeHtml(optId)}"
             style="${clickable ? "cursor:pointer;user-select:none;" : "cursor:default;"}">
          <div class="card-head" style="margin-bottom:4px;">
            <strong>${isMyVote ? "✅ " : ""}${escapeHtml(opt.nome || optPlace)}</strong>
            <span>${pct}% (${count} voti)</span>
          </div>
          ${
            matchingPhoto
              ? `<div class="photo-match-badge">📷 Fotografi presenti ${matchingPhoto.orario ? "· " + escapeHtml(matchingPhoto.orario) : ""} ${matchingPhoto.nome ? "(" + escapeHtml(matchingPhoto.nome) + ")" : ""}</div>`
              : ""
          }
          ${
            opt.autoAddedForPhoto
              ? `<div class="hint-text" style="margin-top:4px;">Meta aggiunta automaticamente perché ci saranno i fotografi.</div>`
              : ""
          }
          <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
          ${
            clickable
              ? `<div class="hint-text" style="margin-top:6px;text-align:right;font-weight:600;color:${isMyVote ? "#ffbe2e" : "inherit"};">
                   ${isMyVote ? "Voto registrato · Tocca di nuovo per annullare" : "Tocca qui per votare questa meta"}
                 </div>`
              : ""
          }
        </div>`;
      })
      .join("");

    document.getElementById("pollLoginHint")?.addEventListener("click", () => openAuthModal("login"));

    if (canVote && !pollClosed) {
      const toggleVote = (metaId) => {
        if (!metaId) return;
        registerTapAndCheckSpam();

        const uname = sessionUser.username;
        appState.votiPerUtente = appState.votiPerUtente || {};
        appState.votiDomenica = appState.votiDomenica || {};
        const prev = appState.votiPerUtente[uname];
        let clearVote = false;

        if (prev === metaId) {
          if (appState.votiDomenica[prev] > 0) appState.votiDomenica[prev] -= 1;
          delete appState.votiPerUtente[uname];
          clearVote = true;
        } else {
          if (prev && appState.votiDomenica[prev] > 0) appState.votiDomenica[prev] -= 1;
          appState.votiPerUtente[uname] = metaId;
          appState.votiDomenica[metaId] = (appState.votiDomenica[metaId] || 0) + 1;
        }

        // Aggiornamento immediato a schermo (0 ms) + accodamento intelligente
        saveStateToLocalCache(appState);
        pendingQueue.vote = { voterId: uname, metaId: clearVote ? null : metaId, clearVote };
        scheduleQueueFlush();
        renderPage2Uscite();
      };

      pollList.querySelectorAll("[data-vote-id]").forEach((el) => {
        el.addEventListener("click", () => toggleVote(el.dataset.voteId));
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleVote(el.dataset.voteId);
          }
        });
      });
    }
  }

  const phListEl = document.getElementById("photographersList");
  if (!photographers.length) {
    phListEl.innerHTML = `<p class="card-desc">Nessun fotografo weekend inserito al momento da Admin.</p>`;
  } else {
    phListEl.innerHTML = photographers
      .map(
        (ph) => `
        <div class="item-card">
          <div class="card-head" style="margin-bottom:0;">
            <strong>📍 ${escapeHtml(ph.luogo)}</strong>
            <span class="badge-tag">${escapeHtml(ph.orario || "Weekend")}</span>
          </div>
          <div>${escapeHtml(ph.nome || "Fotografo")} ${ph.note ? "· " + escapeHtml(ph.note) : ""}</div>
          ${ph.link ? `<a href="${escapeHtml(ph.link)}" target="_blank" rel="noopener" class="ext-chip">Apri Pagina / Galleria</a>` : ""}
        </div>`
      )
      .join("");
  }

  const sitesEl = document.getElementById("photographerSitesList");
  const sites = appState.sitiFotografi || [];
  sitesEl.innerHTML = sites.length
    ? sites
        .map(
          (s) =>
            `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" class="ext-chip">📸 ${escapeHtml(s.nome || s.url)}</a>`
        )
        .join("")
    : `<span class="muted-tag">Nessun sito di riferimento configurato in Admin.</span>`;

  const allNews = appState.newsMotorsport || [];
  const filteredNews = allNews.filter((n) => currentNewsCat === "TUTTE" || String(n.categoria || "").toLowerCase() === currentNewsCat.toLowerCase());
  const newsEl = document.getElementById("newsList");

  if (!filteredNews.length) {
    newsEl.innerHTML = `<p class="card-desc">Nessuna notizia motorsport pubblicata in questa categoria.</p>`;
  } else {
    newsEl.innerHTML = filteredNews
      .map(
        (n, idx) => `
        <article class="item-card">
          <span class="badge-tag">${escapeHtml(n.categoria || "Motorsport")}</span>
          <h3>${escapeHtml(n.titolo)}</h3>
          <div class="muted-tag">${escapeHtml(n.data || "")}</div>
          <p class="card-desc">${escapeHtml((n.contenuto || "").slice(0, 130))}...</p>
          <button type="button" class="btn-outline" data-read-news="${escapeHtml(n.id || idx)}">Leggi Notizia Completa</button>
        </article>`
      )
      .join("");

    newsEl.querySelectorAll("[data-read-news]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.readNews;
        const item = filteredNews.find((x, i) => String(x.id || i) === id);
        if (!item) return;
        openReader(
          item.titolo,
          `
          <span class="badge-tag">${escapeHtml(item.categoria || "Motorsport")}</span>
          <div class="muted-tag">${escapeHtml(item.data || "")}</div>
          ${item.immagine ? `<img src="${escapeHtml(item.immagine)}" alt="" style="width:100%;border-radius:12px;" />` : ""}
          <p style="white-space:pre-line;">${escapeHtml(item.contenuto || "")}</p>
        `
        );
      });
    });
  }

  const days = [
    { key: "venerdi", label: "Venerdì" },
    { key: "sabato", label: "Sabato" },
    { key: "domenica", label: "Domenica" }
  ];
  const rsvpGrid = document.getElementById("rsvpGrid");
  const isApprovedMember = Boolean(sessionUser && sessionUser.approved);

  rsvpGrid.innerHTML = days
    .map((d) => {
      const dayMap = (appState.presenzeSettimana && appState.presenzeSettimana[d.key]) || {};
      const confirmed = Object.keys(dayMap).filter((u) => dayMap[u]);
      const amIIn = isApprovedMember && Boolean(dayMap[sessionUser.username]);
      return `
      <div class="rsvp-day">
        <div class="card-head">
          <strong>${d.label}</strong>
          <span class="badge-tag">${confirmed.length} presenti</span>
        </div>
        <p class="hint-text">${confirmed.length ? confirmed.map(escapeHtml).join(", ") : "Nessuna presenza confermata"}</p>
        ${
          isApprovedMember
            ? `<button type="button" class="${amIIn ? "btn-accent" : "btn-outline"}" style="margin-top:8px;width:100%;" data-rsvp-day="${d.key}">${amIIn ? "✓ Presente (Annulla)" : "Conferma Presenza"}</button>`
            : `<p class="hint-text" style="margin-top:8px;">Accedi come membro approvato per segnare presenza.</p>`
        }
      </div>`;
    })
    .join("");

  rsvpGrid.querySelectorAll("[data-rsvp-day]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!isApprovedMember) return;
      registerTapAndCheckSpam();
      const dayKey = btn.dataset.rsvpDay;
      const uname = sessionUser.username;
      appState.presenzeSettimana = appState.presenzeSettimana || { venerdi: {}, sabato: {}, domenica: {} };
      appState.presenzeSettimana[dayKey] = appState.presenzeSettimana[dayKey] || {};
      const nextVal = !Boolean(appState.presenzeSettimana[dayKey][uname]);
      appState.presenzeSettimana[dayKey][uname] = nextVal;

      saveStateToLocalCache(appState);
      pendingQueue.rsvp[dayKey] = { username: uname, dayKey, val: nextVal };
      scheduleQueueFlush();
      renderPage2Uscite();
    });
  });

  renderSpecialInitiatives();

  const puntelli = appState.puntelliUfficiali || [];
  document.getElementById("puntelliBlock").innerHTML = puntelli.length
    ? `<h3>Puntelli Ufficiali</h3><div class="links-wrap">${puntelli
        .map((p) => `<span class="ext-chip">📍 ${escapeHtml(p.nome)} ${p.orario ? "(" + escapeHtml(p.orario) + ")" : ""}</span>`)
        .join("")}</div>`
    : "";
}
function renderPage3Store() {
  const products = appState.storeProdotti || [];
  const storeGrid = document.getElementById("storeGrid");

  storeGrid.innerHTML = products
    .map((prod) => {
      const sizes = Array.isArray(prod.taglie) ? prod.taglie : [];
      return `
      <article class="item-card">
        ${prod.foto ? `<img src="${escapeHtml(prod.foto)}" alt="${escapeHtml(prod.nome)}" class="item-cover" />` : ""}
        <div class="card-head" style="margin-bottom:0;">
          <h3>${escapeHtml(prod.nome)}</h3>
          <span class="badge-tag">${escapeHtml(prod.prezzo)}</span>
        </div>
        ${prod.descrizione ? `<p class="card-desc">${escapeHtml(prod.descrizione)}</p>` : ""}
        ${
          sizes.length
            ? `<select data-size-for="${escapeHtml(prod.id)}">${sizes
                .map((s) => `<option value="${escapeHtml(s)}">Taglia ${escapeHtml(s)}</option>`)
                .join("")}</select>`
            : ""
        }
        <button type="button" class="btn-whatsapp" data-order-prod="${escapeHtml(prod.id)}">Prenota su WhatsApp</button>
      </article>`;
    })
    .join("");

  storeGrid.querySelectorAll("[data-order-prod]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prod = products.find((p) => p.id === btn.dataset.orderProd);
      if (!prod) return;
      const sizeSel = storeGrid.querySelector(`[data-size-for="${prod.id}"]`);
      const taglia = sizeSel ? ` - Taglia: ${sizeSel.value}` : "";
      const rider = sessionUser ? sessionUser.nome || sessionUser.username : "Ospite";
      const msg = encodeURIComponent(`Ciao Staff FGB! Vorrei prenotare: ${prod.nome} (${prod.prezzo})${taglia}. Rider: ${rider}`);
      window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${msg}`, "_blank", "noopener");
    });
  });

  const approvedMerc = (appState.mercatinoApprovati || []).filter(
    (item) => currentMercCat === "Tutti" || item.categoria === currentMercCat
  );
  const mercEl = document.getElementById("mercatinoList");

  if (!approvedMerc.length) {
    mercEl.innerHTML = `<p class="card-desc">Nessun annuncio approvato presente in questa categoria.</p>`;
  } else {
    mercEl.innerHTML = approvedMerc
      .map(
        (m) => `
        <article class="item-card">
          ${m.foto ? `<img src="${escapeHtml(m.foto)}" alt="${escapeHtml(m.titolo)}" class="item-cover" />` : ""}
          <span class="badge-tag">${escapeHtml(m.categoria)}</span>
          <h3>${escapeHtml(m.titolo)}</h3>
          <strong>${escapeHtml(m.prezzo)}</strong>
          <p class="card-desc">${escapeHtml(m.descrizione || "")}</p>
          <div class="muted-tag">Inserzionista: ${escapeHtml(m.autore || "Rider")} · Contatto: ${escapeHtml(m.contatto || "")}</div>
        </article>`
      )
      .join("");
  }
}

function renderPage4Partners() {
  const level = getUserLevel();
  const explain = document.getElementById("partnerLevelExplanation");
  if (level === "Ospite") {
    explain.innerHTML = `Stai navigando come <strong>Ospite</strong>: gli sconti riservati sono visibili in grigio con <strong>✖</strong>. Accedi e attendi l'approvazione Admin per sbloccare i vantaggi <strong>VIP</strong> o <strong>FUORIGIRI</strong>.`;
  } else if (level === "VIP") {
    explain.innerHTML = `Livello attivo: <strong>VIP</strong>. Hai sbloccato gli sconti base; i vantaggi superiori del livello massimo <strong>FUORIGIRI</strong> restano in grigio con <strong>✖</strong>.`;
  } else {
    explain.innerHTML = `Livello attivo: <strong>FUORIGIRI</strong>. Hai sbloccato la card massima con tutti i vantaggi presso i partner ufficiali.`;
  }

  const grid = document.getElementById("partnersGrid");
  const partners = appState.partners || [];

  grid.innerHTML = partners
    .map((p) => {
      const vipText = p.scontoVip || "Vantaggio VIP da configurare in Admin";
      const fgText = p.scontoFuorigiri || "Vantaggio massimo FUORIGIRI da configurare in Admin";

      let canSeeAttachment = false;
      if (p.allegato && (p.allegato.url || p.allegato.dataUrl)) {
        const allowedUsers = Array.isArray(p.allegato.allowedUsers) ? p.allegato.allowedUsers : [];
        const allowedLevels = Array.isArray(p.allegato.allowedLevels) ? p.allegato.allowedLevels : [];
        if (sessionUser && allowedUsers.includes(sessionUser.username)) canSeeAttachment = true;
        if (allowedLevels.includes(level)) canSeeAttachment = true;
      }

      let benefitsHtml = "";
      if (level === "Ospite") {
        benefitsHtml = `
          <div class="benefit-box benefit-locked"><span class="lock-x">✖</span><strong>Vantaggio VIP:</strong> ${escapeHtml(vipText)}</div>
          <div class="benefit-box benefit-locked"><span class="lock-x">✖</span><strong>Vantaggio FUORIGIRI:</strong> ${escapeHtml(fgText)}</div>
        `;
      } else if (level === "VIP") {
        benefitsHtml = `
          <div class="benefit-box benefit-unlocked">✓ <strong>Sconto Base VIP Attivo:</strong> ${escapeHtml(vipText)}</div>
          <div class="benefit-box benefit-locked"><span class="lock-x">✖</span><strong>Livello FUORIGIRI:</strong> ${escapeHtml(fgText)}</div>
        `;
      } else {
        benefitsHtml = `
          <div class="benefit-box benefit-fuorigiri">★ <strong>CARD MASSIMA FUORIGIRI SBLOCCATA:</strong> ${escapeHtml(fgText)}</div>
        `;
      }

      return `
      <article class="item-card">
        ${p.logo ? `<img src="${escapeHtml(p.logo)}" alt="${escapeHtml(p.nome)}" class="item-cover" style="height:110px;object-fit:contain;" />` : ""}
        <div class="card-head" style="margin-bottom:0;">
          <h3>${escapeHtml(p.nome)}</h3>
          ${p.settore ? `<span class="badge-tag">${escapeHtml(p.settore)}</span>` : ""}
        </div>
        <p class="card-desc">${escapeHtml(p.descrizione || "Attività e dettagli configurabili dal Portale Admin.")}</p>
        ${benefitsHtml}
        ${
          canSeeAttachment
            ? `<a href="${escapeHtml(p.allegato.url || p.allegato.dataUrl)}" target="_blank" rel="noopener" class="ext-chip">📎 ${escapeHtml(p.allegato.nome || "Allegato Riservato Partner")}</a>`
            : ""
        }
      </article>`;
    })
    .join("");
}

function renderPage5Box() {
  const level = getUserLevel();
  const passportEl = document.getElementById("passportCard");

  if (level === "Ospite") {
    passportEl.innerHTML = `
      <div class="card-head">
        <h2>Passaporto Digitale Rider</h2>
        <span class="level-pill level-ospite">Ospite · Non Attivo</span>
      </div>
      <p class="card-desc">Il Passaporto Digitale con i vantaggi attivi si sblocca dopo la registrazione e l'approvazione da parte dell'Admin.</p>
      <button type="button" class="btn-accent" id="btnBoxLogin">Accedi o Richiedi Registrazione</button>
    `;
    document.getElementById("btnBoxLogin")?.addEventListener("click", () => openAuthModal("register"));
  } else {
    passportEl.innerHTML = `
      <div class="card-head">
        <h2>Passaporto Digitale · ${escapeHtml(sessionUser.nome || sessionUser.username)}</h2>
        <span class="level-pill level-${level.toLowerCase()}">${escapeHtml(level)}</span>
      </div>
      <p class="card-desc">Mostra questa schermata presso i Partner Ufficiali FGB per applicare i vantaggi riservati al livello <strong>${escapeHtml(level)}</strong>.</p>
      <div class="stats-grid">
        <div class="stat-box"><div class="stat-val">${escapeHtml(sessionUser.username)}</div><div class="stat-lbl">Username</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(level)}</div><div class="stat-lbl">Livello Assegnato da Admin</div></div>
      </div>
    `;
  }

  const garageEl = document.getElementById("garageContent");
  if (!sessionUser || !sessionUser.approved) {
    garageEl.innerHTML = `<p class="card-desc">Accedi come membro approvato per visualizzare e gestire i dati della tua moto e le scadenze.</p>`;
  } else {
    garageEl.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box"><div class="stat-val" style="font-size:1rem;">${escapeHtml(sessionUser.moto || "Non impostata")}</div><div class="stat-lbl">Moto</div></div>
        <div class="stat-box"><div class="stat-val" style="font-size:1rem;">${escapeHtml(sessionUser.motoGomme || "-")}</div><div class="stat-lbl">Gomme / Pressioni</div></div>
        <div class="stat-box"><div class="stat-val" style="font-size:1rem;">${escapeHtml(sessionUser.scadenzaAssicurazione || "-")}</div><div class="stat-lbl">Scadenza Assicurazione</div></div>
        <div class="stat-box"><div class="stat-val" style="font-size:1rem;">${escapeHtml(sessionUser.scadenzaRevisione || "-")}</div><div class="stat-lbl">Scadenza Revisione</div></div>
      </div>
    `;
  }

  const rules = appState.regolamentoClub || [];
  document.getElementById("clubRulesList").innerHTML = rules.length
    ? rules.map((r, i) => `<div class="item-card"><strong>${i + 1}. ${escapeHtml(r.titolo || "Regola")}</strong><p class="card-desc">${escapeHtml(r.testo || "")}</p></div>`).join("")
    : `<p class="card-desc">Regolamento ufficiale in aggiornamento dal Portale Admin.</p>`;
}

function renderPage6Fuorigiri() {
  const level = getUserLevel();
  const container = document.getElementById("fuorigiriVaultContainer");
  const perks = appState.vantaggiFuorigiri || [];

  if (level === "FUORIGIRI") {
    container.innerHTML = `
      <div class="vault-unlocked">
        <span class="badge-tag badge-featured">ACCESSO CONFERMATO · LIVELLO MASSIMO</span>
        <h2 style="margin-top:8px;font-family:var(--font-display);color:var(--gold);">Benvenuto nell'Area FUORIGIRI</h2>
        <p class="card-desc" style="color:#f5e6c8;margin-top:6px;">Tutti i vantaggi massimi del club e dei partner ufficiali sono attivi sul tuo profilo.</p>
        <div class="stack-list">
          ${
            perks.length
              ? perks.map((pk) => `<div class="benefit-box benefit-fuorigiri">★ <strong>${escapeHtml(pk.titolo)}</strong>: ${escapeHtml(pk.descrizione || "")}</div>`).join("")
              : `<div class="benefit-box benefit-fuorigiri">★ Tutti i vantaggi FUORIGIRI sono attivi sul tuo passaporto.</div>`
          }
        </div>
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="vault-locked">
        <div class="card-head">
          <h2><span class="lock-x">✖</span>Area Bloccata · Richiesto Livello FUORIGIRI</h2>
          <span class="level-pill level-${level.toLowerCase()}">Tuo livello: ${escapeHtml(level)}</span>
        </div>
        <p class="card-desc">Questa 6ª pagina è riservata esclusivamente ai membri con livello <strong>FUORIGIRI</strong> assegnato dall'Admin nel portale.</p>
        <div class="stack-list">
          ${
            perks.length
              ? perks.map((pk) => `<div class="benefit-box benefit-locked"><span class="lock-x">✖</span><strong>${escapeHtml(pk.titolo)}</strong>: ${escapeHtml(pk.descrizione || "")}</div>`).join("")
              : `<div class="benefit-box benefit-locked"><span class="lock-x">✖</span>Privilegi esclusivi FUORIGIRI bloccati</div>`
          }
        </div>
      </div>
    `;
  }
}

// ==================== MODALI, AUTH & AZIONI RAPIDE ====================
function openAuthModal(mode = "login") {
  const modal = document.getElementById("authModal");
  const feedback = document.getElementById("authFeedback");
  feedback.textContent = "";
  modal.classList.remove("hidden");

  if (sessionUser && sessionUser.approved) {
    document.getElementById("loginForm").classList.add("hidden");
    document.getElementById("registerForm").classList.add("hidden");
    document.querySelector(".auth-tabs").classList.add("hidden");
    const box = document.getElementById("loggedAccountBox");
    box.classList.remove("hidden");
    document.getElementById("loggedAccountSummary").innerHTML = `Connesso come <strong>${escapeHtml(sessionUser.nome || sessionUser.username)}</strong> · Livello: <strong>${escapeHtml(getUserLevel())}</strong>`;
    return;
  }

  document.querySelector(".auth-tabs").classList.remove("hidden");
  document.getElementById("loggedAccountBox").classList.add("hidden");
  switchAuthTab(mode);
}

function switchAuthTab(mode) {
  document.querySelectorAll(".auth-tab").forEach((t) => t.classList.toggle("active", t.dataset.authMode === mode));
  document.getElementById("loginForm").classList.toggle("hidden", mode !== "login");
  document.getElementById("registerForm").classList.toggle("hidden", mode !== "register");
}

function openReader(title, bodyHtml) {
  document.getElementById("readerTitle").textContent = title;
  document.getElementById("readerBody").innerHTML = bodyHtml;
  document.getElementById("readerModal").classList.remove("hidden");
}

function compressImageFile(file, maxLongSide = 1440, quality = 0.85, targetMaxBytes = 200 * 1024) {
  return new Promise((resolve) => {
    if (!file || !String(file.type || "").startsWith("image/")) {
      const fallbackReader = new FileReader();
      fallbackReader.onload = (ev) => resolve(ev.target.result);
      fallbackReader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width || maxLongSide;
        const origH = img.naturalHeight || img.height || maxLongSide;
        const longSide = Math.max(origW, origH);
        const scale = Math.min(1, maxLongSide / longSide);
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        let curCanvas = document.createElement("canvas");
        curCanvas.width = origW;
        curCanvas.height = origH;
        let curCtx = curCanvas.getContext("2d");
        curCtx.imageSmoothingEnabled = true;
        curCtx.imageSmoothingQuality = "high";
        curCtx.drawImage(img, 0, 0, origW, origH);

        while (curCanvas.width * 0.5 >= targetW && curCanvas.height * 0.5 >= targetH) {
          const halfCanvas = document.createElement("canvas");
          halfCanvas.width = Math.round(curCanvas.width * 0.5);
          halfCanvas.height = Math.round(curCanvas.height * 0.5);
          const halfCtx = halfCanvas.getContext("2d");
          halfCtx.imageSmoothingEnabled = true;
          halfCtx.imageSmoothingQuality = "high";
          halfCtx.drawImage(curCanvas, 0, 0, halfCanvas.width, halfCanvas.height);
          curCanvas = halfCanvas;
        }

        const finalCanvas = document.createElement("canvas");
        finalCanvas.width = targetW;
        finalCanvas.height = targetH;
        const finalCtx = finalCanvas.getContext("2d");
        finalCtx.imageSmoothingEnabled = true;
        finalCtx.imageSmoothingQuality = "high";
        finalCtx.drawImage(curCanvas, 0, 0, targetW, targetH);

        const supportsWebp = finalCanvas.toDataURL("image/webp", 0.5).startsWith("data:image/webp");
        const mime = supportsWebp ? "image/webp" : "image/jpeg";

        let q = quality;
        let dataUrl = finalCanvas.toDataURL(mime, q);
        while (dataUrl.length * 0.75 > targetMaxBytes && q > 0.68) {
          q = Number((q - 0.05).toFixed(2));
          dataUrl = finalCanvas.toDataURL(mime, q);
        }

        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        const r = new FileReader();
        r.onload = (ev) => resolve(ev.target.result);
        r.readAsDataURL(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const r = new FileReader();
      r.onload = (ev) => resolve(ev.target.result);
      r.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

function triggerSosGps() {
  const waNum = window.FGB_CONFIG.officialContacts.whatsappNumber;
  const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (${sessionUser.moto || "Moto non indicata"})` : "Ospite FGB";

  if (!navigator.geolocation) {
    const msg = encodeURIComponent(`🆘 SOS STRADA FGB · Rider: ${who}. GPS non disponibile sul dispositivo, contattatemi subito!`);
    window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const mapsLink = `https://maps.google.com/?q=${latitude},${longitude}`;
      const msg = encodeURIComponent(`🆘 SOS STRADA FGB · Rider: ${who}\nPosizione GPS: ${mapsLink}`);
      window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
    },
    () => {
      const msg = encodeURIComponent(`🆘 SOS STRADA FGB · Rider: ${who}. Impossibile rilevare coordinate automatiche, contattatemi subito!`);
      window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

// ==================== EVENT LISTENERS INIZIALIZZAZIONE ====================
document.addEventListener("DOMContentLoaded", () => {
  buildTachometerSectors();
  applyEngineMap(prevNonVr46Map);
  runDoubleStartupCheck();
  loadCockpitState();

  window.addEventListener("scroll", () => {
    updateTachoVisual(computeGearRpm(), currentGear);
  }, { passive: true });

  document.querySelectorAll("[data-map-btn]").forEach((btn) => {
    btn.addEventListener("click", () => applyEngineMap(btn.dataset.mapBtn));
  });
  document.getElementById("btnVr46").addEventListener("click", () => applyEngineMap("46"));
  document.getElementById("btnExitVr46").addEventListener("click", () => applyEngineMap(prevNonVr46Map || "ROAD"));

  document.querySelectorAll("[data-event-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentEventFilter = btn.dataset.eventFilter;
      document.querySelectorAll("[data-event-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderPage1Club();
    });
  });

  document.querySelectorAll("[data-news-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentNewsCat = btn.dataset.newsCat;
      document.querySelectorAll("[data-news-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      renderPage2Uscite();
    });
  });

  document.querySelectorAll("[data-merc-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentMercCat = btn.dataset.mercCat;
      document.querySelectorAll("[data-merc-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      renderPage3Store();
    });
  });

  document.getElementById("btnPartnerWa").addEventListener("click", () => {
    const brand = document.getElementById("inqBrand").value.trim();
    const sector = document.getElementById("inqSector").value.trim();
    const note = document.getElementById("inqNote").value.trim();
    const text = encodeURIComponent(`Richiesta Partnership FGB\nAzienda: ${brand}\nSettore: ${sector}\nNote: ${note}`);
    window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${text}`, "_blank", "noopener");
  });

  document.getElementById("btnPartnerMail").addEventListener("click", () => {
    const brand = document.getElementById("inqBrand").value.trim();
    const sector = document.getElementById("inqSector").value.trim();
    const note = document.getElementById("inqNote").value.trim();
    const subject = encodeURIComponent(`Richiesta Partnership FGB · ${brand}`);
    const body = encodeURIComponent(`Azienda: ${brand}\nSettore: ${sector}\nMessaggio: ${note}`);
    window.location.href = `mailto:${window.FGB_CONFIG.officialContacts.email}?subject=${subject}&body=${body}`;
  });

  document.getElementById("btnToggleMercatinoForm").addEventListener("click", () => {
    document.getElementById("mercatinoForm").classList.toggle("hidden");
  });

  document.getElementById("mercatinoForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById("mercPhotoInput");
    let fotoData = "";
    if (fileInput.files && fileInput.files[0]) {
      fotoData = await compressImageFile(fileInput.files[0]);
    }
    await postUserAction("mercatino_add", {
      titolo: document.getElementById("mercTitle").value.trim(),
      categoria: document.getElementById("mercCat").value,
      prezzo: document.getElementById("mercPrice").value.trim(),
      contatto: document.getElementById("mercContact").value.trim(),
      descrizione: document.getElementById("mercDesc").value.trim(),
      autore: sessionUser ? sessionUser.nome || sessionUser.username : "Ospite",
      foto: fotoData
    });
    e.target.reset();
    e.target.classList.add("hidden");
    openReader("Annuncio Inviato", "<p>Il tuo annuncio è stato inviato al Portale Admin e sarà visibile dopo l'approvazione.</p>");
  });

  document.getElementById("btnRequestUpgradeWa").addEventListener("click", () => {
    const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (livello attuale: ${getUserLevel()})` : "Ospite";
    const text = encodeURIComponent(`Ciao Staff FGB! Vorrei informazioni per tessera / upgrade livello. Rider: ${who}`);
    window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${text}`, "_blank", "noopener");
  });

  const fabBtn = document.getElementById("btnQuickFab");
  const quickMenu = document.getElementById("quickActionMenu");
  fabBtn.addEventListener("click", () => {
    fabBtn.classList.toggle("open");
    quickMenu.classList.toggle("hidden");
  });

  document.getElementById("btnQuickSos").addEventListener("click", () => {
    fabBtn.classList.remove("open");
    quickMenu.classList.add("hidden");
    triggerSosGps();
  });

  document.getElementById("btnQuickWa").addEventListener("click", () => {
    window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}`, "_blank", "noopener");
  });

  document.getElementById("btnQuickWaGroup")?.addEventListener("click", () => {
    window.open(window.FGB_CONFIG.officialContacts.whatsappGroupUrl || "https://chat.whatsapp.com/BSJu4Nxtct177UZXEaVQyP", "_blank", "noopener");
  });

  document.querySelectorAll("[data-jump-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      fabBtn.classList.remove("open");
      quickMenu.classList.add("hidden");
      navigateToGear(Number(btn.dataset.jumpPage));
    });
  });

  // Inserisce dinamicamente il campo Email obbligatorio nel form di registrazione
  const regFormEl = document.getElementById("registerForm");
  const regMotoEl = document.getElementById("regMoto");
  if (regFormEl && regMotoEl && !document.getElementById("regEmail")) {
    const emailInp = document.createElement("input");
    emailInp.type = "email";
    emailInp.id = "regEmail";
    emailInp.placeholder = "La tua Email (obbligatoria e univoca) *";
    emailInp.required = true;
    emailInp.autocomplete = "email";
    regFormEl.insertBefore(emailInp, regMotoEl);
  }

  document.getElementById("btnOpenAuth").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("btnBannerAuth").addEventListener("click", () => openAuthModal("register"));
  document.querySelectorAll(".auth-tab").forEach((t) => {
    t.addEventListener("click", () => switchAuthTab(t.dataset.authMode));
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.closeModal).classList.add("hidden");
    });
  });

  
async function computeClientPassHash(password) {
  const enc = new TextEncoder().encode("fgb_client_v1:" + String(password));
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function saveLocalAuthVerifier(username, passHash) {
  try {
    const map = JSON.parse(localStorage.getItem("fgb_local_auth_verifiers_v1") || "{}");
    map[username] = passHash;
    localStorage.setItem("fgb_local_auth_verifiers_v1", JSON.stringify(map));
  } catch (e) {}
}

function getLocalAuthVerifier(username) {
  try {
    const map = JSON.parse(localStorage.getItem("fgb_local_auth_verifiers_v1") || "{}");
    return map[username] || "";
  } catch (e) {
    return "";
  }
}

  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const feedback = document.getElementById("authFeedback");
    const uname = document.getElementById("loginUser").value.trim().toLowerCase();
    const pass = document.getElementById("loginPass").value;
    if (!uname || !pass) {
      feedback.textContent = "Inserisci username e password.";
      return;
    }
    feedback.textContent = "Verifica credenziali...";
    const passHash = await computeClientPassHash(pass);

    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "member",
          username: uname,
          password: pass
        })
      });
      clearTimeout(tid);
      const data = await res.json();
      if (!data.ok) {
        feedback.textContent = data.error || "Accesso negato.";
        return;
      }
      saveLocalAuthVerifier(uname, passHash);
      saveRiderSession(data.member, data.token || "");
      document.getElementById("authModal").classList.add("hidden");
      renderAll();
      return;
    } catch (err) {
      // Paracadute automatico: se il Worker è temporaneamente irraggiungibile/in timeout, verifica su Firebase/Supabase
      const cloudMember = appState.membri && appState.membri[uname];
      const savedVerifier = getLocalAuthVerifier(uname);
      if (cloudMember && cloudMember.approved === true && savedVerifier && savedVerifier === passHash) {
        saveRiderSession(cloudMember, "fallback_session");
        document.getElementById("authModal").classList.add("hidden");
        renderAll();
        return;
      }
      if (cloudMember && cloudMember.approved === true && !savedVerifier) {
        feedback.textContent = "Server primario momentaneamente occupato: riprova tra qualche minuto per il primo accesso da questo dispositivo.";
        return;
      }
      feedback.textContent = "Connessione al server di autenticazione lenta o non disponibile. Riprova tra poco.";
    }
  });

  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const feedback = document.getElementById("authFeedback");
    const rawUser = document.getElementById("regUser").value.trim().toLowerCase();
    const rawName = document.getElementById("regName").value.trim();
    const rawEmail = (document.getElementById("regEmail")?.value || "").trim().toLowerCase();
    const normName = (rawName || rawUser).toLowerCase().replace(/\s+/g, " ");

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      feedback.textContent = "Inserisci un indirizzo email valido.";
      return;
    }

    const alreadyExists = Object.values(appState.membri || {}).some((m) => {
      if (!m) return false;
      const mUser = String(m.username || "").trim().toLowerCase();
      const mName = String(m.nome || "").trim().toLowerCase().replace(/\s+/g, " ");
      const mEmail = String(m.email || "").trim().toLowerCase();
      return mUser === rawUser || (rawEmail && mEmail === rawEmail) || (normName.length >= 3 && (mName === normName || mUser === normName));
    }) || (appState.pendingMembers || []).some((p) => {
      if (!p) return false;
      const pUser = String(p.username || "").trim().toLowerCase();
      const pName = String(p.nome || "").trim().toLowerCase().replace(/\s+/g, " ");
      const pEmail = String(p.email || "").trim().toLowerCase();
      return pUser === rawUser || (rawEmail && pEmail === rawEmail) || (normName.length >= 3 && (pName === normName || pUser === normName));
    });

    if (alreadyExists) {
      feedback.textContent = "Esiste già un account attivo o una richiesta in attesa con questo nome, username o email.";
      return;
    }

    feedback.textContent = "Invio richiesta all'Admin...";
    const regPayload = {
      role: "register",
      username: rawUser,
      nome: rawName,
      email: rawEmail,
      moto: document.getElementById("regMoto").value.trim(),
      password: document.getElementById("regPass").value
    };
    const clientHash = await computeClientPassHash(regPayload.password);
    saveLocalAuthVerifier(rawUser, clientHash);

    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regPayload)
      });
      clearTimeout(tid);
      const data = await res.json();
      if (data.ok) {
        feedback.textContent = data.message;
        e.target.reset();
        return;
      }
      if (res.status === 409 || res.status === 400) {
        feedback.textContent = data.error || "Dati non validi o utente già registrato.";
        return;
      }
      throw new Error(data.error || "Worker quota");
    } catch (err) {
      // Supplenza automatica su Firebase Firestore se il server primario è pieno o non risponde
      const fbSpill = await pushSpilloverRegistrationToFirebase({
        username: rawUser,
        nome: rawName,
        email: rawEmail,
        moto: regPayload.moto,
        passwordClientHash: clientHash
      });
      if (fbSpill === "DUPLICATE") {
        feedback.textContent = "Esiste già una richiesta di registrazione in attesa a tuo nome.";
      } else if (fbSpill === true) {
        feedback.textContent = "Richiesta inviata tramite canale di riserva! Sarà visibile all'Admin per l'approvazione.";
        e.target.reset();
      } else {
        feedback.textContent = "Server temporaneamente occupato. Riprova tra qualche minuto.";
      }
    }
  });

  document.getElementById("btnLogout").addEventListener("click", () => {
    clearRiderSession();
    document.getElementById("authModal").classList.add("hidden");
    renderAll();
  });
});


function renderSpecialInitiatives() {
  const card = document.getElementById("specialInitiativesCard");
  const container = document.getElementById("specialInitiativesList");
  if (!card || !container) return;

  const initiatives = (Array.isArray(appState.iniziativeSpeciali) ? appState.iniziativeSpeciali : []).filter(
    (it) => it && it.visibile !== false
  );

  if (!initiatives.length) {
    card.classList.add("hidden");
    return;
  }

  card.classList.remove("hidden");
  const isApproved = Boolean(sessionUser && sessionUser.approved);

  container.innerHTML = initiatives
    .map((it) => {
      const options = Array.isArray(it.opzioni) && it.opzioni.length ? it.opzioni : ["Partecipo", "In forse"];
      const fields = Array.isArray(it.campiRichiesti) ? it.campiRichiesti : [];
      const risposteMap = it.risposte || {};
      const entries = Object.values(risposteMap);
      const myResp = isApproved ? risposteMap[sessionUser.username] : null;
      const isOpen = it.aperto !== false;

      const countsHtml = options
        .map((opt) => {
          const c = entries.filter((r) => r && r.opzione === opt).length;
          return `<span class="badge-tag">${escapeHtml(opt)}: <strong>${c}</strong></span>`;
        })
        .join(" ");

      const participantsPreview = entries.length
        ? `<div class="hint-text" style="margin-top:6px;"><strong>Aderenti (${entries.length}):</strong> ${entries
            .map((r) => `${escapeHtml(r.nome || r.username)} (${escapeHtml(r.opzione || "")})`)
            .join(", ")}</div>`
        : `<div class="hint-text" style="margin-top:6px;">Ancora nessun iscritto: sii il primo!</div>`;

      let actionBlock = "";
      if (!isOpen) {
        actionBlock = `<div class="info-banner" style="margin-top:8px;">🏁 Iscrizioni chiuse per questa iniziativa.</div>`;
      } else if (!isApproved) {
        actionBlock = `<div class="info-banner" style="margin-top:8px;cursor:pointer;" data-init-login="1">🔒 Accedi come pilota approvato FGB per votare e inviare i tuoi dati.</div>`;
      } else {
        const selectedOpt = myResp?.opzione || options[0];
        const savedData = myResp?.dati || {};

        const optsRadios = options
          .map(
            (opt) => `
            <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid ${selectedOpt === opt ? "var(--accent)" : "rgba(255,255,255,0.1)"};cursor:pointer;">
              <input type="radio" name="init_opt_${escapeHtml(it.id)}" value="${escapeHtml(opt)}" ${selectedOpt === opt ? "checked" : ""} style="width:auto;" />
              <span>${escapeHtml(opt)}</span>
            </label>`
          )
          .join("");

        const inputsHtml = fields
          .map((fLabel) => {
            const defaultVal =
              savedData[fLabel] !== undefined
                ? savedData[fLabel]
                : fLabel.toLowerCase().includes("moto")
                  ? sessionUser.moto || ""
                  : "";
            return `
            <input type="text"
                   data-init-field="${escapeHtml(fLabel)}"
                   placeholder="${escapeHtml(fLabel)} *"
                   value="${escapeHtml(defaultVal)}"
                   required />`;
          })
          .join("");

        actionBlock = `
          <form class="stack-form" data-init-form="${escapeHtml(it.id)}" style="margin-top:10px;">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">
              ${optsRadios}
            </div>
            ${inputsHtml}
            <div class="btn-row">
              <button type="submit" class="btn-accent">${myResp ? "✓ Aggiorna Adesione & Dati" : "Conferma Adesione & Invia Dati"}</button>
              ${
                myResp
                  ? `<button type="button" class="btn-outline" data-init-cancel="${escapeHtml(it.id)}">Annulla Iscrizione</button>`
                  : ""
              }
            </div>
          </form>`;
      }

      return `
      <article class="item-card" style="border-color:rgba(0,229,255,0.35);">
        <div class="card-head" style="margin-bottom:4px;">
          <h3>${escapeHtml(it.titolo)}</h3>
          ${it.data ? `<span class="badge-tag">📅 ${escapeHtml(it.data)}</span>` : ""}
        </div>
        ${it.descrizione ? `<p class="card-desc" style="white-space:pre-line;">${escapeHtml(it.descrizione)}</p>` : ""}
        <div class="links-wrap" style="margin-top:6px;">${countsHtml}</div>
        ${participantsPreview}
        ${actionBlock}
      </article>`;
    })
    .join("");

  container.querySelectorAll("[data-init-login]").forEach((el) => {
    el.addEventListener("click", () => openAuthModal("login"));
  });

  container.querySelectorAll("[data-init-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isApproved) return;
      const initId = form.dataset.initForm;
      const checkedRadio = form.querySelector(`input[name="init_opt_${initId}"]:checked`);
      const chosenOpt = checkedRadio ? checkedRadio.value : "";
      const dati = {};
      form.querySelectorAll("[data-init-field]").forEach((inp) => {
        dati[inp.dataset.initField] = inp.value.trim();
      });

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const res = await postUserAction("initiative_rsvp", {
        initiativeId: initId,
        username: sessionUser.username,
        opzione: chosenOpt,
        dati
      });

      if (res && res.ok) {
        const target = (appState.iniziativeSpeciali || []).find((x) => x.id === initId);
        if (target) {
          target.risposte = target.risposte || {};
          target.risposte[sessionUser.username] = {
            username: sessionUser.username,
            nome: sessionUser.nome || sessionUser.username,
            opzione: chosenOpt,
            dati,
            updatedAt: new Date().toISOString()
          };
        }
        saveStateToLocalCache(appState);
        showCockpitToast("✓ Adesione e dati registrati con successo!", false);
        renderSpecialInitiatives();
      } else {
        showCockpitToast((res && res.error) || "Errore durante l'invio. Riprova.", true);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  });

  container.querySelectorAll("[data-init-cancel]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isApproved) return;
      const initId = btn.dataset.initCancel;
      btn.disabled = true;
      const res = await postUserAction("initiative_rsvp", {
        initiativeId: initId,
        username: sessionUser.username,
        remove: true
      });
      if (res && res.ok) {
        const target = (appState.iniziativeSpeciali || []).find((x) => x.id === initId);
        if (target && target.risposte) {
          delete target.risposte[sessionUser.username];
        }
        saveStateToLocalCache(appState);
        showCockpitToast("Iscrizione annullata.", false);
        renderSpecialInitiatives();
      } else {
        btn.disabled = false;
      }
    });
  });
}
