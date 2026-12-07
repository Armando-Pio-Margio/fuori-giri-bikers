/* ============================================================================
   FGB COCKPIT v7 - DATI INIZIALI E STRUTTURA BASE
   ============================================================================ */

const FGB_STORAGE_KEY = "fgb_cockpit_v7_state";

const FGB_DEFAULT_DATA = {
  meta: {
    version: "v7",
    minAppVersion: "v7",
    dataVersion: 7,
    clubName: "FUORI GIRI BIKERS",
    clubTag: "FGB • CAMPANIA & AGRO AVERSANO",
    updatedAt: "2026-12-07T23:00:00.000Z"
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
      name: "Scatti sul Tornante - Marco V.",
      passOrSpot: "Monte Faito / Tornanti Panoramici",
      dayLabel: "Domenica 13 Dicembre 2026",
      timeSlot: "09:30 - 13:30",
      verified: true,
      verificationNote: "Confermato dallo Staff FGB",
      status: "Attivo / Programmato",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    },
    {
      id: "fot-2",
      name: "Apex & Curva - Luca R.",
      passOrSpot: "Lago Laceno / Strada del Passo",
      dayLabel: "Sabato 19 Dicembre 2026",
      timeSlot: "10:00 - 14:00",
      verified: true,
      verificationNote: "Verificato - Presenza programmata",
      status: "In Programmazione",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    },
    {
      id: "fot-3",
      name: "Pieghe del Sud - Elena S.",
      passOrSpot: "Costiera / Itri - Sperlonga",
      dayLabel: "Domenica 20 Dicembre 2026",
      timeSlot: "10:30 - 15:00",
      verified: false,
      verificationNote: "In attesa di conferma meteo/staff",
      status: "Da Verificare",
      contactOrLink: "https://instagram.com",
      photoUrl: ""
    }
  ],

  motorsportFeed: [
    {
      id: "ms-1",
      title: "MotoGP & CIVS: preparazione stagione 2027 e test invernali",
      category: "Motorsport Totale",
      date: "07 Dic 2026",
      source: "FGB Motorsport Desk",
      summary: "Analisi tecnica dei telai, elettronica e novità regolamentari in vista della stagione 2027 tra motomondiale e salite.",
      fullText: "La stagione 2027 si avvicina con sviluppi importanti su aerodinamica, gestione gomme e campionati nazionali. Nel gruppo FGB seguiamo sia il motomondiale che il Campionato Italiano Velocità in Salita per confrontare assetti, frenate e telemetria amatoriale.",
      externalUrl: "https://www.motogp.com",
      imageUrl: ""
    },
    {
      id: "ms-2",
      title: "Freni radiali e tubi in treccia su stradali: cosa cambia davvero in staccata",
      category: "Tecnica & Ciclistica",
      date: "05 Dic 2026",
      source: "FGB Garage Lab",
      summary: "Pompa radiale, spurgo preciso e tubi in treccia riducono l'effetto polmone e rendono la leva più modulabile.",
      fullText: "Passare a una configurazione con pompa radiale e tubi in treccia migliora la sensibilità sull'attacco della pastiglia. Restano fondamentali lo spurgo perfetto, il controllo del gioco leva e una guida pulita senza improvvisazioni su strada aperta.",
      externalUrl: "https://www.gpone.com",
      imageUrl: ""
    },
    {
      id: "ms-3",
      title: "Gomme stradali sport-touring e hypersport: quando sostituirle senza rischi",
      category: "Gomme & Sicurezza",
      date: "03 Dic 2026",
      source: "FGB Safety",
      summary: "Non aspettare mai le tele: mescola indurita, spalla consumata e umidità invernale cambiano subito il grip.",
      fullText: "Con le temperature più basse dell'inverno le gomme impiegano più tempo ad andare in temperatura. Controlla regolarmente pressione, intagli e usura asimmetrica, usando anche il tracking chilometri nel tuo Box personale.",
      externalUrl: "https://www.dueruote.it",
      imageUrl: ""
    }
  ],

  boardDestinations: [
    {
      id: "meta-1",
      name: "Monte Faito",
      region: "Campania (NA)",
      difficulty: "Medio / Tecnico",
      status: "Aperta",
      notes: "Tornanti panoramici e vista sul Golfo. Attenzione a tratti umidi o foglie in quota."
    },
    {
      id: "meta-2",
      name: "Lago Laceno & Bagnoli Irpino",
      region: "Campania (AV)",
      difficulty: "Medio",
      status: "Aperta",
      notes: "Ottimo giro appenninico con aria fresca e soste ristoro dedicate ai gruppi."
    },
    {
      id: "meta-3",
      name: "Monte Taburno & Castello di Montesarchio",
      region: "Campania (BN)",
      difficulty: "Medio / Veloce",
      status: "Aperta",
      notes: "Percorso vario tra collina e borghi, ideale per uscite di mezza giornata."
    },
    {
      id: "meta-4",
      name: "Matese & Lago del Matese",
      region: "Campania / Molise (CE/CB)",
      difficulty: "Impegnativa",
      status: "In Valutazione",
      notes: "Quota elevata: verificare sempre assenza di ghiaccio o brecciolino prima di partire."
    },
    {
      id: "meta-5",
      name: "Itri - Sperlonga",
      region: "Lazio (LT)",
      difficulty: "Turistica / Panoramica",
      status: "Aperta",
      notes: "Curve costiere e scorci sul mare, ottima per giri completi con sosta."
    }
  ],

  weatherRadar: {
    updatedAt: "Oggi • Aggiornamento Radar FGB",
    zoneSummary: "Agro Aversano / Casertano / Costiera / Appennino Campano",
    status: "Monitoraggio Attivo",
    alerts: [
      "Asfalto freddo al mattino presto: primi chilometri sempre graduali.",
      "Possibile umidità e fogliame su tratti ombreggiati o in quota.",
      "Controlla sempre il meteo del passo specifico prima di confermare l'uscita."
    ]
  },

  alboEvents: [
    {
      id: "albo-bklf-2026",
      title: "Raduno FGB @ BKLF Academy",
      date: "07 Giugno 2026",
      location: "Lago Patria / Area BKLF",
      status: "Completato",
      description: "Grande raduno moto e auto organizzato da Fuori Giri Bikers presso BKLF Academy con area espositiva, contest, sponsor e community.",
      photos: []
    },
    {
      id: "albo-autunno-2026",
      title: "Tour d'Autunno tra Taburno e Irpinia",
      date: "18 Ottobre 2026",
      location: "Campania",
      status: "Completato",
      description: "Giornata in sella tra curve, soste fotografiche e spirito di gruppo FGB.",
      photos: []
    }
  ],

  pendingRidePhotos: [],

  partners: [
    {
      id: "part-1",
      name: "Lucio's Garage",
      category: "Officina & Preparazioni",
      tier: "VERDE",
      discountVerde: "10% su manodopera e interventi selezionati",
      discountGiallo: "5% su controlli e ricambi convenzionati",
      description: "Supporto tecnico, manutenzione e passione due ruote per la community.",
      badgeNote: "Partner Ufficiale FGB"
    },
    {
      id: "part-2",
      name: "Adrenalin Bike",
      category: "Abbigliamento & Accessori Moto",
      tier: "VERDE",
      discountVerde: "10% su prodotti a catalogo convenzionati",
      discountGiallo: "5% su accessori e articoli selezionati",
      description: "Abbigliamento tecnico, protezioni e accessori per chi vive la moto ogni giorno.",
      badgeNote: "Vantaggi Certificati Verdi"
    },
    {
      id: "part-3",
      name: "CS Selleria",
      category: "Selle & Personalizzazioni",
      tier: "GIALLO",
      discountVerde: "10% su lavorazioni complete",
      discountGiallo: "5% su personalizzazioni e dettagli",
      description: "Cura artigianale delle selle e finiture dedicate ai rider del gruppo.",
      badgeNote: "Convenzione Attiva Gialli & Verdi"
    }
  ],

  rulesList: [
    {
      title: "1. Rispetto del Codice della Strada e del Gruppo",
      text: "Nessuna gara su strada aperta, nessun sorpasso azzardato sui compagni e massima attenzione ai punti di raccolta."
    },
    {
      title: "2. Sicurezza e Abbigliamento Tecnico",
      text: "Casco sempre allacciato, giacca/tuta o protezioni adeguate, guanti e calzature idonee in ogni uscita."
    },
    {
      title: "3. Ordine di Marcia e Staffetta",
      text: "Mantieni la tua posizione in fila sfalsata, non superare chi fa da apripista o chi chiude il gruppo senza intesa."
    },
    {
      title: "4. Moto in Ordine Meccanico",
      text: "Gomme in buono stato, freni efficienti, livelli controllati e serbatoio con autonomia sufficiente prima della partenza."
    },
    {
      title: "5. Rispetto verso Locali, Partner e Territorio",
      text: "Comportamento corretto nei luoghi di sosta, presso i partner convenzionati e con gli altri utenti della strada."
    },
    {
      title: "6. Medaglie, Livelli Gialli/Verdi e Correttezza",
      text: "I riconoscimenti e i vantaggi legati al livello (Giallo / Verde) sono assegnati e verificati secondo le regole interne del club."
    }
  ],

  polls: [
    {
      id: "poll-1",
      question: "Prossima uscita domenicale: quale percorso preferisci?",
      options: [
        { id: "opt-a", label: "Monte Faito", votes: 0 },
        { id: "opt-b", label: "Lago Laceno", votes: 0 },
        { id: "opt-c", label: "Taburno & Montesarchio", votes: 0 }
      ],
      userVotedOptionId: null
    }
  ],

  riderProfile: {
    name: "Rider FGB",
    nickname: "Fuori Giri",
    bikeModel: "Kawasaki Z800e",
    clubTier: "GIALLO",
    medals: ["Bronzo"],
    bio: "Membro della community Fuori Giri Bikers."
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
    const parsed = JSON.parse(raw);
    return mergeWithDefaults(parsed);
  } catch (e) {
    console.warn("Errore lettura dati locali, uso default:", e);
    return cloneDefaultData();
  }
}

function mergeWithDefaults(incoming) {
  const base = cloneDefaultData();
  if (!incoming || typeof incoming !== "object") return base;

  return {
    ...base,
    ...incoming,
    meta: { ...base.meta, ...(incoming.meta || {}) },
    groupStats: { ...base.groupStats, ...(incoming.groupStats || {}) },
    weatherRadar: { ...base.weatherRadar, ...(incoming.weatherRadar || {}) },
    riderProfile: { ...base.riderProfile, ...(incoming.riderProfile || {}) },
    myBox: { ...base.myBox, ...(incoming.myBox || {}) },
    photographersRadar: Array.isArray(incoming.photographersRadar)
      ? incoming.photographersRadar
      : base.photographersRadar,
    motorsportFeed: Array.isArray(incoming.motorsportFeed)
      ? incoming.motorsportFeed
      : base.motorsportFeed,
    boardDestinations: Array.isArray(incoming.boardDestinations)
      ? incoming.boardDestinations
      : base.boardDestinations,
    alboEvents: Array.isArray(incoming.alboEvents)
      ? incoming.alboEvents
      : base.alboEvents,
    pendingRidePhotos: Array.isArray(incoming.pendingRidePhotos)
      ? incoming.pendingRidePhotos
      : base.pendingRidePhotos,
    partners: Array.isArray(incoming.partners)
      ? incoming.partners
      : base.partners,
    rulesList: Array.isArray(incoming.rulesList) && incoming.rulesList.length > 0
      ? incoming.rulesList
      : base.rulesList,
    polls: Array.isArray(incoming.polls)
      ? incoming.polls
      : base.polls
  };
}

function saveLocalAppData(data) {
  try {
    const clean = mergeWithDefaults(data);
    clean.meta.updatedAt = new Date().toISOString();
    localStorage.setItem(FGB_STORAGE_KEY, JSON.stringify(clean));
    return clean;
  } catch (e) {
    console.error("Errore salvataggio locale:", e);
    return data;
  }
}
