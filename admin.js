/* ============================================================================
   FUORI GIRI BIKERS · DIREZIONE GARA ADMIN ENGINE v46.0
   Gestione completa app membri, checklist intelligente setup, livelli e
   vantaggi personalizzati per sponsor, backup JSON e sync Cloudflare KV.
   ============================================================================ */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    STATE: 'fgb_cockpit_state_v46_0',
    ADMIN_TOKEN: 'fgb_admin_secret_v46_0'
  };

  let adminState = cloneData(window.FGB_DATA || {});
  let adminSecret = '';

  function cloneData(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch {
      return {};
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  function updateAdminSyncPill(online, text) {
    const pill = document.getElementById('adminSyncPill');
    const lbl = document.getElementById('adminSyncText');
    if (!pill || !lbl) return;
    pill.classList.toggle('offline', !online);
    lbl.textContent = text;
  }

  function mergeState(base, remote) {
    if (!remote || typeof remote !== 'object') return base;
    return {
      ...base,
      ...remote,
      club: { ...(base.club || {}), ...(remote.club || {}) },
      pitBoard: { ...(base.pitBoard || {}), ...(remote.pitBoard || {}) },
      settimana: {
        ...(base.settimana || {}),
        ...(remote.settimana || {}),
        presenze: {
          ...(base.settimana?.presenze || {}),
          ...(remote.settimana?.presenze || {})
        }
      }
    };
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STATE);
      if (raw) {
        adminState = mergeState(cloneData(window.FGB_DATA || {}), JSON.parse(raw));
      }
    } catch {
      // Fallback silenzioso
    }
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(adminState));
    } catch {
      // Quota storage
    }
  }

  /* ==========================================================================
     AUTENTICAZIONE & CLOUD WORKER
     ========================================================================== */
  async function verifyAndUnlockAdmin(secret, silent = false) {
    const apiBase = adminState.apiBase || window.FGB_DATA?.apiBase;
    if (!secret) return false;

    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/auth`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Key': secret
          },
          body: JSON.stringify({ key: secret })
        });
        if (res.status === 401) {
          if (!silent) showToast('Password Direzione Gara errata.');
          return false;
        }
      } catch {
        // Offline fallback
      }
    }

    adminSecret = secret;
    sessionStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, secret);
    document.getElementById('adminLoginGate').style.display = 'none';
    document.getElementById('adminWorkspace').style.display = 'block';
    document.getElementById('adminLogoutBtn').style.display = 'inline-flex';
    await reloadFromCloud(true);
    return true;
  }

  async function reloadFromCloud(silent = false) {
    const apiBase = adminState.apiBase || window.FGB_DATA?.apiBase;
    if (!apiBase) {
      updateAdminSyncPill(false, 'Locale');
      renderAdminAll();
      return;
    }

    try {
      updateAdminSyncPill(true, 'Sincronizzazione...');
      const res = await fetch(`${apiBase}/state`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const remote = data.state || data.data || data;
      if (remote && typeof remote === 'object' && remote.club) {
        adminState = mergeState(cloneData(window.FGB_DATA || {}), remote);
        saveLocalState();
      }
      updateAdminSyncPill(true, 'Cloud Sincronizzato');
      if (!silent) showToast('Stato ricaricato dal Cloud!');
    } catch {
      updateAdminSyncPill(false, 'Cache Locale');
      if (!silent) showToast('Offline: caricati dati salvati sul dispositivo.');
    }
    renderAdminAll();
  }

  async function publishStateToCloud() {
    collectStaticForms();
    saveLocalState();
    renderSmartSetupChecklist();

    const apiBase = adminState.apiBase || window.FGB_DATA?.apiBase;
    if (!apiBase) {
      showToast('Modifiche salvate in locale!');
      return;
    }

    try {
      updateAdminSyncPill(true, 'Pubblicazione...');
      const res = await fetch(`${apiBase}/state`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': adminSecret
        },
        body: JSON.stringify(adminState)
      });

      if (res.status === 401) {
        updateAdminSyncPill(false, 'Password Errata (401)');
        showToast('Errore 401: chiave admin rifiutata dal Worker.');
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);

      updateAdminSyncPill(true, 'Online v46.0 ✓');
      showToast('Pubblicato Live per tutti i membri!');
    } catch {
      updateAdminSyncPill(false, 'Errore Rete');
      showToast('Salvato sul dispositivo, errore invio al Cloud.');
    }
  }

  function collectStaticForms() {
    if (!adminState.club) adminState.club = {};
    adminState.club.annoNascita = document.getElementById('admClubYear')?.value.trim() || '2024';
    adminState.club.usciteCreate = Number(document.getElementById('admClubRides')?.value || 0);
    adminState.club.kmGruppo = document.getElementById('admClubKm')?.value.trim() || '4.600+';
    adminState.club.whatsappNumber = document.getElementById('admClubWa')?.value.trim() || '393518114084';
    adminState.club.sponsorEmail = document.getElementById('admClubEmail')?.value.trim() || '';

    if (!adminState.pitBoard) adminState.pitBoard = {};
    adminState.pitBoard.active = document.getElementById('admPitActive')?.value === 'true';
    adminState.pitBoard.badge = document.getElementById('admPitBadge')?.value.trim() || 'DIREZIONE GARA · LIVE';
    adminState.pitBoard.title = document.getElementById('admPitTitle')?.value.trim() || '';
    adminState.pitBoard.message = document.getElementById('admPitMessage')?.value.trim() || '';

    if (!adminState.settimana) adminState.settimana = {};
    adminState.settimana.etichetta = document.getElementById('admWeekLabel')?.value.trim() || '';
    adminState.settimana.puntelloPrincipale = document.getElementById('admWeekPuntello')?.value.trim() || '';
    adminState.settimana.noteSettimana = document.getElementById('admWeekNotes')?.value.trim() || '';
  }

  /* ==========================================================================
     CHECKLIST INTELLIGENTE SETUP INIZIALE (SCOMPARE QUANDO TUTTO È PRONTO)
     ========================================================================== */
  function renderSmartSetupChecklist() {
    const card = document.getElementById('smartSetupChecklistCard');
    const itemsBox = document.getElementById('smartChecklistItems');
    const countBadge = document.getElementById('smartChecklistCount');
    if (!card || !itemsBox || !countBadge) return;

    const tasks = [];

    // 1. Verifica che i partner reali abbiano i vantaggi dettagliati personalizzati (non solo il testo segnaposto)
    const partnersNeedingDetails = (adminState.partner || []).filter((p) => {
      const vals = Object.values(p.vantaggiLivelli || {}).join(' ');
      return !vals || vals.includes('Mostra tessera digitale');
    });
    if (partnersNeedingDetails.length > 0) {
      tasks.push({
        label: `Personalizza i vantaggi esatti per ${partnersNeedingDetails.map((p) => p.nome).join(', ')}`,
        tab: 'tab-levels'
      });
    }

    // 2. Verifica richieste account o annunci mercatino in attesa
    const pendingReqs = (adminState.richiesteAccount || []).length;
    if (pendingReqs > 0) {
      tasks.push({
        label: `Approva o gestisci ${pendingReqs} richieste di nuova tessera Rider`,
        tab: 'tab-members'
      });
    }

    const pendingAds = (adminState.mercatino || []).filter((a) => a.approvato === false).length;
    if (pendingAds > 0) {
      tasks.push({
        label: `Modera ${pendingAds} annunci nel Mercatino Bikers`,
        tab: 'tab-moderation'
      });
    }

    // 3. Verifica che almeno un evento dell'Albo d'Oro abbia foto reali caricate
    const eventsOnlyLogo = (adminState.eventiPassati || []).filter(
      (e) => !Array.isArray(e.galleriaFoto) || e.galleriaFoto.every((src) => src === 'logo-fgb.png')
    );
    if (eventsOnlyLogo.length > 0) {
      tasks.push({
        label: `Carica le foto reali nella galleria Albo d’Oro (${eventsOnlyLogo[0].titolo})`,
        tab: 'tab-events'
      });
    }

    // 4. Verifica mete nel sondaggio
    if ((adminState.settimana?.mete || []).length < 2) {
      tasks.push({
        label: 'Inserisci almeno 2 mete votabili nel sondaggio della domenica',
        tab: 'tab-week'
      });
    }

    if (tasks.length === 0) {
      card.style.display = 'none';
      return;
    }

    card.style.display = 'block';
    countBadge.textContent = `${tasks.length} da perfezionare`;
    itemsBox.innerHTML = tasks
      .map(
        (t) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(5,6,9,0.65);padding:9px 12px;border-radius:10px;">
          <span style="font-size:0.84rem;">• ${escapeHtml(t.label)}</span>
          <button type="button" class="btn btn-gold btn-sm" data-jump-tab="${escapeHtml(t.tab)}">Configura</button>
        </div>
      `
      )
      .join('');
  }

  /* ==========================================================================
     RENDERING SEZIONI ADMIN
     ========================================================================== */
  function renderAdminAll() {
    renderSmartSetupChecklist();
    renderClubAndPitAdmin();
    renderWeekAndPhotographersAdmin();
    renderLevelsAndPartnersAdmin();
    renderMembersAdmin();
    renderEventsAndNewsAdmin();
    renderModerationAdmin();
  }

  function renderClubAndPitAdmin() {
    const club = adminState.club || {};
    document.getElementById('admClubYear').value = club.annoNascita || '2024';
    document.getElementById('admClubRides').value = Number(club.usciteCreate || 0);
    document.getElementById('admClubKm').value = club.kmGruppo || '';
    document.getElementById('admClubWa').value = club.whatsappNumber || '';
    document.getElementById('admClubEmail').value = club.sponsorEmail || '';

    const pit = adminState.pitBoard || {};
    document.getElementById('admPitActive').value = pit.active === false ? 'false' : 'true';
    document.getElementById('admPitBadge').value = pit.badge || '';
    document.getElementById('admPitTitle').value = pit.title || '';
    document.getElementById('admPitMessage').value = pit.message || '';
  }

  function renderWeekAndPhotographersAdmin() {
    const sett = adminState.settimana || {};
    document.getElementById('admWeekLabel').value = sett.etichetta || '';
    document.getElementById('admWeekPuntello').value = sett.puntelloPrincipale || '';
    document.getElementById('admWeekNotes').value = sett.noteSettimana || '';

    const meteList = document.getElementById('admMeteList');
    if (meteList) {
      meteList.innerHTML = (sett.mete || [])
        .map(
          (m, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>Meta #${idx + 1} (${Array.isArray(m.voti) ? m.voti.length : 0} voti)</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-meta="${idx}">Elimina</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome Passo / Meta</label>
                <input type="text" class="input" data-meta-field="nome" data-idx="${idx}" value="${escapeHtml(m.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Distanza A/R</label>
                <input type="text" class="input" data-meta-field="distanza" data-idx="${idx}" value="${escapeHtml(m.distanza || '')}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Descrizione</label>
                <input type="text" class="input" data-meta-field="descrizione" data-idx="${idx}" value="${escapeHtml(m.descrizione || '')}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Link Google Maps</label>
                <input type="url" class="input" data-meta-field="mapsUrl" data-idx="${idx}" value="${escapeHtml(m.mapsUrl || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }

    const phList = document.getElementById('admPhotographersList');
    if (phList) {
      phList.innerHTML = (adminState.fotografiVerificati || [])
        .map(
          (ph, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>${escapeHtml(ph.nome)}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-ph="${idx}">Rimuovi</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome / Pagina Fotografo</label>
                <input type="text" class="input" data-ph-field="nome" data-idx="${idx}" value="${escapeHtml(ph.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Passo / Curva (collegato automaticamente al sondaggio)</label>
                <input type="text" class="input" data-ph-field="spot" data-idx="${idx}" value="${escapeHtml(ph.spot)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Orario Presenza</label>
                <input type="text" class="input" data-ph-field="orario" data-idx="${idx}" value="${escapeHtml(ph.orario)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Instagram</label>
                <input type="text" class="input" data-ph-field="instagram" data-idx="${idx}" value="${escapeHtml(ph.instagram || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderLevelsAndPartnersAdmin() {
    const levels = adminState.livelli || [];
    const lvlList = document.getElementById('admLevelsList');
    if (lvlList) {
      lvlList.innerHTML = levels
        .map(
          (lvl, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>Livello: ${escapeHtml(lvl.nome)} (ID: ${escapeHtml(lvl.id)})</strong>
              ${
                ['ospite', 'vip', 'fuorigiri'].includes(lvl.id)
                  ? '<span class="badge badge-cyan">Livello Base</span>'
                  : `<button type="button" class="btn btn-danger btn-sm" data-del-level="${idx}">Elimina</button>`
              }
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome Visualizzato</label>
                <input type="text" class="input" data-lvl-field="nome" data-idx="${idx}" value="${escapeHtml(lvl.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Tema Colore</label>
                <select class="select" data-lvl-field="colore" data-idx="${idx}">
                  <option value="cyan" ${lvl.colore === 'cyan' ? 'selected' : ''}>Ciano (Ospite)</option>
                  <option value="yellow" ${lvl.colore === 'yellow' ? 'selected' : ''}>Giallo (VIP)</option>
                  <option value="red-gold" ${lvl.colore === 'red-gold' ? 'selected' : ''}>Rosso &amp; Oro (FUORIGIRI)</option>
                </select>
              </div>
              <div class="form-group full">
                <label class="form-label">Descrizione</label>
                <input type="text" class="input" data-lvl-field="descrizione" data-idx="${idx}" value="${escapeHtml(lvl.descrizione || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }

    const activeLevels = levels.filter((l) => l.id !== 'ospite');
    const pList = document.getElementById('admPartnersList');
    if (pList) {
      pList.innerHTML = (adminState.partner || [])
        .map((p, idx) => {
          if (!p.vantaggiLivelli) p.vantaggiLivelli = {};
          const levelInputs = activeLevels
            .map(
              (lvl) => `
              <div class="form-group full">
                <label class="form-label">Vantaggio per Livello "${escapeHtml(lvl.nome)}" (lascia vuoto se non previsto da questo sponsor)</label>
                <input type="text" class="input" data-partner-lvl="${escapeHtml(lvl.id)}" data-idx="${idx}" value="${escapeHtml(p.vantaggiLivelli[lvl.id] || '')}" placeholder="Es. Sconto 15% su lavorazioni / Nessuno..." />
              </div>
            `
            )
            .join('');

          return `
            <div class="card" style="margin-bottom:12px;background:#080b10;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                <strong>${escapeHtml(p.nome)}</strong>
                <button type="button" class="btn btn-danger btn-sm" data-del-partner="${idx}">Rimuovi Partner</button>
              </div>
              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label">Nome Partner</label>
                  <input type="text" class="input" data-partner-field="nome" data-idx="${idx}" value="${escapeHtml(p.nome)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Categoria</label>
                  <input type="text" class="input" data-partner-field="categoria" data-idx="${idx}" value="${escapeHtml(p.categoria)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Zona</label>
                  <input type="text" class="input" data-partner-field="zona" data-idx="${idx}" value="${escapeHtml(p.zona || '')}" />
                </div>
                <div class="form-group">
                  <label class="form-label">WhatsApp Partner</label>
                  <input type="text" class="input" data-partner-field="whatsapp" data-idx="${idx}" value="${escapeHtml(p.whatsapp || '')}" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Descrizione Attività</label>
                  <input type="text" class="input" data-partner-field="descrizione" data-idx="${idx}" value="${escapeHtml(p.descrizione || '')}" />
                </div>
                ${levelInputs}
              </div>
            </div>
          `;
        })
        .join('');
    }

    const sList = document.getElementById('admStoreList');
    if (sList) {
      sList.innerHTML = (adminState.store || [])
        .map(
          (item, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>${escapeHtml(item.nome)}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-store="${idx}">Rimuovi</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Articolo</label>
                <input type="text" class="input" data-store-field="nome" data-idx="${idx}" value="${escapeHtml(item.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Prezzo / Disponibilità</label>
                <input type="text" class="input" data-store-field="prezzo" data-idx="${idx}" value="${escapeHtml(item.prezzo)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Descrizione</label>
                <input type="text" class="input" data-store-field="descrizione" data-idx="${idx}" value="${escapeHtml(item.descrizione || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderMembersAdmin() {
    const reqs = adminState.richiesteAccount || [];
    const reqList = document.getElementById('admRequestsList');
    if (reqList) {
      reqList.innerHTML = !reqs.length
        ? '<p class="card-text">Nessuna richiesta in attesa.</p>'
        : reqs
            .map(
              (r, idx) => `
              <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div>
                  <strong>${escapeHtml(r.nome)}</strong> · <span style="color:var(--gold);">${escapeHtml(r.moto)}</span>
                  <div class="card-meta" style="margin:2px 0 0;">Tel: ${escapeHtml(r.telefono || '—')} · Note: ${escapeHtml(r.note || '—')}</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-gold btn-sm" data-approve-req="${idx}">Approva &amp; Crea Tessera</button>
                  <button type="button" class="btn btn-danger btn-sm" data-reject-req="${idx}">Rifiuta</button>
                </div>
              </div>
            `
            )
            .join('');
    }

    const levels = (adminState.livelli || []).filter((l) => l.id !== 'ospite');
    const mList = document.getElementById('admMembersList');
    if (!mList) return;

    mList.innerHTML = (adminState.membri || [])
      .map(
        (m, idx) => `
        <div class="card" style="margin-bottom:12px;background:#080b10;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <strong>${escapeHtml(m.nome)} (${escapeHtml(m.tessera || 'FGB')})</strong>
            <button type="button" class="btn btn-danger btn-sm" data-del-member="${idx}">Rimuovi</button>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Nome / Nickname</label>
              <input type="text" class="input" data-member-field="nome" data-idx="${idx}" value="${escapeHtml(m.nome)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Codice Tessera</label>
              <input type="text" class="input" data-member-field="tessera" data-idx="${idx}" value="${escapeHtml(m.tessera || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Livello Club</label>
              <select class="select" data-member-field="grado" data-idx="${idx}">
                ${levels
                  .map(
                    (l) =>
                      `<option value="${escapeHtml(l.id)}" ${m.grado === l.id ? 'selected' : ''}>${escapeHtml(l.nome)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Ruolo</label>
              <input type="text" class="input" data-member-field="ruolo" data-idx="${idx}" value="${escapeHtml(m.ruolo || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Moto</label>
              <input type="text" class="input" data-member-field="moto" data-idx="${idx}" value="${escapeHtml(m.moto || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Uscite Registrate</label>
              <input type="number" class="input" data-member-field="uscite" data-idx="${idx}" value="${Number(m.uscite || 0)}" />
            </div>
            <div class="form-group full">
              <label class="form-label">Setup &amp; Modifiche</label>
              <input type="text" class="input" data-member-field="setup" data-idx="${idx}" value="${escapeHtml(m.setup || '')}" />
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderEventsAndNewsAdmin() {
    const evList = document.getElementById('admEventsList');
    if (evList) {
      evList.innerHTML = (adminState.eventiPassati || [])
        .map((ev, idx) => {
          const photos = Array.isArray(ev.galleriaFoto) ? ev.galleriaFoto : [];
          return `
            <div class="card" style="margin-bottom:12px;background:#080b10;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                <strong>${escapeHtml(ev.titolo)} (${photos.length} foto)</strong>
                <button type="button" class="btn btn-danger btn-sm" data-del-event="${idx}">Elimina</button>
              </div>
              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label">Titolo Evento</label>
                  <input type="text" class="input" data-event-field="titolo" data-idx="${idx}" value="${escapeHtml(ev.titolo)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Data</label>
                  <input type="text" class="input" data-event-field="data" data-idx="${idx}" value="${escapeHtml(ev.data)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Luogo</label>
                  <input type="text" class="input" data-event-field="luogo" data-idx="${idx}" value="${escapeHtml(ev.luogo || '')}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Badge / Partecipanti</label>
                  <input type="text" class="input" data-event-field="partecipanti" data-idx="${idx}" value="${escapeHtml(ev.partecipanti || '')}" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Riassunto Home</label>
                  <input type="text" class="input" data-event-field="riassunto" data-idx="${idx}" value="${escapeHtml(ev.riassunto || '')}" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Racconto Completo nel Modale</label>
                  <textarea class="textarea" data-event-field="racconto" data-idx="${idx}">${escapeHtml(ev.racconto || '')}</textarea>
                </div>
                <div class="form-group full">
                  <label class="form-label">Aggiungi Foto alla Galleria Evento</label>
                  <input type="file" class="input" accept="image/*" multiple data-event-upload="${idx}" />
                </div>
              </div>
              ${
                photos.length
                  ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
                       ${photos
                         .map(
                           (src, pIdx) => `
                           <div style="position:relative;">
                             <img src="${escapeHtml(src)}" alt="Foto" style="width:68px;height:68px;object-fit:cover;border-radius:8px;" />
                             <button type="button" class="btn btn-danger btn-sm" style="padding:2px 6px;position:absolute;top:2px;right:2px;" data-del-event-photo="${idx}:${pIdx}">×</button>
                           </div>
                         `
                         )
                         .join('')}
                     </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
    }

    const newsList = document.getElementById('admNewsList');
    if (newsList) {
      newsList.innerHTML = (adminState.paddockNews || [])
        .map(
          (n, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>News #${idx + 1}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-news="${idx}">Elimina</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Categoria</label>
                <input type="text" class="input" data-news-field="categoria" data-idx="${idx}" value="${escapeHtml(n.categoria)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Nome Fonte (es. MotoGP.com)</label>
                <input type="text" class="input" data-news-field="fonteNome" data-idx="${idx}" value="${escapeHtml(n.fonteNome || '')}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Titolo Notizia</label>
                <input type="text" class="input" data-news-field="titolo" data-idx="${idx}" value="${escapeHtml(n.titolo)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Riassunto Card</label>
                <input type="text" class="input" data-news-field="riassunto" data-idx="${idx}" value="${escapeHtml(n.riassunto)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Articolo Completo (Pop-up)</label>
                <textarea class="textarea" data-news-field="contenutoCompleto" data-idx="${idx}">${escapeHtml(n.contenutoCompleto || '')}</textarea>
              </div>
              <div class="form-group full">
                <label class="form-label">Link Fonte Ufficiale</label>
                <input type="url" class="input" data-news-field="fonteUrl" data-idx="${idx}" value="${escapeHtml(n.fonteUrl || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderModerationAdmin() {
    const mktList = document.getElementById('admMercatinoList');
    if (mktList) {
      const ads = adminState.mercatino || [];
      mktList.innerHTML = !ads.length
        ? '<p class="card-text">Nessun annuncio nel mercatino.</p>'
        : ads
            .map(
              (ad, idx) => `
              <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div>
                  <span class="badge ${ad.approvato !== false ? 'badge-green' : 'badge-yellow'}">${ad.approvato !== false ? 'APPROVATO' : 'IN ATTESA'}</span>
                  <strong style="margin-left:6px;">${escapeHtml(ad.titolo)}</strong> (${escapeHtml(ad.prezzo)})
                  <div class="card-meta" style="margin:2px 0 0;">Venditore: ${escapeHtml(ad.venditore)} · ${escapeHtml(ad.categoria)}</div>
                </div>
                <div style="display:flex;gap:8px;">
                  ${ad.approvato === false ? `<button type="button" class="btn btn-primary btn-sm" data-approve-ad="${idx}">Approva</button>` : ''}
                  <button type="button" class="btn btn-danger btn-sm" data-del-ad="${idx}">Elimina</button>
                </div>
              </div>
            `
            )
            .join('');
    }

    const galList = document.getElementById('admGalleryList');
    if (galList) {
      const photos = adminState.gallery || [];
      galList.innerHTML = photos
        .map(
          (g, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${escapeHtml(g.fotoUrl)}" alt="Foto" style="width:54px;height:54px;object-fit:cover;border-radius:8px;" />
              <div>
                <span class="badge ${g.approvato !== false ? 'badge-green' : 'badge-yellow'}">${g.approvato !== false ? 'APPROVATA' : 'IN ATTESA'}</span>
                <strong style="margin-left:6px;">${escapeHtml(g.didascalia)}</strong>
                <div class="card-meta" style="margin:2px 0 0;">Di ${escapeHtml(g.autore)}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              ${g.approvato === false ? `<button type="button" class="btn btn-primary btn-sm" data-approve-gal="${idx}">Approva</button>` : ''}
              <button type="button" class="btn btn-danger btn-sm" data-del-gal="${idx}">Elimina</button>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function readCompressedImage(file, maxWidth = 960) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = () => resolve('logo-fgb.png');
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve('logo-fgb.png');
      reader.readAsDataURL(file);
    });
  }

  function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('active', t.dataset.adminTab === tabId));
    document.querySelectorAll('.admin-panel').forEach((p) => p.classList.toggle('active', p.id === tabId));
  }

  /* ==========================================================================
     EVENTI ADMIN
     ========================================================================== */
  function bindAdminEvents() {
    document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await verifyAndUnlockAdmin(document.getElementById('adminSecretInput').value.trim(), false);
    });

    document.getElementById('adminLogoutBtn')?.addEventListener('click', () => {
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
      adminSecret = '';
      document.getElementById('adminWorkspace').style.display = 'none';
      document.getElementById('adminLoginGate').style.display = 'block';
      document.getElementById('adminLogoutBtn').style.display = 'none';
    });

    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchAdminTab(tab.dataset.adminTab));
    });

    document.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('[data-jump-tab]');
      if (jumpBtn) {
        switchAdminTab(jumpBtn.dataset.jumpTab);
        return;
      }

      if (e.target.closest('[data-del-meta]')) {
        const idx = Number(e.target.closest('[data-del-meta]').dataset.delMeta);
        adminState.settimana.mete.splice(idx, 1);
        renderWeekAndPhotographersAdmin();
        return;
      }

      if (e.target.closest('[data-del-ph]')) {
        const idx = Number(e.target.closest('[data-del-ph]').dataset.delPh);
        adminState.fotografiVerificati.splice(idx, 1);
        renderWeekAndPhotographersAdmin();
        return;
      }

      if (e.target.closest('[data-del-level]')) {
        const idx = Number(e.target.closest('[data-del-level]').dataset.delLevel);
        adminState.livelli.splice(idx, 1);
        renderLevelsAndPartnersAdmin();
        renderMembersAdmin();
        return;
      }

      if (e.target.closest('[data-del-partner]')) {
        const idx = Number(e.target.closest('[data-del-partner]').dataset.delPartner);
        adminState.partner.splice(idx, 1);
        renderLevelsAndPartnersAdmin();
        return;
      }

      if (e.target.closest('[data-del-store]')) {
        const idx = Number(e.target.closest('[data-del-store]').dataset.delStore);
        adminState.store.splice(idx, 1);
        renderLevelsAndPartnersAdmin();
        return;
      }

      if (e.target.closest('[data-approve-req]')) {
        const idx = Number(e.target.closest('[data-approve-req]').dataset.approveReq);
        const req = adminState.richiesteAccount.splice(idx, 1)[0];
        if (req) {
          const nextNum = String((adminState.membri || []).length + 1).padStart(3, '0');
          adminState.membri.push({
            id: 'mbr-' + Date.now(),
            nome: req.nome,
            tessera: 'FGB-' + nextNum,
            ruolo: 'Rider Ufficiale',
            grado: 'vip',
            moto: req.moto,
            telefono: req.telefono || '',
            setup: req.note || 'Configurazione Stradale',
            uscite: 1,
            medaglie: ['Rider VIP'],
            fotoUrl: 'logo-fgb.png',
            approvato: true
          });
          renderMembersAdmin();
          renderSmartSetupChecklist();
          showToast(`Tessera creata per ${req.nome}!`);
        }
        return;
      }

      if (e.target.closest('[data-reject-req]')) {
        const idx = Number(e.target.closest('[data-reject-req]').dataset.rejectReq);
        adminState.richiesteAccount.splice(idx, 1);
        renderMembersAdmin();
        renderSmartSetupChecklist();
        return;
      }

      if (e.target.closest('[data-del-member]')) {
        const idx = Number(e.target.closest('[data-del-member]').dataset.delMember);
        adminState.membri.splice(idx, 1);
        renderMembersAdmin();
        return;
      }

      if (e.target.closest('[data-del-event]')) {
        const idx = Number(e.target.closest('[data-del-event]').dataset.delEvent);
        adminState.eventiPassati.splice(idx, 1);
        renderEventsAndNewsAdmin();
        return;
      }

      if (e.target.closest('[data-del-event-photo]')) {
        const [eIdx, pIdx] = e.target.closest('[data-del-event-photo]').dataset.delEventPhoto.split(':').map(Number);
        adminState.eventiPassati[eIdx].galleriaFoto.splice(pIdx, 1);
        renderEventsAndNewsAdmin();
        return;
      }

      if (e.target.closest('[data-del-news]')) {
        const idx = Number(e.target.closest('[data-del-news]').dataset.delNews);
        adminState.paddockNews.splice(idx, 1);
        renderEventsAndNewsAdmin();
        return;
      }

      if (e.target.closest('[data-approve-ad]')) {
        const idx = Number(e.target.closest('[data-approve-ad]').dataset.approveAd);
        adminState.mercatino[idx].approvato = true;
        renderModerationAdmin();
        renderSmartSetupChecklist();
        return;
      }

      if (e.target.closest('[data-del-ad]')) {
        const idx = Number(e.target.closest('[data-del-ad]').dataset.delAd);
        adminState.mercatino.splice(idx, 1);
        renderModerationAdmin();
        renderSmartSetupChecklist();
        return;
      }

      if (e.target.closest('[data-approve-gal]')) {
        const idx = Number(e.target.closest('[data-approve-gal]').dataset.approveGal);
        adminState.gallery[idx].approvato = true;
        renderModerationAdmin();
        return;
      }

      if (e.target.closest('[data-del-gal]')) {
        const idx = Number(e.target.closest('[data-del-gal]').dataset.delGal);
        adminState.gallery.splice(idx, 1);
        renderModerationAdmin();
        return;
      }
    });

    // Sincronizzazione in tempo reale campi dinamici
    document.addEventListener('input', (e) => {
      const t = e.target;
      const idx = Number(t.dataset.idx);

      if (t.dataset.metaField) adminState.settimana.mete[idx][t.dataset.metaField] = t.value;
      if (t.dataset.phField) adminState.fotografiVerificati[idx][t.dataset.phField] = t.value;
      if (t.dataset.lvlField) adminState.livelli[idx][t.dataset.lvlField] = t.value;
      if (t.dataset.partnerField) adminState.partner[idx][t.dataset.partnerField] = t.value;
      if (t.dataset.partnerLvl) {
        if (!adminState.partner[idx].vantaggiLivelli) adminState.partner[idx].vantaggiLivelli = {};
        if (t.value.trim()) adminState.partner[idx].vantaggiLivelli[t.dataset.partnerLvl] = t.value;
        else delete adminState.partner[idx].vantaggiLivelli[t.dataset.partnerLvl];
      }
      if (t.dataset.storeField) adminState.store[idx][t.dataset.storeField] = t.value;
      if (t.dataset.memberField) {
        adminState.membri[idx][t.dataset.memberField] =
          t.dataset.memberField === 'uscite' ? Number(t.value || 0) : t.value;
      }
      if (t.dataset.eventField) adminState.eventiPassati[idx][t.dataset.eventField] = t.value;
      if (t.dataset.newsField) adminState.paddockNews[idx][t.dataset.newsField] = t.value;
    });

    // Upload multi-foto evento
    document.addEventListener('change', async (e) => {
      if (e.target.dataset.eventUpload !== undefined) {
        const idx = Number(e.target.dataset.eventUpload);
        const files = Array.from(e.target.files || []);
        if (!Array.isArray(adminState.eventiPassati[idx].galleriaFoto)) {
          adminState.eventiPassati[idx].galleriaFoto = [];
        }
        for (const f of files) {
          const url = await readCompressedImage(f, 960);
          adminState.eventiPassati[idx].galleriaFoto.push(url);
        }
        renderEventsAndNewsAdmin();
        renderSmartSetupChecklist();
        showToast(`${files.length} foto aggiunte all'evento!`);
      }
    });

    // Pulsanti aggiunta elementi
    document.getElementById('admAddMetaBtn')?.addEventListener('click', () => {
      adminState.settimana.mete.push({
        id: 'meta-' + Date.now(),
        nome: 'Nuova Meta Domenica',
        distanza: '150 km A/R',
        difficolta: 'Media',
        descrizione: 'Itinerario panoramico in gruppo.',
        mapsUrl: 'https://www.google.com/maps',
        voti: []
      });
      renderWeekAndPhotographersAdmin();
    });

    document.getElementById('admAddPhotographerBtn')?.addEventListener('click', () => {
      adminState.fotografiVerificati.push({
        id: 'foto-' + Date.now(),
        nome: 'Fotografo Passo',
        spot: 'Monte Terminio',
        orario: 'Domenica 10:30 – 12:30',
        instagram: '@fuori.giri.bikers',
        note: 'Collegato al sondaggio domenicale.'
      });
      renderWeekAndPhotographersAdmin();
    });

    document.getElementById('admAddLevelBtn')?.addEventListener('click', () => {
      const id = 'lvl-' + Date.now().toString(36);
      adminState.livelli.push({
        id,
        nome: 'Nuovo Livello Club',
        colore: 'yellow',
        descrizione: 'Livello personalizzato dalla Direzione Gara.'
      });
      renderLevelsAndPartnersAdmin();
      renderMembersAdmin();
    });

    document.getElementById('admAddPartnerBtn')?.addEventListener('click', () => {
      adminState.partner.push({
        id: 'partner-' + Date.now(),
        nome: 'Nuovo Sponsor FGB',
        categoria: 'Accessori & Servizi Moto',
        zona: 'Campania',
        descrizione: 'Convenzione ufficiale Fuori Giri Bikers.',
        logoUrl: 'logo-fgb.png',
        whatsapp: adminState.club?.whatsappNumber || '393518114084',
        vantaggiLivelli: {}
      });
      renderLevelsAndPartnersAdmin();
    });

    document.getElementById('admAddStoreBtn')?.addEventListener('click', () => {
      adminState.store.push({
        id: 'store-' + Date.now(),
        nome: 'Nuovo Articolo FGB',
        prezzo: 'Su prenotazione',
        descrizione: 'Merchandising ufficiale Fuori Giri Bikers.',
        taglie: ['S', 'M', 'L', 'XL'],
        fotoUrl: 'logo-fgb.png'
      });
      renderLevelsAndPartnersAdmin();
    });

    document.getElementById('admAddMemberBtn')?.addEventListener('click', () => {
      const nextNum = String((adminState.membri || []).length + 1).padStart(3, '0');
      adminState.membri.push({
        id: 'mbr-' + Date.now(),
        nome: 'Nuovo Rider',
        tessera: 'FGB-' + nextNum,
        ruolo: 'Rider Ufficiale',
        grado: 'vip',
        moto: 'Moto',
        setup: 'Configurazione Stradale',
        uscite: 1,
        medaglie: ['Rider VIP'],
        fotoUrl: 'logo-fgb.png',
        approvato: true
      });
      renderMembersAdmin();
    });

    document.getElementById('admAddEventBtn')?.addEventListener('click', () => {
      adminState.eventiPassati.unshift({
        id: 'ev-' + Date.now(),
        titolo: 'Nuovo Raduno / Uscita Ufficiale FGB',
        data: '2026',
        luogo: 'Campania',
        partecipanti: 'Gruppo Ufficiale',
        riassunto: 'Resoconto uscita ufficiale Fuori Giri Bikers.',
        racconto: 'Racconto completo dell’evento.',
        fotoUrl: 'logo-fgb.png',
        galleriaFoto: ['logo-fgb.png']
      });
      renderEventsAndNewsAdmin();
    });

    document.getElementById('admAddNewsBtn')?.addEventListener('click', () => {
      adminState.paddockNews.unshift({
        id: 'news-' + Date.now(),
        categoria: 'MOTOGP · PADDOCK',
        data: 'Oggi · Top News',
        titolo: 'Nuovo Aggiornamento Motorsport',
        riassunto: 'Sintesi rapida della notizia.',
        contenutoCompleto: 'Testo completo dell’articolo.',
        fonteNome: 'MotoGP.com',
        fonteUrl: 'https://www.motogp.com/it'
      });
      renderEventsAndNewsAdmin();
    });

    // Azzeramenti rapidi
    document.getElementById('admResetPollVotesBtn')?.addEventListener('click', () => {
      (adminState.settimana?.mete || []).forEach((m) => (m.voti = []));
      renderWeekAndPhotographersAdmin();
      showToast('Voti del sondaggio azzerati.');
    });

    document.getElementById('admResetPresencesBtn')?.addEventListener('click', () => {
      adminState.settimana.presenze = { venerdi: [], sabato: [], domenica: [] };
      showToast('Presenze del weekend azzerate.');
    });

    document.getElementById('admClearChatBtn')?.addEventListener('click', () => {
      adminState.bachecaChat = [];
      showToast('Bacheca chat svuotata.');
    });

    // Backup JSON Export / Import
    document.getElementById('admExportJsonBtn')?.addEventListener('click', () => {
      collectStaticForms();
      const blob = new Blob([JSON.stringify(adminState, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fgb-backup-v46-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('admImportJsonInput')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          adminState = mergeState(cloneData(window.FGB_DATA || {}), parsed);
          saveLocalState();
          renderAdminAll();
          showToast('Backup JSON caricato! Clicca "Pubblica Tutto Live" per inviarlo online.');
        } catch {
          showToast('File JSON non valido.');
        }
      };
      reader.readAsText(file);
    });

    // Salva e Pubblica Live
    document.getElementById('admPublishAllBtn')?.addEventListener('click', publishStateToCloud);
    document.getElementById('admReloadBtn')?.addEventListener('click', () => reloadFromCloud(false));
  }

  document.addEventListener('DOMContentLoaded', async () => {
    loadLocalState();
    bindAdminEvents();
    const savedSecret = sessionStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN);
    if (savedSecret) {
      await verifyAndUnlockAdmin(savedSecret, true);
    }
  });
})();
