/* ============================================================================
   FGB COCKPIT v7 - SINCRONIZZAZIONE FIRESTORE PROTETTA (NO DATA WIPE)
   ============================================================================ */

(function () {
  const FGB_DOC_PATH = ["fgb_cockpit_v7", "main_state"];

  function getFirestoreInstance() {
    try {
      if (typeof firebase !== "undefined" && firebase.apps && firebase.apps.length > 0 && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (e) {
      console.warn("Firestore non disponibile:", e);
    }
    return null;
  }

  // Evita che un payload remoto vuoto o incompleto cancelli dati già presenti
  function protectAgainstEmptyOverwrite(localData, remoteData) {
    const safeLocal = mergeWithDefaults(localData);
    const safeRemote = mergeWithDefaults(remoteData);

    const arrayKeys = [
      "photographersRadar",
      "motorsportFeed",
      "boardDestinations",
      "alboEvents",
      "pendingRidePhotos",
      "partners",
      "rulesList",
      "polls"
    ];

    arrayKeys.forEach((key) => {
      if ((!safeRemote[key] || safeRemote[key].length === 0) && safeLocal[key] && safeLocal[key].length > 0) {
        safeRemote[key] = safeLocal[key];
      }
    });

    if (!safeRemote.riderProfile?.name && safeLocal.riderProfile?.name) {
      safeRemote.riderProfile = safeLocal.riderProfile;
    }

    return safeRemote;
  }

  async function pullFromCloud(currentLocalData) {
    const db = getFirestoreInstance();
    const baseLocal = mergeWithDefaults(currentLocalData || loadLocalAppData());
    if (!db) return baseLocal;

    try {
      const snap = await db.collection(FGB_DOC_PATH[0]).doc(FGB_DOC_PATH[1]).get();
      if (!snap.exists) {
        return baseLocal;
      }
      const remoteRaw = snap.data();
      const merged = protectAgainstEmptyOverwrite(baseLocal, remoteRaw);
      saveLocalAppData(merged);
      return merged;
    } catch (err) {
      console.warn("Pull Firestore fallito, mantengo dati locali:", err);
      return baseLocal;
    }
  }

  async function pushToCloud(dataToPush) {
    const cleanData = mergeWithDefaults(dataToPush);
    cleanData.meta.updatedAt = new Date().toISOString();
    saveLocalAppData(cleanData);

    const db = getFirestoreInstance();
    if (!db) {
      return { ok: true, mode: "local_only" };
    }

    try {
      await db.collection(FGB_DOC_PATH[0]).doc(FGB_DOC_PATH[1]).set(cleanData, { merge: true });
      return { ok: true, mode: "firestore" };
    } catch (err) {
      console.warn("Push Firestore fallito, salvato in locale:", err);
      return { ok: false, mode: "local_fallback", error: err };
    }
  }

  window.FGBSync = {
    pullFromCloud,
    pushToCloud
  };
})();
