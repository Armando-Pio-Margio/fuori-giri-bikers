const FGB_DATA = {
  appConfig: {
    heroKicker: "FUORI GIRI BIKERS · OFFICIAL DIGITAL COCKPIT",
    heroTitlePrefix: "Benvenuto nel mondo",
    heroSubtitle: "Passione su due ruote, sicurezza di gruppo, raduni multi-club e telemetria digitale nata nell'Agro Aversano.",
    ritrovoBase: "McDonald's Carinaro / Carrefour 24h Aversa",
    clubShowcase: {
      badge: "IL PROGETTO F.G.B.",
      titolo: "Non un semplice gruppo moto, ma una community strutturata",
      descrizione: "Nata nell'Agro Aversano e attiva in tutta la Campania e oltre, Fuori Giri Bikers unisce motociclisti di ogni cilindrata sotto valori chiari: spirito di squadra, sicurezza su strada, organizzazione impeccabile e valorizzazione dei partner del territorio.",
      puntiForza: [
        "Organizzazione raduni ufficiali multi-club con area expo, contest, ospitalità e media coverage.",
        "Sistema esclusivo Rider Maglia & Status FUORIGIRI 6+ con tracciamento scontrini per premiare i partner.",
        "Uscite settimanali pianificate con puntelli, meteo dedicato, radar fotografi e regole condivise."
      ],
      kpiAnni: "Dal 2023",
      kpiAnniSub: "Storia & Identità",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Uscite & Raduni",
      kpiTerritorio: "Campania",
      kpiTerritorioSub: "Agro Aversano & Tour"
    },
    sezioniVisibili: {
      home: true,
      regolamento: true,
      cruscotto: true,
      sponsor: true,
      eventi: true,
      fuorigiri: true
    }
  },
  whatsappNumero: "393514772936",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",
  pitBoard: {
    attivo: false,
    titolo: "",
    messaggio: ""
  },
  eventiSettimanaliConfig: {
    settimana: "Settimana Corrente",
    venerdi: {
      titolo: "Venerdì BKLF",
      orario: "Serale · BKLF Academy (Lago Patria)"
    },
    sabato: {
      titolo: "Sabato Pomeriggio / Serale",
      orario: "Uscita libera o caffè di gruppo"
    },
    domenicaDefaultOra: "Ore 09:00 · Puntello Ufficiale"
  },
  meteDomenicaDefault: [
    {
      id: "monte_faito",
      nome: "Monte Faito",
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 09:00",
      dettagli: "Curvoni e panorama sul Golfo di Napoli · ~140 km A/R",
      mapsUrl: "https://www.google.com/maps/dir/?api=1&origin=Carinaro+CE&destination=Monte+Faito",
      attivaSondaggio: true
    },
    {
      id: "matese",
      nome: "Matese / Lago del Matese",
      ritrovo: "McDonald's di Carinaro / Carrefour 24h di Aversa · Ore 08:30",
      dettagli: "Percorso montano con ritmo turistico-sportivo · ~165 km A/R",
      mapsUrl: "https://www.google.com/maps/dir/?api=1&origin=Carinaro+CE&destination=Lago+del+Matese",
      attivaSondaggio: true
    },
    {
      id: "litorale",
      nome: "Litorale Domizio / Lago Patria",
      ritrovo: "Carrefour 24h di Aversa · Ore 09:30",
      dettagli: "Giro agile costiero e sosta caffè · ~65 km A/R",
      mapsUrl: "https://www.google.com/maps/dir/?api=1&origin=Aversa+CE&destination=Lago+Patria",
      attivaSondaggio: true
    }
  ],
  regolamento: [
    {
      titolo: "1. Rispetto, Sicurezza & Spirito di Gruppo",
      punti: [
        "Si parte insieme e si arriva insieme: nessuna gara su strada aperta al traffico.",
        "Abbigliamento tecnico adeguato obbligatorio nelle uscite extraurbane e montane.",
        "Rispetto assoluto per il Codice della Strada, i compagni di uscita e i residenti."
      ]
    },
    {
      titolo: "2. Gradi Club & Convenzioni Partner",
      punti: [
        "Rider Maglia: sbloccato indossando la T-Shirt ufficiale Fuori Giri Bikers con accesso agli sconti base partner.",
        "Status FUORIGIRI 6+: grado massimo riservato ai membri attivi nelle uscite e nella vita del club.",
        "Per usufruire delle convenzioni partner è necessario inviare lo scontrino allo Staff tramite l'app."
      ]
    },
    {
      titolo: "3. Puntelli & Obblighi dei Membri",
      punti: [
        "Arrivare al puntello già riforniti di carburante e con pressione gomme controllata.",
        "I membri attivi hanno il compito di votare i sondaggi settimanali e confermare la propria presenza."
      ]
    }
  ],
  segnaliGruppo: [
    { segnale: "Braccio sinistro teso in basso + dito indice verso l'asfalto", significato: "Buca, brecciolino, olio o ostacolo sulla carreggiata" },
    { segnale: "Mano sinistra aperta che oscilla su e giù", significato: "Rallentare subito · Traffico o pericolo più avanti" },
    { segnale: "Dito indice che indica il serbatoio", significato: "Sosta rifornimento carburante al prossimo distributore" },
    { segnale: "Mano chiusa a pugno / palmo aperto verso l'alto", significato: "Stop / Accostare in sicurezza" }
  ],
  membri: {
    "armando.fgb": {
      nome: "Armando Pio Margio",
      nickname: "Founder",
      password: "fgb",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5",
      motoMod: "Pompa radiale RCB 17mm, tubi in treccia Allegri, cassa filtro Z800 + Sprint Filter",
      bio: "Carinaro · Fondatore F.G.B.",
      spyLevel: "green",
      numeroTessera: "FGB-001",
      scadenzaPassaporto: "2027-12-31",
      medaglie: ["Fondatore F.G.B.", "Direzione Gara", "Status FUORIGIRI 6+"]
    }
  },
  sponsor: [
    {
      nome: "CS Selleria",
      categoria: "Selleria & Personalizzazioni Moto",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Rivestimenti selle personalizzati, imbottiture comfort e dettagli artigianali su misura per ogni moto.",
      scontoGiallo: "Sconto dedicato ai possessori di Maglia F.G.B.",
      scontoVerde: "Tariffa agevolata massima Status FUORIGIRI 6+",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Ricambi, Accessori & Officina",
      logoUrl: "",
      fotoUrl: "",
      descrizione: "Ricambi racing, tagliandi, pneumatici e consulenza tecnica per moto stradali e sportive.",
      scontoGiallo: "Agevolazione Rider Maglia su accessori e tagliandi",
      scontoVerde: "Agevolazione massima Status FUORIGIRI 6+ riservata al club",
      link: "https://www.instagram.com/fuori.giri.bikers/"
    }
  ],
  merchandising: [
    {
      id: "tshirt_fgb_2026",
      nome: "T-Shirt Ufficiale Fuori Giri Bikers",
      prezzo: "€16,00",
      descrizione: "Maglia ufficiale F.G.B. nero profondo con grafiche club fronte, retro e maniche. Sblocca subito il grado Rider Maglia presso tutti i partner convenzionati.",
      taglie: ["S", "M", "L", "XL"]
    }
  ],
  notizieMotorsport: [
    {
      titolo: "MotoGP Official · Calendario, Classifiche & Ultime dal Paddock",
      categoria: "MotoGP Live",
      data: "Aggiornato",
      fonteNome: "MotoGP.com",
      urlEsterno: "https://www.motogp.com/it/news",
      riassunto: "Tutte le notizie ufficiali, i test, i cambi di livrea e gli aggiornamenti dai box della classe regina.",
      contenuto: "Segui in tempo reale il mondiale MotoGP direttamente dal portale ufficiale Dorna: interviste ai piloti, tempi dei test, analisi tecniche e calendario completo dei Gran Premi."
    },
    {
      titolo: "WorldSBK · Superbike & Supersport: News, Gare e Risultati",
      categoria: "WorldSBK",
      data: "Aggiornato",
      fonteNome: "WorldSBK.com",
      urlEsterno: "https://www.worldsbk.com/it/notizie",
      riassunto: "Le derivate di serie più veloci al mondo: aggiornamenti sui team ufficiali, regolamenti e weekend di gara.",
      contenuto: "Approfondimenti, risultati di Gara 1, Superpole Race e Gara 2 dal campionato mondiale Superbike."
    },
    {
      titolo: "CIVS & Velocità in Salita · Il Motorsport su Strada in Italia",
      categoria: "CIVS Italia",
      data: "Stagione 2026",
      fonteNome: "CIVS / FMI",
      urlEsterno: "https://www.velocitainsalita.it/",
      riassunto: "Cronoscalate motociclistiche italiane, calendari ufficiali, classifiche di categoria e protagonisti delle salite.",
      contenuto: "Tutto il fascino del Campionato Italiano Velocità in Salita: gare storiche, preparazioni tecniche e classifiche aggiornate."
    }
  ],
  fotografiVerificati: [
    {
      nome: "Spotter & Fotografi Ufficiali F.G.B.",
      spot: "Forca d'Acero / Matese / Litorale Domizio",
      orario: "Weekend · Mattina",
      instagram: "https://www.instagram.com/fuori.giri.bikers/"
    }
  ],
  eventiFuturi: [],
  eventiPassati: [
    {
      titolo: "Raduno Moto & Auto — BKLF Academy",
      data: "07 Giugno 2026",
      luogo: "BKLF Academy · Lago Patria",
      descrizione: "Grande raduno multi-club con contest, partner ufficiali, esposizione mezzi e area hospitality.",
      racconto: "Una giornata memorabile firmata Fuori Giri Bikers presso la BKLF Academy di Lago Patria: decine di moto e auto selezionate, premiazioni, musica e collaborazione diretta con i nostri partner."
    }
  ],
  galleryMomenti: []
};
