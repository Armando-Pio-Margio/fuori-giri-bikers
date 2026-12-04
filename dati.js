// dati.js — Base dati Fuori Giri Bikers (F.G.B.) Cockpit 2030
const FGB_DATA = {
  whatsappNumero: "393330000000", // Sostituisci con il tuo numero WhatsApp (con 39 davanti)
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",
  motto: "Fuori Giri Bikers · Passione, Strada e Rispetto",

  pitBoard: {
    attivo: false,
    tipo: "info", // "info" | "warn" | "alert"
    titolo: "PIT BOARD F.G.B.",
    messaggio: "Controlla meteo e puntello prima di partire!"
  },

  // Mete preimpostate per il sondaggio del Martedì -> Venerdì (partono da 0, editabili in Admin)
  meteDomenicaDefault: [],

  // Configurazione editabile degli appuntamenti fissi Venerdì BKLF e Sabato
  eventiSettimanaliConfig: {
    venerdi: {
      attivo: true,
      titolo: "Venerdì BKLF",
      giornoLabel: "Ogni Venerdì",
      orario: "Serale · Puntello BKLF",
      luogo: "BKLF Academy",
      dettagli: "Ritrovo serale del venerdì per chiacchiere, moto e gruppo."
    },
    sabato: {
      attivo: true,
      titolo: "Uscita / Ritrovo del Sabato",
      giornoLabel: "Ogni Sabato",
      orario: "Pomeriggio / Serale",
      luogo: "Base F.G.B.",
      dettagli: "Appuntamento del sabato: conferma se ci sei o no."
    },
    domenicaDefaultOra: "Ore 08:45 · Puntello Domenica"
  },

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
      motoAnno: "",
      motoScarico: "",
      motoGomme: "",
      motoMod: "",
      bio: "Founder & Staff F.G.B.",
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
  eventiPassati: []
};
