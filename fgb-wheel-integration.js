/* ============================================================
 * FGB · INTEGRAZIONE RUOTA, PREORDINI 2027 & CONTROLLO ADMIN
 * File autonomo collegato a index.html, admin.html e firebase-sync.js
 * Gerarchia invariabile: Ospite -> Membro -> VIP (50%) -> Fuorigiri (100%)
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

  function getCfg() {
    try {
      return Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(STORAGE_KEY_CFG) || '{}'));
    } catch (e) { return Object.assign({}, DEFAULT_CFG); }
  }
  function saveCfg(cfg) {
    localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(cfg));
    try {
      if (window.firebase && window.firebase.database) {
        window.firebase.database().ref('fgb_2027_config').set(cfg);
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

  function syncWheelFromCurrentUser() {
    if (!window.FGBWheel) return;
    let cur = null;
    try {
      cur = window.currentUser || JSON.parse(localStorage.getItem('fgb_user') || 'null');
      if (!cur) {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.endsWith('fgb_rider_session_v2')) {
            const parsed = JSON.parse(localStorage.getItem(k) || 'null');
            if (parsed && parsed.member) { cur = parsed.member; break; }
          }
        }
      }
    } catch (e) {}

    const uid = (cur && (cur.uid || cur.username || cur.id)) || 'guest';
    const users = getUsers();
    const rec = users[uid] || {
      uid,
      nickname: (cur && (cur.username || cur.nome)) || 'pilota',
      base_tier: ((cur && (cur.livello || cur.level || cur.tier || cur.ruolo)) || 'ospite').toLowerCase(),
      punti_confermati: 0,
      punti_sospesi: 0,
      ha_maglia: Boolean(cur && cur.haMaglia),
      stato_preordine: 'nessuno',
      boost_75_attivo: false,
      miglior_sconto_perc: 0,
      temp_tier: null,
      scadenza_temp_tier: null
    };

    const eff = getEffectiveLevel(rec);
    const hasTel = Boolean(cur && (cur.telefono || cur.phone || cur.tel));
    const hasEmail = Boolean(cur && cur.email);
    const hasMoto = Boolean(cur && cur.moto);

    window.FGBWheel.setUser({
      points: rec.punti_confermati || 0,
      level: eff.level,
      isTemporary: eff.isTemporary,
      profileComplete: hasTel && hasEmail && hasMoto,
      hasShirt: Boolean(rec.ha_maglia),
      hasDeposit: rec.stato_preordine === 'online_approvato' || rec.stato_preordine === 'a_mano_approvato',
      firstSpinBoost: Boolean(rec.boost_75_attivo)
    });

    const lb = Object.values(users)
      .filter(u => (u.punti_confermati || 0) > 0)
      .map(u => {
        const ef = getEffectiveLevel(u);
        return { nickname: u.nickname || u.uid, level: ef.level, points: u.punti_confermati || 0 };
      })
      .sort((a, b) => b.points - a.points);
    window.FGBWheel.setLeaderboard(lb);

    window.FGBWheel.onResult = async ({ slice, label, points }) => {
      const discountValue = slice.id === 'combo15' ? 15 : slice.id === 'disc10' ? 10 : slice.id === 'disc5' ? 5 : 0;
      const latestUsers = getUsers();
      const target = latestUsers[uid] || rec;

      target.punti_confermati = points;
      target.boost_75_attivo = false;
      target.miglior_sconto_perc = Math.max(target.miglior_sconto_perc || 0, discountValue);
      target.ultimo_premio_ruota = { id: slice.id, label, timestamp: Date.now() };
      latestUsers[uid] = target;
      saveUsers(latestUsers);

      try {
        const logs = JSON.parse(localStorage.getItem(STORAGE_KEY_LOGS) || '[]');
        logs.unshift({ uid, nickname: target.nickname, sliceId: slice.id, label, pointsAfter: points, timestamp: Date.now() });
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 200)));
      } catch (e) {}

      try {
        if (window.firebase && window.firebase.database) {
          await window.firebase.database().ref('fgb_2027_users/' + uid).update(target);
        }
      } catch (e) {}
    };

    window.FGBWheel.onRequestProfileComplete = () => {
      if (typeof window.navigateToProfile === 'function') window.navigateToProfile();
      else if (typeof window.showGear === 'function') window.showGear(0);
      else window.location.hash = '#/profilo';
    };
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
      let tempTier = u.temp_tier || null;
      let puntiBonus = isCombo ? 350 : 250;

      if (isCombo) {
        tempTier = 'fuorigiri';
      } else {
        if (u.base_tier === 'ospite' || u.base_tier === 'membro') tempTier = 'vip';
        else if (u.base_tier === 'vip') tempTier = 'fuorigiri';
        else puntiBonus += 50;
      }
      if (!isCombo && u.ha_maglia) puntiBonus += 50;

      u.stato_preordine = 'online_approvato';
      u.punti_confermati = (u.punti_confermati || 0) + puntiBonus;
      u.punti_sospesi = 0;
      u.boost_75_attivo = true;
      u.temp_tier = tempTier;
      u.scadenza_temp_tier = tempTier ? now + trentaGiorni : null;
      u.approvato_at = now;
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) window.firebase.database().ref('fgb_2027_users/' + uid).set(u); } catch (e) {}
      return u;
    },

    approvaCaparraAMano(uid) {
      const users = getUsers();
      const u = users[uid];
      if (!u) return false;
      u.stato_preordine = 'a_mano_approvato';
      u.punti_confermati = (u.punti_confermati || 0) + 150;
      u.punti_sospesi = 0;
      u.boost_75_attivo = false;
      u.approvato_at = Date.now();
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) window.firebase.database().ref('fgb_2027_users/' + uid).set(u); } catch (e) {}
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
        if (diffHours <= 24) newExpiry += trentaGiorni; // +30gg extra entro 24h
      }
      u.stato_preordine = 'prezzo_confermato';
      u.scadenza_temp_tier = u.temp_tier ? newExpiry : null;
      u.conferma_prezzo_at = Date.now();
      users[uid] = u;
      saveUsers(users);
      try { if (window.firebase && window.firebase.database) window.firebase.database().ref('fgb_2027_users/' + uid).set(u); } catch (e) {}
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
      try { if (window.firebase && window.firebase.database) window.firebase.database().ref('fgb_2027_users/' + uid).set(u); } catch (e) {}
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
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(syncWheelFromCurrentUser, 300));
  } else {
    setTimeout(syncWheelFromCurrentUser, 300);
  }
})();
