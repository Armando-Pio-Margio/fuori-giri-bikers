/* ==========================================================================
   FUORI GIRI BIKERS — CENTRAL DATA REPOSITORY (v23.1 - WORKER API)
   ========================================================================== */

window.FGB_API_CONFIG = {
  workerUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev"
};

const FGB_DATA = {
  whatsappNumero: "393336614845",
  whatsappGroupUrl: "https://chat.whatsapp.com/BSJu4Nxtct177UZXEaVQyP?s=cl&p=i&iam=2",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers?bqrl=dHFsdXptNDBocmpt&utm_source=qr",

  appConfig: {
    heroKicker: "Fuori Giri Bikers · Digital Cockpit",
    heroTitlePrefix: "Benvenuto nell'app,",
    heroSubtitle: "Passaporto digitale, uscite del weekend, sondaggi, partner convenzionati e mercatino del gruppo.",
    ritrovoBase: "Carrefour / Rossotono (Aversa)",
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
      badge: "Community & Strada · Dal 01/08/2024",
      titolo: "Cos'è Fuori Giri Bikers",
      descrizione: "Nati il 1° agosto 2024 dalla passione autentica per le due ruote, i tornanti del weekend, il rispetto reciproco in marcia e la voglia di condividere ogni curva insieme.",
      puntiForza: [
        "Uscite organizzate con andature ordinate, sicurezza in strada e vero spirito di gruppo.",
        "Convenzioni reali con officine, ricambi, selleria, grafiche, abbigliamento e detailing.",
        "Passaporto digitale, sondaggi condivisi e mercatino controllato per la community."
      ],
      kpiAnni: "01/08/24",
      kpiAnniSub: "Fondazione Club",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Tour & Raduni"
    }
  },

  pitBoard: {
    attivo: false,
    titolo: "AVVISO DIREZIONE GARA",
    messaggio: "Controllo gomme, pressioni e pieno fatto prima della partenza."
  },

  eventiSettimanaliConfig: {
    settimana: "Settimana Corrente",
    venerdi: { titolo: "Venerdì Ritrovo Sera", orario: "Serata di ritrovo e chiacchiere tra rider" },
    sabato: { titolo: "Sabato Pomeriggio / Giro", orario: "Uscita pomeridiana e caffè in compagnia" },
    domenicaDefaultOra: "Ore 09:00 · Puntello Carrefour / Rossotono (Aversa)"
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
      bio: "Founder & Direzione Gara Fuori Giri Bikers",
      medaglie: ["Founder F.G.B.", "Direzione Gara", "Top Rider 6+"],
      fotoMagliaUrl: ""
    }
  },

  sponsor: [
    {
      nome: "CS Selleria",
      categoria: "Selleria & Personalizzazioni Moto",
      scontoGiallo: "5% di sconto su rivestimenti, imbottiture e lavorazioni sella",
      scontoVerde: "10% di sconto su rivestimenti, imbottiture e lavorazioni sella",
      descrizione: "Rifacimento selle, imbottiture, rivestimenti antiscivolo e personalizzazioni su misura per ogni moto.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Adrenalin Bike",
      categoria: "Officina, Ricambi & Accessori",
      scontoGiallo: "2,5% di sconto extra (cumulabile con gli sconti già presenti sul sito)",
      scontoVerde: "5% di sconto extra (cumulabile con gli sconti già presenti sul sito)",
      descrizione: "Manutenzione, ricambi, accessori racing e supporto tecnico per gli appassionati delle due ruote.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Corcione Racing",
      categoria: "Caschi, Tute & Abbigliamento Tecnico",
      scontoGiallo: "17,5% di sconto su caschi, tute e abbigliamento tecnico",
      scontoVerde: "35% di sconto su caschi, tute e abbigliamento tecnico",
      descrizione: "Punto di riferimento per caschi integrali e modulari, tute in pelle intere e divisibili, guanti, stivali e abbigliamento tecnico protettivo.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "XNX Design",
      categoria: "Grafiche Moto, Adesivi & Livree Custom",
      scontoGiallo: "2,5% di sconto su kit adesivi, grafiche e livree custom",
      scontoVerde: "5% di sconto su kit adesivi, grafiche e livree custom",
      descrizione: "Progettazione grafica su misura, kit adesivi personalizzati, livree racing e stampe ad alta resistenza per ogni moto.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Lucio's Garage",
      categoria: "Moto Detailing & Cura Estetica",
      scontoGiallo: "-5 € di sconto su ogni trattamento di detailing",
      scontoVerde: "-10 € di sconto su ogni trattamento di detailing",
      descrizione: "Trattamenti di detailing professionale, decontaminazione, lucidatura, protezione delle superfici e cura estetica completa della moto.",
      link: "",
      logoUrl: "",
      fotoUrl: ""
    }
  ],

  mercatinoDefault: [],

  merchandising: [
    {
      nome: "Maglia Ufficiale Fuori Giri Bikers",
      prezzo: "€16",
      descrizione: "T-Shirt ufficiale del club Fuori Giri Bikers: indossala alle uscite e sblocca subito il grado Rider Maglia e gli sconti presso tutti i Partner.",
      taglie: ["S", "M", "L", "XL", "XXL"]
    }
  ],

  meteDomenicaDefault: [
    {
      id: "meta_boccadellaselva",
      nome: "Bocca della Selva (Matese)",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Salita guidata sul massiccio del Matese tra tornanti di montagna e sosta in quota.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Bocca+della+Selva+Matese",
      attivaSondaggio: true
    },
    {
      id: "meta_buonalbergo",
      nome: "Buonalbergo",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Tour nell'entroterra sannita tra curve scorrevoli, colline e sosta panoramica di gruppo.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Buonalbergo+BN",
      attivaSondaggio: true
    },
    {
      id: "meta_montesarchio",
      nome: "Castello di Montesarchio",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Percorso verso la Valle Caudina con arrivo al Castello e sosta caffè/foto.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Castello+di+Montesarchio",
      attivaSondaggio: true
    },
    {
      id: "meta_montediprocida",
      nome: "Monte di Procida",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Giro verso i Campi Flegrei con sosta panoramica sulle isole e caffè sul belvedere.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+di+Procida",
      attivaSondaggio: true
    },
    {
      id: "meta_faito",
      nome: "Monte Faito",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Salita tecnica tra tornanti immersi nel verde e vista sul Golfo di Napoli.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Faito",
      attivaSondaggio: true
    },
    {
      id: "meta_itrisperlonga",
      nome: "Itri – Sperlonga",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Tratto guidato verso Itri (attenzione al tratto con semaforo) e sosta panoramica a Sperlonga.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Itri+Sperlonga",
      attivaSondaggio: true
    },
    {
      id: "meta_costiera",
      nome: "Costiera Amalfitana",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Tour costiero tra curve a picco sul mare, panorami mozzafiato e andatura ordinata.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Costiera+Amalfitana",
      attivaSondaggio: true
    },
    {
      id: "meta_sentinella",
      nome: "Passo della Sentinella",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Percorso guidato con salita al Passo della Sentinella, sosta in vetta e pausa ristoro.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Passo+della+Sentinella",
      attivaSondaggio: true
    },
    {
      id: "meta_vesuvio",
      nome: "Vesuvio",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Tornanti in salita sul Vesuvio con sosta panoramica sul Golfo e rientro insieme.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Parco+Nazionale+del+Vesuvio",
      attivaSondaggio: true
    }
  ],

  votiDomenica: {},
  votiPerUtente: {},

  eventiFuturi: [
    {
      titolo: "Uscita Ufficiale Domenicale F.G.B.",
      data: "Prossima Domenica",
      luogo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      descrizione: "Partenza puntuale con pieno fatto e gomme in ordine. La meta finale segue l'esito del sondaggio."
    }
  ],

  eventiPassati: [
    {
      titolo: "Motoraduno & Evento Multi-Club BKLF Academy",
      data: "7 Giugno 2026",
      luogo: "BKLF Academy",
      descrizione: "Giornata di motori, community, contest, stand partner e passione condivisa su due e quattro ruote.",
      racconto: "Un raduno memorabile organizzato insieme a tanti club e appassionati: esposizioni moto e auto, contest sound ed estetica, stand ufficiali dei partner F.G.B., musica e grande partecipazione della family Fuori Giri Bikers.",
      fotoUrl: "",
      galleriaFoto: []
    }
  ],

  notizieMotorsport: [
    {
      titolo: "WorldSBK Test Valencia: Miller, Binder e Oliveira al debutto",
      categoria: "WorldSBK",
      fonteNome: "WorldSBK.com",
      urlEsterno: "https://www.worldsbk.com/it",
      riassunto: "Ultima due giorni di test invernali a Valencia con i volti nuovi provenienti dalla MotoGP pronti a preparare la stagione 2027.",
      contenuto: "Sul circuito Ricardo Tormo di Valencia riflettori puntati sull'esordio assoluto nelle derivate di serie di Jack Miller sulla Yamaha R1, Brad Binder e Miguel Oliveira sulle BMW M 1000 RR e Xavi Vierge sulla Ducati Panigale V4 R del team Barni, in vista delle novità tecniche regolamentari del 2027.",
      data: "Dicembre 2026"
    },
    {
      titolo: "MotoGP 2027: inizia la nuova era 850cc con gomme Pirelli",
      categoria: "MotoGP",
      fonteNome: "MotoGP.com",
      urlEsterno: "https://www.motogp.com/it",
      riassunto: "Dopo il titolo e il ritiro di Marc Márquez a Valencia, i costruttori lavorano sui prototipi 850cc e sui nuovi equilibri di mercato.",
      contenuto: "Il paddock della classe regina apre ufficialmente il ciclo tecnico dei motori da 850cc e dei nuovi pneumatici Pirelli. Dopo l'annuncio del ritiro di Marc Márquez da campione del mondo a Valencia, le case costruttrici stanno definendo gli ultimi tasselli sulle line-up piloti e sul nuovo format del weekend previsto dal 2027.",
      data: "Dicembre 2026"
    },
    {
      titolo: "Calendario e format MotoGP 2027: partenza gara alle 15:00",
      categoria: "Regolamento",
      fonteNome: "Paddock F.G.B.",
      urlEsterno: "https://www.motogp.com/it",
      riassunto: "Accordo tra team e organizzatori per posticipare lo start domenicale di un'ora e rinnovare le qualifiche Sprint.",
      contenuto: "Dalle riunioni tra organizzatrice e associazione dei team emergono importanti novità per il pubblico: la gara principale della domenica avanzerà alle ore 15:00 europee e il venerdì pomeriggio introdurrà una sessione dedicata alle qualifiche della Sprint Race.",
      data: "Dicembre 2026"
    }
  ],

  fotografiVerificati: [
    {
      nome: "Curva & Scatta Campania",
      spot: "Monte Faito",
      orario: "Dom 10:00 – 13:30",
      instagram: "https://www.instagram.com/"
    },
    {
      nome: "Tornanti in Piega Photo",
      spot: "Costiera Amalfitana",
      orario: "Dom 09:30 – 13:00",
      instagram: "https://www.instagram.com/"
    },
    {
      nome: "Bikers Photo Campania",
      spot: "Passo della Sentinella",
      orario: "Dom 10:15 – 13:30",
      instagram: "https://www.instagram.com/"
    }
  ],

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
        "Presentarsi alla partenza (Carrefour / Rossotono Aversa) con serbatoio pieno e moto in regola con revisione e assicurazione.",
        "Votare tempestivamente il sondaggio della domenica aiuta la Direzione Gara a definire orari e soste."
      ]
    },
    {
      titolo: "3. Gradi, Convenzioni & Spirito di Club",
      punti: [
        "Il rispetto reciproco viene prima di tutto: dentro e fuori dalla sella rappresenti Fuori Giri Bikers.",
        "La Maglia Ufficiale F.G.B. sblocca il grado Rider Maglia; la partecipazione attiva porta allo Status FUORIGIRI 6+."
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
