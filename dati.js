/* ==========================================================================
   FUORI GIRI BIKERS — CENTRAL DATA CONFIGURATION (v23.1)
   ========================================================================== */

window.FGB_API_CONFIG = {
  workerUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev",
  version: "v23.1-20261209"
};

const FGB_DATA = {
  clubName: "Fuori Giri Bikers",
  whatsappNumero: "393518114084",
  whatsappGroupUrl: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",

  appConfig: {
    heroKicker: "DIGITAL COCKPIT · MOTO & ROAD COMMUNITY",
    heroTitlePrefix: "Benvenuti in",
    heroSubtitle: "Passaporto pilota, sondaggi domenicali, convenzioni partner, mercatino bikers e roadbook del gruppo.",
    mercatinoAttivo: true,
    sezioniVisibili: {
      home: true,
      regolamento: true,
      cruscotto: true,
      sponsor: true,
      eventi: true,
      fuorigiri: true
    },
    clubShowcase: {
      titolo: "Spirito di Squadra, Strada & Rispetto",
      badge: "Community Attiva",
      descrizione: "Fuori Giri Bikers nasce per unire appassionati delle due ruote in uscite organizzate, raduni, serate di gruppo e convenzioni reali sul territorio con officine, ricambisti e attività locali.",
      puntiForza: [
        "Uscite settimanali e domenicali con puntelli chiari e andatura ordinata",
        "Convenzioni dedicate ai membri con vantaggi su ricambi, gomme e servizi",
        "Mercatino interno controllato dallo Staff e passaporto digitale del pilota"
      ],
      kpiAnni: "2024",
      kpiAnniSub: "Dal 2024 su Strada",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Tour & Incontri"
    }
  },

  pitBoard: {
    attivo: false,
    titolo: "AVVISO DIREZIONE GARA",
    messaggio: ""
  },

  membri: {
    armando: {
      nome: "Armando Pio Margio",
      nickname: "Armando",
      password: "",
      numeroTessera: "FGB-001",
      scadenzaPassaporto: "2028-12-31",
      spyLevel: "green",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5 Interact",
      motoMod: "Airbox Z800 + Sprint Filter + Pompa radiale RCB 17mm + Tubi in treccia Allegri",
      bio: "Founder & Amministratore Fuori Giri Bikers · Digital Cockpit & Direzione Gara.",
      medaglie: ["Founder F.G.B.", "Status FUORIGIRI 6+", "Direzione Gara"],
      fotoMagliaUrl: ""
    }
  },

  sponsor: [
    {
      nome: "Adrenalin Bike",
      categoria: "Ricambi, Abbigliamento & Accessori Moto",
      scontoGiallo: "Sconto dedicato ai possessori di Maglia Ufficiale F.G.B.",
      scontoVerde: "Condizioni massime riservate allo Status FUORIGIRI 6+",
      descrizione: "Punto di riferimento per accessori moto, abbigliamento tecnico, caschi e componenti per la tua due ruote.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "CS Selleria",
      categoria: "Selleria Moto Personalizzata",
      scontoGiallo: "Tariffa agevolata Rider Maglia F.G.B.",
      scontoVerde: "Agevolazione massima Status FUORIGIRI 6+",
      descrizione: "Rifacimento e personalizzazione selle moto con materiali antiscivolo, memory foam e cuciture su misura.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Lucio's Garage",
      categoria: "Officina & Preparazione Moto",
      scontoGiallo: "Sconto manodopera / ricambi Rider Maglia F.G.B.",
      scontoVerde: "Trattamento massimo Status FUORIGIRI 6+",
      descrizione: "Manutenzione ordinaria e straordinaria, tagliandi, freni, trasmissioni e cura meccanica per moto stradali e naked.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    }
  ],

  merchandising: [
    {
      nome: "T-Shirt Ufficiale Fuori Giri Bikers",
      prezzo: "€20",
      descrizione: "Maglia ufficiale del club in cotone traspirante con grafica Fuori Giri Bikers. Sblocca il grado Rider Maglia.",
      taglie: ["S", "M", "L", "XL"]
    },
    {
      nome: "Felpa Squadra F.G.B. Racing Edition",
      prezzo: "€35",
      descrizione: "Felpa pesante con cappuccio e stampe ad alta resistenza dedicata ai membri e alle uscite serali.",
      taglie: ["S", "M", "L", "XL"]
    }
  ],

  regolamento: [
    {
      titolo: "1. Condotta su Strada & Disciplina di Gruppo",
      punti: [
        "Si rispetta sempre il Codice della Strada, la distanza di sicurezza e la formazione sfalsata.",
        "Vietati sorpassi azzardati all'interno del gruppo o manovre pericolose nei centri abitati.",
        "Chi apre il gruppo e chi chiude (scopa) coordina i cambi di ritmo e le soste: segui sempre le indicazioni."
      ]
    },
    {
      titolo: "2. Abbigliamento Tecnico & Preparazione Moto",
      punti: [
        "Casco omologato ben allacciato, giacca tecnica o protezioni, guanti e calzature adeguate sono obbligatori.",
        "Presentati al puntello con serbatoio rifornito, gomme in ordine e pressione controllata."
      ]
    },
    {
      titolo: "3. Spirito del Club, Convenzioni & Mercatino",
      punti: [
        "Il rispetto reciproco dentro e fuori la sella è la base del gruppo: zero polemiche o comportamenti lesivi dell'immagine F.G.B.",
        "Gli sconti partner richiedono esibizione del passaporto/grado e rispetto delle regole del club; il mercatino è riservato a materiale in ordine e trasparente."
      ]
    }
  ],

  segnaliGruppo: [
    { segnale: "Mano alzata aperta", significato: "Rallentare / preparazione a sosta o svolta" },
    { segnale: "Gamba o piede teso verso il basso", significato: "Buca, ghiaia, sporco o ostacolo sull'asfalto a destra" },
    { segnale: "Braccio teso in basso a sinistra", significato: "Pericolo / ostacolo a sinistra o rallentamento deciso" },
    { segnale: "Lampeggio / cenno avanti", significato: "Via libera per ricompattarsi o ripartire in sicurezza" }
  ],

  eventiSettimanaliConfig: {
    settimana: "Settimana in Corso",
    domenicaDefaultOra: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
    venerdi: {
      titolo: "Venerdì Sera · Ritrovo & Aperitivo / Giro",
      orario: "Dalle ore 21:00 · Puntello locale / Aversa"
    },
    sabato: {
      titolo: "Sabato · Uscita Pomeridiana o Serale",
      orario: "Pomeriggio / Sera · Conferma in chat"
    }
  },

  meteDomenicaDefault: [
    {
      id: "meta_matese",
      nome: "Bocca della Selva & Lago del Matese",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Salita panoramica verso il Matese con sosta panoramica e rientro pomeridiano.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Bocca+della+Selva+Matese",
      attivaSondaggio: true
    },
    {
      id: "meta_taburno",
      nome: "Monte Taburno & Valle Caudina",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Curve tra boschi e borghi campani con ritmo turistico-sportivo in sicurezza.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Taburno",
      attivaSondaggio: true
    },
    {
      id: "meta_costiera_faito",
      nome: "Monte Faito / Costiera",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Percorso tra tornanti e vista sul Golfo con sosta di gruppo.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Faito",
      attivaSondaggio: true
    }
  ],

  votiDomenica: {},
  votiPerUtente: {},
  presenzeSettimana: {
    venerdi: {},
    sabato: {},
    domenica: {}
  },

  eventiFuturi: [
    {
      titolo: "Domenica in Moto · Sondaggio Aperto",
      data: "Prossima Domenica · Ore 09:00",
      luogo: "Puntello Carrefour / Rossotono (Aversa)",
      descrizione: "Vota la meta nel sondaggio e conferma la tua presenza per organizzare puntello, staffette e soste."
    }
  ],

  eventiPassati: [
    {
      titolo: "Raduno & Incontro Fuori Giri Bikers · BKLF Academy",
      data: "7 Giugno 2026",
      luogo: "BKLF Academy · Agro Aversano",
      descrizione: "Giornata di moto, auto, amici e passione condivisa con esposizione, animazione e spirito di gruppo.",
      racconto: "Una giornata memorabile per Fuori Giri Bikers al BKLF Academy: moto schierate, piloti e appassionati riuniti, scatti in pista e tanto entusiasmo. Un traguardo importante che ha segnato la crescita della community.",
      fotoUrl: "",
      galleriaFoto: []
    }
  ],

  galleryMomenti: [],

  notizieMotorsport: [
    {
      titolo: "Paddock Fuori Giri · Aggiornamenti dal Mondo delle Due Ruote",
      categoria: "MotoGP & SBK",
      fonteNome: "Direzione Gara F.G.B.",
      urlEsterno: "",
      riassunto: "Spazio dedicato alle novità dal paddock, test, mercato piloti e weekend di gara da seguire insieme.",
      contenuto: "In questa sezione trovi i principali aggiornamenti dal mondo MotoGP, WorldSBK e motorsport commentati dalla community Fuori Giri Bikers. Aggiorna la bacheca dal pannello Direzione Gara per pubblicare nuove schede e approfondimenti.",
      data: "Dicembre 2026"
    }
  ],

  fotografiVerificati: [],

  mercatinoDefault: [],

  proposteGiri: []
};
```[cite: 20]

---

### 5. `app.js`

```javascript
/* ==========================================================================
   FUORI GIRI BIKERS — DIGITAL COCKPIT APPLICATION ENGINE (v23.1 - WORKER API)
   ========================================================================== */

const STORAGE_KEYS = {
  STATE: "fgb_cloud_live_v14",
  SESSION: "fgb_session_v14",
  MAP: "fgb_engine_map_v14",
  MY_BOX: "fgb_my_box_v14",
  PRE_RIDE: "fgb_pre_ride_v14"
};

let APP_STATE = null;
let CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
let ACTIVE_VIEW = "home";
let ACTIVE_WEATHER_ZONE = "aversa";
let ACTIVE_MKT_CAT = "Tutti";

const NEEDLE_PHYSICS = {
  currentDeg: -154,
  targetDeg: -154,
  velocity: 0,
  scrollBoostDeg: 0,
  isSweeping: true,
  sweepPhase: 0,
  lastRenderedLeds: -1
};

const TACH_SLICES = [
  { id: "home", num: "1", label: "HOME", gearName: "1ª · HOME", angleDeg: -154, redzone: false },
  { id: "regolamento", num: "2", label: "SQUADRA", gearName: "2ª · SQUADRA", angleDeg: -124, redzone: false },
  { id: "cruscotto", num: "3", label: "BOX", gearName: "3ª · IL MIO BOX", angleDeg: -96, redzone: false },
  { id: "sponsor", num: "4", label: "PARTNER", gearName: "4ª · PARTNER", angleDeg: -68, redzone: false },
  { id: "eventi", num: "5", label: "SONDAGGI", gearName: "5ª · SONDAGGI", angleDeg: -40, redzone: false },
  { id: "fuorigiri", num: "6+", label: "FUORIGIRI", gearName: "6+ · FUORIGIRI", angleDeg: -12, redzone: true }
];

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getWorkerUrl() {
  const cfg = window.FGB_API_CONFIG;
  const raw = cfg && cfg.workerUrl;
  if (!raw) return null;
  if (raw.includes(".workers.dev")) return raw.replace(/\/$/, "");
  return null;
}

async function sendWorkerAction(type, payload, resyncAfter = false) {
  const base = getWorkerUrl();
  if (!base) return false;
  try {
    const res = await fetch(base + "/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload })
    });
    if (!res.ok) return false;
    if (resyncAfter) {
      await syncFromCloud();
    }
    return true;
  } catch (e) {
    console.warn("Azione cloud non riuscita:", e);
    return false;
  }
}

function compressImageFile(file, maxWidth = 1000, quality = 0.78) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => resolve(ev.target.result || "");
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function mergeWithBase(saved) {
  const base = JSON.parse(JSON.stringify(FGB_DATA));
  if (!saved || typeof saved !== "object") {
    return {
      ...base,
      pendingMembers: [],
      pendingPhotos: [],
      chatMessages: [],
      mercatinoApprovati: base.mercatinoDefault || [],
      mercatinoPending: [],
      mercatinoInteractions: []
    };
  }
  return {
    ...base,
    ...saved,
    appConfig: {
      ...base.appConfig,
      ...(saved.appConfig || {}),
      sezioniVisibili: {
        ...base.appConfig.sezioniVisibili,
        ...((saved.appConfig && saved.appConfig.sezioniVisibili) || {})
      },
      clubShowcase: {
        ...base.appConfig.clubShowcase,
        ...((saved.appConfig && saved.appConfig.clubShowcase) || {})
      }
    },
    membri: { ...base.membri, ...(saved.membri || {}) },
    pendingMembers: saved.pendingMembers || [],
    pendingPhotos: saved.pendingPhotos || [],
    chatMessages: saved.chatMessages || [],
    mercatinoApprovati: Array.isArray(saved.mercatinoApprovati) ? saved.mercatinoApprovati : (base.mercatinoDefault || []),
    mercatinoPending: saved.mercatinoPending || [],
    mercatinoInteractions: saved.mercatinoInteractions || []
  };
}

function loadStateLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STATE);
    if (raw) return mergeWithBase(JSON.parse(raw));
  } catch (e) {}
  return mergeWithBase(null);
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(APP_STATE));
}

async function syncFromCloud() {
  const base = getWorkerUrl();
  if (!base) return;
  try {
    const res = await fetch(base + "/state?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const remote = await res.json();
    if (remote && !remote.empty && typeof remote === "object") {
      APP_STATE = mergeWithBase(remote);
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(APP_STATE));
      loadSession();
      renderAll();
    }
  } catch (e) {}
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.logged && APP_STATE.membri[parsed.username]) {
        CURRENT_SESSION = { logged: true, username: parsed.username, isGuest: false };
        return;
      }
    }
  } catch (e) {}
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
}

function saveSession() {
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(CURRENT_SESSION));
}

function getCurrentMember() {
  if (!CURRENT_SESSION.logged) return null;
  return APP_STATE.membri[CURRENT_SESSION.username] || null;
}

function openPop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("open");
}

function closePop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("open");
}

function openLightbox(src, caption) {
  const m = document.getElementById("lightboxModal");
  const img = document.getElementById("lightboxImg");
  const cap = document.getElementById("lightboxCaption");
  if (!m || !img) return;
  img.src = src;
  if (cap) cap.textContent = caption || "";
  m.classList.add("open");
}

function closeLightbox() {
  const m = document.getElementById("lightboxModal");
  if (m) m.classList.remove("open");
}

function toggleQuickFab() {
  const hub = document.getElementById("quickFabHub");
  const backdrop = document.getElementById("quickFabBackdrop");
  const btn = document.getElementById("quickFabBtn");
  const menu = document.getElementById("quickFabMenu");
  if (!hub) return;

  const isOpen = hub.classList.toggle("open");
  if (backdrop) backdrop.classList.toggle("open", isOpen);
  if (btn) btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  if (menu) menu.setAttribute("aria-hidden", isOpen ? "false" : "true");
}

function closeQuickFab() {
  const hub = document.getElementById("quickFabHub");
  const backdrop = document.getElementById("quickFabBackdrop");
  const btn = document.getElementById("quickFabBtn");
  const menu = document.getElementById("quickFabMenu");
  if (hub) hub.classList.remove("open");
  if (backdrop) backdrop.classList.remove("open");
  if (btn) btn.setAttribute("aria-expanded", "false");
  if (menu) menu.setAttribute("aria-hidden", "true");
}

function quickJumpTo(viewId, targetId) {
  closeQuickFab();
  const vis = APP_STATE.appConfig.sezioniVisibili || {};
  if (vis[viewId] === false) {
    alert("Questa sezione è momentaneamente disattivata dalla Direzione Gara.");
    return;
  }

  ACTIVE_VIEW = viewId;
  NEEDLE_PHYSICS.scrollBoostDeg = 0;
  document.querySelectorAll(".page-view").forEach((sec) => {
    sec.classList.toggle("active", sec.id === "view-" + viewId);
  });

  const flash = document.getElementById("slipstreamFlash");
  if (flash) {
    flash.classList.remove("fire");
    void flash.offsetWidth;
    flash.classList.add("fire");
  }
  updateTachometerUI(viewId);

  setTimeout(() => {
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (targetEl) {
      const rect = targetEl.getBoundingClientRect();
      const targetY = Math.max(0, window.scrollY + rect.top - 78);
      window.scrollTo({ top: targetY, behavior: "smooth" });
      const card = targetEl.classList.contains("race-card") ? targetEl : targetEl.querySelector(".race-card") || targetEl;
      card.classList.remove("jump-highlight");
      void card.offsetWidth;
      card.classList.add("jump-highlight");
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, 60);
}

function openClubWhatsappGroup() {
  closeQuickFab();
  const url = APP_STATE.whatsappGroupUrl || `https://wa.me/${APP_STATE.whatsappNumero}`;
  window.open(url, "_blank", "noopener");
}

function openStaffWhatsappDirect() {
  closeQuickFab();
  const m = getCurrentMember();
  const who = m ? m.nome : "Rider / Ospite";
  const msg = encodeURIComponent(`Ciao Staff Fuori Giri Bikers! Sono ${who}, vi contatto dall'app Digital Cockpit.`);
  window.open(`https://wa.me/${APP_STATE.whatsappNumero}?text=${msg}`, "_blank", "noopener");
}

function sendSosGpsLocation() {
  const statusEl = document.getElementById("sosGpsStatus");
  const m = getCurrentMember();
  const rider = m ? `${m.nome} (${m.moto || "Moto F.G.B."})` : "Rider F.G.B.";

  if (!navigator.geolocation) {
    if (statusEl) statusEl.textContent = "GPS non disponibile su questo browser: apertura WhatsApp diretta...";
    const fallbackMsg = encodeURIComponent(`SOS F.G.B. — ${rider}: ho bisogno di supporto su strada (GPS non disponibile dal browser).`);
    window.open(`https://wa.me/${APP_STATE.whatsappNumero}?text=${fallbackMsg}`, "_blank", "noopener");
    return;
  }

  if (statusEl) statusEl.textContent = "Rilevamento coordinate GPS in corso...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const mapsLink = `https://maps.google.com/?q=${lat},${lng}`;
      if (statusEl) statusEl.textContent = `Posizione rilevata (${lat}, ${lng}). Apertura WhatsApp...`;
      const sosMsg = encodeURIComponent(`SOS F.G.B. — ${rider}: ho bisogno di supporto su strada! La mia posizione esatta è: ${mapsLink}`);
      window.open(`https://wa.me/${APP_STATE.whatsappNumero}?text=${sosMsg}`, "_blank", "noopener");
    },
    () => {
      if (statusEl) statusEl.textContent = "Permesso GPS negato o segnale debole: invio messaggio SOS senza coordinate...";
      const fallbackMsg = encodeURIComponent(`SOS F.G.B. — ${rider}: ho bisogno di supporto su strada! Ti invio subito la posizione dalla chat WhatsApp.`);
      window.open(`https://wa.me/${APP_STATE.whatsappNumero}?text=${fallbackMsg}`, "_blank", "noopener");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function copyTesseraCode(code, el) {
  if (!code) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).catch(() => {});
  }
  if (el) {
    const orig = el.textContent;
    el.textContent = `TESSERA ${code} COPIATA ✓`;
    setTimeout(() => { el.textContent = orig; }, 1600);
  }
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeAnnularSector(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z"
  ].join(" ");
}

function buildSemiTachometer() {
  const slicesGroup = document.getElementById("tachSlicesGroup");
  const ticksGroup = document.getElementById("tachTicksGroup");
  if (!slicesGroup || !ticksGroup) return;

  const vis = (APP_STATE && APP_STATE.appConfig && APP_STATE.appConfig.sezioniVisibili) || {};
  const cx = 182;
  const cy = 174;
  const rInner = 66;
  const rOuter = 160;
  const stepDeg = 180 / TACH_SLICES.length;

  let slicesHtml = "";
  TACH_SLICES.forEach((slice, idx) => {
    const startDeg = -180 + idx * stepDeg;
    const endDeg = startDeg + stepDeg;
    const midDeg = (startDeg + endDeg) / 2;
    const d = describeAnnularSector(cx, cy, rInner + 2, rOuter - 2, startDeg + 0.8, endDeg - 0.8);
    const numPos = polarToCartesian(cx, cy, 134, midDeg);
    const lblPos = polarToCartesian(cx, cy, 102, midDeg);
    const isActive = slice.id === ACTIVE_VIEW;
    const isDisabled = vis[slice.id] === false;

    slicesHtml += `
      <g class="slice-seg ${slice.redzone ? "redzone" : ""} ${isActive ? "active" : ""}" style="${isDisabled ? "opacity:0.32;" : ""}" data-view="${slice.id}" onclick="switchView('${slice.id}')">
        <path d="${d}" />
        <text x="${numPos.x.toFixed(1)}" y="${numPos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle"
              fill="${slice.redzone ? "#ff4d4d" : "#00f0ff"}" font-size="11" font-weight="900">${slice.num}</text>
        <text class="slice-label ${isActive ? "active" : ""}" x="${lblPos.x.toFixed(1)}" y="${lblPos.y.toFixed(1)}"
              text-anchor="middle" dominant-baseline="middle">${slice.label}</text>
      </g>
    `;
  });
  slicesGroup.innerHTML = slicesHtml;

  let ticksHtml = "";
  for (let deg = -180; deg <= 0; deg += 7.5) {
    const isMajor = deg % 30 === 0;
    const isMedium = deg % 15 === 0;
    const pStart = polarToCartesian(cx, cy, isMajor ? 154 : isMedium ? 158 : 161, deg);
    const pEnd = polarToCartesian(cx, cy, 166, deg);
    const isRed = deg >= -30;
    ticksHtml += `<line x1="${pStart.x.toFixed(1)}" y1="${pStart.y.toFixed(1)}" x2="${pEnd.x.toFixed(1)}" y2="${pEnd.y.toFixed(1)}"
      stroke="${isRed ? "#ff1e1e" : "rgba(255,255,255,0.48)"}" stroke-width="${isMajor ? 2.1 : isMedium ? 1.3 : 0.8}" />`;
  }
  ticksGroup.innerHTML = ticksHtml;
}

function applyNeedleGeometry(angleDeg) {
  const clamped = Math.max(-180, Math.min(-3, angleDeg));
  const cx = 182;
  const cy = 174;
  const tip = polarToCartesian(cx, cy, 146, clamped);
  const tail = polarToCartesian(cx, cy, 14, clamped + 180);

  const line = document.getElementById("tachNeedleLine");
  const shadow = document.getElementById("tachNeedleShadow");
  if (line) {
    line.setAttribute("x1", tail.x.toFixed(2));
    line.setAttribute("y1", tail.y.toFixed(2));
    line.setAttribute("x2", tip.x.toFixed(2));
    line.setAttribute("y2", tip.y.toFixed(2));
  }
  if (shadow) {
    shadow.setAttribute("x1", tail.x.toFixed(2));
    shadow.setAttribute("y1", tail.y.toFixed(2));
    shadow.setAttribute("x2", tip.x.toFixed(2));
    shadow.setAttribute("y2", tip.y.toFixed(2));
  }

  const progress = Math.max(0, Math.min(1, (clamped + 180) / 180));
  const arc = document.getElementById("rpmGlowArc");
  if (arc) {
    const totalLen = 522;
    arc.setAttribute("stroke-dashoffset", (totalLen * (1 - progress)).toFixed(1));
    arc.classList.toggle("rpm-flash", progress > 0.84);
  }

  const activeLeds = ACTIVE_VIEW === "fuorigiri" && !NEEDLE_PHYSICS.isSweeping
    ? 12
    : Math.round(progress * 12);

  if (activeLeds !== NEEDLE_PHYSICS.lastRenderedLeds) {
    NEEDLE_PHYSICS.lastRenderedLeds = activeLeds;
    const bar = document.getElementById("shiftLightsBar");
    if (bar) bar.classList.toggle("limiter-strobe", activeLeds >= 12);
    const leds = document.querySelectorAll("#shiftLightsBar .shift-led");
    leds.forEach((led, idx) => {
      led.className = "shift-led";
      if (idx < activeLeds) {
        if (idx < 4) led.classList.add("on-green");
        else if (idx < 8) led.classList.add("on-yellow");
        else if (idx < 10) led.classList.add("on-orange");
        else led.classList.add("on-red");
      }
    });
  }
}

function startTachometerPhysicsLoop() {
  function tick(now) {
    const slice = TACH_SLICES.find((s) => s.id === ACTIVE_VIEW) || TACH_SLICES[0];

    if (NEEDLE_PHYSICS.isSweeping) {
      if (NEEDLE_PHYSICS.sweepPhase === 0) {
        NEEDLE_PHYSICS.currentDeg += (-5 - NEEDLE_PHYSICS.currentDeg) * 0.14 + 1.4;
        if (NEEDLE_PHYSICS.currentDeg >= -7) NEEDLE_PHYSICS.sweepPhase = 1;
      } else {
        const dest = slice.angleDeg;
        const force = (dest - NEEDLE_PHYSICS.currentDeg) * 0.12;
        NEEDLE_PHYSICS.velocity = (NEEDLE_PHYSICS.velocity + force) * 0.76;
        NEEDLE_PHYSICS.currentDeg += NEEDLE_PHYSICS.velocity;
        if (Math.abs(dest - NEEDLE_PHYSICS.currentDeg) < 0.35 && Math.abs(NEEDLE_PHYSICS.velocity) < 0.25) {
          NEEDLE_PHYSICS.currentDeg = dest;
          NEEDLE_PHYSICS.velocity = 0;
          NEEDLE_PHYSICS.isSweeping = false;
        }
      }
      applyNeedleGeometry(NEEDLE_PHYSICS.currentDeg);
    } else {
      const baseTarget = Math.min(-8, slice.angleDeg + NEEDLE_PHYSICS.scrollBoostDeg);
      const force = (baseTarget - NEEDLE_PHYSICS.currentDeg) * 0.11;
      NEEDLE_PHYSICS.velocity = (NEEDLE_PHYSICS.velocity + force) * 0.74;
      NEEDLE_PHYSICS.currentDeg += NEEDLE_PHYSICS.velocity;

      let displayDeg = NEEDLE_PHYSICS.currentDeg;
      if (ACTIVE_VIEW === "fuorigiri") {
        displayDeg = -9 + Math.sin(now * 0.055) * 3.2 + Math.cos(now * 0.13) * 1.6;
      } else {
        displayDeg += Math.sin(now * 0.008) * 0.65;
      }
      applyNeedleGeometry(displayDeg);
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function updateTachometerUI(viewId) {
  const slice = TACH_SLICES.find((s) => s.id === viewId) || TACH_SLICES[0];

  document.querySelectorAll(".slice-seg").forEach((el) => {
    const active = el.getAttribute("data-view") === slice.id;
    el.classList.toggle("active", active);
    const lbl = el.querySelector(".slice-label");
    if (lbl) lbl.classList.toggle("active", active);
  });

  document.body.classList.toggle("fuorigiri-active", slice.id === "fuorigiri");
  NEEDLE_PHYSICS.targetDeg = slice.angleDeg;
  NEEDLE_PHYSICS.velocity += (slice.angleDeg > NEEDLE_PHYSICS.currentDeg ? 3.5 : -2.5);

  const hud = document.getElementById("hudGearPill");
  if (hud) {
    hud.textContent = slice.gearName;
    hud.classList.remove("gear-punch");
    void hud.offsetWidth;
    hud.classList.add("gear-punch");
  }
}

function initCockpitParticles() {
  const canvas = document.getElementById("fxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const particles = Array.from({ length: 34 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1 + Math.random() * 1.8,
    speedY: 0.35 + Math.random() * 0.9,
    driftX: (Math.random() - 0.5) * 0.35,
    alpha: 0.2 + Math.random() * 0.55
  }));

  function renderParticles() {
    ctx.clearRect(0, 0, width, height);
    const isRedline = ACTIVE_VIEW === "fuorigiri";
    const speedMult = isRedline ? 3.4 : 1.0;

    particles.forEach((p) => {
      p.y -= p.speedY * speedMult;
      p.x += p.driftX * (isRedline ? 2.2 : 1);

      if (p.y < -10) {
        p.y = height + 10;
        p.x = Math.random() * width;
      }
      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;

      ctx.beginPath();
      if (isRedline) {
        ctx.strokeStyle = `rgba(255, ${60 + Math.floor(Math.random() * 80)}, 40, ${p.alpha})`;
        ctx.lineWidth = p.r;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.driftX * 6, p.y + 14);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(0, 240, 255, ${p.alpha * 0.7})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    requestAnimationFrame(renderParticles);
  }
  requestAnimationFrame(renderParticles);
}

function switchView(viewId) {
  const vis = APP_STATE.appConfig.sezioniVisibili || {};
  if (vis[viewId] === false) {
    alert("Questa sezione è momentaneamente disattivata dalla Direzione Gara.");
    return;
  }
  ACTIVE_VIEW = viewId;
  NEEDLE_PHYSICS.scrollBoostDeg = 0;
  document.querySelectorAll(".page-view").forEach((sec) => {
    sec.classList.toggle("active", sec.id === "view-" + viewId);
  });

  const flash = document.getElementById("slipstreamFlash");
  if (flash) {
    flash.classList.remove("fire");
    void flash.offsetWidth;
    flash.classList.add("fire");
  }

  updateTachometerUI(viewId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setEngineMap(mapName) {
  document.body.classList.remove("map-road", "map-sport", "map-race");
  document.body.classList.add("map-" + mapName);
  localStorage.setItem(STORAGE_KEYS.MAP, mapName);
  const lbl = document.getElementById("activeMapLabel");
  if (lbl) lbl.textContent = mapName.toUpperCase();
  document.querySelectorAll(".map-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-map") === mapName);
  });
}

function switchAuthMode(mode) {
  const loginBox = document.getElementById("authLoginBox");
  const regBox = document.getElementById("authRegisterBox");
  const tLog = document.getElementById("tabAuthLogin");
  const tReg = document.getElementById("tabAuthReg");
  if (mode === "login") {
    loginBox.style.display = "block";
    regBox.style.display = "none";
    tLog.className = "btn-plasma";
    tReg.className = "btn-outline-glass";
  } else {
    loginBox.style.display = "none";
    regBox.style.display = "block";
    tLog.className = "btn-outline-glass";
    tReg.className = "btn-plasma";
  }
}

async function doLogin() {
  const user = (document.getElementById("inUser").value || "").trim().toLowerCase();
  const pass = (document.getElementById("inPass").value || "").trim();
  const base = getWorkerUrl();

  if (!user || !pass) {
    alert("Inserisci username e password.");
    return;
  }

  if (!base) {
    alert("Worker Cloudflare non configurato in dati.js.");
    return;
  }

  try {
    const res = await fetch(base + "/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "member", username: user, password: pass })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.ok) {
        if (data.member) {
          APP_STATE.membri[user] = { ...(APP_STATE.membri[user] || {}), ...data.member };
        }
        CURRENT_SESSION = { logged: true, username: user, isGuest: false };
        saveSession();
        saveState();
        closePop("loginPop");
        renderAll();
        return;
      }
    }
    alert("Credenziali non valide. Controlla username e password.");
  } catch (e) {
    alert("Errore di connessione al server. Riprova tra poco.");
  }
}

function enterAsGuest() {
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
  saveSession();
  closePop("loginPop");
  renderAll();
}

function doLogout() {
  CURRENT_SESSION = { logged: false, username: "ospite", isGuest: true };
  saveSession();
  renderAll();
}

async function doRegisterMember() {
  const nome = (document.getElementById("regNome").value || "").trim();
  const username = (document.getElementById("regUser").value || "").trim().toLowerCase();
  const password = (document.getElementById("regPass").value || "").trim();
  if (!nome || !username || !password) {
    alert("Compila tutti i campi per inviare la richiesta.");
    return;
  }
  if (APP_STATE.membri[username]) {
    alert("Questo nome utente è già registrato.");
    return;
  }
  const reqObj = {
    nome,
    username,
    password,
    date: new Date().toLocaleDateString("it-IT")
  };
  const safeLocalReq = { nome, username, date: reqObj.date };
  APP_STATE.pendingMembers.push(safeLocalReq);
  saveState();
  await sendWorkerAction("member_request", reqObj, true);
  closePop("loginPop");
  alert("Richiesta inviata alla Direzione Gara F.G.B.! Appena approvata potrai accedere.");
}

function renderTopBarAndBanners() {
  const topIg = document.getElementById("topIg");
  if (topIg) topIg.href = APP_STATE.instagramUrl;

  const loginBtn = document.getElementById("topLoginBtn");
  const outBtn = document.getElementById("outBtn");
  const m = getCurrentMember();
  if (m) {
    loginBtn.textContent = m.nickname || m.nome.split(" ")[0];
    outBtn.style.display = "inline-block";
  } else {
    loginBtn.textContent = "Accedi";
    outBtn.style.display = "none";
  }

  const pitMount = document.getElementById("pitBoardMount");
  if (pitMount) {
    if (APP_STATE.pitBoard && APP_STATE.pitBoard.attivo) {
      pitMount.innerHTML = `
        <div class="race-card" style="border-color: var(--gp-red); background: linear-gradient(135deg, rgba(60,10,14,0.95), rgba(14,16,25,0.98));">
          <div class="row-between">
            <div class="item-title" style="color:#ff6b6b;">DIREZIONE GARA · ${esc(APP_STATE.pitBoard.titolo || "AVVISO LIVE")}</div>
            <span class="pill-tag red">LIVE</span>
          </div>
          <p class="item-desc" style="color:#fff; margin-bottom:0;">${esc(APP_STATE.pitBoard.messaggio)}</p>
        </div>
      `;
    } else {
      pitMount.innerHTML = "";
    }
  }

  const taskMount = document.getElementById("memberTaskReminderMount");
  const fabDot = document.getElementById("quickFabDot");
  if (taskMount) {
    if (!CURRENT_SESSION.logged) {
      taskMount.innerHTML = "";
      if (fabDot) fabDot.style.display = "none";
    } else {
      const u = CURRENT_SESSION.username;
      const hasVotedMeta = Boolean(APP_STATE.votiPerUtente[u]);
      const p = APP_STATE.presenzeSettimana;
      const hasRsvp = Boolean((p.venerdi && p.venerdi[u]) || (p.sabato && p.sabato[u]) || (p.domenica && p.domenica[u]));
      if (hasVotedMeta && hasRsvp) {
        if (fabDot) fabDot.style.display = "none";
        taskMount.innerHTML = `
          <div class="race-card task-alert-card done" style="padding:10px 14px;">
            <div class="row-between">
              <div style="font-size:0.78rem; font-weight:800; color:var(--spia-green);">Compito Settimanale Completato · Voto Meta &amp; Presenza Registrati ✓</div>
              <span class="pill-tag green">OK</span>
            </div>
          </div>
        `;
      } else {
        if (fabDot) fabDot.style.display = "flex";
        const missing = [];
        if (!hasVotedMeta) missing.push("Voto Meta Domenica");
        if (!hasRsvp) missing.push("Conferma Presenza Weekend");
        taskMount.innerHTML = `
          <div class="race-card task-alert-card">
            <div class="row-between">
              <div class="item-title" style="color:var(--spia-yellow); font-size:0.86rem;">Azione Richiesta Pilota · ${esc(missing.join(" + "))}</div>
              <span class="pill-tag gold">Obbligatorio Membri</span>
            </div>
            <p class="item-desc" style="margin:4px 0 8px;">Come membro F.G.B. ricorda di esprimere il tuo voto per organizzare al meglio puntelli e uscite.</p>
            <button class="btn-plasma" style="padding:7px 12px; font-size:0.74rem;" onclick="quickJumpTo('eventi', 'bachecaPollMount')">Vai subito a Votare</button>
          </div>
        `;
      }
    }
  }
}

function renderHomeShowcase() {
  const cfg = APP_STATE.appConfig;
  const sc = cfg.clubShowcase;
  const m = getCurrentMember();
  const totalMembers = Object.keys(APP_STATE.membri).length;
  const totalSponsors = (APP_STATE.sponsor || []).length;
  const isFuorigiri = m && m.spyLevel === "green";

  const heroMount = document.getElementById("homeHeroMount");
  if (heroMount) {
    const statusLabel = !m
      ? "Modalità Ospite · Scopri il Club"
      : isFuorigiri
        ? "Status FUORIGIRI 6+ Attivo"
        : "Grado Rider Maglia Attivo";

    const ledClass = !m ? "led-cyan" : isFuorigiri ? "led-green" : "led-yellow";

    heroMount.innerHTML = `
      <div class="hero-2030">
        <span class="hero-kicker">${esc(cfg.heroKicker)}</span>
        <div class="hero-logo-ring">
          <div class="hero-logo-inner">
            <img src="logo-fgb.png" alt="F.G.B." onerror="this.style.display='none';" />
          </div>
        </div>
        <h1 class="hero-welcome">${esc(cfg.heroTitlePrefix)} <span>Fuori Giri Bikers</span></h1>
        <p class="hero-sub">${esc(cfg.heroSubtitle)}</p>

        <div class="func-spie-bar">
          <span class="f-spia ${ledClass}" onclick="switchView('${m ? "cruscotto" : "fuorigiri"}')">
            <span class="f-spia-led"></span> ${esc(statusLabel)}
          </span>
          <span class="f-spia led-red" onclick="switchView('fuorigiri')">
            <span class="f-spia-led"></span> Marcia 6+ FUORIGIRI
          </span>
        </div>

        <div class="kpi-showcase-grid">
          <div class="kpi-box">
            <span class="kpi-val num">${esc(sc.kpiAnni)}</span>
            <span class="kpi-lbl">Attività Club</span>
            <span class="kpi-sub">${esc(sc.kpiAnniSub)}</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-val num">${totalMembers}</span>
            <span class="kpi-lbl">Membri Attivi</span>
            <span class="kpi-sub">Squadra Ufficiale</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-val num">${esc(sc.kpiUsciteTotali)}</span>
            <span class="kpi-lbl">Uscite &amp; Raduni</span>
            <span class="kpi-sub">${esc(sc.kpiUsciteSub)}</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-val num">${totalSponsors}</span>
            <span class="kpi-lbl">Partner Ufficiali</span>
            <span class="kpi-sub">Convenzioni Attive</span>
          </div>
        </div>

        <div class="quick-nav-grid">
          <button class="quick-nav-btn primary" onclick="switchView('eventi')">Sondaggi &amp; Roadbook</button>
          <button class="quick-nav-btn" onclick="switchView('sponsor')">Partner &amp; Mercatino</button>
        </div>
      </div>
    `;
  }

  const showcaseMount = document.getElementById("clubShowcaseMount");
  if (showcaseMount) {
    const waSponsorText = encodeURIComponent("Ciao Staff Fuori Giri Bikers! Ho visitato il vostro Digital Cockpit e vorrei informazioni per diventare Partner / Sponsor del club.");
    const waGroupLink = APP_STATE.whatsappGroupUrl || `https://wa.me/${APP_STATE.whatsappNumero}`;
    showcaseMount.innerHTML = `
      <div class="race-card showcase-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title" style="color:var(--gp-orange);">${esc(sc.titolo)}</div>
          <span class="pill-tag gold">${esc(sc.badge)}</span>
        </div>
        <p class="item-desc">${esc(sc.descrizione)}</p>
        <div style="margin:8px 0 12px;">
          ${(sc.puntiForza || []).map((pt) => `
            <div class="showcase-bullet">
              <span class="showcase-bullet-dot"></span>
              <span>${esc(pt)}</span>
            </div>
          `).join("")}
        </div>
        <div class="grid-rsvp-btns">
          <a href="${esc(waGroupLink)}" target="_blank" rel="noopener" class="btn-plasma">Gruppo WhatsApp ↗</a>
          <a href="https://wa.me/${esc(APP_STATE.whatsappNumero)}?text=${waSponsorText}" target="_blank" rel="noopener" class="btn-outline-glass">Diventa Partner F.G.B.</a>
        </div>
      </div>
    `;
  }

  const previewMount = document.getElementById("homePartnersPreviewMount");
  if (previewMount) {
    const list = APP_STATE.sponsor || [];
    previewMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Partner &amp; Sponsor Ufficiali</div>
          <button class="pill-access" onclick="switchView('sponsor')">Vedi Convenzioni</button>
        </div>
        <div class="sponsor-preview-grid">
          ${list.map((sp) => {
            const initials = (sp.nome || "FG").slice(0, 2).toUpperCase();
            const logoHtml = sp.logoUrl
              ? `<img src="${esc(sp.logoUrl)}" alt="Logo ${esc(sp.nome)}" class="sponsor-logo-badge" />`
              : `<div class="sponsor-logo-fallback">${esc(initials)}</div>`;
            const bannerHtml = sp.fotoUrl
              ? `<img src="${esc(sp.fotoUrl)}" alt="${esc(sp.nome)}" class="sponsor-preview-banner" />`
              : "";
            return `
              <div class="sponsor-preview-card">
                ${bannerHtml}
                <div style="padding:10px;">
                  <div class="sponsor-header-flex">
                    ${logoHtml}
                    <div>
                      <div style="font-size:0.88rem; font-weight:900; color:#fff;">${esc(sp.nome)}</div>
                      <div style="font-size:0.68rem; color:var(--gp-cyan); font-weight:700;">${esc(sp.categoria)}</div>
                    </div>
                  </div>
                  <p class="item-desc" style="margin:8px 0 6px; font-size:0.76rem;">${esc(sp.descrizione)}</p>
                  <span class="pill-tag green">Convenzione Attiva</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  const mktPreview = document.getElementById("homeMercatinoPreviewMount");
  if (mktPreview) {
    if (cfg.mercatinoAttivo === false) {
      mktPreview.innerHTML = "";
    } else {
      const items = (APP_STATE.mercatinoApprovati || []).filter((it) => it.approvato !== false);
      mktPreview.innerHTML = `
        <div class="race-card" style="border-color: rgba(0, 240, 255, 0.35);">
          <div class="row-between" style="margin-bottom:6px;">
            <div class="item-title">Mercatino Bikers F.G.B.</div>
            <span class="pill-tag num">${items.length} Annunci Verificati</span>
          </div>
          <p class="item-desc" style="margin-bottom:8px;">Cerchi un casco, uno scarico o una moto nel gruppo? Consulta gli annunci approvati dallo Staff o pubblica il tuo.</p>
          <div class="grid-rsvp-btns" style="margin-top:0;">
            <button class="btn-plasma" style="padding:8px 10px; font-size:0.74rem;" onclick="switchView('sponsor')">Esplora Annunci</button>
            <button class="btn-outline-glass" style="padding:8px 10px; font-size:0.74rem;" onclick="openPop('mercatinoPop')">+ Vendi / Pubblica</button>
          </div>
        </div>
      `;
    }
  }

  const newsMount = document.getElementById("motorsportNewsMount");
  if (newsMount) {
    const news = APP_STATE.notizieMotorsport || [];
    newsMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Paddock News · Motorsport Live</div>
          <span class="pill-tag red">MotoGP · SBK</span>
        </div>
        ${news.map((n, idx) => `
          <div style="padding:10px; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
            <div class="row-between">
              <span class="pill-tag">${esc(n.categoria || "Motorsport")}</span>
              <span style="font-size:0.68rem; color:var(--muted); font-weight:700;">${esc(n.fonteNome || n.data || "")}</span>
            </div>
            <div style="font-size:0.88rem; font-weight:900; color:#fff; margin-top:6px;">${esc(n.titolo)}</div>
            <p class="item-desc" style="margin:4px 0 8px;">${esc(n.riassunto)}</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn-plasma" style="padding:6px 11px; font-size:0.72rem;" onclick="openNewsModal(${idx})">Leggi Articolo Completo</button>
              ${n.urlEsterno ? `<a href="${esc(n.urlEsterno)}" target="_blank" rel="noopener" class="btn-outline-glass" style="padding:6px 11px; font-size:0.72rem;">Fonte Ufficiale ↗</a>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  const photoRadar = document.getElementById("photographersRadarMount");
  if (photoRadar) {
    const list = APP_STATE.fotografiVerificati || [];
    if (!list.length) {
      photoRadar.innerHTML = "";
    } else {
      photoRadar.innerHTML = `
        <div class="race-card" style="border-color: rgba(0, 230, 118, 0.35);">
          <div class="row-between" style="margin-bottom:6px;">
            <div class="item-title">Radar Fotografi Weekend</div>
            <span class="pill-tag green">Integrato nel Sondaggio</span>
          </div>
          <p class="item-desc" style="margin-bottom:6px;">Gli spot attivi qui sotto aggiornano automaticamente il Sondaggio Domenica.</p>
          ${list.map((f) => `
            <div class="row-between" style="padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.07);">
              <div>
                <div style="font-size:0.84rem; font-weight:800; color:#fff;">${esc(f.nome)}</div>
                <div style="font-size:0.72rem; color:var(--spia-green); font-weight:700;">Spot: ${esc(f.spot)} · ${esc(f.orario)}</div>
              </div>
              ${f.instagram ? `<a href="${esc(f.instagram)}" target="_blank" rel="noopener" class="pill-social">Instagram ↗</a>` : ""}
            </div>
          `).join("")}
        </div>
      `;
    }
  }

  const alboMount = document.getElementById("alboOroMount");
  if (alboMount) {
    const past = APP_STATE.eventiPassati || [];
    alboMount.innerHTML = past.map((ev, idx) => {
      const extraPhotosCount = Array.isArray(ev.galleriaFoto) ? ev.galleriaFoto.length : 0;
      const totalPhotos = (ev.fotoUrl ? 1 : 0) + extraPhotosCount;
      return `
        <div onclick="openPastEventModal(${idx})" style="cursor:pointer; padding:12px; border-radius:14px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
          ${ev.fotoUrl ? `<img src="${esc(ev.fotoUrl)}" alt="${esc(ev.titolo)}" class="partner-hero-img" style="margin-bottom:8px;" />` : ""}
          <div class="row-between">
            <div style="font-size:0.9rem; font-weight:900; color:#fff;">${esc(ev.titolo)}</div>
            <span class="pill-tag gold">${esc(ev.data)}</span>
          </div>
          <div class="row-between" style="margin-top:3px;">
            <span style="font-size:0.74rem; color:var(--gp-cyan);">${esc(ev.luogo)}</span>
            <span style="font-size:0.7rem; color:var(--spia-green); font-weight:800;">Apri Racconto &amp; Foto (${totalPhotos}) ↗</span>
          </div>
          <p class="item-desc" style="margin:6px 0 0;">${esc(ev.descrizione)}</p>
        </div>
      `;
    }).join("");
  }

  const galMount = document.getElementById("homeGalleryMount");
  if (galMount) {
    const photos = APP_STATE.galleryMomenti || [];
    if (!photos.length) {
      galMount.innerHTML = `<p class="item-desc" style="margin-bottom:0;">Nessuno scatto pubblicato ancora. Invia la prima foto dell'uscita!</p>`;
    } else {
      galMount.innerHTML = `<div class="gallery-grid">` + photos.map((p) => `
        <div class="gallery-card">
          <img src="${esc(p.img)}" alt="${esc(p.titolo)}" onclick="openLightbox('${esc(p.img)}', '${esc(p.titolo)}')" />
          <div class="gallery-meta">
            <div style="font-size:0.82rem; font-weight:800; color:#fff;">${esc(p.titolo)}</div>
            <div style="font-size:0.7rem; color:var(--muted);">Scatto di ${esc(p.autore || "Rider F.G.B.")}</div>
          </div>
        </div>
      `).join("") + `</div>`;
    }
  }
}

function openNewsModal(idx) {
  const n = (APP_STATE.notizieMotorsport || [])[idx];
  if (!n) return;
  document.getElementById("newsPopTitle").textContent = n.titolo;
  document.getElementById("newsPopMeta").textContent = `${n.categoria || "Motorsport"} · ${n.fonteNome || ""} ${n.data ? `(${n.data})` : ""}`;
  document.getElementById("newsPopBody").innerHTML = `
    <div style="white-space:pre-line; line-height:1.55; font-size:0.84rem; color:#e2e8f0;">${esc(n.contenuto || n.riassunto)}</div>
    ${n.urlEsterno ? `<a href="${esc(n.urlEsterno)}" target="_blank" rel="noopener" class="btn-plasma" style="width:100%; margin-top:10px;">Apri Fonte Ufficiale ${esc(n.fonteNome || "")} ↗</a>` : ""}
  `;
  openPop("newsPop");
}

function openPastEventModal(idx) {
  const ev = (APP_STATE.eventiPassati || [])[idx];
  if (!ev) return;
  document.getElementById("newsPopTitle").textContent = ev.titolo;
  document.getElementById("newsPopMeta").textContent = `${ev.data} · ${ev.luogo}`;

  const allPhotos = [];
  if (ev.fotoUrl) allPhotos.push(ev.fotoUrl);
  if (Array.isArray(ev.galleriaFoto)) {
    ev.galleriaFoto.forEach((src) => {
      if (src && !allPhotos.includes(src)) allPhotos.push(src);
    });
  }

  let html = `<div style="white-space:pre-line; line-height:1.55; font-size:0.84rem; color:#e2e8f0; margin-bottom:12px;">${esc(ev.racconto || ev.descrizione)}</div>`;

  if (allPhotos.length) {
    html += `<div style="font-size:0.74rem; font-weight:800; color:var(--gp-cyan); text-transform:uppercase; margin-bottom:8px;">Gallery Evento (${allPhotos.length} foto — tocca per ingrandire)</div>`;
    html += `<div class="gallery-grid" style="margin-bottom:8px;">` + allPhotos.map((src, i) => `
      <div class="gallery-card">
        <img src="${esc(src)}" alt="${esc(ev.titolo)} #${i + 1}" onclick="openLightbox('${esc(src)}', '${esc(ev.titolo)} — Foto ${i + 1}')" />
      </div>
    `).join("") + `</div>`;
  }

  document.getElementById("newsPopBody").innerHTML = html;
  openPop("newsPop");
}

function filterMercatinoCat(cat) {
  ACTIVE_MKT_CAT = cat;
  renderPartnerAndMerch();
}

async function submitMercatinoItem() {
  const titolo = document.getElementById("mktTitolo").value.trim();
  const categoria = document.getElementById("mktCategoria").value;
  const prezzo = document.getElementById("mktPrezzo").value.trim();
  const descrizione = document.getElementById("mktDesc").value.trim();
  const venditore = document.getElementById("mktVenditore").value.trim();
  const contattoWa = document.getElementById("mktWhatsapp").value.replace(/\D/g, "");

  if (!titolo || !prezzo || !venditore || !contattoWa) {
    alert("Compila almeno Titolo, Prezzo, il tuo Nome e il numero WhatsApp.");
    return;
  }

  const file = document.getElementById("mktFotoFile").files[0];
  const fotoUrl = file ? await compressImageFile(file, 900, 0.72) : "";

  const newItem = {
    id: "mkt_" + Date.now(),
    titolo,
    categoria,
    prezzo,
    descrizione: descrizione || "Contatta il venditore per dettagli.",
    venditore,
    contattoWa,
    fotoUrl,
    data: new Date().toLocaleDateString("it-IT"),
    approvato: false
  };

  APP_STATE.mercatinoPending.unshift(newItem);
  saveState();
  await sendWorkerAction("mercatino_add", newItem, true);

  ["mktTitolo", "mktPrezzo", "mktDesc", "mktVenditore", "mktWhatsapp"].forEach((id) => {
    document.getElementById(id).value = "";
  });
  document.getElementById("mktFotoFile").value = "";
  closePop("mercatinoPop");
  alert("Annuncio inviato allo Staff F.G.B.! Appena approvato comparirà nel Mercatino.");
}

async function contactMercatinoSeller(itemId) {
  const item = (APP_STATE.mercatinoApprovati || []).find((x) => x.id === itemId);
  if (!item) return;

  const m = getCurrentMember();
  const buyerName = m ? `${m.nome} (@${CURRENT_SESSION.username})` : "Visitatore Ospite";
  const logEntry = {
    itemId: item.id,
    itemTitolo: item.titolo,
    venditore: item.venditore,
    interessato: buyerName,
    timestamp: new Date().toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
  };

  if (!APP_STATE.mercatinoInteractions) APP_STATE.mercatinoInteractions = [];
  APP_STATE.mercatinoInteractions.unshift(logEntry);
  saveState();
  await sendWorkerAction("mercatino_contact", logEntry, false);

  const waNum = (item.contattoWa || APP_STATE.whatsappNumero).replace(/\D/g, "");
  const msg = encodeURIComponent(`Ciao ${item.venditore}! Ho visto il tuo annuncio "${item.titolo}" (${item.prezzo}) sul Mercatino dell'app Fuori Giri Bikers. È ancora disponibile?`);
  window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
}

function getCombinedSundayMete() {
  const baseMete = (APP_STATE.meteDomenicaDefault || [])
    .filter((m) => m.attivaSondaggio !== false)
    .map((m) => ({ ...m, photographers: [], isAutoSpot: false }));

  const photographers = APP_STATE.fotografiVerificati || [];
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  photographers.forEach((ph, idx) => {
    const spotRaw = (ph.spot || "").trim();
    if (!spotRaw) return;
    const spotNorm = norm(spotRaw);

    const matched = baseMete.find((m) => {
      const mNorm = norm(m.nome);
      return mNorm.includes(spotNorm) || spotNorm.includes(mNorm);
    });

    if (matched) {
      matched.photographers.push(ph);
    } else {
      const slug = spotNorm || ("spot" + idx);
      const autoId = "meta_photo_" + slug;
      const existingAuto = baseMete.find((m) => m.id === autoId);
      if (existingAuto) {
        existingAuto.photographers.push(ph);
      } else {
        baseMete.push({
          id: autoId,
          nome: spotRaw,
          ritrovo: (APP_STATE.eventiSettimanaliConfig && APP_STATE.eventiSettimanaliConfig.domenicaDefaultOra) || "Ore 09:00 · Carrefour / Rossotono (Aversa)",
          dettagli: `Spot fotografo attivo questo weekend (${ph.orario || "mattina"}).`,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spotRaw)}`,
          attivaSondaggio: true,
          photographers: [ph],
          isAutoSpot: true
        });
      }
    }
  });

  return baseMete;
}

function renderWeeklyPollsAndRsvp() {
  const mete = getCombinedSundayMete();
  const votesMap = APP_STATE.votiDomenica || {};
  const userChoice = CURRENT_SESSION.logged ? APP_STATE.votiPerUtente[CURRENT_SESSION.username] : null;

  let totalVotes = 0;
  mete.forEach((m) => { totalVotes += Number(votesMap[m.id] || 0); });

  const pollHtml = `
    <div class="race-card">
      <div class="row-between">
        <div class="item-title">Sondaggio Meta Domenica</div>
        <span class="pill-tag num">${totalVotes} voti</span>
      </div>
      <p class="item-desc">
        ${CURRENT_SESSION.logged
          ? "Compito Pilota: seleziona la tua preferenza per l'uscita domenicale (puntello ore 09:00 Carrefour / Rossotono Aversa)."
          : "Accesso Ospite: puoi seguire i risultati in diretta. Il voto è riservato ai membri F.G.B."}
      </p>
      ${mete.map((meta) => {
        const count = Number(votesMap[meta.id] || 0);
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isVoted = userChoice === meta.id;
        const hasPhoto = meta.photographers && meta.photographers.length > 0;
        const photoLabel = hasPhoto
          ? meta.photographers.map((p) => `${p.nome} (${p.orario || "live"})`).join(" · ")
          : "";

        return `
          <div class="vote-option-row ${isVoted ? "voted" : ""}" style="${hasPhoto ? "border-color: rgba(0, 230, 118, 0.45);" : ""}">
            <div class="row-between">
              <strong style="font-size:0.86rem; color:#fff;">${esc(meta.nome)}</strong>
              <span class="num" style="font-size:0.74rem; color:var(--gp-cyan); font-weight:800;">${count} voti (${pct}%)</span>
            </div>
            ${hasPhoto ? `
              <div style="margin-top:4px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                <span class="pill-tag green">${meta.isAutoSpot ? "SPOT FOTOGRAFO WEEKEND" : "FOTOGRAFO IN CURVA"}</span>
                <span style="font-size:0.7rem; color:var(--spia-green); font-weight:700;">${esc(photoLabel)}</span>
              </div>
            ` : ""}
            <div style="font-size:0.72rem; color:var(--muted); margin-top:3px;">${esc(meta.ritrovo)}</div>
            <div style="font-size:0.72rem; color:var(--text); margin-top:2px;">${esc(meta.dettagli)}</div>
            <div class="vote-bar-track"><div class="vote-bar-fill" style="width:${pct}%;"></div></div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
              ${CURRENT_SESSION.logged
                ? `<button class="${isVoted ? "btn-plasma" : "btn-outline-glass"}" style="padding:6px 12px; font-size:0.74rem;" onclick="voteSundayMeta('${esc(meta.id)}')">${isVoted ? "Votato ✓" : "Vota questa Meta"}</button>`
                : `<button class="btn-outline-glass" style="padding:6px 12px; font-size:0.74rem;" onclick="openPop('loginPop')">Accedi come Membro per Votare</button>`
              }
              ${meta.mapsUrl ? `<a href="${esc(meta.mapsUrl)}" target="_blank" rel="noopener" class="pill-social">Apri Itinerario Maps ↗</a>` : ""}
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  const wCfg = APP_STATE.eventiSettimanaliConfig;
  const p = APP_STATE.presenzeSettimana;
  const u = CURRENT_SESSION.username;

  function getYesList(dayObj) {
    return Object.entries(dayObj || {})
      .filter(([, v]) => v === "yes")
      .map(([uname]) => {
        const mem = APP_STATE.membri[uname];
        return mem ? (mem.nickname || mem.nome.split(" ")[0]) : uname;
      });
  }

  const rsvpHtml = `
    <div class="race-card">
      <div class="row-between">
        <div class="item-title">Conferma Presenza Settimanale</div>
        <span class="pill-tag">${esc(wCfg.settimana)}</span>
      </div>
      ${["venerdi", "sabato", "domenica"].map((dayKey) => {
        const title = dayKey === "venerdi" ? wCfg.venerdi.titolo : dayKey === "sabato" ? wCfg.sabato.titolo : "Domenica Uscita Ufficiale";
        const sub = dayKey === "venerdi" ? wCfg.venerdi.orario : dayKey === "sabato" ? wCfg.sabato.orario : wCfg.domenicaDefaultOra;
        const yesNames = getYesList(p[dayKey]);
        const myStatus = CURRENT_SESSION.logged && p[dayKey] ? p[dayKey][u] : null;
        return `
          <div style="padding:10px; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
            <div class="row-between">
              <div>
                <div style="font-size:0.84rem; font-weight:800; color:#fff;">${esc(title)}</div>
                <div style="font-size:0.72rem; color:var(--muted);">${esc(sub)}</div>
              </div>
              <span class="pill-tag green num">${yesNames.length} presenti</span>
            </div>
            ${yesNames.length ? `<div class="rsvp-names-strip">Confermati: ${esc(yesNames.join(", "))}</div>` : ""}
            ${CURRENT_SESSION.logged ? `
              <div class="grid-rsvp-btns">
                <button class="${myStatus === "yes" ? "btn-plasma" : "btn-outline-glass"}" style="padding:7px;" onclick="setWeeklyRsvp('${dayKey}', 'yes')">Ci sarò ✓</button>
                <button class="${myStatus === "no" ? "btn-plasma" : "btn-outline-glass"}" style="padding:7px;" onclick="setWeeklyRsvp('${dayKey}', 'no')">Assente</button>
              </div>
            ` : `
              <div style="margin-top:6px; font-size:0.72rem; color:var(--muted);">Conferma presenza riservata ai membri F.G.B.</div>
            `}
          </div>
        `;
      }).join("")}
    </div>
  `;

  ["homeWeeklyPollMount", "bachecaPollMount"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = pollHtml;
  });
  ["homeWeeklyRsvpMount", "bachecaRsvpMount"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = rsvpHtml;
  });
}

async function voteSundayMeta(metaId) {
  if (!CURRENT_SESSION.logged) {
    openPop("loginPop");
    return;
  }
  const u = CURRENT_SESSION.username;
  const ok = await sendWorkerAction("vote_poll", { username: u, metaId }, true);
  if (!ok) {
    const prev = APP_STATE.votiPerUtente[u];
    if (prev && APP_STATE.votiDomenica[prev] > 0) {
      APP_STATE.votiDomenica[prev] -= 1;
    }
    APP_STATE.votiPerUtente[u] = metaId;
    APP_STATE.votiDomenica[metaId] = (APP_STATE.votiDomenica[metaId] || 0) + 1;
    saveState();
    renderAll();
  }
}

async function setWeeklyRsvp(dayKey, val) {
  if (!CURRENT_SESSION.logged) {
    openPop("loginPop");
    return;
  }
  const u = CURRENT_SESSION.username;
  const ok = await sendWorkerAction("rsvp", { username: u, dayKey, val }, true);
  if (!ok) {
    if (!APP_STATE.presenzeSettimana[dayKey]) APP_STATE.presenzeSettimana[dayKey] = {};
    APP_STATE.presenzeSettimana[dayKey][u] = val;
    saveState();
    renderAll();
  }
}

function renderRegolamentoAndSquadra() {
  const regMount = document.getElementById("regolamentoMount");
  if (regMount) {
    regMount.innerHTML = (APP_STATE.regolamento || []).map((r) => `
      <div class="race-card">
        <div class="rule-title">${esc(r.titolo)}</div>
        ${(r.punti || []).map((pt) => `<div class="rule-line">• ${esc(pt)}</div>`).join("")}
      </div>
    `).join("");
  }

  const sigMount = document.getElementById("handSignalsMount");
  if (sigMount) {
    sigMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Segnali di Gruppo in Marcia</div>
          <span class="pill-tag">Sicurezza Strada</span>
        </div>
        ${(APP_STATE.segnaliGruppo || []).map((s) => `
          <div style="padding:7px 0; border-bottom:1px solid rgba(255,255,255,0.06);">
            <div style="font-size:0.8rem; font-weight:800; color:#fff;">${esc(s.segnale)}</div>
            <div style="font-size:0.74rem; color:var(--gp-cyan);">${esc(s.significato)}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  const memMount = document.getElementById("membriMount");
  if (memMount) {
    const entries = Object.entries(APP_STATE.membri || {});
    memMount.innerHTML = `<div class="members-grid">` + entries.map(([, m]) => {
      const isTop = m.spyLevel === "green";
      const badgeHtml = isTop
        ? `<span class="pill-tag green">Status FUORIGIRI 6+</span>`
        : `<span class="pill-tag gold">Rider Maglia</span>`;
      const imgHtml = m.fotoMagliaUrl
        ? `<img src="${esc(m.fotoMagliaUrl)}" alt="${esc(m.nome)}" class="member-jersey-img" onclick="openLightbox('${esc(m.fotoMagliaUrl)}', '${esc(m.nome)}')" />`
        : `<div class="member-jersey-placeholder">Tessera ${esc(m.numeroTessera || "FGB")} · ${esc(m.moto || "Moto F.G.B.")}</div>`;
      return `
        <div class="member-card">
          ${imgHtml}
          <div class="row-between">
            <div class="member-name-line">${esc(m.nome)}</div>
            ${badgeHtml}
          </div>
          <div class="member-meta-line">${esc(m.moto || "")} ${m.motoAnno ? `(${esc(m.motoAnno)})` : ""}</div>
          <div class="spec-pills">
            ${m.motoScarico ? `<span class="spec-pill">Scarico: ${esc(m.motoScarico)}</span>` : ""}
            ${m.motoGomme ? `<span class="spec-pill">Gomme: ${esc(m.motoGomme)}</span>` : ""}
          </div>
          ${m.motoMod ? `<div class="member-bio-line">Setup: ${esc(m.motoMod)}</div>` : ""}
          ${m.bio ? `<div class="member-bio-line">${esc(m.bio)}</div>` : ""}
          ${(m.medaglie && m.medaglie.length) ? `
            <div class="medal-strip">
              ${m.medaglie.map((med) => `<span class="medal-badge">★ ${esc(med)}</span>`).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }).join("") + `</div>`;
  }
}

function getPrivateBoxData(username) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MY_BOX + "_" + username);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    gommeModello: "",
    pressioneAnt: "2.3",
    pressionePost: "2.5",
    kmAttuali: "",
    kmCambioGomme: "",
    kmTagliando: "",
    scadenzaAssicurazione: "",
    scadenzaRevisione: "",
    noteMeccaniche: ""
  };
}

function savePrivateBoxData() {
  if (!CURRENT_SESSION.logged) return;
  const u = CURRENT_SESSION.username;
  const data = {
    gommeModello: document.getElementById("boxGomme").value,
    pressioneAnt: document.getElementById("boxPressAnt").value,
    pressionePost: document.getElementById("boxPressPost").value,
    kmAttuali: document.getElementById("boxKmAttuali").value,
    kmCambioGomme: document.getElementById("boxKmGomme").value,
    kmTagliando: document.getElementById("boxKmTagliando").value,
    scadenzaAssicurazione: document.getElementById("boxAssic").value,
    scadenzaRevisione: document.getElementById("boxRev").value,
    noteMeccaniche: document.getElementById("boxNote").value
  };
  localStorage.setItem(STORAGE_KEYS.MY_BOX + "_" + u, JSON.stringify(data));
  renderCockpitAndBox();
  alert("Dati privati de Il Mio Box salvati sul tuo dispositivo!");
}

function daysUntilDate(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr + "T00:00:00");
  if (isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

function renderCockpitAndBox() {
  const m = getCurrentMember();
  const cockpitMount = document.getElementById("cockpitMount");
  const editorMount = document.getElementById("profileEditorMount");
  const statsMount = document.getElementById("riderStatsMount");
  const boxMount = document.getElementById("myBoxMount");
  const preRideMount = document.getElementById("preRideCheckMount");

  if (!m) {
    if (cockpitMount) {
      cockpitMount.innerHTML = `
        <div class="race-card" style="text-align:center;">
          <div class="item-title">Area Riservata Piloti F.G.B.</div>
          <p class="item-desc">Accedi con le tue credenziali per aprire il tuo Passaporto Olografico, le statistiche personali e la sezione privata <strong>Il Mio Box</strong>.</p>
          <button class="btn-plasma" onclick="openPop('loginPop')">Accedi o Richiedi Account</button>
        </div>
      `;
    }
    if (editorMount) editorMount.innerHTML = "";
    if (statsMount) statsMount.innerHTML = "";
    if (boxMount) boxMount.innerHTML = "";
    if (preRideMount) preRideMount.innerHTML = "";
    return;
  }

  const u = CURRENT_SESSION.username;
  const isTop = m.spyLevel === "green";
  const pct = isTop ? 100 : 55;
  const strokeDash = 220 - (220 * pct) / 100;
  const tesseraCode = m.numeroTessera || "FGB";

  if (cockpitMount) {
    cockpitMount.innerHTML = `
      <div class="holo-license ${isTop ? "stato-verde" : ""}">
        <div class="cluster-top">
          <span class="spia-pill num" title="Tocca per copiare" onclick="copyTesseraCode('${esc(tesseraCode)}', this)">PASSAPORTO · ${esc(tesseraCode)} (Copia)</span>
          <span class="live-badge">Scad. ${esc(m.scadenzaPassaporto || "2028-12-31")}</span>
        </div>
        <div class="rider-hero-row">
          <div class="arc-wrap">
            <svg viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" />
              <circle cx="40" cy="40" r="35" fill="none" stroke="${isTop ? "#00e676" : "#ffd000"}" stroke-width="6"
                stroke-dasharray="220" stroke-dashoffset="${strokeDash}" transform="rotate(-90 40 40)" stroke-linecap="round" />
            </svg>
            <div class="arc-label">
              <span class="arc-val num">${pct}%</span>
              <span class="arc-sub">${isTop ? "6+ MAX" : "MAGLIA"}</span>
            </div>
          </div>
          <div>
            <div class="rider-name">${esc(m.nome)}</div>
            <div class="rider-bike">${esc(m.moto || "Moto non inserita")} ${m.motoAnno ? `(${esc(m.motoAnno)})` : ""}</div>
            <div class="discount-callout">${isTop ? "Status FUORIGIRI 6+ Attivo · Sconti Massimi" : "Grado Rider Maglia Attivo"}</div>
          </div>
        </div>
        <div class="tank-quote">
          <div class="tank-quote-title">SETUP MOTO PUBBLICO</div>
          <div class="tank-quote-text">${esc(m.motoMod || "Configurazione standard")}</div>
        </div>
        ${(m.medaglie && m.medaglie.length) ? `
          <div class="medal-strip">
            ${m.medaglie.map((med) => `<span class="medal-badge">★ ${esc(med)}</span>`).join("")}
          </div>
        ` : ""}
        <div class="cluster-btns">
          <button class="btn-plasma" onclick="openScontrinoModal()">Invia Scontrino Partner</button>
          <button class="btn-outline-glass" onclick="switchView('fuorigiri')">Vantaggi FUORIGIRI 6+</button>
        </div>
      </div>
    `;
  }

  const p = APP_STATE.presenzeSettimana;
  const confCount = ["venerdi", "sabato", "domenica"].filter((d) => p[d] && p[d][u] === "yes").length;
  const hasVoted = Boolean(APP_STATE.votiPerUtente[u]);
  if (statsMount) {
    statsMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Telemetria &amp; Statistiche Pilota</div>
          <span class="pill-tag">Live</span>
        </div>
        <div class="box-grid">
          <div class="box-metric">
            <span class="box-metric-lbl">Presenze Settimana</span>
            <span class="box-metric-val num">${confCount} / 3 Uscite</span>
          </div>
          <div class="box-metric">
            <span class="box-metric-lbl">Sondaggio Domenica</span>
            <span class="box-metric-val">${hasVoted ? "Votato ✓" : "Da votare"}</span>
          </div>
        </div>
      </div>
    `;
  }

  const box = getPrivateBoxData(u);
  const dAssic = daysUntilDate(box.scadenzaAssicurazione);
  const dRev = daysUntilDate(box.scadenzaRevisione);
  const assicAlertClass = dAssic !== null ? (dAssic <= 15 ? "alert-danger" : dAssic <= 45 ? "alert-warn" : "") : "";
  const revAlertClass = dRev !== null ? (dRev <= 15 ? "alert-danger" : dRev <= 45 ? "alert-warn" : "") : "";

  if (boxMount) {
    boxMount.innerHTML = `
      <div class="race-card" style="border-color: rgba(0, 240, 255, 0.4);">
        <div class="row-between">
          <div class="item-title" style="color:var(--gp-cyan);">Il Mio Box Privato · Scadenze &amp; Manutenzione</div>
          <span class="pill-tag">Solo Tu</span>
        </div>
        <p class="item-desc">Sezione strettamente privata: questi dati restano sul tuo dispositivo per tenere sotto controllo gomme, km, assicurazione e revisione.</p>

        <div class="box-grid" style="margin-bottom:10px;">
          <div class="box-metric ${assicAlertClass}">
            <span class="box-metric-lbl">Assicurazione</span>
            <span class="box-metric-val num">${box.scadenzaAssicurazione ? `${esc(box.scadenzaAssicurazione)} (${dAssic} gg)` : "Non impostata"}</span>
          </div>
          <div class="box-metric ${revAlertClass}">
            <span class="box-metric-lbl">Revisione Ministeriale</span>
            <span class="box-metric-val num">${box.scadenzaRevisione ? `${esc(box.scadenzaRevisione)} (${dRev} gg)` : "Non impostata"}</span>
          </div>
          <div class="box-metric">
            <span class="box-metric-lbl">Km Attuali / Cambio Gomme</span>
            <span class="box-metric-val num">${esc(box.kmAttuali || "—")} km / ${esc(box.kmCambioGomme || "—")} km</span>
          </div>
          <div class="box-metric">
            <span class="box-metric-lbl">Pressioni Ant / Post</span>
            <span class="box-metric-val num">${esc(box.pressioneAnt || "2.3")} / ${esc(box.pressionePost || "2.5")} bar</span>
          </div>
        </div>

        <div class="grid-rsvp-btns">
          <div>
            <label class="field-lbl">Modello Gomme Montate</label>
            <input id="boxGomme" class="modern-input" type="text" value="${esc(box.gommeModello)}" placeholder="es. Metzeler Sportec M5" />
          </div>
          <div>
            <label class="field-lbl">Km Attuali Moto</label>
            <input id="boxKmAttuali" class="modern-input" type="number" value="${esc(box.kmAttuali)}" placeholder="es. 18500" />
          </div>
          <div>
            <label class="field-lbl">Km Prossimo Cambio Gomme</label>
            <input id="boxKmGomme" class="modern-input" type="number" value="${esc(box.kmCambioGomme)}" placeholder="es. 22000" />
          </div>
          <div>
            <label class="field-lbl">Km Prossimo Tagliando</label>
            <input id="boxKmTagliando" class="modern-input" type="number" value="${esc(box.kmTagliando)}" placeholder="es. 24000" />
          </div>
          <div>
            <label class="field-lbl">Scadenza Assicurazione</label>
            <input id="boxAssic" class="modern-input" type="date" value="${esc(box.scadenzaAssicurazione)}" />
          </div>
          <div>
            <label class="field-lbl">Scadenza Revisione</label>
            <input id="boxRev" class="modern-input" type="date" value="${esc(box.scadenzaRevisione)}" />
          </div>
          <div>
            <label class="field-lbl">Pressione Anteriore (bar)</label>
            <input id="boxPressAnt" class="modern-input" type="text" value="${esc(box.pressioneAnt)}" />
          </div>
          <div>
            <label class="field-lbl">Pressione Posteriore (bar)</label>
            <input id="boxPressPost" class="modern-input" type="text" value="${esc(box.pressionePost)}" />
          </div>
        </div>
        <label class="field-lbl">Note Meccaniche &amp; Lavori</label>
        <input id="boxNote" class="modern-input" type="text" value="${esc(box.noteMeccaniche)}" placeholder="es. Spurgo freni fatto, catena ingrassata..." />
        <button class="btn-plasma" style="width:100%;" onclick="savePrivateBoxData()">Salva Dati Privati Box</button>
      </div>
    `;
  }

  const checks = [
    "Pressione e battistrada gomme controllati",
    "Livello olio motore, liquido refrigerante e freni OK",
    "Tensione e lubrificazione catena verificate",
    "Luci, stop, frecce e specchietti funzionanti",
    "Documenti, patente, casco e protezioni pronti"
  ];
  let savedChecks = {};
  try {
    savedChecks = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRE_RIDE + "_" + u) || "{}");
  } catch (e) {}

  if (preRideMount) {
    preRideMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Pre-Ride Check Prima di Partire</div>
          <span class="pill-tag">Sicurezza</span>
        </div>
        ${checks.map((c, idx) => `
          <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; color:var(--text); padding:6px 0; cursor:pointer;">
            <input type="checkbox" ${savedChecks[idx] ? "checked" : ""} onchange="togglePreRideCheck(${idx}, this.checked)" />
            <span>${esc(c)}</span>
          </label>
        `).join("")}
      </div>
    `;
  }

  if (editorMount) {
    editorMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Modifica Scheda Pubblica Squadra</div>
          <span class="pill-tag">Line-Up</span>
        </div>
        <div class="grid-rsvp-btns">
          <input id="edMoto" class="modern-input" type="text" value="${esc(m.moto || "")}" placeholder="Modello Moto" />
          <input id="edAnno" class="modern-input" type="text" value="${esc(m.motoAnno || "")}" placeholder="Anno" />
          <input id="edScarico" class="modern-input" type="text" value="${esc(m.motoScarico || "")}" placeholder="Scarico" />
          <input id="edGomme" class="modern-input" type="text" value="${esc(m.motoGomme || "")}" placeholder="Gomme" />
        </div>
        <input id="edMod" class="modern-input" type="text" value="${esc(m.motoMod || "")}" placeholder="Modifiche tecniche / estetiche" />
        <button class="btn-outline-glass" style="width:100%;" onclick="saveMemberPublicProfile()">Aggiorna Scheda Pubblica</button>
      </div>
    `;
  }
}

function togglePreRideCheck(idx, checked) {
  if (!CURRENT_SESSION.logged) return;
  const u = CURRENT_SESSION.username;
  let obj = {};
  try {
    obj = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRE_RIDE + "_" + u) || "{}");
  } catch (e) {}
  obj[idx] = checked;
  localStorage.setItem(STORAGE_KEYS.PRE_RIDE + "_" + u, JSON.stringify(obj));
}

async function saveMemberPublicProfile() {
  const m = getCurrentMember();
  if (!m) return;
  m.moto = document.getElementById("edMoto").value.trim();
  m.motoAnno = document.getElementById("edAnno").value.trim();
  m.motoScarico = document.getElementById("edScarico").value.trim();
  m.motoGomme = document.getElementById("edGomme").value.trim();
  m.motoMod = document.getElementById("edMod").value.trim();
  saveState();
  await sendWorkerAction("profile_update", {
    username: CURRENT_SESSION.username,
    moto: m.moto,
    motoAnno: m.motoAnno,
    motoScarico: m.motoScarico,
    motoGomme: m.motoGomme,
    motoMod: m.motoMod
  }, true);
  renderAll();
  alert("Scheda pubblica aggiornata nella Line-Up Squadra!");
}

function renderPartnerAndMerch() {
  const guideMount = document.getElementById("levelsGuideMount");
  if (guideMount) {
    guideMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Come Funzionano i Gradi Convenzione</div>
          <span class="pill-tag">Trasparenza</span>
        </div>
        <div class="perk-box">
          <div class="perk-warn">● RIDER MAGLIA: sbloccato con la T-Shirt ufficiale F.G.B. — dà diritto agli sconti base presso tutti i partner.</div>
          <div class="perk-ok">● STATUS FUORIGIRI (Marcia 6+): riservato ai membri attivi nelle uscite e nella vita del club — sblocca le tariffe massime riservate.</div>
        </div>
      </div>
    `;
  }

  const spMount = document.getElementById("sponsorMount");
  if (spMount) {
    spMount.innerHTML = (APP_STATE.sponsor || []).map((sp, idx) => {
      const initials = (sp.nome || "FG").slice(0, 2).toUpperCase();
      const logoHtml = sp.logoUrl
        ? `<img src="${esc(sp.logoUrl)}" alt="Logo ${esc(sp.nome)}" class="sponsor-logo-badge" />`
        : `<div class="sponsor-logo-fallback">${esc(initials)}</div>`;
      return `
        <div class="race-card">
          ${sp.fotoUrl ? `<img src="${esc(sp.fotoUrl)}" alt="${esc(sp.nome)}" class="partner-hero-img" onclick="openLightbox('${esc(sp.fotoUrl)}', '${esc(sp.nome)}')" />` : ""}
          <div class="row-between">
            <div class="sponsor-header-flex">
              ${logoHtml}
              <div>
                <div class="item-title">${esc(sp.nome)}</div>
                <div style="font-size:0.72rem; color:var(--gp-cyan); font-weight:700;">${esc(sp.categoria)}</div>
              </div>
            </div>
            <span class="pill-tag green">Partner Ufficiale</span>
          </div>
          <p class="item-desc">${esc(sp.descrizione)}</p>
          <div class="perk-box">
            <div class="perk-warn">Rider Maglia: ${esc(sp.scontoGiallo)}</div>
            <div class="perk-ok">Status FUORIGIRI 6+: ${esc(sp.scontoVerde)}</div>
          </div>
          <div class="partner-actions-row">
            <button class="btn-plasma" style="padding:8px 12px; font-size:0.75rem;" onclick="openScontrinoModal(${idx})">Invia Scontrino Partner</button>
            ${sp.link ? `<a href="${esc(sp.link)}" target="_blank" rel="noopener" class="btn-outline-glass" style="padding:8px 12px; font-size:0.75rem;">Pagina Partner ↗</a>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  const mktMount = document.getElementById("mercatinoMount");
  if (mktMount) {
    if (APP_STATE.appConfig.mercatinoAttivo === false) {
      mktMount.innerHTML = "";
    } else {
      const allItems = (APP_STATE.mercatinoApprovati || []).filter((it) => it.approvato !== false);
      const cats = ["Tutti", "Moto Intere", "Scarichi & Motore", "Abbigliamento & Caschi", "Accessori & Ricambi"];
      const filtered = ACTIVE_MKT_CAT === "Tutti" ? allItems : allItems.filter((it) => it.categoria === ACTIVE_MKT_CAT);

      mktMount.innerHTML = `
        <div class="race-card" style="border-color: rgba(0, 240, 255, 0.42);">
          <div class="row-between" style="margin-bottom:6px;">
            <div class="item-title" style="color:var(--gp-cyan);">Mercatino Bikers · Annunci Approvati</div>
            <button class="btn-plasma" style="padding:6px 11px; font-size:0.72rem;" onclick="openPop('mercatinoPop')">+ Inserisci Annuncio</button>
          </div>
          <p class="item-desc">Tutti gli annunci sono controllati dalla Direzione Gara prima della pubblicazione. Clicca su Contatta per parlare direttamente col venditore.</p>
          <div class="zone-tabs-row">
            ${cats.map((c) => `
              <button class="zone-tab-btn ${ACTIVE_MKT_CAT === c ? "active" : ""}" onclick="filterMercatinoCat('${esc(c)}')">${esc(c)}</button>
            `).join("")}
          </div>
          ${!filtered.length
            ? `<div style="font-size:0.78rem; color:var(--muted); padding:8px 0;">Nessun annuncio in questa categoria al momento.</div>`
            : filtered.map((item) => `
              <div style="padding:10px; border-radius:14px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
                ${item.fotoUrl ? `<img src="${esc(item.fotoUrl)}" alt="${esc(item.titolo)}" class="partner-hero-img" onclick="openLightbox('${esc(item.fotoUrl)}', '${esc(item.titolo)}')" />` : ""}
                <div class="row-between">
                  <strong style="font-size:0.9rem; color:#fff;">${esc(item.titolo)}</strong>
                  <span class="pill-tag gold num">${esc(item.prezzo)}</span>
                </div>
                <div style="font-size:0.7rem; color:var(--gp-cyan); margin-top:2px;">${esc(item.categoria)} · Venditore: ${esc(item.venditore)}</div>
                <p class="item-desc" style="margin:6px 0 8px;">${esc(item.descrizione)}</p>
                <button class="btn-plasma" style="width:100%; padding:8px; font-size:0.76rem;" onclick="contactMercatinoSeller('${esc(item.id)}')">Contatta ${esc(item.venditore)} su WhatsApp ↗</button>
              </div>
            `).join("")
          }
        </div>
      `;
    }
  }

  const merchMount = document.getElementById("merchMount");
  if (merchMount) {
    const items = APP_STATE.merchandising || [];
    merchMount.innerHTML = `
      <div class="race-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div class="item-title">Store &amp; Merchandising Ufficiale</div>
          <span class="pill-tag gold">F.G.B. Gear</span>
        </div>
        ${items.map((it, idx) => `
          <div style="padding:10px; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,0.03); margin-top:8px;">
            <div class="row-between">
              <strong style="font-size:0.88rem; color:#fff;">${esc(it.nome)}</strong>
              <span class="pill-tag gold num">${esc(it.prezzo)}</span>
            </div>
            <p class="item-desc">${esc(it.descrizione)}</p>
            <div style="display:flex; gap:8px; align-items:center;">
              <select id="merchSize-${idx}" class="modern-input" style="margin-bottom:0; max-width:110px;">
                ${(it.taglie || ["S", "M", "L", "XL"]).map((t) => `<option value="${esc(t)}">Taglia ${esc(t)}</option>`).join("")}
              </select>
              <button class="btn-plasma" style="flex:1;" onclick="orderMerchItem(${idx})">Prenota su WhatsApp</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }
}

function renderFuorigiriMode() {
  const mount = document.getElementById("fuorigiriModeMount");
  if (!mount) return;
  const m = getCurrentMember();
  const isUnlocked = m && m.spyLevel === "green";

  mount.innerHTML = `
    <div class="race-card fuorigiri-hero-card">
      <div class="row-between">
        <span class="pill-tag red">MARCIA 6+ · LIMITATORE ATTIVO</span>
        <span class="pill-tag ${isUnlocked ? "green" : "gold"}">${isUnlocked ? "SBLOCCATO SUL TUO PROFILO ✓" : "LIVELLO ELITE CLUB"}</span>
      </div>
      <h2 style="margin:10px 0 6px; font-size:1.25rem; font-weight:900; color:#fff;">Status <span style="color:#ff3b3b;">FUORIGIRI 6+</span></h2>
      <p class="item-desc" style="color:#e2e8f0;">
        Hai spinto il contagiri oltre il limitatore. Lo <strong>Status FUORIGIRI 6+</strong> è il riconoscimento massimo riservato ai membri che vivono davvero il gruppo, partecipano con costanza alle uscite e rappresentano i valori Fuori Giri Bikers su strada.
      </p>
      <div style="margin:12px 0;">
        <div class="showcase-bullet">
          <span class="showcase-bullet-dot" style="background:#ff3b3b; box-shadow:0 0 8px #ff3b3b;"></span>
          <span><strong>Sconti Massimi presso tutti i Partner:</strong> accesso alle tariffe riservate più vantaggiose su officina, ricambi, selleria e servizi convenzionati.</span>
        </div>
        <div class="showcase-bullet">
          <span class="showcase-bullet-dot" style="background:#ff3b3b; box-shadow:0 0 8px #ff3b3b;"></span>
          <span><strong>Passaporto Olografico 100% &amp; Badge Ufficiale:</strong> riconoscimento immediato nella Line-Up Squadra e nelle medaglie Direzione Gara.</span>
        </div>
        <div class="showcase-bullet">
          <span class="showcase-bullet-dot" style="background:#ff3b3b; box-shadow:0 0 8px #ff3b3b;"></span>
          <span><strong>Priorità Raduni, Eventi &amp; Posti Riservati:</strong> prelazione sulle iscrizioni agli eventi a numero chiuso, contest e iniziative speciali del club.</span>
        </div>
      </div>
      <div class="grid-rsvp-btns">
        <button class="btn-plasma" onclick="switchView('sponsor')">Vedi Sconti FUORIGIRI 6+</button>
        <button class="btn-outline-glass" onclick="switchView('cruscotto')">Vai al Mio Passaporto</button>
      </div>
    </div>
  `;
}

function openScontrinoModal(partnerIdx) {
  const sel = document.getElementById("selPartner");
  if (sel) {
    sel.innerHTML = (APP_STATE.sponsor || []).map((sp, i) => `<option value="${esc(sp.nome)}" ${i === partnerIdx ? "selected" : ""}>${esc(sp.nome)}</option>`).join("");
  }
  updateWaLink();
  openPop("scontrinoPop");
}

function updateWaLink() {
  const partner = document.getElementById("selPartner").value;
  const euro = document.getElementById("inEuro").value || "0";
  const m = getCurrentMember();
  const riderName = m ? m.nome : "Rider F.G.B.";
  const grado = m && m.spyLevel === "green" ? "Status FUORIGIRI 6+" : "Rider Maglia";
  const msg = encodeURIComponent(`Ciao Staff F.G.B.! Sono ${riderName} (${grado}). Invio scontrino presso ${partner} di €${euro} per validazione convenzione.`);
  const waGo = document.getElementById("waGo");
  if (waGo) waGo.href = `https://wa.me/${APP_STATE.whatsappNumero}?text=${msg}`;
}

function orderMerchItem(idx) {
  const item = (APP_STATE.merchandising || [])[idx];
  if (!item) return;
  const size = document.getElementById("merchSize-" + idx).value;
  const m = getCurrentMember();
  const who = m ? m.nome : "Rider / Ospite";
  const msg = encodeURIComponent(`Ciao Staff F.G.B.! Sono ${who}, vorrei prenotare: ${item.nome} (${item.prezzo}) - Taglia ${size}.`);
  window.open(`https://wa.me/${APP_STATE.whatsappNumero}?text=${msg}`, "_blank", "noopener");
}

const WEATHER_ZONES = {
  aversa: { label: "Aversa", query: "Carrefour+Aversa", meteoUrl: "https://www.ilmeteo.it/meteo/Aversa" },
  lagopatria: { label: "Lago Patria", query: "Lago+Patria", meteoUrl: "https://www.ilmeteo.it/meteo/Giugliano+in+Campania" },
  licola: { label: "Licola", query: "Licola", meteoUrl: "https://www.ilmeteo.it/meteo/Pozzuoli" },
  meta: { label: "Meta Domenica", query: "Bocca+della+Selva+Matese", meteoUrl: "https://www.ilmeteo.it/meteo/Piedimonte+Matese" }
};

function selectWeatherZone(zoneKey) {
  ACTIVE_WEATHER_ZONE = zoneKey;
  document.querySelectorAll(".zone-tab-btn").forEach((b) => {
    b.classList.toggle("active", b.id === "zBtn-" + zoneKey);
  });
  renderWeatherAndEvents();
}

function renderWeatherAndEvents() {
  const z = WEATHER_ZONES[ACTIVE_WEATHER_ZONE] || WEATHER_ZONES.aversa;
  const badge = document.getElementById("weatherZoneBadge");
  if (badge) badge.textContent = z.label;

  const hourly = document.getElementById("hourlyWeatherMount");
  if (hourly) {
    hourly.innerHTML = `
      <div class="hourly-strip">
        <div class="hour-chip"><div style="font-size:0.66rem; color:var(--muted);">09:00</div><div class="num" style="font-weight:900;">Puntello</div><div style="font-size:0.65rem; color:var(--gp-cyan);">Carrefour</div></div>
        <div class="hour-chip"><div style="font-size:0.66rem; color:var(--muted);">11:00</div><div class="num" style="font-weight:900;">Tour</div><div style="font-size:0.65rem; color:var(--spia-green);">Asfalto OK</div></div>
        <div class="hour-chip"><div style="font-size:0.66rem; color:var(--muted);">13:00</div><div class="num" style="font-weight:900;">Sosta</div><div style="font-size:0.65rem; color:var(--spia-yellow);">Pausa</div></div>
        <div class="hour-chip"><div style="font-size:0.66rem; color:var(--muted);">16:30</div><div class="num" style="font-weight:900;">Rientro</div><div style="font-size:0.65rem; color:var(--gp-cyan);">Base</div></div>
      </div>
    `;
  }

  const links = document.getElementById("zoneExternalLinksMount");
  if (links) {
    links.innerHTML = `
      <a href="${esc(z.meteoUrl)}" target="_blank" rel="noopener" class="btn-plasma" style="padding:8px; font-size:0.74rem;">Previsioni Orarie Live ↗</a>
      <a href="https://www.google.com/maps/search/?api=1&query=${esc(z.query)}" target="_blank" rel="noopener" class="btn-outline-glass" style="padding:8px; font-size:0.74rem;">Apri Puntello Maps ↗</a>
    `;
  }

  const evMount = document.getElementById("eventiMount");
  if (evMount) {
    const evs = APP_STATE.eventiFuturi || [];
    evMount.innerHTML = evs.length ? evs.map((ev) => `
      <div class="race-card">
        <div class="row-between">
          <div class="item-title">${esc(ev.titolo)}</div>
          <span class="pill-tag gold">${esc(ev.data)}</span>
        </div>
        <div style="font-size:0.74rem; color:var(--gp-cyan); margin-top:2px;">${esc(ev.luogo)}</div>
        <p class="item-desc">${esc(ev.descrizione)}</p>
      </div>
    `).join("") : "";
  }

  const propMount = document.getElementById("proposteListMount");
  if (propMount) {
    const list = APP_STATE.proposteGiri || [];
    propMount.innerHTML = list.map((pr, i) => `
      <div class="row-between" style="padding:8px; border-radius:10px; border:1px solid var(--line); margin-top:6px;">
        <div>
          <div style="font-size:0.82rem; font-weight:800; color:#fff;">${esc(pr.titolo)} <span style="color:var(--gp-cyan);">(${esc(pr.data)})</span></div>
          <div style="font-size:0.7rem; color:var(--muted);">${esc(pr.luogo)} · da ${esc(pr.autore)}</div>
        </div>
        <button class="pill-access num" onclick="upvoteProposal(${i})">+1 (${pr.voti || 1})</button>
      </div>
    `).join("");
  }
}

async function addRiderProposal() {
  const titolo = document.getElementById("propTitolo").value.trim();
  const data = document.getElementById("propData").value.trim();
  const luogo = document.getElementById("propLuogo").value.trim();
  if (!titolo) {
    alert("Inserisci almeno la meta proposta.");
    return;
  }
  const m = getCurrentMember();
  if (!APP_STATE.proposteGiri) APP_STATE.proposteGiri = [];
  const proposalObj = {
    titolo,
    data: data || "Prossimo weekend",
    luogo: luogo || "Puntello da definire",
    autore: m ? m.nome : "Rider F.G.B.",
    voti: 1
  };
  APP_STATE.proposteGiri.unshift(proposalObj);
  saveState();
  await sendWorkerAction("proposal_add", proposalObj, true);
  document.getElementById("propTitolo").value = "";
  document.getElementById("propData").value = "";
  document.getElementById("propLuogo").value = "";
  renderWeatherAndEvents();
}

async function upvoteProposal(idx) {
  if (!APP_STATE.proposteGiri[idx]) return;
  APP_STATE.proposteGiri[idx].voti = (APP_STATE.proposteGiri[idx].voti || 1) + 1;
  saveState();
  await sendWorkerAction("proposal_upvote", { index: idx }, true);
  renderWeatherAndEvents();
}

function renderChat() {
  const box = document.getElementById("chatLog");
  if (!box) return;
  const m = getCurrentMember();
  const nameInput = document.getElementById("chatNome");
  if (m && nameInput && !nameInput.value) nameInput.value = m.nome;

  box.innerHTML = (APP_STATE.chatMessages || []).map((msg) => `
    <div class="msg-bubble ${msg.isStaff ? "msg-staff" : "msg-user"}">
      <div class="msg-meta">${esc(msg.sender)} · ${esc(msg.time || "")}</div>
      <div>${esc(msg.text)}</div>
    </div>
  `).join("");
  box.scrollTop = box.scrollHeight;
}

async function sendChatMsg() {
  const textEl = document.getElementById("chatMsg");
  const nameEl = document.getElementById("chatNome");
  const text = (textEl.value || "").trim();
  if (!text) return;
  const m = getCurrentMember();
  const sender = (nameEl.value || "").trim() || (m ? m.nome : "Ospite F.G.B.");
  APP_STATE.chatMessages.push({
    sender,
    isStaff: false,
    text,
    time: new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
  });
  saveState();
  textEl.value = "";
  renderChat();
  await sendWorkerAction("chat", { sender, text }, true);
}

async function submitGalleryPhoto() {
  const titolo = document.getElementById("subPhotoTitle").value.trim();
  const autore = document.getElementById("subPhotoAuthor").value.trim() || "Rider F.G.B.";
  const file = document.getElementById("subPhotoFile").files[0];
  if (!titolo || !file) {
    alert("Inserisci un titolo e seleziona una foto.");
    return;
  }
  const compressed = await compressImageFile(file, 1000, 0.75);
  if (!compressed) {
    alert("Impossibile leggere la foto selezionata.");
    return;
  }
  const photoObj = {
    titolo,
    autore,
    img: compressed,
    date: new Date().toLocaleDateString("it-IT")
  };
  APP_STATE.pendingPhotos.push(photoObj);
  saveState();
  await sendWorkerAction("photo_add", photoObj, true);
  closePop("submitPhotoPop");
  alert("Scatto inviato allo Staff! Appena approvato comparirà nella Gallery.");
}

function forceAppRefresh() {
  if ("caches" in window) {
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
  }
  window.location.reload(true);
}

function renderAll() {
  buildSemiTachometer();
  renderTopBarAndBanners();
  renderHomeShowcase();
  renderWeeklyPollsAndRsvp();
  renderRegolamentoAndSquadra();
  renderCockpitAndBox();
  renderPartnerAndMerch();
  renderFuorigiriMode();
  renderWeatherAndEvents();
  renderChat();
}

document.addEventListener("DOMContentLoaded", () => {
  APP_STATE = loadStateLocal();
  loadSession();

  const savedMap = localStorage.getItem(STORAGE_KEYS.MAP) || "sport";
  setEngineMap(savedMap);

  buildSemiTachometer();
  updateTachometerUI("home");
  renderAll();
  syncFromCloud();

  startTachometerPhysicsLoop();
  initCockpitParticles();

  window.addEventListener("scroll", () => {
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / docH));
    NEEDLE_PHYSICS.scrollBoostDeg = ratio * 18;
  }, { passive: true });

  const euroIn = document.getElementById("inEuro");
  const selP = document.getElementById("selPartner");
  if (euroIn) euroIn.addEventListener("input", updateWaLink);
  if (selP) selP.addEventListener("change", updateWaLink);
});
```[cite: 22]

---

### 6. `admin.js`

```javascript
/* ==========================================================================
   FUORI GIRI BIKERS — ADMIN CONTROL PANEL ENGINE (v23.1 - WORKER API)
   ========================================================================== */

let ADMIN_STATE = null;
let ADMIN_SECRET = "";

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getWorkerUrl() {
  const cfg = window.FGB_API_CONFIG;
  const raw = cfg && cfg.workerUrl;
  if (!raw) return null;
  if (raw.includes(".workers.dev")) return raw.replace(/\/$/, "");
  return null;
}

function mergeAdminState(remote) {
  const base = JSON.parse(JSON.stringify(FGB_DATA));
  if (!remote || remote.empty || typeof remote !== "object") {
    return {
      ...base,
      pendingMembers: [],
      pendingPhotos: [],
      chatMessages: [],
      mercatinoApprovati: base.mercatinoDefault || [],
      mercatinoPending: [],
      mercatinoInteractions: []
    };
  }
  return {
    ...base,
    ...remote,
    appConfig: {
      ...base.appConfig,
      ...(remote.appConfig || {}),
      sezioniVisibili: {
        ...base.appConfig.sezioniVisibili,
        ...((remote.appConfig && remote.appConfig.sezioniVisibili) || {})
      },
      clubShowcase: {
        ...base.appConfig.clubShowcase,
        ...((remote.appConfig && remote.appConfig.clubShowcase) || {})
      }
    },
    pitBoard: { ...base.pitBoard, ...(remote.pitBoard || {}) },
    eventiSettimanaliConfig: { ...base.eventiSettimanaliConfig, ...(remote.eventiSettimanaliConfig || {}) },
    membri: { ...base.membri, ...(remote.membri || {}) },
    pendingMembers: remote.pendingMembers || [],
    pendingPhotos: remote.pendingPhotos || [],
    chatMessages: remote.chatMessages || [],
    mercatinoApprovati: Array.isArray(remote.mercatinoApprovati) ? remote.mercatinoApprovati : (base.mercatinoDefault || []),
    mercatinoPending: remote.mercatinoPending || [],
    mercatinoInteractions: remote.mercatinoInteractions || []
  };
}

async function adminLogin() {
  const pass = (document.getElementById("adminPassInput").value || "").trim();
  const base = getWorkerUrl();
  if (!pass) {
    alert("Inserisci la password amministratore.");
    return;
  }
  if (!base) {
    alert("Worker Cloudflare non configurato.");
    return;
  }

  try {
    const authRes = await fetch(base + "/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": pass
      },
      body: JSON.stringify({ role: "admin", password: pass })
    });
    if (!authRes.ok) {
      alert("Password Direzione Gara non valida.");
      return;
    }
    const authData = await authRes.json();
    if (!authData.ok) {
      alert("Password Direzione Gara non valida.");
      return;
    }

    ADMIN_SECRET = pass;
    sessionStorage.setItem("fgb_admin_secret", pass);

    const stateRes = await fetch(base + "/state?t=" + Date.now(), {
      headers: { "X-Admin-Key": ADMIN_SECRET },
      cache: "no-store"
    });
    const remote = stateRes.ok ? await stateRes.json() : null;
    ADMIN_STATE = mergeAdminState(remote);

    document.getElementById("adminLoginCard").style.display = "none";
    document.getElementById("adminWorkspace").style.display = "block";
    document.getElementById("adminSaveBar").style.display = "flex";
    document.getElementById("adminLogoutBtn").style.display = "inline-block";

    renderAdminAll();
  } catch (e) {
    alert("Errore di connessione al Worker Cloudflare.");
  }
}

function adminLogout() {
  ADMIN_SECRET = "";
  sessionStorage.removeItem("fgb_admin_secret");
  window.location.reload();
}

async function saveAllToCloud() {
  const base = getWorkerUrl();
  if (!base || !ADMIN_SECRET) {
    alert("Sessione admin non attiva.");
    return;
  }
  try {
    const res = await fetch(base + "/state", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": ADMIN_SECRET
      },
      body: JSON.stringify(ADMIN_STATE)
    });
    if (!res.ok) {
      alert("Errore durante il salvataggio sul Worker.");
      return;
    }
    localStorage.setItem("fgb_cloud_live_v14", JSON.stringify(ADMIN_STATE));
    alert("Tutte le modifiche sono state salvate su Cloud ✓");
  } catch (e) {
    alert("Errore di rete durante il salvataggio.");
  }
}

function downloadAdminBackupJson() {
  if (!ADMIN_STATE) return;
  const blob = new Blob([JSON.stringify(ADMIN_STATE, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fgb-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function restoreAdminBackupJson(fileInput) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || typeof parsed !== "object" || !parsed.membri) {
        alert("File JSON non valido.");
        return;
      }
      ADMIN_STATE = mergeAdminState(parsed);
      renderAdminAll();
      alert("Backup JSON caricato! Premi 'Salva Tutto su Cloud ✓' in basso per applicarlo.");
    } catch (err) {
      alert("Errore nella lettura del file JSON.");
    }
  };
  reader.readAsText(file);
}

function updatePitBoardFromInputs() {
  ADMIN_STATE.pitBoard.attivo = document.getElementById("admPitActive").checked;
  ADMIN_STATE.pitBoard.titolo = document.getElementById("admPitTitle").value;
  ADMIN_STATE.pitBoard.messaggio = document.getElementById("admPitMsg").value;
}

function addPhotographer() {
  if (!Array.isArray(ADMIN_STATE.fotografiVerificati)) ADMIN_STATE.fotografiVerificati = [];
  ADMIN_STATE.fotografiVerificati.push({
    nome: "Nuovo Fotografo",
    spot: "Monte Faito",
    orario: "Dom 10:00 – 13:30",
    instagram: "https://www.instagram.com/"
  });
  renderAdminAll();
}

function removePhotographer(idx) {
  ADMIN_STATE.fotografiVerificati.splice(idx, 1);
  renderAdminAll();
}

function addSundayMeta() {
  if (!Array.isArray(ADMIN_STATE.meteDomenicaDefault)) ADMIN_STATE.meteDomenicaDefault = [];
  ADMIN_STATE.meteDomenicaDefault.push({
    id: "meta_" + Date.now(),
    nome: "Nuova Meta",
    ritrovo: ADMIN_STATE.eventiSettimanaliConfig.domenicaDefaultOra || "Ore 09:00 · Carrefour / Rossotono (Aversa)",
    dettagli: "Percorso guidato e sosta di gruppo.",
    mapsUrl: "https://www.google.com/maps",
    attivaSondaggio: true
  });
  renderAdminAll();
}

function removeSundayMeta(idx) {
  ADMIN_STATE.meteDomenicaDefault.splice(idx, 1);
  renderAdminAll();
}

function resetWeeklyVotesAndRsvp() {
  if (!confirm("Azzerare tutti i voti del sondaggio domenica e le presenze della settimana?")) return;
  ADMIN_STATE.votiDomenica = {};
  ADMIN_STATE.votiPerUtente = {};
  ADMIN_STATE.presenzeSettimana = { venerdi: {}, sabato: {}, domenica: {} };
  renderAdminAll();
}

function addMotorsportNews() {
  if (!Array.isArray(ADMIN_STATE.notizieMotorsport)) ADMIN_STATE.notizieMotorsport = [];
  ADMIN_STATE.notizieMotorsport.unshift({
    titolo: "Nuova Notizia Paddock",
    categoria: "MotoGP",
    fonteNome: "Paddock F.G.B.",
    urlEsterno: "",
    riassunto: "Breve anticipazione dell'articolo...",
    contenuto: "Testo completo dell'articolo leggibile cliccando su Leggi Articolo Completo.",
    data: new Date().toLocaleDateString("it-IT")
  });
  renderAdminAll();
}

function removeMotorsportNews(idx) {
  ADMIN_STATE.notizieMotorsport.splice(idx, 1);
  renderAdminAll();
}

function addPastEvent() {
  if (!Array.isArray(ADMIN_STATE.eventiPassati)) ADMIN_STATE.eventiPassati = [];
  ADMIN_STATE.eventiPassati.unshift({
    titolo: "Nuovo Raduno / Uscita",
    data: new Date().toLocaleDateString("it-IT"),
    luogo: "Campania",
    descrizione: "Breve descrizione visibile nella card.",
    racconto: "Racconto completo dell'evento con tutti i dettagli.",
    fotoUrl: "",
    galleriaFoto: []
  });
  renderAdminAll();
}

function removePastEvent(idx) {
  ADMIN_STATE.eventiPassati.splice(idx, 1);
  renderAdminAll();
}

function addPhotosToPastEvent(eventIdx, fileInput) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev || !fileInput || !fileInput.files || !fileInput.files.length) return;
  if (!Array.isArray(ev.galleriaFoto)) ev.galleriaFoto = [];

  const files = Array.from(fileInput.files);
  let loaded = 0;

  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = function (e) {
      const dataUrl = e.target.result;
      if (!ev.fotoUrl) {
        ev.fotoUrl = dataUrl;
      } else {
        ev.galleriaFoto.push(dataUrl);
      }
      loaded++;
      if (loaded === files.length) {
        fileInput.value = "";
        renderAdminAll();
        alert(`Caricate ${files.length} foto su "${ev.titolo}". Ricorda di premere Salva Tutto su Cloud ✓`);
      }
    };
    reader.readAsDataURL(file);
  });
}

function removeCoverPhotoFromPastEvent(eventIdx) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev) return;
  if (Array.isArray(ev.galleriaFoto) && ev.galleriaFoto.length > 0) {
    ev.fotoUrl = ev.galleriaFoto.shift();
  } else {
    ev.fotoUrl = "";
  }
  renderAdminAll();
}

function removeGalleryPhotoFromPastEvent(eventIdx, photoIdx) {
  const ev = ADMIN_STATE.eventiPassati && ADMIN_STATE.eventiPassati[eventIdx];
  if (!ev || !Array.isArray(ev.galleriaFoto)) return;
  ev.galleriaFoto.splice(photoIdx, 1);
  renderAdminAll();
}

function addSponsor() {
  if (!Array.isArray(ADMIN_STATE.sponsor)) ADMIN_STATE.sponsor = [];
  ADMIN_STATE.sponsor.push({
    nome: "Nuovo Partner",
    categoria: "Servizi Moto",
    scontoGiallo: "Sconto Rider Maglia",
    scontoVerde: "Sconto Massimo FUORIGIRI 6+",
    descrizione: "Descrizione attività partner.",
    link: "",
    logoUrl: "",
    fotoUrl: ""
  });
  renderAdminAll();
}

function removeSponsor(idx) {
  ADMIN_STATE.sponsor.splice(idx, 1);
  renderAdminAll();
}

function uploadSponsorImage(idx, field, fileInput) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    ADMIN_STATE.sponsor[idx][field] = e.target.result;
    renderAdminAll();
  };
  reader.readAsDataURL(file);
}

function approvePendingMember(idx) {
  const req = ADMIN_STATE.pendingMembers[idx];
  if (!req) return;
  const nextNum = String(Object.keys(ADMIN_STATE.membri).length + 1).padStart(3, "0");
  ADMIN_STATE.membri[req.username] = {
    nome: req.nome,
    nickname: req.nome.split(" ")[0],
    password: req.password || "fgb2026",
    numeroTessera: "FGB-" + nextNum,
    scadenzaPassaporto: "2028-12-31",
    spyLevel: "yellow",
    moto: "",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Rider Fuori Giri Bikers",
    medaglie: ["Rider Ufficiale"],
    fotoMagliaUrl: ""
  };
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  renderAdminAll();
}

function rejectPendingMember(idx) {
  ADMIN_STATE.pendingMembers.splice(idx, 1);
  renderAdminAll();
}

function addNewMember() {
  const uname = prompt("Inserisci lo username (tutto minuscolo, senza spazi):");
  if (!uname) return;
  const clean = uname.trim().toLowerCase().replace(/\s+/g, "");
  if (ADMIN_STATE.membri[clean]) {
    alert("Username già esistente.");
    return;
  }
  const nextNum = String(Object.keys(ADMIN_STATE.membri).length + 1).padStart(3, "0");
  ADMIN_STATE.membri[clean] = {
    nome: clean.charAt(0).toUpperCase() + clean.slice(1),
    nickname: clean.charAt(0).toUpperCase() + clean.slice(1),
    password: "fgb" + new Date().getFullYear(),
    numeroTessera: "FGB-" + nextNum,
    scadenzaPassaporto: "2028-12-31",
    spyLevel: "yellow",
    moto: "",
    motoAnno: "",
    motoScarico: "",
    motoGomme: "",
    motoMod: "",
    bio: "Rider Fuori Giri Bikers",
    medaglie: ["Rider Ufficiale"],
    fotoMagliaUrl: ""
  };
  renderAdminAll();
}

function deleteMember(uname) {
  if (uname === "armando") {
    alert("Non puoi eliminare il profilo Founder principale.");
    return;
  }
  if (!confirm(`Eliminare il membro @${uname}?`)) return;
  delete ADMIN_STATE.membri[uname];
  renderAdminAll();
}

function approveMercatino(idx) {
  const item = ADMIN_STATE.mercatinoPending[idx];
  if (!item) return;
  item.approvato = true;
  ADMIN_STATE.mercatinoApprovati.unshift(item);
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  renderAdminAll();
}

function rejectMercatino(idx) {
  ADMIN_STATE.mercatinoPending.splice(idx, 1);
  renderAdminAll();
}

function removeApprovedMercatino(idx) {
  ADMIN_STATE.mercatinoApprovati.splice(idx, 1);
  renderAdminAll();
}

function approvePendingPhoto(idx) {
  const ph = ADMIN_STATE.pendingPhotos[idx];
  if (!ph) return;
  ADMIN_STATE.galleryMomenti.unshift(ph);
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  renderAdminAll();
}

function rejectPendingPhoto(idx) {
  ADMIN_STATE.pendingPhotos.splice(idx, 1);
  renderAdminAll();
}

function removeApprovedPhoto(idx) {
  ADMIN_STATE.galleryMomenti.splice(idx, 1);
  renderAdminAll();
}

function renderAdminAll() {
  if (!ADMIN_STATE) return;

  document.getElementById("admPitActive").checked = Boolean(ADMIN_STATE.pitBoard.attivo);
  document.getElementById("admPitTitle").value = ADMIN_STATE.pitBoard.titolo || "";
  document.getElementById("admPitMsg").value = ADMIN_STATE.pitBoard.messaggio || "";

  document.getElementById("admWeekLabel").value = ADMIN_STATE.eventiSettimanaliConfig.settimana || "";
  document.getElementById("admDomOra").value = ADMIN_STATE.eventiSettimanaliConfig.domenicaDefaultOra || "";

  const phMount = document.getElementById("admPhotographersList");
  phMount.innerHTML = (ADMIN_STATE.fotografiVerificati || []).map((f, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:var(--spia-green); font-size:0.84rem;">Fotografo #${i + 1}</strong>
        <button class="pill-exit" onclick="removePhotographer(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Nome Fotografo / Pagina</label>
          <input class="modern-input" type="text" value="${esc(f.nome)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].nome = this.value" />
        </div>
        <div>
          <label class="field-lbl">Spot / Curva (collegato al sondaggio)</label>
          <input class="modern-input" type="text" value="${esc(f.spot)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].spot = this.value" />
        </div>
        <div>
          <label class="field-lbl">Fascia Oraria</label>
          <input class="modern-input" type="text" value="${esc(f.orario)}" onchange="ADMIN_STATE.fotografiVerificati[${i}].orario = this.value" />
        </div>
        <div>
          <label class="field-lbl">Link Instagram</label>
          <input class="modern-input" type="text" value="${esc(f.instagram || "")}" onchange="ADMIN_STATE.fotografiVerificati[${i}].instagram = this.value" />
        </div>
      </div>
    </div>
  `).join("");

  const meteMount = document.getElementById("admMeteList");
  meteMount.innerHTML = (ADMIN_STATE.meteDomenicaDefault || []).map((m, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <label style="display:flex; align-items:center; gap:6px; font-size:0.82rem; font-weight:800; color:#fff; cursor:pointer;">
          <input type="checkbox" ${m.attivaSondaggio !== false ? "checked" : ""} onchange="ADMIN_STATE.meteDomenicaDefault[${i}].attivaSondaggio = this.checked" />
          <span>Attiva nel Sondaggio: ${esc(m.nome)}</span>
        </label>
        <button class="pill-exit" onclick="removeSundayMeta(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(m.nome)}" placeholder="Nome Meta" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].nome = this.value" />
        <input class="modern-input" type="text" value="${esc(m.ritrovo)}" placeholder="Puntello e Orario" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].ritrovo = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(m.dettagli)}" placeholder="Dettagli percorso" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].dettagli = this.value" />
      <input class="modern-input" type="text" value="${esc(m.mapsUrl || "")}" placeholder="Link Google Maps" onchange="ADMIN_STATE.meteDomenicaDefault[${i}].mapsUrl = this.value" />
    </div>
  `).join("");

  const newsMount = document.getElementById("admNewsList");
  newsMount.innerHTML = (ADMIN_STATE.notizieMotorsport || []).map((n, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff; font-size:0.84rem;">${esc(n.titolo)}</strong>
        <button class="pill-exit" onclick="removeMotorsportNews(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(n.titolo)}" placeholder="Titolo Notizia" onchange="ADMIN_STATE.notizieMotorsport[${i}].titolo = this.value" />
        <input class="modern-input" type="text" value="${esc(n.categoria || "")}" placeholder="Categoria (MotoGP / WorldSBK)" onchange="ADMIN_STATE.notizieMotorsport[${i}].categoria = this.value" />
        <input class="modern-input" type="text" value="${esc(n.fonteNome || "")}" placeholder="Nome Fonte" onchange="ADMIN_STATE.notizieMotorsport[${i}].fonteNome = this.value" />
        <input class="modern-input" type="text" value="${esc(n.urlEsterno || "")}" placeholder="Link esterno (opzionale)" onchange="ADMIN_STATE.notizieMotorsport[${i}].urlEsterno = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(n.riassunto)}" placeholder="Riassunto breve" onchange="ADMIN_STATE.notizieMotorsport[${i}].riassunto = this.value" />
      <textarea class="modern-input" rows="3" placeholder="Testo completo approfondimento" onchange="ADMIN_STATE.notizieMotorsport[${i}].contenuto = this.value">${esc(n.contenuto || "")}</textarea>
    </div>
  `).join("");

  const pastMount = document.getElementById("admPastEventsList");
  pastMount.innerHTML = (ADMIN_STATE.eventiPassati || []).map((ev, i) => {
    const extraPhotos = Array.isArray(ev.galleriaFoto) ? ev.galleriaFoto : [];
    return `
      <div class="admin-item-box">
        <div class="row-between" style="margin-bottom:6px;">
          <strong style="color:var(--gp-cyan); font-size:0.86rem;">${esc(ev.titolo)}</strong>
          <button class="pill-exit" onclick="removePastEvent(${i})">Elimina Evento</button>
        </div>
        <div class="admin-grid-2">
          <input class="modern-input" type="text" value="${esc(ev.titolo)}" placeholder="Titolo Evento" onchange="ADMIN_STATE.eventiPassati[${i}].titolo = this.value" />
          <input class="modern-input" type="text" value="${esc(ev.data)}" placeholder="Data (es. 7 Giugno 2026)" onchange="ADMIN_STATE.eventiPassati[${i}].data = this.value" />
        </div>
        <input class="modern-input" type="text" value="${esc(ev.luogo)}" placeholder="Luogo" onchange="ADMIN_STATE.eventiPassati[${i}].luogo = this.value" />
        <input class="modern-input" type="text" value="${esc(ev.descrizione)}" placeholder="Descrizione breve card" onchange="ADMIN_STATE.eventiPassati[${i}].descrizione = this.value" />
        <textarea class="modern-input" rows="3" placeholder="Racconto esteso cliccando sull'evento..." onchange="ADMIN_STATE.eventiPassati[${i}].racconto = this.value">${esc(ev.racconto || "")}</textarea>

        <div style="margin-top:6px;">
          <label class="btn-outline-glass" style="display:inline-block; padding:7px 12px; font-size:0.74rem; cursor:pointer;">
            + Aggiungi Una o Più Foto all'Evento
            <input type="file" accept="image/*" multiple style="display:none;" onchange="addPhotosToPastEvent(${i}, this)" />
          </label>
        </div>

        <div class="thumb-strip">
          ${ev.fotoUrl ? `
            <div class="thumb-card" title="Copertina">
              <img src="${esc(ev.fotoUrl)}" alt="Copertina" />
              <button class="thumb-del" onclick="removeCoverPhotoFromPastEvent(${i})">✕</button>
            </div>
          ` : ""}
          ${extraPhotos.map((src, pIdx) => `
            <div class="thumb-card">
              <img src="${esc(src)}" alt="Foto ${pIdx + 1}" />
              <button class="thumb-del" onclick="removeGalleryPhotoFromPastEvent(${i}, ${pIdx})">✕</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");

  const spMount = document.getElementById("admSponsorsList");
  spMount.innerHTML = (ADMIN_STATE.sponsor || []).map((sp, i) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff; font-size:0.86rem;">${esc(sp.nome)}</strong>
        <button class="pill-exit" onclick="removeSponsor(${i})">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <input class="modern-input" type="text" value="${esc(sp.nome)}" placeholder="Nome Partner" onchange="ADMIN_STATE.sponsor[${i}].nome = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.categoria)}" placeholder="Categoria" onchange="ADMIN_STATE.sponsor[${i}].categoria = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.scontoGiallo)}" placeholder="Sconto Rider Maglia" onchange="ADMIN_STATE.sponsor[${i}].scontoGiallo = this.value" />
        <input class="modern-input" type="text" value="${esc(sp.scontoVerde)}" placeholder="Sconto FUORIGIRI 6+" onchange="ADMIN_STATE.sponsor[${i}].scontoVerde = this.value" />
      </div>
      <input class="modern-input" type="text" value="${esc(sp.descrizione)}" placeholder="Descrizione" onchange="ADMIN_STATE.sponsor[${i}].descrizione = this.value" />
      <input class="modern-input" type="text" value="${esc(sp.link || "")}" placeholder="Link Instagram / Sito" onchange="ADMIN_STATE.sponsor[${i}].link = this.value" />
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Carica Logo Partner</label>
          <input class="modern-input" type="file" accept="image/*" onchange="uploadSponsorImage(${i}, 'logoUrl', this)" />
        </div>
        <div>
          <label class="field-lbl">Carica Foto Copertina (opzionale)</label>
          <input class="modern-input" type="file" accept="image/*" onchange="uploadSponsorImage(${i}, 'fotoUrl', this)" />
        </div>
      </div>
    </div>
  `).join("");

  const pendMemMount = document.getElementById("admPendingMembersList");
  const pendMems = ADMIN_STATE.pendingMembers || [];
  pendMemMount.innerHTML = pendMems.length ? pendMems.map((r, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">Richiesta: ${esc(r.nome)} (@${esc(r.username)})</strong>
          <div style="font-size:0.72rem; color:var(--muted);">Inviata il ${esc(r.date || "")}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingMember(${i})">Approva ✓</button>
          <button class="pill-exit" onclick="rejectPendingMember(${i})">Rifiuta</button>
        </div>
      </div>
    </div>
  `).join("") : "";

  const memMount = document.getElementById("admMembersList");
  memMount.innerHTML = Object.entries(ADMIN_STATE.membri || {}).map(([uname, m]) => `
    <div class="admin-item-box">
      <div class="row-between" style="margin-bottom:6px;">
        <strong style="color:#fff;">${esc(m.nome)} (@${esc(uname)}) · ${esc(m.numeroTessera || "")}</strong>
        <button class="pill-exit" onclick="deleteMember('${esc(uname)}')">Elimina</button>
      </div>
      <div class="admin-grid-2">
        <div>
          <label class="field-lbl">Nome Completo</label>
          <input class="modern-input" type="text" value="${esc(m.nome)}" onchange="ADMIN_STATE.membri['${esc(uname)}'].nome = this.value" />
        </div>
        <div>
          <label class="field-lbl">Grado Convenzione</label>
          <select class="modern-input" onchange="ADMIN_STATE.membri['${esc(uname)}'].spyLevel = this.value">
            <option value="yellow" ${m.spyLevel !== "green" ? "selected" : ""}>Rider Maglia (Sconto Base)</option>
            <option value="green" ${m.spyLevel === "green" ? "selected" : ""}>Status FUORIGIRI 6+ (Sconto Massimo)</option>
          </select>
        </div>
        <div>
          <label class="field-lbl">Moto</label>
          <input class="modern-input" type="text" value="${esc(m.moto || "")}" onchange="ADMIN_STATE.membri['${esc(uname)}'].moto = this.value" />
        </div>
        <div>
          <label class="field-lbl">Password Accesso (lascia vuoto per non cambiare)</label>
          <input class="modern-input" type="text" value="${esc(m.password || "")}" placeholder="Nuova password..." onchange="ADMIN_STATE.membri['${esc(uname)}'].password = this.value" />
        </div>
      </div>
    </div>
  `).join("");

  const mktPend = ADMIN_STATE.mercatinoPending || [];
  document.getElementById("admMercatinoPendingList").innerHTML = mktPend.length ? mktPend.map((it, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">In attesa: ${esc(it.titolo)} (${esc(it.prezzo)})</strong>
          <div style="font-size:0.72rem; color:var(--muted);">Venditore: ${esc(it.venditore)} · WA: ${esc(it.contattoWa)}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approveMercatino(${i})">Approva</button>
          <button class="pill-exit" onclick="rejectMercatino(${i})">Scarta</button>
        </div>
      </div>
    </div>
  `).join("") : `<div style="font-size:0.76rem; color:var(--muted); margin-top:6px;">Nessun annuncio in attesa.</div>`;

  const mktApp = ADMIN_STATE.mercatinoApprovati || [];
  document.getElementById("admMercatinoApprovedList").innerHTML = mktApp.map((it, i) => `
    <div class="admin-item-box">
      <div class="row-between">
        <div>
          <strong style="color:#fff;">${esc(it.titolo)} (${esc(it.prezzo)})</strong>
          <div style="font-size:0.72rem; color:var(--gp-cyan);">${esc(it.categoria)} · ${esc(it.venditore)}</div>
        </div>
        <button class="pill-exit" onclick="removeApprovedMercatino(${i})">Rimuovi</button>
      </div>
    </div>
  `).join("");

  const phPend = ADMIN_STATE.pendingPhotos || [];
  document.getElementById("admPendingPhotosList").innerHTML = phPend.length ? phPend.map((p, i) => `
    <div class="admin-item-box" style="border-color: var(--spia-yellow);">
      ${p.img ? `<img src="${esc(p.img)}" alt="" style="max-height:110px; border-radius:8px; margin-bottom:6px;" />` : ""}
      <div class="row-between">
        <div>
          <strong style="color:#fff;">${esc(p.titolo)}</strong>
          <div style="font-size:0.72rem; color:var(--muted);">da ${esc(p.autore)}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-plasma" style="padding:6px 10px; font-size:0.72rem;" onclick="approvePendingPhoto(${i})">Pubblica</button>
          <button class="pill-exit" onclick="rejectPendingPhoto(${i})">Scarta</button>
        </div>
      </div>
    </div>
  `).join("") : `<div style="font-size:0.76rem; color:var(--muted); margin-top:6px;">Nessuno scatto in attesa di approvazione.</div>`;

  const phApp = ADMIN_STATE.galleryMomenti || [];
  document.getElementById("admApprovedPhotosList").innerHTML = phApp.map((p, i) => `
    <div class="admin-item-box">
      <div class="row-between">
        <strong style="color:#fff;">${esc(p.titolo)} <span style="color:var(--muted); font-weight:400;">(${esc(p.autore)})</span></strong>
        <button class="pill-exit" onclick="removeApprovedPhoto(${i})">Rimuovi</button>
      </div>
    </div>
  `).join("");
}

async function restoreAdminSessionIfSaved() {
  const savedSecret = sessionStorage.getItem("fgb_admin_secret");
  const base = getWorkerUrl();
  if (!savedSecret || !base) return;

  try {
    const stateRes = await fetch(base + "/state?t=" + Date.now(), {
      headers: { "X-Admin-Key": savedSecret },
      cache: "no-store"
    });
    if (!stateRes.ok) {
      sessionStorage.removeItem("fgb_admin_secret");
      return;
    }
    const remote = await stateRes.json();
    ADMIN_SECRET = savedSecret;
    ADMIN_STATE = mergeAdminState(remote);

    document.getElementById("adminLoginCard").style.display = "none";
    document.getElementById("adminWorkspace").style.display = "block";
    document.getElementById("adminSaveBar").style.display = "flex";
    document.getElementById("adminLogoutBtn").style.display = "inline-block";

    renderAdminAll();
  } catch (e) {}
}

document.addEventListener("DOMContentLoaded", () => {
  restoreAdminSessionIfSaved();
});
```[cite: 23]

---

### 7. `index.html`, `admin.html` e `style.css`

I codici completi e aggiornati di **`index.html`**, **`admin.html`** e **`style.css`** sono già allineati alla `v23.1` sopra, con `#semiTachSvg` limitato a `max-width: 364px`, `.tach-dock` a `max-width: 420px`, la barra `adminSaveBar` centrata e tutti gli ID collegati a `app.js` e `admin.js`[cite: 22, 23].

Vuoi che ci concentriamo su una verifica specifica dopo il caricamento su GitHub Pages (ad esempio un comportamento preciso del sondaggio, della chat o della galleria)?
