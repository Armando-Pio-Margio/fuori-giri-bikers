/* ==========================================================================
   FUORI GIRI BIKERS — ADMIN CONTROLLER (v14.0)
   ========================================================================== */

const ADMIN_PASS_CODE = "22072009nina";
const ADMIN_STORAGE_KEY = "fgb_cloud_live_v14";
const ADMIN_SESSION_KEY = "fgb_admin_auth_v14";

let ADMIN_STATE = null;

function escAdm(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getAdmFirebaseUrl() {
  const cfg = window.FGB_FIREBASE_CONFIG;
  if (!cfg || !cfg.databaseURL) return null;
  return cfg.databaseURL.replace(/\/$/, "") + "/fgb_cockpit_state.json";
}

function mergeAdmWithBase(saved) {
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

function loadAdmState() {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (raw) return mergeAdmWithBase(JSON.parse(raw));
  } catch (e) {}
  return mergeAdmWithBase(null);
}

async function saveAdmState() {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(ADMIN_STATE));
  const url = getAdmFirebaseUrl();
  if (!url) {
    updateCloudStatusUI(false, "Locale (Firebase URL non ancora inserito in dati.js)");
    return;
  }
  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ADMIN_STATE)
    });
    updateCloudStatusUI(res.ok, res.ok ? "Sincronizzato su Firebase Cloud ✓" : "Errore risposta Firebase");
  } catch (e) {
    updateCloudStatusUI(false, "Errore rete Firebase (salvato in locale)");
  }
}

async function pullAdmStateFromCloud() {
  const url = getAdmFirebaseUrl();
  if (!url) {
    updateCloudStatusUI(false, "Locale · Inserisci databaseURL in dati.js per sincronizzare con tutti");
    return;
  }
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      updateCloudStatusUI(false, "Impossibile leggere Firebase");
      return;
    }
    const remote = await res.json();
    if (remote && typeof remote === "object") {
      ADMIN_STATE = mergeAdmWithBase(remote);
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(ADMIN_STATE));
      renderAdminDashboard();
    }
    updateCloudStatusUI(true, "Connesso a Firebase Realtime Database ✓");
  } catch (e) {
    updateCloudStatusUI(false, "Connessione Firebase non riuscita");
  }
}

function pushStateToCloudManual() {
  saveAdmState().then(() => alert("Sincronizzazione completata!"));
}

function updateCloudStatusUI(isOk, msg) {
  const el = document.getElementById("cloudStatusText");
  if (!el) return;
  el.textContent = msg;
  el.style.color = isOk ? "var(--spia-green)" : "var(--spia-yellow)";
}

function doAdminLogin() {
  const pass = (document.getElementById("admPassInput").value || "").trim();
  if (pass !== ADMIN_PASS_CODE) {
    alert("Password Admin errata.");
    return;
  }
  sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
  openAdminView();
}

function adminLogout() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  document.getElementById("adminLoginSection").style.display = "block";
  document.getElementById("adminDashboardSection").style.display = "none";
  document.getElementById("adminLogoutBtn").style.display = "none";
}

function openAdminView() {
  document.getElementById("adminLoginSection").style.display = "none";
  document.getElementById("adminDashboardSection").style.display = "block";
  document.getElementById("adminLogoutBtn").style.display = "inline-block";
  renderAdminDashboard();
  pullAdmStateFromCloud();
}

function savePitBoard() {
  ADMIN_STATE.pitBoard = {
    attivo: document.getElementById("pitActiveChk").checked,
    titolo: document.getElementById("pitTitleInput").value.trim(),
    messaggio: document.getElementById("pitMsgInput").value.trim()
  };
  saveAdmState().then(() => alert("Pit Board salvata!"));
}

function approvePendingMember(idx) {
  const req = ADMIN_STATE.pendingMembers[idx];
  if (!req) return;
  const num = Object.keys(ADMIN_STATE.membri).length + 1;
  ADMIN_STATE.membri[req.username] = {
    nome: req.nome,
    nickname: req.nome.split(" ")[0],
    password: req.password,
    moto: "Moto da impostare",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Membro F.G.B.",
    spyLevel: "yellow",
    numeroTessera: "FGB-" + String(num).padStart(3, "0"),
    scadenzaPassaporto: "2028-12-31",
    medaglie: ["Rider Maglia"]
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function rejectPendingMember(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function toggleMemberGrade(username) {
  const m = ADMIN_STATE.membri[username];
  if (!m) return;
  m.spyLevel = m.spyLevel === "green" ? "yellow" : "green";
  saveAdmState().then(renderAdminDashboard);
}

function removeMemberAdmin(username) {
  if (username === "armando.fgb") {
    alert("Non puoi rimuovere il tuo account principale.");
    return;
  }
  if (!confirm("Rimuovere il membro @" + username + "?")) return;
  delete ADMIN_STATE.membri[username];
  saveAdmState().then(renderAdminDashboard);
}

function addSponsorAdmin() {
  const nome = document.getElementById("newSpNome").value.trim();
  const categoria = document.getElementById("newSpCat").value.trim() || "Partner F.G.B.";
  const descrizione = document.getElementById("newSpDesc").value.trim() || "Convenzione ufficiale Fuori Giri Bikers.";
  const scontoGiallo = document.getElementById("newSpGiallo").value.trim() || "Sconto Rider Maglia";
  const scontoVerde = document.getElementById("newSpVerde").value.trim() || "Sconto massimo Status FUORIGIRI 6+";
  const link = document.getElementById("newSpLink").value.trim();

  if (!nome) {
    alert("Inserisci il nome dello sponsor.");
    return;
  }
  if (!ADMIN_STATE.sponsor) ADMIN_STATE.sponsor = [];
  ADMIN_STATE.sponsor.push({
    nome,
    categoria,
    logoUrl: "",
    fotoUrl: "",
    descrizione,
    scontoGiallo,
    scontoVerde,
    link
  });

  ["newSpNome", "newSpCat", "newSpDesc", "newSpGiallo", "newSpVerde", "newSpLink"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  saveAdmState().then(renderAdminDashboard);
}

function removeSponsorAdmin(idx) {
  if (!confirm("Eliminare questo sponsor?")) return;
  ADMIN_STATE.sponsor.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function approveMktItem(idx) {
  const item = ADMIN_STATE.mercatinoPending[idx];
  if (!item) return;
  item.approvato = true;
  if (!ADMIN_STATE.mercatinoApprovati) ADMIN_STATE.mercatinoApprovati = [];
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function rejectMktItem(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function deleteMktApproved(idx) {
  if (!confirm("Eliminare questo annuncio approvato dal Mercatino?")) return;
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function approvePhotoAdm(idx) {
  const ph = ADMIN_STATE.pendingPhotos[idx];
  if (!ph) return;
  if (!ADMIN_STATE.galleryMomenti) ADMIN_STATE.galleryMomenti = [];
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function rejectPhotoAdm(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function addSundayPollMeta() {
  const nome = document.getElementById("newPollName").value.trim();
  const ritrovo = document.getElementById("newPollRitrovo").value.trim() || "Puntello da definire";
  const dettagli = document.getElementById("newPollDettagli").value.trim() || "Uscita di gruppo F.G.B.";
  if (!nome) {
    alert("Inserisci il nome della meta.");
    return;
  }
  if (!ADMIN_STATE.meteDomenicaDefault) ADMIN_STATE.meteDomenicaDefault = [];
  ADMIN_STATE.meteDomenicaDefault.push({
    id: "meta_" + Date.now(),
    nome,
    ritrovo,
    dettagli,
    mapsUrl: "",
    attivaSondaggio: true
  });
  ["newPollName", "newPollRitrovo", "newPollDettagli"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  saveAdmState().then(renderAdminDashboard);
}

function removeSundayPollMeta(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  saveAdmState().then(renderAdminDashboard);
}

function resetAllState() {
  if (!confirm("Ripristinare i dati iniziali di dati.js?")) return;
  localStorage.removeItem(ADMIN_STORAGE_KEY);
  ADMIN_STATE = mergeAdmWithBase(null);
  saveAdmState().then(renderAdminDashboard);
}

function renderAdminDashboard() {
  const pit = ADMIN_STATE.pitBoard || {};
  document.getElementById("pitActiveChk").checked = Boolean(pit.attivo);
  document.getElementById("pitTitleInput").value = pit.titolo || "";
  document.getElementById("pitMsgInput").value = pit.messaggio || "";

  const pMem = ADMIN_STATE.pendingMembers || [];
  document.getElementById("pendingMembersBadge").textContent = String(pMem.length);
  document.getElementById("pendingMembersMount").innerHTML = pMem.length
    ? pMem.map((r, i) => `
        <div class="adm-sub-card row-between">
          <div>
            <strong style="font-size:0.84rem; color:#fff;">${escAdm(r.nome)}</strong>
            <div style="font-size:0.72rem; color:var(--gp-cyan);">@${escAdm(r.username)} · ${escAdm(r.date || "")}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="approvePendingMember(${i})">Approva</button>
            <button class="adm-btn-sm adm-btn-del" onclick="rejectPendingMember(${i})">Rifiuta</button>
          </div>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessuna richiesta in attesa.</div>`;

  const membersEntries = Object.entries(ADMIN_STATE.membri || {});
  document.getElementById("activeMembersCountBadge").textContent = String(membersEntries.length);
  document.getElementById("activeMembersMount").innerHTML = membersEntries.map(([uname, m]) => {
    const isGreen = m.spyLevel === "green";
    return `
      <div class="adm-sub-card row-between">
        <div>
          <strong style="font-size:0.84rem; color:#fff;">${escAdm(m.nome)}</strong>
          <div style="font-size:0.72rem; color:var(--muted);">@${escAdm(uname)} · ${escAdm(m.moto || "")}</div>
          <span class="pill-tag ${isGreen ? "green" : "gold"}" style="margin-top:4px;">${isGreen ? "Status FUORIGIRI 6+" : "Rider Maglia"}</span>
        </div>
        <div style="display:flex; gap:6px; flex-direction:column;">
          <button class="adm-btn-sm" onclick="toggleMemberGrade('${escAdm(uname)}')">Cambia Grado</button>
          ${uname !== "armando.fgb" ? `<button class="adm-btn-sm adm-btn-del" onclick="removeMemberAdmin('${escAdm(uname)}')">Rimuovi</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const sponsors = ADMIN_STATE.sponsor || [];
  document.getElementById("sponsorsListAdminMount").innerHTML = sponsors.length
    ? sponsors.map((sp, i) => `
        <div class="adm-sub-card row-between">
          <div>
            <strong style="font-size:0.84rem; color:#fff;">${escAdm(sp.nome)}</strong>
            <div style="font-size:0.72rem; color:var(--gp-cyan);">${escAdm(sp.categoria)}</div>
            <div style="font-size:0.72rem; color:var(--muted);">${escAdm(sp.descrizione)}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="removeSponsorAdmin(${i})">Elimina</button>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessuno sponsor inserito.</div>`;

  const mktPend = ADMIN_STATE.mercatinoPending || [];
  const mktApp = ADMIN_STATE.mercatinoApprovati || [];
  const mktLogs = ADMIN_STATE.mercatinoInteractions || [];
  document.getElementById("mktPendingBadge").textContent = `${mktPend.length} in attesa`;

  document.getElementById("mktPendingMount").innerHTML = mktPend.length
    ? mktPend.map((it, i) => `
        <div class="adm-sub-card">
          ${it.fotoUrl ? `<img src="${escAdm(it.fotoUrl)}" alt="" style="width:100%; max-height:130px; object-fit:cover; border-radius:8px; margin-bottom:6px;" />` : ""}
          <div class="row-between">
            <strong style="font-size:0.84rem; color:#fff;">${escAdm(it.titolo)} · ${escAdm(it.prezzo)}</strong>
            <span class="pill-tag gold">${escAdm(it.categoria)}</span>
          </div>
          <div style="font-size:0.72rem; color:var(--gp-cyan);">Venditore: ${escAdm(it.venditore)} · WA: ${escAdm(it.contattoWa)}</div>
          <div style="font-size:0.76rem; color:var(--muted); margin:4px 0 8px;">${escAdm(it.descrizione)}</div>
          <div style="display:flex; gap:6px;">
            <button class="adm-btn-sm adm-btn-ok" onclick="approveMktItem(${i})">Approva Annuncio</button>
            <button class="adm-btn-sm adm-btn-del" onclick="rejectMktItem(${i})">Rifiuta</button>
          </div>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessun annuncio in attesa di approvazione.</div>`;

  document.getElementById("mktApprovedMount").innerHTML = mktApp.length
    ? mktApp.map((it, i) => `
        <div class="adm-sub-card row-between">
          <div>
            <strong style="font-size:0.84rem; color:#fff;">${escAdm(it.titolo)} · ${escAdm(it.prezzo)}</strong>
            <div style="font-size:0.72rem; color:var(--muted);">Venditore: ${escAdm(it.venditore)} · ${escAdm(it.categoria)}</div>
          </div>
          <button class="adm-btn-sm adm-btn-del" onclick="deleteMktApproved(${i})">Elimina</button>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessun annuncio pubblicato al momento.</div>`;

  document.getElementById("mktInteractionsMount").innerHTML = mktLogs.length
    ? mktLogs.map((log) => `
        <div class="adm-sub-card">
          <div style="font-size:0.78rem; color:#fff;">
            <strong style="color:var(--gp-cyan);">${escAdm(log.interessato)}</strong> ha cliccato per contattare <strong>${escAdm(log.venditore)}</strong>
          </div>
          <div style="font-size:0.74rem; color:var(--spia-green); font-weight:700;">Annuncio: ${escAdm(log.itemTitolo)}</div>
          <div style="font-size:0.68rem; color:var(--muted);">Data/Ora: ${escAdm(log.timestamp)}</div>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessuna interazione registrata finora.</div>`;

  const pPhotos = ADMIN_STATE.pendingPhotos || [];
  document.getElementById("pendingPhotosBadge").textContent = String(pPhotos.length);
  document.getElementById("pendingPhotosMount").innerHTML = pPhotos.length
    ? pPhotos.map((ph, i) => `
        <div class="adm-sub-card">
          <img src="${escAdm(ph.img)}" alt="" style="width:100%; max-height:130px; object-fit:cover; border-radius:8px; margin-bottom:6px;" />
          <div class="row-between">
            <div>
              <strong style="font-size:0.82rem; color:#fff;">${escAdm(ph.titolo)}</strong>
              <div style="font-size:0.7rem; color:var(--muted);">di ${escAdm(ph.autore)}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="adm-btn-sm adm-btn-ok" onclick="approvePhotoAdm(${i})">Approva</button>
              <button class="adm-btn-sm adm-btn-del" onclick="rejectPhotoAdm(${i})">Elimina</button>
            </div>
          </div>
        </div>
      `).join("")
    : `<div class="item-desc" style="margin-bottom:0;">Nessuna foto in attesa.</div>`;

  const polls = ADMIN_STATE.meteDomenicaDefault || [];
  const votes = ADMIN_STATE.votiDomenica || {};
  document.getElementById("pollsAdminMount").innerHTML = polls.map((mt, i) => `
    <div class="adm-sub-card row-between">
      <div>
        <strong style="font-size:0.82rem; color:#fff;">${escAdm(mt.nome)}</strong>
        <div style="font-size:0.72rem; color:var(--gp-cyan);">${Number(votes[mt.id] || 0)} voti · ${escAdm(mt.ritrovo)}</div>
      </div>
      <button class="adm-btn-sm adm-btn-del" onclick="removeSundayPollMeta(${i})">Rimuovi</button>
    </div>
  `).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  ADMIN_STATE = loadAdmState();
  if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "1") {
    openAdminView();
  }
});
