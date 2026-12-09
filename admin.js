/* =========================================================
   FUORI GIRI BIKERS — PANNELLO ADMIN TOTALE v93
   ========================================================= */
(() => {
  "use strict";

  const LS_ADMIN_KEY = "fgb_v93_admin_key";
  const LS_LOCAL_STATE = "fgb_v93_state_cache";

  let state = JSON.parse(JSON.stringify(window.FGB_DEFAULT_STATE));
  let adminKey = sessionStorage.getItem(LS_ADMIN_KEY) || "";
  let offlineMode = false;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function showToast(msg) {
    const el = $("#toastNotification");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function compressImageFile(file, maxWidth = 1024, quality = 0.74) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function markUnsaved() {
    $("#unsavedIndicator").textContent = "⚠️ Modifiche locali non ancora pubblicate online";
    $("#unsavedIndicator").style.color = "var(--gold)";
    localStorage.setItem(LS_LOCAL_STATE, JSON.stringify(state));
    updateSmartChecklist();
    updateJsonPreview();
  }

  /* =========================================================
     CARICAMENTO & AUTENTICAZIONE ADMIN
     ========================================================= */
  async function fetchCurrentState() {
    try {
      const cached = localStorage.getItem(LS_LOCAL_STATE);
      if (cached) state = { ...state, ...JSON.parse(cached) };
    } catch (_) {}

    try {
      const res = await fetch("/api/state");
      if (res.ok) {
        const remote = await res.json();
        if (remote && typeof remote === "object") {
          state = { ...window.FGB_DEFAULT_STATE, ...remote };
        }
      }
    } catch (_) {}
  }

  async function unlockAdminWorkspace(keyToVerify, isPreview = false) {
    if (isPreview) {
      offlineMode = true;
      $("#adminAuthGate").classList.add("hidden");
      $("#adminWorkspace").classList.remove("hidden");
      $("#adminSaveBar").classList.remove("hidden");
      renderAllAdminEditors();
      showToast("Modalità Anteprima Locale attiva");
      return;
    }

    try {
      const res = await fetch("/api/state", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Key": keyToVerify
        },
        body: JSON.stringify(state)
      });
      if (res.status === 401 || res.status === 403) {
        $("#adminAuthStatus").textContent = "❌ Chiave Admin non valida.";
        return;
      }
      adminKey = keyToVerify;
      sessionStorage.setItem(LS_ADMIN_KEY, adminKey);
      offlineMode = false;
      $("#adminAuthGate").classList.add("hidden");
      $("#adminWorkspace").classList.remove("hidden");
      $("#adminSaveBar").classList.remove("hidden");
      renderAllAdminEditors();
      showToast("Pannello Admin sbloccato!");
    } catch (_) {
      // Se Worker non ancora deployato localmente
      adminKey = keyToVerify;
      sessionStorage.setItem(LS_ADMIN_KEY, adminKey);
      offlineMode = true;
      $("#adminAuthGate").classList.add("hidden");
      $("#adminWorkspace").classList.remove("hidden");
      $("#adminSaveBar").classList.remove("hidden");
      renderAllAdminEditors();
      showToast("Worker offline: pannello aperto in modalità locale");
    }
  }

  /* =========================================================
     CHECKLIST INTELLIGENTE DI CONFIGURAZIONE INIZIALE
     ========================================================= */
  function updateSmartChecklist() {
    const checks = [
      {
        label: "Imposta numero WhatsApp reale dello Staff e link gruppo WhatsApp",
        done: state.club?.staffPhone && state.club.staffPhone !== "393330000000" && state.club.whatsappGroupUrl !== "https://chat.whatsapp.com/"
      },
      {
        label: "Configura l'email ufficiale di ricezione richieste sponsorizzazioni",
        done: state.club?.sponsorEmail && !state.club.sponsorEmail.includes("fuorigiribikers.it")
      },
      {
        label: "Verifica i vantaggi VIP e FUORIGIRI per tutti gli sponsor (CS Selleria, Adrenalin Bike, Corcione Racing, XNX Design)",
        done: (state.sponsors || []).every((s) => s.perksByLevel && (s.perksByLevel.vip || s.perksByLevel.fuorigiri))
      },
      {
        label: "Completa il roster ufficiale membri con i rispettivi livelli (VIP / FUORIGIRI)",
        done: (state.members || []).length >= 5
      },
      {
        label: "Carica almeno una foto reale nella galleria dell'Albo d'Oro (es. BKLF Academy 7 Giugno 2026)",
        done: (state.pastEvents || []).some((e) => Array.isArray(e.photos) && e.photos.length > 0)
      }
    ];

    const doneCount = checks.filter((c) => c.done).length;
    const pct = Math.round((doneCount / checks.length) * 100);
    $("#checklistProgressBadge").textContent = `${pct}% Completato (${doneCount}/${checks.length})`;

    const card = $("#smartChecklistCard");
    if (doneCount === checks.length) {
      card.classList.add("hidden");
    } else {
      card.classList.remove("hidden");
    }

    $("#smartChecklistItems").innerHTML = checks.map((c) => `
      <li class="${c.done ? "done" : ""}">
        <span>${c.done ? "✅" : "🔸"} ${escapeHtml(c.label)}</span>
        <span class="badge-pill">${c.done ? "OK" : "Da completare"}</span>
      </li>
    `).join("");
  }

  /* =========================================================
     RENDER EDITOR ADMIN
     ========================================================= */
  function renderAllAdminEditors() {
    renderClubTab();
    renderLevelsAndSponsorsTab();
    renderPollsAndPuntelliTab();
    renderPhotographersTab();
    renderNewsTab();
    renderEventsTab();
    renderMembersTab();
    renderModerationTab();
    updateSmartChecklist();
    updateJsonPreview();
  }

  function renderClubTab() {
    const c = state.club || {};
    $("#admFoundedYear").value = c.foundedYear || "2024";
    $("#admEventsCount").value = c.eventsCount ?? 0;
    $("#admRidersCount").value = c.ridersCount ?? 0;
    $("#admPartnersCount").value = c.partnersCount ?? (state.sponsors || []).length;
    $("#admTotalKm").value = c.totalKm || "";
    $("#admPitBoardMsg").value = c.pitBoardMessage || "";
    $("#admWhatsappGroup").value = c.whatsappGroupUrl || "";
    $("#admStaffPhone").value = c.staffPhone || "";
    $("#admSponsorEmail").value = c.sponsorEmail || "";
  }

  function renderLevelsAndSponsorsTab() {
    const levels = state.levels || [];
    $("#admLevelsList").innerHTML = levels.map((lvl, idx) => `
      <div class="admin-editor-box form-row-3">
        <div>
          <label>Nome Livello</label>
          <input type="text" value="${escapeHtml(lvl.name)}" data-lvl-idx="${idx}" data-lvl-field="name" />
        </div>
        <div>
          <label>Colore HEX</label>
          <input type="text" value="${escapeHtml(lvl.color)}" data-lvl-idx="${idx}" data-lvl-field="color" />
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <input type="number" value="${lvl.order ?? idx}" data-lvl-idx="${idx}" data-lvl-field="order" />
          ${idx > 2 ? `<button type="button" class="btn btn-sm btn-redline" data-del-lvl="${idx}">Elimina</button>` : ""}
        </div>
      </div>
    `).join("");

    $$("[data-lvl-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.lvlIdx);
        const f = inp.dataset.lvlField;
        state.levels[i][f] = f === "order" ? Number(inp.value) : inp.value;
        markUnsaved();
      });
    });

    $$("[data-del-lvl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.levels.splice(Number(btn.dataset.delLvl), 1);
        renderLevelsAndSponsorsTab();
        markUnsaved();
      });
    });

    // Sponsor & Vantaggi per livello
    const activeLevels = levels.filter((l) => l.id !== "ospite");
    $("#admSponsorsPerksEditor").innerHTML = (state.sponsors || []).map((sp, sIdx) => `
      <div class="admin-editor-box stack-form">
        <div class="form-row-3">
          <div>
            <label>Nome Sponsor</label>
            <input type="text" value="${escapeHtml(sp.name)}" data-sp-idx="${sIdx}" data-sp-field="name" />
          </div>
          <div>
            <label>Categoria</label>
            <input type="text" value="${escapeHtml(sp.category || "")}" data-sp-idx="${sIdx}" data-sp-field="category" />
          </div>
          <div style="display:flex;align-items:flex-end;gap:6px;">
            <input type="text" placeholder="Link Instagram" value="${escapeHtml(sp.instagram || "")}" data-sp-idx="${sIdx}" data-sp-field="instagram" />
            <button type="button" class="btn btn-sm btn-redline" data-del-sp="${sIdx}">✕</button>
          </div>
        </div>
        <div>
          <label>Descrizione breve</label>
          <input type="text" value="${escapeHtml(sp.description || "")}" data-sp-idx="${sIdx}" data-sp-field="description" />
        </div>
        <div class="form-row-2">
          ${activeLevels.map((lvl) => `
            <div>
              <label>Vantaggio per livello <strong>${escapeHtml(lvl.name)}</strong> (lascia vuoto se non attivo)</label>
              <input type="text" value="${escapeHtml((sp.perksByLevel && sp.perksByLevel[lvl.id]) || "")}" data-sp-perk="${sIdx}:${escapeHtml(lvl.id)}" placeholder="Es. Sconto 15% su tagliandi" />
            </div>
          `).join("")}
        </div>
      </div>
    `).join("");

    $$("[data-sp-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.sponsors[Number(inp.dataset.spIdx)][inp.dataset.spField] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-sp-perk]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const [sIdx, lvlId] = inp.dataset.spPerk.split(":");
        state.sponsors[Number(sIdx)].perksByLevel = state.sponsors[Number(sIdx)].perksByLevel || {};
        state.sponsors[Number(sIdx)].perksByLevel[lvlId] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-del-sp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sponsors.splice(Number(btn.dataset.delSp), 1);
        renderLevelsAndSponsorsTab();
        markUnsaved();
      });
    });
  }

  function renderPollsAndPuntelliTab() {
    const opts = state.poll?.options || [];
    $("#admPollOptionsList").innerHTML = opts.map((o, idx) => `
      <div class="admin-editor-box form-row-3">
        <div>
          <label>Meta / Passo</label>
          <input type="text" value="${escapeHtml(o.label)}" data-opt-idx="${idx}" data-opt-field="label" />
        </div>
        <div>
          <label>Distanza / Note</label>
          <input type="text" value="${escapeHtml(o.km || "")}" data-opt-idx="${idx}" data-opt-field="km" />
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <input type="number" value="${o.votes || 0}" data-opt-idx="${idx}" data-opt-field="votes" />
          <button type="button" class="btn btn-sm btn-redline" data-del-opt="${idx}">✕</button>
        </div>
      </div>
    `).join("");

    $$("[data-opt-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.optIdx);
        const f = inp.dataset.optField;
        state.poll.options[i][f] = f === "votes" ? Number(inp.value) : inp.value;
        markUnsaved();
      });
    });

    $$("[data-del-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.poll.options.splice(Number(btn.dataset.delOpt), 1);
        renderPollsAndPuntelliTab();
        markUnsaved();
      });
    });

    const att = state.attendance || {};
    $("#admAttendanceSummary").innerHTML = `
      Venerdì: <strong>${(att.venerdi || []).join(", ") || "Nessuno"}</strong> •
      Sabato: <strong>${(att.sabato || []).join(", ") || "Nessuno"}</strong> •
      Domenica: <strong>${(att.domenica || []).join(", ") || "Nessuno"}</strong>
    `;

    // Puntelli
    $("#admPuntelliList").innerHTML = (state.puntelli || []).map((pt, idx) => `
      <div class="admin-editor-box form-row-3">
        <div>
          <label>Nome Puntello</label>
          <input type="text" value="${escapeHtml(pt.name)}" data-pt-idx="${idx}" data-pt-field="name" />
        </div>
        <div>
          <label>Orario Ritrovo</label>
          <input type="text" value="${escapeHtml(pt.time)}" data-pt-idx="${idx}" data-pt-field="time" />
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <input type="url" value="${escapeHtml(pt.mapsUrl || "")}" data-pt-idx="${idx}" data-pt-field="mapsUrl" />
          <button type="button" class="btn btn-sm btn-redline" data-del-pt="${idx}">✕</button>
        </div>
      </div>
    `).join("");

    $$("[data-pt-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.puntelli[Number(inp.dataset.ptIdx)][inp.dataset.ptField] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-del-pt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.puntelli.splice(Number(btn.dataset.delPt), 1);
        renderPollsAndPuntelliTab();
        markUnsaved();
      });
    });
  }

  function renderPhotographersTab() {
    const list = state.photographers || [];
    $("#admPhotographersList").innerHTML = list.map((ph, idx) => `
      <div class="admin-editor-box stack-form">
        <div class="form-row-3">
          <div>
            <label>Nome Fotografo</label>
            <input type="text" value="${escapeHtml(ph.name)}" data-ph-idx="${idx}" data-ph-field="name" />
          </div>
          <div>
            <label>Passo / Itinerario (Sync Sondaggio)</label>
            <input type="text" value="${escapeHtml(ph.passName)}" data-ph-idx="${idx}" data-ph-field="passName" />
          </div>
          <div>
            <label>Curva / Spot</label>
            <input type="text" value="${escapeHtml(ph.spot || "")}" data-ph-idx="${idx}" data-ph-field="spot" />
          </div>
        </div>
        <div class="form-row-3">
          <div>
            <label>Fascia Oraria</label>
            <input type="text" value="${escapeHtml(ph.hours || "")}" data-ph-idx="${idx}" data-ph-field="hours" />
          </div>
          <div>
            <label>Instagram / Sito</label>
            <input type="url" value="${escapeHtml(ph.instagram || "")}" data-ph-idx="${idx}" data-ph-field="instagram" />
          </div>
          <div style="display:flex;align-items:flex-end;gap:8px;">
            <label class="check-item" style="flex:1;"><input type="checkbox" ${ph.active ? "checked" : ""} data-ph-active="${idx}" /> Attivo</label>
            <button type="button" class="btn btn-sm btn-redline" data-del-ph="${idx}">Elimina</button>
          </div>
        </div>
      </div>
    `).join("");

    $$("[data-ph-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.photographers[Number(inp.dataset.phIdx)][inp.dataset.phField] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-ph-active]").forEach((cb) => {
      cb.addEventListener("change", () => {
        state.photographers[Number(cb.dataset.phActive)].active = cb.checked;
        markUnsaved();
      });
    });

    $$("[data-del-ph]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.photographers.splice(Number(btn.dataset.delPh), 1);
        renderPhotographersTab();
        markUnsaved();
      });
    });
  }

  function renderNewsTab() {
    const news = state.news || [];
    $("#admNewsEditor").innerHTML = news.map((n, idx) => `
      <div class="admin-editor-box stack-form">
        <div class="form-row-3">
          <div>
            <label>Categoria</label>
            <input type="text" value="${escapeHtml(n.category)}" data-nw-idx="${idx}" data-nw-field="category" />
          </div>
          <div>
            <label>Fonte Ufficiale</label>
            <input type="text" value="${escapeHtml(n.sourceName || "")}" data-nw-idx="${idx}" data-nw-field="sourceName" />
          </div>
          <div>
            <label>URL Fonte</label>
            <input type="url" value="${escapeHtml(n.sourceUrl || "")}" data-nw-idx="${idx}" data-nw-field="sourceUrl" />
          </div>
        </div>
        <div>
          <label>Titolo Notizia #${idx + 1}</label>
          <input type="text" value="${escapeHtml(n.title)}" data-nw-idx="${idx}" data-nw-field="title" />
        </div>
        <div>
          <label>Riassunto Card</label>
          <input type="text" value="${escapeHtml(n.summary)}" data-nw-idx="${idx}" data-nw-field="summary" />
        </div>
        <div>
          <label>Articolo Completo Modale</label>
          <textarea rows="3" data-nw-idx="${idx}" data-nw-field="content">${escapeHtml(n.content || "")}</textarea>
        </div>
      </div>
    `).join("");

    $$("[data-nw-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.news[Number(inp.dataset.nwIdx)][inp.dataset.nwField] = inp.value;
        markUnsaved();
      });
    });
  }

  function renderEventsTab() {
    const events = state.pastEvents || [];
    $("#admEventsEditor").innerHTML = events.map((ev, idx) => `
      <div class="admin-editor-box stack-form">
        <div class="form-row-3">
          <div>
            <label>Titolo Evento / Raduno</label>
            <input type="text" value="${escapeHtml(ev.title)}" data-ev-idx="${idx}" data-ev-field="title" />
          </div>
          <div>
            <label>Data</label>
            <input type="text" value="${escapeHtml(ev.date)}" data-ev-idx="${idx}" data-ev-field="date" />
          </div>
          <div style="display:flex;align-items:flex-end;gap:6px;">
            <input type="text" value="${escapeHtml(ev.location || "")}" placeholder="Luogo" data-ev-idx="${idx}" data-ev-field="location" />
            <button type="button" class="btn btn-sm btn-redline" data-del-ev="${idx}">Elimina</button>
          </div>
        </div>
        <div>
          <label>Racconto Evento</label>
          <textarea rows="2" data-ev-idx="${idx}" data-ev-field="description">${escapeHtml(ev.description)}</textarea>
        </div>
        <div>
          <label>+ Aggiungi Multi-Foto Evento (compressione auto)</label>
          <input type="file" accept="image/*" multiple data-ev-upload="${idx}" />
          <div class="event-modal-photos" style="margin-top:8px;">
            ${(ev.photos || []).map((src, pIdx) => `
              <div style="position:relative;">
                <img src="${src}" alt="Foto ${pIdx + 1}" />
                <button type="button" class="btn btn-sm btn-redline" style="position:absolute;top:4px;right:4px;" data-del-ev-photo="${idx}:${pIdx}">✕</button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `).join("");

    $$("[data-ev-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.pastEvents[Number(inp.dataset.evIdx)][inp.dataset.evField] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-ev-upload]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const idx = Number(inp.dataset.evUpload);
        const files = Array.from(inp.files || []);
        state.pastEvents[idx].photos = state.pastEvents[idx].photos || [];
        for (const f of files) {
          const compressed = await compressImageFile(f, 1024, 0.74);
          state.pastEvents[idx].photos.push(compressed);
        }
        renderEventsTab();
        markUnsaved();
        showToast(`${files.length} foto aggiunte all'evento!`);
      });
    });

    $$("[data-del-ev-photo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [eIdx, pIdx] = btn.dataset.delEvPhoto.split(":").map(Number);
        state.pastEvents[eIdx].photos.splice(pIdx, 1);
        renderEventsTab();
        markUnsaved();
      });
    });

    $$("[data-del-ev]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pastEvents.splice(Number(btn.dataset.delEv), 1);
        renderEventsTab();
        markUnsaved();
      });
    });
  }

  function renderMembersTab() {
    const reqs = state.pendingMemberRequests || [];
    $("#admPendingRequestsList").innerHTML = reqs.length
      ? reqs.map((r, idx) => `
          <div class="admin-editor-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div>
              <strong>${escapeHtml(r.name)}</strong> — Moto: ${escapeHtml(r.bike)} • Tel: ${escapeHtml(r.phone)}
            </div>
            <div class="form-actions-row">
              <button type="button" class="btn btn-sm btn-green" data-approve-req="${idx}">Approva (VIP)</button>
              <button type="button" class="btn btn-sm btn-redline" data-reject-req="${idx}">Rifiuta</button>
            </div>
          </div>
        `).join("")
      : `<p class="small-hint">Nessuna richiesta di tesseramento in attesa.</p>`;

    $$("[data-approve-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.approveReq);
        const req = state.pendingMemberRequests[idx];
        state.members.push({
          id: "m-" + Date.now(),
          name: req.name,
          role: "Rider Ufficiale",
          bike: req.bike,
          levelId: "vip",
          cardCode: "FGB-VIP-" + String(state.members.length + 1).padStart(3, "0")
        });
        state.pendingMemberRequests.splice(idx, 1);
        renderMembersTab();
        markUnsaved();
        showToast(`${req.name} approvato nel roster!`);
      });
    });

    $$("[data-reject-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pendingMemberRequests.splice(Number(btn.dataset.rejectReq), 1);
        renderMembersTab();
        markUnsaved();
      });
    });

    const levels = state.levels || [];
    $("#admMembersList").innerHTML = (state.members || []).map((m, idx) => `
      <div class="admin-editor-box form-row-3">
        <div>
          <label>Nome Rider</label>
          <input type="text" value="${escapeHtml(m.name)}" data-mb-idx="${idx}" data-mb-field="name" />
        </div>
        <div>
          <label>Moto & Ruolo</label>
          <input type="text" value="${escapeHtml(m.bike || "")}" data-mb-idx="${idx}" data-mb-field="bike" />
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <select data-mb-idx="${idx}" data-mb-field="levelId">
            ${levels.map((l) => `<option value="${escapeHtml(l.id)}" ${m.levelId === l.id ? "selected" : ""}>${escapeHtml(l.name)}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-sm btn-redline" data-del-mb="${idx}">✕</button>
        </div>
      </div>
    `).join("");

    $$("[data-mb-idx]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.members[Number(inp.dataset.mbIdx)][inp.dataset.mbField] = inp.value;
        markUnsaved();
      });
    });

    $$("[data-del-mb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.members.splice(Number(btn.dataset.delMb), 1);
        renderMembersTab();
        markUnsaved();
      });
    });
  }

  function renderModerationTab() {
    const mk = state.marketItems || [];
    $("#admMarketModerationList").innerHTML = mk.length
      ? mk.map((item, idx) => `
          <div class="admin-editor-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div>
              <span class="badge-pill ${item.status === "approved" ? "green" : "gold"}">${escapeHtml(item.status.toUpperCase())}</span>
              <strong>${escapeHtml(item.title)}</strong> (${escapeHtml(item.price)}) — di ${escapeHtml(item.seller)}
            </div>
            <div class="form-actions-row">
              ${item.status !== "approved" ? `<button type="button" class="btn btn-sm btn-green" data-approve-mk="${idx}">Approva</button>` : ""}
              <button type="button" class="btn btn-sm btn-redline" data-del-mk="${idx}">Elimina</button>
            </div>
          </div>
        `).join("")
      : `<p class="small-hint">Nessun annuncio nel mercatino.</p>`;

    $$("[data-approve-mk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.marketItems[Number(btn.dataset.approveMk)].status = "approved";
        renderModerationTab();
        markUnsaved();
      });
    });

    $$("[data-del-mk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.marketItems.splice(Number(btn.dataset.delMk), 1);
        renderModerationTab();
        markUnsaved();
      });
    });

    const gl = state.galleryItems || [];
    $("#admGalleryModerationList").innerHTML = gl.length
      ? gl.map((g, idx) => `
          <div class="admin-editor-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${g.photo}" alt="" style="width:54px;height:54px;object-fit:cover;border-radius:6px;" />
              <div>
                <span class="badge-pill ${g.status === "approved" ? "green" : "gold"}">${escapeHtml(g.status.toUpperCase())}</span>
                <strong>${escapeHtml(g.author)}</strong>: ${escapeHtml(g.caption)}
              </div>
            </div>
            <div class="form-actions-row">
              ${g.status !== "approved" ? `<button type="button" class="btn btn-sm btn-green" data-approve-gl="${idx}">Approva</button>` : ""}
              <button type="button" class="btn btn-sm btn-redline" data-del-gl="${idx}">Elimina</button>
            </div>
          </div>
        `).join("")
      : `<p class="small-hint">Nessuna foto in gallery.</p>`;

    $$("[data-approve-gl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.galleryItems[Number(btn.dataset.approveGl)].status = "approved";
        renderModerationTab();
        markUnsaved();
      });
    });

    $$("[data-del-gl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.galleryItems.splice(Number(btn.dataset.delGl), 1);
        renderModerationTab();
        markUnsaved();
      });
    });
  }

  function updateJsonPreview() {
    const area = $("#jsonPreviewArea");
    if (area) area.value = JSON.stringify(state, null, 2);
  }

  /* =========================================================
     BINDING EVENTI ADMIN & PUBBLICAZIONE CLOUD (PUT /state)
     ========================================================= */
  function bindAdminEvents() {
    $("#adminLoginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      unlockAdminWorkspace($("#adminKeyInput").value.trim(), false);
    });

    $("#adminOfflinePreviewBtn").addEventListener("click", () => {
      unlockAdminWorkspace("", true);
    });

    $("#reopenChecklistBtn").addEventListener("click", () => {
      $("#smartChecklistCard").classList.remove("hidden");
      $("#smartChecklistCard").scrollIntoView({ behavior: "smooth" });
    });

    // Tabs navigation
    $$(".admin-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        $$(".admin-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        $$(".admin-panel").forEach((p) => p.classList.add("hidden"));
        document.getElementById(tab.dataset.adminTab).classList.remove("hidden");
      });
    });

    // Club inputs
    const bindClubField = (id, key, isNum = false) => {
      $(id).addEventListener("input", () => {
        state.club[key] = isNum ? Number($(id).value) : $(id).value;
        markUnsaved();
      });
    };
    bindClubField("#admFoundedYear", "foundedYear");
    bindClubField("#admEventsCount", "eventsCount", true);
    bindClubField("#admRidersCount", "ridersCount", true);
    bindClubField("#admPartnersCount", "partnersCount", true);
    bindClubField("#admTotalKm", "totalKm");
    bindClubField("#admPitBoardMsg", "pitBoardMessage");
    bindClubField("#admWhatsappGroup", "whatsappGroupUrl");
    bindClubField("#admStaffPhone", "staffPhone");
    bindClubField("#admSponsorEmail", "sponsorEmail");

    // Add buttons
    $("#addCustomLevelBtn").addEventListener("click", () => {
      const name = prompt("Nome nuovo livello (es. STAFF / FOUNDER):");
      if (!name) return;
      state.levels.push({
        id: name.toLowerCase().replace(/[^a-z0-9]/g, ""),
        name,
        color: "#00f0ff",
        order: state.levels.length
      });
      renderLevelsAndSponsorsTab();
      markUnsaved();
    });

    $("#addSponsorBtn").addEventListener("click", () => {
      state.sponsors.push({
        id: "sp-" + Date.now(),
        name: "Nuovo Partner",
        category: "Accessori & Ricambi",
        instagram: "https://instagram.com/",
        description: "Convenzione ufficiale Fuori Giri Bikers.",
        perksByLevel: { vip: "Sconto 10%", fuorigiri: "Sconto 15%" }
      });
      renderLevelsAndSponsorsTab();
      markUnsaved();
    });

    $("#addPollOptionBtn").addEventListener("click", () => {
      state.poll.options.push({
        id: "opt-" + Date.now(),
        label: "Nuova Meta Domenica",
        km: "180 km",
        mapsUrl: "https://www.google.com/maps",
        votes: 0,
        voters: []
      });
      renderPollsAndPuntelliTab();
      markUnsaved();
    });

    $("#resetVotesBtn").addEventListener("click", () => {
      (state.poll.options || []).forEach((o) => { o.votes = 0; o.voters = []; });
      renderPollsAndPuntelliTab();
      markUnsaved();
      showToast("Voti azzerati!");
    });

    $("#resetAttendanceBtn").addEventListener("click", () => {
      state.attendance = { venerdi: [], sabato: [], domenica: [] };
      renderPollsAndPuntelliTab();
      markUnsaved();
      showToast("Presenze weekend azzerate!");
    });

    $("#addPuntelloBtn").addEventListener("click", () => {
      state.puntelli.push({
        id: "pt-" + Date.now(),
        name: "Nuovo Puntello",
        time: "09:00",
        mapsUrl: "https://www.google.com/maps",
        meteoUrl: "https://www.3bmeteo.com"
      });
      renderPollsAndPuntelliTab();
      markUnsaved();
    });

    $("#addPhotographerBtn").addEventListener("click", () => {
      state.photographers.push({
        id: "ph-" + Date.now(),
        name: "Nuovo Fotografo",
        passName: "Passo del Matese & Bocca della Selva",
        spot: "Curva Panoramica",
        hours: "10:00 - 13:00",
        instagram: "https://instagram.com/",
        active: true,
        bannerId: "photo-banner-" + Date.now()
      });
      renderPhotographersTab();
      markUnsaved();
    });

    $("#addPastEventBtn").addEventListener("click", () => {
      state.pastEvents.unshift({
        id: "ev-" + Date.now(),
        title: "Nuovo Raduno / Uscita Ufficiale",
        date: "2026",
        location: "Campania",
        description: "Descrizione evento ufficiale Fuori Giri Bikers.",
        photos: []
      });
      renderEventsTab();
      markUnsaved();
    });

    $("#addMemberBtn").addEventListener("click", () => {
      state.members.push({
        id: "m-" + Date.now(),
        name: "Nuovo Rider",
        role: "Rider Ufficiale",
        bike: "Moto",
        levelId: "vip",
        cardCode: "FGB-VIP-" + String(state.members.length + 1).padStart(3, "0")
      });
      renderMembersTab();
      markUnsaved();
    });

    // Export / Import JSON
    $("#exportJsonBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fgb-v93-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    $("#importJsonInput").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          state = JSON.parse(ev.target.result);
          renderAllAdminEditors();
          markUnsaved();
          showToast("Backup JSON importato con successo!");
        } catch (_) {
          showToast("File JSON non valido.");
        }
      };
      reader.readAsText(file);
    });

    $("#resetDefaultStateBtn").addEventListener("click", () => {
      if (!confirm("Vuoi ripristinare tutti i dati allo stato iniziale predefinito?")) return;
      state = JSON.parse(JSON.stringify(window.FGB_DEFAULT_STATE));
      renderAllAdminEditors();
      markUnsaved();
    });

    // Publish Cloud PUT /api/state
    $("#publishCloudBtn").addEventListener("click", async () => {
      state.club.pitBoardUpdatedAt = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
      localStorage.setItem(LS_LOCAL_STATE, JSON.stringify(state));

      if (offlineMode) {
        $("#unsavedIndicator").textContent = "✅ Salvato in cache locale (deploya Worker per sync online)";
        $("#unsavedIndicator").style.color = "var(--green)";
        showToast("Stato salvato localmente!");
        return;
      }

      try {
        const res = await fetch("/api/state", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Key": adminKey
          },
          body: JSON.stringify(state)
        });
        if (!res.ok) throw new Error("Errore " + res.status);
        $("#unsavedIndicator").textContent = "✅ Pubblicato online su Cloudflare KV!";
        $("#unsavedIndicator").style.color = "var(--green)";
        showToast("🚀 Aggiornamenti pubblicati online!");
      } catch (err) {
        showToast("Errore pubblicazione cloud: verifica Worker e X-Admin-Key");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    await fetchCurrentState();
    bindAdminEvents();
    if (adminKey) {
      unlockAdminWorkspace(adminKey, false);
    }
  });
})();
