import { mirrorSafeStateToFirebase } from "./firebase-sync.js";

let adminKey = "";
let state = structuredClone(window.FGB_DEFAULT_STATE);

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.readAsDataURL(file);
  });
}

// ==================== CHECKLIST GUIDATA E INTELLIGENTE ====================
function renderSmartChecklist() {
  const missing = [];
  const stats = state.clubStats || {};

  if (!stats.annoFondazione || !stats.eventiRaduni || !stats.riderAttivi || !stats.kmPercorsi) {
    missing.push({
      title: "Completa i Numeri Reali del Club",
      reason: "Servono per mostrare dati autentici nella vetrina iniziale senza valori vuoti o inventati.",
      target: "sec-numeri"
    });
  }

  const incompleteEvents = (state.eventi || []).filter((e) => !e.descrizione || !(e.foto && e.foto.length));
  if (incompleteEvents.length) {
    missing.push({
      title: `Completa descrizione e foto per ${incompleteEvents.length} evento/i (es. BKLF Academy)`,
      reason: "La galleria Albo d'Oro & Eventi valorizza il club verso membri e nuovi sponsor.",
      target: "sec-eventi"
    });
  }

  const incompletePartners = (state.partners || []).filter((p) => !p.settore || !p.scontoVip || !p.scontoFuorigiri);
  if (incompletePartners.length) {
    missing.push({
      title: `Configura settore e sconti VIP / FUORIGIRI per ${incompletePartners.length} partner`,
      reason: "Necessario affinché nella pagina Vantaggi ogni livello veda esattamente gli sconti attivi o bloccati.",
      target: "sec-partner"
    });
  }

  const maglia = (state.storeProdotti || []).find((p) => p.id === "prod_maglia_fgb");
  if (maglia && (!maglia.foto || !maglia.descrizione)) {
    missing.push({
      title: "Carica foto e descrizione della Maglia Ufficiale FGB (16€)",
      reason: "Permette ai membri e agli ospiti di vedere il capo ufficiale prima di prenotarlo su WhatsApp.",
      target: "sec-store"
    });
  }

  if (Array.isArray(state.pendingMembers) && state.pendingMembers.length > 0) {
    missing.push({
      title: `${state.pendingMembers.length} richiesta/e account in attesa di approvazione`,
      reason: "Gli utenti registrati non possono accedere né ricevere livello VIP/FUORIGIRI finché non li approvi.",
      target: "sec-membri"
    });
  }

  const card = document.getElementById("smartChecklistCard");
  const list = document.getElementById("smartChecklistItems");
  const badge = document.getElementById("checklistCounterBadge");

  // Sparisce automaticamente quando tutti i campi obbligatori sono completati
  if (missing.length === 0) {
    card.classList.add("hidden");
    return;
  }

  card.classList.remove("hidden");
  badge.textContent = `${missing.length} da completare`;

  list.innerHTML = missing
    .map(
      (item) => `
      <div class="checklist-item">
        <div>
          <strong>${esc(item.title)}</strong>
          <div class="hint-text">${esc(item.reason)}</div>
        </div>
        <button type="button" class="btn-primary-sm" data-goto="${esc(item.target)}">Vai alla sezione →</button>
      </div>`
    )
    .join("");

  list.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.goto)?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

// ==================== RENDER SEZIONI ADMIN ====================
function renderAdminAll() {
  renderSmartChecklist();
  renderMembersAdmin();
  renderStatsAdmin();
  renderEventsAdmin();
  renderFotografiAdmin();
  renderNewsAdmin();
  renderStoreAdmin();
  renderPartnersAdmin();
}

function renderMembersAdmin() {
  const pendingEl = document.getElementById("pendingMembersAdmin");
  const pending = state.pendingMembers || [];

  pendingEl.innerHTML = pending.length
    ? pending
        .map(
          (p, idx) => `
        <div class="item-card">
          <strong>@${esc(p.username)} · ${esc(p.nome || p.username)}</strong>
          <div class="muted-tag">Moto: ${esc(p.moto || "Non indicata")} · Richiesta: ${esc(p.createdAt || "")}</div>
          <div class="form-row">
            <select id="approve-lvl-${idx}">
              <option value="VIP">Assegna Livello: VIP</option>
              <option value="FUORIGIRI">Assegna Livello: FUORIGIRI</option>
              <option value="Ospite">Assegna Livello: Ospite</option>
            </select>
            <button type="button" class="btn-accent" data-approve-idx="${idx}">✓ Approva Account</button>
            <button type="button" class="btn-outline" data-reject-idx="${idx}">✕ Rifiuta</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="hint-text">Nessuna richiesta account in attesa.</p>`;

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
        livello: lvl,
        approved: true
      };
      state.pendingMembers.splice(idx, 1);
      renderAdminAll();
    });
  });

  pendingEl.querySelectorAll("[data-reject-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.rejectIdx);
      state.pendingMembers.splice(idx, 1);
      renderAdminAll();
    });
  });

  const approvedEl = document.getElementById("approvedMembersAdmin");
  const usernames = Object.keys(state.membri || {});
  approvedEl.innerHTML = usernames.length
    ? usernames
        .map((u) => {
          const m = state.membri[u];
          return `
          <div class="item-card">
            <div class="card-head" style="margin-bottom:4px;">
              <strong>@${esc(u)}</strong>
              <button type="button" class="btn-outline" data-del-member="${esc(u)}">Elimina</button>
            </div>
            <div class="form-row">
              <input type="text" data-m-field="nome" data-m-user="${esc(u)}" value="${esc(m.nome || "")}" placeholder="Nome / Nickname" />
              <select data-m-field="livello" data-m-user="${esc(u)}">
                <option value="Ospite" ${m.livello === "Ospite" ? "selected" : ""}>Ospite</option>
                <option value="VIP" ${m.livello === "VIP" ? "selected" : ""}>VIP</option>
                <option value="FUORIGIRI" ${m.livello === "FUORIGIRI" ? "selected" : ""}>FUORIGIRI</option>
              </select>
              <input type="text" data-m-field="moto" data-m-user="${esc(u)}" value="${esc(m.moto || "")}" placeholder="Moto" />
              <input type="password" data-m-field="newPassword" data-m-user="${esc(u)}" placeholder="Imposta nuova password (opzionale)" />
            </div>
          </div>`;
        })
        .join("")
    : `<p class="hint-text">Nessun membro approvato al momento.</p>`;

  approvedEl.querySelectorAll("[data-m-field]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const u = inp.dataset.mUser;
      const f = inp.dataset.mField;
      if (state.membri[u]) state.membri[u][f] = inp.value;
    });
  });

  approvedEl.querySelectorAll("[data-del-member]").forEach((btn) => {
    btn.addEventListener("click", () => {
      delete state.membri[btn.dataset.delMember];
      renderAdminAll();
    });
  });
}

function renderStatsAdmin() {
  const s = state.clubStats || {};
  document.getElementById("admAnno").value = s.annoFondazione || "";
  document.getElementById("admEventiCount").value = s.eventiRaduni || "";
  document.getElementById("admRiderCount").value = s.riderAttivi || "";
  document.getElementById("admPartnerCount").value = s.partnerUfficiali || "";
  document.getElementById("admKmCount").value = s.kmPercorsi || "";
}

function renderEventsAdmin() {
  const list = document.getElementById("adminEventsList");
  list.innerHTML = (state.eventi || [])
    .map(
      (ev, i) => `
      <div class="item-card">
        <div class="form-row">
          <input type="text" data-ev-f="titolo" data-ev-i="${i}" value="${esc(ev.titolo)}" placeholder="Titolo evento" />
          <input type="date" data-ev-f="data" data-ev-i="${i}" value="${esc(ev.data)}" />
          <select data-ev-f="stato" data-ev-i="${i}">
            <option value="programma" ${ev.stato === "programma" ? "selected" : ""}>In Programma (prima)</option>
            <option value="passato" ${ev.stato === "passato" ? "selected" : ""}>Passato (Albo d'Oro)</option>
          </select>
          <label style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" style="width:auto;" data-ev-chk="${i}" ${ev.inEvidenza ? "checked" : ""} /> In Evidenza
          </label>
        </div>
        <input type="text" data-ev-f="luogo" data-ev-i="${i}" value="${esc(ev.luogo || "")}" placeholder="Luogo" />
        <textarea rows="2" data-ev-f="descrizione" data-ev-i="${i}" placeholder="Testo / racconto evento">${esc(ev.descrizione || "")}</textarea>
        <div class="form-row">
          <label class="hint-text">Aggiungi Foto Galleria: <input type="file" accept="image/*" data-ev-photo="${i}" /></label>
          <label class="hint-text">Aggiungi Allegato: <input type="file" data-ev-att="${i}" /></label>
        </div>
        <button type="button" class="btn-outline" data-ev-del="${i}">Rimuovi Evento</button>
      </div>`
    )
    .join("");

  list.querySelectorAll("[data-ev-f]").forEach((el) => {
    el.addEventListener("input", () => {
      state.eventi[Number(el.dataset.evI)][el.dataset.evF] = el.value;
      renderSmartChecklist();
    });
  });

  list.querySelectorAll("[data-ev-chk]").forEach((el) => {
    el.addEventListener("change", () => {
      state.eventi[Number(el.dataset.evChk)].inEvidenza = el.checked;
    });
  });

  list.querySelectorAll("[data-ev-photo]").forEach((el) => {
    el.addEventListener("change", async () => {
      if (!el.files?.[0]) return;
      const dataUrl = await readFileAsDataUrl(el.files[0]);
      const idx = Number(el.dataset.evPhoto);
      state.eventi[idx].foto = state.eventi[idx].foto || [];
      state.eventi[idx].foto.push(dataUrl);
      renderAdminAll();
    });
  });

  list.querySelectorAll("[data-ev-att]").forEach((el) => {
    el.addEventListener("change", async () => {
      if (!el.files?.[0]) return;
      const file = el.files[0];
      const dataUrl = await readFileAsDataUrl(file);
      const idx = Number(el.dataset.evAtt);
      state.eventi[idx].allegati = state.eventi[idx].allegati || [];
      state.eventi[idx].allegati.push({ nome: file.name, dataUrl });
      renderAdminAll();
    });
  });

  list.querySelectorAll("[data-ev-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.eventi.splice(Number(btn.dataset.evDel), 1);
      renderAdminAll();
    });
  });
}

function renderFotografiAdmin() {
  const pollEl = document.getElementById("adminPollList");
  const opts = (state.sondaggioMeta && state.sondaggioMeta.opzioni) || [];
  pollEl.innerHTML = opts
    .map(
      (o, i) => `
      <div class="form-row">
        <input type="text" data-opt-i="${i}" value="${esc(o.nome || o.luogo)}" placeholder="Meta / Passo sondaggio" />
        <button type="button" class="btn-outline" data-opt-del="${i}">Elimina Meta</button>
      </div>`
    )
    .join("");

  pollEl.querySelectorAll("[data-opt-i]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.optI);
      state.sondaggioMeta.opzioni[idx].nome = inp.value;
      state.sondaggioMeta.opzioni[idx].luogo = inp.value;
    });
  });
  pollEl.querySelectorAll("[data-opt-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sondaggioMeta.opzioni.splice(Number(btn.dataset.optDel), 1);
      renderFotografiAdmin();
    });
  });

  const phEl = document.getElementById("adminPhotographersList");
  phEl.innerHTML = (state.fotografiWeekend || [])
    .map(
      (ph, i) => `
      <div class="item-card">
        <div class="form-row">
          <input type="text" data-ph-f="luogo" data-ph-i="${i}" value="${esc(ph.luogo)}" placeholder="Luogo / Passo (deve combaciare col sondaggio)" />
          <input type="text" data-ph-f="orario" data-ph-i="${i}" value="${esc(ph.orario || "")}" placeholder="Fascia oraria" />
          <input type="text" data-ph-f="nome" data-ph-i="${i}" value="${esc(ph.nome || "")}" placeholder="Nome Fotografo / Pagina" />
          <input type="url" data-ph-f="link" data-ph-i="${i}" value="${esc(ph.link || "")}" placeholder="Link profilo/galleria" />
        </div>
        <button type="button" class="btn-outline" data-ph-del="${i}">Rimuovi</button>
      </div>`
    )
    .join("");

  phEl.querySelectorAll("[data-ph-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.fotografiWeekend[Number(inp.dataset.phI)][inp.dataset.phF] = inp.value;
    });
  });
  phEl.querySelectorAll("[data-ph-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.fotografiWeekend.splice(Number(btn.dataset.phDel), 1);
      renderFotografiAdmin();
    });
  });

  const sitesEl = document.getElementById("adminPhotoSitesList");
  sitesEl.innerHTML = (state.sitiFotografi || [])
    .map(
      (s, i) => `
      <div class="form-row">
        <input type="text" data-site-f="nome" data-site-i="${i}" value="${esc(s.nome)}" placeholder="Nome sito / pagina" />
        <input type="url" data-site-f="url" data-site-i="${i}" value="${esc(s.url)}" placeholder="https://..." />
        <button type="button" class="btn-outline" data-site-del="${i}">Elimina</button>
      </div>`
    )
    .join("");

  sitesEl.querySelectorAll("[data-site-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.sitiFotografi[Number(inp.dataset.siteI)][inp.dataset.siteF] = inp.value;
    });
  });
  sitesEl.querySelectorAll("[data-site-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sitiFotografi.splice(Number(btn.dataset.siteDel), 1);
      renderFotografiAdmin();
    });
  });
}

function renderNewsAdmin() {
  const el = document.getElementById("adminNewsList");
  el.innerHTML = (state.newsMotorsport || [])
    .map(
      (n, i) => `
      <div class="item-card">
        <div class="form-row">
          <input type="text" data-nw-f="titolo" data-nw-i="${i}" value="${esc(n.titolo)}" placeholder="Titolo notizia" />
          <select data-nw-f="categoria" data-nw-i="${i}">
            <option value="MotoGP" ${n.categoria === "MotoGP" ? "selected" : ""}>MotoGP</option>
            <option value="CIV" ${n.categoria === "CIV" ? "selected" : ""}>CIV</option>
            <option value="Superbike" ${n.categoria === "Superbike" ? "selected" : ""}>Superbike</option>
            <option value="Altro" ${n.categoria === "Altro" ? "selected" : ""}>Altro</option>
          </select>
          <input type="date" data-nw-f="data" data-nw-i="${i}" value="${esc(n.data || "")}" />
        </div>
        <textarea rows="3" data-nw-f="contenuto" data-nw-i="${i}" placeholder="Testo integrale notizia (aperto internamente nell'app)">${esc(n.contenuto || "")}</textarea>
        <button type="button" class="btn-outline" data-nw-del="${i}">Elimina Notizia</button>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-nw-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.newsMotorsport[Number(inp.dataset.nwI)][inp.dataset.nwF] = inp.value;
    });
  });
  el.querySelectorAll("[data-nw-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.newsMotorsport.splice(Number(btn.dataset.nwDel), 1);
      renderNewsAdmin();
    });
  });
}

function renderStoreAdmin() {
  const el = document.getElementById("adminStoreList");
  el.innerHTML = (state.storeProdotti || [])
    .map(
      (p, i) => `
      <div class="item-card">
        <div class="form-row">
          <input type="text" data-st-f="nome" data-st-i="${i}" value="${esc(p.nome)}" placeholder="Nome prodotto" />
          <input type="text" data-st-f="prezzo" data-st-i="${i}" value="${esc(p.prezzo)}" placeholder="Prezzo (es. 16€)" />
          <input type="text" data-st-sizes="${i}" value="${esc((p.taglie || []).join(", "))}" placeholder="Taglie (es. S, M, L, XL, XXL)" />
        </div>
        <textarea rows="2" data-st-f="descrizione" data-st-i="${i}" placeholder="Descrizione prodotto">${esc(p.descrizione || "")}</textarea>
        <label class="hint-text">Carica Foto Prodotto: <input type="file" accept="image/*" data-st-photo="${i}" /></label>
        <button type="button" class="btn-outline" data-st-del="${i}">Elimina Prodotto</button>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-st-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.storeProdotti[Number(inp.dataset.stI)][inp.dataset.stF] = inp.value;
      renderSmartChecklist();
    });
  });
  el.querySelectorAll("[data-st-sizes]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.storeProdotti[Number(inp.dataset.stSizes)].taglie = inp.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    });
  });
  el.querySelectorAll("[data-st-photo]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      state.storeProdotti[Number(inp.dataset.stPhoto)].foto = await readFileAsDataUrl(inp.files[0]);
      renderAdminAll();
    });
  });
  el.querySelectorAll("[data-st-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.storeProdotti.splice(Number(btn.dataset.stDel), 1);
      renderAdminAll();
    });
  });

  // Moderazione Mercatino
  const mercEl = document.getElementById("adminMercatinoPending");
  const pend = state.mercatinoPending || [];
  mercEl.innerHTML = pend.length
    ? pend
        .map(
          (m, i) => `
        <div class="item-card">
          <strong>${esc(m.titolo)} · ${esc(m.prezzo)}</strong>
          <div class="muted-tag">${esc(m.categoria)} · Di ${esc(m.autore)} (${esc(m.contatto)})</div>
          <p class="card-desc">${esc(m.descrizione)}</p>
          <div class="btn-row">
            <button type="button" class="btn-accent" data-merc-ok="${i}">✓ Approva e Pubblica</button>
            <button type="button" class="btn-outline" data-merc-no="${i}">✕ Scarta</button>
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
      renderStoreAdmin();
    });
  });
  mercEl.querySelectorAll("[data-merc-no]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mercatinoPending.splice(Number(btn.dataset.mercNo), 1);
      renderStoreAdmin();
    });
  });
}

function renderPartnersAdmin() {
  const el = document.getElementById("adminPartnersList");
  el.innerHTML = (state.partners || [])
    .map(
      (p, i) => `
      <div class="item-card">
        <div class="form-row">
          <input type="text" data-pt-f="nome" data-pt-i="${i}" value="${esc(p.nome)}" placeholder="Nome Partner" />
          <input type="text" data-pt-f="settore" data-pt-i="${i}" value="${esc(p.settore || "")}" placeholder="Di cosa si occupa (Settore)" />
        </div>
        <textarea rows="2" data-pt-f="descrizione" data-pt-i="${i}" placeholder="Descrizione attività">${esc(p.descrizione || "")}</textarea>
        <div class="form-row">
          <input type="text" data-pt-f="scontoVip" data-pt-i="${i}" value="${esc(p.scontoVip || "")}" placeholder="Sconto / Vantaggio Base VIP" />
          <input type="text" data-pt-f="scontoFuorigiri" data-pt-i="${i}" value="${esc(p.scontoFuorigiri || "")}" placeholder="Sconto / Vantaggio Massimo FUORIGIRI" />
        </div>
        <div class="form-row">
          <label class="hint-text">Logo Dedicato Partner: <input type="file" accept="image/*" data-pt-logo="${i}" /></label>
          <label class="hint-text">Allegato Selettivo: <input type="file" data-pt-att="${i}" /></label>
        </div>
        <div class="form-row">
          <input type="text" data-pt-att-levels="${i}" value="${esc((p.allegato?.allowedLevels || []).join(", "))}" placeholder="Livelli autorizzati a vedere l'allegato (es. VIP, FUORIGIRI)" />
          <input type="text" data-pt-att-users="${i}" value="${esc((p.allegato?.allowedUsers || []).join(", "))}" placeholder="Username specifici autorizzati (es. rossi46, marco)" />
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("[data-pt-f]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.partners[Number(inp.dataset.ptI)][inp.dataset.ptF] = inp.value;
      renderSmartChecklist();
    });
  });

  el.querySelectorAll("[data-pt-logo]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      state.partners[Number(inp.dataset.ptLogo)].logo = await readFileAsDataUrl(inp.files[0]);
      renderPartnersAdmin();
    });
  });

  el.querySelectorAll("[data-pt-att]").forEach((inp) => {
    inp.addEventListener("change", async () => {
      if (!inp.files?.[0]) return;
      const f = inp.files[0];
      const idx = Number(inp.dataset.ptAtt);
      const prev = state.partners[idx].allegato || {};
      state.partners[idx].allegato = {
        ...prev,
        nome: f.name,
        dataUrl: await readFileAsDataUrl(f)
      };
      renderPartnersAdmin();
    });
  });

  el.querySelectorAll("[data-pt-att-levels]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.ptAttLevels);
      state.partners[idx].allegato = state.partners[idx].allegato || {};
      state.partners[idx].allegato.allowedLevels = inp.value.split(",").map((x) => x.trim()).filter(Boolean);
    });
  });

  el.querySelectorAll("[data-pt-att-users]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const idx = Number(inp.dataset.ptAttUsers);
      state.partners[idx].allegato = state.partners[idx].allegato || {};
      state.partners[idx].allegato.allowedUsers = inp.value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    });
  });
}

// ==================== LOGIN & SALVATAGGIO CLOUD ====================
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const secret = document.getElementById("adminSecretInput").value.trim();
    const fb = document.getElementById("adminLoginFeedback");
    fb.textContent = "Verifica chiave Admin sul Worker...";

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
      if (!data.ok) {
        fb.textContent = data.error || "Password Admin non valida.";
        return;
      }

      adminKey = secret;
      const stateRes = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
        headers: { "X-Admin-Key": adminKey }
      });
      const loaded = await stateRes.json();
      if (loaded && !loaded.empty) {
        state = { ...structuredClone(window.FGB_DEFAULT_STATE), ...loaded };
      }

      document.getElementById("adminLoginBox").classList.add("hidden");
      document.getElementById("adminDashboard").classList.remove("hidden");
      document.getElementById("btnSaveAllAdmin").classList.remove("hidden");
      renderAdminAll();
    } catch (err) {
      fb.textContent = "Errore di connessione al Worker.";
    }
  });

  // Pulsanti aggiunta elementi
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
    renderAdminAll();
  });

  document.getElementById("btnAddPollOpt").addEventListener("click", () => {
    state.sondaggioMeta = state.sondaggioMeta || { titolo: "Uscita Domenicale", opzioni: [] };
    state.sondaggioMeta.opzioni.push({ id: "meta_" + Date.now(), nome: "", luogo: "" });
    renderFotografiAdmin();
  });

  document.getElementById("btnAddPhotoSpot").addEventListener("click", () => {
    state.fotografiWeekend.push({ luogo: "", orario: "", nome: "", link: "" });
    renderFotografiAdmin();
  });

  document.getElementById("btnAddPhotoSite").addEventListener("click", () => {
    state.sitiFotografi.push({ nome: "", url: "" });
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
    renderNewsAdmin();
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
    renderAdminAll();
  });

  // Salvataggio completo su Cloudflare Worker + mirror pubblico sicuro su Firebase Firestore
  document.getElementById("btnSaveAllAdmin").addEventListener("click", async () => {
    state.clubStats = {
      annoFondazione: document.getElementById("admAnno").value.trim(),
      eventiRaduni: document.getElementById("admEventiCount").value.trim(),
      riderAttivi: document.getElementById("admRiderCount").value.trim(),
      partnerUfficiali: document.getElementById("admPartnerCount").value.trim(),
      kmPercorsi: document.getElementById("admKmCount").value.trim()
    };

    const res = await fetch(`${window.FGB_CONFIG.workerUrl}/state`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": adminKey
      },
      body: JSON.stringify(state)
    });

    if (res.ok) {
      await mirrorSafeStateToFirebase(state);
      alert("Salvataggio completato con successo!");
      renderAdminAll();
    } else {
      alert("Errore durante il salvataggio. Verifica la sessione Admin.");
    }
  });
});
