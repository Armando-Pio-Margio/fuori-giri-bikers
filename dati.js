window.FGB_CONFIG = {
  apiUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev",
  whatsappNumber: "393336614845",
  whatsappGroup: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",
  instagramHandle: "@fuori.giri.bikers",
  sponsorEmail: "fuorigiribikers@gmail.com"
};

window.FGB_DATA = {
  clubStats: {
    foundedYear: 2024,
    eventsCount: "",
    activeRiders: "",
    officialPartners: 4,
    totalKm: ""
  },
  pitBoard: {
    active: true,
    badge: "DIREZIONE GARA",
    message: "Benvenuti nel Digital Cockpit FGB! Seleziona gli spicchi del contagiri per navigare nelle sezioni."
  },
  levels: [
    { id: "ospite", name: "Ospite", rank: 0, theme: "ospite", description: "Accesso base al cockpit e lettura sondaggi." },
    { id: "platino", name: "Platino", rank: 1, theme: "platino", description: "Membro tesserato FGB con convenzioni attive presso i partner aderenti." },
    { id: "fuorigiri", name: "FUORIGIRI", rank: 2, theme: "fuorigiri", description: "Livello massimo Rosso Rubino & Oro: accesso totale al 6° spicchio e massimi vantaggi." }
  ],
  sponsors: [
    {
      id: "cs-selleria",
      name: "CS Selleria",
      category: "Selleria & Personalizzazione Moto",
      description: "Rivestimenti selle su misura, ricami racing, memory foam e lavorazioni artigianali per moto stradali e pista.",
      phone: "3336614845",
      instagram: "@fuori.giri.bikers",
      logo: "sponsor-cs-selleria.png",
      perks: {
        platino: "",
        fuorigiri: ""
      }
    },
    {
      id: "adrenalin-bike",
      name: "Adrenalin Bike",
      category: "Ricambi, Abbigliamento & Accessori",
      description: "Punto di riferimento per caschi, tute, protezioni, ricambi e componentistica performance.",
      phone: "3336614845",
      instagram: "@fuori.giri.bikers",
      logo: "sponsor-adrenalin-bike.png",
      perks: {
        platino: "",
        fuorigiri: ""
      }
    },
    {
      id: "corcione-racing",
      name: "Corcione Racing Garage",
      category: "Officina Meccanica & Preparazioni",
      description: "Tagliandi, sospensioni, freni, diagnostica e messa a punto ciclistica e motore.",
      phone: "3336614845",
      instagram: "@fuori.giri.bikers",
      logo: "sponsor-corcione-racing.png",
      perks: {
        platino: "",
        fuorigiri: ""
      }
    },
    {
      id: "xnx-design",
      name: "XNX Design",
      category: "Grafiche, Wrapping & Livree",
      description: "Progettazione grafica, carene replica, adesivi prespaziati e wrapping completo moto e caschi.",
      phone: "3336614845",
      instagram: "@fuori.giri.bikers",
      logo: "sponsor-xnx-design.png",
      perks: {
        platino: "",
        fuorigiri: ""
      }
    }
  ],
  alboOro: [
    {
      id: "bklf-2026",
      title: "Raduno Ufficiale FGB · BKLF Academy",
      date: "7 Giugno 2026",
      location: "BKLF Academy",
      badge: "EVENTO UFFICIALE",
      summary: "Una giornata intera dedicata alla passione su due ruote: esposizione club, contest moto, area partner ufficiali e premiazioni.",
      story: "Il 7 Giugno 2026 i Fuori Giri Bikers hanno firmato uno degli appuntamenti più partecipati della stagione presso BKLF Academy. Moto schierate, stand degli sponsor ufficiali, contest dedicati e tantissimi rider arrivati da tutta la regione per condividere la stessa passione.",
      cover: "evento-bklf-cover.jpg",
      photos: []
    }
  ],
  motorsportNews: [
    {
      id: "news-1",
      category: "MOTOGP",
      slotLabel: "Edizione Mattina / Pomeriggio",
      title: "Aggiornamento MotoGP · Configurabile da Direzione Gara",
      summary: "Inserisci o aggiorna da admin.html le 3 notizie motorsport principali della giornata (ogni 12 ore) con testo completo interno.",
      fullText: "Questo spazio ospita la notizia motorsport completa direttamente dentro il Digital Cockpit, senza uscire dall'app. Dal pannello admin.html puoi aggiornare titolo, categoria, testo integrale dell'articolo e slot orario (Mattina / Sera) due volte al giorno.",
      sourceName: "Direzione Gara FGB",
      updatedAt: "Aggiornamento ogni 12h"
    },
    {
      id: "news-2",
      category: "WSBK",
      slotLabel: "Edizione Mattina / Pomeriggio",
      title: "Superbike & Test Ufficiali · Spazio Redazione FGB",
      summary: "Cliccando su una notizia si apre subito l'articolo integrale nel cockpit senza reindirizzamenti esterni.",
      fullText: "Tutte le novità dai box Superbike, tempi dei test e aggiornamenti tecnici selezionati dallo staff FGB per i membri del club.",
      sourceName: "Direzione Gara FGB",
      updatedAt: "Aggiornamento ogni 12h"
    },
    {
      id: "news-3",
      category: "CIV & PISTA",
      slotLabel: "Edizione Mattina / Pomeriggio",
      title: "CIV & Campionati Nazionali · Focus Weekend",
      summary: "Notizie selezionate su CIV, trofei nazionali e giornate in pista.",
      fullText: "Approfondimento dedicato ai campionati italiani velocità, regolamenti e protagonisti del weekend agonistico.",
      sourceName: "Direzione Gara FGB",
      updatedAt: "Aggiornamento ogni 12h"
    }
  ],
  poll: {
    question: "Dove puntiamo il manubrio questa Domenica?",
    deadline: "Chiusura voti Sabato ore 20:00",
    options: [
      { id: "opt-1", label: "Forca d'Acero", mapsQuery: "Forca+d+Acero", votes: [] },
      { id: "opt-2", label: "Passo del Matese", mapsQuery: "Passo+del+Matese", votes: [] },
      { id: "opt-3", label: "Costiera / Monte Faito", mapsQuery: "Monte+Faito", votes: [] },
      { id: "opt-4", label: "Sperlonga & Itri", mapsQuery: "Itri+Sperlonga", votes: [] }
    ]
  },
  photographers: [],
  dismissedAlerts: {},
  weekendPresence: {
    venerdi: [],
    sabato: [],
    domenica: []
  },
  meetingPoints: [
    { id: "mp-1", name: "Puntello Aversa", area: "Aversa (CE)", time: "08:30", weatherCity: "Aversa", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Aversa+CE" },
    { id: "mp-2", name: "Puntello Lago Patria", area: "Lago Patria (NA)", time: "09:00", weatherCity: "Giugliano in Campania", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lago+Patria" },
    { id: "mp-3", name: "Puntello Licola", area: "Licola (NA)", time: "09:15", weatherCity: "Pozzuoli", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Licola" }
  ],
  routeProposals: [],
  storeItems: [
    {
      id: "maglia-fgb-16",
      name: "Maglia Ufficiale Fuori Giri Bikers",
      price: "16€",
      badge: "UFFICIALE FGB",
      description: "T-shirt ufficiale del club Fuori Giri Bikers. Tessuto traspirante ad alta resistenza con grafica ufficiale.",
      sizes: ["S", "M", "L", "XL", "XXL"],
      image: "store-maglia-fgb.jpg"
    }
  ],
  marketplace: [],
  chatMessages: [],
  communityGallery: [],
  members: [],
  membershipRequests: [],
  clubRules: [
    "Puntello puntuale con serbatoio pieno e moto in ordine (gomme, freni, catena).",
    "In gruppo si viaggia sfalsati a zig-zag mantenendo distanza di sicurezza.",
    "Vietati sorpassi azzardati tra membri del gruppo: la strada non è una pista.",
    "La testa e la scopa del gruppo gestiscono il ritmo e segnalano pericoli o bivi.",
    "Rispetto assoluto per i residenti, i limiti nei centri abitati e gli altri utenti della strada."
  ],
  vr46Quotes: [
    "The Doctor is in! Che spettacolo ragazzi!",
    "Se hai un dubbio, tieni aperto.",
    "46 · Nove titoli mondiali, un solo modo di vivere la moto.",
    "WLF · Viva La Figa e il gas sempre spalancato!",
    "Non importa quanto vai forte, importa quanto ti diverti dentro il casco.",
    "Tavullia nel cuore, ginocchio a terra e sorriso stampato."
  ]
};
