// Fuori Giri Bikers · Pannello Admin v25.0 + Checklist Intelligente
const ADMIN_STORAGE_KEY = "fgb_cockpit_state_v25";

function getAdminState() {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(FGB_CONFIG.defaultState));
    return Object.assign(JSON.parse(JSON.stringify(FGB_CONFIG.defaultState)), JSON.parse(raw));
  } catch (e) {
    return JSON.parse(JSON.stringify(FGB_CONFIG.defaultState));
  }
}

function saveAdminState(st) {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(st));
  renderAdminAll();
}

function showAdminMsg(text) {
  const el = document.getElementById("adminToast");
  if (!el) return;
  el.textContent = text;
  el.style.display = "block";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.display = "none"; }, 2600);
}

// Checklist Intelligente: elenca cio che manca e scompare da sola quando tutto e compilato
function computeMissingChecklist(st) {
  const missing = [];
  const stats = st.clubStats || {};
  if (!stats.eventiRaduni || Number(stats.eventiRaduni) <= 0) {
    missing.push("Numero reale Eventi & Raduni nel Club (attualmente 0)");
  }
  if (!stats.riderAttivi || Number(stats.riderAttivi) <= 0) {
    missing.push("Numero reale Rider Attivi nel Club (attualmente 0)");
  }
  if (!stats.kmPercorsi || Number(stats.kmPercorsi) <= 0) {
    missing.push("Totale Km Percorsi Insieme (attualmente 0)");
  }

  const bklf = (st.alboOro || []).find((e) => e.id === "bklf-2026-06-07");
  if (!bklf || !bklf.foto || bklf.foto.length === 0) {
    missing.push("Almeno una foto reale per il raduno BKLF Academy (7 Giugno 2026)");
  }

  (st.partner || []).forEach((p) => {
    const plat = (p.vantaggi?.Platino || "").trim();
    const fg = (p.vantaggi?.FUORIGIRI || "").trim();
    if (!plat || !fg) {
      missing.push(`Vantaggi Platino e/o FUORIGIRI per il partner "${p.nome}"`);
    }
  });

  if (!st.membriRoster || st.membriRoster.length === 0) {
    missing.push("Almeno un membro registrato nel roster ufficiale");
  }

  return missing;
}

function renderAdminAll() {
  const st = getAdminState();

  // 1. Checklist Intelligente (scompare automaticamente se vuota)
  const missing = computeMissingChecklist(st);
  const checklistCard = document.getElementById("smartChecklistCard");
  const checklistUl = document.getElementById("smartChecklistItems");
  if (checklistCard && checklistUl) {
    if (missing.length === 0) {
      checklistCard.style.display = "none";
    } else {
      checklistCard.style.display = "block";
      checklistUl.innerHTML = missing.map((m) => `<li style="margin-bottom:6px; color:#ffd24c;">${m}</li>`).join("");
    }
  }

  // 2. Numeri Club
  const cs = st.clubStats || {};
  document.getElementById("admAnno").value = cs.annoFondazione ?? 2024;
  document.getElementById("admEventi").value = cs.eventiRaduni ?? 0;
  document.getElementById("admRider").value = cs.riderAttivi ?? 0;
  document.getElementById("admPartnerCount").value = cs.partnerUfficiali ?? (st.partner || []).length;
  document.getElementById("admKm").value = cs.kmPercorsi ?? 0;

  // 3. Partner & Regole Sconti
  const pBox = document.getElementById("admPartnersEditor");
  if (pBox) {
    pBox.innerHTML = (st.partner || []).map((p, i) => `
      <div class="mini-card" style="margin-bottom:12px;">
        <strong style="font-family:'Chakra Petch',sans-serif;">${p.nome}</strong>
        <div class="form-grid" style="margin-top:8px;">
          <div class="field">
            <label>Vantaggio Ospite</label>
            <input type="text" id="p-osp-${i}" value="${p.vantaggi?.Ospite || ""}" placeholder="Es. Ingresso / Info base" />
          </div>
          <div class="field">
            <label>Vantaggio Platino</label>
            <input type="text" id="p-plat-${i}" value="${p.vantaggi?.Platino || ""}" placeholder="Es. 10% di sconto" />
          </div>
          <div class="field">
            <label>Vantaggio FUORIGIRI</label>
            <input type="text" id="p-fg-${i}" value="${p.vantaggi?.FUORIGIRI || ""}" placeholder="Es. 20% o privilegio massimo" />
          </div>
        </div>
      </div>
    `).join("");
  }

  // 4. Radar Fotografi + Collegamento Automatico Sondaggio
  const phList = document.getElementById("admPhotographersList");
  if (phList) {
    phList.innerHTML = (st.fotografiRadar || []).map((f, idx) => `
      <div class="mini-card" style="margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div>
            <strong>${f.nome}</strong> · Meta: <strong>${f.meta}</strong> (${f.curva || "-"} · ${f.orario || "-"})
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="removePhotographer(${idx})">Rimuovi</button>
        </div>
      </div>
    `).join("");
  }

  // 5. Membri & Livelli
  const memList = document.getElementById("admMembersList");
  if (memList) {
    memList.innerHTML = (st.membriRoster || []).map((m, idx) => `
      <div class="mini-card" style="margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <strong>${m.nome}</strong> (${m.nickname || "-"}) · Stato: <span class="chip">${m.stato}</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <select onchange="changeMemberLevel(${idx}, this.value)" style="width:auto;">
              <option value="Ospite" ${m.livello === "Ospite" ? "selected" : ""}>Ospite</option>
              <option value="Platino" ${m.livello === "Platino" ? "selected" : ""}>Platino</option>
              <option value="FUORIGIRI" ${m.livello === "FUORIGIRI" ? "selected" : ""}>FUORIGIRI</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" onclick="approveMember(${idx})">Approva</button>
          </div>
        </div>
      </div>
    `).join("");
  }

  // 6. Mercatino in Attesa
  const pendingEl = document.getElementById("admMercatinoPending");
  if (pendingEl) {
    const pend = st.mercatinoInAttesa || [];
    pendingEl.innerHTML = pend.length
      ? pend.map((ad, idx) => `
          <div class="mini-card" style="margin-bottom:10px;">
            <strong>${ad.titolo}</strong> (${ad.categoria} · ${ad.prezzo}€) — Venditore: ${ad.venditore}
            <p style="font-size:0.84rem; color:var(--text-muted); margin:6px 0;">${ad.descrizione}</p>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" onclick="approveAd(${idx})">Approva Annuncio</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="rejectAd(${idx})">Rifiuta</button>
            </div>
          </div>
        `).join("")
      : `<p style="color:var(--text-muted); font-size:0.86rem;">Nessun annuncio in attesa di approvazione.</p>`;
  }

  // 7. Store Articoli
  const storeListEl = document.getElementById("admStoreList");
  if (storeListEl) {
    storeListEl.innerHTML = (st.storeArticoli || []).map((a, idx) => `
      <div class="mini-card" style="margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${a.nome} · ${a.prezzo}€</strong>
          <button type="button" class="btn btn-ghost btn-sm" onclick="deleteStoreItem(${idx})">Elimina</button>
        </div>
      </div>
    `).join("");
  }
}

function saveClubStatsAdmin(e) {
  e.preventDefault();
  const st = getAdminState();
  st.clubStats = {
    annoFondazione: Number(document.getElementById("admAnno").value) || 2024,
    eventiRaduni: Number(document.getElementById("admEventi").value) || 0,
    riderAttivi: Number(document.getElementById("admRider").value) || 0,
    partnerUfficiali: Number(document.getElementById("admPartnerCount").value) || st.partner.length,
    kmPercorsi: Number(document.getElementById("admKm").value) || 0
  };
  saveAdminState(st);
  showAdminMsg("Numeri del club aggiornati!");
}

function addBklfPhotosAdmin(e) {
  e.preventDefault();
  const files = document.getElementById("admBklfPhotos").files;
  if (!files || !files.length) return;
  const st = getAdminState();
  const bklf = (st.alboOro || []).find((x) => x.id === "bklf-2026-06-07") || st.alboOro[0];
  if (!bklf) return;

  Array.from(files).forEach((file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      bklf.foto = bklf.foto || [];
      bklf.foto.push(ev.target.result);
      saveAdminState(st);
      showAdminMsg("Foto aggiunta all'Albo d'Oro BKLF Academy!");
    };
    reader.readAsDataURL(file);
  });
}

function savePartnersAdmin(e) {
  e.preventDefault();
  const st = getAdminState();
  (st.partner || []).forEach((p, i) => {
    p.vantaggi = {
      Ospite: document.getElementById(`p-osp-${i}`)?.value.trim() || "",
      Platino: document.getElementById(`p-plat-${i}`)?.value.trim() || "",
      FUORIGIRI: document.getElementById(`p-fg-${i}`)?.value.trim() || ""
    };
  });
  saveAdminState(st);
  showAdminMsg("Regole sconti partner salvate!");
}

function addPhotographerAdmin(e) {
  e.preventDefault();
  const nome = document.getElementById("phNome").value.trim();
  const meta = document.getElementById("phMeta").value.trim();
  const curva = document.getElementById("phCurva").value.trim();
  const orario = document.getElementById("phOrario").value.trim();
  if (!nome || !meta) return;

  const st = getAdminState();
  st.fotografiRadar.push({ id: "ph-" + Date.now(), nome, meta, curva, orario, attivo: true });

  // Se la meta non e ancora nel sondaggio, aggiungila automaticamente e attiva il banner con "Ho letto"
  const exists = (st.sondaggio?.opzioni || []).some(
    (o) => o.titolo.toLowerCase().includes(meta.toLowerCase()) || meta.toLowerCase().includes(o.titolo.toLowerCase())
  );
  if (!exists) {
    st.sondaggio.opzioni.push({
      id: "opt-" + Date.now(),
      titolo: meta,
      zona: curva || "Radar Fotografi",
      voti: 0
    });
    st.sondaggio.notificaFotografoPasso = {
      fotografo: nome,
      meta,
      curva,
      orario,
      letto: false
    };
  }

  saveAdminState(st);
  e.target.reset();
  showAdminMsg("Fotografo aggiunto al Radar e sincronizzato col sondaggio!");
}

function removePhotographer(idx) {
  const st = getAdminState();
  st.fotografiRadar.splice(idx, 1);
  saveAdminState(st);
}

function addMemberAdmin(e) {
  e.preventDefault();
  const nome = document.getElementById("memNome").value.trim();
  const nickname = document.getElementById("memNick").value.trim();
  const livello = document.getElementById("memLivello").value;
  if (!nome) return;
  const st = getAdminState();
  st.membriRoster.push({
    id: "m-" + Date.now(),
    nome,
    nickname,
    livello,
    stato: "approvato"
  });
  saveAdminState(st);
  e.target.reset();
  showAdminMsg("Membro aggiunto al roster!");
}

function changeMemberLevel(idx, newLvl) {
  const st = getAdminState();
  if (st.membriRoster[idx]) {
    st.membriRoster[idx].livello = newLvl;
    saveAdminState(st);
    showAdminMsg("Livello membro aggiornato.");
  }
}

function approveMember(idx) {
  const st = getAdminState();
  if (st.membriRoster[idx]) {
    st.membriRoster[idx].stato = "approvato";
    saveAdminState(st);
    showAdminMsg("Membro approvato!");
  }
}

function approveAd(idx) {
  const st = getAdminState();
  const ad = st.mercatinoInAttesa[idx];
  if (!ad) return;
  ad.stato = "approvato";
  st.mercatinoAnnunci.unshift(ad);
  st.mercatinoInAttesa.splice(idx, 1);
  saveAdminState(st);
  showAdminMsg("Annuncio approvato e pubblicato nel Mercatino!");
}

function rejectAd(idx) {
  const st = getAdminState();
  st.mercatinoInAttesa.splice(idx, 1);
  saveAdminState(st);
  showAdminMsg("Annuncio rimosso dalla coda di moderazione.");
}

function addStoreItemAdmin(e) {
  e.preventDefault();
  const nome = document.getElementById("stNome").value.trim();
  const prezzo = Number(document.getElementById("stPrezzo").value) || 16;
  const categoria = document.getElementById("stCat").value.trim() || "Abbigliamento Ufficiale";
  const descrizione = document.getElementById("stDesc").value.trim();
  if (!nome) return;

  const st = getAdminState();
  st.storeArticoli.push({
    id: "item-" + Date.now(),
    nome,
    prezzo,
    categoria,
    taglie: ["S", "M", "L", "XL", "XXL"],
    descrizione,
    foto: ""
  });
  saveAdminState(st);
  e.target.reset();
  showAdminMsg("Articolo aggiunto allo Store Ufficiale!");
}

function deleteStoreItem(idx) {
  const st = getAdminState();
  st.storeArticoli.splice(idx, 1);
  saveAdminState(st);
}

function exportBackupJson() {
  const st = getAdminState();
  const blob = new Blob([JSON.stringify(st, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "fgb-cockpit-v25-backup.json";
  a.click();
  URL.revokeObjectURL(url);
}

function importBackupJson(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data));
      renderAdminAll();
      showAdminMsg("Backup JSON ripristinato con successo!");
    } catch (_) {
      showAdminMsg("File JSON non valido.");
    }
  };
  reader.readAsText(file);
}

window.addEventListener("DOMContentLoaded", renderAdminAll);
