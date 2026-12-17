/* ============================================================
   firebase-sync.js · Stub compatibile + Sync Profilo Membro
   Adatta window.__fgbFirebase al tuo client Firebase reale
   se presente in produzione.
   ============================================================ */

export async function saveToIndexedDbBackup(key, payload) {
  try {
    localStorage.setItem("idb_fallback_" + key, JSON.stringify(payload));
  } catch (e) { /* no-op */ }
}

export async function readFirebaseConfigDoc() { return null; }
export async function readFirebaseMirrorState() { return null; }
export async function readSupabaseBackupState() { return null; }
export async function uploadImageToSupabaseStorage() { return null; }
export function applyProtectiveMediaMerge(a) { return a; }
export async function syncAtomicVoteToFirebase() { return true; }
export async function syncAtomicRsvpToFirebase() { return true; }
export async function pushGranularSpilloverToEngines() { return true; }
export async function readGranularSpilloverQueue() { return []; }
export function applyGranularQueueToState(s) { return s; }
export function mergeDeletedTombstones(a) { return a; }
export function applyTombstonesToMembers(a) { return a; }
export function fgbMergeRisposte(a) { return a; }
export function fgbMergeIniziativeSpeciali(a) { return a; }
export function fgbMergeRsvpUscita(a) { return a; }
export function fgbMergePresenzeSettimana(a) { return a; }
export function fgbProtectStateWithLocal(a) { return a; }

/* ============================================================
   SYNC PROFILO MEMBRO
   Aggiorna i campi editabili del profilo (name, phone, email, size)
   sul nodo /membri/{username} usando lo stesso pattern atomico
   di syncAtomicVoteToFirebase / syncAtomicRsvpToFirebase.
   ============================================================ */
export async function syncMemberProfileUpdateFirebase(username, updates) {
  const cleanUser = String(username || "").trim().toLowerCase();
  if (!cleanUser || !updates || typeof updates !== "object") return;

  // 1) Se il progetto espone un client Firebase già configurato,
  //    usa il ref diretto.
  try {
    const root =
      (typeof window !== "undefined" && window.__fgbFirebase) ||
      (typeof globalThis !== "undefined" && globalThis.__fgbFirebase);
    if (root && typeof root.ref === "function") {
      const payload = {
        name: updates.name ?? undefined,
        phone: updates.phone ?? undefined,
        email: updates.email ?? undefined,
        size: updates.size ?? undefined,
        updatedAt: Date.now()
      };
      Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
      await root.ref(`membri/${cleanUser}`).update(payload);
      return;
    }
  } catch (err) {
    console.warn("[firebase-sync] syncMemberProfileUpdateFirebase direct ref failed:", err);
  }

  // 2) Fallback: salva nel mirror locale (IndexedDB/localStorage)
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
