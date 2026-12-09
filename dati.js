/* ==========================================================================
   FUORI GIRI BIKERS — CENTRAL DATA CONFIGURATION (v23.1)
   ========================================================================== */

window.FGB_API_CONFIG = {
  workerUrl: "https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev",
  version: "v23.1-20261209"
};

const FGB_DATA = {
  clubName: "Fuori Giri Bikers",
  whatsappNumero: "393518114084",
  whatsappGroupUrl: "https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t",
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts",

  appConfig: {
    heroKicker: "DIGITAL COCKPIT · MOTO & ROAD COMMUNITY",
    heroTitlePrefix: "Benvenuti in",
    heroSubtitle: "Passaporto pilota, sondaggi domenicali, convenzioni partner, mercatino bikers e roadbook del gruppo.",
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
      titolo: "Spirito di Squadra, Strada & Rispetto",
      badge: "Community Attiva",
      descrizione: "Fuori Giri Bikers nasce per unire appassionati delle due ruote in uscite organizzate, raduni, serate di gruppo e convenzioni reali sul territorio con officine, ricambisti e attività locali.",
      puntiForza: [
        "Uscite settimanali e domenicali con puntelli chiari e andatura ordinata",
        "Convenzioni dedicate ai membri con vantaggi su ricambi, gomme e servizi",
        "Mercatino interno controllato dallo Staff e passaporto digitale del pilota"
      ],
      kpiAnni: "2024",
      kpiAnniSub: "Dal 2024 su Strada",
      kpiUsciteTotali: "45+",
      kpiUsciteSub: "Tour & Incontri"
    }
  },

  pitBoard: {
    attivo: false,
    titolo: "AVVISO DIREZIONE GARA",
    messaggio: ""
  },

  membri: {
    armando: {
      nome: "Armando Pio Margio",
      nickname: "Armando",
      password: "",
      numeroTessera: "FGB-001",
      scadenzaPassaporto: "2028-12-31",
      spyLevel: "green",
      moto: "Kawasaki Z800e",
      motoAnno: "2013",
      motoScarico: "SC-Project GP M2",
      motoGomme: "Metzeler Sportec M5 Interact",
      motoMod: "Airbox Z800 + Sprint Filter + Pompa radiale RCB 17mm + Tubi in treccia Allegri",
      bio: "Founder & Amministratore Fuori Giri Bikers · Digital Cockpit & Direzione Gara.",
      medaglie: ["Founder F.G.B.", "Status FUORIGIRI 6+", "Direzione Gara"],
      fotoMagliaUrl: ""
    }
  },

  sponsor: [
    {
      nome: "Adrenalin Bike",
      categoria: "Ricambi, Abbigliamento & Accessori Moto",
      scontoGiallo: "Sconto dedicato ai possessori di Maglia Ufficiale F.G.B.",
      scontoVerde: "Condizioni massime riservate allo Status FUORIGIRI 6+",
      descrizione: "Punto di riferimento per accessori moto, abbigliamento tecnico, caschi e componenti per la tua due ruote.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "CS Selleria",
      categoria: "Selleria Moto Personalizzata",
      scontoGiallo: "Tariffa agevolata Rider Maglia F.G.B.",
      scontoVerde: "Agevolazione massima Status FUORIGIRI 6+",
      descrizione: "Rifacimento e personalizzazione selle moto con materiali antiscivolo, memory foam e cuciture su misura.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    },
    {
      nome: "Lucio's Garage",
      categoria: "Officina & Preparazione Moto",
      scontoGiallo: "Sconto manodopera / ricambi Rider Maglia F.G.B.",
      scontoVerde: "Trattamento massimo Status FUORIGIRI 6+",
      descrizione: "Manutenzione ordinaria e straordinaria, tagliandi, freni, trasmissioni e cura meccanica per moto stradali e naked.",
      link: "https://www.instagram.com/",
      logoUrl: "",
      fotoUrl: ""
    }
  ],

  merchandising: [
    {
      nome: "T-Shirt Ufficiale Fuori Giri Bikers",
      prezzo: "€20",
      descrizione: "Maglia ufficiale del club in cotone traspirante con grafica Fuori Giri Bikers. Sblocca il grado Rider Maglia.",
      taglie: ["S", "M", "L", "XL"]
    },
    {
      nome: "Felpa Squadra F.G.B. Racing Edition",
      prezzo: "€35",
      descrizione: "Felpa pesante con cappuccio e stampe ad alta resistenza dedicata ai membri e alle uscite serali.",
      taglie: ["S", "M", "L", "XL"]
    }
  ],

  regolamento: [
    {
      titolo: "1. Condotta su Strada & Disciplina di Gruppo",
      punti: [
        "Si rispetta sempre il Codice della Strada, la distanza di sicurezza e la formazione sfalsata.",
        "Vietati sorpassi azzardati all'interno del gruppo o manovre pericolose nei centri abitati.",
        "Chi apre il gruppo e chi chiude (scopa) coordina i cambi di ritmo e le soste: segui sempre le indicazioni."
      ]
    },
    {
      titolo: "2. Abbigliamento Tecnico & Preparazione Moto",
      punti: [
        "Casco omologato ben allacciato, giacca tecnica o protezioni, guanti e calzature adeguate sono obbligatori.",
        "Presentati al puntello con serbatoio rifornito, gomme in ordine e pressione controllata."
      ]
    },
    {
      titolo: "3. Spirito del Club, Convenzioni & Mercatino",
      punti: [
        "Il rispetto reciproco dentro e fuori la sella è la base del gruppo: zero polemiche o comportamenti lesivi dell'immagine F.G.B.",
        "Gli sconti partner richiedono esibizione del passaporto/grado e rispetto delle regole del club; il mercatino è riservato a materiale in ordine e trasparente."
      ]
    }
  ],

  segnaliGruppo: [
    { segnale: "Mano alzata aperta", significato: "Rallentare / preparazione a sosta o svolta" },
    { segnale: "Gamba o piede teso verso il basso", significato: "Buca, ghiaia, sporco o ostacolo sull'asfalto a destra" },
    { segnale: "Braccio teso in basso a sinistra", significato: "Pericolo / ostacolo a sinistra o rallentamento deciso" },
    { segnale: "Lampeggio / cenno avanti", significato: "Via libera per ricompattarsi o ripartire in sicurezza" }
  ],

  eventiSettimanaliConfig: {
    settimana: "Settimana in Corso",
    domenicaDefaultOra: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
    venerdi: {
      titolo: "Venerdì Sera · Ritrovo & Aperitivo / Giro",
      orario: "Dalle ore 21:00 · Puntello locale / Aversa"
    },
    sabato: {
      titolo: "Sabato · Uscita Pomeridiana o Serale",
      orario: "Pomeriggio / Sera · Conferma in chat"
    }
  },

  meteDomenicaDefault: [
    {
      id: "meta_matese",
      nome: "Bocca della Selva & Lago del Matese",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Salita panoramica verso il Matese con sosta panoramica e rientro pomeridiano.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Bocca+della+Selva+Matese",
      attivaSondaggio: true
    },
    {
      id: "meta_taburno",
      nome: "Monte Taburno & Valle Caudina",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Curve tra boschi e borghi campani con ritmo turistico-sportivo in sicurezza.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Taburno",
      attivaSondaggio: true
    },
    {
      id: "meta_costiera_faito",
      nome: "Monte Faito / Costiera",
      ritrovo: "Ore 09:00 · Carrefour / Rossotono (Aversa)",
      dettagli: "Percorso tra tornanti e vista sul Golfo con sosta di gruppo.",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Monte+Faito",
      attivaSondaggio: true
    }
  ],

  votiDomenica: {},
  votiPerUtente: {},
  presenzeSettimana: {
    venerdi: {},
    sabato: {},
    domenica: {}
  },

  eventiFuturi: [
    {
      titolo: "Domenica in Moto · Sondaggio Aperto",
      data: "Prossima Domenica · Ore 09:00",
      luogo: "Puntello Carrefour / Rossotono (Aversa)",
      descrizione: "Vota la meta nel sondaggio e conferma la tua presenza per organizzare puntello, staffette e soste."
    }
  ],

  eventiPassati: [
    {
      titolo: "Raduno & Incontro Fuori Giri Bikers · BKLF Academy",
      data: "7 Giugno 2026",
      luogo: "BKLF Academy · Agro Aversano",
      descrizione: "Giornata di moto, auto, amici e passione condivisa con esposizione, animazione e spirito di gruppo.",
      racconto: "Una giornata memorabile per Fuori Giri Bikers al BKLF Academy: moto schierate, piloti e appassionati riuniti, scatti in pista e tanto entusiasmo. Un traguardo importante che ha segnato la crescita della community.",
      fotoUrl: "",
      galleriaFoto: []
    }
  ],

  galleryMomenti: [],

  notizieMotorsport: [
    {
      titolo: "Paddock Fuori Giri · Aggiornamenti dal Mondo delle Due Ruote",
      categoria: "MotoGP & SBK",
      fonteNome: "Direzione Gara F.G.B.",
      urlEsterno: "",
      riassunto: "Spazio dedicato alle novità dal paddock, test, mercato piloti e weekend di gara da seguire insieme.",
      contenuto: "In questa sezione trovi i principali aggiornamenti dal mondo MotoGP, WorldSBK e motorsport commentati dalla community Fuori Giri Bikers. Aggiorna la bacheca dal pannello Direzione Gara per pubblicare nuove schede e approfondimenti.",
      data: "Dicembre 2026"
    }
  ],

  fotografiVerificati: [],

  mercatinoDefault: [],

  proposteGiri: []
};
```[cite: 20]

---

### Come proseguiamo?

Ora abbiamo già pronti e allineati:
1. `sw.js`
2. `admin.js`
3. `app.js`
4. `dati.js`[cite: 20]

Nel prossimo passo possiamo controllare **`index.html` / `admin.html` / `style.css`** oppure puoi dirmi se vuoi ritoccare qualche testo o dato dentro `dati.js` prima di passare all'HTML/CSS[cite: 14, 17, 20, 23]. Che dici?
