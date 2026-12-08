/* ==========================================================================
   FUORI GIRI BIKERS — CENTRAL DATA REPOSITORY (v14.0 - WORKER API)
   ========================================================================== */

window.FGB_API_CONFIG = {
  workerUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev"
};

const FGB_DATA = {
  whatsappNumero: "393514780338",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",

  appConfig: {
    heroKicker: "Fuori Giri Bikers · Digital Cockpit",
    heroTitlePrefix: "Benvenuto nell'app,",
    heroSubtitle: "Passaporto digitale, uscite del weekend, sondaggi, partner convenzionati e mercatino del gruppo.",
    ritrovoBase: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 08:45",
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
      badge: "Community & Strada",
      titolo: "Cos'è Fuori Giri Bikers",
      descrizione: "Un gruppo nato dalla passione autentica per le due ruote, i tornanti del weekend, il rispetto reciproco in marcia e la voglia di condividere ogni curva insieme.",
      puntiForza: [
        "Uscite organizzate con puntelli chiari, andature ordinate e spirito di gruppo.",
        "Convenzioni reali con officine, ricambi, gommisti e realtà locali dedicate ai rider.",
        "Passaporto digitale, sondaggi condivisi e mercatino controllato per la community."
      ],
      kpiAnni: "2024+",
      kpiAnniSub: "Attività Continua",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Tour & Raduni"
    }
  },

  pitBoard: {
    attivo: false,
    titolo: "AVVISO DIREZIONE GARA",
    messaggio: "Puntello confermato e controllo gomme prima della partenza."
  },

  eventiSettimanaliConfig: {
    settimana: "Settimana Corrente",
    venerdi: { titolo: "Venerdì Ritrovo Sera", orario: "Ore 21:30 · Puntello serale e chiacchiere" },
    sabato: { titolo: "Sabato Pomeriggio / Giro", orario: "Ore 15:30 · Ritrovo e giro corto" },
    domenicaDefaultOra: "Domenica Ore 08:45 · Partenza Tour Principale"
  },

  presenzeSettimana: {
    venerdi: {},
    sabato: {},
    domenica: {}
  },

  membri: {
    armando: {
      nome: "Armando Pio Margio",
      nickname: "Armando",
      numeroTessera: "FGB-001",
      scadenzaPassaporto: "2028-12-31",
      spyLevel: "green",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5 Interact",
      motoMod: "Airbox Z800 + Sprint Filter, tubi in treccia Allegri, pompa radiale RCB S1-FL 17mm",
      bio: "Founder & Direzione Gara Fuori Giri Bikers · Carinaro / Aversa",
      medaglie: ["Founder F.G.B.", "Direzione Gara", "Top Rider 6+"],
      fotoMagliaUrl: ""
    }
  },

  sponsor: [
    {
      nome: "CS Selleria",
      categoria: "Selleria & Personalizzazioni Moto",
      scontoGiallo: "Sconto dedicato Rider Maglia F.G.B.",
      scontoVerde: "Tariffa massima riservata Status FUORIGIRI 6+",
      descrizione: "Rifacimento selle, imbottiture, grip e personalizzazioni su misura per moto stradali e sportive.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Officina, Ricambi & Accessori",
      scontoGiallo: "Sconto dedicato Rider Maglia F.G.B.",
      scontoVerde: "Tariffa massima riservata Status FUORIGIRI 6+",
      descrizione: "Manutenzione, ricambi, accessori e supporto tecnico per gli appassionati delle due ruote.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    }
  ],

  mercatinoDefault: [],

  merchandising: [
    {
      nome: "T-Shirt Ufficiale Fuori Giri Bikers",
      prezzo: "€20",
      descrizione: "Maglia ufficiale del club per partecipare alle uscite e sbloccare il grado Rider Maglia.",
      taglie: ["S", "M", "L", "XL"]
    },
    {
      nome: "Felpa Squadra F.G.B.",
      prezzo: "€35",
      descrizione: "Felpa pesante con grafica Fuori Giri Bikers ideale per i ritrovi serali e le trasferte.",
      taglie: ["S", "M", "L", "XL"]
    }
  ],

  meteDomenicaDefault: [
    {
      id: "meta_matese",
      nome: "Lago del Matese & Tornanti",
      ritrovo: "Ore 08:45 · Carrefour 24h Aversa",
      dettagli: "Tour misto collina/montagna con sosta panoramica e rientro pomeridiano.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lago+del+Matese",
      attivaSondaggio: true
    },
    {
      id: "meta_taburno",
      nome: "Monte Taburno / Sant'Agata de' Goti",
      ritrovo: "Ore 08:45 · McDonald's Carinaro",
      dettagli: "Percorso guidato tra curve, borghi e pausa caffè in gruppo.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Taburno",
      attivaSondaggio: true
    },
    {
      id: "meta_costiera",
      nome: "Litorale & Lago Patria / Sperlonga",
      ritrovo: "Ore 09:00 · Puntello Litorale",
      dettagli: "Uscita più rilassata sul litorale con sosta fotografica e lungomare.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lago+Patria",
      attivaSondaggio: true
    }
  ],

  votiDomenica: {},
  votiPerUtente: {},

  eventiFuturi: [
    {
      titolo: "Uscita Ufficiale Domenicale F.G.B.",
      data: "Prossima Domenica",
      luogo: "Puntello Aversa / Carinaro",
      descrizione: "Ritrovo puntuale con pieno fatto e gomme in ordine. La meta finale segue l'esito del sondaggio."
    }
  ],

  eventiPassati: [
    {
      titolo: "Raduno & Motoraduno BKLF Academy",
      data: "Giugno 2026",
      luogo: "BKLF Academy",
      descrizione: "Giornata di motori, community, foto e confronto tra appassionati su due e quattro ruote.",
      racconto: "Una giornata intensa e partecipata insieme a tanti rider e amici del gruppo, tra asfalto, foto ricordo e spirito di aggregazione.",
      fotoUrl: ""
    }
  ],

  notizieMotorsport: [
    {
      titolo: "Paddock Live · Aggiornamenti MotoGP & SBK",
      categoria: "Motorsport",
      fonteNome: "Paddock F.G.B.",
      urlEsterno: "https://www.motogp.com",
      riassunto: "Tutte le novità dai weekend di gara, classifiche e approfondimenti tecnici dal mondo delle due ruote.",
      contenuto: "Segui qui le principali notizie e i link ufficiali del motorsport per restare aggiornato su piste, piloti e regolamenti.",
      data: "2026"
    }
  ],

  fotografiVerificati: [],
  galleryMomenti: [],
  proposteGiri: [],

  regolamento: [
    {
      titolo: "1. Disciplina di Marcia & Sicurezza",
      punti: [
        "Si viaggia sempre con luci accese, abbigliamento tecnico adeguato e rispetto del Codice della Strada.",
        "Vietati sorpassi azzardati all'interno del gruppo o manovre pericolose vicino ad altri rider.",
        "Chi chiude il gruppo mantiene la posizione e segnala eventuali rallentamenti o imprevisti."
      ]
    },
    {
      titolo: "2. Puntelli, Pieno & Organizzazione",
      punti: [
        "Presentarsi ai puntelli con serbatoio pieno e moto in regola con revisione e assicurazione.",
        "Votare tempestivamente il sondaggio della domenica aiuta la Direzione Gara a definire orari e soste."
      ]
    },
    {
      titolo: "3. Gradi, Convenzioni & Spirito di Club",
      punti: [
        "Il rispetto reciproco viene prima di tutto: dentro e fuori dalla sella rappresenti Fuori Giri Bikers.",
        "Le convenzioni con i partner sono riservate ai membri attivi secondo il proprio grado."
      ]
    }
  ],

  segnaliGruppo: [
    { segnale: "Gamba o braccio teso verso il basso", significato: "Buca, ghiaia, sporco o ostacolo sull'asfalto sul lato indicato." },
    { segnale: "Mano alzata con palmo aperto", significato: "Rallentare gradualmente o prepararsi a una sosta/svolta." },
    { segnale: "Due dita verso il basso", significato: "Fila indiana / andatura ordinata per traffico o tratti stretti." },
    { segnale: "Lampeggio o cenno verso il serbatoio", significato: "Necessità di rifornimento carburante alla prossima area." }
  ]
};
