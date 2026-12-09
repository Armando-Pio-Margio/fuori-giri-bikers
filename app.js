/* ============================================================================
   FUORI GIRI BIKERS · DIGITAL COCKPIT ENGINE v46.0 (VR46 TELEMETRY EDITION)
   ============================================================================ */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    STATE: 'fgb_cockpit_state_v46_0',
    SESSION: 'fgb_rider_session_v46_0',
    GUEST_NICK: 'fgb_guest_nickname_v46_0',
    MAP: 'fgb_engine_map_v46_0',
    CHECKLIST: 'fgb_preride_checklist_v46_0',
    MY_BIKE: 'fgb_personal_bike_v46_0',
    DISMISSED_ALERTS: 'fgb_dismissed_photo_alerts_v46_0'
  };

  const GEARS = [
    { num: '1ª', view: 'cockpit', label: 'HOME & ALBO', rpm: '3.500', leds: 2 },
    { num: '2ª', view: 'week', label: 'USCITE & SONDAGGI', rpm: '6.200', leds: 4 },
    { num: '3ª', view: 'events', label: 'ALBO D’ORO & FOTO', rpm: '8.400', leds: 6 },
    { num: '4ª', view: 'partners', label: 'PARTNER & MERCATINO', rpm: '10.500', leds: 7 },
    { num: '5ª', view: 'garage', label: 'PASSAPORTO & BOX', rpm: '12.400', leds: 9 },
    { num: '6ª', view: 'handbook', label: '6+ FUORIGIRI', rpm: '14.500 LIMITER', leds: 10 }
  ];

  const PRE_RIDE_ITEMS = [
    'Pressione gomme anteriore e posteriore controllata a freddo',
    'Livello olio motore e liquido freni verificati',
    'Catena pulita, lubrificata e tensione corretta',
    'Serbatoio pieno prima di arrivare al puntello',
    'Casco omologato, guanti e protezioni indossati',
    'Documenti moto, assicurazione, revisione e kit emergenza nello zaino'
  ];

  let appState = cloneData(window.FGB_DATA || {});
  let currentView = 'cockpit';
  let currentRider = null;
  let guestNickname = '';
  let selectedMercatinoCat = 'Tutti';
  let autoAddedPhotoSpotNotice = null;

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
    }, 3200);
  }

  /* ==========================================================================
     PERSISTENZA LOCALE & SYNC CLOUD WORKER
     ========================================================================== */
  function loadLocalState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STATE);
      if (saved) {
        appState = mergeState(cloneData(window.FGB_DATA || {}), JSON.parse(saved));
      }
      guestNickname = localStorage.getItem(STORAGE_KEYS.GUEST_NICK) || '';
    } catch {
      // Fallback silenzioso
    }
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(appState));
    } catch {
      // Quota storage piena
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

  function updateCloudPill(online, label) {
    const pill = document.getElementById('cloudSyncPill');
    const txt = document.getElementById('cloudSyncText');
    if (!pill || !txt) return;
    pill.classList.toggle('offline', !online);
    txt.textContent = label || (online ? 'Cloud Live' : 'Modalità Locale');
  }

  async function fetchCloudState() {
    const apiBase = appState.apiBase || window.FGB_DATA?.apiBase;
    if (!apiBase) {
      updateCloudPill(false, 'Locale');
      return;
    }
    try {
      const res = await fetch(`${apiBase}/state`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const remote = data.state || data.data || data;
      if (remote && typeof remote === 'object' && remote.club) {
        appState = mergeState(cloneData(window.FGB_DATA || {}), remote);
        saveLocalState();
        syncCurrentRiderFromState();
        reconcilePhotographersWithPoll();
        renderAll();
      }
      updateCloudPill(true, 'Cloud Live');
    } catch {
      updateCloudPill(false, 'Offline / Cache');
    }
  }

  async function pushActionToCloud(actionType, payload) {
    const apiBase = appState.apiBase || window.FGB_DATA?.apiBase;
    saveLocalState();
    if (!apiBase) return false;
    try {
      const res = await fetch(`${apiBase}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: actionType, payload })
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
     COLLEGAMENTO AUTOMATICO FOTOGRAFI SUI PASSI <-> SONDAGGIO DOMENICA
     ========================================================================== */
  function reconcilePhotographersWithPoll() {
    if (!appState.settimana) appState.settimana = { mete: [], presenze: {}, proposteGiri: [] };
    if (!Array.isArray(appState.settimana.mete)) appState.settimana.mete = [];
    const fotografi = appState.fotografiVerificati || [];
    const mete = appState.settimana.mete;
    autoAddedPhotoSpotNotice = null;

    fotografi.forEach((ph) => {
      if (!ph.spot) return;
      const spotClean = ph.spot.split('·')[0].trim().toLowerCase();
      const existing = mete.find(
        (m) =>
          (m.spotCollegato && m.spotCollegato.toLowerCase().includes(spotClean)) ||
          (m.nome && m.nome.toLowerCase().includes(spotClean))
      );

      if (existing) {
        existing.fotografoInfo = ph;
      } else {
        const autoId = 'meta-auto-' + spotClean.replace(/[^a-z0-9]+/g, '-');
        const newMeta = {
          id: autoId,
          nome: `${ph.spot} (Spot Fotografo)`,
          distanza: 'Passo Segnalato',
          difficolta: 'Radar Fotografi',
          descrizione: `Meta aggiunta automaticamente perché ${ph.nome} (${ph.instagram || 'Fotografo'}) sarà presente dalle ${ph.orario}.`,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ph.spot)}`,
          spotCollegato: ph.spot,
          fotografoInfo: ph,
          autoFromPhotographer: true,
          voti: []
        };
        mete.push(newMeta);
        autoAddedPhotoSpotNotice = {
          id: autoId,
          text: `Aggiunta automaticamente la meta "${ph.spot}" al sondaggio di domenica perché ci saranno i fotografi (${ph.nome} · ${ph.orario})!`
        };
      }
    });
  }

  /* ==========================================================================
     SESSIONE RIDER & PERSONALIZZAZIONE NOME / NICKNAME
     ========================================================================== */
  function loadRiderSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && saved.id) {
          const found = (appState.membri || []).find((m) => m.id === saved.id && m.approvato !== false);
          currentRider = found || saved;
        }
      }
    } catch {
      currentRider = null;
    }
    applyLevelTheme();
  }

  function syncCurrentRiderFromState() {
    if (!currentRider || !currentRider.id) return;
    const updated = (appState.membri || []).find((m) => m.id === currentRider.id && m.approvato !== false);
    if (updated) {
      currentRider = updated;
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(updated));
    }
    applyLevelTheme();
  }

  function applyLevelTheme() {
    const isFg = currentRider && currentRider.grado === 'fuorigiri';
    document.body.classList.toggle('fuorigiri-mode', Boolean(isFg));
  }

  function setRiderSession(rider) {
    currentRider = rider || null;
    if (currentRider) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(currentRider));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    applyLevelTheme();
    renderAll();
  }

  function isMemberLogged() {
    return Boolean(currentRider && currentRider.id);
  }

  function getActiveDisplayName() {
    if (isMemberLogged()) return currentRider.nome;
    if (guestNickname) return guestNickname;
    return 'Ospite';
  }

  function getLevelConfig(levelId) {
    const levels = appState.livelli || [];
    return levels.find((l) => l.id === levelId) || levels[0] || { id: 'ospite', nome: 'Ospite', colore: 'cyan' };
  }

  /* ==========================================================================
     CONTAGIRI & CONTAMARCE FISSO IN SOVRIMPRESSIONE + CHECK ACCENSIONE
     ========================================================================== */
  function buildSemiTach() {
    const group = document.getElementById('tachWedgesGroup');
    if (!group) return;
    group.innerHTML = '';

    const cx = 182;
    const cy = 176;
    const rOuter = 148;
    const rInner = 84;
    const startDeg = -180;
    const sweepDeg = 180 / GEARS.length;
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

      let fill = '#0e2833';
      if (idx === 2 || idx === 3) fill = '#33290a';
      if (idx === 4) fill = '#331c0a';
      if (idx === 5) fill = '#3b0e14';

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', fill);
      path.setAttribute('stroke', 'rgba(255,255,255,0.16)');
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
    const rpmReadout = document.getElementById('hudRpmReadout');
    const hudDock = document.getElementById('fixedHudDock');

    const angle = -75 + gearIndex * 30;
    if (needle) needle.style.transform = `rotate(${angle}deg)`;
    if (gearBadge) gearBadge.textContent = gear.num;
    if (gearViewName) gearViewName.textContent = gear.label;
    if (rpmReadout) rpmReadout.textContent = `RPM ${gear.rpm} · v46.0`;
    if (hudDock) hudDock.classList.toggle('gear-6-redline', gearIndex === 5);

    document.querySelectorAll('.tach-wedge').forEach((w) => {
      w.classList.toggle('active', w.dataset.viewTarget === gear.view);
    });
    document.querySelectorAll('.tach-label').forEach((l) => {
      l.classList.toggle('active', l.dataset.viewTarget === gear.view);
    });
    document.querySelectorAll('.hud-gear-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.viewTarget === gear.view);
    });

    const leds = document.querySelectorAll('#shiftLights .shift-led');
    leds.forEach((led, i) => {
      led.className = 'shift-led';
      if (i < gear.leds) {
        if (gearIndex === 5 && i >= 7) led.classList.add('on-gold');
        else if (i < 4) led.classList.add('on-cyan');
        else if (i < 7) led.classList.add('on-orange');
        else led.classList.add('on-red');
      }
    });
  }

  function runStartupGaugeSweep() {
    updateTachVisuals(5);
    setTimeout(() => {
      switchView('cockpit');
    }, 650);
  }

  function switchView(viewName) {
    const idx = GEARS.findIndex((g) => g.view === viewName);
    const safeIdx = idx >= 0 ? idx : 0;
    currentView = GEARS[safeIdx].view;

    document.querySelectorAll('.cockpit-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${currentView}`);
    });

    updateTachVisuals(safeIdx);
    document.getElementById('fabMenu')?.classList.remove('open');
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
     RENDERING COMPLETO DELL'APPLICAZIONE
     ========================================================================== */
  function renderAll() {
    renderHeaderAndHero();
    renderHomeAlboOro();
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
    const displayName = getActiveDisplayName();
    const badge = document.getElementById('headerGradeBadge');
    const sub = document.getElementById('headerRiderSub');
    const loginLbl = document.getElementById('loginBtnLabel');
    const heroTitle = document.getElementById('heroWelcomeTitle');
    const hudRiderLbl = document.getElementById('hudRiderMiniLabel');

    const chipOspite = document.getElementById('chipOspite');
    const chipVip = document.getElementById('chipVip');
    const chipFuorigiri = document.getElementById('chipFuorigiri');
    const chipVoted = document.getElementById('chipVoted');

    [chipOspite, chipVip, chipFuorigiri, chipVoted].forEach((c) => {
      if (c) c.className = 'status-chip';
    });

    if (hudRiderLbl) hudRiderLbl.textContent = displayName;

    if (!isMemberLogged()) {
      if (badge) {
        badge.className = 'badge badge-cyan';
        badge.textContent = guestNickname ? `OSPITE · ${guestNickname}` : 'OSPITE';
      }
      if (sub) sub.textContent = 'Digital Cockpit · v46.0 VR46 Edition';
      if (loginLbl) loginLbl.textContent = guestNickname || 'Accedi / Nickname';
      if (heroTitle) {
        heroTitle.textContent = guestNickname
          ? `Bentornato nel paddock, ${guestNickname}!`
          : 'Pronto a scendere in piega?';
      }
      if (chipOspite) chipOspite.classList.add('lit-cyan');
    } else if (currentRider.grado === 'fuorigiri') {
      if (badge) {
        badge.className = 'badge badge-red-gold';
        badge.textContent = 'FUORIGIRI';
      }
      if (sub) sub.textContent = `${currentRider.nome} · ${currentRider.tessera || 'FGB'}`;
      if (loginLbl) loginLbl.textContent = currentRider.nome;
      if (heroTitle) heroTitle.textContent = `Motore al limitatore, ${currentRider.nome}!`;
      if (chipFuorigiri) chipFuorigiri.classList.add('lit-red-gold');
    } else {
      const lvlCfg = getLevelConfig(currentRider.grado);
      if (badge) {
        badge.className = 'badge badge-yellow';
        badge.textContent = lvlCfg.nome.toUpperCase();
      }
      if (sub) sub.textContent = `${currentRider.nome} · ${currentRider.tessera || 'FGB'}`;
      if (loginLbl) loginLbl.textContent = currentRider.nome;
      if (heroTitle) heroTitle.textContent = `Bentornato in sella, ${currentRider.nome}!`;
      if (chipVip) chipVip.classList.add('lit-yellow');
    }

    // Controllo voto sondaggio
    const mete = appState.settimana?.mete || [];
    const userVoted =
      isMemberLogged() &&
      mete.some((m) => Array.isArray(m.voti) && m.voti.includes(currentRider.nome));
    if (userVoted && chipVoted) chipVoted.classList.add('lit-green');

    // Promemoria azione settimanale
    const reminder = document.getElementById('weeklyActionReminder');
    const reminderTxt = document.getElementById('weeklyActionText');
    if (reminder && reminderTxt) {
      if (!isMemberLogged()) {
        reminder.style.display = 'flex';
        reminderTxt.textContent = `Ciao ${displayName}, accedi con il tuo profilo Rider per votare la meta di domenica e sbloccare i vantaggi VIP / FUORIGIRI.`;
      } else if (!userVoted) {
        reminder.style.display = 'flex';
        reminderTxt.textContent = `${currentRider.nome}, non hai ancora votato la meta per domenica!`;
      } else {
        reminder.style.display = 'none';
      }
    }

    // Avviso automatico fotografi nella Home
    const photoAlert = document.getElementById('autoPhotographerHomeAlert');
    const photoAlertTxt = document.getElementById('autoPhotographerAlertText');
    if (photoAlert && photoAlertTxt) {
      let dismissed = [];
      try {
        dismissed = JSON.parse(localStorage.getItem(STORAGE_KEYS.DISMISSED_ALERTS) || '[]');
      } catch {
        dismissed = [];
      }
      if (autoAddedPhotoSpotNotice && !dismissed.includes(autoAddedPhotoSpotNotice.id)) {
        photoAlert.style.display = 'flex';
        photoAlertTxt.textContent = autoAddedPhotoSpotNotice.text;
      } else {
        photoAlert.style.display = 'none';
      }
    }

    // Avviso scadenze moto nella Home
    checkBikeExpiryAlert();

    // Numeri del club
    const members = (appState.membri || []).filter((m) => m.approvato !== false);
    const partners = appState.partner || [];
    document.getElementById('kpiFoundedYear').textContent = appState.club?.annoNascita || '2024';
    document.getElementById('heroYearKicker').textContent = appState.club?.annoNascita || '2024';
    document.getElementById('kpiRidesCreated').textContent = String(appState.club?.usciteCreate ?? (appState.eventiPassati || []).length);
    document.getElementById('kpiMembersCount').textContent = String(members.length);
    document.getElementById('kpiPartnersCount').textContent = String(partners.length);
    document.getElementById('kpiKmTotal').textContent = appState.club?.kmGruppo || '4.600+';

    // Pit Board
    const pit = appState.pitBoard || {};
    const pitBanner = document.getElementById('pitBoardBanner');
    if (pitBanner) pitBanner.style.display = pit.active === false ? 'none' : 'block';
    document.getElementById('pitBoardBadge').textContent = pit.badge || 'DIREZIONE GARA · LIVE';
    document.getElementById('pitBoardTitle').textContent = pit.title || 'Comunicazione Direzione Gara';
    document.getElementById('pitBoardMessage').textContent = pit.message || '';
    document.getElementById('weekLabelPreview').textContent = appState.settimana?.etichetta || '';
  }

  function checkBikeExpiryAlert() {
    const alertBox = document.getElementById('bikeExpiryHomeAlert');
    const alertTxt = document.getElementById('bikeExpiryAlertText');
    if (!alertBox || !alertTxt) return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.MY_BIKE) || '{}');
      const warnings = [];
      const now = new Date();
      if (saved.insurance) {
        const diffDays = Math.ceil((new Date(saved.insurance) - now) / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) {
          warnings.push(diffDays < 0 ? 'Assicurazione scaduta!' : `Assicurazione in scadenza tra ${diffDays} giorni`);
        }
      }
      if (saved.revision) {
        const diffDays = Math.ceil((new Date(saved.revision) - now) / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) {
          warnings.push(diffDays < 0 ? 'Revisione scaduta!' : `Revisione in scadenza tra ${diffDays} giorni`);
        }
      }
      if (warnings.length) {
        alertBox.style.display = 'flex';
        alertTxt.textContent = warnings.join(' · ');
      } else {
        alertBox.style.display = 'none';
      }
    } catch {
      alertBox.style.display = 'none';
    }
  }

  function renderHomeAlboOro() {
    const grid = document.getElementById('homeAlboOroGrid');
    if (!grid) return;
    const events = (appState.eventiPassati || []).slice(0, 4);
    grid.innerHTML = events
      .map((ev) => {
        const photos = Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length ? ev.galleriaFoto : [ev.fotoUrl || 'logo-fgb.png'];
        return `
          <article class="card" style="cursor:pointer;border-color:rgba(255,208,0,0.32);" data-open-event="${escapeHtml(ev.id)}">
            <img src="${escapeHtml(photos[0])}" alt="${escapeHtml(ev.titolo)}" class="event-cover" />
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <span class="badge badge-yellow">ALBO D’ORO · ${escapeHtml(ev.data)}</span>
              <span class="badge badge-cyan">${photos.length} Foto</span>
            </div>
            <h3 class="card-title">${escapeHtml(ev.titolo)}</h3>
            <div class="card-meta">${escapeHtml(ev.luogo || '')} · ${escapeHtml(ev.partecipanti || '')}</div>
            <p class="card-text">${escapeHtml(ev.riassunto || '')}</p>
          </article>
        `;
      })
      .join('');
  }

  function renderPaddockNews() {
    const grid = document.getElementById('paddockNewsGrid');
    if (!grid) return;
    const news = (appState.paddockNews || []).slice(0, 3);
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
          <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-open-news="${escapeHtml(item.id)}">Leggi Articolo</button>
            ${
              item.fonteUrl
                ? `<a href="${escapeHtml(item.fonteUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">${escapeHtml(item.fonteNome || 'Fonte')}</a>`
                : ''
            }
          </div>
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
        const isVip = m.grado === 'vip';
        const nameColor = isFg ? 'var(--gold)' : isVip ? '#ffe885' : 'var(--cyan)';
        return `
          <div class="chat-msg">
            <div class="chat-msg-head">
              <strong style="color:${nameColor};">${escapeHtml(m.autore)}</strong>
              <span style="color:var(--text-muted);">${escapeHtml(m.orario || '')}</span>
            </div>
            <div>${escapeHtml(m.testo)}</div>
          </div>
        `;
      })
      .join('');
    box.scrollTop = box.scrollHeight;
  }

  function renderWeekSection() {
    const sett = appState.settimana || {};
    document.getElementById('weekSectionTitle').textContent = sett.etichetta || 'Uscite & Sondaggi Weekend';
    document.getElementById('weekPuntelloSubtitle').textContent = `Puntello: ${sett.puntelloPrincipale || 'Aversa'}`;
    document.getElementById('weekNotesText').textContent = sett.noteSettimana || '';

    const mete = sett.mete || [];
    const totalVotes = mete.reduce((acc, m) => acc + (Array.isArray(m.voti) ? m.voti.length : 0), 0);
    document.getElementById('weekTotalVotesBadge').textContent = `${totalVotes} Voti Totali`;

    const pollList = document.getElementById('pollMeteList');
    if (pollList) {
      pollList.innerHTML = mete
        .map((meta) => {
          const voti = Array.isArray(meta.voti) ? meta.voti : [];
          const pct = totalVotes > 0 ? Math.round((voti.length / totalVotes) * 100) : 0;
          const hasVoted = isMemberLogged() && voti.includes(currentRider.nome);
          const ph = meta.fotografoInfo;

          return `
            <div class="poll-option ${hasVoted ? 'voted' : ''} ${ph ? 'has-photographer' : ''}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:1.02rem;">${escapeHtml(meta.nome)}</strong>
                    ${ph ? `<span class="badge badge-yellow">FOTOGRAFI PRESENTI · ${escapeHtml(ph.orario)}</span>` : ''}
                    <span class="badge badge-orange">${escapeHtml(meta.distanza || '')}</span>
                  </div>
                  <p class="card-text" style="margin-top:4px;">${escapeHtml(meta.descrizione || '')}</p>
                </div>
                <div style="text-align:right;">
                  <div style="font-family:var(--font-display);font-size:1.15rem;font-weight:900;color:var(--accent);">${pct}%</div>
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
                      ? `<a href="${escapeHtml(meta.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Maps</a>`
                      : ''
                  }
                  <button type="button" class="btn ${hasVoted ? 'btn-secondary' : 'btn-primary'} btn-sm" data-vote-meta="${escapeHtml(meta.id)}">
                    ${hasVoted ? 'Votato ✓' : 'Vota Meta'}
                  </button>
                </div>
              </div>

              ${
                ph
                  ? `<div class="photographer-callout">
                       <span>Fotografi segnalati su <strong>${escapeHtml(ph.spot)}</strong>: ${escapeHtml(ph.nome)} (${escapeHtml(ph.orario)})</span>
                       <span class="badge badge-yellow">${escapeHtml(ph.instagram || '')}</span>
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
      { key: 'venerdi', label: 'Venerdì Sera' },
      { key: 'sabato', label: 'Sabato' },
      { key: 'domenica', label: 'Domenica Ufficiale' }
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
                <strong>${escapeHtml(d.label)}</strong>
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
                  ${joined ? 'Rimuovi Presenza' : 'Confermo Presenza'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Proposte Giri
    const propList = document.getElementById('proposteGiriList');
    if (propList) {
      propList.innerHTML = (sett.proposteGiri || [])
        .map((p) => {
          const voti = Array.isArray(p.voti) ? p.voti : [];
          const liked = isMemberLogged() && voti.includes(currentRider.nome);
          return `
            <div class="card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="badge badge-cyan">Proposta di ${escapeHtml(p.autore)}</span>
                <span class="badge badge-orange">+${voti.length}</span>
              </div>
              <div class="card-title">${escapeHtml(p.titolo)}</div>
              <p class="card-text">${escapeHtml(p.descrizione)}</p>
              <div style="margin-top:12px;display:flex;justify-content:flex-end;">
                <button type="button" class="btn ${liked ? 'btn-secondary' : 'btn-primary'} btn-sm" data-like-proposta="${escapeHtml(p.id)}">
                  ${liked ? 'Votata ✓' : '+1 Meta'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Puntelli & Meteo
    const puntGrid = document.getElementById('puntelliMeteoGrid');
    if (puntGrid) {
      puntGrid.innerHTML = (appState.puntelliMeteo || [])
        .map(
          (pt) => `
          <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong>${escapeHtml(pt.zona)}</strong>
              <span class="badge badge-cyan">${escapeHtml(pt.temp)}</span>
            </div>
            <div class="card-meta">${escapeHtml(pt.indirizzo)}</div>
            <p class="card-text">${escapeHtml(pt.condizioni)}</p>
            <div style="margin-top:12px;display:flex;gap:8px;">
              ${pt.mapsUrl ? `<a href="${escapeHtml(pt.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Maps</a>` : ''}
              ${pt.meteoUrl ? `<a href="${escapeHtml(pt.meteoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Meteo</a>` : ''}
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  function renderEventsSection() {
    const evGrid = document.getElementById('pastEventsGrid');
    if (evGrid) {
      evGrid.innerHTML = (appState.eventiPassati || [])
        .map((ev) => {
          const photos = Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length ? ev.galleriaFoto : [ev.fotoUrl || 'logo-fgb.png'];
          return `
            <article class="card">
              <img src="${escapeHtml(photos[0])}" alt="${escapeHtml(ev.titolo)}" class="event-cover" data-open-event="${escapeHtml(ev.id)}" />
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="badge badge-yellow">${escapeHtml(ev.data)}</span>
                <span class="badge badge-green">${escapeHtml(ev.partecipanti || '')}</span>
              </div>
              <h3 class="card-title">${escapeHtml(ev.titolo)}</h3>
              <div class="card-meta">${escapeHtml(ev.luogo || '')}</div>
              <p class="card-text">${escapeHtml(ev.riassunto || '')}</p>
              ${
                photos.length > 1
                  ? `<div class="event-thumbs">
                       ${photos.map((src) => `<img src="${escapeHtml(src)}" alt="Foto" class="event-thumb" data-lightbox="${escapeHtml(src)}" />`).join('')}
                     </div>`
                  : ''
              }
              <div style="margin-top:12px;">
                <button type="button" class="btn btn-gold btn-sm" data-open-event="${escapeHtml(ev.id)}">
                  Apri Galleria (${photos.length} foto) &amp; Racconto
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    const photoGrid = document.getElementById('photographersGrid');
    if (photoGrid) {
      photoGrid.innerHTML = (appState.fotografiVerificati || [])
        .map(
          (ph) => `
          <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong>${escapeHtml(ph.nome)}</strong>
              <span class="badge badge-yellow">${escapeHtml(ph.instagram || 'Fotografo')}</span>
            </div>
            <div class="card-meta">Passo / Curva: <strong>${escapeHtml(ph.spot)}</strong> · ${escapeHtml(ph.orario)}</div>
            <p class="card-text">${escapeHtml(ph.note || '')}</p>
          </div>
        `
        )
        .join('');
    }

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
    const levels = appState.livelli || [];
    const pGrid = document.getElementById('partnersGrid');
    if (pGrid) {
      pGrid.innerHTML = partners
        .map((p) => {
          const waNum = p.whatsapp || appState.club?.whatsappNumber || '393518114084';
          const waText = encodeURIComponent(
            `Ciao ${p.nome}, sono ${getActiveDisplayName()} di Fuori Giri Bikers! Vorrei info sulla convenzione riservata al club.`
          );
          const activeBadges = levels
            .filter((lvl) => lvl.id !== 'ospite' && p.vantaggiLivelli && p.vantaggiLivelli[lvl.id])
            .map((lvl) => {
              const bClass = lvl.id === 'fuorigiri' ? 'badge-red-gold' : 'badge-yellow';
              return `<span class="badge ${bClass}">Livello ${escapeHtml(lvl.nome)}: Attivo</span>`;
            })
            .join('');

          return `
            <article class="card">
              <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
                <img src="${escapeHtml(p.logoUrl || 'logo-fgb.png')}" alt="${escapeHtml(p.nome)}" class="brand-logo" />
                <div>
                  <h3 class="card-title" style="margin:0;">${escapeHtml(p.nome)}</h3>
                  <div class="card-meta" style="margin:0;">${escapeHtml(p.categoria)} · ${escapeHtml(p.zona || '')}</div>
                </div>
              </div>
              <p class="card-text">${escapeHtml(p.descrizione || '')}</p>
              <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;">
                ${activeBadges || '<span class="badge badge-cyan">Partner Ufficiale FGB</span>'}
              </div>
              <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-gold btn-sm" data-check-partner-pass="${escapeHtml(p.id)}">Verifica il mio Vantaggio</button>
                <a href="https://wa.me/${escapeHtml(waNum)}?text=${waText}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">WhatsApp</a>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Mercatino Bikers
    const mktGrid = document.getElementById('mercatinoGrid');
    if (mktGrid) {
      const approved = (appState.mercatino || []).filter((a) => a.approvato !== false);
      const filtered =
        selectedMercatinoCat === 'Tutti'
          ? approved
          : approved.filter((a) => a.categoria === selectedMercatinoCat);

      if (!filtered.length) {
        mktGrid.innerHTML = `
          <div class="card" style="grid-column:1 / -1;">
            <p class="card-text">Nessun annuncio pubblicato in questa categoria al momento. Clicca su <strong>+ Vendi nel Mercatino</strong> per inviare una proposta alla Direzione Gara.</p>
          </div>
        `;
      } else {
        mktGrid.innerHTML = filtered
          .map((ad) => {
            const waNum = ad.whatsapp || appState.club?.whatsappNumber || '393518114084';
            const msg = encodeURIComponent(
              `Ciao ${ad.venditore}, sono ${getActiveDisplayName()} di Fuori Giri Bikers! Ho visto "${ad.titolo}" (${ad.prezzo}) nel Mercatino FGB.`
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
                <div style="margin-top:12px;">
                  <a href="https://wa.me/${escapeHtml(waNum)}?text=${msg}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
                    Contatta su WhatsApp
                  </a>
                </div>
              </article>
            `;
          })
          .join('');
      }
    }

    // Store Ufficiale
    const storeGrid = document.getElementById('storeGrid');
    if (storeGrid) {
      const clubWa = appState.club?.whatsappNumber || '393518114084';
      storeGrid.innerHTML = (appState.store || [])
        .map((item) => {
          const msg = encodeURIComponent(
            `Ciao FGB! Vorrei prenotare dallo Store: ${item.nome} - Rider: ${getActiveDisplayName()}`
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
  }

  function renderGarageSection() {
    const card = document.getElementById('passportCard');
    const nameEl = document.getElementById('passportName');
    const badgeEl = document.getElementById('passportBadge');
    const cardNumEl = document.getElementById('passportCardNum');
    const levelLblEl = document.getElementById('passportLevelLabel');
    const bikeEl = document.getElementById('passportBike');
    const ridesEl = document.getElementById('passportRides');
    const setupEl = document.getElementById('passportSetup');
    const medalsEl = document.getElementById('passportMedalsRow');
    const avatarEl = document.getElementById('passportAvatar');

    if (card) card.className = 'passport-card';

    if (!isMemberLogged()) {
      nameEl.textContent = getActiveDisplayName();
      badgeEl.className = 'badge badge-cyan';
      badgeEl.textContent = 'OSPITE';
      cardNumEl.textContent = 'NON TESSERATO';
      levelLblEl.textContent = 'Ospite';
      bikeEl.textContent = 'Accedi con profilo Rider per collegare la moto';
      ridesEl.textContent = '0';
      setupEl.textContent = '—';
      medalsEl.innerHTML = '';
      avatarEl.src = 'logo-fgb.png';
    } else {
      const lvl = getLevelConfig(currentRider.grado);
      nameEl.textContent = currentRider.nome;
      cardNumEl.textContent = currentRider.tessera || 'FGB-MEMBER';
      levelLblEl.textContent = `${lvl.nome} · ${currentRider.ruolo || 'Rider'}`;
      bikeEl.textContent = currentRider.moto || '—';
      ridesEl.textContent = String(currentRider.uscite || 0);
      setupEl.textContent = currentRider.setup || 'Configurazione stradale';
      avatarEl.src = currentRider.fotoUrl || 'logo-fgb.png';

      if (currentRider.grado === 'fuorigiri') {
        card?.classList.add('level-fuorigiri');
        badgeEl.className = 'badge badge-red-gold';
        badgeEl.textContent = 'FUORIGIRI';
      } else {
        card?.classList.add('level-vip');
        badgeEl.className = 'badge badge-yellow';
        badgeEl.textContent = lvl.nome.toUpperCase();
      }

      medalsEl.innerHTML = (currentRider.medaglie || [])
        .map((m) => `<span class="badge ${currentRider.grado === 'fuorigiri' ? 'badge-red-gold' : 'badge-yellow'}">★ ${escapeHtml(m)}</span>`)
        .join('');
    }

    // Popola tendina partner per verifica automatica vantaggio
    const sel = document.getElementById('partnerAdvantageSelect');
    if (sel) {
      const prevVal = sel.value;
      const partners = appState.partner || [];
      sel.innerHTML =
        '<option value="">-- Seleziona il negozio Partner --</option>' +
        partners.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nome)} (${escapeHtml(p.categoria)})</option>`).join('');
      if (prevVal) sel.value = prevVal;
      updatePartnerAdvantagePreview();
    }

    renderPreRideChecklist();
    loadPersonalBikeForm();
  }

  function updatePartnerAdvantagePreview() {
    const sel = document.getElementById('partnerAdvantageSelect');
    const out = document.getElementById('partnerAdvantageResult');
    if (!sel || !out) return;

    const partnerId = sel.value;
    if (!partnerId) {
      out.innerHTML = 'Seleziona un negozio partner per generare automaticamente il pass del tuo livello.';
      return;
    }

    const partner = (appState.partner || []).find((p) => p.id === partnerId);
    if (!partner) return;

    if (!isMemberLogged()) {
      out.innerHTML = `
        <strong style="color:var(--cyan);">Stato Ospite (${escapeHtml(getActiveDisplayName())}):</strong>
        Le convenzioni presso <strong>${escapeHtml(partner.nome)}</strong> sono riservate ai Rider tesserati <strong>VIP</strong> e <strong>FUORIGIRI</strong>.
      `;
      return;
    }

    const lvl = getLevelConfig(currentRider.grado);
    const benefitText = partner.vantaggiLivelli?.[currentRider.grado];

    if (benefitText) {
      const color = currentRider.grado === 'fuorigiri' ? 'var(--gold)' : '#ffe885';
      out.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <strong style="color:${color};">PASS VALIDO · ${escapeHtml(currentRider.nome)} (${escapeHtml(currentRider.tessera)})</strong>
          <span class="badge ${currentRider.grado === 'fuorigiri' ? 'badge-red-gold' : 'badge-yellow'}">LIVELLO ${escapeHtml(lvl.nome)}</span>
        </div>
        <div><strong>${escapeHtml(partner.nome)}:</strong> ${escapeHtml(benefitText)}</div>
      `;
    } else {
      out.innerHTML = `
        <strong style="color:var(--text-secondary);">Nessuna convenzione attiva per il livello ${escapeHtml(lvl.nome)} presso ${escapeHtml(partner.nome)}.</strong>
      `;
    }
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
      if (saved.model) document.getElementById('myBikeModelInput').value = saved.model;
      if (saved.tires) document.getElementById('myBikeTiresInput').value = saved.tires;
      if (saved.km) document.getElementById('myBikeKmInput').value = saved.km;
      if (saved.serviceKm) document.getElementById('myBikeServiceKmInput').value = saved.serviceKm;
      if (saved.insurance) document.getElementById('myBikeInsuranceInput').value = saved.insurance;
      if (saved.revision) document.getElementById('myBikeRevisionInput').value = saved.revision;
      if (saved.notes) document.getElementById('myBikeNotesInput').value = saved.notes;
    } catch {
      // Ignora errori storage
    }
  }

  function renderHandbookSection() {
    const rosterGrid = document.getElementById('membersRosterGrid');
    if (rosterGrid) {
      const members = (appState.membri || []).filter((m) => m.approvato !== false);
      rosterGrid.innerHTML = members
        .map((m) => {
          const isFg = m.grado === 'fuorigiri';
          const lvl = getLevelConfig(m.grado);
          return `
            <div class="card" style="${isFg ? 'border-color:rgba(255,208,0,0.45);' : ''}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <img src="${escapeHtml(m.fotoUrl || 'logo-fgb.png')}" alt="${escapeHtml(m.nome)}" class="brand-logo" />
                  <div>
                    <strong>${escapeHtml(m.nome)}</strong>
                    <div class="card-meta" style="margin:0;">${escapeHtml(m.tessera || 'FGB')} · ${escapeHtml(m.ruolo || 'Rider')}</div>
                  </div>
                </div>
                <span class="badge ${isFg ? 'badge-red-gold' : 'badge-yellow'}">${escapeHtml(lvl.nome)}</span>
              </div>
              <div style="font-size:0.86rem;font-weight:700;">Moto: ${escapeHtml(m.moto || '—')}</div>
              <div class="card-meta" style="margin:4px 0 0;">${escapeHtml(m.setup || '')}</div>
            </div>
          `;
        })
        .join('');
    }

    const regGrid = document.getElementById('regolamentoGrid');
    if (regGrid) {
      regGrid.innerHTML = (appState.regolamento || [])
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
      sigGrid.innerHTML = (appState.segnaliGruppo || [])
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
  }

  function populateRiderLoginDropdown() {
    const sel = document.getElementById('riderSelectDropdown');
    if (!sel) return;
    const members = (appState.membri || []).filter((m) => m.approvato !== false);
    sel.innerHTML = members
      .map((m) => {
        const lvl = getLevelConfig(m.grado);
        return `<option value="${escapeHtml(m.id)}" ${currentRider && currentRider.id === m.id ? 'selected' : ''}>
          ${escapeHtml(m.nome)} (${escapeHtml(m.tessera || 'FGB')} · ${escapeHtml(lvl.nome)})
        </option>`;
      })
      .join('');
    const nickInput = document.getElementById('guestNicknameInput');
    if (nickInput && guestNickname) nickInput.value = guestNickname;
  }

  /* ==========================================================================
     AZIONI INTERATTIVE
     ========================================================================== */
  function requireMemberAction(actionLabel) {
    if (isMemberLogged()) return true;
    showToast(`Accesso riservato ai Rider VIP / FUORIGIRI per ${actionLabel}.`);
    openModal('loginModal');
    return false;
  }

  async function handleVoteMeta(metaId) {
    if (!requireMemberAction('votare la meta')) return;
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
    showToast(`Voto registrato per ${riderName}!`);
    await pushActionToCloud('vote_meta', { metaId, rider: riderName });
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
      showToast(`Presenza rimossa.`);
    }
    appState.settimana.presenze[dayKey] = list;
    renderAll();
    await pushActionToCloud('toggle_presence', { day: dayKey, rider: currentRider.nome });
  }

  async function handleLikeProposta(propId) {
    if (!requireMemberAction('appoggiare una meta')) return;
    const item = (appState.settimana?.proposteGiri || []).find((p) => p.id === propId);
    if (!item) return;
    if (!Array.isArray(item.voti)) item.voti = [];
    const idx = item.voti.indexOf(currentRider.nome);
    if (idx === -1) item.voti.push(currentRider.nome);
    else item.voti.splice(idx, 1);

    renderWeekSection();
    await pushActionToCloud('like_proposta', { propostaId: propId, rider: currentRider.nome });
  }

  function openEventDetail(eventId) {
    const ev = (appState.eventiPassati || []).find((e) => e.id === eventId);
    if (!ev) return;
    const photos = Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length ? ev.galleriaFoto : [ev.fotoUrl || 'logo-fgb.png'];
    const body = document.getElementById('eventDetailBody');
    if (!body) return;

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
        <span class="badge badge-yellow">ALBO D’ORO · ${escapeHtml(ev.data)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-close-modal="eventDetailModal">Chiudi</button>
      </div>
      <h3 style="font-family:var(--font-display);font-size:1.15rem;font-weight:900;margin-bottom:4px;">${escapeHtml(ev.titolo)}</h3>
      <div class="card-meta">${escapeHtml(ev.luogo || '')} · ${escapeHtml(ev.partecipanti || '')}</div>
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

  function openNewsDetail(newsId) {
    const item = (appState.paddockNews || []).find((n) => n.id === newsId);
    if (!item) return;
    const body = document.getElementById('newsDetailBody');
    if (!body) return;

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
        <span class="badge badge-cyan">${escapeHtml(item.categoria)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-close-modal="newsDetailModal">Chiudi</button>
      </div>
      <h3 style="font-size:1.18rem;font-weight:900;margin-bottom:6px;">${escapeHtml(item.titolo)}</h3>
      <div class="card-meta">${escapeHtml(item.data)} · Fonte: ${escapeHtml(item.fonteNome || 'Motorsport')}</div>
      <p style="font-size:0.94rem;color:var(--text-primary);margin:14px 0 18px;line-height:1.6;">
        ${escapeHtml(item.contenutoCompleto || item.riassunto)}
      </p>
      ${
        item.fonteUrl
          ? `<a href="${escapeHtml(item.fonteUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Apri Articolo Originale</a>`
          : ''
      }
    `;
    openModal('newsDetailModal');
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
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
     PARTICELLE TELEMETRIA SFONDO
     ========================================================================== */
  function initTelemetryParticles() {
    const canvas = document.getElementById('fxCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const dots = Array.from({ length: 26 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.15 - Math.random() * 0.3,
      r: 1 + Math.random() * 1.5
    }));

    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function frame() {
      ctx.clearRect(0, 0, w, h);
      const isRed = document.body.classList.contains('fuorigiri-mode');
      ctx.fillStyle = isRed ? 'rgba(255, 208, 0, 0.35)' : 'rgba(0, 240, 255, 0.3)';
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
     BINDING EVENTI
     ========================================================================== */
  function bindEvents() {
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

      const newsBtn = e.target.closest('[data-open-news]');
      if (newsBtn) {
        openNewsDetail(newsBtn.dataset.openNews);
        return;
      }

      const checkPartnerBtn = e.target.closest('[data-check-partner-pass]');
      if (checkPartnerBtn) {
        switchView('garage');
        const sel = document.getElementById('partnerAdvantageSelect');
        if (sel) {
          sel.value = checkPartnerBtn.dataset.checkPartnerPass;
          updatePartnerAdvantagePreview();
        }
        return;
      }

      const mktFilterBtn = e.target.closest('[data-mkt-cat]');
      if (mktFilterBtn) {
        selectedMercatinoCat = mktFilterBtn.dataset.mktCat;
        document.querySelectorAll('[data-mkt-cat]').forEach((b) => b.classList.remove('active'));
        mktFilterBtn.classList.add('active');
        renderPartnersAndMarket();
        return;
      }

      const lbEl = e.target.closest('[data-lightbox]');
      if (lbEl) {
        openLightbox(lbEl.dataset.lightbox, lbEl.dataset.caption || '');
        return;
      }
    });

    // Riduci / Espandi HUD contagiri fisso
    document.getElementById('toggleHudMinimizeBtn')?.addEventListener('click', (e) => {
      const dock = document.getElementById('fixedHudDock');
      const minimized = dock.classList.toggle('minimized');
      document.body.classList.toggle('hud-minimized', minimized);
      e.target.textContent = minimized ? 'Apri Contagiri' : 'Riduci HUD';
    });

    // Chiudi avviso automatico fotografi
    document.getElementById('dismissPhotoAlertBtn')?.addEventListener('click', () => {
      if (!autoAddedPhotoSpotNotice) return;
      let dismissed = [];
      try {
        dismissed = JSON.parse(localStorage.getItem(STORAGE_KEYS.DISMISSED_ALERTS) || '[]');
      } catch {
        dismissed = [];
      }
      if (!dismissed.includes(autoAddedPhotoSpotNotice.id)) {
        dismissed.push(autoAddedPhotoSpotNotice.id);
        localStorage.setItem(STORAGE_KEYS.DISMISSED_ALERTS, JSON.stringify(dismissed));
      }
      document.getElementById('autoPhotographerHomeAlert').style.display = 'none';
    });

    // Login rider tesserato
    document.getElementById('confirmRiderLoginBtn')?.addEventListener('click', () => {
      const sel = document.getElementById('riderSelectDropdown');
      const member = (appState.membri || []).find((m) => m.id === sel?.value);
      if (member) {
        setRiderSession(member);
        closeModal('loginModal');
        showToast(`Benvenuto in sella, ${member.nome}!`);
      }
    });

    // Nickname Ospite
    document.getElementById('saveGuestNicknameBtn')?.addEventListener('click', () => {
      const nick = document.getElementById('guestNicknameInput').value.trim();
      guestNickname = nick;
      localStorage.setItem(STORAGE_KEYS.GUEST_NICK, nick);
      setRiderSession(null);
      closeModal('loginModal');
      showToast(nick ? `Ciao ${nick}, profilo Ospite personalizzato!` : 'Modalità Ospite attivata.');
    });

    // Richiesta tessera
    document.getElementById('requestAccountForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const reqObj = {
        id: 'req-' + Date.now(),
        nome: document.getElementById('reqNameInput').value.trim(),
        moto: document.getElementById('reqBikeInput').value.trim(),
        telefono: document.getElementById('reqPhoneInput').value.trim(),
        note: document.getElementById('reqNoteInput').value.trim(),
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.richiesteAccount)) appState.richiesteAccount = [];
      appState.richiesteAccount.push(reqObj);
      e.target.reset();
      closeModal('loginModal');
      showToast('Richiesta inviata alla Direzione Gara!');
      await pushActionToCloud('request_account', reqObj);
    });

    // Apertura modale sponsorizzazione
    ['openSponsorModalBtn', 'openSponsorModalBtn2', 'openSponsorModalBtn3'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => openModal('sponsorModal'));
    });

    document.getElementById('sponsorRequestForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const via = e.submitter?.dataset.sendVia || 'whatsapp';
      const company = document.getElementById('spCompanyInput').value.trim();
      const sector = document.getElementById('spSectorInput').value.trim();
      const contact = document.getElementById('spContactInput').value.trim();
      const city = document.getElementById('spCityInput').value.trim();
      const offer = document.getElementById('spOfferInput').value.trim();

      const textBody = `Richiesta Partnership Fuori Giri Bikers%0A- Azienda: ${encodeURIComponent(company)}%0A- Settore: ${encodeURIComponent(sector)}%0A- Referente: ${encodeURIComponent(contact)}%0A- Città: ${encodeURIComponent(city)}%0A- Proposta: ${encodeURIComponent(offer)}`;

      if (via === 'email') {
        const email = appState.club?.sponsorEmail || 'fuorigiribikers@gmail.com';
        window.location.href = `mailto:${email}?subject=${encodeURIComponent('Richiesta Sponsorizzazione FGB - ' + company)}&body=${textBody}`;
      } else {
        const wa = appState.club?.whatsappNumber || '393518114084';
        window.open(`https://wa.me/${wa}?text=${textBody}`, '_blank', 'noopener,noreferrer');
      }
      closeModal('sponsorModal');
    });

    // Chat bacheca
    document.getElementById('clubChatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('clubChatInput');
      const testo = input.value.trim();
      if (!testo) return;
      const now = new Date();
      const orario = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const msgObj = {
        id: 'msg-' + Date.now(),
        autore: getActiveDisplayName(),
        grado: isMemberLogged() ? currentRider.grado : 'ospite',
        testo,
        orario
      };
      if (!Array.isArray(appState.bachecaChat)) appState.bachecaChat = [];
      appState.bachecaChat.push(msgObj);
      if (appState.bachecaChat.length > 40) appState.bachecaChat.shift();
      input.value = '';
      renderClubChat();
      await pushActionToCloud('chat_message', msgObj);
    });

    // Proposta giro
    document.getElementById('propostaGiroForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('suggerire una meta')) return;
      const prop = {
        id: 'prop-' + Date.now(),
        autore: currentRider.nome,
        titolo: document.getElementById('propTitoloInput').value.trim(),
        descrizione: document.getElementById('propDescInput').value.trim(),
        voti: [currentRider.nome],
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.settimana.proposteGiri)) appState.settimana.proposteGiri = [];
      appState.settimana.proposteGiri.unshift(prop);
      e.target.reset();
      renderWeekSection();
      showToast('Suggerimento pubblicato!');
      await pushActionToCloud('add_proposta', prop);
    });

    // Upload Gallery
    document.getElementById('openUploadPhotoBtn')?.addEventListener('click', () => {
      if (!requireMemberAction('inviare una foto')) return;
      document.getElementById('uploadPhotoForm').style.display = 'block';
    });
    document.getElementById('cancelUploadPhotoBtn')?.addEventListener('click', () => {
      document.getElementById('uploadPhotoForm').style.display = 'none';
    });
    document.getElementById('uploadPhotoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('inviare una foto')) return;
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
      showToast('Foto inviata in approvazione Direzione Gara!');
      await pushActionToCloud('upload_gallery', photoObj);
    });

    // Mercatino
    document.getElementById('openNewListingBtn')?.addEventListener('click', () => {
      if (!requireMemberAction('pubblicare un annuncio')) return;
      document.getElementById('newListingForm').style.display = 'block';
    });
    document.getElementById('cancelNewListingBtn')?.addEventListener('click', () => {
      document.getElementById('newListingForm').style.display = 'none';
    });
    document.getElementById('newListingForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!requireMemberAction('pubblicare un annuncio')) return;
      const file = document.getElementById('mktPhotoInput').files[0];
      const fotoUrl = await readImageAsDataUrl(file, 900);

      const adObj = {
        id: 'mkt-' + Date.now(),
        titolo: document.getElementById('mktTitleInput').value.trim(),
        prezzo: document.getElementById('mktPriceInput').value.trim(),
        categoria: document.getElementById('mktCatInput').value,
        condizioni: document.getElementById('mktCondInput').value.trim(),
        descrizione: document.getElementById('mktDescInput').value.trim(),
        venditore: currentRider.nome,
        whatsapp: currentRider.telefono || appState.club?.whatsappNumber || '393518114084',
        fotoUrl,
        approvato: false,
        createdAt: new Date().toISOString()
      };
      if (!Array.isArray(appState.mercatino)) appState.mercatino = [];
      appState.mercatino.unshift(adObj);
      e.target.reset();
      e.target.style.display = 'none';
      showToast('Annuncio inviato ad Admin per approvazione!');
      await pushActionToCloud('add_mercatino', adObj);
    });

    // Selettore negozio nel Passaporto
    document.getElementById('partnerAdvantageSelect')?.addEventListener('change', updatePartnerAdvantagePreview);

    document.getElementById('copyPassportBtn')?.addEventListener('click', () => {
      const text = isMemberLogged()
        ? `FUORI GIRI BIKERS · Tessera ${currentRider.tessera} · ${currentRider.nome} (${getLevelConfig(currentRider.grado).nome}) · Moto: ${currentRider.moto}`
        : `Fuori Giri Bikers · ${getActiveDisplayName()} (Ospite)`;
      navigator.clipboard?.writeText(text);
      showToast('Dati tessera copiati!');
    });

    document.getElementById('toggleFuorigiriBtn')?.addEventListener('click', () => {
      const card = document.getElementById('passportCard');
      card?.classList.toggle('level-fuorigiri');
      showToast('Anteprima livrea FUORIGIRI Rosso/Oro attivata!');
    });

    // Box privato
    document.getElementById('personalBikeForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {
        model: document.getElementById('myBikeModelInput').value.trim(),
        tires: document.getElementById('myBikeTiresInput').value.trim(),
        km: document.getElementById('myBikeKmInput').value.trim(),
        serviceKm: document.getElementById('myBikeServiceKmInput').value.trim(),
        insurance: document.getElementById('myBikeInsuranceInput').value,
        revision: document.getElementById('myBikeRevisionInput').value,
        notes: document.getElementById('myBikeNotesInput').value.trim()
      };
      localStorage.setItem(STORAGE_KEYS.MY_BIKE, JSON.stringify(data));
      checkBikeExpiryAlert();
      showToast('Dati moto e scadenze salvati nel tuo Box!');
    });

    document.getElementById('preRideChecklist')?.addEventListener('change', (e) => {
      if (e.target.matches('input[type="checkbox"]')) {
        const boxes = Array.from(document.querySelectorAll('#preRideChecklist input[type="checkbox"]'));
        const checkedIdx = boxes.map((b, i) => (b.checked ? i : null)).filter((v) => v !== null);
        localStorage.setItem(STORAGE_KEYS.CHECKLIST, JSON.stringify(checkedIdx));
        renderPreRideChecklist();
      }
    });

    document.getElementById('resetChecklistBtn')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEYS.CHECKLIST);
      renderPreRideChecklist();
    });

    // FAB & SOS
    document.getElementById('fabToggleBtn')?.addEventListener('click', () => {
      document.getElementById('fabMenu')?.classList.toggle('open');
    });

    document.getElementById('fabSharePosBtn')?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('GPS non disponibile su questo browser.');
        return;
      }
      showToast('Rilevamento posizione GPS...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const maps = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`;
          const msg = encodeURIComponent(`Ciao ragazzi, sono ${getActiveDisplayName()} (FGB)! Ecco la mia posizione GPS: ${maps}`);
          window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
        },
        () => showToast('Attiva i permessi GPS per inviare la posizione.')
      );
    });

    document.getElementById('fabSosBtn')?.addEventListener('click', () => {
      const clubWa = appState.club?.whatsappNumber || '393518114084';
      const who = isMemberLogged() ? `${currentRider.nome} (${currentRider.moto})` : getActiveDisplayName();
      const msg = encodeURIComponent(`SOS STRADA FUORI GIRI BIKERS · ${who} richiede supporto immediato!`);
      window.open(`https://wa.me/${clubWa}?text=${msg}`, '_blank', 'noopener,noreferrer');
    });

    // Lightbox chiusura
    document.getElementById('closeLightboxBtn')?.addEventListener('click', () => {
      document.getElementById('lightboxModal')?.classList.remove('open');
    });
    document.getElementById('lightboxModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'lightboxModal') e.target.classList.remove('open');
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => null);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadLocalState();
    loadRiderSession();
    reconcilePhotographersWithPoll();

    const savedMap = localStorage.getItem(STORAGE_KEYS.MAP) || 'road';
    setEngineMap(savedMap);

    buildSemiTach();
    bindEvents();
    renderAll();
    initTelemetryParticles();
    registerServiceWorker();
    runStartupGaugeSweep();
    fetchCloudState();
  });
})();
