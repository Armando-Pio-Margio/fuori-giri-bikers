# Guida Rapida Configurazione Backend & Sicurezza — Fuori Giri Bikers

## 1. Cloudflare Worker (`fgb-cockpit-api`)
1. Apri la dashboard Cloudflare → **Workers & Pages** → **`fgb-cockpit-api`**.
2. Vai su **Edit code**, sostituisci l'intero contenuto con il file `worker.js` incluso in questo archivio e clicca **Deploy**.
3. Verifica in **Settings → Bindings** che il KV Namespace `FGB_KV` sia collegato a `FGB_STORE` (già attivo come da screenshot).
4. Vai in **Settings → Variables and Secrets** → **+ Add** → seleziona tipo **Secret** (cifrato):
   - **Variable name:** `ADMIN_SECRET`
   - **Value:** la tua password Admin scelta (`22072009nina`)
   - Salva e ridistribuisci. In questo modo la password Admin **non compare mai** nel codice HTML/JS pubblico.

## 2. Protezione Password Utenti & Livelli
- Quando un utente clicca **Accedi → Richiedi Registrazione**, la password viene cifrata con **PBKDF2 (100.000 iterazioni) + Salt casuale** sul Worker e non è mai leggibile da codice né restituita nelle risposte API.
- Ogni nuovo account resta in coda (`pendingMembers`) finché l'Admin non lo approva nel Portale Admin (`admin.html`) assegnando il livello **`Ospite`**, **`VIP`** o **`FUORIGIRI`**.
- L'utente non può auto-assegnarsi un livello né modificare campi riservati lato client.

## 3. Firebase (`fuori-giri-bikers`)
- Il file `firebase-sync.js` collega l'app al progetto `fuori-giri-bikers` e mantiene sincronizzato un mirror pubblico sicuro (`fgb_app/cockpit_public_mirror`) privo di dati sensibili o password.
- Nelle **Regole di Cloud Firestore** (Firebase Console → Firestore Database → Regole), assicurati che la lettura pubblica sia consentita solo ai documenti pubblici (`fgb_app/main_state` e `fgb_app/cockpit_public_mirror`) e che nessun dato privato venga esposto.
