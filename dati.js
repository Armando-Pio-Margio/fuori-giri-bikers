const FGB_DATA = {
  whatsappNumero: "393514772936",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",

  appConfig: {
    minAppVersion: "v3",
    heroKicker: "Fuori Giri Bikers · Digital Cockpit 2030",
    heroTitlePrefix: "Benvenuto nell'app,",
    heroSubtitle: "Quartier generale <strong>Fuori Giri Bikers</strong>: raduni ufficiali, votazioni settimanali, presenze in griglia e passaporto pilota.",
    ritrovoBase: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
    sezioniVisibili: {
      home: true,
      regolamento: true,
      cruscotto: true,
      sponsor: true,
      eventi: true
    }
  },

  pitBoard: {
    attivo: false,
    tipo: "info",
    titolo: "PIT BOARD F.G.B.",
    messaggio: ""
  },

  comandiApp: [],

  eventiSettimanaliConfig: {
    settimana: "Settimana 08-14/12/2026",
    aperturaMartedi: "18:00",
    domenicaDefaultOra: "Ore 09:00 · Puntello Domenica",
    venerdi: {
      attivo: true,
      titolo: "Venerdì BKLF",
      giornoLabel: "Ogni Venerdì",
      orario: "Serale · BKLF Academy",
      luogo: "Lago Patria / Zona",
      dettagli: "Ritrovo e confronto settimanale del gruppo."
    },
    sabato: {
      attivo: true,
      titolo: "Sabato",
      giornoLabel: "Ogni Sabato",
      orario: "Pomeriggio / Serale",
      luogo: "Agro Aversano / Litorale",
      dettagli: "Sessione e giro del sabato."
    }
  },

  meteDomenicaDefault: [
    {
      id: "meta_faito",
      nome: "Monte Faito",
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Curvoni e panorama sul Golfo di Napoli.",
      attivaSondaggio: true
    },
    {
      id: "meta_matese",
      nome: "Matese / Lago del Matese",
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 08:30",
      dettagli: "Percorso montano con ritmo turistico-sportivo.",
      attivaSondaggio: true
    },
    {
      id: "meta_litorale",
      nome: "Litorale Domizio / Lago Patria",
      ritrovo: "Carrefour 24h di Aversa · Ore 09:30",
      dettagli: "Giro agile e sosta caffè.",
      attivaSondaggio: true
    }
  ],

  eventiFuturi: [],
  proposteMembri: [],
  galleryMomenti: [],
  eventiPassati: [],
  sponsor: [],

  regolamento: [
    {
      titolo: "1. Disciplina in Gruppo e Sicurezza",
      punti: [
        "Rispetta sempre il Codice della Strada, le distanze di sicurezza e le indicazioni del capogruppo.",
        "Vietati sorpassi azzardati all'interno del gruppo o manovre pericolose nei tratti aperti al traffico.",
        "Indossa sempre abbigliamento tecnico adeguato (casco omologato, guanti, giacca e protezioni)."
      ]
    },
    {
      titolo: "2. Passaporto, Spie e Convenzioni",
      punti: [
        "Nessuna Spia (Vetrina): anteprima dei partner e dei benefici bloccata.",
        "Spia Gialla (Maglia): attiva con la maglia ufficiale F.G.B. e sblocca il livello base previsto dai partner.",
        "Spia Verde (100%): sblocca il livello pieno dei benefici presso i partner convenzionati."
      ]
    },
    {
      titolo: "3. Organizzazione Uscite e Sondaggi",
      punti: [
        "Il sondaggio per la meta della domenica si apre dal martedì e si chiude il venerdì per definire l'uscita.",
        "Conferma la tua presenza con 'Ci sarò' o 'Non ci sarò' così lo Staff può organizzare puntelli e soste."
      ]
    }
  ],

  membri: {
    "armando.fgb": {
      nome: "Armando Pio Margio",
      password: "fgb",
      nickname: "Zonta",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5 Interact",
      motoMod: "Airbox Z800, Sprint Filter, pompa radiale RCB S1-FL 17mm, tubi Allegri",
      bio: "Carinaro",
      fotoMaglia: "",
      numeroTessera: "FGB-001",
      spyLevel: "green",
      cicliConsecutivi: 3,
      scadenzaPassaporto: "2027-12-31"
    }
  }
};
