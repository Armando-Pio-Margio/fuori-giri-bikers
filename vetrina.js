import {
  readFirebaseMirrorState,
  readSupabaseBackupState
} from "./firebase-sync.js?v=27";

let showcaseState = structuredClone(window.FGB_DEFAULT_STATE || {});
let currentFilter = "all";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizePhotos(ev) {
  if (!ev || !Array.isArray(ev.foto)) return [];
  return ev.foto
    .map((item) => {
      if (typeof item === "string") return { url: item, testo: "" };
      if (item && typeof item === "object" && (item.url || item.dataUrl || item.src)) {
        return {
          url: item.url || item.dataUrl || item.src,
          testo: item.testo || item.didascalia || ""
        };
      }
      return null;
    })
    .filter(Boolean);
}

async function syncPublicShowcaseData() {
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

  const fetchWorker = async () => {
    try {
      const res = await fetch(`${window.FGB_CONFIG.workerUrl}/state`);
      if (!res.ok) return null;
      const d = await res.json();
      return d && !d.empty ? d : null;
    } catch {
      return null;
    }
  };

  const [wRes, fbRes, sbRes] = await Promise.allSettled([
    withTimeout(fetchWorker(), 3800),
    withTimeout(readFirebaseMirrorState(), 3800),
    withTimeout(readSupabaseBackupState(), 3800)
  ]);

  const candidates = [
    wRes.status === "fulfilled" ? wRes.value : null,
    fbRes.status === "fulfilled" ? fbRes.value : null,
    sbRes.status === "fulfilled" ? sbRes.value : null
  ].filter((x) => x && typeof x === "object");

  if (candidates.length > 0) {
    candidates.sort(
      (a, b) =>
        Math.max(Number(b._syncTs || 0), Number(b.updatedAt || 0)) -
        Math.max(Number(a._syncTs || 0), Number(a.updatedAt || 0))
    );
    const top = candidates[0];
    showcaseState = {
      ...showcaseState,
      ...top,
      eventi: Array.isArray(top.eventi) && top.eventi.length ? top.eventi : showcaseState.eventi,
      partners: Array.isArray(top.partners) && top.partners.length ? top.partners : showcaseState.partners,
      regolamentoClub: Array.isArray(top.regolamentoClub) && top.regolamentoClub.length ? top.regolamentoClub : showcaseState.regolamentoClub
    };
  }

  renderShowcase();
}

function renderShowcase() {
  const stats = showcaseState.clubStats || {};
  document.getElementById("statAnno").textContent = stats.annoFondazione || "2024";
  document.getElementById("statRider").textContent = stats.riderAttivi || "80+";
  document.getElementById("statEventi").textContent = stats.eventiRaduni || String((showcaseState.eventi || []).length || "1");
  document.getElementById("statKm").textContent = stats.kmPercorsi || "20k+";

  renderMarqueeSponsors();
  renderEvents();
  renderPartners();
  renderRules();
}

function renderMarqueeSponsors() {
  const track = document.getElementById("showcaseSponsorTrack");
  if (!track) return;
  const partners = Array.isArray(showcaseState.partners) ? showcaseState.partners.filter((p) => p && p.nome) : [];
  if (!partners.length) {
    track.innerHTML = `<div class="marquee-item"><div class="marquee-logo">FGB</div><div><strong>Spazio Partner Ufficiali</strong><div style="font-size:0.76rem;color:#98a6c7;">Candidati qui sotto</div></div></div>`;
    return;
  }
  const repeat = partners.length === 1 ? 6 : partners.length === 2 ? 4 : 2;
  const items = Array.from({ length: repeat }, () => partners).flat();
  track.innerHTML = items
    .map((p) => {
      const init = String(p.nome || "FGB").trim().slice(0, 2).toUpperCase();
      return `
      <div class="marquee-item">
        ${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" class="marquee-logo" />` : `<div class="marquee-logo">${esc(init)}</div>`}
        <div>
          <strong style="display:block;font-size:0.9rem;">${esc(p.nome)}</strong>
          <span style="font-size:0.75rem;color:#98a6c7;">${esc(p.settore || "Partner Ufficiale")}</span>
        </div>
      </div>`;
    })
    .join("");
}

function renderEvents() {
  const grid = document.getElementById("showcaseEventsGrid");
  if (!grid) return;

  const list = [...(showcaseState.eventi || [])]
    .filter((ev) => ev && ev.stato !== "da_confermare")
    .filter((ev) => currentFilter === "all" || ev.stato === currentFilter)
    .sort((a, b) => {
      if (a.stato === "programma" && b.stato !== "programma") return -1;
      if (a.stato !== "programma" && b.stato === "programma") return 1;
      return String(b.data || "").localeCompare(String(a.data || ""));
    });

  if (!list.length) {
    grid.innerHTML = `<p style="color:#98a6c7;">Nessun evento in questa categoria al momento.</p>`;
    return;
  }

  grid.innerHTML = list
    .map((ev, idx) => {
      const photos = normalizePhotos(ev);
      const cover = photos.length ? photos[0].url : "";
      const isProg = ev.stato === "programma";
      return `
      <article class="event-card">
        ${cover ? `<img src="${esc(cover)}" alt="${esc(ev.titolo)}" class="event-cover" />` : ""}
        <div>
          <span class="tag-pill">${isProg ? "IN PROGRAMMA" : "ALBO D'ORO"}</span>
          ${ev.inEvidenza ? `<span class="tag-pill tag-gold">★ IN EVIDENZA</span>` : ""}
        </div>
        <h3>${esc(ev.titolo)}</h3>
        <div style="font-size:0.8rem;color:#00e5ff;margin-bottom:6px;">${esc(ev.data || "")} ${ev.luogo ? "· " + esc(ev.luogo) : ""}</div>
        <p>${esc(ev.descrizione || "Dettagli e foto disponibili nella scheda evento.")}</p>
        <button type="button" class="btn-hero-outline" style="margin-top:14px;width:100%;" data-open-ev="${esc(ev.id || idx)}">
          📸 Apri Galleria &amp; Dettagli
        </button>
      </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-open-ev]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.openEv;
      const ev = list.find((x, i) => String(x.id || i) === id);
      if (!ev) return;
      const photos = normalizePhotos(ev);
      document.getElementById("scModalTitle").textContent = ev.titolo;
      document.getElementById("scModalBody").innerHTML = `
        <p><strong>Data:</strong> ${esc(ev.data || "Da definire")} · <strong>Luogo:</strong> ${esc(ev.luogo || "Campania")}</p>
        <p style="white-space:pre-line;color:#cbd5e1;">${esc(ev.descrizione || "")}</p>
        ${photos
          .map(
            (ph, idx) => `
            <figure style="margin:0;padding:10px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);">
              <img src="${esc(ph.url)}" alt="Foto ${idx + 1}" style="width:100%;border-radius:10px;" />
              ${ph.testo ? `<figcaption style="margin-top:8px;font-size:0.9rem;color:#e2e8f0;">${esc(ph.testo)}</figcaption>` : ""}
            </figure>`
          )
          .join("")}
      `;
      document.getElementById("showcaseModal").classList.remove("hidden");
    });
  });
}

function renderPartners() {
  const grid = document.getElementById("showcasePartnersGrid");
  if (!grid) return;
  const partners = Array.isArray(showcaseState.partners) ? showcaseState.partners.filter((p) => p && p.nome) : [];
  if (!partners.length) {
    grid.innerHTML = `<p style="color:#98a6c7;">Elenco partner in aggiornamento.</p>`;
    return;
  }

  grid.innerHTML = partners
    .map(
      (p) => `
      <article class="partner-card">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          ${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" style="width:50px;height:50px;object-fit:contain;border-radius:12px;background:#fff;padding:4px;" />` : ""}
          <div>
            <h3 style="margin:0;">${esc(p.nome)}</h3>
            <span style="font-size:0.78rem;color:#00e5ff;">${esc(p.settore || "Partner Ufficiale")}</span>
          </div>
        </div>
        <p>${esc(p.descrizione || "Convenzione attiva per i membri tesserati Fuori Giri Bikers.")}</p>
        <div style="margin-top:12px;padding:10px;border-radius:10px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);font-size:0.82rem;">
          🔒 <strong>Convenzioni dedicate VIP &amp; FUORIGIRI</strong> disponibili nel <a href="index.html" style="color:#00e5ff;font-weight:700;">Digital Cockpit</a>.
        </div>
      </article>`
    )
    .join("");
}

function renderRules() {
  const grid = document.getElementById("showcaseRulesGrid");
  if (!grid) return;
  const rules = Array.isArray(showcaseState.regolamentoClub) ? showcaseState.regolamentoClub : [];
  grid.innerHTML = rules
    .map(
      (r, i) => `
      <div class="rule-card">
        <span class="tag-pill">REGOLA #${i + 1}</span>
        <p style="color:#e2e8f0;font-size:0.92rem;">${esc(r)}</p>
      </div>`
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  renderShowcase();
  syncPublicShowcaseData();

  document.querySelectorAll("[data-ev-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.evFilter;
      document.querySelectorAll("[data-ev-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderEvents();
    });
  });

  document.getElementById("btnCloseScModal")?.addEventListener("click", () => {
    document.getElementById("showcaseModal")?.classList.add("hidden");
  });

  document.getElementById("showcasePartnerForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const brand = document.getElementById("spBrand").value.trim();
    const sector = document.getElementById("spSector").value.trim();
    const note = document.getElementById("spNote").value.trim();
    const waNum = window.FGB_CONFIG?.officialContacts?.whatsappNumber || "393336614845";
    const msg = encodeURIComponent(
      `Ciao Staff Fuori Giri Bikers! Vorrei info per diventare Partner Ufficiale:
- Azienda: ${brand}
- Settore: ${sector}
- Note: ${note || "Contatto conoscitivo"}`
    );
    window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank", "noopener");
  });

  document.getElementById("btnSpMail")?.addEventListener("click", () => {
    const brand = document.getElementById("spBrand").value.trim() || "Nuovo Partner";
    const sector = document.getElementById("spSector").value.trim() || "";
    const note = document.getElementById("spNote").value.trim() || "";
    const email = window.FGB_CONFIG?.officialContacts?.email || "fuorigiribikers@gmail.com";
    window.location.href = `mailto:${email}?subject=${encodeURIComponent("Richiesta Partnership FGB · " + brand)}&body=${encodeURIComponent(`Azienda: ${brand}
Settore: ${sector}
Note: ${note}`)}`;
  });
});
