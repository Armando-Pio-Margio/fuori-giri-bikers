# FUORI GIRI BIKERS (`@fuori.giri.bikers`) — Portale Club & Telemetria v93

Portale web ufficiale del motoclub **Fuori Giri Bikers** con cruscotto HUD contagiri/contamarce fisso in sovrimpressione, sondaggi domenicali con radar fotografi automatico, passaporto vantaggi partner (`VIP` Giallo / `FUORIGIRI` Rosso-Oro), mercatino moderato, box moto privato e pannello di amministrazione totale.

## Struttura dei File (9 File)
1. `index.html` — Applicazione pubblica e area personale rider.
2. `admin.html` — Pannello di controllo totale protetto da `X-Admin-Key`.
3. `styles.css` — Design system racing/telemetria dark, animazioni redline, modali e responsive mobile/desktop.
4. `app.js` — Logica frontend, HUD interattivo, sondaggi, card vantaggi automatica, box moto `localStorage`, SOS GPS.
5. `admin.js` — Logica pannello admin, checklist intelligente, upload multi-foto compresso e pubblicazione cloud.
6. `default-state.js` — Configurazione iniziale precaricata (sponsor reali, livelli, eventi Albo d'Oro, puntelli).
7. `worker.js` — API REST Cloudflare Worker con storage persistente su Cloudflare KV.
8. `wrangler.toml` — Configurazione deploy Worker e binding KV (`FGB_STATE`).
9. `README.md` — Guida al deploy.

## Guida Rapida al Deploy su Cloudflare
1. **Crea il Namespace KV:**
   - Nella dashboard Cloudflare vai su **Workers & Pages → KV → Create a namespace** e chiamalo `FGB_STATE`.
   - Copia l'ID generato e incollalo in `wrangler.toml` al posto di `YOUR_KV_NAMESPACE_ID`.
2. **Configura la Chiave Admin (`ADMIN_KEY`):**
   - Esegui `npx wrangler secret put ADMIN_KEY` (oppure aggiungila dalle impostazioni del Worker su Cloudflare Dashboard → Settings → Variables and Secrets).
3. **Pubblica il Worker:**
   - Esegui `npx wrangler deploy`.
4. **Pubblica il Frontend su Cloudflare Pages:**
   - Carica `index.html`, `admin.html`, `styles.css`, `app.js`, `admin.js`, `default-state.js` (e opzionalmente il file `logo-fgb.png` nella cartella principale).
   - Imposta la route del Worker su `tuodominio.it/api/*` oppure inserisci l'URL del Worker in `default-state.js` (`apiBaseUrl`).
