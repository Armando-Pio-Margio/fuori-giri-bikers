// firebase-config.js — FGB Digital Cockpit (Sincronizzato & Protetto)
// NOTA: Nessuna password in chiaro presente nel codice client.

window.FGB_CONFIG = window.FGB_CONFIG || {};

Object.assign(window.FGB_CONFIG, {
    appName: "Fuori Giri Bikers",
    appVersion: "56",
    whatsappNumber: "39XXXXXXXXXX", // <-- inserisci il tuo numero se usato nel file originale
    instagramUrl: "https://instagram.com/fuori.giri.bikers",

    // SICUREZZA: SOLO HASH SHA-256 della tua NUOVA password admin (mai la password in chiaro!)
    // Per generarlo: apri la console del browser (F12) e incolla:
    // crypto.subtle.digest('SHA-256', new TextEncoder().encode('LA_TUA_NUOVA_PASSWORD')).then(b=>console.log(Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('')))
    adminPasswordHash: "e9c14658a216ea24bfac4616be83e86242659851ca31d553bb405ee0df207959",

    // Chiave segreta URL opzionale per sbloccare il form login su /admin (es: /admin?gate=fgb2026)
    adminGateKeyHash: "e9c14658a216ea24bfac4616be83e86242659851ca31d553bb405ee0df207959",

    // Chiave esatta attesa da firebase-sync.js (fixato da `firebase` a `firebaseConfig`)
    firebaseConfig: {
        apiKey: window.FGB_CONFIG.firebase?.apiKey || "",
        authDomain: window.FGB_CONFIG.firebase?.authDomain || "",
        projectId: window.FGB_CONFIG.firebase?.projectId || "",
        storageBucket: window.FGB_CONFIG.firebase?.storageBucket || "",
        messagingSenderId: window.FGB_CONFIG.firebase?.messagingSenderId || "",
        appId: window.FGB_CONFIG.firebase?.appId || ""
    },

    // Se usi Supabase per Storage/Backup, compila qui (altrimenti lascia vuoto)
    supabaseConfig: window.FGB_CONFIG.supabaseConfig || {
        url: "",
        anonKey: ""
    }
});

// Alias retrocompatibile per eventuali script che leggono ancora FGB_CONFIG.firebase
window.FGB_CONFIG.firebase = window.FGB_CONFIG.firebaseConfig;
const FGB_CONFIG = window.FGB_CONFIG;
