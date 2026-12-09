/* ==========================================================================
   FUORI GIRI BIKERS — MASTER ADMIN PORTAL ENGINE (v22.0 - WORKER API + SETUP WIZARD)
   ========================================================================== */

const ADMIN_STORAGE_KEY = "fgb_cloud_live_v14";
const ADMIN_SESSION_KEY_STORAGE = "fgb_admin_key";

let ADMIN_STATE = null;
let ADMIN_SESSION_KEY = sessionStorage.getItem(ADMIN_SESSION_KEY_STORAGE) || "";
let WIZARD_COLLAPSED = false;

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getWorkerUrl() {
  const cfg = window.FGB_API_CONFIG || window.FGB_FIREBASE_CONFIG;
  const raw = cfg && (cfg.workerUrl || cfg.databaseURL);
  if (!raw) return null;
  if (raw.includes(".workers.dev")) return raw.replace(/\/$/, "");
  return null;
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
      mercatinoInteractions: [],
      setupWizardDismissed: false,
      setupWizardManualDone: {}
    };
  }
  return {
    ...base,
    ...saved,
    appConfig: {
      ...base.appConfig,
      ...(saved.appConfig || {}),
      sezioniVisibili: {
        ...base.appConfig.sezioniVisibili,
        ...((saved.appConfig && saved.appConfig.sezioniVisibili) || {})
      },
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
    mercatinoInteractions: saved.mercatinoInteractions || [],
    setupWizardDismissed: Boolean(saved.setupWizardDismissed),
    setupWizardManualDone: saved.setupWizardManualDone || {}
  };
}

function loadAdminStateLocal() {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (raw) return mergeWithBase(JSON.parse(raw));
  } catch (e) {}
  return mergeWithBase(null);
}

function updateCloudStatusBadge(ok, customMsg) {
  const el = document.getElementById("cloudStatusText");
  if (!el) return;
  if (customMsg) {
    el.textContent = customMsg;
    return;
  }
  const url = getWorkerUrl();
  el.textContent = ok
    ? `Connesso al Worker Cloudflare (${url}) · Dati sincronizzati`
    : "Modalità locale attiva (verifica connessione Worker)";
}

async function loadAdminFromCloud() {
  const base = getWorkerUrl();
  if (!base || !ADMIN_SESSION_KEY) return;
  try {
    const res = await fetch(base + "/state?t=" + Date.now(), {
      headers: { "X-Admin-Key": ADMIN_SESSION_KEY },
      cache: "no-store"
    });
    if (res.ok) {
      const remote = await res.json();
      if (remote && !remote.empty && typeof remote === "object") {
        ADMIN_STATE = mergeWithBase(remote);
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(ADMIN_STATE));
      }
      updateCloudStatusBadge(true);
    }
  } catch (e) {
    updateCloudStatusBadge(false);
  }
}

async function saveAdminState(showAlertOnFail = true) {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(ADMIN_STATE));
  const base = getWorkerUrl();
  if (!base || !ADMIN_SESSION_KEY) return false;
  try {
    const res = await fetch(base + "/state", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": ADMIN_SESSION_KEY
      },
      body: JSON.stringify(ADMIN_STATE)
    });
    if (!res.ok) {
      if (showAlertOnFail) alert("Sessione Admin non valida o scaduta. Ricarica la pagina e riaccedi.");
      return false;
    }
    updateCloudStatusBadge(true);
    return true;
  } catch (e) {
    if (showAlertOnFail) alert("Errore di salvataggio sul cloud Cloudflare.");
    return false;
  }
}

async function pushStateToCloudManual() {
  const ok = await saveAdminState(true);
  if (ok) alert("Tutto lo stato è stato sincronizzato sul cloud Cloudflare!");
}

function showDashboardUI() {
  const loginSec = document.getElementById("adminLoginSection");
  const dashSec = document.getElementById("adminDashboardSection");
  const outBtn = document.getElementById("adminLogoutBtn");
  if (loginSec) loginSec.style.display = "none";
  if (dashSec) dashSec.style.display = "block";
  if (outBtn) outBtn.style.display = "inline-block";
}

function openAdminPage(pageId, btnEl) {
  document.querySelectorAll(".adm-panel-page").forEach((p) => {
    p.classList.toggle("active", p.id === "admPage-" + pageId);
  });
  document.querySelectorAll(".adm-tab-btn").forEach((b) => b.classList.remove("active"));
  const targetBtn = btnEl || document.getElementById("tabBtn-" + pageId);
  if (targetBtn) targetBtn.classList.add("active");
}

function readImageFile(inputEl, callback) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) {
    callback("");
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => callback(e.target.result || "");
  reader.onerror = () => callback("");
  reader.readAsDataURL(file);
}

async function doAdminLogin() {
  const input = document.getElementById("admPassInput");
  const pass = (input ? input.value : "").trim();
  const base = getWorkerUrl();

  if (!base) {
    alert("URL del Worker non configurato in dati.js.");
    return;
  }
  if (!pass) {
    alert("Inserisci la password Direzione Gara.");
    return;
  }

  try {
    const res = await fetch(base + "/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": pass
      },
      body: JSON.stringify({ role: "admin" })
    });

    if (!res.ok) {
      alert("Password Direzione Gara errata.");
      return;
    }

    ADMIN_SESSION_KEY = pass;
    sessionStorage.setItem(ADMIN_SESSION_KEY_STORAGE, pass);
    await loadAdminFromCloud();
    showDashboardUI();
    renderAdminAll();
  } catch (e) {
    alert("Impossibile raggiungere il Worker Cloudflare. Controlla la connessione.");
  }
}

function adminLogout() {
  ADMIN_SESSION_KEY = "";
  sessionStorage.removeItem(ADMIN_SESSION_KEY_STORAGE);
  location.reload();
}

/* ==========================================================================
   SEZIONE PROVVISORIA: SETUP GUIDATO PASSO PASSO
   ========================================================================== */

function getWizardStepsDefinition() {
  const manual = ADMIN_STATE.setupWizardManualDone || {};
  const membersCount = Object.keys(ADMIN_STATE.membri || {}).length;
  const sponsorsCount = (ADMIN_STATE.sponsor || []).length;
  const pollsCount = (ADMIN_STATE.meteDomenicaDefault || []).length;
  const pastCount = (ADMIN_STATE.eventiPassati || []).length;
  const futureCount = (ADMIN_STATE.eventiFuturi || []).length;
  const galleryCount = (ADMIN_STATE.galleryMomenti || []).length;
  const photoCount = (ADMIN_STATE.fotografiVerificati || []).length;
  const mktCount = (ADMIN_STATE.mercatinoApprovati || []).length;
  const merchCount = (ADMIN_STATE.merchandising || []).length;
  const regCount = (ADMIN_STATE.regolamento || []).length;
  const newsCount = (ADMIN_STATE.notizieMotorsport || []).length;

  return [
    {
      id: "home",
      title: "Identità Club, Contatti & Testi Home",
      desc: "Controlla numero WhatsApp Staff, link Instagram, puntello base e KPI del club.",
      statusText: `WA: ${ADMIN_STATE.whatsappNumero || "—"} · Ritrovo: ${ADMIN_STATE.appConfig.ritrovoBase || "—"}`,
      done: Boolean(manual.home || (ADMIN_STATE.whatsappNumero && ADMIN_STATE.instagramUrl && ADMIN_STATE.appConfig.heroSubtitle)),
      tab: "homeapp",
      cardId: "cardHomeConfig",
      focusId: "cfgHeroKicker"
    },
    {
      id: "membri",
      title: "Squadra Membri, Password & Tessere FGB",
      desc: "Inserisci tutti i piloti ufficiali, password, moto, setup e grado (Maglia o Fuorigiri 6+).",
      statusText: `${membersCount} membri attivi registrati`,
      done: Boolean(manual.membri || membersCount >= 2),
      tab: "membri",
      cardId: "cardMemberEditor",
      focusId: "mNome"
    },
    {
      id: "partner",
      title: "Partner & Sponsor Convenzionati",
      desc: "Aggiungi officine, ricambi, selleria con loghi, foto e doppi sconti Maglia vs 6+.",
      statusText: `${sponsorsCount} partner inseriti`,
      done: Boolean(manual.partner || sponsorsCount >= 1),
      tab: "partner",
      cardId: "cardPartnerEditor",
      focusId: "newSpNome"
    },
    {
      id: "sondaggi",
      title: "Sondaggio Meta Domenica & Programma Settimana",
      desc: "Imposta orari di Venerdì/Sabato/Domenica e le mete votabili con link Maps.",
      statusText: `${pollsCount} mete sondaggio · ${futureCount} eventi futuri`,
      done: Boolean(manual.sondaggi || pollsCount >= 2),
      tab: "eventi",
      cardId: "cardPollsAdmin",
      focusId: "newPollName"
    },
    {
      id: "eventi_passati",
      title: "Albo d'Oro Uscite & Eventi Passati",
      desc: "Inserisci i raduni e le uscite storiche del club con foto e racconto della giornata.",
      statusText: `${pastCount} eventi nell'Albo d'Oro`,
      done: Boolean(manual.eventi_passati || pastCount >= 1),
      tab: "eventi",
      cardId: "cardPastEventsAdmin",
      focusId: "pastTitolo"
    },
    {
      id: "media_gallery",
      title: "Gallery Momenti, Fotografi & Paddock News",
      desc: "Carica gli scatti migliori nella Gallery, i fotografi verificati e le prime notizie.",
      statusText: `${galleryCount} foto gallery · ${photoCount} fotografi · ${newsCount} news`,
      done: Boolean(manual.media_gallery || galleryCount >= 1),
      tab: "media",
      cardId: "cardNewsAdmin",
      focusId: "newsTitolo"
    },
    {
      id: "mercatino_store",
      title: "Mercatino Bikers & Merchandising Ufficiale",
      desc: "Pubblica i primi annunci verificati (moto/ricambi) e le T-Shirt/gadget ufficiali.",
      statusText: `${mktCount} annunci mercatino · ${merchCount} articoli store`,
      done: Boolean(manual.mercatino_store || merchCount >= 1),
      tab: "partner",
      cardId: "cardMerchAdmin",
      focusId: "newMerchNome"
    },
    {
      id: "regolamento",
      title: "Codice & Regolamento + Segnali in Marcia",
      desc: "Verifica gli articoli del regolamento F.G.B. e i segnali di sicurezza del gruppo.",
      statusText: `${regCount} sezioni regolamento · ${(ADMIN_STATE.segnaliGruppo || []).length} segnali`,
      done: Boolean(manual.regolamento || regCount >= 1),
      tab: "regole",
      cardId: "cardRegoleAdmin",
      focusId: "regTitolo"
    }
  ];
}

function renderSetupWizard() {
  const mount = document.getElementById("setupWizardMount");
  if (!mount) return;

  if (ADMIN_STATE.setupWizardDismissed) {
    mount.innerHTML = "";
    return;
  }

  const steps = getWizardStepsDefinition();
  const doneCount = steps.filter((s) => s.done).length;
  const total = steps.length;
  const pct = Math.round((doneCount / total) * 100);

  mount.innerHTML = `
    <div class="wizard-box">
      <div class="row-between">
        <div>
          <span class="pill-tag gold" style="margin-bottom:4px;">MODULO PROVVISORIO DI CONFIGURAZIONE</span>
          <div class="item-title" style="color:#fff; font-size:1.02rem; margin-top:4px;">Setup Guidato Lancio App F.G.B.</div>
        </div>
        <button class="adm-btn-sm" onclick="toggleWizardCollapse()">${WIZARD_COLLAPSED ? "Espandi" : "Riduci"}</button>
      </div>

      <p class="item-desc" style="margin:6px 0 4px;">
        Completa questi <strong>${total} passaggi</strong> per popolare l'app membri prima di crittografare e pubblicare. Quando hai finito tutto, puoi chiudere questo riquadro definitivamente.
      </p>

      <div class="row-between" style="font-size:0.75rem; font-weight:800; color:var(--gp-cyan);">
        <span>Avanzamento Configurazione</span>
        <span class="num">${doneCount} / ${total} Step Completati (${pct}%)</span>
      </div>
      <div class="wizard-progress-track">
        <div class="wizard-progress-fill" style="width:${pct}%;"></div>
      </div>

      ${WIZARD_COLLAPSED ? "" : `
        <div>
          ${steps.map((st, idx) => `
            <div class="wizard-step-row ${st.done ? "done" : ""}">
              <div style="display:flex; align-items:flex-start; gap:10px; flex:1; min-width:220px;">
                <span class="wizard-step-num">${st.done ? "✓" : (idx + 1)}</span>
                <div>
                  <div style="font-size:0.84rem; font-weight:900; color:#fff;">${esc(st.title)}</div>
                  <div style="font-size:0.73rem; color:var(--muted); margin-top:2px;">${esc(st.desc)}</div>
                  <div style="font-size:0.7rem; color:${st.done ? "#69f0ae" : "var(--gp-cyan)"}; font-weight:800; margin-top:3px;">${esc(st.statusText)}</div>
                </div>
              </div>
              <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
                <button class="adm-btn-sm" onclick="toggleWizardStepManual('${esc(st.id)}')">${st.done ? "Riapri" : "Segna Fatto"}</button>
                <button class="btn-plasma" style="padding:6px 11px; font-size:0.73rem;" onclick="goToWizardStep('${esc(st.tab)}', '${esc(st.cardId)}', '${esc(st.focusId)}')">Compila →</button>
              </div>
            </div>
          `).join("")}
        </div>

        <div style="margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.1); display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <span style="font-size:0.72rem; color:var(--muted);">Hai finito di inserire tutti i dati?</span>
          <button class="adm-btn-sm adm-btn-ok" style="padding:8px 13px;" onclick="dismissSetupWizardForever()">✓ Ho Finito · Nascondi Setup Guidato</button>
        </div>
      `}
    </div>
  `;
}

function toggleWizardCollapse() {
  WIZARD_COLLAPSED = !WIZARD_COLLAPSED;
  renderSetupWizard();
}

function goToWizardStep(tabId, cardId, focusId) {
  openAdminPage(tabId);
  setTimeout(() => {
    const card = cardId ? document.getElementById(cardId) : null;
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
      card.classList.remove("jump-highlight");
      void card.offsetWidth;
      card.classList.add("jump-highlight");
    }
    const inp = focusId ? document.getElementById(focusId) : null;
    if (inp) {
      setTimeout(() => inp.focus(), 350);
    }
  }, 50);
}

async function toggleWizardStepManual(stepId) {
  if (!ADMIN_STATE.setupWizardManualDone) ADMIN_STATE.setupWizardManualDone = {};
  ADMIN_STATE.setupWizardManualDone[stepId] = !ADMIN_STATE.setupWizardManualDone[stepId];
  await saveAdminState(false);
  renderSetupWizard();
}

async function dismissSetupWizardForever() {
  if (!confirm("Nascondere definitivamente il Setup Guidato? (Potrai comunque riaprirlo dalla scheda '6. Regole & Sistema' se ti servisse.)")) return;
  ADMIN_STATE.setupWizardDismissed = true;
  await saveAdminState(true);
  renderSetupWizard();
}

async function reopenSetupWizard() {
  ADMIN_STATE.setupWizardDismissed = false;
  WIZARD_COLLAPSED = false;
  await saveAdminState(true);
  renderSetupWizard();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ==========================================================================
   PAGINA 1: HOME, PIT BOARD, CONTATTI, KPI & VISIBILITÀ SEZIONI
   ========================================================================== */

function renderHomeAndAppAdmin() {
  const pb = ADMIN_STATE.pitBoard || { attivo: false, titolo: "", messaggio: "" };
  document.getElementById("pitActiveChk").checked = Boolean(pb.attivo);
  document.getElementById("pitTitleInput").value = pb.titolo || "";
  document.getElementById("pitMsgInput").value = pb.messaggio || "";

  const cfg = ADMIN_STATE.appConfig;
  const sc = cfg.clubShowcase;
  document.getElementById("cfgHeroKicker").value = cfg.heroKicker || "";
  document.getElementById("cfgHeroTitle").value = cfg.heroTitlePrefix || "";
  document.getElementById("cfgHeroSub").value = cfg.heroSubtitle || "";
  document.getElementById("cfgRitrovoBase").value = cfg.ritrovoBase || "";
  document.getElementById("cfgWaNum").value = ADMIN_STATE.whatsappNumero || "";
  document.getElementById("cfgIgUrl").value = ADMIN_STATE.instagramUrl || "";

  document.getElementById("cfgKpiAnni").value = sc.kpiAnni || "";
  document.getElementById("cfgKpiAnniSub").value = sc.kpiAnniSub || "";
  document.getElementById("cfgKpiUscite").value = sc.kpiUsciteTotali || "";
  document.getElementById("cfgKpiUsciteSub").value = sc.kpiUsciteSub || "";
  document.getElementById("cfgScBadge").value = sc.badge || "";
  document.getElementById("cfgScTitolo").value = sc.titolo || "";
  document.getElementById("cfgScDesc").value = sc.descrizione || "";
  document.getElementById("cfgScPunti").value = (sc.puntiForza || []).join("\n");

  document.getElementById("cfgMercatinoAttivo").checked = cfg.mercatinoAttivo !== false;

  const vis = cfg.sezioniVisibili || {};
  const visMount = document.getElementById("sezioniVisibiliMount");
  if (visMount) {
    const defs = [
      ["home", "1 · Home / Pit Lane"],
      ["regolamento", "2 · Squadra & Regolamento"],
      ["cruscotto", "3 · Passaporto & Il Mio Box"],
      ["sponsor", "4 · Partner, Mercatino & Store"],
      ["eventi", "5 · Sondaggi & Roadbook"],
      ["fuorigiri", "6+ · Modalità FUORIGIRI 6+"]
    ];
    visMount.innerHTML = defs.map(([k, lbl]) => `
      <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; padding:4px 0; cursor:pointer;">
        <input type="checkbox" id="visSec-${k}" ${vis[k] !== false ? "checked" : ""} />
        <span>${esc(lbl)}</span>
      </label>
    `).join("");
  }
}

async function savePitBoard() {
  ADMIN_STATE.pitBoard = {
    attivo: Boolean(document.getElementById("pitActiveChk").checked),
    titolo: document.getElementById("pitTitleInput").value.trim(),
    messaggio: document.getElementById("pitMsgInput").value.trim()
  };
  const ok = await saveAdminState(true);
  if (ok) alert("Pit Board salvata sul cloud!");
}

async function saveHomeAndConfig() {
  const cfg = ADMIN_STATE.appConfig;
  cfg.heroKicker = document.getElementById("cfgHeroKicker").value.trim();
  cfg.heroTitlePrefix = document.getElementById("cfgHeroTitle").value.trim();
  cfg.heroSubtitle = document.getElementById("cfgHeroSub").value.trim();
  cfg.ritrovoBase = document.getElementById("cfgRitrovoBase").value.trim();
  ADMIN_STATE.whatsappNumero = document.getElementById("cfgWaNum").value.replace(/\D/g, "");
  ADMIN_STATE.instagramUrl = document.getElementById("cfgIgUrl").value.trim();

  cfg.clubShowcase.kpiAnni = document.getElementById("cfgKpiAnni").value.trim();
  cfg.clubShowcase.kpiAnniSub = document.getElementById("cfgKpiAnniSub").value.trim();
  cfg.clubShowcase.kpiUsciteTotali = document.getElementById("cfgKpiUscite").value.trim();
  cfg.clubShowcase.kpiUsciteSub = document.getElementById("cfgKpiUsciteSub").value.trim();
  cfg.clubShowcase.badge = document.getElementById("cfgScBadge").value.trim();
  cfg.clubShowcase.titolo = document.getElementById("cfgScTitolo").value.trim();
  cfg.clubShowcase.descrizione = document.getElementById("cfgScDesc").value.trim();
  cfg.clubShowcase.puntiForza = document.getElementById("cfgScPunti").value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!ADMIN_STATE.setupWizardManualDone) ADMIN_STATE.setupWizardManualDone = {};
  ADMIN_STATE.setupWizardManualDone.home = true;

  const ok = await saveAdminState(true);
  renderSetupWizard();
  if (ok) alert("Testi Home, KPI e Vetrina salvati sul cloud per membri e ospiti!");
}

async function saveVisibilitySettings() {
  const cfg = ADMIN_STATE.appConfig;
  cfg.mercatinoAttivo = Boolean(document.getElementById("cfgMercatinoAttivo").checked);
  cfg.sezioniVisibili = cfg.sezioniVisibili || {};
  ["home", "regolamento", "cruscotto", "sponsor", "eventi", "fuorigiri"].forEach((k) => {
    const el = document.getElementById("visSec-" + k);
    if (el) cfg.sezioniVisibili[k] = Boolean(el.checked);
  });
  const ok = await saveAdminState(true);
  if (ok) alert("Visibilità sezioni aggiornata!");
}

/* ==========================================================================
   PAGINA 2: MEMBRI, RICHIESTE & MODIFICA COMPLETA PILOTI
   ========================================================================== */

function renderMembersAdmin() {
  const pendList = ADMIN_STATE.pendingMembers || [];
  const pendBadge = document.getElementById("pendingMembersBadge");
  if (pendBadge) pendBadge.textContent = String(pendList.length);

  const pendMount = document.getElementById("pendingMembersMount");
  if (pendMount) {
    pendMount.innerHTML = pendList.length ? pendList.map((req, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(req.nome)}</strong> <span style="font-size:0.74rem; color:var(--muted);">(@${esc(req.username)})</span>
            <div style="font-size:0.72rem; color:var(--muted);">Richiesta del ${esc(req.date || "")}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="approveMemberReq(${idx})">Approva</button>
            <button class="adm-btn-sm adm-btn-del" onclick="rejectMemberReq(${idx})">Rifiuta</button>
          </div>
        </div>
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessuna richiesta in attesa.</div>`;
  }

  const entries = Object.entries(ADMIN_STATE.membri || {});
  const actBadge = document.getElementById("activeMembersCountBadge");
  if (actBadge) actBadge.textContent = String(entries.length);

  const actMount = document.getElementById("activeMembersMount");
  if (actMount) {
    actMount.innerHTML = entries.map(([uname, m]) => {
      const isGreen = m.spyLevel === "green";
      return `
        <div class="adm-sub-card">
          <div class="row-between">
            <div>
              <strong>${esc(m.nome)}</strong> <span style="font-size:0.74rem; color:var(--muted);">(@${esc(uname)} · ${esc(m.numeroTessera || "")})</span>
              <div style="font-size:0.74rem; color:var(--gp-cyan);">${esc(m.moto || "Moto non inserita")} ${m.motoAnno ? `(${esc(m.motoAnno)})` : ""}</div>
              <div style="font-size:0.7rem; color:var(--muted);">Medaglie: ${(m.medaglie || []).join(", ") || "Nessuna"}</div>
            </div>
            <span class="pill-tag ${isGreen ? "green" : "gold"}">${isGreen ? "FUORIGIRI 6+" : "Rider Maglia"}</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
            <button class="adm-btn-sm" onclick="fillMemberFormForEdit('${esc(uname)}')">Modifica Scheda</button>
            <button class="adm-btn-sm adm-btn-ok" onclick="toggleMemberLevelAdmin('${esc(uname)}')">Cambia Grado</button>
            <button class="adm-btn-sm adm-btn-del" onclick="removeMemberAdmin('${esc(uname)}')">Rimuovi</button>
          </div>
        </div>
      `;
    }).join("");
  }
}

function fillMemberFormForEdit(uname) {
  const m = ADMIN_STATE.membri[uname];
  if (!m) return;
  document.getElementById("mNome").value = m.nome || "";
  document.getElementById("mUsername").value = uname;
  document.getElementById("mPassword").value = "";
  document.getElementById("mTessera").value = m.numeroTessera || "";
  document.getElementById("mSpyLevel").value = m.spyLevel || "yellow";
  document.getElementById("mMoto").value = m.moto || "";
  document.getElementById("mMotoAnno").value = m.motoAnno || "";
  document.getElementById("mMotoScarico").value = m.motoScarico || "";
  document.getElementById("mMotoGomme").value = m.motoGomme || "";
  document.getElementById("mMotoMod").value = m.motoMod || "";
  document.getElementById("mBio").value = m.bio || "";
  document.getElementById("mMedaglie").value = (m.medaglie || []).join(", ");
  document.getElementById("mNome").scrollIntoView({ behavior: "smooth" });
}

async function saveMemberFullAdmin() {
  const nome = document.getElementById("mNome").value.trim();
  const username = document.getElementById("mUsername").value.trim().toLowerCase();
  const password = document.getElementById("mPassword").value.trim();
  const tessera = document.getElementById("mTessera").value.trim();
  const spyLevel = document.getElementById("mSpyLevel").value;
  const moto = document.getElementById("mMoto").value.trim();
  const motoAnno = document.getElementById("mMotoAnno").value.trim();
  const motoScarico = document.getElementById("mMotoScarico").value.trim();
  const motoGomme = document.getElementById("mMotoGomme").value.trim();
  const motoMod = document.getElementById("mMotoMod").value.trim();
  const bio = document.getElementById("mBio").value.trim();
  const medaglie = document.getElementById("mMedaglie").value.split(",").map((s) => s.trim()).filter(Boolean);

  if (!nome || !username) {
    alert("Inserisci almeno Nome e Username.");
    return;
  }

  const existing = ADMIN_STATE.membri[username] || {};
  readImageFile(document.getElementById("mFotoFile"), async (fotoDataUrl) => {
    ADMIN_STATE.membri[username] = {
      ...existing,
      nome,
      nickname: existing.nickname || nome.split(" ")[0],
      password: password || existing.password || "fgb2026",
      numeroTessera: tessera || existing.numeroTessera || ("FGB-" + String(Math.floor(100 + Math.random() * 899))),
      scadenzaPassaporto: existing.scadenzaPassaporto || "2028-12-31",
      spyLevel,
      moto,
      motoAnno,
      motoScarico,
      motoGomme,
      motoMod,
      bio,
      medaglie: medaglie.length ? medaglie : (existing.medaglie || []),
      fotoMagliaUrl: fotoDataUrl || existing.fotoMagliaUrl || ""
    };
    const ok = await saveAdminState(true);
    renderMembersAdmin();
    renderSetupWizard();
    ["mNome", "mUsername", "mPassword", "mTessera", "mMoto", "mMotoAnno", "mMotoScarico", "mMotoGomme", "mMotoMod", "mBio", "mMedaglie"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("mFotoFile").value = "";
    if (ok) alert(`Scheda membro @${username} salvata sul cloud!`);
  });
}

async function approveMemberReq(idx) {
  const req = (ADMIN_STATE.pendingMembers || [])[idx];
  if (!req) return;
  const u = String(req.username || "").trim().toLowerCase();
  ADMIN_STATE.membri[u] = {
    nome: req.nome,
    nickname: req.nome.split(" ")[0],
    password: req.password,
    numeroTessera: "FGB-" + String(Math.floor(100 + Math.random() * 899)),
    scadenzaPassaporto: "2028-12-31",
    spyLevel: "yellow",
    moto: "",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Membro ufficiale Fuori Giri Bikers",
    medaglie: ["Membro Ufficiale"],
    fotoMagliaUrl: ""
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  await saveAdminState(true);
  renderMembersAdmin();
  renderSetupWizard();
}

async function rejectMemberReq(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  await saveAdminState(true);
  renderMembersAdmin();
}

async function toggleMemberLevelAdmin(uname) {
  const m = ADMIN_STATE.membri[uname];
  if (!m) return;
  m.spyLevel = m.spyLevel === "green" ? "yellow" : "green";
  await saveAdminState(true);
  renderMembersAdmin();
}

async function removeMemberAdmin(uname) {
  if (!confirm(`Rimuovere @${uname} dall'elenco membri?`)) return;
  delete ADMIN_STATE.membri[uname];
  await saveAdminState(true);
  renderMembersAdmin();
  renderSetupWizard();
}

/* ==========================================================================
   PAGINA 3: PARTNER, MERCATINO & STORE MERCHANDISING
   ========================================================================== */

function renderPartnerMercatinoStoreAdmin() {
  const spMount = document.getElementById("sponsorsListAdminMount");
  if (spMount) {
    spMount.innerHTML = (ADMIN_STATE.sponsor || []).map((sp, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(sp.nome)}</strong> <span style="font-size:0.74rem; color:var(--gp-cyan);">(${esc(sp.categoria)})</span>
            <div style="font-size:0.72rem; color:var(--muted);">Maglia: ${esc(sp.scontoGiallo)} · 6+: ${esc(sp.scontoVerde)}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteSponsorAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const pend = ADMIN_STATE.mercatinoPending || [];
  const badge = document.getElementById("mktPendingBadge");
  if (badge) badge.textContent = `${pend.length} in attesa`;

  const pendMount = document.getElementById("mktPendingMount");
  if (pendMount) {
    pendMount.innerHTML = pend.length ? pend.map((it, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(it.titolo)}</strong> · <span style="color:#ffd000; font-weight:800;">${esc(it.prezzo)}</span>
            <div style="font-size:0.72rem; color:var(--muted);">${esc(it.categoria)} · Venditore: ${esc(it.venditore)} (WA: ${esc(it.contattoWa)})</div>
            <div style="font-size:0.74rem; color:var(--text); margin-top:2px;">${esc(it.descrizione)}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="approveMktAdmin(${idx})">Approva</button>
            <button class="adm-btn-sm adm-btn-del" onclick="rejectMktAdmin(${idx})">Scarta</button>
          </div>
        </div>
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessun annuncio in attesa.</div>`;
  }

  const app = ADMIN_STATE.mercatinoApprovati || [];
  const appMount = document.getElementById("mktApprovedMount");
  if (appMount) {
    appMount.innerHTML = app.length ? app.map((it, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(it.titolo)}</strong> · <span style="color:#00e676; font-weight:800;">${esc(it.prezzo)}</span>
            <div style="font-size:0.72rem; color:var(--muted);">${esc(it.categoria)} · ${esc(it.venditore)}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteMktApprovedAdmin(${idx})">Rimuovi</button>
        </div>
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessun annuncio pubblicato.</div>`;
  }

  const logs = ADMIN_STATE.mercatinoInteractions || [];
  const logMount = document.getElementById("mktInteractionsMount");
  if (logMount) {
    logMount.innerHTML = logs.length ? logs.map((l) => `
      <div class="adm-sub-card">
        <div style="font-size:0.76rem; color:var(--text);">
          <strong>${esc(l.interessato)}</strong> ha contattato per <strong>${esc(l.itemTitolo)}</strong> (${esc(l.venditore)}) · <span style="color:var(--muted);">${esc(l.timestamp)}</span>
        </div>
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessuna interazione registrata finora.</div>`;
  }

  const merchMount = document.getElementById("merchAdminMount");
  if (merchMount) {
    merchMount.innerHTML = (ADMIN_STATE.merchandising || []).map((it, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(it.nome)}</strong> · <span style="color:#ffd000; font-weight:800;">${esc(it.prezzo)}</span>
            <div style="font-size:0.72rem; color:var(--muted);">Taglie: ${(it.taglie || []).join(", ")}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteMerchAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

async function addSponsorAdmin() {
  const nome = document.getElementById("newSpNome").value.trim();
  const categoria = document.getElementById("newSpCat").value.trim() || "Partner Ufficiale";
  const descrizione = document.getElementById("newSpDesc").value.trim() || "Convenzione attiva per i soci F.G.B.";
  const scontoGiallo = document.getElementById("newSpGiallo").value.trim() || "Sconto dedicato Rider Maglia";
  const scontoVerde = document.getElementById("newSpVerde").value.trim() || "Sconto massimo Status FUORIGIRI 6+";
  const link = document.getElementById("newSpLink").value.trim();

  if (!nome) {
    alert("Inserisci almeno il nome del Partner.");
    return;
  }

  readImageFile(document.getElementById("newSpLogoFile"), (logoUrl) => {
    readImageFile(document.getElementById("newSpFotoFile"), async (fotoUrl) => {
      ADMIN_STATE.sponsor.push({ nome, categoria, descrizione, scontoGiallo, scontoVerde, link, logoUrl, fotoUrl });
      await saveAdminState(true);
      renderPartnerMercatinoStoreAdmin();
      renderSetupWizard();
      ["newSpNome", "newSpCat", "newSpDesc", "newSpGiallo", "newSpVerde", "newSpLink"].forEach((id) => {
        document.getElementById(id).value = "";
      });
      document.getElementById("newSpLogoFile").value = "";
      document.getElementById("newSpFotoFile").value = "";
      alert("Partner aggiunto sul cloud!");
    });
  });
}

async function deleteSponsorAdmin(idx) {
  ADMIN_STATE.sponsor.splice(idx, 1);
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
  renderSetupWizard();
}

async function approveMktAdmin(idx) {
  const item = (ADMIN_STATE.mercatinoPending || [])[idx];
  if (!item) return;
  item.approvato = true;
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
  renderSetupWizard();
}

async function rejectMktAdmin(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
}

async function deleteMktApprovedAdmin(idx) {
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
  renderSetupWizard();
}

async function addMerchAdmin() {
  const nome = document.getElementById("newMerchNome").value.trim();
  const prezzo = document.getElementById("newMerchPrezzo").value.trim();
  const descrizione = document.getElementById("newMerchDesc").value.trim();
  const taglie = document.getElementById("newMerchTaglie").value.split(",").map((t) => t.trim()).filter(Boolean);
  if (!nome || !prezzo) {
    alert("Inserisci Nome e Prezzo dell'articolo.");
    return;
  }
  ADMIN_STATE.merchandising.push({
    nome,
    prezzo,
    descrizione: descrizione || "Merchandising Ufficiale Fuori Giri Bikers",
    taglie: taglie.length ? taglie : ["S", "M", "L", "XL"]
  });
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
  renderSetupWizard();
  ["newMerchNome", "newMerchPrezzo", "newMerchDesc", "newMerchTaglie"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

async function deleteMerchAdmin(idx) {
  ADMIN_STATE.merchandising.splice(idx, 1);
  await saveAdminState(true);
  renderPartnerMercatinoStoreAdmin();
  renderSetupWizard();
}

/* ==========================================================================
   PAGINA 4: PROGRAMMA SETTIMANALE, SONDAGGI, ROADBOOK & ALBO D'ORO
   ========================================================================== */

function renderEventsAndPollsAdmin() {
  const wCfg = ADMIN_STATE.eventiSettimanaliConfig;
  document.getElementById("wkSettimana").value = wCfg.settimana || "";
  document.getElementById("wkVenTitolo").value = wCfg.venerdi.titolo || "";
  document.getElementById("wkVenOra").value = wCfg.venerdi.orario || "";
  document.getElementById("wkSabTitolo").value = wCfg.sabato.titolo || "";
  document.getElementById("wkSabOra").value = wCfg.sabato.orario || "";
  document.getElementById("wkDomOra").value = wCfg.domenicaDefaultOra || "";

  const pollsMount = document.getElementById("pollsAdminMount");
  if (pollsMount) {
    const votes = ADMIN_STATE.votiDomenica || {};
    pollsMount.innerHTML = (ADMIN_STATE.meteDomenicaDefault || []).map((m, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(m.nome)}</strong> <span class="pill-tag num">${votes[m.id] || 0} voti</span>
            <div style="font-size:0.72rem; color:var(--muted);">${esc(m.ritrovo)}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deletePollMetaAdmin(${idx})">Rimuovi</button>
        </div>
      </div>
    `).join("");
  }

  const futMount = document.getElementById("futureEventsAdminMount");
  if (futMount) {
    futMount.innerHTML = (ADMIN_STATE.eventiFuturi || []).map((ev, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(ev.titolo)}</strong> <span style="font-size:0.72rem; color:var(--gp-cyan);">(${esc(ev.data)} · ${esc(ev.luogo)})</span>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteFutureEventAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const pastMount = document.getElementById("pastEventsAdminMount");
  if (pastMount) {
    pastMount.innerHTML = (ADMIN_STATE.eventiPassati || []).map((ev, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(ev.titolo)}</strong> <span style="font-size:0.72rem; color:var(--muted);">(${esc(ev.data)})</span>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deletePastEventAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

async function saveWeeklyProgramAdmin() {
  const wCfg = ADMIN_STATE.eventiSettimanaliConfig;
  wCfg.settimana = document.getElementById("wkSettimana").value.trim();
  wCfg.venerdi.titolo = document.getElementById("wkVenTitolo").value.trim();
  wCfg.venerdi.orario = document.getElementById("wkVenOra").value.trim();
  wCfg.sabato.titolo = document.getElementById("wkSabTitolo").value.trim();
  wCfg.sabato.orario = document.getElementById("wkSabOra").value.trim();
  wCfg.domenicaDefaultOra = document.getElementById("wkDomOra").value.trim();
  const ok = await saveAdminState(true);
  renderSetupWizard();
  if (ok) alert("Programma settimanale salvato!");
}

async function resetWeeklyVotesAndRsvp() {
  if (!confirm("Azzerare tutti i voti del sondaggio e le presenze della settimana?")) return;
  ADMIN_STATE.votiPerUtente = {};
  ADMIN_STATE.presenzeSettimana = { venerdi: {}, sabato: {}, domenica: {} };
  const resetVotes = {};
  (ADMIN_STATE.meteDomenicaDefault || []).forEach((m) => { resetVotes[m.id] = 0; });
  ADMIN_STATE.votiDomenica = resetVotes;
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  alert("Voti e presenze azzerati per la nuova settimana!");
}

async function addSundayPollMeta() {
  const nome = document.getElementById("newPollName").value.trim();
  const ritrovo = document.getElementById("newPollRitrovo").value.trim() || "Puntello da definire";
  const dettagli = document.getElementById("newPollDettagli").value.trim() || "Uscita domenicale F.G.B.";
  const maps = document.getElementById("newPollMaps").value.trim();
  if (!nome) {
    alert("Inserisci il nome della meta.");
    return;
  }
  const id = "meta_" + Date.now();
  ADMIN_STATE.meteDomenicaDefault.push({
    id,
    nome,
    ritrovo,
    dettagli,
    mapsUrl: maps || ("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(nome)),
    attivaSondaggio: true
  });
  ADMIN_STATE.votiDomenica[id] = 0;
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  renderSetupWizard();
  ["newPollName", "newPollRitrovo", "newPollDettagli", "newPollMaps"].forEach((x) => {
    document.getElementById(x).value = "";
  });
}

async function deletePollMetaAdmin(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  renderSetupWizard();
}

async function addFutureEventAdmin() {
  const titolo = document.getElementById("evTitolo").value.trim();
  const data = document.getElementById("evData").value.trim();
  const luogo = document.getElementById("evLuogo").value.trim();
  const descrizione = document.getElementById("evDesc").value.trim();
  if (!titolo) return;
  ADMIN_STATE.eventiFuturi.push({ titolo, data, luogo, descrizione });
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  renderSetupWizard();
  ["evTitolo", "evData", "evLuogo", "evDesc"].forEach((x) => {
    document.getElementById(x).value = "";
  });
}

async function deleteFutureEventAdmin(idx) {
  ADMIN_STATE.eventiFuturi.splice(idx, 1);
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  renderSetupWizard();
}

async function addPastEventAdmin() {
  const titolo = document.getElementById("pastTitolo").value.trim();
  const data = document.getElementById("pastData").value.trim();
  const luogo = document.getElementById("pastLuogo").value.trim();
  const descrizione = document.getElementById("pastDesc").value.trim();
  const racconto = document.getElementById("pastRacconto").value.trim();
  if (!titolo) return;

  readImageFile(document.getElementById("pastFotoFile"), async (fotoUrl) => {
    ADMIN_STATE.eventiPassati.unshift({ titolo, data, luogo, descrizione, racconto, fotoUrl });
    await saveAdminState(true);
    renderEventsAndPollsAdmin();
    renderSetupWizard();
    ["pastTitolo", "pastData", "pastLuogo", "pastDesc", "pastRacconto"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("pastFotoFile").value = "";
  });
}

async function deletePastEventAdmin(idx) {
  ADMIN_STATE.eventiPassati.splice(idx, 1);
  await saveAdminState(true);
  renderEventsAndPollsAdmin();
  renderSetupWizard();
}

/* ==========================================================================
   PAGINA 5: NEWS, FOTOGRAFI, GALLERY & CHAT LIVE
   ========================================================================== */

function renderMediaAndChatAdmin() {
  const newsMount = document.getElementById("newsAdminMount");
  if (newsMount) {
    newsMount.innerHTML = (ADMIN_STATE.notizieMotorsport || []).map((n, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(n.titolo)}</strong> <span style="font-size:0.72rem; color:var(--muted);">(${esc(n.fonteNome || n.categoria || "")})</span>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteNewsAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const phMount = document.getElementById("photographersAdminMount");
  if (phMount) {
    phMount.innerHTML = (ADMIN_STATE.fotografiVerificati || []).map((f, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(f.nome)}</strong> <span style="font-size:0.72rem; color:var(--gp-cyan);">(${esc(f.spot)} · ${esc(f.orario)})</span>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deletePhotographerAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const pendPh = ADMIN_STATE.pendingPhotos || [];
  const badge = document.getElementById("pendingPhotosBadge");
  if (badge) badge.textContent = String(pendPh.length);

  const pendPhMount = document.getElementById("pendingPhotosMount");
  if (pendPhMount) {
    pendPhMount.innerHTML = pendPh.length ? pendPh.map((p, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(p.titolo)}</strong> <span style="font-size:0.74rem; color:var(--muted);">di ${esc(p.autore || "Rider")}</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="approvePhotoAdmin(${idx})">Approva</button>
            <button class="adm-btn-sm adm-btn-del" onclick="rejectPhotoAdmin(${idx})">Scarta</button>
          </div>
        </div>
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessuna foto in attesa.</div>`;
  }

  const appGalMount = document.getElementById("approvedGalleryAdminMount");
  if (appGalMount) {
    appGalMount.innerHTML = (ADMIN_STATE.galleryMomenti || []).map((p, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div><strong>${esc(p.titolo)}</strong> <span style="font-size:0.72rem; color:var(--muted);">(${esc(p.autore || "")})</span></div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteGalleryAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const chatMount = document.getElementById("adminChatLogMount");
  if (chatMount) {
    const msgs = ADMIN_STATE.chatMessages || [];
    chatMount.innerHTML = msgs.length ? msgs.map((m) => `
      <div class="adm-sub-card">
        <strong>${esc(m.sender)}</strong> <span style="font-size:0.7rem; color:var(--muted);">(${esc(m.time || "")})</span>: ${esc(m.text)}
      </div>
    `).join("") : `<div style="font-size:0.78rem; color:var(--muted);">Nessun messaggio nella bacheca live.</div>`;
  }
}

async function addNewsAdmin() {
  const titolo = document.getElementById("newsTitolo").value.trim();
  const categoria = document.getElementById("newsCat").value.trim() || "MotoGP";
  const fonteNome = document.getElementById("newsFonte").value.trim() || "Paddock F.G.B.";
  const urlEsterno = document.getElementById("newsUrl").value.trim();
  const riassunto = document.getElementById("newsRiassunto").value.trim();
  const contenuto = document.getElementById("newsContenuto").value.trim();
  if (!titolo) return;

  ADMIN_STATE.notizieMotorsport.unshift({
    titolo,
    categoria,
    fonteNome,
    urlEsterno,
    riassunto: riassunto || contenuto.slice(0, 140),
    contenuto: contenuto || riassunto,
    data: new Date().toLocaleDateString("it-IT")
  });
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
  ["newsTitolo", "newsCat", "newsFonte", "newsUrl", "newsRiassunto", "newsContenuto"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

async function deleteNewsAdmin(idx) {
  ADMIN_STATE.notizieMotorsport.splice(idx, 1);
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
}

async function addPhotographerAdmin() {
  const nome = document.getElementById("phNome").value.trim();
  const spot = document.getElementById("phSpot").value.trim();
  const orario = document.getElementById("phOrario").value.trim();
  const instagram = document.getElementById("phIg").value.trim();
  if (!nome) return;
  ADMIN_STATE.fotografiVerificati.push({ nome, spot, orario, instagram });
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
  ["phNome", "phSpot", "phOrario", "phIg"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

async function deletePhotographerAdmin(idx) {
  ADMIN_STATE.fotografiVerificati.splice(idx, 1);
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
}

async function approvePhotoAdmin(idx) {
  const ph = (ADMIN_STATE.pendingPhotos || [])[idx];
  if (!ph) return;
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
}

async function rejectPhotoAdmin(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState(true);
  renderMediaAndChatAdmin();
}

async function deleteGalleryAdmin(idx) {
  ADMIN_STATE.galleryMomenti.splice(idx, 1);
  await saveAdminState(true);
  renderMediaAndChatAdmin();
  renderSetupWizard();
}

async function sendStaffChatAdmin() {
  const inp = document.getElementById("adminStaffMsgInput");
  const text = (inp.value || "").trim();
  if (!text) return;
  ADMIN_STATE.chatMessages.push({
    sender: "Direzione Gara F.G.B.",
    isStaff: true,
    text,
    time: new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
  });
  inp.value = "";
  await saveAdminState(true);
  renderMediaAndChatAdmin();
}

async function clearChatAdmin() {
  if (!confirm("Svuotare tutti i messaggi della bacheca live?")) return;
  ADMIN_STATE.chatMessages = [];
  await saveAdminState(true);
  renderMediaAndChatAdmin();
}

/* ==========================================================================
   PAGINA 6: REGOLAMENTO, SEGNALI DI GRUPPO & RIPRISTINO
   ========================================================================== */

function renderRegoleAndSegnaliAdmin() {
  const regMount = document.getElementById("regolamentoAdminMount");
  if (regMount) {
    regMount.innerHTML = (ADMIN_STATE.regolamento || []).map((r, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(r.titolo)}</strong>
            <div style="font-size:0.72rem; color:var(--muted);">${(r.punti || []).length} regole</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteRegolamentoAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const sigMount = document.getElementById("segnaliAdminMount");
  if (sigMount) {
    sigMount.innerHTML = (ADMIN_STATE.segnaliGruppo || []).map((s, idx) => `
      <div class="adm-sub-card">
        <div class="row-between">
          <div>
            <strong>${esc(s.segnale)}</strong> — <span style="font-size:0.74rem; color:var(--gp-cyan);">${esc(s.significato)}</span>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteSegnaleAdmin(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

async function addRegolamentoAdmin() {
  const titolo = document.getElementById("regTitolo").value.trim();
  const punti = document.getElementById("regPunti").value.split("\n").map((s) => s.trim()).filter(Boolean);
  if (!titolo || !punti.length) return;
  ADMIN_STATE.regolamento.push({ titolo, punti });
  await saveAdminState(true);
  renderRegoleAndSegnaliAdmin();
  renderSetupWizard();
  document.getElementById("regTitolo").value = "";
  document.getElementById("regPunti").value = "";
}

async function deleteRegolamentoAdmin(idx) {
  ADMIN_STATE.regolamento.splice(idx, 1);
  await saveAdminState(true);
  renderRegoleAndSegnaliAdmin();
  renderSetupWizard();
}

async function addSegnaleAdmin() {
  const segnale = document.getElementById("sigGesto").value.trim();
  const significato = document.getElementById("sigSignificato").value.trim();
  if (!segnale || !significato) return;
  ADMIN_STATE.segnaliGruppo.push({ segnale, significato });
  await saveAdminState(true);
  renderRegoleAndSegnaliAdmin();
  renderSetupWizard();
  document.getElementById("sigGesto").value = "";
  document.getElementById("sigSignificato").value = "";
}

async function deleteSegnaleAdmin(idx) {
  ADMIN_STATE.segnaliGruppo.splice(idx, 1);
  await saveAdminState(true);
  renderRegoleAndSegnaliAdmin();
  renderSetupWizard();
}

async function resetAllState() {
  if (!confirm("Ripristinare tutti i dati ai valori base di dati.js?")) return;
  ADMIN_STATE = mergeWithBase(null);
  await saveAdminState(true);
  renderAdminAll();
  alert("Stato ripristinato ai valori base!");
}

function renderAdminAll() {
  renderSetupWizard();
  renderHomeAndAppAdmin();
  renderMembersAdmin();
  renderPartnerMercatinoStoreAdmin();
  renderEventsAndPollsAdmin();
  renderMediaAndChatAdmin();
  renderRegoleAndSegnaliAdmin();
}

document.addEventListener("DOMContentLoaded", async () => {
  ADMIN_STATE = loadAdminStateLocal();
  if (ADMIN_SESSION_KEY && getWorkerUrl()) {
    await loadAdminFromCloud();
    showDashboardUI();
    renderAdminAll();
  }
});
