(function () {
  const DOC_COLLECTION = "fgb_cockpit_v3";
  const DOC_ID = "stato_principale";

  let db = null;
  let ready = false;

  try {
    if (
      typeof firebase !== "undefined" &&
      typeof FGB_CONFIG !== "undefined" &&
      FGB_CONFIG.firebase &&
      FGB_CONFIG.firebase.apiKey &&
      !FGB_CONFIG.firebase.apiKey.includes("INSERISCI_")
    ) {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FGB_CONFIG.firebase);
      db = firebase.firestore(app);
      ready = true;
    }
  } catch (err) {
    console.warn("Firebase init non attivo:", err);
    ready = false;
  }

  function docRef() {
    return db.collection(DOC_COLLECTION).doc(DOC_ID);
  }

  window.FGB_CLOUD = {
    isReady() {
      return ready && !!db;
    },

    async pullState() {
      if (!this.isReady()) return null;
      try {
        const snap = await docRef().get();
        return snap.exists ? snap.data() : null;
      } catch (err) {
        console.warn("Errore pullState Firestore:", err);
        return null;
      }
    },

    async pushState(payload) {
      if (!this.isReady()) return false;
      try {
        await docRef().set(
          {
            ...payload,
            updatedAt: Date.now()
          },
          { merge: true }
        );
        return true;
      } catch (err) {
        console.warn("Errore pushState Firestore:", err);
        return false;
      }
    },

    listenState(callback) {
      if (!this.isReady() || typeof callback !== "function") return null;
      return docRef().onSnapshot(
        (snap) => {
          if (snap.exists) callback(snap.data());
        },
        (err) => {
          console.warn("Errore listener Firestore:", err);
        }
      );
    }
  };
})();
