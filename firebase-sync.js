window._fgbEngineDiag = window._fgbEngineDiag || { firebase: "non chiamato", supabase: "non chiamato" };
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteField } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

let dbInstance = null;

export function initFgbFirebase() {
  try {
    if (!window.FGB_CONFIG || !window.FGB_CONFIG.firebaseConfig) return null;
    if (!dbInstance) {
      const app = initializeApp(window.FGB_CONFIG.firebaseConfig);
      dbInstance = getFirestore(app);
    }
    return dbInstance;
  } catch (err) {
    console.warn("Firebase non disponibile in questo contesto:", err);
    return null;
  }
}

export async function readFirebaseConfigDoc() {
  const db = initFgbFirebase();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "fgb_app", "main_state"));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn("Lettura Firestore main_state saltata:", err);
    return null;
  }
}

// Lettura del mirror completo (usato come failover automatico se Cloudflare Worker non risponde)
export async function readFirebaseMirrorState() {
  const db = initFgbFirebase();
  if (!db) return null;
  try {
    const [mirrorSnap, votesSnap, rsvpSnap] = await Promise.all([
      getDoc(doc(db, "fgb_app", "cockpit_public_mirror")),
      getDoc(doc(db, "fgb_live", "votes")).catch(() => null),
      getDoc(doc(db, "fgb_live", "rsvp")).catch(() => null)
    ]);

    const base = mirrorSnap.exists() && mirrorSnap.data()?.payload
      ? mirrorSnap.data().payload
      : null;

    if (!base) return null;

    // Se esistono voti o presenze atomici più recenti su Firestore, li uniamo in tempo reale
    if (votesSnap && votesSnap.exists()) {
      const liveVotesByUser = votesSnap.data()?.byUser || {};
      if (Object.keys(liveVotesByUser).length > 0) {
        const mergedByUser = { ...(base.votiPerUtente || {}), ...liveVotesByUser };
        const counts = {};
        Object.values(mergedByUser).forEach((metaId) => {
          if (metaId) counts[metaId] = (counts[metaId] || 0) + 1;
        });
        base.votiPerUtente = mergedByUser;
        base.votiDomenica = counts;
      }
    }

    if (rsvpSnap && rsvpSnap.exists()) {
      const liveRsvp = rsvpSnap.data() || {};
      base.presenzeSettimana = base.presenzeSettimana || { venerdi: {}, sabato: {}, domenica: {} };
      ["venerdi", "sabato", "domenica"].forEach((day) => {
        if (liveRsvp[day] && typeof liveRsvp[day] === "object") {
          base.presenzeSettimana[day] = {
            ...(base.presenzeSettimana[day] || {}),
            ...liveRsvp[day]
          };
        }
      });
    }

    return base;
  } catch (err) {
    console.warn("Lettura mirror Firestore non riuscita:", err);
    return null;
  }
}

// Scrittura atomica singolo voto su Firestore (zero conflitti anche con 300 tap simultanei)
export async function syncAtomicVoteToFirebase(username, metaId) {
  const db = initFgbFirebase();
  if (!db || !username) return false;
  try {
    const ref = doc(db, "fgb_live", "votes");
    await setDoc(ref, { updatedAt: Date.now() }, { merge: true });
    if (metaId) {
      await updateDoc(ref, { [`byUser.${username}`]: metaId });
    } else {
      await updateDoc(ref, { [`byUser.${username}`]: deleteField() });
    }
    return true;
  } catch (err) {
    console.warn("Sync voto atomico Firestore non riuscito:", err);
    return false;
  }
}

// Scrittura atomica singola presenza su Firestore
export async function syncAtomicRsvpToFirebase(username, dayKey, val) {
  const db = initFgbFirebase();
  if (!db || !username || !dayKey) return false;
  try {
    const ref = doc(db, "fgb_live", "rsvp");
    await setDoc(ref, { [dayKey]: { [username]: Boolean(val) }, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (err) {
    console.warn("Sync presenza atomica Firestore non riuscito:", err);
    return false;
  }
}

export async function mirrorSafeStateToFirebase(publicState) {
  const db = initFgbFirebase();
  if (!db || !publicState) return false;
  try {
    const clean = JSON.parse(JSON.stringify(publicState));
    // Salviamo i profili pubblici (senza password) per consentire il login di riserva in caso di blocco Worker
    if (clean.membri && typeof clean.membri === "object") {
      for (const k of Object.keys(clean.membri)) {
        delete clean.membri[k].password;
        delete clean.membri[k].passwordHash;
        delete clean.membri[k].passwordSalt;
        delete clean.membri[k].hashAlgo;
      }
    }
    delete clean.pendingMembers;
    // Se un allegato o foto Base64 supera il limite di 1 MB di Firestore, rimuove solo i Base64 pesanti preservando profili, voti e testi
    if (JSON.stringify(clean).length > 850000) {
      if (Array.isArray(clean.eventi)) {
        clean.eventi.forEach((ev) => {
          if (Array.isArray(ev.foto)) {
            ev.foto = ev.foto.filter((f) => typeof f === "string" ? !f.startsWith("data:") : !String(f?.url || "").startsWith("data:"));
          }
          delete ev.allegati;
        });
      }
      if (Array.isArray(clean.storeProdotti)) {
        clean.storeProdotti.forEach((p) => {
          if (String(p?.foto || "").startsWith("data:")) p.foto = "";
        });
      }
      if (Array.isArray(clean.partners)) {
        clean.partners.forEach((p) => {
          if (String(p?.logo || "").startsWith("data:")) p.logo = "";
          delete p.allegato;
        });
      }
    }
    await setDoc(
      doc(db, "fgb_app", "cockpit_public_mirror"),
      {
        updatedAt: Date.now(),
        payload: clean
      },
      { merge: true }
    );
    window._fgbEngineDiag.firebase = "OK";
    return true;
  } catch (err) {
    window._fgbEngineDiag.firebase = err?.code || err?.message || "Errore Firestore";
    console.warn("Mirror Firestore non riuscito:", err);
    return false;
  }
}


// ============================================================================
// 3° MOTORE DI RISERVA OPZIONALE: SUPABASE REST (PostgreSQL Free)
// ============================================================================
function getSupabaseHeaders() {
  const cfg = window.FGB_CONFIG?.supabaseConfig;
  if (!cfg || !cfg.url || !cfg.anonKey) return null;
  const key = String(cfg.anonKey).trim();
  const headers = {
    "apikey": key,
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=minimal"
  };
  // Solo le chiavi legacy JWT (eyJ...) vanno messe in Authorization: Bearer
  if (key.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return {
    baseUrl: cfg.url.replace(/\/$/, ""),
    headers
  };
}

export async function readSupabaseBackupState() {
  const sb = getSupabaseHeaders();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.main&select=payload`, {
      headers: sb.headers
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0]?.payload ? rows[0].payload : null;
  } catch (e) {
    return null;
  }
}

export async function syncStateToSupabaseBackup(publicState) {
  const sb = getSupabaseHeaders();
  if (!sb || !publicState) return false;
  try {
    const clean = JSON.parse(JSON.stringify(publicState));
    if (clean.membri && typeof clean.membri === "object") {
      for (const k of Object.keys(clean.membri)) {
        delete clean.membri[k].password;
        delete clean.membri[k].passwordHash;
        delete clean.membri[k].passwordSalt;
        delete clean.membri[k].hashAlgo;
      }
    }
    delete clean.pendingMembers;
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?on_conflict=id`, {
      method: "POST",
      headers: sb.headers,
      body: JSON.stringify([{ id: "main", updated_at: new Date().toISOString(), payload: { ...clean, _syncTs: clean._syncTs || Date.now() } }])
    });
    window._fgbEngineDiag.supabase = res.ok ? "OK" : `HTTP ${res.status}`;
    return res.ok;
  } catch (e) {
    window._fgbEngineDiag.supabase = e?.message || "Errore rete";
    return false;
  }
}


// Svuota lo stato temporaneo di supplenza su Supabase dopo che il primario ha confermato il rientro
export async function clearSupabaseSpilloverBuffer() {
  const sb = getSupabaseHeaders();
  if (!sb) return false;
  try {
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.main`, {
      method: "PATCH",
      headers: sb.headers,
      body: JSON.stringify({
        updated_at: new Date().toISOString(),
        payload: { _spilloverClearedAt: Date.now(), _spilloverPending: false }
      })
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

// Coda di supplenza registrazioni su Firestore quando Cloudflare Worker è saturo o non raggiungibile
export async function pushSpilloverRegistrationToFirebase(regObj) {
  const db = initFgbFirebase();
  if (!db || !regObj || !regObj.username) return false;
  try {
    const ref = doc(db, "fgb_live", "pending_spillover");
    const snap = await getDoc(ref).catch(() => null);
    const currentList = snap && snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
    const normU = String(regObj.username).trim().toLowerCase();
    const normN = String(regObj.nome || normU).trim().toLowerCase().replace(/\s+/g, " ");
    if (currentList.some((x) => x.username === normU || String(x.nome || "").trim().toLowerCase().replace(/\s+/g, " ") === normN)) {
      return "DUPLICATE";
    }
    currentList.push({
      id: "req_fb_" + Date.now(),
      username: normU,
      nome: regObj.nome || normU,
      moto: regObj.moto || "",
      passwordClientHash: regObj.passwordClientHash || "",
      createdAt: new Date().toISOString()
    });
    await setDoc(ref, { items: currentList, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (e) {
    return false;
  }
}

export async function readSpilloverRegistrationsFromFirebase() {
  const db = initFgbFirebase();
  if (!db) return [];
  try {
    const snap = await getDoc(doc(db, "fgb_live", "pending_spillover"));
    return snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
  } catch (e) {
    return [];
  }
}

export async function clearSpilloverRegistrationsOnFirebase() {
  const db = initFgbFirebase();
  if (!db) return false;
  try {
    await setDoc(doc(db, "fgb_live", "pending_spillover"), { items: [], clearedAt: Date.now() });
    return true;
  } catch (e) {
    return false;
  }
}

// ============================================================================
// SUPPLENZA GRANULARE MIRATA (COPIA SOLO IL FRAMMENTO RICHIESTO + RIENTRO/PULIZIA)
// ============================================================================
export async function pushGranularSpilloverToEngines(scope, itemPayload, localSliceSnapshot = null) {
  const entry = {
    id: "spill_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    scope,
    payload: itemPayload,
    snapshot: localSliceSnapshot,
    ts: Date.now()
  };

  const writeFbTask = async () => {
    const db = initFgbFirebase();
    if (!db) return false;
    try {
      const ref = doc(db, "fgb_live", "granular_spillover");
      const snap = await getDoc(ref).catch(() => null);
      const list = snap && snap.exists() && Array.isArray(snap.data()?.queue) ? snap.data().queue : [];
      list.push(entry);
      // Mantiene al massimo gli ultimi 120 delta granulari per non appesantire il documento
      const trimmed = list.slice(-120);
      await setDoc(ref, { queue: trimmed, updatedAt: Date.now() }, { merge: true });
      return true;
    } catch (e) {
      return false;
    }
  };

  const writeSbTask = async () => {
    const sb = getSupabaseHeaders();
    if (!sb) return false;
    try {
      const resGet = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.spillover_queue&select=payload`, {
        headers: sb.headers
      }).catch(() => null);
      let list = [];
      if (resGet && resGet.ok) {
        const rows = await resGet.json().catch(() => []);
        if (Array.isArray(rows) && Array.isArray(rows[0]?.payload?.queue)) {
          list = rows[0].payload.queue;
        }
      }
      list.push(entry);
      const trimmed = list.slice(-120);
      const resPost = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?on_conflict=id`, {
        method: "POST",
        headers: sb.headers,
        body: JSON.stringify([{
          id: "spillover_queue",
          updated_at: new Date().toISOString(),
          payload: { queue: trimmed, updatedAt: Date.now() }
        }])
      });
      return resPost.ok;
    } catch (e) {
      return false;
    }
  };

  const [fbRes, sbRes] = await Promise.allSettled([writeFbTask(), writeSbTask()]);
  return (fbRes.status === "fulfilled" && fbRes.value) || (sbRes.status === "fulfilled" && sbRes.value);
}

export async function readGranularSpilloverQueue() {
  const readFb = async () => {
    const db = initFgbFirebase();
    if (!db) return [];
    try {
      const snap = await getDoc(doc(db, "fgb_live", "granular_spillover"));
      return snap.exists() && Array.isArray(snap.data()?.queue) ? snap.data().queue : [];
    } catch (e) {
      return [];
    }
  };

  const readSb = async () => {
    const sb = getSupabaseHeaders();
    if (!sb) return [];
    try {
      const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.spillover_queue&select=payload`, {
        headers: sb.headers
      });
      if (!res.ok) return [];
      const rows = await res.json().catch(() => []);
      return Array.isArray(rows) && Array.isArray(rows[0]?.payload?.queue) ? rows[0].payload.queue : [];
    } catch (e) {
      return [];
    }
  };

  const [fbList, sbList] = await Promise.all([readFb(), readSb()]);
  const map = new Map();
  [...fbList, ...sbList].forEach((item) => {
    if (item && item.id) map.set(item.id, item);
  });
  return Array.from(map.values()).sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
}

export async function clearGranularSpilloverQueue() {
  const clearFb = async () => {
    const db = initFgbFirebase();
    if (!db) return false;
    try {
      await setDoc(doc(db, "fgb_live", "granular_spillover"), { queue: [], clearedAt: Date.now() });
      return true;
    } catch (e) {
      return false;
    }
  };

  const clearSb = async () => {
    const sb = getSupabaseHeaders();
    if (!sb) return false;
    try {
      const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?on_conflict=id`, {
        method: "POST",
        headers: sb.headers,
        body: JSON.stringify([{
          id: "spillover_queue",
          updated_at: new Date().toISOString(),
          payload: { queue: [], clearedAt: Date.now() }
        }])
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  };

  await Promise.allSettled([clearFb(), clearSb()]);
  return true;
}

export function applyGranularQueueToState(targetState, queue) {
  if (!targetState || !Array.isArray(queue) || queue.length === 0) return false;
  let applied = false;

  for (const item of queue) {
    if (!item || !item.scope || !item.payload) continue;
    const p = item.payload;

    if (item.scope === "mercatino_add") {
      targetState.mercatinoPending = targetState.mercatinoPending || [];
      if (!targetState.mercatinoPending.some((x) => x.id === p.id || (x.titolo === p.titolo && x.autore === p.autore))) {
        targetState.mercatinoPending.unshift({
          id: p.id || ("merc_" + item.ts),
          titolo: p.titolo || "",
          categoria: p.categoria || "Accessori & Ricambi",
          prezzo: p.prezzo || "",
          descrizione: p.descrizione || "",
          contatto: p.contatto || "",
          autore: p.autore || "Membro",
          foto: p.foto || "",
          createdAt: p.createdAt || new Date(item.ts).toISOString()
        });
        applied = true;
      }
    } else if (item.scope === "proposal_add") {
      targetState.proposteGiri = targetState.proposteGiri || [];
      if (!targetState.proposteGiri.some((x) => x.titolo === p.titolo && x.autore === p.autore)) {
        targetState.proposteGiri.unshift({
          titolo: p.titolo || "",
          autore: p.autore || "Rider",
          note: p.note || "",
          voti: 1,
          createdAt: p.createdAt || new Date(item.ts).toISOString()
        });
        applied = true;
      }
    } else if (item.scope === "profile_update" && p.username) {
      const u = String(p.username).trim().toLowerCase();
      if (targetState.membri && targetState.membri[u]) {
        Object.assign(targetState.membri[u], {
          moto: p.moto ?? targetState.membri[u].moto,
          motoAnno: p.motoAnno ?? targetState.membri[u].motoAnno,
          motoGomme: p.motoGomme ?? targetState.membri[u].motoGomme,
          motoPressioni: p.motoPressioni ?? targetState.membri[u].motoPressioni,
          kmAttuali: p.kmAttuali ?? targetState.membri[u].kmAttuali,
          scadenzaAssicurazione: p.scadenzaAssicurazione ?? targetState.membri[u].scadenzaAssicurazione,
          scadenzaRevisione: p.scadenzaRevisione ?? targetState.membri[u].scadenzaRevisione
        });
        applied = true;
      }
    } else if (item.scope === "register_member" && p.username) {
      const u = String(p.username).trim().toLowerCase();
      targetState.pendingMembers = targetState.pendingMembers || [];
      if (!targetState.pendingMembers.some((x) => x.username === u) && !(targetState.membri && targetState.membri[u])) {
        targetState.pendingMembers.push(p);
        applied = true;
      }
    }
  }

  return applied;
}

// ============================================================================
// TOMBSTONE FILTER (IMPEDISCE LA RESURREZIONE DI ACCOUNT/DATI ELIMINATI)
// ============================================================================
export function mergeDeletedTombstones(...states) {
  const merged = { membri: {}, pending: {} };
  for (const st of states) {
    if (!st || !st._deletedTombstones) continue;
    const m = st._deletedTombstones.membri || {};
    const p = st._deletedTombstones.pending || {};
    for (const k of Object.keys(m)) {
      merged.membri[k] = Math.max(Number(merged.membri[k] || 0), Number(m[k] || 0));
    }
    for (const k of Object.keys(p)) {
      merged.pending[k] = Math.max(Number(merged.pending[k] || 0), Number(p[k] || 0));
    }
  }
  return merged;
}

export function applyTombstonesToMembers(membersMap, pendingList, tombstones) {
  const cleanMembers = { ...(membersMap || {}) };
  const delM = tombstones?.membri || {};
  for (const u of Object.keys(delM)) {
    const delTs = Number(delM[u] || 0);
    const addTs = Number(cleanMembers[u]?.approvedAt || 0);
    if (cleanMembers[u] && delTs >= addTs) {
      delete cleanMembers[u];
    }
  }
  const delP = tombstones?.pending || {};
  const cleanPending = (Array.isArray(pendingList) ? pendingList : []).filter((item) => {
    if (!item || !item.username) return false;
    const u = String(item.username).trim().toLowerCase();
    const delTs = Number(delP[u] || delM[u] || 0);
    const reqTs = item.createdAt ? Date.parse(item.createdAt) || 0 : 0;
    return delTs === 0 || reqTs > delTs;
  });
  return { membri: cleanMembers, pendingMembers: cleanPending };
}

// ============================================================================
// DOPPIA MEMORIA LOCALE (localStorage + IndexedDB) PER ZERO PERDITE SU MOBILE
// ============================================================================
export function saveToIndexedDbBackup(key, payloadObj) {
  try {
    if (typeof indexedDB === "undefined") return;
    const req = indexedDB.open("fgb_cockpit_resilience_db", 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("kv_store")) {
        db.createObjectStore("kv_store");
      }
    };
    req.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction("kv_store", "readwrite");
      tx.objectStore("kv_store").put(JSON.stringify(payloadObj), key);
    };
  } catch (e) {}
}

export function loadFromIndexedDbBackup(key) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open("fgb_cockpit_resilience_db", 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("kv_store")) {
          db.createObjectStore("kv_store");
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        const tx = db.transaction("kv_store", "readonly");
        const getReq = tx.objectStore("kv_store").get(key);
        getReq.onsuccess = () => {
          try {
            resolve(getReq.result ? JSON.parse(getReq.result) : null);
          } catch (err) {
            resolve(null);
          }
        };
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}
