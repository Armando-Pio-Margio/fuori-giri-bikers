// Fuori Giri Bikers · Digital Cockpit v25.0 — Dati Reali & Parametri Configurabili
const FGB_CONFIG = {
  version: "v25.0",
  clubName: "Fuori Giri Bikers",
  tagline: "Digital Cockpit · Next-Gen 3D Telemetry Edition",
  contacts: {
    email: "fuorigiribikers@gmail.com",
    phoneDisplay: "3336614845",
    phoneIntl: "393336614845",
    whatsappGroup: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
    instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",
    instagramHandle: "@fuori.giri.bikers",
    workerApi: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev"
  },
  defaultState: {
    mappaMotore: "ROAD", // ROAD | SPORT | RACE | 46
    activePage: 1, // 1..6
    rider: {
      nome: "",
      nickname: "",
      livello: "Ospite", // Ospite | Platino | FUORIGIRI
      statoAccount: "ospite", // ospite | in_attesa | approvato
      passwordHash: "",
      richiestaInviata: false
    },
    // Parametri reali: se lasciati vuoti/0 attivano automaticamente la Checklist Intelligente nell'Admin
    clubStats: {
      annoFondazione: 2024,
      eventiRaduni: 0,
      riderAttivi: 0,
      partnerUfficiali: 4,
      kmPercorsi: 0
    },
    alboOro: [
      {
        id: "bklf-2026-06-07",
        titolo: "Raduno Ufficiale BKLF Academy",
        data: "7 Giugno 2026",
        luogo: "BKLF Academy",
        badge: "EVENTO UFFICIALE",
        descrizioneBreve: "Giornata ufficiale del club con area esposizione moto e auto, ritrovo soci e community.",
        raccontoCompleto: "Il raduno ufficiale presso BKLF Academy del 7 Giugno 2026 ha riunito i membri e gli appassionati di Fuori Giri Bikers in una giornata dedicata alla passione per le due ruote, ai club presenti e alla condivisione sul territorio. Carica o aggiorna le foto reali dell'evento direttamente dal pannello Admin.",
        foto: []
      }
    ],
    newsMotorsport: [
      {
        id: "news-1",
        categoria: "MOTOGP",
        titolo: "Telemetria e assetti: come cambiano staccate e trazione nella classe regina",
        aggiornamento: "Aggiornamento Mezza Giornata",
        letturaMin: "3 min",
        sommario: "Analisi tecnica su elettronica, gestione gomme e traiettorie nei settori ad alta percorrenza.",
        corpo: "Nel motorsport moderno la differenza tra un giro pulito e un errore in staccata passa spesso dalla coerenza tra freno motore, mappatura erogazione e trasferimento di carico.\n\nI team lavorano costantemente sulla fase di ingresso curva per preservare il bordo della gomma posteriore e garantire trazione immediata in uscita, senza mettere in crisi l'anteriore.\n\nQuesta scheda interna è aggiornata ogni mezza giornata dallo staff di Fuori Giri Bikers per restare sempre sul pezzo senza uscire dall'app."
      },
      {
        id: "news-2",
        categoria: "WSBK & CIV",
        titolo: "Derivate di serie in pista: ciclistica, freni e sviluppo sul campo",
        aggiornamento: "Aggiornamento Mezza Giornata",
        letturaMin: "3 min",
        sommario: "Focus sulle soluzioni tecniche che avvicinano le moto stradali alle prestazioni del weekend di gara.",
        corpo: "Le competizioni derivate di serie rappresentano un banco di prova diretto per impianti frenanti, sospensioni e aerodinamica.\n\nComprendere il comportamento del telaio su asfalto irregolare aiuta ogni appassionato a valutare con maggiore consapevolezza manutenzione, tarature e sicurezza su strada e in pista."
      },
      {
        id: "news-3",
        categoria: "TEST & PISTA",
        titolo: "Preparazione al weekend in sella: controlli essenziali prima di aprire il gas",
        aggiornamento: "Aggiornamento Mezza Giornata",
        letturaMin: "2 min",
        sommario: "Pressioni a freddo, stato catena, pastiglie e visibilità: le basi che non si improvvisano mai.",
        corpo: "Prima di ogni uscita domenicale o sessione in pista, una verifica ordinata su pressioni pneumatici, gioco catena, usura freni e comandi evita imprevisti.\n\nNel box digitale di Fuori Giri Bikers trovi anche la checklist pre-ride dedicata per controllare tutto in pochi minuti."
      }
    ],
    sondaggio: {
      domanda: "Quale meta scegli per la prossima uscita domenicale?",
      chiusura: "Votazione live · Aggiornamento automatico con Radar Fotografi",
      opzioni: [
        { id: "opt-matese", titolo: "Passo del Matese", zona: "Campania / Molise", voti: 0 },
        { id: "opt-taburno", titolo: "Monte Taburno", zona: "Sannio · Curve & Quota", voti: 0 },
        { id: "opt-terminio", titolo: "Monte Terminio", zona: "Irpinia · Tornanti", voti: 0 },
        { id: "opt-faito", titolo: "Monte Faito", zona: "Penisola Sorrentina", voti: 0 }
      ],
      votoUtenteId: null,
      notificaFotografoPasso: null // { fotografo, curva, orario, meta, letto }
    },
    fotografiRadar: [], // { id, nome, meta, curva, orario, attivo }
    presenzeWeekend: {
      Venerdi: [],
      Sabato: [],
      Domenica: []
    },
    meteoPuntelli: [
      { puntello: "Aversa", ruolo: "Ritrovo & Avvio Colonna", meteo: "Sereno · Asfalto asciutto", orario: "07:45", note: "Puntello principale per il gruppo aversano." },
      { puntello: "Lago Patria", ruolo: "Intercettazione Costiera", meteo: "Variabile · Brezza leggera", orario: "08:15", note: "Collegamento rapido verso l'asse domizio/flegreo." },
      { puntello: "Licola", ruolo: "Punto di Raccolta", meteo: "Soleggiato · Vento debole", orario: "08:30", note: "Coordinamento gruppi prima del trasferimento." },
      { puntello: "Meta Domenicale", ruolo: "Arrivo & Sosta Passo", meteo: "Fresco in quota · Controllo gomme", orario: "10:00", note: "Verifica condizioni stradali e sosta fotografica." }
    ],
    itinerariProposti: [
      { titolo: "Anello del Matese da Piedimonte", autore: "Staff FGB", difficolta: "Medio-Scorrevole", km: "145 km" },
      { titolo: "Salita al Taburno via Vitulano", autore: "Community", difficolta: "Tecnico", km: "110 km" }
    ],
    storeArticoli: [
      {
        id: "maglia-fgb-16",
        nome: "Maglia Ufficiale Fuori Giri Bikers",
        prezzo: 16,
        categoria: "Abbigliamento Ufficiale",
        taglie: ["S", "M", "L", "XL", "XXL"],
        descrizione: "Maglia ufficiale del club Fuori Giri Bikers. Foto e dettagli aggiornabili direttamente da Admin.",
        foto: ""
      }
    ],
    mercatinoAnnunci: [], // solo annunci con stato === 'approvato' visibili al pubblico
    mercatinoInAttesa: [], // gestiti dall'Admin
    partner: [
      {
        id: "cs-selleria",
        nome: "CS Selleria",
        categoria: "Selle, Imbottiture & Personalizzazioni",
        citta: "Campania",
        descrizione: "Lavorazione selle, comfort, grip e rifiniture dedicate alle due ruote.",
        vantaggi: {
          Ospite: "",
          Platino: "",
          FUORIGIRI: ""
        }
      },
      {
        id: "adrenalin-bike",
        nome: "Adrenalin Bike",
        categoria: "Store, Ricambi & Accessori Moto",
        citta: "Campania",
        descrizione: "Attrezzatura, componenti, accessori e supporto per rider e appassionati.",
        vantaggi: {
          Ospite: "",
          Platino: "",
          FUORIGIRI: ""
        }
      },
      {
        id: "corcione-racing-garage",
        nome: "Corcione Racing Garage",
        categoria: "Officina, Assetto & Preparazione",
        citta: "Campania",
        descrizione: "Manutenzione tecnica, cura della meccanica e messa a punto.",
        vantaggi: {
          Ospite: "",
          Platino: "",
          FUORIGIRI: ""
        }
      },
      {
        id: "xnx-design",
        nome: "XNX Design",
        categoria: "Grafica, Livree & Design",
        citta: "Campania",
        descrizione: "Progettazione grafica, estetica personalizzata e identità visiva.",
        vantaggi: {
          Ospite: "",
          Platino: "",
          FUORIGIRI: ""
        }
      }
    ],
    membriRoster: [], // { id, nome, nickname, livello, stato, password, note }
    richiesteTessera: [], // { id, nome, nickname, livelloRichiesto, telefono, note, data, stato }
    boxMoto: {
      modello: "2013 Kawasaki Z800e",
      gomme: "Metzeler Sportec M5 Interact",
      pressioneAnt: "2.5 bar",
      pressionePost: "2.9 bar",
      kmAttuali: 0,
      scadenzaAssicurazione: "",
      scadenzaRevisione: "",
      checklist: {
        gomme: false,
        freni: false,
        catena: false,
        luciFrecce: false,
        documenti: false
      }
    },
    regolamentoClub: [
      "Mantieni sempre distanza di sicurezza e una posizione ordinata all'interno della tua fila.",
      "Rispetta il codice della strada, i limiti e le condizioni del manto stradale su ogni tratto.",
      "Non sorpassare mai la staffetta di testa né chiudere bruscamente la traiettoria del gruppo.",
      "Segnala tempestivamente pericoli sull'asfalto, guasti o rallentamenti con le quattro frecce o apposito segnale.",
      "L'ingresso ufficiale e l'assegnazione dei livelli (Platino / FUORIGIRI) avvengono esclusivamente tramite approvazione Admin."
    ]
  }
};
