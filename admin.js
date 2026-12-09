/* ============================================================================
   FUORI GIRI BIKERS · DIREZIONE GARA ADMIN ENGINE (v23.1-20261209)
   Gestione completa weekend, sondaggi, presenze, rider, richieste tessera,
   eventi passati multi-foto, fotografi verificati, partner, store,
   moderazione mercatino/gallery, Pit Board e sincronizzazione cloud Worker.
   ============================================================================ */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    STATE: 'fgb_cockpit_state_v23_1',
    ADMIN_TOKEN: 'fgb_admin_secret_v23_1'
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
      el.style.transform = 'translateY(8px)';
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
      // Ignora errori quota storage
    }
  }

  /* ==========================================================================
     AUTENTICAZIONE DIREZIONE GARA & SYNC CLOUD WORKER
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
        if (!res.ok && res.status === 401) {
          if (!silent) showToast('PIN Direzione Gara errato.');
          return false;
        }
      } catch {
        // Se offline o Worker momentaneamente non raggiungibile, consenti lavoro locale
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
      updateAdminSyncPill(false, 'Solo Locale');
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
      if (!silent) showToast('Dati ricaricati dal Cloud!');
    } catch {
      updateAdminSyncPill(false, 'Offline / Cache Locale');
      if (!silent) showToast('Impossibile contattare il server, caricati dati locali.');
    }
    renderAdminAll();
  }

  async function publishStateToCloud() {
    collectTopLevelForms();
    saveLocalState();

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
        updateAdminSyncPill(false, 'PIN Non Valido');
        showToast('Errore 401: PIN amministratore rifiutato dal Worker.');
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);

      updateAdminSyncPill(true, 'Pubblicato Live ✓');
      showToast('Tutte le modifiche sono online per tutto il gruppo!');
    } catch {
      updateAdminSyncPill(false, 'Errore Rete (Salvato Locale)');
      showToast('Salvato sul dispositivo, ma errore di rete verso il Cloud.');
    }
  }

  function collectTopLevelForms() {
    if (!adminState.settimana) adminState.settimana = {};
    adminState.settimana.etichetta = document.getElementById('admWeekLabel')?.value.trim() || '';
    adminState.settimana.puntelloPrincipale = document.getElementById('admWeekPuntello')?.value.trim() || '';
    adminState.settimana.noteSettimana = document.getElementById('admWeekNotes')?.value.trim() || '';

    if (!adminState.pitBoard) adminState.pitBoard = {};
    adminState.pitBoard.active = document.getElementById('admPitActive')?.value === 'true';
    adminState.pitBoard.badge = document.getElementById('admPitBadge')?.value.trim() || 'DIREZIONE GARA · LIVE';
    adminState.pitBoard.title = document.getElementById('admPitTitle')?.value.trim() || '';
    adminState.pitBoard.message = document.getElementById('admPitMessage')?.value.trim() || '';
  }

  /* ==========================================================================
     RENDERING COMPLETO PANNELLO ADMIN
     ========================================================================== */
  function renderAdminAll() {
    renderWeekAdmin();
    renderMembersAdmin();
    renderEventsAndPhotographersAdmin();
    renderPartnersAndStoreAdmin();
    renderModerationAdmin();
    renderNewsAndPitAdmin();
  }

  function renderWeekAdmin() {
    const sett = adminState.settimana || {};
    const lbl = document.getElementById('admWeekLabel');
    const punt = document.getElementById('admWeekPuntello');
    const notes = document.getElementById('admWeekNotes');
    if (lbl) lbl.value = sett.etichetta || '';
    if (punt) punt.value = sett.puntelloPrincipale || '';
    if (notes) notes.value = sett.noteSettimana || '';

    const mete = sett.mete || [];
    const list = document.getElementById('admMeteList');
    if (!list) return;

    list.innerHTML = mete
      .map(
        (m, idx) => `
        <div class="card" style="margin-bottom:12px;background:#080b10;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <strong style="color:var(--cyan);">Meta #${idx + 1} · ${Array.isArray(m.voti) ? m.voti.length : 0} voti</strong>
            <button type="button" class="btn btn-danger btn-sm" data-del-meta="${idx}">Elimina Meta</button>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Nome Itinerario</label>
              <input type="text" class="input" data-meta-field="nome" data-idx="${idx}" value="${escapeHtml(m.nome)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Distanza A/R</label>
              <input type="text" class="input" data-meta-field="distanza" data-idx="${idx}" value="${escapeHtml(m.distanza)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Difficoltà / Ritmo</label>
              <input type="text" class="input" data-meta-field="difficolta" data-idx="${idx}" value="${escapeHtml(m.difficolta)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Spot Fotografo Collegato</label>
              <input type="text" class="input" data-meta-field="spotCollegato" data-idx="${idx}" value="${escapeHtml(m.spotCollegato || '')}" placeholder="Es. Tornanti Monte Taburno" />
            </div>
            <div class="form-group full">
              <label class="form-label">Descrizione Tappe</label>
              <input type="text" class="input" data-meta-field="descrizione" data-idx="${idx}" value="${escapeHtml(m.descrizione)}" />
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

  function renderMembersAdmin() {
    const reqs = adminState.richiesteAccount || [];
    const reqList = document.getElementById('admRequestsList');
    if (reqList) {
      if (!reqs.length) {
        reqList.innerHTML = '<p class="card-text">Nessuna richiesta in attesa di approvazione.</p>';
      } else {
        reqList.innerHTML = reqs
          .map(
            (r, idx) => `
            <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(r.nome)}</strong> · <span style="color:var(--cyan);">${escapeHtml(r.moto)}</span>
                <div class="card-meta" style="margin:2px 0 0;">Tel: ${escapeHtml(r.telefono || '—')} · Note: ${escapeHtml(r.note || '—')}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" data-approve-req="${idx}">Approva &amp; Crea Tessera</button>
                <button type="button" class="btn btn-danger btn-sm" data-reject-req="${idx}">Rifiuta</button>
              </div>
            </div>
          `
          )
          .join('');
      }
    }

    const members = adminState.membri || [];
    const mList = document.getElementById('admMembersList');
    if (!mList) return;

    mList.innerHTML = members
      .map(
        (m, idx) => `
        <div class="card" style="margin-bottom:12px;background:#080b10;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <strong>${escapeHtml(m.nome)} (${escapeHtml(m.tessera || 'FGB')})</strong>
            <button type="button" class="btn btn-danger btn-sm" data-del-member="${idx}">Rimuovi</button>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Nome / Soprannome</label>
              <input type="text" class="input" data-member-field="nome" data-idx="${idx}" value="${escapeHtml(m.nome)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Numero Tessera</label>
              <input type="text" class="input" data-member-field="tessera" data-idx="${idx}" value="${escapeHtml(m.tessera || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Grado Club</label>
              <select class="select" data-member-field="grado" data-idx="${idx}">
                <option value="maglia" ${m.grado !== 'fuorigiri' ? 'selected' : ''}>Rider Maglia</option>
                <option value="fuorigiri" ${m.grado === 'fuorigiri' ? 'selected' : ''}>6+ FUORIGIRI</option>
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

  function renderEventsAndPhotographersAdmin() {
    const events = adminState.eventiPassati || [];
    const evList = document.getElementById('admEventsList');
    if (evList) {
      evList.innerHTML = events
        .map((ev, idx) => {
          const photos = Array.isArray(ev.galleriaFoto) ? ev.galleriaFoto : [];
          return `
            <div class="card" style="margin-bottom:12px;background:#080b10;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
                <strong>${escapeHtml(ev.titolo)} (${photos.length} foto)</strong>
                <button type="button" class="btn btn-danger btn-sm" data-del-event="${idx}">Elimina Evento</button>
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
                  <label class="form-label">Partecipanti</label>
                  <input type="text" class="input" data-event-field="partecipanti" data-idx="${idx}" value="${escapeHtml(ev.partecipanti || '')}" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Riassunto Breve</label>
                  <input type="text" class="input" data-event-field="riassunto" data-idx="${idx}" value="${escapeHtml(ev.riassunto || '')}" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Racconto Completo</label>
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
                             <img src="${escapeHtml(src)}" alt="Foto" style="width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid var(--border-strong);" />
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

    const phs = adminState.fotografiVerificati || [];
    const phList = document.getElementById('admPhotographersList');
    if (phList) {
      phList.innerHTML = phs
        .map(
          (ph, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>${escapeHtml(ph.nome)}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-photo="${idx}">Rimuovi</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome Fotografo</label>
                <input type="text" class="input" data-ph-field="nome" data-idx="${idx}" value="${escapeHtml(ph.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Spot / Curva</label>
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

  function renderPartnersAndStoreAdmin() {
    const partners = adminState.partner || [];
    const pList = document.getElementById('admPartnersList');
    if (pList) {
      pList.innerHTML = partners
        .map(
          (p, idx) => `
          <div class="card" style="margin-bottom:12px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>${escapeHtml(p.nome)}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-partner="${idx}">Rimuovi Partner</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome Attività</label>
                <input type="text" class="input" data-partner-field="nome" data-idx="${idx}" value="${escapeHtml(p.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Categoria</label>
                <input type="text" class="input" data-partner-field="categoria" data-idx="${idx}" value="${escapeHtml(p.categoria)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Sconto Rider Maglia</label>
                <input type="text" class="input" data-partner-field="scontoMaglia" data-idx="${idx}" value="${escapeHtml(p.scontoMaglia || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Sconto 6+ FUORIGIRI</label>
                <input type="text" class="input" data-partner-field="scontoFuorigiri" data-idx="${idx}" value="${escapeHtml(p.scontoFuorigiri || '')}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Descrizione</label>
                <input type="text" class="input" data-partner-field="descrizione" data-idx="${idx}" value="${escapeHtml(p.descrizione || '')}" />
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }

    const store = adminState.store || [];
    const sList = document.getElementById('admStoreList');
    if (sList) {
      sList.innerHTML = store
        .map(
          (item, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong>${escapeHtml(item.nome)}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-store="${idx}">Rimuovi</button>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Nome Articolo</label>
                <input type="text" class="input" data-store-field="nome" data-idx="${idx}" value="${escapeHtml(item.nome)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Prezzo</label>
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

  function renderModerationAdmin() {
    const ads = adminState.mercatino || [];
    const mktList = document.getElementById('admMercatinoList');
    if (mktList) {
      mktList.innerHTML = ads
        .map(
          (ad, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <span class="badge ${ad.approvato !== false ? 'badge-green' : 'badge-yellow'}">${ad.approvato !== false ? 'PUBBLICATO' : 'IN ATTESA'}</span>
              <strong style="margin-left:6px;">${escapeHtml(ad.titolo)}</strong> (${escapeHtml(ad.prezzo)})
              <div class="card-meta" style="margin:2px 0 0;">Di ${escapeHtml(ad.venditore)} · ${escapeHtml(ad.categoria)}</div>
            </div>
            <div style="display:flex;gap:8px;">
              ${
                ad.approvato === false
                  ? `<button type="button" class="btn btn-primary btn-sm" data-approve-ad="${idx}">Approva</button>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm" data-del-ad="${idx}">Elimina</button>
            </div>
          </div>
        `
        )
        .join('');
    }

    const photos = adminState.gallery || [];
    const galList = document.getElementById('admGalleryList');
    if (galList) {
      galList.innerHTML = photos
        .map(
          (g, idx) => `
          <div class="card" style="margin-bottom:10px;background:#080b10;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${escapeHtml(g.fotoUrl)}" alt="Foto" style="width:54px;height:54px;object-fit:cover;border-radius:8px;" />
              <div>
                <span class="badge ${g.approvato !== false ? 'badge-green' : 'badge-yellow'}">${g.approvato !== false ? 'APPROVATA' : 'DA APPROVARE'}</span>
                <strong style="margin-left:6px;">${escapeHtml(g.didascalia)}</strong>
                <div class="card-meta" style="margin:2px 0 0;">Autore: ${escapeHtml(g.autore)}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              ${
                g.approvato === false
                  ? `<button type="button" class="btn btn-primary btn-sm" data-approve-gal="${idx}">Approva</button>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm" data-del-gal="${idx}">Elimina</button>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderNewsAndPitAdmin() {
    const pit = adminState.pitBoard || {};
    const pitAct = document.getElementById('admPitActive');
    const pitBadge = document.getElementById('admPitBadge');
    const pitTitle = document.getElementById('admPitTitle');
    const pitMsg = document.getElementById('admPitMessage');
    if (pitAct) pitAct.value = pit.active === false ? 'false' : 'true';
    if (pitBadge) pitBadge.value = pit.badge || 'DIREZIONE GARA · LIVE';
    if (pitTitle) pitTitle.value = pit.title || '';
    if (pitMsg) pitMsg.value = pit.message || '';

    const news = adminState.paddockNews || [];
    const nList = document.getElementById('admNewsList');
    if (nList) {
      nList.innerHTML = news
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
                <label class="form-label">Data</label>
                <input type="text" class="input" data-news-field="data" data-idx="${idx}" value="${escapeHtml(n.data)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Titolo</label>
                <input type="text" class="input" data-news-field="titolo" data-idx="${idx}" value="${escapeHtml(n.titolo)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Riassunto</label>
                <textarea class="textarea" data-news-field="riassunto" data-idx="${idx}">${escapeHtml(n.riassunto)}</textarea>
              </div>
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

  /* ==========================================================================
     BINDING EVENTI PANNELLO ADMIN
     ========================================================================== */
  function bindAdminEvents() {
    // Login form
    document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const secret = document.getElementById('adminSecretInput').value.trim();
      await verifyAndUnlockAdmin(secret, false);
    });

    document.getElementById('adminLogoutBtn')?.addEventListener('click', () => {
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
      adminSecret = '';
      document.getElementById('adminWorkspace').style.display = 'none';
      document.getElementById('adminLoginGate').style.display = 'block';
      document.getElementById('adminLogoutBtn').style.display = 'none';
    });

    // Navigazione Tab Admin
    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.adminTab)?.classList.add('active');
      });
    });

    // Aggiornamento campi dinamici in memoria
    document.addEventListener('input', (e) => {
      const t = e.target;
      const idx = Number(t.dataset.idx);
      if (t.dataset.metaField) {
        adminState.settimana.mete[idx][t.dataset.metaField] = t.value;
      } else if (t.dataset.memberField) {
        adminState.membri[idx][t.dataset.memberField] =
          t.dataset.memberField === 'uscite' ? Number(t.value || 0) : t.value;
      } else if (t.dataset.eventField) {
        adminState.eventiPassati[idx][t.dataset.eventField] = t.value;
      } else if (t.dataset.phField) {
        adminState.fotografiVerificati[idx][t.dataset.phField] = t.value;
      } else if (t.dataset.partnerField) {
        adminState.partner[idx][t.dataset.partnerField] = t.value;
      } else if (t.dataset.storeField) {
        adminState.store[idx][t.dataset.storeField] = t.value;
      } else if (t.dataset.newsField) {
        adminState.paddockNews[idx][t.dataset.newsField] = t.value;
      }
    });

    // Upload multiplo foto su singolo evento passato
    document.addEventListener('change', async (e) => {
      if (e.target.dataset.eventUpload !== undefined) {
        const idx = Number(e.target.dataset.eventUpload);
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const ev = adminState.eventiPassati[idx];
        if (!Array.isArray(ev.galleriaFoto)) ev.galleriaFoto = [];
        for (const f of files) {
          const dataUrl = await readCompressedImage(f, 960);
          ev.galleriaFoto.push(dataUrl);
        }
        ev.fotoUrl = ev.galleriaFoto[0] || 'logo-fgb.png';
        renderEventsAndPhotographersAdmin();
        showToast(`${files.length} foto aggiunte all'evento! Ricorda di pubblicare.`);
      }
    });

    // Delegazione click azioni
    document.addEventListener('click', (e) => {
      const el = e.target;

      if (el.dataset.delMeta !== undefined) {
        adminState.settimana.mete.splice(Number(el.dataset.delMeta), 1);
        renderWeekAdmin();
      } else if (el.dataset.approveReq !== undefined) {
        const idx = Number(el.dataset.approveReq);
        const req = adminState.richiesteAccount[idx];
        if (req) {
          const nextNum = String((adminState.membri?.length || 0) + 1).padStart(3, '0');
          adminState.membri.push({
            id: 'mbr-' + Date.now(),
            nome: req.nome,
            tessera: `FGB-${nextNum}`,
            ruolo: 'Rider Ufficiale',
            grado: 'maglia',
            moto: req.moto,
            telefono: req.telefono || '',
            setup: req.note || 'Configurazione stradale',
            uscite: 1,
            medaglie: ['Nuovo Ingresso'],
            fotoUrl: 'logo-fgb.png',
            approvato: true
          });
          adminState.richiesteAccount.splice(idx, 1);
          renderMembersAdmin();
          showToast(`Tessera creata per ${req.nome}!`);
        }
      } else if (el.dataset.rejectReq !== undefined) {
        adminState.richiesteAccount.splice(Number(el.dataset.rejectReq), 1);
        renderMembersAdmin();
      } else if (el.dataset.delMember !== undefined) {
        adminState.membri.splice(Number(el.dataset.delMember), 1);
        renderMembersAdmin();
      } else if (el.dataset.delEvent !== undefined) {
        adminState.eventiPassati.splice(Number(el.dataset.delEvent), 1);
        renderEventsAndPhotographersAdmin();
      } else if (el.dataset.delEventPhoto !== undefined) {
        const [evIdx, pIdx] = el.dataset.delEventPhoto.split(':').map(Number);
        adminState.eventiPassati[evIdx].galleriaFoto.splice(pIdx, 1);
        renderEventsAndPhotographersAdmin();
      } else if (el.dataset.delPhoto !== undefined) {
        adminState.fotografiVerificati.splice(Number(el.dataset.delPhoto), 1);
        renderEventsAndPhotographersAdmin();
      } else if (el.dataset.delPartner !== undefined) {
        adminState.partner.splice(Number(el.dataset.delPartner), 1);
        renderPartnersAndStoreAdmin();
      } else if (el.dataset.delStore !== undefined) {
        adminState.store.splice(Number(el.dataset.delStore), 1);
        renderPartnersAndStoreAdmin();
      } else if (el.dataset.approveAd !== undefined) {
        adminState.mercatino[Number(el.dataset.approveAd)].approvato = true;
        renderModerationAdmin();
      } else if (el.dataset.delAd !== undefined) {
        adminState.mercatino.splice(Number(el.dataset.delAd), 1);
        renderModerationAdmin();
      } else if (el.dataset.approveGal !== undefined) {
        adminState.gallery[Number(el.dataset.approveGal)].approvato = true;
        renderModerationAdmin();
      } else if (el.dataset.delGal !== undefined) {
        adminState.gallery.splice(Number(el.dataset.delGal), 1);
        renderModerationAdmin();
      } else if (el.dataset.delNews !== undefined) {
        adminState.paddockNews.splice(Number(el.dataset.delNews), 1);
        renderNewsAndPitAdmin();
      }
    });

    // Pulsanti aggiunta elementi
    document.getElementById('admAddMetaBtn')?.addEventListener('click', () => {
      if (!Array.isArray(adminState.settimana.mete)) adminState.settimana.mete = [];
      adminState.settimana.mete.push({
        id: 'meta-' + Date.now(),
        nome: 'Nuova Meta Domenicale',
        distanza: '150 km A/R',
        difficolta: 'Media',
        descrizione: 'Descrizione percorso e sosta caffè.',
        mapsUrl: 'https://www.google.com/maps',
        spotCollegato: '',
        voti: []
      });
      renderWeekAdmin();
    });

    document.getElementById('admResetPollVotesBtn')?.addEventListener('click', () => {
      (adminState.settimana.mete || []).forEach((m) => (m.voti = []));
      renderWeekAdmin();
      showToast('Voti del sondaggio azzerati.');
    });

    document.getElementById('admResetPresencesBtn')?.addEventListener('click', () => {
      adminState.settimana.presenze = { venerdi: [], sabato: [], domenica: [] };
      showToast('Presenze del weekend azzerate.');
    });

    document.getElementById('admAddMemberBtn')?.addEventListener('click', () => {
      const nextNum = String((adminState.membri?.length || 0) + 1).padStart(3, '0');
      adminState.membri.push({
        id: 'mbr-' + Date.now(),
        nome: 'Nuovo Rider',
        tessera: `FGB-${nextNum}`,
        ruolo: 'Rider Ufficiale',
        grado: 'maglia',
        moto: 'Moto da definire',
        setup: 'Setup stradale',
        uscite: 1,
        medaglie: ['Rider FGB'],
        fotoUrl: 'logo-fgb.png',
        approvato: true
      });
      renderMembersAdmin();
    });

    document.getElementById('admAddEventBtn')?.addEventListener('click', () => {
      adminState.eventiPassati.unshift({
        id: 'ev-' + Date.now(),
        titolo: 'Nuovo Raduno / Uscita Ufficiale',
        data: '2026',
        luogo: 'Campania',
        partecipanti: '30+ Moto',
        riassunto: 'Breve riepilogo uscita.',
        racconto: 'Racconto completo della giornata.',
        fotoUrl: 'logo-fgb.png',
        galleriaFoto: ['logo-fgb.png']
      });
      renderEventsAndPhotographersAdmin();
    });

    document.getElementById('admAddPhotographerBtn')?.addEventListener('click', () => {
      adminState.fotografiVerificati.push({
        id: 'foto-' + Date.now(),
        nome: 'Nuovo Fotografo',
        spot: 'Tornante Panoramico',
        orario: 'Domenica 10:00 – 12:30',
        instagram: '@fotografo',
        note: ''
      });
      renderEventsAndPhotographersAdmin();
    });

    document.getElementById('admAddPartnerBtn')?.addEventListener('click', () => {
      adminState.partner.push({
        id: 'partner-' + Date.now(),
        nome: 'Nuovo Partner Convenzionato',
        categoria: 'Officina / Accessori',
        zona: 'Agro Aversano',
        descrizione: 'Descrizione convenzione riservata ai tesserati FGB.',
        scontoMaglia: '10%',
        scontoFuorigiri: '15%',
        logoUrl: 'logo-fgb.png',
        whatsapp: '393518114084'
      });
      renderPartnersAndStoreAdmin();
    });

    document.getElementById('admAddStoreBtn')?.addEventListener('click', () => {
      adminState.store.push({
        id: 'store-' + Date.now(),
        nome: 'Nuovo Articolo FGB',
        prezzo: '15 €',
        descrizione: 'Articolo ufficiale Fuori Giri Bikers.',
        taglie: ['S', 'M', 'L', 'XL'],
        fotoUrl: 'logo-fgb.png'
      });
      renderPartnersAndStoreAdmin();
    });

    document.getElementById('admAddNewsBtn')?.addEventListener('click', () => {
      adminState.paddockNews.unshift({
        id: 'news-' + Date.now(),
        categoria: 'CLUB · COMUNICATO',
        data: 'Dicembre 2026',
        titolo: 'Nuovo comunicato Fuori Giri Bikers',
        riassunto: 'Testo della notizia.',
        fonteUrl: ''
      });
      renderNewsAndPitAdmin();
    });

    document.getElementById('admClearChatBtn')?.addEventListener('click', () => {
      adminState.bachecaChat = [];
      showToast('Bacheca chat svuotata (ricorda di pubblicare).');
    });

    // Barra fissa salvataggio / ricarica
    document.getElementById('admReloadBtn')?.addEventListener('click', () => reloadFromCloud(false));
    document.getElementById('admPublishAllBtn')?.addEventListener('click', publishStateToCloud);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    loadLocalState();
    bindAdminEvents();

    const savedToken = sessionStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN);
    if (savedToken) {
      await verifyAndUnlockAdmin(savedToken, true);
    }
  });
})();
