window.FGB_DATA = {
  version: '46.0',
  edition: 'VR46 Telemetry Edition',
  apiBase: 'https://fgb-cockpit-api.armandomargio06.workers.dev',
  club: {
    nome: 'FUORI GIRI BIKERS',
    sigla: 'FGB',
    annoNascita: '2024',
    usciteCreate: 28,
    kmGruppo: '4.600+',
    zona: 'Agro Aversano · Campania',
    instagram: 'https://www.instagram.com/fuori.giri.bikers?igsh=dW90dzU4YmlzbGts',
    instagramHandle: '@fuori.giri.bikers',
    whatsappGroup: 'https://chat.whatsapp.com/I89xI1dN8C73z300dD4cG0?mode=gi_t',
    whatsappNumber: '393518114084',
    sponsorEmail: 'fuorigiribikers@gmail.com',
    logoUrl: 'logo-fgb.png'
  },
  livelli: [
    {
      id: 'ospite',
      nome: 'Ospite',
      colore: 'cyan',
      hex: '#00f0ff',
      descrizione: 'Accesso libero per scoprire uscite, albo d’oro, partner e mercatino FGB.'
    },
    {
      id: 'vip',
      nome: 'VIP',
      colore: 'yellow',
      hex: '#ffd000',
      descrizione: 'Rider ufficiale del club con accesso ai sondaggi, presenze weekend e convenzioni VIP.'
    },
    {
      id: 'fuorigiri',
      nome: 'FUORIGIRI',
      colore: 'red-gold',
      hex: '#ff2a2a',
      descrizione: 'Livello Elite del club: livrea Rosso/Oro, vantaggi massimi dai partner e corsia prioritaria.'
    }
  ],
  pitBoard: {
    active: true,
    badge: 'DIREZIONE GARA · v46.0 LIVE',
    title: 'Telemetry Cockpit VR46 Attivo · Vota la meta di domenica!',
    message: 'Accedi con il tuo profilo Rider o entra come Ospite con il tuo nickname. Controlla il Radar Fotografi sui passi e mostra il Passaporto digitale nei negozi partner.'
  },
  settimana: {
    etichetta: 'Weekend Ufficiale · Domenica in Piega',
    puntelloPrincipale: 'Aversa · Punto di Ritrovo Ufficiale (ore 08:45)',
    noteSettimana: 'Pieno fatto prima di arrivare al puntello, pressione gomme controllata e briefing 10 minuti prima della partenza.',
    mete: [
      {
        id: 'meta-terminio',
        nome: 'Monte Terminio & Altopiano del Laceno',
        distanza: '165 km A/R',
        difficolta: 'Media · Curve Miste',
        descrizione: 'Salita guidata verso il Terminio, sosta caffè in quota e rientro panoramico.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Monte+Terminio+Avellino',
        spotCollegato: 'Monte Terminio',
        voti: ['Armando', 'Lorenzo']
      },
      {
        id: 'meta-taburno',
        nome: 'Tornanti Monte Taburno & Camposauro',
        distanza: '130 km A/R',
        difficolta: 'Media · Tornanti Tecnici',
        descrizione: 'Salita tecnica molto amata dai piegatori con panorama su tutta la valle.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Monte+Taburno+Benevento',
        spotCollegato: 'Monte Taburno',
        voti: ['Salvatore']
      },
      {
        id: 'meta-forca',
        nome: 'Forca d’Acero & Parco Nazionale d’Abruzzo',
        distanza: '235 km A/R',
        difficolta: 'Avanzata · Passo Alpino',
        descrizione: 'Uno dei passi più iconici tra Lazio e Abruzzo con asfalto perfetto e curve ampie.',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Forca+d+Acero',
        spotCollegato: 'Forca d’Acero',
        voti: ['Michela']
      }
    ],
    presenze: {
      venerdi: ['Armando', 'Lorenzo'],
      sabato: ['Armando', 'Salvatore'],
      domenica: ['Armando', 'Lorenzo', 'Salvatore', 'Michela']
    },
    proposteGiri: [
      {
        id: 'prop-matese',
        autore: 'Armando',
        titolo: 'Passo del Matese & Lago Matese',
        descrizione: 'Salita da Piedimonte Matese, giro del lago e sosta panino in quota.',
        voti: ['Armando', 'Lorenzo', 'Salvatore']
      },
      {
        id: 'prop-sperlonga',
        autore: 'Lorenzo',
        titolo: 'Litoranea Sperlonga & Salita di Itri',
        descrizione: 'Tratto panoramico vista mare con salita guidata verso Itri.',
        voti: ['Lorenzo', 'Michela']
      }
    ]
  },
  fotografiVerificati: [
    {
      id: 'foto-terminio',
      nome: 'Spot Fotografi Passo',
      spot: 'Monte Terminio · Curva Panoramica',
      orario: 'Domenica 10:00 – 12:30',
      instagram: '@fuori.giri.bikers',
      note: 'Segnalazione automatica collegata al sondaggio della domenica.'
    }
  ],
  puntelliMeteo: [
    {
      zona: 'Puntello 1 · Aversa',
      indirizzo: 'Area Ritrovo Aversa (CE)',
      temp: '14°C · Sereno',
      condizioni: 'Asfalto asciutto, partenza puntuale gruppo Agro Aversano.',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Aversa+CE',
      meteoUrl: 'https://www.3bmeteo.com/meteo/aversa'
    },
    {
      zona: 'Puntello 2 · Lago Patria / Licola',
      indirizzo: 'Raccordo Domitiana / Lago Patria',
      temp: '15°C · Poco nuvoloso',
      condizioni: 'Aggancio rider zona costiera prima del trasferimento verso i passi.',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Lago+Patria+Giugliano',
      meteoUrl: 'https://www.3bmeteo.com/meteo/giugliano+in+campania'
    },
    {
      zona: 'Check Passo · Monte Terminio',
      indirizzo: 'Quota 1.250 m (AV)',
      temp: '9°C · Vento debole',
      condizioni: 'Consigliato sottotuta antivento per la sosta in quota.',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Monte+Terminio',
      meteoUrl: 'https://www.3bmeteo.com/meteo/monte+terminio'
    }
  ],
  paddockNews: [
    {
      id: 'news-motogp-1',
      categoria: 'MOTOGP · TEST & PADDOCK',
      data: 'Oggi · Top News',
      titolo: 'MotoGP: analisi aerodinamica e passi gara nei test invernali verso la stagione 2027',
      riassunto: 'Le squadre ufficiali Ducati, Aprilia e Yamaha concentrano il lavoro sull’erogazione e sul bilanciamento in staccata.',
      contenutoCompleto: 'Nei test ufficiali del Motomondiale i reparti corse stanno deliberando le ultime evoluzioni di ciclistica ed elettronica. Ducati e Aprilia lavorano sulla trazione in uscita dalle curve lente, mentre Yamaha testa nuovi pacchetti aerodinamici per massimizzare la velocità di punta sui rettilinei più lunghi del calendario.',
      fonteNome: 'MotoGP.com Official',
      fonteUrl: 'https://www.motogp.com/it'
    },
    {
      id: 'news-wsbk-2',
      categoria: 'SUPERBIKE · WSBK',
      data: 'Oggi · Top News',
      titolo: 'WorldSBK: confronto diretto sulle mescole Pirelli e sviluppo elettronica derivata di serie',
      riassunto: 'I team Superbike affinano il setup sulle piste europee con particolare attenzione alla costanza sulla distanza di gara.',
      contenutoCompleto: 'Il mondiale delle derivate di serie entra nel vivo della preparazione: i tecnici lavorano sulla gestione del freno motore e sull’usura della gomma posteriore negli ultimi giri, fornendo indicazioni preziose anche per gli pneumatici sportivi stradali utilizzati tutti i giorni sui passi.',
      fonteNome: 'WorldSBK.com',
      fonteUrl: 'https://www.worldsbk.com/it'
    },
    {
      id: 'news-civ-3',
      categoria: 'CIV & TROFEI PISTA',
      data: 'Oggi · Top News',
      titolo: 'CIV & Campionati Italiani: novità regolamentari per Sportbike, Supersport e trofei amatoriali',
      riassunto: 'Cresce l’interesse attorno alle categorie bicilindriche e 600/1000 nei circuiti italiani dal Mugello a Misano.',
      contenutoCompleto: 'Il Campionato Italiano Velocità e i trofei nazionali confermano griglie ricche e grande equilibrio tecnico, confermandosi il punto di riferimento per chi passa dalle uscite sui passi alle prime giornate di prove libere e gare in pista.',
      fonteNome: 'CIV.tv Official',
      fonteUrl: 'https://www.civ.tv/'
    }
  ],
  eventiPassati: [
    {
      id: 'ev-bklf-2026',
      titolo: 'Raduno Ufficiale Fuori Giri Bikers @ BKLF Academy',
      data: '7 Giugno 2026',
      luogo: 'BKLF Academy · Agro Aversano',
      partecipanti: 'Evento Ufficiale Club',
      riassunto: 'Grande raduno moto e auto organizzato da Fuori Giri Bikers presso BKLF Academy con esposizione mezzi, contest, sponsor e area club.',
      racconto: 'Il 7 Giugno 2026 Fuori Giri Bikers ha riunito appassionati, rider e partner ufficiali presso BKLF Academy. Una giornata intera dedicata alla passione per i motori con schieramento moto per categorie, premiazioni, area foto e presenza degli sponsor ufficiali del gruppo.',
      fotoUrl: 'logo-fgb.png',
      galleriaFoto: ['logo-fgb.png']
    }
  ],
  partner: [
    {
      id: 'partner-cs-selleria',
      nome: 'CS Selleria',
      categoria: 'Selleria Moto & Personalizzazioni',
      zona: 'Campania',
      descrizione: 'Rivestimenti selle moto personalizzati, imbottiture comfort, loghi ricamati e lavorazioni artigianali.',
      logoUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@fuori.giri.bikers',
      vantaggiLivelli: {
        vip: 'Convenzione VIP attiva · Mostra tessera digitale in sede',
        fuorigiri: 'Trattamento Prioritario FUORIGIRI · Mostra tessera digitale in sede'
      }
    },
    {
      id: 'partner-adrenalin-bike',
      nome: 'Adrenalin Bike',
      categoria: 'Officina, Ricambi & Accessori Moto',
      zona: 'Campania',
      descrizione: 'Assistenza meccanica, tagliandi, pneumatici, ricambi sportivi e preparazione moto stradali e pista.',
      logoUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@fuori.giri.bikers',
      vantaggiLivelli: {
        vip: 'Convenzione VIP attiva · Mostra tessera digitale in officina',
        fuorigiri: 'Vantaggio Massimale FUORIGIRI · Mostra tessera digitale in officina'
      }
    },
    {
      id: 'partner-corcione-racing',
      nome: 'Corcione Racing Garage',
      categoria: 'Preparazioni Racing & Setup',
      zona: 'Campania',
      descrizione: 'Setup ciclistica, manutenzione ad alte prestazioni e assistenza tecnica dedicata ai biker del club.',
      logoUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@fuori.giri.bikers',
      vantaggiLivelli: {
        vip: 'Convenzione VIP attiva · Mostra tessera digitale',
        fuorigiri: 'Vantaggio Massimale FUORIGIRI · Mostra tessera digitale'
      }
    },
    {
      id: 'partner-xnx-design',
      nome: 'XNX Design',
      categoria: 'Grafiche Moto, Wrapping & Livree',
      zona: 'Campania',
      descrizione: 'Progettazione grafiche su misura, wrapping moto e caschi, adesivi racing e personalizzazioni estetiche.',
      logoUrl: 'logo-fgb.png',
      whatsapp: '393518114084',
      instagram: '@fuori.giri.bikers',
      vantaggiLivelli: {
        vip: 'Convenzione VIP attiva · Mostra tessera digitale',
        fuorigiri: 'Vantaggio Massimale FUORIGIRI · Mostra tessera digitale'
      }
    }
  ],
  store: [
    {
      id: 'store-maglia-ufficiale',
      nome: 'Maglia Ufficiale Fuori Giri Bikers',
      prezzo: 'Su prenotazione',
      descrizione: 'T-shirt ufficiale del club realizzata con grafica FGB e loghi sponsor sul retro.',
      taglie: ['S', 'M', 'L', 'XL', 'XXL'],
      fotoUrl: 'logo-fgb.png'
    },
    {
      id: 'store-kit-adesivi',
      nome: 'Kit Adesivi Ufficiali FGB (Forcellone & Cupolino)',
      prezzo: 'Disponibile ai raduni',
      descrizione: 'Coppia adesivi prespaziati ad alta resistenza per cupolino, forcellone e casco.',
      taglie: ['Standard'],
      fotoUrl: 'logo-fgb.png'
    }
  ],
  mercatino: [],
  gallery: [
    {
      id: 'gal-fgb-1',
      autore: 'Fuori Giri Bikers',
      didascalia: 'Emblema Ufficiale Fuori Giri Bikers · Digital Cockpit v46.0',
      fotoUrl: 'logo-fgb.png',
      approvato: true
    }
  ],
  membri: [
    {
      id: 'mbr-armando',
      nome: 'Armando',
      tessera: 'FGB-001',
      ruolo: 'Admin & Organizzatore',
      grado: 'fuorigiri',
      moto: 'Kawasaki Z800e (2013)',
      telefono: '393518114084',
      setup: 'SC-Project GP M2, cassa filtro Z800 full-power, Sprint Filter, pompa radiale RCB 17mm, tubi in treccia Allegri',
      uscite: 28,
      medaglie: ['Founder FGB', '6+ FUORIGIRI', 'Admin Cockpit'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-lorenzo',
      nome: 'Lorenzo',
      tessera: 'FGB-002',
      ruolo: 'Co-Organizzatore',
      grado: 'fuorigiri',
      moto: 'Moto Gruppo FGB',
      telefono: '',
      setup: 'Staff & Organizzazione Uscite',
      uscite: 24,
      medaglie: ['Staff FGB', '6+ FUORIGIRI'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-salvatore',
      nome: 'Salvatore',
      tessera: 'FGB-003',
      ruolo: 'Rider Ufficiale',
      grado: 'vip',
      moto: 'Aprilia RS 457',
      telefono: '',
      setup: 'Scarico Dominator',
      uscite: 12,
      medaglie: ['Rider VIP'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    },
    {
      id: 'mbr-michela',
      nome: 'Michela',
      tessera: 'FGB-004',
      ruolo: 'Rider Ufficiale',
      grado: 'vip',
      moto: 'QJ Motor SRK 125 S',
      telefono: '',
      setup: 'Configurazione Stradale',
      uscite: 10,
      medaglie: ['Rider VIP'],
      fotoUrl: 'logo-fgb.png',
      approvato: true
    }
  ],
  richiesteAccount: [],
  bachecaChat: [
    {
      id: 'msg-welcome-46',
      autore: 'Direzione Gara FGB',
      grado: 'fuorigiri',
      testo: 'Benvenuti nella versione 46.0 del Digital Cockpit! Seleziona il tuo profilo o entra con il tuo nickname.',
      orario: 'LIVE'
    }
  ],
  regolamento: [
    {
      titolo: '1. Puntualità & Serbatoio Pieno',
      punti: [
        'Arrivare al puntello con almeno 10 minuti di anticipo per il briefing.',
        'Presentarsi già con il pieno di benzina per evitare soste non programmate nei primi km.',
        'Controllare pressione gomme, livello olio e tensione catena prima di partire.'
      ]
    },
    {
      titolo: '2. Formazione & Sicurezza Stradale',
      punti: [
        'Mantenere formazione sfalsata nei tratti rettilinei e traiettoria pulita in curva.',
        'Vietati sorpassi pericolosi tra membri dello stesso gruppo in ingresso curva.',
        'La testa del gruppo attende sempre la coda agli incroci principali.'
      ]
    },
    {
      titolo: '3. Livelli Club & Convenzioni',
      punti: [
        'Ospite: accesso libero alle info pubbliche, sondaggi e bacheca.',
        'VIP (Giallo): membro attivo con diritto di voto nei sondaggi e convenzioni VIP.',
        'FUORIGIRI (Rosso/Oro): grado massimo per chi partecipa con costanza alle uscite ufficiali.'
      ]
    }
  ],
  segnaliGruppo: [
    { codice: 'Braccio sinistro in alto', significato: 'Attenzione / Rallentare immediatamente per pericolo o ostacolo.' },
    { codice: 'Gamba destra fuori dalla pedana', significato: 'Segnalazione ghiaia, buca, olio o asfalto rovinato sul lato destro.' },
    { codice: 'Piede sinistro fuori dalla pedana', significato: 'Ostacolo o insidia sull’asfalto sul lato sinistro.' },
    { codice: 'Indice alzato sopra il casco', significato: 'Formazione in fila indiana (strada stretta o traffico).' },
    { codice: 'Mano aperta che indica il serbatoio', significato: 'Richiesta sosta rifornimento carburante al prossimo distributore.' }
  ]
};
