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
