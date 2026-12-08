/* ==========================================================================
   FUORI GIRI BIKERS — ADMIN PORTAL ENGINE (v14.0 - WORKER API)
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
    }
  } catch (e) {}
}

async function saveAdminState() {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(ADMIN_STATE));
  const base = getWorkerUrl();
  if (!base || !ADMIN_SESSION_KEY) return;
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
      alert("Sessione Admin non valida o scaduta. Ricarica la pagina e riaccedi.");
    }
  } catch (e) {
    alert("Errore di salvataggio sul cloud.");
  }
}

async function adminLogin() {
  const input = document.getElementById("adminPassInput");
  const pass = (input ? input.value : "").trim();
  const base = getWorkerUrl();
  if (!base) {
    alert("URL del Cloudflare Worker non configurato in dati.js.");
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
    document.getElementById("adminGate").style.display = "none";
    document.getElementById("adminPanel").style.display = "block";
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

function showAdminSection(secId, btnEl) {
  document.querySelectorAll(".admin-section").forEach((s) => {
    s.classList.toggle("active", s.id === "sec-" + secId);
  });
  document.querySelectorAll(".admin-nav-btn").forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
}

function readImageFile(fileInput, callback) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) {
    callback("");
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => callback(e.target.result || "");
  reader.onerror = () => callback("");
  reader.readAsDataURL(file);
}

function renderPitAndConfig() {
  const pb = ADMIN_STATE.pitBoard || { attivo: false, titolo: "", messaggio: "" };
  const pitAttivo = document.getElementById("pitAttivo");
  const pitTitolo = document.getElementById("pitTitolo");
  const pitMsg = document.getElementById("pitMsg");
  if (pitAttivo) pitAttivo.checked = Boolean(pb.attivo);
  if (pitTitolo) pitTitolo.value = pb.titolo || "";
  if (pitMsg) pitMsg.value = pb.messaggio || "";

  const cfg = ADMIN_STATE.appConfig;
  const sc = cfg.clubShowcase;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  setVal("cfgHeroKicker", cfg.heroKicker);
  setVal("cfgHeroTitle", cfg.heroTitlePrefix);
  setVal("cfgHeroSub", cfg.heroSubtitle);
  setVal("cfgRitrovoBase", cfg.ritrovoBase);
  setVal("cfgWaNum", ADMIN_STATE.whatsappNumero);
  setVal("cfgIgUrl", ADMIN_STATE.instagramUrl);
  setVal("cfgKpiAnni", sc.kpiAnni);
  setVal("cfgKpiAnniSub", sc.kpiAnniSub);
  setVal("cfgKpiUscite", sc.kpiUsciteTotali);
  setVal("cfgKpiUsciteSub", sc.kpiUsciteSub);
  setVal("cfgScBadge", sc.badge);
  setVal("cfgScTitolo", sc.titolo);
  setVal("cfgScDesc", sc.descrizione);
  setVal("cfgScPunti", (sc.puntiForza || []).join("\n"));

  const mktAct = document.getElementById("cfgMercatinoAttivo");
  if (mktAct) mktAct.checked = cfg.mercatinoAttivo !== false;

  const vis = cfg.sezioniVisibili || {};
  const visMount = document.getElementById("sezioniVisibiliMount");
  if (visMount) {
    const defs = [
      ["home", "Home / Pit Lane"],
      ["regolamento", "Squadra & Regole"],
      ["cruscotto", "Passaporto & Box"],
      ["sponsor", "Partner & Mercatino"],
      ["eventi", "Sondaggi & Roadbook"],
      ["fuorigiri", "Modalità FUORIGIRI 6+"]
    ];
    visMount.innerHTML = defs.map(([k, lbl]) => `
      <label class="check-row">
        <input type="checkbox" id="visSec-${k}" ${vis[k] !== false ? "checked" : ""} />
        <span>${esc(lbl)}</span>
      </label>
    `).join("");
  }
}

async function savePitAndConfig() {
  ADMIN_STATE.pitBoard = {
    attivo: Boolean(document.getElementById("pitAttivo").checked),
    titolo: document.getElementById("pitTitolo").value.trim(),
    messaggio: document.getElementById("pitMsg").value.trim()
  };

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
  cfg.clubShowcase.puntiForza = document.getElementById("cfgScPunti").value.split("\n").map((s) => s.trim()).filter(Boolean);
  cfg.mercatinoAttivo = Boolean(document.getElementById("cfgMercatinoAttivo").checked);

  cfg.sezioniVisibili = cfg.sezioniVisibili || {};
  ["home", "regolamento", "cruscotto", "sponsor", "eventi", "fuorigiri"].forEach((k) => {
    const el = document.getElementById("visSec-" + k);
    if (el) cfg.sezioniVisibili[k] = Boolean(el.checked);
  });

  await saveAdminState();
  alert("Pit Board e Configurazione salvati sul cloud per tutti gli utenti!");
}

function renderAdminMembers() {
  const pendMount = document.getElementById("pendingMembersMount");
  if (pendMount) {
    const list = ADMIN_STATE.pendingMembers || [];
    if (!list.length) {
      pendMount.innerHTML = `<div class="muted-small">Nessuna richiesta di iscrizione in attesa.</div>`;
    } else {
      pendMount.innerHTML = list.map((req, idx) => `
        <div class="admin-item-card">
          <div class="row-between">
            <div>
              <strong>${esc(req.nome)}</strong> <span class="muted-small">(@${esc(req.username)})</span>
              <div class="muted-small">Richiesta del ${esc(req.date || "")}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="btn-save" onclick="approveMemberRequest(${idx})">Approva</button>
              <button class="btn-del" onclick="rejectMemberRequest(${idx})">Rifiuta</button>
            </div>
          </div>
        </div>
      `).join("");
    }
  }

  const listMount = document.getElementById("membersListMount");
  if (listMount) {
    const entries = Object.entries(ADMIN_STATE.membri || {});
    listMount.innerHTML = entries.map(([uname, m]) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div>
            <strong>${esc(m.nome)}</strong> <span class="muted-small">(@${esc(uname)} · ${esc(m.numeroTessera || "")})</span>
            <div class="muted-small">${esc(m.moto || "")} ${m.motoAnno ? `(${esc(m.motoAnno)})` : ""}</div>
            <div class="muted-small">Medaglie: ${(m.medaglie || []).join(", ") || "Nessuna"}</div>
          </div>
          <span class="badge-level ${m.spyLevel === "green" ? "green" : "yellow"}">
            ${m.spyLevel === "green" ? "FUORIGIRI 6+" : "Rider Maglia"}
          </span>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
          <button class="btn-save" onclick="toggleMemberGrade('${esc(uname)}')">Cambia Grado (Maglia / 6+)</button>
          <button class="btn-del" onclick="deleteMember('${esc(uname)}')">Rimuovi</button>
        </div>
      </div>
    `).join("");
  }
}

async function approveMemberRequest(idx) {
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
    medaglie: ["Membro Fondatore"],
    fotoMagliaUrl: ""
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  await saveAdminState();
  renderAdminMembers();
  alert(`Membro @${u} approvato e salvato!`);
}

async function rejectMemberRequest(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  await saveAdminState();
  renderAdminMembers();
}

async function addOrUpdateMember() {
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
      numeroTessera: tessera || existing.numeroTessera || "FGB-NEW",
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
    await saveAdminState();
    renderAdminMembers();
    ["mNome", "mUsername", "mPassword", "mTessera", "mMoto", "mMotoAnno", "mMotoScarico", "mMotoGomme", "mMotoMod", "mBio", "mMedaglie"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const fEl = document.getElementById("mFotoFile");
    if (fEl) fEl.value = "";
    alert(`Scheda membro @${username} salvata!`);
  });
}

async function toggleMemberGrade(uname) {
  const m = ADMIN_STATE.membri[uname];
  if (!m) return;
  m.spyLevel = m.spyLevel === "green" ? "yellow" : "green";
  await saveAdminState();
  renderAdminMembers();
}

async function deleteMember(uname) {
  if (!confirm(`Eliminare il membro @${uname}?`)) return;
  delete ADMIN_STATE.membri[uname];
  await saveAdminState();
  renderAdminMembers();
}

function renderAdminSponsors() {
  const mount = document.getElementById("sponsorsListMount");
  if (!mount) return;
  const list = ADMIN_STATE.sponsor || [];
  mount.innerHTML = list.map((sp, idx) => `
    <div class="admin-item-card">
      <div class="row-between">
        <div>
          <strong>${esc(sp.nome)}</strong> <span class="muted-small">(${esc(sp.categoria)})</span>
          <div class="muted-small">Maglia: ${esc(sp.scontoGiallo)} · 6+: ${esc(sp.scontoVerde)}</div>
        </div>
        <button class="btn-del" onclick="deleteSponsor(${idx})">Elimina</button>
      </div>
    </div>
  `).join("");
}

async function addSponsor() {
  const nome = document.getElementById("spNome").value.trim();
  const categoria = document.getElementById("spCat").value.trim();
  const scontoGiallo = document.getElementById("spGiallo").value.trim();
  const scontoVerde = document.getElementById("spVerde").value.trim();
  const descrizione = document.getElementById("spDesc").value.trim();
  const link = document.getElementById("spLink").value.trim();
  if (!nome) {
    alert("Inserisci il nome del Partner.");
    return;
  }

  readImageFile(document.getElementById("spLogoFile"), (logoUrl) => {
    readImageFile(document.getElementById("spFotoFile"), async (fotoUrl) => {
      ADMIN_STATE.sponsor.push({
        nome,
        categoria: categoria || "Partner Ufficiale",
        scontoGiallo: scontoGiallo || "Sconto Rider Maglia",
        scontoVerde: scontoVerde || "Sconto Max FUORIGIRI 6+",
        descrizione: descrizione || "Convenzione attiva per i membri F.G.B.",
        link,
        logoUrl,
        fotoUrl
      });
      await saveAdminState();
      renderAdminSponsors();
      ["spNome", "spCat", "spGiallo", "spVerde", "spDesc", "spLink"].forEach((id) => {
        document.getElementById(id).value = "";
      });
      document.getElementById("spLogoFile").value = "";
      document.getElementById("spFotoFile").value = "";
      alert("Partner aggiunto!");
    });
  });
}

async function deleteSponsor(idx) {
  ADMIN_STATE.sponsor.splice(idx, 1);
  await saveAdminState();
  renderAdminSponsors();
}

function renderAdminMercatino() {
  const pendMount = document.getElementById("mktPendingMount");
  if (pendMount) {
    const list = ADMIN_STATE.mercatinoPending || [];
    if (!list.length) {
      pendMount.innerHTML = `<div class="muted-small">Nessun annuncio mercatino in attesa di approvazione.</div>`;
    } else {
      pendMount.innerHTML = list.map((it, idx) => `
        <div class="admin-item-card">
          <div class="row-between">
            <div>
              <strong>${esc(it.titolo)}</strong> — <span style="color:#ffd000; font-weight:800;">${esc(it.prezzo)}</span>
              <div class="muted-small">${esc(it.categoria)} · Venditore: ${esc(it.venditore)} (WA: ${esc(it.contattoWa)})</div>
              <div class="muted-small">${esc(it.descrizione)}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="btn-save" onclick="approveMercatinoItem(${idx})">Approva</button>
              <button class="btn-del" onclick="rejectMercatinoItem(${idx})">Scarta</button>
            </div>
          </div>
        </div>
      `).join("");
    }
  }

  const appMount = document.getElementById("mktApprovedMount");
  if (appMount) {
    const list = ADMIN_STATE.mercatinoApprovati || [];
    appMount.innerHTML = list.map((it, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div>
            <strong>${esc(it.titolo)}</strong> — <span style="color:#00e676; font-weight:800;">${esc(it.prezzo)}</span>
            <div class="muted-small">${esc(it.categoria)} · Venditore: ${esc(it.venditore)}</div>
          </div>
          <button class="btn-del" onclick="deleteApprovedMercatino(${idx})">Rimuovi</button>
        </div>
      </div>
    `).join("");
  }

  const logMount = document.getElementById("mktInteractionsMount");
  if (logMount) {
    const logs = ADMIN_STATE.mercatinoInteractions || [];
    logMount.innerHTML = logs.length ? logs.map((l) => `
      <div class="admin-item-card">
        <div class="muted-small"><strong>${esc(l.interessato)}</strong> ha cliccato Contatta su <strong>${esc(l.itemTitolo)}</strong> (${esc(l.venditore)}) · ${esc(l.timestamp)}</div>
      </div>
    `).join("") : `<div class="muted-small">Nessun click di contatto registrato finora.</div>`;
  }
}

async function approveMercatinoItem(idx) {
  const item = (ADMIN_STATE.mercatinoPending || [])[idx];
  if (!item) return;
  item.approvato = true;
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState();
  renderAdminMercatino();
}

async function rejectMercatinoItem(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  await saveAdminState();
  renderAdminMercatino();
}

async function deleteApprovedMercatino(idx) {
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  await saveAdminState();
  renderAdminMercatino();
}

async function addAdminMercatinoItem() {
  const titolo = document.getElementById("admMktTitolo").value.trim();
  const categoria = document.getElementById("admMktCat").value;
  const prezzo = document.getElementById("admMktPrezzo").value.trim();
  const descrizione = document.getElementById("admMktDesc").value.trim();
  const venditore = document.getElementById("admMktVenditore").value.trim();
  const contattoWa = document.getElementById("admMktWa").value.replace(/\D/g, "");
  if (!titolo || !prezzo) {
    alert("Inserisci almeno Titolo e Prezzo.");
    return;
  }
  readImageFile(document.getElementById("admMktFotoFile"), async (fotoUrl) => {
    ADMIN_STATE.mercatinoApprovati.unshift({
      id: "mkt_" + Date.now(),
      titolo,
      categoria,
      prezzo,
      descrizione: descrizione || "Annuncio ufficiale F.G.B.",
      venditore: venditore || "Staff F.G.B.",
      contattoWa: contattoWa || ADMIN_STATE.whatsappNumero,
      fotoUrl,
      data: new Date().toLocaleDateString("it-IT"),
      approvato: true
    });
    await saveAdminState();
    renderAdminMercatino();
    ["admMktTitolo", "admMktPrezzo", "admMktDesc", "admMktVenditore", "admMktWa"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("admMktFotoFile").value = "";
    alert("Annuncio pubblicato nel Mercatino!");
  });
}

function renderAdminPollsAndEvents() {
  const wCfg = ADMIN_STATE.eventiSettimanaliConfig;
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  setV("wkSettimana", wCfg.settimana);
  setV("wkVenTitolo", wCfg.venerdi.titolo);
  setV("wkVenOra", wCfg.venerdi.orario);
  setV("wkSabTitolo", wCfg.sabato.titolo);
  setV("wkSabOra", wCfg.sabato.orario);
  setV("wkDomOra", wCfg.domenicaDefaultOra);

  const metaMount = document.getElementById("meteListMount");
  if (metaMount) {
    const votes = ADMIN_STATE.votiDomenica || {};
    metaMount.innerHTML = (ADMIN_STATE.meteDomenicaDefault || []).map((m, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div>
            <strong>${esc(m.nome)}</strong> <span class="muted-small">(${votes[m.id] || 0} voti)</span>
            <div class="muted-small">${esc(m.ritrovo)}</div>
          </div>
          <button class="btn-del" onclick="deleteMeta(${idx})">Rimuovi</button>
        </div>
      </div>
    `).join("");
  }

  const evMount = document.getElementById("futureEventsListMount");
  if (evMount) {
    evMount.innerHTML = (ADMIN_STATE.eventiFuturi || []).map((ev, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div>
            <strong>${esc(ev.titolo)}</strong> <span class="muted-small">(${esc(ev.data)} · ${esc(ev.luogo)})</span>
          </div>
          <button class="btn-del" onclick="deleteFutureEvent(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

async function saveWeeklyConfig() {
  const wCfg = ADMIN_STATE.eventiSettimanaliConfig;
  wCfg.settimana = document.getElementById("wkSettimana").value.trim();
  wCfg.venerdi.titolo = document.getElementById("wkVenTitolo").value.trim();
  wCfg.venerdi.orario = document.getElementById("wkVenOra").value.trim();
  wCfg.sabato.titolo = document.getElementById("wkSabTitolo").value.trim();
  wCfg.sabato.orario = document.getElementById("wkSabOra").value.trim();
  wCfg.domenicaDefaultOra = document.getElementById("wkDomOra").value.trim();
  await saveAdminState();
  alert("Programma settimanale salvato!");
}

async function addMetaDomenica() {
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
    ritrovo: ritrovo || "Puntello da definire",
    dettagli: dettagli || "Uscita domenicale F.G.B.",
    mapsUrl,
    attivaSondaggio: true
  });
  ADMIN_STATE.votiDomenica[id] = 0;
  await saveAdminState();
  renderAdminPollsAndEvents();
  ["metaNome", "metaRitrovo", "metaDettagli", "metaMaps"].forEach((x) => { document.getElementById(x).value = ""; });
}

async function deleteMeta(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  await saveAdminState();
  renderAdminPollsAndEvents();
}

async function addFutureEvent() {
  const titolo = document.getElementById("evTitolo").value.trim();
  const data = document.getElementById("evData").value.trim();
  const luogo = document.getElementById("evLuogo").value.trim();
  const descrizione = document.getElementById("evDesc").value.trim();
  if (!titolo) return;
  ADMIN_STATE.eventiFuturi.push({ titolo, data, luogo, descrizione });
  await saveAdminState();
  renderAdminPollsAndEvents();
  ["evTitolo", "evData", "evLuogo", "evDesc"].forEach((x) => { document.getElementById(x).value = ""; });
}

async function deleteFutureEvent(idx) {
  ADMIN_STATE.eventiFuturi.splice(idx, 1);
  await saveAdminState();
  renderAdminPollsAndEvents();
}

function renderAdminNewsAndMedia() {
  const newsMount = document.getElementById("newsListMount");
  if (newsMount) {
    newsMount.innerHTML = (ADMIN_STATE.notizieMotorsport || []).map((n, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div>
            <strong>${esc(n.titolo)}</strong> <span class="muted-small">(${esc(n.fonteNome || n.categoria || "")})</span>
          </div>
          <button class="btn-del" onclick="deleteMotorsportNews(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const pastMount = document.getElementById("pastEventsListMount");
  if (pastMount) {
    pastMount.innerHTML = (ADMIN_STATE.eventiPassati || []).map((ev, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div><strong>${esc(ev.titolo)}</strong> <span class="muted-small">(${esc(ev.data)})</span></div>
          <button class="btn-del" onclick="deletePastEvent(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }

  const pendPhotos = document.getElementById("pendingPhotosMount");
  if (pendPhotos) {
    const list = ADMIN_STATE.pendingPhotos || [];
    pendPhotos.innerHTML = list.length ? list.map((p, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div><strong>${esc(p.titolo)}</strong> <span class="muted-small">di ${esc(p.autore || "Rider")}</span></div>
          <div style="display:flex; gap:6px;">
            <button class="btn-save" onclick="approveGalleryPhoto(${idx})">Approva</button>
            <button class="btn-del" onclick="rejectGalleryPhoto(${idx})">Scarta</button>
          </div>
        </div>
      </div>
    `).join("") : `<div class="muted-small">Nessuna foto in attesa.</div>`;
  }

  const galMount = document.getElementById("approvedGalleryMount");
  if (galMount) {
    galMount.innerHTML = (ADMIN_STATE.galleryMomenti || []).map((p, idx) => `
      <div class="admin-item-card">
        <div class="row-between">
          <div><strong>${esc(p.titolo)}</strong> <span class="muted-small">(${esc(p.autore || "")})</span></div>
          <button class="btn-del" onclick="deleteGalleryPhoto(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

async function addMotorsportNews() {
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
  await saveAdminState();
  renderAdminNewsAndMedia();
  ["newsTitolo", "newsCat", "newsFonte", "newsUrl", "newsRiassunto", "newsContenuto"].forEach((id) => {
    document.getElementById(id).value = "";
  });
}

async function deleteMotorsportNews(idx) {
  ADMIN_STATE.notizieMotorsport.splice(idx, 1);
  await saveAdminState();
  renderAdminNewsAndMedia();
}

async function addPastEvent() {
  const titolo = document.getElementById("pastTitolo").value.trim();
  const data = document.getElementById("pastData").value.trim();
  const luogo = document.getElementById("pastLuogo").value.trim();
  const descrizione = document.getElementById("pastDesc").value.trim();
  const racconto = document.getElementById("pastRacconto").value.trim();
  if (!titolo) return;

  readImageFile(document.getElementById("pastFotoFile"), async (fotoUrl) => {
    ADMIN_STATE.eventiPassati.unshift({ titolo, data, luogo, descrizione, racconto, fotoUrl });
    await saveAdminState();
    renderAdminNewsAndMedia();
    ["pastTitolo", "pastData", "pastLuogo", "pastDesc", "pastRacconto"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("pastFotoFile").value = "";
  });
}

async function deletePastEvent(idx) {
  ADMIN_STATE.eventiPassati.splice(idx, 1);
  await saveAdminState();
  renderAdminNewsAndMedia();
}

async function approveGalleryPhoto(idx) {
  const ph = (ADMIN_STATE.pendingPhotos || [])[idx];
  if (!ph) return;
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState();
  renderAdminNewsAndMedia();
}

async function rejectGalleryPhoto(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  await saveAdminState();
  renderAdminNewsAndMedia();
}

async function deleteGalleryPhoto(idx) {
  ADMIN_STATE.galleryMomenti.splice(idx, 1);
  await saveAdminState();
  renderAdminNewsAndMedia();
}

function renderAdminChatAndSystem() {
  const chatMount = document.getElementById("adminChatLogMount");
  if (chatMount) {
    const msgs = ADMIN_STATE.chatMessages || [];
    chatMount.innerHTML = msgs.length ? msgs.map((m) => `
      <div class="admin-item-card">
        <strong>${esc(m.sender)}</strong> <span class="muted-small">(${esc(m.time || "")})</span>: ${esc(m.text)}
      </div>
    `).join("") : `<div class="muted-small">Nessun messaggio nella bacheca live.</div>`;
  }

  const rawBox = document.getElementById("rawJsonExport");
  if (rawBox) rawBox.value = JSON.stringify(ADMIN_STATE, null, 2);
}

async function sendAdminStaffMessage() {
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
  await saveAdminState();
  renderAdminChatAndSystem();
}

async function clearChatMessages() {
  if (!confirm("Svuotare tutti i messaggi della bacheca live?")) return;
  ADMIN_STATE.chatMessages = [];
  await saveAdminState();
  renderAdminChatAndSystem();
}

async function resetAllToDefault() {
  if (!confirm("Ripristinare tutti i dati ai valori base del codice?")) return;
  ADMIN_STATE = mergeWithBase(null);
  await saveAdminState();
  renderAdminAll();
  alert("Stato ripristinato ai valori base!");
}

function renderAdminAll() {
  renderPitAndConfig();
  renderAdminMembers();
  renderAdminSponsors();
  renderAdminMercatino();
  renderAdminPollsAndEvents();
  renderAdminNewsAndMedia();
  renderAdminChatAndSystem();
}

document.addEventListener("DOMContentLoaded", async () => {
  ADMIN_STATE = loadAdminStateLocal();
  if (ADMIN_SESSION_KEY && getWorkerUrl()) {
    await loadAdminFromCloud();
    document.getElementById("adminGate").style.display = "none";
    document.getElementById("adminPanel").style.display = "block";
    renderAdminAll();
  }
});
