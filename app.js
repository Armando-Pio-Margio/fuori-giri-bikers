/* ============================================================================
   FUORI GIRI BIKERS · DIGITAL COCKPIT ENGINE (v23.1-20261209)
   Gestione contagiri a semicerchio 6 marce, cloud sync con Cloudflare Worker,
   passaporto digitale, sondaggi, presenze, mercatino, gallery e telemetria.
   ============================================================================ */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    STATE: 'fgb_cockpit_state_v23_1',
    SESSION: 'fgb_rider_session_v23_1',
    MAP: 'fgb_engine_map_v23_1',
    REDLINE: 'fgb_redline_mode_v23_1',
    CHECKLIST: 'fgb_preride_checklist_v23_1',
    MY_BIKE: 'fgb_personal_bike_v23_1'
  };

  const GEARS = [
    { num: '1ª', view: 'cockpit', label: 'COCKPIT & NEWS', short: '1ª COCKPIT', leds: 2 },
    { num: '2ª', view: 'week', label: 'USCITE & SONDAGGI', short: '2ª USCITE', leds: 3 },
    { num: '3ª', view: 'events', label: 'EVENTI & FOTO', short: '3ª EVENTI', leds: 5 },
    { num: '4ª', view: 'partners', label: 'CONVENZIONI & STORE', short: '4ª PARTNER', leds: 6 },
    { num: '5ª', view: 'garage', label: 'IL MIO BOX', short: '5ª BOX', leds: 7 },
    { num: '6ª', view: 'handbook', label: 'REGOLAMENTO & GRUPPO', short: '6ª CLUB', leds: 8 }
  ];

  const PRE_RIDE_ITEMS = [
    'Pressione gomme anteriore e posteriore controllata a freddo',
    'Livello olio motore e liquido freni verificati',
    'Catena pulita, lubrificata e tensione corretta',
    'Serbatoio pieno prima dell\'arrivo al puntello',
    'Casco omologato allacciato, guanti e protezioni indossate',
    'Documenti moto, patente e Telepass / kit foratura nello zaino'
  ];

  let appState = cloneData(window.FGB_DATA || {});
  let currentView = 'cockpit';
  let currentRider = null;
  let cloudOnline = false;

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

  /* ==========================================================================
     CLOUD SYNC & PERSISTENZA LOCALE
     ========================================================================== */
  function loadLocalState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STATE);
      if (saved) {
        const parsed = JSON.parse(saved);
        appState = mergeState(cloneData(window.FGB_DATA || {}), parsed);
      }
    } catch {
      // Fallback silenzioso ai dati iniziali
    }
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(appState));
    } catch {
      // Quota storage piena o navigazione privata
    }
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

  function updateCloudPill(isOnline, label) {
    cloudOnline = isOnline;
    const pill = document.getElementById('cloudSyncPill');
    const txt = document.getElementById('cloudSyncText');
    if (!pill || !txt) return;
    pill.classList.toggle('offline', !isOnline);
    txt.textContent = label || (isOnline ? 'Cloud Live' : 'Modalità Locale');
  }

  async function fetchCloudState() {
    const apiBase = appState.apiBase || window.FGB_DATA?.apiBase;
    if (!apiBase) {
      updateCloudPill(false, 'Locale');
      return;
    }
    try {
      const res = await fetch(`${apiBase}/api/state`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const remoteState = data.state || data.data || data;
      if (remoteState && typeof remoteState === 'object' && remoteState.club) {
        appState = mergeState(cloneData(window.FGB_DATA || {}), remoteState);
        saveLocalState();
        syncCurrentRiderFromState();
        renderAll();
      }
      updateCloudPill(true, 'Cloud Live');
    } catch {
      updateCloudPill(false, 'Locale / Offline');
    }
  }

  async function pushActionToCloud(endpoint, payload) {
    const apiBase = appState.apiBase || window.FGB_DATA?.apiBase;
    saveLocalState();
    if (!apiBase) return false;
    try {
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data && data.state) {
        appState = mergeState(appState, data.state);
        saveLocalState();
      }
      updateCloudPill(true, 'Cloud Live');
      return true;
    } catch {
      updateCloudPill(false, 'Salvato in Locale');
      return false;
    }
  }

  /* ==========================================================================
     SESSIONE PILOTA & GRADI (OSPITE / MAGLIA / 6+ FUORIGIRI)
     ========================================================================== */
  function loadRiderSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.id) {
        const found = (appState.membri || []).find((m) => m.id === saved.id && m.approvato !== false);
        currentRider = found || saved;
      }
    } catch {
      currentRider = null;
    }
  }

  function syncCurrentRiderFromState() {
    if (!currentRider || !currentRider.id) return;
    const updated = (appState.membri || []).find((m) => m.id === currentRider.id && m.approvato !== false);
    if (updated) {
      currentRider = updated;
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(updated));
    }
  }

  function setRiderSession(rider) {
    currentRider = rider || null;
    if (currentRider) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(currentRider));
      if (currentRider.grado === 'fuorigiri') {
        document.body.classList.add('fuorigiri-mode');
      }
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      document.body.classList.remove('fuorigiri-mode');
    }
    renderAll();
  }

  function isMemberLogged() {
    return Boolean(currentRider && currentRider.id);
  }

  function isFuorigiri() {
    return Boolean(currentRider && currentRider.grado === 'fuorigiri');
  }

  /* ==========================================================================
     CONTAGIRI A SEMICERCHIO (6 MARCE) & MAPPE MOTORE
     ========================================================================== */
  function buildSemiTach() {
    const group = document.getElementById('tachWedgesGroup');
    if (!group) return;
    group.innerHTML = '';

    const cx = 182;
    const cy = 176;
    const rOuter = 148;
    const rInner = 84;
    const totalWedges = GEARS.length;
    const startDeg = -180;
    const sweepDeg = 180 / totalWedges;
    const gapDeg = 2.2;

    GEARS.forEach((gear, idx) => {
      const a0 = ((startDeg + idx * sweepDeg + gapDeg / 2) * Math.PI) / 180;
      const a1 = ((startDeg + (idx + 1) * sweepDeg - gapDeg / 2) * Math.PI) / 180;

      const x0Out = cx + rOuter * Math.cos(a0);
      const y0Out = cy + rOuter * Math.sin(a0);
      const x1Out = cx + rOuter * Math.cos(a1);
      const y1Out = cy + rOuter * Math.sin(a1);

      const x1In = cx + rInner * Math.cos(a1);
      const y1In = cy + rInner * Math.sin(a1);
      const x0In = cx + rInner * Math.cos(a0);
      const y0In = cy + rInner * Math.sin(a0);

      const d = [
        `M ${x0Out.toFixed(1)} ${y0Out.toFixed(1)}`,
        `A ${rOuter} ${rOuter} 0 0 1 ${x1Out.toFixed(1)} ${y1Out.toFixed(1)}`,
        `L ${x1In.toFixed(1)} ${y1In.toFixed(1)}`,
        `A ${rInner} ${rInner} 0 0 0 ${x0In.toFixed(1)} ${y0In.toFixed(1)}`,
        'Z'
      ].join(' ');

      let fill = '#0e2933';
      if (idx >= 2 && idx <= 3) fill = '#2e1d0d';
      if (idx >= 4) fill = '#331015';

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', fill);
      path.setAttribute('stroke', 'rgba(255,255,255,0.14)');
      path.setAttribute('stroke-width', '1');
      path.setAttribute('class', 'tach-wedge');
      path.dataset.viewTarget = gear.view;
      path.addEventListener('click', () => switchView(gear.view));
      group.appendChild(path);

      const midAngle = (a0 + a1) / 2;
      const rText = (rOuter + rInner) / 2;
      const tx = cx + rText * Math.cos(midAngle);
      const ty = cy + rText * Math.sin(midAngle) + 3;

      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', tx.toFixed(1));
      text.setAttribute('y', ty.toFixed(1));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('class', 'tach-label');
      text.dataset.viewTarget = gear.view;
      text.textContent = gear.num;
      group.appendChild(text);
    });
  }

  function updateTachVisuals(gearIndex) {
    const gear = GEARS[gearIndex] || GEARS[0];
    const needle = document.getElementById('tachNeedle');
    const gearBadge = document.getElementById('gearNumberBadge');
    const gearViewName = document.getElementById('gearViewName');

    // Angolo lancetta da -75deg (1ª) a +75deg (6ª)
    const angle = -75 + gearIndex * 30;
    if (needle) {
      needle.style.transform = `rotate(${angle}deg)`;
    }
    if (gearBadge) gearBadge.textContent = gear.num;
    if (gearViewName) gearViewName.textContent = gear.label;

    document.querySelectorAll('.tach-wedge').forEach((w) => {
      w.classList.toggle('active', w.dataset.viewTarget === gear.view);
    });
    document.querySelectorAll('.tach-label').forEach((l) => {
      l.classList.toggle('active', l.dataset.viewTarget === gear.view);
    });

    // Shift lights progressivi
    const leds = document.querySelectorAll('#shiftLights .shift-led');
    leds.forEach((led, i) => {
      led.className = 'shift-led';
      if (i < gear.leds) {
        if (i < 3) led.classList.add('on-cyan');
        else if (i < 6) led.classList.add('on-orange');
        else led.classList.add('on-red');
      }
    });
  }

  function switchView(viewName) {
    const idx = GEARS.findIndex((g) => g.view === viewName);
    const safeIdx = idx >= 0 ? idx : 0;
    currentView = GEARS[safeIdx].view;

    document.querySelectorAll('.cockpit-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${currentView}`);
    });

    document.querySelectorAll('.nav-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.viewTarget === currentView);
    });

    updateTachVisuals(safeIdx);
    const fabMenu = document.getElementById('fabMenu');
    if (fabMenu) fabMenu.classList.remove('open');
  }

  function setEngineMap(mapName) {
    const valid = ['road', 'sport', 'race'].includes(mapName) ? mapName : 'road';
    document.body.setAttribute('data-map', valid);
    localStorage.setItem(STORAGE_KEYS.MAP, valid);
    document.querySelectorAll('.map-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.setMap === valid);
    });
  }

  /* ==========================================================================
     RENDERING DELLE 6 SEZIONI
     ========================================================================== */
  function renderAll() {
    renderHeaderAndHero();
    renderPaddockNews();
    renderClubChat();
    renderWeekSection();
    renderEventsSection();
    renderPartnersAndMarket();
    renderGarageSection();
    renderHandbookSection();
    populateRiderLoginDropdown();
  }

  function renderHeaderAndHero() {
    const badge = document.getElementById('headerGradeBadge');
    const sub = document.getElementById('headerRiderSub');
    const loginLbl = document.getElementById('loginBtnLabel');
    const heroTitle = document.getElementById('heroWelcomeTitle');

    const chipOspite = document.getElementById('chipOspite');
    const chipMaglia = document.getElementById('chipMaglia');
    const chipFuorigiri = document.getElementById('chipFuorigiri');
    const chipVoted = document.getElementById('chipVoted');

    [chipOspite, chipMaglia, chipFuorigiri, chipVoted].forEach((c) => {
      if (c) c.className = 'status-chip';
    });

    if (!isMemberLogged()) {
      if (badge) {
        badge.className = 'badge badge-cyan';
        badge.textContent = 'OSPITE';
      }
      if (sub) sub.textContent = 'Digital Cockpit · Accesso Libero';
      if (loginLbl) loginLbl.textContent = 'Accedi / Tessera';
      if (heroTitle) heroTitle.textContent = 'Pronto a scendere in piega?';
      if (chipOspite) chipOspite.classList.add('lit-cyan');
    } else if (isFuorigiri()) {
      if (badge) {
        badge.className = 'badge badge-red';
        badge.textContent = '6+ FUORIGIRI';
      }
      if (sub) sub.textContent = `${currentRider.nome} · ${currentRider.tessera || 'FGB'}`;
      if (loginLbl) loginLbl.textContent = currentRider.nome;
      if (heroTitle) heroTitle.textContent = `Bentornato in griglia, ${currentRider.nome}!`;
      if (chipFuorigiri) chipFuorigiri.classList.add('lit-red');
    } else {
      if (badge) {
        badge.className = 'badge badge-orange';
        badge.textContent = 'RIDER MAGLIA';
      }
      if (sub) sub.textContent = `${currentRider.nome} · ${currentRider.tessera || 'FGB'}`;
      if (loginLbl) loginLbl.textContent = currentRider.nome;
      if (heroTitle) heroTitle.textContent = `Ciao ${currentRider.nome}, motore caldo!`;
      if (chipMaglia) chipMaglia.classList.add('lit-orange');
    }

    // Controllo se l'utente ha votato nel sondaggio domenica
    const mete = appState.settimana?.mete || [];
    const userVoted =
      isMemberLogged() &&
      mete.some((m) => Array.isArray(m.voti) && m.voti.includes(currentRider.nome));

    if (userVoted && chipVoted) {
      chipVoted.classList.add('lit-green');
    }

    // Promemoria azione settimanale
    const reminder = document.getElementById('weeklyActionReminder');
    const reminderTxt = document.getElementById('weeklyActionText');
    if (reminder && reminderTxt) {
      if (!isMemberLogged()) {
        reminder.style.display = 'flex';
        reminderTxt.textContent = 'Accedi con il tuo profilo Rider per votare la meta di domenica e confermare la presenza.';
      } else if (!userVoted) {
        reminder.style.display = 'flex';
        reminderTxt.textContent = `${currentRider.nome}, non hai ancora votato la meta per domenica!`;
      } else {
        reminder.style.display = 'none';
      }
    }

    // KPI
    const members = (appState.membri || []).filter((m) => m.approvato !== false);
    const sundayList = appState.settimana?.presenze?.domenica || [];
    const partners = appState.partner || [];
    const events = appState.eventiPassati || [];

    const kpiM = document.getElementById('kpiMembersCount');
    const kpiS = document.getElementById('kpiSundayCount');
    const kpiP = document.getElementById('kpiPartnersCount');
    const kpiE = document.getElementById('kpiEventsCount');
    if (kpiM) kpiM.textContent = members.length;
    if (kpiS) kpiS.textContent = sundayList.length;
    if (kpiP) kpiP.textContent = partners.length;
    if (kpiE) kpiE.textContent = events.length;

    // Pit Board
    const pit = appState.pitBoard || {};
    const pitBanner = document.getElementById('pitBoardBanner');
    if (pitBanner) {
      pitBanner.style.display = pit.active === false ? 'none' : 'block';
    }
    const pitBadge = document.getElementById('pitBoardBadge');
    const pitTitle = document.getElementById('pitBoardTitle');
    const pitMsg = document.getElementById('pitBoardMessage');
    const weekPrev = document.getElementById('weekLabelPreview');
    if (pitBadge) pitBadge.textContent = pit.badge || 'DIREZIONE GARA · LIVE';
    if (pitTitle) pitTitle.textContent = pit.title || 'Comunicazione Direzione Gara';
    if (pitMsg) pitMsg.textContent = pit.message || '';
    if (weekPrev) weekPrev.textContent = appState.settimana?.etichetta || '';
  }

  function renderPaddockNews() {
    const grid = document.getElementById('paddockNewsGrid');
    if (!grid) return;
    const news = appState.paddockNews || [];
    grid.innerHTML = news
      .map(
        (item) => `
        <article class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <span class="badge badge-cyan">${escapeHtml(item.categoria)}</span>
            <span class="card-meta" style="margin:0;">${escapeHtml(item.data)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(item.titolo)}</h3>
          <p class="card-text">${escapeHtml(item.riassunto)}</p>
          ${
            item.fonteUrl
              ? `<div style="margin-top:12px;">
                   <a href="${escapeHtml(item.fonteUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Approfondisci</a>
                 </div>`
              : ''
          }
        </article>
      `
      )
      .join('');
  }

  function renderClubChat() {
    const box = document.getElementById('clubChatBox');
    if (!box) return;
    const msgs = appState.bachecaChat || [];
    box.innerHTML = msgs
      .map((m) => {
        const isFg = m.grado === 'fuorigiri';
        return `
          <div class="chat-msg">
            <div class="chat-msg-head">
              <strong style="color:${isFg ? 'var(--red)' : 'var(--cyan)'};">${escapeHtml(m.autore)}</strong>
              <span style="color:var(--text-muted);">${escapeHtml(m.orario || '')}</span>
            </div>
            <div style="font-size:0.86rem;">${escapeHtml(m.testo)}</div>
          </div>
        `;
      })
      .join('');
    box.scrollTop = box.scrollHeight;
  }

  function renderWeekSection() {
    const sett = appState.settimana || {};
    const titleEl = document.getElementById('weekSectionTitle');
    const puntelloEl = document.getElementById('weekPuntelloSubtitle');
    const notesEl = document.getElementById('weekNotesText');
    if (titleEl) titleEl.textContent = sett.etichetta || 'Uscite & Sondaggi Weekend';
    if (puntelloEl) puntelloEl.textContent = `Puntello: ${sett.puntelloPrincipale || 'Aversa'}`;
    if (notesEl) notesEl.textContent = sett.noteSettimana || '';

    const mete = sett.mete || [];
    const fotografi = appState.fotografiVerificati || [];
    const totalVotes = mete.reduce((acc, m) => acc + (Array.isArray(m.voti) ? m.voti.length : 0), 0);

    const badgeVotes = document.getElementById('weekTotalVotesBadge');
    if (badgeVotes) badgeVotes.textContent = `${totalVotes} Voti Totali`;

    const pollList = document.getElementById('pollMeteList');
    if (pollList) {
      pollList.innerHTML = mete
        .map((meta) => {
          const voti = Array.isArray(meta.voti) ? meta.voti : [];
          const pct = totalVotes > 0 ? Math.round((voti.length / totalVotes) * 100) : 0;
          const hasVoted = isMemberLogged() && voti.includes(currentRider.nome);
          const linkedPhoto = fotografi.find(
            (f) =>
              meta.spotCollegato &&
              f.spot &&
              f.spot.toLowerCase().includes(meta.spotCollegato.toLowerCase())
          );

          return `
            <div class="poll-option ${hasVoted ? 'voted' : ''} ${linkedPhoto ? 'has-photographer' : ''}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:1.02rem;">${escapeHtml(meta.nome)}</strong>
                    <span class="badge badge-orange">${escapeHtml(meta.distanza || '')}</span>
                    <span class="badge badge-cyan">${escapeHtml(meta.difficolta || '')}</span>
                  </div>
                  <p class="card-text" style="margin-top:4px;">${escapeHtml(meta.descrizione || '')}</p>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:1.15rem;font-weight:900;color:var(--accent);">${pct}%</div>
                  <div class="card-meta" style="margin:0;">${voti.length} voti</div>
                </div>
              </div>

              <div class="poll-bar-track">
                <div class="poll-bar-fill" style="width:${pct}%;"></div>
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div class="card-meta" style="margin:0;">
                  Votanti: ${voti.length ? voti.map(escapeHtml).join(', ') : 'Nessuno ancora'}
                </div>
                <div style="display:flex;gap:8px;">
                  ${
                    meta.mapsUrl
                      ? `<a href="${escapeHtml(meta.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Mappa</a>`
                      : ''
                  }
                  <button type="button" class="btn ${hasVoted ? 'btn-secondary' : 'btn-primary'} btn-sm" data-vote-meta="${escapeHtml(meta.id)}">
                    ${hasVoted ? 'Votato ✓' : 'Vota Meta'}
                  </button>
                </div>
              </div>

              ${
                linkedPhoto
                  ? `<div class="photographer-callout">
                       <span>Fotografo segnalato sullo spot <strong>${escapeHtml(linkedPhoto.spot)}</strong>: ${escapeHtml(linkedPhoto.nome)} (${escapeHtml(linkedPhoto.orario)})</span>
                       <span class="badge badge-yellow">${escapeHtml(linkedPhoto.instagram || '')}</span>
                     </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
    }

    // Presenze Venerdì / Sabato / Domenica
    const presenze = sett.presenze || { venerdi: [], sabato: [], domenica: [] };
    const daysConfig = [
      { key: 'venerdi', label: 'Venerdì Sera · Meet & Caffè' },
      { key: 'sabato', label: 'Sabato · Giro Pomeridiano' },
      { key: 'domenica', label: 'Domenica · Uscita Ufficiale' }
    ];
    const presGrid = document.getElementById('presenceDaysGrid');
    if (presGrid) {
      presGrid.innerHTML = daysConfig
        .map((d) => {
          const list = Array.isArray(presenze[d.key]) ? presenze[d.key] : [];
          const joined = isMemberLogged() && list.includes(currentRider.nome);
          return `
            <div class="presence-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <strong style="font-size:0.94rem;">${escapeHtml(d.label)}</strong>
                <span class="badge badge-green">${list.length}</span>
              </div>
              <div class="presence-list">
                ${
                  list.length
                    ? list.map((name) => `<span class="rider-tag">${escapeHtml(name)}</span>`).join('')
                    : '<span class="card-meta">Nessun confermato</span>'
                }
              </div>
              <div style="margin-top:12px;">
                <button type="button" class="btn ${joined ? 'btn-danger' : 'btn-primary'} btn-sm" style="width:100%;" data-toggle-presence="${d.key}">
                  ${joined ? 'Annulla Presenza' : 'Confermo Presenza'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Proposte Giri
    const proposte = sett.proposteGiri || [];
    const propList = document.getElementById('proposteGiriList');
    if (propList) {
      propList.innerHTML = proposte
        .map((p) => {
          const voti = Array.isArray(p.voti) ? p.voti : [];
          const liked = isMemberLogged() && voti.includes(currentRider.nome);
          return `
            <div class="card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="badge badge-cyan">Proposta di ${escapeHtml(p.autore)}</span>
                <span class="badge badge-orange">${voti.length} Mi piace</span>
              </div>
              <div class="card-title">${escapeHtml(p.titolo)}</div>
              <p class="card-text">${escapeHtml(p.descrizione)}</p>
              <div style="margin-top:12px;display:flex;justify-content:flex-end;">
                <button type="button" class="btn ${liked ? 'btn-secondary' : 'btn-primary'} btn-sm" data-like-proposta="${escapeHtml(p.id)}">
                  ${liked ? 'Appoggiata ✓' : 'Appoggia Itinerario'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Puntelli & Meteo
    const puntelli = appState.puntelliMeteo || [];
    const puntGrid = document.getElementById('puntelliMeteoGrid');
    if (puntGrid) {
      puntGrid.innerHTML = puntelli
        .map(
          (pt) => `
          <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong style="font-size:0.95rem;">${escapeHtml(pt.zona)}</strong>
              <span class="badge badge-cyan">${escapeHtml(pt.temp)}</span>
            </div>
            <div class="card-meta">${escapeHtml(pt.indirizzo)}</div>
            <p class="card-text">${escapeHtml(pt.condizioni)}</p>
            <div style="margin-top:12px;display:flex;gap:8px;">
              ${
                pt.mapsUrl
                  ? `<a href="${escapeHtml(pt.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Naviga</a>`
                  : ''
              }
              ${
                pt.meteoUrl
                  ? `<a href="${escapeHtml(pt.meteoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Meteo Live</a>`
                  : ''
              }
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderEventsSection() {
    const events = appState.eventiPassati || [];
    const evGrid = document.getElementById('pastEventsGrid');
    if (evGrid) {
      evGrid.innerHTML = events
        .map((ev) => {
          const photos = Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length ? ev.galleriaFoto : [ev.fotoUrl || 'logo-fgb.png'];
          return `
            <article class="card">
              <img src="${escapeHtml(photos[0])}" alt="${escapeHtml(ev.titolo)}" class="event-cover" />
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="badge badge-orange">${escapeHtml(ev.data)}</span>
                <span class="badge badge-green">${escapeHtml(ev.partecipanti || '')}</span>
              </div>
              <h3 class="card-title">${escapeHtml(ev.titolo)}</h3>
              <div class="card-meta">${escapeHtml(ev.luogo || '')}</div>
              <p class="card-text">${escapeHtml(ev.riassunto || '')}</p>
              ${
                photos.length > 1
                  ? `<div class="event-thumbs">
                       ${photos.map((src) => `<img src="${escapeHtml(src)}" alt="Foto evento" class="event-thumb" data-lightbox="${escapeHtml(src)}" />`).join('')}
                     </div>`
                  : ''
              }
              <div style="margin-top:12px;">
                <button type="button" class="btn btn-primary btn-sm" data-open-event="${escapeHtml(ev.id)}">
                  Apri Racconto &amp; Galleria (${photos.length} foto)
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Fotografi Verificati
    const photoGrid = document.getElementById('photographersGrid');
    if (photoGrid) {
      const phs = appState.fotografiVerificati || [];
      photoGrid.innerHTML = phs
        .map(
          (ph) => `
          <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong style="font-size:0.98rem;">${escapeHtml(ph.nome)}</strong>
              <span class="badge badge-yellow">${escapeHtml(ph.instagram || 'Fotografo')}</span>
            </div>
            <div class="card-meta">Spot: <strong>${escapeHtml(ph.spot)}</strong> · ${escapeHtml(ph.orario)}</div>
            <p class="card-text">${escapeHtml(ph.note || '')}</p>
          </div>
        `
        )
        .join('');
    }

    // Gallery Community (solo approvate)
    const galGrid = document.getElementById('communityGalleryGrid');
    if (galGrid) {
      const photos = (appState.gallery || []).filter((g) => g.approvato !== false);
      galGrid.innerHTML = photos
        .map(
          (g) => `
          <div class="gallery-item" data-lightbox="${escapeHtml(g.fotoUrl)}" data-caption="${escapeHtml(g.didascalia)} · di ${escapeHtml(g.autore)}">
            <img src="${escapeHtml(g.fotoUrl)}" alt="${escapeHtml(g.didascalia)}" />
            <div class="gallery-caption">
              <div style="font-weight:700;">${escapeHtml(g.didascalia)}</div>
              <div style="color:var(--text-secondary);font-size:0.74rem;">Scatto di ${escapeHtml(g.autore)}</div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderPartnersAndMarket() {
    const partners = appState.partner || [];
    const pGrid = document.getElementById('partnersGrid');
    if (pGrid) {
      pGrid.innerHTML = partners
        .map((p) => {
          const waNum = p.whatsapp || appState.club?.whatsappNumber || '393518114084';
          const waText = encodeURIComponent(
            `Ciao ${p.nome}, sono ${currentRider ? currentRider.nome : 'un biker'} del gruppo Fuori Giri Bikers! Vorrei info sulla convenzione.`
          );
          return `
            <article class="card">
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                <img src="${escapeHtml(p.logoUrl || 'logo-fgb.png')}" alt="${escapeHtml(p.nome)}" class="brand-logo" />
                <div>
                  <h3 class="card-title" style="margin:0;">${escapeHtml(p.nome)}</h3>
                  <div class="card-meta" style="margin:0;">${escapeHtml(p.categoria)} · ${escapeHtml(p.zona || '')}</div>
                </div>
              </div>
              <p class="card-text">${escapeHtml(p.descrizione || '')}</p>
              <div style="margin-top:10px;display:flex;flex-direction:column;gap:5px;">
                <span class="badge badge-orange">Rider Maglia: ${escapeHtml(p.scontoMaglia || '10%')}</span>
                <span class="badge badge-red">6+ FUORIGIRI: ${escapeHtml(p.scontoFuorigiri || '15%')}</span>
              </div>
              <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
                <a href="https://wa.me/${escapeHtml(waNum)}?text=${waText}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">Contatta Partner</a>
                <button type="button" class="btn btn-secondary btn-sm" data-view-target="garage">Mostra Tessera</button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Store Merchandising
    const storeGrid = document.getElementById('storeGrid');
    if (storeGrid) {
      const items = appState.store || [];
      const clubWa = appState.club?.whatsappNumber || '393518114084';
      storeGrid.innerHTML = items
        .map((item) => {
          const msg = encodeURIComponent(
            `Ciao FGB! Vorrei prenotare dallo Store: ${item.nome} (${item.prezzo}) - Nome: ${currentRider ? currentRider.nome : 'Rider'}`
          );
          return `
            <div class="card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                <h4 class="card-title" style="margin:0;">${escapeHtml(item.nome)}</h4>
                <span class="badge badge-cyan">${escapeHtml(item.prezzo)}</span>
              </div>
              <p class="card-text">${escapeHtml(item.descrizione || '')}</p>
              <div class="card-meta" style="margin-top:8px;">Taglie: ${(item.taglie || []).map(escapeHtml).join(' · ')}</div>
              <div style="margin-top:12px;">
                <a href="https://wa.me/${escapeHtml(clubWa)}?text=${msg}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">Prenota su WhatsApp</a>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Mercatino Bikers (solo approvati)
    const mktGrid = document.getElementById('mercatinoGrid');
    if (mktGrid) {
      const ads = (appState.mercatino || []).filter((a) => a.approvato !== false);
      mktGrid.innerHTML = ads
        .map((ad) => {
          const waNum = ad.whatsapp || appState.club?.whatsappNumber || '393518114084';
          const msg = encodeURIComponent(
            `Ciao ${ad.venditore}, ho visto il tuo annuncio "${ad.titolo}" (${ad.prezzo}) sul Mercatino Fuori Giri Bikers!`
          );
          return `
            <article class="card">
              <img src="${escapeHtml(ad.fotoUrl || 'logo-fgb.png')}" alt="${escapeHtml(ad.titolo)}" class="event-cover" data-lightbox="${escapeHtml(ad.fotoUrl || 'logo-fgb.png')}" />
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="badge badge-orange">${escapeHtml(ad.categoria)}</span>
                <strong style="font-size:1.1rem;color:var(--green);">${escapeHtml(ad.prezzo)}</strong>
              </div>
              <h4 class="card-title">${escapeHtml(ad.titolo)}</h4>
              <div class="card-meta">Venditore: <strong>${escapeHtml(ad.venditore)}</strong> · ${escapeHtml(ad.condizioni)}</div>
              <p class="card-text">${escapeHtml(ad.descrizione)}</p>
              <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <a href="https://wa.me/${escapeHtml(waNum)}?text=${msg}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm" data-contact-ad="${escapeHtml(ad.id)}">
                  Contatta Venditore
                </a>
                <span class="card-meta" style="margin:0;">Contatti: ${ad.contattiCount || 0}</span>
              </div>
            </article>
          `;
        })
        .join('');
    }
  }

  function renderGarageSection() {
    const nameEl = document.getElementById('passportName');
    const badgeEl = document.getElementById('passportBadge');
    const cardNumEl = document.getElementById('passportCardNum');
    const roleEl = document.getElementById('passportRole');
    const bikeEl = document.getElementById('passportBike');
    const ridesEl = document.getElementById('passportRides');
    const setupEl = document.getElementById('passportSetup');
    const medalsEl = document.getElementById('passportMedalsRow');
    const avatarEl = document.getElementById('passportAvatar');

    if (!isMemberLogged()) {
      if (nameEl) nameEl.textContent = 'Ospite Visitatore';
      if (badgeEl) {
        badgeEl.className = 'badge badge-cyan';
        badgeEl.textContent = 'OSPITE';
      }
      if (cardNumEl) cardNumEl.textContent = 'NON TESSERATO';
      if (roleEl) roleEl.textContent = 'Ospite · Sola Lettura';
      if (bikeEl) bikeEl.textContent = 'Accedi per collegare la tua moto';
      if (ridesEl) ridesEl.textContent = '0';
      if (setupEl) setupEl.textContent = '—';
      if (medalsEl) medalsEl.innerHTML = '';
      if (avatarEl) avatarEl.src = 'logo-fgb.png';
    } else {
      const fg = isFuorigiri();
      if (nameEl) nameEl.textContent = currentRider.nome;
      if (badgeEl) {
        badgeEl.className = fg ? 'badge badge-red' : 'badge badge-orange';
        badgeEl.textContent = fg ? '6+ FUORIGIRI' : 'RIDER MAGLIA';
      }
      if (cardNumEl) cardNumEl.textContent = currentRider.tessera || 'FGB-MEMBER';
      if (roleEl) roleEl.textContent = currentRider.ruolo || 'Rider Ufficiale';
      if (bikeEl) bikeEl.textContent = currentRider.moto || 'Moto non indicata';
      if (ridesEl) ridesEl.textContent = String(currentRider.uscite || 0);
      if (setupEl) setupEl.textContent = currentRider.setup || 'Configurazione stradale';
      if (avatarEl) avatarEl.src = currentRider.fotoUrl || 'logo-fgb.png';
      if (medalsEl) {
        const meds = currentRider.medaglie || [];
        medalsEl.innerHTML = meds
          .map((m) => `<span class="badge ${fg ? 'badge-red' : 'badge-cyan'}">★ ${escapeHtml(m)}</span>`)
          .join('');
      }
    }

    renderPreRideChecklist();
    loadPersonalBikeForm();
  }

  function renderPreRideChecklist() {
    const container = document.getElementById('preRideChecklist');
    if (!container) return;
    let checked = [];
    try {
      checked = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKLIST) || '[]');
    } catch {
      checked = [];
    }

    container.innerHTML = PRE_RIDE_ITEMS.map((item, idx) => {
      const isChecked = checked.includes(idx);
      return `
        <label class="checklist-item">
          <input type="checkbox" data-check-idx="${idx}" ${isChecked ? 'checked' : ''} />
          <span style="${isChecked ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${escapeHtml(item)}</span>
        </label>
      `;
    }).join('');
  }

  function loadPersonalBikeForm() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.MY_BIKE) || '{}');
      const m = document.getElementById('myBikeModelInput');
      const t = document.getElementById('myBikeTireInput');
      const o = document.getElementById('myBikeOilInput');
      const n = document.getElementById('myBikeNotesInput');
      if (m && saved.model) m.value = saved.model;
      if (t && saved.tire) t.value = saved.tire;
      if (o && saved.oil) o.value = saved.oil;
      if (n && saved.notes) n.value = saved.notes;
    } catch {
      // Ignora errori storage
    }
  }

  function renderHandbookSection() {
    const regGrid = document.getElementById('regolamentoGrid');
    if (regGrid) {
      const rules = appState.regolamento || [];
      regGrid.innerHTML = rules
        .map(
          (r) => `
          <div class="card">
            <h3 class="card-title" style="color:var(--accent);">${escapeHtml(r.titolo)}</h3>
            <ul style="padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:0.86rem;color:var(--text-secondary);">
              ${(r.punti || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </div>
        `
        )
        .join('');
    }

    const sigGrid = document.getElementById('signalsGrid');
    if (sigGrid) {
      const signals = appState.segnaliGruppo || [];
      sigGrid.innerHTML = signals
        .map(
          (s) => `
          <div class="card">
            <div class="badge badge-orange" style="margin-bottom:6px;">${escapeHtml(s.codice)}</div>
            <p class="card-text">${escapeHtml(s.significato)}</p>
          </div>
        `
        )
        .join('');
    }

    const rosterGrid = document.getElementById('membersRosterGrid');
    if (rosterGrid) {
      const members = (appState.membri || []).filter((m) => m.approvato !== false);
      rosterGrid.innerHTML = members
        .map((m) => {
          const fg = m.grado === 'fuorigiri';
          return `
            <div class="card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <img src="${escapeHtml(m.fotoUrl || 'logo-fgb.png')}" alt="${escapeHtml(m.nome)}" class="brand-logo" />
                  <div>
                    <strong>${escapeHtml(m.nome)}</strong>
                    <div class="card-meta" style="margin:0;">${escapeHtml(m.tessera || 'FGB')} · ${escapeHtml(m.ruolo || 'Rider')}</div>
                  </div>
                </div>
                <span class="badge ${fg ? 'badge-red' : 'badge-orange'}">${fg ? '6+ FUORIGIRI' : 'MAGLIA'}</span>
              </div>
              <div style="font-size:0.86rem;font-weight:700;">Moto: ${escapeHtml(m.moto || '—')}</div>
              <div class="card-meta" style="margin:4px 0 0;">${escapeHtml(m.setup || '')}</div>
            </div>
          `;
        })
        .join('');
    }
  }

  function populateRiderLoginDropdown() {
    const sel = document.getElementById('riderSelectDropdown');
    if (!sel) return;
    const members = (appState.membri || []).filter((m) => m.approvato !== false);
    sel.innerHTML = members
      .map(
        (m) =>
          `<option value="${escapeHtml(m.id)}" ${currentRider && currentRider.id === m.id ? 'selected' : ''}>
            ${escapeHtml(m.nome)} (${escapeHtml(m.tessera || 'FGB')} · ${m.grado === 'fuorigiri' ? '6+ FUORIGIRI' : 'Rider Maglia'})
          </option>`
      )
      .join('');
  }

  /* ==========================================================================
     AZIONI INTERATTIVE UTENTE
     ========================================================================== */
  function requireMemberAction(actionLabel) {
    if (isMemberLogged()) return true;
    showToast(`Accesso riservato ai Rider Tesserati per ${actionLabel}.`);
    openModal('loginModal');
    return false;
  }

  async function handleVoteMeta(metaId) {
    if (!requireMemberAction('votare nel sondaggio')) return;
    const mete = appState.settimana?.mete || [];
    const riderName = currentRider.nome;

    mete.forEach((m) => {
      if (!Array.isArray(m.voti)) m.voti = [];
      const idx = m.voti.indexOf(riderName);
      if (m.id === metaId) {
        if (idx === -1) m.voti.push(riderName);
        else m.voti.splice(idx, 1);
      } else if (idx !== -1) {
        m.voti.splice(idx, 1);
      }
    });

    renderAll();
    showToast('Voto registrato per il weekend!');
    await pushActionToCloud('/api/vote-meta', { metaId, rider: riderName });
  }

  async function handleTogglePresence(dayKey) {
    if (!requireMemberAction('confermare la presenza')) return;
    if (!appState.settimana.presenze) {
      appState.settimana.presenze = { venerdi: [], sabato: [], domenica: [] };
    }
    const list = appState.settimana.presenze[dayKey] || [];
    const idx = list.indexOf(currentRider.nome);
    if (idx === -1) {
      list.push(currentRider.nome);
      showToast(`Presenza confermata per ${dayKey}!`);
    } else {
      list.splice(idx, 1);
      showToast(`Presenza rimossa da ${dayKey}.`);
    }
    appState.settimana.presenze[dayKey] = list;
    renderAll();
    await pushActionToCloud('/api/toggle-presence', { day: dayKey, rider: currentRider.nome });
  }

  async function handleLikeProposta(propId) {
    if (!requireMemberAction('appoggiare una proposta')) return;
    const list = appState.settimana?.proposteGiri || [];
    const item = list.find((p) => p.id === propId);
    if (!item) return;
    if (!Array.isArray(item.voti)) item.voti = [];
    const idx = item.voti.indexOf(currentRider.nome);
    if (idx === -1) item.voti.push(currentRider.nome);
    else item.voti.splice(idx, 1);

    renderWeekSection();
    await pushActionToCloud('/api/like-proposta', { propostaId: propId, rider: currentRider.nome });
  }

  function openEventDetail(eventId) {
    const ev = (appState.eventiPassati || []).find((e) => e.id === eventId);
    if (!ev) return;
    const photos = Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length ? ev.galleriaFoto : [ev.fotoUrl || 'logo-fgb.png'];
    const body = document.getElementById('eventDetailBody');
    if (!body) return;

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
        <span class="badge badge-orange">${escapeHtml(ev.data)} · ${escapeHtml(ev.partecipanti || '')}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-close-modal="eventDetailModal">Chiudi</button>
      </div>
      <h3 style="font-size:1.25rem;font-weight:900;margin-bottom:4px;">${escapeHtml(ev.titolo)}</h3>
      <div class="card-meta">${escapeHtml(ev.luogo || '')}</div>
      <p style="font-size:0.92rem;color:var(--text-secondary);margin:12px 0 16px;">${escapeHtml(ev.racconto || ev.riassunto || '')}</p>
      <div class="gallery-grid">
        ${photos
          .map(
            (src, i) => `
            <div class="gallery-item" data-lightbox="${escapeHtml(src)}" data-caption="${escapeHtml(ev.titolo)} · Foto ${i + 1}">
              <img src="${escapeHtml(src)}" alt="Foto ${i + 1}" />
            </div>
          `
          )
          .join('')}
      </div>
    `;
    openModal('eventDetailModal');
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  function openLightbox(src, caption) {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    const cap = document.getElementById('lightboxCaption');
    if (!modal || !img) return;
    img.src = src || 'logo-fgb.png';
    if (cap) cap.textContent = caption || '';
    modal.classList.add('open');
  }

  function readImageAsDataUrl(file, maxWidth = 960) {
    return new Promise((resolve) => {
      if (!file) return resolve('logo-fgb.png');
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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
     PARTICELLE SFONDO TELEMETRIA
     ========================================================================== */
  function initTelemetryParticles() {
    const canvas = document.getElementById('fxCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const dots = Array.from({ length: 28 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.15 - Math.random() * 0.3,
      r: 1 + Math.random() * 1.6
    }));

    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function frame() {
      ctx.clearRect(0, 0, w, h);
      const isRed = document.body.classList.contains('fuorigiri-mode');
      ctx.fillStyle = isRed ? 'rgba(255, 42, 42, 0.38)' : 'rgba(0, 240, 255, 0.32)';
      dots.forEach((d) => {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < 0) d.y = h;
        if (d.x < 0) d.x = w;
        if (d.x > w) d.x = 0;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ==========================================================================
     EVENT LISTENERS GLOBALI
     ========================================================================== */
  function bindEvents() {
    // Delegazione click globale
    document.addEventListener('click', (e) => {
      const viewBtn = e.target.closest('[data-view-target]');
      if (viewBtn) {
        switchView(viewBtn.dataset.viewTarget);
        return;
      }

      const mapBtn = e.target.closest('[data-set-map]');
      if (mapBtn) {
        setEngineMap(mapBtn.dataset.setMap);
        return;
      }

      if (e.target.closest('[data-open-login]')) {
        openModal('loginModal');
        return;
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeModal(closeModalBtn.dataset.closeModal);
        return;
      }

      const voteBtn = e.target.closest('[data-vote-meta]');
      if (voteBtn) {
        handleVoteMeta(voteBtn.dataset.voteMeta);
        return;
      }

      const presBtn = e.target.closest('[data-toggle-presence]');
      if (presBtn) {
        handleTogglePresence(presBtn.dataset.togglePresence);
        return;
      }

      const likePropBtn = e.target.closest('[data-like-proposta]');
      if (likePropBtn) {
        handleLikeProposta(likePropBtn.dataset.likeProposta);
        return;
      }

      const evBtn = e.target.closest('[data-open-event]');
      if (evBtn) {
        openEventDetail(evBtn.dataset.openEvent);
        return;
      }

      const lbEl = e.target.closest('[data-lightbox]');
      if (lbEl) {
        openLightbox(lbEl.dataset.lightbox, lbEl.dataset.caption || '');
        return;
      }

      const contactAd = e.target.closest('[data-contact-ad]');
      if (contactAd) {
        const ad = (appState.mercatino || []).find((a) => a.id === contactAd.dataset.contactAd);
        if (ad) {
          ad.contattiCount = (ad.contattiCount || 0) + 1;
          saveLocalState();
        }
      }
    });

    // Login & Logout Rider
    document.getElementById('confirmRiderLoginBtn')?.addEventListener('click', () => {
      const sel = document.getElementById('riderSelectDropdown');
      const member = (appState.membri || []).find((m) => m.id === sel?.value);
      if (member) {
        setRiderSession(member);
        closeModal('loginModal');
        showToast(`Benvenuto ${member.nome}! Profilo attivato.`);
      }
    });

    document.getElementById('logoutRiderBtn')?.addEventListener('click', () => {
      setRiderSession(null);
      closeModal('loginModal');
      showToast('Sei tornato in modalità Ospite.');
    });

    // Richiesta nuovo account
    document.getElementById('requestAccountForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = document.getElementById('reqNameInput').value.trim();
      const moto = document.getElementById('reqBikeInput').value.trim();
      const telefono = document.getElementById('reqPhoneInput').value.trim();
      const note = document.getElementById('reqNoteInput').value.trim();
      if (!nome || !moto) return;

      const reqObj = {
        id: 'req-' + Date.now(),
        nome,
        moto,
        telefono,
        note,
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.richiesteAccount)) appState.richiesteAccount = [];
      appState.richiesteAccount.push(reqObj);
      e.target.reset();
      closeModal('loginModal');
      showToast('Richiesta inviata! La Direzione Gara la verificherà a breve.');
      await pushActionToCloud('/api/request-account', reqObj);
    });

    // Bacheca Chat
    document.getElementById('clubChatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('scrivere nella bacheca live')) return;
      const input = document.getElementById('clubChatInput');
      const testo = input.value.trim();
      if (!testo) return;

      const now = new Date();
      const orario = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const msgObj = {
        id: 'msg-' + Date.now(),
        autore: currentRider.nome,
        grado: currentRider.grado || 'maglia',
        testo,
        orario
      };
      if (!Array.isArray(appState.bachecaChat)) appState.bachecaChat = [];
      appState.bachecaChat.push(msgObj);
      if (appState.bachecaChat.length > 40) appState.bachecaChat.shift();
      input.value = '';
      renderClubChat();
      await pushActionToCloud('/api/chat-message', msgObj);
    });

    // Nuova proposta giro
    document.getElementById('propostaGiroForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('proporre un itinerario')) return;
      const titolo = document.getElementById('propTitoloInput').value.trim();
      const descrizione = document.getElementById('propDescInput').value.trim();
      if (!titolo || !descrizione) return;

      const prop = {
        id: 'prop-' + Date.now(),
        autore: currentRider.nome,
        titolo,
        descrizione,
        voti: [currentRider.nome],
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.settimana.proposteGiri)) appState.settimana.proposteGiri = [];
      appState.settimana.proposteGiri.unshift(prop);
      e.target.reset();
      renderWeekSection();
      showToast('Proposta pubblicata!');
      await pushActionToCloud('/api/add-proposta', prop);
    });

    // Upload Foto Community
    document.getElementById('openUploadPhotoBtn')?.addEventListener('click', () => {
      if (!requireMemberAction('caricare una foto in gallery')) return;
      document.getElementById('uploadPhotoForm').style.display = 'block';
    });
    document.getElementById('cancelUploadPhotoBtn')?.addEventListener('click', () => {
      document.getElementById('uploadPhotoForm').style.display = 'none';
    });
    document.getElementById('uploadPhotoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('caricare una foto')) return;
      const didascalia = document.getElementById('galCaptionInput').value.trim();
      const file = document.getElementById('galFileInput').files[0];
      const fotoUrl = await readImageAsDataUrl(file, 960);

      const photoObj = {
        id: 'gal-' + Date.now(),
        autore: currentRider.nome,
        didascalia,
        fotoUrl,
        approvato: false,
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.gallery)) appState.gallery = [];
      appState.gallery.unshift(photoObj);
      e.target.reset();
      e.target.style.display = 'none';
      showToast('Foto inviata! Sarà visibile dopo l\'approvazione Direzione Gara.');
      await pushActionToCloud('/api/upload-gallery', photoObj);
    });

    // Nuovo Annuncio Mercatino
    document.getElementById('openNewListingBtn')?.addEventListener('click', () => {
      if (!requireMemberAction('pubblicare un annuncio nel mercatino')) return;
      document.getElementById('newListingForm').style.display = 'block';
    });
    document.getElementById('cancelNewListingBtn')?.addEventListener('click', () => {
      document.getElementById('newListingForm').style.display = 'none';
    });
    document.getElementById('newListingForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('pubblicare un annuncio')) return;
      const titolo = document.getElementById('mktTitleInput').value.trim();
      const prezzo = document.getElementById('mktPriceInput').value.trim();
      const categoria = document.getElementById('mktCatInput').value;
      const condizioni = document.getElementById('mktCondInput').value.trim();
      const descrizione = document.getElementById('mktDescInput').value.trim();
      const file = document.getElementById('mktPhotoInput').files[0];
      const fotoUrl = await readImageAsDataUrl(file, 900);

      const adObj = {
        id: 'mkt-' + Date.now(),
        titolo,
        categoria,
        prezzo,
        condizioni,
        descrizione,
        venditore: currentRider.nome,
        whatsapp: currentRider.telefono || appState.club?.whatsappNumber || '393518114084',
        fotoUrl,
        approvato: false,
        contattiCount: 0,
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.mercatino)) appState.mercatino = [];
      appState.mercatino.unshift(adObj);
      e.target.reset();
      e.target.style.display = 'none';
      showToast('Annuncio inviato in moderazione!');
      await pushActionToCloud('/api/add-mercatino', adObj);
    });

    // Passaporto & Box personale
    document.getElementById('copyPassportBtn')?.addEventListener('click', () => {
      const text = isMemberLogged()
        ? `FUORI GIRI BIKERS · Tessera ${currentRider.tessera} · ${currentRider.nome} (${currentRider.grado === 'fuorigiri' ? '6+ FUORIGIRI' : 'Rider Maglia'}) · Moto: ${currentRider.moto}`
        : 'Fuori Giri Bikers Digital Cockpit · Profilo Ospite';
      navigator.clipboard?.writeText(text);
      showToast('Riepilogo tessera copiato negli appunti!');
    });

    document.getElementById('toggleFuorigiriBtn')?.addEventListener('click', () => {
      document.body.classList.toggle('fuorigiri-mode');
      const active = document.body.classList.contains('fuorigiri-mode');
      showToast(active ? 'Modalità Redline 6+ FUORIGIRI attivata!' : 'Modalità Redline disattivata.');
    });

    document.getElementById('preRideChecklist')?.addEventListener('change', (e) => {
      if (e.target.matches('input[type="checkbox"]')) {
        const boxes = Array.from(document.querySelectorAll('#preRideChecklist input[type="checkbox"]'));
        const checkedIdx = boxes
          .map((b, i) => (b.checked ? i : null))
          .filter((v) => v !== null);
        localStorage.setItem(STORAGE_KEYS.CHECKLIST, JSON.stringify(checkedIdx));
        renderPreRideChecklist();
      }
    });

    document.getElementById('resetChecklistBtn')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEYS.CHECKLIST);
      renderPreRideChecklist();
      showToast('Checklist azzerata.');
    });

    document.getElementById('personalBikeForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {
        model: document.getElementById('myBikeModelInput').value.trim(),
        tire: document.getElementById('myBikeTireInput').value.trim(),
        oil: document.getElementById('myBikeOilInput').value.trim(),
        notes: document.getElementById('myBikeNotesInput').value.trim()
      };
      localStorage.setItem(STORAGE_KEYS.MY_BIKE, JSON.stringify(data));
      showToast('Scheda manutenzione moto salvata nel Box!');
    });

    // FAB & SOS
    document.getElementById('fabToggleBtn')?.addEventListener('click', () => {
      document.getElementById('fabMenu')?.classList.toggle('open');
    });

    document.getElementById('fabSharePosBtn')?.addEventListener('click', () => {
      const who = isMemberLogged() ? currentRider.nome : 'Un rider FGB';
      if (!navigator.geolocation) {
        showToast('Geolocalizzazione non disponibile su questo browser.');
        return;
      }
      showToast('Rilevamento posizione GPS in corso...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          const maps = `https://maps.google.com/?q=${latitude},${longitude}`;
          const msg = encodeURIComponent(`Ciao ragazzi, sono ${who} (FGB)! Ecco la mia posizione attuale: ${maps}`);
          window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
        },
        () => showToast('Impossibile leggere il GPS. Controlla i permessi posizione.')
      );
    });

    document.getElementById('fabSosBtn')?.addEventListener('click', () => {
      const who = isMemberLogged() ? `${currentRider.nome} (${currentRider.moto})` : 'Rider FGB';
      const clubWa = appState.club?.whatsappNumber || '393518114084';
      const msg = encodeURIComponent(`SOS FUORI GIRI BIKERS · ${who} ha bisogno di supporto durante l'uscita!`);
      window.open(`https://wa.me/${clubWa}?text=${msg}`, '_blank', 'noopener,noreferrer');
    });

    // Lightbox chiusura
    document.getElementById('closeLightboxBtn')?.addEventListener('click', () => {
      document.getElementById('lightboxModal')?.classList.remove('open');
    });
    document.getElementById('lightboxModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'lightboxModal') {
        e.target.classList.remove('open');
      }
    });
  }

  /* ==========================================================================
     AVVIO APPLICAZIONE & SERVICE WORKER
     ========================================================================== */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => null);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadLocalState();
    loadRiderSession();

    const savedMap = localStorage.getItem(STORAGE_KEYS.MAP) || 'road';
    setEngineMap(savedMap);

    buildSemiTach();
    switchView('cockpit');
    bindEvents();
    renderAll();
    initTelemetryParticles();
    registerServiceWorker();
    fetchCloudState();
  });
})();
