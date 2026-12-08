/* ==========================================================================
   FUORI GIRI BIKERS — CONFIGURAZIONE BASE & PONTE CLOUD FIREBASE (v13.0)
   1. Incolla qui sotto il databaseURL del tuo Realtime Database Firebase
      per sincronizzare tutti i dati in tempo reale senza perderli mai.
   2. Contiene solo i dati iniziali verificati (solo tu come membro + sponsor reali).
   ========================================================================== */

window.FGB_FIREBASE_CONFIG = {
  databaseURL: "" // <-- INCOLLA QUI L'URL DEL TUO FIREBASE (es. "https://tuo-progetto-default-rtdb.europe-west1.firebasedatabase.app")
};

const FGB_DATA = {
  whatsappNumero: "393510000000", // Sostituisci con il tuo numero WhatsApp Business con prefisso 39
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",

  appConfig: {
    heroKicker: "CAMPANIA · AGRO AVERSANO · MOTORCYCLE COMMUNITY",
    heroTitlePrefix: "Benvenuti in",
    heroSubtitle: "Passione su due ruote, sicurezza in gruppo, uscite domenicali, raduni ufficiali e convenzioni riservate ai nostri membri.",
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
      titolo: "Chi Siamo · Fuori Giri Bikers",
      badge: "Community Ufficiale",
      descrizione: "Nati dalla passione autentica per le due ruote nell'Agro Aversano, riuniamo motociclisti di ogni cilindrata con un unico obiettivo: divertirsi su strada con rispetto, fratellanza e zero improvvisazione.",
      kpiAnni: "2024–26",
      kpiAnniSub: "In crescita continua",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Tour & Raduni",
      puntiForza: [
        "Uscite organizzate ogni weekend con puntelli precisi, staffetta e gestione sicurezza.",
        "Eventi e raduni multi-club sul territorio con area espositiva, contest e partner tecnici.",
        "Convenzioni reali con officine, ricambisti, selleria e abbigliamento moto per tutti i tesserati."
      ]
    }
  },

  pitBoard: {
    attivo: false,
    titolo: "COMUNICAZIONE DIREZIONE GARA",
    messaggio: "Benvenuti nel nuovo Digital Cockpit ufficiale Fuori Giri Bikers!"
  },

  eventiSettimanaliConfig: {
    settimana: "Programma Settimanale F.G.B.",
    venerdi: {
      titolo: "Venerdì Sera · Caffè & Chiacchiere",
      orario: "Ore 21:30 · Puntello Aversa / Agro Aversano"
    },
    sabato: {
      titolo: "Sabato Pomeriggio · Giro Corto & Piega",
      orario: "Ore 15:30 · Ritrovo standard"
    },
    domenicaDefaultOra: "Ore 08:45 · Partenza Tour Domenicale"
  },

  /* SOLO TU COME MEMBRO INIZIALE — Gli altri si registrano dall'app o li approvi dall'Admin */
  membri: {
    "armando.fgb": {
      nome: "Armando Pio Margio",
      nickname: "Armando",
      password: "fgb2026",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5 Interact",
      motoMod: "Cassa filtro Z800 full-power, Sprint Filter, pompa radiale RCB S1-FL 17mm, tubi in treccia Allegri, specchietti bar-end",
      bio: "Fondatore & Admin Fuori Giri Bikers · Carinaro",
      spyLevel: "green",
      numeroTessera: "FGB-001",
      scadenzaPassaporto: "2028-12-31",
      medaglie: [
        "Fondatore F.G.B.",
        "Status FUORIGIRI 6+",
        "Organizzatore Raduni"
      ]
    }
  },

  /* SPONSOR & PARTNER UFFICIALI VERIFICATI */
  sponsor: [
    {
      nome: "Lucio's Garage",
      categoria: "Officina Meccanica & Preparazioni Moto",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Manutenzione ordinaria e straordinaria, tagliandi, assetti, freni e preparazione moto sportiva e stradale.",
      scontoGiallo: "Sconto dedicato su manodopera e tagliandi ai possessori di Maglia F.G.B.",
      scontoVerde: "Tariffa agevolata massima Status FUORIGIRI 6+ e check pre-uscita prioritario.",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Ricambi, Accessori & Abbigliamento Moto",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Fornitura ricambi racing e stradali, caschi, protezioni, lubrificanti e accessori delle migliori marche.",
      scontoGiallo: "Sconto riservato su accessori, ricambi e consumabili per Rider Maglia.",
      scontoVerde: "Sconto massimo convenzionato Status FUORIGIRI 6+ su tutto il catalogo.",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    },
    {
      nome: "CS Selleria",
      categoria: "Selleria Artigianale & Personalizzazione Selle",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Rivestimento selle moto su misura, inserti comfort, ricami personalizzati e lavorazioni artigianali.",
      scontoGiallo: "Agevolazione dedicata per personalizzazione sella ai membri Rider Maglia.",
      scontoVerde: "Sconto massimo Status FUORIGIRI 6+ su rivestimenti completi e ricami custom.",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    },
    {
      nome: "XNX",
      categoria: "Partner & Sponsor Eventi F.G.B.",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Partner ufficiale delle iniziative e dei raduni Fuori Giri Bikers sul territorio.",
      scontoGiallo: "Vantaggi riservati ai membri tesserati Rider Maglia.",
      scontoVerde: "Condizioni esclusive massime riservate allo Status FUORIGIRI 6+.",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    }
  ],

  merchandising: [
    {
      nome: "T-Shirt Ufficiale Fuori Giri Bikers (Prod. Dieffework)",
      prezzo: "€20,00",
      descrizione: "Maglia ufficiale del club con stampa ad alta resistenza. Sblocca subito il grado Rider Maglia e gli sconti partner.",
      taglie: ["S", "M", "L", "XL", "XXL"]
    },
    {
      nome: "Kit Adesivi Olografici F.G.B.",
      prezzo: "€5,00",
      descrizione: "Coppia adesivi prespaziati resistenti ad acqua, sole e lavaggi ad alta pressione per cupolino e forcellone.",
      taglie: ["Unica"]
    }
  ],

  mercatinoDefault: [],

  meteDomenicaDefault: [
    {
      id: "meta_matese",
      nome: "Passo del Matese & Lago",
      ritrovo: "Puntello Aversa / Carinaro · Ore 08:45",
      dettagli: "Curve tecniche, sosta caffè in quota e rientro nel primo pomeriggio.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lago+del+Matese",
      attivaSondaggio: true
    },
    {
      id: "meta_faito",
      nome: "Monte Faito & Costiera",
      ritrovo: "Puntello Aversa · Ore 08:45",
      dettagli: "Panorami sul golfo, tornanti guidati e pausa pranzo veloce.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Faito",
      attivaSondaggio: true
    },
    {
      id: "meta_montevergine",
      nome: "Salita di Montevergine",
      ritrovo: "Puntello Aversa · Ore 09:00",
      dettagli: "Classica salita motociclistica campana con sosta al santuario.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Santuario+di+Montevergine",
      attivaSondaggio: true
    }
  ],

  eventiFuturi: [],

  eventiPassati: [
    {
      titolo: "Raduno Ufficiale Fuori Giri Bikers @ BKLF Academy",
      data: "7 Giugno 2026",
      luogo: "Lago Patria · BKLF Academy",
      descrizione: "Grande raduno moto e auto con area espositiva, contest, sponsor ufficiali e premiazioni.",
      racconto: "Una giornata memorabile firmata Fuori Giri Bikers presso BKLF Academy a Lago Patria, con decine di moto, espositori, contest dedicati e la presenza dei nostri partner ufficiali.",
      fotoUrl: ""
    }
  ],

  galleryMomenti: [],

  notizieMotorsport: [
    {
      titolo: "MotoGP & WorldSBK · Calendario e Aggiornamenti Ufficiali",
      categoria: "MotoGP",
      data: "Live",
      fonteNome: "MotoGP.com",
      urlEsterno: "https://www.motogp.com/it",
      riassunto: "Segui risultati, classifiche, orari TV e novità tecniche direttamente dal portale ufficiale MotoGP.",
      contenuto: "Consulta tutte le sessioni di prove libere, qualifiche, Sprint Race e Gran Premi aggiornati in tempo reale sul sito ufficiale MotoGP."
    },
    {
      titolo: "CIVS · Campionato Italiano Velocità in Salita",
      categoria: "Salita / Road Racing",
      data: "Stagione 2026",
      fonteNome: "CIVS Federmoto",
      urlEsterno: "https://www.civ.tv/",
      riassunto: "Tutte le tappe e le classifiche delle gare su strada e in salita italiane.",
      contenuto: "Il fascino delle gare su strada e delle salite italiane: scopri date, tracciati e protagonisti del campionato italiano."
    }
  ],

  fotografiVerificati: [
    {
      nome: "Media Team F.G.B.",
      spot: "Puntelli & Raduni Ufficiali",
      orario: "Tutte le uscite",
      instagram: "https://www.instagram.com/fuori.giri.bikers/"
    }
  ],

  regolamento: [
    {
      titolo: "1. Sicurezza & Formazione in Marcia",
      punti: [
        "Casco omologato allacciato e abbigliamento tecnico adeguato obbligatori in ogni uscita.",
        "In rettilineo si viaggia a scacchiera (zig-zag) mantenendo la distanza di sicurezza; in curva ciascuno mantiene la propria traiettoria.",
        "È vietato sorpassare la testa del gruppo (Apripista) senza autorizzazione."
      ]
    },
    {
      titolo: "2. Puntuali al Puntello & Pieno Fatto",
      punti: [
        "Presentarsi al punto di ritrovo almeno 10 minuti prima della partenza con il serbatoio già pieno.",
        "In caso di ritardo o imprevisto, avvisare subito sul gruppo WhatsApp o nella Team Radio."
      ]
    },
    {
      titolo: "3. Spirito di Squadra & Rispetto",
      punti: [
        "Nessuno viene lasciato indietro: agli incroci si attende sempre chi segue.",
        "Rispetto assoluto per il Codice della Strada nei centri abitati e per i partner che sostengono il club."
      ]
    }
  ],

  segnaliGruppo: [
    { segnale: "Braccio sinistro in alto", significato: "Attenzione / Rallentare o fermarsi" },
    { segnale: "Gamba destra o sinistra stesa", significato: "Ostacolo, buca, brecciolino o pericolo sull'asfalto" },
    { segnale: "Mano sinistra che spinge verso il basso", significato: "Moderare la velocità" },
    { segnale: "Indicare il serbatoio con la mano", significato: "Necessità di sosta rifornimento carburante" }
  ]
};
