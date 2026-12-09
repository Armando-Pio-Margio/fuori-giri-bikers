window.FGB_CONFIG = {
  version: "v25.0 · Next-Gen 3D Telemetry Edition",
  clubName: "Fuori Giri Bikers",
  appTitle: "Fuori Giri Bikers · Digital Cockpit",
  foundedYear: 2024,
  contacts: {
    email: "fuorigiribikers@gmail.com",
    phoneDisplay: "3336614845",
    phoneIntl: "393336614845",
    whatsappGroup: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
    instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",
    instagramHandle: "@fuori.giri.bikers",
    apiBaseUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev"
  },
  // Percorsi loghi nella cartella principale (root) del repository GitHub
  rootAssets: {
    mainLogo: "./logo.png",
    fallbackLogoCandidates: ["./logo.png", "./logo-fgb.png", "./fgb-logo.png", "./favicon.png"]
  },
  maps: {
    ROAD: { key: "ROAD", label: "ROAD", color: "#00e5ff", glow: "rgba(0, 229, 255, 0.35)" },
    SPORT: { key: "SPORT", label: "SPORT", color: "#ff7a00", glow: "rgba(255, 122, 0, 0.38)" },
    RACE: { key: "RACE", label: "RACE", color: "#ff2a2a", glow: "rgba(255, 42, 42, 0.42)" },
    VR46: { key: "46", label: "46 · VR46", color: "#dfff00", accent: "#102a71", glow: "rgba(223, 255, 0, 0.42)" }
  },
  vr46Quotes: [
    "Correre in moto è la cosa più bella che esista, ti fa sentire vivo come nient'altro.",
    "Se non hai paura, non puoi capire quanto sia bello superarla.",
    "La passione viene prima di tutto: quando entri in pista o su una strada di curve, sparisce il resto.",
    "Non mollare mai finché la bandiera a scacchi non è davvero abbassata."
  ],
  slices: [
    { gear: 1, tag: "1ª CLUB", shortLabel: "CLUB", title: "Vetrina Club & Partner" },
    { gear: 2, tag: "2ª USCITE", shortLabel: "USCITE", title: "Sondaggi, Fotografi & Meteo" },
    { gear: 3, tag: "3ª STORE", shortLabel: "STORE", title: "Store Ufficiale & Mercatino" },
    { gear: 4, tag: "4ª PARTNER", shortLabel: "PARTNER", title: "Partner Ufficiali & Vantaggi" },
    { gear: 5, tag: "5ª IL MIO BOX", shortLabel: "IL MIO BOX", title: "Passaporto, Garage & Tessera" },
    { gear: 6, tag: "6ª FUORIGIRI", shortLabel: "FUORIGIRI", title: "Vault Esclusivo Livello Massimo" }
  ],
  // Stato iniziale: zero numeri o vantaggi inventati. Da completare o sincronizzare via Admin / Worker API.
  initialState: {
    clubStats: {
      foundedYear: 2024,
      eventsCount: null,       // Da inserire in Admin (es. numero reale raduni/uscite)
      activeRiders: null,      // Da inserire in Admin
      officialPartners: 4,     // CS Selleria, Adrenalin Bike, Corcione Racing Garage, XNX Design
      kmRiddenTogether: null   // Da inserire in Admin
    },
    photographerAlert: {
      active: false,
      photographerName: "",
      spotName: "",
      curveOrSpot: "",
      timeWindow: "",
      addedToPoll: false,
      updatedAt: ""
    },
    alboDoro: [
      {
        id: "raduno-bklf-2026-06-07",
        title: "Raduno Ufficiale BKLF Academy",
        date: "7 Giugno 2026",
        location: "BKLF Academy",
        summary: "Raduno ufficiale Fuori Giri Bikers presso BKLF Academy del 7 Giugno 2026. Foto e racconto completo gestibili e caricabili da Admin.",
        fullStory: "Evento ufficiale del 7 Giugno 2026 presso BKLF Academy. Il racconto dettagliato e le foto della giornata vengono caricati e aggiornati dallo staff tramite il pannello Admin (senza contenuti inventati).",
        photos: [] // Array di dataURL o URL immagini caricate da Admin
      }
    ],
    // Top 3 News Motorsport — aggiornabili ogni mezza giornata da Admin, con lettura interna
    newsTop3: [
      {
        id: "news-1",
        category: "MOTOGP",
        title: "Bollettino Motorsport #1 — In attesa di aggiornamento staff",
        slotLabel: "Aggiornamento mezza giornata",
        updatedAt: "",
        summary: "Spazio riservato alla prima notizia motorsport selezionata dallo staff (MotoGP, Test, WSBK o CIV).",
        body: "Articolo interno Fuori Giri Bikers Cockpit. Lo staff aggiorna questa notizia ogni mezza giornata dal pannello Admin senza reindirizzare fuori dall'app."
      },
      {
        id: "news-2",
        category: "WSBK",
        title: "Bollettino Motorsport #2 — In attesa di aggiornamento staff",
        slotLabel: "Aggiornamento mezza giornata",
        updatedAt: "",
        summary: "Spazio riservato alla seconda notizia motorsport selezionata dallo staff.",
        body: "Articolo interno Fuori Giri Bikers Cockpit. Aggiornabile dal pannello Admin con testo integrale leggibile direttamente in questa schermata."
      },
      {
        id: "news-3",
        category: "CIV",
        title: "Bollettino Motorsport #3 — In attesa di aggiornamento staff",
        slotLabel: "Aggiornamento mezza giornata",
        updatedAt: "",
        summary: "Spazio riservato alla terza notizia motorsport selezionata dallo staff.",
        body: "Articolo interno Fuori Giri Bikers Cockpit. Aggiornabile dal pannello Admin per consultazione rapida interna."
      }
    ],
    // Sondaggio domenicale
    sundayPoll: {
      question: "Sondaggio Uscita Domenicale",
      subtitle: "Vota la meta del weekend o verifica i fotografi segnalati sui passi",
      options: [] // Popolato da Admin o automaticamente quando un fotografo segnala una meta nuova
    },
    // Radar fotografi verificati
    photographers: [], // { id, name, spot, curve, timeWindow, onPoll }
    // Presenze weekend
    attendance: {
      Venerdi: [],
      Sabato: [],
      Domenica: []
    },
    // Meteo & Puntelli ufficiali
    meetingPoints: [
      { id: "aversa", name: "Aversa", role: "Puntello Ufficiale", weatherTemp: null, weatherCondition: "Da configurare in Admin", mapsQuery: "Aversa CE" },
      { id: "lago-patria", name: "Lago Patria", role: "Puntello Costiero", weatherTemp: null, weatherCondition: "Da configurare in Admin", mapsQuery: "Lago Patria NA" },
      { id: "licola", name: "Licola", role: "Puntello Ufficiale", weatherTemp: null, weatherCondition: "Da configurare in Admin", mapsQuery: "Licola Giugliano in Campania NA" },
      { id: "meta-domenicale", name: "Meta Domenicale", role: "Destinazione del Weekend", weatherTemp: null, weatherCondition: "Da configurare in Admin", mapsQuery: "" }
    ],
    routeProposals: [], // { id, author, title, details }
    // Store Ufficiale FGB: lanciato con Maglia Ufficiale FGB a 16€
    storeItems: [
      {
        id: "maglia-ufficiale-fgb",
        name: "Maglia Ufficiale FGB",
        priceEur: 16,
        category: "Abbigliamento Ufficiale",
        sizes: ["S", "M", "L", "XL", "XXL"],
        image: "./maglia-fgb.png",
        description: "Maglia ufficiale Fuori Giri Bikers (16€). Seleziona taglia e prenota direttamente su WhatsApp."
      }
    ],
    // Mercatino Bikers: solo annunci approvati da Admin appaiono al pubblico
    marketListings: [],
    // 4 Partner Ufficiali richiesti (zero sconti inventati: compilabili in Admin)
    partners: [
      {
        id: "cs-selleria",
        name: "CS Selleria",
        logo: "./cs-selleria.png",
        category: "Selleria & Selle Moto",
        guestBenefit: "",
        platinoBenefit: "",
        fuorigiriBenefit: ""
      },
      {
        id: "adrenalin-bike",
        name: "Adrenalin Bike",
        logo: "./adrenalin-bike.png",
        category: "Officina & Ricambi Moto",
        guestBenefit: "",
        platinoBenefit: "",
        fuorigiriBenefit: ""
      },
      {
        id: "corcione-racing-garage",
        name: "Corcione Racing Garage",
        logo: "./corcione-racing.png",
        category: "Preparazione & Racing Garage",
        guestBenefit: "",
        platinoBenefit: "",
        fuorigiriBenefit: ""
      },
      {
        id: "xnx-design",
        name: "XNX Design",
        logo: "./xnx-design.png",
        category: "Grafica, Livree & Design",
        guestBenefit: "",
        platinoBenefit: "",
        fuorigiriBenefit: ""
      }
    ],
    // Roster membri verificati (nome/nickname -> livello 'Ospite' | 'Platino' | 'FUORIGIRI')
    membersRoster: [],
    // Regolamento ufficiale uscite di gruppo
    clubRules: [
      "Rispettare sempre la posizione assegnata nel gruppo e mantenere distanza di sicurezza in curva e in rettilineo.",
      "Vietato superare il capogruppo o improvvisare sorpassi azzardati all'interno del convoglio.",
      "Controllare sempre pressione gomme, freni, livello olio e carburante prima della partenza (vedi checklist Pre-Ride).",
      "In caso di sosta, imprevisto o emergenza, segnalare tempestivamente allo staff e utilizzare SOS Strada GPS."
    ],
    // Privilegi esclusivi Livello FUORIGIRI (gestibili in Admin)
    fuorigiriPerks: []
  }
};
