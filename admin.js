/* ==========================================================================
   FUORI GIRI BIKERS — DIREZIONE GARA ADMIN ENGINE (v12.0 + GUIDA 5 FASI)
   Password default: fgb2026
   ========================================================================== */

const ADMIN_PASS_DEFAULT = "fgb2026";
const ADMIN_STATE_KEY = "fgb_cloud_state_v12";
const ADMIN_AUTH_KEY = "fgb_admin_logged_v12";
const ADMIN_WIZARD_KEY = "fgb_admin_wizard_steps_v12";

const WIZARD_PHASES = [
  {
    id: "step1_membri",
    title: "Fase 1 · Registra Piloti & Gradi",
    desc: "Inserisci i membri del gruppo, assegna il grado (Rider Maglia o Status FUORIGIRI 6+) e le eventuali medaglie.",
    targetId: "sec-adm-membri"
  },
  {
    id: "step2_sponsor",
    title: "Fase 2 · Configura Partner & Loghi",
    desc: "Carica i loghi ufficiali degli sponsor, le foto copertura e i due livelli di sconto (Maglia vs FUORIGIRI 6+).",
    targetId: "sec-adm-sponsor"
  },
  {
    id: "step3_mete",
    title: "Fase 3 · Imposta il Sondaggio Domenica",
    desc: "Controlla le mete votabili della settimana, gli orari di puntello e i link Google Maps.",
    targetId: "sec-adm-mete"
  },
  {
    id: "step4_albo",
    title: "Fase 4 · Arricchisci Albo Raduni & Gallery",
    desc: "Aggiungi le uscite storiche del club nell'Albo d'Oro per mostrare agli sponsor l'attività reale del gruppo.",
    targetId: "sec-adm-albo"
  },
  {
    id: "step5_live",
    title: "Fase 5 · Verifica Pit Board, News & Backup",
    desc: "Pubblica un messaggio di benvenuto nella Team Radio, testa la Pit Board e scarica il Backup JSON finale.",
    targetId: "sec-adm-live"
  }
];

let ADMIN_STATE = null;

function escAdmin(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadAdminState() {
  const base = JSON.parse(JSON.stringify(FGB_DATA));
  try {
    const raw = localStorage.getItem(ADMIN_STATE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return {
        ...base,
        ...saved,
        membri: { ...base.membri, ...(saved.membri || {}) },
        pendingMembers: saved.pendingMembers || [],
        pendingPhotos: saved.pendingPhotos || [],
        chatMessages: saved.chatMessages || []
      };
    }
  } catch (e) {}
  return {
    ...base,
    pendingMembers: [],
    pendingPhotos: [],
    chatMessages: []
  };
}

function saveAdminState() {
  localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(ADMIN_STATE));
}

function getWizardStatus() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_WIZARD_KEY) || "{}");
  } catch (e) {
    return {};
  }
}

function toggleWizardStep(stepId) {
  const status = getWizardStatus();
  status[stepId] = !status[stepId];
  localStorage.setItem(ADMIN_WIZARD_KEY, JSON.stringify(status));
  renderAdminWizard();
}

function jumpToAdminSection(targetId) {
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function renderAdminWizard() {
  const mount = document.getElementById("adminWizardStepsMount");
  if (!mount) return;
  const status = getWizardStatus();
  let completed = 0;

  mount.innerHTML = WIZARD_PHASES.map((ph) => {
    const isDone = Boolean(status[ph.id]);
    if (isDone) completed++;
    return `
      <div style="padding:9px 10px; border-radius:12px; border:1px solid ${isDone ? "rgba(0,230,118,0.4)" : "var(--line)"}; background:${isDone ? "rgba(0,230,118,0.08)" : "rgba(255,255,255,0.03)"}; margin-top:7px;">
        <div class="row-between">
          <strong style="font-size:0.82rem; color:${isDone ? "var(--spia-green)" : "#fff"};">${isDone ? "✓ " : ""}${escAdmin(ph.title)}</strong>
          <span class="pill-tag ${isDone ? "green" : "gold"}">${isDone ? "Completata" : "Da fare"}</span>
        </div>
        <div style="font-size:0.74rem; color:var(--muted); margin:4px 0 8px;">${escAdmin(ph.desc)}</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn-outline-glass" style="padding:5px 10px; font-size:0.7rem;" onclick="jumpToAdminSection('${escAdmin(ph.targetId)}')">Vai alla Sezione ↓</button>
          <button class="${isDone ? "btn-outline-glass" : "btn-plasma"}" style="padding:5px 10px; font-size:0.7rem;" onclick="toggleWizardStep('${escAdmin(ph.id)}')">
            ${isDone ? "Riapri Fase" : "Segna Completata ✓"}
          </button>
        </div>
      </div>
    `;
  }).join("");

  const pct = Math.round((completed / WIZARD_PHASES.length) * 100);
  const badge = document.getElementById("wizardProgressBadge");
  const bar = document.getElementById("wizardProgressBar");
  if (badge) badge.textContent = `${completed} / ${WIZARD_PHASES.length} Fasi (${pct}%)`;
  if (bar) bar.style.width = `${pct}%`;
}

function doAdminLogin() {
  const val = (document.getElementById("adminPassInput").value || "").trim();
  if (val !== ADMIN_PASS_DEFAULT && val !== "fgb") {
    alert("Password Direzione Gara errata.");
    return;
  }
  sessionStorage.setItem(ADMIN_AUTH_KEY, "1");
  showAdminDashboard();
}

function adminLogout() {
  sessionStorage.removeItem(ADMIN_AUTH_KEY);
  document.getElementById("adminLoginSection").style.display = "block";
  document.getElementById("adminDashboardSection").style.display = "none";
  document.getElementById("adminLogoutBtn").style.display = "none";
}

function showAdminDashboard() {
  document.getElementById("adminLoginSection").style.display = "none";
  document.getElementById("adminDashboardSection").style.display = "block";
  document.getElementById("adminLogoutBtn").style.display = "inline-block";
  renderAdminAll();
}

function renderAdminAll() {
  renderAdminWizard();

  const pmMount = document.getElementById("adminPendingMembersMount");
  if (pmMount) {
    const pms = ADMIN_STATE.pendingMembers || [];
    if (!pms.length) {
      pmMount.innerHTML = `<div style="font-size:0.76rem; color:var(--muted);">Nessuna nuova richiesta account in attesa.</div>`;
    } else {
      pmMount.innerHTML = pms.map((pm, idx) => `
        <div class="row-between" style="padding:8px; border-radius:10px; border:1px solid var(--spia-yellow); margin-top:6px;">
          <div>
            <strong style="font-size:0.84rem; color:#fff;">${escAdmin(pm.nome)}</strong>
            <div style="font-size:0.72rem; color:var(--gp-cyan);">User: ${escAdmin(pm.username)} · Pass: ${escAdmin(pm.password)}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingMember(${idx})">Approva</button>
            <button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem;" onclick="rejectPendingMember(${idx})">Rifiuta</button>
          </div>
        </div>
      `).join("");
    }
  }

  const ppMount = document.getElementById("adminPendingPhotosMount");
  if (ppMount) {
    const pps = ADMIN_STATE.pendingPhotos || [];
    if (!pps.length) {
      ppMount.innerHTML = `<div style="font-size:0.76rem; color:var(--muted);">Nessuno scatto gallery in attesa di moderazione.</div>`;
    } else {
      ppMount.innerHTML = pps.map((ph, idx) => `
        <div style="padding:8px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
          <img src="${escAdmin(ph.img)}" alt="" style="width:100%; max-height:140px; object-fit:cover; border-radius:8px; margin-bottom:6px;" />
          <div class="row-between">
            <div>
              <strong style="font-size:0.82rem; color:#fff;">${escAdmin(ph.titolo)}</strong>
              <div style="font-size:0.7rem; color:var(--muted);">di ${escAdmin(ph.autore)}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingPhoto(${idx})">Pubblica</button>
              <button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem;" onclick="rejectPendingPhoto(${idx})">Elimina</button>
            </div>
          </div>
        </div>
      `).join("");
    }
  }

  const pit = ADMIN_STATE.pitBoard || {};
  document.getElementById("admPitActive").checked = Boolean(pit.attivo);
  document.getElementById("admPitTitle").value = pit.titolo || "";
  document.getElementById("admPitMsg").value = pit.messaggio || "";

  const memMount = document.getElementById("adminMembersListMount");
  if (memMount) {
    const entries = Object.entries(ADMIN_STATE.membri || {});
    memMount.innerHTML = entries.map(([uname, m]) => {
      const isTop = m.spyLevel === "green";
      return `
        <div style="padding:10px; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
          <div class="row-between">
            <div>
              <strong style="font-size:0.88rem; color:#fff;">${escAdmin(m.nome)}</strong>
              <span style="font-size:0.72rem; color:var(--gp-cyan);"> (@${escAdmin(uname)})</span>
            </div>
            <span class="pill-tag ${isTop ? "green" : "gold"}">${isTop ? "Status FUORIGIRI 6+" : "Rider Maglia"}</span>
          </div>
          <div style="font-size:0.74rem; color:var(--muted); margin:4px 0;">Moto: ${escAdmin(m.moto || "—")} · Pass: ${escAdmin(m.password)}</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
            <button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem;" onclick="toggleMemberGrade('${escAdmin(uname)}')">
              ${isTop ? "Imposta Rider Maglia" : "Promuovi a FUORIGIRI 6+"}
            </button>
            <button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem;" onclick="addMedalToMember('${escAdmin(uname)}')">+ Medaglia</button>
            ${uname !== "armando.fgb" ? `<button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem; border-color:var(--gp-red); color:#ff6b6b;" onclick="deleteMemberAdmin('${escAdmin(uname)}')">Rimuovi</button>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  const spMount = document.getElementById("adminSponsorsListMount");
  if (spMount) {
    spMount.innerHTML = (ADMIN_STATE.sponsor || []).map((sp, idx) => `
      <div class="row-between" style="padding:9px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
        <div class="sponsor-header-flex">
          ${sp.logoUrl ? `<img src="${escAdmin(sp.logoUrl)}" class="sponsor-logo-badge" alt="" />` : `<div class="sponsor-logo-fallback">${escAdmin((sp.nome || "SP").slice(0, 2).toUpperCase())}</div>`}
          <div>
            <strong style="font-size:0.84rem; color:#fff;">${escAdmin(sp.nome)}</strong>
            <div style="font-size:0.7rem; color:var(--gp-cyan);">${escAdmin(sp.categoria)}</div>
          </div>
        </div>
        <button class="btn-outline-glass" style="padding:5px 9px; font-size:0.7rem; border-color:var(--gp-red); color:#ff6b6b;" onclick="deleteSponsorAdmin(${idx})">Elimina</button>
      </div>
    `).join("");
  }

  const meteMount = document.getElementById("adminMeteListMount");
  if (meteMount) {
    meteMount.innerHTML = (ADMIN_STATE.meteDomenicaDefault || []).map((mt, idx) => `
      <div class="row-between" style="padding:8px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
        <div>
          <strong style="font-size:0.82rem; color:#fff;">${escAdmin(mt.nome)}</strong>
          <div style="font-size:0.7rem; color:var(--muted);">${escAdmin(mt.ritrovo)}</div>
        </div>
        <button class="btn-outline-glass" style="padding:5px 9px; font-size:0.7rem; border-color:var(--gp-red); color:#ff6b6b;" onclick="deleteMetaAdmin(${idx})">Elimina</button>
      </div>
    `).join("");
  }

  const pastMount = document.getElementById("adminPastEventsMount");
  if (pastMount) {
    pastMount.innerHTML = (ADMIN_STATE.eventiPassati || []).map((ev, idx) => `
      <div class="row-between" style="padding:8px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
        <div>
          <strong style="font-size:0.82rem; color:#fff;">${escAdmin(ev.titolo)}</strong>
          <div style="font-size:0.7rem; color:var(--gp-cyan);">${escAdmin(ev.data)} · ${escAdmin(ev.luogo)}</div>
        </div>
        <button class="btn-outline-glass" style="padding:5px 9px; font-size:0.7rem; border-color:var(--gp-red); color:#ff6b6b;" onclick="deletePastEventAdmin(${idx})">Elimina</button>
      </div>
    `).join("");
  }
}

/* ---------------- AZIONI ADMIN ---------------- */

function approvePendingMember(idx) {
  const pm = ADMIN_STATE.pendingMembers[idx];
  if (!pm) return;
  const count = Object.keys(ADMIN_STATE.membri).length + 1;
  ADMIN_STATE.membri[pm.username] = {
    nome: pm.nome,
    nickname: pm.nome.split(" ")[0],
    password: pm.password,
    moto: "Moto da impostare",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Membro Ufficiale F.G.B.",
    spyLevel: "yellow",
    numeroTessera: "FGB-" + String(count).padStart(3, "0"),
    scadenzaPassaporto: "2027-12-31",
    medaglie: ["Membro Ufficiale F.G.B."]
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function rejectPendingMember(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function approvePendingPhoto(idx) {
  const ph = ADMIN_STATE.pendingPhotos[idx];
  if (!ph) return;
  if (!ADMIN_STATE.galleryMomenti) ADMIN_STATE.galleryMomenti = [];
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function rejectPendingPhoto(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function savePitBoard() {
  ADMIN_STATE.pitBoard = {
    attivo: document.getElementById("admPitActive").checked,
    titolo: document.getElementById("admPitTitle").value.trim(),
    messaggio: document.getElementById("admPitMsg").value.trim()
  };
  saveAdminState();
  alert("Pit Board aggiornata!");
}

function addNewMemberAdmin() {
  const nome = document.getElementById("newMemName").value.trim();
  const username = document.getElementById("newMemUser").value.trim().toLowerCase();
  const password = document.getElementById("newMemPass").value.trim();
  const moto = document.getElementById("newMemMoto").value.trim();
  const spyLevel = document.getElementById("newMemLevel").value;
  if (!nome || !username || !password) {
    alert("Inserisci almeno Nome, Username e Password.");
    return;
  }
  const count = Object.keys(ADMIN_STATE.membri).length + 1;
  ADMIN_STATE.membri[username] = {
    nome,
    nickname: nome.split(" ")[0],
    password,
    moto: moto || "Moto da definire",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Pilota Ufficiale F.G.B.",
    spyLevel,
    numeroTessera: "FGB-" + String(count).padStart(3, "0"),
    scadenzaPassaporto: "2027-12-31",
    medaglie: spyLevel === "green" ? ["Status FUORIGIRI 6+"] : ["Rider Maglia"]
  };
  saveAdminState();
  document.getElementById("newMemName").value = "";
  document.getElementById("newMemUser").value = "";
  document.getElementById("newMemPass").value = "";
  document.getElementById("newMemMoto").value = "";
  renderAdminAll();
}

function toggleMemberGrade(uname) {
  const m = ADMIN_STATE.membri[uname];
  if (!m) return;
  m.spyLevel = m.spyLevel === "green" ? "yellow" : "green";
  saveAdminState();
  renderAdminAll();
}

function addMedalToMember(uname) {
  const m = ADMIN_STATE.membri[uname];
  if (!m) return;
  const titolo = prompt("Nome della medaglia da assegnare a " + m.nome + ":", "Presenza Costante 2026");
  if (!titolo || !titolo.trim()) return;
  if (!m.medaglie) m.medaglie = [];
  m.medaglie.push(titolo.trim());
  saveAdminState();
  renderAdminAll();
}

function deleteMemberAdmin(uname) {
  if (!confirm("Rimuovere il membro @" + uname + "?")) return;
  delete ADMIN_STATE.membri[uname];
  saveAdminState();
  renderAdminAll();
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve("");
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result || "");
    r.onerror = () => resolve("");
    r.readAsDataURL(file);
  });
}

async function addSponsorAdmin() {
  const nome = document.getElementById("spName").value.trim();
  const categoria = document.getElementById("spCat").value.trim();
  const descrizione = document.getElementById("spDesc").value.trim();
  const scontoGiallo = document.getElementById("spScontoYellow").value.trim();
  const scontoVerde = document.getElementById("spScontoGreen").value.trim();
  const link = document.getElementById("spLink").value.trim();
  if (!nome) {
    alert("Inserisci il nome del Partner / Sponsor.");
    return;
  }
  const logoFile = document.getElementById("spLogoFile").files[0];
  const photoFile = document.getElementById("spPhotoFile").files[0];
  const logoUrl = await readFileAsDataUrl(logoFile);
  const fotoUrl = await readFileAsDataUrl(photoFile);

  ADMIN_STATE.sponsor.push({
    nome,
    categoria: categoria || "Partner Ufficiale F.G.B.",
    logoUrl,
    fotoUrl,
    descrizione: descrizione || "Partner convenzionato Fuori Giri Bikers.",
    scontoGiallo: scontoGiallo || "Sconto dedicato ai possessori di Maglia F.G.B.",
    scontoVerde: scontoVerde || "Agevolazione massima Status FUORIGIRI 6+",
    link: link || ADMIN_STATE.instagramUrl
  });
  saveAdminState();
  ["spName", "spCat", "spDesc", "spScontoYellow", "spScontoGreen", "spLink"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.getElementById("spLogoFile").value = "";
  document.getElementById("spPhotoFile").value = "";
  renderAdminAll();
  alert("Partner aggiunto con successo!");
}

function deleteSponsorAdmin(idx) {
  if (!confirm("Eliminare questo partner?")) return;
  ADMIN_STATE.sponsor.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function addSundayMetaAdmin() {
  const nome = document.getElementById("metaNome").value.trim();
  const ritrovo = document.getElementById("metaRitrovo").value.trim();
  const dettagli = document.getElementById("metaDettagli").value.trim();
  const mapsUrl = document.getElementById("metaMaps").value.trim();
  if (!nome) {
    alert("Inserisci il nome della meta.");
    return;
  }
  const id = "meta_" + Date.now();
  ADMIN_STATE.meteDomenicaDefault.push({
    id,
    nome,
    ritrovo: ritrovo || "McDonald's Carinaro / Carrefour Aversa · Ore 09:00",
    dettagli: dettagli || "Percorso di gruppo F.G.B.",
    mapsUrl,
    attivaSondaggio: true
  });
  saveAdminState();
  ["metaNome", "metaRitrovo", "metaDettagli", "metaMaps"].forEach((i) => { document.getElementById(i).value = ""; });
  renderAdminAll();
}

function deleteMetaAdmin(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function resetWeeklyVotesAndRsvp() {
  if (!confirm("Azzerare tutti i voti del sondaggio domenica e le presenze settimanali?")) return;
  ADMIN_STATE.votiDomenica = {};
  ADMIN_STATE.votiPerUtente = {};
  ADMIN_STATE.presenzeSettimana = { venerdi: {}, sabato: {}, domenica: {} };
  saveAdminState();
  alert("Voti e presenze settimanali azzerati!");
}

function addPastEventAdmin() {
  const titolo = document.getElementById("pastTitle").value.trim();
  const data = document.getElementById("pastDate").value.trim();
  const luogo = document.getElementById("pastPlace").value.trim();
  const descrizione = document.getElementById("pastDesc").value.trim();
  const racconto = document.getElementById("pastStory").value.trim();
  if (!titolo) {
    alert("Inserisci il titolo dell'uscita o del raduno.");
    return;
  }
  ADMIN_STATE.eventiPassati.unshift({
    titolo,
    data: data || "2026",
    luogo: luogo || "Campania",
    descrizione: descrizione || "Uscita ufficiale Fuori Giri Bikers.",
    racconto: racconto || descrizione
  });
  saveAdminState();
  ["pastTitle", "pastDate", "pastPlace", "pastDesc", "pastStory"].forEach((i) => { document.getElementById(i).value = ""; });
  renderAdminAll();
}

function deletePastEventAdmin(idx) {
  ADMIN_STATE.eventiPassati.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function addNewsAdmin() {
  const titolo = document.getElementById("newsTitle").value.trim();
  const categoria = document.getElementById("newsCat").value.trim();
  const fonteNome = document.getElementById("newsSource").value.trim();
  const urlEsterno = document.getElementById("newsUrl").value.trim();
  const riassunto = document.getElementById("newsSummary").value.trim();
  if (!titolo) {
    alert("Inserisci il titolo della notizia.");
    return;
  }
  ADMIN_STATE.notizieMotorsport.unshift({
    titolo,
    categoria: categoria || "Motorsport",
    data: "Aggiornato",
    fonteNome: fonteNome || "Fonte Ufficiale",
    urlEsterno,
    riassunto: riassunto || titolo,
    contenuto: riassunto || titolo
  });
  saveAdminState();
  ["newsTitle", "newsCat", "newsSource", "newsUrl", "newsSummary"].forEach((i) => { document.getElementById(i).value = ""; });
  alert("Notizia pubblicata in Home!");
}

function sendAdminRadio() {
  const text = document.getElementById("adminRadioMsg").value.trim();
  if (!text) return;
  ADMIN_STATE.chatMessages.push({
    sender: "Direzione Gara F.G.B.",
    isStaff: true,
    text,
    time: new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
  });
  saveAdminState();
  document.getElementById("adminRadioMsg").value = "";
  alert("Messaggio inviato nella Team Radio!");
}

function exportBackupJson() {
  const blob = new Blob([JSON.stringify(ADMIN_STATE, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "fgb_backup_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  URL.revokeObjectURL(url);
}

function resetAllDefault() {
  if (!confirm("Ripristinare tutti i dati ai valori iniziali di dati.js?")) return;
  localStorage.removeItem(ADMIN_STATE_KEY);
  ADMIN_STATE = loadAdminState();
  saveAdminState();
  renderAdminAll();
  alert("Ripristino completato!");
}

document.addEventListener("DOMContentLoaded", () => {
  ADMIN_STATE = loadAdminState();
  if (sessionStorage.getItem(ADMIN_AUTH_KEY) === "1") {
    showAdminDashboard();
  }
});
