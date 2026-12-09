# Fuori Giri Bikers · Digital Cockpit v46.0 (VR46 Telemetry Edition)

Pacchetto web completo per **GitHub Pages** + **Cloudflare Worker KV**.

## File inclusi nel pacchetto
- `index.html` — Applicazione Rider & Ospiti (`v46.0`) con Contagiri/Contamarce fisso in sovrimpressione, Albo d'Oro multi-foto, Top 3 News Motorsport del giorno, Radar Fotografi collegato automaticamente al sondaggio, Passaporto con generatore automatico dei vantaggi per singolo sponsor, Il Mio Box privato con scadenze e Mercatino Bikers.
- `admin.html` — Pannello Direzione Gara (`v46.0`) con Checklist Intelligente iniziale, gestione livelli (VIP Giallo, FUORIGIRI Rosso/Oro + personalizzati), regole vantaggi per singolo negozio partner, approvazione richieste/annunci/foto, backup JSON e pubblicazione live (`PUT /state`).
- `dati.js` — Dati ufficiali del club (`v46.0`), partner reali (CS Selleria, Adrenalin Bike, Corcione Racing Garage, XNX Design), Albo d'Oro (Raduno BKLF Academy del 7 Giugno 2026) e Top 3 News.
- `app.js` & `admin.js` — Motore interattivo sincronizzato con `https://fgb-cockpit-api.armandomargio06.workers.dev`.
- `style.css` — Tema Racing Dark con mappature `ROAD`, `SPORT`, `RACE` e livrea esclusiva `FUORIGIRI` Rosso/Oro.
- `manifest.json`, `manifest-admin.json`, `sw.js` — Configurazione PWA installabile con icona `logo-fgb.png`.

## Nota sul logo
Carica il tuo file **`logo-fgb.png`** nella stessa cartella radice su GitHub accanto a `index.html` e `admin.html`: tutti i riferimenti (header, hero, passaporto, manifest PWA e service worker) puntano già a `logo-fgb.png`.
