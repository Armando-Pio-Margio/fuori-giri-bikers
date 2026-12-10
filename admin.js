import { mirrorSafeStateToFirebase, readFirebaseMirrorState, readSupabaseBackupState, syncStateToSupabaseBackup, clearSupabaseSpilloverBuffer, readSpilloverRegistrationsFromFirebase, clearSpilloverRegistrationsOnFirebase, readGranularSpilloverQueue, clearGranularSpilloverQueue, applyGranularQueueToState } from "./firebase-sync.js?v=17";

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
  } catch (e) {
    // Se supera la quota localStorage non blocca mai l'app
  }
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
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.readAsDataURL(file);
  });
}

// Compressione automatica immagini per evitare blocchi Safari iOS, quota storage e timeout Cloudflare Worker
function compressImageFile(file, maxWidth = 1080, quality = 0.78) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(e.target.result);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Normalizza foto eventi nel formato { url, testo } mantenendo piena retrocompatibilità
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

  // Timbra lo stato corrente con timestamp univoco per garantire che vinca sempre la versione più aggiornata
  state._syncTs = Date.now();
  saveLocalDraft();

  // Prepara un payload compatto per la rete mobile: se ci sono foto Base64 pesanti (>350KB totali) le alleggerisce
  let cloudPayload = state;
  if (JSON.stringify(state).length > 350000) {
    cloudPayload = JSON.parse(JSON.stringify(state));
    if (Array.isArray(cloudPayload.eventi)) {
      cloudPayload.eventi.forEach((ev) => {
        if (Array.isArray(ev.foto)) {
          ev.foto = ev.foto.filter((f) => typeof f === "string" ? !f.startsWith("data:") : !String(f?.url || "").startsWith("data:"));
        }
        delete ev.allegati;
      });
    }
    if (Array.isArray(cloudPayload.storeProdotti)) {
      cloudPayload.storeProdotti.forEach((p) => {
        if (String(p?.foto || "").startsWith("data:")) p.foto = "";
      });
    }
  }

  window._fgbEngineDiag = { firebase: "avviato", supabase: "avviato" };

  const saveWorkerTask = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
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
      return { ok: false, statusLabel: e?.name === "AbortError" ? "Timeout 12s" : "Errore rete" };
    } finally {
      clearTimeout(timer);
    }
  };

  const saveFbTask = async () => {
    try {
      const ok = await withTimeout(mirrorSafeStateToFirebase(cloudPayload), 10000);
      return { ok: Boolean(ok) };
    } catch (e) {
      window._fgbEngineDiag.firebase = e?.message || "Timeout FB";
      return { ok: false };
    }
  };

  const saveSbTask = async () => {
    try {
      const ok = await withTimeout(syncStateToSupabaseBackup(cloudPayload), 10000);
      return { ok: Boolean(ok) };
    } catch (e) {
      window._fgbEngineDiag.supabase = e?.message || "Timeout SB";
      return { ok: false };
    }
  };

  // Esegue i 3 salvataggi in parallelo e in modo totalmente indipendente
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
    // Se il primario era pieno e ora ha accettato il rientro, pulisce il buffer temporaneo su Supabase e azzera la supplenza
    if (workerResult.ok) {
      state._spilloverPending = false;
      Promise.allSettled([
        mirrorSafeStateToFirebase(state),
        clearSupabaseSpilloverBuffer(),
        clearGranularSpilloverQueue()
      ]);
    } else if (!workerResult.ok) {
      // Il primario è pieno: marca lo stato come supplenza attiva così al rientro verrà riversato e poi pulito
      state._spilloverPending = true;
      Promise.allSettled([
        mirrorSafeStateToFirebase(state),
        syncStateToSupabaseBackup(state)
      ]);
    }

    clearSpilloverRegistrationsOnFirebase().catch(() => {});
    markSaved();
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
  const detailMsg = `Bozza locale salvata · Stato motori: CF=${workerResult.statusLabel || "NO"} | FB=${diag.firebase || "NO"} | SB=${diag.supabase || "NO"}`;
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
  const kmInput = document.getElementById("admKmCount");
  if (kmInput) {
    const statsWrapper = kmInput.closest(".adm-grid-3, .adm-grid-2, .card, section") || kmInput.parentElement;
    injectSectionSaveBar(statsWrapper, "secSaveBarStats", "Dati del Club");
  }

  injectSectionSaveBar(document.getElementById("adminEventsList"), "secSaveBarEventi", "Eventi");
  injectSectionSaveBar(document.getElementById("adminPollList"), "secSaveBarPoll", "Sondaggio Uscite");
  injectSectionSaveBar(document.getElementById("adminPhotographersList"), "secSaveBarPhoto", "Fotografi Weekend");
  injectSectionSaveBar(document.getElementById("adminPhotoSitesList"), "secSaveBarPhotoSites", "Siti Fotografi");
  injectSectionSaveBar(document.getElementById("adminNewsList"), "secSaveBarNews", "Notizie Motorsport");
  injectSectionSaveBar(document.getElementById("adminStoreList"), "secSaveBarStore", "Prodotti Store");
  injectSectionSaveBar(document.getElementById("adminMercatinoPending"), "secSaveBarMerc", "Mercatino");
  injectSectionSaveBar(document.getElementById("adminPartnersList"), "secSaveBarPartners", "Partner Ufficiali");
  injectSectionSaveBar(document.getElementById("approvedMembersAdmin"), "secSaveBarMembri", "Dati Piloti");

  // Spazio sufficiente in fondo su mobile per non far coprire l'ultimo blocco dalla barra fissa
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
    fb.textContent = "Verifica password sul Cloudflare Worker...";
    submitBtn.disabled = true;
  }

  try {
    const res = await fetch(`${window.FGB_CONFIG.workerUrl}/auth`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": secret
      },
      body: JSON.stringify({ role: "admin" })
    });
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

    const fetchAdminWorker = async () => {
      try {
        const r = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
          headers: { "X-Admin-Key": adminKey }
        });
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

    const wTs = Number(wState?._syncTs || 0);
    const fbTs = Number(fbState?._syncTs || 0);
    const sbTs = Number(sbState?._syncTs || 0);
    const bestCloud = [wState, fbState, sbState]
      .filter(Boolean)
      .sort((a, b) => Number(b._syncTs || 0) - Number(a._syncTs || 0))[0];

    if (bestCloud) {
      const mergedPending = Array.isArray(bestCloud.pendingMembers) ? [...bestCloud.pendingMembers] : [];
      if (Array.isArray(fbSpillReqs) && fbSpillReqs.length > 0) {
        for (const req of fbSpillReqs) {
          if (req && req.username && !mergedPending.some((p) => p.username === req.username) && !(bestCloud.membri && bestCloud.membri[req.username])) {
            mergedPending.push(req);
          }
        }
        hasUnsavedChanges = true;
      }
      state = {
        ...structuredClone(window.FGB_DEFAULT_STATE),
        ...(wState || {}),
        ...bestCloud,
        pendingMembers: mergedPending,
        membri: {
          ...(wState?.membri || {}),
          ...(fbState?.membri || {}),
          ...(sbState?.membri || {})
        }
      };
      if (Array.isArray(granQueue) && granQueue.length > 0) {
        const mergedGran = applyGranularQueueToState(state, granQueue);
        if (mergedGran) hasUnsavedChanges = true;
      }
      // Se almeno uno dei 3 motori era rimasto indietro, lo riallinea silenziosamente in background
      const maxTs = Number(bestCloud._syncTs || 0);
      if (maxTs > 0 && (wTs < maxTs || fbTs < maxTs || sbTs < maxTs)) {
        setTimeout(() => {
          saveSingleSection("Riallineamento Automatico", null, true);
        }, 800);
      }
    }

    // Normalizza eventuali foto eventi nel formato galleria { url, testo }
    if (Array.isArray(state.eventi)) {
      state.eventi.forEach((ev) => {
        ev.foto = normalizeEventPhotos(ev);
      });
    }

    // Ripristina eventuale bozza locale salvata prima di un ricaricamento pagina
    const localDraftRaw = localStorage.getItem(DRAFT_KEY);
    if (localDraftRaw) {
      try {
        const draftObj = JSON.parse(localDraftRaw);
        if (draftObj && typeof draftObj === "object") {
          state = { ...state, ...draftObj };
          if (Array.isArray(state.eventi)) {
            state.eventi.forEach((ev) => {
              ev.foto = normalizeEventPhotos(ev);
            });
          }
          hasUnsavedChanges = true;
        }
      } catch (e) {}
    }

    document.getElementById("adminLoginBox").classList.add("hidden");
    document.getElementById("adminDashboard").classList.remove("hidden");
    document.getElementById("admSaveBar").classList.remove("hidden");
    document.getElementById("btnAdminLogout").classList.remove("hidden");
    document.getElementById("admSessionLabel").textContent = "Direzione Gara · Sessione Attiva";

    if (hasUnsavedChanges) {
      const hint = document.getElementById("admDirtyHint");
      if (hint) {
        hint.textContent = "Bozza locale ripristinata · Premi Salva per inviare al Cloud";
        hint.style.color = "#ffbe2e";
      }
    } else {
      markSaved();
    }

    renderAdminAll();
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

// ==================== CHECKLIST COMPLETA ====================
function renderSmartChecklist() {
  const stats = state.clubStats || {};
  const incompleteEvents = (state.eventi || []).filter((e) => !e.descrizione || !(e.foto && e.foto.length));
  const incompletePartners = (state.partners || []).filter((p) => !p.settore || !p.scontoVip || !p.scontoFuorigiri);
  const maglia = (state.storeProdotti || []).find((p) => p.id === "prod_maglia_fgb");
  const pendingCount = Array.isArray(state.pendingMembers) ? state.pendingMembers.length : 0;
  const mercPendingCount = Array.isArray(state.mercatinoPending) ? state.mercatinoPending.length : 0;

  const checks = [
    {
      ok: Boolean(stats.annoFondazione && stats.eventiRaduni && stats.riderAttivi && stats.kmPercorsi),
      title: "Numeri Reali del Club",
      detail: "Anno fondazione, raduni, rider attivi e km percorsi nella vetrina.",
      tab: "tab-eventi"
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
            <span class="chk-status ${c.ok ? "done" : "missing"}">${c.ok ? "COMPLETO" : "DA COMPLETARE"}</span>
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
  const totalMem = Object.keys(state.membri || {}).length;
  const navMem = document.getElementById("navBadgeMembri");
  navMem.textContent = pendingMem > 0 ? `${totalMem} (+${pendingMem})` : `${totalMem}`;
  navMem.className = `adm-pill-count ${pendingMem > 0 ? "warn" : ""}`;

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
  renderSmartChecklist();
  updateSidebarBadges();
  renderMembersAdmin();
  renderStatsAdmin();
  renderEventsAdmin();
  renderFotografiAdmin();
  renderNewsAdmin();
  renderStoreAdmin();
  renderPartnersAdmin();
  ensureAllSectionSaveBars();
}

// ==================== 1. MEMBRI (APPROVAZIONE + MODIFICA TOTALE) ====================
function renderMembersAdmin() {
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
              <option value="Ospite">Livello: Ospite</option>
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
      state.membri[req.username] = {
        username: req.username,
        nome: req.nome || req.username,
        moto: req.moto || "",
        motoAnno: "",
        motoGomme: "",
        motoPressioni: "",
        kmAttuali: "",
        scadenzaAssicurazione: "",
        scadenzaRevisione: "",
        noteAdmin: "",
        livello: lvl,
        approved: true
      };
      state.pendingMembers.splice(idx, 1);
      markDirty();
      renderAdminAll();
    });
  });

  pendingEl.querySelectorAll("[data-reject-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.pendingMembers.splice(Number(btn.dataset.rejectIdx), 1);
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
                <span class="badge-tag" style="margin-left:6px;">${esc(m.livello || "Ospite")}</span>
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
                <label>Livello Accesso</label>
                <select data-m-field="livello" data-m-user="${esc(u)}">
                  <option value="Ospite" ${m.livello === "Ospite" ? "selected" : ""}>Ospite</option>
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
                <label>Note Direzione Gara / Ruolo</label>
                <input type="text" data-m-field="noteAdmin" data-m-user="${esc(u)}" value="${esc(m.noteAdmin || "")}" placeholder="es. Staff / Apripista" />
              </div>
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
          <button type="button" class="btn-danger-sm" data-ev-del="${i}">Elimina Evento</button>
        </div>
      </div>`;
    })
    .join("");

  list.querySelectorAll("[data-ev-f]").forEach((el) => {
    el.addEventListener("input", () => {
      state.eventi[Number(el.dataset.evI)][el.dataset.evF] = el.value;
      markDirty();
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
        const compressed = await compressImageFile(file, 1080, 0.78);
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
      state.storeProdotti[Number(inp.dataset.stPhoto)].foto = await compressImageFile(inp.files[0], 1000, 0.8);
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
    eventi: eligiblePastEvents,
    storeProdotti: offlineStore,
    partners: eligiblePartners.length ? eligiblePartners : (state.partners || []),
    regolamentoClub: [],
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

  // Ripristina sessione attiva anche se Safari mobile ricarica la scheda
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

  // Pulsante Sync Automatico Immediato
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
          }
          alert(`Sincronizzazione completata! Trovate ${data.newsCount} notizie e ${data.photographersCount} postazioni fotografi.`);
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
  }

  // Salvataggio totale sul Cloud + Sync Firebase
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
