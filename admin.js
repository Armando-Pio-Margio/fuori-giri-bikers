/* ==========================================================================
   FUORI GIRI BIKERS — DIREZIONE GARA ADMIN ENGINE (v13.0)
   Password Admin: 22072009nina
   ========================================================================== */

const ADMIN_PASS_DEFAULT = "22072009nina";
const ADMIN_STATE_KEY = "fgb_cloud_live_v13";
const ADMIN_AUTH_KEY = "fgb_admin_logged_v13";

let ADMIN_STATE = null;

function escAdmin(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getAdminFirebaseUrl() {
  const cfg = window.FGB_FIREBASE_CONFIG;
  if (!cfg || !cfg.databaseURL) return null;
  return cfg.databaseURL.replace(/\/$/, "") + "/fgb_cockpit_state.json";
}

function mergeAdminWithBase(saved) {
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
    const raw = localStorage.getItem(ADMIN_STATE_KEY);
    if (raw) return mergeAdminWithBase(JSON.parse(raw));
  } catch (e) {}
  return mergeAdminWithBase(null);
}

async function syncAdminFromCloud() {
  const url = getAdminFirebaseUrl();
  const badge = document.getElementById("cloudStatusBadge");
  if (!url) {
    if (badge) badge.textContent = "Modalità Locale Attiva · Incolla databaseURL di Firebase in dati.js per sincronizzare tutti i telefoni.";
    return;
  }
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === "object") {
        ADMIN_STATE = mergeAdminWithBase(data);
        localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(ADMIN_STATE));
        renderAdminAll();
      }
      if (badge) badge.innerHTML = `<span style="color:var(--spia-green); font-weight:800;">● Cloud Firebase Connesso &amp; Sincronizzato</span>`;
    }
  } catch (e) {
    if (badge) badge.textContent = "Connessione Cloud non raggiungibile al momento (salvataggio locale attivo).";
  }
}

async function saveAdminState() {
  localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(ADMIN_STATE));
  const url = getAdminFirebaseUrl();
  if (!url) return;
  try {
    await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ADMIN_STATE)
    });
  } catch (e) {
    console.warn("Errore sync Firebase:", e);
  }
}

function doAdminLogin() {
  const val = (document.getElementById("adminPassInput").value || "").trim();
  if (val !== ADMIN_PASS_DEFAULT) {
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
  syncAdminFromCloud();
}

function renderAdminAll() {
  const mktCheck = document.getElementById("admMercatinoActive");
  if (mktCheck) mktCheck.checked = ADMIN_STATE.appConfig.mercatinoAttivo !== false;

  const mktPendingMount = document.getElementById("adminPendingMercatinoMount");
  if (mktPendingMount) {
    const pend = ADMIN_STATE.mercatinoPending || [];
    if (!pend.length) {
      mktPendingMount.innerHTML = `<div style="font-size:0.74rem; color:var(--muted);">Nessun annuncio in attesa di approvazione.</div>`;
    } else {
      mktPendingMount.innerHTML = pend.map((it, idx) => `
        <div style="padding:9px; border-radius:10px; border:1px solid var(--spia-yellow); margin-top:6px;">
          ${it.fotoUrl ? `<img src="${escAdmin(it.fotoUrl)}" alt="" style="width:100%; max-height:130px; object-fit:cover; border-radius:8px; margin-bottom:6px;" />` : ""}
          <div class="row-between">
            <strong style="font-size:0.84rem; color:#fff;">${escAdmin(it.titolo)} (${escAdmin(it.prezzo)})</strong>
            <span class="pill-tag gold">${escAdmin(it.categoria)}</span>
          </div>
          <div style="font-size:0.72rem; color:var(--gp-cyan);">Venditore: ${escAdmin(it.venditore)} · WA: ${escAdmin(it.contattoWa)}</div>
          <p class="item-desc" style="margin:4px 0 6px;">${escAdmin(it.descrizione)}</p>
          <div style="display:flex; gap:6px;">
            <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approveMercatinoItem(${idx})">Approva &amp; Pubblica</button>
            <button class="btn-outline-glass" style="padding:6px 10px; font-size:0.72rem;" onclick="rejectMercatinoItem(${idx})">Rifiuta</button>
          </div>
        </div>
      `).join("");
    }
  }

  const mktAppMount = document.getElementById("adminApprovedMercatinoMount");
  if (mktAppMount) {
    const appr = ADMIN_STATE.mercatinoApprovati || [];
    if (!appr.length) {
      mktAppMount.innerHTML = `<div style="font-size:0.74rem; color:var(--muted);">Nessun annuncio attivo nel mercatino.</div>`;
    } else {
      mktAppMount.innerHTML = appr.map((it, idx) => {
        const clicks = (ADMIN_STATE.mercatinoInteractions || []).filter((x) => x.itemId === it.id).length;
        return `
          <div class="row-between" style="padding:8px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
            <div>
              <strong style="font-size:0.82rem; color:#fff;">${escAdmin(it.titolo)} (${escAdmin(it.prezzo)})</strong>
              <div style="font-size:0.7rem; color:var(--gp-cyan);">di ${escAdmin(it.venditore)} · <span style="color:var(--spia-green); font-weight:800;">${clicks} contatti ricevuti</span></div>
            </div>
            <button class="btn-outline-glass" style="padding:5px 9px; font-size:0.7rem; border-color:var(--gp-red); color:#ff6b6b;" onclick="deleteApprovedMercatinoItem(${idx})">Rimuovi</button>
          </div>
        `;
      }).join("");
    }
  }

  const mktStatsMount = document.getElementById("adminMercatinoStatsMount");
  if (mktStatsMount) {
    const logs = ADMIN_STATE.mercatinoInteractions || [];
    if (!logs.length) {
      mktStatsMount.innerHTML = `<div style="font-size:0.74rem; color:var(--muted);">Nessun contatto registrato ancora sugli annunci.</div>`;
    } else {
      mktStatsMount.innerHTML = logs.slice(0, 15).map((lg) => `
        <div style="padding:6px 8px; border-radius:8px; background:rgba(255,255,255,0.03); border:1px solid var(--line); margin-top:5px; font-size:0.72rem;">
          <strong style="color:var(--gp-cyan);">${escAdmin(lg.interessato)}</strong> ha contattato <strong>${escAdmin(lg.venditore)}</strong> per <em>"${escAdmin(lg.itemTitolo)}"</em>
          <span style="color:var(--muted); float:right;">${escAdmin(lg.timestamp)}</span>
        </div>
      `).join("");
    }
  }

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

function toggleMercatinoActive(isActive) {
  ADMIN_STATE.appConfig.mercatinoAttivo = Boolean(isActive);
  saveAdminState();
}

function approveMercatinoItem(idx) {
  const item = ADMIN_STATE.mercatinoPending[idx];
  if (!item) return;
  item.approvato = true;
  if (!ADMIN_STATE.mercatinoApprovati) ADMIN_STATE.mercatinoApprovati = [];
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function rejectMercatinoItem(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

function deleteApprovedMercatinoItem(idx) {
  if (!confirm("Rimuovere questo annuncio dal Mercatino?")) return;
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  saveAdminState();
  renderAdminAll();
}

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
    scadenzaPassaporto: "2028-12-31",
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
    scadenzaPassaporto: "2028-12-31",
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
    ritrovo: ritrovo || "Puntello Aversa · Ore 08:45",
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
  ADMIN_STATE = mergeAdminWithBase(null);
  saveAdminState();
  renderAdminAll();
  alert("Ripristino completato!");
}

document.addEventListener("DOMContentLoaded", () => {
  ADMIN_STATE = loadAdminStateLocal();
  if (sessionStorage.getItem(ADMIN_AUTH_KEY) === "1") {
    showAdminDashboard();
  }
});
