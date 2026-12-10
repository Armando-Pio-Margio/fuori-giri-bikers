// Fuori Giri Bikers · Digital Cockpit — Configurazione Base & Stato Iniziale
// REGOLA ZERO CONTENUTI INVENTATI: nessun numero, sconto, notizia o dato fittizio precompilato.

window.FGB_CONFIG = {
  appName: "Fuori Giri Bikers · Digital Cockpit",
  workerUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev",
  officialContacts: {
    email: "fuorigiribikers@gmail.com",
    phoneDisplay: "3336614845",
    whatsappNumber: "393336614845",
    whatsappGroupUrl: "https://chat.whatsapp.com/BSJu4Nxtct177UZXEaVQyP",
    instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",
    instagramHandle: "@fuori.giri.bikers"
  },
  firebaseConfig: {
    apiKey: "AIzaSyC48w58LvfB7GX4W2_PbIYW_58AtWJXx6U",
    authDomain: "fuori-giri-bikers.firebaseapp.com",
    projectId: "fuori-giri-bikers",
    storageBucket: "fuori-giri-bikers.firebasestorage.app",
    messagingSenderId: "482975508084",
    appId: "1:482975508084:web:f64d6316b058b82e6ad321",
    measurementId: "G-LC10Y6Z195"
  },
  // 3° Motore di Riserva Opzionale (Supabase Free PostgreSQL - lascia vuoto finché non lo attivi)
  supabaseConfig: {
    url: "https://adkkoqzupfxpdpoupvue.supabase.co",
    anonKey: "sb_publishable_jCf3LIU1V_ROWRtIWelyIA_8PVBXPMo"
  },
  vr46Quotes: [
    "The Doctor · #46 — Tavullia Heritage Edition",
    "Modalità 46 attiva: giallo fluo e cuore racing.",
    "Passione vera su due ruote · Fuori Giri Bikers."
  ]
};

window.FGB_DEFAULT_STATE = {
  // 1. Contatori del club (da compilare realmente nell'Admin)
  clubStats: {
    annoFondazione: "",
    eventiRaduni: "",
    riderAttivi: "",
    partnerUfficiali: "5",
    kmPercorsi: ""
  },

  // 2. Albo d'Oro & Eventi (passati e in programma; in programma mostrati per primi)
  eventi: [
    {
      id: "evt_bklf_2026_06_07",
      titolo: "Raduno Ufficiale BKLF Academy",
      data: "2026-06-07",
      stato: "passato",
      inEvidenza: true,
      luogo: "BKLF Academy",
      descrizione: "",
      foto: [],
      allegati: []
    }
  ],

  // 3. Sondaggio uscita weekend & Mete
  sondaggioMeta: {
    titolo: "Uscita Domenicale",
    opzioni: []
  },
  votiDomenica: {},
  votiPerUtente: {},

  // 4. Fotografi sui passi (weekend) e siti/pagine di riferimento modificabili da Admin
  fotografiWeekend: [],
  sitiFotografi: [],

  // 5. Presenze Weekend & Puntelli (nessun puntello inventato)
  presenzeSettimana: {
    venerdi: {},
    sabato: {},
    domenica: {}
  },
  puntelliUfficiali: [],
  proposteGiri: [],

  // 6. Notizie dal Motorsport (per categoria: MotoGP, CIV, Superbike, ecc. con testo interno completo)
  newsMotorsport: [],

  // 7. Store Ufficiale FGB (Maglia Ufficiale FGB a 16€ confermata, foto e dettagli modificabili da Admin)
  storeProdotti: [
    {
      id: "prod_maglia_fgb",
      nome: "Maglia Ufficiale FGB",
      prezzo: "16€",
      descrizione: "",
      taglie: ["S", "M", "L", "XL", "XXL"],
      disponibile: true,
      foto: ""
    }
  ],

  // 8. Mercatino Moderato
  mercatinoApprovati: [],
  mercatinoPending: [],

  // 9. Partner Ufficiali confermati (sconti VIP, sconti FUORIGIRI, attività, logo e allegati selettivi configurabili da Admin)
  partners: [
    {
      id: "partner_cs_selleria",
      nome: "CS Selleria",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    },
    {
      id: "partner_adrenalin_bike",
      nome: "Adrenalin Bike",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    },
    {
      id: "partner_corcione_racing",
      nome: "Corcione Racing",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    },
    {
      id: "partner_lucios_garage",
      nome: "Lucio's Garage",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    },
    {
      id: "partner_xnx_design",
      nome: "XNX Design",
      settore: "",
      descrizione: "",
      logo: "",
      scontoVip: "",
      scontoFuorigiri: "",
      allegato: null
    }
  ],

  // 10. Regolamento & Vantaggi Esclusivi FUORIGIRI (da configurare realmente in Admin)
  regolamentoClub: [],
  vantaggiFuorigiri: [],

  // 11. Membri approvati & Richieste in attesa (gestiti solo da Admin tramite Worker)
  membri: {},
  pendingMembers: []
};
