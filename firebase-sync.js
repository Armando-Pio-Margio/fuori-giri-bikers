window._fgbEngineDiag = window._fgbEngineDiag || { firebase: "non chiamato", supabase: "non chiamato" };
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteField } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

let dbInstance = null;

function getEnvPrefix() {
  return (typeof window !== "undefined" && window.FGB_CONFIG?.envPrefix) ? String(window.FGB_CONFIG.envPrefix) : "";
}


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
    const snap = await getDoc(doc(db, "fgb_app", `${getEnvPrefix()}main_state`));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn("Lettura Firestore main_state saltata:", err);
    return null;
  }
}

export async function readFirebaseMirrorState() {
  const db = initFgbFirebase();
  if (!db) return null;
  try {
    const [mirrorSnap, votesSnap, rsvpSnap] = await Promise.all([
      getDoc(doc(db, "fgb_app", `${getEnvPrefix()}cockpit_public_mirror`)),
      getDoc(doc(db, "fgb_live", `${getEnvPrefix()}votes`)).catch(() => null),
      getDoc(doc(db, "fgb_live", `${getEnvPrefix()}rsvp`)).catch(() => null)
    ]);

    const base = mirrorSnap.exists() && mirrorSnap.data()?.payload
      ? mirrorSnap.data().payload
      : null;

    if (!base) return null;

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

export async function syncAtomicVoteToFirebase(username, metaId) {
  const db = initFgbFirebase();
  if (!db || !username) return false;
  try {
    const ref = doc(db, "fgb_live", `${getEnvPrefix()}votes`);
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

export async function syncAtomicRsvpToFirebase(username, dayKey, val) {
  const db = initFgbFirebase();
  if (!db || !username || !dayKey) return false;
  try {
    const ref = doc(db, "fgb_live", `${getEnvPrefix()}rsvp`);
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
    delete clean.clubKey;
    delete clean.memberKey;
    delete clean.wildcardKeys;
    if (clean.membri && typeof clean.membri === "object") {
      for (const k of Object.keys(clean.membri)) {
        delete clean.membri[k].password;
        delete clean.membri[k].passwordHash;
        delete clean.membri[k].passwordSalt;
        delete clean.membri[k].passwordClientHash;
        delete clean.membri[k].hashAlgo;
      }
    }
    delete clean.pendingMembers;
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
      doc(db, "fgb_app", `${getEnvPrefix()}cockpit_public_mirror`),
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
// SUPABASE REST + SUPABASE STORAGE (ZERO PESO MORTO NEL DATABASE)
// ============================================================================
let _supabaseAuthBlocked = false;

function getSupabaseHeaders(contentType = "application/json") {
  if (_supabaseAuthBlocked) return null;
  const cfg = window.FGB_CONFIG?.supabaseConfig;
  if (!cfg || !cfg.url || !cfg.anonKey) return null;
  const key = String(cfg.anonKey).trim();
  if (!key) return null;
  const headers = {
    "apikey": key
  };
  if (contentType) {
    headers["Content-Type"] = contentType;
  }
  if (key.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return {
    baseUrl: cfg.url.replace(/\/$/, ""),
    bucket: cfg.storageBucket || "fgb-media",
    headers
  };
}

function checkSupabaseAuth(res) {
  if (res && (res.status === 401 || res.status === 403)) {
    _supabaseAuthBlocked = true;
    window._fgbEngineDiag = window._fgbEngineDiag || {};
    window._fgbEngineDiag.supabase = `Pausa (HTTP ${res.status})`;
    return true;
  }
  return false;
}

function dataUrlToBlob(dataUrl) {
  const arr = dataUrl.split(",");
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/webp";
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return { blob: new Blob([u8arr], { type: mime }), mime };
}

function compressFileToDataUrl(file, maxSide = 1280, quality = 0.8) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/webp", quality));
      };
      img.onerror = () => resolve(typeof reader.result === "string" ? reader.result : null);
      img.src = reader.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// Carica un dataUrl su Supabase Storage (bucket pubblico "fgb-media") e restituisce l'URL pubblico leggero.
// Se il bucket non è ancora creato, restituisce null in silenzio così non si perde mai nulla.
export async function uploadImageToSupabaseStorage(dataUrl, folder = "general") {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  if (dataUrl.startsWith("http://") || dataUrl.startsWith("https://")) return dataUrl;
  if (!dataUrl.startsWith("data:image/")) return null;

  const sb = getSupabaseHeaders(null);
  if (!sb) return null;

  try {
    const { blob, mime } = dataUrlToBlob(dataUrl);
    const ext = mime.includes("webp") ? "webp" : (mime.includes("png") ? "png" : "jpg");
    const safeFolder = String(folder || "general").replace(/[^a-z0-9/_-]/gi, "");
    const filePath = `${safeFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const uploadRes = await fetch(`${sb.baseUrl}/storage/v1/object/${sb.bucket}/${filePath}`, {
      method: "POST",
      headers: {
        ...sb.headers,
        "Content-Type": mime,
        "x-upsert": "true"
      },
      body: blob
    });

    if (!uploadRes.ok) {
      return null;
    }

    return `${sb.baseUrl}/storage/v1/object/public/${sb.bucket}/${filePath}`;
  } catch (err) {
    return null;
  }
}

// Helper comodo per upload da input file (comprime, carica su Supabase Storage o fa fallback su DataURL leggero)
export async function smartUploadImage(file, folder = "general", maxSide = 1280) {
  if (!file) return null;
  const compressed = await compressFileToDataUrl(file, maxSide, 0.82);
  if (!compressed) return null;
  const publicUrl = await uploadImageToSupabaseStorage(compressed, folder);
  return publicUrl || compressed;
}

export async function readSupabaseBackupState() {
  const sb = getSupabaseHeaders();
  if (!sb) return null;
  try {
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.${getEnvPrefix()}main&select=payload`, {
      headers: sb.headers
    });
    if (checkSupabaseAuth(res) || !res.ok) return null;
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
    delete clean.clubKey;
    delete clean.memberKey;
    delete clean.wildcardKeys;
    if (clean.membri && typeof clean.membri === "object") {
      for (const k of Object.keys(clean.membri)) {
        delete clean.membri[k].password;
        delete clean.membri[k].passwordHash;
        delete clean.membri[k].passwordSalt;
        delete clean.membri[k].passwordClientHash;
        delete clean.membri[k].hashAlgo;
      }
    }
    delete clean.pendingMembers;
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?on_conflict=id`, {
      method: "POST",
      headers: {
        ...sb.headers,
        "Prefer": "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify([{ id: `${getEnvPrefix()}main`, updated_at: new Date().toISOString(), payload: { ...clean, _syncTs: clean._syncTs || Date.now() } }])
    });
    if (!checkSupabaseAuth(res)) {
      window._fgbEngineDiag.supabase = res.ok ? "OK" : `HTTP ${res.status}`;
    }
    return res.ok;
  } catch (e) {
    window._fgbEngineDiag.supabase = e?.message || "Errore rete";
    return false;
  }
}

export async function clearSupabaseSpilloverBuffer() {
  const sb = getSupabaseHeaders();
  if (!sb) return false;
  try {
    const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.${getEnvPrefix()}main`, {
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

export async function pushSpilloverRegistrationToFirebase(regObj) {
  const db = initFgbFirebase();
  if (!db || !regObj || !regObj.username) return false;
  try {
    const ref = doc(db, "fgb_live", `${getEnvPrefix()}pending_spillover`);
    const snap = await getDoc(ref).catch(() => null);
    const currentList = snap && snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
    const normU = String(regObj.username).trim().toLowerCase();
    const normN = String(regObj.nome || normU).trim().toLowerCase().replace(/\s+/g, " ");
    if (currentList.some((x) => x.username === normU || String(x.nome || "").trim().toLowerCase().replace(/\s+/g, " ") === normN)) {
      return "DUPLICATE";
    }
    const cleanTel = String(regObj.telefono || regObj.whatsapp || "").replace(/[^0-9+\s-]/g, "").trim();
    currentList.push({
      id: "req_fb_" + Date.now(),
      username: normU,
      nome: regObj.nome || normU,
      email: regObj.email || "",
      telefono: cleanTel,
      whatsapp: cleanTel,
      moto: regObj.moto || "",
      zona: regObj.zona || "Caserta",
      keyType: regObj.keyType || "CLUB_KEY",
      requestedLevel: regObj.requestedLevel || "VIP",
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
    const snap = await getDoc(doc(db, "fgb_live", `${getEnvPrefix()}pending_spillover`));
    return snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
  } catch (e) {
    return [];
  }
}

export async function clearSpilloverRegistrationsOnFirebase() {
  const db = initFgbFirebase();
  if (!db) return false;
  try {
    await setDoc(doc(db, "fgb_live", `${getEnvPrefix()}pending_spillover`), { items: [], clearedAt: Date.now() });
    return true;
  } catch (e) {
    return false;
  }
}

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
      const ref = doc(db, "fgb_live", `${getEnvPrefix()}granular_spillover`);
      const snap = await getDoc(ref).catch(() => null);
      const list = snap && snap.exists() && Array.isArray(snap.data()?.queue) ? snap.data().queue : [];
      list.push(entry);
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
      const resGet = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.${getEnvPrefix()}spillover_queue&select=payload`, {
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
        headers: {
          ...sb.headers,
          "Prefer": "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify([{
          id: `${getEnvPrefix()}spillover_queue`,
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
      const snap = await getDoc(doc(db, "fgb_live", `${getEnvPrefix()}granular_spillover`));
      return snap.exists() && Array.isArray(snap.data()?.queue) ? snap.data().queue : [];
    } catch (e) {
      return [];
    }
  };

  const readSb = async () => {
    const sb = getSupabaseHeaders();
    if (!sb) return [];
    try {
      const res = await fetch(`${sb.baseUrl}/rest/v1/fgb_kv_backup?id=eq.${getEnvPrefix()}spillover_queue&select=payload`, {
        headers: sb.headers
      });
      if (checkSupabaseAuth(res) || !res.ok) return [];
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
      await setDoc(doc(db, "fgb_live", `${getEnvPrefix()}granular_spillover`), { queue: [], clearedAt: Date.now() });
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
        headers: {
          ...sb.headers,
          "Prefer": "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify([{
          id: `${getEnvPrefix()}spillover_queue`,
          updated_at: new Date().toISOString(),
          payload: { queue: [], clearedAt: Date.now() }
        }])
      });
      checkSupabaseAuth(res);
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
    } else if (item.scope === "receipt_submit" && p.username) {
      targetState.scontriniPending = targetState.scontriniPending || [];
      if (!targetState.scontriniPending.some((x) => x.id === p.id)) {
        targetState.scontriniPending.unshift({
          id: p.id || ("rcp_" + item.ts),
          username: String(p.username).trim().toLowerCase(),
          nome: p.nome || p.username,
          sponsor: p.sponsor || "",
          note: p.note || "",
          photoUrl: p.photoUrl || "",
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
        const cleanTel = p.telefono !== undefined
          ? String(p.telefono || "").replace(/[^0-9+\s-]/g, "").trim()
          : undefined;
        Object.assign(targetState.membri[u], {
          moto: p.moto ?? targetState.membri[u].moto,
          motoAnno: p.motoAnno ?? targetState.membri[u].motoAnno,
          motoGomme: p.motoGomme ?? targetState.membri[u].motoGomme,
          motoPressioni: p.motoPressioni ?? targetState.membri[u].motoPressioni,
          kmAttuali: p.kmAttuali ?? targetState.membri[u].kmAttuali,
          scadenzaAssicurazione: p.scadenzaAssicurazione ?? targetState.membri[u].scadenzaAssicurazione,
          scadenzaRevisione: p.scadenzaRevisione ?? targetState.membri[u].scadenzaRevisione,
          ...(cleanTel !== undefined ? { telefono: cleanTel, whatsapp: cleanTel } : {})
        });
        applied = true;
      }
    } else if (item.scope === "rider_photo_once" && p.username && p.photoUrl) {
      const u = String(p.username).trim().toLowerCase();
      if (targetState.membri && targetState.membri[u] && !targetState.membri[u].riderPhotoLocked) {
        targetState.membri[u].riderPhotoUrl = p.photoUrl;
        targetState.membri[u].riderPhotoLocked = true;
        applied = true;
      }
    } else if (item.scope === "register_member" && p.username) {
      const u = String(p.username).trim().toLowerCase();
      const cleanTel = String(p.telefono || p.whatsapp || "").replace(/[^0-9+\s-]/g, "").trim();
      const normalizedEntry = {
        ...p,
        username: u,
        telefono: cleanTel,
        whatsapp: cleanTel
      };
      if (normalizedEntry.autoApproved || normalizedEntry.livello === "Membro" || normalizedEntry.keyType === "MEMBER_KEY") {
        targetState.membri = targetState.membri || {};
        if (!targetState.membri[u]) {
          targetState.membri[u] = {
            ...normalizedEntry,
            livello: "Membro",
            approved: true,
            approvedAt: normalizedEntry.approvedAt || item.ts || Date.now(),
            usciteCount: Number(normalizedEntry.usciteCount || 0)
          };
          applied = true;
        }
      } else {
        targetState.pendingMembers = targetState.pendingMembers || [];
        if (!targetState.pendingMembers.some((x) => x.username === u) && !(targetState.membri && targetState.membri[u])) {
          targetState.pendingMembers.push(normalizedEntry);
          applied = true;
        }
      }
    } else if (item.scope === "password_reset_local" && p.username && p.passHash) {
      const u = String(p.username).trim().toLowerCase();
      if (targetState.membri && targetState.membri[u]) {
        targetState.membri[u].passwordClientHash = p.passHash;
        applied = true;
      }
    } else if (item.scope === "rsvp_update") {
      if (p.rsvpUscita && typeof p.rsvpUscita === "object") {
        targetState.rsvpUscita = targetState.rsvpUscita || {};
        for (const [uKey, val] of Object.entries(p.rsvpUscita)) {
          const cleanU = String(uKey || "").trim().toLowerCase();
          if (!cleanU) continue;
          if (val === null || val === "") {
            delete targetState.rsvpUscita[cleanU];
          } else {
            targetState.rsvpUscita[cleanU] = val;
          }
          applied = true;
        }
      }
      if (p.presenzeSettimana && typeof p.presenzeSettimana === "object") {
        targetState.presenzeSettimana = targetState.presenzeSettimana || { venerdi: {}, sabato: {}, domenica: {} };
        for (const [dKey, dMap] of Object.entries(p.presenzeSettimana)) {
          if (!dMap || typeof dMap !== "object") continue;
          targetState.presenzeSettimana[dKey] = {
            ...(targetState.presenzeSettimana[dKey] || {}),
            ...dMap
          };
          applied = true;
        }
      }
    } else if (item.scope === "initiative_rsvp" && p.initiativeId && p.username) {
      const u = String(p.username).trim().toLowerCase();
      targetState.iniziativeSpeciali = Array.isArray(targetState.iniziativeSpeciali) ? targetState.iniziativeSpeciali : [];
      const targetInit = targetState.iniziativeSpeciali.find((x) => x && String(x.id) === String(p.initiativeId));
      if (targetInit) {
        targetInit.risposte = targetInit.risposte || {};
        if (p.remove) {
          delete targetInit.risposte[u];
        } else {
          targetInit.risposte[u] = {
            username: u,
            nome: p.nome || u,
            opzione: String(p.opzione || "").trim(),
            dati: p.dati && typeof p.dati === "object" ? p.dati : {},
            updatedAt: p.updatedAt || new Date(item.ts || Date.now()).toISOString()
          };
          applied = true;
        }
      }
    }
  }

  return applied;
}

// ============================================================================
// SCUDO ANTI-SOVRASCRITTURA MEDIA & DATI UFFICIALI
// ============================================================================
export function applyProtectiveMediaMerge(incomingState, localCacheState) {
  if (!incomingState || typeof incomingState !== "object") return localCacheState || {};
  if (!localCacheState || typeof localCacheState !== "object") return incomingState;

  const merged = { ...incomingState };

  // 1. Protegge i numeri ufficiali del club se arrivano vuoti
  if (localCacheState.clubStats && merged.clubStats) {
    for (const k of ["annoFondazione", "eventiRaduni", "riderAttivi", "partnerUfficiali", "kmPercorsi"]) {
      if (!String(merged.clubStats[k] || "").trim() && String(localCacheState.clubStats[k] || "").trim()) {
        merged.clubStats[k] = localCacheState.clubStats[k];
      }
    }
  }

  // 2. Protegge le foto degli eventi se il server le restituisce vuote
  if (Array.isArray(merged.eventi) && Array.isArray(localCacheState.eventi)) {
    merged.eventi = merged.eventi.map((ev) => {
      if (!Array.isArray(ev.foto) || ev.foto.length === 0) {
        const localEv = localCacheState.eventi.find((x) => x && x.id === ev.id);
        if (localEv && Array.isArray(localEv.foto) && localEv.foto.length > 0) {
          return { ...ev, foto: localEv.foto };
        }
      }
      return ev;
    });
  }

  // 3. Protegge la foto della maglia / store
  if (Array.isArray(merged.storeProdotti) && Array.isArray(localCacheState.storeProdotti)) {
    merged.storeProdotti = merged.storeProdotti.map((prod) => {
      if (!prod.foto) {
        const localProd = localCacheState.storeProdotti.find((x) => x && x.id === prod.id);
        if (localProd && localProd.foto) {
          return { ...prod, foto: localProd.foto };
        }
      }
      return prod;
    });
  }

  // 4. Protegge i loghi sponsor
  if (Array.isArray(merged.partners) && Array.isArray(localCacheState.partners)) {
    merged.partners = merged.partners.map((pt) => {
      if (!pt.logo) {
        const localPt = localCacheState.partners.find((x) => x && x.id === pt.id);
        if (localPt && localPt.logo) {
          return { ...pt, logo: localPt.logo };
        }
      }
      return pt;
    });
  }

  // 5. Protegge e unisce le sezioni di 2ª USCITE (Fotografi, News Motorsport, Puntelli)
  if ((!Array.isArray(merged.sitiFotografi) || merged.sitiFotografi.length === 0) && Array.isArray(localCacheState.sitiFotografi) && localCacheState.sitiFotografi.length > 0) {
    merged.sitiFotografi = [...localCacheState.sitiFotografi];
  }
  if ((!Array.isArray(merged.fotografiWeekend) || merged.fotografiWeekend.length === 0) && Array.isArray(localCacheState.fotografiWeekend) && localCacheState.fotografiWeekend.length > 0) {
    merged.fotografiWeekend = [...localCacheState.fotografiWeekend];
  }
  if ((!Array.isArray(merged.newsMotorsport) || merged.newsMotorsport.length === 0) && Array.isArray(localCacheState.newsMotorsport) && localCacheState.newsMotorsport.length > 0) {
    merged.newsMotorsport = [...localCacheState.newsMotorsport];
  }
  if ((!Array.isArray(merged.puntelliUfficiali) || merged.puntelliUfficiali.length === 0) && Array.isArray(localCacheState.puntelliUfficiali) && localCacheState.puntelliUfficiali.length > 0) {
    merged.puntelliUfficiali = [...localCacheState.puntelliUfficiali];
  }
  if (!merged.bannerInEvidenza && localCacheState.bannerInEvidenza) {
    merged.bannerInEvidenza = { ...localCacheState.bannerInEvidenza };
  }

  return fgbProtectStateWithLocal(merged, localCacheState);
}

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

function openResilienceDb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const DB_NAME = "fgb_cockpit_resilience_db";
      const STORE = "backups";
      const openWithVer = (ver) => {
        const req = ver ? indexedDB.open(DB_NAME, ver) : indexedDB.open(DB_NAME);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE)) {
            db.createObjectStore(STORE);
          }
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE)) {
            const nextVer = (Number(db.version) || 1) + 1;
            db.close();
            const upReq = indexedDB.open(DB_NAME, nextVer);
            upReq.onupgradeneeded = (ev) => {
              const upDb = ev.target.result;
              if (!upDb.objectStoreNames.contains(STORE)) {
                upDb.createObjectStore(STORE);
              }
            };
            upReq.onsuccess = (ev) => resolve({ db: ev.target.result, store: STORE });
            upReq.onerror = () => resolve(null);
            return;
          }
          resolve({ db, store: STORE });
        };
        req.onerror = () => resolve(null);
      };
      openWithVer(2);
    } catch {
      resolve(null);
    }
  });
}

export function saveToIndexedDbBackup(key, payloadObj) {
  openResilienceDb().then((ctx) => {
    if (!ctx) return;
    try {
      const tx = ctx.db.transaction(ctx.store, "readwrite");
      tx.objectStore(ctx.store).put(payloadObj, key);
    } catch {}
  });
}

export function loadFromIndexedDbBackup(key) {
  return new Promise((resolve) => {
    openResilienceDb().then((ctx) => {
      if (!ctx) return resolve(null);
      try {
        const tx = ctx.db.transaction(ctx.store, "readonly");
        const getReq = tx.objectStore(ctx.store).get(key);
        getReq.onsuccess = () => resolve(getReq.result || null);
        getReq.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  });
}

// ============================================================================
// MERGE PROTETTIVO PARTECIPAZIONI / VOTI (EVITA PERDITA AL RELOAD)
// ============================================================================
export function fgbMergeRisposte(localRisposte, cloudRisposte) {
  const out = { ...(cloudRisposte || {}) };
  for (const [user, rec] of Object.entries(localRisposte || {})) {
    const cleanU = String(user || "").trim().toLowerCase();
    if (!cleanU || !rec) continue;
    const cloudRec = out[cleanU] || out[user];
    const localTs = new Date(rec?.updatedAt || 0).getTime();
    const cloudTs = new Date(cloudRec?.updatedAt || 0).getTime();
    if (!cloudRec || localTs >= cloudTs) {
      if (cleanU !== user && out[user]) delete out[user];
      out[cleanU] = rec;
    }
  }
  return out;
}

export function fgbMergeIniziativeSpeciali(localArr, cloudArr) {
  const bList = Array.isArray(cloudArr) ? cloudArr : [];
  const lList = Array.isArray(localArr) ? localArr : [];
  if (bList.length === 0) return lList;
  const byId = new Map();
  for (const it of bList) {
    if (it && it.id) byId.set(it.id, { ...it });
  }
  for (const it of lList) {
    if (!it || !it.id) continue;
    const c = byId.get(it.id);
    if (!c) {
      byId.set(it.id, { ...it });
    } else {
      byId.set(it.id, {
        ...c,
        risposte: fgbMergeRisposte(it.risposte, c.risposte)
      });
    }
  }
  return Array.from(byId.values());
}

export function fgbMergeRsvpUscita(localMap, cloudMap) {
  return { ...(cloudMap || {}), ...(localMap || {}) };
}

export function fgbMergePresenzeSettimana(localMap, cloudMap) {
  const out = { ...(cloudMap || {}) };
  for (const [dayKey, map] of Object.entries(localMap || {})) {
    out[dayKey] = { ...(out[dayKey] || {}), ...(map || {}) };
  }
  return out;
}

export function fgbProtectStateWithLocal(cloudState, cached) {
  if (!cloudState || typeof cloudState !== "object" || !cached || typeof cached !== "object") {
    return cloudState;
  }
  const merged = { ...cloudState };
  if (Array.isArray(cloudState.iniziativeSpeciali) || Array.isArray(cached.iniziativeSpeciali)) {
    merged.iniziativeSpeciali = fgbMergeIniziativeSpeciali(
      cached.iniziativeSpeciali,
      cloudState.iniziativeSpeciali
    );
  }
  if (cloudState.rsvpUscita || cached.rsvpUscita) {
    merged.rsvpUscita = fgbMergeRsvpUscita(cached.rsvpUscita, cloudState.rsvpUscita);
  }
  if (cloudState.presenzeSettimana || cached.presenzeSettimana) {
    merged.presenzeSettimana = fgbMergePresenzeSettimana(
      cached.presenzeSettimana,
      cloudState.presenzeSettimana
    );
  }
  return merged;
}


/* ============================================================
   SYNC PROFILO MEMBRO
   Aggiorna i campi editabili del profilo (name, phone, email, moto, size)
   sul nodo /membri/{username}.
   ============================================================ */
export async function syncMemberProfileUpdateFirebase(username, updates) {
  const cleanUser = String(username || "").trim().toLowerCase();
  if (!cleanUser || !updates || typeof updates !== "object") return;

  try {
    const root =
      (typeof window !== "undefined" && window.__fgbFirebase) ||
      (typeof globalThis !== "undefined" && globalThis.__fgbFirebase);
    if (root && typeof root.ref === "function") {
      const payload = {
        name:  updates.name  ?? undefined,
        phone: updates.phone ?? undefined,
        email: updates.email ?? undefined,
        moto:  updates.moto  ?? undefined,
        size:  updates.size  ?? undefined,
        updatedAt: Date.now()
      };
      Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
      await root.ref(`membri/${cleanUser}`).update(payload);
      return;
    }
  } catch (err) {
    console.warn("[firebase-sync] syncMemberProfileUpdateFirebase direct ref failed:", err);
  }

  try {
    if (typeof saveToIndexedDbBackup === "function") {
      await saveToIndexedDbBackup("fgb_profile_pending_updates", {
        username: cleanUser,
        updates,
        ts: Date.now()
      });
    }
  } catch (e) { /* no-op */ }
}
