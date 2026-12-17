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
  fgbProtectStateWithLocal,
  syncMemberProfileUpdateFirebase
} from "./firebase-sync.js?v=52";

window.SECTORS = [
  { gear: 1, label: "1ª HOME" },
  { gear: 2, label: "2ª CALENDARIO" },
  { gear: 3, label: "3ª STORE" },
  { gear: 4, label: "4ª CLASSIFICA" },
  { gear: 5, label: "5ª TESSERA" },
  { gear: 6, label: "6ª REGOLAMENTO" }
];

const SESSION_KEY = "fgb_cockpit_session_v1";
const TOKEN_KEY = "fgb_cockpit_token_v1";
const WHEEL_HISTORY_KEY = "fgb_wheel_history_v1";

let sessionUser = null;
let sessionToken = null;
let previousGearBeforeProfile = 3;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showCockpitToast(msg, isError = false) {
  const el = document.getElementById("cockpitToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle("error", Boolean(isError));
  el.classList.remove("hidden");
  clearTimeout(window.__fgbToastTimer);
  window.__fgbToastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
}

function getUserLevel() {
  const pts = Number(sessionUser?.points || 0);
  if (!sessionUser || !sessionUser.username) return "Ospite";
  if (pts >= 1000) return "VIP";
  if (pts >= 100) return "Membro";
  return "Ospite";
}

function saveRiderSession(member, token) {
  sessionUser = member;
  sessionToken = token || sessionToken || ("demo-token-" + (member?.username || "guest"));
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    localStorage.setItem(TOKEN_KEY, sessionToken);
  } catch (e) {}
  try { updateTopbarProfileButtons(); } catch (e) {}
  try { renderAll(); } catch (e) {}
}

function clearRiderSession() {
  sessionUser = null;
  sessionToken = null;
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } catch (e) {}
  try { updateTopbarProfileButtons(); } catch (e) {}
  try { renderAll(); } catch (e) {}
}

function loadInitialSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      sessionUser = JSON.parse(raw);
      sessionToken = localStorage.getItem(TOKEN_KEY) || "demo-token";
      return;
    }
  } catch (e) {}
  // Demo user pronto all'uso così la ruota e il profilo sono subito testabili
  sessionUser = {
    username: "pilota_fgb",
    name: "",
    phone: "",
    email: "",
    size: "",
    points: 300,
    hasOfficialJersey: false,
    hasDeposit: true,
    boost75Attivo: true
  };
  sessionToken = "demo-token-pilota_fgb";
}

function navigateToGear(gear) {
  const g = Number(gear) || 3;
  document.querySelectorAll(".cockpit-page").forEach(p => p.classList.remove("active"));
  document.querySelector(`.cockpit-page[data-gear="${g}"]`)?.classList.add("active");
  document.querySelectorAll(".gear-btn").forEach(b => {
    b.classList.toggle("active", Number(b.dataset.gear) === g);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAuthModal() {
  document.getElementById("authModal")?.classList.remove("hidden");
}
function closeAuthModal() {
  document.getElementById("authModal")?.classList.add("hidden");
}

function renderAll() {
  const pts = Number(sessionUser?.points || 0);
  const lvl = getUserLevel();
  const displayName = sessionUser?.name || sessionUser?.username || "Ospite";

  const pill = document.getElementById("topbarPointsPill");
  if (pill) pill.textContent = `${pts.toLocaleString("it-IT")} PT`;

  const homeName = document.getElementById("homePilotName");
  const homePts = document.getElementById("homePilotPoints");
  if (homeName) homeName.textContent = displayName;
  if (homePts) homePts.textContent = `${lvl} · ${pts.toLocaleString("it-IT")} PT`;

  const cardBadge = document.getElementById("cardLevelBadge");
  const cardName = document.getElementById("cardPilotName");
  const cardUser = document.getElementById("cardPilotUser");
  const cardSize = document.getElementById("cardPilotSize");
  if (cardBadge) {
    cardBadge.className = "level-pill level-" + lvl.toLowerCase();
    cardBadge.textContent = lvl;
  }
  if (cardName) cardName.textContent = displayName;
  if (cardUser) cardUser.textContent = sessionUser?.username ? "@" + sessionUser.username : "@guest";
  if (cardSize) cardSize.textContent = sessionUser?.size || "—";

  // Specifiche controllabili
  const complete = Boolean(sessionUser?.name && sessionUser?.phone && sessionUser?.email && sessionUser?.size);
  const specProfile = document.getElementById("specProfileStatus");
  if (specProfile) {
    specProfile.textContent = complete ? "Completo" : "Incompleto";
    specProfile.classList.toggle("ok", complete);
  }
  const specSize = document.getElementById("specSizeValue");
  if (specSize) specSize.textContent = sessionUser?.size || "—";

  const tJersey = document.getElementById("specToggleJersey");
  const tBoost = document.getElementById("specToggleBoost");
  const tDeposit = document.getElementById("specToggleDeposit");
  if (tJersey) tJersey.checked = Boolean(sessionUser?.hasOfficialJersey);
  if (tBoost) tBoost.checked = Boolean(sessionUser?.boost75Attivo || sessionUser?.firstSpinBoost);
  if (tDeposit) tDeposit.checked = Boolean(sessionUser?.hasDeposit ?? true);

  // Sync wheel
  if (window.FGBWheel && typeof window.FGBWheel.setUser === "function") {
    window.FGBWheel.setUser({
      points: pts,
      level: lvl.toLowerCase(),
      isTemporary: Boolean(sessionUser?.fuorigiriExpiresAt),
      profileComplete: complete,
      hasShirt: Boolean(sessionUser?.hasOfficialJersey),
      hasDeposit: Boolean(sessionUser?.hasDeposit ?? true),
      firstSpinBoost: Boolean(sessionUser?.boost75Attivo || sessionUser?.firstSpinBoost)
    });
  }

  // Classifica demo
  const lb = document.getElementById("leaderboardList");
  if (lb) {
    const rows = [
      { name: "Andrea Moto", pts: 1250 },
      { name: "Elena R1", pts: 840 },
      { name: displayName + " (tu)", pts }
    ].sort((a, b) => b.pts - a.pts);
    lb.innerHTML = rows.map((r, i) => `
      <div class="leaderboard-row">
        <strong>#${i + 1} ${escapeHtml(r.name)}</strong>
        <span style="color:var(--accent-2);font-weight:800;">${r.pts.toLocaleString("it-IT")} PT</span>
      </div>`).join("");
  }
}

/* ============================================================
   PROFILO PILOTA · NAVIGAZIONE + FORM + STORICO RUOTA
   ============================================================ */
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
    showCockpitToast("Effettua l'accesso per aprire il tuo profilo.", true);
    openAuthModal("login");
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

function navigateBackFromProfile() {
  navigateToGear(previousGearBeforeProfile || 3);
}

function loadProfileForm() {
  const u = sessionUser || {};
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };
  set("profileUsername", u.username || "");
  set("profileName",     u.name     || "");
  set("profilePhone",    u.phone    || "");
  set("profileEmail",    u.email    || "");
  set("profileSize",     u.size     || "");
}

function validateProfileForm() {
  const name  = (document.getElementById("profileName")?.value || "").trim();
  const phone = (document.getElementById("profilePhone")?.value || "").trim();
  const email = (document.getElementById("profileEmail")?.value || "").trim();
  const size  = document.getElementById("profileSize")?.value || "";
  const errors = [];
  if (name.length < 2) errors.push("Il nome deve avere almeno 2 caratteri.");
  if (!phone || phone.replace(/[^0-9+]/g, "").length < 8)
    errors.push("Numero WhatsApp non valido (min. 8 cifre).");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.push("Email non valida.");
  if (!["XS", "S", "M", "L", "XL", "XXL"].includes(size))
    errors.push("Seleziona una taglia abbigliamento.");
  return { errors, values: { name, phone, email, size } };
}

async function saveProfileForm(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (!_isSessionLogged()) {
    showCockpitToast("Devi essere loggato per salvare.", true);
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
      window.FGBWheel.setUser({
        profileComplete: Boolean(values.name && values.phone && values.email && values.size),
        hasShirt: Boolean(sessionUser.hasOfficialJersey)
      });
    }
  } catch (e) {}

  if (msgEl) {
    msgEl.textContent = "✓ Profilo salvato correttamente";
    msgEl.classList.remove("hidden");
    msgEl.style.color = "#18e07f";
    setTimeout(() => msgEl.classList.add("hidden"), 3000);
  }
  showCockpitToast("Profilo aggiornato!", false);
  renderProfileStatus();
}

function renderProfileStatus() {
  const level = getUserLevel();
  const lvLower = level.toLowerCase();

  const badge = document.getElementById("profileLevelBadge");
  if (badge) {
    badge.className = "level-pill level-" + lvLower;
    badge.textContent = level;
  }

  const levelText = document.getElementById("profileLevelText");
  if (levelText) levelText.textContent = level;

  const points = Number(sessionUser?.points || 0);
  const nextThreshold =
    level === "Ospite" ? 100 :
    level === "Membro" ? 500 :
    level === "VIP"    ? 1000 : 1000;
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
            ${h.icon ? h.icon + " " : ""}${escapeHtml(h.label || "Premio")}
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
        sessionUser.boost75Attivo = false;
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
  }
}

function initApp() {
  loadInitialSession();
  window.FGBWheel?.init();
  initProfileSection();
  renderAll();

  // Navigazione marce
  document.querySelectorAll(".gear-btn").forEach(btn => {
    btn.addEventListener("click", () => navigateToGear(btn.dataset.gear));
  });
  document.querySelectorAll("[data-jump-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById("quickActionMenu")?.classList.add("hidden");
      navigateToGear(btn.dataset.jumpPage);
    });
  });
  document.getElementById("btnBrandHome")?.addEventListener("click", () => navigateToGear(1));

  // Quick FAB
  document.getElementById("btnQuickFab")?.addEventListener("click", () => {
    document.getElementById("quickActionMenu")?.classList.toggle("hidden");
  });
  document.getElementById("btnQuickLogout")?.addEventListener("click", () => {
    document.getElementById("quickActionMenu")?.classList.add("hidden");
    clearRiderSession();
    navigateToGear(1);
    showCockpitToast("Sessione chiusa.", false);
  });

  // Auth modal
  document.getElementById("btnOpenAuth")?.addEventListener("click", openAuthModal);
  document.getElementById("btnCloseAuth")?.addEventListener("click", closeAuthModal);
  document.getElementById("authForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const u = (document.getElementById("authUsername")?.value || "").trim().toLowerCase();
    if (u.length < 2) return;
    saveRiderSession({
      username: u,
      name: "",
      phone: "",
      email: "",
      size: "",
      points: 300,
      hasOfficialJersey: false,
      hasDeposit: true,
      boost75Attivo: true
    }, "demo-token-" + u);
    closeAuthModal();
    showCockpitToast(`Benvenuto @${u}!`, false);
  });

  // RSVP demo
  document.getElementById("btnRsvpDemo")?.addEventListener("click", () => {
    if (!sessionUser) return openAuthModal();
    sessionUser.points = Number(sessionUser.points || 0) + 50;
    saveRiderSession(sessionUser, sessionToken);
    showCockpitToast("Presenza confermata! +50 PT", false);
  });

  // Specifiche controllabili
  document.getElementById("specToggleJersey")?.addEventListener("change", (e) => {
    if (!sessionUser) return;
    sessionUser.hasOfficialJersey = e.target.checked;
    saveRiderSession(sessionUser, sessionToken);
  });
  document.getElementById("specToggleBoost")?.addEventListener("change", (e) => {
    if (!sessionUser) return;
    sessionUser.boost75Attivo = e.target.checked;
    saveRiderSession(sessionUser, sessionToken);
  });
  document.getElementById("specToggleDeposit")?.addEventListener("change", (e) => {
    if (!sessionUser) return;
    sessionUser.hasDeposit = e.target.checked;
    saveRiderSession(sessionUser, sessionToken);
  });
  document.getElementById("btnAddPoints100")?.addEventListener("click", () => {
    if (!sessionUser) return openAuthModal();
    sessionUser.points = Number(sessionUser.points || 0) + 100;
    saveRiderSession(sessionUser, sessionToken);
    showCockpitToast("+100 PT aggiunti!", false);
  });
  document.getElementById("btnAddPoints500")?.addEventListener("click", () => {
    if (!sessionUser) return openAuthModal();
    sessionUser.points = Number(sessionUser.points || 0) + 500;
    saveRiderSession(sessionUser, sessionToken);
    showCockpitToast("+500 PT aggiunti!", false);
  });
}

document.addEventListener("DOMContentLoaded", initApp);
