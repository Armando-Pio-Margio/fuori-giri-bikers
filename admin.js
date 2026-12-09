/* ==========================================================================
   FUORI GIRI BIKERS — ADMIN CONTROL PANEL ENGINE (v23.1 - WORKER API)
   ========================================================================== */

let ADMIN_STATE = null;
let ADMIN_SECRET = "";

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

function mergeAdminState(remote) {
  const base = JSON.parse(JSON.stringify(FGB_DATA));
  if (!remote || remote.empty || typeof remote !== "object") {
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
    ...remote,
    appConfig: {
      ...base.appConfig,
      ...(remote.appConfig || {}),
      sezioniVisibili: {
        ...base.appConfig.sezioniVisibili,
        ...((remote.appConfig && remote.appConfig.sezioniVisibili) || {})
      },
      clubShowcase: {
        ...base.appConfig.clubShowcase,
        ...((remote.appConfig && remote.appConfig.clubShowcase) || {})
      }
    },
    pitBoard: { ...base.pitBoard, ...(remote.pitBoard || {}) },
    eventiSettimanaliConfig: { ...base.eventiSettimanaliConfig, ...(remote.eventiSettimanaliConfig || {}) },
    membri: { ...base.membri, ...(remote.membri || {}) },
    pendingMembers: remote.pendingMembers || [],
    pendingPhotos: remote.pendingPhotos || [],
    chatMessages: remote.chatMessages || [],
    mercatinoApprovati: Array.isArray(remote.mercatinoApprovati) ? remote.mercatinoApprovati : (base.mercatinoDefault || []),
    mercatinoPending: remote.mercatinoPending || [],
    mercatinoInteractions: remote.mercatinoInteractions || []
  };
}

async function adminLogin() {
  const pass = (document.getElementById("adminPassInput").value || "").trim();
  const base = getWorkerUrl();
  if (!pass) {
    alert("Inserisci la password amministratore.");
    return;
  }
  if (!base) {
    alert("Worker Cloudflare non configurato.");
    return;
  }

  try {
    const authRes = await fetch(base + "/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin", password: pass })
    });
    if (!authRes.ok) {
      alert("Password Direzione Gara non valida.");
      return;
    }
    const authData = await authRes.json();
    if (!authData.ok) {
      alert("Password Direzione Gara non valida.");
      return;
    }

    ADMIN_SECRET = pass;
    sessionStorage.setItem("fgb_admin_secret", pass);

    const stateRes = await fetch(base + "/admin-state?t=" + Date.now(), {
      headers: { "X-Admin-Secret": ADMIN_SECRET },
      cache: "no-store"
    });
    const remote = stateRes.ok ? await stateRes.json() : null;
    ADMIN_STATE = mergeAdminState(remote);

    document.getElementById("adminLoginCard").style.display = "none";
    document.getElementById("adminWorkspace").style.display = "block";
    document.getElementById("adminSaveBar").style.display = "flex";
    document.getElementById("adminLogoutBtn").style.display = "inline-block";

    renderAdminAll();
  } catch (e) {
    alert("Errore di connessione al Worker Cloudflare.");
  }
}

function adminLogout() {
  ADMIN_SECRET = "";
  sessionStorage.removeItem("fgb_admin_secret");
  window.location.reload();
}

async function saveAllToCloud() {
  const base = getWorkerUrl();
  if (!base || !ADMIN_SECRET) {
    alert("Sessione admin non attiva.");
    return;
  }
  try {
    const res = await fetch(base + "/save", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Secret": ADMIN_SECRET
      },
      body: JSON.stringify(ADMIN_STATE)
    });
    if (!res.ok) {
      alert("Errore durante il salvataggio sul Worker.");
      return;
    }
    localStorage.setItem("fgb_cloud_live_v14", JSON.stringify(ADMIN_STATE));
    alert("Tutte le modifiche sono state salvate su Cloud ✓");
  } catch (e) {
    alert("Errore di rete durante il salvataggio.");
  }
}

/* ---------------- BACKUP & RIPRISTINO JSON ---------------- */
function downloadAdminBackupJson() {
  if (!ADMIN_STATE) return;
  const blob = new Blob([JSON.stringify(ADMIN_STATE, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fgb-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function restoreAdminBackupJson(fileInput) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || typeof parsed !== "object" || !parsed.membri) {
        alert("File JSON non valido.");
        return;
      }
      ADMIN_STATE = mergeAdminState(parsed);
      renderAdminAll();
      alert("Backup JSON caricato! Premi 'Salva Tutto su Cloud ✓' in basso per applicarlo.");
    } catch (err) {
      alert("Errore nella lettura del file JSON.");
    }
  };
  reader.readAsText(file);
}

/* ---------------- 1. PIT BOARD ---------------- */
function updatePitBoardFromInputs() {
  ADMIN_STATE.pitBoard.attivo = document.getElementById("admPitActive").checked;
  ADMIN_STATE.pitBoard.titolo = document.getElementById("admPitTitle").value;
  ADMIN_STATE.pitBoard.messaggio = document.getElementById("admPitMsg").value;
}

/* ---------------- 2. RADAR FOTOGRAFI VERIFICATI ---------------- */
function addPhotographer() {
  if (!Array.isArray(ADMIN_STATE.fotografiVerificati)) ADMIN_STATE.fotografiVerificati = [];
  ADMIN_STATE.fotografiVerificati.push({
    nome: "Nuovo Fotografo",
    spot: "Monte Faito",
    orario: "Dom 10:00 – 13:30",
    instagram: "https://www.instagram.com/"
  });
  renderAdminAll();
}

function removePhotographer(idx) {
  ADMIN_STATE.fotografiVerificati.splice(idx, 1);
  renderAdminAll();
}

/* ---------------- 3. SONDAGGIO METE DOMENICA ---------------- */
function addSundayMeta() {
  if (!Array.isArray(ADMIN_STATE.meteDomenicaDefault)) ADMIN_STATE.meteDomenicaDefault = [];
  ADMIN_STATE.meteDomenicaDefault.push({
    id: "meta_" + Date.now(),
    nome: "Nuova Meta",
    ritrovo: ADMIN_STATE.eventiSettimanaliConfig.domenicaDefaultOra || "Ore 09:00 · Carrefour / Rossotono (Aversa)",
    dettagli: "Percorso guidato e sosta di gruppo.",
    mapsUrl: "https://www.google.com/maps",
    attivaSondaggio: true
  });
  renderAdminAll();
}

function removeSundayMeta(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  renderAdminAll();
}

function resetWeeklyVotesAndRsvp() {
  if (!confirm("Azzerare tutti i voti del sondaggio domenica e le presenze della settimana?")) return;
  ADMIN_STATE.votiDomenica = {};
  ADMIN_STATE.votiPerUtente = {};
  ADMIN_STATE.presenzeSettimana = { venerdi: {}, sabato: {}, domenica: {} };
  renderAdminAll();
}

/* ---------------- 4. NOTIZIE MOTORSPORT ---------------- */
function addMotorsportNews() {
  if (!Array.isArray(ADMIN_STATE.notizieMotorsport)) ADMIN_STATE.notizieMotorsport = [];
  ADMIN_STATE.notizieMotorsport.unshift({
    titolo: "Nuova Notizia Paddock",
    categoria: "MotoGP",
    fonteNome: "Paddock F.G.B.",
    urlEsterno: "",
    riassunto: "Breve anticipazione dell'articolo...",
    contenuto: "Testo completo dell'articolo leggibile cliccando su Leggi Articolo Completo.",
    data: new Date().toLocaleDateString("it-IT")
  });
  renderAdminAll();
}

function removeMotorsportNews(idx) {
  ADMIN_STATE.notizieMotorsport.splice(idx, 1);
  renderAdminAll();
}

/* ---------------- 5. EVENTI PASSATI & MULTI-FOTO (BKLF) ---------------- */
function addPastEvent() {
  if (!Array.isArray(ADMIN_STATE.eventiPassati)) ADMIN_STATE.eventiPassati = [];
  ADMIN_STATE.eventiPassati.unshift({
    titolo: "Nuovo Raduno / Uscita",
    data: new Date().toLocaleDateString("it-IT"),
    luogo: "Campania",
    descrizione: "Breve descrizione visibile nella card.",
    racconto: "Racconto completo dell'evento con tutti i dettagli.",
    fotoUrl: "",
    galleriaFoto: []
  });
  renderAdminAll();
}

function removePastEvent(idx) {
  ADMIN_STATE.eventiPassati.splice(idx, 1);
  renderAdminAll();
}

function addPhotosToPastEvent(eventIdx, fileInput) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev || !fileInput || !fileInput.files || !fileInput.files.length) return;
  if (!Array.isArray(ev.galleriaFoto)) ev.galleriaFoto = [];

  const files = Array.from(fileInput.files);
  let loaded = 0;

  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = function (e) {
      const dataUrl = e.target.result;
      if (!ev.fotoUrl) {
        ev.fotoUrl = dataUrl;
      } else {
        ev.galleriaFoto.push(dataUrl);
      }
      loaded++;
      if (loaded === files.length) {
        fileInput.value = "";
        renderAdminAll();
        alert(`Caricate ${files.length} foto su "${ev.titolo}". Ricorda di premere Salva Tutto su Cloud ✓`);
      }
    };
    reader.readAsDataURL(file);
  });
}

function removeCoverPhotoFromPastEvent(eventIdx) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev) return;
  if (Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length > 0) {
    ev.fotoUrl = ev.galleriaFoto.shift();
  } else {
    ev.fotoUrl = "";
  }
  renderAdminAll();
}

function removeGalleryPhotoFromPastEvent(eventIdx, photoIdx) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev || !Array.isArray(ev.galleriaFoto)) return;
  ev.galleriaFoto.splice(photoIdx, 1);
  renderAdminAll();
}

/* ---------------- 6. SPONSOR & PARTNER ---------------- */
function addSponsor() {
  if (!Array.isArray(ADMIN_STATE.sponsor)) ADMIN_STATE.sponsor = [];
  ADMIN_STATE.sponsor.push({
    nome: "Nuovo Partner",
    categoria: "Servizi Moto",
    scontoGiallo: "Sconto Rider Maglia",
    scontoVerde: "Sconto Massimo FUORIGIRI 6+",
    descrizione: "Descrizione attività partner.",
    link: "",
    logoUrl: "",
    fotoUrl: ""
  });
  renderAdminAll();
}

function removeSponsor(idx) {
  ADMIN_STATE.sponsor.splice(idx, 1);
  renderAdminAll();
}

function uploadSponsorImage(idx, field, fileInput) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    ADMIN_STATE.sponsor[idx][field] = e.target.result;
    renderAdminAll();
  };
  reader.readAsDataURL(file);
}

/* ---------------- 7. MEMBRI & RICHIESTE ---------------- */
function approvePendingMember(idx) {
  const req = ADMIN_STATE.pendingMembers[idx];
  if (!req) return;
  const nextNum = String(Object.keys(ADMIN_STATE.membri).length + 1).padStart(3, "0");
  ADMIN_STATE.membri[req.username] = {
    nome: req.nome,
    nickname: req.nome.split(" ")[0],
    password: req.password || "fgb2026",
    numeroTessera: "FGB-" + nextNum,
    scadenzaPassaporto: "2028-12-31",
    spyLevel: "yellow",
    moto: "",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Rider Fuori Giri Bikers",
    medaglie: ["Rider Ufficiale"],
    fotoMagliaUrl: ""
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  renderAdminAll();
}

function rejectPendingMember(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  renderAdminAll();
}

function addNewMember() {
  const uname = prompt("Inserisci lo username (tutto minuscolo, senza spazi):");
  if (!uname) return;
  const clean = uname.trim().toLowerCase().replace(/\s+/g, "");
  if (ADMIN_STATE.membri[clean]) {
    alert("Username già esistente.");
    return;
  }
  const nextNum = String(Object.keys(ADMIN_STATE.membri).length + 1).padStart(3, "0");
  ADMIN_STATE.membri[clean] = {
    nome: clean.charAt(0).toUpperCase() + clean.slice(1),
    nickname: clean.charAt(0).toUpperCase() + clean.slice(1),
    password: "fgb" + new Date().getFullYear(),
    numeroTessera: "FGB-" + nextNum,
    scadenzaPassaporto: "2028-12-31",
    spyLevel: "yellow",
    moto: "",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Rider Fuori Giri Bikers",
    medaglie: ["Rider Ufficiale"],
    fotoMagliaUrl: ""
  };
  renderAdminAll();
}

function deleteMember(uname) {
  if (uname === "armando") {
    alert("Non puoi eliminare il profilo Founder principale.");
    return;
  }
  if (!confirm(`Eliminare il membro @${uname}?`)) return;
  delete ADMIN_STATE.membri[uname];
  renderAdminAll();
}

/* ---------------- 8 & 9. MERCATINO & GALLERY ---------------- */
function approveMercatino(idx) {
  const item = ADMIN_STATE.mercatinoPending[idx];
  if (!item) return;
  item.approvato = true;
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  renderAdminAll();
}

function rejectMercatino(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  renderAdminAll();
}

function removeApprovedMercatino(idx) {
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  renderAdminAll();
}

function approvePendingPhoto(idx) {
  const ph = ADMIN_STATE.pendingPhotos[idx];
  if (!ph) return;
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  renderAdminAll();
}

function rejectPendingPhoto(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  renderAdminAll();
}

function removeApprovedPhoto(idx) {
  ADMIN_STATE.galleryMomenti.splice(idx, 1);
  renderAdminAll();
}

/* ---------------- RENDER GENERALE ADMIN ---------------- */
function renderAdminAll() {
  if (!ADMIN_STATE) return;

  // Pit Board
  document.getElementById("admPitActive").checked = Boolean(ADMIN_STATE.pitBoard.attivo);
  document.getElementById("admPitTitle").value = ADMIN_STATE.pitBoard.titolo || "";
  document.getElementById("admPitMsg").value = ADMIN_STATE.pitBoard.messaggio || "";

  // Settimana
  document.getElementById("admWeekLabel").value = ADMIN_STATE.eventiSettimanaliConfig.settimana || "";
  document.getElementById("admDomOra").value = ADMIN_STATE.eventiSettimanaliConfig.domenicaDefaultOra || "";

  // Radar Fotografi
  const phMount = document.getElementById("admPhotographersList");
  phMount.innerHTML = (ADMIN_STATE.fotografiVerificati || []).map((f, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:var(--spia-green); font-size:0.84rem;">Fotografo #${i + 1}</strong>
        <button class="pill-exit" onclick="removePhotographer(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Nome Fotografo / Pagina</label>
          <input class="modern-input" type="text" value="${esc(f.nome)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].nome = this.value" />
        </div>
        <div>
          <label class="field-lbl">Spot / Curva (collegato al sondaggio)</label>
          <input class="modern-input" type="text" value="${esc(f.spot)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].spot = this.value" />
        </div>
        <div>
          <label class="field-lbl">Fascia Oraria</label>
          <input class="modern-input" type="text" value="${esc(f.orario)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].orario = this.value" />
        </div>
        <div>
          <label class="field-lbl">Link Instagram</label>
          <input class="modern-input" type="text" value="${esc(f.instagram || "")}" onchange="ADMIN_STATE.fotografiVerificati[${i}].instagram = this.value" />
        </div>
      </div>
    </div>
  `).join("");

  // Mete Domenica
  const meteMount = document.getElementById("admMeteList");
  meteMount.innerHTML = (ADMIN_STATE.meteDomenicaDefault || []).map((m, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <label style="display:flex; align-items:center; gap:6px; font-size:0.82rem; font-weight:800; color:#fff; cursor:pointer;">
          <input type="checkbox" ${m.attivaSondaggio !== false ? "checked" : ""} onchange="ADMIN_STATE.meteDomenicaDefault[${i}].attivaSondaggio = this.checked" />
          <span>Attiva nel Sondaggio: ${esc(m.nome)}</span>
        </label>
        <button class="pill-exit" onclick="removeSundayMeta(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(m.nome)}" placeholder="Nome Meta" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].nome = this.value" />
        <input class="modern-input" type="text" value="${esc(m.ritrovo)}" placeholder="Puntello e Orario" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].ritrovo = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(m.dettagli)}" placeholder="Dettagli percorso" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].dettagli = this.value" />
      <input class="modern-input" type="text" value="${esc(m.mapsUrl || "")}" placeholder="Link Google Maps" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].mapsUrl = this.value" />
    </div>
  `).join("");

  // Notizie Motorsport
  const newsMount = document.getElementById("admNewsList");
  newsMount.innerHTML = (ADMIN_STATE.notizieMotorsport || []).map((n, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff; font-size:0.84rem;">${esc(n.titolo)}</strong>
        <button class="pill-exit" onclick="removeMotorsportNews(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(n.titolo)}" placeholder="Titolo Notizia" onchange="ADMIN_STATE.notizieMotorsport[${i}].titolo = this.value" />
        <input class="modern-input" type="text" value="${esc(n.categoria || "")}" placeholder="Categoria (MotoGP / WorldSBK)" onchange="ADMIN_STATE.notizieMotorsport[${i}].categoria = this.value" />
        <input class="modern-input" type="text" value="${esc(n.fonteNome || "")}" placeholder="Nome Fonte" onchange="ADMIN_STATE.notizieMotorsport[${i}].fonteNome = this.value" />
        <input class="modern-input" type="text" value="${esc(n.urlEsterno || "")}" placeholder="Link esterno (opzionale)" onchange="ADMIN_STATE.notizieMotorsport[${i}].urlEsterno = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(n.riassunto)}" placeholder="Riassunto breve" onchange="ADMIN_STATE.notizieMotorsport[${i}].riassunto = this.value" />
      <textarea class="modern-input" rows="3" placeholder="Testo completo approfondimento" onchange="ADMIN_STATE.notizieMotorsport[${i}].contenuto = this.value">${esc(n.contenuto || "")}</textarea>
    </div>
  `).join("");

  // Eventi Passati (con Multi-Foto & Racconto)
  const pastMount = document.getElementById("admPastEventsList");
  pastMount.innerHTML = (ADMIN_STATE.eventiPassati || []).map((ev, i) => {
    const extraPhotos = Array.isArray(ev.galleriaFoto) ? ev.galleriaFoto : [];
    return `
      <div class="admin-item-box">
        <div class="row-between" style="margin-bottom:6px;">
          <strong style="color:var(--gp-cyan); font-size:0.86rem;">${esc(ev.titolo)}</strong>
          <button class="pill-exit" onclick="removePastEvent(${i})">Elimina Evento</button>
        </div>
        <div class="admin-grid-2">
          <input class="modern-input" type="text" value="${esc(ev.titolo)}" placeholder="Titolo Evento" onchange="ADMIN_STATE.eventiPassati[${i}].titolo = this.value" />
          <input class="modern-input" type="text" value="${esc(ev.data)}" placeholder="Data (es. 7 Giugno 2026)" onchange="ADMIN_STATE.eventiPassati[${i}].data = this.value" />
        </div>
        <input class="modern-input" type="text" value="${esc(ev.luogo)}" placeholder="Luogo" onchange="ADMIN_STATE.eventiPassati[${i}].luogo = this.value" />
        <input class="modern-input" type="text" value="${esc(ev.descrizione)}" placeholder="Descrizione breve card" onchange="ADMIN_STATE.eventiPassati[${i}].descrizione = this.value" />
        <textarea class="modern-input" rows="3" placeholder="Racconto esteso cliccando sull'evento..." onchange="ADMIN_STATE.eventiPassati[${i}].racconto = this.value">${esc(ev.racconto || "")}</textarea>

        <div style="margin-top:6px;">
          <label class="btn-outline-glass" style="display:inline-block; padding:7px 12px; font-size:0.74rem; cursor:pointer;">
            + Aggiungi Una o Più Foto all'Evento
            <input type="file" accept="image/*" multiple style="display:none;" onchange="addPhotosToPastEvent(${i}, this)" />
          </label>
        </div>

        <div class="thumb-strip">
          ${ev.fotoUrl ? `
            <div class="thumb-card" title="Copertina">
              <img src="${esc(ev.fotoUrl)}" alt="Copertina" />
              <button class="thumb-del" onclick="removeCoverPhotoFromPastEvent(${i})">✕</button>
            </div>
          ` : ""}
          ${extraPhotos.map((src, pIdx) => `
            <div class="thumb-card">
              <img src="${esc(src)}" alt="Foto ${pIdx + 1}" />
              <button class="thumb-del" onclick="removeGalleryPhotoFromPastEvent(${i}, ${pIdx})">✕</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");

  // Sponsor
  const spMount = document.getElementById("admSponsorsList");
  spMount.innerHTML = (ADMIN_STATE.sponsor || []).map((sp, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff; font-size:0.86rem;">${esc(sp.nome)}</strong>
        <button class="pill-exit" onclick="removeSponsor(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(sp.nome)}" placeholder="Nome Partner" onchange="ADMIN_STATE.sponsor[${i}].nome = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.categoria)}" placeholder="Categoria" onchange="ADMIN_STATE.sponsor[${i}].categoria = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.scontoGiallo)}" placeholder="Sconto Rider Maglia" onchange="ADMIN_STATE.sponsor[${i}].scontoGiallo = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.scontoVerde)}" placeholder="Sconto FUORIGIRI 6+" onchange="ADMIN_STATE.sponsor[${i}].scontoVerde = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(sp.descrizione)}" placeholder="Descrizione" onchange="ADMIN_STATE.sponsor[${i}].descrizione = this.value" />
      <input class="modern-input" type="text" value="${esc(sp.link || "")}" placeholder="Link Instagram / Sito" onchange="ADMIN_STATE.sponsor[${i}].link = this.value" />
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Carica Logo Partner</label>
          <input class="modern-input" type="file" accept="image/*" onchange="uploadSponsorImage(${i}, 'logoUrl', this)" />
        </div>
        <div>
          <label class="field-lbl">Carica Foto Copertina (opzionale)</label>
          <input class="modern-input" type="file" accept="image/*" onchange="uploadSponsorImage(${i}, 'fotoUrl', this)" />
        </div>
      </div>
    </div>
  `).join("");

  // Richieste Membri in Attesa
  const pendMemMount = document.getElementById("admPendingMembersList");
  const pendMems = ADMIN_STATE.pendingMembers || [];
  pendMemMount.innerHTML = pendMems.length ? pendMems.map((r, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">Richiesta: ${esc(r.nome)} (@${esc(r.username)})</strong>
          <div style="font-size:0.72rem; color:var(--muted);">Inviata il ${esc(r.date || "")}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingMember(${i})">Approva ✓</button>
          <button class="pill-exit" onclick="rejectPendingMember(${i})">Rifiuta</button>
        </div>
      </div>
    </div>
  `).join("") : "";

  // Lista Membri
  const memMount = document.getElementById("admMembersList");
  memMount.innerHTML = Object.entries(ADMIN_STATE.membri || {}).map(([uname, m]) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff;">${esc(m.nome)} (@${esc(uname)}) · ${esc(m.numeroTessera || "")}</strong>
        <button class="pill-exit" onclick="deleteMember('${esc(uname)}')">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Nome Completo</label>
          <input class="modern-input" type="text" value="${esc(m.nome)}" onchange="ADMIN_STATE.membri['${esc(uname)}'].nome = this.value" />
        </div>
        <div>
          <label class="field-lbl">Grado Convenzione</label>
          <select class="modern-input" onchange="ADMIN_STATE.membri['${esc(uname)}'].spyLevel = this.value">
            <option value="yellow" ${m.spyLevel !== "green" ? "selected" : ""}>Rider Maglia (Sconto Base)</option>
            <option value="green" ${m.spyLevel === "green" ? "selected" : ""}>Status FUORIGIRI 6+ (Sconto Massimo)</option>
          </select>
        </div>
        <div>
          <label class="field-lbl">Moto</label>
          <input class="modern-input" type="text" value="${esc(m.moto || "")}" onchange="ADMIN_STATE.membri['${esc(uname)}'].moto = this.value" />
        </div>
        <div>
          <label class="field-lbl">Password Accesso (lascia vuoto per non cambiare)</label>
          <input class="modern-input" type="text" value="${esc(m.password || "")}" placeholder="Nuova password..." onchange="ADMIN_STATE.membri['${esc(uname)}'].password = this.value" />
        </div>
      </div>
    </div>
  `).join("");

  // Mercatino
  const mktPend = ADMIN_STATE.mercatinoPending || [];
  document.getElementById("admMercatinoPendingList").innerHTML = mktPend.length ? mktPend.map((it, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">In attesa: ${esc(it.titolo)} (${esc(it.prezzo)})</strong>
          <div style="font-size:0.72rem; color:var(--muted);">Venditore: ${esc(it.venditore)} · WA: ${esc(it.contattoWa)}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approveMercatino(${i})">Approva</button>
          <button class="pill-exit" onclick="rejectMercatino(${i})">Scarta</button>
        </div>
      </div>
    </div>
  `).join("") : `<div style="font-size:0.76rem; color:var(--muted); margin-top:6px;">Nessun annuncio in attesa.</div>`;

  const mktApp = ADMIN_STATE.mercatinoApprovati || [];
  document.getElementById("admMercatinoApprovedList").innerHTML = mktApp.map((it, i) => `
    <div class="admin-item-box">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">${esc(it.titolo)} (${esc(it.prezzo)})</strong>
          <div style="font-size:0.72rem; color:var(--gp-cyan);">${esc(it.categoria)} · ${esc(it.venditore)}</div>
        </div>
        <button class="pill-exit" onclick="removeApprovedMercatino(${i})">Rimuovi</button>
      </div>
    </div>
  `).join("");

  // Gallery Scatti
  const phPend = ADMIN_STATE.pendingPhotos || [];
  document.getElementById("admPendingPhotosList").innerHTML = phPend.length ? phPend.map((p, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      ${p.img ? `<img src="${esc(p.img)}" alt="" style="max-height:110px; border-radius:8px; margin-bottom:6px;" />` : ""}
      <div class="row-between">
        <div>
          <strong style="color:#fff;">${esc(p.titolo)}</strong>
          <div style="font-size:0.72rem; color:var(--muted);">da ${esc(p.autore)}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingPhoto(${i})">Pubblica</button>
          <button class="pill-exit" onclick="rejectPendingPhoto(${i})">Scarta</button>
        </div>
      </div>
    </div>
  `).join("") : `<div style="font-size:0.76rem; color:var(--muted); margin-top:6px;">Nessuno scatto in attesa di approvazione.</div>`;

  const phApp = ADMIN_STATE.galleryMomenti || [];
  document.getElementById("admApprovedPhotosList").innerHTML = phApp.map((p, i) => `
    <div class="admin-item-box">
      <div class="row-between">
        <strong style="color:#fff;">${esc(p.titolo)} <span style="color:var(--muted); font-weight:400;">(${esc(p.autore)})</span></strong>
        <button class="pill-exit" onclick="removeApprovedPhoto(${i})">Rimuovi</button>
      </div>
    </div>
  `).join("");
}

/* ---------------- SESSIONE & AVVIO ADMIN ---------------- */
async function restoreAdminSessionIfSaved() {
  const savedSecret = sessionStorage.getItem("fgb_admin_secret");
  const base = getWorkerUrl();
  if (!savedSecret || !base) return;

  try {
    const stateRes = await fetch(base + "/admin-state?t=" + Date.now(), {
      headers: { "X-Admin-Secret": savedSecret },
      cache: "no-store"
    });
    if (!stateRes.ok) {
      sessionStorage.removeItem("fgb_admin_secret");
      return;
    }
    const remote = await stateRes.json();
    ADMIN_SECRET = savedSecret;
    ADMIN_STATE = mergeAdminState(remote);

    document.getElementById("adminLoginCard").style.display = "none";
    document.getElementById("adminWorkspace").style.display = "block";
    document.getElementById("adminSaveBar").style.display = "flex";
    document.getElementById("adminLogoutBtn").style.display = "inline-block";

    renderAdminAll();
  } catch (e) {}
}

document.addEventListener("DOMContentLoaded", () => {
  restoreAdminSessionIfSaved();
});
