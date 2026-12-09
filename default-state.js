/* =========================================================
   FUORI GIRI BIKERS — DEFAULT STATE v93
   Stato iniziale preconfigurato con fallback offline e preset reali
   ========================================================= */
window.FGB_DEFAULT_STATE = {
  version: 93,
  apiBaseUrl: "", // Lasciare vuoto se Worker è sullo stesso dominio (/api/...) oppure inserire URL Worker Cloudflare
  club: {
    name: "Fuori Giri Bikers",
    instagram: "@fuori.giri.bikers",
    foundedYear: "2024",
    eventsCount: 14,
    ridersCount: 48,
    partnersCount: 4,
    totalKm: "18.400 km",
    whatsappGroupUrl: "https://chat.whatsapp.com/",
    staffPhone: "393330000000",
    sponsorEmail: "staff@fuorigiribikers.it",
    pitBoardMessage: "BENVENUTI NEL PORTALE TELEMETRIA FGB v93 • Controlla il sondaggio domenica e attiva la tua Card Vantaggi presso i nostri sponsor ufficiali!",
    pitBoardUpdatedAt: "OGGI • LIVE"
  },
  levels: [
    { id: "ospite", name: "Ospite", color: "#93a1b8", badgeBg: "#161c28", order: 0 },
    { id: "vip", name: "VIP", color: "#ffd000", badgeBg: "#ffd000", order: 1 },
    { id: "fuorigiri", name: "FUORIGIRI", color: "#ff2a2a", accent: "#ffd000", badgeBg: "linear-gradient(135deg,#ff2a2a,#ffd000)", order: 2 }
  ],
  sponsors: [
    {
      id: "sp-cs-selleria",
      name: "CS Selleria",
      category: "Selleria Moto & Rivestimenti Custom",
      location: "Campania",
      instagram: "https://instagram.com/",
      description: "Realizzazione selle moto personalizzate, imbottiture comfort, gel e rivestimenti artigianali racing.",
      perksByLevel: {
        vip: "Sconto 10% su rivestimento sella standard e personalizzazione loghi",
        fuorigiri: "Sconto 20% + inserto gel o ricamo personalizzato FGB incluso"
      }
    },
    {
      id: "sp-adrenalin-bike",
      name: "Adrenalin Bike",
      category: "Officina, Ricambi & Accessori Moto",
      location: "Campania",
      instagram: "https://instagram.com/",
      description: "Assistenza meccanica, tagliandi, gomme, ricambi racing e preparazione ciclistica.",
      perksByLevel: {
        vip: "Sconto 10% su tagliandi completi e ricambi",
        fuorigiri: "Sconto 15% su tagliandi, accessori e montaggio gomme prioritario"
      }
    },
    {
      id: "sp-corcione-racing",
      name: "Corcione Racing Garage",
      category: "Preparazioni Racing & Setup Pista/Strada",
      location: "Campania",
      instagram: "https://instagram.com/",
      description: "Elaborazioni motore, sospensioni, telemetria e preparazione moto sportive e naked.",
      perksByLevel: {
        vip: "Check-up ciclistica e controllo tensioni gratuito pre-uscita",
        fuorigiri: "Sconto 15% su lavorazioni meccaniche, setup sospensioni e ricambi racing"
      }
    },
    {
      id: "sp-xnx-design",
      name: "XNX Design",
      category: "Grafiche Moto, Wrapping & Adesivi Custom",
      location: "Campania",
      instagram: "https://instagram.com/",
      description: "Progettazione grafica livree moto, wrapping integrale, kit adesivi carene e caschi.",
      perksByLevel: {
        vip: "Sconto 10% su kit adesivi e grafiche cerchi",
        fuorigiri: "Sconto 20% su livree complete custom e wrapping"
      }
    }
  ],
  poll: {
    question: "Dove andiamo questa Domenica?",
    options: [
      {
        id: "opt-matese",
        label: "Passo del Matese & Bocca della Selva",
        km: "195 km",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Passo+del+Matese",
        votes: 12,
        voters: []
      },
      {
        id: "opt-taburno",
        label: "Monte Taburno & Camposauro",
        km: "145 km",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Taburno",
        votes: 9,
        voters: []
      },
      {
        id: "opt-terminio",
        label: "Monte Terminio & Lago Laceno",
        km: "210 km",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Terminio",
        votes: 7,
        voters: []
      },
      {
        id: "opt-sperlonga",
        label: "Litoranea Sperlonga & Itri",
        km: "180 km",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Sperlonga+Itri",
        votes: 11,
        voters: []
      }
    ],
    proposals: [
      { id: "prop-1", name: "Forca d'Acero", km: "260 km", votes: 6 },
      { id: "prop-2", name: "Costiera Amalfitana Mattutina", km: "165 km", votes: 4 }
    ]
  },
  attendance: {
    venerdi: ["Armando", "Lorenzo"],
    sabato: ["Armando", "Salvatore", "Michela"],
    domenica: ["Armando", "Lorenzo", "Salvatore", "Vincenzo", "Davide"]
  },
  puntelli: [
    {
      id: "pt-aversa",
      name: "Aversa (Bar / Punto Ritrovo)",
      time: "08:30",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Aversa+CE",
      meteoUrl: "https://www.3bmeteo.com/meteo/aversa"
    },
    {
      id: "pt-lagopatria",
      name: "Lago Patria (Rotonda / Bar)",
      time: "08:45",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lago+Patria",
      meteoUrl: "https://www.3bmeteo.com/meteo/lago+patria"
    },
    {
      id: "pt-licola",
      name: "Licola (Uscita Tangenziale)",
      time: "09:00",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Licola",
      meteoUrl: "https://www.3bmeteo.com/meteo/licola"
    },
    {
      id: "pt-meta",
      name: "Meta Domenica (Arrivo Gruppo)",
      time: "10:30",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Passo+del+Matese",
      meteoUrl: "https://www.3bmeteo.com/meteo/piedimonte+matese"
    }
  ],
  photographers: [
    {
      id: "ph-1",
      name: "BikerShots Campania",
      passName: "Passo del Matese & Bocca della Selva",
      spot: "Tornante Panoramico km 14",
      hours: "09:30 - 13:00",
      instagram: "https://instagram.com/",
      active: true,
      bannerId: "photo-banner-matese-01"
    }
  ],
  news: [
    {
      id: "news-1",
      category: "MOTOGP",
      title: "Test & Assetto Aerodinamico: le ultime novità dai box ufficiali",
      summary: "Analisi tecnica su pacchetti aerodinamici, gestione gomme e tempi sul giro nei test ufficiali MotoGP.",
      content: "I team ufficiali MotoGP continuano lo sviluppo aerodinamico e la messa a punto dell'elettronica in vista dei prossimi appuntamenti in calendario. Grande attenzione all'usura dell'anteriore nelle staccate violente e al bilanciamento in percorrenza.",
      sourceName: "MotoGP.com",
      sourceUrl: "https://www.motogp.com/it",
      date: "Oggi"
    },
    {
      id: "news-2",
      category: "SUPERBIKE (WSBK)",
      title: "Sfida serrata in WorldSBK: setup ciclistico e ritmo gara",
      summary: "Ducati, Yamaha, BMW e Aprilia affilano le armi per la lotta al vertice delle derivate di serie.",
      content: "Nel mondiale Superbike la gestione della gomma morbida da qualifica e la costanza nella Superpole Race restano determinanti. I piloti italiani restano grandi protagonisti nelle prime file.",
      sourceName: "WorldSBK.com",
      sourceUrl: "https://www.worldsbk.com/it",
      date: "Oggi"
    },
    {
      id: "news-3",
      category: "CIV & PISTA",
      title: "Campionato Italiano Velocità: calendario, categorie e giovani talenti",
      summary: "Tutto pronto nei paddock italiani tra Superbike, Supersport e trofei monomarca.",
      content: "Il CIV conferma il suo ruolo centrale per la crescita dei piloti italiani sui circuiti del Mugello, Misano, Imola e Vallelunga, con grande partecipazione anche nei trofei amatoriali.",
      sourceName: "CIV.tv",
      sourceUrl: "https://www.civ.tv/",
      date: "Oggi"
    }
  ],
  pastEvents: [
    {
      id: "ev-bklf-2026",
      title: "Raduno Ufficiale Fuori Giri Bikers @ BKLF Academy",
      date: "7 Giugno 2026",
      location: "BKLF Academy",
      description: "Grande raduno ufficiale moto e auto firmato Fuori Giri Bikers presso BKLF Academy: esposizione club, contest estetici e sound, premiazioni, musica e partner ufficiali presenti nel paddock.",
      photos: []
    },
    {
      id: "ev-forca-acero",
      title: "Uscita di Gruppo Forca d'Acero & Parco Nazionale",
      date: "Maggio 2026",
      location: "Forca d'Acero (FR/AQ)",
      description: "Oltre 250 km tra curve immerse nel verde, sosta pranzo di gruppo e scatti fotografici lungo i tornanti.",
      photos: []
    }
  ],
  members: [
    { id: "m-1", name: "Armando", role: "Founder / Admin", bike: "Kawasaki Z800e", levelId: "fuorigiri", cardCode: "FGB-FG-001" },
    { id: "m-2", name: "Lorenzo", role: "Co-Organizer", bike: "Sport / Naked", levelId: "fuorigiri", cardCode: "FGB-FG-002" },
    { id: "m-3", name: "Salvatore", role: "Rider Ufficiale", bike: "Aprilia RS 457", levelId: "vip", cardCode: "FGB-VIP-003" },
    { id: "m-4", name: "Michela", role: "Rider Ufficiale", bike: "QJ Motor SRK 125 S", levelId: "vip", cardCode: "FGB-VIP-004" }
  ],
  pendingMemberRequests: [],
  chatMessages: [
    { id: "c-1", author: "Armando", time: "18:30", text: "Ragazzi votate la meta di domenica così organizziamo i puntelli!" },
    { id: "c-2", author: "Lorenzo", time: "18:42", text: "Presente domenica! Controllate pressione gomme prima di partire." }
  ],
  galleryItems: [],
  marketItems: [
    {
      id: "mk-1",
      title: "Terminale Scarico Sportivo Omologato + DB Killer",
      category: "Scarichi & Motore",
      price: "240 €",
      seller: "Staff FGB",
      phone: "393330000000",
      description: "Ottime condizioni, completo di fascetta e raccordo. Contatto diretto su WhatsApp.",
      photo: "",
      status: "approved",
      contactsCount: 3
    }
  ],
  storeItems: [
    {
      id: "st-1",
      name: "T-Shirt Ufficiale Fuori Giri Bikers Edition",
      price: "20 €",
      sizes: ["S", "M", "L", "XL"],
      description: "Cotone pesante nero racing con logo ufficiale FGB fronte/retro."
    },
    {
      id: "st-2",
      name: "Portachiavi Ricamato 'FUORI GIRI' + Adesivi Casco",
      price: "8 €",
      sizes: ["Unica"],
      description: "Portachiavi in tessuto anti-graffio per piastra sterzo + coppia adesivi prespaziati."
    }
  ]
};
