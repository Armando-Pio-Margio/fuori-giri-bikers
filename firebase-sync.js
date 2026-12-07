// firebase-sync.js — Sincronizzazione Cloud Firestore in tempo reale per F.G.B. 2030 (v7)
(function () {
  const DOC_COLLECTION = "fgb_app";
  const DOC_ID = "main_state";
  let db = null;
  let initialized = false;

  function initDb() {
    if (initialized) return db;
    initialized = true;
    try {
      if (typeof firebase === "undefined" || typeof FGB_CONFIG === "undefined" || !FGB_CONFIG.firebase) {
        console.warn("Firebase SDK o FGB_CONFIG non trovati: uso modalità locale.");
        return null;
      }
      if (!firebase.apps.length) {
        firebase.initializeApp(FGB_CONFIG.firebase);
      }
      db = firebase.firestore();
      return db;
    } catch (err) {
      console.error("Errore init Firebase:", err);
      return null;
    }
  }

  window.FGB_CLOUD = {
    isReady: function () {
      return !!initDb();
    },

    pullState: async function () {
      const database = initDb();
      if (!database) return null;
      try {
        const snap = await database.collection(DOC_COLLECTION).doc(DOC_ID).get();
        if (snap.exists) {
          return snap.data();
        }
        return null;
      } catch (err) {
        console.error("Errore lettura Firestore:", err);
        return null;
      }
    },

    listenState: function (onDataCallback) {
      const database = initDb();
      if (!database) return null;
      return database.collection(DOC_COLLECTION).doc(DOC_ID).onSnapshot(
        (snap) => {
          if (snap.exists && typeof onDataCallback === "function") {
            onDataCallback(snap.data());
          }
        },
        (err) => console.error("Errore listener Firestore:", err)
      );
    },

    pushState: async function (payload) {
      const database = initDb();
      if (!database) return false;
      try {
        await database.collection(DOC_COLLECTION).doc(DOC_ID).set({
          dataVersion: payload.dataVersion || "v7",
          membri: payload.membri || {},
          pendingMembers: payload.pendingMembers || {},
          sponsor: payload.sponsor || [],
          eventiFuturi: payload.eventiFuturi || [],
          proposteMembri: payload.proposteMembri || [],
          galleryMomenti: payload.galleryMomenti || [],
          eventiPassati: payload.eventiPassati || [],
          pendingRidePhotos: payload.pendingRidePhotos || [],
          meteDomenicaDefault: payload.meteDomenicaDefault || [],
          eventiSettimanaliConfig: payload.eventiSettimanaliConfig || null,
          weeklyPollState: payload.weeklyPollState || null,
          pitBoard: payload.pitBoard || { attivo: false, tipo: "info", titolo: "PIT BOARD", messaggio: "" },
          appConfig: payload.appConfig || null,
          regolamento: payload.regolamento || null,
          comandiApp: payload.comandiApp || [],
          raduniOps: payload.raduniOps || null,
          photographersRadar: payload.photographersRadar || [],
          motorsportFeed: payload.motorsportFeed || [],
          chatRadio: payload.chatRadio || [],
          updatedAt: new Date().toISOString()
        });
        return true;
      } catch (err) {
        console.error("Errore scrittura Firestore:", err);
        return false;
      }
    }
  };
})();
