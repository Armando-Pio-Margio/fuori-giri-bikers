(function () {
  const DOC_COLLECTION = "fgb_cockpit_v10";
  const DOC_ID = "main_state";

  function getDb() {
    try {
      if (typeof firebase !== "undefined" && firebase.apps && firebase.apps.length > 0 && typeof firebase.firestore === "function") {
        return firebase.firestore();
      }
    } catch (e) {}
    return null;
  }

  function mergeNonDestructive(localData, remoteData) {
    const safeLocal = mergeWithDefaults(localData);
    const safeRemote = mergeWithDefaults(remoteData);

    const listKeys = [
      "photographersRadar",
      "motorsportFeed",
      "boardDestinations",
      "alboEvents",
      "pendingRidePhotos",
      "partners",
      "rulesList",
      "polls"
    ];

    listKeys.forEach((k) => {
      if ((!safeRemote[k] || safeRemote[k].length === 0) && safeLocal[k] && safeLocal[k].length > 0) {
        safeRemote[k] = safeLocal[k];
      }
    });

    safeRemote.meta.version = "v10";
    safeRemote.meta.minAppVersion = "v10";
    safeRemote.meta.dataVersion = Math.max(Number(safeRemote.meta.dataVersion || 10), 10);

    return safeRemote;
  }

  async function pullFromCloud(currentLocal) {
    const db = getDb();
    const local = mergeWithDefaults(currentLocal || loadLocalAppData());
    if (!db) return local;

    try {
      const snap = await db.collection(DOC_COLLECTION).doc(DOC_ID).get();
      if (!snap.exists) return local;
      const merged = mergeNonDestructive(local, snap.data());
      saveLocalAppData(merged);
      return merged;
    } catch (e) {
      return local;
    }
  }

  async function pushToCloud(data) {
    const clean = saveLocalAppData(data);
    const db = getDb();
    if (!db) return { ok: true, mode: "local" };

    try {
      await db.collection(DOC_COLLECTION).doc(DOC_ID).set(clean, { merge: true });
      return { ok: true, mode: "firestore" };
    } catch (e) {
      return { ok: false, mode: "local_fallback" };
    }
  }

  window.FGBSync = { pullFromCloud, pushToCloud };
})();
