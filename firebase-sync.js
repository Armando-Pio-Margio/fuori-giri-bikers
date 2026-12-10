import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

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
    console.warn("Lettura Firestore saltata:", err);
    return null;
  }
}

export async function mirrorSafeStateToFirebase(publicState) {
  const db = initFgbFirebase();
  if (!db || !publicState) return false;
  try {
    // Non salviamo mai dati sensibili o password su documenti pubblici Firestore
    const clean = JSON.parse(JSON.stringify(publicState));
    delete clean.membri;
    delete clean.pendingMembers;
    await setDoc(
      doc(db, "fgb_app", "cockpit_public_mirror"),
      {
        updatedAt: Date.now(),
        payload: clean
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn("Mirror Firestore non riuscito (verifica regole Firestore):", err);
    return false;
  }
}
