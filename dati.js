window.FGB_DATA = {
  dataVersion: 4,
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",

  appConfig: {
    heroKicker: "Fuori Giri Bikers · Digital Cockpit",
    heroTitlePrefix: "Benvenuto nell'app,",
    heroSubtitle: "Passaporto digitale, uscite del weekend, sondaggi, partner e info del gruppo sempre a portata di mano.",
    ritrovoBase: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
    minAppVersion: "v4",
    forceReloadStamp: 0
  },

  pitBoard: {
    attivo: false,
    tipo: "info",
    titolo: "PIT BOARD",
    messaggio: ""
  },

  comandiApp: [],

  meteDomenicaDefault: [
    {
      id: "meta_faito",
      nome: "Monte Faito",
      ritrovo: "Carrefour 24h di Aversa · Ore 08:30",
      dettagli: "Salita panoramica verso Castellammare / Vico Equense con sosta caffè.",
      attivaSondaggio: true,
      meteo: {
        nome: "Monte Faito",
        lat: 40.663,
        lon: 14.486,
        meteo3b: "https://www.3bmeteo.com/meteo/monte+faito",
        ilmeteo: "https://www.ilmeteo.it/meteo/Monte+Faito"
      }
    },
    {
      id: "meta_matese",
      nome: "Lago del Matese",
      ritrovo: "McDonald's di Carinaro · Ore 08:15",
      dettagli: "Giro in quota tra curve e aria fresca con sosta pranzo al lago.",
      attivaSondaggio: true,
      meteo: {
        nome: "San Massimo / Matese",
        lat: 41.495,
        lon: 14.395,
        meteo3b: "https://www.3bmeteo.com/meteo/lago+del+matese",
        ilmeteo: "https://www.ilmeteo.it/meteo/San+Massimo"
      }
    },
    {
      id: "meta_costiera",
      nome: "Costiera / Monte di Procida",
      ritrovo: "McDonald's di Carinaro · Ore 09:00",
      dettagli: "Percorso costiero e belvedere con rientro comodo.",
      attivaSondaggio: true,
      meteo: {
        nome: "Monte di Procida",
        lat: 40.799,
        lon: 14.045,
        meteo3b: "https://www.3bmeteo.com/meteo/monte+di+procida",
        ilmeteo: "https://www.ilmeteo.it/meteo/Monte+di+Procida"
      }
    }
  ],

  eventiSettimanaliConfig: {
    settimana: "Settimana Corrente",
    aperturaMartedi: "18:00",
    venerdi: {
      attivo: true,
      titolo: "Venerdì BKLF",
      giornoLabel: "Ogni Venerdì",
      orario: "Serale · BKLF Academy",
      luogo: "Lago Patria",
      dettagli: "Ritrovo serale fisso del venerdì per chiacchiere, moto e aggiornamenti."
    },
    sabato: {
      attivo: true,
      titolo: "Sabato F.G.B.",
      giornoLabel: "Ogni Sabato",
      orario: "Pomeriggio / Serale",
      luogo: "Carinaro / Aversa",
      dettagli: "Giro o ritrovo del sabato in base al meteo e al gruppo."
    }
  },

  membri: {
    "armando.margio": {
      nome: "Armando Pio Margio",
      password: "fgb",
      nickname: "Armando",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5",
      motoMod: "Airbox Z800 + Sprint Filter",
      bio: "Carinaro · Founder F.G.B.",
      fotoMaglia: "",
      numeroTessera: "FGB-001",
      spyLevel: "green",
      cicliConsecutivi: 1,
      scadenzaPassaporto: "2027-12-31"
    }
  },

  sponsor: [
    {
      nome: "Officina / Gomme Partner",
      categoria: "Meccanica & Gomme",
      descrizione: "Convenzione dedicata ai rider del gruppo su tagliandi, gomme e controllo moto.",
      scontoBase: "Sconto base riservato Maglia F.G.B.",
      scontoPieno: "Sconto pieno + priorità officina con Spia Verde 100%",
      fotoCopertina: "",
      logoUrl: "",
      socialUrl: "",
      contatto: ""
    }
  ],

  eventiFuturi: [],
  proposteMembri: [],
  galleryMomenti: [],
  eventiPassati: [],

  regolamento: [
    {
      titolo: "1. Condotta di Gruppo e Sicurezza",
      punti: [
        "Si viaggia sempre con protezioni adeguate (casco omologato, giacca, guanti e scarpe/stivali idonei).",
        "Vietati sorpassi azzardati all'interno del gruppo o manovre pericolose su strada aperta.",
        "Rispetta sempre la posizione assegnata nel gruppo e mantieni la distanza di sicurezza."
      ]
    },
    {
      titolo: "2. Orari, Puntelli e Comunicazioni",
      punti: [
        "Presentati ai puntelli con serbatoio già rifornito e moto in ordine.",
        "Eventuali ritardi o assenze vanno segnalati per tempo per non bloccare la partenza."
      ]
    },
    {
      titolo: "3. Spie, Maglia e Benefici Partner",
      punti: [
        "La Spia Gialla indica la maglia attiva e il primo livello di vantaggi.",
        "La Spia Verde sblocca il 100% dei benefici partner attivi sul Passaporto."
      ]
    }
  ]
};
