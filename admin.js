(() => {
  const CFG = window.FGB_CONFIG;
  const STORAGE_KEY = "fgb_cockpit_state_v25";
  const ADMIN_KEY_STORAGE = "fgb_admin_key_v25";

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return structuredClone(CFG.initialState);
      return {
        ...structuredClone(CFG.initialState),
        ...saved,
        clubStats: { ...structuredClone(CFG.initialState.clubStats), ...(saved.clubStats || {}) },
        photographerAlert: { ...structuredClone(CFG.initialState.photographerAlert), ...(saved.photographerAlert || {}) },
        sundayPoll: { ...structuredClone(CFG.initialState.sundayPoll), ...(saved.sundayPoll || {}) },
        attendance: { ...structuredClone(CFG.initialState.attendance), ...(saved.attendance || {}) }
      };
    } catch {
      return structuredClone(CFG.initialState);
    }
  }

  let state = loadState();
  let adminKey = sessionStorage.getItem(ADMIN_KEY_STORAGE) || "";

  function saveLocal() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderChecklist();
    renderAllAdminLists();
  }

  async function publishToWorker() {
    if (!adminKey) {
      alert("Inserisci prima la chiave X-Admin-Key per sincronizzare con il Cloudflare Worker.");
      return;
    }
    try {
      const res = await fetch(`${CFG.contacts.apiBaseUrl}/state`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Key": adminKey
        },
        body: JSON.stringify({ data: state, updatedAt: new Date().toISOString() })
      });
      if (res.ok) {
        alert("Stato salvato in locale e sincronizzato sul Cloudflare Worker.");
      } else {
        alert(`Worker ha risposto con stato ${res.status}. Stato salvato in locale.`);
      }
    } catch {
      alert("Impossibile raggiungere il Worker al momento. Stato salvato in locale.");
    }
  }

  // Checklist Intelligente: elenca cio' che manca e scompare da sola quando tutto e' completo
  function getMissingItems() {
    const missing = [];
    const st = state.clubStats || {};
    if (st.eventsCount === null || st.eventsCount === "") missing.push("Numeri Club: inserisci 'Eventi & Raduni'");
    if (st.activeRiders === null || st.activeRiders === "") missing.push("Numeri Club: inserisci 'Rider Attivi'");
    if (st.kmRiddenTogether === null || st.kmRiddenTogether === "") missing.push("Numeri Club: inserisci 'Km Percorsi Insieme'");

    const bklf = (state.alboDoro || []).find((e) => (e.title || "").toLowerCase().includes("bklf"));
    if (!bklf || !bklf.photos || !bklf.photos.length) {
      missing.push("Albo d'Oro: carica almeno una foto per il raduno BKLF Academy (7 Giugno 2026)");
    }

    (state.partners || []).forEach((p) => {
      if (!p.platinoBenefit || !p.fuorigiriBenefit) {
        missing.push(`Partner '${p.name}': compila i vantaggi Platino e FUORIGIRI`);
      }
    });

    if (!state.membersRoster || !state.membersRoster.length) {
      missing.push("Roster Membri: aggiungi almeno un membro con livello (Platino o FUORIGIRI)");
    }

    return missing;
  }

  function renderChecklist() {
    const card = document.getElementById("smartChecklistCard");
    const ul = document.getElementById("smartChecklistItems");
    const missing = getMissingItems();
    if (!card || !ul) return;
    if (!missing.length) {
      card.style.display = "none";
      return;
    }
    card.style.display = "block";
    ul.innerHTML = missing.map((m) => `<li>${escapeHtml(m)}</li>`).join("");
  }

  function populateFormFields() {
    const st = state.clubStats || {};
    document.getElementById("statEventsInput").value = st.eventsCount ?? "";
    document.getElementById("statRidersInput").value = st.activeRiders ?? "";
    document.getElementById("statPartnersInput").value = st.officialPartners ?? 4;
    document.getElementById("statKmInput").value = st.kmRiddenTogether ?? "";

    // Albo d'Oro select
    const alboSel = document.getElementById("alboSelect");
    alboSel.innerHTML = (state.alboDoro || []).map((ev, i) => `<option value="${i}">${escapeHtml(ev.title)} (${escapeHtml(ev.date || "")})</option>`).join("");
    loadAlboEditor(0);

    // News select
    const newsSel = document.getElementById("newsSlotSelect");
    loadNewsEditor(Number(newsSel.value || 0));

    // Partner select
    const partSel = document.getElementById("partnerSelect");
    partSel.innerHTML = (state.partners || []).map((p, i) => `<option value="${i}">${escapeHtml(p.name)}</option>`).join("");
    loadPartnerEditor(0);

    // Sondaggio
    document.getElementById("pollQuestionInput").value = state.sundayPoll?.question || "";
  }

  function loadAlboEditor(idx) {
    const ev = (state.alboDoro || [])[idx];
    if (!ev) return;
    document.getElementById("alboTitleInput").value = ev.title || "";
    document.getElementById("alboDateInput").value = ev.date || "";
    document.getElementById("alboStoryInput").value = ev.fullStory || ev.summary || "";
  }

  function loadNewsEditor(idx) {
    const item = (state.newsTop3 || [])[idx];
    if (!item) return;
    document.getElementById("newsCatInput").value = item.category || "MOTOGP";
    document.getElementById("newsTitleInput").value = item.title || "";
    document.getElementById("newsSummaryInput").value = item.summary || "";
    document.getElementById("newsBodyInput").value = item.body || "";
  }

  function loadPartnerEditor(idx) {
    const p = (state.partners || [])[idx];
    if (!p) return;
    document.getElementById("partnerGuestBenefitInput").value = p.guestBenefit || "";
    document.getElementById("partnerPlatinoBenefitInput").value = p.platinoBenefit || "";
    document.getElementById("partnerFuorigiriBenefitInput").value = p.fuorigiriBenefit || "";
  }

  function renderAllAdminLists() {
    // Membri
    const mList = document.getElementById("adminMembersList");
    mList.innerHTML = (state.membersRoster || []).map((m, i) => `
      <div class="stat-box" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><strong>${escapeHtml(m.name)}</strong> — <span class="pill-badge">${escapeHtml(m.tier)}</span></div>
        <button type="button" class="btn btn-danger" style="padding:5px 10px;" data-del-member="${i}">Rimuovi</button>
      </div>
    `).join("") || `<p class="muted-note">Nessun membro registrato.</p>`;

    mList.querySelectorAll("[data-del-member]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.membersRoster.splice(Number(btn.dataset.delMember), 1);
        saveLocal();
      });
    });

    // Opzioni sondaggio
    const pOpts = document.getElementById("adminPollOptionsList");
    pOpts.innerHTML = (state.sundayPoll?.options || []).map((o, i) => `
      <div class="stat-box" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><strong>${escapeHtml(o.label)}</strong> (${Number(o.votes) || 0} voti)</div>
        <button type="button" class="btn btn-danger" style="padding:5px 10px;" data-del-poll="${i}">Elimina</button>
      </div>
    `).join("") || `<p class="muted-note">Nessuna opzione nel sondaggio.</p>`;

    pOpts.querySelectorAll("[data-del-poll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sundayPoll.options.splice(Number(btn.dataset.delPoll), 1);
        saveLocal();
      });
    });

    // Fotografi
    const phList = document.getElementById("adminPhotographersList");
    phList.innerHTML = (state.photographers || []).map((p, i) => `
      <div class="stat-box" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><strong>${escapeHtml(p.name)}</strong> · ${escapeHtml(p.spot)} (${escapeHtml(p.timeWindow || "")})</div>
        <button type="button" class="btn btn-danger" style="padding:5px 10px;" data-del-photog="${i}">Rimuovi</button>
      </div>
    `).join("") || `<p class="muted-note">Nessun fotografo attivo.</p>`;

    phList.querySelectorAll("[data-del-photog]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.photographers.splice(Number(btn.dataset.delPhotog), 1);
        saveLocal();
      });
    });

    // Store items
    const stList = document.getElementById("adminStoreList");
    stList.innerHTML = (state.storeItems || []).map((it, i) => `
      <div class="stat-box" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
        <div><strong>${escapeHtml(it.name)}</strong> — ${escapeHtml(String(it.priceEur))}€</div>
        ${i > 0 ? `<button type="button" class="btn btn-danger" style="padding:5px 10px;" data-del-store="${i}">Rimuovi</button>` : `<span class="pill-badge">Articolo Lancio</span>`}
      </div>
    `).join("");

    stList.querySelectorAll("[data-del-store]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.storeItems.splice(Number(btn.dataset.delStore), 1);
        saveLocal();
      });
    });

    // Mercatino moderazione
    const mktWrap = document.getElementById("adminMarketModerationList");
    const ads = state.marketListings || [];
    mktWrap.innerHTML = ads.length ? ads.map((ad, i) => `
      <div class="stat-box" style="margin-bottom:10px;">
        <div class="section-head" style="margin-bottom:6px;">
          <strong>${escapeHtml(ad.title)}</strong>
          <span class="pill-badge">${escapeHtml(ad.status === "approved" ? "APPROVATO" : "IN ATTESA")}</span>
        </div>
        <p class="muted-note" style="margin:0 0 8px;">${escapeHtml(ad.description || "")} — ${escapeHtml(String(ad.price || ""))}€ (${escapeHtml(ad.sellerName || "")})</p>
        ${ad.photoDataUrl ? `<img src="${ad.photoDataUrl}" style="max-width:180px; border-radius:8px; margin-bottom:8px; display:block;" />` : ""}
        <div class="btn-row">
          <button type="button" class="btn btn-success" data-approve-ad="${i}">Approva</button>
          <button type="button" class="btn btn-danger" data-reject-ad="${i}">Rifiuta / Elimina</button>
        </div>
      </div>
    `).join("") : `<p class="muted-note">Nessun annuncio nel mercatino.</p>`;

    mktWrap.querySelectorAll("[data-approve-ad]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.marketListings[Number(btn.dataset.approveAd)].status = "approved";
        saveLocal();
      });
    });
    mktWrap.querySelectorAll("[data-reject-ad]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.marketListings.splice(Number(btn.dataset.rejectAd), 1);
        saveLocal();
      });
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => resolve("");
      r.readAsDataURL(file);
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const keyInput = document.getElementById("adminKeyInput");
    keyInput.value = adminKey;
    document.getElementById("saveAdminKeyBtn").addEventListener("click", () => {
      adminKey = keyInput.value.trim();
      sessionStorage.setItem(ADMIN_KEY_STORAGE, adminKey);
      alert("Chiave X-Admin-Key salvata per la sessione.");
    });

    document.getElementById("btnSyncWorkerNow").addEventListener("click", publishToWorker);

    // Numeri club
    document.getElementById("adminStatsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const evVal = document.getElementById("statEventsInput").value;
      const riVal = document.getElementById("statRidersInput").value;
      const paVal = document.getElementById("statPartnersInput").value;
      const kmVal = document.getElementById("statKmInput").value;
      state.clubStats = {
        foundedYear: 2024,
        eventsCount: evVal === "" ? null : Number(evVal),
        activeRiders: riVal === "" ? null : Number(riVal),
        officialPartners: paVal === "" ? 4 : Number(paVal),
        kmRiddenTogether: kmVal === "" ? null : Number(kmVal)
      };
      saveLocal();
      alert("Numeri reali del club aggiornati.");
    });

    // Partner & sconti
    document.getElementById("partnerSelect").addEventListener("change", (e) => loadPartnerEditor(Number(e.target.value)));
    document.getElementById("adminPartnerForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const idx = Number(document.getElementById("partnerSelect").value || 0);
      state.partners[idx].guestBenefit = document.getElementById("partnerGuestBenefitInput").value.trim();
      state.partners[idx].platinoBenefit = document.getElementById("partnerPlatinoBenefitInput").value.trim();
      state.partners[idx].fuorigiriBenefit = document.getElementById("partnerFuorigiriBenefitInput").value.trim();
      saveLocal();
      alert("Vantaggi partner salvati.");
    });

    // Membri & livelli
    document.getElementById("adminMemberForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("memberNameInput").value.trim();
      const tier = document.getElementById("memberTierInput").value;
      if (!name) return;
      state.membersRoster = state.membersRoster || [];
      state.membersRoster.push({ name, tier });
      document.getElementById("memberNameInput").value = "";
      saveLocal();
    });

    // Sondaggio domenica
    document.getElementById("adminPollOptionForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.sundayPoll.question = document.getElementById("pollQuestionInput").value.trim() || "Sondaggio Uscita Domenicale";
      const label = document.getElementById("pollOptionLabelInput").value.trim();
      if (!label) return;
      state.sundayPoll.options = state.sundayPoll.options || [];
      state.sundayPoll.options.push({ label, votes: 0 });
      document.getElementById("pollOptionLabelInput").value = "";
      saveLocal();
    });

    // Radar Fotografi: se la meta non e' nel sondaggio, la aggiunge automaticamente + attiva avviso in Home
    document.getElementById("adminPhotographerForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("photogNameInput").value.trim();
      const spot = document.getElementById("photogSpotInput").value.trim();
      const curve = document.getElementById("photogCurveInput").value.trim();
      const timeWindow = document.getElementById("photogTimeInput").value.trim();
      if (!name || !spot) return;

      state.photographers = state.photographers || [];
      state.photographers.unshift({ id: "ph-" + Date.now(), name, spot, curve, timeWindow });

      state.sundayPoll.options = state.sundayPoll.options || [];
      const existsInPoll = state.sundayPoll.options.some(
        (o) => (o.label || "").trim().toLowerCase() === spot.toLowerCase()
      );
      let addedToPoll = false;
      if (!existsInPoll) {
        state.sundayPoll.options.push({ label: spot, votes: 0 });
        addedToPoll = true;
      }

      state.photographerAlert = {
        active: true,
        photographerName: name,
        spotName: spot,
        curveOrSpot: curve,
        timeWindow,
        addedToPoll,
        updatedAt: new Date().toISOString()
      };

      e.target.reset();
      saveLocal();
      alert(addedToPoll ? "Fotografo salvato e meta aggiunta automaticamente al sondaggio domenicale." : "Fotografo salvato e collegato alla meta esistente.");
    });

    // Top 3 News
    document.getElementById("newsSlotSelect").addEventListener("change", (e) => loadNewsEditor(Number(e.target.value)));
    document.getElementById("adminNewsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const idx = Number(document.getElementById("newsSlotSelect").value || 0);
      state.newsTop3[idx] = {
        ...state.newsTop3[idx],
        category: document.getElementById("newsCatInput").value.trim() || "MOTORSPORT",
        title: document.getElementById("newsTitleInput").value.trim(),
        summary: document.getElementById("newsSummaryInput").value.trim(),
        body: document.getElementById("newsBodyInput").value.trim(),
        updatedAt: new Date().toISOString()
      };
      saveLocal();
      alert("Notizia interna aggiornata.");
    });

    // Albo d'Oro + multi-foto
    document.getElementById("alboSelect").addEventListener("change", (e) => loadAlboEditor(Number(e.target.value)));
    document.getElementById("adminAlboForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const idx = Number(document.getElementById("alboSelect").value || 0);
      const ev = state.alboDoro[idx];
      ev.title = document.getElementById("alboTitleInput").value.trim();
      ev.date = document.getElementById("alboDateInput").value.trim();
      ev.fullStory = document.getElementById("alboStoryInput").value.trim();
      ev.summary = ev.fullStory.slice(0, 140);

      const filesInput = document.getElementById("alboPhotosInput");
      if (filesInput && filesInput.files && filesInput.files.length) {
        ev.photos = ev.photos || [];
        for (const f of Array.from(filesInput.files)) {
          const dataUrl = await fileToDataUrl(f);
          if (dataUrl) ev.photos.push(dataUrl);
        }
        filesInput.value = "";
      }
      saveLocal();
      alert("Evento Albo d'Oro e foto salvati.");
    });

    // Store ufficiale
    document.getElementById("adminStoreForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("storeItemNameInput").value.trim();
      const priceEur = Number(document.getElementById("storeItemPriceInput").value || 0);
      const description = document.getElementById("storeItemDescInput").value.trim();
      const photoFile = document.getElementById("storeItemPhotoInput").files[0];
      if (!name) return;

      let image = "./maglia-fgb.png";
      if (photoFile) {
        image = await fileToDataUrl(photoFile);
      }
      state.storeItems.push({
        id: "item-" + Date.now(),
        name,
        priceEur,
        category: "Store Ufficiale",
        sizes: ["S", "M", "L", "XL", "XXL"],
        image,
        description
      });
      e.target.reset();
      saveLocal();
    });

    // Backup & Ripristino JSON
    document.getElementById("btnExportJson").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fgb-cockpit-backup-v25.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("importJsonInput").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        state = { ...state, ...parsed };
        saveLocal();
        populateFormFields();
        alert("Backup JSON ripristinato.");
      } catch {
        alert("File JSON non valido.");
      }
    });

    populateFormFields();
    renderChecklist();
    renderAllAdminLists();
  });
})();
