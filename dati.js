// dati.js — Base dati Fuori Giri Bikers (F.G.B.) Cockpit 2030
const FGB_DATA = {
  whatsappNumero: "393330000000", // Sostituisci con il tuo numero WhatsApp (con 39 davanti)
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",
  motto: "Fuori Giri Bikers · Passione, Strada e Rispetto",

  // Pit Board (Avviso lampo muretto box gestito da Admin)
  pitBoard: {
    attivo: false,
    tipo: "info", // "info" | "warn" | "alert"
    titolo: "PIT BOARD F.G.B.",
    messaggio: "Controlla meteo e puntello prima di partire!"
  },

  // Mete prestabilite per il sondaggio automatico settimanale (Martedì -> Venerdì)
  mete DomenicaDefault: [
    {
      id: "matese",
      nome: "Passo del Matese & Bocca della Selva",
      ritrovo: "Carinaro · Bar Puntello Ore 08:45",
      dettagli: "Curve veloci, sosta caffè in quota e rientro per pranzo.",
      lat: 41.378,
      lon: 14.512,
      meteo3b: "https://www.3bmeteo.com/meteo/bocca+della+selva",
      ilmeteo: "https://www.ilmeteo.it/meteo/Piedimonte+Matese"
    },
    {
      id: "montevergine",
      nome: "Santuario di Montevergine",
      ritrovo: "Carinaro · Bar Puntello Ore 09:00",
      dettagli: "Salita tecnica con tornanti e vista panoramica.",
      lat: 40.936,
      lon: 14.729,
      meteo3b: "https://www.3bmeteo.com/meteo/montevergine",
      ilmeteo: "https://www.ilmeteo.it/meteo/Mercogliano"
    },
    {
      id: "taburno",
      nome: "Monte Taburno & Camposauro",
      ritrovo: "Carinaro · Bar Puntello Ore 09:00",
      dettagli: "Itinerario immerso nel verde tra curve e rettilinei.",
      lat: 41.106,
      lon: 14.602,
      meteo3b: "https://www.3bmeteo.com/meteo/monte+taburno",
      ilmeteo: "https://www.ilmeteo.it/meteo/Montesarchio"
    },
    {
      id: "costiera",
      nome: "Costiera Amalfitana & Valico di Chiunzi",
      ritrovo: "Carinaro · Bar Puntello Ore 08:30",
      dettagli: "Valico di Chiunzi, vista mare e sosta panino.",
      lat: 40.718,
      lon: 14.618,
      meteo3b: "https://www.3bmeteo.com/meteo/ravello",
      ilmeteo: "https://www.ilmeteo.it/meteo/Tramonti"
    },
    {
      id: "laceno",
      nome: "Lago Laceno & Terminio",
      ritrovo: "Carinaro · Bar Puntello Ore 08:30",
      dettagli: "Giro lungo su passi irpini e sosta al lago.",
      lat: 40.803,
      lon: 15.098,
      meteo3b: "https://www.3bmeteo.com/meteo/lago+laceno",
      ilmeteo: "https://www.ilmeteo.it/meteo/Bagnoli+Irpino"
    }
  ],

  regolamento: [
    {
      titolo: "1. Spirito del Gruppo e Rispetto",
      punti: [
        "Fuori Giri Bikers nasce per condividere uscite, passioni e momenti veri tra motociclisti.",
        "Il rispetto reciproco, verso gli altri rider e verso i partner convenzionati è obbligatorio.",
        "Niente polemiche inutili nei gruppi: le comunicazioni ufficiali passano dalla Bacheca e dallo Staff."
      ]
    },
    {
      titolo: "2. Sicurezza su Strada",
      punti: [
        "Casco allacciato, abbigliamento idoneo e moto in ordine prima di ogni partenza.",
        "Ogni rider guida sotto la propria responsabilità: si tengono le distanze e non si improvvisano sorpassi pericolosi.",
        "Chi sta in testa o fa da staffetta mantiene un ritmo ordinato e compatto per tutto il gruppo."
      ]
    },
    {
      titolo: "3. Passaporto, Maglia e Benefici",
      punti: [
        "L'app è accessibile in modalità Ospite (vetrina bloccata) o Membro (previa registrazione e approvazione Staff).",
        "I 3 livelli sono: Nessuna Spia (Vetrina), Spia Gialla (Maglia) e Spia Verde (100% Benefici).",
        "L'assegnazione e l'aggiornamento delle spie avvengono manualmente a cura dello Staff."
      ]
    }
  ],

  membri: {
    "armando.zonta": {
      nome: "Armando Pio Margio",
      nickname: "Zonta",
      password: "fgb",
      numeroTessera: "FGB-001",
      moto: "Kawasaki Z800",
      motoAnno: "2013",
      motoScarico: "SC-Project GP-M2",
      motoGomme: "Metzeler Sportec M5",
      motoMod: "Pompa radiale RCB + Tubi in treccia Allegri",
      bio: "Founder & Staff F.G.B. · Carinaro",
      fotoMaglia: "",
      spyLevel: "green",
      spesoTotale: 100,
      scadenzaPassaporto: "2027-12-31",
      cicliConsecutivi: 1,
      idoneoSorteggioGiugno: true
    }
  },

  sponsor: [
    {
      nome: "Corcione",
      categoria: "Ricambi & Accessori Moto",
      scontoPieno: "Sconto pieno dedicato ai membri con Spia Verde (100%)",
      scontoBase: "Sconto base riservato ai membri con Spia Gialla (Maglia)",
      descrizione: "Ricambi, manutenzione e accessori moto per i membri Fuori Giri Bikers.",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "Lucio's Garage",
      categoria: "Detailing & Cura Moto",
      scontoPieno: "Trattamento e sconto pieno Spia Verde (100%)",
      scontoBase: "Vantaggio base riservato alla Spia Gialla (Maglia)",
      descrizione: "Cura estetica, lavaggio tecnico e detailing dedicato per la tua moto.",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "CS Selleria",
      categoria: "Selleria & Personalizzazioni",
      scontoPieno: "Sconto pieno Spia Verde (100%) su lavorazioni sella",
      scontoBase: "Sconto base Spia Gialla (Maglia) su rivestimenti",
      descrizione: "Rivestimenti sella personalizzati, imbottiture comfort e finiture su misura.",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Officina & Performance",
      scontoPieno: "Sconto pieno Spia Verde (100%) su interventi e tagliandi",
      scontoBase: "Sconto base Spia Gialla (Maglia) in officina",
      descrizione: "Assistenza meccanica, preparazione e messa a punto moto.",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "XNX Design",
      categoria: "Grafiche & Wrapping",
      scontoPieno: "Sconto pieno Spia Verde (100%) su kit grafici e adesivi",
      scontoBase: "Sconto base Spia Gialla (Maglia) su personalizzazioni",
      descrizione: "Grafiche personalizzate, wrapping e adesivi racing per moto e caschi.",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    }
  ],

  eventiFuturi: [],
  proposteMembri: [],
  galleryMomenti: [],

  // Albo d'Oro / Storico Uscite & Raduni
  eventiPassati: [
    {
      titolo: "Raduno F.G.B. @ BKLF Academy",
      data: "Giugno 2026",
      luogo: "BKLF Academy",
      km: "Raduno Ufficiale",
      descrizione: "Raduno auto e moto con club ospiti, contest e partner ufficiali Fuori Giri Bikers."
    }
  ]
};
