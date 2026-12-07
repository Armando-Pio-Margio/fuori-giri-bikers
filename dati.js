const FGB_STORAGE_KEY = "fgb_cockpit_v10_state";

const FGB_DEFAULT_DATA = {
  meta: {
    version: "v10",
    minAppVersion: "v10",
    dataVersion: 10,
    clubName: "FUORI GIRI BIKERS",
    clubTag: "FGB • COCKPIT v10",
    updatedAt: new Date().toISOString()
  },

  groupStats: {
    activeRiders: 48,
    totalKmLogged: 18420,
    ralliesCompleted: 9,
    partnerVenues: 6
  },

  photographersRadar: [
    {
      id: "fot-1",
      name: "Fotografo Passo Faito",
      passOrSpot: "Monte Faito",
      dayLabel: "Domenica 13 Dicembre 2026",
      timeSlot: "09:30 - 13:30",
      verified: true,
      verificationNote: "Confermato dallo Staff FGB",
      status: "Attivo",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    },
    {
      id: "fot-2",
      name: "Fotografo Lago Laceno",
      passOrSpot: "Lago Laceno",
      dayLabel: "Sabato 19 Dicembre 2026",
      timeSlot: "10:00 - 14:00",
      verified: true,
      verificationNote: "Verificato",
      status: "Programmato",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    },
    {
      id: "fot-3",
      name: "Fotografo Itri - Sperlonga",
      passOrSpot: "Itri - Sperlonga",
      dayLabel: "Domenica 20 Dicembre 2026",
      timeSlot: "10:30 - 15:00",
      verified: false,
      verificationNote: "In attesa di verifica",
      status: "Da Verificare",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    }
  ],

  motorsportFeed: [
    {
      id: "ms-1",
      title: "Motorsport Totale: preparazione 2027, telai e piste",
      category: "Motorsport Totale",
      date: "07 Dic 2026",
      source: "FGB Motorsport",
      summary: "Novità tecniche, regolamenti e preparativi per la stagione 2027.",
      fullText: "Analisi completa sulle novità in arrivo per la stagione 2027, gestione gomme, assetti e aggiornamento sui principali campionati e salite.",
      externalUrl: "https://www.motogp.com",
      imageUrl: ""
    },
    {
      id: "ms-2",
      title: "Ciclistica, freni e assetto: cosa conta davvero",
      category: "Tecnica",
      date: "05 Dic 2026",
      source: "FGB Garage",
      summary: "Spurgo freni, pompa radiale, tubi in treccia e taratura sospensioni.",
      fullText: "Dettagli pratici su impianto frenante, tubi in treccia e regolazioni ciclistiche per avere feeling pulito e sicuro in strada e in uscita di curva.",
      externalUrl: "https://www.gpone.com",
      imageUrl: ""
    },
    {
      id: "ms-3",
      title: "Gomme e asfalto freddo: pressione e controllo usura",
      category: "Sicurezza",
      date: "03 Dic 2026",
      source: "FGB Safety",
      summary: "Come gestire mescole, pressione e usura prima dell'85% di soglia.",
      fullText: "Con il calo delle temperature l'asfalto chiede più attenzione. Controlla periodicamente battistrada, pressione e chilometraggio nel tuo Box.",
      externalUrl: "https://www.dueruote.it",
      imageUrl: ""
    }
  ],

  boardDestinations: [
    {
      id: "meta-1",
      name: "Monte Faito",
      region: "Campania",
      difficulty: "Medio",
      status: "Aperta",
      notes: "Tornanti panoramici, attenzione a tratti umidi o foglie."
    },
    {
      id: "meta-2",
      name: "Lago Laceno",
      region: "Campania",
      difficulty: "Medio",
      status: "Aperta",
      notes: "Percorso appenninico classico per uscite di gruppo."
    },
    {
      id: "meta-3",
      name: "Monte Taburno & Castello di Montesarchio",
      region: "Campania",
      difficulty: "Medio",
      status: "Aperta",
      notes: "Curve e borghi con ottimo ritmo."
    },
    {
      id: "meta-4",
      name: "Matese",
      region: "Campania / Molise",
      difficulty: "Impegnativa",
      status: "In Valutazione",
      notes: "Verificare sempre condizioni meteo e asfalto in quota."
    },
    {
      id: "meta-5",
      name: "Itri - Sperlonga",
      region: "Lazio",
      difficulty: "Turistica",
      status: "Aperta",
      notes: "Tratto costiero panoramico."
    }
  ],

  weatherRadar: {
    updatedAt: "Aggiornamento Radar FGB",
    zoneSummary: "Campania & Percorsi Principali",
    status: "Attivo",
    alerts: [
      "Asfalto freddo al mattino: primi km graduali.",
      "Possibile umidità all'ombra e sui passi.",
      "Verifica meteo locale prima della partenza."
    ]
  },

  alboEvents: [
    {
      id: "albo-bklf-2026",
      title: "Raduno FGB @ BKLF Academy",
      date: "07 Giugno 2026",
      location: "BKLF Academy",
      status: "Completato",
      description: "Raduno FGB presso BKLF Academy con moto, auto, sponsor e community.",
      photos: []
    }
  ],

  pendingRidePhotos: [],

  partners: [
    {
      id: "part-1",
      name: "Lucio's Garage",
      category: "Officina",
      tier: "VERDE",
      discountVerde: "10% vantaggi certificati",
      discountGiallo: "Scontistica dedicata Gialli",
      description: "Convenzione ufficiale per i rider FGB."
    },
    {
      id: "part-2",
      name: "Adrenalin Bike",
      category: "Abbigliamento & Accessori",
      tier: "VERDE",
      discountVerde: "10% vantaggi certificati",
      discountGiallo: "Scontistica dedicata Gialli",
      description: "Convenzione per soci Gialli e Verdi."
    },
    {
      id: "part-3",
      name: "CS Selleria",
      category: "Selle",
      tier: "GIALLO",
      discountVerde: "10% vantaggi certificati",
      discountGiallo: "Scontistica dedicata Gialli",
      description: "Lavorazioni e personalizzazioni dedicate al club."
    }
  ],

  rulesList: [
    {
      title: "1. Codice della Strada e Rispetto del Gruppo",
      text: "Massimo rispetto del codice della strada, niente gare su strada pubblica e attenzione verso tutti i rider."
    },
    {
      title: "2. Abbigliamento Tecnico e Sicurezza",
      text: "Casco allacciato, protezioni adeguate, guanti e calzature tecniche obbligatorie in ogni uscita."
    },
    {
      title: "3. Ordine di Marcia",
      text: "Mantieni la posizione e le distanze di sicurezza senza improvvisare sorpassi pericolosi nel gruppo."
    },
    {
      title: "4. Efficienza del Mezzo",
      text: "Moto in ordine con gomme, freni, luci e livelli controllati prima di partire."
    },
    {
      title: "5. Rispetto verso Partner e Territorio",
      text: "Comportamento corretto presso i locali, i partner convenzionati e durante le soste."
    },
    {
      title: "6. Livelli Gialli / Verdi e Medaglie",
      text: "I vantaggi dei Verdi sono certificati; i Gialli hanno scontistica dedicata per crescere e ottenere vantaggi superiori."
    }
  ],

  polls: [
    {
      id: "poll-1",
      question: "Prossima uscita: quale meta preferisci?",
      options: [
        { id: "opt-a", label: "Monte Faito", votes: 0 },
        { id: "opt-b", label: "Lago Laceno", votes: 0 },
        { id: "opt-c", label: "Taburno", votes: 0 }
      ],
      userVotedOptionId: null
    }
  ],

  riderProfile: {
    name: "Rider FGB",
    nickname: "Fuori Giri",
    bikeModel: "Moto FGB",
    clubTier: "GIALLO",
    medals: ["Bronzo"],
    bio: "Membro Fuori Giri Bikers."
  },

  myBox: {
    tireKmCurrent: 0,
    tireKmMax: 6000,
    insuranceExpiry: "",
    bolloExpiry: "",
    revisionExpiry: "",
    maintenanceNotes: ""
  }
};

function cloneDefaultData() {
  return JSON.parse(JSON.stringify(FGB_DEFAULT_DATA));
}

function loadLocalAppData() {
  try {
    const raw = localStorage.getItem(FGB_STORAGE_KEY);
    if (!raw) return cloneDefaultData();
    return mergeWithDefaults(JSON.parse(raw));
  } catch (e) {
    return cloneDefaultData();
  }
}

function mergeWithDefaults(incoming) {
  const base = cloneDefaultData();
  if (!incoming || typeof incoming !== "object") return base;

  const incomingVer = Number(incoming.meta?.dataVersion || 0);
  const baseVer = Number(base.meta.dataVersion || 10);

  return {
    ...base,
    ...incoming,
    meta: {
      ...base.meta,
      ...(incoming.meta || {}),
      version: "v10",
      minAppVersion: "v10",
      dataVersion: Math.max(incomingVer, baseVer)
    },
    groupStats: { ...base.groupStats, ...(incoming.groupStats || {}) },
    weatherRadar: { ...base.weatherRadar, ...(incoming.weatherRadar || {}) },
    riderProfile: { ...base.riderProfile, ...(incoming.riderProfile || {}) },
    myBox: { ...base.myBox, ...(incoming.myBox || {}) },
    photographersRadar: Array.isArray(incoming.photographersRadar) ? incoming.photographersRadar : base.photographersRadar,
    motorsportFeed: Array.isArray(incoming.motorsportFeed) ? incoming.motorsportFeed : base.motorsportFeed,
    boardDestinations: Array.isArray(incoming.boardDestinations) ? incoming.boardDestinations : base.boardDestinations,
    alboEvents: Array.isArray(incoming.alboEvents) ? incoming.alboEvents : base.alboEvents,
    pendingRidePhotos: Array.isArray(incoming.pendingRidePhotos) ? incoming.pendingRidePhotos : base.pendingRidePhotos,
    partners: Array.isArray(incoming.partners) ? incoming.partners : base.partners,
    rulesList: Array.isArray(incoming.rulesList) && incoming.rulesList.length > 0 ? incoming.rulesList : base.rulesList,
    polls: Array.isArray(incoming.polls) ? incoming.polls : base.polls
  };
}

function saveLocalAppData(data) {
  const clean = mergeWithDefaults(data);
  clean.meta.version = "v10";
  clean.meta.minAppVersion = "v10";
  clean.meta.dataVersion = Math.max(Number(clean.meta.dataVersion || 10), 10);
  clean.meta.updatedAt = new Date().toISOString();
  localStorage.setItem(FGB_STORAGE_KEY, JSON.stringify(clean));
  return clean;
}
