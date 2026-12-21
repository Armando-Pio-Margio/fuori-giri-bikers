
async function copyTextToClipboard(text, successMsg = "Copiato!") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(successMsg);
  }
}


function showToast(msg, isError = false) {
  let t = document.getElementById("fgbAdminToast");
  if (!t) {
    t = document.createElement("div");
    t.id = "fgbAdminToast";
    t.style.cssText = "position:fixed;bottom:140px;left:50%;transform:translateX(-50%);z-index:99999;padding:10px 18px;border-radius:12px;font-weight:700;font-size:0.86rem;color:#080c14;box-shadow:0 10px 28px rgba(0,0,0,0.45);transition:opacity 0.25s;";
    document.body.appendChild(t);
  }
  t.style.background = isError ? "#ff4d4d" : "#18e07f";
  t.textContent = msg;
  t.style.opacity = "1";
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.style.opacity = "0"; }, 3000);
}

// ============================================================================
// OTTIMIZZAZIONE VIEWPORT IPHONE / SAFARI / PWA HOME (SAFE AREA + SCROLL FONDO)
// ============================================================================
// === PROTEZIONE ADMIN (SHA-256 + Anti-Accesso Pubblico) ===
async function fgbSha256(text) {
    const data = new TextEncoder().encode(String(text || '').trim());
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

async function fgbVerifyAdminPassword(inputPassword) {
    const expectedHash = (window.FGB_CONFIG && window.FGB_CONFIG.adminPasswordHash) || "";
    if (!expectedHash || expectedHash.startsWith("INSERISCI_QUI")) {
        console.error("Configurare adminPasswordHash in firebase-config.js");
        return false;
    }
    const inputHash = await fgbSha256(inputPassword);
    return inputHash === expectedHash;
}

// Blocca la vista pubblica su /admin se manca la gate key o la sessione admin
(async function fgbProtectAdminGate() {
    const isAdminPage = location.pathname.toLowerCase().includes('admin');
    if (!isAdminPage) return;

    const alreadyAuthed = sessionStorage.getItem('fgb_admin_authed') === '1';
    const expectedGateHash = (window.FGB_CONFIG && window.FGB_CONFIG.adminGateKeyHash) || "";

    if (alreadyAuthed) return;

    if (expectedGateHash && !expectedGateHash.startsWith("INSERISCI_QUI")) {
        const params = new URLSearchParams(location.search);
        const gateKey = params.get('gate') || '';
        const gateHash = gateKey ? await fgbSha256(gateKey) : '';
        if (gateHash !== expectedGateHash) {
            // Reindirizza silenziosamente alla home senza esporre il pannello
            location.replace('index.html');
        }
    }
})();
function applyMobileViewportLayoutFix() {
  if (!document.getElementById("fgbMobileSafeAreaStyle")) {
    const st = document.createElement("style");
    st.id = "fgbMobileSafeAreaStyle";
    st.textContent = `
      html, body {
        max-width: 100%;
        overflow-x: hidden;
        -webkit-text-size-adjust: 100%;
      }
      header, .adm-header, .topbar {
        padding-top: max(12px, env(safe-area-inset-top)) !important;
        position: sticky;
        top: 0;
        z-index: 900;
      }
      #admSaveBar {
        padding-bottom: max(10px, env(safe-area-inset-bottom)) !important;
        z-index: 950;
      }
      @media (max-width: 640px) {
        #admSaveBar {
          padding: 8px 10px max(10px, env(safe-area-inset-bottom)) 10px !important;
          gap: 6px !important;
        }
        #admSaveBar button {
          padding: 8px 8px !important;
          font-size: 0.76rem !important;
          line-height: 1.2 !important;
        }
        #admSaveFeedback {
          font-size: 0.72rem !important;
          line-height: 1.25 !important;
        }
      }
    `;
    document.head.appendChild(st);
  }

  const syncBottomClearance = () => {
    const saveBar = document.getElementById("admSaveBar");
    const dash = document.getElementById("adminDashboard");
    const barH = saveBar && !saveBar.classList.contains("hidden") ? saveBar.offsetHeight : 130;
    const totalPad = barH + 36;
    document.body.style.paddingBottom = `${totalPad}px`;
    if (dash) {
      dash.style.paddingBottom = `${totalPad}px`;
    }
  };

  syncBottomClearance();
  window.addEventListener("resize", syncBottomClearance);
  setTimeout(syncBottomClearance, 400);
  setTimeout(syncBottomClearance, 1200);
}

import {
  mirrorSafeStateToFirebase,
  readFirebaseMirrorState,
  readSupabaseBackupState,
  syncStateToSupabaseBackup,
  clearSupabaseSpilloverBuffer,
  readSpilloverRegistrationsFromFirebase,
  clearSpilloverRegistrationsOnFirebase,
  readGranularSpilloverQueue,
  clearGranularSpilloverQueue,
  applyGranularQueueToState,
  mergeDeletedTombstones,
  applyTombstonesToMembers,
  saveToIndexedDbBackup,
  loadFromIndexedDbBackup
} from "./firebase-sync.js?v=52";

const SESSION_KEY = "fgb_admin_session_key_v1";
const DRAFT_KEY = "fgb_admin_local_draft_v1";
let adminKey = "";
let state = structuredClone(window.FGB_DEFAULT_STATE);
let activeTab = "tab-checklist";
let hasUnsavedChanges = false;

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getStoredKey() {
  return sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || "";
}

function setStoredKey(secret) {
  try {
    sessionStorage.setItem(SESSION_KEY, secret);
    localStorage.setItem(SESSION_KEY, secret);
  } catch (e) {}
}

function clearStoredKey() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}

function saveLocalDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
    saveToIndexedDbBackup(DRAFT_KEY, state);
  } catch (e) {}
}

function clearLocalDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (e) {}
}

function markDirty() {
  hasUnsavedChanges = true;
  saveLocalDraft();
  const hint = document.getElementById("admDirtyHint");
  if (hint) {
    hint.textContent = "Bozza locale salvata · Da inviare al Cloud";
    hint.style.color = "#ffbe2e";
  }
}

function markSaved() {
  hasUnsavedChanges = false;
  clearLocalDraft();
  const hint = document.getElementById("admDirtyHint");
  if (hint) {
    hint.textContent = "Cloud e App sincronizzati ✓";
    hint.style.color = "#18e07f";
  }
}

function readFileAsDataUrl(file) {
  return compressImageFile(file, 720, 0.66, 22 * 1024);
}

function renderCompressedImageElement(img, maxLongSide = 720, quality = 0.66, targetMaxBytes = 22 * 1024) {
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
  while (dataUrl.length * 0.75 > targetMaxBytes && q > 0.42) {
    q = Number((q - 0.06).toFixed(2));
    dataUrl = finalCanvas.toDataURL(mime, q);
  }
  return dataUrl;
}

function compressImageFile(file, maxLongSide = 720, quality = 0.66, targetMaxBytes = 22 * 1024) {
  const safeMaxSide = Math.min(Number(maxLongSide) || 720, 760);
  const safeQuality = Math.min(Number(quality) || 0.66, 0.70);
  const safeTarget = Math.min(Number(targetMaxBytes) || 22 * 1024, 24 * 1024);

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
        const dataUrl = renderCompressedImageElement(img, safeMaxSide, safeQuality, safeTarget);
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

function compressDataUrlString(dataUrl, maxLongSide = 720, quality = 0.64, targetMaxBytes = 20 * 1024) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const out = renderCompressedImageElement(img, maxLongSide, quality, targetMaxBytes);
        resolve(out && out.length < dataUrl.length ? out : dataUrl);
      } catch (_) {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function recompressAllStateImages() {
  let convertedCount = 0;
  let beforeBytes = 0;
  let afterBytes = 0;

  async function walkAndCompress(node, hintSide = 720, hintTarget = 20 * 1024) {
    if (!node) return node;
    if (typeof node === "string") {
      if (node.startsWith("data:image/") && node.length > 2000) {
        beforeBytes += node.length;
        const next = await compressDataUrlString(node, hintSide, 0.64, hintTarget);
        afterBytes += next.length;
        if (next.length < node.length) convertedCount += 1;
        return next;
      }
      return node;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        node[i] = await walkAndCompress(node[i], hintSide, hintTarget);
      }
      return node;
    }
    if (typeof node === "object") {
      for (const k of Object.keys(node)) {
        const isLogoOrThumb = /logo|avatar|thumb|icon/i.test(k);
        node[k] = await walkAndCompress(
          node[k],
          isLogoOrThumb ? 380 : hintSide,
          isLogoOrThumb ? 12 * 1024 : hintTarget
        );
      }
      return node;
    }
    return node;
  }

  await walkAndCompress(state, 720, 20 * 1024);
  return { convertedCount, beforeBytes, afterBytes };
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

// ==================== SALVATAGGIO SINGOLA SEZIONE + SYNC CLOUD ====================
function readStatsFromInputs() {
  const anno = document.getElementById("admAnno");
  if (!anno) return;
  state.clubStats = {
    annoFondazione: anno.value.trim(),
    eventiRaduni: (document.getElementById("admEventiCount")?.value || "").trim(),
    riderAttivi: (document.getElementById("admRiderCount")?.value || "").trim(),
    partnerUfficiali: (document.getElementById("admPartnerCount")?.value || "").trim(),
    kmPercorsi: (document.getElementById("admKmCount")?.value || "").trim()
  };
}

function stripHeavyBase64Deep(obj, maxStrLen = 300000) {
  if (typeof obj === "string") {
    if (obj.startsWith("data:") && obj.length > maxStrLen) {
      return "";
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => stripHeavyBase64Deep(item, maxStrLen));
  }
  if (obj && typeof obj === "object") {
    const out = {};
    for (const k of Object.keys(obj)) {
      out[k] = stripHeavyBase64Deep(obj[k], maxStrLen);
    }
    return out;
  }
  return obj;
}

async function saveSingleSection(sectionName, feedbackEl = null, syncToCloud = true) {
  readStatsFromInputs();
  saveLocalDraft();

  if (feedbackEl) {
    feedbackEl.textContent = "Salvataggio in corso...";
    feedbackEl.style.color = "#ffbe2e";
  }

  const activeKey = adminKey || getStoredKey();
  if (!syncToCloud || !activeKey) {
    if (feedbackEl) {
      feedbackEl.textContent = `✓ ${sectionName} salvata in bozza locale!`;
      feedbackEl.style.color = "#18e07f";
    }
    return true;
  }

  adminKey = activeKey;

  const withTimeout = (promise, ms) =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout connessione")), ms))
    ]);

  state._syncTs = Date.now();
  saveLocalDraft();

  let cloudPayload = state;
  if (JSON.stringify(state).length > 900000) {
    cloudPayload = stripHeavyBase64Deep(state, 300000);
  }
  const payloadKbNow = Math.max(1, Math.round(JSON.stringify(cloudPayload).length / 1024));

  window._fgbEngineDiag = { firebase: "avviato", supabase: "avviato" };

  const saveWorkerTask = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
        method: "PUT",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Key": adminKey
        },
        body: JSON.stringify(cloudPayload)
      });
      if (res.status === 401) return { ok: false, authError: true, statusLabel: "401 Auth" };
      const data = await res.json().catch(() => ({}));
      return {
        ok: res.ok,
        statusLabel: res.ok ? "OK" : `HTTP ${res.status}`,
        quotaExceeded: res.status === 429 || Boolean(data.quotaExceeded),
        preWarmSpillover: Boolean(data.preWarmSpillover),
        writesToday: data.writesToday || 0
      };
    } catch (e) {
      return { ok: false, statusLabel: e?.name === "AbortError" ? "Timeout 20s" : "Errore rete" };
    } finally {
      clearTimeout(timer);
    }
  };

  const saveFbTask = async () => {
    try {
      const ok = await withTimeout(mirrorSafeStateToFirebase(cloudPayload), 20000);
      return { ok: Boolean(ok) };
    } catch (e) {
      window._fgbEngineDiag.firebase = e?.message || "Timeout FB";
      return { ok: false };
    }
  };

  const saveSbTask = async () => {
    try {
      const ok = await withTimeout(syncStateToSupabaseBackup(cloudPayload), 20000);
      return { ok: Boolean(ok) };
    } catch (e) {
      window._fgbEngineDiag.supabase = e?.message || "Timeout SB";
      return { ok: false };
    }
  };

  const [wOut, fbOut, sbOut] = await Promise.allSettled([
    saveWorkerTask(),
    saveFbTask(),
    saveSbTask()
  ]);

  const workerResult = wOut.status === "fulfilled" ? wOut.value : { ok: false };
  if (workerResult.authError) {
    if (feedbackEl) {
      feedbackEl.textContent = "Sessione Admin scaduta: reinserisci la password Admin.";
      feedbackEl.style.color = "#ff4d4d";
    }
    return false;
  }

  const okEngines = [];
  if (workerResult.ok) okEngines.push("Cloudflare");
  if (fbOut.status === "fulfilled" && fbOut.value.ok) okEngines.push("Firebase");
  if (sbOut.status === "fulfilled" && sbOut.value.ok) okEngines.push("Supabase");

  if (okEngines.length > 0) {
    if (workerResult.ok) {
      state._spilloverPending = false;
      Promise.allSettled([
        mirrorSafeStateToFirebase(state),
        clearSupabaseSpilloverBuffer(),
        clearGranularSpilloverQueue()
      ]);
    } else if (!workerResult.ok) {
      state._spilloverPending = true;
      Promise.allSettled([
        mirrorSafeStateToFirebase(state),
        syncStateToSupabaseBackup(state)
      ]);
    }

    clearSpilloverRegistrationsOnFirebase().catch(() => {});
    markSaved();
    renderHealthAndEmergencyBox();
    renderSmartChecklist();
    updateSidebarBadges();
    const preAlertNote = workerResult.preWarmSpillover ? " [Pre-allerta 80%: replica calda attiva]" : "";
    const statusLabel =
      okEngines.length === 3
        ? `✓ ${sectionName} salvata su tutti e 3 i motori!${preAlertNote}`
        : `✓ ${sectionName} salvata in supplenza su ${okEngines.join(" + ")} (rientro e pulizia automatici al rinnovo)`;
    if (feedbackEl) {
      feedbackEl.textContent = statusLabel;
      feedbackEl.style.color = "#18e07f";
    }
    const hint = document.getElementById("admDirtyHint");
    if (hint) {
      hint.textContent = statusLabel;
      hint.style.color = "#18e07f";
    }
    return true;
  }

  const diag = window._fgbEngineDiag || {};
  const detailMsg = `Bozza locale (${payloadKbNow} KB) · CF=${workerResult.statusLabel || "NO"} | FB=${diag.firebase || "NO"} | SB=${diag.supabase || "NO"}`;
  if (feedbackEl) {
    feedbackEl.textContent = detailMsg;
    feedbackEl.style.color = "#ffbe2e";
  }
  const hint = document.getElementById("admDirtyHint");
  if (hint) {
    hint.textContent = detailMsg;
    hint.style.color = "#ffbe2e";
  }
  return false;
}

function injectSectionSaveBar(containerEl, barId, sectionLabel) {
  if (!containerEl) return;
  let bar = document.getElementById(barId);
  if (!bar) {
    bar = document.createElement("div");
    bar.id = barId;
    bar.style.cssText = [
      "margin-top:16px",
      "margin-bottom:24px",
      "padding:12px 14px",
      "border-radius:12px",
      "background:rgba(24,224,127,0.08)",
      "border:1px solid rgba(24,224,127,0.35)",
      "display:flex",
      "justify-content:space-between",
      "align-items:center",
      "gap:10px",
      "flex-wrap:wrap"
    ].join(";");
    bar.innerHTML = `
      <span class="sec-save-status" style="font-size:0.88rem;font-weight:600;color:#b8c2d8;">
        Modifica i campi qui sopra e salva questa sezione
      </span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn-outline btn-sec-draft">Salva in Bozza</button>
        <button type="button" class="btn-accent btn-sec-save">✓ Salva ${esc(sectionLabel)}</button>
      </div>
    `;
    containerEl.insertAdjacentElement("afterend", bar);

    const statusSpan = bar.querySelector(".sec-save-status");
    bar.querySelector(".btn-sec-draft").addEventListener("click", () => {
      saveSingleSection(sectionLabel, statusSpan, false);
    });
    bar.querySelector(".btn-sec-save").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      await saveSingleSection(sectionLabel, statusSpan, true);
      btn.disabled = false;
    });
  }
}

function ensureAllSectionSaveBars() {
  injectSectionSaveBar(document.getElementById("featuredBannerEditorBox"), "secSaveBarBanner", "Banner In Evidenza");

  const kmInput = document.getElementById("admKmCount");
  if (kmInput) {
    const statsWrapper = kmInput.closest(".adm-grid-3, .adm-grid-2, .card, section") || kmInput.parentElement;
    injectSectionSaveBar(statsWrapper, "secSaveBarStats", "Dati del Club");
  }

  injectSectionSaveBar(document.getElementById("adminEventsList"), "secSaveBarEventi", "Eventi");
  injectSectionSaveBar(document.getElementById("adminPollList"), "secSaveBarPoll", "Sondaggio Uscite");
  injectSectionSaveBar(document.getElementById("adminSpecialInitiativesList"), "secSaveBarInit", "Iniziative & Campionato");
  injectSectionSaveBar(document.getElementById("adminPhotographersList"), "secSaveBarPhoto", "Fotografi Weekend");
  injectSectionSaveBar(document.getElementById("adminPhotoSitesList"), "secSaveBarPhotoSites", "Siti Fotografi");
  injectSectionSaveBar(document.getElementById("adminNewsList"), "secSaveBarNews", "Notizie Motorsport");
  injectSectionSaveBar(document.getElementById("adminStoreList"), "secSaveBarStore", "Prodotti Store");
  injectSectionSaveBar(document.getElementById("adminMercatinoPending"), "secSaveBarMerc", "Mercatino");
  injectSectionSaveBar(document.getElementById("adminPartnersList"), "secSaveBarPartners", "Partner Ufficiali");
  injectSectionSaveBar(document.getElementById("approvedMembersAdmin"), "secSaveBarMembri", "Dati Piloti");

  document.body.style.paddingBottom = "130px";
}

// ==================== NAVIGAZIONE SCHEDE ====================
function switchTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll(".adm-tab-pane").forEach((pane) => {
    pane.classList.toggle("hidden", pane.id !== tabId);
  });
  document.querySelectorAll(".adm-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
}

// ==================== AUTENTICAZIONE & SESSIONE ====================
async function verifyAndUnlock(secret, fromStorage = false) {
  const fb = document.getElementById("adminLoginFeedback");
  const submitBtn = document.getElementById("btnAdminLoginSubmit");

  if (!secret) return false;
  if (!fromStorage) {
    fb.textContent = "Accesso rapido in corso...";
    submitBtn.disabled = true;
  }

  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": secret
      },
      body: JSON.stringify({ role: "admin" })
    });
    clearTimeout(tid);
    const data = await res.json();

    if (!res.ok || !data.ok) {
      clearStoredKey();
      if (!fromStorage) {
        fb.textContent = data.error || "Password Admin errata.";
      }
      return false;
    }

    adminKey = secret;
    setStoredKey(secret);

    let localDraftObj = null;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) localDraftObj = JSON.parse(raw);
    } catch (e) {}
    if (!localDraftObj) {
      localDraftObj = await loadFromIndexedDbBackup(DRAFT_KEY);
    }

    if (localDraftObj && typeof localDraftObj === "object") {
      state = { ...structuredClone(window.FGB_DEFAULT_STATE), ...localDraftObj };
      if (Array.isArray(state.eventi)) {
        state.eventi.forEach((ev) => { ev.foto = normalizeEventPhotos(ev); });
      }
      hasUnsavedChanges = true;
    }

    document.getElementById("adminLoginBox").classList.add("hidden");
    document.getElementById("adminDashboard").classList.remove("hidden");
    document.getElementById("admSaveBar").classList.remove("hidden");
    document.getElementById("btnAdminLogout")?.classList.remove("hidden");
    document.getElementById("admSessionLabel").textContent = "Sessione Attiva · Sync Cloud in corso...";
    applyMobileViewportLayoutFix();
    renderAdminAll();

    (async () => {
      const fetchAdminWorker = async () => {
        try {
          const c = new AbortController();
          const t = setTimeout(() => c.abort(), 6000);
          const r = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
            signal: c.signal,
            headers: { "X-Admin-Key": adminKey }
          });
          clearTimeout(t);
          if (!r.ok) return null;
          const d = await r.json();
          return d && !d.empty ? d : null;
        } catch (e) {
          return null;
        }
      };

      const [wState, fbState, sbState, fbSpillReqs, granQueue] = await Promise.all([
        fetchAdminWorker(),
        readFirebaseMirrorState().catch(() => null),
        readSupabaseBackupState().catch(() => null),
        readSpilloverRegistrationsFromFirebase().catch(() => []),
        readGranularSpilloverQueue().catch(() => [])
      ]);

      const allClouds = [wState, fbState, sbState, localDraftObj].filter(Boolean);
      const mergedTombstones = mergeDeletedTombstones(...allClouds);

      const bestCloud = [wState, fbState, sbState]
        .filter(Boolean)
        .sort((a, b) => Number(b._syncTs || 0) - Number(a._syncTs || 0))[0];

      if (bestCloud) {
        const localTs = Number(localDraftObj?._syncTs || 0);
        const cloudTs = Number(bestCloud._syncTs || 0);
        const winner = localTs > cloudTs ? localDraftObj : bestCloud;

        const rawCombinedMembers = {
          ...(wState?.membri || {}),
          ...(fbState?.membri || {}),
          ...(sbState?.membri || {}),
          ...(localDraftObj?.membri || {})
        };
        const rawCombinedPending = Array.isArray(winner.pendingMembers) ? [...winner.pendingMembers] : [];
        if (Array.isArray(fbSpillReqs)) {
          for (const req of fbSpillReqs) {
            if (req && req.username && !rawCombinedPending.some((p) => p.username === req.username)) {
              rawCombinedPending.push(req);
            }
          }
        }

        const filtered = applyTombstonesToMembers(rawCombinedMembers, rawCombinedPending, mergedTombstones);

        state = {
          ...structuredClone(window.FGB_DEFAULT_STATE),
          ...winner,
          _deletedTombstones: mergedTombstones,
          membri: filtered.membri,
          pendingMembers: filtered.pendingMembers
        };

        if (Array.isArray(granQueue) && granQueue.length > 0) {
          const mergedGran = applyGranularQueueToState(state, granQueue);
          if (mergedGran) hasUnsavedChanges = true;
        }

        if (Array.isArray(state.eventi)) {
          state.eventi.forEach((ev) => { ev.foto = normalizeEventPhotos(ev); });
        }

        renderAdminAll();
        renderHealthAndEmergencyBox();

        const wTs = Number(wState?._syncTs || 0);
        const fbTs = Number(fbState?._syncTs || 0);
        const sbTs = Number(sbState?._syncTs || 0);
        const maxTs = Math.max(wTs, fbTs, sbTs, localTs);
        if (maxTs > 0 && (wTs < maxTs || fbTs < maxTs || sbTs < maxTs)) {
          setTimeout(() => saveSingleSection("Riallineamento Automatico", null, true), 600);
        }
      }

      document.getElementById("admSessionLabel").textContent = "Direzione Gara · Sessione Attiva";
    })();

    return true;
  } catch (err) {
    if (!fromStorage) {
      fb.textContent = "Errore di connessione al Worker. Controlla la rete.";
    }
    return false;
  } finally {
    submitBtn.disabled = false;
  }
}

function lockAdminPortal() {
  adminKey = "";
  clearStoredKey();
  document.getElementById("adminSecretInput").value = "";
  document.getElementById("adminLoginFeedback").textContent = "Sessione chiusa.";
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("admSaveBar").classList.add("hidden");
  document.getElementById("btnAdminLogout").classList.add("hidden");
  document.getElementById("adminLoginBox").classList.remove("hidden");
  document.getElementById("admSessionLabel").textContent = "Accesso Bloccato · Richiesta Password";
}

// ==================== BANNER IN EVIDENZA ADMIN ====================
function ensureBannerStateObject() {
  state.bannerInEvidenza = {
    attivo: false,
    id: "banner_default_v1",
    badge: "IN EVIDENZA · FGB",
    titolo: "",
    messaggio: "",
    destinatari: "tutti",
    ctaText: "",
    ctaGear: 0,
    ...(state.bannerInEvidenza || {})
  };
  return state.bannerInEvidenza;
}

function renderFeaturedBannerAdmin() {
  const b = ensureBannerStateObject();
  const activeChk = document.getElementById("admBannerActive");
  const badgeInp = document.getElementById("admBannerBadge");
  const audSel = document.getElementById("admBannerAudience");
  const ctaGearSel = document.getElementById("admBannerCtaGear");
  const titleInp = document.getElementById("admBannerTitle");
  const ctaTextInp = document.getElementById("admBannerCtaText");
  const msgInp = document.getElementById("admBannerMessage");
  const idLbl = document.getElementById("admBannerIdLabel");
  const statusPill = document.getElementById("bannerStatusPill");
  const navPill = document.getElementById("navBadgeBanner");

  const syncStatusUi = () => {
    const isOn = Boolean(b.attivo && String(b.titolo || "").trim());
    if (statusPill) {
      statusPill.textContent = isOn ? "Stato: ATTIVO IN APP" : "Stato: Disattivo";
      statusPill.style.color = isOn ? "#18e07f" : "";
    }
    if (navPill) {
      navPill.textContent = isOn ? "ON" : "OFF";
      navPill.className = `adm-pill-count ${isOn ? "ok" : ""}`;
    }
    if (idLbl) {
      idLbl.textContent = `ID Versione Banner: ${b.id || "-"}`;
    }
  };

  if (activeChk) {
    activeChk.checked = Boolean(b.attivo);
    activeChk.onchange = () => {
      b.attivo = activeChk.checked;
      if (b.attivo && (!b.id || b.id === "banner_default_v1")) {
        b.id = "banner_" + Date.now();
      }
      markDirty();
      syncStatusUi();
      renderSmartChecklist();
    };
  }
  if (badgeInp) {
    badgeInp.value = b.badge || "";
    badgeInp.oninput = () => { b.badge = badgeInp.value; markDirty(); };
  }
  if (audSel) {
    audSel.value = b.destinatari || "tutti";
    audSel.onchange = () => { b.destinatari = audSel.value; markDirty(); };
  }
  if (ctaGearSel) {
    ctaGearSel.value = String(Number(b.ctaGear || 0));
    ctaGearSel.onchange = () => { b.ctaGear = Number(ctaGearSel.value || 0); markDirty(); };
  }
  if (titleInp) {
    titleInp.value = b.titolo || "";
    titleInp.oninput = () => {
      b.titolo = titleInp.value;
      markDirty();
      syncStatusUi();
      renderSmartChecklist();
    };
  }
  if (ctaTextInp) {
    ctaTextInp.value = b.ctaText || "";
    ctaTextInp.oninput = () => { b.ctaText = ctaTextInp.value; markDirty(); };
  }
  if (msgInp) {
    msgInp.value = b.messaggio || "";
    msgInp.oninput = () => { b.messaggio = msgInp.value; markDirty(); };
  }

  const bumpBtn = document.getElementById("btnBumpBannerVersion");
  if (bumpBtn) {
    bumpBtn.onclick = () => {
      b.id = "banner_" + Date.now();
      markDirty();
      syncStatusUi();
    };
  }

  syncStatusUi();
}

// ==================== TELEMETRIA & CHECKLIST COMPLETA ====================
function formatBytesSmart(bytes) {
  const b = Math.max(0, Number(bytes || 0));
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function formatHorizonDays(days) {
  const d = Math.max(0, Math.round(Number(days || 0)));
  if (d >= 3650) return "> 10 anni";
  if (d >= 365) return `${(d / 365).toFixed(1)} anni (${d} gg)`;
  if (d >= 45) return `${Math.round(d / 30)} mesi (${d} gg)`;
  return `${d} giorni`;
}

function evaluateSystemHealthAndEmergency() {
  const encoder = new TextEncoder();
  const t0 = performance.now();
  const fullJson = JSON.stringify(state || {});
  const serializeMs = Math.max(0.1, Number((performance.now() - t0).toFixed(2)));
  const totalBytes = encoder.encode(fullJson).length;

  const byteSizeOf = (val) => {
    try {
      return encoder.encode(JSON.stringify(val ?? null)).length;
    } catch (_) {
      return 0;
    }
  };

  const breakdown = [
    { label: "Eventi, Uscite & Foto", bytes: byteSizeOf(state.eventi) + byteSizeOf(state.uscite) },
    { label: "Piloti & Richieste", bytes: byteSizeOf(state.membri) + byteSizeOf(state.pendingMembers) },
    { label: "Store & Ordini", bytes: byteSizeOf(state.storeProdotti) + byteSizeOf(state.ordini) },
    { label: "Mercatino Usato", bytes: byteSizeOf(state.mercatinoApprovati) + byteSizeOf(state.mercatinoPending) },
    { label: "Sponsor & Vantaggi", bytes: byteSizeOf(state.partners) },
    { label: "Banner, Iniziative & Sondaggi", bytes: byteSizeOf(state.bannerInEvidenza) + byteSizeOf(state.iniziativeSpeciali) + byteSizeOf(state.votiDomenica) }
  ].sort((a, b) => b.bytes - a.bytes);

  let inlineBase64Count = 0;
  let inlineBase64Bytes = 0;
  const scanBase64 = (node) => {
    if (!node) return;
    if (typeof node === "string") {
      if (node.startsWith("data:image/") && node.length > 2000) {
        inlineBase64Count += 1;
        inlineBase64Bytes += node.length;
      }
      return;
    }
    if (Array.isArray(node)) node.forEach(scanBase64);
    else if (typeof node === "object") Object.values(node).forEach(scanBase64);
  };
  scanBase64(state);

  const nowMs = Date.now();
  const timestamps = [];
  const pushTs = (v) => {
    if (!v) return;
    if (typeof v === "number" && v > 1600000000000 && v <= nowMs + 86400000) timestamps.push(v);
    else if (typeof v === "string") {
      const p = Date.parse(v);
      if (!Number.isNaN(p) && p > 1600000000000 && p <= nowMs + 86400000) timestamps.push(p);
    }
  };

  if (!state._firstTelemetryTs) {
    state._firstTelemetryTs = nowMs;
  }
  pushTs(state._firstTelemetryTs);
  (state._telemetryDailyLog || []).forEach((d) => pushTs(d?.date));
  (state.ordini || []).forEach((o) => pushTs(o?.createdAt));

  const oldestTs = timestamps.length > 0 ? Math.min(...timestamps) : nowMs - 86400000;
  const activeDays = Math.max(1, (nowMs - oldestTs) / 86400000);
  const windowLabel = activeDays < 2
    ? "1 giorno (fase iniziale)"
    : activeDays < 14
      ? `${activeDays.toFixed(1)} giorni`
      : activeDays < 60
        ? `${Math.round(activeDays / 7)} settimane (${Math.round(activeDays)} gg)`
        : `${(activeDays / 30).toFixed(1)} mesi (${Math.round(activeDays)} gg)`;

  const LIMITS = {
    mobileCacheBytes: 4.5 * 1024 * 1024,
    kvSingleKeyBytes: 25 * 1024 * 1024,
    kvDailyWrites: 1000,
    kvDailyReads: 100000,
    workerCpuMs: 10
  };

  const activeMembersCount = Object.keys(state.membri || {}).length || 1;
  const estimatedGuests = Math.ceil(activeMembersCount * 1.5);
  const todayStr = new Date().toISOString().slice(0, 10);

  const todayWrites = (state._kvQuotaMeta && state._kvQuotaMeta.date === todayStr)
    ? Number(state._kvQuotaMeta.writes || 0)
    : 0;

  const totalObservedActions =
    Object.keys(state.membri || {}).length * 2 +
    (state.ordini || []).length +
    (state.mercatinoApprovati || []).length +
    Object.keys(state.votiPerUtente || {}).length;

  const realisticWritesPerDay = Math.max(1, Math.round(Math.max(todayWrites, totalObservedActions / activeDays)));
  const realisticReadsPerDay = Math.max(10, Math.round(activeMembersCount * 12 + estimatedGuests * 4));
  const realisticBytesPerDay = Math.max(512, Math.round(totalBytes / activeDays));

  const worstWritesPerDay = Math.max(
    realisticWritesPerDay * 4,
    activeMembersCount * (activeDays < 7 ? 25 : 14) + Math.round(estimatedGuests * 2)
  );
  const worstReadsPerDay = Math.max(realisticReadsPerDay * 5, (activeMembersCount + estimatedGuests) * 90);
  const worstBytesPerDay = Math.max(
    realisticBytesPerDay * 4,
    inlineBase64Count > 0 ? 220 * 1024 : 32 * 1024
  );

  const daysUntil = (limit, current, perDay) => {
    const rem = Math.max(0, limit - current);
    return perDay <= 0 ? 99999 : Math.round(rem / perDay);
  };

  const mobilePct = Number(((totalBytes / LIMITS.mobileCacheBytes) * 100).toFixed(2));
  const kvKeyPct = Number(((totalBytes / LIMITS.kvSingleKeyBytes) * 100).toFixed(2));
  const writesTodayPct = Number(((todayWrites / LIMITS.kvDailyWrites) * 100).toFixed(1));
  const writesProjPct = Number(((realisticWritesPerDay / LIMITS.kvDailyWrites) * 100).toFixed(1));
  const readsPct = Number(((realisticReadsPerDay / LIMITS.kvDailyReads) * 100).toFixed(2));
  const cpuPct = Number(((serializeMs / LIMITS.workerCpuMs) * 100).toFixed(1));

  const worstWriteRisk = Math.min(100, (worstWritesPerDay / LIMITS.kvDailyWrites) * 100);
  const daysToMobileWorst = daysUntil(LIMITS.mobileCacheBytes, totalBytes, worstBytesPerDay);
  const horizonRisk = daysToMobileWorst <= 7 ? 95 : daysToMobileWorst <= 21 ? 75 : daysToMobileWorst <= 60 ? 45 : 15;

  const overallRiskPct = Math.min(100, Math.round(Math.max(
    mobilePct,
    kvKeyPct * 1.5,
    writesTodayPct,
    worstWriteRisk * 0.75,
    horizonRisk * 0.65
  )));

  const heavyBase64 = inlineBase64Bytes > 240 * 1024;
  const moderateBase64 = inlineBase64Bytes > 120 * 1024;

  let level = "VERDE";
  if (overallRiskPct >= 80 || mobilePct >= 80 || writesTodayPct >= 85 || heavyBase64) {
    level = "ROSSO";
  } else if (overallRiskPct >= 50 || mobilePct >= 50 || writesTodayPct >= 60 || moderateBase64) {
    level = "GIALLO";
  }

  const alerts = [];
  if (inlineBase64Count > 0 && moderateBase64) {
    alerts.push(`Rilevate ${inlineBase64Count} immagini Base64 (${formatBytesSmart(inlineBase64Bytes)}) salvate nel JSON KV. Usa il pulsante di compressione qui sotto per portarle sotto i 100 KB.`);
  }
  if (mobilePct >= 65 || daysToMobileWorst <= 30) {
    alerts.push(`La cache mobile degli smartphone (limite 5 MB su iOS/Android) si saturerà in ${formatHorizonDays(daysToMobileWorst)} nello scenario peggiore.`);
  }
  if (worstWritesPerDay >= 800) {
    alerts.push(`In caso di picco raduno (${worstWritesPerDay} scritture/gg), potresti avvicinarti al tetto gratuito di 1.000 scritture/giorno di Cloudflare KV.`);
  }

  state.emergencyProtocol = state.emergencyProtocol || { manualOverride: "auto", active: false };
  if (state.emergencyProtocol.manualOverride === "on") state.emergencyProtocol.active = true;
  else if (state.emergencyProtocol.manualOverride === "off") state.emergencyProtocol.active = false;
  else state.emergencyProtocol.active = level === "ROSSO";

  return {
    activeMembersCount,
    estimatedGuests,
    windowLabel,
    totalBytes,
    serializeMs,
    breakdown,
    inlineBase64Count,
    inlineBase64Bytes,
    current: {
      mobilePct,
      kvKeyPct,
      todayWrites,
      kvRemaining: Math.max(0, LIMITS.kvDailyWrites - todayWrites),
      writesTodayPct,
      realisticReadsPerDay,
      readsPct,
      cpuPct
    },
    realistic: {
      bytesPerDay: realisticBytesPerDay,
      writesPerDay: realisticWritesPerDay,
      writesPct: writesProjPct,
      readsPerDay: realisticReadsPerDay,
      readsPct,
      daysToMobileLimit: daysUntil(LIMITS.mobileCacheBytes, totalBytes, realisticBytesPerDay),
      daysToKvLimit: daysUntil(LIMITS.kvSingleKeyBytes, totalBytes, realisticBytesPerDay)
    },
    worstCase: {
      bytesPerDay: worstBytesPerDay,
      writesPerDay: worstWritesPerDay,
      writesPct: Number(((worstWritesPerDay / LIMITS.kvDailyWrites) * 100).toFixed(1)),
      readsPerDay: worstReadsPerDay,
      readsPct: Number(((worstReadsPerDay / LIMITS.kvDailyReads) * 100).toFixed(1)),
      daysToMobileLimit: daysToMobileWorst,
      daysToKvLimit: daysUntil(LIMITS.kvSingleKeyBytes, totalBytes, worstBytesPerDay)
    },
    overallRiskPct,
    level,
    alerts,
    emergencyActive: Boolean(state.emergencyProtocol.active),
    overrideMode: state.emergencyProtocol.manualOverride || "auto"
  };
}

function renderHealthAndEmergencyBox() {
  const host = document.getElementById("smartChecklistItems") || document.getElementById("admSmartChecklist");
  if (!host) return;
  const h = evaluateSystemHealthAndEmergency();
  const colorMap = { VERDE: "#18e07f", GIALLO: "#ffbe2e", ROSSO: "#ff4d4d" };
  const badgeColor = colorMap[h.level] || "#18e07f";

  let box = document.getElementById("fgbHealthEmergencyPanel");
  if (!box) {
    box = document.createElement("div");
    box.id = "fgbHealthEmergencyPanel";
    box.className = "adm-item";
    box.style.marginBottom = "16px";
    host.parentNode.insertBefore(box, host);
  }

  const renderMeter = (title, valueText, limitText, pct, subNote) => {
    const clamped = Math.min(100, Math.max(2, Number(pct || 0)));
    const barCol = pct >= 80 ? "#ff4d4d" : (pct >= 50 ? "#ffbe2e" : "#00e5ff");
    return `
      <div style="margin-bottom:9px;">
        <div style="display:flex;justify-content:space-between;font-size:0.79rem;margin-bottom:3px;gap:6px;">
          <span style="font-weight:700;color:#f1f5f9;">${esc(title)}</span>
          <span style="color:#94a3b8;white-space:nowrap;">${esc(valueText)} / ${esc(limitText)} (<strong style="color:${barCol}">${pct}%</strong>)</span>
        </div>
        <div style="height:6px;background:rgba(255,255,255,0.08);border-radius:999px;overflow:hidden;">
          <div style="width:${clamped}%;height:100%;background:${barCol};border-radius:999px;"></div>
        </div>
        ${subNote ? `<div style="font-size:0.71rem;color:#94a3b8;margin-top:2px;">${esc(subNote)}</div>` : ""}
      </div>
    `;
  };

  box.style.borderColor = badgeColor;
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
      <div>
        <strong style="font-size:0.98rem;">🛡️ Telemetria Completa &amp; Previsioni Consumabili</strong>
        <div style="font-size:0.75rem;color:#94a3b8;">
          Motore reale: <strong>Cloudflare Workers KV</strong> + <strong>Firebase &amp; Supabase</strong> &bull; Storico: <strong>${esc(h.windowLabel)}</strong> &bull; Piloti: <strong>${h.activeMembersCount}</strong>
        </div>
      </div>
      <span style="background:${badgeColor};color:#080c14;font-weight:800;padding:4px 11px;border-radius:999px;font-size:0.78rem;">
        PERICOLO ${h.level} (${h.overallRiskPct}/100)
      </span>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(275px,1fr));gap:12px;margin-bottom:10px;">
      <div style="background:rgba(6,10,20,0.6);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:11px;">
        <div style="font-size:0.75rem;font-weight:800;letter-spacing:0.5px;color:#00e5ff;margin-bottom:8px;">
          1. CONSUMO ATTUALE DI TUTTI I CONSUMABILI
        </div>
        ${renderMeter("Cache Smartphone (iOS/Android LocalStorage)", formatBytesSmart(h.totalBytes), "4.50 MB (Max 5 MB)", h.current.mobilePct, "Primo limite reale su smartphone")}
        ${renderMeter("Database Cloudflare KV (Chiave Unica State)", formatBytesSmart(h.totalBytes), "25.00 MB", h.current.kvKeyPct, "Limite rigido Cloudflare per singolo record JSON")}
        ${renderMeter("Scritture Giorniere Cloudflare KV (Oggi)", `${h.current.todayWrites} op`, "1.000 / giorno", h.current.writesTodayPct, `Residue oggi: ${h.current.kvRemaining}`)}
        ${renderMeter("Letture Giorniere Cloudflare KV (Stimate)", `${h.current.realisticReadsPerDay} op`, "100.000 / giorno", h.current.readsPct, "Ottimizzate da cache CDN Cloudflare + cache locale")}
        ${renderMeter("CPU Worker & Serializzazione JSON", `${h.serializeMs} ms`, "10.00 ms Free", h.current.cpuPct, h.inlineBase64Count > 0 ? `Attenzione: ${h.inlineBase64Count} foto Base64 nel JSON` : "Nessuna foto pesante Base64 nel JSON (ottimo)")}
      </div>

      <div style="background:rgba(6,10,20,0.6);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:11px;">
        <div style="font-size:0.75rem;font-weight:800;letter-spacing:0.5px;color:#c084fc;margin-bottom:8px;">
          2. PREVISIONI SU DATI REGISTRATI (${esc(h.windowLabel)})
        </div>

        <div style="padding:8px 10px;border-radius:9px;background:rgba(24,224,127,0.08);border:1px solid rgba(24,224,127,0.25);margin-bottom:8px;">
          <div style="font-size:0.77rem;font-weight:800;color:#18e07f;margin-bottom:3px;">
            📈 SCENARIO REALISTICO (+${formatBytesSmart(h.realistic.bytesPerDay)}/giorno · ~${h.realistic.writesPerDay} scritture/gg)
          </div>
          <ul style="margin:0;padding-left:16px;font-size:0.75rem;color:#cbd5e1;line-height:1.45;">
            <li>Autonomia Cache Smartphone (5 MB): <strong>${formatHorizonDays(h.realistic.daysToMobileLimit)}</strong></li>
            <li>Autonomia Database KV (25 MB): <strong>${formatHorizonDays(h.realistic.daysToKvLimit)}</strong></li>
            <li>Impegno quota scritture KV/giorno: <strong>${h.realistic.writesPct}%</strong></li>
          </ul>
        </div>

        <div style="padding:8px 10px;border-radius:9px;background:rgba(255,77,77,0.09);border:1px solid rgba(255,77,77,0.28);margin-bottom:8px;">
          <div style="font-size:0.77rem;font-weight:800;color:#ff6b6b;margin-bottom:3px;">
            🔥 SCENARIO PEGGIORE (+${formatBytesSmart(h.worstCase.bytesPerDay)}/giorno · picco ${h.worstCase.writesPerDay} scritture/gg)
          </div>
          <ul style="margin:0;padding-left:16px;font-size:0.75rem;color:#cbd5e1;line-height:1.45;">
            <li>Primo blocco su Smartphone (5 MB): <strong>${formatHorizonDays(h.worstCase.daysToMobileLimit)}</strong></li>
            <li>Saturazione totale KV (25 MB): <strong>${formatHorizonDays(h.worstCase.daysToKvLimit)}</strong></li>
            <li>Picco scritture KV/giorno: <strong>${h.worstCase.writesPerDay}/1.000 (${h.worstCase.writesPct}%)</strong></li>
          </ul>
        </div>

        <div style="font-size:0.74rem;font-weight:700;color:#e2e8f0;margin-bottom:4px;">Consumo attuale per singolo modulo:</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${h.breakdown.map((m) => `
            <span style="font-size:0.7rem;padding:3px 7px;border-radius:6px;background:rgba(255,255,255,0.06);color:#cbd5e1;">
              ${esc(m.label)}: <strong>${formatBytesSmart(m.bytes)}</strong>
            </span>
          `).join("")}
        </div>
      </div>
    </div>

    ${h.alerts.length > 0 ? `
      <div style="margin-bottom:10px;padding:8px 11px;border-radius:9px;background:rgba(255,190,46,0.11);border:1px solid rgba(255,190,46,0.35);font-size:0.76rem;color:#fde68a;">
        <strong>⚠️ Allerte preventive &amp; suggerimenti:</strong>
        <ul style="margin:4px 0 0;padding-left:17px;">
          ${h.alerts.map((a) => `<li>${esc(a)}</li>`).join("")}
        </ul>
      </div>
    ` : ""}

    ${h.inlineBase64Count > 0 ? `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(0,240,255,0.07);border:1px solid rgba(0,240,255,0.28);">
        <div style="font-size:0.78rem;color:#e2e8f0;">
          <strong>🗜️ Ottimizzatore Foto WebP:</strong> ${h.inlineBase64Count} immagini nel JSON (${formatBytesSmart(h.inlineBase64Bytes)})
        </div>
        <button type="button" id="admRecompressAllBtn" class="btn-primary-sm" style="white-space:nowrap;">
          ⚡ Comprimi tutte le foto ora
        </button>
      </div>
    ` : ""}

    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
      <div>
        <strong>🚨 Protocollo di Emergenza (Salva-Faccia):</strong>
        <span style="color:${h.emergencyActive ? "#ff4d4d" : "#18e07f"};font-weight:700;">
          ${h.emergencyActive ? "ATTIVO (Coda locale + priorità voti/login)" : "IN STANDBY (Normale)"}
        </span>
      </div>
      <select id="admEmergencyOverrideSel" style="max-width:210px;">
        <option value="auto" ${h.overrideMode === "auto" ? "selected" : ""}>Automatico (Consigliato)</option>
        <option value="on" ${h.overrideMode === "on" ? "selected" : ""}>Forza ATTIVO Ora</option>
        <option value="off" ${h.overrideMode === "off" ? "selected" : ""}>Forza DISATTIVO</option>
      </select>
    </div>
  `;

  const recompBtn = document.getElementById("admRecompressAllBtn");
  if (recompBtn) {
    recompBtn.onclick = async () => {
      recompBtn.disabled = true;
      recompBtn.textContent = "⏳ Compressione WebP in corso...";
      try {
        const res = await recompressAllStateImages();
        markDirty();
        renderAdminAll();
        if (typeof saveSingleSection === "function") {
          await saveSingleSection("Ottimizzazione Foto WebP", null, true);
        }
        alert(
          `Ottimizzazione completata!\n` +
          `Immagini ricompresse: ${res.convertedCount}\n` +
          `Peso prima: ${formatBytesSmart(res.beforeBytes)}\n` +
          `Peso dopo: ${formatBytesSmart(res.afterBytes)}`
        );
      } catch (err) {
        console.error(err);
        alert("Errore durante la compressione delle immagini.");
      } finally {
        const btnAfter = document.getElementById("admRecompressAllBtn");
        if (btnAfter) {
          btnAfter.disabled = false;
          btnAfter.textContent = "⚡ Comprimi tutte le foto ora";
        }
      }
    };
  }

  const sel = document.getElementById("admEmergencyOverrideSel");
  if (sel) {
    sel.onchange = () => {
      state.emergencyProtocol = state.emergencyProtocol || {};
      state.emergencyProtocol.manualOverride = sel.value;
      evaluateSystemHealthAndEmergency();
      markDirty();
      renderHealthAndEmergencyBox();
    };
  }
}

function renderSmartChecklist() {
  const stats = state.clubStats || {};
  const incompleteEvents = (state.eventi || []).filter((e) => !e.descrizione || !(e.foto && e.foto.length));
  const incompletePartners = (state.partners || []).filter((p) => !p.settore || !p.scontoVip || !p.scontoFuorigiri);
  const maglia = (state.storeProdotti || []).find((p) => p.id === "prod_maglia_fgb");
  const pendingCount = Array.isArray(state.pendingMembers) ? state.pendingMembers.length : 0;
  const receiptsCount = Array.isArray(state.scontriniPending) ? state.scontriniPending.length : 0;
  const mercPendingCount = Array.isArray(state.mercatinoPending) ? state.mercatinoPending.length : 0;
  const bannerOn = Boolean(state.bannerInEvidenza?.attivo && String(state.bannerInEvidenza?.titolo || "").trim());

  const checks = [
    {
      ok: Boolean(stats.annoFondazione && stats.eventiRaduni && stats.riderAttivi && stats.kmPercorsi),
      title: "Numeri Reali del Club",
      detail: "Anno fondazione, raduni, rider attivi e km percorsi nella vetrina.",
      tab: "tab-eventi"
    },
    {
      ok: receiptsCount === 0,
      title: `Scontrini VIP → FUORIGIRI (${receiptsCount} da verificare)`,
      detail: receiptsCount > 0 ? "Ci sono scontrini caricati dai membri VIP in attesa di convalida." : "Nessuno scontrino in sospeso.",
      tab: "tab-membri"
    },
    {
      ok: incompleteEvents.length === 0 && (state.eventi || []).length > 0,
      title: `Galleria & Descrizioni Eventi (${incompleteEvents.length} da completare)`,
      detail: "Ogni evento in programma o passato dovrebbe avere testo e almeno 1 foto.",
      tab: "tab-eventi"
    },
    {
      ok: incompletePartners.length === 0 && (state.partners || []).length > 0,
      title: `Sconti Partner VIP / FUORIGIRI (${incompletePartners.length} incompleti)`,
      detail: "Settore, vantaggio base VIP e vantaggio massimo FUORIGIRI.",
      tab: "tab-partner"
    },
    {
      ok: !maglia || Boolean(maglia.foto && maglia.descrizione),
      title: "Scheda Maglia Ufficiale FGB (16€)",
      detail: "Foto prodotto e descrizione visibili nello Store.",
      tab: "tab-store"
    },
    {
      ok: pendingCount === 0,
      title: `Richieste Account Piloti (${pendingCount} in attesa)`,
      detail: pendingCount > 0 ? "Ci sono piloti che aspettano approvazione e assegnazione livello." : "Nessuna richiesta in sospeso.",
      tab: "tab-membri"
    },
    {
      ok: mercPendingCount === 0,
      title: `Annunci Mercatino da Moderare (${mercPendingCount} in attesa)`,
      detail: mercPendingCount > 0 ? "Approva o scarta gli annunci inviati dai membri." : "Nessun annuncio in coda.",
      tab: "tab-store"
    },
    {
      ok: true,
      title: bannerOn ? `Banner "In Evidenza" ATTIVO: ${state.bannerInEvidenza.titolo}` : `Banner "In Evidenza" attualmente spento`,
      detail: "Configura comunicazioni obbligatorie in sovrimpressione per i piloti.",
      tab: "tab-banner"
    }
  ];

  const missingCount = checks.filter((c) => !c.ok).length;
  const badge = document.getElementById("checklistCounterBadge");
  const navBadge = document.getElementById("navBadgeChecklist");

  badge.textContent = missingCount === 0 ? "Tutto Configurato ✓" : `${missingCount} azioni consigliate`;
  navBadge.textContent = missingCount;
  navBadge.className = `adm-pill-count ${missingCount > 0 ? "warn" : "ok"}`;

  const list = document.getElementById("smartChecklistItems");
  list.innerHTML = checks
    .map(
      (c) => `
      <div class="chk-row ${c.ok ? "done" : "missing"}">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="chk-status ${c.ok ? "done" : "missing"}">${c.ok ? "OK" : "DA COMPLETARE"}</span>
            <strong>${esc(c.title)}</strong>
          </div>
          <div class="hint-text" style="margin-top:4px;">${esc(c.detail)}</div>
        </div>
        <button type="button" class="btn-primary-sm" data-open-tab="${esc(c.tab)}">Apri Scheda</button>
      </div>`
    )
    .join("");

  list.querySelectorAll("[data-open-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.openTab));
  });
}

// ==================== CONTATORI SIDEBAR ====================
function updateSidebarBadges() {
  const pendingMem = (state.pendingMembers || []).length;
  const pendingRcp = (state.scontriniPending || []).length;
  const totalMem = Object.keys(state.membri || {}).length;
  const navMem = document.getElementById("navBadgeMembri");
  const extraMem = pendingMem + pendingRcp;
  navMem.textContent = extraMem > 0 ? `${totalMem} (+${extraMem})` : `${totalMem}`;
  navMem.className = `adm-pill-count ${extraMem > 0 ? "warn" : ""}`;

  document.getElementById("navBadgeEventi").textContent = (state.eventi || []).length;
  document.getElementById("navBadgeUscite").textContent = (state.sondaggioMeta?.opzioni || []).length;
  document.getElementById("navBadgeNews").textContent = (state.newsMotorsport || []).length;

  const mercPend = (state.mercatinoPending || []).length;
  const navStore = document.getElementById("navBadgeStore");
  navStore.textContent = mercPend > 0 ? `${(state.storeProdotti || []).length} (+${mercPend})` : `${(state.storeProdotti || []).length}`;
  navStore.className = `adm-pill-count ${mercPend > 0 ? "warn" : ""}`;

  document.getElementById("navBadgePartner").textContent = (state.partners || []).length;
}

// ==================== RENDER COMPLETO ====================
function renderAdminAll() {
  window.__FGB_ADMIN_STATE__ = state;
  renderHealthAndEmergencyBox();
  renderFeaturedBannerAdmin();
  renderSmartChecklist();
  updateSidebarBadges();
  renderMembersAdmin();
  renderStatsAdmin();
  renderEventsAdmin();
  renderFotografiAdmin();
  renderSpecialInitiativesAdmin();
  renderNewsAdmin();
  renderStoreAdmin();
  renderPartnersAdmin();
  ensureAllSectionSaveBars();
}

// ==================== 1. MEMBRI (APPROVAZIONE + MODIFICA TOTALE) ====================
function renderMembersAdmin() {
  const receiptsEl = document.getElementById("pendingReceiptsAdmin");
  const pendingReceipts = Array.isArray(state.scontriniPending) ? state.scontriniPending : [];
  const cfgFg = state.fuorigiriConfig || {};
  const requiredReceipts = Math.max(1, Number(cfgFg.scontriniRichiestiFuorigiri || 3));

  if (receiptsEl) {
    receiptsEl.innerHTML = pendingReceipts.length
      ? pendingReceipts
          .map((rcp, idx) => {
            const u = String(rcp.username || "").toLowerCase();
            const m = (state.membri && state.membri[u]) || {};
            const currentVerified = Number(m.scontriniApprovatiCount || 0);
            const nextCount = currentVerified + 1;
            return `
            <div class="adm-item" style="border-color:rgba(251,191,36,0.55);">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <div>
                  <strong style="color:#fbbf24;">🧾 @${esc(u)} (${esc(rcp.nome || m.nome || u)})</strong>
                  <span class="badge-tag" style="margin-left:6px;">Sponsor: ${esc(rcp.sponsor || "-")}</span>
                  <span class="badge-tag" style="margin-left:6px;">Attuale: ${currentVerified}/${requiredReceipts}</span>
                </div>
                <span class="muted-tag">${rcp.createdAt ? new Date(rcp.createdAt).toLocaleString("it-IT") : ""}</span>
              </div>
              ${rcp.note ? `<p class="hint-text" style="margin:6px 0;">Note pilota: ${esc(rcp.note)}</p>` : ""}
              ${
                rcp.photoUrl
                  ? `<div style="margin:8px 0;">
                       <a href="${esc(rcp.photoUrl)}" target="_blank" rel="noopener">
                         <img src="${esc(rcp.photoUrl)}" alt="Scontrino" style="max-height:220px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);display:block;" />
                       </a>
                     </div>`
                  : ""
              }
              <div class="btn-row" style="margin-top:8px;">
                <button type="button" class="btn-accent" data-approve-rcp="${idx}">✓ Approva Scontrino (${nextCount}/${requiredReceipts})</button>
                ${
                  nextCount >= requiredReceipts
                    ? `<button type="button" class="btn-primary-sm" style="background:#18e07f;color:#05130b;font-weight:800;" data-approve-promote-rcp="${idx}">🔥 Approva &amp; Promuovi Subito a FUORIGIRI</button>`
                    : ""
                }
                <button type="button" class="btn-danger-sm" data-reject-rcp="${idx}">Rifiuta / Elimina</button>
              </div>
            </div>`;
          })
          .join("")
      : `<p class="hint-text">Nessuno scontrino sponsor in attesa di verifica.</p>`;

    receiptsEl.querySelectorAll("[data-approve-rcp], [data-approve-promote-rcp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const isPromote = btn.hasAttribute("data-approve-promote-rcp");
        const idx = Number(isPromote ? btn.dataset.approvePromoteRcp : btn.dataset.approveRcp);
        const rcp = state.scontriniPending[idx];
        if (!rcp) return;
        const u = String(rcp.username || "").toLowerCase();
        if (state.membri && state.membri[u]) {
          state.membri[u].scontriniApprovatiCount = Number(state.membri[u].scontriniApprovatiCount || 0) + 1;
          state.membri[u].hasOfficialJersey = true;
          if (isPromote) {
            state.membri[u].previousLevel = state.membri[u].livello || "VIP";
            state.membri[u].livello = "FUORIGIRI";
            state.membri[u].fuorigiriExpiresAt = Date.now() + 60 * 86400 * 1000;
          }
        }
        state.scontriniPending.splice(idx, 1);
        markDirty();
        renderAdminAll();
        await saveSingleSection("Verifica Scontrino", document.querySelector("#secSaveBarMembri .sec-save-status"), true);
      });
    });

    receiptsEl.querySelectorAll("[data-reject-rcp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.rejectRcp);
        if (!confirm("Rifiutare ed eliminare questo scontrino?")) return;
        state.scontriniPending.splice(idx, 1);
        markDirty();
        renderAdminAll();
      });
    });
  }

  const pendingEl = document.getElementById("pendingMembersAdmin");
  const pending = state.pendingMembers || [];

  pendingEl.innerHTML = pending.length
    ? pending
        .map(
          (p, idx) => `
        <div class="adm-item" style="border-color:rgba(255,190,46,0.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <strong>@${esc(p.username)} · ${esc(p.nome || p.username)}</strong>
            <span class="muted-tag">Moto: ${esc(p.moto || "Non indicata")}</span>
          </div>
          <div class="adm-grid-3">
            <select id="approve-lvl-${idx}">
              <option value="VIP">Livello: VIP</option>
              <option value="FUORIGIRI">Livello: FUORIGIRI</option>
              <option value="Membro">Livello: Membro</option>
            </select>
            <button type="button" class="btn-accent" data-approve-idx="${idx}">Approva Pilota</button>
            <button type="button" class="btn-danger-sm" data-reject-idx="${idx}">Rifiuta Richiesta</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="hint-text">Nessuna richiesta di registrazione in attesa.</p>`;

  pendingEl.querySelectorAll("[data-approve-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.approveIdx);
      const req = state.pendingMembers[idx];
      if (!req) return;
      const lvl = document.getElementById(`approve-lvl-${idx}`).value;
      state.membri = state.membri || {};
      const nowTs = Date.now();
      state.membri[req.username] = {
        username: req.username,
        nome: req.nome || req.username,
        email: req.email || "",
        telefono: req.telefono || "",
        moto: req.moto || "",
        motoAnno: "",
        motoGomme: "",
        motoPressioni: "",
        kmAttuali: "",
        scadenzaAssicurazione: "",
        scadenzaRevisione: "",
        noteAdmin: "",
        livello: lvl,
        approved: true,
        approvedAt: nowTs,
        passwordClientHash: req.passwordClientHash || undefined
      };
      if (state._deletedTombstones?.membri?.[req.username]) {
        delete state._deletedTombstones.membri[req.username];
      }
      state.pendingMembers.splice(idx, 1);
      markDirty();
      renderAdminAll();
    });
  });

  pendingEl.querySelectorAll("[data-reject-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.rejectIdx);
      const req = state.pendingMembers[idx];
      if (req && req.username) {
        state._deletedTombstones = state._deletedTombstones || { membri: {}, pending: {} };
        state._deletedTombstones.pending[req.username] = Date.now();
      }
      state.pendingMembers.splice(idx, 1);
      markDirty();
      renderAdminAll();
    });
  });

  const approvedEl = document.getElementById("approvedMembersAdmin");
  const query = (document.getElementById("memberSearchInput")?.value || "").trim().toLowerCase();
  const usernames = Object.keys(state.membri || {}).filter((u) => {
    if (!query) return true;
    const m = state.membri[u];
    return (
      u.toLowerCase().includes(query) ||
      String(m.nome || "").toLowerCase().includes(query) ||
      String(m.livello || "").toLowerCase().includes(query) ||
      String(m.moto || "").toLowerCase().includes(query)
    );
  });

  approvedEl.innerHTML = usernames.length
    ? usernames
        .map((u) => {
          const m = state.membri[u];
          return `
          <div class="adm-item">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <strong style="font-size:1rem;">@${esc(u)}</strong>
                <span class="badge-tag" style="margin-left:6px;">${esc(m.livello === "Ospite" ? "Membro" : (m.livello || "Membro"))}</span>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" class="btn-primary-sm" data-save-member="${esc(u)}">✓ Salva Pilota</button>
                <button type="button" class="btn-danger-sm" data-del-member="${esc(u)}">Elimina</button>
              </div>
            </div>

            <div class="adm-grid-3">
              <div class="adm-field">
                <label>Nome / Nickname</label>
                <input type="text" data-m-field="nome" data-m-user="${esc(u)}" value="${esc(m.nome || "")}" />
              </div>
              <div class="adm-field">
                <label>Telefono WhatsApp</label>
                <input type="tel" data-m-field="telefono" data-m-user="${esc(u)}" value="${esc(m.telefono || "")}" placeholder="+393331234567" />
              </div>
              <div class="adm-field">
                <label>Email Pilota</label>
                <input type="email" data-m-field="email" data-m-user="${esc(u)}" value="${esc(m.email || "")}" placeholder="pilota@email.it" />
              </div>
              <div class="adm-field">
                <label>Livello Accesso</label>
                <select data-m-field="livello" data-m-user="${esc(u)}">
                  <option value="Membro" ${(m.livello === "Membro" || m.livello === "Ospite") ? "selected" : ""}>Membro</option>
                  <option value="VIP" ${m.livello === "VIP" ? "selected" : ""}>VIP</option>
                  <option value="FUORIGIRI" ${m.livello === "FUORIGIRI" ? "selected" : ""}>FUORIGIRI</option>
                </select>
              </div>
              <div class="adm-field">
                <label>Reset Password (opzionale)</label>
                <input type="password" data-m-field="newPassword" data-m-user="${esc(u)}" placeholder="Lascia vuoto per non cambiare" />
              </div>
            </div>

            <div class="adm-grid-3">
              <div class="adm-field">
                <label>Modello Moto</label>
                <input type="text" data-m-field="moto" data-m-user="${esc(u)}" value="${esc(m.moto || "")}" placeholder="es. Kawasaki Z800e" />
              </div>
              <div class="adm-field">
                <label>Anno Moto</label>
                <input type="text" data-m-field="motoAnno" data-m-user="${esc(u)}" value="${esc(m.motoAnno || "")}" placeholder="es. 2013" />
              </div>
              <div class="adm-field">
                <label>Km Attuali</label>
                <input type="text" data-m-field="kmAttuali" data-m-user="${esc(u)}" value="${esc(m.kmAttuali || "")}" placeholder="es. 24.500" />
              </div>
              <div class="adm-field">
                <label>Pneumatici Montati</label>
                <input type="text" data-m-field="motoGomme" data-m-user="${esc(u)}" value="${esc(m.motoGomme || "")}" placeholder="es. Metzeler M5" />
              </div>
              <div class="adm-field">
                <label>Pressioni (Ant / Post)</label>
                <input type="text" data-m-field="motoPressioni" data-m-user="${esc(u)}" value="${esc(m.motoPressioni || "")}" placeholder="es. 2.3 / 2.5 bar" />
              </div>
              <div class="adm-field">
                <label>Scadenza Assicurazione</label>
                <input type="text" data-m-field="scadenzaAssicurazione" data-m-user="${esc(u)}" value="${esc(m.scadenzaAssicurazione || "")}" placeholder="es. 15/06/2027" />
              </div>
              <div class="adm-field">
                <label>Scadenza Revisione</label>
                <input type="text" data-m-field="scadenzaRevisione" data-m-user="${esc(u)}" value="${esc(m.scadenzaRevisione || "")}" placeholder="es. 09/2027" />
              </div>
              <div class="adm-field">
                <label>Presenze Uscite (Sconto Maglia)</label>
                <input type="number" min="0" data-m-num="presenzeCount" data-m-user="${esc(u)}" value="${Number(m.presenzeCount || 0)}" />
              </div>
              <div class="adm-field">
                <label>Scontrini VIP Verificati (su 3)</label>
                <input type="number" min="0" max="10" data-m-num="scontriniApprovatiCount" data-m-user="${esc(u)}" value="${Number(m.scontriniApprovatiCount || 0)}" />
              </div>
              <div class="adm-field">
                <label>Note Direzione Gara / Ruolo</label>
                <input type="text" data-m-field="noteAdmin" data-m-user="${esc(u)}" value="${esc(m.noteAdmin || "")}" placeholder="es. Staff / Apripista" />
              </div>
            </div>
            <div class="btn-row" style="margin-top:8px;">
              <button type="button" class="btn-outline" data-inc-presenza="${esc(u)}">+1 Presenza Confermata</button>
              ${
                Number(m.scontriniApprovatiCount || 0) >= 3 && m.livello !== "FUORIGIRI"
                  ? `<button type="button" class="btn-accent" data-promote-fg="${esc(u)}">🔥 Promuovi a FUORIGIRI (3/3 Scontrini)</button>`
                  : ""
              }
            </div>
          </div>`;
        })
        .join("")
    : `<p class="hint-text">Nessun pilota trovato.</p>`;

  approvedEl.querySelectorAll("[data-m-field]").forEach((inp) => {
    const handler = () => {
      const u = inp.dataset.mUser;
      const f = inp.dataset.mField;
      if (state.membri[u]) {
        state.membri[u][f] = inp.value;
        markDirty();
      }
    };
    inp.addEventListener("input", handler);
    inp.addEventListener("change", handler);
  });

  approvedEl.querySelectorAll("[data-m-num]").forEach((inp) => {
    const handler = () => {
      const u = inp.dataset.mUser;
      const f = inp.dataset.mNum;
      if (state.membri[u]) {
        state.membri[u][f] = Math.max(0, Number(inp.value || 0));
        markDirty();
      }
    };
    inp.addEventListener("input", handler);
    inp.addEventListener("change", handler);
  });

  approvedEl.querySelectorAll("[data-inc-presenza]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const u = btn.dataset.incPresenza;
      if (!state.membri[u]) return;
      state.membri[u].presenzeCount = Number(state.membri[u].presenzeCount || 0) + 1;
      markDirty();
      renderAdminAll();
    });
  });

  approvedEl.querySelectorAll("[data-promote-fg]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const u = btn.dataset.promoteFg;
      if (!state.membri[u]) return;
      state.membri[u].previousLevel = state.membri[u].livello || "VIP";
      state.membri[u].livello = "FUORIGIRI";
      state.membri[u].fuorigiriExpiresAt = Date.now() + 60 * 86400 * 1000;
      markDirty();
      renderAdminAll();
      await saveSingleSection(`Promozione FUORIGIRI @${u}`, document.querySelector("#secSaveBarMembri .sec-save-status"), true);
    });
  });

  approvedEl.querySelectorAll("[data-save-member]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const u = btn.dataset.saveMember;
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Salvataggio...";
      const ok = await saveSingleSection(`Pilota @${u}`, document.querySelector("#secSaveBarMembri .sec-save-status"), true);
      btn.textContent = ok ? "✓ Salvato!" : orig;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    });
  });

  approvedEl.querySelectorAll("[data-del-member]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const u = btn.dataset.delMember;
      if (!confirm(`Eliminare definitivamente l'account @${u}?`)) return;
      state._deletedTombstones = state._deletedTombstones || { membri: {}, pending: {} };
      state._deletedTombstones.membri[u] = Date.now();
      delete state.membri[u];
      markDirty();
      renderAdminAll();
    });
  });
}

// ==================== 2. STATS & EVENTI (CON GALLERIA FOTO + TESTO) ====================
function renderStatsAdmin() {
  const s = state.clubStats || {};
  const ids = [
    ["admAnno", "annoFondazione"],
    ["admEventiCount", "eventiRaduni"],
    ["admRiderCount", "riderAttivi"],
    ["admPartnerCount", "partnerUfficiali"],
    ["admKmCount", "kmPercorsi"]
  ];
  ids.forEach(([elId, key]) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.value = s[key] || "";
    el.oninput = () => {
      state.clubStats = state.clubStats || {};
      state.clubStats[key] = el.value.trim();
      markDirty();
    };
  });
}

function renderEventsAdmin() {
  const list = document.getElementById("adminEventsList");
  list.innerHTML = (state.eventi || [])
    .map((ev, i) => {
      ev.foto = normalizeEventPhotos(ev);
      const photos = ev.foto;
      return `
      <div class="adm-item">
        <div class="adm-grid-3">
          <div class="adm-field">
            <label>Titolo Evento</label>
            <input type="text" data-ev-f="titolo" data-ev-i="${i}" value="${esc(ev.titolo)}" />
          </div>
          <div class="adm-field">
            <label>Data</label>
            <input type="date" data-ev-f="data" data-ev-i="${i}" value="${esc(ev.data)}" />
          </div>
          <div class="adm-field">
            <label>Stato</label>
            <select data-ev-f="stato" data-ev-i="${i}">
              <option value="programma" ${ev.stato === "programma" ? "selected" : ""}>In Programma</option>
              <option value="da_confermare" ${ev.stato === "da_confermare" ? "selected" : ""}>⏳ Da Confermare (Nascosto finché non approvi)</option>
              <option value="passato" ${ev.stato === "passato" ? "selected" : ""}>✓ Approvato · Passato (Albo d'Oro)</option>
            </select>
          </div>
        </div>

        <div class="adm-grid-2">
          <div class="adm-field">
            <label>Luogo</label>
            <input type="text" data-ev-f="luogo" data-ev-i="${i}" value="${esc(ev.luogo || "")}" />
          </div>
          <label style="display:flex;align-items:center;gap:8px;padding-top:18px;cursor:pointer;">
            <input type="checkbox" style="width:auto;" data-ev-chk="${i}" ${ev.inEvidenza ? "checked" : ""} />
            <span>Metti in Evidenza nella Vetrina</span>
          </label>
        </div>

        <div class="adm-field">
          <label>Descrizione / Racconto Generale Evento</label>
          <textarea rows="2" data-ev-f="descrizione" data-ev-i="${i}" placeholder="Racconto dell'evento visibile nella card...">${esc(ev.descrizione || "")}</textarea>
        </div>

        <div style="margin-top:10px;padding:12px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.12);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <strong>📸 Galleria Evento (${photos.length} foto con testo)</strong>
            <label class="btn-primary-sm" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
              + Aggiungi Foto alla Galleria
              <input type="file" accept="image/*" multiple data-ev-photo="${i}" style="display:none;" />
            </label>
          </div>

          ${
            photos.length
              ? `<div style="display:flex;flex-direction:column;gap:10px;">
                  ${photos
                    .map(
                      (item, pIdx) => `
                    <div style="display:grid;grid-template-columns:96px 1fr auto;gap:10px;align-items:start;padding:8px;border-radius:10px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.08);">
                      <img src="${esc(item.url)}" alt="Foto ${pIdx + 1}" style="width:96px;height:96px;object-fit:cover;border-radius:8px;" />
                      <div class="adm-field" style="margin:0;">
                        <label style="font-size:0.78rem;">Testo / Didascalia Foto #${pIdx + 1}</label>
                        <textarea rows="3" data-ev-photo-text="${i}:${pIdx}" placeholder="Scrivi il racconto o la didascalia di questa foto...">${esc(item.testo || "")}</textarea>
                      </div>
                      <button type="button" class="btn-danger-sm" title="Rimuovi foto" data-ev-del-photo="${i}:${pIdx}">✕</button>
                    </div>`
                    )
                    .join("")}
                </div>`
              : `<p class="hint-text">Nessuna foto in galleria. Premi "+ Aggiungi Foto alla Galleria" per caricare foto (compresse automaticamente) e aggiungere un testo per ciascuna.</p>`
          }
        </div>

        <div style="margin-top:10px;">
          <label class="hint-text">Aggiungi Allegato PDF/Doc (${(ev.allegati || []).length}): <input type="file" data-ev-att="${i}" /></label>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button type="button" class="btn-primary-sm" data-ev-save="${i}">✓ Salva Questo Evento</button>
          ${
            ev.stato === "programma"
              ? `<button type="button" class="btn-outline" data-ev-create-init="${i}">➕ Crea Iniziativa Collegata</button>`
              : ""
          }
          <button type="button" class="btn-whatsapp" style="padding:6px 10px;font-size:0.78rem;" data-ev-wa-vote="${i}">📲 Ricorda Voto WhatsApp</button>
          <button type="button" class="btn-outline" data-ev-flyer="${i}">🎨 Genera Grafica IG / Bacheca</button>
          ${
            ev.stato !== "passato"
              ? `<button type="button" class="btn-outline" data-ev-archive="${i}">🏆 Salva nell'Albo d'Oro</button>`
              : ""
          }
          <button type="button" class="btn-danger-sm" data-ev-del="${i}">Elimina Evento</button>
        </div>
      </div>`;
    })
    .join("");

  list.querySelectorAll("[data-ev-f]").forEach((el) => {
    el.addEventListener("input", () => {
      state.eventi[Number(el.dataset.evI)][el.dataset.evF] = el.value;
      markDirty();
      renderHealthAndEmergencyBox();
      renderSmartChecklist();
    });
  });

  list.querySelectorAll("[data-ev-chk]").forEach((el) => {
    el.addEventListener("change", () => {
      state.eventi[Number(el.dataset.evChk)].inEvidenza = el.checked;
      markDirty();
    });
  });

  list.querySelectorAll("[data-ev-photo]").forEach((el) => {
    el.addEventListener("change", async () => {
      if (!el.files || !el.files.length) return;
      const idx = Number(el.dataset.evPhoto);
      state.eventi[idx].foto = normalizeEventPhotos(state.eventi[idx]);
      for (const file of Array.from(el.files)) {
        const compressed = await compressImageFile(file, 1600, 0.86);
        state.eventi[idx].foto.push({ url: compressed, testo: "" });
      }
      markDirty();
      renderAdminAll();
    });
  });

  list.querySelectorAll("[data-ev-photo-text]").forEach((el) => {
    el.addEventListener("input", () => {
      const [evIdx, pIdx] = el.dataset.evPhotoText.split(":").map(Number);
      state.eventi[evIdx].foto = normalizeEventPhotos(state.eventi[evIdx]);
      if (state.eventi[evIdx].foto[pIdx]) {
        state.eventi[evIdx].foto[pIdx].testo = el.value;
        markDirty();
      }
    });
  });

  list.querySelectorAll("[data-ev-del-photo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [evIdx, pIdx] = btn.dataset.evDelPhoto.split(":").map(Number);
      state.eventi[evIdx].foto = normalizeEventPhotos(state.eventi[evIdx]);
      state.eventi[evIdx].foto.splice(pIdx, 1);
      markDirty();
      renderAdminAll();
    });
  });

  list.querySelectorAll("[data-ev-att]").forEach((el) => {
    el.addEventListener("change", async () => {
      if (!el.files?.[0]) return;
      const file = el.files[0];
      if (file.size > 2.5 * 1024 * 1024) {
        alert("Allegato troppo pesante (max 2.5 MB). Comprimi il PDF prima di caricarlo.");
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      const idx = Number(el.dataset.evAtt);
      state.eventi[idx].allegati = state.eventi[idx].allegati || [];
      state.eventi[idx].allegati.push({ nome: file.name, dataUrl });
      markDirty();
      renderAdminAll();
    });
  });

  list.querySelectorAll("[data-ev-create-init]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.evCreateInit);
      const ev = state.eventi?.[idx];
      if (!ev) return;
      state.iniziativeSpeciali = Array.isArray(state.iniziativeSpeciali) ? state.iniziativeSpeciali : [];
      const newId = "init_ev_" + Date.now();
      state.iniziativeSpeciali.unshift({
        id: newId,
        linkedEventId: ev.id || "",
        titolo: ev.titolo || "Iniziativa Uscita FGB",
        data: ev.data || "",
        puntoIncontro: ev.luogo || "",
        mapsUrl: "",
        descrizione: `${ev.descrizione || "Vota la tua opzione e compila i dati richiesti per confermare l'adesione in app."}`,
        opzioni: ["Ci sarò", "Da confermare", "Non ci sono"],
        campiRichiesti: ["Nome e Cognome", "Moto / +1 Ospite", "Note"],
        aperto: true,
        visibile: true,
        inHome: true,
        consentiArrivoDiretto: false,
        risposte: {}
      });
      ev.linkedInitiativeId = newId;
      markDirty();
      renderAdminAll();
      showToast("Iniziativa collegata creata: controlla i campi e salva sul Cloud.");
    });
  });

  list.querySelectorAll("[data-ev-wa-vote]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.evWaVote);
      const ev = state.eventi?.[idx];
      if (!ev) return;
      const appUrl = window.location.href.replace(/admin\.html.*/i, "index.html");
      const msg = [
        `🏍️ *FUORI GIRI BIKERS — ${ev.titolo || "Uscita / Evento"}*`,
        ev.data ? `📅 Data: *${ev.data}*` : "",
        ev.luogo ? `📍 Luogo: *${ev.luogo}*` : "",
        "",
        `👉 Apri l'app per votare l'iniziativa, lasciare *Nome e Cognome* e confermare l'adesione:`,
        appUrl,
        "",
        `Non perderti il messaggio: entra in app e compila la scheda così abbiamo i numeri precisi!`
      ]
        .filter(Boolean)
        .join("\n");
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    });
  });

  list.querySelectorAll("[data-ev-flyer]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.evFlyer);
      const ev = state.eventi?.[idx];
      if (!ev) return;

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");

      const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
      grad.addColorStop(0, "#050914");
      grad.addColorStop(0.55, "#0d1b33");
      grad.addColorStop(1, "#060a14");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Subtle racing frame
      ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, 1008, 1278);

      // Load FGB logo
      const logoImg = new Image();
      logoImg.crossOrigin = "anonymous";
      await new Promise((res) => {
        logoImg.onload = res;
        logoImg.onerror = res;
        logoImg.src = "logo-fgb.png?v=45";
      });
      if (logoImg.complete && logoImg.naturalWidth > 0) {
        ctx.drawImage(logoImg, 440, 82, 200, 200);
      }

      ctx.fillStyle = "#00e5ff";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FUORI GIRI BIKERS · IN PROGRAMMA", 540, 335);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 56px sans-serif";
      const titleLines = [];
      const words = String(ev.titolo || "USCITA & INIZIATIVA FGB").split(" ");
      let curLine = "";
      for (const w of words) {
        const test = curLine ? curLine + " " + w : w;
        if (ctx.measureText(test).width > 920) {
          titleLines.push(curLine);
          curLine = w;
        } else {
          curLine = test;
        }
      }
      if (curLine) titleLines.push(curLine);
      let yPos = 430;
      for (const line of titleLines.slice(0, 3)) {
        ctx.fillText(line.toUpperCase(), 540, yPos);
        yPos += 68;
      }

      ctx.fillStyle = "#ffb703";
      ctx.font = "bold 34px sans-serif";
      const metaLine = [ev.data || "Data in definizione", ev.luogo || "Campania"].filter(Boolean).join("  ·  ");
      ctx.fillText(metaLine, 540, yPos + 30);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "28px sans-serif";
      ctx.fillText("Vota in app, inserisci Nome e Cognome", 540, yPos + 125);
      ctx.fillText("e chiedi info per l'adesione al gruppo", 540, yPos + 165);

      ctx.fillStyle = "#00e5ff";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("IG: @fuori.giri.bikers  ·  DIGITAL COCKPIT FGB", 540, 1225);

      const link = document.createElement("a");
      const slug = String(ev.titolo || "fgb-evento").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32);
      link.download = `grafica-${slug}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast("Grafica pronta e scaricata (1080x1350) per IG / bacheca.");
    });
  });

  list.querySelectorAll("[data-ev-archive]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.evArchive);
      if (!state.eventi[idx]) return;
      state.eventi[idx].stato = "passato";
      markDirty();
      renderEventsAdmin();
      showToast("Evento spostato nell'Albo d'Oro: ricorda di cliccare Salva Modifiche sul Cloud.");
    });
  });

  list.querySelectorAll("[data-ev-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.evSave);
      const evTitle = state.eventi[idx]?.titolo || "Evento";
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Salvataggio...";
      const ok = await saveSingleSection(`Evento "${evTitle}"`, document.querySelector("#secSaveBarEventi .sec-save-status"), true);
      btn.textContent = ok ? "✓ Salvato!" : orig;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    });
  });

  list.querySelectorAll("[data-ev-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.eventi.splice(Number(btn.dataset.evDel), 1);
      markDirty();
      renderAdminAll();
    });
  });
}

// ==================== 3. USCITE & FOTOGRAFI ====================
function renderFotografiAdmin() {
  const titleInp = document.getElementById("admPollTitle");
  if (titleInp) {
    titleInp.value = state.sondaggioMeta?.titolo || "";
    titleInp.oninput = () => {
      state.sondaggioMeta = state.sondaggioMeta || { titolo: "", opzioni: [] };
      state.sondaggioMeta.titolo = titleInp.value;
      markDirty();
    };
  }
  const silenceChk = document.getElementById("admSilenceWeeklyPoll");
  if (silenceChk) {
    silenceChk.checked = Boolean(state.sondaggioSilenziatoSettimana);
    silenceChk.onchange = () => {
      state.sondaggioSilenziatoSettimana = silenceChk.checked;
      markDirty();
    };
  }

  const pollEl = document.getElementById("adminPollList");
  const opts = (state.sondaggioMeta && state.sondaggioMeta.opzioni) || [];
  const voti = state.votiDomenica || {};

  pollEl.innerHTML = opts
    .map(
      (o, i) => `
      <div class="adm-item">
        <div class="adm-grid-2">
          <input type="text" data-opt-i="${i}" value="${esc(o.nome || o.luogo)}" placeholder="Meta / Passo (es. Forca d'Acero)" />
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="badge-tag">Voti attuali: ${Number(voti[o.id] || 0)}</span>
            <button type="button" class="btn-danger-sm" data-opt-del="${i}">Elimina Meta</button>
          </div>
        </div>
      </div>`
    )
    .join("");

  pollEl.querySelectorAll("[data-opt-i]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.optI);
      state.sondaggioMeta.opzioni[idx].nome = inp.value;
      state.sondaggioMeta.opzioni[idx].luogo = inp.value;
      markDirty();
    });
  });

  pollEl.querySelectorAll("[data-opt-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sondaggioMeta.opzioni.splice(Number(btn.dataset.optDel), 1);
      markDirty();
      renderAdminAll();
    });
  });

  const phEl = document.getElementById("adminPhotographersList");
  phEl.innerHTML = (state.fotografiWeekend || [])
    .map(
      (ph, i) => `
      <div class="adm-item">
        <div class="adm-grid-2">
          <input type="text" data-ph-f="luogo" data-ph-i="${i}" value="${esc(ph.luogo)}" placeholder="Luogo / Passo" />
          <input type="text" data-ph-f="orario" data-ph-i="${i}" value="${esc(ph.orario || "")}" placeholder="Fascia oraria (es. 09:30 - 13:00)" />
          <input type="text" data-ph-f="nome" data-ph-i="${i}" value="${esc(ph.nome || "")}" placeholder="Nome Fotografo / Pagina" />
          <input type="url" data-ph-f="link" data-ph-i="${i}" value="${esc(ph.link || "")}" placeholder="Link Instagram / Sito" />
        </div>
        <div><button type="button" class="btn-danger-sm" data-ph-del="${i}">Rimuovi Fotografo</button></div>
      </div>`
    )
    .join("");

  phEl.querySelectorAll("[data-ph-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.fotografiWeekend[Number(inp.dataset.phI)][inp.dataset.phF] = inp.value;
      markDirty();
    });
  });
  phEl.querySelectorAll("[data-ph-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.fotografiWeekend.splice(Number(btn.dataset.phDel), 1);
      markDirty();
      renderFotografiAdmin();
    });
  });

  const sitesEl = document.getElementById("adminPhotoSitesList");
  sitesEl.innerHTML = (state.sitiFotografi || [])
    .map(
      (s, i) => `
      <div class="adm-item">
        <div class="adm-grid-2">
          <input type="text" data-site-f="nome" data-site-i="${i}" value="${esc(s.nome)}" placeholder="Nome sito / pagina" />
          <input type="url" data-site-f="url" data-site-i="${i}" value="${esc(s.url)}" placeholder="https://..." />
        </div>
        <div><button type="button" class="btn-danger-sm" data-site-del="${i}">Elimina Sito</button></div>
      </div>`
    )
    .join("");

  sitesEl.querySelectorAll("[data-site-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.sitiFotografi[Number(inp.dataset.siteI)][inp.dataset.siteF] = inp.value;
      markDirty();
    });
  });
  sitesEl.querySelectorAll("[data-site-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sitiFotografi.splice(Number(btn.dataset.siteDel), 1);
      markDirty();
      renderFotografiAdmin();
    });
  });
}

// ==================== 4. NEWS MOTORSPORT ====================
function renderNewsAdmin() {
  const el = document.getElementById("adminNewsList");
  el.innerHTML = (state.newsMotorsport || [])
    .map(
      (n, i) => `
      <div class="adm-item">
        <div class="adm-grid-3">
          <input type="text" data-nw-f="titolo" data-nw-i="${i}" value="${esc(n.titolo)}" placeholder="Titolo notizia" />
          <select data-nw-f="categoria" data-nw-i="${i}">
            <option value="MotoGP" ${n.categoria === "MotoGP" ? "selected" : ""}>MotoGP</option>
            <option value="Superbike" ${n.categoria === "Superbike" ? "selected" : ""}>Superbike</option>
            <option value="CIV" ${n.categoria === "CIV" ? "selected" : ""}>CIV</option>
            <option value="CIVS" ${n.categoria === "CIVS" ? "selected" : ""}>CIVS</option>
            <option value="Altro" ${n.categoria === "Altro" ? "selected" : ""}>Altro</option>
          </select>
          <input type="date" data-nw-f="data" data-nw-i="${i}" value="${esc(n.data || "")}" />
        </div>
        <textarea rows="3" data-nw-f="contenuto" data-nw-i="${i}" placeholder="Testo integrale notizia">${esc(n.contenuto || "")}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary-sm" data-nw-save="${i}">✓ Salva Questa Notizia</button>
          <button type="button" class="btn-danger-sm" data-nw-del="${i}">Elimina Notizia</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-nw-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.newsMotorsport[Number(inp.dataset.nwI)][inp.dataset.nwF] = inp.value;
      markDirty();
    });
  });
  el.querySelectorAll("[data-nw-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Salvataggio...";
      const ok = await saveSingleSection("Notizia Motorsport", document.querySelector("#secSaveBarNews .sec-save-status"), true);
      btn.textContent = ok ? "✓ Salvata!" : orig;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    });
  });
  el.querySelectorAll("[data-nw-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.newsMotorsport.splice(Number(btn.dataset.nwDel), 1);
      markDirty();
      renderAdminAll();
    });
  });
}

// ==================== 5. STORE & MERCATINO ====================
function renderStoreAdmin() {
  const el = document.getElementById("adminStoreList");
  el.innerHTML = (state.storeProdotti || [])
    .map(
      (p, i) => `
      <div class="adm-item">
        <div class="adm-grid-3">
          <input type="text" data-st-f="nome" data-st-i="${i}" value="${esc(p.nome)}" placeholder="Nome prodotto" />
          <input type="text" data-st-f="prezzo" data-st-i="${i}" value="${esc(p.prezzo)}" placeholder="Prezzo (es. 16€)" />
          <input type="text" data-st-sizes="${i}" value="${esc((p.taglie || []).join(", "))}" placeholder="Taglie (S, M, L, XL, XXL)" />
        </div>
        <textarea rows="2" data-st-f="descrizione" data-st-i="${i}" placeholder="Descrizione prodotto">${esc(p.descrizione || "")}</textarea>
        ${
          p.foto
            ? `<div class="adm-thumb-strip"><div class="adm-thumb"><img src="${esc(p.foto)}" alt="Prodotto" /></div></div>`
            : ""
        }
        <label class="hint-text">Foto Prodotto: <input type="file" accept="image/*" data-st-photo="${i}" /></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary-sm" data-st-save="${i}">✓ Salva Prodotto</button>
          <button type="button" class="btn-danger-sm" data-st-del="${i}">Elimina Prodotto</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-st-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.storeProdotti[Number(inp.dataset.stI)][inp.dataset.stF] = inp.value;
      markDirty();
      renderHealthAndEmergencyBox();
      renderSmartChecklist();
    });
  });
  el.querySelectorAll("[data-st-sizes]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.storeProdotti[Number(inp.dataset.stSizes)].taglie = inp.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      markDirty();
    });
  });
  el.querySelectorAll("[data-st-photo]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      state.storeProdotti[Number(inp.dataset.stPhoto)].foto = await compressImageFile(inp.files[0], 1400, 0.86);
      markDirty();
      renderAdminAll();
    });
  });
  el.querySelectorAll("[data-st-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Salvataggio...";
      const ok = await saveSingleSection("Prodotto Store", document.querySelector("#secSaveBarStore .sec-save-status"), true);
      btn.textContent = ok ? "✓ Salvato!" : orig;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    });
  });
  el.querySelectorAll("[data-st-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.storeProdotti.splice(Number(btn.dataset.stDel), 1);
      markDirty();
      renderAdminAll();
    });
  });

  const mercEl = document.getElementById("adminMercatinoPending");
  const pend = state.mercatinoPending || [];
  mercEl.innerHTML = pend.length
    ? pend
        .map(
          (m, i) => `
        <div class="adm-item" style="border-color:rgba(255,190,46,0.45);">
          <strong>${esc(m.titolo)} · ${esc(m.prezzo)}</strong>
          <div class="muted-tag">${esc(m.categoria)} · Di ${esc(m.autore)} (${esc(m.contatto)})</div>
          <p class="card-desc">${esc(m.descrizione)}</p>
          <div class="btn-row">
            <button type="button" class="btn-accent" data-merc-ok="${i}">Approva e Pubblica</button>
            <button type="button" class="btn-danger-sm" data-merc-no="${i}">Scarta</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="hint-text">Nessun annuncio mercatino in attesa.</p>`;

  mercEl.querySelectorAll("[data-merc-ok]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.mercOk);
      const item = state.mercatinoPending.splice(idx, 1)[0];
      state.mercatinoApprovati = state.mercatinoApprovati || [];
      state.mercatinoApprovati.unshift(item);
      markDirty();
      renderAdminAll();
    });
  });
  mercEl.querySelectorAll("[data-merc-no]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mercatinoPending.splice(Number(btn.dataset.mercNo), 1);
      markDirty();
      renderAdminAll();
    });
  });
}

// ==================== 6. PARTNER ====================
function renderPartnersAdmin() {
  const el = document.getElementById("adminPartnersList");
  el.innerHTML = (state.partners || [])
    .map(
      (p, i) => `
      <div class="adm-item">
        <div class="adm-grid-2">
          <input type="text" data-pt-f="nome" data-pt-i="${i}" value="${esc(p.nome)}" placeholder="Nome Partner" />
          <input type="text" data-pt-f="settore" data-pt-i="${i}" value="${esc(p.settore || "")}" placeholder="Settore (es. Selleria / Ricambi)" />
        </div>
        <textarea rows="2" data-pt-f="descrizione" data-pt-i="${i}" placeholder="Descrizione attività">${esc(p.descrizione || "")}</textarea>
        <div class="adm-grid-2">
          <input type="text" data-pt-f="scontoVip" data-pt-i="${i}" value="${esc(p.scontoVip || "")}" placeholder="Vantaggio Base VIP" />
          <input type="text" data-pt-f="scontoFuorigiri" data-pt-i="${i}" value="${esc(p.scontoFuorigiri || "")}" placeholder="Vantaggio Massimo FUORIGIRI" />
        </div>
        <div class="adm-grid-2">
          <label class="hint-text">Logo Partner: <input type="file" accept="image/*" data-pt-logo="${i}" /></label>
          <label class="hint-text">Allegato Selettivo ${p.allegato?.nome ? `(${esc(p.allegato.nome)})` : ""}: <input type="file" data-pt-att="${i}" /></label>
        </div>
        <div class="adm-grid-2">
          <input type="text" data-pt-att-levels="${i}" value="${esc((p.allegato?.allowedLevels || []).join(", "))}" placeholder="Livelli autorizzati (es. VIP, FUORIGIRI)" />
          <input type="text" data-pt-att-users="${i}" value="${esc((p.allegato?.allowedUsers || []).join(", "))}" placeholder="Username autorizzati (es. rossi46)" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary-sm" data-pt-save="${i}">✓ Salva Partner</button>
          <button type="button" class="btn-danger-sm" data-pt-del="${i}">Elimina Partner</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-pt-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.partners[Number(inp.dataset.ptI)][inp.dataset.ptF] = inp.value;
      markDirty();
      renderHealthAndEmergencyBox();
      renderSmartChecklist();
    });
  });

  el.querySelectorAll("[data-pt-logo]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      state.partners[Number(inp.dataset.ptLogo)].logo = await compressImageFile(inp.files[0], 600, 0.82);
      markDirty();
      renderPartnersAdmin();
    });
  });

  el.querySelectorAll("[data-pt-att]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      const f = inp.files[0];
      if (f.size > 2.5 * 1024 * 1024) {
        alert("Allegato troppo pesante (max 2.5 MB).");
        return;
      }
      const idx = Number(inp.dataset.ptAtt);
      const prev = state.partners[idx].allegato || {};
      state.partners[idx].allegato = {
        ...prev,
        nome: f.name,
        dataUrl: await readFileAsDataUrl(f)
      };
      markDirty();
      renderPartnersAdmin();
    });
  });

  el.querySelectorAll("[data-pt-att-levels]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.ptAttLevels);
      state.partners[idx].allegato = state.partners[idx].allegato || {};
      state.partners[idx].allegato.allowedLevels = inp.value.split(",").map((x) => x.trim()).filter(Boolean);
      markDirty();
    });
  });

  el.querySelectorAll("[data-pt-att-users]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.ptAttUsers);
      state.partners[idx].allegato = state.partners[idx].allegato || {};
      state.partners[idx].allegato.allowedUsers = inp.value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      markDirty();
    });
  });

  el.querySelectorAll("[data-pt-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Salvataggio...";
      const ok = await saveSingleSection("Partner Ufficiale", document.querySelector("#secSaveBarPartners .sec-save-status"), true);
      btn.textContent = ok ? "✓ Salvato!" : orig;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    });
  });

  el.querySelectorAll("[data-pt-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.partners.splice(Number(btn.dataset.ptDel), 1);
      markDirty();
      renderAdminAll();
    });
  });
}

function buildOfflineDatiJsFile() {
  const eligiblePastEvents = (state.eventi || []).filter((ev) => {
    if (!ev || ev.stato !== "passato") return false;
    const hasDesc = Boolean(String(ev.descrizione || "").trim());
    const photos = normalizeEventPhotos(ev);
    const hasPhotoWithText = photos.length > 0 && photos.some((p) => Boolean(String(p.testo || "").trim()));
    return hasDesc && hasPhotoWithText;
  }).map((ev) => ({
    ...ev,
    stato: "passato",
    inEvidenza: Boolean(ev.inEvidenza),
    foto: normalizeEventPhotos(ev)
  }));

  const eligiblePartners = (state.partners || []).filter((p) =>
    p && p.nome && p.settore && p.descrizione && p.scontoVip && p.scontoFuorigiri
  );

  const offlineStore = Array.isArray(state.storeProdotti) ? state.storeProdotti : [];
  const offlineVantaggi = Array.isArray(state.vantaggiFuorigiri) ? state.vantaggiFuorigiri : [];
  const offlineStats = state.clubStats || window.FGB_DEFAULT_STATE.clubStats;

  const cfgSerialized = JSON.stringify(window.FGB_CONFIG, null, 2);
  const stateObj = {
    ...window.FGB_DEFAULT_STATE,
    clubStats: offlineStats,
    bannerInEvidenza: state.bannerInEvidenza || window.FGB_DEFAULT_STATE.bannerInEvidenza,
    fuorigiriConfig: state.fuorigiriConfig || window.FGB_DEFAULT_STATE.fuorigiriConfig,
    eventi: eligiblePastEvents,
    storeProdotti: offlineStore,
    partners: eligiblePartners.length ? eligiblePartners : (state.partners || []),
    regolamentoClub: Array.isArray(state.regolamentoClub) ? state.regolamentoClub : (window.FGB_DEFAULT_STATE.regolamentoClub || []),
    vantaggiFuorigiri: offlineVantaggi,
    membri: {},
    pendingMembers: []
  };

  const fileText = "// Fuori Giri Bikers · Digital Cockpit — Dati Offline & Configurazione (0 azioni DB)\n" +
    "// Generato dal Portale Admin il " + new Date().toLocaleString("it-IT") + "\n\n" +
    "window.FGB_CONFIG = " + cfgSerialized + ";\n\n" +
    "window.FGB_DEFAULT_STATE = " + JSON.stringify(stateObj, null, 2) + ";\n";

  return { fileText, exportedEventIds: new Set(eligiblePastEvents.map((e) => e.id)), eligiblePastEventsCount: eligiblePastEvents.length };
}

// ==================== OTTIMIZZAZIONE GLOBALE IMMAGINI IN WEBP ====================
async function optimizeAllStateImages(btnEl = null) {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = "Ottimizzazione in corso...";
  }

  // Converte dataURL in Blob WebP ad alta nitidezza per mobile (max 1280px, q=0.84)
  const reencodeToWebpBlob = (dataUrl, maxDim = 1280, quality = 0.84) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Errore WebP"))),
          "image/webp",
          quality
        );
      };
      img.onerror = reject;
      img.src = dataUrl;
    });

  let converted = 0;

  const walkAndOptimize = async (node, pathHint = "img") => {
    if (!node) return node;
    if (typeof node === "string" && node.startsWith("data:image/")) {
      try {
        const webpBlob = await reencodeToWebpBlob(node, 1280, 0.84);
        if (typeof uploadBlobToSupabaseStorage === "function") {
          const publicUrl = await uploadBlobToSupabaseStorage(
            webpBlob,
            `optimized/${pathHint}_${Date.now()}_${converted}.webp`,
            "image/webp"
          );
          if (publicUrl) {
            converted++;
            return publicUrl;
          }
        }
        const compactDataUrl = await new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(webpBlob);
        });
        converted++;
        return compactDataUrl;
      } catch (err) {
        console.warn("Skip immagine:", err);
        return node;
      }
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        node[i] = await walkAndOptimize(node[i], `${pathHint}_${i}`);
      }
      return node;
    }
    if (typeof node === "object") {
      for (const k of Object.keys(node)) {
        node[k] = await walkAndOptimize(node[k], k);
      }
    }
    return node;
  };

  try {
    await walkAndOptimize(state);
    markDirty();
    renderAdminAll();
    await saveSingleSection("Ottimizzazione Immagini", document.getElementById("admDirtyHint"), true);

    if (btnEl) {
      btnEl.textContent = `✓ ${converted} immagini ottimizzate`;
    }
  } finally {
    if (btnEl) {
      setTimeout(() => {
        btnEl.disabled = false;
        btnEl.textContent = "🗜️ Ottimizza Tutte le Immagini";
      }, 2500);
    }
  }
}

// ==================== INIT ====================
document.addEventListener("DOMContentLoaded", async () => {
  document.querySelectorAll(".adm-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const secret = document.getElementById("adminSecretInput").value.trim();
    await verifyAndUnlock(secret, false);
  });

  document.getElementById("btnAdminLogout").addEventListener("click", lockAdminPortal);

  const savedKey = getStoredKey();
  if (savedKey) {
    await verifyAndUnlock(savedKey, true);
  }

  document.getElementById("memberSearchInput").addEventListener("input", renderMembersAdmin);

  document.getElementById("btnToggleNewMember").addEventListener("click", () => {
    document.getElementById("newMemberBox").classList.toggle("hidden");
  });
  document.getElementById("btnCancelNewMember").addEventListener("click", () => {
    document.getElementById("newMemberBox").classList.add("hidden");
  });
  document.getElementById("btnCreateMemberConfirm").addEventListener("click", () => {
    const uname = document.getElementById("newMemUser").value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const nome = document.getElementById("newMemNome").value.trim() || uname;
    const telefono = (document.getElementById("newMemPhone")?.value || "").trim();
    const livello = document.getElementById("newMemLivello").value;
    const moto = document.getElementById("newMemMoto").value.trim();
    const pass = document.getElementById("newMemPass").value.trim();

    if (!uname || uname.length < 3) {
      alert("Inserisci uno username valido (minimo 3 caratteri).");
      return;
    }
    if (!pass || pass.length < 4) {
      alert("Inserisci una password iniziale di almeno 4 caratteri.");
      return;
    }
    state.membri = state.membri || {};
    state.membri[uname] = {
      username: uname,
      nome,
      telefono,
      livello,
      moto,
      newPassword: pass,
      approved: true
    };
    document.getElementById("newMemUser").value = "";
    document.getElementById("newMemNome").value = "";
    document.getElementById("newMemMoto").value = "";
    document.getElementById("newMemPass").value = "";
    document.getElementById("newMemberBox").classList.add("hidden");
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddEvent").addEventListener("click", () => {
    state.eventi.unshift({
      id: "evt_" + Date.now(),
      titolo: "Nuovo Evento FGB",
      data: "",
      stato: "programma",
      inEvidenza: false,
      luogo: "",
      descrizione: "",
      foto: [],
      allegati: []
    });
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddSpecialInit")?.addEventListener("click", () => {
    state.iniziativeSpeciali = Array.isArray(state.iniziativeSpeciali) ? state.iniziativeSpeciali : [];
    state.iniziativeSpeciali.unshift({
      id: "init_" + Date.now(),
      titolo: "Campionato / Turno in Pista FGB",
      data: "",
      descrizione: "Vota la tua disponibilità e compila i dati richiesti per bloccare il posto.",
      opzioni: ["Partecipo (Turno Intero)", "Partecipo (Mezza Giornata)", "Spettatore / Box"],
      campiRichiesti: ["Moto e Cilindrata", "Numero Gara / Livello", "Telefono WhatsApp"],
      aperto: true,
      visibile: true,
      risposte: {}
    });
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddPollOpt").addEventListener("click", () => {
    state.sondaggioMeta = state.sondaggioMeta || { titolo: "Uscita Domenicale", opzioni: [] };
    state.sondaggioMeta.opzioni.push({ id: "meta_" + Date.now(), nome: "", luogo: "" });
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddPhotoSpot").addEventListener("click", () => {
    state.fotografiWeekend.push({ luogo: "", orario: "", nome: "", link: "" });
    markDirty();
    renderFotografiAdmin();
  });

  document.getElementById("btnAddPhotoSite").addEventListener("click", () => {
    state.sitiFotografi.push({ nome: "", url: "" });
    markDirty();
    renderFotografiAdmin();
  });

  document.getElementById("btnAddNews").addEventListener("click", () => {
    state.newsMotorsport.unshift({
      id: "news_" + Date.now(),
      titolo: "",
      categoria: "MotoGP",
      data: new Date().toISOString().slice(0, 10),
      contenuto: ""
    });
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddStoreProd").addEventListener("click", () => {
    state.storeProdotti.push({
      id: "prod_" + Date.now(),
      nome: "",
      prezzo: "",
      descrizione: "",
      taglie: ["S", "M", "L", "XL", "XXL"],
      disponibile: true,
      foto: ""
    });
    markDirty();
    renderAdminAll();
  });

  document.getElementById("btnAddPartner").addEventListener("click", () => {
    state.partners.push({
      id: "partner_" + Date.now(),
      nome: "",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    });
    markDirty();
    renderAdminAll();
  });

  const saveBar = document.getElementById("admSaveBar");
  if (saveBar && !document.getElementById("btnForceAutoSync")) {
    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.id = "btnForceAutoSync";
    syncBtn.className = "btn-outline";
    syncBtn.textContent = "🔄 Sincronizza News & Fotografi Ora";
    syncBtn.addEventListener("click", async () => {
      syncBtn.disabled = true;
      syncBtn.textContent = "Sincronizzazione in corso...";
      try {
        const res = await fetch(`${window.FGB_CONFIG.workerUrl}/sync-now`, {
          method: "POST",
          headers: { "X-Admin-Key": adminKey || getStoredKey() }
        });
        const data = await res.json();
        if (data.ok) {
          const stRes = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
            headers: { "X-Admin-Key": adminKey || getStoredKey() }
          });
          const loaded = await stRes.json();
          if (loaded && !loaded.empty) {
            state = { ...structuredClone(window.FGB_DEFAULT_STATE), ...loaded };
            renderAdminAll();
            await saveSingleSection("News & Fotografi", null, true);
          }
          alert(`Sincronizzazione completata! Trovate ${data.newsCount} notizie e ${data.photographersCount} postazioni fotografi (aggiornati su tutti i dispositivi).`);
        } else {
          alert(data.error || "Errore durante la sincronizzazione.");
        }
      } catch (err) {
        alert("Errore di rete verso il Worker.");
      } finally {
        syncBtn.disabled = false;
        syncBtn.textContent = "🔄 Sincronizza News & Fotografi Ora";
      }
    });
    saveBar.prepend(syncBtn);

    const exportOfflineBtn = document.createElement("button");
    exportOfflineBtn.type = "button";
    exportOfflineBtn.id = "btnExportOfflineDatiJs";
    exportOfflineBtn.className = "btn-outline";
    exportOfflineBtn.style.borderColor = "#18e07f";
    exportOfflineBtn.style.color = "#18e07f";
    exportOfflineBtn.textContent = "⬇️ Scarica dati.js Offline & Libera DB";
    exportOfflineBtn.addEventListener("click", async () => {
      readStatsFromInputs();
      const { fileText, exportedEventIds, eligiblePastEventsCount } = buildOfflineDatiJsFile();
      const blob = new Blob([fileText], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dati.js";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (exportedEventIds.size > 0) {
        const prune = confirm(
          "File dati.js scaricato! Include " + eligiblePastEventsCount + " raduni passati completi.\n\nVuoi rimuovere ora dal database Cloud gli eventi passati già esportati per liberare spazio?"
        );
        if (prune) {
          state.eventi = (state.eventi || []).filter((e) => !exportedEventIds.has(e.id));
          markDirty();
          renderAdminAll();
          await saveSingleSection("Pulizia Database Post-Export Offline", document.getElementById("admDirtyHint"), true);
        }
      } else {
        alert("File dati.js scaricato!\n\nNota: nessun raduno passato incluso (serve stato 'Passato', descrizione e almeno 1 foto con testo).");
      }
    });
    saveBar.prepend(exportOfflineBtn);

    const optImgBtn = document.createElement("button");
    optImgBtn.type = "button";
    optImgBtn.id = "btnOptimizeAllImages";
    optImgBtn.className = "btn-outline";
    optImgBtn.style.borderColor = "#00e5ff";
    optImgBtn.style.color = "#00e5ff";
    optImgBtn.textContent = "🗜️ Ottimizza Tutte le Immagini";
    optImgBtn.addEventListener("click", () => optimizeAllStateImages(optImgBtn));
    saveBar.prepend(optImgBtn);
  }

  document.getElementById("btnSaveAllAdmin").addEventListener("click", async () => {
    const saveBtn = document.getElementById("btnSaveAllAdmin");
    saveBtn.disabled = true;
    saveBtn.textContent = "Salvataggio Totale...";

    const ok = await saveSingleSection("Tutto il Portale", document.getElementById("admDirtyHint"), true);
    if (ok) {
      renderAdminAll();
      alert("Tutte le modifiche sono state salvate e sincronizzate tra Admin e App!");
    } else {
      alert("Non è stato possibile salvare sul Cloud (controlla la password Admin o la rete). La bozza locale resta al sicuro.");
    }

    saveBtn.disabled = false;
    saveBtn.textContent = "Salva Tutto sul Cloud";
  });
});

function renderSpecialInitiativesAdmin() {
  const el = document.getElementById("adminSpecialInitiativesList");
  if (!el) return;
  const list = Array.isArray(state.iniziativeSpeciali) ? state.iniziativeSpeciali : [];

  if (!list.length) {
    el.innerHTML = `<p class="hint-text">Nessuna iniziativa extra attiva. Premi <strong>+ Nuova Iniziativa / Campionato</strong> per creare un sondaggio con raccolta dati piloti (pista, campionato, cena sociale, ecc.).</p>`;
    return;
  }

  el.innerHTML = list
    .map((it, i) => {
      const risposte = Object.values(it.risposte || {});
      const risposteHtml = risposte.length
        ? risposte
            .map((r) => {
              const fieldsStr = Object.entries(r.dati || {})
                .map(([k, v]) => `${esc(k)}: <strong>${esc(v || "-")}</strong>`)
                .join(" · ");
              return `<div style="padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.04);font-size:0.8rem;">
                <strong>${esc(r.nome || r.username)}</strong> (@${esc(r.username)}) — <span style="color:#00e5ff;">${esc(r.opzione)}</span><br/>
                <span style="color:#cbd5e1;">${fieldsStr}</span>
              </div>`;
            })
            .join("")
        : `<p class="hint-text">Nessun pilota iscritto finora.</p>`;

      const optsPreview = (it.opzioni || []).length
        ? (it.opzioni || []).map((o) => `<span class="badge-tag">${esc(o)}</span>`).join(" ")
        : `<span class="hint-text">Nessuna opzione impostata</span>`;

      const fieldsPreview = (it.campiRichiesti || []).length
        ? (it.campiRichiesti || []).map((f) => `<span class="badge-tag">📝 ${esc(f)}</span>`).join(" ")
        : `<span class="hint-text">Nessun campo extra impostato</span>`;

      return `
      <div class="adm-item" style="border-color:rgba(0,229,255,0.35);">
        <div class="adm-grid-3">
          <div class="adm-field">
            <label>Titolo Iniziativa / Campionato</label>
            <input type="text" data-si-f="titolo" data-si-i="${i}" value="${esc(it.titolo || "")}" />
          </div>
          <div class="adm-field">
            <label>Data (opzionale)</label>
            <input type="date" data-si-f="data" data-si-i="${i}" value="${esc(it.data || "")}" />
          </div>
          <div class="adm-field">
            <label>Stato Iscrizioni</label>
            <select data-si-open="${i}">
              <option value="1" ${it.aperto !== false ? "selected" : ""}>🟢 Aperte (Piloti votano e inviano dati)</option>
              <option value="0" ${it.aperto === false ? "selected" : ""}>🔴 Chiuse (Solo lettura risultati)</option>
            </select>
          </div>
        </div>

        <div class="adm-grid-2">
          <div class="adm-field">
            <label>Punto di Incontro / Luogo Ritrovo</label>
            <input type="text" data-si-f="puntoIncontro" data-si-i="${i}" value="${esc(it.puntoIncontro || "")}" placeholder="es. Pepp o Russ a Trentola · Uscita Caserta Nord" />
          </div>
          <div class="adm-field">
            <label>Link Google Maps Ritrovo</label>
            <input type="url" data-si-f="mapsUrl" data-si-i="${i}" value="${esc(it.mapsUrl || "")}" placeholder="https://maps.google.com/..." />
          </div>
        </div>

        <div style="display:flex;gap:16px;flex-wrap:wrap;margin:4px 0;">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" style="width:auto;" data-si-chk="visibile" data-si-i="${i}" ${it.visibile !== false ? "checked" : ""} />
            <span>👁️ Visibile in App / Programma</span>
          </label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" style="width:auto;" data-si-chk="inHome" data-si-i="${i}" ${it.inHome ? "checked" : ""} />
            <span>📌 Pinna in cima alla Home</span>
          </label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" style="width:auto;" data-si-chk="consentiArrivoDiretto" data-si-i="${i}" ${it.consentiArrivoDiretto ? "checked" : ""} />
            <span>📍 Opzione "Ci vediamo direttamente là"</span>
          </label>
        </div>

        <div class="adm-field">
          <label>Locandina Evento / Raduno (opzionale)</label>
          <input type="file" accept="image/*" data-si-poster="${i}" />
          ${it.locandina ? `<img src="${esc(it.locandina)}" alt="Locandina" style="max-height:140px;border-radius:10px;margin-top:6px;object-fit:cover;" />` : ""}
        </div>

        <div class="adm-field">
          <label>Descrizione / Regolamento rapido</label>
          <textarea rows="2" data-si-f="descrizione" data-si-i="${i}">${esc(it.descrizione || "")}</textarea>
        </div>

        <div class="adm-grid-2">
          <div class="adm-field">
            <label>Opzioni Sondaggio / Adesione (separate da virgola)</label>
            <input type="text" data-si-opts="${i}" value="${esc((it.opzioni || []).join(", "))}" placeholder="Partecipo, In forse, Solo Box" />
          </div>
          <div class="adm-field">
            <label>Campi Dati Richiesti al Pilota (separati da virgola)</label>
            <input type="text" data-si-fields="${i}" value="${esc((it.campiRichiesti || []).join(", "))}" placeholder="Nome e Cognome, Moto e Cilindrata, Numero Gara" />
          </div>
        </div>

        <div style="padding:12px;border-radius:12px;background:rgba(0,229,255,0.05);border:1px solid rgba(0,229,255,0.22);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="font-size:0.86rem;color:#00e5ff;">👁️ Anteprima Scheda Pilota (come la vedono in App)</strong>
            <span class="muted-tag">${it.aperto !== false ? "Iscrizioni Aperte" : "Iscrizioni Chiuse"}</span>
          </div>
          <div style="font-weight:700;font-size:0.96rem;">${esc(it.titolo || "Iniziativa senza titolo")}</div>
          <div class="muted-tag" style="margin:2px 0 6px;">${esc(it.data || "Data da definire")}${it.puntoIncontro ? " · " + esc(it.puntoIncontro) : ""}</div>
          <p class="card-desc" style="margin-bottom:8px;white-space:pre-line;">${esc(it.descrizione || "Nessuna descrizione inserita.")}</p>
          <div style="margin-bottom:6px;"><span class="hint-text">Opzioni: </span>${optsPreview}</div>
          <div><span class="hint-text">Campi richiesti: </span>${fieldsPreview}</div>
        </div>

        <div style="padding:10px;border-radius:10px;background:rgba(6,10,20,0.55);border:1px solid rgba(255,255,255,0.08);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
            <strong style="font-size:0.84rem;">📋 Elenco Iscritti &amp; Dati Raccolti (${risposte.length})</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-whatsapp" style="padding:6px 10px;font-size:0.78rem;" onclick="openWhatsAppReminderModal('${esc(it.titolo || "Iniziativa")}', 'initiative', '${esc(it.id)}')">📲 Avvisa Ritardatari</button>
              <button type="button" class="btn-primary-sm" data-si-copy="${i}">📋 Copia Lista per WhatsApp</button>
            </div>
          </div>
          <div class="stack-list">${risposteHtml}</div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn-primary-sm" data-si-save="${i}">✓ Salva Iniziativa</button>
          <button type="button" class="btn-outline" data-si-archive="${i}">🏆 Archivia in Albo d'Oro</button>
          <button type="button" class="btn-danger-sm" data-si-del="${i}">Elimina Iniziativa</button>
        </div>
      </div>`;
    })
    .join("");

  el.querySelectorAll("[data-si-archive]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.siArchive);
      const it = state.iniziativeSpeciali?.[idx];
      if (!it) return;

      const responses = Object.values(it.risposte || {});
      const summaryLines = responses.length
        ? "\n\nPartecipanti / adesioni raccolte (" + responses.length + "):\n" +
          responses.map((r) => `- ${r.nome || r.username || "Rider"}: ${r.opzione || ""}${r.extra ? " (" + r.extra + ")" : ""}`).join("\n")
        : "";

      state.eventi = Array.isArray(state.eventi) ? state.eventi : [];
      const fotoList = [];
      if (it.locandina) fotoList.push({ url: it.locandina, testo: it.titolo || "Iniziativa FGB" });

      state.eventi.unshift({
        id: "ev_from_init_" + Date.now(),
        titolo: it.titolo || "Iniziativa FGB",
        data: it.data || new Date().toISOString().slice(0, 10),
        luogo: it.puntoIncontro || it.luogo || "Campania",
        stato: "passato",
        inEvidenza: false,
        descrizione: (it.descrizione || "") + summaryLines,
        foto: fotoList,
        allegati: []
      });

      markDirty();
      renderEventsAdmin();
      showToast("Iniziativa copiata nell'Albo d'Oro: salva sul Cloud per pubblicarla.");
    });
  });

  el.querySelectorAll("[data-si-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.siSave);
      const it = state.iniziativeSpeciali?.[idx];
      if (!it) return;
      const card = btn.closest(".adm-item");
      if (card) {
        card.querySelectorAll("[data-si-f]").forEach((inp) => {
          it[inp.dataset.siF] = inp.value;
        });
        card.querySelectorAll("[data-si-chk]").forEach((chk) => {
          it[chk.dataset.siChk] = chk.checked;
        });
        const openSel = card.querySelector("[data-si-open]");
        if (openSel) it.aperto = openSel.value === "1";
        const optsInp = card.querySelector("[data-si-opts]");
        if (optsInp) {
          it.opzioni = optsInp.value.split(",").map((x) => x.trim()).filter(Boolean);
        }
        const fieldsInp = card.querySelector("[data-si-fields]");
        if (fieldsInp) {
          it.campiRichiesti = fieldsInp.value.split(",").map((x) => x.trim()).filter(Boolean);
        }
      }
      markDirty();
      renderSpecialInitiativesAdmin();
      showToast("Iniziativa salvata in bozza: clicca Salva Modifiche sul Cloud per pubblicare.");
    });
  });

  el.querySelectorAll("[data-si-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.iniziativeSpeciali[Number(inp.dataset.siI)][inp.dataset.siF] = inp.value;
      markDirty();
    });
  });

  el.querySelectorAll("[data-si-chk]").forEach((chk) => {
    chk.addEventListener("change", () => {
      state.iniziativeSpeciali[Number(chk.dataset.siI)][chk.dataset.siChk] = chk.checked;
      markDirty();
    });
  });

  el.querySelectorAll("[data-si-poster]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      state.iniziativeSpeciali[Number(inp.dataset.siPoster)].locandina = await compressImageFile(inp.files[0], 1400, 0.85);
      markDirty();
      renderSpecialInitiativesAdmin();
    });
  });

  el.querySelectorAll("[data-si-open]").forEach((sel) => {
    sel.addEventListener("change", () => {
      state.iniziativeSpeciali[Number(sel.dataset.siOpen)].aperto = sel.value === "1";
      markDirty();
    });
  });

  el.querySelectorAll("[data-si-opts]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.iniziativeSpeciali[Number(inp.dataset.siOpts)].opzioni = inp.value
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      markDirty();
    });
  });

  el.querySelectorAll("[data-si-fields]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.iniziativeSpeciali[Number(inp.dataset.siFields)].campiRichiesti = inp.value
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      markDirty();
    });
  });

  el.querySelectorAll("[data-si-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const it = state.iniziativeSpeciali[Number(btn.dataset.siCopy)];
      if (!it) return;
      const rows = Object.values(it.risposte || {});
      const lines = [
        `📋 *${it.titolo || "Iniziativa FGB"}* (${rows.length} iscritti)`,
        ...rows.map((r, idx) => {
          const extraTxt = Object.entries(r.dati || {})
            .map(([k, v]) => `${k}: ${v}`)
            .join(", ");
          return `${idx + 1}. *${r.nome || r.username}* (@${r.username}) → ${r.opzione}${extraTxt ? " | " + extraTxt : ""}`;
        })
      ];
      await copyTextToClipboard(lines.join("\n"), "Lista iscritti copiata per WhatsApp!");
    });
  });

  el.querySelectorAll("[data-si-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!confirm("Eliminare questa iniziativa e le relative adesioni?")) return;
      state.iniziativeSpeciali.splice(Number(btn.dataset.siDel), 1);
      markDirty();
      renderSpecialInitiativesAdmin();
    });
  });
}
