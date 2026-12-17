import {
  readFirebaseConfigDoc,
  readFirebaseMirrorState,
  readSupabaseBackupState,
  uploadImageToSupabaseStorage,
  applyProtectiveMediaMerge,
  syncAtomicVoteToFirebase,
  syncAtomicRsvpToFirebase,
  pushGranularSpilloverToEngines,
  readGranularSpilloverQueue,
  applyGranularQueueToState,
  mergeDeletedTombstones,
  applyTombstonesToMembers,
  saveToIndexedDbBackup,
  fgbMergeRisposte,
  fgbMergeIniziativeSpeciali,
  fgbMergeRsvpUscita,
  fgbMergePresenzeSettimana,
  fgbProtectStateWithLocal
  syncMemberProfileUpdateFirebase
} from "./firebase-sync.js?v=52";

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
  const base = structuredClone(window.FGB_DEFAULT_STATE || {});
  let localCache = null;
  try {
    const prefix = window.FGB_CONFIG?.envPrefix || "";
    const raw = localStorage.getItem(`${prefix}fgb_cockpit_state_cache_v2`);
    if (raw) localCache = JSON.parse(raw);
  } catch (e) {}

  if (!cloudData || typeof cloudData !== "object") {
    return localCache ? fgbProtectStateWithLocal({ ...base, ...localCache }, localCache) : base;
  }

  const merged = { ...base, ...cloudData };

  merged.eventi = mergeArrayById(base.eventi, cloudData.eventi, (ev) => ev && ev.id);
  merged.storeProdotti = mergeArrayById(base.storeProdotti, cloudData.storeProdotti, (p) => p && (p.id || p.nome));
  merged.partners = mergeArrayById(base.partners, cloudData.partners, (p) => p && (p.id || p.nome));
  merged.vantaggiFuorigiri = mergeArrayById(base.vantaggiFuorigiri, cloudData.vantaggiFuorigiri, (v) => v && (v.id || v.titolo));
  merged.sitiFotografi = mergeArrayById(base.sitiFotografi, cloudData.sitiFotografi, (s) => s && (s.url || s.nome));
  merged.fotografiWeekend = mergeArrayById(base.fotografiWeekend, cloudData.fotografiWeekend, (f) => f && (f.id || `${f.luogo}_${f.nome}`));
  merged.newsMotorsport = mergeArrayById(base.newsMotorsport, cloudData.newsMotorsport, (n) => n && (n.id || n.titolo));
  merged.puntelliUfficiali = mergeArrayById(base.puntelliUfficiali, cloudData.puntelliUfficiali, (p) => p && (p.id || p.luogo));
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

  if (cloudData.bannerInEvidenza && typeof cloudData.bannerInEvidenza === "object") {
    merged.bannerInEvidenza = {
      ...(base.bannerInEvidenza || {}),
      ...cloudData.bannerInEvidenza
    };
  }

  return fgbProtectStateWithLocal(merged, localCache);
}

let currentGear = 1;
let displayedRpm = 0;
let gearAnimFrame = null;
let currentEventFilter = "all";
let selectedCalScope = "futuri";
let selectedEventMonth = "ALL";
let countdownInterval = null;
let currentNewsCat = "TUTTE";
let currentMercCat = "Tutti";
let prevNonVr46Map = localStorage.getItem("fgb_map") || "ROAD";
let vr46QuoteTimer = null;

const ENV_PREFIX = window.FGB_CONFIG?.envPrefix || "";
const RIDER_SESSION_KEY = `${ENV_PREFIX}fgb_rider_session_v2`;
const STATE_CACHE_KEY = `${ENV_PREFIX}fgb_cockpit_state_cache_v2`;
const GATE_CHOICE_KEY = `${ENV_PREFIX}fgb_welcome_gate_choice_v2`;
const COOKIE_CONSENT_KEY = "fgb_cookie_consent_v1";
const INSTALL_DISMISSED_KEY = "fgb_install_banner_dismissed_v1";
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
  try { window.currentUser = member || null; if (member) localStorage.setItem("fgb_user", JSON.stringify(member)); else localStorage.removeItem("fgb_user"); } catch (e) {}
  try { if (typeof updateTopbarProfileButtons === "function") updateTopbarProfileButtons(); } catch (e) {}
  sessionUser = member;
  sessionToken = token || sessionToken;
  try {
    localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify({ member, token: sessionToken, savedAt: Date.now() }));
  } catch (e) {}
}

function clearRiderSession() {
  try { window.currentUser = null; localStorage.removeItem("fgb_user"); } catch (e) {}
  try { if (typeof updateTopbarProfileButtons === "function") updateTopbarProfileButtons(); } catch (e) {}
  sessionUser = null;
  sessionToken = "";
  try {
    localStorage.removeItem(RIDER_SESSION_KEY);
    sessionStorage.removeItem(GATE_CHOICE_KEY);
  } catch (e) {}
}

function getNormalizedSessionUsername() {
  return String(sessionUser?.username || "").trim().toLowerCase();
}

function findMemberRecordCaseInsensitive(membriMap, rawUsername) {
  if (!membriMap || typeof membriMap !== "object") return null;
  const clean = String(rawUsername || "").trim().toLowerCase();
  if (!clean) return null;
  if (membriMap[clean]) return membriMap[clean];
  const matchedKey = Object.keys(membriMap).find((k) => String(k).trim().toLowerCase() === clean);
  return matchedKey ? membriMap[matchedKey] : null;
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

function openWhatsAppKeyRequest(customName = "") {
  const cleanName = String(customName || "").trim() || "[Il mio Nome]";
  const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
  const msg = encodeURIComponent(
    `Ciao! Sono ${cleanName}, vorrei richiedere la mia Key Membro per l'App Fuori Giri Bikers 🏍️🔥`
  );
  window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
}

function openPolicyModal(policyType) {
  const type = String(policyType || "").toLowerCase();
  if (type === "cookie") {
    openReader(
      "Cookie Policy · Fuori Giri Bikers",
      `
      <p><strong>1. Cookie e Archiviazione Tecnica Strettamente Necessaria</strong></p>
      <p>Il Digital Cockpit <strong>Fuori Giri Bikers (FGB)</strong> utilizza esclusivamente strumenti di archiviazione locale (<code>localStorage</code>, <code>sessionStorage</code> e <code>IndexedDB</code>) indispensabili per il funzionamento dell'applicazione web:</p>
      <ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li><strong>Consenso Cookie &amp; Privacy (<code>fgb_cookie_consent_v1</code>):</strong> memorizza la tua conferma di presa visione per non mostrarti nuovamente il blocco iniziale.</li>
        <li><strong>Sessione Pilota (<code>fgb_rider_session_v2</code>):</strong> mantiene attivo il login della tua Tessera Pilota e i voti espressi.</li>
        <li><strong>Cache Offline &amp; Telemetria (<code>fgb_cockpit_state_cache_v2</code>, <code>fgb_map</code>):</strong> consente la consultazione rapida di uscite, sponsor e mappa motore selezionata (ROAD, SPORT, RACE, VR46) anche con segnale debole sui passi montani.</li>
      </ul>
      <p><strong>2. Assenza di Cookie di Profilazione Pubblicitaria</strong></p>
      <p>Questa web app <strong>non utilizza cookie pubblicitari o di tracciamento commerciale di terze parti</strong>. Nessun dato di navigazione viene ceduto a circuiti advertising.</p>
      `
    );
    return;
  }

  if (type === "privacy") {
    openReader(
      "Informativa Privacy & GDPR · Fuori Giri Bikers",
      `
      <p><strong>1. Titolare e Finalità del Trattamento (Reg. UE 2016/679 - GDPR)</strong></p>
      <p>I dati conferiti volontariamente in fase di attivazione della Tessera Pilota (Username, Nome/Nickname, Email, Numero WhatsApp, Provincia, Modello Moto ed eventuali scadenze inserite nel Garage personale) sono trattati esclusivamente per:</p>
      <ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li>Gestire l'accesso all'area riservata del Digital Cockpit FGB e verificare i gradi (Membro, VIP, FUORIGIRI).</li>
        <li>Coordinare i sondaggi delle uscite weekend, le presenze e le comunicazioni operative del gruppo motociclistico.</li>
        <li>Convalidare gli scontrini caricati per le convenzioni sponsor e i vantaggi riservati.</li>
      </ul>
      <p><strong>2. Visibilità e Sicurezza dei Dati</strong></p>
      <p>Le password sono cifrate tramite algoritmi crittografici (SHA-256) e non sono mai leggibili in chiaro. Il numero di telefono/WhatsApp e l'indirizzo email completo sono visibili esclusivamente allo staff amministrativo FGB per il coordinamento del club.</p>
      <p><strong>3. Diritti dell'Interessato</strong></p>
      <p>Puoi richiedere in qualsiasi momento la modifica o la cancellazione definitiva del tuo profilo pilota scrivendo allo staff via email (<strong>${escapeHtml(window.FGB_CONFIG?.officialContacts?.email || "fuorigiribikers@gmail.com")}</strong>) o su WhatsApp ufficiale.</p>
      `
    );
    return;
  }

  const rules = Array.isArray(appState.regolamentoClub) ? appState.regolamentoClub : [];
  openReader(
    "Regolamento Ufficiale · Fuori Giri Bikers",
    `
    <p>Ogni rider che partecipa alle uscite e utilizza il Digital Cockpit FGB accetta le seguenti regole di sicurezza e rispetto reciproco:</p>
    <ol style="padding-left:18px;display:flex;flex-direction:column;gap:8px;">
      ${rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
    </ol>
    `
  );
}

// ==================== BANNER COOKIE INIZIALE + ACCESSO OSPITE (WEBVIEW SAFE) ====================
function initWelcomeGate() {
  const mem = new Map();
  const safeStore = {
    get(k) {
      try {
        const ls = localStorage.getItem(k);
        if (ls !== null) return ls;
      } catch (e) {}
      try {
        const ss = sessionStorage.getItem(k);
        if (ss !== null) return ss;
      } catch (e) {}
      return mem.has(k) ? mem.get(k) : null;
    },
    set(k, v) {
      try { localStorage.setItem(k, v); } catch (e) {}
      try { sessionStorage.setItem(k, v); } catch (e) {}
      mem.set(k, v);
    }
  };

  const gate = document.getElementById("welcomeGateModal");
  if (!gate) return;

  const chk = document.getElementById("gateCookieCheckbox");
  const guestBtn = document.getElementById("btnEnterAsGuest");
  const memberBtn = document.getElementById("btnEnterWithMemberKey");
  const vipBtn = document.getElementById("btnEnterWithVipKey");

  if (safeStore.get(COOKIE_CONSENT_KEY) === "1" && chk) {
    chk.checked = true;
  }

  const syncButtonsEnabled = () => {
    const ok = !chk || chk.checked;
    if (ok) safeStore.set(COOKIE_CONSENT_KEY, "1");
    [guestBtn, memberBtn, vipBtn].forEach((b) => {
      if (!b) return;
      b.disabled = !ok;
      b.classList.toggle("gate-choice-disabled", !ok);
      b.setAttribute("aria-disabled", String(!ok));
    });
  };

  const dismissGate = () => {
    gate.classList.add("hidden");
    gate.style.display = "none";
    document.body.classList.remove("cookie-locked");
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
  };

  const enterGateMode = (mode = "guest") => {
    if (chk && !chk.checked) {
      chk.checked = true;
      syncButtonsEnabled();
    }
    safeStore.set(COOKIE_CONSENT_KEY, "1");
    safeStore.set(GATE_CHOICE_KEY, mode);
    dismissGate();
    if (mode === "member" || mode === "vip") {
      try {
        if (typeof openAuthModal === "function") openAuthModal("register");
      } catch (e) {}
    } else {
      renderAll();
      renderFeaturedBannerOverlay();
    }
  };

  window.__fgbGateEnable = syncButtonsEnabled;
  window.__fgbGateEnter = enterGateMode;

  if (chk) {
    chk.addEventListener("change", syncButtonsEnabled);
    chk.onchange = syncButtonsEnabled;
    syncButtonsEnabled();
  }

  if ((sessionUser && sessionUser.approved) || safeStore.get(COOKIE_CONSENT_KEY) === "1") {
    dismissGate();
    return;
  }

  gate.classList.remove("hidden");
  gate.style.display = "";

  const bindBtn = (btn, mode) => {
    if (!btn) return;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      enterGateMode(mode);
    });
    btn.onclick = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      enterGateMode(mode);
    };
  };

  bindBtn(guestBtn, "guest");
  bindBtn(memberBtn, "member");
  bindBtn(vipBtn, "vip");
}

// ==================== BANNER "IN EVIDENZA" OBBLIGATORIO ====================
function renderFeaturedBannerOverlay() {
  const overlay = document.getElementById("featuredBannerOverlay");
  if (!overlay) return;

  const gate = document.getElementById("welcomeGateModal");
  if (gate && !gate.classList.contains("hidden")) {
    return;
  }

  const b = appState.bannerInEvidenza;
  if (!b || !b.attivo || !String(b.titolo || "").trim()) {
    overlay.classList.add("hidden");
    return;
  }

  const bannerId = String(b.id || b.titolo).trim();
  if (localStorage.getItem(`fgb_ack_featured_${bannerId}`) === "1") {
    overlay.classList.add("hidden");
    return;
  }

  const level = getUserLevel();
  const aud = String(b.destinatari || "tutti").toLowerCase();
  let visibleForUser = true;
  if (aud === "ospite") visibleForUser = level === "Ospite";
  else if (aud === "membro") visibleForUser = level !== "Ospite";
  else if (aud === "vip") visibleForUser = level === "VIP" || level === "FUORIGIRI";
  else if (aud === "fuorigiri") visibleForUser = level === "FUORIGIRI";

  if (!visibleForUser) {
    overlay.classList.add("hidden");
    return;
  }

  const badgeEl = document.getElementById("featuredBannerBadge");
  const titleEl = document.getElementById("featuredBannerTitle");
  const msgEl = document.getElementById("featuredBannerMessage");
  const ctaBtn = document.getElementById("featuredBannerCta");
  const ackBtn = document.getElementById("btnAckFeaturedBanner");
  const closeXBtn = document.getElementById("btnCloseFeaturedBannerX");

  if (badgeEl) badgeEl.textContent = b.badge || "📢 IN EVIDENZA · FGB";
  if (titleEl) titleEl.textContent = b.titolo || "Comunicazione Ufficiale";
  if (msgEl) msgEl.textContent = b.messaggio || "";

  const targetGear = Number(b.ctaGear || 0);
  const ctaUrl = String(b.ctaUrl || "").trim();

  if (ctaBtn) {
    if (targetGear >= 1 && targetGear <= 6) {
      ctaBtn.classList.remove("hidden");
      ctaBtn.href = "#";
      ctaBtn.removeAttribute("target");
      ctaBtn.textContent = String(b.ctaText || "").trim() || `Vai alla ${targetGear}ª Marcia →`;
      ctaBtn.onclick = (e) => {
        e.preventDefault();
        localStorage.setItem(`fgb_ack_featured_${bannerId}`, "1");
        overlay.classList.add("hidden");
        navigateToGear(targetGear);
      };
    } else if (ctaUrl) {
      ctaBtn.classList.remove("hidden");
      ctaBtn.href = ctaUrl;
      ctaBtn.target = "_blank";
      ctaBtn.rel = "noopener";
      ctaBtn.textContent = String(b.ctaText || "").trim() || "Apri Link →";
      ctaBtn.onclick = () => {
        localStorage.setItem(`fgb_ack_featured_${bannerId}`, "1");
        overlay.classList.add("hidden");
      };
    } else {
      ctaBtn.classList.add("hidden");
    }
  }

  const dismissBanner = () => {
    localStorage.setItem(`fgb_ack_featured_${bannerId}`, "1");
    overlay.classList.add("hidden");
  };

  if (ackBtn) ackBtn.onclick = dismissBanner;
  if (closeXBtn) closeXBtn.onclick = dismissBanner;

  overlay.classList.remove("hidden");
}

// ==================== BANNER INSTALLAZIONE APP iOS / ANDROID ====================
function selectInstallOsTab(osName) {
  const iosSteps = document.getElementById("installGuideIos") || document.getElementById("installStepsIos");
  const androidSteps = document.getElementById("installGuideAndroid") || document.getElementById("installStepsAndroid");
  document.querySelectorAll("[data-install-os]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.installOs === osName);
  });
  if (osName === "android") {
    iosSteps?.classList.add("hidden");
    androidSteps?.classList.remove("hidden");
  } else {
    androidSteps?.classList.add("hidden");
    iosSteps?.classList.remove("hidden");
  }
}

function reopenInstallAppBanner() {
  localStorage.removeItem(INSTALL_DISMISSED_KEY);
  selectInstallOsTab(detectClientOsForInstall());
  const banner = document.getElementById("installAppBanner");
  if (banner) {
    banner.classList.remove("hidden");
    navigateToGear(1);
    setTimeout(() => banner.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }
}

function detectClientOsForInstall() {
  const ua = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  if (/Android/i.test(ua)) return "android";
  const isIPhoneOrIPod = /iPhone|iPod/i.test(ua);
  const isIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1) || platform === "iPad";
  if (isIPhoneOrIPod || isIPad) return "ios";
  return /Win|Linux|X11/i.test(platform) ? "android" : "ios";
}

let deferredAndroidInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredAndroidInstallPrompt = e;
  const nativeBtn = document.getElementById("btnNativeAndroidInstall");
  if (nativeBtn) nativeBtn.classList.remove("hidden");
  if (detectClientOsForInstall() === "android") {
    selectInstallOsTab("android");
  }
});

window.addEventListener("appinstalled", () => {
  deferredAndroidInstallPrompt = null;
  document.getElementById("btnNativeAndroidInstall")?.classList.add("hidden");
  document.getElementById("installAppBanner")?.classList.add("hidden");
});

function initInstallAppBanner() {
  const banner = document.getElementById("installAppBanner");
  if (!banner) return;

  selectInstallOsTab(detectClientOsForInstall());

  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const reopenBtn = document.getElementById("btnReopenInstallBanner");
  if (isStandalone || localStorage.getItem(INSTALL_DISMISSED_KEY) === "1") {
    banner.classList.add("hidden");
    if (!isStandalone) reopenBtn?.classList.remove("hidden");
  } else {
    banner.classList.remove("hidden");
    reopenBtn?.classList.add("hidden");
  }

  document.querySelectorAll("[data-install-os]").forEach((btn) => {
    btn.addEventListener("click", () => selectInstallOsTab(btn.dataset.installOs));
  });

  const dismissHandler = () => {
    localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    banner.classList.add("hidden");
    reopenBtn?.classList.remove("hidden");
  };
  document.getElementById("btnCloseInstallBanner")?.addEventListener("click", dismissHandler);
  document.getElementById("btnDismissInstallBanner")?.addEventListener("click", dismissHandler);

  document.getElementById("btnNativeAndroidInstall")?.addEventListener("click", async () => {
    if (!deferredAndroidInstallPrompt) return;
    deferredAndroidInstallPrompt.prompt();
    try {
      await deferredAndroidInstallPrompt.userChoice;
    } catch (_) {}
    deferredAndroidInstallPrompt = null;
    document.getElementById("btnNativeAndroidInstall")?.classList.add("hidden");
  });

  document.getElementById("btnReopenInstallBanner")?.addEventListener("click", reopenInstallAppBanner);
  document.getElementById("btnFooterInstallApp")?.addEventListener("click", reopenInstallAppBanner);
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

function isGuestUser() {
  return !(sessionUser && sessionUser.approved);
}

function blockGuestNavigation(targetGear = null) {
  if (currentGear !== 1) {
    currentGear = 1;
    document.querySelectorAll(".cockpit-page").forEach((sec) => {
      sec.classList.toggle("active", Number(sec.dataset.gear) === 1);
    });
    document.querySelectorAll(".sector-wedge").forEach((w) => {
      w.classList.toggle("active", Number(w.dataset.gear) === 1);
    });
    updateTachoVisual(computeGearRpm(), 1);
  }
  const label = targetGear && targetGear >= 2 && targetGear <= 6
    ? `La ${targetGear}ª Marcia è riservata ai rider FGB.`
    : "Questa sezione è riservata ai rider FGB.";
  showCockpitToast(`🔒 ${label} Accedi o usa la Key Membro per sbloccarla.`, true);
  openAuthModal("login");
}

function navigateToGear(gear, scrollTargetId = null) {
  const numericGear = Number(gear) || 1;
  if (isGuestUser() && numericGear !== 1) {
    blockGuestNavigation(numericGear);
    return;
  }

  flushPendingQueue(false);
  const prevGear = currentGear;
  const startRpm = displayedRpm || computeGearRpm();
  currentGear = numericGear;
  if (numericGear !== 1) {
    clearEventCountdown();
  } else {
    renderNextEventCountdown();
  }
  document.querySelectorAll(".cockpit-page").forEach((sec) => {
    sec.classList.toggle("active", Number(sec.dataset.gear) === currentGear);
  });
  document.querySelectorAll(".sector-wedge").forEach((w) => {
    w.classList.toggle("active", Number(w.dataset.gear) === currentGear);
  });
  if (scrollTargetId) {
    setTimeout(() => {
      document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  animateGearShift(startRpm, computeGearRpm(), currentGear, currentGear >= prevGear);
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
    const normCachedUser = getNormalizedSessionUsername();
    const cachedMember = normCachedUser ? findMemberRecordCaseInsensitive(appState.membri, normCachedUser) : null;
    if (sessionUser && normCachedUser && cachedMember && cachedMember.approved) {
      saveRiderSession({ ...sessionUser, ...cachedMember, username: normCachedUser, approved: true });
    }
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

  const normSessionUser = getNormalizedSessionUsername();
  const freshMember = normSessionUser ? findMemberRecordCaseInsensitive(appState.membri, normSessionUser) : null;
  if (sessionUser && normSessionUser && freshMember) {
    if (freshMember.approved) {
      saveRiderSession({ ...sessionUser, ...freshMember, username: normSessionUser, approved: true });
    } else if (freshMember.approved === false) {
      saveRiderSession({ ...sessionUser, ...freshMember, username: normSessionUser, approved: false });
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
  const enrichedPayload = {
    ...payload,
    ...(sessionUser?.username ? { username: sessionUser.username } : {})
  };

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
        body: JSON.stringify({
          type,
          token: sessionToken,
          username: sessionUser?.username || enrichedPayload.username || "",
          payload: enrichedPayload
        })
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

  const uname = String(sessionUser?.username || "").trim().toLowerCase();
  const cloudMember = uname && appState.membri ? appState.membri[uname] : null;
  const isLocallyApproved = Boolean(
    sessionUser &&
    sessionUser.approved &&
    (!cloudMember || cloudMember.approved !== false)
  );

  if (wRes && wRes.status === 400 && !isLocallyApproved) {
    return wRes;
  }
  if ((wRes?.status === 401 || wRes?.status === 403) && !isLocallyApproved) {
    clearRiderSession();
    renderAll();
    return { ok: false, error: "Sessione non valida. Effettua nuovamente l'accesso." };
  }

  let sliceSnapshot = null;
  if (type === "mercatino_add") sliceSnapshot = appState.mercatinoPending || [];
  if (type === "proposal_add") sliceSnapshot = appState.proposteGiri || [];
  if (type === "receipt_submit") sliceSnapshot = appState.scontriniPending || [];
  if (type === "initiative_rsvp") sliceSnapshot = appState.iniziativeSpeciali || [];
  if (type === "profile_update" && enrichedPayload?.username) sliceSnapshot = appState.membri?.[enrichedPayload.username] || null;

  const spillOk = await pushGranularSpilloverToEngines(type, {
    ...enrichedPayload,
    id: enrichedPayload?.id || ("item_" + Date.now()),
    createdAt: new Date().toISOString()
  }, sliceSnapshot);

  if (spillOk) {
    applyGranularQueueToState(appState, [{ scope: type, payload: enrichedPayload, ts: Date.now() }]);
    saveStateToLocalCache(appState);
    return { ok: true, spillover: true };
  }

  return { ok: false, error: wRes?.error || "Server momentaneamente occupato o offline." };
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
    const upcomingEvents = (appState.eventi || []).filter((ev) => ev && ev.stato === "programma");
    const nextEvent = upcomingEvents.length
      ? [...upcomingEvents].sort((a, b) => String(a.data || "9999-99-99").localeCompare(String(b.data || "9999-99-99")))[0]
      : null;
    const normU = getNormalizedSessionUsername();
    const rsvpMap = appState.rsvpUscita || {};
    const myRsvp = isApproved ? (rsvpMap[normU] || rsvpMap[sessionUser.username] || null) : null;

    if (isApproved && nextEvent && !myRsvp) {
      reminderSlot.innerHTML = `
        <div class="sunday-urgent-reminder">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <strong style="color:#ffbe2e;font-size:0.95rem;">📅 Reminder Uscita: ${escapeHtml(nextEvent.titolo || "Prossima Tappa")}</strong>
              <p class="card-desc" style="margin:4px 0 0;color:#f1f5f9;">Conferma la tua presenza in calendario (<strong>Ci sarò</strong> o <strong>Non ci sono</strong>).</p>
            </div>
            <button type="button" class="btn-accent" id="btnHomeJumpVote">Conferma Ora →</button>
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
        const risposteObj = it.risposte || {};
        const risposte = Object.values(risposteObj);
        const normUser = getNormalizedSessionUsername();
        const myResp = isApproved
          ? (risposteObj[normUser] ||
             Object.values(risposteObj).find((r) => String(r?.username || "").trim().toLowerCase() === normUser) ||
             null)
          : null;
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

// ==================== CAROSELLO SPONSOR IN HOME ====================
function renderHomeSponsorCarousel() {
  const carousel = document.getElementById("homeSponsorCarousel");
  if (!carousel) return;

  let track = document.getElementById("homeSponsorTrack");
  if (!track) {
    carousel.classList.add("sponsor-marquee-viewport");
    carousel.innerHTML = '<div id="homeSponsorTrack" class="sponsor-marquee-track"></div>';
    track = document.getElementById("homeSponsorTrack");
  }

  const partners = Array.isArray(appState.partners) ? appState.partners.filter((p) => p && p.nome) : [];
  if (!partners.length) {
    carousel.classList.add("hidden");
    return;
  }

  carousel.classList.remove("hidden");
  const repeatCount = partners.length === 1 ? 6 : partners.length === 2 ? 4 : 2;
  const loopList = Array.from({ length: repeatCount }, () => partners).flat();
  track.innerHTML = loopList
    .map((p) => {
      const initials = String(p.nome || "FGB").trim().slice(0, 2).toUpperCase();
      return `
      <div class="sponsor-ticker-item" data-jump-partner="1" style="cursor:pointer;">
        ${
          p.logo
            ? `<img src="${escapeHtml(p.logo)}" alt="${escapeHtml(p.nome)}" class="sponsor-ticker-logo" />`
            : `<div class="sponsor-ticker-logo">${escapeHtml(initials)}</div>`
        }
        <div>
          <strong style="font-size:0.86rem;color:#fff;display:block;">${escapeHtml(p.nome)}</strong>
          ${p.settore ? `<span class="muted-tag" style="font-size:0.73rem;">${escapeHtml(p.settore)}</span>` : ""}
        </div>
      </div>`;
    })
    .join("");

  track.querySelectorAll("[data-jump-partner]").forEach((card) => {
    card.addEventListener("click", () => navigateToGear(4));
  });

  const btnAll = document.getElementById("btnHomeAllSponsors");
  if (btnAll && !btnAll.dataset.bound) {
    btnAll.dataset.bound = "1";
    btnAll.addEventListener("click", () => navigateToGear(4));
  }
}

// ==================== RENDER COMPLETO ====================
function renderAll() {
  if (!window.__fgbProfileInited) {
    window.__fgbProfileInited = true;
    try { initProfileSection(); } catch (e) { console.warn("initProfileSection", e); }
  }
  try { if (sessionUser) { window.currentUser = sessionUser; localStorage.setItem("fgb_user", JSON.stringify(sessionUser)); } updateTopbarProfileButtons(); } catch (e) {}
  renderHeaderAndAccess();
  renderPage1Club();
  renderPage2Uscite();
  renderPage3Store();
  renderPage4Partners();
  renderPage5Box();
  renderPage6Fuorigiri();
  renderOfficialSundayNotice();
  renderFeaturedBannerOverlay();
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
  const isLogged = Boolean(sessionUser && sessionUser.approved);

  document.body.classList.toggle("guest-showcase-mode", !isLogged);
  document.querySelectorAll(".cockpit-page").forEach((sec) => {
    const g = Number(sec.dataset.gear);
    const lockedForGuest = !isLogged && g !== 1;
    sec.classList.toggle("guest-page-locked", lockedForGuest);
    if (lockedForGuest) sec.classList.remove("active");
  });

  if (isLogged) {
    greeting.textContent = `Ciao ${sessionUser.nome || sessionUser.username} · Tessera Attiva`;
    btnAuth.textContent = "Tessera";
    guestBanner?.classList.add("hidden");
  } else {
    greeting.textContent = "Ospite · Vetrina Ufficiale";
    btnAuth.textContent = "Entra in FGB";
    guestBanner?.classList.add("hidden");
    currentGear = 1;
    document.querySelectorAll(".cockpit-page").forEach((sec) => {
      sec.classList.toggle("active", Number(sec.dataset.gear) === 1);
    });
    document.querySelectorAll(".sector-wedge").forEach((w) => {
      w.classList.toggle("active", Number(w.dataset.gear) === 1);
    });
    renderGuestShowcaseView();
  }

  badge.textContent = level;
  badge.className = `level-pill level-${level.toLowerCase()}`;
}

function renderGuestShowcaseView() {
  const page1 = document.getElementById("page-1");
  if (!page1) return;

  const upcomingEvents = (appState.eventi || []).filter((ev) => ev && ev.stato === "programma");
  const nextEvent = upcomingEvents.length
    ? [...upcomingEvents].sort((a, b) => String(a.data || "9999-99-99").localeCompare(String(b.data || "9999-99-99")))[0]
    : null;

  const activeInit = (Array.isArray(appState.iniziativeSpeciali) ? appState.iniziativeSpeciali : [])
    .find((it) => it && it.visibile !== false && it.aperto !== false);

  const heroEvent = activeInit || nextEvent;
  const stats = appState.clubStats || {};
  const partners = Array.isArray(appState.partners) ? appState.partners.filter((p) => p && p.nome) : [];
  const pastEvents = (appState.eventi || []).filter((ev) => ev && ev.stato === "passato");

  const nextEventHtml = heroEvent
    ? `
      <div class="glass-card" style="border:2px solid var(--accent);background:linear-gradient(145deg, rgba(0,229,255,0.14), rgba(10,16,30,0.94));">
        <div class="card-head" style="margin-bottom:6px;">
          <span class="badge-tag" style="background:var(--accent);color:#041018;font-weight:800;">🔥 PROSSIMA INIZIATIVA IN PROGRAMMA</span>
          <span class="muted-tag">${escapeHtml(heroEvent.data || "Posti Limitati")}</span>
        </div>
        ${heroEvent.locandina ? `<img src="${escapeHtml(heroEvent.locandina)}" alt="${escapeHtml(heroEvent.titolo)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin:6px 0 10px;" />` : ""}
        <h2 style="margin:0 0 6px;font-family:var(--font-display);font-size:1.22rem;color:#fff;">${escapeHtml(heroEvent.titolo)}</h2>
        ${heroEvent.luogo || heroEvent.puntoIncontro ? `<div class="muted-tag" style="margin-bottom:6px;">📍 ${escapeHtml(heroEvent.luogo || heroEvent.puntoIncontro)}</div>` : ""}
        <p class="card-desc" style="margin:0 0 12px;">${escapeHtml(heroEvent.descrizione || "Evento ufficiale riservato ai membri Fuori Giri Bikers.")}</p>
        <button type="button" class="btn-accent" data-guest-cta="register" style="width:100%;padding:12px;font-weight:800;">
          🏍️ Entra in FGB per Partecipare Ora →
        </button>
      </div>`
    : "";

  const cockpitModulesHtml = `
    <div class="glass-card">
      <div class="card-head">
        <h2>🎛️ Sezioni del Digital Cockpit</h2>
        <span class="muted-tag">Blocco Ospite Attivo</span>
      </div>
      <div class="guest-teaser-grid">
        <div class="guest-teaser-card" data-guest-lock-gear="2" style="cursor:pointer;">
          <strong style="color:#fff;display:block;margin-bottom:4px;">2ª USCITE &amp; INIZIATIVE</strong>
          <p class="card-desc" style="margin:0 0 8px;font-size:0.82rem;">Sondaggi, presenze weekend, fotografi sui passi e adesioni iniziative.</p>
          <span class="guest-lock-pill">🔒 Riservato Membri FGB</span>
        </div>
        <div class="guest-teaser-card" data-guest-lock-gear="3" style="cursor:pointer;">
          <strong style="color:#fff;display:block;margin-bottom:4px;">3ª STORE &amp; MERCATINO</strong>
          <p class="card-desc" style="margin:0 0 8px;font-size:0.82rem;">Maglia Ufficiale FGB, merchandising e annunci tra rider.</p>
          <span class="guest-lock-pill">🔒 Riservato Membri FGB</span>
        </div>
        <div class="guest-teaser-card" data-guest-lock-gear="4" style="cursor:pointer;">
          <strong style="color:#fff;display:block;margin-bottom:4px;">4ª PARTNER &amp; CONVENZIONI</strong>
          <p class="card-desc" style="margin:0 0 8px;font-size:0.82rem;">Sconti dedicati su officine, gomme, abbigliamento e ricambi.</p>
          <span class="guest-lock-pill">🔒 Sblocco con Profilo / VIP</span>
        </div>
        <div class="guest-teaser-card" data-guest-lock-gear="5" style="cursor:pointer;">
          <strong style="color:#fff;display:block;margin-bottom:4px;">5ª BOX &amp; TESSERA PILOTA</strong>
          <p class="card-desc" style="margin:0 0 8px;font-size:0.82rem;">Tessera digitale, scheda moto, gomme, pressioni e scadenze.</p>
          <span class="guest-lock-pill">🔒 Riservato Membri FGB</span>
        </div>
      </div>
    </div>
  `;

  const sponsorPreviewHtml = partners.length
    ? partners.slice(0, 6).map((p) => `
        <div class="guest-teaser-card" data-guest-lock-gear="4" style="cursor:pointer;">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
            ${p.logo ? `<img src="${escapeHtml(p.logo)}" alt="${escapeHtml(p.nome)}" style="width:40px;height:40px;object-fit:contain;background:#fff;border-radius:8px;padding:3px;" />` : ""}
            <div>
              <strong style="color:#fff;font-size:0.95rem;display:block;">${escapeHtml(p.nome)}</strong>
              <span class="muted-tag">${escapeHtml(p.settore || "Partner Ufficiale")}</span>
            </div>
          </div>
          <p class="card-desc" style="margin:0;font-size:0.82rem;">Convenzione esclusiva su ricambi, accessori e servizi dedicata ai rider del club.</p>
          <span class="guest-lock-pill">🔓 Entra in FGB per sbloccare lo sconto</span>
        </div>
      `).join("")
    : `<p class="card-desc">Convenzioni ufficiali attive per tutti i membri del club.</p>`;

  const pastEventsHtml = pastEvents.length
    ? pastEvents.slice(0, 6).map((ev) => {
        const photos = normalizeEventPhotos(ev);
        const cover = photos.length ? photos[0].url : "";
        return `
          <article class="item-card">
            ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(ev.titolo)}" class="item-cover" />` : ""}
            <span class="badge-tag">ALBO D'ORO · REALIZZATO</span>
            <h3 style="margin:6px 0 4px;">${escapeHtml(ev.titolo)}</h3>
            <div class="muted-tag">${escapeHtml(ev.data || "")} ${ev.luogo ? "· " + escapeHtml(ev.luogo) : ""}</div>
            <p class="card-desc">${escapeHtml(ev.descrizione || "")}</p>
          </article>`;
      }).join("")
    : `<p class="card-desc">Raduni e uscite ufficiali in aggiornamento.</p>`;

  page1.innerHTML = `
    ${nextEventHtml}

    <div class="glass-card guest-hero-showcase">
      <img src="logo-fgb.png?v=4" alt="Fuori Giri Bikers" class="guest-hero-logo" />
      <span class="gear-chip">CAMPANIA RIDERS COMMUNITY</span>
      <h1 style="font-family:var(--font-display);font-size:1.45rem;margin:8px 0 6px;color:#fff;">FUORI GIRI BIKERS</h1>
      <p class="card-desc" style="max-width:560px;margin:0 auto 14px;">
        Il club motociclistico campano con Digital Cockpit dedicato: uscite organizzate, eventi esclusivi, convenzioni reali con officine e store, e tessera digitale personale.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;">
        <button type="button" class="btn-accent" data-guest-cta="register" style="padding:11px 18px;font-weight:800;">
          🔥 Entra in FGB e Sblocca Tutto
        </button>
        <button type="button" class="btn-outline" data-guest-cta="login" style="padding:11px 16px;">
          Hai già un account? Accedi
        </button>
      </div>
    </div>

    <div class="glass-card">
      <div class="card-head">
        <h2>Numeri del Club</h2>
        <span class="muted-tag">Community Ufficiale</span>
      </div>
      <div class="stats-grid">
        <div class="stat-box"><div class="stat-val">${escapeHtml(stats.annoFondazione || "2024")}</div><div class="stat-lbl">Fondazione</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(stats.riderAttivi || "80+")}</div><div class="stat-lbl">Rider Community</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(stats.eventiRaduni || "15+")}</div><div class="stat-lbl">Uscite &amp; Raduni</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(stats.partnerUfficiali || String(partners.length || 5))}</div><div class="stat-lbl">Partner Ufficiali</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(stats.kmPercorsi || "20k+")}</div><div class="stat-lbl">Km Percorsi</div></div>
      </div>
    </div>

    ${cockpitModulesHtml}

    <div class="glass-card">
      <div class="card-head">
        <h2>Sponsor &amp; Partner Ufficiali</h2>
        <span class="muted-tag">Vantaggi riservati</span>
      </div>
      <div id="homeSponsorCarousel" class="sponsor-marquee-viewport">
        <div id="homeSponsorTrack" class="sponsor-marquee-track"></div>
      </div>
      <div class="guest-teaser-grid">${sponsorPreviewHtml}</div>
      <button type="button" class="btn-accent" data-guest-cta="register" style="width:100%;margin-top:12px;">
        🎁 Attiva il Profilo FGB per Sbloccare Tutti gli Sconti →
      </button>
    </div>

    <div class="glass-card">
      <div class="card-head">
        <h2>Iniziative Passate &amp; Albo d'Oro</h2>
        <span class="muted-tag">I nostri eventi</span>
      </div>
      <div class="events-gallery">${pastEventsHtml}</div>
    </div>
  `;

  renderHomeSponsorCarousel();

  page1.querySelectorAll("[data-guest-cta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.guestCta === "login" ? "login" : "register";
      openAuthModal(mode);
      if (mode === "register") {
        const keyInp = document.getElementById("regClubKey");
        if (keyInp && !keyInp.value) keyInp.value = "FGB-2026-RIDER";
      }
    });
  });

  page1.querySelectorAll("[data-guest-lock-gear]").forEach((card) => {
    card.addEventListener("click", () => {
      blockGuestNavigation(Number(card.dataset.guestLockGear));
    });
  });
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
        <div style="margin-top:8px;">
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
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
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

// ==================== CALENDARIO COMPATTO v52 ====================
function clearEventCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
}

function getEventMonthKey(ev) {
  if (!ev || !ev.data) return null;
  const str = String(ev.data).trim();
  const iso = str.match(/(\d{4})[-\/](\d{2})[-\/](\d{2})/);
  if (iso) return iso[2].padStart(2, "0");
  const eu = str.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (eu) return String(eu[2]).padStart(2, "0");
  const lower = str.toLowerCase();
  const map = {
    gennaio: "01", febbraio: "02", marzo: "03", aprile: "04",
    maggio: "05", giugno: "06", luglio: "07", agosto: "08",
    settembre: "09", ottobre: "10", novembre: "11", dicembre: "12"
  };
  for (const [name, num] of Object.entries(map)) {
    if (lower.includes(name)) return num;
  }
  return null;
}

function parseEventDate(ev) {
  if (!ev || !ev.data) return null;
  const str = String(ev.data).trim();
  const iso = str.match(/(\d{4})[-\/](\d{2})[-\/](\d{2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 9, 0, 0);
    return isNaN(d) ? null : d;
  }
  const eu = str.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (eu) {
    const d = new Date(Number(eu[3]), Number(eu[2]) - 1, Number(eu[1]), 9, 0, 0);
    return isNaN(d) ? null : d;
  }
  const d = new Date(str);
  return isNaN(d) ? null : d;
}

function isFutureEvent(ev) {
  if (!ev || ev.stato === "da_confermare") return false;
  if (ev.stato === "programma") {
    const d = parseEventDate(ev);
    if (!d) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const evDay = new Date(d);
    evDay.setHours(0, 0, 0, 0);
    return evDay >= today;
  }
  return false;
}

function isPastEvent(ev) {
  if (!ev || ev.stato === "da_confermare") return false;
  if (ev.stato === "passato") return true;
  if (ev.stato === "programma") {
    const d = parseEventDate(ev);
    if (!d) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const evDay = new Date(d);
    evDay.setHours(0, 0, 0, 0);
    return evDay < today;
  }
  return false;
}

function getNextFutureEvent() {
  const list = (appState.eventi || []).filter(isFutureEvent);
  if (!list.length) return null;
  return [...list].sort((a, b) => {
    const da = parseEventDate(a)?.getTime() || Infinity;
    const db = parseEventDate(b)?.getTime() || Infinity;
    return da - db;
  })[0];
}

function formatItDateLong(ev) {
  const d = parseEventDate(ev);
  if (!d) return ev?.data || "Data in definizione";
  try {
    return d.toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  } catch {
    return ev.data || "";
  }
}

function formatItDateShort(ev) {
  const d = parseEventDate(ev);
  if (!d) return ev?.data || "";
  try {
    return d.toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return ev.data || "";
  }
}

function openEventDetailModal(ev) {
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
    ev.titolo || "Evento FGB",
    `
    <p><strong>Data:</strong> ${escapeHtml(ev.data || "Non indicata")} · <strong>Luogo:</strong> ${escapeHtml(ev.luogo || "Non indicato")}</p>
    <p style="white-space:pre-line;">${escapeHtml(ev.descrizione || "Nessuna descrizione aggiuntiva inserita.")}</p>
    ${photosHtml ? `<div class="stack-list" style="margin-top:14px;">${photosHtml}</div>` : ""}
    ${attachHtml ? `<div class="links-wrap" style="margin-top:12px;">${attachHtml}</div>` : ""}
  `
  );
}

function renderNextEventCountdown() {
  const box = document.getElementById("nextEventCountdownBox");
  if (!box) return;
  clearEventCountdown();

  const next = getNextFutureEvent();
  if (!next) {
    box.innerHTML = "";
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");

  const photos = normalizeEventPhotos(next);
  const coverUrl = photos[0]?.url || next.locandina || "";

  box.innerHTML = `
    <div class="next-event-countdown-hero" id="nextEventHeroInner">
      <div class="countdown-hero-top">
        <span class="badge-tag" style="background:var(--accent);color:#041018;font-weight:800;">🔥 PROSSIMO EVENTO</span>
        <span class="muted-tag">${escapeHtml(formatItDateLong(next))}</span>
      </div>
      <div class="countdown-hero-body">
        ${coverUrl ? `<img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(next.titolo || "")}" class="countdown-hero-thumb" />` : `<div class="countdown-hero-thumb countdown-hero-thumb-empty">🏍️</div>`}
        <div class="countdown-hero-info">
          <h3 class="countdown-hero-title">${escapeHtml(next.titolo || "Evento FGB")}</h3>
          ${next.luogo ? `<div class="countdown-hero-loc">📍 ${escapeHtml(next.luogo)}</div>` : ""}
        </div>
      </div>
      <div class="countdown-grid" aria-live="polite">
        <div class="countdown-cell"><div class="countdown-value" id="cdDays">0</div><div class="countdown-label">Giorni</div></div>
        <div class="countdown-sep">:</div>
        <div class="countdown-cell"><div class="countdown-value" id="cdHours">00</div><div class="countdown-label">Ore</div></div>
        <div class="countdown-sep">:</div>
        <div class="countdown-cell"><div class="countdown-value" id="cdMin">00</div><div class="countdown-label">Min</div></div>
        <div class="countdown-sep">:</div>
        <div class="countdown-cell"><div class="countdown-value" id="cdSec">00</div><div class="countdown-label">Sec</div></div>
      </div>
      <div class="countdown-hero-actions">
        <button type="button" class="btn-accent" data-countdown-open="1" style="flex:1;padding:9px;">
          🗓️ Apri Scheda Evento
        </button>
        <button type="button" class="btn-outline" data-countdown-rsvp="1" style="padding:9px 12px;">
          Conferma Presenza →
        </button>
      </div>
    </div>
  `;

  box.querySelector("[data-countdown-open]")?.addEventListener("click", () => {
    openEventDetailModal(next);
  });
  box.querySelector("[data-countdown-rsvp]")?.addEventListener("click", () => {
    navigateToGear(2);
  });

  const target = parseEventDate(next);
  if (!target) return;

  const updateCountdown = () => {
    const now = Date.now();
    const diff = target.getTime() - now;
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    if (diff <= 0) {
      setTxt("cdDays", "0");
      setTxt("cdHours", "00");
      setTxt("cdMin", "00");
      setTxt("cdSec", "00");
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const pad = (n) => String(n).padStart(2, "0");
    setTxt("cdDays", String(d));
    setTxt("cdHours", pad(h));
    setTxt("cdMin", pad(m));
    setTxt("cdSec", pad(s));
  };

  updateCountdown();
  countdownInterval = setInterval(updateCountdown, 1000);
}

function renderEventsCompactList() {
  const container = document.getElementById("eventsGallery");
  if (!container) return;

  const allEvents = Array.isArray(appState.eventi) ? appState.eventi : [];
  const futuri = allEvents.filter(isFutureEvent);
  const albo = allEvents.filter(isPastEvent);

  // Se non ci sono eventi futuri ma ci sono eventi nell'albo, passa automaticamente all'albo al primo load
  if (!window.__fgbAutoScopeInitialized) {
    window.__fgbAutoScopeInitialized = true;
    if (futuri.length === 0 && albo.length > 0) {
      selectedCalScope = "albo";
    }
  }

  const setCount = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setCount("futuriCount", futuri.length);
  setCount("alboCount", albo.length);

  const validTotal = futuri.length + albo.length;
  const badge = document.getElementById("eventsCounterBadge");
  if (badge) badge.textContent = `${validTotal} eventi totali`;

  const baseList = selectedCalScope === "futuri" ? futuri : albo;

  const sorted = [...baseList].sort((a, b) => {
    const da = parseEventDate(a)?.getTime() || 0;
    const db = parseEventDate(b)?.getTime() || 0;
    if (selectedCalScope === "futuri") return da - db;
    if (a.inEvidenza && !b.inEvidenza) return -1;
    if (!a.inEvidenza && b.inEvidenza) return 1;
    return db - da;
  });

  const filtered =
    selectedEventMonth === "ALL"
      ? sorted
      : sorted.filter((ev) => getEventMonthKey(ev) === selectedEventMonth);

  const activeMonths = new Set();
  baseList.forEach((ev) => {
    const mk = getEventMonthKey(ev);
    if (mk) activeMonths.add(mk);
  });
  document.querySelectorAll("#calendarMonthBar .month-pill").forEach((pill) => {
    const m = pill.dataset.eventMonth;
    pill.classList.toggle("month-has-events", m !== "ALL" && activeMonths.has(m));
    pill.classList.toggle("active", m === selectedEventMonth);
  });

  document.querySelectorAll(".cal-scope-tab").forEach((tab) => {
    const active = tab.dataset.eventScope === selectedCalScope;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  if (!filtered.length) {
    container.innerHTML = `
      <div class="events-empty-state">
        <div style="font-size:2rem;margin-bottom:8px;">🛣️</div>
        <p class="card-desc" style="margin:0;">Nessun evento in questa vista${selectedEventMonth !== "ALL" ? " per il mese selezionato" : ""}.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((ev, index) => {
      const photos = normalizeEventPhotos(ev);
      const cover = photos[0]?.url || ev.locandina || "";
      const isPast = isPastEvent(ev);
      const stateBadge = isPast
        ? `<span class="badge-tag" style="background:rgba(255,213,79,0.16);color:#ffd54f;">🏆 Albo d'Oro</span>`
        : `<span class="badge-tag" style="background:var(--accent);color:#041018;font-weight:800;">🚀 In Programma</span>`;
      const evKey = String(ev.id || `${ev.titolo}-${ev.data}-${index}`);
      return `
        <article class="event-compact-card" data-open-event="${escapeHtml(evKey)}">
          <div class="event-compact-thumb ${cover ? "" : "event-compact-thumb-empty"}">
            ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(ev.titolo || "")}" loading="lazy" />` : `<span>🏍️</span>`}
          </div>
          <div class="event-compact-body">
            <div class="event-compact-top">
              ${stateBadge}
              <span class="event-compact-date">${escapeHtml(formatItDateShort(ev))}</span>
            </div>
            <h3 class="event-compact-title">${escapeHtml(ev.titolo || "Evento FGB")}</h3>
            ${ev.luogo ? `<div class="event-compact-loc">📍 ${escapeHtml(ev.luogo)}</div>` : ""}
          </div>
          <button type="button" class="event-compact-cta" data-open-event="${escapeHtml(evKey)}" aria-label="Apri scheda evento">
            Apri →
          </button>
        </article>
      `;
    })
    .join("");

  container.querySelectorAll("[data-open-event]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const key = el.dataset.openEvent;
      const found = filtered.find((x, i) => String(x.id || `${x.titolo}-${x.data}-${i}`) === key);
      if (found) openEventDetailModal(found);
    });
  });
}

function bindCalendarFiltersOnce() {
  if (window.__fgbCalendarFiltersBound) return;
  window.__fgbCalendarFiltersBound = true;

  document.querySelectorAll(".cal-scope-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const scope = tab.dataset.eventScope;
      if (!scope || scope === selectedCalScope) return;
      selectedCalScope = scope;
      selectedEventMonth = "ALL";
      const vp = document.getElementById("eventsScrollViewport");
      if (vp) vp.scrollTop = 0;
      renderEventsCompactList();
    });
  });

  document.querySelectorAll("#calendarMonthBar .month-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const m = pill.dataset.eventMonth || "ALL";
      if (m === selectedEventMonth) return;
      selectedEventMonth = m;
      const vp = document.getElementById("eventsScrollViewport");
      if (vp) vp.scrollTop = 0;
      renderEventsCompactList();
    });
  });
}

function renderPage1Club() {
  if (!sessionUser || !sessionUser.approved) return;
  renderHomeSmartPanels();
  renderHomeSponsorCarousel();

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

  // ───── CALENDARIO COMPATTO v52 ─────
  renderNextEventCountdown();
  bindCalendarFiltersOnce();
  renderEventsCompactList();
}

function renderPage2Uscite() {
  const photographers = appState.fotografiWeekend || [];
  const pollTitleEl = document.getElementById("pollTitle");
  const pollList = document.getElementById("pollOptionsList");
  const autoAlert = document.getElementById("pollAutoAlert");
  if (autoAlert) autoAlert.classList.add("hidden");

  if (pollTitleEl) {
    pollTitleEl.textContent = "Reminder Uscita · Conferma Presenza";
  }

  if (pollList) {
    const upcomingEvents = (appState.eventi || []).filter((ev) => ev && ev.stato === "programma");
    const nextEvent = upcomingEvents.length
      ? [...upcomingEvents].sort((a, b) => String(a.data || "9999-99-99").localeCompare(String(b.data || "9999-99-99")))[0]
      : null;

    const normU = getNormalizedSessionUsername();
    const rsvpMap = appState.rsvpUscita || {};
    const myRsvp = sessionUser && sessionUser.approved ? (rsvpMap[normU] || rsvpMap[sessionUser.username] || null) : null;
    const yesCount = Object.values(rsvpMap).filter((v) => v === "yes").length;
    const noCount = Object.values(rsvpMap).filter((v) => v === "no").length;

    const eventSummary = nextEvent
      ? `
        <div class="glass-card" style="padding:14px;margin-bottom:12px;border:1px solid rgba(0,229,255,0.32);">
          <span class="badge-tag">PROSSIMA TAPPA IN CALENDARIO</span>
          <h3 style="margin:6px 0 4px;">${escapeHtml(nextEvent.titolo || "Uscita Ufficiale")}</h3>
          <div class="muted-tag">${escapeHtml(nextEvent.data || "Data da confermare")} ${nextEvent.luogo ? "· " + escapeHtml(nextEvent.luogo) : ""}</div>
          ${nextEvent.descrizione ? `<p class="card-desc" style="margin-top:8px;">${escapeHtml(nextEvent.descrizione)}</p>` : ""}
        </div>`
      : `
        <div class="info-banner" style="margin-bottom:12px;">
          📅 <strong>Nessuna uscita programmata ancora in calendario:</strong> le uscite 2027 e le serate/cene in fase di definizione verranno pubblicate qui e nel calendario.
        </div>`;

    const canRsvp = Boolean(sessionUser && sessionUser.approved);

    pollList.innerHTML = `
      ${eventSummary}
      <div class="info-banner" style="margin-bottom:10px;">
        ✅ <strong>Ci sarò:</strong> ${yesCount} &nbsp;·&nbsp; ❌ <strong>Non ci sono:</strong> ${noCount}
      </div>
      ${
        !canRsvp
          ? `<div class="info-banner" style="margin-bottom:10px;cursor:pointer;" id="rsvpLoginHint">🔒 Conferma presenza riservata ai rider approvati F.G.B. <strong>Tocca qui per accedere</strong>.</div>`
          : `<div style="display:flex;gap:10px;flex-wrap:wrap;">
               <button type="button" class="btn-primary-sm" data-rsvp-choice="yes" style="${myRsvp === "yes" ? "outline:2px solid #00e5ff;" : ""}">
                 ${myRsvp === "yes" ? "✅ Ci sarò (Confermato)" : "🏍️ Ci sarò"}
               </button>
               <button type="button" class="btn-outline" data-rsvp-choice="no" style="${myRsvp === "no" ? "border-color:#ff4757;color:#ff8a93;" : ""}">
                 ${myRsvp === "no" ? "❌ Non ci sono (Segnato)" : "❌ Non ci sono"}
               </button>
             </div>`
      }
    `;

    document.getElementById("rsvpLoginHint")?.addEventListener("click", () => openAuthModal("login"));

    if (canRsvp) {
      pollList.querySelectorAll("[data-rsvp-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
          registerTapAndCheckSpam();
          const choice = btn.dataset.rsvpChoice;
          const cleanU = getNormalizedSessionUsername();
          if (!cleanU) return;
          appState.rsvpUscita = appState.rsvpUscita || {};
          if (sessionUser.username && sessionUser.username !== cleanU) {
            delete appState.rsvpUscita[sessionUser.username];
          }
          let nextVal = choice;
          if (appState.rsvpUscita[cleanU] === choice) {
            delete appState.rsvpUscita[cleanU];
            nextVal = null;
          } else {
            appState.rsvpUscita[cleanU] = choice;
          }
          saveStateToLocalCache(appState);

          try {
            if (typeof syncAtomicRsvpToFirebase === "function") {
              syncAtomicRsvpToFirebase(cleanU, "prossima_uscita", nextVal === "yes");
            }
          } catch (e) {}

          try {
            if (typeof pushGranularSpilloverToEngines === "function") {
              pushGranularSpilloverToEngines(
                "rsvp_update",
                { rsvpUscita: { [cleanU]: nextVal } },
                { username: cleanU, choice: nextVal }
              );
            }
          } catch (e) {}

          renderPage2Uscite();
          renderHomeSmartPanels();
        });
      });
    }
  }

  const phListEl = document.getElementById("photographersList");
  if (phListEl) {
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
  }

  const sitesEl = document.getElementById("photographerSitesList");
  if (sitesEl) {
    const sites = appState.sitiFotografi || [];
    sitesEl.innerHTML = sites.length
      ? sites.map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" class="ext-chip">📷 ${escapeHtml(s.nome)}</a>`).join("")
      : `<span class="muted-tag">Nessun link sito fotografi configurato.</span>`;
  }

  renderWeekendRsvp();
  renderSpecialInitiativesRider();
  renderNewsSection();
}

function renderSpecialInitiativesRider() {
  const card = document.getElementById("specialInitiativesCard");
  const listEl = document.getElementById("specialInitiativesList");
  if (!card || !listEl) return;

  const activeInitList = (Array.isArray(appState.iniziativeSpeciali) ? appState.iniziativeSpeciali : []).filter(
    (it) => it && it.visibile !== false && it.aperto !== false
  );
  const programInitBannerEl = document.getElementById("programInitiativesSlot");
  if (programInitBannerEl) {
    if (activeInitList.length) {
      programInitBannerEl.classList.remove("hidden");
      programInitBannerEl.innerHTML = activeInitList
        .map(
          (it) => `
          <article class="item-card featured-event" style="margin-bottom:12px;">
            <div class="filter-pills">
              <span class="badge-tag">IN PROGRAMMA · ADESIONI APERTE</span>
              <span class="badge-tag badge-featured">INIZIATIVA</span>
            </div>
            <h3>${escapeHtml(it.titolo || "Iniziativa FGB")}</h3>
            <div class="muted-tag">${escapeHtml(it.data || "Data in definizione")} ${it.luogo ? "· " + escapeHtml(it.luogo) : ""}</div>
            <p class="card-desc">${escapeHtml(it.descrizione || "Vota l'opzione e compila i dati per aderire.")}</p>
            <button type="button" class="btn-primary-sm" data-jump-init="${escapeHtml(it.id)}">✍️ Vota e Aderisci Ora</button>
          </article>`
        )
        .join("");

      programInitBannerEl.querySelectorAll("[data-jump-init]").forEach((b) => {
        b.addEventListener("click", () => {
          navigateToGear(2);
          setTimeout(() => {
            document.getElementById("specialInitiativesCard")?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 120);
        });
      });
    } else {
      programInitBannerEl.classList.add("hidden");
      programInitBannerEl.innerHTML = "";
    }
  }

  const list = (Array.isArray(appState.iniziativeSpeciali) ? appState.iniziativeSpeciali : []).filter((it) => it && it.visibile !== false);
  if (!list.length) {
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");

  const isApproved = Boolean(sessionUser && sessionUser.approved);

  listEl.innerHTML = list
    .map((it) => {
      const risposteObj = it.risposte || {};
      const risposteList = Object.values(risposteObj);
      const normUser = getNormalizedSessionUsername();
      const myResp = isApproved
        ? (risposteObj[normUser] ||
           Object.values(risposteObj).find((r) => String(r?.username || "").trim().toLowerCase() === normUser) ||
           null)
        : null;
      const isOpen = it.aperto !== false;

      const countsByOpt = {};
      (it.opzioni || []).forEach((o) => { countsByOpt[o] = 0; });
      if (it.consentiArrivoDiretto) countsByOpt["📍 Ci vediamo direttamente là"] = 0;
      risposteList.forEach((r) => {
        if (r && r.opzione) countsByOpt[r.opzione] = (countsByOpt[r.opzione] || 0) + 1;
      });

      const statsHtml = Object.entries(countsByOpt)
        .map(([opt, cnt]) => `<span class="badge-tag">${escapeHtml(opt)}: ${cnt}</span>`)
        .join(" ");

      const allOpts = [
        ...(it.opzioni || []),
        ...(it.consentiArrivoDiretto ? ["📍 Ci vediamo direttamente là"] : [])
      ];

      const optionsSelectHtml = allOpts
        .map((o) => `<option value="${escapeHtml(o)}" ${myResp && myResp.opzione === o ? "selected" : ""}>${escapeHtml(o)}</option>`)
        .join("");

      const fieldsHtml = (it.campiRichiesti || [])
        .map((fName) => {
          const prevVal = myResp && myResp.dati ? (myResp.dati[fName] || "") : "";
          const autoGuess =
            prevVal ||
            (fName.toLowerCase().includes("moto") && sessionUser?.moto ? sessionUser.moto : "") ||
            (fName.toLowerCase().includes("tel") && sessionUser?.telefono ? sessionUser.telefono : "");
          return `
            <div style="display:flex;flex-direction:column;gap:4px;">
              <label style="font-size:0.78rem;color:#94a3b8;">${escapeHtml(fName)}</label>
              <input type="text" data-si-field="${escapeHtml(fName)}" value="${escapeHtml(autoGuess)}" placeholder="Inserisci ${escapeHtml(fName)}..." required />
            </div>`;
        })
        .join("");

      return `
      <div class="item-card" style="border-color:rgba(0,229,255,0.35);">
        ${it.locandina ? `<img src="${escapeHtml(it.locandina)}" alt="${escapeHtml(it.titolo)}" style="width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:10px;" />` : ""}
        <div class="card-head" style="margin-bottom:4px;">
          <strong style="font-size:1.05rem;">${escapeHtml(it.titolo)}</strong>
          <span class="badge-tag">${isOpen ? "🟢 APERTO" : "🔴 CHIUSO"} · ${risposteList.length} iscritti</span>
        </div>
        ${it.data ? `<div class="muted-tag" style="margin-bottom:4px;">📅 Data: ${escapeHtml(it.data)}</div>` : ""}
        ${it.puntoIncontro ? `<div style="font-size:0.86rem;color:#e2e8f0;margin-bottom:6px;">📍 Punto di incontro: <strong>${escapeHtml(it.puntoIncontro)}</strong> ${it.mapsUrl ? `<a href="${escapeHtml(it.mapsUrl)}" target="_blank" rel="noopener" class="ext-chip" style="padding:2px 8px;font-size:0.76rem;">Apri Google Maps</a>` : ""}</div>` : ""}
        <p class="card-desc" style="margin:4px 0 10px;">${escapeHtml(it.descrizione || "")}</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">${statsHtml}</div>

        ${
          !isApproved
            ? `<div class="info-banner" style="cursor:pointer;" onclick="document.getElementById('btnOpenAuth')?.click()">🔒 Accedi come membro F.G.B. per votare e compilare i dati di partecipazione.</div>`
            : !isOpen
              ? `<div class="info-banner">Iscrizioni chiuse dalla Direzione Gara.${myResp ? ` La tua scelta registrata: <strong>${escapeHtml(myResp.opzione)}</strong>.` : ""}</div>`
              : `
              <form class="stack-form" data-si-submit="${escapeHtml(it.id)}">
                <div style="display:flex;flex-direction:column;gap:4px;">
                  <label style="font-size:0.78rem;color:#94a3b8;">La tua scelta / partecipazione</label>
                  <select data-si-choice required>${optionsSelectHtml}</select>
                </div>
                ${fieldsHtml}
                <button type="submit" class="btn-accent">${myResp ? "✓ Aggiorna Voto e Dati" : "🏁 Conferma Voto & Dati"}</button>
              </form>`
        }
      </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-si-submit]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!sessionUser || !sessionUser.approved) return;
      const initId = form.dataset.siSubmit;
      const choice = form.querySelector("[data-si-choice]")?.value || "";
      const dati = {};
      form.querySelectorAll("[data-si-field]").forEach((inp) => {
        dati[inp.dataset.siField] = inp.value.trim();
      });

      const btn = form.querySelector("button[type='submit']");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Invio in corso...";
      }

      const normUser = getNormalizedSessionUsername();
      if (!normUser) {
        if (btn) btn.disabled = false;
        return;
      }

      const target = (appState.iniziativeSpeciali || []).find((x) => x.id === initId);
      if (target) {
        target.risposte = target.risposte || {};
        target.risposte[normUser] = {
          username: normUser,
          nome: sessionUser.nome || normUser,
          opzione: choice,
          dati,
          updatedAt: new Date().toISOString()
        };
        saveStateToLocalCache(appState);
      }

      const res = await postUserAction("initiative_rsvp", {
        initiativeId: initId,
        username: normUser,
        nome: sessionUser.nome || normUser,
        opzione: choice,
        dati
      });

      try {
        if (typeof syncAtomicRsvpToFirebase === "function") {
          syncAtomicRsvpToFirebase(normUser, `init_${initId}`, true);
        }
      } catch (e) {}

      if (btn) btn.disabled = false;
      if (res.ok) {
        showCockpitToast("✓ Adesione e dati registrati con successo!", false);
        renderAll();
        if (!res.spillover) {
          await loadCockpitState();
        }
      } else {
        showCockpitToast(res.error || "Errore durante il salvataggio.", true);
        renderSpecialInitiativesRider();
      }
    });
  });
}

function renderWeekendRsvp() {
  const days = [
    { key: "venerdi", label: "Venerdì Sera · BKLF Academy" },
    { key: "sabato", label: "Sabato · Anice Chill Ride" },
    { key: "domenica", label: "Domenica · Giro Longo / Curvoni" }
  ];
  const container = document.getElementById("rsvpGrid");
  const isApproved = Boolean(sessionUser && sessionUser.approved);

  if (container) {
    container.innerHTML = days
      .map((d) => {
        const map = (appState.presenzeSettimana && appState.presenzeSettimana[d.key]) || {};
        const activeUsers = Object.keys(map).filter((u) => map[u]);
        const names = activeUsers.map((u) => (appState.membri && appState.membri[u]?.nome) || u);
        const amIIn = isApproved && Boolean(map[sessionUser.username]);

        return `
        <div class="rsvp-day">
          <div style="margin-bottom:8px;">
            <strong>${d.label}</strong>
            <div class="muted-tag">${activeUsers.length} confermati ${names.length ? "· " + escapeHtml(names.join(", ")) : ""}</div>
          </div>
          ${
            isApproved
              ? `<button type="button" class="${amIIn ? "btn-accent" : "btn-outline"}" style="width:100%;" data-rsvp-day="${d.key}">${amIIn ? "✓ Ci Sono" : "Segna Presenza"}</button>`
              : `<span class="muted-tag">Solo Membri</span>`
          }
        </div>`;
      })
      .join("");

    container.querySelectorAll("[data-rsvp-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!sessionUser || !sessionUser.approved) return;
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
        renderWeekendRsvp();
      });
    });
  }

  const puntelliEl = document.getElementById("puntelliBlock");
  if (puntelliEl) {
    const puntelli = Array.isArray(appState.puntelliUfficiali) ? appState.puntelliUfficiali : [];
    if (!puntelli.length) {
      puntelliEl.innerHTML = "";
    } else {
      puntelliEl.innerHTML = `
        <h3 style="margin:14px 0 8px;font-family:var(--font-racing);font-size:1rem;">📍 Bacheca Puntelli Ufficiali</h3>
        <div class="stack-list">
          ${puntelli
            .map(
              (pt) => `
              <div class="item-card">
                <div class="card-head" style="margin-bottom:2px;">
                  <strong>${escapeHtml(pt.luogo || "Punto di Ritrovo")}</strong>
                  ${pt.orario ? `<span class="badge-tag">🕒 ${escapeHtml(pt.orario)}</span>` : ""}
                </div>
                ${pt.note ? `<p class="card-desc" style="margin:0;">${escapeHtml(pt.note)}</p>` : ""}
                ${pt.mapsUrl ? `<a href="${escapeHtml(pt.mapsUrl)}" target="_blank" rel="noopener" class="ext-chip">Apri su Google Maps</a>` : ""}
              </div>`
            )
            .join("")}
        </div>
      `;
    }
  }
}

function renderNewsSection() {
  const news = (appState.newsMotorsport || []).filter(
    (n) => currentNewsCat === "TUTTE" || String(n.categoria || "").toUpperCase() === currentNewsCat.toUpperCase()
  );
  const el = document.getElementById("newsList");
  if (!el) return;
  if (!news.length) {
    el.innerHTML = `<p class="card-desc">Nessuna notizia in questa categoria al momento.</p>`;
    return;
  }

  el.innerHTML = news
    .map(
      (n, idx) => `
      <article class="item-card">
        <div class="card-head" style="margin-bottom:4px;">
          <span class="badge-tag">${escapeHtml(n.categoria || "MOTORSPORT")}</span>
          <span class="muted-tag">${escapeHtml(n.data || "")}</span>
        </div>
        <h3>${escapeHtml(n.titolo)}</h3>
        <p class="card-desc">${escapeHtml(String(n.contenuto || "").slice(0, 150))}...</p>
        <button type="button" class="btn-outline" data-read-news="${escapeHtml(n.id || idx)}">Leggi Articolo Completo</button>
      </article>`
    )
    .join("");

  el.querySelectorAll("[data-read-news]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.readNews;
      const item = news.find((n, i) => String(n.id || i) === id);
      if (!item) return;
      openReader(
        item.titolo,
        `<p><span class="badge-tag">${escapeHtml(item.categoria || "Motorsport")}</span> · ${escapeHtml(item.data || "")}</p>
         <p style="white-space:pre-line;">${escapeHtml(item.contenuto || "")}</p>`
      );
    });
  });
}

function renderPage3Store() {
  const products = appState.storeProdotti || [];
  const storeEl = document.getElementById("storeGrid");
  const level = getUserLevel();

  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const targetPresenze = Math.max(1, Number(cfg.sogliaPresenzeMaglia || 5));
  const scontoEuro = Number(cfg.scontoEuroMaglia || 4);
  const myPresenze = sessionUser ? Number(sessionUser.presenzeCount || 0) : 0;
  const hasMagliaDiscount = myPresenze >= targetPresenze;

  const progressBannerHtml = `
    <div class="glass-card" style="grid-column:1/-1;border-color:rgba(0,229,255,0.35);">
      <div class="card-head" style="margin-bottom:4px;">
        <strong style="color:#00e5ff;">👕 Maglia Ufficiale FGB (16€) = Sblocco Livello VIP</strong>
        <span class="badge-tag">${hasMagliaDiscount ? `✓ Sconto -${scontoEuro}€ Sbloccato!` : `${myPresenze}/${targetPresenze} presenze`}</span>
      </div>
      <p class="card-desc" style="margin:0 0 8px;">Con la Maglia Ufficiale diventi subito <strong>Membro VIP</strong> e sblocchi gli sconti presso tutti gli sponsor. Con <strong>${targetPresenze} presenze confermate</strong> alle uscite, la paghi <strong>${Math.max(1, 16 - scontoEuro)}€</strong> invece di 16€!</p>
      <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${Math.min(100, Math.round((myPresenze / targetPresenze) * 100))}%"></div></div>
    </div>
  `;

  if (storeEl) {
    if (!products.length) {
      storeEl.innerHTML = progressBannerHtml + `<p class="card-desc">Catalogo Store in allestimento.</p>`;
    } else {
      storeEl.innerHTML = progressBannerHtml + products
        .map((p, idx) => {
          const sizes = Array.isArray(p.taglie) && p.taglie.length ? p.taglie : ["S", "M", "L", "XL", "XXL"];
          const isOfficialJersey = p.id === "prod_maglia_fgb" || String(p.nome || "").toLowerCase().includes("maglia");
          const finalPriceLabel = isOfficialJersey && hasMagliaDiscount
            ? `${Math.max(1, 16 - scontoEuro)}€ (Scontato ${myPresenze}/${targetPresenze} presenze · listino ${p.prezzo})`
            : p.prezzo;
          return `
          <article class="item-card">
            ${p.foto ? `<img src="${escapeHtml(p.foto)}" alt="${escapeHtml(p.nome)}" class="item-cover" />` : ""}
            <div class="card-head" style="margin-bottom:4px;">
              <h3>${escapeHtml(p.nome)}</h3>
              <span class="badge-tag">${escapeHtml(finalPriceLabel)}</span>
            </div>
            <p class="card-desc">${escapeHtml(p.descrizione || "Articolo ufficiale Fuori Giri Bikers.")}</p>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:auto;">
              <select id="size-prod-${idx}" aria-label="Taglia ${escapeHtml(p.nome)}">
                ${sizes.map((s) => `<option value="${escapeHtml(s)}">Taglia ${escapeHtml(s)}</option>`).join("")}
              </select>
              <button type="button" class="btn-whatsapp" data-order-idx="${idx}">Ordina su WhatsApp</button>
            </div>
          </article>`;
        })
        .join("");

      storeEl.querySelectorAll("[data-order-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.orderIdx);
          const prod = products[idx];
          const size = document.getElementById(`size-prod-${idx}`)?.value || "L";
          const isOfficialJersey = prod.id === "prod_maglia_fgb" || String(prod.nome || "").toLowerCase().includes("maglia");
          const priceNote = isOfficialJersey && hasMagliaDiscount
            ? `${Math.max(1, 16 - scontoEuro)}€ (sconto Fedeltà ${myPresenze}/${targetPresenze} presenze)`
            : prod.prezzo;
          const who = sessionUser ? `${sessionUser.nome} (@${sessionUser.username} - ${level})` : "Ospite App";
          const text = encodeURIComponent(
            `Ciao Staff F.G.B.! Vorrei ordinare:\n- Prodotto: ${prod.nome} (${priceNote})\n- Taglia: ${size}\n- Rider: ${who}`
          );
          window.open(`https://wa.me/${window.FGB_CONFIG.officialContacts.whatsappNumber}?text=${text}`, "_blank", "noopener");
        });
      });
    }
  }

  const approvedMerc = (appState.mercatinoApprovati || []).filter(
    (m) => currentMercCat === "Tutti" || m.categoria === currentMercCat
  );
  const mercEl = document.getElementById("mercatinoList");
  if (mercEl) {
    if (!approvedMerc.length) {
      mercEl.innerHTML = `<p class="card-desc">Nessun annuncio approvato in questa categoria.</p>`;
    } else {
      mercEl.innerHTML = approvedMerc
        .map(
          (m) => `
          <article class="item-card">
            ${m.foto ? `<img src="${escapeHtml(m.foto)}" alt="${escapeHtml(m.titolo)}" class="item-cover" />` : ""}
            <div class="card-head" style="margin-bottom:4px;">
              <span class="badge-tag">${escapeHtml(m.categoria)}</span>
              <span class="badge-tag">${escapeHtml(m.prezzo)}</span>
            </div>
            <h3>${escapeHtml(m.titolo)}</h3>
            <p class="card-desc">${escapeHtml(m.descrizione)}</p>
            <div class="muted-tag">Venditore: ${escapeHtml(m.autore || "Rider FGB")} · Contatto: ${escapeHtml(m.contatto)}</div>
          </article>`
        )
        .join("");
    }
  }
}

function renderPage4Partners() {
  const level = getUserLevel();
  const partners = appState.partners || [];
  const el = document.getElementById("partnersGrid");
  const legendEl = document.getElementById("partnerLevelExplanation");

  if (legendEl) {
    if (level === "FUORIGIRI") {
      legendEl.innerHTML = `🔥 <strong>Livello Attivo: FUORIGIRI</strong> — Hai sbloccato tutte le convenzioni massime presso gli sponsor ufficiali FGB.`;
    } else if (level === "VIP") {
      legendEl.innerHTML = `⭐ <strong>Livello Attivo: VIP</strong> — Hai sbloccato gli sconti riservati ai possessori di Maglia Ufficiale. Carica 3 scontrini in 6ª Marcia per passare a <strong>FUORIGIRI</strong>.`;
    } else {
      legendEl.innerHTML = `🔒 <strong>Livello Attivo: ${escapeHtml(level)}</strong> — Gli sconti sponsor sono riservati ai membri <strong>VIP</strong> (Maglia Ufficiale FGB) e <strong>FUORIGIRI</strong>.`;
    }
  }

  if (!el) return;
  if (!partners.length) {
    el.innerHTML = `<p class="card-desc">Nessun partner ufficiale inserito al momento.</p>`;
    return;
  }

  el.innerHTML = partners
    .map((p) => {
      let discountHtml = "";
      if (level === "Ospite" || level === "Membro") {
        discountHtml = `<div class="benefit-box benefit-locked"><span class="lock-x">🔒</span><strong>Sconti riservati a VIP e FUORIGIRI:</strong> sblocca il livello VIP prendendo la <strong>Maglia Ufficiale FGB (16€)</strong> in 3ª Marcia.</div>`;
      } else if (level === "VIP") {
        discountHtml = `<div class="benefit-box benefit-unlocked">⭐ <strong>Vantaggio VIP Attivo:</strong> ${escapeHtml(p.scontoVip || "Convenzione base attiva")}<br/><span class="muted-tag">Carica 3 scontrini sponsor nella 6ª Marcia per sbloccare FUORIGIRI: ${escapeHtml(p.scontoFuorigiri || "Top Tier")}</span></div>`;
      } else {
        discountHtml = `<div class="benefit-box benefit-fuorigiri">🔥 <strong>Vantaggio Massimo FUORIGIRI Attivo:</strong> ${escapeHtml(p.scontoFuorigiri || p.scontoVip || "Massima convenzione")}</div>`;
      }

      let attachmentHtml = "";
      if (p.allegato && p.allegato.nome && (p.allegato.url || p.allegato.dataUrl)) {
        const allowedLevels = p.allegato.allowedLevels || [];
        const allowedUsers = p.allegato.allowedUsers || [];
        const uname = sessionUser?.username || "";
        const canSeeAtt =
          (allowedLevels.length === 0 && allowedUsers.length === 0 && level !== "Ospite") ||
          allowedLevels.includes(level) ||
          (uname && allowedUsers.includes(uname));

        if (canSeeAtt) {
          attachmentHtml = `<a href="${escapeHtml(p.allegato.url || p.allegato.dataUrl)}" target="_blank" rel="noopener" class="ext-chip">📎 ${escapeHtml(p.allegato.nome)}</a>`;
        }
      }

      return `
      <article class="item-card">
        <div class="card-head" style="margin-bottom:4px;">
          <div style="display:flex;align-items:center;gap:10px;">
            ${p.logo ? `<img src="${escapeHtml(p.logo)}" alt="${escapeHtml(p.nome)}" style="width:44px;height:44px;object-fit:contain;border-radius:10px;background:#fff;padding:4px;" />` : ""}
            <div>
              <h3 style="margin:0;">${escapeHtml(p.nome)}</h3>
              <span class="muted-tag">${escapeHtml(p.settore || "Partner Ufficiale")}</span>
            </div>
          </div>
        </div>
        <p class="card-desc">${escapeHtml(p.descrizione || "")}</p>
        ${discountHtml}
        ${attachmentHtml ? `<div class="links-wrap">${attachmentHtml}</div>` : ""}
      </article>`;
    })
    .join("");
}

function renderPage5Box() {
  const rulesListEl = document.getElementById("clubRulesList");
  if (rulesListEl) {
    rulesListEl.innerHTML = (appState.regolamentoClub || [])
      .map((r, idx) => `<div class="item-card" style="padding:10px 12px;"><strong>${idx + 1}.</strong> ${escapeHtml(r)}</div>`)
      .join("");
  }

  const level = getUserLevel();
  const cardEl = document.getElementById("passportCard");
  const garageEl = document.getElementById("garageContent");
  const garageTagEl = document.getElementById("garageOwnerTag");

  if (!sessionUser || !sessionUser.approved) {
    if (garageTagEl) garageTagEl.textContent = "Area Riservata";
    if (cardEl) {
      cardEl.innerHTML = `
        <div class="card-head">
          <span class="badge-tag">OSPITE NON AUTENTICATO</span>
          <span class="muted-tag">F.G.B.</span>
        </div>
        <h3 style="margin-bottom:6px;">Nessuna Tessera Attiva</h3>
        <p class="card-desc">Entra con la <strong>Key Membro</strong> (<code>FGB-2026-RIDER</code>) per creare subito il tuo profilo pilota, oppure effettua il login se hai già un account approvato.</p>
        <button type="button" class="btn-accent" id="btnTesseraOpenAuth">Accedi / Attiva Tessera con Key</button>
      `;
      document.getElementById("btnTesseraOpenAuth")?.addEventListener("click", () => openAuthModal("login"));
    }
    if (garageEl) {
      garageEl.innerHTML = `<p class="card-desc" style="margin:0;">Accedi con il tuo profilo pilota per gestire modello moto, gomme, pressioni, km e scadenze assicurazione/revisione.</p>`;
    }
    return;
  }

  if (garageTagEl) garageTagEl.textContent = `@${sessionUser.username}`;

  const tierClass = level === "FUORIGIRI"
    ? (Number(sessionUser.fuorigiriStreak || 0) >= 2 ? "tier-fuorigiri-streak" : "tier-fuorigiri-1")
    : "tier-vip";

  const fgDays = level === "FUORIGIRI" ? getFuorigiriDaysLeft(sessionUser) : null;
  const expiryBadge = fgDays !== null
    ? `<div style="margin-top:8px;padding:6px 10px;border-radius:8px;background:rgba(24,224,127,0.14);border:1px solid rgba(24,224,127,0.4);font-size:0.82rem;color:#86efac;">⏳ <strong>Status FUORIGIRI valido per altri ${fgDays} giorni</strong> (poi torna automaticamente a ${escapeHtml(sessionUser.previousLevel || "VIP")})</div>`
    : "";

  const photoHtml = sessionUser.riderPhotoUrl
    ? `<img src="${escapeHtml(sessionUser.riderPhotoUrl)}" alt="Foto Pilota" />${sessionUser.riderPhotoLocked ? `<span class="rider-photo-lock-badge">✓ VERIFICATA</span>` : ""}`
    : `<span style="font-size:1.8rem;">🏍️</span>`;

  const autoCardCode = `FGB-${String(sessionUser.username || "RIDER").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;

  const cardInnerHtml = `
    <div class="rider-license-card ${tierClass}">
      <div class="rider-card-top">
        <div class="rider-avatar-box">${photoHtml}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:4px;">
            <span class="level-pill level-${level.toLowerCase()}">LIVELLO ${escapeHtml(level)}</span>
            <span class="muted-tag">@${escapeHtml(sessionUser.username)}</span>
          </div>
          <h3 style="margin:2px 0 4px;font-family:var(--font-display);font-size:1.1rem;">${escapeHtml(sessionUser.nome || sessionUser.username)}</h3>
          <div class="member-code-chip">🪪 TESSERA N° ${escapeHtml(autoCardCode)}</div>
          <div class="muted-tag">🏍️ ${escapeHtml(sessionUser.moto || "Moto non inserita")} · 📍 ${escapeHtml(sessionUser.zona || "Caserta")}</div>
          <div class="muted-tag" style="margin-top:2px;">🏁 Presenze Ufficiali: <strong>${Number(sessionUser.presenzeCount || 0)}</strong></div>
        </div>
      </div>
      ${sessionUser.noteAdmin ? `<div class="badge-tag" style="margin-top:10px;">Ruolo: ${escapeHtml(sessionUser.noteAdmin)}</div>` : ""}
      ${expiryBadge}
    </div>
  `;

  if (cardEl) {
    cardEl.innerHTML = `
      ${cardInnerHtml}
      ${
        !sessionUser.riderPhotoLocked
          ? `<form id="riderPhotoOnceForm" class="stack-form" style="margin-top:12px;">
               <label class="hint-text">Carica la tua Foto Pilota ufficiale sulla Tessera (inserimento singolo protetto):
                 <input type="file" id="riderPhotoInput" accept="image/*" required style="margin-top:6px;" />
               </label>
               <button type="submit" class="btn-primary-sm">Salva Foto sulla Tessera</button>
             </form>`
          : ""
      }
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
        <button type="button" class="btn-accent" id="btnShareIgStory">📸 Anteprima Storie IG</button>
        <button type="button" class="btn-outline" id="btnLogoutRider">Esci dal Profilo</button>
      </div>
    `;

    document.getElementById("btnLogoutRider")?.addEventListener("click", () => {
      clearRiderSession();
      renderAll();
    });

    document.getElementById("btnShareIgStory")?.addEventListener("click", () => {
      const target = document.getElementById("igStoryCardTarget");
      const overlay = document.getElementById("igStoryModal");
      if (target && overlay) {
        target.innerHTML = cardInnerHtml;
        overlay.classList.remove("hidden");
      }
    });

    document.getElementById("riderPhotoOnceForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const file = document.getElementById("riderPhotoInput")?.files?.[0];
      if (!file) return;
      const compressed = await compressPhotoForUpload(file);
      const cloudUrl = await uploadImageToSupabaseStorage(compressed, "tessera").catch(() => null);
      const finalUrl = cloudUrl || compressed;

      const res = await postUserAction("rider_photo_once", {
        username: sessionUser.username,
        photoUrl: finalUrl
      });
      if (res.ok) {
        saveRiderSession({ ...sessionUser, riderPhotoUrl: finalUrl, riderPhotoLocked: true });
        showCockpitToast("✓ Foto Tessera Pilota salvata!", false);
        renderAll();
      } else {
        showCockpitToast(res.error || "Errore salvataggio foto tessera.", true);
      }
    });
  }

  if (garageEl) {
    garageEl.innerHTML = `
      <form id="garageForm" class="stack-form">
        <div class="form-row">
          <div>
            <label class="hint-text">Modello Moto</label>
            <input type="text" id="garageBikeModel" value="${escapeHtml(sessionUser.moto || "")}" placeholder="es. Kawasaki Z800e" />
          </div>
          <div>
            <label class="hint-text">Provincia Campania</label>
            <select id="garageZone">
              ${CAMPANIA_ZONES.map((z) => `<option value="${z}" ${(sessionUser.zona || "Caserta") === z ? "selected" : ""}>${z}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div>
            <label class="hint-text">Gomme Montate</label>
            <input type="text" id="garageTyres" value="${escapeHtml(sessionUser.motoGomme || "")}" placeholder="es. Pirelli Diablo Rosso IV" />
          </div>
          <div>
            <label class="hint-text">Pressioni (Ant / Post)</label>
            <input type="text" id="garagePressures" value="${escapeHtml(sessionUser.motoPressioni || "")}" placeholder="es. 2.3 / 2.5 bar" />
          </div>
        </div>
        <div class="form-row">
          <div>
            <label class="hint-text">Chilometri Attuali</label>
            <input type="text" id="garageKm" value="${escapeHtml(sessionUser.kmAttuali || "")}" placeholder="es. 18.500 km" />
          </div>
          <div>
            <label class="hint-text">Scadenza Assicurazione</label>
            <input type="date" id="garageAssic" value="${escapeHtml(sessionUser.scadenzaAssicurazione || "")}" />
          </div>
          <div>
            <label class="hint-text">Scadenza Revisione</label>
            <input type="date" id="garageRev" value="${escapeHtml(sessionUser.scadenzaRevisione || "")}" />
          </div>
        </div>
        <button type="submit" class="btn-accent">Salva Scheda Moto nel Cloud</button>
        <div id="garageFeedback" class="feedback-msg"></div>
      </form>
    `;

    document.getElementById("garageForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!sessionUser || !sessionUser.approved) return;
      const fb = document.getElementById("garageFeedback");
      fb.textContent = "Salvataggio scheda moto...";

      const updates = {
        moto: document.getElementById("garageBikeModel").value.trim(),
        motoGomme: document.getElementById("garageTyres").value.trim(),
        motoPressioni: document.getElementById("garagePressures").value.trim(),
        kmAttuali: document.getElementById("garageKm").value.trim(),
        scadenzaAssicurazione: document.getElementById("garageAssic").value.trim(),
        scadenzaRevisione: document.getElementById("garageRev").value.trim(),
        zona: document.getElementById("garageZone")?.value || "Caserta"
      };

      const res = await postUserAction("profile_update", {
        username: sessionUser.username,
        ...updates
      });

      if (res.ok) {
        saveRiderSession({ ...sessionUser, ...updates });
        fb.textContent = "✓ Scheda moto salvata nel cloud!";
        renderAll();
      } else {
        fb.textContent = res.error || "Errore durante il salvataggio.";
      }
    });
  }
}

function renderPage6Fuorigiri() {
  const container = document.getElementById("fuorigiriVaultContainer");
  if (!container) return;

  const level = getUserLevel();
  const cfg = { ...DEFAULT_FUORIGIRI_CONFIG, ...(appState.fuorigiriConfig || {}) };
  const targetPresenze = Math.max(1, Number(cfg.sogliaPresenzeMaglia || 5));
  const scontoEuro = Number(cfg.scontoEuroMaglia || 4);
  const myPresenze = sessionUser ? Number(sessionUser.presenzeCount || 0) : 0;
  const perks = appState.vantaggiFuorigiri || [];

  const perksHtml = perks.length
    ? perks
        .map((v) => {
          const unlocked = level === "FUORIGIRI";
          return `
          <div class="item-card">
            <div class="card-head" style="margin-bottom:4px;">
              <strong>${escapeHtml(v.titolo)}</strong>
              <span class="badge-tag">${unlocked ? "SBLOCCATO" : "SOLO FUORIGIRI"}</span>
            </div>
            <p class="card-desc">${escapeHtml(v.descrizione)}</p>
            ${
              unlocked && v.codice
                ? `<div class="info-banner">Codice Riservato: <strong>${escapeHtml(v.codice)}</strong></div>`
                : `<div class="muted-tag">Contenuto e codice riservato ai membri livello FUORIGIRI</div>`
            }
          </div>`;
        })
        .join("")
    : `<p class="card-desc">Nessun vantaggio extra configurato al momento.</p>`;

  let personalProgressHtml = "";
  let vipReceiptFormHtml = "";

  if (level === "FUORIGIRI") {
    const fgDays = getFuorigiriDaysLeft(sessionUser);
    personalProgressHtml = `
      <div class="vault-unlocked" style="margin-bottom:14px;">
        <div class="card-head" style="margin-bottom:4px;">
          <strong>🔥 STATUS FUORIGIRI ATTIVO</strong>
          <span class="badge-tag">100% SBLOCCATO</span>
        </div>
        <p class="card-desc" style="margin:0;color:#fff3cd;">Hai sbloccato tutti i vantaggi massimi del club${fgDays !== null ? ` (validità residua: <strong>${fgDays} giorni</strong>)` : ""}.</p>
        <div class="level-progress-bar-bg"><div class="level-progress-bar-fill" style="width:100%;"></div></div>
      </div>
    `;
  } else if (level === "VIP") {
    const prog = getVipReceiptProgress(sessionUser);
    const missingReceipts = Math.max(0, prog.required - prog.verified);
    const pct = Math.min(100, Math.round((prog.verified / prog.required) * 100));
    const stepsHtml = Array.from({ length: prog.required }, (_, i) => {
      if (i < prog.verified) return `<div class="receipt-step-pill verified">✓ Scontrino ${i + 1} Verificato</div>`;
      if (i < prog.verified + prog.pendingCount) return `<div class="receipt-step-pill pending">⏳ Scontrino ${i + 1} In Verifica</div>`;
      return `<div class="receipt-step-pill">🔒 Scontrino ${i + 1}</div>`;
    }).join("");

    personalProgressHtml = `
      <div class="glass-card" style="margin-bottom:14px;border-color:rgba(251,191,36,0.45);">
        <div class="card-head" style="margin-bottom:4px;">
          <strong>⭐ Progressione VIP → FUORIGIRI</strong>
          <span class="badge-tag">${prog.verified} / ${prog.required} scontrini</span>
        </div>
        <p class="card-desc" style="margin:0;">${
          missingReceipts === 0
            ? "Hai raggiunto i requisiti! Attendi la conferma finale dell'Admin."
            : `Ti mancano <strong>${missingReceipts} scontrini verificati</strong> presso gli sponsor ufficiali per sbloccare il grado <strong>FUORIGIRI</strong>.`
        }</p>
        <div class="level-progress-bar-bg"><div class="level-progress-bar-fill" style="width:${pct}%;"></div></div>
        <div class="receipt-steps-pills">${stepsHtml}</div>
      </div>
    `;

    vipReceiptFormHtml = `
      <form id="vipReceiptUploadForm" class="glass-card stack-form" style="margin-bottom:14px;border-color:rgba(251,191,36,0.35);">
        <strong style="color:#fbbf24;">📸 Carica Scontrino / Prova Acquisto Sponsor (${prog.verified}/${prog.required} verificati)</strong>
        <input type="text" id="rcpSponsorName" placeholder="Nome Sponsor / Officina (es. CS Selleria) *" required />
        <input type="text" id="rcpNote" placeholder="Nota opzionale (es. data acquisto o lavorazione)" />
        <label class="hint-text">Foto Scontrino o Ricevuta * <input type="file" id="rcpPhotoFile" accept="image/*" required style="margin-top:6px;" /></label>
        <button type="submit" class="btn-accent" id="btnSubmitVipReceipt">Invia Scontrino alla Direzione Gara</button>
        <div id="rcpUploadFeedback" class="feedback-msg"></div>
      </form>
    `;
  } else {
    const missingRides = Math.max(0, targetPresenze - myPresenze);
    const pct = Math.min(100, Math.round((myPresenze / targetPresenze) * 100));
    personalProgressHtml = `
      <div class="glass-card" style="margin-bottom:14px;border-color:rgba(0,229,255,0.4);">
        <div class="card-head" style="margin-bottom:4px;">
          <strong>🎯 La Tua Progressione (${escapeHtml(level)})</strong>
          <span class="badge-tag">${myPresenze} / ${targetPresenze} uscite</span>
        </div>
        <p class="card-desc" style="margin:0;">${
          missingRides === 0
            ? `Hai sbloccato lo <strong>sconto di -${scontoEuro}€</strong> sulla Maglia Ufficiale FGB (12€ invece di 16€) per diventare subito <strong>VIP</strong>!`
            : `Ti mancano <strong>${missingRides} uscite verificate</strong> per sbloccare lo sconto di <strong>-${scontoEuro}€ sulla Maglia Ufficiale</strong> (oppure prendila subito a 16€ nello Store per diventare VIP).`
        }</p>
        <div class="level-progress-bar-bg"><div class="level-progress-bar-fill" style="width:${pct}%;"></div></div>
      </div>
    `;
  }

  const membersArr = Object.values(appState.membri || {})
    .filter((m) => m && m.approved)
    .sort((a, b) => Number(b.presenzeCount || 0) - Number(a.presenzeCount || 0));

  const leaderboardHtml = membersArr.length
    ? membersArr
        .slice(0, 15)
        .map((m, idx) => {
          const lvl = m.livello || "Membro";
          const pres = Number(m.presenzeCount || 0);
          const isMe = sessionUser && String(m.username).toLowerCase() === String(sessionUser.username).toLowerCase();
          const medal = idx === 0 ? "🥇 " : idx === 1 ? "🥈 " : idx === 2 ? "🥉 " : `${idx + 1}. `;
          return `
          <div class="leaderboard-row ${isMe ? "is-me" : ""}">
            <div>
              <strong>${medal}${escapeHtml(m.nome || m.username)}</strong>
              <span class="badge-tag" style="margin-left:6px;">${escapeHtml(lvl)}</span>
            </div>
            <span class="muted-tag">${pres} uscite</span>
          </div>`;
        })
        .join("")
    : `<p class="card-desc">Classifica in aggiornamento.</p>`;

  container.innerHTML = `
    <div class="glass-card" style="margin-bottom:14px;">
      <div class="card-head">
        <h2>🔥 Vantaggi &amp; Convenzioni FUORIGIRI</h2>
        <span class="muted-tag">${level === "FUORIGIRI" ? "Sbloccati" : "Anteprima"}</span>
      </div>
      <div class="stack-list">${perksHtml}</div>
    </div>

    ${personalProgressHtml}
    ${vipReceiptFormHtml}

    <div class="glass-card">
      <div class="card-head">
        <h2>🏆 Classifica Presenze &amp; Uscite Verificate</h2>
        <span class="muted-tag">Top Rider FGB</span>
      </div>
      <div class="stack-list">${leaderboardHtml}</div>
    </div>
  `;

  document.getElementById("vipReceiptUploadForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!sessionUser || !sessionUser.approved) return;
    const sponsor = document.getElementById("rcpSponsorName").value.trim();
    const note = document.getElementById("rcpNote").value.trim();
    const file = document.getElementById("rcpPhotoFile").files?.[0];
    const fb = document.getElementById("rcpUploadFeedback");
    const btn = document.getElementById("btnSubmitVipReceipt");

    if (!sponsor || !file) {
      fb.textContent = "Inserisci il nome dello sponsor e seleziona la foto dello scontrino.";
      return;
    }

    btn.disabled = true;
    fb.textContent = "Compressione e caricamento scontrino in corso...";

    const compressedDataUrl = await compressPhotoForUpload(file);
    const uploadedUrl = await uploadImageToSupabaseStorage(compressedDataUrl, "scontrini").catch(() => null);
    const finalPhoto = uploadedUrl || compressedDataUrl;

    const receiptObj = {
      id: "rcp_" + Date.now(),
      username: sessionUser.username,
      nome: sessionUser.nome || sessionUser.username,
      sponsor,
      note,
      photoUrl: finalPhoto,
      createdAt: new Date().toISOString()
    };

    const res = await postUserAction("receipt_submit", receiptObj);
    btn.disabled = false;

    if (res.ok) {
      fb.textContent = "✓ Scontrino inviato! Riceverai la convalida dall'Admin a breve.";
      e.target.reset();
      await loadCockpitState();
    } else {
      fb.textContent = res.error || "Errore durante l'invio dello scontrino.";
    }
  });
}

// ==================== READER & AUTH MODAL ====================
function openReader(title, bodyHtml) {
  document.getElementById("readerTitle").textContent = title;
  document.getElementById("readerBody").innerHTML = bodyHtml;
  document.getElementById("readerModal").classList.remove("hidden");
}

function closeReader() {
  document.getElementById("readerModal").classList.add("hidden");
}

function openAuthModal(defaultTab = "login") {
  document.getElementById("authModal").classList.remove("hidden");
  document.getElementById("authFeedback").textContent = "";

  const loginForm = document.getElementById("loginForm");
  const regForm = document.getElementById("registerForm");
  const recForm = document.getElementById("recoverForm");
  const loggedBox = document.getElementById("loggedAccountBox");

  if (sessionUser && sessionUser.approved) {
    loginForm.classList.add("hidden");
    regForm.classList.add("hidden");
    recForm?.classList.add("hidden");
    loggedBox?.classList.remove("hidden");
    const summary = document.getElementById("loggedAccountSummary");
    if (summary) {
      summary.innerHTML = `Sei connesso come <strong>${escapeHtml(sessionUser.nome || sessionUser.username)}</strong> (@${escapeHtml(sessionUser.username)}) · Livello <strong>${escapeHtml(getUserLevel())}</strong>.`;
    }
    return;
  }

  loggedBox?.classList.add("hidden");
  const mode = ["login", "register", "recover"].includes(defaultTab) ? defaultTab : "login";
  loginForm.classList.toggle("hidden", mode !== "login");
  regForm.classList.toggle("hidden", mode !== "register");
  recForm?.classList.toggle("hidden", mode !== "recover");
  document.querySelectorAll("[data-auth-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.authMode === mode);
  });

  if (localStorage.getItem(COOKIE_CONSENT_KEY) === "1") {
    const lChk = document.getElementById("loginCookieCheckbox");
    const rChk = document.getElementById("regCookieCheckbox");
    if (lChk) lChk.checked = true;
    if (rChk) rChk.checked = true;
  }
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

function compressPhotoForUpload(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 1000;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function computeClientPasswordHash(username, password) {
  const cleanUser = String(username || "").trim().toLowerCase();
  const raw = `FGB_COCKPIT_V1::${cleanUser}::${String(password || "")}`;
  const data = new TextEncoder().encode(raw);
  const hashBuf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function attemptLocalFallbackLogin(username, passHash) {
  const cleanUser = String(username || "").trim().toLowerCase();
  const member = appState.membri && appState.membri[cleanUser];
  if (!member || !member.approved) {
    return { ok: false, error: "Utente non trovato o in attesa di approvazione." };
  }
  if (member.passwordClientHash && member.passwordClientHash === passHash) {
    return { ok: true, member, fallback: true };
  }
  if (!member.passwordClientHash) {
    member.passwordClientHash = passHash;
    saveStateToLocalCache(appState);
    return { ok: true, member, fallback: true };
  }
  return { ok: false, error: "Password errata." };
}

// ==================== INIT EVENT LISTENERS ====================
document.addEventListener("DOMContentLoaded", async () => {
  buildTachometerSectors();

  const savedMap = localStorage.getItem("fgb_map") || "ROAD";
  applyEngineMap(savedMap);

  initWelcomeGate();
  initInstallAppBanner();
  renderAll();
  runDoubleStartupCheck();

  loadCockpitState();

  // Policy links (Privacy, Cookie, Regolamento)
  document.querySelectorAll("[data-open-policy]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPolicyModal(el.dataset.openPolicy);
    });
  });

  // Tasti precompilazione rapida Key nel modale Registrazione
  document.querySelectorAll("[data-fill-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const keyInp = document.getElementById("regClubKey");
      if (keyInp) {
        keyInp.value = btn.dataset.fillKey || "";
        keyInp.focus();
      }
    });
  });

  // Tasto Richiedi Key su WhatsApp nel modale Auth
  document.getElementById("btnAuthRequestKeyWa")?.addEventListener("click", () => {
    const typedName = document.getElementById("regName")?.value || document.getElementById("regUser")?.value || "";
    openWhatsAppKeyRequest(typedName);
  });

  // Mappe motore & VR46
  document.querySelectorAll(".map-btn[data-map-btn]").forEach((btn) => {
    btn.addEventListener("click", () => applyEngineMap(btn.dataset.mapBtn));
  });

  document.getElementById("btnVr46")?.addEventListener("click", () => {
    const isAlready46 = document.documentElement.getAttribute("data-map") === "46";
    if (isAlready46) {
      applyEngineMap(prevNonVr46Map || "ROAD");
    } else {
      applyEngineMap("46");
    }
  });

  document.getElementById("btnExitVr46")?.addEventListener("click", () => {
    applyEngineMap(prevNonVr46Map || "ROAD");
  });

  // Jump tra sezioni e marce
  document.querySelectorAll("[data-jump-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetGear = Number(btn.dataset.jumpPage);
      const targetSection = btn.dataset.scrollTarget || null;
      document.getElementById("quickActionMenu")?.classList.add("hidden");
      document.getElementById("btnQuickFab")?.classList.remove("open");
      navigateToGear(targetGear, targetSection);
    });
  });

  // Quick FAB menu (+ accanto al contagiri)
  const fabBtn = document.getElementById("btnQuickFab");
  const fabMenu = document.getElementById("quickActionMenu");
  fabBtn?.addEventListener("click", () => {
    fabBtn.classList.toggle("open");
    fabMenu?.classList.toggle("hidden");
  });

  document.getElementById("btnQuickWa")?.addEventListener("click", () => {
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    window.open(`https://wa.me/${waNum}`, "_blank", "noopener");
  });

  document.getElementById("btnQuickWaGroup")?.addEventListener("click", () => {
    window.open("https://chat.whatsapp.com/BSJu4Nxtct177UZXEaVQyP", "_blank", "noopener");
  });

  document.getElementById("btnQuickSos")?.addEventListener("click", () => {
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (${sessionUser.moto || "Moto"})` : "Rider FGB";
    if (!navigator.geolocation) {
      const msg = encodeURIComponent(`🆘 SOS STRADA FGB! Rider: ${who}. Ho bisogno di supporto.`);
      window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const mapsLink = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`;
        const msg = encodeURIComponent(`🆘 SOS STRADA FGB! Rider: ${who}.\nPosizione GPS esatta: ${mapsLink}`);
        window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
      },
      () => {
        const msg = encodeURIComponent(`🆘 SOS STRADA FGB! Rider: ${who}. Posizione GPS non disponibile, ti scrivo subito.`);
        window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
      },
      { timeout: 5000 }
    );
  });

  // Filtri Eventi, News, Mercatino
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
      renderNewsSection();
    });
  });

  document.querySelectorAll("[data-merc-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentMercCat = btn.dataset.mercCat;
      document.querySelectorAll("[data-merc-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      renderPage3Store();
    });
  });

  // Partner Inquiry & Upgrade WhatsApp
  document.getElementById("btnPartnerWa")?.addEventListener("click", () => {
    const brand = document.getElementById("inqBrand")?.value.trim();
    const sector = document.getElementById("inqSector")?.value.trim();
    const note = document.getElementById("inqNote")?.value.trim();
    if (!brand || !sector) {
      showCockpitToast("Inserisci Nome Azienda e Settore prima di inviare.", true);
      return;
    }
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const msg = encodeURIComponent(
      `Ciao Staff FGB! Richiesta Partnership Ufficiale:\n- Brand/Officina: ${brand}\n- Settore: ${sector}\n- Proposta: ${note || "Contatto conoscitivo"}`
    );
    window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
  });

  document.getElementById("btnPartnerMail")?.addEventListener("click", () => {
    const brand = document.getElementById("inqBrand")?.value.trim() || "Nuovo Partner";
    const sector = document.getElementById("inqSector")?.value.trim() || "";
    const note = document.getElementById("inqNote")?.value.trim() || "";
    const email = window.FGB_CONFIG?.officialContacts?.email || "fuorigiribikers@gmail.com";
    const subject = encodeURIComponent(`Richiesta Partnership FGB · ${brand}`);
    const body = encodeURIComponent(`Azienda: ${brand}\nSettore: ${sector}\nMessaggio: ${note}`);
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
  });

  document.getElementById("btnRequestUpgradeWa")?.addEventListener("click", () => {
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const who = sessionUser ? `${sessionUser.nome || sessionUser.username} (@${sessionUser.username})` : "Rider";
    const msg = encodeURIComponent(`Ciao Staff FGB! Vorrei informazioni per la Maglia Ufficiale / Club Key (${who}).`);
    window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
  });

  // Toggle form Mercatino
  document.getElementById("btnToggleMercatinoForm")?.addEventListener("click", () => {
    if (!sessionUser || !sessionUser.approved) {
      showCockpitToast("Accedi con la tua Key Membro per pubblicare un annuncio nel mercatino.", true);
      openAuthModal("login");
      return;
    }
    document.getElementById("mercatinoForm")?.classList.toggle("hidden");
  });

  // Modali Open / Close
  document.getElementById("btnOpenAuth")?.addEventListener("click", () => {
    if (sessionUser && sessionUser.approved) {
      navigateToGear(5);
    } else {
      openAuthModal("login");
    }
  });
  document.getElementById("btnBannerAuth")?.addEventListener("click", () => openAuthModal("login"));
  document.getElementById("btnLogout")?.addEventListener("click", () => {
    clearRiderSession();
    closeAuthModal();
    renderAll();
  });
  document.getElementById("btnCloseIgStory")?.addEventListener("click", () => {
    document.getElementById("igStoryModal")?.classList.add("hidden");
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.closeModal;
      if (targetId === "authModal") closeAuthModal();
      else if (targetId === "readerModal") closeReader();
      else document.getElementById(targetId)?.classList.add("hidden");
    });
  });

  document.querySelectorAll("[data-auth-mode]").forEach((btn) => {
    btn.addEventListener("click", () => openAuthModal(btn.dataset.authMode));
  });

  // Login Form
  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("authFeedback");
    localStorage.setItem(COOKIE_CONSENT_KEY, "1");
    fb.textContent = "Verifica credenziali in corso...";
    const username = document.getElementById("loginUser").value.trim().toLowerCase();
    const password = document.getElementById("loginPass").value;
    const passHash = await computeClientPasswordHash(username, password);

    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "member", username, password, passHash })
      });
      clearTimeout(tid);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const localCheck = attemptLocalFallbackLogin(username, passHash);
        if (localCheck.ok) {
          saveRiderSession(localCheck.member, "");
          closeAuthModal();
          renderAll();
          return;
        }
        fb.textContent = data.error || localCheck.error || "Accesso negato.";
        return;
      }
      const memberWithHash = { ...data.member, passwordClientHash: passHash };
      saveRiderSession(memberWithHash, data.token || "");
      closeAuthModal();
      await loadCockpitState();
    } catch (err) {
      const localCheck = attemptLocalFallbackLogin(username, passHash);
      if (localCheck.ok) {
        saveRiderSession(localCheck.member, "");
        closeAuthModal();
        renderAll();
      } else {
        fb.textContent = localCheck.error || "Connessione assente: impossibile verificare account.";
      }
    }
  });

  // Password dimenticata -> reset rapido su WhatsApp
  document.getElementById("btnForgotPassWa")?.addEventListener("click", () => {
    const typedUser = document.getElementById("loginUser")?.value.trim() || "[Il mio Username]";
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const msg = encodeURIComponent(
      `Ciao Staff FGB! Ho dimenticato la password del Cockpit.\nUsername: ${typedUser}\nPotete reimpostarla?`
    );
    window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
  });

  // Switch rapidi nel modale Auth & Recupero Accesso
  document.getElementById("btnSwitchToRecover")?.addEventListener("click", () => {
    const typedUser = document.getElementById("loginUser")?.value.trim() || "";
    openAuthModal("recover");
    const recU = document.getElementById("recUser");
    if (recU && typedUser && !typedUser.includes("@")) recU.value = typedUser;
  });
  document.getElementById("btnSwitchToRegister")?.addEventListener("click", () => openAuthModal("register"));
  document.getElementById("btnAlreadyRegisteredSwitch")?.addEventListener("click", () => openAuthModal("login"));

  document.getElementById("recoverForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("authFeedback");
    const username = document.getElementById("recUser").value.trim().toLowerCase();
    const contact = document.getElementById("recContact").value.trim().toLowerCase();
    const newPassword = document.getElementById("recNewPass").value;
    const newPassHash = await computeClientPasswordHash(username, newPassword);

    fb.textContent = "Verifica dati e aggiornamento password...";
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "recover",
          username,
          contact,
          newPassword,
          newPassHash
        })
      });
      clearTimeout(tid);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.member) {
        saveRiderSession({ ...data.member, passwordClientHash: newPassHash }, data.token || "");
        fb.textContent = "✓ Password aggiornata! Accesso eseguito.";
        setTimeout(() => closeAuthModal(), 800);
        await loadCockpitState();
        return;
      }

      const localMem = appState.membri?.[username];
      const normPhone = (v) => String(v || "").replace(/\D/g, "").slice(-9);
      const matchEmail = localMem?.email && localMem.email.trim().toLowerCase() === contact;
      const matchPhone = localMem?.telefono && normPhone(localMem.telefono) && normPhone(localMem.telefono) === normPhone(contact);
      if (localMem && localMem.approved && (matchEmail || matchPhone)) {
        localMem.passwordClientHash = newPassHash;
        await postUserAction("password_reset_local", { username, passHash: newPassHash });
        saveRiderSession(localMem, "");
        fb.textContent = "✓ Identità verificata! Password aggiornata e accesso eseguito.";
        setTimeout(() => closeAuthModal(), 800);
        renderAll();
        return;
      }

      fb.textContent = data.error || "Username o Email/Telefono non corrispondenti. Usa il tasto WhatsApp qui sotto se hai bisogno di supporto.";
    } catch (err) {
      fb.textContent = "Connessione assente: usa il tasto WhatsApp qui sotto per il reset immediato.";
    }
  });

  // Register Form (allineato con worker.js POST /auth { role: "register" })
  document.getElementById("registerForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("authFeedback");
    localStorage.setItem(COOKIE_CONSENT_KEY, "1");
    const username = document.getElementById("regUser").value.trim().toLowerCase();
    const password = document.getElementById("regPass").value;

    if (appState.membri && appState.membri[username]) {
      openAuthModal("login");
      const loginInp = document.getElementById("loginUser");
      if (loginInp) loginInp.value = username;
      fb.innerHTML = `⚠️ <strong>Account @${escapeHtml(username)} già registrato!</strong> Inserisci la tua password qui per accedere oppure usa <em>"Password o Key dimenticata?"</em>.`;
      return;
    }

    fb.textContent = "Verifica Key e attivazione profilo...";
    const passHash = await computeClientPasswordHash(username, password);

    const payload = {
      role: "register",
      clubKey: document.getElementById("regClubKey").value.trim(),
      nome: document.getElementById("regName").value.trim(),
      username,
      password,
      passHash,
      email: document.getElementById("regEmail").value.trim(),
      telefono: document.getElementById("regPhone").value.trim(),
      moto: document.getElementById("regMoto").value.trim(),
      zona: document.getElementById("regZona")?.value || "Caserta"
    };

    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      clearTimeout(tid);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const errText = String(data.error || "");
        if (/già registrat|esiste già|already/i.test(errText)) {
          openAuthModal("login");
          const loginInp = document.getElementById("loginUser");
          if (loginInp) loginInp.value = username;
          fb.innerHTML = `⚠️ <strong>Sei già registrato (@${escapeHtml(username)})!</strong> Inserisci la tua password qui per accedere oppure clicca su <em>"Password o Key dimenticata?"</em>.`;
          return;
        }
        if (res.status === 429 || data.quotaExceeded) {
          throw new Error("SPILLOVER_REG");
        }
        fb.textContent = errText || "Errore durante la registrazione.";
        return;
      }
      if (data.autoApproved && data.member) {
        saveRiderSession({ ...data.member, passwordClientHash: passHash }, data.token || "");
        fb.textContent = data.message || "Accesso attivato! Benvenuto nel Digital Cockpit FGB.";
        e.target.reset();
        setTimeout(() => closeAuthModal(), 800);
        await loadCockpitState();
      } else {
        fb.textContent = data.message || "Richiesta inviata! Attendi l'approvazione dell'Admin.";
        e.target.reset();
      }
    } catch (err) {
      const cleanKey = String(payload.clubKey || "").toUpperCase();
      const isRiderInstant = cleanKey === "FGB-2026-RIDER";
      const isVipKey = cleanKey === "FGB-2026-RACING" || cleanKey === "FGB-2026-CLUB" || cleanKey === "FGB-FUORIGIRI-2026";
      if (!isRiderInstant && !isVipKey) {
        fb.textContent = "Key non valida. Usa la Key Membro (FGB-2026-RIDER) o richiedila su WhatsApp.";
        return;
      }

      const record = {
        username: payload.username,
        nome: payload.nome || payload.username,
        email: payload.email || "",
        telefono: payload.telefono || "",
        whatsapp: payload.telefono || "",
        moto: payload.moto || "",
        zona: payload.zona || "Caserta",
        livello: isRiderInstant ? "Membro" : "VIP",
        approved: isRiderInstant,
        approvedAt: isRiderInstant ? Date.now() : undefined,
        passwordClientHash: passHash,
        createdAt: new Date().toISOString()
      };

      const spillOk = await pushGranularSpilloverToEngines(
        isRiderInstant ? "member_upsert" : "pending_register",
        record,
        isRiderInstant ? record : [...(appState.pendingMembers || []), record]
      );

      if (spillOk) {
        if (isRiderInstant) {
          appState.membri = appState.membri || {};
          appState.membri[record.username] = record;
          saveStateToLocalCache(appState);
          saveRiderSession(record, "");
          fb.textContent = "✓ Account Membro attivato subito! Benvenuto nel Digital Cockpit FGB.";
          e.target.reset();
          setTimeout(() => closeAuthModal(), 800);
          renderAll();
        } else {
          appState.pendingMembers = appState.pendingMembers || [];
          appState.pendingMembers.push(record);
          saveStateToLocalCache(appState);
          fb.textContent = "✓ Richiesta VIP/Fuorigiri salvata in coda! L'Admin la vedrà automaticamente.";
          e.target.reset();
        }
      } else {
        fb.textContent = "Errore di rete durante l'invio della richiesta.";
      }
    }
  });

  // Mercatino Form
  document.getElementById("mercatinoForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!sessionUser || !sessionUser.approved) return;

    let photoData = "";
    const fileInput = document.getElementById("mercPhotoInput");
    if (fileInput?.files && fileInput.files[0]) {
      const compressed = await compressPhotoForUpload(fileInput.files[0]);
      const cloudUrl = await uploadImageToSupabaseStorage(compressed, "mercatino").catch(() => null);
      photoData = cloudUrl || compressed;
    }

    const res = await postUserAction("mercatino_add", {
      titolo: document.getElementById("mercTitle").value.trim(),
      categoria: document.getElementById("mercCat").value,
      prezzo: document.getElementById("mercPrice").value.trim(),
      contatto: document.getElementById("mercContact").value.trim(),
      descrizione: document.getElementById("mercDesc").value.trim(),
      foto: photoData,
      autore: sessionUser.nome || sessionUser.username,
      username: sessionUser.username
    });

    if (res.ok) {
      e.target.reset();
      e.target.classList.add("hidden");
      showCockpitToast("Annuncio inviato in moderazione! Sarà visibile appena approvato dall'Admin.", false);
    } else {
      showCockpitToast(res.error || "Errore durante l'invio dell'annuncio.", true);
    }
  });

  let scrollTicking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (scrollTicking || gearAnimFrame) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        updateTachoVisual(computeGearRpm(), currentGear);
        scrollTicking = false;
      });
    },
    { passive: true }
  );
});

/* ============================================================
   PROFILO PILOTA · NAVIGAZIONE + FORM + STORICO RUOTA
   ============================================================ */
let previousGearBeforeProfile = 3;
const WHEEL_HISTORY_KEY = "fgb_wheel_history_v1";

function _isSessionLogged() {
  return Boolean(sessionUser && sessionUser.username);
}

function updateTopbarProfileButtons() {
  const btnAccedi  = document.getElementById("btnOpenAuth");
  const btnProfilo = document.getElementById("btnOpenProfile");
  const logged = _isSessionLogged();
  if (btnAccedi)  btnAccedi.classList.toggle("hidden", logged);
  if (btnProfilo) btnProfilo.classList.toggle("hidden", !logged);
}

function navigateToProfile() {
  if (!_isSessionLogged()) {
    if (typeof showCockpitToast === "function") showCockpitToast("Effettua l'accesso per aprire il tuo profilo.", true);
    try { typeof openAuthModal === "function" && openAuthModal("login"); } catch (e) {}
    return;
  }

  const activePage = document.querySelector(".cockpit-page.active");
  if (activePage && activePage.id !== "page-profile") {
    const g = Number(activePage.dataset.gear);
    if (g >= 1 && g <= 6) previousGearBeforeProfile = g;
  }

  document.querySelectorAll(".cockpit-page").forEach(p => p.classList.remove("active"));
  const profilePage = document.getElementById("page-profile");
  if (profilePage) {
    profilePage.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  loadProfileForm();
  renderProfileStatus();
  renderProfileHistory();

  const backBtn = document.getElementById("btnProfileBack");
  if (backBtn) {
    const sec = (window.SECTORS || []).find(s => s.gear === previousGearBeforeProfile);
    const label = sec ? sec.label : "Torna indietro";
    backBtn.textContent = `← Torna a ${label}`;
  }
}
window.navigateToProfile = navigateToProfile;

function navigateBackFromProfile() {
  if (typeof navigateToGear === "function") {
    navigateToGear(previousGearBeforeProfile || 3);
  } else {
    document.querySelectorAll(".cockpit-page").forEach(p => p.classList.remove("active"));
    const target = document.querySelector(`.cockpit-page[data-gear="${previousGearBeforeProfile || 3}"]`);
    target?.classList.add("active");
  }
}

function loadProfileForm() {
  const u = sessionUser || {};
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };
  set("profileUsername", u.username || "");
  set("profileName",     u.name || u.nome || "");
  set("profilePhone",    u.phone || u.telefono || u.tel || "");
  set("profileEmail",    u.email || "");
  set("profileMoto",     u.moto || "");
  set("profileSize",     u.size || u.taglia || "");
}

function validateProfileForm() {
  const name  = (document.getElementById("profileName")?.value || "").trim();
  const phone = (document.getElementById("profilePhone")?.value || "").trim();
  const email = (document.getElementById("profileEmail")?.value || "").trim();
  const moto  = (document.getElementById("profileMoto")?.value || "").trim();
  const size  = document.getElementById("profileSize")?.value || "";
  const errors = [];
  if (name.length < 2) errors.push("Il nome deve avere almeno 2 caratteri.");
  if (!phone || phone.replace(/[^0-9+]/g, "").length < 8)
    errors.push("Numero WhatsApp non valido (min. 8 cifre).");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.push("Email non valida.");
  if (moto.length < 2) errors.push("Inserisci la tua moto.");
  if (!["XS", "S", "M", "L", "XL", "XXL"].includes(size))
    errors.push("Seleziona una taglia abbigliamento.");
  return { errors, values: { name, phone, telefono: phone, email, moto, size } };
}

async function saveProfileForm(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (!_isSessionLogged()) {
    if (typeof showCockpitToast === "function") showCockpitToast("Devi essere loggato per salvare.", true);
    return;
  }

  const msgEl = document.getElementById("profileSaveMsg");
  const { errors, values } = validateProfileForm();
  if (errors.length) {
    if (msgEl) {
      msgEl.textContent = "⚠️ " + errors[0];
      msgEl.classList.remove("hidden");
      msgEl.style.color = "#ff8a75";
    }
    return;
  }

  Object.assign(sessionUser, values);
  saveRiderSession(sessionUser, sessionToken);

  try {
    await syncMemberProfileUpdateFirebase(sessionUser.username, values);
  } catch (err) {
    console.warn("[profilo] sync Firebase fallito:", err);
  }

  try {
    if (window.FGB_CONFIG?.workerUrl && sessionToken) {
      fetch(`${window.FGB_CONFIG.workerUrl}/action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          type: "update_profile",
          token: sessionToken,
          payload: { username: sessionUser.username, updates: values }
        })
      }).catch(() => {});
    }
  } catch (e) {}

  try {
    if (window.FGBWheel && typeof window.FGBWheel.setUser === "function") {
      const level = (typeof getUserLevel === "function" ? getUserLevel() : (sessionUser.livello || sessionUser.level || "Ospite")) || "Ospite";
      window.FGBWheel.setUser({
        level: String(level).toLowerCase(),
        profileComplete: Boolean(values.phone && values.email && values.moto),
        hasShirt: Boolean(sessionUser.hasOfficialJersey || sessionUser.haMaglia)
      });
    }
  } catch (e) {}

  if (msgEl) {
    msgEl.textContent = "✓ Profilo salvato correttamente";
    msgEl.classList.remove("hidden");
    msgEl.style.color = "#18e07f";
    setTimeout(() => msgEl.classList.add("hidden"), 3000);
  }
  if (typeof showCockpitToast === "function") showCockpitToast("Profilo aggiornato!", false);
  renderProfileStatus();
}

function renderProfileStatus() {
  const level = (typeof getUserLevel === "function" ? getUserLevel() : (sessionUser?.livello || sessionUser?.level || "Ospite")) || "Ospite";
  const lvLower = String(level).toLowerCase();

  const badge = document.getElementById("profileLevelBadge");
  if (badge) {
    badge.className = "level-pill level-" + lvLower;
    badge.textContent = level;
  }

  const levelText = document.getElementById("profileLevelText");
  if (levelText) levelText.textContent = level;

  const points = Number(sessionUser?.points || sessionUser?.punti || 0);
  const nextThreshold =
    lvLower === "ospite" ? 100 :
    lvLower === "membro" ? 500 :
    lvLower === "vip"    ? 1000 : 1000;
  const pct = Math.min(100, Math.max(0, (points / nextThreshold) * 100));

  const ptText = document.getElementById("profilePointsText");
  if (ptText) ptText.textContent = `${points.toLocaleString("it-IT")} / ${nextThreshold}`;

  const bar = document.getElementById("profileProgressBar");
  if (bar) bar.style.width = pct.toFixed(1) + "%";

  const boostBox = document.getElementById("profileBoostBox");
  const hasBoost = Boolean(sessionUser?.boost75Attivo || sessionUser?.firstSpinBoost);
  if (boostBox) boostBox.classList.toggle("hidden", !hasBoost);
}

function loadWheelHistory() {
  try {
    const raw = localStorage.getItem(WHEEL_HISTORY_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function pushWheelHistory(entry) {
  try {
    const arr = loadWheelHistory();
    arr.push(entry);
    if (arr.length > 100) arr.splice(0, arr.length - 100);
    localStorage.setItem(WHEEL_HISTORY_KEY, JSON.stringify(arr));
  } catch (e) {}
}

function renderProfileHistory() {
  const history = loadWheelHistory();
  const countEl = document.getElementById("profileHistoryCount");
  const listEl  = document.getElementById("profileHistoryList");

  if (countEl) countEl.textContent = history.length + " giri";
  if (!listEl) return;

  if (!history.length) {
    listEl.innerHTML = '<div class="hint-text" style="text-align:center;padding:18px;">Nessun giro registrato. Gira la ruota nello Store!</div>';
    return;
  }

  const recent = history.slice(-10).reverse();
  listEl.innerHTML = recent.map(h => {
    const d = new Date(h.timestamp || Date.now());
    const dateStr = d.toLocaleDateString("it-IT", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
    });
    const deltaTxt =
      h.pointsDelta > 0 ? `+${h.pointsDelta} PT`
      : h.pointsDelta < 0 ? `${h.pointsDelta} PT`
      : `${h.pointsAfter || 0} PT`;
    const deltaColor =
      h.pointsDelta > 0 ? "#18e07f"
      : h.pointsDelta < 0 ? "#ff8a75" : "#9a9aa3";

    return `
      <div class="leaderboard-row">
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:0.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${h.icon ? h.icon + " " : ""}${typeof escapeHtml === "function" ? escapeHtml(h.label || "Premio") : (h.label || "Premio")}
          </div>
          <div style="font-size:0.74rem;color:var(--text-muted);">${dateStr}</div>
        </div>
        <div style="font-family:var(--font-display);font-weight:800;font-size:0.9rem;color:${deltaColor};white-space:nowrap;">
          ${deltaTxt}
        </div>
      </div>`;
  }).join("");
}

function initProfileSection() {
  document.getElementById("profileForm")?.addEventListener("submit", saveProfileForm);
  document.getElementById("btnProfileBack")?.addEventListener("click", navigateBackFromProfile);
  document.getElementById("btnOpenProfile")?.addEventListener("click", navigateToProfile);

  document.querySelectorAll("[data-jump-profile]").forEach(el => {
    el.addEventListener("click", () => {
      document.getElementById("quickActionMenu")?.classList.add("hidden");
      document.getElementById("btnQuickFab")?.classList.remove("open");
      navigateToProfile();
    });
  });

  updateTopbarProfileButtons();

  if (window.FGBWheel) {
    const prevProfileCb = window.FGBWheel.onRequestProfileComplete;
    window.FGBWheel.onRequestProfileComplete = () => {
      if (typeof prevProfileCb === "function") { try { prevProfileCb(); } catch (e) {} }
      navigateToProfile();
    };

    const prevResultCb = window.FGBWheel.onResult;
    window.FGBWheel.onResult = (result) => {
      if (typeof prevResultCb === "function") { try { prevResultCb(result); } catch (e) {} }

      if (sessionUser) {
        sessionUser.points = Number(result.points || 0);
        saveRiderSession(sessionUser, sessionToken);
      }

      const cost = 100;
      const reward = result.slice?.id === "pts50" ? 50
                   : result.slice?.id === "pts100" ? 100 : 0;

      pushWheelHistory({
        timestamp: Date.now(),
        sliceId: result.slice?.id || null,
        icon: result.slice?.icon || "🎰",
        label: result.label || "Premio",
        pointsDelta: reward - cost,
        pointsAfter: result.points
      });

      if (document.getElementById("page-profile")?.classList.contains("active")) {
        renderProfileStatus();
        renderProfileHistory();
      }
    };

    if (sessionUser) {
      const level = (typeof getUserLevel === "function" ? getUserLevel() : (sessionUser.livello || sessionUser.level || "Ospite")) || "Ospite";
      window.FGBWheel.setUser({
        points: Number(sessionUser.points || sessionUser.punti || 0),
        level: String(level).toLowerCase(),
        isTemporary: Boolean(sessionUser.fuorigiriExpiresAt),
        profileComplete: Boolean((sessionUser.phone || sessionUser.telefono || sessionUser.tel) && sessionUser.email && sessionUser.moto),
        hasShirt: Boolean(sessionUser.hasOfficialJersey || sessionUser.haMaglia),
        hasDeposit: Boolean(sessionUser.hasDeposit ?? true),
        firstSpinBoost: Boolean(sessionUser.boost75Attivo || sessionUser.firstSpinBoost)
      });
    }
  }
}
