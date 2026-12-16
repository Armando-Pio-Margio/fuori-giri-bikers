import {
  readFirebaseMirrorState,
  readSupabaseBackupState
} from "./firebase-sync.js?v=52";

const FALLBACK_RULES = [
  "Rispetto del Codice della Strada, dei limiti e degli altri utenti della strada in ogni tratto.",
  "Massima attenzione alla sicurezza del gruppo: niente manovre azzardate o sorpassi rischiosi in formazione.",
  "Abbigliamento tecnico adeguato a stagione e percorso prima di mettersi in moto.",
  "Puntualità ai puntelli e comunicazione chiara in caso di ritardo o assenza.",
  "Spirito di squadra e rispetto reciproco tra tutti i rider, indipendentemente dalla cilindrata."
];

const FALLBACK_CALENDAR = [
  {
    id: "winter-2026-xmas",
    titolo: "Brindisi & Cena delle Festività",
    data: "2026-12-20",
    luogo: "Zona Caserta / Aversa (da confermare)",
    stato: "programma",
    descrizione: "Serata conviviale per scambiarci gli auguri tra brindisi e cena in attesa della nuova stagione.",
    foto: [{ url: "logo-fgb.png?v=43", testo: "Serata festività Fuori Giri Bikers" }]
  }
];

let state = {
  ...(window.FGB_DEFAULT_STATE || {}),
  eventi: Array.isArray(window.FGB_DEFAULT_STATE?.eventi) && window.FGB_DEFAULT_STATE.eventi.length
    ? window.FGB_DEFAULT_STATE.eventi
    : FALLBACK_CALENDAR,
  regolamentoClub: Array.isArray(window.FGB_DEFAULT_STATE?.regolamentoClub) && window.FGB_DEFAULT_STATE.regolamentoClub.length
    ? window.FGB_DEFAULT_STATE.regolamentoClub
    : FALLBACK_RULES
};

let selectedCalScope = "programma";
let selectedMonth = "ALL";
let selectedEventIndex = 0;
let deferredVetrinaPrompt = null;

function detectVetrinaClientOs() {
  const ua = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  if (/Android/i.test(ua)) return "android";
  const isIPhoneOrIPod = /iPhone|iPod/i.test(ua);
  const isIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1) || platform === "iPad";
  if (isIPhoneOrIPod || isIPad) return "ios";
  return /Win|Linux|X11/i.test(platform) ? "android" : "ios";
}

function selectVetrinaInstallOs(osName) {
  const iosEl = document.getElementById("vetrinaInstallIos");
  const androidEl = document.getElementById("vetrinaInstallAndroid");
  document.querySelectorAll("[data-vetrina-os]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.vetrinaOs === osName);
  });
  if (osName === "android") {
    iosEl?.classList.add("hidden");
    androidEl?.classList.remove("hidden");
  } else {
    androidEl?.classList.add("hidden");
    iosEl?.classList.remove("hidden");
  }
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredVetrinaPrompt = e;
  document.getElementById("btnVetrinaNativeInstall")?.classList.remove("hidden");
  if (detectVetrinaClientOs() === "android") {
    selectVetrinaInstallOs("android");
  }
});

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getPhotos(ev) {
  if (!ev || !Array.isArray(ev.foto)) return [];
  return ev.foto
    .map((p) => {
      if (typeof p === "string") return { url: p, testo: "" };
      if (p && typeof p === "object" && (p.url || p.dataUrl || p.src)) {
        return { url: p.url || p.dataUrl || p.src, testo: p.testo || p.didascalia || "" };
      }
      return null;
    })
    .filter(Boolean);
}

function initCookieGate() {
  const mem = new Map();
  const safeStore = {
    get(k) {
      try {
        const ls = localStorage.getItem(k);
        if (ls !== null) return ls;
      } catch (e) {}
      try {
        const ss = sessionStorage.getItem(k);
        if (ss !== null) return ss;
      } catch (e) {}
      return mem.has(k) ? mem.get(k) : null;
    },
    set(k, v) {
      try { localStorage.setItem(k, v); } catch (e) {}
      try { sessionStorage.setItem(k, v); } catch (e) {}
      mem.set(k, v);
    }
  };

  const backdrop = document.getElementById("cookieGateBackdrop");
  const btnAll = document.getElementById("btnCookieAcceptAll");
  const btnTech = document.getElementById("btnCookieTechnicalOnly");

  const finish = (choice = "all") => {
    safeStore.set("fgb_vetrina_cookie_choice", choice);
    safeStore.set("fgb_cookie_consent_v1", "1");
    document.body.classList.remove("cookie-locked");
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
    if (backdrop) {
      backdrop.classList.add("hidden");
      backdrop.style.display = "none";
      backdrop.setAttribute("aria-hidden", "true");
    }
  };

  window.__fgbUnlockCookie = finish;

  if (safeStore.get("fgb_vetrina_cookie_choice") || safeStore.get("fgb_cookie_consent_v1") === "1") {
    finish(safeStore.get("fgb_vetrina_cookie_choice") || "all");
    return;
  }

  document.body.classList.add("cookie-locked");
  backdrop?.classList.remove("hidden");

  if (btnAll) {
    btnAll.addEventListener("click", (e) => { e.preventDefault(); finish("all"); });
    btnAll.onclick = (e) => { if (e && e.preventDefault) e.preventDefault(); finish("all"); };
  }
  if (btnTech) {
    btnTech.addEventListener("click", (e) => { e.preventDefault(); finish("technical"); });
    btnTech.onclick = (e) => { if (e && e.preventDefault) e.preventDefault(); finish("technical"); };
  }
}

async function syncCloudData() {
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
  const fetchWorker = async () => {
    try {
      const r = await fetch(`${window.FGB_CONFIG.workerUrl}/state`);
      if (!r.ok) return null;
      const d = await r.json();
      return d && !d.empty ? d : null;
    } catch {
      return null;
    }
  };

  const [wRes, fbRes, sbRes] = await Promise.allSettled([
    withTimeout(fetchWorker(), 3500),
    withTimeout(readFirebaseMirrorState(), 3500),
    withTimeout(readSupabaseBackupState(), 3500)
  ]);

  const valid = [
    wRes.status === "fulfilled" ? wRes.value : null,
    fbRes.status === "fulfilled" ? fbRes.value : null,
    sbRes.status === "fulfilled" ? sbRes.value : null
  ].filter((x) => x && typeof x === "object");

  if (valid.length) {
    valid.sort(
      (a, b) =>
        Math.max(Number(b._syncTs || 0), Number(b.updatedAt || 0)) -
        Math.max(Number(a._syncTs || 0), Number(a.updatedAt || 0))
    );
    const top = valid[0];
    state = {
      ...state,
      ...top,
      eventi: Array.isArray(top.eventi) && top.eventi.length ? top.eventi : state.eventi,
      partners: Array.isArray(top.partners) && top.partners.length ? top.partners : state.partners,
      regolamentoClub: Array.isArray(top.regolamentoClub) && top.regolamentoClub.length ? top.regolamentoClub : state.regolamentoClub
    };
  }
  renderAllVetrina();
}

function renderAllVetrina() {
  const stats = state.clubStats || {};
  document.getElementById("stAnno").textContent = stats.annoFondazione || "2024";
  document.getElementById("stRider").textContent = stats.riderAttivi || "80+";
  document.getElementById("stEventi").textContent = stats.eventiRaduni || String((state.eventi || []).length || "1");
  document.getElementById("stKm").textContent = stats.kmPercorsi || "20k+";

  renderSponsorTrack();
  renderCalendarSection();
  renderPartnersSection();
  renderRulesSection();
}

function renderSponsorTrack() {
  const track = document.getElementById("vetrinaSponsorTrack");
  if (!track) return;
  const partners = Array.isArray(state.partners) ? state.partners.filter((p) => p && p.nome) : [];
  if (!partners.length) {
    track.innerHTML = `<div class="m-card"><div class="m-logo">FGB</div><div><strong style="font-size:0.86rem;">Spazio Sponsor</strong><div style="font-size:0.74rem;color:#9aa8c7;">Convenzioni su scontrino</div></div></div>`;
    return;
  }
  const times = partners.length === 1 ? 6 : partners.length === 2 ? 4 : 2;
  const loop = Array.from({ length: times }, () => partners).flat();
  track.innerHTML = loop
    .map((p) => {
      const ini = String(p.nome || "FGB").trim().slice(0, 2).toUpperCase();
      return `
        <div class="m-card">
          ${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" class="m-logo" />` : `<div class="m-logo">${esc(ini)}</div>`}
          <div>
            <strong style="font-size:0.88rem;display:block;">${esc(p.nome)}</strong>
            <span style="font-size:0.74rem;color:#9aa8c7;">${esc(p.settore || "Partner")}</span>
          </div>
        </div>`;
    })
    .join("");
}

/* v52 — applica/rimuove classe scroll-viewport in base al mese selezionato */
function applyVetrinaCalendarScrollMode(monthCode) {
  const containers = [
    document.getElementById("calendarItemsList"),
    document.getElementById("vetrinaEventsGrid")
  ].filter(Boolean);
  const isAll = String(monthCode || "").toUpperCase() === "ALL";
  containers.forEach((el) => {
    el.classList.toggle("events-scroll-viewport", isAll);
    el.classList.toggle("events-compact", isAll);
  });
}

function renderCalendarSection() {
  const listEl = document.getElementById("calendarItemsList");
  const panelEl = document.getElementById("calendarPhotoPreview");
  if (!listEl || !panelEl) return;

  const todayIso = new Date().toISOString().slice(0, 10);
  const baseEvents = (state.eventi || []).filter((ev) => ev && ev.stato !== "da_confermare");
  const filtered = baseEvents.filter((ev) => {
    const evDate = String(ev.data || "").trim();
    const isPastByDate = /^\d{4}-\d{2}-\d{2}$/.test(evDate) && evDate < todayIso;
    const effectiveScope = ev.stato === "passato" || isPastByDate ? "passato" : "programma";
    if (effectiveScope !== selectedCalScope) return false;

    const parts = evDate.split("-");
    return selectedMonth === "ALL" || (parts.length >= 2 && parts[1] === selectedMonth);
  }).sort((a, b) => {
    const da = String(a.data || "9999-12-31");
    const db = String(b.data || "9999-12-31");
    return selectedCalScope === "programma" ? da.localeCompare(db) : db.localeCompare(da);
  });

  applyVetrinaCalendarScrollMode(selectedMonth);

  if (!filtered.length) {
    const labelEmpty = selectedCalScope === "programma"
      ? "Nessun evento in programma caricato per questo filtro."
      : "Nessun evento storico nell'Albo d'Oro per questo mese.";
    listEl.innerHTML = `<div class="info-box"><p style="color:#9aa8c7;">${labelEmpty}</p></div>`;
    panelEl.innerHTML = `<p class="sec-note">${labelEmpty}</p>`;
    return;
  }

  if (selectedEventIndex >= filtered.length) selectedEventIndex = 0;

  listEl.innerHTML = filtered
    .map((ev, idx) => {
      const kind = ev.stato === "programma" ? "IN PROGRAMMA" : "ALBO D'ORO";
      return `
        <button type="button" class="cal-row ${idx === selectedEventIndex ? "selected" : ""}" data-cal-idx="${idx}">
          <div class="cal-row-top">
            <span>${esc(ev.data || "Data in definizione")}</span>
            <span>${esc(kind)}</span>
          </div>
          <strong style="font-size:1rem;display:block;">${esc(ev.titolo || "Evento FGB")}</strong>
          <span style="font-size:0.82rem;color:#9aa8c7;">${esc(ev.luogo || "Campania")}</span>
        </button>`;
    })
    .join("");

  const currentEv = filtered[selectedEventIndex];
  const photos = getPhotos(currentEv);
  const activePhoto = photos.length ? photos[0] : { url: "logo-fgb.png?v=43", testo: "" };

  panelEl.innerHTML = `
    <img src="${esc(activePhoto.url)}" alt="${esc(currentEv.titolo || "Foto evento")}" />
    <h3 style="font-family:var(--racing);margin-bottom:4px;">${esc(currentEv.titolo || "Evento FGB")}</h3>
    <div style="font-size:0.8rem;color:var(--cyan);margin-bottom:8px;">${esc(currentEv.data || "")} ${currentEv.luogo ? "· " + esc(currentEv.luogo) : ""}</div>
    <p style="font-size:0.88rem;color:#cbd5e1;">${esc(activePhoto.testo || currentEv.descrizione || "Dettagli in aggiornamento.")}</p>
  `;

  listEl.querySelectorAll("[data-cal-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedEventIndex = Number(btn.dataset.calIdx);
      renderCalendarSection();
    });
  });
}

function renderPartnersSection() {
  const grid = document.getElementById("vetrinaPartnersGrid");
  if (!grid) return;
  const partners = Array.isArray(state.partners) ? state.partners.filter((p) => p && p.nome) : [];
  if (!partners.length) {
    grid.innerHTML = `<div class="partner-tile"><p style="color:#9aa8c7;">Partner in aggiornamento: usa il modulo qui sotto per proporre una convenzione.</p></div>`;
    return;
  }
  grid.innerHTML = partners
    .map(
      (p) => `
      <article class="partner-tile">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          ${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" style="width:44px;height:44px;object-fit:contain;border-radius:10px;background:#fff;padding:3px;" />` : ""}
          <div>
            <h3 style="font-family:var(--racing);font-size:1.05rem;">${esc(p.nome)}</h3>
            <span style="font-size:0.78rem;color:var(--cyan);">${esc(p.settore || "Partner")}</span>
          </div>
        </div>
        <p style="font-size:0.88rem;color:#cbd5e1;">${esc(p.descrizione || "Convenzione collegata al programma scontrini verificati nell'app FGB.")}</p>
      </article>`
    )
    .join("");
}

function renderRulesSection() {
  const list = document.getElementById("vetrinaRulesList");
  if (!list) return;
  const rules = Array.isArray(state.regolamentoClub) && state.regolamentoClub.length ? state.regolamentoClub : FALLBACK_RULES;
  list.innerHTML = rules
    .map(
      (rule, i) => `
      <div class="rule-tile">
        <span class="badge-cyan">REGOLA ${i + 1}</span>
        <p style="font-size:0.9rem;color:#e2e8f0;">${esc(rule)}</p>
      </div>`
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  initCookieGate();
  selectVetrinaInstallOs(detectVetrinaClientOs());
  renderAllVetrina();
  syncCloudData();

  document.querySelectorAll("[data-vetrina-os]").forEach((btn) => {
    btn.addEventListener("click", () => selectVetrinaInstallOs(btn.dataset.vetrinaOs));
  });

  document.getElementById("btnVetrinaNativeInstall")?.addEventListener("click", async () => {
    if (!deferredVetrinaPrompt) return;
    deferredVetrinaPrompt.prompt();
    try { await deferredVetrinaPrompt.userChoice; } catch (_) {}
    deferredVetrinaPrompt = null;
    document.getElementById("btnVetrinaNativeInstall")?.classList.add("hidden");
  });

  document.querySelectorAll("[data-cal-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedCalScope = btn.dataset.calScope;
      selectedEventIndex = 0;
      document.querySelectorAll("[data-cal-scope]").forEach((b) => b.classList.toggle("active", b === btn));
      renderCalendarSection();
    });
  });

  document.querySelectorAll("[data-month]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedMonth = btn.dataset.month;
      selectedEventIndex = 0;
      document.querySelectorAll("[data-month]").forEach((b) => b.classList.toggle("active", b === btn));
      renderCalendarSection();
    });
  });

  const nameInput = document.getElementById("gkName");
  const voucherEl = document.getElementById("gkVoucherPreview");
  const updateCode = () => {
    const clean = (nameInput?.value || "FGB").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || "FGB";
    if (voucherEl) voucherEl.textContent = `Codice: FGB-${clean}-2026`;
  };
  nameInput?.addEventListener("input", updateCode);

  document.getElementById("giftKitForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const reqType = document.getElementById("gkType").value;
    const sender = document.getElementById("gkName").value.trim();
    const recipient = document.getElementById("gkRecipient").value.trim();
    const size = document.getElementById("gkSize").value;
    const note = document.getElementById("gkNote").value.trim();
    const code = voucherEl?.textContent.replace("Codice: ", "") || "FGB-PASS-2026";
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const text = encodeURIComponent(
      `Ciao Staff FGB! Richiesta: ${reqType}
- Codice: ${code}
- Da: ${sender}
- Destinatario: ${recipient || "-"}
- Taglia: ${size}
- Note: ${note || "-"}`
    );
    window.open(`https://wa.me/${waNum}?text=${text}`, "_blank", "noopener");
  });

  document.getElementById("sponsorPitchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const spName = document.getElementById("spName").value.trim();
    const spCat = document.getElementById("spCategory").value.trim();
    const spOffer = document.getElementById("spOffer").value.trim();
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const text = encodeURIComponent(
      `Ciao Staff FGB! Proposta Sponsor / Convenzione:
- Attività: ${spName}
- Settore: ${spCat}
- Dettagli: ${spOffer || "-"}`
    );
    window.open(`https://wa.me/${waNum}?text=${text}`, "_blank", "noopener");
  });
});
