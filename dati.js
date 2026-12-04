// dati.js — Base dati Fuori Giri Bikers (F.G.B.)
const FGB_DATA = {
  whatsappNumero: "393330000000", // Inserisci il numero ufficiale F.G.B. con prefisso 39
  instagramUrl: "https://www.instagram.com/fuori.giri.bikers/",
  motto: "Fuori Giri Bikers · Passione, Strada e Rispetto",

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
      bio: "Founder & Staff F.G.B. · Carinaro",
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
      nome: "Partner Convenzionato F.G.B.",
      categoria: "Moto & Officina",
      scontoPieno: "Sconto pieno dedicato ai membri con Spia Verde (100%)",
      scontoBase: "Vantaggio base riservato alla Spia Gialla (Maglia)",
      descrizione: "Convenzione attiva per i rider Fuori Giri Bikers: mostra il tuo Passaporto in app.",
      fotoCopertina: "",
      logoUrl: ""
    }
  ],

  eventiFuturi: [],

  eventiPassati: []
};
