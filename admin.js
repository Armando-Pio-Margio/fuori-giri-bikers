/* ==========================================================================
   FUORI GIRI BIKERS — ADMIN PORTAL ENGINE (v15.0 - WORKER API)
   ========================================================================== */

const ADMIN_STORAGE_KEY = "fgb_cloud_live_v14";
const ADMIN_SESSION_KEY_STORAGE = "fgb_admin_key";

let ADMIN_STATE = null;
let ADMIN_SESSION_KEY = sessionStorage.getItem(ADMIN_SESSION_KEY_STORAGE) || "";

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
  if (ok) alert("Stato sincronizzato sul cloud Cloudflare per tutti i piloti!");
}

function showDashboardUI() {
  const loginSec = document.getElementById("adminLoginSection");
  const dashSec = document.getElementById("adminDashboardSection");
  const outBtn = document.getElementById("adminLogoutBtn");
  if (loginSec) loginSec.style.display = "none";
  if (dashSec) dashSec.style.display = "block";
  if (outBtn) outBtn.style.display = "inline-block";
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

function renderPitBoardAdmin() {
  const pb = ADMIN_STATE.pitBoard || { attivo: false, titolo: "", messaggio: "" };
  const chk = document.getElementById("pitActiveChk");
  const tit = document.getElementById("pitTitleInput");
  const msg = document.getElementById("pitMsgInput");
  if (chk) chk.checked = Boolean(pb.attivo);
  if (tit) tit.value = pb.titolo || "";
  if (msg) msg.value = pb.messaggio || "";
}

async function savePitBoard() {
  ADMIN_STATE.pitBoard = {
    attivo: Boolean(document.getElementById("pitActiveChk").checked),
    titolo: document.getElementById("pitTitleInput").value.trim(),
    messaggio: document.getElementById("pitMsgInput").value.trim()
  };
  const ok = await saveAdminState(true);
  if (ok) alert("Pit Board aggiornata e salvata sul cloud!");
}

function renderMembersAdmin() {
  const pendList = ADMIN_STATE.pendingMembers || [];
  const pendBadge = document.getElementById("pendingMembersBadge");
  if (pendBadge) pendBadge.textContent = String(pendList.length);

  const pendMount = document.getElementById("pendingMembersMount");
  if (pendMount) {
    if (!pendList.length) {
      pendMount.innerHTML = `<div style="font-size:0.78rem; color:var(--muted);">Nessuna richiesta in attesa.</div>`;
    } else {
      pendMount.innerHTML = pendList.map((req, idx) => `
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
      `).join("");
    }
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
              <div style="font-size:0.74rem; color:var(--gp-cyan);">${esc(m.moto || "Moto non specificata")}</div>
            </div>
            <span class="pill-tag ${isGreen ? "green" : "gold"}">${isGreen ? "FUORIGIRI 6+" : "Rider Maglia"}</span>
          </div>
          <div style="display:flex; gap:8px; margin-top:8px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="toggleMemberLevelAdmin('${esc(uname)}')">Cambia Grado (Maglia / 6+)</button>
            <button class="adm-btn-sm adm-btn-del" onclick="removeMemberAdmin('${esc(uname)}')">Rimuovi</button>
          </div>
        </div>
      `;
    }).join("");
  }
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
}

function renderSponsorsAdmin() {
  const mount = document.getElementById("sponsorsListAdminMount");
  if (!mount) return;
  const list = ADMIN_STATE.sponsor || [];
  mount.innerHTML = list.map((sp, idx) => `
    <div class="adm-sub-card">
      <div class="row-between">
        <div>
          <strong>${esc(sp.nome)}</strong> <span style="font-size:0.74rem; color:var(--gp-cyan);">(${esc(sp.categoria)})</span>
          <div style="font-size:0.74rem; color:var(--muted);">Maglia: ${esc(sp.scontoGiallo)} · 6+: ${esc(sp.scontoVerde)}</div>
        </div>
        <button class="adm-btn-sm adm-btn-del" onclick="deleteSponsorAdmin(${idx})">Elimina</button>
      </div>
    </div>
  `).join("");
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

  ADMIN_STATE.sponsor.push({
    nome,
    categoria,
    descrizione,
    scontoGiallo,
    scontoVerde,
    link,
    logoUrl: "",
    fotoUrl: ""
  });
  await saveAdminState(true);
  renderSponsorsAdmin();
  ["newSpNome", "newSpCat", "newSpDesc", "newSpGiallo", "newSpVerde", "newSpLink"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  alert("Sponsor aggiunto e salvato sul cloud!");
}

async function deleteSponsorAdmin(idx) {
  ADMIN_STATE.sponsor.splice(idx, 1);
  await saveAdminState(true);
  renderSponsorsAdmin();
}

function renderMercatinoAdmin() {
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
}

async function approveMktAdmin(idx) {
  const item = (ADMIN_STATE.mercatinoPending || [])[idx];
  if (!item) return;
  item.approvato = true;
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState(true);
  renderMercatinoAdmin();
}

async function rejectMktAdmin(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState(true);
  renderMercatinoAdmin();
}

async function deleteMktApprovedAdmin(idx) {
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  await saveAdminState(true);
  renderMercatinoAdmin();
}

function renderPhotosAdmin() {
  const list = ADMIN_STATE.pendingPhotos || [];
  const badge = document.getElementById("pendingPhotosBadge");
  if (badge) badge.textContent = String(list.length);

  const mount = document.getElementById("pendingPhotosMount");
  if (!mount) return;
  mount.innerHTML = list.length ? list.map((p, idx) => `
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

async function approvePhotoAdmin(idx) {
  const ph = (ADMIN_STATE.pendingPhotos || [])[idx];
  if (!ph) return;
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState(true);
  renderPhotosAdmin();
}

async function rejectPhotoAdmin(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState(true);
  renderPhotosAdmin();
}

function renderPollsAdmin() {
  const mount = document.getElementById("pollsAdminMount");
  if (!mount) return;
  const votes = ADMIN_STATE.votiDomenica || {};
  const mete = ADMIN_STATE.meteDomenicaDefault || [];
  mount.innerHTML = mete.map((m, idx) => `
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

async function addSundayPollMeta() {
  const nome = document.getElementById("newPollName").value.trim();
  const ritrovo = document.getElementById("newPollRitrovo").value.trim() || "Puntello da definire";
  const dettagli = document.getElementById("newPollDettagli").value.trim() || "Uscita domenicale F.G.B.";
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
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(nome),
    attivaSondaggio: true
  });
  ADMIN_STATE.votiDomenica[id] = 0;
  await saveAdminState(true);
  renderPollsAdmin();
  ["newPollName", "newPollRitrovo", "newPollDettagli"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

async function deletePollMetaAdmin(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  await saveAdminState(true);
  renderPollsAdmin();
}

async function resetAllState() {
  if (!confirm("Ripristinare tutti i dati ai valori base di dati.js?")) return;
  ADMIN_STATE = mergeWithBase(null);
  await saveAdminState(true);
  renderAdminAll();
  alert("Stato ripristinato ai valori base!");
}

function renderAdminAll() {
  renderPitBoardAdmin();
  renderMembersAdmin();
  renderSponsorsAdmin();
  renderMercatinoAdmin();
  renderPhotosAdmin();
  renderPollsAdmin();
}

document.addEventListener("DOMContentLoaded", async () => {
  ADMIN_STATE = loadAdminStateLocal();
  if (ADMIN_SESSION_KEY && getWorkerUrl()) {
    await loadAdminFromCloud();
    showDashboardUI();
    renderAdminAll();
  }
});
