/* ============================================================================
   FUORI GIRI BIKERS · DATI INIZIALI E CONFIGURAZIONE CLOUD (v23.1-20261209)
   Espone window.FGB_DATA per l'intero cockpit e il pannello Direzione Gara
   ============================================================================ */

window.FGB_DATA = {
  version: '23.1-20261209',
  apiBase: 'https://fgb-cockpit-api.armandopiomargio2006arm.workers.dev',
  club: {
    name: 'Fuori Giri Bikers',
    shortName: 'FGB',
    foundedYear: 2024,
    territory: 'Agro Aversano · Campania',
    whatsappNumber: '393518114084',
    whatsappGroupUrl: 'https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t',
    instagramUrl: 'https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts',
    instagramHandle: '@fuori.giri.bikers',
    logoUrl: 'logo-fgb.png'
  },

  pitBoard: {
    active: true,
    badge: 'DIREZIONE GARA · LIVE',
    title: 'Apertura stagione & sondaggio domenica attivo',
    message: 'Vota la meta di domenica e conferma la presenza per il weekend. Puntello principale Bar Carrefour Aversa con pieno già fatto.'
  },

  settimana: {
    etichetta: 'Weekend 11 – 13 Dicembre 2026',
    puntelloPrincipale: 'Aversa · Parcheggio Bar Carrefour (Ore 08:30)',
    noteSettimana: 'Briefing 10 minuti prima della partenza. Casco allacciato, pressione gomme controllata e serbatoio pieno.',
    mete: [
      {
        id: 'meta-taburno',
        nome: 'Monte Taburno & Camposauro',
        distanza: '145 km A/R',
        difficolta: 'Media · Curve guidate',
        descrizione: 'Salita panoramica verso Bocca della Selva / Camposauro con sosta caffè in quota e rientro tranquillo.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Monte+Taburno+Benevento',
        spotCollegato: 'Tornanti Monte Taburno',
        voti: []
      },
      {
        id: 'meta-sperlonga',
        nome: 'Costiera Sperlonga & Itri',
        distanza: '190 km A/R',
        difficolta: 'Media · Vista mare',
        descrizione: 'Litoranea Domiziana fino a Gaeta, salita verso Itri e sosta panoramica sul belvedere di Sperlonga.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sperlonga+Belvedere',
        spotCollegato: 'Curva Belvedere Itri',
        voti: []
      },
      {
        id: 'meta-matese',
        nome: 'Passo del Matese & Bocca della Selva',
        distanza: '175 km A/R',
        difficolta: 'Sport · Tornanti tecnici',
        descrizione: 'Percorso di montagna puro con asfalto tecnico, sosta baita al valico e rientro verso Piedimonte.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Passo+del+Matese',
        spotCollegato: 'Valico Matese',
        voti: []
      }
    ],
    presenze: {
      venerdi: ['Armando', 'Lorenzo'],
      sabato: ['Armando', 'Salvatore', 'Michela'],
      domenica: ['Armando', 'Lorenzo', 'Salvatore', 'Vincenzo']
    },
    proposteGiri: [
      {
        id: 'prop-terminio',
        autore: 'Salvatore',
        titolo: 'Monte Terminio & Lago Laceno',
        descrizione: 'Partenza ore 08:30 da Aversa, tappa caffè a Montella e panino al Laceno.',
        voti: ['Armando', 'Salvatore'],
        createdAt: '2026-12-08T18:30:00Z'
      }
    ]
  },

  fotografiVerificati: [
    {
      id: 'foto-spot-1',
      nome: 'Marco Ph Motorsport',
      spot: 'Tornanti Monte Taburno',
      orario: 'Domenica 09:45 – 12:30',
      instagram: '@marcoph.motorsport',
      note: 'Scatti in piega al secondo tornante dopo il bivio.'
    },
    {
      id: 'foto-spot-2',
      nome: 'Luca Curve Click',
      spot: 'Curva Belvedere Itri',
      orario: 'Domenica 10:15 – 13:00',
      instagram: '@lucacurveclick',
      note: 'Postazione esterna con teleobiettivo prima del belvedere.'
    }
  ],

  puntelliMeteo: [
    {
      id: 'puntello-aversa',
      zona: 'Aversa (Puntello Partenza)',
      indirizzo: 'Viale della Libertà / Area Carrefour, Aversa',
      temp: '14°C',
      condizioni: 'Sereno · Vento debole',
      meteoUrl: 'https://www.3bmeteo.com/meteo/aversa',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Carrefour+Aversa'
    },
    {
      id: 'puntello-lagopatria',
      zona: 'Lago Patria (Aggancio Costa)',
      indirizzo: 'Rotonda Lago Patria / Domiziana',
      temp: '15°C',
      condizioni: 'Soleggiato',
      meteoUrl: 'https://www.3bmeteo.com/meteo/giugliano+in+campania',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Lago+Patria+Giugliano'
    },
    {
      id: 'puntello-licola',
      zona: 'Licola (Ritrovo Serale)',
      indirizzo: 'Uscita Tangenziale Licola',
      temp: '15°C',
      condizioni: 'Poco nuvoloso',
      meteoUrl: 'https://www.3bmeteo.com/meteo/pozzuoli',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Licola+Pozzuoli'
    }
  ],

  eventiPassati: [
    {
      id: 'ev-bklf-2026',
      titolo: 'Raduno & Meet · BKLF Academy',
      data: '7 Giugno 2026',
      luogo: 'BKLF Academy · Agro Aversano',
      partecipanti: '85+ Moto & Auto',
      riassunto: 'Grande raduno ufficiale Fuori Giri Bikers con esposizione moto, contest scarichi ed estetica, area partner e musica.',
      racconto: 'Una giornata memorabile firmata Fuori Giri Bikers presso BKLF Academy: oltre 85 mezzi tra naked, sportive, motard e auto preparate. Spazio riservato ai nostri sponsor ufficiali Adrenalin Bike, Lucio\'s Garage e CS Selleria, contest premiati e spirito di gruppo puro dal mattino fino al tramonto.',
      fotoUrl: 'logo-fgb.png',
      galleriaFoto: ['logo-fgb.png']
    },
    {
      id: 'ev-forca-acero',
      titolo: 'Spedizione Passo Forca d\'Acero',
      data: '18 Ottobre 2026',
      luogo: 'Parco Nazionale d\'Abruzzo · Forca d\'Acero',
      partecipanti: '22 Moto',
      riassunto: 'Trasferta autunnale tra Campania, Lazio e Abruzzo con passo compatto e pranzo al rifugio.',
      racconto: 'Partenza all\'alba dall\'Agro Aversano, risalita verso Cassino e conquista dei tornanti di Forca d\'Acero tra i colori autunnali. Zero intoppi, formazione ordinata con staffette e sosta fotografica al valico.',
      fotoUrl: 'logo-fgb.png',
      galleriaFoto: ['logo-fgb.png']
    }
  ],

  paddockNews: [
    {
      id: 'news-motogp-1',
      categoria: 'MOTOGP · PADDOCK',
      data: 'Dicembre 2026',
      titolo: 'Verso il Mondiale 2027: rivoluzione tecnica e nuove sfide tra Ducati, Aprilia e Yamaha',
      riassunto: 'Analisi delle novità aerodinamiche, test invernali e sviluppi dei team ufficiali in vista del cambio regolamentare.',
      contenuto: 'I reparti corse MotoGP lavorano senza sosta sui prototipi della nuova era regolamentare: riduzione dell\'aerodinamica estrema, affinamento dell\'elettronica e gestione gomme ancora più centrale. Aprilia e Ducati puntano sulla continuità velocistica, mentre Yamaha accelera lo sviluppo motoristico per tornare stabilmente sul podio.',
      fonteUrl: 'https://www.motogp.com/it'
    },
    {
      id: 'news-club-2',
      categoria: 'CLUB · COMUNICATO',
      data: 'Dicembre 2026',
      titolo: 'Nuove maglie ufficiali FGB & convenzioni attive per tutti i tesserati',
      riassunto: 'Disponibili le prenotazioni per il merchandising ufficiale del club e attivi gli sconti dedicati presso i partner.',
      contenuto: 'Sono aperte le prenotazioni per le nuove t-shirt ufficiali Fuori Giri Bikers realizzate con il supporto dei nostri partner. Ricordiamo che mostrando la tessera digitale dal Digital Cockpit presso le officine e i negozi convenzionati hai diritto agli sconti riservati ai Rider Maglia e ai membri FUORIGIRI 6+.',
      fonteUrl: 'https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts'
    }
  ],

  partner: [
    {
      id: 'partner-adrenalin',
      nome: 'Adrenalin Bike',
      categoria: 'Officina · Ricambi & Preparazioni',
      zona: 'Agro Aversano',
      descrizione: 'Manutenzione ordinaria e straordinaria, tagliandi, assetti, freni, gomme e ricambi racing/stradali.',
      scontoMaglia: '10% su manodopera e ricambi',
      scontoFuorigiri: '15% + check pre-uscita gratuito',
      logoUrl: 'logo-fgb.png',
      coverUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@adrenalin_bike'
    },
    {
      id: 'partner-csselleria',
      nome: 'CS Selleria',
      categoria: 'Tappezzeria Moto · Selle Personalizzate',
      zona: 'Campania',
      descrizione: 'Rivestimenti selle antiscivolo, inserti in gel/memory, cuciture colorate e loghi ricamati su misura.',
      scontoMaglia: '10% su lavorazione sella',
      scontoFuorigiri: '15% + personalizzazione cuciture inclusa',
      logoUrl: 'logo-fgb.png',
      coverUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@csselleria'
    },
    {
      id: 'partner-lucios',
      nome: 'Lucio\'s Garage',
      categoria: 'Detailing · Grafiche & Custom',
      zona: 'Campania',
      descrizione: 'Cura estetica, wrapping, dettagli custom e assistenza appassionati due ruote.',
      scontoMaglia: '10% su trattamenti e grafiche',
      scontoFuorigiri: '15% su pacchetto completo moto',
      logoUrl: 'logo-fgb.png',
      coverUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@lucios_garage'
    }
  ],

  membri: [
    {
      id: 'mbr-armando',
      nome: 'Armando',
      tessera: 'FGB-001',
      ruolo: 'Founder · Road Captain',
      grado: 'fuorigiri',
      moto: 'Kawasaki Z800e (2013)',
      setup: 'SC-Project GP M2 · Pompa radiale RCB 17mm · Tubi treccia Allegri · Sprint Filter',
      uscite: 34,
      medaglie: ['Founder', 'Road Captain', 'Meccanico Box'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-lorenzo',
      nome: 'Lorenzo',
      tessera: 'FGB-002',
      ruolo: 'Co-Organizer · Staffetta',
      grado: 'fuorigiri',
      moto: 'Naked Sport',
      setup: 'Assetto stradale · Gomme sport-touring',
      uscite: 29,
      medaglie: ['Co-Founder', 'Staffetta'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-salvatore',
      nome: 'Salvatore',
      tessera: 'FGB-007',
      ruolo: 'Rider Ufficiale',
      grado: 'maglia',
      moto: 'Aprilia RS 457',
      setup: 'Scarico Dominator · Setup sport',
      uscite: 16,
      medaglie: ['Sempre Presente'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-michela',
      nome: 'Michela',
      tessera: 'FGB-012',
      ruolo: 'Rider Ufficiale',
      grado: 'maglia',
      moto: 'QJ Motor SRK 125 S',
      setup: 'Configurazione stradale',
      uscite: 11,
      medaglie: ['125 Squad'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    }
  ],

  richiesteAccount: [],

  mercatino: [
    {
      id: 'mkt-1',
      titolo: 'Terminale scarico sport omologato + DB killer',
      categoria: 'Scarichi & Motore',
      prezzo: '240 €',
      condizioni: 'Ottime condizioni · Pochi km',
      descrizione: 'Completo di fascetta, molle, raccordo e certificato di omologazione.',
      venditore: 'Armando',
      whatsapp: '393518114084',
      fotoUrl: 'logo-fgb.png',
      approvato: true,
      contattiCount: 2,
      createdAt: '2026-12-05T10:00:00Z'
    },
    {
      id: 'mkt-2',
      titolo: 'Tuta divisibile pelle 2 pezzi tg. 48/50',
      categoria: 'Abbigliamento & Caschi',
      prezzo: '320 €',
      condizioni: 'Usata pochissimo · Saponette integre',
      descrizione: 'Pelle bovina traforata con protezioni spalle, gomiti e ginocchia.',
      venditore: 'Lorenzo',
      whatsapp: '393518114084',
      fotoUrl: 'logo-fgb.png',
      approvato: true,
      contattiCount: 1,
      createdAt: '2026-12-06T15:20:00Z'
    }
  ],

  store: [
    {
      id: 'store-tshirt-2026',
      nome: 'T-Shirt Ufficiale Fuori Giri Bikers · Edizione 2026',
      prezzo: '20 €',
      descrizione: 'Cotone pesante 190g nero profondo con stampa fronte/retro FGB e loghi sponsor ufficiali.',
      taglie: ['S', 'M', 'L', 'XL', 'XXL'],
      fotoUrl: 'logo-fgb.png'
    },
    {
      id: 'store-portachiavi',
      nome: 'Keytag Tessuto Ricamato "FUORI GIRI 6+"',
      prezzo: '8 €',
      descrizione: 'Portachiavi morbido anti-graffio per piastra di sterzo con ricamo ad alta densità.',
      taglie: ['Unica'],
      fotoUrl: 'logo-fgb.png'
    }
  ],

  gallery: [
    {
      id: 'gal-1',
      autore: 'Armando',
      didascalia: 'Z800e pronta al puntello domenicale',
      fotoUrl: 'logo-fgb.png',
      approvato: true,
      createdAt: '2026-12-04T09:15:00Z'
    },
    {
      id: 'gal-2',
      autore: 'Lorenzo',
      didascalia: 'Gruppo compatto prima della salita',
      fotoUrl: 'logo-fgb.png',
      approvato: true,
      createdAt: '2026-12-06T11:40:00Z'
    }
  ],

  bachecaChat: [
    {
      id: 'msg-1',
      autore: 'Armando',
      grado: 'fuorigiri',
      testo: 'Benvenuti nel Digital Cockpit v23.1! Votate la meta per domenica nei sondaggi.',
      orario: '09:00'
    },
    {
      id: 'msg-2',
      autore: 'Lorenzo',
      grado: 'fuorigiri',
      testo: 'Presente domenica mattina al Carrefour con il pieno già fatto!',
      orario: '09:14'
    }
  ],

  regolamento: [
    {
      titolo: '1. Puntello, Pieno e Briefing',
      punti: [
        'Arrivare al puntello con almeno 10 minuti di anticipo e con il serbatoio già pieno.',
        'Partecipare al briefing pre-partenza dove vengono comunicati percorso, soste e staffette.',
        'Abbigliamento tecnico obbligatorio: casco omologato allacciato, guanti, giacca con protezioni e scarpe chiuse.'
      ]
    },
    {
      titolo: '2. Formazione e Sicurezza in Marcia',
      punti: [
        'Non si sorpassa la testa del gruppo (Road Captain) e non si lascia mai indietro la chiusura.',
        'Mantenere distanza di sicurezza sfalsata (a scacchiera) nei tratti rettilinei e traiettoria pulita in curva.',
        'Ognuno guida al proprio ritmo: zero gare su strada pubblica, zero manovre pericolose nel gruppo.'
      ]
    },
    {
      titolo: '3. Gradi del Club: Rider Maglia & FUORIGIRI 6+',
      punti: [
        'Ospite: accesso libero a bacheca, calendario, partner e lettura sondaggi.',
        'Rider Maglia: membro tesserato ufficiale con diritto di voto nei sondaggi, conferma presenze, mercatino e sconti base.',
        'Status FUORIGIRI 6+: livello veterano attivo con sconti maggiorati presso i partner, priorità eventi e badge dedicato.'
      ]
    }
  ],

  segnaliGruppo: [
    { codice: 'BRACCIO SINISTRO IN ALTO', significato: 'Attenzione / Rallentare o fermarsi a breve' },
    { codice: 'PIEDE SINISTRO FUORI PEDANA', significato: 'Ostacolo, buca, brecciolino o sporco sull\'asfalto' },
    { codice: 'MANO APERTA VERSO IL BASSO', significato: 'Ridurre subito l\'andatura (centro abitato / controllo)' },
    { codice: 'INDICE VERSO IL SERBATOIO', significato: 'Necessità di sosta rifornimento carburante' }
  ]
};
