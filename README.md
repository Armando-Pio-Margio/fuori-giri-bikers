# Fuori Giri Bikers · Digital Cockpit (Profilo Pilota + Ruota)

Pacchetto completo e pronto all'uso con:
- **`index.html`**: 6 marce + sezione `#page-profile`, bottone `👤 Profilo` in topbar, voce `Il Mio Profilo` nel menu FAB, Ruota della Fortuna nello Store (`page-3`) e pannello **Specifiche Controllabili**.
- **`style.css`**: stile completo dark cockpit + `.profile-readonly-input`.
- **`firebase-sync.js`**: `syncMemberProfileUpdateFirebase` con supporto `window.__fgbFirebase` e fallback locale.
- **`wheel.js`**: motore canvas interattivo `window.FGBWheel` con Boost 75% e blocco finché il profilo non è completo.
- **`app.js`**: integrazione completa di `initProfileSection`, `navigateToProfile`, `saveProfileForm`, `renderProfileStatus`, `renderProfileHistory` e bridge con `FGBWheel`.

## Come avviarlo
Poiché `app.js` usa ES modules (`import ... from "./firebase-sync.js?v=52"`), avvialo da un server locale:
```bash
python3 -m http.server 8080
```
Poi apri `http://localhost:8080`.
