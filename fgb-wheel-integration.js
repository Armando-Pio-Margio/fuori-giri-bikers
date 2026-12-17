/* ============================================================
 * FGB · INTEGRAZIONE RUOTA, PREORDINI 2027 & CONTROLLO ADMIN
 * File autonomo collegato a index.html, admin.html e firebase-sync.js
 * Gerarchia invariabile: Ospite -> Membro -> VIP (50%) -> Fuorigiri (100%)
 * AGGIUNTA SICURA: legge la sessione reale fgb_rider_session_v2
 * e include un modale autonomo "Completa Profilo" senza toccare app.js.
 * ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY_USERS = 'fgb_2027_preorder_users';
  const STORAGE_KEY_CFG   = 'fgb_2027_preorder_config';
  const STORAGE_KEY_LOGS  = 'fgb_2027_wheel_logs';

  const DEFAULT_CFG = {
    promo_caparra_deadline: '2026-12-19T23:59',
    price_published_at: null,
    final_hoodie_price: null,
    max_founder_slots: 15
  };


  /* ============================================================
   * BRIDGE FIRESTORE v11 (stesso database reale di firebase-sync.js)
   * Risolve il bug per cui window.firebase.database era undefined
   * e Admin/Membri non si parlavano mai davvero.
   * ============================================================ */
  let _fsReadyPromise = null;
  let _fsMod = null;
  let _fsDb = null;

  async function ensureFirestore() {
    if (_fsDb && _fsMod) return { db: _fsDb, mod: _fsMod };
    if (_fsReadyPromise) return _fsReadyPromise;
    _fsReadyPromise = (async () => {
      try {
        const cfg = (window.FGB_CONFIG && (window.FGB_CONFIG.firebaseConfig || window.FGB_CONFIG.firebase)) || null;
        if (!cfg || !cfg.projectId) return null;
        const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
        const fsMod  = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js');
        const app = appMod.getApps && appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(cfg);
        _fsDb = fsMod.getFirestore(app);
        _fsMod = fsMod;
        return { db: _fsDb, mod: _fsMod };
      } catch (e) {
        console.warn('[FGBWheel] Firestore non disponibile:', e);
        return null;
      }
    })();
    return _fsReadyPromise;
  }

  async function fsSaveUser(uid, data) {
    const fs = await ensureFirestore();
    if (!fs) return;
    try {
      const ref = fs.mod.doc(fs.db, 'fgb_2027_users', String(uid));
      await fs.mod.setDoc(ref, data, { merge: true });
    } catch (e) {
      console.warn('[FGBWheel] fsSaveUser error:', e);
    }
  }

  async function fsSaveCfg(cfg) {
    const fs = await ensureFirestore();
    if (!fs) return;
    try {
      const ref = fs.mod.doc(fs.db, 'fgb_2027_config', 'main');
      await fs.mod.setDoc(ref, cfg, { merge: true });
    } catch (e) {}
  }

  async function fsSyncAllFromCloud() {
    const fs = await ensureFirestore();
    if (!fs) return;
    try {
      // Carica tutti gli utenti della ruota da Firestore
      const colRef = fs.mod.collection(fs.db, 'fgb_2027_users');
      const snap = await fs.mod.getDocs(colRef);
      const localUsers = getUsers();
      snap.forEach(docSnap => {
        const d = docSnap.data();
        if (d && d.uid) localUsers[d.uid] = Object.assign({}, localUsers[d.uid] || {}, d);
      });
      saveUsers(localUsers);

      // Ascolta aggiornamenti in tempo reale (Admin <-> Membri istantaneo!)
      fs.mod.onSnapshot(colRef, (snapshot) => {
        const curUsers = getUsers();
        let changed = false;
        snapshot.docChanges().forEach(ch => {
          const d = ch.doc.data();
          if (ch.type === 'removed') {
            if (curUsers[ch.doc.id]) { delete curUsers[ch.doc.id]; changed = true; }
          } else if (d && d.uid) {
            curUsers[d.uid] = Object.assign({}, curUsers[d.uid] || {}, d);
            changed = true;
          }
        });
        if (changed) {
          saveUsers(curUsers);
          if (typeof syncWheelFromCurrentUser === 'function') syncWheelFromCurrentUser();
        }
      }, () => {});
    } catch (e) {
      console.warn('[FGBWheel] fsSyncAllFromCloud error:', e);
    }
  }

  // Avvia subito la sincronizzazione Firestore all'apertura della pagina
  setTimeout(() => { fsSyncAllFromCloud(); }, 400);

  function getRiderSessionKey() {
    const prefix = (window.FGB_CONFIG && window.FGB_CONFIG.envPrefix) || '';
    return `${prefix}fgb_rider_session_v2`;
  }

  function getRealSession() {
    try {
      const raw = localStorage.getItem(getRiderSessionKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.member && parsed.member.username) {
          return parsed;
        }
      }
    } catch (e) {}
    return null;
  }

  function getActiveMember() {
    const sess = getRealSession();
    if (sess && sess.member) return sess.member;
    try {
      return window.currentUser || JSON.parse(localStorage.getItem('fgb_user') || 'null');
    } catch (e) { return null; }
  }

  function resolveMemberLevel(member) {
    if (!member) return 'ospite';
    // Rispetta la stessa logica di app.js
    if (member.approved === false) return 'ospite';
    const raw = String(member.livello || member.level || 'ospite').trim().toUpperCase();
    if (raw === 'FUORIGIRI' && member.fuorigiriExpiresAt) {
      const exp = typeof member.fuorigiriExpiresAt === 'number'
        ? member.fuorigiriExpiresAt
        : Date.parse(member.fuorigiriExpiresAt);
      if (!Number.isNaN(exp) && Date.now() > exp) {
        return (member.hasOfficialJersey || member.previousLevel === 'VIP') ? 'vip' : 'membro';
      }
    }
    if (raw === 'FUORIGIRI') return 'fuorigiri';
    if (raw === 'VIP') return 'vip';
    if (raw === 'MEMBRO') return 'membro';
    if (raw === 'OSPITE' && member.approved) return 'membro';
    return 'ospite';
  }

  function getCfg() {
    try {
      return Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(STORAGE_KEY_CFG) || '{}'));
    } catch (e) { return Object.assign({}, DEFAULT_CFG); }
  }
  function saveCfg(cfg) {
    localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(cfg));
    try {
      if (window.firebase && window.firebase.database) {
        fsSaveCfg(cfg);
      }
    } catch (e) {}
  }

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_USERS) || '{}');
    } catch (e) { return {}; }
  }
  function saveUsers(users) {
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  }

  function getEffectiveLevel(u) {
    const now = Date.now();
    if (u && u.temp_tier && u.scadenza_temp_tier && now < u.scadenza_temp_tier) {
      return { level: u.temp_tier, isTemporary: true };
    }
    return { level: (u && u.base_tier) || 'ospite', isTemporary: false };
  }

  function openProfileModal() {
    let modal = document.getElementById('fgbProfileCompleteModal');
    const cur = getActiveMember() || {};
    const users = getUsers();
    const uid = (cur.uid || cur.username || cur.id || 'guest');
    const rec = users[uid] || {};

    const curEmail = cur.email || rec.email || '';
    const curTel   = cur.telefono || cur.phone || cur.tel || rec.telefono || '';
    const curMoto  = cur.moto || rec.moto || '';

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'fgbProfileCompleteModal';
      modal.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:99999',
        'background:rgba(0,0,0,0.78)', 'backdrop-filter:blur(6px)',
        'display:flex', 'align-items:center', 'justify-content:center',
        'padding:16px', 'font-family:inherit'
      ].join(';');

      modal.innerHTML = `
        <div style="width:100%;max-width:420px;background:#141418;color:#fff;border:1px solid rgba(255,59,0,0.45);border-radius:18px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,0.65);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;font-size:1.15rem;color:#ff3b00;">🏍️ Completa il tuo Profilo</h3>
            <button type="button" id="fgbProfClose" style="background:none;border:none;color:#aaa;font-size:1.5rem;line-height:1;cursor:pointer;">&times;</button>
          </div>
          <p style="margin:0 0 14px;font-size:0.88rem;color:#ccc;">
            Inserisci Email, Telefono e Moto per sbloccare la Ruota e tenere il profilo completo.
          </p>
          <form id="fgbProfileCompleteForm" style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label style="display:block;font-size:0.8rem;color:#bbb;margin-bottom:4px;">Email</label>
              <input id="fgbProfEmail" type="email" required placeholder="es. rider@email.com"
                style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #333;background:#0d0d10;color:#fff;font-size:0.95rem;" />
            </div>
            <div>
              <label style="display:block;font-size:0.8rem;color:#bbb;margin-bottom:4px;">Telefono / WhatsApp</label>
              <input id="fgbProfTel" type="tel" required placeholder="es. 333 1234567"
                style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #333;background:#0d0d10;color:#fff;font-size:0.95rem;" />
            </div>
            <div>
              <label style="display:block;font-size:0.8rem;color:#bbb;margin-bottom:4px;">Moto</label>
              <input id="fgbProfMoto" type="text" required placeholder="es. Kawasaki Z800e"
                style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #333;background:#0d0d10;color:#fff;font-size:0.95rem;" />
            </div>
            <div id="fgbProfMsg" style="font-size:0.85rem;min-height:18px;color:#4ade80;"></div>
            <div style="display:flex;gap:10px;margin-top:4px;">
              <button type="submit" style="flex:1;padding:11px 14px;border:none;border-radius:10px;background:#ff3b00;color:#fff;font-weight:700;cursor:pointer;font-size:0.95rem;">
                Salva Profilo
              </button>
              <button type="button" id="fgbProfCancel" style="padding:11px 14px;border:1px solid #333;border-radius:10px;background:transparent;color:#ccc;cursor:pointer;">
                Annulla
              </button>
            </div>
          </form>
        </div>
      `;

      document.body.appendChild(modal);

      const close = () => { modal.style.display = 'none'; };
      modal.querySelector('#fgbProfClose').onclick = close;
      modal.querySelector('#fgbProfCancel').onclick = close;
      modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

      modal.querySelector('#fgbProfileCompleteForm').onsubmit = async (e) => {
        e.preventDefault();
        const email = modal.querySelector('#fgbProfEmail').value.trim();
        const telefono = modal.querySelector('#fgbProfTel').value.trim();
        const moto = modal.querySelector('#fgbProfMoto').value.trim();
        const msgEl = modal.querySelector('#fgbProfMsg');

        if (!email || !telefono || !moto) {
          msgEl.style.color = '#f87171';
          msgEl.textContent = 'Compila tutti i campi.';
          return;
        }

        // Aggiorna la sessione reale fgb_rider_session_v2 senza toccare il resto
        const key = getRiderSessionKey();
        const sess = getRealSession();
        if (sess && sess.member) {
          sess.member = Object.assign({}, sess.member, { email, telefono, moto });
          try { localStorage.setItem(key, JSON.stringify(sess)); } catch (err) {}
        } else {
          try {
            const fallback = Object.assign({}, getActiveMember() || {}, { email, telefono, moto });
            localStorage.setItem('fgb_user', JSON.stringify(fallback));
          } catch (err) {}
        }

        // Aggiorna anche il record della ruota/preordine
        const latestUsers = getUsers();
        const active = getActiveMember() || {};
        const targetUid = (active.uid || active.username || active.id || 'guest');
        latestUsers[targetUid] = Object.assign({}, latestUsers[targetUid] || {}, {
          uid: targetUid,
          nickname: active.username || active.nome || 'pilota',
          base_tier: resolveMemberLevel(active),
          email,
          telefono,
          moto
        });
        saveUsers(latestUsers);

        // Salva sempre su Firestore reale (fgb_2027_users) così Admin e Membri vedono subito tutto
        try {
          fsSaveUser(targetUid, latestUsers[targetUid]);
        } catch (err) {}

        msgEl.style.color = '#4ade80';
        msgEl.textContent = '✅ Profilo salvato! Ruota aggiornata.';
        const lockNow = document.getElementById('fgbWheelLock');
        if (lockNow) { lockNow.hidden = true; lockNow.style.display = 'none'; }
        syncWheelFromCurrentUser();
        setTimeout(() => { modal.style.display = 'none'; }, 500);
      };
    }

    modal.querySelector('#fgbProfEmail').value = curEmail;
    modal.querySelector('#fgbProfTel').value = curTel;
    modal.querySelector('#fgbProfMoto').value = curMoto;
    modal.querySelector('#fgbProfMsg').textContent = '';
    modal.style.display = 'flex';
  }

  // Esponi globalmente per poterlo aprire anche da altri pulsanti
  window.openFGBProfileModal = openProfileModal;

  function syncWheelFromCurrentUser() {
    if (!window.FGBWheel) return;
    const cur = getActiveMember();
    const uid = (cur && (cur.uid || cur.username || cur.id)) || 'guest';
    const liveLevel = resolveMemberLevel(cur);
    const liveShirt = Boolean(cur && (cur.haMaglia || cur.hasOfficialJersey));
    const users = getUsers();

    const rec = users[uid] || {
      uid,
      nickname: (cur && (cur.username || cur.nome)) || 'pilota',
      base_tier: liveLevel,
      punti_confermati: 0,
      punti_sospesi: 0,
      ha_maglia: liveShirt,
      stato_preordine: 'nessuno',
      boost_75_attivo: false,
      miglior_sconto_perc: 0,
      temp_tier: null,
      scadenza_temp_tier: null
    };

    // FIX: aggiorna sempre base_tier e nickname dalla sessione reale
    if (cur) {
      rec.base_tier = liveLevel;
      rec.nickname = cur.username || cur.nome || rec.nickname;
      if (liveShirt) rec.ha_maglia = true;
      users[uid] = rec;
      saveUsers(users);
    }

    const eff = getEffectiveLevel(rec);
    // VINCOLO OBBLIGATORIO: la ruota resta BLOCCATA col lucchetto finché non completi Email, Telefono e Moto
    const hasTel   = Boolean((cur && (cur.telefono || cur.phone || cur.tel)) || rec.telefono);
    const hasEmail = Boolean((cur && cur.email) || rec.email);
    const hasMoto  = Boolean((cur && cur.moto) || rec.moto);
    const isComplete = hasTel && hasEmail && hasMoto;

    const lockEl = document.getElementById('fgbWheelLock');
    if (lockEl) {
      lockEl.hidden = isComplete;
      lockEl.style.display = isComplete ? 'none' : 'flex';
    }

    window.FGBWheel.setUser({
      points: rec.punti_confermati || 0,
      level: eff.level,
      isTemporary: eff.isTemporary,
      profileComplete: isComplete,
      hasShirt: Boolean(rec.ha_maglia),
      hasDeposit: rec.stato_preordine === 'online_approvato' || rec.stato_preordine === 'combo_approvato' || rec.stato_preordine === 'a_mano_approvato',
      firstSpinBoost: Boolean(rec.boost_75_attivo)
    });

    // Velocizza la ruota (2.2s, 4 giri) e sblocca subito dopo il giro
    if (window.FGBWheel.config) {
      window.FGBWheel.config.spinDurationMs = 2200;
      window.FGBWheel.config.baseSpins = 4;
    }

    // Classifica basata sui PUNTI TOTALI GUADAGNATI (punti_classifica), che NON scendono quando giri la ruota
    const lb = Object.values(users)
      .map(u => {
        const ef = getEffectiveLevel(u);
        const total = Math.max(u.punti_classifica || 0, u.punti_confermati || 0);
        return { nickname: u.nickname || u.uid, level: ef.level, points: total };
      })
      .filter(x => x.points > 0)
      .sort((a, b) => b.points - a.points);
    window.FGBWheel.setLeaderboard(lb);

    window.FGBWheel.onResult = ({ slice, label, points }) => {
      const discountValue = slice.id === 'combo15' ? 15 : slice.id === 'disc10' ? 10 : slice.id === 'disc5' ? 5 : 0;
      const bonusWon = slice.id === 'pts100' ? 100 : slice.id === 'pts50' ? 50 : 0;
      const latestUsers = getUsers();
      const target = latestUsers[uid] || rec;

      const prevTotal = Math.max(target.punti_classifica || 0, target.punti_confermati || 0);
      target.punti_confermati = points; // saldo spendibile per altri giri
      target.punti_classifica = prevTotal + bonusWon; // punteggio classifica che non scende mai
      target.boost_75_attivo = false;
      target.miglior_sconto_perc = Math.max(target.miglior_sconto_perc || 0, discountValue);
      target.ultimo_premio_ruota = { id: slice.id, label, timestamp: Date.now() };
      latestUsers[uid] = target;
      saveUsers(latestUsers);

      // Aggiorna subito la classifica visiva senza aspettare
      try {
        const lbNow = Object.values(latestUsers)
          .map(u => {
            const ef = getEffectiveLevel(u);
            const total = Math.max(u.punti_classifica || 0, u.punti_confermati || 0);
            return { nickname: u.nickname || u.uid, level: ef.level, points: total };
          })
          .filter(x => x.points > 0)
          .sort((a, b) => b.points - a.points);
        window.FGBWheel.setLeaderboard(lbNow);
      } catch (e) {}

      // Log istantaneo in locale
      try {
        const logs = JSON.parse(localStorage.getItem(STORAGE_KEY_LOGS) || '[]');
        logs.unshift({ uid, nickname: target.nickname, sliceId: slice.id, label, pointsAfter: points, timestamp: Date.now() });
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 200)));
      } catch (e) {}

      // Salvataggio cloud NON bloccante (in background) così puoi rigirare subito
      try {
        if (window.firebase && window.firebase.database) {
          fsSaveUser(uid, target);
        }
      } catch (e) {}
    };

    window.FGBWheel.onRequestProfileComplete = openProfileModal;
  }

  /* ---- API ADMIN: Controllo Totale Soldi ---- */
  window.FGBPreorderAdmin = {
    getCfg,
    saveCfg,
    getUsers,
    saveUsers,

    approvaCaparraDigitale(uid, isCombo) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      const now = Date.now();
      const trentaGiorni = 30 * 24 * 60 * 60 * 1000;
      let tempTier = null;
      let puntiBonus = isCombo ? 350 : 250;

      if (isCombo) {
        tempTier = 'fuorigiri';
      } else {
        if (u.base_tier === 'ospite' || u.base_tier === 'membro') tempTier = 'vip';
        else if (u.base_tier === 'vip') tempTier = 'fuorigiri';
        else puntiBonus += 50;
      }
      if (!isCombo && u.ha_maglia) puntiBonus += 50;

      // SOVRASCRIVE i vantaggi della caparra (ZERO somma se clicchi per sbaglio due tasti!)
      u.stato_preordine = isCombo ? 'combo_approvato' : 'online_approvato';
      u.punti_confermati = puntiBonus;
      u.punti_classifica = puntiBonus;
      u.punti_sospesi = 0;
      u.boost_75_attivo = true;
      u.temp_tier = tempTier;
      u.scadenza_temp_tier = tempTier ? now + trentaGiorni : null;
      u.approvato_at = now;
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, u); } catch (e) {}
      return u;
    },

    approvaCaparraAMano(uid) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      // SOVRASCRIVE i vantaggi della caparra (ZERO somma se avevi cliccato Digitale/Combo per errore!)
      u.stato_preordine = 'a_mano_approvato';
      u.punti_confermati = 150;
      u.punti_classifica = 150;
      u.punti_sospesi = 0;
      u.boost_75_attivo = false;
      u.temp_tier = null;
      u.scadenza_temp_tier = null;
      u.approvato_at = Date.now();
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, u); } catch (e) {}
      return u;
    },

    resetUtente(uid) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      // Azzera completamente punti, status temporaneo, sconti e boost (mantiene solo profilo e livello base)
      u.stato_preordine = 'nessuno';
      u.punti_confermati = 0;
      u.punti_classifica = 0;
      u.punti_sospesi = 0;
      u.boost_75_attivo = false;
      u.miglior_sconto_perc = 0;
      u.temp_tier = null;
      u.scadenza_temp_tier = null;
      u.ultimo_premio_ruota = null;
      u.approvato_at = null;
      u.conferma_prezzo_at = null;
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, u); } catch (e) {}
      return u;
    },

    confermaPrezzoFinale(uid) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      const cfg = getCfg();
      const trentaGiorni = 30 * 24 * 60 * 60 * 1000;
      let newExpiry = u.scadenza_temp_tier || (Date.now() + trentaGiorni);
      if (cfg.price_published_at) {
        const diffHours = (Date.now() - cfg.price_published_at) / (1000 * 60 * 60);
        if (diffHours <= 24) newExpiry += trentaGiorni;
      }
      u.stato_preordine = 'prezzo_confermato';
      u.scadenza_temp_tier = u.temp_tier ? newExpiry : null;
      u.conferma_prezzo_at = Date.now();
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, u); } catch (e) {}
      return u;
    },

    revocaPreordine(uid) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      u.stato_preordine = 'revocato';
      u.temp_tier = null;
      u.scadenza_temp_tier = null;
      u.boost_75_attivo = false;
      u.miglior_sconto_perc = 0;
      u.punti_sospesi = 0;
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, u); } catch (e) {}
      return u;
    },

    pubblicaPrezzoDefinitivo(prezzoEuro) {
      const cfg = getCfg();
      cfg.final_hoodie_price = Number(prezzoEuro);
      cfg.price_published_at = Date.now();
      saveCfg(cfg);
      return cfg;
    },

    setDeadline(isoString) {
      const cfg = getCfg();
      cfg.promo_caparra_deadline = isoString;
      saveCfg(cfg);
      return cfg;
    },

    getLogs() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY_LOGS) || '[]');
      } catch (e) { return []; }
    },

    pulisciCaparreAManoScadute() {
      const users = getUsers();
      const now = Date.now();
      const setteGiorni = 7 * 24 * 60 * 60 * 1000;
      let changed = 0;
      Object.values(users).forEach(u => {
        if (u && u.stato_preordine === 'a_mano_in_attesa' && u.richiesta_at && (now - u.richiesta_at) > setteGiorni) {
          u.stato_preordine = 'scaduta';
          u.punti_sospesi = 0;
          changed++;
        }
      });
      if (changed > 0) saveUsers(users);
      return changed;
    },

    chiudiFinestraERevocaNonConfermati() {
      const users = getUsers();
      let revocati = 0;
      Object.keys(users).forEach(uid => {
        const u = users[uid];
        if (!u) return;
        if (u.stato_preordine !== 'prezzo_confermato' && u.stato_preordine !== 'nessuno') {
          u.stato_preordine = 'revocato';
          u.temp_tier = null;
          u.scadenza_temp_tier = null;
          u.boost_75_attivo = false;
          u.miglior_sconto_perc = 0;
          u.punti_sospesi = 0;
          revocati++;
        }
      });
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) window.firebase.database().ref('fgb_2027_users').set(users); } catch (e) {}
      return revocati;
    },

    registraRichiesta(uid, nickname, tipo) {
      const users = getUsers();
      const existing = users[uid] || {
        uid,
        nickname: nickname || uid,
        base_tier: 'ospite',
        punti_confermati: 0,
        punti_sospesi: 0,
        ha_maglia: false,
        boost_75_attivo: false,
        miglior_sconto_perc: 0,
        temp_tier: null,
        scadenza_temp_tier: null
      };
      existing.richiesta_at = Date.now();
      if (tipo === 'solo_interesse') {
        existing.stato_preordine = 'solo_interesse';
        existing.punti_sospesi = 40;
      } else if (tipo === 'a_mano') {
        existing.stato_preordine = 'a_mano_in_attesa';
        existing.punti_sospesi = 0;
      } else if (tipo === 'combo') {
        existing.stato_preordine = 'in_attesa_verifica_combo';
        existing.punti_sospesi = 0;
      } else {
        existing.stato_preordine = 'in_attesa_verifica';
        existing.punti_sospesi = 0;
      }
      users[uid] = existing;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) fsSaveUser(uid, existing); } catch (e) {}
      return existing;
    }
  };

  function startSync() {
    syncWheelFromCurrentUser();
    // Ri-sincronizza se il login/livello cambia asincronamente
    window.addEventListener('storage', syncWheelFromCurrentUser);
    setInterval(syncWheelFromCurrentUser, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(startSync, 300));
  } else {
    setTimeout(startSync, 300);
  }
})();
