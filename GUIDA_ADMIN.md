# FUORI GIRI BIKERS — STRUTTURA FILE E GUIDA PORTALE ADMIN

## 1. Struttura Esatta dei File (Solo 2 immagini da inserire!)
Tutto il contenuto dell'app (eventi, sondaggi, fotografi, partner, news, testi della home, KPI e approvazione membri) si gestisce **direttamente dall'interfaccia grafica del Portale Admin** senza dover creare o modificare file.

L'unica cartella con file grafici esterni è `assets/`, dove devi inserire soltanto:
```text
fuori-giri-bikers-v5/
├── index.html          # Struttura completa dell'app e del Portale Admin
├── style.css           # Tema FGB Race + Tema VR46 Edition + Cockpit fisso in basso
├── app.js              # Motore 3D, crittografia SHA-256 + Salt e CMS Admin
├── GUIDA_ADMIN.md      # Questo manuale rapido
└── assets/             # <--- UNICA CARTELLA DOVE INSERIRE I 2 LOGHI:
    ├── logo.png        # Logo ufficiale Fuori Giri Bikers (per la versione standard)
    └── vr46.png        # Logo Valentino Rossi VR46 (per la versione VR46 Edition selezionabile in alto)
```
*(Nota: se i file `logo.png` o `vr46.png` non sono ancora stati caricati nella cartella `assets/`, l'app mostra automaticamente un badge vettoriale pulito "FGB" o "VR46" senza immagini rotte).*

---

## 2. Flusso Utenti: Ospiti -> Registrazione -> Approvazione Admin -> Accesso
1. **Apertura App (Ospite):** Chiunque apre il sito entra come **Ospite** e può sfogliare eventi, risultati sondaggi, mercatino e convenzioni base.
2. **Creazione Account:** Nella **Marcia 5 (Il Mio Box)**, il nuovo membro sceglie il proprio **Nome Utente**, inserisce nome, moto e crea la propria **Password personale** (subito trasformata in impronta crittografica `SHA-256 + Random Salt`).
3. **Attesa Approvazione:** L'account viene creato nello stato **`IN ATTESA`**. Se prova ad accedere prima dell'approvazione, l'app lo avvisa che deve attendere la conferma dell'Admin.
4. **Approvazione nel Portale Admin:** Tu entri nel **Portale Admin** (pulsante arancione nella Marcia 5), apri la scheda **1. Membri & Approvazioni**, clicchi **Approva & Assegna Tessera** (es. `FGB-002`) e da quel momento il membro entra con il suo nome utente e la sua password, può votare nei sondaggi, sbloccare gli sconti extra e modificare il proprio profilo/password.

---

## 3. Credenziali di Primo Avvio (Cambiale subito dal Portale Admin)
- **Accesso Portale Admin:** Password iniziale `FGB#Admin2026!` → appena entri vai nella scheda **6. Sicurezza & Backup** e imposta la tua password definitiva.
- **Account Founder già attivo:** Nome utente `armando` (oppure `FGB-001`) — Password iniziale `FGB#Z800e!` (modificabile direttamente dentro **Il Mio Box**).
