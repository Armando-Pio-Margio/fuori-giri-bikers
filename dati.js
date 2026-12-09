window.FGB_DATA = {
  apiBase: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev",
  channels: {
    whatsappStaff: "393518114084",
    whatsappGroup: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
    instagram: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",
    sponsorEmail: ""
  },
  pitBoard: "Benvenuti nel Digital Cockpit Fuori Giri Bikers · Vota la meta di domenica e controlla il Passaporto Vantaggi!",
  stats: [
    { id: "founded", label: "Anno di Nascita", value: "2024" },
    { id: "events", label: "Eventi & Raduni", value: "18+" },
    { id: "riders", label: "Rider Attivi", value: "65+" },
    { id: "partners", label: "Partner Ufficiali", value: "4" },
    { id: "km", label: "Km Percorsi Insieme", value: "14.500+" }
  ],
  levels: [
    { id: "ospite", name: "Ospite", color: "#94a3b8", order: 0 },
    { id: "vip", name: "VIP", color: "#ffd000", order: 1 },
    { id: "fuorigiri", name: "FUORIGIRI", color: "#ff2a2a", order: 2 }
  ],
  sponsors: [
    {
      id: "cs-selleria",
      name: "CS Selleria",
      category: "Selleria & Personalizzazioni Moto",
      location: "Campania",
      instagram: "https://www.instagram.com/fuori.giri.bikers",
      benefitsByLevel: {
        ospite: "Nessuna convenzione attiva per Ospiti (Richiedi tessera VIP o FUORIGIRI)",
        vip: "Sconto dedicato tesserati VIP su rivestimenti sella e ricami personalizzati (da definire in Admin)",
        fuorigiri: "Massima agevolazione FUORIGIRI + priorità lavorazione sella custom (da definire in Admin)"
      }
    },
    {
      id: "adrenalin-bike",
      name: "Adrenalin Bike",
      category: "Officina, Ricambi & Preparazioni",
      location: "Agro Aversano",
      instagram: "https://www.instagram.com/fuori.giri.bikers",
      benefitsByLevel: {
        ospite: "Accesso standard listino",
        vip: "Sconto tesserati VIP su tagliandi, pneumatici e ricambi (da definire in Admin)",
        fuorigiri: "Sconto top FUORIGIRI su manodopera, gomme e componenti racing (da definire in Admin)"
      }
    },
    {
      id: "corcione-racing",
      name: "Corcione Racing Garage",
      category: "Preparazioni Racing & Ciclistica",
      location: "Campania",
      instagram: "https://www.instagram.com/fuori.giri.bikers",
      benefitsByLevel: {
        ospite: "Nessuna convenzione attiva per Ospiti",
        vip: "Check-up ciclistica dedicato tesserati VIP (da definire in Admin)",
        fuorigiri: "Agevolazione esclusiva FUORIGIRI su assetto, sospensioni e preparazione (da definire in Admin)"
      }
    },
    {
      id: "xnx-design",
      name: "XNX Design",
      category: "Grafiche Moto, Wrapping & Livree",
      location: "Italia",
      instagram: "https://www.instagram.com/fuori.giri.bikers",
      benefitsByLevel: {
        ospite: "Nessuna convenzione attiva per Ospiti",
        vip: "Sconto tesserati VIP su kit grafiche e adesivi (da definire in Admin)",
        fuorigiri: "Sconto massimo FUORIGIRI su livree complete su misura (da definire in Admin)"
      }
    }
  ],
  events: [
    {
      id: "bklf-2026",
      title: "Raduno Ufficiale FGB @ BKLF Academy",
      date: "7 Giugno 2026",
      location: "BKLF Academy",
      summary: "Evento ufficiale Fuori Giri Bikers con esposizione moto, contest, area partner e community meeting.",
      photos: ["logo-fgb.png"]
    }
  ],
  photographers: [
    {
      id: "ph-1",
      name: "Spotter Passi Campania",
      spot: "Forca d'Acero",
      hours: "09:30 – 13:00 Domenica",
      instagram: "https://www.instagram.com/fuori.giri.bikers"
    }
  ],
  poll: {
    question: "Dove puntiamo le ruote questa Domenica?",
    options: [
      { id: "opt-1", label: "Forca d'Acero", mapsUrl: "https://maps.google.com/?q=Forca+d'Acero", votes: 14 },
      { id: "opt-2", label: "Monte Taburno", mapsUrl: "https://maps.google.com/?q=Monte+Taburno", votes: 9 },
      { id: "opt-3", label: "Costiera / Monte Faito", mapsUrl: "https://maps.google.com/?q=Monte+Faito", votes: 11 }
    ],
    proposals: []
  },
  attendance: {
    Venerdi: ["Armando", "Lorenzo"],
    Sabato: ["Armando", "Salvatore"],
    Domenica: ["Armando", "Lorenzo", "Michela"]
  },
  checkpoints: [
    { name: "Puntello Aversa", time: "08:30", weather: "Sereno 21°C", maps: "https://maps.google.com/?q=Aversa" },
    { name: "Puntello Lago Patria", time: "09:00", weather: "Poco nuvoloso 22°C", maps: "https://maps.google.com/?q=Lago+Patria" },
    { name: "Puntello Licola", time: "09:15", weather: "Sereno 22°C", maps: "https://maps.google.com/?q=Licola" },
    { name: "Meta Domenica", time: "11:00", weather: "Soleggiato 19°C", maps: "https://maps.google.com/?q=Forca+d'Acero" }
  ],
  news: [
    {
      id: "news-1",
      category: "MotoGP",
      title: "Aggiornamento Test & Telemetria MotoGP: analisi passo gara e novità aerodinamiche",
      summary: "Focus sui riferimenti cronometrici dei piloti ufficiali e sulle soluzioni tecniche portate in pista.",
      body: "Articolo completo gestibile e aggiornabile direttamente dalla Direzione Gara in admin.html con link alla fonte ufficiale.",
      sourceUrl: "https://www.motogp.com"
    },
    {
      id: "news-2",
      category: "WSBK",
      title: "Superbike: sfide al vertice e sviluppo elettronica tra Ducati, Yamaha e Aprilia",
      summary: "Resoconto tecnico delle ultime sessioni ufficiali del mondiale derivate di serie.",
      body: "Approfondimento sulle scelte di mescola e gestione dell'erogazione nelle fasi finali di gara.",
      sourceUrl: "https://www.worldsbk.com"
    },
    {
      id: "news-3",
      category: "CIV",
      title: "Campionato Italiano Velocità: calendario e protagonisti delle classi nazionali",
      summary: "Tutti i dettagli sui circuiti italiani e sui giovani talenti tricolori.",
      body: "Aggiornamenti ufficiali dal paddock CIV modificabili dal pannello amministratore.",
      sourceUrl: "https://www.civ.tv"
    }
  ],
  marketplace: [
    {
      id: "mkt-1",
      title: "Scarico Sportivo Omologato (Annuncio Reale)",
      category: "Scarichi & Motore",
      price: "220 €",
      seller: "Armando",
      phone: "393518114084",
      description: "In ottime condizioni, completo di db-killer e fascetta.",
      image: "logo-fgb.png",
      approved: true,
      contacts: 3
    }
  ],
  store: [
    {
      id: "st-1",
      name: "T-Shirt Ufficiale Fuori Giri Bikers (Edizione Club)",
      price: "20 €",
      sizes: ["S", "M", "L", "XL"],
      image: "logo-fgb.png"
    }
  ],
  members: [
    { name: "Armando", code: "FGB-001", level: "fuorigiri", bike: "Kawasaki Z800e" },
    { name: "Lorenzo", code: "FGB-002", level: "fuorigiri", bike: "Admin / Co-Organizer" }
  ],
  rules: [
    "Rispetto assoluto del Codice della Strada nei tratti urbani e di trasferimento.",
    "Partenza puntuale dai puntelli con serbatoio pieno e pressione gomme controllata.",
    "Nessun sorpasso azzardato all'interno del gruppo: si viaggia in sicurezza e compatti.",
    "Uso obbligatorio di casco integrale/modulare omologato e abbigliamento protettivo adeguato."
  ],
  chat: [
    { author: "Armando", text: "Benvenuti nel nuovo Digital Cockpit v23.1! Provate gli spicchi del contagiri in basso.", time: "16:30" }
  ],
  communityGallery: [
    { url: "logo-fgb.png", author: "FGB Staff", caption: "Fuori Giri Bikers Official", approved: true }
  ]
};
