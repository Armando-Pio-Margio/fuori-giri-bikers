(function () {
  const DOC_COLLECTION = "fgb_app";
  const DOC_ID = "main_state";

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

  function normalizeRemoteData(raw) {
    if (!raw || typeof raw !== "object") return null;

    const out = { ...raw };

    // Compatibilità se in Firestore esistono vecchi campi o campi parziali
    if (!out.weeklyRsvp && raw.rsvp && typeof raw.rsvp === "object") {
      const days = ["venerdi", "sabato", "domenica"];
      const mapped = {};
      days.forEach((day) => {
        if (raw.rsvp[day] && typeof raw.rsvp[day] === "object") {
          mapped[day] = {};
          if (raw.rsvp[day].yes && typeof raw.rsvp[day].yes === "object") {
            Object.keys(raw.rsvp[day].yes).forEach((k) => {
              mapped[day][k] = "ci_saro";
            });
          }
          if (raw.rsvp[day].no && typeof raw.rsvp[day].no === "object") {
            Object.keys(raw.rsvp[day].no).forEach((k) => {
              mapped[day][k] = "non_ci_saro";
            });
          }
        }
      });
      out.weeklyRsvp = mapped;
    }

    return out;
  }

  window.FGB_CLOUD = {
    collection: DOC_COLLECTION,
    docId: DOC_ID,

    isReady() {
      return ready && !!db;
    },

    async pullState() {
      if (!this.isReady()) return null;
      try {
        const snap = await docRef().get();
        if (!snap.exists) return null;
        return normalizeRemoteData(snap.data());
      } catch (err) {
        console.warn("Errore pullState Firestore:", err);
        return null;
      }
    },

    async pushState(payload) {
      if (!this.isReady() || !payload || typeof payload !== "object") return false;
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
          if (snap.exists) {
            callback(normalizeRemoteData(snap.data()));
          }
        },
        (err) => {
          console.warn("Errore listener Firestore:", err);
        }
      );
    }
  };
})();
