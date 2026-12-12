import {
  readFirebaseConfigDoc,
  readFirebaseMirrorState,
  readSupabaseBackupState,
  uploadImageToSupabaseStorage,
  applyProtectiveMediaMerge,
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
} from "./firebase-sync.js?v=24";

const SECTORS = [
  { gear: 1, label: "1ª CLUB" },
  { gear: 2, label: "2ª USCITE" },
  { gear: 3, label: "3ª STORE" },
  { gear: 4, label: "4ª PARTNER" },
  { gear: 5, label: "5ª BOX" },
  { gear: 6, label: "6ª FUORIGIRI" }
];

const CAMPANIA_ZONES = ["Caserta", "Napoli", "Benevento", "Avellino", "Salerno"];

const DEFAULT_FUORIGIRI_CONFIG = {
  sogliaPresenzeMaglia: 5,
  scontoEuroMaglia: 4,
  scontriniRichiestiFuorigiri: 3
};

let appState = mergeOfflineAndCloudState(null);

function mergeArrayById(baseArr, cloudArr, keyFn = (x) => x && (x.id || x.titolo || x.nome)) {
  const bList = Array.isArray(baseArr) ? baseArr : [];
  const cList = Array.isArray(cloudArr) ? cloudArr : [];
  if (cList.length === 0) return bList;
  const map = new Map();
  bList.forEach((item, idx) => {
    const k = keyFn(item) || ("b_" + idx);
    map.set(k, item);
  });
  cList.forEach((item, idx) => {
    const k = keyFn(item) || ("c_" + idx);
    const prev = map.get(k);
    map.set(k, prev && typeof prev === "object" && typeof item === "object" ? { ...prev, ...item } : item);
  });
  return Array.from(map.values());
}

function mergeOfflineAndCloudState(cloudData) {
  const base = structuredClone(window.FGB_DEFAULT_STATE);
  if (!cloudData || typeof cloudData !== "object") return base;

  const merged = { ...base, ...cloudData };

  merged.eventi = mergeArrayById(base.eventi, cloudData.eventi, (ev) => ev && ev.id);
  merged.storeProdotti = mergeArrayById(base.storeProdotti, cloudData.storeProdotti, (p) => p && (p.id || p.nome));
  merged.partners = mergeArrayById(base.partners, cloudData.partners, (p) => p && (p.id || p.nome));
  merged.vantaggiFuorigiri = mergeArrayById(base.vantaggiFuorigiri, cloudData.vantaggiFuorigiri, (v) => v && (v.id || v.titolo));
  merged.regolamentoClub = Array.isArray(cloudData.regolamentoClub) && cloudData.regolamentoClub.length
    ? cloudData.regolamentoClub
    : (base.regolamentoClub || []);

  if (!cloudData.clubStats || !Object.values(cloudData.clubStats).some(Boolean)) {
    merged.clubStats = base.clubStats;
  } else {
    merged.clubStats = { ...base.clubStats, ...cloudData.clubStats };
  }

  merged.fuorigiriConfig = {
    ...DEFAULT_FUORIGIRI_CONFIG,
    ...(base.fuorigiriConfig || {}),
    ...(cloudData.fuorigiriConfig || {})
  };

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

const RIDER_SESSION_KEY = "fgb_rider_session_v2";
const STATE_CACHE_KEY = "fgb_cockpit_state_cache_v2";
const GATE_CHOICE_KEY = "fgb_welcome_gate_choice_v1";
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
    sessionStorage.removeItem(GATE_CHOICE_KEY);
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

const pendingQueue = {
  vote: null,
  rsvp: {}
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
    syncAtomicVoteToFirebase(voteTask.voterId, voteTask.clearVote ? null : voteTask.metaId).catch(() => {});
    try {
      await fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        keepalive: useKeepalive,
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          type: "vote_poll",
          token: sessionToken,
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
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({ type: "rsvp", token: sessionToken, payload: rTask })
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
    ? "⏳ <strong>Salvato sul tuo dispositivo!</strong> Invio automatico appena la linea si libera."
    : "🔄 <strong>Modifiche salvate sul dispositivo:</strong> invio automatico al cloud tra pochi secondi...";
}

function scheduleQueueFlush() {
  saveStateToLocalCache(appState);
  saveToIndexedDbBackup("fgb_app_state_cache_v1", appState);
  updatePendingSyncBanner(true, Boolean(appState.emergencyProtocol?.active));
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushPendingQueue(false).then(() => updatePendingSyncBanner(false, false));
  }, 3500);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    flushPendingQueue(true);
  }
});
window.addEventListener("pagehide", () => flushPendingQueue(true));
window.addEventListener("online", () => flushPendingQueue(false));

function getUserLevel() {
  if (!sessionUser || !sessionUser.approved) return "Ospite";
  if (sessionUser.livello === "FUORIGIRI" && sessionUser.fuorigiriExpiresAt) {
    const exp = typeof sessionUser.fuorigiriExpiresAt === "number"
      ? sessionUser.fuorigiriExpiresAt
      : Date.parse(sessionUser.fuorigiriExpiresAt);
    if (!Number.isNaN(exp) && Date.now() > exp) {
      return sessionUser.hasOfficialJersey || sessionUser.previousLevel === "VIP" ? "VIP" : "Membro";
    }
  }
  if (sessionUser.livello === "Ospite") return "Membro";
  return ["Membro", "VIP", "FUORIGIRI"].includes(sessionUser.livello) ? sessionUser.livello : "VIP";
}

function getFuorigiriDaysLeft(member) {
  if (!member || member.livello !== "FUORIGIRI" || !member.fuorigiriExpiresAt) return null;
  const exp = typeof member.fuorigiriExpiresAt === "number"
    ? member.fuorigiriExpiresAt
    : Date.parse(member.fuorigiriExpiresAt);
  if (Number.isNaN(exp)) return null;
  const diff = Math.ceil((exp - Date.now()) / 86400000);
  return Math.max(0, diff);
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

// ==================== WELCOME GATE INIZIALE ====================
function initWelcomeGate() {
  const gate = document.getElementById("welcomeGateModal");
  if (!gate) return;

  if (sessionUser && sessionUser.approved) {
    gate.classList.add("hidden");
    return;
  }

  const alreadyChosen = sessionStorage.getItem(GATE_CHOICE_KEY);
  if (alreadyChosen === "guest") {
    gate.classList.add("hidden");
    return;
  }

  gate.classList.remove("hidden");

  document.getElementById("btnEnterAsGuest")?.addEventListener("click", () => {
    sessionStorage.setItem(GATE_CHOICE_KEY, "guest");
    gate.classList.add("hidden");
  });

  document.getElementById("btnEnterAsMember")?.addEventListener("click", () => {
    sessionStorage.setItem(GATE_CHOICE_KEY, "member_prompt");
    gate.classList.add("hidden");
    openAuthModal("login");
  });
}

// ==================== CONTAGIRI & STRISCIA LED ====================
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

function navigateToGear(gear, scrollTargetId = null) {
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
  if (scrollTargetId) {
    setTimeout(() => {
      document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  animateGearShift(startRpm, computeGearRpm(), currentGear, gear >= prevGear);
}

// ==================== MAPPE MOTORE & VR46 ====================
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

// ==================== SYNC DOPPIO MOTORE + SCUDO ANTI-SOVRASCRITTURA ====================
async function loadCockpitState() {
  const cached = loadStateFromLocalCache();
  if (cached && typeof cached === "object") {
    appState = mergeOfflineAndCloudState(cached);
    renderAll();
  }

  let loadedFromCloud = false;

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
    candidates.sort((a, b) => Math.max(Number(b._syncTs || 0), Number(b.updatedAt || 0)) - Math.max(Number(a._syncTs || 0), Number(a.updatedAt || 0)));
    const mergedTombstones = mergeDeletedTombstones(...candidates);
    const protectedIncoming = applyProtectiveMediaMerge(candidates[0], cached);
    const mergedObj = mergeOfflineAndCloudState(protectedIncoming);
    const filtered = applyTombstonesToMembers(mergedObj.membri, mergedObj.pendingMembers, mergedTombstones);
    mergedObj.membri = filtered.membri;
    mergedObj.pendingMembers = filtered.pendingMembers;
    mergedObj._deletedTombstones = mergedTombstones;
    appState = mergedObj;
    loadedFromCloud = true;
  }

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
  const workerPromise = (async () => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({ type, token: sessionToken, payload })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, status: res.status, error: data.error };
      return data;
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
  if (wRes && (wRes.status === 401 || wRes.status === 403 || wRes.status === 400)) {
    return wRes;
  }

  let sliceSnapshot = null;
  if (type === "mercatino_add") sliceSnapshot = appState.mercatinoPending || [];
  if (type === "proposal_add") sliceSnapshot = appState.proposteGiri || [];
  if (type === "receipt_submit") sliceSnapshot = appState.scontriniPending || [];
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

  return { ok: false, error: "Server momentaneamente occupato o offline." };
}

// ==================== SONDAGGI INTELLIGENTI & TIMING ITALIA ====================
function getItalyNowInfo() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    weekday: parts.weekday,
    hour: Number(parts.hour || 0)
  };
}

function renderHomeSmartPanels() {
  const reminderSlot = document.getElementById("homeSundayReminderSlot");
  const pollSlot = document.getElementById("homeSmartPollSlot");
  const isApproved = Boolean(sessionUser && sessionUser.approved);
  const it = getItalyNowInfo();

  if (reminderSlot) {
    const pollSilenced = Boolean(appState.sondaggioSilenziatoSettimana);
    const pollClosed = Boolean(appState.avvisoUscitaUfficiale && appState.avvisoUscitaUfficiale.attivo);
    const hasVotedSunday = isApproved && Boolean((appState.votiPerUtente || {})[sessionUser.username]);
    if (isApproved && !pollSilenced && !pollClosed && !hasVotedSunday) {
      reminderSlot.innerHTML = `
        <div class="sunday-urgent-reminder">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <strong style="color:#ffbe2e;font-size:0.95rem;">⚠️ Non hai ancora votato per l'Uscita di Domenica!</strong>
              <p class="card-desc" style="margin:4px 0 0;color:#f1f5f9;">Esprimi la tua preferenza (o seleziona <em>"❌ Non ci sono questa domenica"</em>) per non falsare il conteggio del gruppo.</p>
            </div>
            <button type="button" class="btn-accent" id="btnHomeJumpVote">Vota Ora →</button>
          </div>
        </div>
      `;
      document.getElementById("btnHomeJumpVote")?.addEventListener("click", () => navigateToGear(2));
    } else {
      reminderSlot.innerHTML = "";
    }
  }

  if (pollSlot) {
    const isBklfWindow = it.weekday === "Thu" || (it.weekday === "Fri" && it.hour < 20);
    const isAniceWindow = (it.weekday === "Fri" && it.hour >= 20) || (it.weekday === "Sat" && it.hour < 13);

    if (isBklfWindow || isAniceWindow) {
      const dayKey = isBklfWindow ? "venerdi" : "sabato";
      const title = isBklfWindow
        ? "🔥 Venerdì Sera · Raduno BKLF Academy"
        : "☕ Sabato Mattina · Anice Chill Ride";
      const desc = isBklfWindow
        ? "Sondaggio lampo aperto fino a venerdì alle 20:00: ci sei stasera al BKLF?"
        : "Sondaggio aperto fino a sabato mattina: ci becchiamo per un caffè e pieghe soft?";
      const dayMap = (appState.presenzeSettimana && appState.presenzeSettimana[dayKey]) || {};
      const count = Object.keys(dayMap).filter((u) => dayMap[u]).length;
      const amIIn = isApproved && Boolean(dayMap[sessionUser.username]);

      pollSlot.innerHTML = `
        <div class="smart-poll-banner">
          <div class="card-head" style="margin-bottom:4px;">
            <strong style="font-size:1rem;color:#fff;">${title}</strong>
            <span class="badge-tag">${count} confermati</span>
          </div>
          <p class="card-desc" style="margin:0 0 10px;">${desc}</p>
          ${
            isApproved
              ? `<button type="button" class="${amIIn ? "btn-accent" : "btn-primary-sm"}" id="btnSmartQuickRsvp" style="width:100%;padding:10px;">
                   ${amIIn ? "✓ Presenza Confermata (Tocca per annullare)" : "🏍️ Ci Sono! Conferma Presenza"}
                 </button>`
              : `<button type="button" class="btn-outline" id="btnSmartLoginPrompt" style="width:100%;">Accedi con Club Key per confermare presenza</button>`
          }
        </div>
      `;

      document.getElementById("btnSmartQuickRsvp")?.addEventListener("click", () => {
        const uname = sessionUser.username;
        appState.presenzeSettimana = appState.presenzeSettimana || { venerdi: {}, sabato: {}, domenica: {} };
        appState.presenzeSettimana[dayKey] = appState.presenzeSettimana[dayKey] || {};
        const nextVal = !Boolean(appState.presenzeSettimana[dayKey][uname]);
        appState.presenzeSettimana[dayKey][uname] = nextVal;
        saveStateToLocalCache(appState);
        pendingQueue.rsvp[dayKey] = { username: uname, dayKey, val: nextVal };
        scheduleQueueFlush();
        renderAll();
      });

      document.getElementById("btnSmartLoginPrompt")?.addEventListener("click", () => openAuthModal("login"));
    } else {
      pollSlot.innerHTML = "";
    }
  }

  const pinnedSlot = document.getElementById("homePinnedInitiativeSlot");
  if (pinnedSlot) {
    const pinnedList = (Array.isArray(appState.iniziativeSpeciali) ? appState.iniziativeSpeciali : []).filter(
      (it) => it && it.visibile !== false && it.inHome
    );
    if (!pinnedList.length) {
      pinnedSlot.innerHTML = "";
    } else {
      pinnedSlot.innerHTML = pinnedList.map((it) => {
        const risposte = Object.values(it.risposte || {});
        const myResp = isApproved ? (it.risposte || {})[sessionUser.username] : null;
        return `
          <div class="smart-poll-banner" style="border-color:rgba(0,229,255,0.5);">
            ${it.locandina ? `<img src="${escapeHtml(it.locandina)}" alt="${escapeHtml(it.titolo)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-bottom:10px;" />` : ""}
            <div class="card-head" style="margin-bottom:4px;">
              <strong style="font-size:1.02rem;color:#fff;">📌 ${escapeHtml(it.titolo)}</strong>
              <span class="badge-tag">${risposte.length} adesioni</span>
            </div>
            ${it.data ? `<div class="muted-tag" style="margin-bottom:4px;">📅 ${escapeHtml(it.data)}</div>` : ""}
            ${it.puntoIncontro ? `<div style="font-size:0.84rem;color:#e2e8f0;margin-bottom:4px;">📍 Ritrovo: <strong>${escapeHtml(it.puntoIncontro)}</strong> ${it.mapsUrl ? `<a href="${escapeHtml(it.mapsUrl)}" target="_blank" rel="noopener" class="ext-chip" style="padding:2px 8px;font-size:0.75rem;">Apri Maps</a>` : ""}</div>` : ""}
            <p class="card-desc" style="margin:4px 0 10px;">${escapeHtml(it.descrizione || "")}</p>
            <button type="button" class="btn-accent" data-jump-init="${escapeHtml(it.id)}" style="width:100%;padding:10px;">
              ${myResp ? `✓ Hai scelto: ${escapeHtml(myResp.opzione)} (Modifica / Dettagli)` : "🗳️ Vota e Segna Presenza Ora →"}
            </button>
          </div>
        `;
      }).join("");
      pinnedSlot.querySelectorAll("[data-jump-init]").forEach((b) => {
        b.addEventListener("click", () => navigateToGear(2, "specialInitiativesCard"));
      });
    }
  }

  const phCount = (appState.fotografiWeekend || []).length;
  const newsCount = (appState.newsMotorsport || []).length;
  const homePhotoEl = document.getElementById("homePhotoSummary");
  const homeNewsEl = document.getElementById("homeNewsSummary");
  if (homePhotoEl) {
    homePhotoEl.textContent = phCount > 0
      ? `${phCount} spot fotografi segnalati questo weekend`
      : "Controlla gli spot fotografi sui passi";
  }
  if (homeNewsEl) {
    homeNewsEl.textContent = `${newsCount} notizie MotoGP/CIV/SBK e iniziative attive`;
  }
}

// ==================== RENDER COMPLETO ====================
function renderAll() {
  renderHeaderAndAccess();
  renderPage1Club();
  renderPage2Uscite();
  renderPage3Store();
  renderPage4Partners();
  renderPage5Box();
  renderPage6Fuorigiri();
  renderOfficialSundayNotice();
  updateTachoVisual(computeGearRpm(), currentGear);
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
    greeting.textContent = `Ciao ${sessionUser.nome || sessionUser.username} · Tessera Attiva`;
    btnAuth.textContent = "Tessera";
    guestBanner.classList.add("hidden");
  } else {
    greeting.textContent = "Ospite · Digital Cockpit";
    btnAuth.textContent = "Accedi";
    guestBanner.classList.remove("hidden");
  }

  badge.textContent = level;
  badge.className = `level-pill level-${level.toLowerCase()}`;
}


function getVipReceiptProgress(memberObj) {
  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const required = Math.max(1, Number(cfg.scontriniRichiestiFuorigiri || 3));
  const verified = Math.max(0, Number(memberObj?.scontriniApprovatiCount || 0));
  const pendingList = Array.isArray(appState.scontriniPending) ? appState.scontriniPending : [];
  const myPending = memberObj?.username
    ? pendingList.filter((r) => r && String(r.username).toLowerCase() === String(memberObj.username).toLowerCase())
    : [];
  return { required, verified, pendingCount: myPending.length, myPending };
}

function renderHomeGrowthBanner() {
  const slot = document.getElementById("homeGrowthBannerSlot");
  if (!slot) return;
  const level = getUserLevel();
  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const targetPresenze = Math.max(1, Number(cfg.sogliaPresenzeMaglia || 5));
  const scontoEuro = Number(cfg.scontoEuroMaglia || 4);
  const myPresenze = sessionUser ? Number(sessionUser.presenzeCount || 0) : 0;
  const presPct = Math.min(100, Math.round((myPresenze / targetPresenze) * 100));

  if (level === "FUORIGIRI") {
    slot.innerHTML = `
      <div class="glass-card growth-banner-card fuorigiri-mode">
        <div class="card-head" style="margin-bottom:2px;">
          <span class="gear-chip" style="border-color:rgba(24,224,127,0.5);color:#18e07f;">STATUS MASSIMO ATTIVO</span>
          <span class="badge-tag" style="background:rgba(24,224,127,0.16);color:#18e07f;">🔥 FUORIGIRI</span>
        </div>
        <div class="growth-en-title">YOU ARE FUORIGIRI · TOP TIER</div>
        <p class="card-desc" style="margin:0 0 10px;">Hai sbloccato i vantaggi massimi del club, i codici sponsor dedicati e la priorità pista/eventi nella 6ª Marcia.</p>
        <button type="button" class="btn-accent" data-growth-jump="6">Apri i Tuoi Vantaggi in 6ª Marcia →</button>
      </div>
    `;
  } else if (level === "VIP") {
    const prog = getVipReceiptProgress(sessionUser);
    const pillsHtml = Array.from({ length: prog.required }, (_, i) => {
      if (i < prog.verified) {
        return `<div class="receipt-step-pill verified">✓ Scontrino ${i + 1} Verificato</div>`;
      }
      if (i < prog.verified + prog.pendingCount) {
        return `<div class="receipt-step-pill pending">⏳ Scontrino ${i + 1} In Verifica</div>`;
      }
      return `<div class="receipt-step-pill">🔒 Scontrino ${i + 1}</div>`;
    }).join("");

    slot.innerHTML = `
      <div class="glass-card growth-banner-card vip-mode">
        <div class="card-head" style="margin-bottom:2px;">
          <span class="gear-chip" style="border-color:rgba(251,191,36,0.5);color:#fbbf24;">PERCORSO VIP → FUORIGIRI</span>
          <span class="badge-tag">${prog.verified} / ${prog.required} verificati</span>
        </div>
        <div class="growth-en-title">WANT TO GO FUORIGIRI?</div>
        <p class="card-desc" style="margin:0 0 8px;">Hai già la <strong>Maglia Ufficiale FGB</strong>! Usa la tua tessera <strong>${prog.required} volte</strong> presso gli sponsor ufficiali e carica lo scontrino direttamente in app per ottenere la promozione a <strong>FUORIGIRI</strong>.</p>
        <div class="receipt-steps-pills">${pillsHtml}</div>
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn-accent" data-growth-jump="6">📸 Carica Scontrino &amp; Vedi Vantaggi (6ª Marcia)</button>
        </div>
      </div>
    `;
  } else {
    slot.innerHTML = `
      <div class="glass-card growth-banner-card">
        <div class="card-head" style="margin-bottom:2px;">
          <span class="gear-chip">UPGRADE TESSERA PILOTA</span>
          <span class="badge-tag">Maglia Ufficiale · 16€</span>
        </div>
        <div class="growth-en-title">WANT TO BECOME VIP?</div>
        <p class="card-desc" style="margin:0 0 10px;">Gli sconti reali presso gli sponsor ufficiali FGB si sbloccano esclusivamente con la <strong>Maglia Ufficiale FGB (16€)</strong>, nel rispetto di tutti i rider che l'hanno già acquistata.</p>
        <div class="btn-row">
          <button type="button" class="btn-accent" id="btnWantMagliaWa">👕 Richiedi Maglia Ufficiale (16€)</button>
          <button type="button" class="btn-outline" id="btnToggleMagliaDiscountInfo">Vuoi lo sconto sulla Maglia?</button>
        </div>
        <div id="magliaDiscountExplainBox" class="hidden" style="margin-top:12px;padding:12px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid rgba(0,229,255,0.28);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <strong style="color:#00e5ff;font-size:0.9rem;">🎯 Come sbloccare lo sconto (-${scontoEuro}€) sulla Maglia</strong>
            <span class="badge-tag">${myPresenze} / ${targetPresenze} presenze</span>
          </div>
          <p class="card-desc" style="margin:0 0 8px;">Partecipando alle uscite ufficiali e usando attivamente l'app, accumuli presenze automatiche nella tua scheda. Raggiunte <strong>${targetPresenze} presenze confermate dall'Admin</strong>, sblocchi lo sconto di <strong>-${scontoEuro}€</strong> (Maglia a <strong>${Math.max(1, 16 - scontoEuro)}€</strong> invece di 16€)!</p>
          <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${presPct}%"></div></div>
          ${!sessionUser ? `<p class="hint-text" style="margin:8px 0 0;">Accedi con la Chiave Membro (<code>FGB-2026-RIDER</code>) per tracciare le tue presenze in tempo reale.</p>` : ""}
        </div>
      </div>
    `;

    document.getElementById("btnWantMagliaWa")?.addEventListener("click", () => {
      const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (@${sessionUser.username})` : "Nuovo Rider";
      const msg = encodeURIComponent(`Ciao Staff FGB! Vorrei prendere la Maglia Ufficiale FGB (16€) per attivare il livello VIP. Rider: ${who}`);
      window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${msg}`, "_blank", "noopener");
    });

    document.getElementById("btnToggleMagliaDiscountInfo")?.addEventListener("click", () => {
      document.getElementById("magliaDiscountExplainBox")?.classList.toggle("hidden");
    });
  }

  slot.querySelectorAll("[data-growth-jump]").forEach((btn) => {
    btn.addEventListener("click", () => navigateToGear(Number(btn.dataset.growthJump)));
  });
}

function renderPage1Club() {
  renderHomeSmartPanels();

  const stats = appState.clubStats || {};
  const statItems = [
    { label: "Anno Fondazione", val: stats.annoFondazione || "2024" },
    { label: "Eventi & Raduni", val: stats.eventiRaduni || "1" },
    { label: "Rider Attivi", val: stats.riderAttivi || "80" },
    { label: "Partner Ufficiali", val: stats.partnerUfficiali || String((appState.partners || []).length) },
    { label: "Km Percorsi", val: stats.kmPercorsi || "20k+" }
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

  renderHomeGrowthBanner();

  const zonesEl = document.getElementById("campaniaZonesLeaderboard");
  if (zonesEl) {
    const counts = Object.fromEntries(CAMPANIA_ZONES.map((z) => [z, 0]));
    Object.values(appState.membri || {}).forEach((m) => {
      if (!m || !m.approved) return;
      const z = CAMPANIA_ZONES.find((cz) => cz.toLowerCase() === String(m.zona || "Caserta").trim().toLowerCase()) || "Caserta";
      counts[z] = (counts[z] || 0) + 1;
    });
    const maxZ = Math.max(1, ...Object.values(counts));
    const sortedZones = [...CAMPANIA_ZONES].sort((a, b) => counts[b] - counts[a]);

    zonesEl.innerHTML = sortedZones
      .map((z, idx) => {
        const c = counts[z];
        const pct = Math.max(6, Math.round((c / maxZ) * 100));
        return `
        <div class="zone-bar-row">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
            <strong>${idx === 0 && c > 0 ? "🏆 " : ""}${escapeHtml(z)}</strong>
            <span class="muted-tag">${c} rider registrati</span>
          </div>
          <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join("");
  }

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

  if (!baseOptions.some((o) => o && (o.id === "opt_non_ci_sono" || String(o.nome || "").toLowerCase().includes("non ci sono")))) {
    baseOptions.push({
      id: "opt_non_ci_sono",
      nome: "❌ Non ci sono questa domenica",
      luogo: "Assente",
      fixedAbsentOption: true
    });
  }

  const autoAlert = document.getElementById("pollAutoAlert");
  if (autoAddedPlaces.length) {
    autoAlert.classList.remove("hidden");
    autoAlert.textContent = `📸 Mete aggiunte automaticamente al sondaggio perché nel weekend saranno presenti i fotografi: ${autoAddedPlaces.join(", ")}.`;
  } else {
    autoAlert.classList.add("hidden");
  }

  document.getElementById("pollTitle").textContent = (appState.sondaggioMeta && appState.sondaggioMeta.titolo) || "Sondaggio Uscita Weekend";

  const pollList = document.getElementById("pollOptionsList");
  if (appState.sondaggioSilenziatoSettimana) {
    document.getElementById("pollTitle").textContent = "Sondaggio Domenicale · In Pausa";
    pollList.innerHTML = `<div class="info-banner">⏸️ <strong>Sondaggio mete domenica in pausa questa settimana</strong> (evento speciale o raduno dedicato in corso). Si riattiverà automaticamente martedì mattina!</div>`;
    const phListEl = document.getElementById("photographersList");
    if (phListEl && !(appState.fotografiWeekend || []).length) {
      phListEl.innerHTML = `<p class="card-desc">Nessun fotografo weekend inserito al momento da Admin.</p>`;
    }
    renderSpecialInitiatives();
    return;
  }
  const votesMap = appState.votiDomenica || {};
  const totalVotes = Object.values(votesMap).reduce((acc, n) => acc + (Number(n) || 0), 0);
  const canVote = Boolean(sessionUser && sessionUser.approved);
  const pollClosed = Boolean(appState.avvisoUscitaUfficiale && appState.avvisoUscitaUfficiale.attivo);
  const myVote = canVote ? (appState.votiPerUtente || {})[sessionUser.username] : null;

  const topNotice = !canVote
    ? `<div class="info-banner" style="margin-bottom:10px;cursor:pointer;" id="pollLoginHint">🔒 Voto riservato ai membri approvati F.G.B. <strong>Tocca qui per accedere</strong> e votare la meta.</div>`
    : pollClosed
      ? `<div class="info-banner" style="margin-bottom:10px;">🏁 Sondaggio chiuso: uscita domenicale già confermata!</div>`
      : `<div class="hint-text" style="margin-bottom:10px;">Tocca una meta per votarla, oppure seleziona "❌ Non ci sono questa domenica" se salti il giro.</div>`;

  pollList.innerHTML = topNotice + baseOptions
    .map((opt, idx) => {
      const optPlace = String(opt.luogo || opt.nome || "").trim();
      const optId = String(opt.id || optPlace || `meta_${idx}`);
      const matchingPhoto = opt.fixedAbsentOption
        ? null
        : photographers.find((ph) => String(ph.luogo || "").trim().toLowerCase() === optPlace.toLowerCase());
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
        <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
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

      saveStateToLocalCache(appState);
      pendingQueue.vote = { voterId: uname, metaId: clearVote ? null : metaId, clearVote };
      scheduleQueueFlush();
      renderPage2Uscite();
      renderHomeSmartPanels();
    };

    pollList.querySelectorAll("[data-vote-id]").forEach((el) => {
      el.addEventListener("click", () => toggleVote(el.dataset.voteId));
    });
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
  const defaultPhotoSites = [
    { nome: "FotoRadar", url: "https://www.fotoradar.it/" },
    { nome: "Road Shot", url: "https://www.roadshot.it/" }
  ];
  const customSites = Array.isArray(appState.sitiFotografi) ? appState.sitiFotografi : [];
  const mergedSites = [...defaultPhotoSites];
  customSites.forEach((s) => {
    const item = typeof s === "string" ? { nome: s, url: s } : s;
    if (!item || !item.url) return;
    if (!mergedSites.some((m) => m.url.toLowerCase() === item.url.toLowerCase())) {
      mergedSites.push(item);
    }
  });
  sitesEl.innerHTML = mergedSites
    .map(
      (s) =>
        `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" class="ext-chip">📸 ${escapeHtml(s.nome || s.url)}</a>`
    )
    .join("");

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
    { key: "venerdi", label: "Venerdì (BKLF)" },
    { key: "sabato", label: "Sabato (Anice Chill)" },
    { key: "domenica", label: "Domenica (Uscita)" }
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
            : `<p class="hint-text" style="margin-top:8px;">Accedi con Club Key per segnare presenza.</p>`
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
      renderHomeSmartPanels();
    });
  });

  renderSpecialInitiatives();

  const puntelli = appState.puntelliUfficiali || [];
  document.getElementById("puntelliBlock").innerHTML = puntelli.length
    ? `<h3>Bacheca Puntelli Ufficiali</h3><div class="links-wrap">${puntelli
        .map((p) => `<span class="ext-chip">📍 ${escapeHtml(p.nome)} ${p.orario ? "(" + escapeHtml(p.orario) + ")" : ""}</span>`)
        .join("")}</div>`
    : `<h3>Bacheca Puntelli Ufficiali</h3><p class="hint-text">Orari e punti di ritrovo ufficiali aggiornati dalla Direzione Gara prima di ogni uscita.</p>`;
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
    explain.innerHTML = `Stai navigando come <strong>Ospite</strong>: gli sconti riservati sono bloccati. Registrati con la Club Key o ottieni la Maglia Ufficiale / una Wildcard per sbloccare i vantaggi <strong>VIP</strong> o <strong>FUORIGIRI</strong>.`;
  } else if (level === "Membro") {
    explain.innerHTML = `Livello attivo: <strong>Membro FGB</strong>. Puoi votare le uscite e accumulare presenze per lo sconto maglia; gli sconti presso gli sponsor richiedono il livello <strong>VIP</strong> (Maglia Ufficiale) o <strong>FUORIGIRI</strong>.`;
  } else if (level === "VIP") {
    explain.innerHTML = `Livello attivo: <strong>VIP (Maglia Ufficiale)</strong>. Hai sbloccato gli sconti base; i vantaggi superiori del livello massimo <strong>FUORIGIRI</strong> sono visibili nell'Area Riservata (6ª Marcia).`;
  } else {
    explain.innerHTML = `Livello attivo: <strong>FUORIGIRI</strong>. Hai sbloccato la tessera massima con tutti i vantaggi e i codici attivi presso gli sponsor ufficiali.`;
  }

  const grid = document.getElementById("partnersGrid");
  const partners = appState.partners || [];

  grid.innerHTML = partners
    .map((p) => {
      const vipText = p.scontoVip || "Vantaggio VIP riservato ai possessori di Maglia FGB";
      const fgText = p.scontoFuorigiri || "Vantaggio massimo riservato ai piloti FUORIGIRI";

      let canSeeAttachment = false;
      if (p.allegato && (p.allegato.url || p.allegato.dataUrl)) {
        const allowedUsers = Array.isArray(p.allegato.allowedUsers) ? p.allegato.allowedUsers : [];
        const allowedLevels = Array.isArray(p.allegato.allowedLevels) ? p.allegato.allowedLevels : [];
        if (sessionUser && allowedUsers.includes(sessionUser.username)) canSeeAttachment = true;
        if (allowedLevels.includes(level)) canSeeAttachment = true;
      }

      let benefitsHtml = "";
      if (level === "Ospite" || level === "Membro") {
        benefitsHtml = `
          <div class="benefit-box benefit-locked"><span class="lock-x">🔒</span><strong>Vantaggio VIP:</strong> ${escapeHtml(vipText)}</div>
          <div class="benefit-box benefit-locked"><span class="lock-x">🔒</span><strong>Vantaggio FUORIGIRI:</strong> ${escapeHtml(fgText)}</div>
        `;
      } else if (level === "VIP") {
        benefitsHtml = `
          <div class="benefit-box benefit-unlocked">✓ <strong>Sconto Base VIP Attivo:</strong> ${escapeHtml(vipText)}</div>
          <div class="benefit-box benefit-locked"><span class="lock-x">🔒</span><strong>Livello FUORIGIRI:</strong> ${escapeHtml(fgText)}</div>
        `;
      } else {
        benefitsHtml = `
          <div class="benefit-box benefit-fuorigiri">★ <strong>TESSERA MASSIMA FUORIGIRI ATTIVA:</strong> ${escapeHtml(fgText)}</div>
        `;
      }

      return `
      <article class="item-card">
        ${p.logo ? `<img src="${escapeHtml(p.logo)}" alt="${escapeHtml(p.nome)}" class="item-cover" style="height:110px;object-fit:contain;" />` : ""}
        <div class="card-head" style="margin-bottom:0;">
          <h3>${escapeHtml(p.nome)}</h3>
          ${p.settore ? `<span class="badge-tag">${escapeHtml(p.settore)}</span>` : ""}
        </div>
        <p class="card-desc">${escapeHtml(p.descrizione || "Partner ufficiale Fuori Giri Bikers.")}</p>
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

// ==================== PAGINA 5: TESSERA PILOTA (RIDER CARD) + FOTO UNA TANTUM ====================
function buildRiderCardHtml(member, level, isStoryMode = false) {
  const streak = Math.max(1, Number(member.fuorigiriStreak || 1));
  const daysLeft = getFuorigiriDaysLeft(member);
  const isFuorigiri = level === "FUORIGIRI";
  const isStreak = isFuorigiri && streak >= 2;

  const tierClass = isStreak
    ? "tier-fuorigiri-streak"
    : (isFuorigiri ? "tier-fuorigiri-1" : "tier-vip");

  const tierBadge = isStreak
    ? `<span class="streak-pill-gold">🔥 STREAK ${streak}x · FUORIGIRI</span>`
    : (isFuorigiri
      ? `<span class="level-pill level-fuorigiri">FUORIGIRI · CICLO 1x</span>`
      : (level === "VIP"
        ? `<span class="level-pill level-vip">OFFICIAL RIDER · MAGLIA FGB</span>`
        : `<span class="level-pill level-ospite">MEMBRO FGB · RIDER ATTIVO</span>`));

  const photoUrl = member.riderPhotoUrl || "";
  const locked = Boolean(member.riderPhotoLocked && photoUrl);

  return `
    <div class="rider-license-card ${tierClass}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
        <span style="font-family:var(--font-display);font-size:0.74rem;letter-spacing:0.08em;color:#cbd5e1;">
          FGB RACING LICENSE · ${escapeHtml(member.zona || "CAMPANIA")}
        </span>
        ${tierBadge}
      </div>

      <div class="rider-card-top">
        <div class="rider-avatar-box">
          ${
            photoUrl
              ? `<img src="${escapeHtml(photoUrl)}" alt="Foto Pilota" />
                 ${locked ? `<span class="rider-photo-lock-badge">🔒 Verificata</span>` : ""}`
              : `<div style="text-align:center;padding:6px;font-size:0.7rem;color:#94a3b8;">
                   <div style="font-size:1.3rem;">🏍️</div>
                   <div>Foto Pilota</div>
                 </div>`
          }
        </div>

        <div style="min-width:0;flex:1;">
          <div style="font-family:var(--font-display);font-size:1.12rem;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${escapeHtml(member.nome || member.username)}
          </div>
          <div style="font-size:0.82rem;color:var(--accent);font-weight:700;">@${escapeHtml(member.username)}</div>
          <div style="font-size:0.84rem;color:#e2e8f0;margin-top:4px;">
            🏍️ ${escapeHtml(member.moto || "Moto non impostata")}
          </div>
          <div style="font-size:0.76rem;color:#94a3b8;margin-top:3px;">
            Presenze certificate: <strong style="color:#fff;">${Number(member.presenzeCount || 0)}</strong>
          </div>
        </div>
      </div>

      ${
        isFuorigiri && daysLeft !== null
          ? `<div style="margin-top:12px;padding:8px 12px;border-radius:10px;background:rgba(0,0,0,0.35);border:1px solid rgba(255,255,255,0.12);display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;">
               <span>⏳ Scadenza ciclo bimestrale:</span>
               <strong style="color:${daysLeft <= 7 ? "#ffbe2e" : "#18e07f"};">${daysLeft} giorni rimanenti</strong>
             </div>`
          : ""
      }

      ${
        !isStoryMode
          ? `<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
               ${
                 !locked
                   ? `<label class="btn-accent" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;">
                        📸 Carica Foto Ufficiale (Una Tantum)
                        <input type="file" id="riderOncePhotoInput" accept="image/*" style="display:none;" />
                      </label>`
                   : `<span class="hint-text">🔒 Foto ufficiale bloccata (sblocco solo da Admin in caso di errore).</span>`
               }
               <button type="button" class="btn-outline" id="btnOpenIgStoryCard" style="font-size:0.82rem;">
                 📲 Condividi Tessera su IG
               </button>
             </div>`
          : `<div style="margin-top:12px;text-align:right;font-size:0.72rem;color:#94a3b8;">
               @fuori.giri.bikers · Official Digital Cockpit
             </div>`
      }
    </div>
  `;
}

function renderPage5Box() {
  const level = getUserLevel();
  const passportEl = document.getElementById("passportCard");

  if (!sessionUser || !sessionUser.approved) {
    passportEl.innerHTML = `
      <div class="card-head">
        <h2>Tessera Pilota FGB</h2>
        <span class="level-pill level-ospite">Ospite · Non Attiva</span>
      </div>
      <p class="card-desc">La Tessera Pilota con cornice dinamica (VIP / FUORIGIRI) e foto verificata si attiva inserendo la tua <strong>Club Key</strong> o una <strong>Wildcard</strong>.</p>
      <button type="button" class="btn-accent" id="btnBoxLogin">Inserisci Club Key / Accedi</button>
    `;
    document.getElementById("btnBoxLogin")?.addEventListener("click", () => openAuthModal("register"));
  } else {
    passportEl.innerHTML = buildRiderCardHtml(sessionUser, level, false);

    const onceInput = document.getElementById("riderOncePhotoInput");
    if (onceInput) {
      onceInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!confirm("Confermi questa foto? Potrai caricarla UNA SOLA VOLTA e verrà bloccata sulla tua Tessera Pilota.")) {
          e.target.value = "";
          return;
        }
        showCockpitToast("Ottimizzazione foto 300×300px in corso...", false);
        const compressedDataUrl = await compressImageFile(file, 300, 0.8, 32 * 1024);
        const uploadedUrl = await uploadImageToSupabaseStorage(compressedDataUrl, `riders/${sessionUser.username}`);
        const finalUrl = uploadedUrl || compressedDataUrl;

        const res = await postUserAction("rider_photo_once", {
          username: sessionUser.username,
          photoUrl: finalUrl
        });

        if (res && res.ok) {
          sessionUser.riderPhotoUrl = finalUrl;
          sessionUser.riderPhotoLocked = true;
          if (appState.membri && appState.membri[sessionUser.username]) {
            appState.membri[sessionUser.username].riderPhotoUrl = finalUrl;
            appState.membri[sessionUser.username].riderPhotoLocked = true;
          }
          saveRiderSession(sessionUser);
          saveStateToLocalCache(appState);
          showCockpitToast("✓ Foto Pilota verificata e bloccata sulla Tessera!", false);
          renderPage5Box();
        } else {
          showCockpitToast((res && res.error) || "Impossibile salvare la foto. Riprova.", true);
        }
      });
    }

    document.getElementById("btnOpenIgStoryCard")?.addEventListener("click", () => {
      const modal = document.getElementById("igStoryModal");
      const target = document.getElementById("igStoryCardTarget");
      if (modal && target) {
        target.innerHTML = buildRiderCardHtml(sessionUser, level, true);
        modal.classList.remove("hidden");
      }
    });
  }

  const garageEl = document.getElementById("garageContent");
  if (!sessionUser || !sessionUser.approved) {
    garageEl.innerHTML = `<p class="card-desc">Accedi con la tua Club Key per gestire i dati della tua moto e le scadenze.</p>`;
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

  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const targetPresenze = Math.max(1, Number(cfg.sogliaPresenzeMaglia || 5));
  const scontoEuro = Number(cfg.scontoEuroMaglia || 4);
  const targetScontrini = Math.max(1, Number(cfg.scontriniRichiestiFuorigiri || 3));
  const myPresenze = sessionUser ? Number(sessionUser.presenzeCount || 0) : 0;
  const pct = Math.min(100, Math.round((myPresenze / targetPresenze) * 100));
  const unlockedMaglia = Boolean(sessionUser && myPresenze >= targetPresenze);
  const vipProg = sessionUser ? getVipReceiptProgress(sessionUser) : { verified: 0, pendingCount: 0, required: targetScontrini };
  const scontriniPct = Math.min(100, Math.round((vipProg.verified / targetScontrini) * 100));

  const clubRulesEl = document.getElementById("clubRulesList");
  if (clubRulesEl) {
    clubRulesEl.innerHTML = `
      <div class="item-card">
        <div class="card-head" style="margin-bottom:4px;">
          <strong>👕 Step 1 · Progressione Sconto Maglia Ufficiale (-${scontoEuro}€)</strong>
          <span class="badge-tag" style="${unlockedMaglia ? "color:#18e07f;border-color:rgba(24,224,127,0.45);" : ""}">${unlockedMaglia ? "✓ SBLOCCATO · " : ""}${myPresenze} / ${targetPresenze} presenze</span>
        </div>
        <p class="card-desc">Partecipa alle uscite ufficiali: raggiunte <strong>${targetPresenze} presenze certificate</strong>, sblocchi uno sconto reale di <strong>-${scontoEuro}€</strong> sulla Maglia Ufficiale FGB (16€ → <strong>${Math.max(1, 16 - scontoEuro)}€</strong>) per attivare il livello <strong>VIP</strong>.</p>
        <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
        ${!sessionUser ? `<p class="hint-text" style="margin-top:6px;">Accedi con la tua Club Key per tracciare in automatico le tue presenze.</p>` : ""}
      </div>
      <div class="item-card" style="margin-top:8px;">
        <div class="card-head" style="margin-bottom:4px;">
          <strong>🔥 Step 2 · Progressione VIP → FUORIGIRI (${targetScontrini} Scontrini)</strong>
          <span class="badge-tag" style="${level === "FUORIGIRI" ? "color:#18e07f;border-color:rgba(24,224,127,0.45);" : ""}">${level === "FUORIGIRI" ? "✓ FUORIGIRI ATTIVO" : `${vipProg.verified} / ${targetScontrini} verificati`}</span>
        </div>
        <p class="card-desc">Con la Maglia Ufficiale attiva, utilizza la tessera presso gli sponsor ufficiali <strong>${targetScontrini} volte</strong> e carica gli scontrini nella <strong>6ª Marcia</strong> per ottenere la promozione a <strong>FUORIGIRI</strong> (codici convenzione esclusivi, turni pista e priorità gadget).</p>
        <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${level === "FUORIGIRI" ? 100 : scontriniPct}%"></div></div>
      </div>
    `;
  }
}

// ==================== PAGINA 6: AREA RISERVATA FUORIGIRI & 3 STRADE PER SALIRE ====================
function renderPage6Fuorigiri() {
  const level = getUserLevel();
  const isFuorigiri = level === "FUORIGIRI";
  const isVip = level === "VIP";
  const container = document.getElementById("fuorigiriVaultContainer");
  const perks = appState.vantaggiFuorigiri || [];
  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const targetPresenze = Math.max(1, Number(cfg.sogliaPresenzeMaglia || 5));
  const scontoEuro = Number(cfg.scontoEuroMaglia || 4);
  const promoCodesText = String(cfg.codiciPromo || "").trim();
  const partners = Array.isArray(appState.partners) ? appState.partners : [];

  const perksHtml = perks.length
    ? perks
        .map((pk) => {
          const codeDisplay = isFuorigiri
            ? `<span style="display:inline-block;margin-top:6px;padding:4px 10px;border-radius:8px;background:rgba(24,224,127,0.18);border:1px solid rgba(24,224,127,0.45);color:#18e07f;font-weight:800;font-size:0.82rem;">✓ CODICE ATTIVO: ${escapeHtml(pk.codice || "MOSTRA TESSERA FUORIGIRI")}</span>`
            : `<span style="display:inline-block;margin-top:6px;padding:4px 10px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);color:#94a3b8;font-weight:700;font-size:0.78rem;">[🔒 SBLOCCA CON GRADO FUORIGIRI]</span>`;
          return `
          <div class="item-card" style="border-color:${isFuorigiri ? "rgba(251,191,36,0.45)" : "rgba(255,255,255,0.1)"};">
            <strong>★ ${escapeHtml(pk.titolo)}</strong>
            <p class="card-desc" style="margin:4px 0;">${escapeHtml(pk.descrizione || "")}</p>
            <div>${codeDisplay}</div>
          </div>`;
        })
        .join("")
    : `<p class="card-desc">I vantaggi esclusivi FUORIGIRI sono configurati dallo staff e visibili qui in tempo reale.</p>`;

  const extraCodesBox = promoCodesText
    ? `<div class="item-card" style="margin-top:10px;border-color:${isFuorigiri ? "#18e07f" : "rgba(255,255,255,0.14)"};">
         <strong>🎟️ Codici Convenzione &amp; Turni Pista del Bimestre</strong>
         <p class="card-desc" style="white-space:pre-line;margin-top:6px;">
           ${isFuorigiri ? escapeHtml(promoCodesText) : "[🔒 SBLOCCA CON GRADO FUORIGIRI] — I codici sconto riservati e le prenotazioni turni pista sono visibili ai piloti Fuorigiri attivi."}
         </p>
       </div>`
    : "";

  let vipReceiptSectionHtml = "";
  if (isVip && sessionUser) {
    const prog = getVipReceiptProgress(sessionUser);
    const pillsHtml = Array.from({ length: prog.required }, (_, i) => {
      if (i < prog.verified) {
        return `<div class="receipt-step-pill verified">✓ Scontrino ${i + 1} Approvato</div>`;
      }
      if (i < prog.verified + prog.pendingCount) {
        return `<div class="receipt-step-pill pending">⏳ Scontrino ${i + 1} In Verifica</div>`;
      }
      return `<div class="receipt-step-pill">🔒 Scontrino ${i + 1}</div>`;
    }).join("");

    const partnerOptions = partners
      .map((p) => `<option value="${escapeHtml(p.nome)}">${escapeHtml(p.nome)}${p.settore ? ` (${escapeHtml(p.settore)})` : ""}</option>`)
      .join("");

    const pendingListHtml = prog.myPending.length
      ? `<div class="sub-block">
           <strong>Scontrini in attesa di verifica Admin (${prog.myPending.length}):</strong>
           <div class="stack-list" style="margin-top:6px;">
             ${prog.myPending
               .map(
                 (r) => `
               <div class="item-card" style="padding:10px;">
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                   <strong>🧾 ${escapeHtml(r.sponsor)}</strong>
                   <span class="badge-tag" style="color:#ffbe2e;">⏳ In Verifica</span>
                 </div>
                 ${r.note ? `<div class="hint-text">${escapeHtml(r.note)}</div>` : ""}
               </div>`
               )
               .join("")}
           </div>
         </div>`
      : "";

    vipReceiptSectionHtml = `
      <div class="glass-card growth-banner-card vip-mode">
        <div class="card-head" style="margin-bottom:2px;">
          <span class="gear-chip" style="border-color:rgba(251,191,36,0.5);color:#fbbf24;">PROMOZIONE VIP → FUORIGIRI</span>
          <span class="badge-tag">${prog.verified} / ${prog.required} scontrini verificati</span>
        </div>
        <div class="growth-en-title">WANT TO GO FUORIGIRI?</div>
        <p class="card-desc">Usa la tua Tessera VIP <strong>${prog.required} volte</strong> presso gli sponsor ufficiali FGB e carica qui lo scatto dello scontrino dal telefono. Al <strong>3° scontrino verificato dall'Admin</strong> ottieni la promozione a <strong>FUORIGIRI</strong>!</p>

        <div class="receipt-steps-pills">${pillsHtml}</div>

        ${
          prog.verified >= prog.required
            ? `<div class="info-banner" style="border-color:#18e07f;color:#18e07f;">🎉 Hai raggiunto ${prog.verified}/${prog.required} scontrini verificati! L'Admin sta completando la promozione del tuo profilo a FUORIGIRI.</div>`
            : `<form id="vipReceiptUploadForm" class="stack-form" style="margin-top:12px;">
                 <label style="font-size:0.84rem;font-weight:700;color:#e2e8f0;">1. Seleziona lo Sponsor Ufficiale *</label>
                 <select id="receiptSponsorSelect" required>
                   <option value="">-- Scegli Sponsor FGB --</option>
                   ${partnerOptions}
                   <option value="Altro Partner Ufficiale FGB">Altro Partner Ufficiale FGB</option>
                 </select>
                 <input type="text" id="receiptNoteInput" placeholder="Note opzionali (es. data acquisto o servizio effettuato)" />
                 <label class="file-label">
                   2. Scatta o carica foto dello scontrino *:
                   <input type="file" id="receiptPhotoInput" accept="image/*" capture="environment" required />
                 </label>
                 <button type="submit" class="btn-accent" id="btnSubmitReceipt">📤 Invia Scontrino in Verifica (${prog.verified}/${prog.required})</button>
               </form>`
        }
        ${pendingListHtml}
      </div>
    `;
  } else if (!isFuorigiri) {
    vipReceiptSectionHtml = `
      <div class="glass-card growth-banner-card">
        <div class="card-head" style="margin-bottom:2px;">
          <span class="gear-chip">ACCESSO AL PERCORSO FUORIGIRI</span>
          <span class="badge-tag">Step 1: Maglia Ufficiale (16€)</span>
        </div>
        <div class="growth-en-title">WANT TO BECOME VIP FIRST?</div>
        <p class="card-desc">Per sbloccare gli sconti sponsor e accedere al percorso dei <strong>3 scontrini verso FUORIGIRI</strong>, serve prima la <strong>Maglia Ufficiale FGB (16€)</strong> (oppure accumulare ${targetPresenze} presenze per lo sconto di -${scontoEuro}€).</p>
        <button type="button" class="btn-accent" id="btnP6GetMagliaWa">👕 Richiedi Maglia Ufficiale allo Staff</button>
      </div>
    `;
  }

  container.innerHTML = `
    ${vipReceiptSectionHtml}

    <div class="glass-card" style="border-color:${isFuorigiri ? "#fbbf24" : "rgba(0,229,255,0.3)"};">
      <div class="card-head">
        <h2>${isFuorigiri ? "🔥 Grado FUORIGIRI Attivo" : "🔒 Anteprima Vantaggi & Convenzioni FUORIGIRI"}</h2>
        <span class="level-pill level-${level.toLowerCase()}">Tuo grado: ${escapeHtml(level)}</span>
      </div>
      <p class="card-desc">
        ${
          isFuorigiri
            ? "Tutti i codici convenzione sponsor, turni pista e priorità gadget sono sbloccati per il tuo ciclo attivo."
            : "Qui puoi leggere in anteprima tutti i vantaggi reali riservati ai piloti con grado FUORIGIRI attivo."
        }
      </p>
      <div class="stack-list" style="margin-top:10px;">
        ${perksHtml}
      </div>
      ${extraCodesBox}
    </div>

    <div class="glass-card">
      <div class="card-head">
        <h2>Come Salire di Grado (Le 3 Strade FGB)</h2>
        <span class="muted-tag">Percorso Ufficiale</span>
      </div>
      <div class="stack-list">
        <div class="item-card">
          <strong>1️⃣ Strada 1 — 3 Scontrini Sponsor (Riservata ai VIP con Maglia)</strong>
          <p class="card-desc">Usa la tua tessera VIP presso gli sponsor ufficiali FGB <strong>3 volte</strong> e carica la foto dello scontrino dall'app: alla 3ª verifica Admin ottieni la promozione a <strong>FUORIGIRI</strong>.</p>
        </div>
        <div class="item-card">
          <strong>2️⃣ Strada 2 — Il Merito su Strada &amp; Wildcard Bimestrale</strong>
          <p class="card-desc">Ogni bimestre premiamo anche il <strong>1° VIP in classifica presenze</strong> e mettiamo in palio <strong>1 Wildcard Fuorigiri (60 giorni)</strong> tramite contest IG (@fuori.giri.bikers).</p>
        </div>
        <div class="item-card">
          <strong>3️⃣ Strada 3 — Progressione Sconto Maglia (-${scontoEuro}€)</strong>
          <p class="card-desc">Partecipando alle uscite confermate accumuli presenze nella tua scheda: raggiunte <strong>${targetPresenze} presenze verificate</strong>, sblocchi uno sconto reale di <strong>-${scontoEuro}€</strong> sulla Maglia Ufficiale FGB (16€ → ${Math.max(1, 16 - scontoEuro)}€).</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById("btnP6GetMagliaWa")?.addEventListener("click", () => {
    const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (@${sessionUser.username})` : "Ospite";
    const msg = encodeURIComponent(`Ciao Staff FGB! Vorrei prendere la Maglia Ufficiale FGB (16€) per attivare il livello VIP. Rider: ${who}`);
    window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${msg}`, "_blank", "noopener");
  });

  const receiptForm = document.getElementById("vipReceiptUploadForm");
  if (receiptForm) {
    receiptForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sponsor = document.getElementById("receiptSponsorSelect")?.value.trim();
      const note = document.getElementById("receiptNoteInput")?.value.trim();
      const fileInp = document.getElementById("receiptPhotoInput");
      const submitBtn = document.getElementById("btnSubmitReceipt");
      if (!sponsor || !fileInp?.files?.[0]) {
        showCockpitToast("Seleziona lo sponsor e carica la foto dello scontrino.", true);
        return;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Compressione e invio foto...";
      }
      try {
        const compressed = await compressImageFile(fileInp.files[0], 1100, 0.82, 110 * 1024);
        const sbUrl = await uploadImageToSupabaseStorage(compressed, `scontrini/${sessionUser.username}`);
        const finalUrl = sbUrl || compressed;

        const res = await postUserAction("receipt_submit", {
          username: sessionUser.username,
          nome: sessionUser.nome || sessionUser.username,
          sponsor,
          note,
          photoUrl: finalUrl
        });

        if (res && res.ok) {
          appState.scontriniPending = Array.isArray(appState.scontriniPending) ? appState.scontriniPending : [];
          if (!res.spillover) {
            appState.scontriniPending.unshift({
              id: "rcp_" + Date.now(),
              username: sessionUser.username,
              nome: sessionUser.nome || sessionUser.username,
              sponsor,
              note,
              photoUrl: finalUrl,
              createdAt: new Date().toISOString()
            });
          }
          saveStateToLocalCache(appState);
          showCockpitToast("✓ Scontrino inviato in verifica all'Admin!", false);
          renderAll();
        } else {
          showCockpitToast((res && res.error) || "Errore durante l'invio dello scontrino.", true);
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
        }
      }
    });
  }
}

// ==================== MODALI, AUTH & UPLOAD SUPABASE STORAGE ====================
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
    document.getElementById("loggedAccountSummary").innerHTML = `Connesso come <strong>${escapeHtml(sessionUser.nome || sessionUser.username)}</strong> · Grado: <strong>${escapeHtml(getUserLevel())}</strong>`;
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

function compressImageFile(file, maxLongSide = 1280, quality = 0.84, targetMaxBytes = 180 * 1024) {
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
        while (dataUrl.length * 0.75 > targetMaxBytes && q > 0.65) {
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
  initWelcomeGate();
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
      const compressed = await compressImageFile(fileInput.files[0], 1000, 0.82, 140 * 1024);
      const sbUrl = await uploadImageToSupabaseStorage(compressed, "mercatino");
      fotoData = sbUrl || compressed;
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
    const text = encodeURIComponent(`Ciao Staff FGB! Vorrei informazioni per Maglia Ufficiale / Club Key. Rider: ${who}`);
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
      navigateToGear(Number(btn.dataset.jumpPage), btn.dataset.scrollTarget || null);
    });
  });

  document.getElementById("btnOpenAuth").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("btnBannerAuth").addEventListener("click", () => openAuthModal("register"));
  document.getElementById("btnCloseIgStory")?.addEventListener("click", () => {
    document.getElementById("igStoryModal")?.classList.add("hidden");
  });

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
      const cloudMember = appState.membri && appState.membri[uname];
      const savedVerifier = getLocalAuthVerifier(uname);
      if (cloudMember && cloudMember.approved === true && savedVerifier && savedVerifier === passHash) {
        saveRiderSession(cloudMember, "fallback_session");
        document.getElementById("authModal").classList.add("hidden");
        renderAll();
        return;
      }
      feedback.textContent = "Connessione al server di autenticazione lenta o non disponibile. Riprova tra poco.";
    }
  });

  document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const feedback = document.getElementById("authFeedback");
    const clubKey = (document.getElementById("regClubKey")?.value || "").trim().toUpperCase();
    const rawUser = document.getElementById("regUser").value.trim().toLowerCase();
    const rawName = document.getElementById("regName").value.trim();
    const rawPhone = (document.getElementById("regPhone")?.value || "").trim();
    const rawEmail = (document.getElementById("regEmail")?.value || "").trim().toLowerCase();
    const rawZona = document.getElementById("regZona")?.value || "Caserta";

    if (!clubKey) {
      feedback.textContent = "Inserisci la Chiave Membro (FGB-2026-RIDER) o la Club Key.";
      return;
    }
    if (!rawPhone || rawPhone.replace(/\D/g, "").length < 9) {
      feedback.textContent = "Inserisci un numero di telefono WhatsApp valido.";
      return;
    }
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      feedback.textContent = "Inserisci un indirizzo email valido.";
      return;
    }

    feedback.textContent = "Attivazione tessera sul server...";
    const regPayload = {
      role: "register",
      clubKey,
      username: rawUser,
      nome: rawName,
      telefono: rawPhone,
      email: rawEmail,
      zona: rawZona,
      moto: document.getElementById("regMoto").value.trim(),
      password: document.getElementById("regPass").value
    };
    const clientHash = await computeClientPassHash(regPayload.password);
    saveLocalAuthVerifier(rawUser, clientHash);

    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 6500);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regPayload)
      });
      clearTimeout(tid);
      const data = await res.json();
      if (data.ok) {
        if (data.autoApproved && data.member) {
          appState.membri = appState.membri || {};
          appState.membri[data.member.username] = data.member;
          saveRiderSession(data.member, data.token || "");
          saveStateToLocalCache(appState);
          e.target.reset();
          document.getElementById("authModal").classList.add("hidden");
          showCockpitToast(data.message || "✓ Tessera attivata! Benvenuto in FGB.", false);
          renderAll();
          return;
        }
        feedback.textContent = data.message;
        e.target.reset();
        return;
      }
      feedback.textContent = data.error || "Chiave non valida o dati già registrati.";
    } catch (err) {
      feedback.textContent = "Impossibile verificare la chiave online in questo momento. Riprova tra qualche secondo.";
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
      const savedData = myResp?.dati || {};
      const savedLogistica = String(savedData["Logistica Ritrovo"] || "");

      const countsHtml = options
        .map((opt) => {
          const c = entries.filter((r) => r && r.opzione === opt).length;
          return `<span class="badge-tag">${escapeHtml(opt)}: <strong>${c}</strong></span>`;
        })
        .join(" ");

      const participantsPreview = entries.length
        ? `<div class="hint-text" style="margin-top:6px;"><strong>Aderenti (${entries.length}):</strong> ${entries
            .map((r) => {
              const logInfo = r?.dati?.["Logistica Ritrovo"] ? ` · ${r.dati["Logistica Ritrovo"]}` : "";
              return `${escapeHtml(r.nome || r.username)} (${escapeHtml(r.opzione || "")}${escapeHtml(logInfo)})`;
            })
            .join(", ")}</div>`
        : `<div class="hint-text" style="margin-top:6px;">Ancora nessun iscritto: sii il primo!</div>`;

      const logisticsSelect = it.consentiArrivoDiretto
        ? `<div class="adm-field" style="margin:4px 0;">
             <label style="font-size:0.78rem;color:#94a3b8;">Logistica Ritrovo:</label>
             <select data-init-field="Logistica Ritrovo">
               <option value="Parto con il gruppo dal punto di incontro" ${savedLogistica.includes("gruppo") ? "selected" : ""}>🏍️ Parto con il gruppo dal punto di incontro</option>
               <option value="Ci vediamo direttamente sul posto" ${savedLogistica.includes("direttamente") ? "selected" : ""}>📍 Ci vediamo direttamente sul posto</option>
             </select>
           </div>`
        : "";

      let actionBlock = "";
      if (!isOpen) {
        actionBlock = `
          <div class="info-banner" style="margin-top:8px;">
            🏁 Iscrizioni chiuse per questa iniziativa.
            ${myResp ? `<div style="margin-top:4px;color:#18e07f;font-weight:700;">✓ Risulti iscritto (${escapeHtml(myResp.opzione || "Confermato")}${savedLogistica ? ` · ${escapeHtml(savedLogistica)}` : ""})</div>` : ""}
          </div>`;
      } else if (!isApproved) {
        const previewFields = fields.length
          ? `<div class="hint-text" style="margin-top:4px;">Dati richiesti per l'adesione: <strong>${fields.map((f) => escapeHtml(f)).join(", ")}</strong>${it.consentiArrivoDiretto ? " + scelta punto di ritrovo" : ""}.</div>`
          : "";
        actionBlock = `
          <div class="info-banner" style="margin-top:8px;cursor:pointer;" data-init-login="1">
            🔒 Accedi con la tua <strong>Club Key</strong> per confermare la presenza e inviare i tuoi dati.
            ${previewFields}
          </div>`;
      } else {
        const selectedOpt = myResp?.opzione || options[0];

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
            ${logisticsSelect}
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
        ${it.locandina ? `<img src="${escapeHtml(it.locandina)}" alt="${escapeHtml(it.titolo)}" class="item-cover" style="max-height:260px;object-fit:cover;" />` : ""}
        <div class="card-head" style="margin-bottom:4px;">
          <h3>${escapeHtml(it.titolo)}</h3>
          ${it.data ? `<span class="badge-tag">📅 ${escapeHtml(it.data)}</span>` : ""}
        </div>
        ${it.puntoIncontro ? `<div style="font-size:0.86rem;color:#e2e8f0;margin-bottom:6px;">📍 Ritrovo: <strong>${escapeHtml(it.puntoIncontro)}</strong> ${it.mapsUrl ? `<a href="${escapeHtml(it.mapsUrl)}" target="_blank" rel="noopener" class="ext-chip" style="padding:3px 9px;font-size:0.78rem;">🗺️ Apri su Google Maps</a>` : ""}</div>` : ""}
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