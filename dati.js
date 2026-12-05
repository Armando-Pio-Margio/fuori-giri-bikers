// dati.js — Base dati Fuori Giri Bikers (F.G.B.) Cockpit 2030
const FGB_DATA = {
  whatsappNumero: "393330000000", // Sostituisci con il tuo numero WhatsApp (con 39 davanti)
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",
  motto: "Fuori Giri Bikers · Passione, Strada e Rispetto",

  appConfig: {
    heroKicker: "Fuori Giri Bikers · Digital Cockpit 2030",
    heroTitlePrefix: "Benvenuto nell'app,",
    heroSubtitle: "Quartier generale Fuori Giri Bikers: votazioni settimanali, presenze in griglia, meteo ora per ora e passaporto pilota.",
    ritrovoBase: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
    sezioniVisibili: {
      home: true,
      regolamento: true,
      sponsor: true,
      eventi: true,
      membri: true,
      cruscotto: true
    }
  },

  pitBoard: {
    attivo: false,
    tipo: "info", // "info" | "warn" | "alert"
    titolo: "PIT BOARD F.G.B.",
    messaggio: "Controlla meteo e puntello prima di partire!"
  },

  // Raccolta mete domenicali: attive/disattivabili nel sondaggio settimanale (reset martedì, auto-uscita venerdì)
  meteDomenicaDefault: [
    {
      id: "meta_matese",
      nome: "Monte Matese",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Percorso montano e curve panoramiche sul massiccio del Matese.",
      lat: 41.448,
      lon: 14.387,
      meteo3b: "https://www.3bmeteo.com/meteo/monte+matese",
      ilmeteo: "https://www.ilmeteo.it/meteo/Monte+Matese"
    },
    {
      id: "meta_terminio",
      nome: "Monte Terminio",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Salita verso il Terminio tra tornanti e aria d'alta quota.",
      lat: 40.848,
      lon: 14.946,
      meteo3b: "https://www.3bmeteo.com/meteo/monte+terminio",
      ilmeteo: "https://www.ilmeteo.it/meteo/Monte+Terminio"
    },
    {
      id: "meta_sentinella",
      nome: "Passo della Sentinella",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Passo appenninico ideale per guida scorrevole e sosta in quota.",
      lat: 41.298,
      lon: 14.872,
      meteo3b: "https://www.3bmeteo.com/meteo/campania",
      ilmeteo: "https://www.ilmeteo.it/meteo/Campania"
    },
    {
      id: "meta_bocca_selva",
      nome: "Bocca della Selva",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Classico valico campano con tratti boscosi e curve divertenti.",
      lat: 41.396,
      lon: 14.518,
      meteo3b: "https://www.3bmeteo.com/meteo/bocca+della+selva",
      ilmeteo: "https://www.ilmeteo.it/meteo/Bocca+della+Selva"
    },
    {
      id: "meta_faito",
      nome: "Monte Faito",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Tornanti tecnici affacciati sul Golfo di Napoli e Castellammare.",
      lat: 40.668,
      lon: 14.478,
      meteo3b: "https://www.3bmeteo.com/meteo/monte+faito",
      ilmeteo: "https://www.ilmeteo.it/meteo/Monte+Faito"
    },
    {
      id: "meta_costiera",
      nome: "Costiera Amalfitana",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Strada costiera scenografica a picco sul mare.",
      lat: 40.633,
      lon: 14.602,
      meteo3b: "https://www.3bmeteo.com/meteo/costiera+amalfitana",
      ilmeteo: "https://www.ilmeteo.it/meteo/Costiera+Amalfitana"
    },
    {
      id: "meta_anicre_chill",
      nome: "Anicrè Chill (Lago Patria)",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Bar sul Lago Patria dedicato al relax e al chill del gruppo, rispetto ai passi.",
      lat: 40.918,
      lon: 14.018,
      meteo3b: "https://www.3bmeteo.com/meteo/lago+patria",
      ilmeteo: "https://www.ilmeteo.it/meteo/Lago+Patria"
    },
    {
      id: "meta_montesarchio",
      nome: "Castello di Montesarchio",
      attivaSondaggio: true,
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Uscita nella Valle Caudina con vista sul Castello di Montesarchio.",
      lat: 41.064,
      lon: 14.636,
      meteo3b: "https://www.3bmeteo.com/meteo/montesarchio",
      ilmeteo: "https://www.ilmeteo.it/meteo/Montesarchio"
    }
  ],

  // Configurazione editabile degli appuntamenti fissi Venerdì BKLF e Sabato
  eventiSettimanaliConfig: {
    venerdi: {
      attivo: true,
      titolo: "Venerdì BKLF",
      giornoLabel: "Ogni Venerdì",
      orario: "Serale · Puntello BKLF",
      luogo: "BKLF Academy",
      dettagli: "Ritrovo serale del venerdì per chiacchiere, moto e gruppo.",
      resetMode: "tuesday_weekly",
      resetEveryDays: 7
    },
    sabato: {
      attivo: true,
      titolo: "Uscita / Ritrovo del Sabato",
      giornoLabel: "Ogni Sabato",
      orario: "Pomeriggio / Serale",
      luogo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Appuntamento del sabato: conferma se ci sei o no.",
      resetMode: "tuesday_weekly",
      resetEveryDays: 7
    },
    domenicaDefaultOra: "Ore 09:00 · Puntello Domenica"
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
      categoria: "Caschi, Tute, Giacche, Guanti, Stivali & Abbigliamento",
      scontoPieno: "35% su tutto (caschi, tute, giacche, guanti, stivali e abbigliamento in generale)",
      scontoBase: "17,5% (metà dello sconto Spia Verde su tutto il catalogo)",
      descrizione: "Accessori e abbigliamento tecnico moto completo: caschi, tute, giacche, guanti, stivali e capi in generale.",
      contatto: "",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Ricambi Moto & Olio",
      scontoPieno: "+5% cumulativo che si aggiunge agli sconti già presenti sul sito (olio, ricambi, ecc.)",
      scontoBase: "+2,5% cumulativo (metà del vantaggio Spia Verde sui prezzi/sconti sito)",
      descrizione: "Ricambi moto, olio e componenti con vantaggio extra cumulativo rispetto alle promozioni già attive sul sito.",
      contatto: "",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "CS Selleria",
      categoria: "Selleria & Personalizzazioni Moto",
      scontoPieno: "10% su lavorazioni e selle",
      scontoBase: "5% (metà dello sconto Spia Verde)",
      descrizione: "Rivestimenti sella, imbottiture e personalizzazioni su misura per la tua moto.",
      contatto: "",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "Lucio's Garage",
      categoria: "Detailing & Pulizia Moto",
      scontoPieno: "-10 € su tutto ciò che offre (es. trattamento da 20 € → 10 €)",
      scontoBase: "-5 € su tutto (metà della riduzione Spia Verde)",
      descrizione: "Detailing moto e pulizia professionale: sconto fisso di 10 € sul prezzo del trattamento con Spia Verde.",
      contatto: "",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    },
    {
      nome: "XNX Design",
      categoria: "Grafiche & Personalizzazioni",
      scontoPieno: "5% su kit grafici e personalizzazioni",
      scontoBase: "2,5% (metà dello sconto Spia Verde)",
      descrizione: "Grafiche, adesivi e personalizzazioni estetiche per moto e accessori.",
      contatto: "",
      socialUrl: "",
      fotoCopertina: "",
      logoUrl: ""
    }
  ],

  eventiFuturi: [],
  proposteMembri: [],
  galleryMomenti: [],
  eventiPassati: [],
  comandiApp: []
};
