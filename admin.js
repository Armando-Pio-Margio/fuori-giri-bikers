/* ==========================================================================
   DIREZIONE GARA · ADMIN ENGINE (v24)
   Checklist Intelligente + Moderazione + Sync Cloudflare KV
   ========================================================================== */

let ADMIN_KEY = sessionStorage.getItem("fgb_admin_key") || "";
let ADMIN_STATE = JSON.parse(JSON.stringify(window.FGB_DATA));

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("form-admin-auth").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = document.getElementById("admin-key-input").value.trim();
    await verifyAndLoadAdmin(key);
  });

  if (ADMIN_KEY) {
    verifyAndLoadAdmin(ADMIN_KEY);
  }
});

async function verifyAndLoadAdmin(key) {
  try {
    const authRes = await fetch(`${window.FGB_CONFIG.apiUrl}/auth`, {
      method: "POST",
      headers: { "X-Admin-Key": key }
    });
    if (!authRes.ok) {
      alert("Chiave amministratore non valida.");
      return;
    }
    ADMIN_KEY = key;
    sessionStorage.setItem("fgb_admin_key", key);

    const stateRes = await fetch(`${window.FGB_CONFIG.apiUrl}/state`);
    if (stateRes.ok) {
      const remote = await stateRes.json();
      if (remote && typeof remote === "object") {
        ADMIN_STATE = { ...ADMIN_STATE, ...remote };
      }
    }

    document.getElementById("admin-auth-box").classList.add("hidden");
    document.getElementById("admin-dashboard").classList.remove("hidden");
    document.getElementById("admin-save-bar").classList.remove("hidden");
    renderAdminDashboard();
  } catch (err) {
    alert("Errore di connessione al Worker Cloudflare.");
  }
}

function renderAdminDashboard() {
  updateSmartChecklist();

  // 1. Stats & Pit Board
  document.getElementById("adm-stat-year").value = ADMIN_STATE.clubStats?.foundedYear || 2024;
  document.getElementById("adm-stat-events").value = ADMIN_STATE.clubStats?.eventsCount || "";
  document.getElementById("adm-stat-riders").value = ADMIN_STATE.clubStats?.activeRiders || "";
  document.getElementById("adm-stat-km").value = ADMIN_STATE.clubStats?.totalKm || "";
  document.getElementById("adm-pit-msg").value = ADMIN_STATE.pitBoard?.message || "";

  // 2. Sponsors
  document.getElementById("adm-sponsors-list").innerHTML = (ADMIN_STATE.sponsors || [])
    .map(
      (sp, idx) => `
      <div class="admin-item-row">
        <div class="form-row-2">
          <div class="field"><label>Nome Partner</label><input value="${sp.name}" onchange="ADMIN_STATE.sponsors[${idx}].name=this.value;updateSmartChecklist()" /></div>
          <div class="field"><label>Categoria</label><input value="${sp.category}" onchange="ADMIN_STATE.sponsors[${idx}].category=this.value" /></div>
        </div>
        <div class="form-row-2">
          <div class="field"><label>Vantaggio Livello PLATINO</label><input value="${sp.perks?.platino || ""}" placeholder="Es. 10% su manodopera (lascia vuoto se non previsto)" onchange="ADMIN_STATE.sponsors[${idx}].perks.platino=this.value;updateSmartChecklist()" /></div>
          <div class="field"><label>Vantaggio Livello FUORIGIRI (Massimo)</label><input value="${sp.perks?.fuorigiri || ""}" placeholder="Es. 20% su tutto + check gratuito" onchange="ADMIN_STATE.sponsors[${idx}].perks.fuorigiri=this.value;updateSmartChecklist()" /></div>
        </div>
      </div>`
    )
    .join("");

  // 3. Members
  document.getElementById("adm-members-list").innerHTML = (ADMIN_STATE.members || []).length
    ? ADMIN_STATE.members
        .map(
          (m, idx) => `
        <div class="admin-item-row">
          <div class="form-row-3">
            <div class="field"><label>Nome / Nickname</label><input value="${m.name}" onchange="ADMIN_STATE.members[${idx}].name=this.value" /></div>
            <div class="field"><label>Codice Tessera</label><input value="${m.code || ""}" onchange="ADMIN_STATE.members[${idx}].code=this.value" /></div>
            <div class="field"><label>Livello</label>
              <select onchange="ADMIN_STATE.members[${idx}].level=this.value">
                <option value="platino" ${m.level === "platino" ? "selected" : ""}>Platino</option>
                <option value="fuorigiri" ${m.level === "fuorigiri" ? "selected" : ""}>FUORIGIRI (Massimo)</option>
              </select>
            </div>
          </div>
          <button type="button" class="btn-outline-racing btn-sm" onclick="ADMIN_STATE.members.splice(${idx},1);renderAdminDashboard()">Rimuovi</button>
        </div>`
        )
        .join("")
    : `<p class="panel-sub">Nessun membro inserito nel roster.</p>`;

  // 4. Poll & Photographers
  document.getElementById("adm-poll-question").value = ADMIN_STATE.poll?.question || "";
  document.getElementById("adm-poll-options").innerHTML = (ADMIN_STATE.poll?.options || [])
    .map(
      (o, idx) => `
      <div class="inline-form">
        <input value="${o.label}" onchange="ADMIN_STATE.poll.options[${idx}].label=this.value" />
        <button type="button" class="btn-outline-racing btn-sm" onclick="ADMIN_STATE.poll.options.splice(${idx},1);renderAdminDashboard()">✕</button>
      </div>`
    )
    .join("");

  document.getElementById("adm-photographers-list").innerHTML = (ADMIN_STATE.photographers || [])
    .map(
      (ph, idx) => `
      <div class="admin-item-row">
        <div class="form-row-3">
          <div class="field"><label>Nome Fotografo</label><input value="${ph.name}" onchange="ADMIN_STATE.photographers[${idx}].name=this.value" /></div>
          <div class="field"><label>Passo / Meta</label><input value="${ph.passName}" onchange="ADMIN_STATE.photographers[${idx}].passName=this.value" /></div>
          <div class="field"><label>Curva & Orario</label><input value="${ph.spot || ""}" onchange="ADMIN_STATE.photographers[${idx}].spot=this.value" /></div>
        </div>
        <button type="button" class="btn-outline-racing btn-sm" onclick="ADMIN_STATE.photographers.splice(${idx},1);renderAdminDashboard()">Rimuovi Fotografo</button>
      </div>`
    )
    .join("");

  // 5. News Motorsport
  document.getElementById("adm-news-list").innerHTML = (ADMIN_STATE.motorsportNews || [])
    .map(
      (n, idx) => `
      <div class="admin-item-row">
        <div class="form-row-2">
          <div class="field"><label>Categoria (MotoGP / WSBK / CIV)</label><input value="${n.category}" onchange="ADMIN_STATE.motorsportNews[${idx}].category=this.value" /></div>
          <div class="field"><label>Titolo Notizia #${idx + 1}</label><input value="${n.title}" onchange="ADMIN_STATE.motorsportNews[${idx}].title=this.value" /></div>
        </div>
        <div class="field"><label>Testo Integrale (si apre internamente senza uscire dall'app)</label><textarea rows="3" onchange="ADMIN_STATE.motorsportNews[${idx}].fullText=this.value;ADMIN_STATE.motorsportNews[${idx}].summary=this.value.slice(0,120)+'...'">${n.fullText || n.summary}</textarea></div>
      </div>`
    )
    .join("");

  // 6. Albo d'Oro
  document.getElementById("adm-albo-list").innerHTML = (ADMIN_STATE.alboOro || [])
    .map(
      (ev, idx) => `
      <div class="admin-item-row">
        <div class="form-row-2">
          <div class="field"><label>Titolo Evento</label><input value="${ev.title}" onchange="ADMIN_STATE.alboOro[${idx}].title=this.value" /></div>
          <div class="field"><label>Data & Luogo</label><input value="${ev.date}" onchange="ADMIN_STATE.alboOro[${idx}].date=this.value" /></div>
        </div>
        <div class="field"><label>Racconto Completo</label><textarea rows="2" onchange="ADMIN_STATE.alboOro[${idx}].story=this.value">${ev.story || ev.summary}</textarea></div>
        <div class="field"><label>Aggiungi Foto Galleria Evento</label><input type="file" accept="image/*" multiple onchange="uploadAlboPhotos(event, ${idx})" /></div>
      </div>`
    )
    .join("");

  // 7. Store & Mercatino
  document.getElementById("adm-store-list").innerHTML = (ADMIN_STATE.storeItems || [])
    .map(
      (st, idx) => `
      <div class="admin-item-row">
        <div class="form-row-3">
          <div class="field"><label>Articolo Store</label><input value="${st.name}" onchange="ADMIN_STATE.storeItems[${idx}].name=this.value" /></div>
          <div class="field"><label>Prezzo</label><input value="${st.price}" onchange="ADMIN_STATE.storeItems[${idx}].price=this.value" /></div>
          <div class="field"><label>Nome File Immagine</label><input value="${st.image || ""}" onchange="ADMIN_STATE.storeItems[${idx}].image=this.value" /></div>
        </div>
      </div>`
    )
    .join("");

  document.getElementById("adm-market-list").innerHTML = (ADMIN_STATE.marketplace || []).length
    ? ADMIN_STATE.marketplace
        .map(
          (ad, idx) => `
        <div class="admin-item-row">
          <div><strong>${ad.title}</strong> (${ad.price}) · di ${ad.seller} · Stato: <b>${ad.approved ? "APPROVATO" : "IN ATTESA"}</b></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn-racing btn-sm" onclick="ADMIN_STATE.marketplace[${idx}].approved=true;renderAdminDashboard()">Approva</button>
            <button type="button" class="btn-outline-racing btn-sm" onclick="ADMIN_STATE.marketplace.splice(${idx},1);renderAdminDashboard()">Elimina</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="panel-sub">Nessun annuncio nel mercatino.</p>`;
}

/* CHECKLIST INTELLIGENTE CHE SPARISCE DA SOLA A COMPLETAMENTO */
function updateSmartChecklist() {
  const missing = [];

  if (!ADMIN_STATE.clubStats?.eventsCount || !ADMIN_STATE.clubStats?.activeRiders || !ADMIN_STATE.clubStats?.totalKm) {
    missing.push("Completa i numeri reali del club (Eventi & Raduni, Rider Attivi, Km Percorsi) nella Sezione 1.");
  }

  (ADMIN_STATE.sponsors || []).forEach((sp) => {
    if (!sp.perks?.platino && !sp.perks?.fuorigiri) {
      missing.push(`Configura i vantaggi per livello (Platino / FUORIGIRI) per lo sponsor "${sp.name}" nella Sezione 2.`);
    }
  });

  if (!(ADMIN_STATE.members || []).length) {
    missing.push("Aggiungi i membri tesserati con i rispettivi livelli (Platino o FUORIGIRI) nella Sezione 3.");
  }

  const bklf = (ADMIN_STATE.alboOro || []).find((e) => e.id === "bklf-2026");
  if (bklf && !(bklf.photos || []).length) {
    missing.push("Carica le foto reali del raduno BKLF Academy (7 Giugno 2026) nella Sezione 6.");
  }

  const box = document.getElementById("smart-checklist-box");
  if (missing.length === 0) {
    box.classList.add("hidden");
  } else {
    box.classList.remove("hidden");
    document.getElementById("smart-checklist-items").innerHTML = missing.map((m) => `<li>${m}</li>`).join("");
  }
}

function addAdminSponsor() {
  ADMIN_STATE.sponsors.push({
    id: `sp-${Date.now()}`,
    name: "Nuovo Partner",
    category: "Categoria",
    description: "Descrizione partner",
    phone: "3336614845",
    perks: { platino: "", fuorigiri: "" }
  });
  renderAdminDashboard();
}

function addAdminMember() {
  ADMIN_STATE.members.push({
    name: "Nuovo Rider",
    code: `FGB-${String(ADMIN_STATE.members.length + 1).padStart(3, "0")}`,
    level: "platino"
  });
  renderAdminDashboard();
}

function addAdminPollOption() {
  ADMIN_STATE.poll.options.push({
    id: `opt-${Date.now()}`,
    label: "Nuova Meta",
    votes: []
  });
  renderAdminDashboard();
}

function addAdminPhotographer() {
  ADMIN_STATE.photographers.push({
    name: "Nome Fotografo",
    passName: "Nome Passo",
    spot: "Curva / Mattina"
  });
  renderAdminDashboard();
}

function resetPollAndPresence() {
  ADMIN_STATE.poll.options.forEach((o) => (o.votes = []));
  ADMIN_STATE.weekendPresence = { venerdi: [], sabato: [], domenica: [] };
  renderAdminDashboard();
}

function addAdminAlboEvent() {
  ADMIN_STATE.alboOro.push({
    id: `ev-${Date.now()}`,
    title: "Nuovo Evento FGB",
    date: "Data Evento",
    location: "Luogo",
    badge: "EVENTO",
    summary: "Breve descrizione",
    story: "Racconto completo",
    photos: []
  });
  renderAdminDashboard();
}

function addAdminStoreItem() {
  ADMIN_STATE.storeItems.push({
    id: `item-${Date.now()}`,
    name: "Nuovo Articolo FGB",
    price: "20€",
    badge: "UFFICIALE FGB",
    description: "Descrizione articolo",
    sizes: ["S", "M", "L", "XL"],
    image: ""
  });
  renderAdminDashboard();
}

async function uploadAlboPhotos(event, idx) {
  const files = Array.from(event.target.files || []);
  ADMIN_STATE.alboOro[idx].photos = ADMIN_STATE.alboOro[idx].photos || [];
  for (const file of files) {
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 720 / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
    ADMIN_STATE.alboOro[idx].photos.push(dataUrl);
  }
  renderAdminDashboard();
}

async function publishAdminState() {
  ADMIN_STATE.clubStats.foundedYear = Number(document.getElementById("adm-stat-year").value) || 2024;
  ADMIN_STATE.clubStats.eventsCount = document.getElementById("adm-stat-events").value.trim();
  ADMIN_STATE.clubStats.activeRiders = document.getElementById("adm-stat-riders").value.trim();
  ADMIN_STATE.clubStats.totalKm = document.getElementById("adm-stat-km").value.trim();
  ADMIN_STATE.pitBoard.message = document.getElementById("adm-pit-msg").value.trim();
  ADMIN_STATE.poll.question = document.getElementById("adm-poll-question").value.trim();

  const statusEl = document.getElementById("save-status-text");
  statusEl.textContent = "Salvataggio su Cloudflare KV in corso...";

  try {
    const res = await fetch(`${window.FGB_CONFIG.apiUrl}/state`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": ADMIN_KEY
      },
      body: JSON.stringify(ADMIN_STATE)
    });
    if (res.ok) {
      statusEl.textContent = "✓ Pubblicato con successo sul cloud!";
      updateSmartChecklist();
    } else {
      statusEl.textContent = "Errore durante il salvataggio (verifica chiave).";
    }
  } catch (e) {
    statusEl.textContent = "Errore di rete verso Cloudflare Worker.";
  }
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(ADMIN_STATE, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `fgb-cockpit-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

function importJsonBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      ADMIN_STATE = JSON.parse(e.target.result);
      renderAdminDashboard();
      alert("Backup caricato! Clicca su PUBBLICA MODIFICHE CLOUD per renderlo effettivo.");
    } catch {
      alert("File JSON non valido.");
    }
  };
  reader.readAsText(file);
}
